/**
 * Bible reading font registry & typographic scale (Dossier Premium §4, D1–D6).
 *
 * Fonts are self-hosted via @fontsource / @fontsource-variable so VersyFlow
 * remains 100% offline-first: only the default reading family is bundled at
 * startup (`src/main.tsx`), while alternate personalities lazy-load on first
 * selection (`loadBibleFont`).
 *
 * Every reading stack includes `'Noto Serif'` before generic `Georgia, serif`
 * to guarantee West-African Extended Latin coverage (`ɖ ɛ ɔ ŋ ƒ ʋ ɣ` + tones,
 * §4.2 & §4.7).
 */

export interface BibleFontEntry {
  /** Stable id persisted in the appearance store (`bibleFontFamily`). */
  id: string;
  /** Technical or personality display label. */
  label: string;
  /** CSS font-family stack used in the rendered text. */
  family: string;
  /** Named character personality (D1: Lecture, Classique, Raffiné, Littéraire, Lisible). */
  personality?: string;
  /** Human-readable subtitle explaining what the typeface changes in practice (§4.2). */
  subtitle?: string;
  /** i18n keys for personality & subtitle. */
  personalityKey?: string;
  subtitleKey?: string;
}

export const BIBLE_FONTS: BibleFontEntry[] = [
  {
    id: 'literata',
    label: 'Lecture',
    personality: 'Lecture',
    subtitle: 'Confortable et neutre, conçue pour l’écran',
    personalityKey: 'settings.fontPersonality.literata',
    subtitleKey: 'settings.fontSubtitle.literata',
    family: "'Literata Variable', 'Noto Serif', Georgia, serif",
  },
  {
    id: 'source-serif-4',
    label: 'Source Serif 4',
    personality: 'Classique',
    subtitle: 'Équilibrée et posée, sérif d’édition',
    personalityKey: 'settings.fontPersonality.sourceSerif4',
    subtitleKey: 'settings.fontSubtitle.sourceSerif4',
    family: "'Source Serif 4', 'Noto Serif', Georgia, serif",
  },
  {
    id: 'spectral',
    label: 'Spectral',
    personality: 'Raffiné',
    subtitle: 'Élégante et ciselée pour la lecture longue',
    personalityKey: 'settings.fontPersonality.spectral',
    subtitleKey: 'settings.fontSubtitle.spectral',
    family: "'Spectral', 'Noto Serif', Georgia, serif",
  },
  {
    id: 'lora',
    label: 'Lora',
    personality: 'Littéraire',
    subtitle: 'Douce et chaleureuse, tracé calligraphique',
    personalityKey: 'settings.fontPersonality.lora',
    subtitleKey: 'settings.fontSubtitle.lora',
    family: "'Lora', 'Noto Serif', Georgia, serif",
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    personality: 'Lisible',
    subtitle: 'Haute lisibilité, traits francs sur tout écran',
    personalityKey: 'settings.fontPersonality.merriweather',
    subtitleKey: 'settings.fontSubtitle.merriweather',
    family: "'Merriweather', 'Noto Serif', Georgia, serif",
  },
  // Legacy / secondary families preserved so existing saved preferences never break:
  {
    id: 'eb-garamond',
    label: 'EB Garamond',
    family: "'EB Garamond', 'Noto Serif', Georgia, serif",
  },
  {
    id: 'crimson-pro',
    label: 'Crimson Pro',
    family: "'Crimson Pro', 'Noto Serif', Georgia, serif",
  },
  {
    id: 'libre-baskerville',
    label: 'Libre Baskerville',
    family: "'Libre Baskerville', 'Noto Serif', Georgia, serif",
  },
  { id: 'bitter', label: 'Bitter', family: "'Bitter', 'Noto Serif', Georgia, serif" },
  { id: 'noto-serif', label: 'Noto Serif', family: "'Noto Serif', Georgia, serif" },
  // Playfair Display retired from passage choices (§4.1/§4.2: high-contrast display face), kept only for legacy reads:
  {
    id: 'playfair-display',
    label: 'Playfair Display',
    family: "'Playfair Display', 'Noto Serif', Georgia, serif",
  },
];

