import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { SUPPORTED_LANGUAGES, isRTL } from '@/services/i18n-service';
import { useSettingsStore } from '@/store/settings-store';
import { findLanguages, LANGUAGE_PAGE_SIZE, suggestedLanguages } from '@/onboarding/languages';

export default function LanguagePickerScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const setUiLanguage = useSettingsStore((state) => state.setUiLanguage);
  const uiLanguage = useSettingsStore((state) => state.uiLanguage);
  const [selected, setSelected] = useState(uiLanguage || 'fr');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [page, setPage] = useState(0);
  const [error, setError] = useState(false);
  const [applying, setApplying] = useState(false);
  const searching = query.trim().length > 0;
  const catalogue = searching || showAll;
  const results = catalogue
    ? findLanguages(query, i18n.resolvedLanguage || i18n.language)
    : suggestedLanguages(selected, navigator.language);
  const pages = Math.max(1, Math.ceil(results.length / LANGUAGE_PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const visible = results.slice(
    currentPage * LANGUAGE_PAGE_SIZE,
    (currentPage + 1) * LANGUAGE_PAGE_SIZE,
  );
  const chosen = SUPPORTED_LANGUAGES.find((language) => language.code === selected);
  const selectLanguage = async (code: string) => {
    if (applying) return;
    setApplying(true);
    setError(false);
    try {
      await i18n.changeLanguage(code);
      setUiLanguage(code);
      setSelected(code);
      document.documentElement.dir = isRTL(code) ? 'rtl' : 'ltr';
    } catch {
      setError(true);
    } finally {
      setApplying(false);
    }
  };

  return (
    <OnboardingShell
      step={1}
      title={t('onboarding.selectLanguage', 'Choisir votre langue')}
      subtitle={t('setup.languageHint')}
      onBack={() => navigate('/onboarding/welcome')}
      footer={
        <Button
          type="button"
          className="w-full"
          disabled={applying}
          aria-busy={applying}
          onClick={() => navigate('/onboarding/translation-select')}
        >
          {t('common.continue', 'Continuer')}
        </Button>
      }
    >
      <div className="mb-6">
        <label htmlFor="setup-language-search" className="mb-2 block text-sm text-text-secondary">
          {t('setup.searchLanguage')}
        </label>
        <Input
          id="setup-language-search"
          type="search"
          autoComplete="off"
          value={query}
          placeholder={t('setup.searchLanguageExample')}
          onChange={(event) => {
            setQuery(event.target.value);
            setPage(0);
          }}
        />
      </div>
      <p className="mb-4 text-sm text-text-secondary">
        {t('setup.selectedLanguage')}{' '}
        <bdi className="font-medium text-text-primary">{chosen?.name}</bdi>
      </p>
      {error && (
        <p role="alert" className="mb-4 text-sm text-text-primary">
          {t('setup.languageError')}
        </p>
      )}
      <fieldset>
        <legend className="mb-3 font-serif text-xl">
          {catalogue ? t('setup.languageCatalogue') : t('setup.suggestedLanguages')}
        </legend>
        <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">
          {visible.map((language) => (
            <label
              key={language.code}
              className="flex min-h-16 cursor-pointer items-center gap-3 border-b border-border py-3 text-start"
            >
              <input
                type="radio"
                name="setup-language"
                value={language.code}
                disabled={applying}
                checked={selected === language.code}
                onChange={() => void selectLanguage(language.code)}
                className="h-5 w-5 shrink-0 accent-primary"
              />
              <span className="min-w-0">
                <bdi
                  lang={language.code}
                  dir={language.rtl ? 'rtl' : 'ltr'}
                  className="block text-base font-medium text-text-primary"
                >
                  {language.name}
                </bdi>
                <span className="mt-1 block text-sm text-text-secondary">
                  {language.displayName}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {results.length === 0 && (
        <div role="status" className="py-6">
          <p className="text-base text-text-secondary">{t('setup.noLanguage')}</p>
          <button
            type="button"
            className="touch-target mt-3 min-h-12 text-primary underline"
            onClick={() => {
              setQuery('');
              setPage(0);
            }}
          >
            {t('common.clear')}
          </button>
        </div>
      )}
      {!searching && (
        <button
          type="button"
          className="touch-target mt-4 min-h-12 text-sm text-primary underline underline-offset-4"
          onClick={() => {
            setShowAll((value) => !value);
            setPage(0);
          }}
        >
          {showAll
            ? t('setup.showSuggestions')
            : t('setup.showAllLanguages', { count: SUPPORTED_LANGUAGES.length })}
        </button>
      )}
      {catalogue && pages > 1 && (
        <nav
          aria-label={t('setup.languagePages')}
          className="mt-4 flex flex-wrap items-center justify-between gap-3"
        >
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
            className="touch-target min-h-12 text-sm text-text-secondary"
          >
            {t('setup.previousPage')}
          </button>
          <span role="status" aria-live="polite" className="text-sm text-text-secondary">
            {t('setup.page', { current: currentPage + 1, total: pages })}
          </span>
          <button
            type="button"
            disabled={currentPage === pages - 1}
            onClick={() => setPage(currentPage + 1)}
            className="touch-target min-h-12 text-sm text-text-secondary"
          >
            {t('setup.nextPage')}
          </button>
        </nav>
      )}
    </OnboardingShell>
  );
}
