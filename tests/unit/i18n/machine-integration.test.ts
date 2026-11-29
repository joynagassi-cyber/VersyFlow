import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

interface Entry {
  key: string;
  source: string;
  translation?: string;
  review?: string;
}
// Isolated fixtures: completing a real locale must not invalidate importer tests.
const queue = (): Entry[] => [
  { key: 'settingsPolish.fixedPage', source: 'Fixed' },
  { key: 'settingsPolish.move', source: 'Move {{page}}' },
  {
    key: 'homeDesign.reviewEvents_other',
    source: '{{count}} recorded reviews',
  },
];
const importer = resolve('scripts/i18n/apply-machine-drafts.cjs');

function dryRun(entries: Entry[]) {
  const root = mkdtempSync(join(tmpdir(), 'vf-machine-integration-'));
  try {
    mkdirSync(join(root, 'src/i18n/locales'), { recursive: true });
    mkdirSync(join(root, 'src/domains/i18n'), { recursive: true });
    writeFileSync(
      join(root, 'src/domains/i18n/config.ts'),
      "export const SUPPORTED_LANGUAGES = [{ code: 'en' }, { code: 'dz' }];",
    );
    writeFileSync(
      join(root, 'src/i18n/i18next-init.ts'),
      "const NAMESPACES = ['settingsPolish', 'homeDesign'] as const;",
    );
    writeFileSync(
      join(root, 'src/i18n/flatten-resources.ts'),
      readFileSync('src/i18n/flatten-resources.ts', 'utf8'),
    );
    writeFileSync(
      join(root, 'src/i18n/locales/en.ts'),
      'export const en = ' +
        JSON.stringify({
          settingsPolish: { fixedPage: 'Fixed', move: 'Move {{page}}' },
          homeDesign: { reviewEvents_other: '{{count}} recorded reviews' },
        }) +
        ';',
    );
    const target = join(root, 'src/i18n/locales/dz.ts');
    const before = 'export const dz = { settingsPolish: {}, homeDesign: {} };';
    writeFileSync(target, before);
    const evidence = join(root, 'provenance.json');
    writeFileSync(
      join(root, 'dz.json'),
      JSON.stringify({
        locale: 'dz',
        sourceLocale: 'en',
        nativeReviewed: false,
        provider: 'Synthetic unit-test fixture; not linguistic evidence',
        entries,
      }),
    );
    const result = JSON.parse(
      execFileSync(process.execPath, [importer, root, evidence], {
        cwd: root,
        encoding: 'utf8',
      }),
    ) as {
      status: string;
      written: boolean;
      total: number;
      locales: { locale: string; rejected: number }[];
    };
    expect(readFileSync(target, 'utf8')).toBe(before);
    expect(existsSync(evidence)).toBe(false);
    return result;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

describe('explicit unreviewed integration safeguards', () => {
  it('is read-only by default and never claims native approval', () => {
    const entry = queue().find((e) => e.key === 'settingsPolish.fixedPage');
    expect(entry).toBeDefined();
    const result = dryRun([
      {
        ...entry!,
        translation: 'Synthetic fixture only',
        review: 'machine-draft',
      },
    ]);
    expect(result.total).toBe(1);
    expect(result.written).toBe(false);
    expect(result.status).toBe('machine-translated-native-review-pending');
  });
  it('rejects literal English fallback copies and damaged interpolation', () => {
    const entries = queue();
    const literal = entries.find((e) => e.key === 'settingsPolish.fixedPage')!;
    const variable = entries.find((e) => e.source.includes('{{'))!;
    const result = dryRun([
      { ...literal, translation: literal.source, review: 'machine-draft' },
      {
        ...variable,
        translation: 'Synthetic text with missing variables',
        review: 'machine-draft',
      },
    ]);
    expect(result.total).toBe(0);
    expect(result.locales[0].rejected).toBe(2);
  });
  it('does not invent target plural agreements from an English plural', () => {
    const entry = queue().find((e) => e.key.endsWith('_other'))!;
    const result = dryRun([
      {
        ...entry,
        translation: entry.source + ' — synthetic fixture',
        review: 'machine-draft',
      },
    ]);
    expect(result.total).toBe(0);
  });
  it('refuses an invariant designation for ordinary English words', () => {
    const entry = queue().find((e) => e.key === 'settingsPolish.fixedPage')!;
    expect(
      dryRun([
        { ...entry, translation: entry.source, review: 'technical-invariant' },
      ]).total,
    ).toBe(0);
  });
});
