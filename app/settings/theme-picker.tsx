/**
 * ThemePicker — select an image-based color theme from the 100-theme catalog.
 *
 * Grid of landscape thumbnails grouped by category (10 categories × 10
 * themes). Each thumbnail shows the motif + name + a color swatch. Selecting
 * one applies the portrait as the app background (via ThemeManager) and sets
 * the accent color to the theme's core hex. The current selection is
 * persisted in the appearance store.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { CheckIcon as Check } from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { useAppearanceStore } from '@/store/appearance-store';
import {
  THEME_CATEGORIES,
  categoryDisplayName,
  themeDisplayName,
  themeLandscapeUrl,
  themeThumbUrl,
  type ThemeCatalogEntry,
} from '@/theme/theme-catalog';
import { cn } from '@/lib/utils';

export default function ThemePickerScreen() {
  const { t, i18n } = useTranslation();
  const colorThemeId = useAppearanceStore((s) => s.colorThemeId);
  const backgroundType = useAppearanceStore((s) => s.backgroundType);
  const setBackgroundType = useAppearanceStore((s) => s.setBackgroundType);
  const setThemeMode = useAppearanceStore((s) => s.setThemeMode);
  const setColorTheme = useAppearanceStore((s) => s.setColorTheme);
  const [expanded, setExpanded] = useState<string | null>(
    THEME_CATEGORIES[0].id,
  );

  const select = (entry: Omit<ThemeCatalogEntry, 'category'>) => {
    setColorTheme(entry.id);
  };

  return (
    <FullScreenPage
      backPath="/settings/appearance"
      title={t('settings.themeImage', "Thème d'image")}
    >
      <div className="screen-column">
        <p className="mb-6 text-base leading-relaxed text-text-secondary">
          {t('settingsPolish.galleryHint')}
        </p>
        <section className="mb-6 border-y border-border py-5">
          <h2 className="mb-3 font-serif text-xl">
            {t('settingsPolish.plainBackground')}
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {(['light', 'dark'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setBackgroundType('none');
                  setColorTheme(null);
                  setThemeMode(mode);
                }}
                className="touch-target min-h-12 rounded-sm border border-border px-4 py-3 text-start text-sm font-medium"
              >
                {t(
                  mode === 'light'
                    ? 'settings.themeLight'
                    : 'settings.themeDark',
                )}
              </button>
            ))}
          </div>
        </section>
        {/* Category accordion */}
        {THEME_CATEGORIES.map((cat) => {
          const open = expanded === cat.id;
          return (
            <section key={cat.id} className="mb-3 border-b border-border pb-3">
              <button
                type="button"
                onClick={() => setExpanded(open ? null : cat.id)}
                aria-expanded={open}
                aria-controls={`theme-category-${cat.id}`}
                className="touch-target flex min-h-12 w-full items-center justify-between gap-3 py-3 text-start"
              >
                <span className="text-sm font-bold text-text-primary">
                  {t(
                    `appearanceEditor.cat_${cat.id}`,
                    categoryDisplayName(cat, i18n.language),
                  )}
                </span>
                <span className="text-xs text-text-muted">
                  {cat.themes.length} · {open ? '▲' : '▼'}
                </span>
              </button>
              {open && (
                <div
                  id={`theme-category-${cat.id}`}
                  className="grid grid-cols-2 gap-4 py-3 md:grid-cols-3"
                >
                  {cat.themes.map((entry) => {
                    const active =
                      backgroundType === 'image' && colorThemeId === entry.id;
                    const available = entry.id !== 'obj-miroir';
                    const title = t(
                      `appearanceEditor.theme_${entry.id}`,
                      themeDisplayName(entry, i18n.language),
                    );
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        disabled={!available}
                        aria-pressed={active}
                        onClick={() => select(entry)}
                        className={cn(
                          'relative overflow-hidden rounded-xl border-2 p-2 text-start transition',
                          active ? 'border-primary' : 'border-border',
                          !available && 'opacity-50',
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
                              alt={title}
                              loading="lazy"
                              decoding="async"
                              className="aspect-[3/2] w-full rounded-lg bg-surface-2 object-cover"
                            />
                          </picture>
                        ) : (
                          <div className="flex aspect-[3/2] w-full items-center justify-center rounded-lg bg-surface-2 text-xs text-text-muted">
                            {t(
                              'appearanceEditor.imageUnavailable',
                              'Image indisponible',
                            )}
                          </div>
                        )}
                        <div className="mt-1.5 flex items-center gap-1.5">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ background: entry.color }}
                          />
                          <span className="break-words text-sm font-medium text-text-primary">
                            {title}
                          </span>
                          {active && (
                            <span className="ms-auto flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary">
                              <DuoIcon icon={Check} size={16} />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </FullScreenPage>
  );
}
