#!/usr/bin/env python3
"""Reduce translation calls by grouping indexed strings under 3,500 chars.

Usage: export-grouped-drafts.py SOURCE_MANIFEST NEW_OUTPUT_DIRECTORY
Imports are drafts, not linguistic approvals. Keep the emitted manifest with
its workbook: indices are immutable and independently validated on collection.
"""
import csv
import importlib.util
import json
from pathlib import Path
import sys

SPEC = importlib.util.spec_from_file_location('grouped', Path(__file__).with_name('collect-grouped-drafts.py'))
GROUPED = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(GROUPED)


def main():
    if len(sys.argv) != 3:
        raise ValueError(__doc__)
    source, output = map(Path, sys.argv[1:])
    if output.exists():
        raise ValueError('Refusing to overwrite existing translator work')
    manifest = json.loads(source.read_text())
    groups = []
    group = ''
    for index, text in enumerate(manifest['sources']):
        part = f'VFSEG{index:04d}X\n{GROUPED.protect(text)}\n'
        if len(part) > 3500:
            raise ValueError('A source exceeds the group limit')
        if len(group) + len(part) > 3500:
            groups.append(group)
            group = ''
        group += part
    if group:
        groups.append(group)
    manifest['groups'] = groups
    manifest['schemaVersion'] = 2
    manifest['status'] = 'machine-draft-unreviewed'
    output.mkdir(parents=True)
    (output / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, separators=(',', ':')) + '\n')
    with (output / 'draft.csv').open('w') as file:
        writer = csv.writer(file)
        writer.writerow(['source', *manifest['locales']])
        for index, group in enumerate(groups, 2):
            formulas = []
            for locale in manifest['locales']:
                code = {'zh-Hant': 'zh-TW', 'zh': 'zh-CN', 'fil': 'tl'}.get(locale, locale)
                formulas.append(f'=GOOGLETRANSLATE($A{index},"en","{code}")')
            writer.writerow([group, *formulas])
    print(json.dumps({'groups': len(groups), 'columns': len(manifest['locales']), 'calls': len(groups) * len(manifest['locales'])}))


if __name__ == '__main__':
    main()
