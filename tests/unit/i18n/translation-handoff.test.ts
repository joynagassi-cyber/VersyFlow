import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const exportQueueScript = resolve('scripts/i18n/export-review-queue.cjs');
const exportFullReviewScript = resolve('scripts/i18n/export-full-review.cjs');
const releaseCheckScript = resolve('scripts/i18n/check-world-release.cjs');

interface WorkBundle {
  count: number;
  direction: string;
  entries: {
    key: string;
    source: string;
    translation: string;
    review: string;
    placeholders: string[];
  }[];
}

interface FullReviewBundle {
  direction: string;
  sourceHash: string;
  dictionaryHash: string;
  linguisticApproved?: boolean;
  entries: { key: string; source: string | null; sourceKind: string; translation: string | null; review: string }[];
}

// Isolated fixture for missing-key queue export so completing all 45 real locales
// does not invalidate translator-handoff behavior tests.
function createHandoffFixture() {
  const root = mkdtempSync(join(tmpdir(), 'vf-handoff-'));
  mkdirSync(join(root, 'src/i18n/locales'), { recursive: true });
  mkdirSync(join(root, 'src/domains/i18n'), { recursive: true });
  writeFileSync(
    join(root, 'src/domains/i18n/config.ts'),
    "export const SUPPORTED_LANGUAGES = [{ code: 'en', name: 'English', rtl: false }, { code: 'dz', name: 'རྫོང་ཁ', rtl: false }, { code: 'fa', name: 'فارسی', rtl: true }, { code: 'ar', name: 'العربية', rtl: true }];",
  );
  writeFileSync(
    join(root, 'src/i18n/i18next-init.ts'),
    "const NAMESPACES = ['practicePolish', 'shell'] as const;",
  );
  writeFileSync(
    join(root, 'src/i18n/flatten-resources.ts'),
    readFileSync('src/i18n/flatten-resources.ts', 'utf8'),
  );
  writeFileSync(
    join(root, 'src/i18n/locales/en.ts'),
    "export const en = { practicePolish: { dueToday: 'Due today ({{count}})' }, shell: { close: 'Close' } };",
  );
  writeFileSync(
    join(root, 'src/i18n/locales/dz.ts'),
    'export const dz = { practicePolish: {}, shell: {} };',
  );
  writeFileSync(
    join(root, 'src/i18n/locales/fa.ts'),
    "export const fa = { practicePolish: { dueToday: 'امروز ({{count}})' }, shell: { close: 'بستن', extra: 'بیشتر' } };",
  );
  writeFileSync(
    join(root, 'src/i18n/locales/ar.ts'),
    'export const ar = { practicePolish: {}, shell: {} };',
  );
  return root;
}

