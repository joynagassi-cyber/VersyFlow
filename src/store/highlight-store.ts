/**
 * Highlight store — surlignages de versets, avec palette chromatique de 34 teintes.
 *
 * Chaque identifiant (`gold`, `yellow`, `blue`, `white`, `black`…) correspond
 * dans `src/styles/globals.css` à :
 *   - une pastille ronde franche (`--hl-<id>`) pour l'indicateur et le sélecteur,
 *   - un lavis translucide calibré séparément pour les surfaces claires et
 *     sombres (`--hl-wash-<id>`) afin que la texture du papier, du dégradé ou
 *     du thème image traverse le surlignage tout en préservant la lisibilité.
 *
 * Le format v3 ajoute la date et la traduction d'origine à chaque surlignage.
 * Les formats v1/v2 restent lisibles ; leurs métadonnées absentes ne sont pas
 * inventées lors de la migration.
 */

import { create } from 'zustand';
import { MmkvStorage } from '@/infrastructure/storage';

const storage = new MmkvStorage();
const STORAGE_KEY = 'versyflow:highlights';

/**
 * Les trente-quatre couleurs de surlignage : la palette lumineuse de référence
 * en tête de rail, suivie de nuances éditoriales pastel et minérales harmonisées.
 */
export const HIGHLIGHT_COLOR_IDS = [
  'gold',
  'yellow',
  'orange',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
  'red',
  'champagne',
  'honey',
  'peach',
  'apricot',
  'maroon',
  'blush',
  'magenta',
  'orchid',
  'lavender',
  'periwinkle',
  'navy',
  'azure',
  'cyan',
  'mint',
  'emerald',
  'sage',
  'lime',
  'olive',
  'terracotta',
  'brown',
  'white',
  'silver',
  'gray',
  'slate',
  'black',
] as const;

export type HighlightColorId = (typeof HIGHLIGHT_COLOR_IDS)[number];
export const DEFAULT_HIGHLIGHT_COLOR: HighlightColorId = 'gold';

export const HIGHLIGHT_THEMES = [
  { id: 'gold', labelKey: 'bible.highlightColors.gold' },
  { id: 'yellow', labelKey: 'bible.highlightColors.yellow' },
  { id: 'orange', labelKey: 'bible.highlightColors.orange' },
  { id: 'green', labelKey: 'bible.highlightColors.green' },
  { id: 'teal', labelKey: 'bible.highlightColors.teal' },
  { id: 'blue', labelKey: 'bible.highlightColors.blue' },
  { id: 'purple', labelKey: 'bible.highlightColors.purple' },
  { id: 'pink', labelKey: 'bible.highlightColors.pink' },
  { id: 'red', labelKey: 'bible.highlightColors.red' },
  { id: 'champagne', labelKey: 'bible.highlightColors.champagne' },
  { id: 'honey', labelKey: 'bible.highlightColors.honey' },
  { id: 'peach', labelKey: 'bible.highlightColors.peach' },
  { id: 'apricot', labelKey: 'bible.highlightColors.apricot' },
  { id: 'maroon', labelKey: 'bible.highlightColors.maroon' },
  { id: 'blush', labelKey: 'bible.highlightColors.blush' },
  { id: 'magenta', labelKey: 'bible.highlightColors.magenta' },
  { id: 'orchid', labelKey: 'bible.highlightColors.orchid' },
  { id: 'lavender', labelKey: 'bible.highlightColors.lavender' },
  { id: 'periwinkle', labelKey: 'bible.highlightColors.periwinkle' },
  { id: 'navy', labelKey: 'bible.highlightColors.navy' },
  { id: 'azure', labelKey: 'bible.highlightColors.azure' },
  { id: 'cyan', labelKey: 'bible.highlightColors.cyan' },
  { id: 'mint', labelKey: 'bible.highlightColors.mint' },
  { id: 'emerald', labelKey: 'bible.highlightColors.emerald' },
  { id: 'sage', labelKey: 'bible.highlightColors.sage' },
  { id: 'lime', labelKey: 'bible.highlightColors.lime' },
  { id: 'olive', labelKey: 'bible.highlightColors.olive' },
  { id: 'terracotta', labelKey: 'bible.highlightColors.terracotta' },
  { id: 'brown', labelKey: 'bible.highlightColors.brown' },
  { id: 'white', labelKey: 'bible.highlightColors.white' },
  { id: 'silver', labelKey: 'bible.highlightColors.silver' },
  { id: 'gray', labelKey: 'bible.highlightColors.gray' },
  { id: 'slate', labelKey: 'bible.highlightColors.slate' },
  { id: 'black', labelKey: 'bible.highlightColors.black' },
] as const satisfies ReadonlyArray<{ id: HighlightColorId; labelKey: string }>;

