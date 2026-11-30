/**
 * Thèmes officiels Grida (`gridaco/grida`, Apache-2.0) — contrat de fichiers et d'intégration.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  THEME_CATEGORIES,
  categoryDisplayName,
  themeDisplayName,
  themeLandscapeUrl,
  themePortraitUrl,
  themeThumbUrl,
} from '@/theme/theme-catalog';
import { GRIDA_THEMES } from '@/theme/grida-themes.generated';
import { GRIDA_THEME_COUNT, buildGridaCategories } from '@/theme/grida-themes';
import { GRIDA_SCENES } from '../../scripts/themes/grida-scenes.mjs';

const root = join(__dirname, '..', '..');
const publicDir = join(root, 'public', 'themes');

function webpSize(file: string): { w: number; h: number } {
  const d = readFileSync(file);
  if (d.toString('ascii', 0, 4) !== 'RIFF' || d.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error(`format WebP attendu : ${file}`);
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

describe('collections officielles Grida (gridaco/grida, Apache-2.0)', () => {
  it('définit 20 thèmes professionnels (10 Grida · Studio + 10 Grida · Verre & Matières)', () => {
    expect(GRIDA_SCENES).toHaveLength(20);
    expect(GRIDA_SCENES.filter((s) => s.category === 'grida-studio')).toHaveLength(10);
    expect(GRIDA_SCENES.filter((s) => s.category === 'grida-matieres')).toHaveLength(10);
    const ids = GRIDA_SCENES.map((s) => s.id);
    expect(new Set(ids).size).toBe(20);
    expect(ids.every((id) => /^gri-[a-z0-9-]+$/.test(id))).toBe(true);
  });

  it('place Grida · Studio et Grida · Verre & Matières en tête du catalogue et les localise FR/EN', () => {
    const grida = buildGridaCategories();
    expect(grida).toHaveLength(2);
    expect(THEME_CATEGORIES[0].id).toBe('grida-studio');
    expect(THEME_CATEGORIES[1].id).toBe('grida-matieres');
    expect(categoryDisplayName(grida[0], 'fr')).toBe('Grida · Studio');
    expect(categoryDisplayName(grida[1], 'en')).toBe('Grida · Glass & Materials');
    for (const scene of GRIDA_SCENES) {
      expect(themeDisplayName(scene, 'fr')).toBeTruthy();
      expect(themeDisplayName(scene, 'en')).toBeTruthy();
    }
  });

  it('livre les 60 fichiers WebP (1248×832 paysage, 832×1248 portrait, 320w vignette)', () => {
    expect(GRIDA_THEME_COUNT).toBe(20);
    for (const theme of GRIDA_THEMES) {
      const base = join(publicDir, theme.category);
      const portrait = join(base, `${theme.id}-portrait.${theme.ext}`);
      const landscape = join(base, `${theme.id}-landscape.${theme.ext}`);
      const thumb = join(base, `${theme.id}-thumb.webp`);
      expect(existsSync(portrait)).toBe(true);
      expect(existsSync(landscape)).toBe(true);
      expect(existsSync(thumb)).toBe(true);
      expect(webpSize(portrait)).toEqual({ w: 832, h: 1248 });
      expect(webpSize(landscape)).toEqual({ w: 1248, h: 832 });
      expect(webpSize(thumb).w).toBe(320);
      expect(sha(portrait)).not.toBe(sha(landscape));
      expect(statSync(portrait).size).toBeGreaterThan(8_000);
      expect(statSync(landscape).size).toBeGreaterThan(8_000);
      expect(themePortraitUrl(theme.id)).toBe(`/themes/${theme.category}/${theme.id}-portrait.webp`);
      expect(themeLandscapeUrl(theme.id)).toBe(`/themes/${theme.category}/${theme.id}-landscape.webp`);
      expect(themeThumbUrl(theme.id)).toBe(`/themes/${theme.category}/${theme.id}-thumb.webp`);
    }
  });

  it('maintient grida-themes.generated.ts synchronisé avec le disque (--check)', () => {
    execFileSync('node', ['scripts/themes/import-grida-themes.mjs', '--check'], {
      cwd: root,
      stdio: 'pipe',
    });
  });
});
