import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Input } from '@/components/ui/input';
import { useSettingsStore } from '@/store/settings-store';
import { SUPPORTED_LANGUAGES, isRTL } from '@/services/i18n-service';
import {
  findLanguages,
  LANGUAGE_PAGE_SIZE,
  suggestedLanguages,
} from '@/onboarding/languages';

export default function LanguageSettingsScreen() {
  const { t, i18n } = useTranslation();
  const selected = useSettingsStore((state) => state.uiLanguage) || 'fr';
  const setUiLanguage = useSettingsStore((state) => state.setUiLanguage);
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const results = query.trim()
    ? findLanguages(query, i18n.language)
    : all
      ? SUPPORTED_LANGUAGES
      : suggestedLanguages(selected, navigator.language);
  const pages = Math.max(1, Math.ceil(results.length / LANGUAGE_PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const select = async (code: string) => {
    if (pending || code === selected) return;
    setPending(true);
    setError(false);
    try {
      await i18n.changeLanguage(code);
      setUiLanguage(code);
      document.documentElement.dir = isRTL(code) ? 'rtl' : 'ltr';
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  };
  return (
    <FullScreenPage
      title={t('settings.uiLanguage', 'Langue de l’interface')}
      backPath="/tabs/settings"
    >
      <div className="screen-column-narrow space-y-6 py-4">
        <p className="max-w-prose text-base leading-relaxed text-text-secondary">
          {t('settingsPolish.languageHint')}
        </p>
        <div>
          <label
            htmlFor="settings-language-search"
            className="mb-2 block text-sm font-medium"
          >
            {t('setup.searchLanguage')}
          </label>
          <Input
            id="settings-language-search"
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
            placeholder={t('setup.searchLanguageExample')}
          />
        </div>
        <p className="text-sm text-text-secondary">
          {t('setup.selectedLanguage')}{' '}
          <bdi className="font-medium text-text-primary">
            {SUPPORTED_LANGUAGES.find((lang) => lang.code === selected)?.name}
          </bdi>
        </p>
        {error && (
          <p role="alert" className="text-sm text-error">
            {t('setup.languageError')}
          </p>
        )}
        <fieldset disabled={pending} aria-busy={pending}>
          <legend className="mb-3 font-serif text-xl">
            {t(
              all || query.trim()
                ? 'setup.languageCatalogue'
                : 'setup.suggestedLanguages',
            )}
          </legend>
          <div className="divide-y divide-border">
            {results
              .slice(
                current * LANGUAGE_PAGE_SIZE,
                (current + 1) * LANGUAGE_PAGE_SIZE,
              )
              .map((lang) => (
                <label
                  key={lang.code}
                  className="flex min-h-16 cursor-pointer items-center gap-4 py-4"
                >
                  <input
                    type="radio"
                    name="settings-language"
                    checked={selected === lang.code}
                    onChange={() => void select(lang.code)}
                    className="h-5 w-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    <bdi
                      lang={lang.code}
                      dir={lang.rtl ? 'rtl' : 'ltr'}
                      className="block text-base font-medium"
                    >
                      {lang.name}
                    </bdi>
                    <span className="mt-1 block text-sm text-text-secondary">
                      {lang.displayName}
                    </span>
                  </span>
                </label>
              ))}
          </div>
        </fieldset>
        {results.length === 0 && (
          <p role="status" className="text-sm text-text-secondary">
            {t('setup.noLanguage')}
          </p>
        )}
        {!query.trim() && (
          <button
            type="button"
            className="touch-target min-h-12 text-sm underline underline-offset-4"
            onClick={() => {
              setAll((value) => !value);
              setPage(0);
            }}
          >
            {all
              ? t('setup.showSuggestions')
              : t('setup.showAllLanguages', {
                  count: SUPPORTED_LANGUAGES.length,
                })}
          </button>
        )}
        {pages > 1 && (
          <nav
            aria-label={t('setup.languagePages')}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <button
              type="button"
              className="touch-target min-h-12 text-sm disabled:opacity-40"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              {t('setup.previousPage')}
            </button>
            <span role="status" className="text-sm text-text-secondary">
              {t('setup.page', { current: current + 1, total: pages })}
            </span>
            <button
              type="button"
              className="touch-target min-h-12 text-sm disabled:opacity-40"
              disabled={current === pages - 1}
              onClick={() => setPage(current + 1)}
            >
              {t('setup.nextPage')}
            </button>
          </nav>
        )}
      </div>
    </FullScreenPage>
  );
}
