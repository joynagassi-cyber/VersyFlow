const MS_PER_DAY = 86_400_000;
const DATE_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Date-only key in the device's current local timezone. Persist this alongside
 * an activity's timestamp when its civil day must survive future timezone changes.
 */
export function localDateKey(timestamp: number): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(timestamp) || Number.isNaN(date.getTime())) return '';
  const year = `${date.getFullYear()}`.padStart(4, '0');
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Validate a Gregorian YYYY-MM-DD key without interpreting it in a timezone. */
export function isCalendarDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = DATE_KEY_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** Resolve a persisted activity date, falling back for pre-migration rows. */
export function resolveActivityDate(savedDate: unknown, timestamp: number): string {
  return isCalendarDateKey(savedDate) ? savedDate : localDateKey(timestamp);
}

/** Ordinal of a date-only key; independent of local timezone and DST. */
export function calendarDateOrdinal(dateKey: string): number {
  if (!isCalendarDateKey(dateKey)) return Number.NaN;
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return Math.floor(date.getTime() / MS_PER_DAY);
}

/** Weekday of a persisted date-only key (0 = Sunday), independent of timezone. */
export function calendarDateWeekday(dateKey: string): number {
  const ordinal = calendarDateOrdinal(dateKey);
  return Number.isFinite(ordinal) ? new Date(ordinal * MS_PER_DAY).getUTCDay() : 0;
}

/** Add civil calendar days to a YYYY-MM-DD key (never 24-hour arithmetic). */
export function addCalendarDays(dateKey: string, amount: number): string {
  const ordinal = calendarDateOrdinal(dateKey);
  if (!Number.isFinite(ordinal) || !Number.isFinite(amount)) return dateKey;
  const date = new Date(ordinal * MS_PER_DAY);
  date.setUTCDate(date.getUTCDate() + Math.trunc(amount));
  const year = `${date.getUTCFullYear()}`.padStart(4, '0');
  const month = `${date.getUTCMonth() + 1}`.padStart(2, '0');
  const day = `${date.getUTCDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Signed civil-day difference: target date key minus the local date of `now`. */
export function calendarDayOffsetFromKey(dateKey: string, now: number = Date.now()): number {
  const target = calendarDateOrdinal(dateKey);
  const current = calendarDateOrdinal(localDateKey(now));
  return Number.isFinite(target) && Number.isFinite(current) ? target - current : 0;
}

/** Construct a local-noon Date for formatting a persisted date-only key. */
export function calendarDateToLocalDate(dateKey: string): Date {
  if (!isCalendarDateKey(dateKey)) return new Date(Number.NaN);
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return date;
}