describe('translator work bundles', () => {
  it('exports missing keys as pending work rather than fake English translations', () => {
    const root = createHandoffFixture();
    try {
      const bundle = JSON.parse(
        execFileSync(
          process.execPath,
          [exportQueueScript, '--locale', 'dz', '--namespace', 'practicePolish'],
          { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
        ),
      ) as WorkBundle;
      expect(bundle.count).toBeGreaterThan(0);
      expect(
        bundle.entries.every(
          (entry) =>
            entry.translation === '' &&
            entry.review === 'untranslated' &&
            entry.source.length > 0,
        ),
      ).toBe(true);
      expect(
        bundle.entries.every((entry) => entry.key.startsWith('practicePolish.')),
      ).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it('recognizes a directly completed namespace and correct target direction', () => {
    const root = createHandoffFixture();
    try {
      const bundle = JSON.parse(
        execFileSync(
          process.execPath,
          [exportQueueScript, '--locale', 'fa', '--namespace', 'shell'],
          { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
        ),
      ) as WorkBundle;
      expect(bundle.count).toBe(0);
      expect(bundle.direction).toBe('rtl');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it('rejects unregistered locales and unknown namespaces', () => {
    const root = createHandoffFixture();
    try {
      expect(() =>
        execFileSync(
          process.execPath,
          [exportQueueScript, '--locale', '../en'],
          { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
        ),
      ).toThrow();
      expect(() =>
        execFileSync(
          process.execPath,
          [exportQueueScript, '--locale', 'ar', '--namespace', 'unknown'],
          { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
        ),
      ).toThrow();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it('never overwrites work already edited by a translator', () => {
    const root = createHandoffFixture();
    const output = join(root, 'work.json');
    try {
      writeFileSync(output, 'human translation draft');
      expect(() =>
        execFileSync(
          process.execPath,
          [exportQueueScript, '--locale', 'ar', '--output', output],
          { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
        ),
      ).toThrow();
      expect(readFileSync(output, 'utf8')).toBe('human translation draft');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('full linguistic review handoff', () => {
  it('exports existing, missing, and target-only strings as pending, without inventing sources', () => {
    const root = createHandoffFixture();
    try {
      const run = (locale: string) => JSON.parse(execFileSync(
        process.execPath, [exportFullReviewScript, '--locale', locale, '--namespace', 'shell'],
        { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      )) as FullReviewBundle;
      const fa = run('fa');
      expect(fa.direction).toBe('rtl');
      expect(fa.entries).toEqual([
        { key: 'shell.close', source: 'Close', sourceKind: 'direct', translation: 'بستن', review: 'pending' },
        { key: 'shell.extra', source: null, sourceKind: 'target-only', translation: 'بیشتر', review: 'pending' },
      ]);
      expect(run('dz').entries[0]).toEqual({
        key: 'shell.close', source: 'Close', sourceKind: 'direct', translation: null, review: 'pending',
      });
      expect(run('en').entries[0].review).toBe('pending');
      expect(fa.linguisticApproved).toBeUndefined();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('labels target plural forms derived from the English other form as references', () => {
    const root = createHandoffFixture();
    try {
      writeFileSync(join(root, 'src/i18n/locales/en.ts'), "export const en = { shell: { count_other: 'Count: {{count}}' } };");
      writeFileSync(join(root, 'src/i18n/locales/ar.ts'), "export const ar = { shell: { count_zero: 'عدد: {{count}}' } };");
      const bundle = JSON.parse(execFileSync(process.execPath,
        [exportFullReviewScript, '--locale', 'ar', '--namespace', 'shell'],
        { cwd: root, encoding: 'utf8' })) as FullReviewBundle;
      expect(bundle.entries.find((entry: { key: string }) => entry.key === 'shell.count_zero')).toEqual({
        key: 'shell.count_zero', source: 'Count: {{count}}', sourceKind: 'plural-other-reference',
        translation: 'عدد: {{count}}', review: 'pending',
      });
      expect(bundle.entries.find((entry) => entry.key === 'shell.count_other')?.translation).toBeNull();
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('uses the release gate hashes for the complete dictionaries even for a filtered export', () => {
    const bundle = JSON.parse(execFileSync(
      process.execPath, [exportFullReviewScript, '--locale', 'fr', '--namespace', 'shell'],
      { encoding: 'utf8' },
    )) as FullReviewBundle;
    let gateOutput = '';
    try {
      gateOutput = execFileSync(process.execPath, [releaseCheckScript, '--locale', 'fr'], { encoding: 'utf8' });
    } catch (error) {
      // An absent human review is expected and produces exit code 1, with JSON on stdout.
      gateOutput = (error as { stdout: string }).stdout;
    }
    const row = (JSON.parse(gateOutput) as { locales: { sourceHash: string; dictionaryHash: string }[] }).locales[0];
    expect(bundle.sourceHash).toBe(row.sourceHash);
    expect(bundle.dictionaryHash).toBe(row.dictionaryHash);
    expect(bundle.entries.every((entry: { review: string }) => entry.review === 'pending')).toBe(true);
  });

  it('refuses invalid filters and never overwrites a reviewer file', () => {
    const root = createHandoffFixture();
    const output = join(root, 'review.json');
    try {
      writeFileSync(output, 'work in progress');
      for (const args of [
        ['--locale', '../en'],
        ['--locale', 'fa', '--namespace', 'unknown'],
        ['--locale', 'fa', '--output', output],
      ]) {
        expect(() => execFileSync(process.execPath, [exportFullReviewScript, ...args], {
          cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
        })).toThrow();
      }
      expect(readFileSync(output, 'utf8')).toBe('work in progress');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
