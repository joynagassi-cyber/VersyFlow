/**
 * Appearance Settings Store (Zustand).
 * Persists display preferences (theme mode, accent, font size, verse numbers,
 * reminders) so user choices survive restarts.
 */

import { create } from 'zustand';
import { MmkvStorage } from '@/infrastructure/storage';
import { DEFAULT_ACCENT, type AccentKey } from '@/theme/theme-presets';
import { DEFAULT_APP_ICON_ID } from '@/theme/app-icons';
import { DEFAULT_VENDORED_PRESET_ID } from '@/theme/vendored-themes';
import { findFixedAccent } from '@/theme/fixed-accents';

const storage = new MmkvStorage();

const STORAGE_KEY = 'versyflow:appearance:settings';

export type ThemeMode = 'light' | 'dark' | 'system';
export type BibleVerseLayout = 'auto' | 'flow' | 'blocks';
export type MotionLevel = 'system' | 'full' | 'reduced' | 'none';

export type GlassSettings = {
  bgBlur: number;
  glassBlur: number;
  glassAlpha: number;
  veilAlpha: number;
};
/**
 * Réglages de verre et de fond.
 *
 * Le fond portait auparavant `bgBlur: 10` et `veilAlpha: 100` : l'image était
 * floutée de 10 px PUIS recouverte d'un voile noir opaque. Autrement dit, on
 * retouchait soigneusement des visuels que l'affichage détruisait ensuite —
 * d'où l'impression de rendu « vieux » alors que les fichiers étaient nets.
 *
 * La lisibilité du texte n'est pas assurée par le voile mais par le plancher
 * d'opacité des cartes (`--glass-alpha-min`, 0.8), vérifié par
 * `tests/design/contrast-surfaces.test.ts` quel que soit le voile. On peut
 * donc laisser respirer l'image sans perdre le contraste AA.
 */
export const GLASS_PRESETS: Record<
  'net' | 'equilibre' | 'doux' | 'opaque',
  GlassSettings
> = {
  // Le plus fidèle : image nette, voile léger — les cartes font le reste.
  net: { bgBlur: 0, glassBlur: 10, glassAlpha: 30, veilAlpha: 28 },
  // Défaut : un voile en dégradé qui protège le bas de l'écran, sans effacer
  // le sujet. 62 % (et non 100 %) : au-delà, l'image n'est plus qu'une tache.
  equilibre: { bgBlur: 2, glassBlur: 22, glassAlpha: 42, veilAlpha: 62 },
  doux: { bgBlur: 16, glassBlur: 32, glassAlpha: 58, veilAlpha: 78 },
  opaque: { bgBlur: 0, glassBlur: 0, glassAlpha: 85, veilAlpha: 100 },
};

export function normalizeGlassSettings(
  input: Partial<GlassSettings> | null | undefined,
): GlassSettings {
  const defaults = GLASS_PRESETS.equilibre;
  const clamp = (value: unknown, fallback: number, min: number, max: number) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(min, Math.min(max, value))
      : fallback;
  return {
    bgBlur: clamp(input?.bgBlur, defaults.bgBlur, 0, 24),
    glassBlur: clamp(input?.glassBlur, defaults.glassBlur, 0, 40),
    glassAlpha: clamp(input?.glassAlpha, defaults.glassAlpha, 20, 85),
    veilAlpha: clamp(input?.veilAlpha, defaults.veilAlpha, 0, 100),
  };
}

