#!/usr/bin/env python3
"""Read cached Sheets XLSX results into UNAPPROVED translator bundles.

Standard library only. Never evaluates Excel formulas, modifies runtime locales,
marks reviews approved, or counts unresolved/invalid values as translations.
"""
import collections
import hashlib
import json
from pathlib import Path
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

NS = {'s': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}


def read_rows(file):
    with zipfile.ZipFile(file) as archive:
        strings = []
        if 'xl/sharedStrings.xml' in archive.namelist():
            strings = [''.join(item.itertext()) for item in ET.fromstring(archive.read('xl/sharedStrings.xml')).findall('s:si', NS)]
        # Workbooks exported by this workflow contain exactly one table.
        sheets = [n for n in archive.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+\.xml', n)]
        if len(sheets) != 1:
            raise ValueError('Expected exactly one worksheet')
        rows = []
        for row in ET.fromstring(archive.read(sheets[0])).findall('s:sheetData/s:row', NS):
            cells = {}
            for cell in row:
                letters = re.match(r'[A-Z]+', cell.attrib['r']).group()
                index = 0
                for letter in letters:
                    index = index * 26 + ord(letter) - 64
                value = cell.find('s:v', NS)
                text = value.text or '' if value is not None else ''
                if cell.get('t') == 's':
                    text = strings[int(text)]
                elif cell.get('t') == 'inlineStr':
                    text = ''.join(cell.find('s:is', NS).itertext())
                cells[index - 1] = text
            rows.append([cells.get(index, '') for index in range(max(cells, default=-1) + 1)])
        return rows


def protect(source):
    return re.sub(r'{{[^}]+}}', lambda m: 'VFVAR' + m[0].encode().hex().upper() + 'X', source)


def restore(value, source):
    if not value or value.strip() == 'Loading...' or value.startswith(('#', '=GOOGLETRANSLATE', '=AI(')):
        return None, 'unresolved'
    tokens = re.findall(r'VFVAR[0-9A-F]+X', protect(source))
    # Multisets ensure no lost/duplicated/replaced token, not merely the same names.
    if collections.Counter(re.findall(r'VFVAR[0-9A-F]+X', value)) != collections.Counter(tokens):
        return None, 'placeholder-damaged'
    for token in set(tokens):
        value = value.replace(token, bytes.fromhex(token[5:-1]).decode())
    if 'VFVAR' in value:
        return None, 'placeholder-damaged'
    # Also preserve older single-braced interpolation used by some UI messages.
    pattern = r'(?<!{){[^{}]+}(?!})'
    if collections.Counter(re.findall(pattern, source)) != collections.Counter(re.findall(pattern, value)):
        return None, 'legacy-placeholder-damaged'
    if value.strip() == source.strip():
        return None, 'identical-source-needs-review'
    return value, 'machine-draft'


def main():
    if len(sys.argv) != 4:
        raise ValueError('Usage: collect-machine-drafts.py MANIFEST XLSX NEW_OUTPUT_DIRECTORY')
    manifest_file, xlsx, output = map(Path, sys.argv[1:])
    if output.exists():
        raise ValueError('Output exists; refusing to overwrite translator work')
    manifest = json.loads(manifest_file.read_text())
    rows = read_rows(xlsx)
    if rows[0] != ['source', *manifest['locales']]:
        raise ValueError('Workbook locale columns differ from manifest')
    if len(rows) != len(manifest['sources']) + 1:
        raise ValueError('Workbook source row count differs from manifest')
    lookup = {}
    for source, row in zip(manifest['sources'], rows[1:]):
        if row[0] != protect(source):
            raise ValueError('Workbook source changed or rows reordered')
        lookup[source] = row
    output.mkdir(parents=True)
    counts = collections.Counter()
    per_locale = {}
    for locale, pending in manifest['pending'].items():
        entries = []
        reasons = collections.Counter()
        column = manifest['locales'].index(locale) + 1 if locale in manifest['locales'] else None
        for key, source in pending:
            row = lookup[source]
            value, reason = restore(row[column] if column is not None and column < len(row) else '', source)
            reasons[reason] += 1
            if value:
                entries.append({'key': key, 'source': source, 'translation': value, 'review': 'machine-draft', 'draftStatus': reason})
        counts.update(reasons)
        per_locale[locale] = dict(reasons)
        if entries:
            bundle = {'locale': locale, 'sourceLocale': 'en', 'provider': 'Google Sheets GOOGLETRANSLATE', 'nativeReviewed': False, 'entries': entries}
            (output / f'{locale}.json').write_text(json.dumps(bundle, ensure_ascii=False, indent=2) + '\n')
    report = {'status': 'UNAPPROVED — not runtime resources', 'xlsxSha256': hashlib.sha256(xlsx.read_bytes()).hexdigest(), 'manifestSha256': hashlib.sha256(manifest_file.read_bytes()).hexdigest(), 'counts': dict(counts), 'locales': per_locale}
    (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(report, ensure_ascii=False))


if __name__ == '__main__':
    main()
