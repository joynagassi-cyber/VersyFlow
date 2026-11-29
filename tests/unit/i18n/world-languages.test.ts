import { afterEach, describe, expect, it, vi } from 'vitest';
import i18next from 'i18next';
import { flattenNamespaces } from '@/i18n/flatten-resources';
import { initI18next } from '@/i18n/i18next-init';
import {
  isRTL,
  normalizeLocaleCode,
  SUPPORTED_LANGUAGES,
} from '@/domains/i18n/config';

afterEach(() => vi.restoreAllMocks());
describe('world language routing and scripts', () => {
  it.each([
    ['zh-TW', 'zh-Hant'],
    ['zh-HK', 'zh-Hant'],
    ['zh-MO', 'zh-Hant'],
    ['zh-Hant-HK', 'zh-Hant'],
    ['zh_Hant_TW', 'zh-Hant'],
    ['zh-Hans-TW', 'zh'],
    ['zh-CN', 'zh'],
    ['zh-SG', 'zh'],
    [' fr_CA ', 'fr'],
    ['es-419', 'es'],
    ['pt-BR', 'pt'],
    ['iw-IL', 'he'],
    ['in-ID', 'id'],
    ['unknown-ZZ', 'fr'],
  ])('resolves %s to the correct shipped resource %s', (raw, expected) => {
    expect(normalizeLocaleCode(raw)).toBe(expected);
  });
  it.each(['ar-MA', 'he-IL', 'fa-IR', 'ur-PK', 'ps-AF', 'sd-PK'])(
    'uses RTL for %s',
    (code) => {
      expect(isRTL(code)).toBe(true);
    },
  );
  it('keeps all locale direction metadata consistent with script resolution', () => {
    for (const language of SUPPORTED_LANGUAGES)
      expect(isRTL(language.code)).toBe(language.rtl);
    expect(isRTL('ku')).toBe(false); // The shipped Kurdish resource is Latin-script.
    expect(isRTL('hi')).toBe(false);
    expect(normalizeLocaleCode(null)).toBe('fr');
  });
  it('normalizes device Traditional Chinese during real detector initialization', async () => {
    localStorage.removeItem('versyflow:ui:language');
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['zh-TW']);
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('zh-TW');
    await initI18next();
    expect(i18next.language).toBe('zh-Hant');
    expect(i18next.t('shell.openMenu')).toBe('開啟選單');
  });
  it('does not fail startup when language preference storage is denied', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fa-IR']);
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('fa-IR');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    await expect(initI18next()).resolves.toBeUndefined();
    expect(i18next.language).toBe('fa');
  });
  it('has direct target-language More-menu resources for all 45 registered languages without English fallback', async () => {
    await initI18next();
    for (const language of SUPPORTED_LANGUAGES) {
      for (const key of [
        'settingsPolish.more',
        'settingsPolish.moreHint',
        'settingsPolish.customizeNav',
      ]) {
        const value: unknown = i18next.getResource(
          language.code,
          'translation',
          key,
        );
        expect(typeof value, `${language.code}:${key}`).toBe('string');
        expect((value as string).trim().length).toBeGreaterThan(0);
      }
    }
  });
  it('has every lateral-menu label in all locales without an English fallback', async () => {
    await initI18next();
    for (const language of SUPPORTED_LANGUAGES) {
      for (const key of ['profile.localMode', 'settingsPolish.onThisDevice']) {
        expect(typeof i18next.getResource(language.code, 'translation', key), `${language.code}:${key}`).toBe('string');
      }
      for (const key of ['subtitle', 'viewProfile', 'search', 'practice', 'library', 'progress', 'appearance']) {
        const value = i18next.getResource(language.code, 'translation', `drawer.${key}`) as unknown;
        expect(typeof value, `${language.code}:drawer.${key}`).toBe('string');
        expect((value as string).trim().length).toBeGreaterThan(0);
        if (!['fr', 'en'].includes(language.code)) expect(value).not.toBe(i18next.getResource('en', 'translation', `drawer.${key}`));
      }
    }
  });
  it('has direct resolved labels for all five mobile pages and settings in every locale', async () => {
    await initI18next();
    for (const language of SUPPORTED_LANGUAGES) {
      for (const destination of [0, 1, 2, 3, 4, 31])
        expect(
          typeof i18next.getResource(
            language.code,
            'translation',
            `settingsPolish.destination${destination}`,
          ),
          `${language.code}:${destination}`,
        ).toBe('string');
    }
  });
  it('reuses target-language terms without replacing explicit contextual labels or crossing namespace boundaries', () => {
    const data = {
      nav: { home: 'Localized home' },
      settingsPolish: { destination1: 'Contextual Bible' },
    };
    expect(flattenNamespaces(data, ['nav', 'settingsPolish'])).toMatchObject({
      'settingsPolish.destination0': 'Localized home',
      'settingsPolish.destination1': 'Contextual Bible',
    });
    expect(
      flattenNamespaces(data, ['nav'])['settingsPolish.destination0'],
    ).toBeUndefined();
    expect(
      flattenNamespaces(data, ['settingsPolish'])[
        'settingsPolish.destination0'
      ],
    ).toBeUndefined();
  });
  it('ships all 20 shell keys directly in the 17 newly translated locales', async () => {
    await initI18next();
    const english = i18next.getResourceBundle('en', 'translation') as Record<
      string,
      string
    >;
    const shellKeys = Object.keys(english).filter((key) =>
      key.startsWith('shell.'),
    );
    expect(shellKeys).toHaveLength(20);
    for (const code of [
      'ar',
      'de',
      'es',
      'pt',
      'zh',
      'zh-Hant',
      'hi',
      'sw',
      'yo',
      'fa',
      'sd',
      'ru',
      'ja',
      'ko',
      'bn',
      'id',
      'it',
    ]) {
      for (const key of shellKeys)
        expect(
          typeof i18next.getResource(code, 'translation', key),
          `${code}:${key}`,
        ).toBe('string');
    }
  });
});
