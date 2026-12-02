/**
 * Thèmes photographiques professionnels (Nature & Chemins) — contrat de fichiers et d'intégration.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  ALL_THEMES,
  THEME_CATEGORIES,
  themeLandscapeUrl,
  themePortraitUrl,
  themeThumbUrl,
} from '@/theme/theme-catalog';
import { GRIDA_THEME_COUNT } from '@/theme/grida-themes';
import { PHOTO_THEMES } from '@/theme/photo-themes.generated';
import { PHOTO_THEME_COUNT, buildPhotoCategories } from '@/theme/photo-themes';
import { SACRED_THEME_COUNT } from '@/theme/sacred-themes';
import { PHOTO_SCENES, buildPrompt } from '../../scripts/themes/photo-scenes.mjs';

const root = join(__dirname, '..', '..');
const publicDir = join(root, 'public', 'themes');

/** Dimensions d'un PNG (IHDR) ou d'un WebP (VP8X / VP8 / VP8L). */
function imageSize(file: string): { w: number; h: number } {
  const d = readFileSync(file);
  if (d.toString('ascii', 1, 4) === 'PNG') return { w: d.readUInt32BE(16), h: d.readUInt32BE(20) };
  if (d.toString('ascii', 0, 4) !== 'RIFF' || d.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error(`format non reconnu : ${file}`);
  }
  const chunk = d.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return { w: d.readUIntLE(24, 3) + 1, h: d.readUIntLE(27, 3) + 1 };
  }
  if (chunk === 'VP8 ') {
    return { w: d.readUInt16LE(26) & 0x3fff, h: d.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L') {
    const b = d.subarray(21, 25);
    return {
      w: 1 + (((b[1] & 0x3f) << 8) | b[0]),
      h: 1 + (((b[3] & 0x0f) << 10) | (b[2] << 2) | ((b[1] & 0xc0) >> 6)),
    };
  }
  throw new Error(`chunk WebP inattendu : ${chunk}`);
}

const sha = (file: string) => createHash('sha1').update(readFileSync(file)).digest('hex');

describe('définition des 12 photographies Nature & Chemins', () => {
  it('12 scènes authentiques (6 photos-nature + 6 chemins), identifiants uniques, aucun thème cliché', () => {
    expect(PHOTO_SCENES).toHaveLength(12);
    expect(PHOTO_SCENES.filter((s) => s.category === 'photos-nature')).toHaveLength(6);
    expect(PHOTO_SCENES.filter((s) => s.category === 'chemins')).toHaveLength(6);
    const ids = PHOTO_SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(12);
    expect(ids.every((id) => /^pho-[a-z0-9-]+$/.test(id))).toBe(true);
    expect(ids).not.toContain('pho-voiture');
    expect(ids).not.toContain('pho-football');
  });

  it('déclare des couleurs hexadécimales valides et des descriptions sans texte ni filigrane', () => {
    for (const scene of PHOTO_SCENES) {
      expect(scene.color).toMatch(/^#[0-9A-Fa-f]{6}$/);
      for (const format of ['landscape', 'portrait'] as const) {
        const prompt = buildPrompt(scene, format);
        expect(prompt).toContain('no text, no logo, no watermark');
        expect(prompt).toContain('no identifiable face in focus');
        expect(prompt).toContain(format === 'landscape' ? '3:2' : '2:3');
      }
      expect(buildPrompt(scene, 'landscape')).not.toBe(buildPrompt(scene, 'portrait'));
    }
  });
});

describe('intégration au catalogue de thèmes', () => {
  it('expose exactement les catégories photo livrées sur disque', () => {
    const categories = buildPhotoCategories();
    expect(categories.flatMap((c) => c.themes)).toHaveLength(PHOTO_THEME_COUNT);
    for (const c of categories) expect(c.themes.length).toBeGreaterThan(0);
    expect(ALL_THEMES).toHaveLength(
      GRIDA_THEME_COUNT + PHOTO_THEME_COUNT + SACRED_THEME_COUNT,
    );
    expect(THEME_CATEGORIES.map((c) => c.id)).toEqual([
      'grida-studio',
      'grida-matieres',
      'architecture-sacree',
      'lumieres',
      'photos-nature',
      'chemins',
    ]);
  });

  it('construit des URL cohérentes avec le format WebP réel', () => {
    for (const theme of PHOTO_THEMES) {
      expect(themePortraitUrl(theme.id)).toBe(
        `/themes/${theme.category}/${theme.id}-portrait.${theme.ext}`,
      );
      expect(themeLandscapeUrl(theme.id)).toBe(
        `/themes/${theme.category}/${theme.id}-landscape.${theme.ext}`,
      );
      expect(themeThumbUrl(theme.id)).toBe(`/themes/${theme.category}/${theme.id}-thumb.webp`);
    }
  });
});

describe('fichiers livrés', () => {
  it('chaque scène possède portrait (832×1248), paysage (1248×832) et vignette (320w) distincts', () => {
    expect(PHOTO_THEME_COUNT).toBe(12);
    for (const theme of PHOTO_THEMES) {
      const base = join(publicDir, theme.category);
      const files = {
        portrait: join(base, `${theme.id}-portrait.${theme.ext}`),
        landscape: join(base, `${theme.id}-landscape.${theme.ext}`),
        thumb: join(base, `${theme.id}-thumb.webp`),
      };
      for (const [kind, file] of Object.entries(files)) {
        expect(existsSync(file), `${kind} manquant : ${file}`).toBe(true);
      }
      expect(imageSize(files.portrait)).toEqual({ w: 832, h: 1248 });
      expect(imageSize(files.landscape)).toEqual({ w: 1248, h: 832 });
      expect(imageSize(files.thumb).w).toBe(320);

      expect(statSync(files.portrait).size).toBeLessThan(900 * 1024);
      expect(statSync(files.landscape).size).toBeLessThan(900 * 1024);
      expect(statSync(files.thumb).size).toBeLessThan(60 * 1024);
      expect(sha(files.portrait)).not.toBe(sha(files.landscape));
    }
  });

  it('le fichier généré est aligné sur les fichiers présents', () => {
    expect(() =>
      execFileSync(process.execPath, ['scripts/themes/import-photo-themes.mjs', '--check'], {
        cwd: root,
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });
});