export interface AppearanceState {
  glassSettings: GlassSettings;
  glassPreset: keyof typeof GLASS_PRESETS | 'custom';
  applyGlassPreset: (preset: keyof typeof GLASS_PRESETS) => void;
  setGlassSettings: (settings: Partial<GlassSettings>) => void;
  themeMode: ThemeMode;
  accent: AccentKey;
  fixedAccentId: string | null;
  /** Preset officiel tweakcn actif (src/styles/tweakcn-presets.css) — null
   *  quand l'accent VersyFlow ou un thème image est utilisé. */
  presetId: string | null;
  /** Fond d'écran de l'app : dégradé webgradients ou image de thème. */
  backgroundType: 'none' | 'gradient' | 'image';
  /** Id du dégradé actif (src/styles/gradients.css) si backgroundType='gradient'. */
  gradientId: string | null;
  /** Police d'interface choisie (UI_FONTS) — 'system' par défaut. */
  uiFontId: string;
  /** Icône d'application active (catalogue APP_ICONS dans src/theme/app-icons.ts). */
  appIconId: string;
  /** Image-based color theme id (from theme-catalog) — null when a plain
   *  accent preset is active. The portrait illustration is applied as the
   *  app background; the accent color is the theme's core hex. */
  colorThemeId: string | null;
  fontSize: number;
  showVerseNumbers: boolean;
  reminderFrequency: number;
  reminderEnabled: boolean;
  sessionGoal: number;
  focusMode: boolean;
  /** Accessibilité : supprime le verre (surfaces opaques). */
  reducedTransparency: boolean;
  /** Accessibilité : contours renforcés et fond décoratif atténué. */
  highContrast: boolean;
  /** Niveau de mouvement (Dossier Premium D10 : system / full / reduced / none). */
  motionLevel: MotionLevel;
  /** Bascule automatique à sens unique dans la session si chute de framerate (D10). */
  sessionMotionDegraded: boolean;
  /** Retours haptiques sémantiques (Dossier Premium D12). */
  hapticsEnabled: boolean;
  reminderTime: string;
  /** Reading (Bible) typography settings — applied live via theme-fonts.ts. */
  bibleVerseLayout: BibleVerseLayout;
  bibleContinuous: boolean;
  bibleFontFamily: string;
  bibleFontSize: number;
  bibleLineHeight: number;
  bibleLetterSpacing: number;
  bibleLineLength: number;

  setThemeMode: (mode: ThemeMode) => void;
  setAccent: (key: AccentKey) => void;
  setFixedAccentId: (id: string | null) => void;
  setPreset: (id: string | null) => void;
  setGradient: (id: string | null) => void;
  setUiFontId: (id: string) => void;
  setAppIconId: (id: string) => void;
  setBackgroundType: (type: 'none' | 'gradient' | 'image') => void;
  setColorTheme: (id: string | null) => void;
  setFontSize: (size: number) => void;
  toggleVerseNumbers: () => void;
  setReminderFrequency: (count: number) => void;
  setReminderEnabled: (enabled: boolean) => void;
  toggleReminders: () => void;
  setSessionGoal: (count: number) => void;
  setFocusMode: (enabled: boolean) => void;
  setReducedTransparency: (enabled: boolean) => void;
  setHighContrast: (enabled: boolean) => void;
  setMotionLevel: (level: MotionLevel) => void;
  degradeMotionForSession: () => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setReminderTime: (time: string) => void;
  setBibleVerseLayout: (layout: BibleVerseLayout) => void;
  setBibleContinuous: (continuous: boolean) => void;
  setBibleFontFamily: (id: string) => void;
  setBibleFontSize: (size: number) => void;
  setBibleLineHeight: (value: number) => void;
  setBibleLetterSpacing: (value: number) => void;
  setBibleLineLength: (value: number) => void;
  resetTextSettings: () => void;
  resetToDefaults: () => void;
}

const DEFAULTS: Pick<
  AppearanceState,
  | 'glassSettings'
  | 'glassPreset'
  | 'themeMode'
  | 'accent'
  | 'fixedAccentId'
  | 'presetId'
  | 'backgroundType'
  | 'gradientId'
  | 'uiFontId'
  | 'appIconId'
  | 'colorThemeId'
  | 'fontSize'
  | 'showVerseNumbers'
  | 'reminderFrequency'
  | 'reminderEnabled'
  | 'sessionGoal'
  | 'focusMode'
  | 'reducedTransparency'
  | 'highContrast'
  | 'motionLevel'
  | 'sessionMotionDegraded'
  | 'hapticsEnabled'
  | 'reminderTime'
  | 'bibleVerseLayout'
  | 'bibleContinuous'
  | 'bibleFontFamily'
  | 'bibleFontSize'
  | 'bibleLineHeight'
  | 'bibleLetterSpacing'
  | 'bibleLineLength'
