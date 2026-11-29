#!/usr/bin/env python3
"""Collect per-locale retry jobs. Usage: MANIFEST XLSX NEW_OUTPUT_DIRECTORY."""
import importlib.util
import json
from pathlib import Path
import sys

SPEC = importlib.util.spec_from_file_location('grouped', Path(__file__).with_name('collect-grouped-drafts.py'))
GROUPED = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GROUPED)


def main():
    if len(sys.argv) != 4:
        raise ValueError(__doc__)
    manifest_file, xlsx, output = map(Path, sys.argv[1:])
    if output.exists():
        raise ValueError('Refusing to overwrite translator work')
    manifest = json.loads(manifest_file.read_text())
    rows = GROUPED.SINGLE.read_rows(xlsx)
    if rows[0] != ['locale', 'source', 'translation'] or len(rows) != len(manifest['jobs']) + 1:
        raise ValueError('Workbook shape differs from jobs')
    translations = {}
    for job, row in zip(manifest['jobs'], rows[1:]):
        if row[:2] != [job['serviceCode'], job['source']]:
            raise ValueError('Job source or locale changed')
        values = GROUPED.split_group(job['source'], row[2] if len(row) > 2 else '')
        translations.setdefault(job['locale'], {}).update(values)
    output.mkdir(parents=True)
    total = 0
    unresolved = {}
    for locale, pending in manifest['pending'].items():
        entries = []
        missing = []
        for key, source in pending:
            index = manifest['sources'].index(source)
            value = GROUPED.restore(source, translations.get(locale, {}).get(index, ''))
            if not value or value.strip() == source.strip():
                missing.append(key)
                continue
            entry = {'key': key, 'source': source, 'translation': value, 'review': 'machine-draft'}
            family = key.rsplit('_', 1)[0]
            if family in manifest.get('neutralPluralFamilies', {}):
                entry.update(pluralStrategy='count-neutral-label', translationInput=manifest['neutralPluralFamilies'][family])
            entries.append(entry)
        if entries:
            bundle = {'locale': locale, 'sourceLocale': 'en', 'nativeReviewed': False, 'provider': 'Google Sheets GOOGLETRANSLATE targeted contextual retry', 'entries': entries}
            (output / f'{locale}.json').write_text(json.dumps(bundle, ensure_ascii=False, indent=2) + '\n')
            total += len(entries)
        if missing:
            unresolved[locale] = missing
    (output / 'report.json').write_text(json.dumps({'drafts': total, 'unresolved': unresolved}, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps({'drafts': total, 'unresolved': {key: len(values) for key, values in unresolved.items()}}))


if __name__ == '__main__':
    main()
