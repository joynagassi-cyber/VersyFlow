import { beforeAll, describe, expect, it } from 'vitest';
import i18next, { initI18next } from '../../../src/i18n/i18next-init';
import { SUPPORTED_LANGUAGES } from '../../../src/domains/i18n/config';

const blocked = new Set(['dz']);
describe('actual dictionary completion, not fallback output', () => {
  beforeAll(async () => {
    await initI18next();
  });
  it('has a direct value for every English key in the 44 structurally completed locales', () => {
    const english = i18next.getResourceBundle('en', 'translation') as Record<
      string,
      string
    >;
    expect(Object.keys(english).length).toBeGreaterThan(1000);
    let completed = 0;
    for (const { code } of SUPPORTED_LANGUAGES) {
      const target = i18next.getResourceBundle(code, 'translation') as Record<
        string,
        string
      >;
      const gaps = Object.keys(english).filter(
        (key) => !Object.prototype.hasOwnProperty.call(target, key),
      );
      if (blocked.has(code)) {
        // Do not count i18next.t()'s English fallback as a completed target.
        expect(gaps.length, code).toBeGreaterThan(0);
      } else {
        expect(gaps, code).toEqual([]);
        completed += 1;
      }
    }
    expect(completed).toBe(44);
  });
  it('contains every required target CLDR form, including French many', () => {
    const english = i18next.getResourceBundle('en', 'translation') as Record<
      string,
      string
    >;
    const families = Object.keys(english)
      .filter((key) => key.endsWith('_other'))
      .map((key) => key.slice(0, -6));
    expect(families.length).toBeGreaterThan(0);
    for (const { code } of SUPPORTED_LANGUAGES.filter(
      (language) => !blocked.has(language.code),
    )) {
      const target = i18next.getResourceBundle(code, 'translation') as Record<
        string,
        string
      >;
      const categories = new Intl.PluralRules(code).resolvedOptions()
        .pluralCategories;
      for (const family of families)
        for (const category of categories) {
          expect(
            target[`${family}_${category}`],
            `${code}:${family}_${category}`,
          ).toBeTruthy();
        }
    }
  });
});