> = {
  glassSettings: GLASS_PRESETS.equilibre,
  glassPreset: 'equilibre',
  themeMode: 'system',
  accent: DEFAULT_VENDORED_PRESET_ID,
  fixedAccentId: null,
  presetId: DEFAULT_VENDORED_PRESET_ID,
  backgroundType: 'none',
  gradientId: null,
  uiFontId: 'system',
  appIconId: DEFAULT_APP_ICON_ID,
  colorThemeId: null,
  fontSize: 16,
  showVerseNumbers: true,
  reminderFrequency: 1,
  reminderEnabled: false,
  sessionGoal: 3,
  focusMode: false,
  reducedTransparency: false,
  highContrast: false,
  motionLevel: 'system',
  sessionMotionDegraded: false,
  hapticsEnabled: true,
  reminderTime: '09:00',
  bibleVerseLayout: 'auto',
  bibleContinuous: false,
  bibleFontFamily: 'source-serif-4',
  bibleFontSize: 19,
  bibleLineHeight: 1.75,
  bibleLetterSpacing: 0.01,
  bibleLineLength: 62,
};

export const useAppearanceStore = create<AppearanceState>(() => ({
  ...DEFAULTS,
  setGlassSettings(settings) {
    const next = normalizeGlassSettings({
      ...useAppearanceStore.getState().glassSettings,
      ...settings,
    });
    useAppearanceStore.setState({ glassSettings: next, glassPreset: 'custom' });
    void appearanceStorePersist.save();
  },

  applyGlassPreset(preset) {
    useAppearanceStore.setState({
      glassSettings: { ...GLASS_PRESETS[preset] },
      glassPreset: preset,
    });
    void appearanceStorePersist.save();
  },

  setThemeMode(mode: ThemeMode) {
    useAppearanceStore.setState({ themeMode: mode });
    void appearanceStorePersist.save();
  },

  setAccent(key: AccentKey) {
    useAppearanceStore.setState({
      accent: key,
      colorThemeId: null,
      backgroundType: 'none',
      gradientId: null,
    });
    void appearanceStorePersist.save();
  },

  setFixedAccentId(id: string | null) {
    useAppearanceStore.setState({
      fixedAccentId: findFixedAccent(id)?.id ?? null,
    });
    void appearanceStorePersist.save();
  },

  setPreset(id: string | null) {
    useAppearanceStore.setState({
      presetId: id,
      colorThemeId: null,
      backgroundType: 'none',
      gradientId: null,
      fixedAccentId: null,
    });
    void appearanceStorePersist.save();
  },

  setGradient(id: string | null) {
    useAppearanceStore.setState({
      gradientId: id,
      fixedAccentId: null,
      backgroundType: id ? 'gradient' : 'none',
      colorThemeId: null,
    });
    void appearanceStorePersist.save();
  },

  setUiFontId(id: string) {
    useAppearanceStore.setState({ uiFontId: id });
    void appearanceStorePersist.save();
  },

  setAppIconId(id: string) {
    useAppearanceStore.setState({ appIconId: id });
    void appearanceStorePersist.save();
  },

  setBackgroundType(type: 'none' | 'gradient' | 'image') {
    useAppearanceStore.setState({
      backgroundType: type,
      ...(type === 'none' ? { gradientId: null, colorThemeId: null } : {}),
    });
    void appearanceStorePersist.save();
  },

  setColorTheme(id: string | null) {
    useAppearanceStore.setState({
      colorThemeId: id,
      fixedAccentId: null,
      backgroundType: id ? 'image' : 'none',
      gradientId: null,
      accent: id ?? DEFAULT_ACCENT,
    });
    void appearanceStorePersist.save();
  },

  setFontSize(size: number) {
    useAppearanceStore.setState({ fontSize: size });
    void appearanceStorePersist.save();
  },

  toggleVerseNumbers() {
    const next = !useAppearanceStore.getState().showVerseNumbers;
    useAppearanceStore.setState({ showVerseNumbers: next });
    void appearanceStorePersist.save();
  },

  setReminderFrequency(count: number) {
    const clamped = Math.max(1, Math.min(24, count));
    useAppearanceStore.setState({ reminderFrequency: clamped });
    void appearanceStorePersist.save();
  },

  setReminderEnabled(enabled: boolean) {
    useAppearanceStore.setState({ reminderEnabled: Boolean(enabled) });
    void appearanceStorePersist.save();
  },

  toggleReminders() {
    const next = !useAppearanceStore.getState().reminderEnabled;
    useAppearanceStore.setState({ reminderEnabled: next });
    void appearanceStorePersist.save();
  },

  setSessionGoal(count: number) {
    const clamped = Math.max(1, Math.min(20, count));
    useAppearanceStore.setState({ sessionGoal: clamped });
    void appearanceStorePersist.save();
  },

  setFocusMode(enabled: boolean) {
    useAppearanceStore.setState({ focusMode: enabled });
    void appearanceStorePersist.save();
  },

  setReducedTransparency(enabled: boolean) {
    useAppearanceStore.setState({ reducedTransparency: enabled });
    void appearanceStorePersist.save();
  },

  setHighContrast(enabled: boolean) {
    useAppearanceStore.setState({ highContrast: enabled });
    void appearanceStorePersist.save();
  },

  setMotionLevel(level: MotionLevel) {
    // Choisir explicitement un niveau réarme le garde-fou de session (D10 : réversible).
    useAppearanceStore.setState({ motionLevel: level, sessionMotionDegraded: false });
    void appearanceStorePersist.save();
  },

  degradeMotionForSession() {
    useAppearanceStore.setState({ sessionMotionDegraded: true });
  },

  setHapticsEnabled(enabled: boolean) {
    useAppearanceStore.setState({ hapticsEnabled: enabled });
    void appearanceStorePersist.save();
  },

  setReminderTime(time: string) {
    useAppearanceStore.setState({ reminderTime: time });
    void appearanceStorePersist.save();
  },

  setBibleVerseLayout(layout: BibleVerseLayout) {
    useAppearanceStore.setState({ bibleVerseLayout: layout });
    void appearanceStorePersist.save();
  },

  setBibleContinuous(continuous: boolean) {
    useAppearanceStore.setState({ bibleContinuous: continuous });
    void appearanceStorePersist.save();
  },

  setBibleFontFamily(id: string) {
    useAppearanceStore.setState({ bibleFontFamily: id });
    void appearanceStorePersist.save();
  },

  setBibleFontSize(size: number) {
    const clamped = Math.max(14, Math.min(28, Math.round(size)));
    useAppearanceStore.setState({ bibleFontSize: clamped });
    void appearanceStorePersist.save();
  },

  setBibleLineHeight(value: number) {
    const clamped = Math.max(1.2, Math.min(2.2, value));
    useAppearanceStore.setState({ bibleLineHeight: clamped });
    void appearanceStorePersist.save();
  },

  setBibleLetterSpacing(value: number) {
    const clamped = Math.max(-0.02, Math.min(0.12, value));
    useAppearanceStore.setState({ bibleLetterSpacing: clamped });
    void appearanceStorePersist.save();
  },

  setBibleLineLength(value: number) {
    const clamped = Math.max(28, Math.min(80, Math.round(value)));
    useAppearanceStore.setState({ bibleLineLength: clamped });
    void appearanceStorePersist.save();
  },

  resetTextSettings() {
    useAppearanceStore.setState({
      uiFontId: DEFAULTS.uiFontId,
      fontSize: DEFAULTS.fontSize,
      bibleVerseLayout: DEFAULTS.bibleVerseLayout,
      bibleContinuous: DEFAULTS.bibleContinuous,
      bibleFontFamily: DEFAULTS.bibleFontFamily,
      bibleFontSize: DEFAULTS.bibleFontSize,
      bibleLineHeight: DEFAULTS.bibleLineHeight,
      bibleLetterSpacing: DEFAULTS.bibleLetterSpacing,
      bibleLineLength: DEFAULTS.bibleLineLength,
    });
    void appearanceStorePersist.save();
  },

  resetToDefaults() {
    useAppearanceStore.setState(DEFAULTS);
    void appearanceStorePersist.save();
  },
}));