const LEGACY_COLOR_MAP: Readonly<Record<string, HighlightColorId>> = {
  accent: 'gold',
  amber: 'orange',
  coral: 'red',
  rose: 'magenta',
  leaf: 'green',
  lagoon: 'teal',
  sky: 'blue',
  indigo: 'navy',
  violet: 'purple',
  sand: 'brown',
};

export function isHighlightColor(value: unknown): value is HighlightColorId {
  return typeof value === 'string' && (HIGHLIGHT_COLOR_IDS as readonly string[]).includes(value);
}

export interface HighlightDetails {
  /** Millisecond timestamp; `null` when the legacy record had no date. */
  createdAt: number | null;
  /** Translation used when the highlight was first created; `null` if unknown. */
  translationId: string | null;
}

export interface HighlightState {
  /** Clés de versets surlignées (`bookId:ch:verse`) — conservé pour les compteurs. */
  keys: string[];
  /** Clé → couleur. C'est la source de vérité. */
  marks: Record<string, HighlightColorId>;
  /** Clé → date et traduction d'origine (format v3). */
  details: Record<string, HighlightDetails>;
  /** Dernière teinte choisie par l'utilisateur comme couleur préférée. */
  preferredColor: HighlightColorId;
  /** Applique une couleur à plusieurs versets d'un coup. */
  mark: (keys: string[], color?: HighlightColorId, translationId?: string) => void;
  /** Mémorise la couleur préférée de l'utilisateur. */
  setPreferredColor: (color: HighlightColorId) => void;
  /** Retire le surlignage de plusieurs versets. */
  clear: (keys: string[]) => void;
  /** Bascule un verset (compatibilité : un seul verset à la fois). */
  toggle: (key: string, color?: HighlightColorId, translationId?: string) => void;
  colorOf: (key: string) => HighlightColorId | null;
  has: (key: string) => boolean;
}

interface PersistedV3 {
  v: 3;
  marks: Record<string, HighlightColorId>;
  details: Record<string, HighlightDetails>;
  preferredColor?: HighlightColorId;
}

