import { formatLocaleInteger } from './number-format';
import { formatLegacyInterpolation } from './legacy-interpolation';
import { loadScriptFont } from './script-fonts';
import { flattenNamespaces } from './flatten-resources';
/**
 * i18next Initialization Module
 *
 * Dynamically imports all locale files and initializes i18next
 * so react-i18next useTranslation() works app-wide.
 *
 * Strategy: Flatten namespace-key pairs into flat keys under a
 * single 'translation' namespace (e.g. 'session.activeSessionTitle'),
 * then set defaultNS='translation' and keySeparator=false so that
 * t('session.activeSessionTitle') resolves correctly.
 *
 * Locales are imported by file name. For locales whose code contains
 * characters that are not valid JS identifiers (e.g. `zh-Hant`), the
 * exported const uses a camelCase alias (`zhHant`) — the mapping
 * below handles that so `import('./locales/zh-Hant.ts')` still works.
 */

import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import type { Resource, TOptions } from 'i18next';
import { normalizeLocaleCode } from '@/domains/i18n/config';

/**
 * All supported locales, ordered by language family / population so the
 * most common ones are registered first (helps i18next pick a good default
 * detector result when `lng` is not explicitly set).
 */
const LOCALES = [
  // Core (bundled, complete)
  'fr',
  'en',
  // Existing locales (coverage is measured, not assumed complete)
  'ar',
  'de',
  'zh',
  // Batch A
  'es',
  'pt',
  'id',
  'ms',
  'vi',
  // Batch B
  'hi',
  'sw',
  'ta',
  'te',
  'th',
  // Batch C
  'tr',
  'ru',
  'ja',
  'ko',
  'he',
  // Batch D
  'nl',
  'pl',
  'it',
  'fa',
  'bn',
  // Batch E
  'ur',
  'am',
  'ne',
  'ha',
  'yo',
  // Batch F
  'ku',
  'ps',
  'sd',
  'ml',
  'si',
  // Batch G
  'km',
  'lo',
  'my',
  'zh-Hant',
  'fil',
  // Batch H
  'ig',
  'tw',
  'so',
  'dz',
  'st',
] as const;

/**
 * For locale codes whose file export name differs from the code itself
 * (JS identifier rules: no hyphens), map the locale code to the actual
 * exported constant name in `locales/<code>.ts`.
 */
const EXPORT_ALIASES: Record<string, string> = {
  'zh-Hant': 'zhHant',
};

const NAMESPACES = [
  'settingsPolish',
  'practicePolish',
  'drawer',
  'homeDesign',
  'rehearsal',
  'reader',
  'editorial',
  'practice',
  'setup',
  'common',
  'onboarding',
  'home',
  'bible',
  'session',
  'review',
  'progress',
  'settings',
  'errors',
  'comparison',
  'family',
  'semantic',
  'recallWriting',
  'nav',
  'search',
  'sync',
  'workspace',
  'notifications',
  'profile',
  'notFound',
  'auth',

  'mastery',
  'collections',
  'achievements',
  'analytics',
  'memory',
  'history',
  'dock',
  'settingsTab',
  'journey',
  'loading',
  'onboardingJourney',
  'errorBoundary',
  'reminders',
  'stats',
  'demo',
  'weeklyReminders',
  'reviewCalendar',
  'appearanceEditor',
  'settingsHub',
  'familyPlus',
  'tree',
  'notes',
  'shell',
] as const;

/**
 * Build i18next resources: flatten nested locale objects into
 * flat dot-notation keys under the 'translation' namespace.
 * e.g. { fr: { translation: { 'common.back': 'Retour', ... } } }
 */
async function buildResources(): Promise<Resource> {
  const resources: Resource = {};

  // A serial await imposed 45 network round trips before the first render.
  // Fetch independent language chunks together; preserve registration order below.
  const dictionaries = await Promise.all(
    LOCALES.map(async (lng) => {
      const mod = (await import(`./locales/${lng}.ts`)) as Record<
        string,
        unknown
      >;
      const exportName = EXPORT_ALIASES[lng] ?? lng;
      const localeData = mod[exportName];

      if (!localeData || typeof localeData !== 'object') {
        console.warn(
          `[i18next-init] No locale data found for ${lng} (export: ${exportName})`,
        );
        return undefined;
      }

      return flattenNamespaces(
        localeData as Record<string, unknown>,
        NAMESPACES,
      );
    }),
  );
  for (const [index, lng] of LOCALES.entries()) {
    const translation = dictionaries[index];
    if (translation) resources[lng] = { translation };
  }

  return resources;
}

/**
 * Initialize i18next with all locales and namespaces.
 * Must be called before any component uses useTranslation().
 */
export async function initI18next(): Promise<void> {
  const [, resources] = await Promise.all([
    import('./plural-rules'),
    buildResources(),
  ]);

  // Detect the device/browser language on first launch so the app opens
  // in the user's language instead of a hardcoded default. Detector order:
  // localStorage → navigator. The persisted choice (localStorage key
  // 'versyflow:ui:language') is written by the settings store and boot, so
  // an explicit user selection always wins over the raw navigator locale
  // after the first launch.
  //
  // Normalize the persisted/detected value to a supported bare code before
  // passing it to i18next — otherwise a compound tag (e.g. 'fr-CA') would
  // be left as `i18next.language` while the app actually renders in the
  // fallback EN resource (load: 'currentOnly'), silently diverging RTL and
  // getLanguageInfo() from the active resource.
  let savedLang: string | null = null;
  try {
    savedLang =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem('versyflow:ui:language')
        : null;
  } catch {
    // Privacy modes and denied storage must not prevent language initialization.
  }
  const resolvedLang = savedLang ? normalizeLocaleCode(savedLang) : undefined;

  await i18next
    .use({
      type: 'postProcessor',
      name: 'legacyPlaceholders',
      process(value: string, _key: string | string[], options: TOptions) {
        return formatLegacyInterpolation(
          value,
          options,
          options.lng ?? i18next.resolvedLanguage ?? i18next.language,
        );
      },
    })
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
      resources,
      lng: resolvedLang, // undefined → detector decides (navigator on first launch)
      fallbackLng: 'en',
      supportedLngs: [...LOCALES],
      defaultNS: 'translation',
      ns: ['translation'],
      keySeparator: false,
      interpolation: { escapeValue: false },
      postProcess: ['legacyPlaceholders'],
      load: 'currentOnly',
      preload: Array.from(LOCALES),
      detection: {
        // No caches: a stale persisted choice always wins over navigator,
        // so the detector must not re-write the localStorage key — that would
        // clobber an explicit user selection on the next launch.
        order: savedLang ? ['localStorage', 'navigator'] : ['navigator'],
        convertDetectedLanguage: normalizeLocaleCode,
        lookupLocalStorage: 'versyflow:ui:language',
        caches: [],
      },
    });
  i18next.services.formatter?.add('worldInteger', (value: unknown, language) =>
    formatLocaleInteger(
      typeof value === 'number' ? value : Number.NaN,
      language ?? i18next.language,
    ),
  );
  await loadScriptFont(i18next.language).catch((error) =>
    console.warn('[i18n] Script font unavailable', error),
  );
}

export default i18next;
