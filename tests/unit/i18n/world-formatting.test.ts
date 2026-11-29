import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import i18next from 'i18next';
import '@/i18n/plural-rules';
import { initI18next } from '@/i18n/i18next-init';
import {
  formatCalendarDate,
  formatCalendarFallback,
} from '@/i18n/calendar-format';
import calendarData from '@/i18n/calendar-data.json';
import { formatLocaleInteger } from '@/i18n/number-format';
import { SUPPORTED_LANGUAGES } from '@/domains/i18n/config';

const date = new Date(2026, 10, 25, 12);
describe('primary CLDR data and international formatting', () => {
  it('is reproducible from the pinned CLDR package', () => {
    expect(() =>
      execFileSync(process.execPath, [
        'scripts/i18n/build-calendar-data.cjs',
        '--check',
      ]),
    ).not.toThrow();
    expect(
      readFileSync('public/locale-licenses/UNICODE-CLDR.txt', 'utf8'),
    ).toContain('Unicode');
  });
  it.each(SUPPORTED_LANGUAGES.map((language) => language.code))(
    'covers local calendar labels and cardinal rules for %s',
    (locale) => {
      const data = calendarData[locale as keyof typeof calendarData];
      expect(data.months).toHaveLength(12);
      expect(data.weekdays).toHaveLength(7);
      for (const style of [
        'monthYear',
        'dayMonthWeekday',
        'numeric',
        'weekdayNarrow',
        'day',
      ] as const) {
        expect(
          formatCalendarFallback(date, locale, style).length,
        ).toBeGreaterThan(0);
        expect(formatCalendarDate(date, locale, style)).not.toMatch(
          /undefined|Invalid|M11/,
        );
      }
      const plural = new Intl.PluralRules(locale);
      expect(plural.resolvedOptions().locale.split('-')[0]).toBe(
        locale.split('-')[0],
      );
      for (const count of [0, 1, 2, 3, 5, 11, 21, 100, 1.5])
        expect(plural.resolvedOptions().pluralCategories).toContain(
          plural.select(count),
        );
    },
  );
  it('uses CLDR native digits, grouping and grouping thresholds for integer counts', () => {
    expect(formatLocaleInteger(2026, 'dz', { useGrouping: false })).toBe(
      '༢༠༢༦',
    );
    expect(formatLocaleInteger(1234567, 'bn')).toBe('১২,৩৪,৫৬৭');
    expect(formatLocaleInteger(1234567, 'fr')).toBe('1 234 567');
    expect(formatLocaleInteger(1000, 'es')).toBe('1000');
    expect(formatLocaleInteger(42, 'my')).toBe('၄၂');
    expect(
      formatLocaleInteger(5, 'fr', {
        minimumIntegerDigits: 2,
        useGrouping: false,
      }),
    ).toBe('05');
    expect(formatLocaleInteger(1.5, 'fr')).toBe('—');
    expect(formatLocaleInteger(Infinity, 'en')).toBe('—');
  });
  it('uses primary Dzongkha month names rather than small-ICU placeholders', () => {
    expect(formatCalendarFallback(date, 'dz', 'monthYear')).toContain(
      calendarData.dz.months[10],
    );
    expect(formatCalendarFallback(date, 'tw', 'monthYear')).toContain('Obubuo');
    expect(calendarData.tw.sourceLocale).toBe('ak');
  });
  it('handles numeric formatting, quoted pattern literals and invalid dates without shifting the day', () => {
    expect(formatCalendarFallback(date, 'fr', 'numeric')).toBe('25/11/2026');
    expect(formatCalendarFallback(date, 'es', 'monthYear')).toBe(
      'noviembre de 2026',
    );
    expect(formatCalendarDate(new Date(NaN), 'en', 'numeric')).toBe('—');
    expect(formatCalendarFallback(new Date(2026, 0, 1), 'fr', 'day')).toBe('1');
  });
  it('selects Arabic six-way forms, Polish and Russian few/many, and Akan/Twi zero correctly', () => {
    const arabic = new Intl.PluralRules('ar');
    expect([0, 1, 2, 3, 11, 100].map((n) => arabic.select(n))).toEqual([
      'zero',
      'one',
      'two',
      'few',
      'many',
      'other',
    ]);
    expect(new Intl.PluralRules('pl').select(22)).toBe('few');
    expect(new Intl.PluralRules('ru').select(11)).toBe('many');
    expect(new Intl.PluralRules('tw').select(0)).toBe('one');
    expect(new Intl.PluralRules('zh-Hant').select(1)).toBe('other');
  });
  it('resolves genuine English/French home plural families and target count labels without English fallback', async () => {
    await initI18next();
    expect(i18next.t('homeDesign.reviewEvents', { lng: 'en', count: 1 })).toBe(
      '1 recorded review',
    );
    expect(i18next.t('homeDesign.reviewEvents', { lng: 'en', count: 2 })).toBe(
      '2 recorded reviews',
    );
    expect(i18next.t('homeDesign.reviewedToday', { lng: 'fr', count: 2 })).toBe(
      '2 versets révisés aujourd’hui',
    );
    for (const language of SUPPORTED_LANGUAGES.filter(
      (item) => !['fr', 'en'].includes(item.code),
    )) {
      for (const key of [
        'shell.openMenu',
        'shell.readingPanelHint',
        'homeDesign.week',
        'homeDesign.calendarHint',
        'homeDesign.now',
        'homeDesign.reviewEvents',
        'homeDesign.memberEvents',
        'homeDesign.reviewedToday',
      ]) {
        expect(
          i18next.getResource(language.code, 'translation', key),
          `${language.code}:${key}`,
        ).toBeTruthy();
      }
      for (const count of [0, 1, 2, 5, 21]) {
        const result = i18next.t('homeDesign.reviewEvents', {
          lng: language.code,
          count,
        });
        expect(result).not.toMatch(/recorded review|{{|\(s\)/);
      }
    }
  });
});
