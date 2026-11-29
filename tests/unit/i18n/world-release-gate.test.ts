import { spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = resolve('scripts/i18n/check-world-release.cjs');
interface ReleaseReport {
  ready: boolean;
  locales: {
    locale: string;
    sourceHash: string;
    dictionaryHash: string;
    reviewEvidence: string;
    missingCount: number;
  }[];
}
describe('worldwide launch gate', () => {
  it('does not certify a full dictionary without recorded human review and invalidates stale evidence', () => {
    const directory = mkdtempSync(join(tmpdir(), 'vf-world-release-'));
    const command = () =>
      spawnSync(process.execPath, [script, '--locale', 'en'], {
        cwd: directory,
        encoding: 'utf8',
      });
    try {
      mkdirSync(join(directory, 'src/i18n/locales'), { recursive: true });
      mkdirSync(join(directory, 'src/domains/i18n'), { recursive: true });
      mkdirSync(join(directory, 'docs/i18n/reviews'), { recursive: true });
      for (const path of [
        'src/domains/i18n/config.ts',
        'src/i18n/flatten-resources.ts',
        'src/i18n/i18next-init.ts',
      ])
        writeFileSync(join(directory, path), readFileSync(path, 'utf8'));
      writeFileSync(
        join(directory, 'src/i18n/locales/en.ts'),
        "export const en = { shell: { openMenu: 'Open menu' } };",
      );
      const initial = command();
      expect(initial.status).toBe(1);
      const report = JSON.parse(initial.stdout) as ReleaseReport;
      expect(report.ready).toBe(false);
      expect(report.locales[0].missingCount).toBe(0);
      expect(report.locales[0].reviewEvidence).toBe('absent');
      const review = {
        ...report.locales[0],
        linguisticApproved: true,
        reviewer: 'Fixture reviewer',
        reviewedAt: '2026-11-25',
        evidence: 'Synthetic test fixture, not an actual language approval',
      };
      writeFileSync(
        join(directory, 'docs/i18n/reviews/en.json'),
        JSON.stringify(review),
      );
      expect(command().status).toBe(0);
      writeFileSync(
        join(directory, 'src/i18n/locales/en.ts'),
        "export const en = { shell: { openMenu: 'Open the menu' } };",
      );
      const changed = command();
      expect(changed.status).toBe(1);
      expect(
        (JSON.parse(changed.stdout) as ReleaseReport).locales[0].reviewEvidence,
      ).toBe('incomplete-or-stale');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
  it('rejects unregistered locale paths', () => {
    const result = spawnSync(process.execPath, [script, '--locale', '../en'], {
      encoding: 'utf8',
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Unknown locale');
  });
});
