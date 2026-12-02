import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const exportDraftsScript = resolve('scripts/i18n/export-machine-drafts.cjs');
const exportQueueScript = resolve('scripts/i18n/export-review-queue.cjs');
const applyReviewedScript = resolve('scripts/i18n/apply-reviewed-bundle.cjs');

// Isolated fixture: completing real locales must not invalidate draft/review contract tests.
function createIncompleteFixture() {
  const root = mkdtempSync(join(tmpdir(), 'vf-machine-drafts-'));
  mkdirSync(join(root, 'src/i18n/locales'), { recursive: true });
  mkdirSync(join(root, 'src/domains/i18n'), { recursive: true });
  writeFileSync(
    join(root, 'src/domains/i18n/config.ts'),
    "export const SUPPORTED_LANGUAGES = [{ code: 'en', name: 'English', rtl: false }, { code: 'fr', name: 'Français', rtl: false }, { code: 'dz', name: 'རྫོང་ཁ', rtl: false }, { code: 'tw', name: 'Twi', rtl: false }];",
  );
  writeFileSync(
    join(root, 'src/i18n/i18next-init.ts'),
    "const NAMESPACES = ['settingsPolish'] as const;",
  );
  writeFileSync(
    join(root, 'src/i18n/flatten-resources.ts'),
    readFileSync('src/i18n/flatten-resources.ts', 'utf8'),
  );
  writeFileSync(
    join(root, 'src/i18n/locales/en.ts'),
    "export const en = { settingsPolish: { move: 'Move {{page}}', fixedPage: 'Fixed' } };",
  );
  writeFileSync(
    join(root, 'src/i18n/locales/fr.ts'),
    "export const fr = { settingsPolish: { fixedPage: 'Verrouillée' } };",
  );
  writeFileSync(
    join(root, 'src/i18n/locales/dz.ts'),
    'export const dz = { settingsPolish: {} };',
  );
  writeFileSync(
    join(root, 'src/i18n/locales/tw.ts'),
    'export const tw = { settingsPolish: {} };',
  );
  return root;
}

describe('machine translation drafts are not approved resources', () => {
  it('exports pending work with protected placeholders and refuses overwrite', () => {
    const root = createIncompleteFixture();
    try {
      const output = join(root, 'draft');
      execFileSync(process.execPath, [exportDraftsScript, output], { cwd: root });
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
      const retry = spawnSync(
        process.execPath,
        [exportDraftsScript, output],
        { cwd: root },
      );
      expect(retry.status).toBe(1);
      expect(readFileSync(join(output, 'draft.csv'), 'utf8')).toBe(
        'translator work',
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it('never treats an unreviewed draft as a named approval in the reviewed import path', () => {
    const root = createIncompleteFixture();
    try {
      const queue = JSON.parse(
        execFileSync(
          process.execPath,
          [exportQueueScript, '--locale', 'dz', '--namespace', 'settingsPolish'],
          { cwd: root, encoding: 'utf8' },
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
      const targetPath = join(root, 'src/i18n/locales/dz.ts');
      const before = readFileSync(targetPath, 'utf8');
      const result = spawnSync(
        process.execPath,
        [applyReviewedScript, file, '--write'],
        { cwd: root },
      );
      expect(result.status).toBe(1);
      expect(result.stderr.toString()).toContain('Named approval required');
      expect(readFileSync(targetPath, 'utf8')).toBe(before);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
