import { goBackSafely } from '@/lib/navigation';
import { BackgroundControls } from '@/components/ui/BackgroundControls';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  Sun01Icon,
  Moon01Icon,
  ComputerIcon,
  Tick01Icon,
  StarIcon,
  PartyPopperIcon,
} from '@/components/ui/solar-icons';

function Check({
  size = 20,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <DuoIcon
      icon={Tick01Icon}
      size={size}
      className={className}
      color="currentColor"
    />
  );
}
import { useShellContext } from '@/shells/shell-context';
import { IonPage } from '@ionic/react';
import { Switch } from '@/components/ui/Switch';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft01Icon } from '@/components/ui/solar-icons';
import { useEffect, useState, type CSSProperties } from 'react';

import { useAppearanceStore } from '@/store/appearance-store';
import {
  DARK_GRADIENTS,
  GRADIENTS,
  LIGHT_GRADIENTS,
  MESH_GRADIENTS,
  gradientDisplayName,
  type GradientMode,
} from '@/theme/gradients';
import { useTheme } from '@/theme/useTheme';
import {
  DEFAULT_PRESET,
  PRESET_CATALOG,
  presetDisplayName,
} from '@/theme/preset-catalog';
import { FIXED_ACCENTS } from '@/theme/fixed-accents';
import {
  APPEARANCE_READING_FONTS,
  READING_SIZE_STEPS,
  findBibleFont,
  findNearestSizeStep,
  loadBibleFont,
} from '@/theme/theme-fonts';
import { hapticSelection } from '@/lib/haptics';
import {
  ALL_THEMES,
  THEME_CATEGORIES,
  categoryDisplayName,
  findThemeById,
  themeDisplayName,
  themeLandscapeUrl,
  themePortraitUrl,
  themeThumbUrl,
} from '@/theme/theme-catalog';
import {
  APP_ICONS,
  APP_ICON_FAMILIES,
  DEFAULT_APP_ICON_ID,
  findAppIcon,
  getAppIconUrl,
} from '@/theme/app-icons';
import { cn } from '@/lib/utils';

type ThemeMode = 'light' | 'dark' | 'system';
type AppearanceTab = 'background' | 'colors' | 'icon' | 'text' | 'glass';
const BACKGROUND_GRADIENTS = MESH_GRADIENTS;

const LETTER_SPACING_MIN = -0.02;
const LETTER_SPACING_MAX = 0.12;
const LINE_LENGTH_MIN = 45;
const LINE_LENGTH_MAX = 75;

function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="appearance-section mb-6 border-b border-border px-0 pb-6 pt-2">
      <div className="appearance-section-heading flex-wrap">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-text-muted">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Un interrupteur, une implémentation : `ui/Switch` (rôle, cible 40 px,
 *  pouce `--on-primary`). L'écran ne redessine pas la sienne. */
function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: () => void;
  label: string;
}) {
  return <Switch checked={on} onCheckedChange={onChange} label={label} />;
}

/** Labeled range control for a single reading parameter. */
function SliderRow({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="mb-3 last:mb-0">
      <div className="mb-1 flex items-center justify-between">
        <span className="appearance-slider-label">{label}</span>
        <span className="appearance-slider-value">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="appearance-range !h-12 !my-0 !py-5 bg-clip-content"
        style={
          {
            '--range-progress': `${Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100))}%`,
          } as CSSProperties
        }
        aria-label={label}
      />
    </div>
  );
}

