/**
 * Catalogue des thèmes photographiques de VersyFlow.
 *
 * Toutes les illustrations basiques générées par IA ont été retirées au profit
 * exclusif de 26 photographies professionnelles haute résolution authentiques
 * (Unsplash, 3000 px+, zéro génération IA, zéro filigrane), réparties en
 * quatre collections éditoriales :
 *   1. `architecture-sacree` — Architecture & Sanctuaires (8 photographies)
 *   2. `lumieres`            — Lumières & Méditation (6 photographies)
 *   3. `photos-nature`       — Photos · Nature (6 photographies)
 *   4. `chemins`             — Chemins & Horizons (6 photographies)
 *
 * Chaque entrée dispose sur disque de trois variantes WebP vérifiées :
 *   - `/themes/{category}/{id}-portrait.webp`  (832 × 1248, cadrage 2:3)
 *   - `/themes/{category}/{id}-landscape.webp` (1248 × 832, cadrage 3:2)
 *   - `/themes/{category}/{id}-thumb.webp`     (320 × 213, vignette)
 */

import { buildPhotoCategories, photoThemeExt } from './photo-themes';
import { buildSacredCategories, sacredThemeExt } from './sacred-themes';

export interface ThemeCatalogEntry {
  id: string;
  name: string;
  category: string;
  /** Dominant hex color — fallback accent until runtime image extraction settles. */
  color: string;
  /** Description éditoriale du sujet photographié. */
  motif: string;
}

export interface ThemeCategory {
  id: string;
  name: string;
  themes: Omit<ThemeCatalogEntry, 'category'>[];
}

const THEME_EN_NAMES: Record<string, string> = {
  'arc-cathedrale-lumiere': 'Nave of Light',
  'arc-sanctuaire-bois': 'Quiet Sanctuary',
  'arc-vitrail-grace': 'Rose Window & Stained Glass',
  'arc-cloitre-olivier': 'Cloister & Arches',
  'arc-chapelle-colline': 'Vault of Light',
  'arc-chapelle-cotiere': 'Chapel by the Sea',
  'arc-maison-paisible': 'Carved Cloister',
  'arc-arche-jerusalem': 'Stones of Jerusalem',
  'lum-pages-aube': 'Sunlit Pages',
  'lum-veillee-parole': 'Candlelit Study',
  'lum-olivier-or': 'Golden Hour Olive Tree',
  'lum-feuillage-soleil': 'Sunlit Olive Branches',
  'lum-voute-pierre': 'Golden Stone Vault',
  'lum-ciel-etoile': 'Starry Heavens',
  'pho-lac': 'Dolomites Mirror Lake',
  'pho-aube-alpine': 'Alpine Dawn',
  'pho-cervin': 'Matterhorn Reflection',
  'pho-foret-brume': 'Misty Pine Forest',
  'pho-canopee-brume': 'Foggy Boreal Pines',
  'pho-dunes': 'Golden Sand Dunes',
  'pho-sentier-oliviers': 'Olive Grove Path',
  'pho-moisson-or': 'Golden Wheat Path',
  'pho-passage-ancien': 'Ancient Stone Archway',
  'pho-vague': 'Emerald Shoreline',
  'pho-falaise': 'Misty Sea Cliffs',
  'pho-horizon-desert': 'Desert Twilight',
};

/**
 * Catalogue effectif = collections d'architecture sacrée & de lumière en tête,
 * suivies des collections photographiques de nature & de chemins.
 */
export const THEME_CATEGORIES: ThemeCategory[] = [
  ...buildSacredCategories(),
  ...buildPhotoCategories(),
];

/** Ensemble aplati des 26 thèmes photographiques authentiques. */
export const ALL_THEMES: ThemeCatalogEntry[] = THEME_CATEGORIES.flatMap((c) =>
  c.themes.map((t) => ({ ...t, category: c.id })),
);

export function findThemeById(id: string | null | undefined): ThemeCatalogEntry | null {
  if (!id) return null;
  return ALL_THEMES.find((t) => t.id === id) ?? null;
}

export function themeDisplayName(
  entry: Pick<ThemeCatalogEntry, 'id' | 'name'>,
  language?: string,
): string {
  if (language?.toLowerCase().startsWith('en')) {
    return THEME_EN_NAMES[entry.id] ?? entry.name;
  }
  return entry.name;
}

/**
 * True when the given accent value (from the appearance store) points to an
 * image-based theme (as opposed to a plain color preset like 'magenta').
 */
export function isImageTheme(accent: string | null | undefined): boolean {
  return accent != null && findThemeById(accent) != null;
}

/** Image URLs for the catalog. */
export function themePortraitUrl(id: string): string {
  const category = findThemeById(id)?.category ?? id.split('-')[0];
  const ext = sacredThemeExt(id) ?? photoThemeExt(id) ?? 'webp';
  return `/themes/${category}/${id}-portrait.${ext}`;
}
export function themeLandscapeUrl(id: string): string {
  const category = findThemeById(id)?.category ?? id.split('-')[0];
  const ext = sacredThemeExt(id) ?? photoThemeExt(id) ?? 'webp';
  return `/themes/${category}/${id}-landscape.${ext}`;
}
/** Vignette du sélecteur — toujours en WebP. */
export function themeThumbUrl(id: string): string {
  const category = findThemeById(id)?.category ?? id.split('-')[0];
  return `/themes/${category}/${id}-thumb.webp`;
}
