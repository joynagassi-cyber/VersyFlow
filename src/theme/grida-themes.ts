/**
 * Collections officielles issues du dépôt open-source Grida (`gridaco/grida`,
 * licence Apache-2.0) :
 *   - `grida-studio`   — Grida · Studio (fonds ShaderGradient 3D grainés & onde de soie)
 *   - `grida-matieres` — Grida · Verre & Matières (verre sculptural 3D, soie, vélin doré & Tahoe)
 */
import { GRIDA_THEMES } from './grida-themes.generated';
import type { PhotoThemeFormat } from './photo-themes-types';
import type { ThemeCategory } from './theme-catalog';

const GRIDA_CATEGORY_NAMES: Record<string, string> = {
  'grida-studio': 'Grida · Studio',
  'grida-matieres': 'Grida · Verre & Matières',
};

const GRIDA_CATEGORY_ORDER = ['grida-studio', 'grida-matieres'];

export function buildGridaCategories(): ThemeCategory[] {
  return GRIDA_CATEGORY_ORDER.map((category) => {
    const files = GRIDA_THEMES.filter((t) => t.category === category);
    return {
      id: category,
      name: GRIDA_CATEGORY_NAMES[category] ?? category,
      themes: files.map(({ id, name, color, motif }) => ({ id, name, color, motif })),
    };
  }).filter((c) => c.themes.length > 0);
}

export function gridaThemeExt(id: string | null | undefined): PhotoThemeFormat | null {
  if (!id) return null;
  return GRIDA_THEMES.find((t) => t.id === id)?.ext ?? null;
}

export const GRIDA_THEME_COUNT = GRIDA_THEMES.length;