export interface ParsedStoredHighlights {
  marks: Record<string, HighlightColorId>;
  details: Record<string, HighlightDetails>;
  preferredColor: HighlightColorId;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function parseJson(raw: string | null): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function parseMarks(parsed: unknown): Record<string, HighlightColorId> {
  if (Array.isArray(parsed)) {
    const out: Record<string, HighlightColorId> = {};
    for (const key of parsed) {
      if (typeof key === 'string') out[key] = DEFAULT_HIGHLIGHT_COLOR;
    }
    return out;
  }

  if (!isRecord(parsed) || !('marks' in parsed)) return {};
  const source = parsed.marks;
  const out: Record<string, HighlightColorId> = {};
  if (!isRecord(source)) return out;
  for (const [key, value] of Object.entries(source)) {
    if (isHighlightColor(value)) {
      out[key] = value;
    } else if (typeof value === 'string' && value in LEGACY_COLOR_MAP) {
      out[key] = LEGACY_COLOR_MAP[value];
    } else {
      out[key] = DEFAULT_HIGHLIGHT_COLOR;
    }
  }
  return out;
}

function parseDetails(
  source: unknown,
  marks: Record<string, HighlightColorId>,
): Record<string, HighlightDetails> {
  if (!isRecord(source)) return {};
  const out: Record<string, HighlightDetails> = {};
  for (const [key, rawDetail] of Object.entries(source)) {
    if (!(key in marks) || !isRecord(rawDetail)) continue;
    const createdAt =
      typeof rawDetail.createdAt === 'number' &&
      Number.isFinite(rawDetail.createdAt) &&
      rawDetail.createdAt >= 0
        ? rawDetail.createdAt
        : null;
    const translationId =
      typeof rawDetail.translationId === 'string' &&
      /^[a-z0-9_-]{1,100}$/i.test(rawDetail.translationId)
        ? rawDetail.translationId
        : null;
    if (createdAt !== null || translationId !== null) {
      out[key] = { createdAt, translationId };
    }
  }
  return out;
}

function parsePreferredColor(parsed: unknown): HighlightColorId {
  if (!isRecord(parsed)) return DEFAULT_HIGHLIGHT_COLOR;
  const candidate = parsed.preferredColor;
  if (isHighlightColor(candidate)) return candidate;
  return typeof candidate === 'string' && candidate in LEGACY_COLOR_MAP
    ? LEGACY_COLOR_MAP[candidate]
    : DEFAULT_HIGHLIGHT_COLOR;
}

/** Lit les anciens tableaux v1 et les formats versionnés v2/v3 sans perte. */
export function parseStoredHighlightData(raw: string | null): ParsedStoredHighlights {
  const parsed = parseJson(raw);
  const marks = parseMarks(parsed);
  return {
    marks,
    details: isRecord(parsed) ? parseDetails(parsed.details, marks) : {},
    preferredColor: parsePreferredColor(parsed),
  };
}

/** Compatibilité avec les appelants qui n'ont besoin que de la carte de couleurs. */
export function parseStoredHighlights(raw: string | null): Record<string, HighlightColorId> {
  return parseStoredHighlightData(raw).marks;
}

function loadInitialData(): ParsedStoredHighlights {
  try {
    return parseStoredHighlightData(localStorage.getItem(STORAGE_KEY) ?? null);
  } catch {
    return {
      marks: {},
      details: {},
      preferredColor: DEFAULT_HIGHLIGHT_COLOR,
    };
  }
}

function persist(
  marks: Record<string, HighlightColorId>,
  details: Record<string, HighlightDetails>,
  preferredColor: HighlightColorId,
): void {
  const payload = JSON.stringify({
    v: 3,
    marks,
    details,
    preferredColor,
  } satisfies PersistedV3);
  try {
    localStorage.setItem(STORAGE_KEY, payload);
  } catch {
    /* ignore */
  }
  void storage.set(STORAGE_KEY, payload);
}

function validTranslationId(value: string | undefined): string | null {
  return typeof value === 'string' && /^[a-z0-9_-]{1,100}$/i.test(value) ? value : null;
}

const initial = loadInitialData();

export const useHighlightStore = create<HighlightState>((set, get) => {
  const write = (
    marks: Record<string, HighlightColorId>,
    details: Record<string, HighlightDetails> = get().details ?? {},
    preferredColor: HighlightColorId = get().preferredColor,
  ) => {
    set({ marks, keys: Object.keys(marks), details, preferredColor });
    persist(marks, details, preferredColor);
  };

  return {
    marks: initial.marks,
    keys: Object.keys(initial.marks),
    details: initial.details,
    preferredColor: initial.preferredColor,

    mark: (verseKeys, color = DEFAULT_HIGHLIGHT_COLOR, translationId) => {
      if (verseKeys.length === 0) return;
      const state = get();
      const nextMarks = { ...state.marks };
      const nextDetails = { ...(state.details ?? {}) };
      const createdAt = Date.now();
      for (const key of verseKeys) {
        const isNew = !(key in nextMarks);
        nextMarks[key] = color;
        if (isNew) {
          nextDetails[key] = {
            createdAt,
            translationId: validTranslationId(translationId),
          };
        }
      }
      write(nextMarks, nextDetails, color);
    },

    setPreferredColor: (color) => {
      const state = get();
      set({ preferredColor: color });
      persist(state.marks, state.details ?? {}, color);
    },

    clear: (verseKeys) => {
      if (verseKeys.length === 0) return;
      const state = get();
      const nextMarks = { ...state.marks };
      const nextDetails = { ...(state.details ?? {}) };
      let changed = false;
      for (const key of verseKeys) {
        if (key in nextMarks) {
          delete nextMarks[key];
          changed = true;
        }
        if (key in nextDetails) {
          delete nextDetails[key];
          changed = true;
        }
      }
      if (changed) write(nextMarks, nextDetails);
    },

    toggle: (key, color = DEFAULT_HIGHLIGHT_COLOR, translationId) => {
      if (key in get().marks) get().clear([key]);
      else get().mark([key], color, translationId);
    },

    colorOf: (key) => get().marks[key] ?? null,
    has: (key) => key in get().marks,
  };
});
