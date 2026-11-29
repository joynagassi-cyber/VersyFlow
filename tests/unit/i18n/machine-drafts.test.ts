import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('machine translation drafts are not approved resources', () => {
  it('exports pending work with protected placeholders and refuses overwrite', () => {
    const root = mkdtempSync(join(tmpdir(), 'vf-machine-drafts-'));
    try {
      const output = join(root, 'draft');
      execFileSync(process.execPath, [
        'scripts/i18n/export-machine-drafts.cjs',
        output,
      ]);
      const manifest = JSON.parse(
        readFileSync(join(output, 'manifest.json'), 'utf8'),
      ) as {
        status: string;
        unsupported: string[];
        locales: string[];
        pending: Record<string, [string, string][]>;
      };
      expect(manifest.status).toBe('machine-draft-unreviewed');
      expect(manifest.unsupported).toEqual(['dz', 'tw']);
      expect(manifest.locales).not.toContain('dz');
      expect(manifest.locales).not.toContain('tw');
      expect(manifest.pending.dz.length).toBeGreaterThan(0);
      const csv = readFileSync(join(output, 'draft.csv'), 'utf8');
      expect(csv).toContain('VFVAR');
      expect(csv).not.toContain('{{');
      writeFileSync(join(output, 'draft.csv'), 'translator work');
      const retry = spawnSync(process.execPath, [
        'scripts/i18n/export-machine-drafts.cjs',
        output,
      ]);
      expect(retry.status).toBe(1);
      expect(readFileSync(join(output, 'draft.csv'), 'utf8')).toBe(
        'translator work',
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it('never treats an unreviewed draft as a named approval in the reviewed import path', () => {
    const root = mkdtempSync(join(tmpdir(), 'vf-machine-import-'));
    try {
      const queue = JSON.parse(
        execFileSync(
          process.execPath,
          [
            'scripts/i18n/export-review-queue.cjs',
            '--locale',
            'dz',
            '--namespace',
            'settingsPolish',
          ],
          { encoding: 'utf8' },
        ),
      ) as {
        locale: string;
        sourceLocale: string;
        entries: {
          key: string;
          source: string;
          translation: string;
          review: string;
        }[];
      };
      const file = join(root, 'dz.json');
      writeFileSync(
        file,
        JSON.stringify({
          ...queue,
          entries: [
            {
              ...queue.entries[0],
              translation: queue.entries[0].source + ' — test',
              review: 'machine-draft',
            },
          ],
        }),
      );
      const before = readFileSync('src/i18n/locales/dz.ts', 'utf8');
      const result = spawnSync(process.execPath, [
        'scripts/i18n/apply-reviewed-bundle.cjs',
        file,
        '--write',
      ]);
      expect(result.status).toBe(1);
      expect(result.stderr.toString()).toContain('Named approval required');
      expect(readFileSync('src/i18n/locales/dz.ts', 'utf8')).toBe(before);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
