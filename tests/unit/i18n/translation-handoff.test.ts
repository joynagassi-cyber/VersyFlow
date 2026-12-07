import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const exportQueueScript = resolve('scripts/i18n/export-review-queue.cjs');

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
    "export const fa = { practicePolish: { dueToday: 'امروز ({{count}})' }, shell: { close: 'بستن' } };",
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
