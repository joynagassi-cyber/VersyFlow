import { normalizeLocaleCode } from '@/domains/i18n/config';
import { calendarDayOffsetFromKey, localDateKey } from '@/lib/calendar-day';

/**
 * « Aujourd'hui », « demain », « dans 3 jours », « il y a 2 jours » — dans la
 * langue de l'utilisateur, pas dans celle du développeur.
 *
 * Le compte se fait en jours de calendrier locaux, pas en tranches de 24 h :
 * les écarts restent exacts pendant les transitions d'heure saisonnière.
 */
export function relativeDayLabel(
  target: number,
  language: string,
  now: number = Date.now(),
): string {
  const locale = normalizeLocaleCode(language);
  const diffDays = calendarDayOffsetFromKey(localDateKey(target), now);
  try {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(diffDays, 'day');
  } catch {
    // Environnement sans données Intl pour cette langue : repli neutre, jamais
    // une phrase à moitié traduite.
    const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
    return format.format(diffDays, 'day');
  }
}

/** Nombre de jours de calendrier locaux entre deux instants (négatif = passé). */
export function calendarDayOffset(target: number, now: number = Date.now()): number {
  return calendarDayOffsetFromKey(localDateKey(target), now);
}