export const DEFAULT_BIBLE_FONT_ID = 'source-serif-4';

/**
 * D5 — 5 named reading size steps (rem-based for Dynamic Type / OS scaling,
 * coupled with line-height and an optical-size `opsz` ceiling for low vision).
 */
export interface ReadingSizeStep {
  id: 'compact' | 'confort' | 'lecture' | 'ample' | 'large';
  labelKey: string;
  defaultLabel: string;
  sizePx: number;
  sizeRem: number;
  lineHeight: number;
  /** Capped at 20 on XL so variable serifs do not thin out for low-vision readers (§4.2). */
  opsz: number;
}

export const READING_SIZE_STEPS: ReadingSizeStep[] = [
  {
    id: 'compact',
    labelKey: 'settings.sizeStep.compact',
    defaultLabel: 'Compact',
    sizePx: 16,
    sizeRem: 1,
    lineHeight: 1.58,
    opsz: 16,
  },
  {
    id: 'confort',
    labelKey: 'settings.sizeStep.confort',
    defaultLabel: 'Confort',
    sizePx: 18,
    sizeRem: 1.125,
    lineHeight: 1.64,
    opsz: 18,
  },
  {
    id: 'lecture',
    labelKey: 'settings.sizeStep.lecture',
    defaultLabel: 'Lecture',
    sizePx: 19,
    sizeRem: 1.1875,
    lineHeight: 1.68,
    opsz: 19,
  },
  {
    id: 'ample',
    labelKey: 'settings.sizeStep.ample',
    defaultLabel: 'Ample',
    sizePx: 21,
    sizeRem: 1.3125,
    lineHeight: 1.72,
    opsz: 21,
  },
  {
    id: 'large',
    labelKey: 'settings.sizeStep.large',
    defaultLabel: 'Très grand',
    sizePx: 24,
    sizeRem: 1.5,
    lineHeight: 1.75,
    opsz: 20,
  },
];

export function findNearestSizeStep(sizePx: number): ReadingSizeStep {
  let best = READING_SIZE_STEPS[2];
  let bestDiff = Math.abs(sizePx - best.sizePx);
  for (const step of READING_SIZE_STEPS) {
    const diff = Math.abs(sizePx - step.sizePx);
    if (diff < bestDiff) {
      best = step;
      bestDiff = diff;
    }
  }
  return best;
}

/**
 * D3 — Automatic verse layout by canonical book genre:
 *  - Poetic & wisdom books -> `'blocks'` (one verse per line)
 *  - Narrative, prophetic prose, gospels & epistles -> `'flow'` (continuous prose)
 */
export const POETIC_BOOK_IDS = new Set([
  'job',
  'psa',
  'pro',
  'prov',
  'ecc',
  'eccl',
  'sng',
  'cant',
  'lam',
  'lament',
]);

export function resolveVerseLayout(
  preference: 'auto' | 'flow' | 'blocks',
  bookId?: string | null,
): 'flow' | 'blocks' {
  if (preference === 'blocks') return 'blocks';
  if (preference === 'flow') return 'flow';
  if (bookId && POETIC_BOOK_IDS.has(bookId.toLowerCase())) {
    return 'blocks';
  }
  return 'flow';
}

/** Lazy-load the given @fontsource family. Source Serif 4 is statically imported in `src/main.tsx`. */
const FONT_MODULES: Record<string, () => Promise<unknown>> = {
  literata: () => import('@fontsource-variable/literata/opsz.css'),
  'source-serif-4': () => Promise.resolve(),
  lora: () => import('@fontsource/lora/400.css'),
  'eb-garamond': () => import('@fontsource/eb-garamond/400.css'),
  'crimson-pro': () => import('@fontsource/crimson-pro/400.css'),
  'libre-baskerville': () => import('@fontsource/libre-baskerville/400.css'),
  spectral: () => import('@fontsource/spectral/400.css'),
  bitter: () => import('@fontsource/bitter/400.css'),
  merriweather: () => import('@fontsource/merriweather/400.css'),
  'noto-serif': () => import('@fontsource/noto-serif/400.css'),
  'playfair-display': () => import('@fontsource/playfair-display/400.css'),
};

