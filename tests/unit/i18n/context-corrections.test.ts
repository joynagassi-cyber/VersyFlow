import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = resolve('scripts/i18n/correct-machine-context.cjs');
function fixture(current = 'Machine text') {
  const root = mkdtempSync(join(tmpdir(), 'vf-context-correction-'));
  mkdirSync(join(root, 'src/i18n/locales'), { recursive: true });
  mkdirSync(join(root, 'bundles'));
  writeFileSync(
    join(root, 'src/i18n/locales/en.ts'),
    'export const en = { reader: { openingApp: "Opening your space…" } } as const;',
  );
  const file = join(root, 'src/i18n/locales/de.ts');
  writeFileSync(
    file,
    `export const de = { reader: { openingApp: ${JSON.stringify(current)} } } as const;`,
  );
  const history = join(root, 'history.json');
  writeFileSync(
    history,
    JSON.stringify({
      nativeReviewed: false,
      locales: [
        {
          locale: 'de',
          accepted: [
            {
              key: 'reader.openingApp',
              source: 'Opening your space…',
              translation: 'Machine text',
              status: 'machine-translated-native-review-pending',
            },
          ],
        },
      ],
    }),
  );
  const bundle = join(root, 'bundles/de.json');
  writeFileSync(
    bundle,
    JSON.stringify({
      locale: 'de',
      nativeReviewed: false,
      entries: [
        {
          key: 'reader.openingApp',
          source: 'Opening your space…',
          translation: 'Ihr Bereich wird geöffnet…',
          review: 'machine-draft',
        },
      ],
    }),
  );
  return { root, file, history, bundle, evidence: join(root, 'evidence.json') };
}

describe('context correction provenance boundary', () => {
  it('is dry-run by default, and explicit writes retain unreviewed status', () => {
    const f = fixture();
    try {
      const args = [script, f.history, join(f.root, 'bundles'), f.evidence];
      const before = readFileSync(f.file, 'utf8');
      const dry = JSON.parse(
        execFileSync(process.execPath, args, { cwd: f.root, encoding: 'utf8' }),
      ) as { corrections: number };
      expect(dry.corrections).toBe(1);
      expect(readFileSync(f.file, 'utf8')).toBe(before);
      expect(existsSync(f.evidence)).toBe(false);
      execFileSync(process.execPath, [...args, '--write-unreviewed'], {
        cwd: f.root,
      });
      expect(readFileSync(f.file, 'utf8')).toContain(
        'Ihr Bereich wird geöffnet…',
      );
      const evidence = JSON.parse(readFileSync(f.evidence, 'utf8')) as {
        nativeReviewed: boolean;
      };
      expect(evidence.nativeReviewed).toBe(false);
      // A later English-source edit also invalidates an old correction bundle.
      writeFileSync(f.file, before);
      writeFileSync(
        join(f.root, 'src/i18n/locales/en.ts'),
        'export const en = { reader: { openingApp: "Changed source" } } as const;',
      );
      const stale = JSON.parse(
        execFileSync(
          process.execPath,
          [
            script,
            f.history,
            join(f.root, 'bundles'),
            join(f.root, 'stale.json'),
          ],
          { cwd: f.root, encoding: 'utf8' },
        ),
      ) as { corrections: number };
      expect(stale.corrections).toBe(0);
      expect(readFileSync(f.file, 'utf8')).toBe(before);
    } finally {
      rmSync(f.root, { recursive: true, force: true });
    }
  });
  it('never overwrites a manual change made after machine integration', () => {
    const f = fixture('Manually revised translation');
    try {
      const result = JSON.parse(
        execFileSync(
          process.execPath,
          [
            script,
            f.history,
            join(f.root, 'bundles'),
            f.evidence,
            '--write-unreviewed',
          ],
          { cwd: f.root, encoding: 'utf8' },
        ),
      ) as { corrections: number };
      expect(result.corrections).toBe(0);
      expect(readFileSync(f.file, 'utf8')).toContain(
        'Manually revised translation',
      );
    } finally {
      rmSync(f.root, { recursive: true, force: true });
    }
  });
  it('rejects damaged replacement interpolation before writing any locale', () => {
    const f = fixture();
    try {
      writeFileSync(
        f.bundle,
        JSON.stringify({
          locale: 'de',
          nativeReviewed: false,
          entries: [
            {
              key: 'reader.openingApp',
              source: 'Opening your space…',
              translation: 'Unexpected {{count}}',
              review: 'machine-draft',
            },
          ],
        }),
      );
      const before = readFileSync(f.file, 'utf8');
      const result = spawnSync(
        process.execPath,
        [
          script,
          f.history,
          join(f.root, 'bundles'),
          f.evidence,
          '--write-unreviewed',
        ],
        { cwd: f.root },
      );
      expect(result.status).toBe(1);
      expect(readFileSync(f.file, 'utf8')).toBe(before);
      expect(existsSync(f.evidence)).toBe(false);
    } finally {
      rmSync(f.root, { recursive: true, force: true });
    }
  });
});
