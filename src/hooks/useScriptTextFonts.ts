import { useEffect, useMemo } from 'react';
import type { CSSProperties } from 'react';
import { preloadScriptFont, scriptFontFor } from '@/i18n/script-fonts';
import { textScriptLocales } from '@/i18n/text-script-fonts';

/** Content-local fallback: never mutate the UI language, direction or root font.
 * Generated faces exclude Latin, so mixed quotes retain the user's Latin font.
 */
export function useScriptTextFonts(
  text: string,
  languageHint?: string,
): CSSProperties {
  const localesKey = useMemo(
    () => textScriptLocales(text, languageHint).join('|'),
    [text, languageHint],
  );
  useEffect(() => {
    if (!localesKey) return;
    void Promise.all(localesKey.split('|').map(locale => preloadScriptFont(locale))).catch(
      (error) => {
        console.warn('[i18n] Content script font unavailable', error);
      },
    );
  }, [localesKey]);
  return useMemo(() => {
    if (!localesKey) return {};
    const families = localesKey
      .split('|')
      .map((locale) => scriptFontFor(locale)?.family)
      .filter(Boolean);
    return {
      '--locale-font':
        families.map((family) => `"${family}"`).join(', ') +
        ', var(--ui-script-font, "VersyFlow Script Fallback")',
    } as CSSProperties;
  }, [localesKey]);
}