const PERSISTED_KEYS: (keyof AppearanceState)[] = [
  'glassSettings',
  'glassPreset',
  'themeMode',
  'accent',
  'fixedAccentId',
  'presetId',
  'backgroundType',
  'gradientId',
  'uiFontId',
  'appIconId',
  'colorThemeId',
  'fontSize',
  'showVerseNumbers',
  'reminderFrequency',
  'reminderEnabled',
  'sessionGoal',
  'focusMode',
  'reducedTransparency',
  'highContrast',
  'motionLevel',
  'hapticsEnabled',
  'reminderTime',
  'bibleVerseLayout',
  'bibleContinuous',
  'bibleFontFamily',
  'bibleFontSize',
  'bibleLineHeight',
  'bibleLetterSpacing',
  'bibleLineLength',
];

export const appearanceStorePersist = {
  hydrate: async () => {
    try {
      const raw = await storage.get(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AppearanceState>;
      const patch: Partial<AppearanceState> = {};
      for (const k of PERSISTED_KEYS) {
        const v = parsed[k];
        if (v !== undefined) (patch as Record<string, unknown>)[k] = v;
      }
      patch.bibleVerseLayout =
        parsed.bibleVerseLayout === 'blocks' ||
        parsed.bibleVerseLayout === 'flow' ||
        parsed.bibleVerseLayout === 'auto'
          ? parsed.bibleVerseLayout
          : 'auto';
      patch.bibleContinuous =
        typeof parsed.bibleContinuous === 'boolean'
          ? parsed.bibleContinuous
          : false;
      if (
        parsed.motionLevel === 'system' ||
        parsed.motionLevel === 'full' ||
        parsed.motionLevel === 'reduced' ||
        parsed.motionLevel === 'none'
      ) {
        patch.motionLevel = parsed.motionLevel;
      }
      if (typeof parsed.hapticsEnabled === 'boolean') {
        patch.hapticsEnabled = parsed.hapticsEnabled;
      }
      patch.glassSettings = normalizeGlassSettings(parsed.glassSettings);
      const validPresets = ['net', 'equilibre', 'doux', 'opaque', 'custom'];
      const storedPreset = parsed.glassPreset;
      const matches =
        storedPreset &&
        storedPreset !== 'custom' &&
        Object.keys(GLASS_PRESETS[storedPreset] ?? {}).every(
          (key) =>
            patch.glassSettings?.[key as keyof GlassSettings] ===
            GLASS_PRESETS[storedPreset][key as keyof GlassSettings],
        );
      patch.glassPreset =
        storedPreset &&
        validPresets.includes(storedPreset) &&
        (storedPreset === 'custom' || matches)
          ? storedPreset
          : parsed.glassSettings
            ? 'custom'
            : 'equilibre';
      if (parsed.themeMode) patch.themeMode = parsed.themeMode;
      if (parsed.accent) patch.accent = parsed.accent;
      patch.fixedAccentId = findFixedAccent(parsed.fixedAccentId)?.id ?? null;
      useAppearanceStore.setState(patch);
    } catch {
      /* ignore */
    }
  },
  save: async () => {
    const s = useAppearanceStore.getState();
    const value = JSON.stringify({
      glassSettings: s.glassSettings,
      glassPreset: s.glassPreset,
      themeMode: s.themeMode,
      accent: s.accent,
      fixedAccentId: s.fixedAccentId,
      presetId: s.presetId,
      backgroundType: s.backgroundType,
      gradientId: s.gradientId,
      uiFontId: s.uiFontId,
      appIconId: s.appIconId,
      colorThemeId: s.colorThemeId,
      fontSize: s.fontSize,
      showVerseNumbers: s.showVerseNumbers,
      reminderFrequency: s.reminderFrequency,
      reminderEnabled: s.reminderEnabled,
      sessionGoal: s.sessionGoal,
      focusMode: s.focusMode,
      reducedTransparency: s.reducedTransparency,
      highContrast: s.highContrast,
      motionLevel: s.motionLevel,
      hapticsEnabled: s.hapticsEnabled,
      reminderTime: s.reminderTime,
      bibleVerseLayout: s.bibleVerseLayout,
      bibleContinuous: s.bibleContinuous,
      bibleFontFamily: s.bibleFontFamily,
      bibleFontSize: s.bibleFontSize,
      bibleLineHeight: s.bibleLineHeight,
      bibleLetterSpacing: s.bibleLetterSpacing,
      bibleLineLength: s.bibleLineLength,
    });
    await storage.set(STORAGE_KEY, value);
  },
};

export async function initializeAppearanceStore(): Promise<void> {
  try {
    await appearanceStorePersist.hydrate();
  } catch (error) {
    console.error('Failed to rehydrate appearance store:', error);
  }
}
