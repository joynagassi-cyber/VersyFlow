import { SUPPORTED_LANGUAGES, normalizeLocaleCode } from '@/domains/i18n/config';

export const LANGUAGE_PAGE_SIZE = 8;
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim();

/** Search native name, French/English name, translated name and locale code. */
export function findLanguages(query: string, locale: string) {
  const term = normalize(query);
  const exactCode = SUPPORTED_LANGUAGES.find((language) => language.code.toLowerCase() === term);
  if (exactCode) return [exactCode];
  let names: Intl.DisplayNames | undefined;
  try {
    names = new Intl.DisplayNames([locale], { type: 'language' });
  } catch {
    /* Canonical names remain searchable. */
  }
  return SUPPORTED_LANGUAGES.filter((language) =>
    [
      language.code,
      language.name,
      language.displayName,
      names?.of(language.code),
      englishName(language.code),
    ].some((label) => label && normalize(label).includes(term)),
  );
}
function englishName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || code;
  } catch {
    return code;
  }
}
export function suggestedLanguages(selected: string, browserLanguage: string) {
  const codes = new Set([selected, normalizeLocaleCode(browserLanguage), 'fr', 'en']);
  return [...codes].flatMap((code) => {
    const language = SUPPORTED_LANGUAGES.find((item) => item.code === code);
    return language ? [language] : [];
  });
}
