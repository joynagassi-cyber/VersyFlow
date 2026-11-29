import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from './dialog';
import { Input } from './input';
import { DuoIcon } from './DuoIcon';
import { CheckIcon, ChevronDownIcon, GlobeIcon } from './solar-icons';
import { SUPPORTED_LANGUAGES } from '@/services/i18n-service';

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
const LEGACY_CODES: Record<string, string> = {
  danois: 'da',
  latin: 'la',
  suedois: 'sv',
  tagalog: 'tl',
  ukrainien: 'uk',
};
/** Bible catalogs include languages not offered as interface languages. */
export function bibleLanguageCode(value: string) {
  return (
    LEGACY_CODES[normalize(value)] ??
    SUPPORTED_LANGUAGES.find((l) =>
      [l.code, l.name, l.displayName].some(
        (n) => normalize(n) === normalize(value),
      ),
    )?.code ??
    value
  );
}

export function LanguageChoice({
  value,
  languages,
  onChange,
}: {
  value: string | null;
  languages: string[];
  onChange: (value: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const locale = i18n.resolvedLanguage || i18n.language || 'fr';
  const names = useMemo(() => {
    try {
      return new Intl.DisplayNames([locale], { type: 'language' });
    } catch {
      return undefined;
    }
  }, [locale]);
  const label = (code: string) => {
    try {
      return names?.of(code) || code;
    } catch {
      return code;
    }
  };
  const automatic = t('comparison.autoLanguage', 'Langue de la version active');
  const options = [...new Set(languages.map(bibleLanguageCode))].sort((a, b) =>
    label(a).localeCompare(label(b), locale),
  );
  const filtered = options.filter((code) => {
    const known = SUPPORTED_LANGUAGES.find((l) => l.code === code);
    return [code, label(code), known?.name, known?.displayName].some(
      (n) => n && normalize(n).includes(normalize(query)),
    );
  });
  const choose = (code: string) => {
    onChange(code);
    setOpen(false);
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setQuery('');
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex min-h-12 w-full min-w-0 items-center gap-3 rounded-xl border border-border bg-surface-tint px-3 py-2 text-start text-sm font-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label={t('comparison.language', 'Langue de comparaison')}
        >
          <DuoIcon
            icon={GlobeIcon}
            size={20}
            className="shrink-0 text-primary"
          />
          <span className="min-w-0 flex-1 break-words">
            {value ? label(bibleLanguageCode(value)) : automatic}
          </span>
          <DuoIcon
            icon={ChevronDownIcon}
            size={20}
            className="shrink-0 text-text-secondary"
          />
        </button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="comparison-language-dialog"
      >
        <DialogTitle className="pe-10 font-serif text-2xl">
          {t('comparison.language', 'Langue de comparaison')}
        </DialogTitle>
        <label
          className="mt-4 block text-sm text-text-secondary"
          htmlFor="comparison-language-search"
        >
          {t('setup.searchLanguage')}
        </label>
        <Input
          id="comparison-language-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('setup.searchLanguageExample')}
          className="mt-2 shrink-0"
        />
        <div
          className="mt-3 min-h-0 overflow-y-auto overscroll-contain"
          role="group"
          aria-label={t('comparison.language', 'Langue de comparaison')}
        >
          {[
            { code: '', name: automatic },
            ...filtered.map((code) => ({ code, name: label(code) })),
          ].map((option) => {
            const selected =
              (value ? bibleLanguageCode(value) : '') === option.code;
            return (
              <button
                key={option.code}
                type="button"
                aria-pressed={selected}
                onClick={() => choose(option.code)}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm text-text-primary outline-none hover:bg-surface-tint focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary aria-pressed:bg-surface-tint"
              >
                <span className="min-w-0 flex-1 break-words">
                  <bdi>{option.name}</bdi>
                </span>
                {selected && (
                  <DuoIcon
                    icon={CheckIcon}
                    size={20}
                    className="shrink-0 text-primary"
                  />
                )}
              </button>
            );
          })}
          {filtered.length === 0 && (
            <p role="status" className="px-3 py-4 text-sm text-text-secondary">
              {t('search.noResults', 'Aucun résultat')}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
