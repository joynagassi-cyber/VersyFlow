import { normalizeLocaleCode } from '@/domains/i18n/config';

/** Detect scripts, not languages. A language hint disambiguates Han typography;
 * it must not be inferred from a translation's filename or presented as a
 * certified language identification. Latin keeps the chosen editorial font.
 */
export function textScriptLocales(
  text: string,
  preferredLanguage?: string,
): string[] {
  const locales: string[] = [];
  const kana = /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text);
  const hangul = /\p{Script=Hangul}/u.test(text);
  if (kana) locales.push('ja');
  if (hangul) locales.push('ko');
  if (/\p{Script=Han}/u.test(text) && !kana && !hangul) {
    const preferred = preferredLanguage
      ? normalizeLocaleCode(preferredLanguage)
      : 'zh';
    locales.push(
      ['zh-Hant', 'ja', 'ko'].includes(preferred) ? preferred : 'zh',
    );
  }
  const scripts: [RegExp, string][] = [
    [/\p{Script=Arabic}/u, 'ar'],
    [/\p{Script=Hebrew}/u, 'he'],
    [/\p{Script=Devanagari}/u, 'hi'],
    [/\p{Script=Bengali}/u, 'bn'],
    [/\p{Script=Tamil}/u, 'ta'],
    [/\p{Script=Telugu}/u, 'te'],
    [/\p{Script=Malayalam}/u, 'ml'],
    [/\p{Script=Sinhala}/u, 'si'],
    [/\p{Script=Ethiopic}/u, 'am'],
    [/\p{Script=Khmer}/u, 'km'],
    [/\p{Script=Lao}/u, 'lo'],
    [/\p{Script=Myanmar}/u, 'my'],
    [/\p{Script=Thai}/u, 'th'],
    [/\p{Script=Tibetan}/u, 'dz'],
  ];
  for (const [pattern, locale] of scripts)
    if (pattern.test(text)) locales.push(locale);
  return locales;
}
