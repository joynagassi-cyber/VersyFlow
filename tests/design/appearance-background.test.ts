import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ALL_THEMES, themeThumbUrl } from '@/theme/theme-catalog';
import { GRIDA_THEME_COUNT } from '@/theme/grida-themes';
import { PHOTO_THEME_COUNT } from '@/theme/photo-themes';
import { SACRED_THEME_COUNT } from '@/theme/sacred-themes';
import {
  DARK_GRADIENTS,
  LIGHT_GRADIENTS,
  MESH_GRADIENTS,
} from '@/theme/gradients';

describe('onglet Fond', () => {
  const screen = readFileSync('app/settings/appearance.tsx', 'utf8');
  it('utilise un aperçu de lecture sans monter une deuxième page ni charger les données personnelles', () => {
    expect(screen).toContain('data-appearance-reading-preview');
    expect(screen).not.toContain('<HomeScreen');
    expect(screen).toContain('fontSize: bibleFontSize');
    expect(screen).toContain('settingsPolish.liveAppearance');
    expect(screen).not.toContain('setThemeMode(previewMode)');
  });
  it('propose 12 dégradés mesh Mode Clair et 12 dégradés mesh Mode Sombre (24 au total)', () => {
    expect(LIGHT_GRADIENTS).toHaveLength(12);
    expect(DARK_GRADIENTS).toHaveLength(12);
    expect(MESH_GRADIENTS).toHaveLength(24);
    expect(LIGHT_GRADIENTS.every((g) => g.mode === 'light')).toBe(true);
    expect(DARK_GRADIENTS.every((g) => g.mode === 'dark')).toBe(true);
    expect(screen).toContain('!BACKGROUND_GRADIENTS.some');
    expect(screen).toContain("setBackgroundType('none')");
    expect(screen).toContain('gradientFilter');
  });
  it('propose des miniatures WebP vérifiées pour les 46 thèmes professionnels (20 Grida + 26 photographies, 0 image manquante)', () => {
    expect(ALL_THEMES).toHaveLength(
      GRIDA_THEME_COUNT + PHOTO_THEME_COUNT + SACRED_THEME_COUNT,
    );
    expect(ALL_THEMES).toHaveLength(46);
    for (const theme of ALL_THEMES) {
      const webp = `public${themeThumbUrl(theme.id)}`;
      expect(existsSync(webp), webp).toBe(true);
    }
    expect(screen).toContain('disabled={!available}');
    expect(screen).toContain('loading="lazy"');
    expect(screen).toContain('<picture>');
  });
});
