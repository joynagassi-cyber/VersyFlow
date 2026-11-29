#!/usr/bin/env python3
"""Collect indexed translation groups without positional guessing.

Usage: collect-grouped-drafts.py MANIFEST XLSX NEW_OUTPUT_DIRECTORY
Unknown/reordered markers invalidate their group. Duplicated identifiers and
segments missing their expected next boundary are discarded individually.
A lost marker must NEVER shift another key's translation. No approval is granted.
"""
import collections
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import sys

SPEC = importlib.util.spec_from_file_location('single_drafts', Path(__file__).with_name('collect-machine-drafts.py'))
SINGLE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SINGLE)
MARKER = re.compile(r'VFSEG(\d{4})X')
VARIABLE = re.compile(r'{{[^}]+}}|(?<!{){[^{}]+}(?!})')


def protect(source):
    return VARIABLE.sub(lambda match: 'VFP' + match[0].encode().hex().upper() + 'X', source)


def split_group(source, translated):
    expected = MARKER.findall(source)
    actual = MARKER.findall(translated)
    if not expected or not actual:
        return {}
    duplicates = {marker for marker, count in collections.Counter(actual).items() if count > 1}
    if any(marker not in expected for marker in actual):
        return {}
    positions = [expected.index(marker) for marker in actual]
    if positions != sorted(positions) or translated[:MARKER.search(translated).start()].strip():
        return {}
    matches = list(MARKER.finditer(translated))
    result = {}
    for index, match in enumerate(matches):
        if match[1] in duplicates:
            continue
        # A lost boundary invalidates the preceding segment too. Retain only
        # segments bounded by their exact expected successor, never by position.
        next_position = positions[index + 1] if index + 1 < len(matches) else len(expected)
        if next_position != positions[index] + 1:
            continue
        end = matches[index + 1].start() if index + 1 < len(matches) else len(translated)
        value = translated[match.end():end].strip()
        if 'VFSEG' in value:
            continue
        result[int(match[1])] = value
    return result


def restore(source, value):
    if not value or value.startswith('#') or value == 'Loading...':
        return None
    tokens = re.findall(r'VFP[0-9A-F]+X', protect(source))
    if collections.Counter(tokens) != collections.Counter(re.findall(r'VFP[0-9A-F]+X', value)):
        return None
    for token in set(tokens):
        value = value.replace(token, bytes.fromhex(token[3:-1]).decode())
    if 'VFP' in value or 'VFSEG' in value:
        return None
    if collections.Counter(VARIABLE.findall(source)) != collections.Counter(VARIABLE.findall(value)):
        return None
    return value


def main():
    if len(sys.argv) != 4:
        raise ValueError(__doc__)
    manifest_file, xlsx, output = map(Path, sys.argv[1:])
    if output.exists():
        raise ValueError('Refusing to overwrite existing translator work')
    manifest = json.loads(manifest_file.read_text())
    rows = SINGLE.read_rows(xlsx)
    if rows[0] != ['source', *manifest['locales']] or len(rows) != len(manifest['groups']) + 1:
        raise ValueError('Workbook shape differs from manifest')
    results = {locale: {} for locale in manifest['locales']}
    rejected = collections.Counter()
    for source, row in zip(manifest['groups'], rows[1:]):
        if row[0] != source:
            raise ValueError('Source group changed or reordered')
        for column, locale in enumerate(manifest['locales'], 1):
            parsed = split_group(source, row[column] if column < len(row) else '')
            if not parsed:
                rejected[locale] += 1
            results[locale].update(parsed)
    output.mkdir(parents=True)
    totals = collections.Counter()
    per_locale = {}
    for locale, pending in manifest['pending'].items():
        candidates = results.get(locale, {})
        entries = []
        counts = collections.Counter()
        for key, source in pending:
            index = manifest['sources'].index(source)
            value = restore(source, candidates.get(index, ''))
            if value is None:
                counts['unresolved'] += 1
            elif value.strip() == source.strip():
                counts['identical-source-needs-review'] += 1
            else:
                counts['machine-draft'] += 1
                entry = {'key': key, 'source': source, 'translation': value, 'review': 'machine-draft'}
                family = re.sub(r'_(zero|one|two|few|many|other)$', '', key)
                if family in manifest.get('neutralPluralFamilies', {}):
                    entry['pluralStrategy'] = 'count-neutral-label'
                    entry['translationInput'] = manifest['neutralPluralFamilies'][family]
                entries.append(entry)
        if entries:
            bundle = {'locale': locale, 'sourceLocale': 'en', 'provider': 'Google Sheets GOOGLETRANSLATE grouped', 'nativeReviewed': False, 'entries': entries}
            (output / f'{locale}.json').write_text(json.dumps(bundle, ensure_ascii=False, indent=2) + '\n')
        per_locale[locale] = dict(counts)
        totals.update(counts)
    report = {'status': 'machine-draft-unreviewed', 'counts': dict(totals), 'rejectedGroups': dict(rejected), 'locales': per_locale, 'manifestSha256': hashlib.sha256(manifest_file.read_bytes()).hexdigest(), 'xlsxSha256': hashlib.sha256(xlsx.read_bytes()).hexdigest()}
    (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'counts': dict(totals), 'rejectedGroups': dict(rejected)}))


if __name__ == '__main__':
    main()