export function findBibleFont(id: string | null | undefined): BibleFontEntry {
  return (
    BIBLE_FONTS.find((f) => f.id === id) ?? BIBLE_FONTS.find((f) => f.id === DEFAULT_BIBLE_FONT_ID)!
  );
}

export function loadBibleFont(id: string): Promise<void> {
  const load = FONT_MODULES[id];
  if (!load) return Promise.resolve();
  return load().then(() => undefined);
}

export interface ReadingVars {
  family: string;
  /** Nominal px step (converted to `rem` on `<html>` so OS Dynamic Type scales naturally). */
  size: number;
  /** Unitless multiplier */
  lineHeight: number;
  /** em */
  letterSpacing: number;
  /** Column width in `ch` (45..75 characters, D5). */
  lineLength: number;
  /** Optical size axis value (`opsz`), capped for low vision (§4.2). */
  opsz?: number;
}

/**
 * Write the live reading values onto `<html>` as `--reading-*` vars, and
 * unify `--font-serif` with the active reading voice (D2: single serif voice).
 */
export function applyReadingVars(vars: ReadingVars): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const step = findNearestSizeStep(vars.size);
  const opsz = vars.opsz ?? step.opsz;
  root.style.setProperty('--reading-font-family', vars.family);
  root.style.setProperty('--font-serif', vars.family);
  root.style.setProperty('--reading-font-size', `${Number((vars.size / 16).toFixed(4))}rem`);
  root.style.setProperty('--reading-font-opsz', String(opsz));
  root.style.setProperty('--reading-line-height', String(vars.lineHeight));
  root.style.setProperty('--reading-letter-spacing', `${vars.letterSpacing}em`);
  root.style.setProperty('--reading-line-length', `${vars.lineLength}ch`);
}

export interface UiFontEntry {
  id: string;
  label: string;
  family: string;
  style: string;
}

export const UI_FONTS: UiFontEntry[] = [
  { id: 'system', label: 'Police du thème', family: '', style: 'Interface système native' },
  {
    id: 'playfair-display',
    label: 'Playfair — Éditorial',
    family: "'Playfair Display', Georgia, serif",
    style: 'Élégant, haut de gamme',
  },
  {
    id: 'lora',
    label: 'Lora — Littéraire',
    family: "'Lora', Georgia, serif",
    style: 'Doux et chaleureux',
  },
  {
    id: 'spectral',
    label: 'Spectral — Raffiné',
    family: "'Spectral', Georgia, serif",
    style: 'Fin et précieux',
  },
  {
    id: 'crimson-pro',
    label: 'Crimson — Classique',
    family: "'Crimson Pro', Georgia, serif",
    style: 'Traditionnel et noble',
  },
  {
    id: 'merriweather',
    label: 'Merriweather — Lecture',
    family: "'Merriweather', Georgia, serif",
    style: 'Robuste et lisible',
  },
];

export function findUiFont(id: string | null | undefined): UiFontEntry {
  return UI_FONTS.find((f) => f.id === id) ?? UI_FONTS[0];
}

export function uiFontFamilyOf(id: string | null | undefined): string | undefined {
  const font = findUiFont(id);
  return font.id === 'system' || !font.family ? undefined : font.family;
}

/** Preserved for theme resolution compatibility; D2 removes the separate UI font picker from Settings. */
export const APPEARANCE_UI_FONTS = UI_FONTS.filter((font) =>
  ['system', 'lora', 'spectral'].includes(font.id),
);

/** D1 — 5 named reading personalities (Playfair Display excluded from body passages). */
export const READING_PERSONALITIES = BIBLE_FONTS.filter((font) =>
  ['literata', 'source-serif-4', 'spectral', 'lora', 'merriweather'].includes(font.id),
);
export const APPEARANCE_READING_FONTS = READING_PERSONALITIES;
