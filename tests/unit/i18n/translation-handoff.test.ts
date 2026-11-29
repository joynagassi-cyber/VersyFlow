import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
const command = (...args: string[]) =>
  execFileSync(
    process.execPath,
    ['scripts/i18n/export-review-queue.cjs', ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  );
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
describe('translator work bundles', () => {
  it('exports missing keys as pending work rather than fake English translations', () => {
    const bundle = JSON.parse(
      command('--locale', 'dz', '--namespace', 'practicePolish'),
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
  });
  it('recognizes a directly completed namespace and correct target direction', () => {
    const bundle = JSON.parse(
      command('--locale', 'fa', '--namespace', 'shell'),
    ) as WorkBundle;
    expect(bundle.count).toBe(0);
    expect(bundle.direction).toBe('rtl');
  });
  it('rejects unregistered locales and unknown namespaces', () => {
    expect(() => command('--locale', '../en')).toThrow();
    expect(() => command('--locale', 'ar', '--namespace', 'unknown')).toThrow();
  });
  it('never overwrites work already edited by a translator', () => {
    const directory = mkdtempSync(join(tmpdir(), 'versyflow-translator-'));
    const output = join(directory, 'work.json');
    try {
      writeFileSync(output, 'human translation draft');
      expect(() => command('--locale', 'ar', '--output', output)).toThrow();
      expect(readFileSync(output, 'utf8')).toBe('human translation draft');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
