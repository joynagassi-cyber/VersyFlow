/**
 * ThemePicker — a calm, image-led gallery for the reading-space background.
 * The active choice stays visible, categories are easy to scan, and the
 * neutral light/dark/system options remain one step away.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  CheckIcon as Check,
  ComputerIcon,
  Moon01Icon,
  Sun01Icon,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { useAppearanceStore } from '@/store/appearance-store';
import {
  ALL_THEMES,
  THEME_CATEGORIES,
  categoryDisplayName,
  findThemeById,
  themeDisplayName,
  themeLandscapeUrl,
  themeThumbUrl,
  type ThemeCatalogEntry,
} from '@/theme/theme-catalog';
import { hapticSelection } from '@/lib/haptics';
import { cn } from '@/lib/utils';

type ThemeMode = 'light' | 'dark' | 'system';

function foldSearch(value: string, language: string) {
  return value
    .trim()
    .toLocaleLowerCase(language)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export default function ThemePickerScreen() {
  const { t, i18n } = useTranslation();
  const colorThemeId = useAppearanceStore((s) => s.colorThemeId);
  const backgroundType = useAppearanceStore((s) => s.backgroundType);
  const themeMode = useAppearanceStore((s) => s.themeMode);
  const setBackgroundType = useAppearanceStore((s) => s.setBackgroundType);
  const setThemeMode = useAppearanceStore((s) => s.setThemeMode);
  const setColorTheme = useAppearanceStore((s) => s.setColorTheme);
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const activeTheme = backgroundType === 'image' ? findThemeById(colorThemeId) : null;
  const curatedCategory = THEME_CATEGORIES.find((item) => item.id === 'architecture-sacree');
  const curatedTheme = curatedCategory?.themes[0]
    ? { ...curatedCategory.themes[0], category: curatedCategory.id }
    : ALL_THEMES[0];
  const heroTheme = activeTheme ?? curatedTheme;
  const heroCategory = heroTheme
    ? THEME_CATEGORIES.find((item) => item.id === heroTheme.category)
    : undefined;
  const search = foldSearch(query, i18n.language);
  const visibleThemes = THEME_CATEGORIES.filter(
    (item) => category === 'all' || item.id === category,
  )
    .flatMap((item) =>
      item.themes
        .filter((theme) => {
          if (!search) return true;
          const categoryName = categoryDisplayName(item, i18n.language);
          return [
            themeDisplayName(theme, i18n.language),
            theme.name,
            theme.motif,
            categoryName,
          ].some((value) => foldSearch(value, i18n.language).includes(search));
        })
        .map((theme) => ({ ...theme, category: item.id })),
    )
    .sort((a, b) => Number(b.id === activeTheme?.id) - Number(a.id === activeTheme?.id));

  const themeModes: {
    value: ThemeMode;
    label: string;
    Icon: typeof Sun01Icon;
  }[] = [
    { value: 'light', label: t('settings.themeLight', 'Clair'), Icon: Sun01Icon },
    { value: 'dark', label: t('settings.themeDark', 'Sombre'), Icon: Moon01Icon },
    { value: 'system', label: t('settings.themeSystem', 'Système'), Icon: ComputerIcon },
  ];

  const choosePlainMode = (mode: ThemeMode) => {
    setBackgroundType('none');
    setColorTheme(null);
    setThemeMode(mode);
  };

  const selectTheme = (theme: ThemeCatalogEntry) => {
    hapticSelection();
    setColorTheme(theme.id);
  };

  return (
    <FullScreenPage
      backPath="/settings/appearance"
      title={t('settings.themeImage', "Thèmes d'image")}
      subtitle={t('settingsPolish.galleryHint')}
      column="wide"
      headerClassName="theme-gallery-header"
      className="theme-gallery-canvas"
    >
      <div className="theme-gallery">
        {heroTheme && (
          <section className="theme-gallery-hero" aria-labelledby="theme-gallery-hero-title">
            <div className="theme-gallery-hero-copy">
              <span className="theme-gallery-eyebrow">
                {activeTheme
                  ? t('settings.themeApplied', 'Thème appliqué')
                  : t('appearanceEditor.preview', 'Aperçu')}
              </span>
              <h2 id="theme-gallery-hero-title">
                {activeTheme
                  ? themeDisplayName(activeTheme, i18n.language)
                  : t('practicePolish.appearanceTitle', 'Votre espace de lecture')}
              </h2>
              <p>{t('settingsPolish.appearanceIntro')}</p>
              {activeTheme && heroCategory && (
                <p className="theme-gallery-current" role="status">
                  <span className="theme-gallery-current-dot" aria-hidden="true" />
                  {categoryDisplayName(heroCategory, i18n.language)}
                </p>
              )}
            </div>
            <figure className="theme-gallery-hero-media">
              <img
                src={themeLandscapeUrl(heroTheme.id)}
                alt=""
                width="1248"
                height="832"
                loading="eager"
                decoding="async"
              />
              <figcaption>
                <span>{themeDisplayName(heroTheme, i18n.language)}</span>
                {!activeTheme && <span>{t('appearanceEditor.preview', 'Aperçu')}</span>}
              </figcaption>
            </figure>
          </section>
        )}

        <section className="theme-gallery-browser" aria-labelledby="theme-gallery-title">
          <div className="theme-gallery-browser-heading">
            <div>
              <h2 id="theme-gallery-title">{t('settings.themePick', 'Choisir un thème')}</h2>
              <p role="status">
                {t('settings.themeImagesCount', {
                  count: visibleThemes.length,
                  defaultValue: '{{count}} thèmes',
                })}
              </p>
            </div>
            <label className="theme-gallery-search">
              <span>{t('practicePolish.searchThemes', 'Rechercher un thème')}</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
          </div>

          <nav
            className="theme-gallery-categories"
            aria-label={t('appearanceEditor.categories', 'Catégories')}
          >
            <button
              type="button"
              className="touch-target"
              aria-pressed={category === 'all'}
              onClick={() => setCategory('all')}
            >
              <span>{t('appearanceEditor.all', 'Tous')}</span>
              <span className="theme-gallery-category-count">{ALL_THEMES.length}</span>
            </button>
            {THEME_CATEGORIES.map((item) => (
              <button
                key={item.id}
                type="button"
                className="touch-target"
                aria-pressed={category === item.id}
                onClick={() => setCategory(item.id)}
              >
                <span>
                  {t(`appearanceEditor.cat_${item.id}`, categoryDisplayName(item, i18n.language))}
                </span>
                <span className="theme-gallery-category-count">{item.themes.length}</span>
              </button>
            ))}
          </nav>

          {visibleThemes.length ? (
            <div className="theme-gallery-grid">
              {visibleThemes.map((theme) => {
                const active = backgroundType === 'image' && colorThemeId === theme.id;
                const available = theme.id !== 'obj-miroir';
                const title = t(
                  `appearanceEditor.theme_${theme.id}`,
                  themeDisplayName(theme, i18n.language),
                );
                const categoryName = categoryDisplayName(
                  THEME_CATEGORIES.find((item) => item.id === theme.category) ?? {
                    id: theme.category,
                    name: theme.category,
                  },
                  i18n.language,
                );

                return (
                  <button
                    key={theme.id}
                    type="button"
                    disabled={!available}
                    aria-pressed={active}
                    onClick={() => selectTheme(theme)}
                    className={cn('theme-gallery-card', active && 'is-active')}
                  >
                    {available ? (
                      <picture className="theme-gallery-card-media">
                        <source type="image/webp" srcSet={themeThumbUrl(theme.id)} />
                        <img
                          src={themeLandscapeUrl(theme.id)}
                          alt=""
                          width="1248"
                          height="832"
                          loading="lazy"
                          decoding="async"
                        />
                      </picture>
                    ) : (
                      <span className="theme-gallery-card-unavailable">
                        {t('appearanceEditor.imageUnavailable', 'Image indisponible')}
                      </span>
                    )}
                    <span className="theme-gallery-card-content">
                      <span className="theme-gallery-card-copy">
                        <span className="theme-gallery-card-title">{title}</span>
                        <span className="theme-gallery-card-category">{categoryName}</span>
                      </span>
                      <span
                        className="theme-gallery-swatch"
                        style={{ backgroundColor: theme.color }}
                        aria-hidden="true"
                      />
                    </span>
                    {active && (
                      <span className="theme-gallery-selected">
                        <DuoIcon icon={Check} size={16} />
                        {t('settings.themeApplied', 'Thème appliqué')}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="theme-gallery-empty" role="status">
              {t('practicePolish.noThemes', 'Aucun thème ne correspond à cette recherche.')}
            </p>
          )}
        </section>

        <section className="theme-gallery-plain" aria-labelledby="theme-gallery-plain-title">
          <div className="theme-gallery-plain-heading">
            <h2 id="theme-gallery-plain-title">
              {t('settingsPolish.plainBackground', 'Sans image de fond')}
            </h2>
            <p>{t('settingsPolish.appearanceIntro')}</p>
          </div>
          <div className="theme-gallery-modes">
            {themeModes.map(({ value, label, Icon }) => {
              const active = backgroundType === 'none' && themeMode === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => choosePlainMode(value)}
                  className={cn('theme-gallery-mode', active && 'is-active')}
                >
                  <span className="theme-gallery-mode-preview" data-mode={value} aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  <span className="theme-gallery-mode-label">
                    <DuoIcon icon={Icon} size={20} />
                    {label}
                  </span>
                  {active && (
                    <DuoIcon icon={Check} size={20} className="theme-gallery-mode-check" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </FullScreenPage>
  );
}
