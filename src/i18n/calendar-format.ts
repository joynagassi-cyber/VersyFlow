import { formatLocaleInteger } from './number-format';
import data from './calendar-data.json';
import { normalizeLocaleCode } from '@/domains/i18n/config';

export type CalendarDateStyle =
  'monthYear' | 'dayMonthWeekday' | 'numeric' | 'weekdayNarrow' | 'day';
const OPTIONS: Record<CalendarDateStyle, Intl.DateTimeFormatOptions> = {
  monthYear: { year: 'numeric', month: 'long' },
  dayMonthWeekday: { weekday: 'long', day: 'numeric', month: 'long' },
  numeric: { year: 'numeric', month: 'numeric', day: 'numeric' },
  weekdayNarrow: { weekday: 'narrow' },
  day: { day: 'numeric' },
};
const needsFallback = new Map<string, boolean>();

/** Small-ICU browsers may claim a locale while returning M11 / English days.
 * Use primary CLDR Gregorian data only in that case; preserve Intl's regional
 * calendar (e.g. Persian) when it is actually supported. All dates stay local.
 */
export function formatCalendarDate(
  date: Date,
  locale: string,
  style: CalendarDateStyle,
): string {
  if (!Number.isFinite(date.getTime())) return '—';
  const code = normalizeLocaleCode(locale);
  if (style === 'day')
    return formatLocaleInteger(date.getDate(), code, { useGrouping: false });
  let fallback = needsFallback.get(code);
  if (fallback === undefined) {
    try {
      const formatter = new Intl.DateTimeFormat(code, { month: 'long' });
      const resolved = formatter.resolvedOptions().locale.toLowerCase();
      const month =
        formatter
          .formatToParts(new Date(2026, 10, 25))
          .find((part) => part.type === 'month')?.value ?? '';
      fallback =
        resolved.split('-')[0] !== code.toLowerCase().split('-')[0] ||
        /^M?\d+$/.test(month.trim());
    } catch {
      fallback = true;
    }
    needsFallback.set(code, fallback);
  }
  if (!fallback)
    return new Intl.DateTimeFormat(code, OPTIONS[style]).format(date);
  return formatCalendarFallback(date, code, style);
}

/** Exported to test independently of the host ICU version. CLDR license ships with the app. */
export function formatCalendarFallback(
  date: Date,
  locale: string,
  style: CalendarDateStyle,
): string {
  if (!Number.isFinite(date.getTime())) return '—';
  const code = normalizeLocaleCode(locale);
  const calendar = data[code as keyof typeof data];
  const number = (value: number, minimumIntegerDigits = 1) =>
    formatLocaleInteger(value, code, {
      useGrouping: false,
      minimumIntegerDigits,
    });
  if (style === 'weekdayNarrow') return calendar.narrow[date.getDay()];
  if (style === 'day') return number(date.getDate());
  const pattern = calendar[style];
  return pattern.replace(/'([^']|'')*'|y+|M+|L+|d+|E+/g, (token) => {
    if (token.startsWith("'")) return token.slice(1, -1).replace(/''/g, "'");
    if (token[0] === 'y')
      return number(
        token.length === 2 ? date.getFullYear() % 100 : date.getFullYear(),
        token.length === 2 ? 2 : 1,
      );
    if (token[0] === 'd')
      return number(date.getDate(), token.length === 2 ? 2 : 1);
    if (token[0] === 'E') return calendar.weekdays[date.getDay()];
    return token.length >= 3
      ? calendar.months[date.getMonth()]
      : number(date.getMonth() + 1, token.length === 2 ? 2 : 1);
  });
}
