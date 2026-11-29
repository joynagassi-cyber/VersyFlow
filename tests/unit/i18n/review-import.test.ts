import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const importer = resolve('scripts/i18n/apply-reviewed-bundle.cjs');
let directory: string;
const original = `export const ar = { shell: { existing: 'قديم' } } as const;\n`;
const approved = {
  key: 'shell.openMenu',
  source: 'Open menu',
  translation: 'افتح القائمة',
  review: 'approved',
  reviewer: 'Fixture reviewer',
};
function run(entries: unknown[], write = false, locale = 'ar') {
  writeFileSync(
    join(directory, 'bundle.json'),
    JSON.stringify({ locale, sourceLocale: 'en', entries }),
  );
  return execFileSync(
    process.execPath,
    [importer, 'bundle.json', ...(write ? ['--write'] : [])],
    { cwd: directory, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
}
const target = () =>
  readFileSync(join(directory, 'src/i18n/locales/ar.ts'), 'utf8');
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'vf-import-'));
  mkdirSync(join(directory, 'src/i18n/locales'), { recursive: true });
  mkdirSync(join(directory, 'src/domains/i18n'), { recursive: true });
  for (const path of [
    'src/domains/i18n/config.ts',
    'src/i18n/flatten-resources.ts',
    'src/i18n/i18next-init.ts',
  ])
    writeFileSync(join(directory, path), readFileSync(path, 'utf8'));
  writeFileSync(join(directory, 'src/i18n/locales/ar.ts'), original);
  writeFileSync(
    join(directory, 'src/i18n/locales/en.ts'),
    `export const en = { shell: { openMenu: 'Open menu', hello: 'Hello {{name}}', existing: 'Existing', count_one: '{{count}} item', count_other: '{{count}} items' } };`,
  );
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

describe('safe translation import', () => {
  it('defaults to validation only, leaving the locale byte-identical', () => {
    expect(run([approved])).toContain('dry-run');
    expect(target()).toBe(original);
  });
  it('writes additively into an as-const object and refuses subsequent overwrite', () => {
    expect(run([approved], true)).toContain('written');
    expect(target()).toContain('افتح القائمة');
    expect(target()).toContain("existing: 'قديم'");
    const saved = target();
    expect(() => run([approved], true)).toThrow();
    expect(target()).toBe(saved);
  });
  it.each([
    { ...approved, source: 'Old source' },
    { ...approved, translation: ' ' },
    { ...approved, translation: 'Open menu' },
    { ...approved, key: 'shell.unknown' },
    { ...approved, key: 'shell.existing', source: 'Existing' },
    {
      ...approved,
      key: 'shell.hello',
      source: 'Hello {{name}}',
      translation: 'مرحبا',
    },
    { ...approved, review: 'draft' },
    { ...approved, reviewer: '' },
  ])(
    'rejects an invalid entry without changing the dictionary: %j',
    (entry) => {
      expect(() => run([entry], true)).toThrow();
      expect(target()).toBe(original);
    },
  );
  it('rejects duplicate keys, unsupported locales and path traversal', () => {
    expect(() => run([approved, approved], true)).toThrow();
    expect(() => run([approved], true, '../en')).toThrow();
    expect(target()).toBe(original);
  });
  it('requires every Arabic cardinal form together, including forms absent in English', () => {
    const forms = ['zero', 'one', 'two', 'few', 'many', 'other'].map(
      (category) => ({
        ...approved,
        key: `shell.count_${category}`,
        source: category === 'one' ? '{{count}} item' : '{{count}} items',
        translation: `عدد العناصر: {{count}}`,
      }),
    );
    expect(() => run(forms.slice(1), true)).toThrow();
    expect(target()).toBe(original);
    expect(run(forms, true)).toContain('6 validated');
    expect(target()).toContain('count_few');
  });
});
