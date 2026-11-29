import { formatCalendarDate } from '@/i18n/calendar-format';
import { normalizeLocaleCode } from '@/domains/i18n/config';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export function localDayKey(at: number | Date): string {
  const date = new Date(at);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}
/** A dot represents a recorded event/person, never an invented completion goal. */
export function WeekCalendar({
  events,
  now = new Date(),
  family = false,
}: {
  events: { at: number; actor?: string }[];
  now?: Date;
  family?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const locale = normalizeLocaleCode(i18n.resolvedLanguage || i18n.language);
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + index);
    return date;
  });
  return (
    <section
      aria-label={t(family ? 'homeDesign.familyCalendar' : 'homeDesign.week')}
      className="rounded-2xl border border-border bg-surface p-4 md:p-6"
    >
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="!font-sans !text-xs font-semibold uppercase tracking-widest text-text-secondary">
          {t(family ? 'homeDesign.familyCalendar' : 'homeDesign.week')}
        </h2>
        <span className="text-xs text-text-secondary">
          {formatCalendarDate(now, locale, 'monthYear')}
        </span>
      </div>
      <ol className="grid grid-cols-7 gap-1 md:gap-3">
        {days.map((date) => {
          const today = localDayKey(date) === localDayKey(now);
          const matching = events.filter(
            (event) => localDayKey(event.at) === localDayKey(date),
          );
          const count = family
            ? new Set(matching.map((event) => event.actor)).size
            : matching.length;
          return (
            <li
              key={localDayKey(date)}
              aria-current={today ? 'date' : undefined}
              aria-label={`${formatCalendarDate(date, locale, 'dayMonthWeekday')} — ${t(family ? 'homeDesign.memberEvents' : 'homeDesign.reviewEvents', { count })}`}
              className={cn(
                'flex min-w-0 flex-col items-center gap-2 rounded-xl py-3',
                today
                  ? 'bg-text-primary text-background'
                  : 'text-text-secondary',
              )}
            >
              <span aria-hidden="true" className="text-xs uppercase">
                {formatCalendarDate(date, locale, 'weekdayNarrow')}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  'flex h-9 w-9 max-w-full items-center justify-center rounded-full border text-sm font-semibold tabular-nums',
                  count > 0 ? 'border-current' : 'border-transparent',
                )}
              >
                {formatCalendarDate(date, locale, 'day')}
              </span>
              <span aria-hidden="true" className="flex h-2 gap-0.5">
                {Array.from(
                  { length: Math.min(count, family ? 4 : 1) },
                  (_, index) => (
                    <span
                      key={index}
                      className="h-1.5 w-1.5 rounded-full bg-current"
                    />
                  ),
                )}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs leading-relaxed text-text-secondary">
        {t(
          family ? 'homeDesign.familyCalendarHint' : 'homeDesign.calendarHint',
        )}
      </p>
    </section>
  );
}
