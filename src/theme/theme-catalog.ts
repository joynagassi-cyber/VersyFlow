/**
 * Catalogue des thèmes d'image de VersyFlow (46 thèmes professionnels, zéro IA).
 *
 * Réunit deux sources libres de droits haute qualité :
 *   A. Dépôt open-source Grida (`https://github.com/gridaco/grida`, Apache-2.0) — 20 thèmes :
 *      1. `grida-studio`        — Grida · Studio (10 fonds ShaderGradient 3D grainés & onde de soie)
 *      2. `grida-matieres`      — Grida · Verre & Matières (10 sculptures verre 3D, soie, vélin doré & Tahoe)
 *   B. Photographie optique haute résolution (Unsplash, 3000 px+) — 26 photographies :
 *      3. `architecture-sacree` — Architecture & Sanctuaires (8 photographies)
 *      4. `lumieres`            — Lumières & Méditation (6 photographies)
 *      5. `photos-nature`       — Photos · Nature (6 photographies)
 *      6. `chemins`             — Chemins & Horizons (6 photographies)
 *
 * Chaque entrée dispose sur disque de trois variantes WebP vérifiées :
 *   - `/themes/{category}/{id}-portrait.webp`  (832 × 1248, cadrage 2:3)
 *   - `/themes/{category}/{id}-landscape.webp` (1248 × 832, cadrage 3:2)
 *   - `/themes/{category}/{id}-thumb.webp`     (320 × 213, vignette)
 */

import { buildGridaCategories, gridaThemeExt } from './grida-themes';
import { buildPhotoCategories, photoThemeExt } from './photo-themes';
import { buildSacredCategories, sacredThemeExt } from './sacred-themes';

export interface ThemeCatalogEntry {
  id: string;
  name: string;
  category: string;
  /** Dominant hex color — fallback accent until runtime image extraction settles. */
  color: string;
  /** Description éditoriale du sujet ou de la composition. */
  motif: string;
}

export interface ThemeCategory {
  id: string;
  name: string;
  themes: Omit<ThemeCatalogEntry, 'category'>[];
}

const CATEGORY_EN_NAMES: Record<string, string> = {
  'grida-studio': 'Grida · Studio',
  'grida-matieres': 'Grida · Glass & Materials',
  'architecture-sacree': 'Sacred Architecture',
  lumieres: 'Light',
  'photos-nature': 'Photos · Nature',
  chemins: 'Paths',
};

const THEME_EN_NAMES: Record<string, string> = {
  // Grida · Studio
  'gri-onde-soie': 'Silk Wave',
  'gri-bleu-crepuscule': 'Twilight Blue',
  'gri-halo-solaire': 'Solar Halo',
  'gri-brume-iris': 'Pensive Iris',
  'gri-interstella': 'Interstella',
  'gri-nuit-indigo': 'Nightly Indigo',
  'gri-spirale-poudree': 'Blush Spiral',
  'gri-lueur-emeraude': 'Emerald Glow',
  'gri-brume-lavande': 'Lavender Mist',
  'gri-aqua-noir': 'Aqua Noir',
  // Grida · Verre & Matières
  'gri-tahoe-azur': 'Tahoe Crystal Cove',
  'gri-rubans-albatre': 'Alabaster Ribbons',
  'gri-cristal-rosee': 'Crystal Dew',
  'gri-anneau-emeraude': 'Emerald Glass Ring',
  'gri-quartz-rose': 'Rose Quartz Ribbon',
  'gri-arc-nocturne': 'Midnight Sapphire Arc',
  'gri-soie-poudree': 'Blush Satin Silk',
  'gri-nacre-fluide': 'Pearlescent Swirl',
  'gri-prisme-opalin': 'Opaline Prism',
  'gri-velin-or': 'Gilded Vellum',
  // Architecture & Lumières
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
  // Photos · Nature & Chemins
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
 * Catalogue effectif = collections Grida (`gridaco/grida`) en tête, suivies des
 * collections photographiques d'architecture sacrée, lumière, nature & chemins.
 */
export const THEME_CATEGORIES: ThemeCategory[] = [
  ...buildGridaCategories(),
  ...buildSacredCategories(),
  ...buildPhotoCategories(),
];

/** Ensemble aplati des 46 thèmes professionnels (20 Grida + 26 photographies). */
export const ALL_THEMES: ThemeCatalogEntry[] = THEME_CATEGORIES.flatMap((c) =>
  c.themes.map((t) => ({ ...t, category: c.id })),
);

export function findThemeById(id: string | null | undefined): ThemeCatalogEntry | null {
  if (!id) return null;
  return ALL_THEMES.find((t) => t.id === id) ?? null;
}

export function categoryDisplayName(
  cat: Pick<ThemeCategory, 'id' | 'name'>,
  language?: string,
): string {
  if (language?.toLowerCase().startsWith('en')) {
    return CATEGORY_EN_NAMES[cat.id] ?? cat.name;
  }
  return cat.name;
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
  const ext = gridaThemeExt(id) ?? sacredThemeExt(id) ?? photoThemeExt(id) ?? 'webp';
  return `/themes/${category}/${id}-portrait.${ext}`;
}
export function themeLandscapeUrl(id: string): string {
  const category = findThemeById(id)?.category ?? id.split('-')[0];
  const ext = gridaThemeExt(id) ?? sacredThemeExt(id) ?? photoThemeExt(id) ?? 'webp';
  return `/themes/${category}/${id}-landscape.${ext}`;
}
/** Vignette du sélecteur — toujours en WebP. */
export function themeThumbUrl(id: string): string {
  const category = findThemeById(id)?.category ?? id.split('-')[0];
  return `/themes/${category}/${id}-thumb.webp`;
}
