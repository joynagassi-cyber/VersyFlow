/**
 * Highlight store — surlignages de versets, avec palette chromatique de 20 teintes.
 *
 * Chaque identifiant (`gold`, `yellow`, `blue`, `white`, `black`…) correspond
 * dans `src/styles/globals.css` à :
 *   - une pastille ronde franche (`--hl-<id>`) pour l'indicateur et le sélecteur,
 *   - un lavis translucide calibré séparément pour les surfaces claires et
 *     sombres (`--hl-wash-<id>`) afin que la texture du papier, du dégradé ou
 *     du thème image traverse le surlignage tout en préservant la lisibilité.
 *
 * Migration : l'ancien format tableau (`string[]`) et les anciens identifiants
 * (`accent`, `leaf`, `lagoon`, `sky`, `indigo`, `violet`, `coral`, `rose`,
 * `amber`, `sand`) sont convertis sans perte vers leur équivalent direct.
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
  return (
    typeof value === 'string' &&
    (HIGHLIGHT_COLOR_IDS as readonly string[]).includes(value)
  );
}

export interface HighlightState {
  /** Clés de versets surlignées (`bookId:ch:verse`) — conservé pour les compteurs. */
  keys: string[];
  /** Clé → couleur. C'est la source de vérité. */
  marks: Record<string, HighlightColorId>;
  /** Dernière teinte choisie par l'utilisateur comme couleur préférée. */
  preferredColor: HighlightColorId;
  /** Applique une couleur à plusieurs versets d'un coup. */
  mark: (keys: string[], color?: HighlightColorId) => void;
  /** Mémorise la couleur préférée de l'utilisateur. */
  setPreferredColor: (color: HighlightColorId) => void;
  /** Retire le surlignage de plusieurs versets. */
  clear: (keys: string[]) => void;
  /** Bascule un verset (compatibilité : un seul verset à la fois). */
  toggle: (key: string, color?: HighlightColorId) => void;
  colorOf: (key: string) => HighlightColorId | null;
  has: (key: string) => boolean;
}

interface PersistedV2 {
  v: 2;
  marks: Record<string, HighlightColorId>;
  preferredColor?: HighlightColorId;
}

/** Relit l'ancien format (tableau) comme le nouveau (objet versionné). */
export function parseStoredHighlights(
  raw: string | null,
): Record<string, HighlightColorId> {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }

  if (Array.isArray(parsed)) {
    const out: Record<string, HighlightColorId> = {};
    for (const key of parsed) {
      if (typeof key === 'string') out[key] = DEFAULT_HIGHLIGHT_COLOR;
    }
    return out;
  }

  if (parsed && typeof parsed === 'object' && 'marks' in parsed) {
    const source = (parsed as PersistedV2).marks;
    const out: Record<string, HighlightColorId> = {};
    if (source && typeof source === 'object') {
      for (const [key, value] of Object.entries(source)) {
        if (isHighlightColor(value)) {
          out[key] = value;
        } else if (typeof value === 'string' && value in LEGACY_COLOR_MAP) {
          out[key] = LEGACY_COLOR_MAP[value];
        } else {
          out[key] = DEFAULT_HIGHLIGHT_COLOR;
        }
      }
    }
    return out;
  }

  return {};
}

function loadInitialPreferredColor(): HighlightColorId {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? null;
    if (!raw) return DEFAULT_HIGHLIGHT_COLOR;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'preferredColor' in parsed
    ) {
      const candidate = (parsed as PersistedV2).preferredColor;
      if (isHighlightColor(candidate)) return candidate;
      if (typeof candidate === 'string' && candidate in LEGACY_COLOR_MAP) {
        return LEGACY_COLOR_MAP[candidate];
      }
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_HIGHLIGHT_COLOR;
}

function loadInitial(): Record<string, HighlightColorId> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? null;
    return parseStoredHighlights(raw);
  } catch {
    return {};
  }
}

function persist(
  marks: Record<string, HighlightColorId>,
  preferredColor: HighlightColorId,
): void {
  const payload = JSON.stringify({
    v: 2,
    marks,
    preferredColor,
  } satisfies PersistedV2);
  try {
    localStorage.setItem(STORAGE_KEY, payload);
  } catch {
    /* ignore */
  }
  void storage.set(STORAGE_KEY, payload);
}

const initial = loadInitial();
const initialPreferredColor = loadInitialPreferredColor();

export const useHighlightStore = create<HighlightState>((set, get) => {
  const write = (
    marks: Record<string, HighlightColorId>,
    preferredColor: HighlightColorId = get().preferredColor,
  ) => {
    set({ marks, keys: Object.keys(marks), preferredColor });
    persist(marks, preferredColor);
  };

  return {
    marks: initial,
    keys: Object.keys(initial),
    preferredColor: initialPreferredColor,

    mark: (verseKeys, color = DEFAULT_HIGHLIGHT_COLOR) => {
      if (verseKeys.length === 0) return;
      const next = { ...get().marks };
      for (const key of verseKeys) next[key] = color;
      write(next, color);
    },

    setPreferredColor: (color) => {
      set({ preferredColor: color });
      persist(get().marks, color);
    },

    clear: (verseKeys) => {
      if (verseKeys.length === 0) return;
      const next = { ...get().marks };
      let changed = false;
      for (const key of verseKeys) {
        if (key in next) {
          delete next[key];
          changed = true;
        }
      }
      if (changed) write(next);
    },

    toggle: (key, color = DEFAULT_HIGHLIGHT_COLOR) => {
      const next = { ...get().marks };
      if (key in next) delete next[key];
      else next[key] = color;
      write(next);
    },

    colorOf: (key) => get().marks[key] ?? null,
    has: (key) => key in get().marks,
  };
});