export default function AppearanceScreen() {
  const { withinShell } = useShellContext();
  const Frame = withinShell ? 'div' : IonPage;
  const { t, i18n } = useTranslation();
  const { isDark } = useTheme();
  const navigate = useNavigate();
  const [tab, setTab] = useState<AppearanceTab>('colors');
  const [gradientFilter, setGradientFilter] = useState<GradientMode | 'all'>(
    () => (isDark ? 'dark' : 'light'),
  );
  useEffect(() => {
    setGradientFilter((prev) =>
      prev === 'all' ? 'all' : isDark ? 'dark' : 'light',
    );
  }, [isDark]);
  const [themeQuery, setThemeQuery] = useState('');
  const [allThemes, setAllThemes] = useState(false);
  // Le nom affiché a changé (« Azur » au lieu de « Blue Enterprise ») : la
  // recherche accepte les deux, sinon un habitué ne retrouve plus sa palette.
  const themeQueryFold = themeQuery.trim().toLocaleLowerCase();
  const filteredThemes = PRESET_CATALOG.filter((preset) =>
    [presetDisplayName(preset, i18n.language), preset.label]
      .join(' ')
      .toLocaleLowerCase()
      .includes(themeQueryFold),
  );
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [category, setCategory] = useState(THEME_CATEGORIES[0].id);
  const themeMode = useAppearanceStore((s) => s.themeMode);
  const colorThemeId = useAppearanceStore((s) => s.colorThemeId);
  const presetId = useAppearanceStore((s) => s.presetId);
  const selectedPreset = PRESET_CATALOG.find(
    (preset) => preset.id === (presetId ?? DEFAULT_PRESET),
  );
  const visibleThemes =
    themeQuery || allThemes
      ? filteredThemes
      : [
          ...(selectedPreset ? [selectedPreset] : []),
          ...filteredThemes.filter(
            (preset) => preset.id !== selectedPreset?.id,
          ),
        ].slice(0, 8);
  const fixedAccentId = useAppearanceStore((s) => s.fixedAccentId);
  const setFixedAccentId = useAppearanceStore((s) => s.setFixedAccentId);
  const setPreset = useAppearanceStore((s) => s.setPreset);
  const backgroundType = useAppearanceStore((s) => s.backgroundType);
  const gradientId = useAppearanceStore((s) => s.gradientId);
  const setGradient = useAppearanceStore((s) => s.setGradient);
  const setBackgroundType = useAppearanceStore((s) => s.setBackgroundType);
  const appIconId = useAppearanceStore((s) => s.appIconId);
  const setAppIconId = useAppearanceStore((s) => s.setAppIconId);
  const selectedIcon = findAppIcon(appIconId);
  const selectedIconFamily = APP_ICON_FAMILIES.find(
    (item) => item.id === selectedIcon.family,
  );
  const showVerseNumbers = useAppearanceStore((s) => s.showVerseNumbers);
  const focusMode = useAppearanceStore((s) => s.focusMode);
  const reducedTransparency = useAppearanceStore((s) => s.reducedTransparency);
  const highContrast = useAppearanceStore((s) => s.highContrast);
  const motionLevel = useAppearanceStore((s) => s.motionLevel);
  const sessionMotionDegraded = useAppearanceStore(
    (s) => s.sessionMotionDegraded,
  );
  const hapticsEnabled = useAppearanceStore((s) => s.hapticsEnabled);
  const setReducedTransparency = useAppearanceStore(
    (s) => s.setReducedTransparency,
  );
  const setHighContrast = useAppearanceStore((s) => s.setHighContrast);
  const setMotionLevel = useAppearanceStore((s) => s.setMotionLevel);
  const setHapticsEnabled = useAppearanceStore((s) => s.setHapticsEnabled);
  const bibleVerseLayout = useAppearanceStore((s) => s.bibleVerseLayout);
  const bibleContinuous = useAppearanceStore((s) => s.bibleContinuous);
  const setBibleVerseLayout = useAppearanceStore((s) => s.setBibleVerseLayout);
  const setBibleContinuous = useAppearanceStore((s) => s.setBibleContinuous);
  const bibleFontFamily = useAppearanceStore((s) => s.bibleFontFamily);
  const bibleFontSize = useAppearanceStore((s) => s.bibleFontSize);
  const bibleLineHeight = useAppearanceStore((s) => s.bibleLineHeight);
  const bibleLetterSpacing = useAppearanceStore((s) => s.bibleLetterSpacing);
  const bibleLineLength = useAppearanceStore((s) => s.bibleLineLength);
  const setThemeMode = useAppearanceStore((s) => s.setThemeMode);
  const setColorTheme = useAppearanceStore((s) => s.setColorTheme);
  const toggleVerseNumbers = useAppearanceStore((s) => s.toggleVerseNumbers);
  const setFocusMode = useAppearanceStore((s) => s.setFocusMode);
  const setBibleFontFamily = useAppearanceStore((s) => s.setBibleFontFamily);
  const setBibleFontSize = useAppearanceStore((s) => s.setBibleFontSize);
  const setBibleLineHeight = useAppearanceStore((s) => s.setBibleLineHeight);
  const setBibleLetterSpacing = useAppearanceStore(
    (s) => s.setBibleLetterSpacing,
  );
  const setBibleLineLength = useAppearanceStore((s) => s.setBibleLineLength);
  const resetTextSettings = useAppearanceStore((s) => s.resetTextSettings);
  const activeSizeStep = findNearestSizeStep(bibleFontSize);
  const [fontLoadFailed, setFontLoadFailed] = useState(false);
  // Les polices arrivent après le premier rendu : sans état « en cours », les
  // aperçus s'affichaient d'abord en police de secours puis sautaient à la
  // bonne — un saut de mise en page dans l'écran même qui le règle.
  const [fontLoading, setFontLoading] = useState(false);
  useEffect(() => {
    if (tab !== 'text') return;
    let active = true;
    setFontLoading(true);
    void Promise.allSettled(
      APPEARANCE_READING_FONTS.map((font) => loadBibleFont(font.id)),
    ).then((results) => {
      if (!active) return;
      setFontLoadFailed(results.some((result) => result.status === 'rejected'));
      setFontLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tab]);
  const previewBackground =
    backgroundType === 'image' && colorThemeId
      ? `url("${themePortraitUrl(colorThemeId)}")`
      : backgroundType === 'gradient'
        ? (GRADIENTS.find((g) => g.id === gradientId)?.css ?? 'none')
        : 'none';
  const tabs: { id: AppearanceTab; label: string }[] = [
    { id: 'colors', label: t('settingsPolish.style', 'Style') },
    { id: 'background', label: t('appearanceEditor.background', 'Fond') },
    { id: 'icon', label: t('settings.appIconTab', 'Icône') },
    { id: 'text', label: t('appearanceEditor.text', 'Texte') },
    { id: 'glass', label: t('practicePolish.material') },
  ];

  const themeOptions: {
    value: ThemeMode;
    label: string;
    Icon: typeof Sun01Icon;
  }[] = [
    {
      value: 'light',
      label: t('settings.themeLight', 'Clair'),
      Icon: Sun01Icon,
    },
    {
      value: 'dark',
      label: t('settings.themeDark', 'Sombre'),
      Icon: Moon01Icon,
    },
    {
      value: 'system',
      label: t('settings.themeSystem', 'Système'),
      Icon: ComputerIcon,
    },
  ];

  return (
    <Frame className="appearance-shell">
      <header className="appearance-header border-b border-border">
        <button
          type="button"
          onClick={() => goBackSafely(navigate)}
          className="touch-target !min-h-12 !min-w-12"
          aria-label={t('common.back', 'Retour')}
        >
          <DuoIcon icon={ArrowLeft01Icon} size={24} className="directional" />
        </button>
        <h1 className="toolbar-title">
          {t('nav.theme', 'Thème et apparence')}
        </h1>
      </header>
      <div className="app-canvas appearance-page h-full overflow-y-auto p-4 pb-24">
        <div className="appearance-editor screen-column">
          <aside className="appearance-preview !static !top-0 !border-0 !p-0 md:!sticky">
            <div className="appearance-preview-heading">
              <strong>{t('appearanceEditor.preview', 'Aperçu')}</strong>
              <button
                type="button"
                aria-expanded={previewExpanded}
                aria-controls="appearance-reading-preview"
                onClick={() => setPreviewExpanded((value) => !value)}
                className="touch-target min-h-12 text-sm underline underline-offset-4 md:hidden"
              >
                {t(
                  previewExpanded
                    ? 'settingsPolish.hidePreview'
                    : 'settingsPolish.showPreview',
                )}
              </button>
              <span className="text-xs text-text-secondary" role="status">
                {t('settingsPolish.liveAppearance')}
              </span>
            </div>
            <div
              id="appearance-reading-preview"
              className={cn(
                'appearance-preview-window !h-auto min-h-64',
                !previewExpanded && 'hidden md:block',
              )}
              data-preview-background={backgroundType}
            >
              <div
                className="appearance-preview-image"
                aria-hidden="true"
                style={{ backgroundImage: previewBackground }}
              />
              <div
                className="relative z-10 px-6 py-10"
                data-appearance-reading-preview
              >
                <p className="mb-8 text-xs font-medium uppercase tracking-widest">
                  {t('settingsPolish.readingPreview')}
                </p>
                <p className="mb-4 text-sm">
                  {t('settingsPolish.previewReference')}
                </p>
                <blockquote
                  className="break-words"
                  style={{
                    fontFamily: findBibleFont(bibleFontFamily)?.family,
                    fontSize: bibleFontSize,
                    lineHeight: bibleLineHeight,
                    letterSpacing: `${bibleLetterSpacing}em`,
                    maxWidth: `${bibleLineLength}ch`,
                  }}
                >
                  {t('settingsPolish.previewVerse')}
                </blockquote>
                <div className="mt-8 border-t border-current pt-5 text-sm opacity-75">
                  {t('settingsPolish.previewHint')}
                </div>
              </div>
            </div>
          </aside>
          <div className="appearance-controls [&_button]:min-h-12 [&_summary]:min-h-12 [&_summary]:py-3 [&_summary]:cursor-pointer">
            <h2 className="mb-3 font-serif text-3xl text-text-primary">
              {t('practicePolish.appearanceTitle')}
            </h2>
            <p className="mb-6 max-w-prose text-base leading-relaxed text-text-secondary">
              {t('settingsPolish.appearanceIntro')}
            </p>
            <Section title={t('settings.themeMode', 'Mode')}>
              <div className="grid grid-cols-3 gap-2">
                {themeOptions.map(({ value, label, Icon }) => {
                  const active = themeMode === value;
                  return (
                    <button
                      key={value}
                      onClick={() => setThemeMode(value)}
                      aria-pressed={active}
                      className={cn(
                        'appearance-mode flex min-h-16 flex-row items-center justify-center gap-2 !rounded-sm p-3 text-center transition',
                        active && 'is-active',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-9 w-9 items-center justify-center rounded-full',
                          'appearance-mode-icon',
                        )}
                      >
                        <DuoIcon icon={Icon} size={20} />
                      </span>
                      <span className="flex-1 text-sm font-medium">
                        {label}
                      </span>
                      {active && <Check size={20} />}
                    </button>
                  );
                })}
              </div>
            </Section>

            <nav
              className="appearance-tabs !flex-wrap"
              aria-label={t('settings.theme', 'Thème')}
            >
              {tabs.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={tab === item.id}
                  onClick={() => setTab(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </nav>
            {tab === 'colors' && (
              <>
                <div className="appearance-existing">
                  <Section title={t('practicePolish.palettes')}>
                    <label className="mb-4 block text-sm text-text-secondary">
                      <span className="mb-2 block">
                        {t('practicePolish.searchThemes')}
                      </span>
                      <input
                        type="search"
                        value={themeQuery}
                        onChange={(event) => setThemeQuery(event.target.value)}
                        className="min-h-12 w-full rounded-sm border border-border bg-transparent px-3 text-text-primary"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      {visibleThemes.map((preset) => {
                        const active =
                          backgroundType === 'none' &&
                          !fixedAccentId &&
                          (presetId ?? DEFAULT_PRESET) === preset.id;
                        return (
                          <button
                            key={preset.id}
                            onClick={() => setPreset(preset.id)}
                            aria-pressed={active}
                            className="appearance-preset-choice"
                          >
                            <span
                              className="appearance-palette"
                              aria-hidden="true"
                            >
                              {[preset.swatch, preset.muted, preset.accent].map(
                                (color, index) => (
                                  <i
                                    key={index}
                                    style={{ backgroundColor: color }}
                                  />
                                ),
                              )}
                            </span>
                            <span>
                              {presetDisplayName(preset, i18n.language)}
                            </span>
                            {preset.hybrid && (
                              <small>{t('settings.hybrid', 'Fusion')}</small>
                            )}
                            {preset.darkOnly && (
                              <small>{t('settings.darkOnly', 'Sombre')}</small>
                            )}
                            {active && <Check size={16} />}
                          </button>
                        );
                      })}
                    </div>
                    {!visibleThemes.length && (
                      <p className="py-4 text-sm text-text-secondary">
                        {t('practicePolish.noThemes')}
                      </p>
                    )}
                    {!themeQuery && (
                      <button
                        type="button"
                        className="mt-4 min-h-12 text-sm text-text-primary underline underline-offset-4"
                        aria-expanded={allThemes}
                        onClick={() => setAllThemes((value) => !value)}
                      >
                        {t(
                          allThemes
                            ? 'practicePolish.lessThemes'
                            : 'practicePolish.allThemes',
                          { count: PRESET_CATALOG.length },
                        )}
                      </button>
                    )}
                    <p className="mt-3 text-2xs leading-relaxed text-text-muted">
                      {t(
                        'settings.themePresetHint',
                        'Thèmes officiels tweakcn — le mode Clair/Sombre ci-dessus choisit la variante de chaque thème.',
                      )}
                    </p>
                  </Section>
                </div>
                <Section
                  title={t('appearanceEditor.accent', 'Accent')}
                  action={
                    <button
                      type="button"
                      className="appearance-reset"
                      onClick={() => setFixedAccentId(null)}
                    >
                      {t('appearanceEditor.reset', 'Réinitialiser')}
                    </button>
                  }
                >
                  <p className="appearance-hint">
                    {t(
                      'appearanceEditor.accentHint',
                      'Un seul accent pour les boutons, éléments actifs, progrès, interrupteurs et voile.',
                    )}
                  </p>
                  <div
                    className="appearance-accent-choices"
                    role="group"
                    aria-label={t('appearanceEditor.accent', 'Accent')}
                  >
                    <button
                      type="button"
                      className="appearance-accent-auto"
                      aria-pressed={fixedAccentId === null}
                      onClick={() => setFixedAccentId(null)}
                    >
                      {t('settingsPolish.automaticAccent')}
                      {fixedAccentId === null && <Check size={20} />}
                    </button>
                    <div className="appearance-accent-swatches">
                      {FIXED_ACCENTS.map((option) => (
                        <button
                          type="button"
                          key={option.id}
                          aria-label={option.label}
                          title={option.label}
                          aria-pressed={fixedAccentId === option.id}
                          onClick={() => setFixedAccentId(option.id)}
                        >
                          <span
                            className="appearance-accent-swatch"
                            style={{ backgroundColor: option.color }}
                          />
                          {fixedAccentId === option.id && <Check size={16} />}
                        </button>
                      ))}
                    </div>
                  </div>
                  {fixedAccentId === null && backgroundType !== 'image' && (
                    <p className="appearance-hint appearance-accent-note">
                      {t(
                        'appearanceEditor.imageAccentHint',
                        'Choisissez une image pour en extraire l’accent ; sinon l’accent du thème reste actif.',
                      )}
                    </p>
                  )}
                </Section>
                <Section
                  title={t(
                    'appearanceEditor.accentPreview',
                    'Aperçu de l’accent',
                  )}
                >
                  <div
                    className="appearance-accent-examples"
                    aria-label={t(
                      'appearanceEditor.accentPreview',
                      'Aperçu de l’accent',
                    )}
                  >
                    <span className="appearance-example-button">
                      {t('appearanceEditor.button', 'Bouton')}
                    </span>
                    <span className="appearance-example-active">
                      {t('appearanceEditor.activeTab', 'Onglet actif')}
                    </span>
                    <span
                      className="appearance-example-ring"
                      role="img"
                      aria-label={t(
                        'appearanceEditor.progressRing',
                        'Anneau de progression',
                      )}
                    />
                  </div>
                </Section>
              </>
            )}
            {tab === 'background' && (
              <Section
                title={t('settings.background', "Fond de l'app")}
                action={
                  <button
                    type="button"
                    className="appearance-reset"
                    onClick={() => {
                      setBackgroundType('none');
                      setCategory('all');
                    }}
                  >
                    {t('appearanceEditor.reset', 'Réinitialiser')}
                  </button>
                }
              >
                <div className="appearance-segment mb-4 flex gap-2">
                  {(
                    [
                      { value: 'none', label: t('settings.bgNone', 'Aucun') },
                      {
                        value: 'gradient',
                        label: t('settings.bgGradient', 'Dégradé'),
                      },
                      { value: 'image', label: t('settings.bgImage', 'Image') },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => {
                        if (opt.value === 'gradient') {
                          const defaultGradient =
                            (isDark
                              ? DARK_GRADIENTS[0]?.id
                              : LIGHT_GRADIENTS[0]?.id) ?? GRADIENTS[0].id;
                          setGradient(
                            GRADIENTS.some((g) => g.id === gradientId)
                              ? gradientId
                              : defaultGradient,
                          );
                        } else if (opt.value === 'image') {
                          if (!findThemeById(colorThemeId)) {
                            setColorTheme(ALL_THEMES[0]?.id ?? null);
                          } else {
                            setBackgroundType('image');
                          }
                        } else {
                          setBackgroundType(opt.value);
                        }
                      }}
                      aria-pressed={backgroundType === opt.value}
                      className="appearance-segment-button"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {backgroundType === 'gradient' && (
                  <>
                    {gradientId &&
                      !BACKGROUND_GRADIENTS.some(
                        (g) => g.id === gradientId,
                      ) && (
                        <p className="appearance-hint">
                          {t(
                            'appearanceEditor.currentGradient',
                            'Dégradé actuel',
                          )}{' '}
                          :{' '}
                          {gradientDisplayName(
                            GRADIENTS.find((g) => g.id === gradientId) ?? {
                              id: gradientId,
                              className: '',
                              css: '',
                            },
                            i18n.language,
                          )}
                        </p>
                      )}
                    <div
                      className="appearance-categories mb-3"
                      role="group"
                      aria-label={t('settings.themeMode', 'Mode')}
                    >
                      <button
                        type="button"
                        aria-pressed={gradientFilter === 'light'}
                        onClick={() => setGradientFilter('light')}
                      >
                        {t('settings.themeLight', 'Clair')} (
                        {LIGHT_GRADIENTS.length})
                      </button>
                      <button
                        type="button"
                        aria-pressed={gradientFilter === 'dark'}
                        onClick={() => setGradientFilter('dark')}
                      >
                        {t('settings.themeDark', 'Sombre')} (
                        {DARK_GRADIENTS.length})
                      </button>
                      <button
                        type="button"
                        aria-pressed={gradientFilter === 'all'}
                        onClick={() => setGradientFilter('all')}
                      >
                        {t('appearanceEditor.all', 'Tous')} (
                        {BACKGROUND_GRADIENTS.length})
                      </button>
                    </div>
                    <div
                      className="appearance-gradient-grid"
                      role="group"
                      aria-label={t('settings.bgGradient', 'Dégradé')}
                    >
                      {BACKGROUND_GRADIENTS.filter(
                        (g) =>
                          gradientFilter === 'all' || g.mode === gradientFilter,
                      ).map((g) => {
                        const active = gradientId === g.id;
                        const gradientName = gradientDisplayName(
                          g,
                          i18n.language,
                        );
                        return (
                          <button
                            type="button"
                            key={g.id}
                            data-gradient-id={g.id}
                            data-gradient-mode={g.mode}
                            onClick={() => setGradient(g.id)}
                            aria-pressed={active}
                            className="appearance-gradient-option"
                          >
                            <span
                              style={{ backgroundImage: g.css }}
                              className={cn(
                                'appearance-gradient',
                                g.className,
                                active && 'is-active',
                              )}
                            >
                              <span
                                className="appearance-gradient-dots"
                                aria-hidden="true"
                              >
                                {g.stops.map((stop, idx) => (
                                  <i
                                    key={idx}
                                    style={{ backgroundColor: stop }}
                                  />
                                ))}
                              </span>
                              {active && (
                                <Check
                                  size={20}
                                  className="appearance-thumbnail-check"
                                />
                              )}
                            </span>
                            <span className="appearance-gradient-name">
                              {gradientName}
                            </span>
                            {gradientFilter === 'all' && (
                              <span className="appearance-gradient-mode-pill">
                                {g.mode === 'dark'
                                  ? t('settings.themeDark', 'Sombre')
                                  : t('settings.themeLight', 'Clair')}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {backgroundType === 'image' && (
                  <div className="appearance-image-picker">
                    <p className="appearance-hint">
                      {t(
                        'appearanceEditor.calmImages',
                        'Les images calmes donnent de meilleurs résultats',
                      )}
                    </p>
                    <div
                      className="appearance-categories"
                      role="group"
                      aria-label={t(
                        'appearanceEditor.categories',
                        'Catégories',
                      )}
                    >
                      <button
                        type="button"
                        aria-pressed={category === 'all'}
                        onClick={() => setCategory('all')}
                      >
                        {t('appearanceEditor.all', 'Tous')}
                      </button>
                      {THEME_CATEGORIES.map((cat) => (
                        <button
                          type="button"
                          key={cat.id}
                          aria-pressed={category === cat.id}
                          onClick={() => setCategory(cat.id)}
                        >
                          {t(
                            `appearanceEditor.cat_${cat.id}`,
                            categoryDisplayName(cat, i18n.language),
                          )}
                        </button>
                      ))}
                    </div>
                    <div className="appearance-image-grid">
                      {THEME_CATEGORIES.filter(
                        (cat) => category === 'all' || category === cat.id,
                      ).flatMap((cat) =>
                        cat.themes.map((entry) => {
                          const active = colorThemeId === entry.id;
                          const available = entry.id !== 'obj-miroir'; // Both original images are absent from the catalog assets.
                          const title = t(
                            `appearanceEditor.theme_${entry.id}`,
                            themeDisplayName(entry, i18n.language),
                          );
                          return (
                            <button
                              type="button"
                              key={entry.id}
                              onClick={() => setColorTheme(entry.id)}
                              aria-pressed={active}
                              disabled={!available}
                              className="appearance-image-option"
                            >
                              <span
                                className={cn(
                                  'appearance-thumbnail',
                                  active && 'is-active',
                                )}
                              >
                                {available ? (
                                  <picture>
                                    <source
                                      type="image/webp"
                                      srcSet={themeThumbUrl(entry.id)}
                                    />
                                    <img
                                      src={themeLandscapeUrl(entry.id)}
                                      alt=""
                                      loading="lazy"
                                      decoding="async"
                                    />
                                  </picture>
                                ) : (
                                  <span className="appearance-image-unavailable">
                                    {t(
                                      'appearanceEditor.imageUnavailable',
                                      'Image indisponible',
                                    )}
                                  </span>
                                )}
                                {active && (
                                  <Check
                                    size={20}
                                    className="appearance-thumbnail-check"
                                  />
                                )}
                              </span>
                              <span className="appearance-image-title">
                                {title}
                              </span>
                            </button>
                          );
                        }),
                      )}
                    </div>
                  </div>
                )}

                {backgroundType === 'none' && (
                  <p className="text-2xs leading-relaxed text-text-muted">
                    {t(
                      'settings.bgNoneHint',
                      'Le fond suit simplement le thème choisi ci-dessus.',
                    )}
                  </p>
                )}
              </Section>
            )}

            {tab === 'icon' && (
              <Section
                title={t('settings.appIconSection', "Icône de l'application")}
                action={
                  appIconId !== DEFAULT_APP_ICON_ID ? (
                    <button
                      type="button"
                      className="appearance-reset"
                      onClick={() => setAppIconId(DEFAULT_APP_ICON_ID)}
                    >
                      {t('appearanceEditor.reset', 'Réinitialiser')}
                    </button>
                  ) : undefined
                }
              >
                <div className="mb-4 flex items-center gap-4 rounded-2xl border border-border/60 p-3">
                  <img
                    src={getAppIconUrl(selectedIcon.id)}
                    alt={selectedIcon.name}
                    className="h-16 w-16 shrink-0 rounded-[22%] object-cover shadow-card ring-1 ring-border/70"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="card-title truncate">{selectedIcon.name}</p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {selectedIconFamily
                        ? t(
                            selectedIconFamily.labelKey,
                            selectedIconFamily.defaultLabel,
                          )
                        : ''}
                    </p>
                    <span
                      className={cn(
                        'mt-1.5 inline-flex items-center gap-1 rounded-full bg-surface-tint px-2.5 py-0.5 text-2xs font-semibold',
                        selectedIcon.tier === 'premium'
                          ? 'text-warning'
                          : 'text-primary',
                      )}
                    >
                      {selectedIcon.tier === 'premium' && (
                        <DuoIcon
                          icon={StarIcon}
                          size={16}
                          color="currentColor"
                        />
                      )}
                      {selectedIcon.tier === 'seasonal' && (
                        <DuoIcon
                          icon={PartyPopperIcon}
                          size={16}
                          color="currentColor"
                        />
                      )}
                      {selectedIcon.tier === 'free' &&
                        t('settings.appIconFree', 'Par défaut')}
                      {selectedIcon.tier === 'seasonal' &&
                        t(
                          'settings.appIconSeasonal',
                          'Édition saisonnière offerte',
                        )}
                      {selectedIcon.tier === 'premium' &&
                        t('settings.appIconPremium', 'Collection')}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-5">
                  {APP_ICON_FAMILIES.map((family) => {
                    const familyIcons = APP_ICONS.filter(
                      (item) => item.family === family.id,
                    );
                    if (familyIcons.length === 0) return null;
                    return (
                      <div key={family.id}>
                        <p className="mb-2.5 text-2xs font-bold uppercase tracking-wider text-text-muted">
                          {t(family.labelKey, family.defaultLabel)}
                        </p>
                        <div className="grid grid-cols-4 gap-4 sm:gap-5">
                          {familyIcons.map((icon) => {
                            const active = selectedIcon.id === icon.id;
                            return (
                              <button
                                key={icon.id}
                                type="button"
                                onClick={() => {
                                  hapticSelection();
                                  setAppIconId(icon.id);
                                }}
                                aria-pressed={active}
                                aria-label={icon.name}
                                title={icon.name}
                                className="group relative mx-auto aspect-square w-full max-w-[82px] transition-transform active:scale-95"
                              >
                                <div
                                  className={cn(
                                    'relative h-full w-full overflow-hidden rounded-[22%] shadow-card ring-1 transition',
                                    active
                                      ? 'ring-2 ring-primary'
                                      : 'ring-border/60 group-hover:ring-primary/50',
                                  )}
                                >
                                  <img
                                    src={getAppIconUrl(icon.id)}
                                    alt={icon.name}
                                    loading="lazy"
                                    className="h-full w-full object-cover"
                                  />
                                  {icon.tier === 'premium' && (
                                    <span
                                      aria-hidden="true"
                                      className="absolute bottom-0 end-0 flex h-5 w-6 items-center justify-center rounded-tl-lg bg-warning text-on-primary shadow-sm"
                                    >
                                      <DuoIcon
                                        icon={StarIcon}
                                        size={16}
                                        color="currentColor"
                                      />
                                    </span>
                                  )}
                                </div>
                                {active && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute -end-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary shadow-card ring-2 ring-surface"
                                  >
                                    <Check size={12} />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 text-2xs leading-relaxed text-text-muted">
                  {t(
                    'settings.appIconHint',
                    "Sur mobile, modifie l'icône de l'écran d'accueil. Sur navigateur et bureau, met à jour l'icône d'onglet et la marque de l'application.",
                  )}
                </p>
              </Section>
            )}

            {tab === 'glass' && (
              <Section title={t('appearanceEditor.glass', 'Glass')}>
                <p className="appearance-hint">
                  {t(
                    'appearanceEditor.glassHint',
                    'Réglez le flou, la transparence et le voile. L’aperçu utilise les surfaces de l’accueil.',
                  )}
                </p>
                {(backgroundType !== 'image' || !colorThemeId) && (
                  <p className="appearance-glass-note" role="status">
                    {t(
                      'appearanceEditor.glassNeedsImage',
                      'Ces réglages sont enregistrés et s’appliqueront lorsque vous choisirez une image de fond.',
                    )}
                  </p>
                )}
                <BackgroundControls showPreview={false} />
              </Section>
            )}

            {tab === 'text' && (
              <>
                <Section
                  title={t('settings.reading', 'Lecture')}
                  action={
                    <button
                      type="button"
                      className="appearance-reset"
                      onClick={resetTextSettings}
                    >
                      {t(
                        'appearanceEditor.resetText',
                        'Réinitialiser le texte',
                      )}
                    </button>
                  }
                >
                  <div className="reading-preferences">
                    <fieldset>
                      <legend>
                        {t('bible.verseLayout', 'Présentation des versets')}
                      </legend>
                      <div className="reading-preferences-options">
                        <button
                          type="button"
                          aria-pressed={bibleVerseLayout === 'auto'}
                          onClick={() => {
                            hapticSelection();
                            setBibleVerseLayout('auto');
                          }}
                        >
                          {t('bible.verseAuto', 'Automatique')}
                        </button>
                        <button
                          type="button"
                          aria-pressed={bibleVerseLayout === 'flow'}
                          onClick={() => {
                            hapticSelection();
                            setBibleVerseLayout('flow');
                          }}
                        >
                          {t('bible.verseFlow', 'Texte ensemble')}
                        </button>
                        <button
                          type="button"
                          aria-pressed={bibleVerseLayout === 'blocks'}
                          onClick={() => {
                            hapticSelection();
                            setBibleVerseLayout('blocks');
                          }}
                        >
                          {t('bible.verseBlocks', 'Versets en blocs')}
                        </button>
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend>
                        {t('bible.readingMode', 'Défilement des chapitres')}
                      </legend>
                      <div className="reading-preferences-options">
                        <button
                          type="button"
                          aria-pressed={!bibleContinuous}
                          onClick={() => {
                            hapticSelection();
                            setBibleContinuous(false);
                          }}
                        >
                          {t('bible.chapterMode', 'Chapitre par chapitre')}
                        </button>
                        <button
                          type="button"
                          aria-pressed={bibleContinuous}
                          onClick={() => {
                            hapticSelection();
                            setBibleContinuous(true);
                          }}
                        >
                          {t('bible.continuousMode', 'Lecture continue')}
                        </button>
                      </div>
                    </fieldset>
                  </div>
                  <div className="my-3 flex items-center justify-between gap-3">
                    <span className="text-sm text-text-primary">
                      {t('settings.verseNumbers', 'Numéros de versets')}
                    </span>
                    <Toggle
                      label={t('settings.verseNumbers', 'Numéros de versets')}
                      on={showVerseNumbers}
                      onChange={toggleVerseNumbers}
                    />
                  </div>
                  <p className="appearance-hint">
                    {t(
                      'appearanceEditor.readingFontHint',
                      'Choisissez la police des passages bibliques.',
                    )}
                  </p>
                  {fontLoading && (
                    <p role="status" className="appearance-font-legacy">
                      {t(
                        'appearanceEditor.fontsLoading',
                        'Chargement des polices…',
                      )}
                    </p>
                  )}
                  {fontLoadFailed && (
                    <p role="status" className="appearance-font-legacy">
                      {t(
                        'appearanceEditor.fontLoadError',
                        'Certaines polices ne sont pas disponibles ; une police de secours est affichée.',
                      )}
                    </p>
                  )}
                  {!APPEARANCE_READING_FONTS.some(
                    (font) => font.id === bibleFontFamily,
                  ) && (
                    <p className="appearance-font-legacy">
                      {t(
                        'appearanceEditor.currentFont',
                        'Police actuelle : {{font}}',
                        { font: findBibleFont(bibleFontFamily).label },
                      )}
                    </p>
                  )}
                  <div
                    className="appearance-font-grid"
                    role="group"
                    aria-label={t('settings.reading', 'Lecture')}
                  >
                    {APPEARANCE_READING_FONTS.map((font) => {
                      const personalityTitle = font.personalityKey
                        ? t(font.personalityKey, font.personality ?? font.label)
                        : (font.personality ?? font.label);
                      const subtitleText = font.subtitleKey
                        ? t(font.subtitleKey, font.subtitle ?? font.label)
                        : (font.subtitle ?? font.label);
                      return (
                        <button
                          type="button"
                          key={font.id}
                          onClick={() => {
                            hapticSelection();
                            setBibleFontFamily(font.id);
                          }}
                          aria-pressed={bibleFontFamily === font.id}
                          className="appearance-choice appearance-font-card"
                          aria-label={`${personalityTitle} — ${font.label}`}
                        >
                          <span
                            aria-hidden="true"
                            className="appearance-font-sample"
                            style={{ fontFamily: font.family }}
                          >
                            <strong>Ag</strong>
                            <span>
                              {t(
                                'appearanceEditor.psalmText',
                                'L’Éternel est mon berger\u00A0: je ne manquerai de rien.',
                              )}
                            </span>
                          </span>
                          <span className="appearance-font-name">
                            {personalityTitle}
                          </span>
                          <span className="appearance-font-caption">
                            {subtitleText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="appearance-reading-controls">
                    <fieldset className="mb-3">
                      <legend className="mb-2 text-xs font-medium text-text-muted">
                        {t('settings.reading.size', 'Taille')} ·{' '}
                        {t(activeSizeStep.labelKey, activeSizeStep.defaultLabel)}
                      </legend>
                      <div
                        className="reading-preferences-options"
                        role="group"
                        aria-label={t('settings.reading.size', 'Taille')}
                      >
                        {READING_SIZE_STEPS.map((step) => (
                          <button
                            key={step.id}
                            type="button"
                            aria-pressed={activeSizeStep.id === step.id}
                            onClick={() => {
                              hapticSelection();
                              setBibleFontSize(step.sizePx);
                              setBibleLineHeight(step.lineHeight);
                            }}
                          >
                            {t(step.labelKey, step.defaultLabel)}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <SliderRow
                      label={t(
                        'settings.reading.lineLength',
                        'Largeur de colonne',
                      )}
                      value={Math.min(
                        LINE_LENGTH_MAX,
                        Math.max(LINE_LENGTH_MIN, bibleLineLength),
                      )}
                      display={`${Math.min(LINE_LENGTH_MAX, Math.max(LINE_LENGTH_MIN, bibleLineLength))} ch`}
                      min={LINE_LENGTH_MIN}
                      max={LINE_LENGTH_MAX}
                      step={1}
                      onChange={setBibleLineLength}
                    />
                    <SliderRow
                      label={t(
                        'settings.reading.letterSpacing',
                        'Espacement des lettres',
                      )}
                      value={bibleLetterSpacing}
                      display={`${bibleLetterSpacing.toFixed(3)} em`}
                      min={LETTER_SPACING_MIN}
                      max={LETTER_SPACING_MAX}
                      step={0.005}
                      onChange={setBibleLetterSpacing}
                    />
                  </div>
                  <div className="appearance-reading-preview">
                    <span className="appearance-font-caption">
                      {t('appearanceEditor.liveReading', 'Aperçu de lecture')} ·{' '}
                      {t(
                        'appearanceEditor.psalmRef',
                        'Psaume\u00A023:1 · Louis Segond',
                      )}
                    </span>
                    <p
                      style={{
                        fontFamily: findBibleFont(bibleFontFamily).family,
                        fontSize: `${Number((bibleFontSize / 16).toFixed(4))}rem`,
                        lineHeight: bibleLineHeight,
                        letterSpacing: `${bibleLetterSpacing}em`,
                        maxWidth: `${bibleLineLength}ch`,
                      }}
                    >
                      {t(
                        'appearanceEditor.psalmText',
                        'L’Éternel est mon berger\u00A0: je ne manquerai de rien.',
                      )}
                    </p>
                  </div>
                </Section>
              </>
            )}
            {tab === 'glass' && (
              <Section title={t('settings.display', 'Affichage')}>
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-text-primary">
                      {t('settings.verseNumbers', 'Numéros de versets')}
                    </span>
                    <Toggle
                      label={t('settings.verseNumbers', 'Numéros de versets')}
                      on={showVerseNumbers}
                      onChange={toggleVerseNumbers}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-text-primary">
                      {t('settings.focusMode', 'Mode concentration')}
                    </span>
                    <Toggle
                      label={t('settings.focusMode', 'Mode concentration')}
                      on={focusMode}
                      onChange={() => setFocusMode(!focusMode)}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-2">
                    <span className="flex-1 text-sm font-medium text-text-primary">
                      {t(
                        'settings.reducedTransparency',
                        'Réduire la transparence',
                      )}
                      <span className="mt-0.5 block text-xs font-normal text-text-muted">
                        {t(
                          'settings.reducedTransparencyHint',
                          'Surfaces opaques, sans effet Glass.',
                        )}
                      </span>
                    </span>
                    <Toggle
                      label={t(
                        'settings.reducedTransparency',
                        'Réduire la transparence',
                      )}
                      on={reducedTransparency}
                      onChange={() =>
                        setReducedTransparency(!reducedTransparency)
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 py-2">
                    <span className="flex-1 text-sm font-medium text-text-primary">
                      {t('settings.highContrast', 'Contraste élevé')}
                      <span className="mt-0.5 block text-xs font-normal text-text-muted">
                        {t(
                          'settings.highContrastHint',
                          'Contours renforcés, fond décoratif atténué.',
                        )}
                      </span>
                    </span>
                    <Toggle
                      label={t('settings.highContrast', 'Contraste élevé')}
                      on={highContrast}
                      onChange={() => setHighContrast(!highContrast)}
                    />
                  </div>

                  <div className="py-2">
                    <fieldset>
                      <legend className="mb-2 text-sm font-medium text-text-primary">
                        {t('settings.motionLevel', 'Animations et mouvement')}
                      </legend>
                      <div className="reading-preferences-options">
                        {(
                          [
                            {
                              id: 'system',
                              label: t('settings.motionSystem', 'Système'),
                            },
                            {
                              id: 'full',
                              label: t('settings.motionFull', 'Complet'),
                            },
                            {
                              id: 'reduced',
                              label: t('settings.motionReduced', 'Réduit'),
                            },
                            {
                              id: 'none',
                              label: t('settings.motionNone', 'Aucun'),
                            },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            aria-pressed={motionLevel === opt.id}
                            onClick={() => {
                              hapticSelection();
                              setMotionLevel(opt.id);
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      {sessionMotionDegraded && (
                        <p className="mt-1.5 text-xs text-text-muted">
                          {t(
                            'settings.motionDegradedNotice',
                            'Mouvement allégé pour cette session afin de préserver la fluidité.',
                          )}
                        </p>
                      )}
                    </fieldset>
                  </div>

                  <div className="flex items-center justify-between gap-3 py-2">
                    <span className="flex-1 text-sm font-medium text-text-primary">
                      {t('settings.haptics', 'Retour haptique')}
                      <span className="mt-0.5 block text-xs font-normal text-text-muted">
                        {t(
                          'settings.hapticsHint',
                          'Vibrations discrètes lors d’un choix ou d’un verset retenu.',
                        )}
                      </span>
                    </span>
                    <Toggle
                      label={t('settings.haptics', 'Retour haptique')}
                      on={hapticsEnabled}
                      onChange={() => setHapticsEnabled(!hapticsEnabled)}
                    />
                  </div>
                </div>
              </Section>
            )}
          </div>
        </div>
      </div>
    </Frame>
  );
}
