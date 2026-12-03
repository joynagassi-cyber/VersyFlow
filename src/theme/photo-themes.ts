/**
 * Catégories photographiques (« Photos · Nature » & « Chemins ») injectées dans
 * le catalogue de thèmes.
 *
 * Dérivées exclusivement des photographies haute résolution réelles importées
 * via `scripts/themes/import-photo-themes.mjs`.
 */
import { PHOTO_THEMES } from './photo-themes.generated';
import type { PhotoThemeFormat } from './photo-themes-types';
import type { ThemeCategory } from './theme-catalog';

const PHOTO_CATEGORY_NAMES: Record<string, string> = {
  'photos-nature': 'Photos · Nature',
  chemins: 'Chemins',
};

const PHOTO_CATEGORY_ORDER = ['photos-nature', 'chemins'];

export function buildPhotoCategories(): ThemeCategory[] {
  return PHOTO_CATEGORY_ORDER.map((category) => {
    const files = PHOTO_THEMES.filter((t) => t.category === category);
    return {
      id: category,
      name: PHOTO_CATEGORY_NAMES[category] ?? category,
      themes: files.map(({ id, name, color, motif }) => ({ id, name, color, motif })),
    };
  }).filter((c) => c.themes.length > 0);
}

export function photoThemeExt(id: string | null | undefined): PhotoThemeFormat | null {
  if (!id) return null;
  return PHOTO_THEMES.find((t) => t.id === id)?.ext ?? null;
}

export const PHOTO_THEME_COUNT = PHOTO_THEMES.length;
