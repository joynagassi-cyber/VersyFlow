import { normalizeLocaleCode } from '@/domains/i18n/config';
import { formatLocaleInteger } from './number-format';

/** Compatibility for older catalogues that use {count}, not {{count}}.
 * Only supplied primitive options are interpolated; missing options stay intact
 * for callers that still explicitly format a legacy template themselves.
 * Values are substituted once, never parsed as a new interpolation template.
 */
export function formatLegacyInterpolation(
  text: string,
  options: Record<string, unknown>,
  language: string,
): string {
  const locale = normalizeLocaleCode(language);
  return text.replace(
    /(?<!\{)\{([A-Za-z][A-Za-z0-9_]*)\}(?!\})/g,
    (token, name: string) => {
      if (Object.prototype.hasOwnProperty.call(options, name)) {
        const value = options[name];
        if (typeof value === 'number') {
          return Number.isSafeInteger(value)
            ? formatLocaleInteger(value, locale)
            : String(value);
        }
        if (typeof value === 'string' || typeof value === 'boolean')
          return String(value);
      }
      const pluralCount =
        typeof options.count === 'number'
          ? options.count
          : typeof options.days === 'number'
            ? options.days
            : undefined;
      if (name === 'plural' && typeof pluralCount === 'number') {
        // Compatibility only: do not append a Latin s to Arabic, Persian, etc.
        // New count-neutral/CLDR families never need this legacy suffix.
        const plural =
          new Intl.PluralRules(locale === 'tw' ? 'ak' : locale).select(
            pluralCount,
          ) !== 'one';
        return plural && ['en', 'fr', 'es', 'pt'].includes(locale) ? 's' : '';
      }
      return token;
    },
  );
}
