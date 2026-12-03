/**
 * L6 — Provenance des visuels : un manifeste qui documente chaque photographie
 * authentique du catalogue, et un décodeur de tonalité vérifié sur pixels.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
// @ts-expect-error — script ESM sans types : seule la fonction testée est importée.
import { pngMeanColor } from '../../scripts/theme-provenance.mjs';
import { GRIDA_THEME_COUNT } from '@/theme/grida-themes';
import { PHOTO_THEME_COUNT } from '@/theme/photo-themes';
import { SACRED_THEME_COUNT } from '@/theme/sacred-themes';

const root = resolve(__dirname, '../..');
const manifest = JSON.parse(
  readFileSync(resolve(root, 'docs/design/theme-provenance.json'), 'utf8'),
) as {
  generator: string;
  model: string;
  licence: string;
  themes: number;
  portraitsPresent: number;
  landscapesPresent: number;
  measuredTones: number;
  missingThemes: string[];
  strays: string[];
  entries: {
    id: string;
    category: string;
    declaredColor: string;
    portrait: { path: string; present: boolean };
    landscape: { path: string; present: boolean };
    measured: string | null;
  }[];
};

/** Construit un PNG RVB 8 bits non entrelacé, couleur unie, avec filtre 0. */
function solidPng(width: number, height: number, [r, g, b]: [number, number, number]): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      raw[rowStart + 1 + x * 3] = r;
      raw[rowStart + 2 + x * 3] = g;
      raw[rowStart + 3 + x * 3] = b;
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    return Buffer.concat([length, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

describe('L6 — décodeur de tonalité', () => {
  it('retrouve exactement la couleur d’une image unie', () => {
    const mean = pngMeanColor(solidPng(64, 48, [192, 57, 43]));
    expect(mean).not.toBeNull();
    expect(mean.color).toBe('#c0392b');
    expect(mean.width).toBe(64);
    expect(mean.height).toBe(48);
  });

  it('rejette proprement ce qui n’est pas un PNG 8 bits non entrelacé', () => {
    expect(pngMeanColor(Buffer.from('pas une image'))).toBeNull();
  });
});

describe('L6 — manifeste de provenance photographique et studio Grida', () => {
  it('déclare les collections studio Grida (Apache-2.0) et photographiques authentiques', () => {
    expect(manifest.generator).toContain('import-grida-themes.mjs');
    expect(manifest.generator).toContain('import-sacred-themes.mjs');
    expect(manifest.model).toContain('Grida Apache-2.0');
    expect(manifest.licence).toMatch(/Apache-2\.0/i);
    expect(manifest.licence).toMatch(/Unsplash License/i);
  });

  it('couvre les 46 thèmes professionnels (20 Grida + 26 photographies) avec portrait et paysage présents', () => {
    const expectedTotal = GRIDA_THEME_COUNT + SACRED_THEME_COUNT + PHOTO_THEME_COUNT;
    expect(manifest.themes).toBe(expectedTotal);
    expect(manifest.portraitsPresent).toBe(expectedTotal);
    expect(manifest.landscapesPresent).toBe(expectedTotal);
    expect(manifest.entries).toHaveLength(expectedTotal);
    for (const entry of manifest.entries) {
      expect(entry.declaredColor).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(entry.portrait.present).toBe(true);
      expect(entry.landscape.present).toBe(true);
      expect(entry.portrait.path).toBe(
        `/themes/${entry.category}/${entry.id}-portrait.webp`,
      );
      expect(entry.landscape.path).toBe(
        `/themes/${entry.category}/${entry.id}-landscape.webp`,
      );
    }
  });

  it('les visuels de thèmes sont VERSIONNÉS (ils partent sur main avec le code)', () => {
    const listed = execFileSync(
      'git',
      ['ls-files', '--cached', '--others', '--exclude-standard', '--deduplicate', 'public/themes'],
      { cwd: root, encoding: 'utf8' },
    )
      .split('\n')
      .filter(Boolean);
    const deleted = new Set(
      execFileSync('git', ['ls-files', '--deleted', 'public/themes'], {
        cwd: root,
        encoding: 'utf8',
      })
        .split('\n')
        .filter(Boolean),
    );
    const tracked = listed.filter(
      (f) => !deleted.has(f) && f.endsWith('.webp') && !f.includes('-thumb.'),
    );
    const totalThemes = GRIDA_THEME_COUNT + SACRED_THEME_COUNT + PHOTO_THEME_COUNT;
    const expectedTotal = totalThemes * 2;
    expect(tracked.length).toBe(expectedTotal);
    expect(tracked.filter((f) => f.includes('-portrait.webp')).length).toBe(totalThemes);
    let ignored = '';
    try {
      ignored = execFileSync(
        'git',
        ['check-ignore', 'public/themes/architecture-sacree/arc-cathedrale-lumiere-portrait.webp'],
        { cwd: root, encoding: 'utf8' },
      );
    } catch {
      ignored = '';
    }
    expect(ignored.trim()).toBe('');
  });

  it('ne comporte aucun thème manquant ni aucun fichier orphelin', () => {
    expect(manifest.missingThemes).toEqual([]);
    expect(manifest.strays).toEqual([]);
  });

  it('aucun fichier de thème ne porte d’accent dans son nom', () => {
    const accented: string[] = [];
    for (const category of readdirSync(join(root, 'public/themes'))) {
      const dir = join(root, 'public/themes', category);
      for (const file of readdirSync(dir)) {
        if (/[^\x20-\x7E]/.test(file)) accented.push(`${category}/${file}`);
      }
    }
    expect(accented).toEqual([]);
  });
});
