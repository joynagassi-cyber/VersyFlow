import data from './calendar-data.json';
import { normalizeLocaleCode } from '@/domains/i18n/config';

/** Exact integer counts/identifiers, with primary CLDR digits and grouping.
 * Does not pretend to implement currency, units or arbitrary decimal rounding.
 * Native Intl's explicit numberingSystem works even when its locale data is reduced.
 */
export function formatLocaleInteger(
  value: number,
  locale: string,
  { useGrouping = true, minimumIntegerDigits = 1 } = {},
): string {
  if (!Number.isSafeInteger(value)) return '—';
  const code = normalizeLocaleCode(locale);
  const regional = data[code as keyof typeof data];
  let digits = String(Math.abs(value)).padStart(
    Math.min(21, Math.max(1, minimumIntegerDigits)),
    '0',
  );
  const groups = regional.grouping.split(',');
  const primary = groups[groups.length - 1].length;
  const secondary =
    groups.length > 2 ? groups[groups.length - 2].length : primary;
  if (
    useGrouping &&
    groups.length > 1 &&
    digits.length >= primary + regional.minimumGroupingDigits
  ) {
    const chunks = [digits.slice(-primary)];
    let rest = digits.slice(0, -primary);
    while (rest.length > secondary) {
      chunks.unshift(rest.slice(-secondary));
      rest = rest.slice(0, -secondary);
    }
    if (rest) chunks.unshift(rest);
    digits = chunks.join(regional.group);
  }
  const formatter = new Intl.NumberFormat('en', {
    numberingSystem: regional.numberingSystem,
    useGrouping: false,
  });
  return (
    (value < 0 ? regional.minus : '') +
    digits.replace(/\d/g, (digit) => formatter.format(Number(digit)))
  );
}
