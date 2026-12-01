/**
 * Adaptive & Compassionate Local Reminder Engine
 *
 * Replaces mechanical daily timers with a deterministic, FSRS-aware, humane
 * accompaniment model built on three principles:
 *
 * 1. State-aware silence: If the learner already practiced today, today's
 *    remaining reminder is silenced and shifted forward. If 0 verses are due,
 *    never invent fake urgency.
 * 2. Fallibility & spaced follow-ups ("relances espacées"): Humans get busy,
 *    tired, or forget. When days are missed, notifications NEVER hammer every
 *    24h; instead, pre-scheduled local OS notifications naturally widen along
 *    a progressive curve (`J+1 → J+2 → J+4 → J+7 → J+12 → J+19`) with warm,
 *    non-guilt copy and smaller suggested micro-sessions ("Reprise douce").
 * 3. Quiet-hours respect: Multi-reminder and follow-up slots stay inside calm
 *    waking hours (`07:30 – 21:15`) — never scheduling 03:00 AM alarms.
 */

import type { MemorizationRecord, ReviewLogEntry } from '@/domains/memorization/entities';
import { buildGentleBacklogPlan, resolveFsrsClock, sanitizeFsrsState } from '@/domains/fsrs';
import { estimateRecall } from '@/domains/fsrs/retention';
import type { ReminderDay, WeeklyReminderPlan } from '@/services/weekly-reminder-plan';

export type AccompanimentStage =
  | 'completed-today'
  | 'steady'
  | 'gentle-nudge'
  | 'spaced-breath'
  | 'warm-return'
  | 'weekly-companion';

export type ReminderLocale = 'fr' | 'en';

export type ReminderCadence = 'adaptive' | 'weekly' | 'daily';

export interface AdaptiveScheduleInput {
  enabled: boolean;
  preferredTime: string; // "HH:MM"
  frequency?: 1 | 2 | 3;
  cadence?: ReminderCadence;
  adaptiveSpacing?: boolean;
  quietHoursGuard?: boolean;
  weeklyPlan?: WeeklyReminderPlan | null;
  records: MemorizationRecord[];
  reviewLogs?: ReviewLogEntry[];
  /**
   * Optional persisted anchor timestamp (ms) used when the learner has no
   * practice history yet so repeated resynchronizations never push a `J+7`
   * check-in forward day after day.
   */
  scheduleAnchorMs?: number | null;
  now?: Date | number;
  locale?: string | null;
}

export interface PlannedLocalNotification {
  /** Reserved adaptive notification IDs: 201..220 (keeps 1..3 & 101..117 intact) */
  id: number;
  title: string;
  body: string;
  at: Date;
  stage: AccompanimentStage;
  dayOffset: number;
  suggestedVerseCount: number;
  focusReference: string | null;
}

export interface ScheduleCapacityDiagnostics {
  degraded: boolean;
  status: 'ok' | 'horizon-reduced' | 'partial' | 'unscheduled';
  scheduledAdaptiveCount: number;
  requestedAdaptiveCount: number;
  scheduledWeeklySlots: number;
  requestedWeeklySlots: number;
  minDeferredHorizonWeeks: number | null;
}

export interface AccompanimentSnapshot {
  stage: AccompanimentStage;
  stageBadge: string;
  headline: string;
  body: string;
  reassurance: string;
  completedToday: boolean;
  daysSinceLastPractice: number;
  dueCount: number;
  fragileCount: number;
  recommendedSessionSize: number;
  estimatedMinutes: number;
  focusReference: string | null;
  nextReminderAt: Date | null;
  spacedHorizonDays: number[];
  plannedNotifications: PlannedLocalNotification[];
  /** Deterministic anchor timestamp (ms) used to prevent J+7 drift across resyncs */
  scheduleAnchorMs: number;
  /** Explicit capacity diagnostics when the 64-notification OS ceiling compresses or omits reminders */
  capacityDiagnostics?: ScheduleCapacityDiagnostics;
}

const MS_PER_DAY = 86_400_000;
const ADAPTIVE_ID_BASE = 201;

/** Progressive non-guilt day offsets when the learner does not open the app */
export const SPACED_FOLLOWUP_OFFSETS_DAYS = [1, 2, 4, 7, 12, 19] as const;

/** Strict weekly check-in horizon (`J+7, J+14, J+21, J+28`) */
export const WEEKLY_CADENCE_OFFSETS_DAYS = [7, 14, 21, 28] as const;

export function resolveReminderLocale(lang?: string | null): ReminderLocale {
  if (!lang) return 'fr';
  return lang.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export function parseSafeTime(time: string | undefined): { hour: number; minute: number } {
  if (typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    const [h, m] = time.split(':').map(Number);
    return { hour: h, minute: m };
  }
  return { hour: 9, minute: 0 };
}

/**
 * Clamp secondary / follow-up reminder slots to humane waking hours (`07:30 – 21:00`)
 * so we never wake a learner at 03:00 AM.
 */
export function clampToHumaneWakingTime(hour: number, minute: number): { hour: number; minute: number } {
  const totalMins = ((hour * 60 + minute) % 1440 + 1440) % 1440;
  const minWake = 7 * 60 + 30; // 07:30
  const maxCalm = 21 * 60;     // 21:00
  const clamped = Math.min(maxCalm, Math.max(minWake, totalMins));
  return {
    hour: Math.floor(clamped / 60),
    minute: clamped % 60,
  };
}

/**
 * Compute humane daytime anchor times for frequency 1, 2, or 3 within `07:30 – 21:00`
 * (replacing the mechanical `1440 / frequency` wrap-around).
 */
export function buildHumaneDaytimeSlots(
  preferredTime: string,
  frequency: 1 | 2 | 3 = 1,
  quietHoursGuard = true,
): Array<{ hour: number; minute: number }> {
  const primary = parseSafeTime(preferredTime);
  const clampIfGuarded = (hour: number, minute: number) =>
    quietHoursGuard ? clampToHumaneWakingTime(hour, minute) : { hour, minute };

  if (frequency === 1) {
    return [clampIfGuarded(primary.hour, primary.minute)];
  }

  const rawSlots =
    frequency === 2
      ? [
          clampIfGuarded(primary.hour < 14 ? primary.hour : 9, primary.minute),
          clampIfGuarded(
            primary.hour >= 14 ? primary.hour : Math.max(18, primary.hour + 6),
            primary.minute,
          ),
        ]
      : [
          clampIfGuarded(Math.min(primary.hour, 9), primary.minute),
          clampIfGuarded(13, 30),
          clampIfGuarded(Math.max(primary.hour, 19), primary.minute),
        ];

  const seen = new Set<number>();
  const uniqueSlots: Array<{ hour: number; minute: number }> = [];
  for (const slot of rawSlots) {
    const key = slot.hour * 60 + slot.minute;
    if (!seen.has(key)) {
      seen.add(key);
      uniqueSlots.push(slot);
    }
  }
  return uniqueSlots;
}

function isSameLocalDay(aMs: number, bMs: number): boolean {
  const a = new Date(aMs);
  const b = new Date(bMs);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function localCalendarKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function calendarDaysBetween(earlierMs: number, laterMs: number): number {
  if (laterMs <= earlierMs) return 0;
  const start = new Date(earlierMs);
  start.setHours(0, 0, 0, 0);
  const end = new Date(laterMs);
  end.setHours(0, 0, 0, 0);
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / MS_PER_DAY));
}

function toCapacitorWeekday(date: Date): ReminderDay {
  // JS getDay(): 0=Sun..6=Sat → Capacitor Weekday: 1=Sun..7=Sat
  return (date.getDay() + 1) as ReminderDay;
}

function isAllowedByWeeklyPlan(date: Date, plan?: WeeklyReminderPlan | null): boolean {
  if (!plan) return true;
  const hasEnabledKind = Boolean(plan.review?.enabled || plan.memorization?.enabled);
  if (!hasEnabledKind) return true;

  const activeDays = new Set<ReminderDay>();
  if (plan.review?.enabled) {
    for (const d of plan.review.days) activeDays.add(d);
  }
  if (plan.memorization?.enabled) {
    for (const d of plan.memorization.days) activeDays.add(d);
  }
  if (activeDays.size === 0) return false;
  return activeDays.has(toCapacitorWeekday(date));
}

function stageForAbsence(daysMissed: number, completedToday: boolean): AccompanimentStage {
  if (completedToday) return 'completed-today';
  if (daysMissed <= 1) return 'steady';
  if (daysMissed === 2) return 'gentle-nudge';
  if (daysMissed <= 6) return 'spaced-breath';
  if (daysMissed <= 13) return 'warm-return';
  return 'weekly-companion';
}

function buildCopyForStage(params: {
  stage: AccompanimentStage;
  locale: ReminderLocale;
  dueCount: number;
  recommendedSize: number;
  estimatedMinutes: number;
  focusReference: string | null;
  totalMemorized: number;
}): {
  stageBadge: string;
  title: string;
  headline: string;
  body: string;
  reassurance: string;
} {
  const {
    stage,
    locale,
    dueCount,
    recommendedSize,
    estimatedMinutes,
    focusReference,
    totalMemorized,
  } = params;
  const refHintFr = focusReference ? ` (${focusReference})` : '';
  const refHintEn = focusReference ? ` (${focusReference})` : '';

  if (stage === 'completed-today') {
    return locale === 'fr'
      ? {
          stageBadge: 'Accompli aujourd’hui',
          title: 'VersyFlow · Repos mérité',
          headline: 'Votre moment du jour est déjà accompli',
          body: 'Les rappels restants d’aujourd’hui sont mis en veille automatiquement pour respecter votre tranquillité.',
          reassurance: 'La mémoire consolide pendant le repos : à demain à votre rythme.',
        }
      : {
          stageBadge: 'Done for today',
          title: 'VersyFlow · Rest well',
          headline: 'Today’s practice is already complete',
          body: 'Remaining reminders for today are automatically silenced so your evening stays peaceful.',
          reassurance: 'Memory consolidates while you rest — see you tomorrow at your own pace.',
        };
  }

  if (stage === 'steady') {
    if (dueCount === 0) {
      return locale === 'fr'
        ? {
            stageBadge: 'Rythme serein',
            title: 'VersyFlow · Un moment paisible',
            headline:
              totalMemorized > 0
                ? 'Vos versets sont tous à jour'
                : 'Prêt à ancrer votre premier verset ?',
            body:
              totalMemorized > 0
                ? 'Aucune révision urgente : savourez simplement une lecture libre si le cœur vous en dit.'
                : 'Choisissez un verset court (1 minute) pour poser une première trace douce.',
            reassurance: 'Aucun rappel superflu tant que votre mémoire est stable.',
          }
        : {
            stageBadge: 'Calm rhythm',
            title: 'VersyFlow · Peaceful check-in',
            headline:
              totalMemorized > 0
                ? 'All your verses are up to date'
                : 'Ready to anchor your first verse?',
            body:
              totalMemorized > 0
                ? 'Nothing urgent is due — enjoy a calm reading only if you feel like it.'
                : 'Pick one short verse (1 minute) to set a gentle first memory trace.',
            reassurance: 'Zero unnecessary nudges while your memory trace is stable.',
          };
    }

    return locale === 'fr'
      ? {
          stageBadge: 'Rythme régulier',
          title: 'VersyFlow · Moment calme',
          headline:
            recommendedSize === 1
              ? `1 verset prêt à consolider${refHintFr}`
              : `${recommendedSize} versets prêts (~${estimatedMinutes} min)`,
          body:
            dueCount > recommendedSize
              ? `Commençons par ${recommendedSize} versets prioritaires${refHintFr} (~${estimatedMinutes} min) — le reste suivra sans hâte.`
              : `Une courte pause (~${estimatedMinutes} min) suffit pour raviver${refHintFr ? ` ${focusReference}` : ' vos versets du jour'}.`,
          reassurance: 'Rappel calé sur vos vraies courbes FSRS, jamais mécanique.',
        }
      : {
          stageBadge: 'Steady pace',
          title: 'VersyFlow · Quiet moment',
          headline:
            recommendedSize === 1
              ? `1 verse ready to refresh${refHintEn}`
              : `${recommendedSize} verses ready (~${estimatedMinutes} min)`,
          body:
            dueCount > recommendedSize
              ? `Start with ${recommendedSize} priority verses${refHintEn} (~${estimatedMinutes} min) — the rest can wait calmly.`
              : `A brief ~${estimatedMinutes} min pause is enough to keep${refHintEn ? ` ${focusReference}` : ' today’s verses'} vivid.`,
          reassurance: 'Timed to your real FSRS memory curve, never robotic.',
        };
  }

  if (stage === 'gentle-nudge') {
    return locale === 'fr'
      ? {
          stageBadge: 'Relance douce · 1 min',
          title: 'VersyFlow · Un seul verset suffit',
          headline: 'Pas besoin d’une longue séance aujourd’hui',
          body: `Même un seul verset${refHintFr} en 1 minute garde le fil vivant. Zéro pression pour le reste.`,
          reassurance: "Manquer un jour arrive à tout le monde : la trace revient très vite.",
        }
      : {
          stageBadge: 'Gentle nudge · 1 min',
          title: 'VersyFlow · Just one verse is plenty',
          headline: 'No need for a full session today',
          body: `Even one familiar verse${refHintEn} in 1 minute keeps the thread alive. Zero pressure on the rest.`,
          reassurance: 'Missing a day happens to everyone — your memory bounces right back.',
        };
  }

  if (stage === 'spaced-breath') {
    return locale === 'fr'
      ? {
          stageBadge: 'Relance espacée',
          title: 'VersyFlow · Reprise tout en douceur',
          headline: 'On espace les rappels pour vous laisser respirer',
          body: `Quand vous aurez 2 minutes, une Reprise douce (${Math.min(3, Math.max(1, recommendedSize))} versets${refHintFr}) vous attend — sans aucun retard affiché.`,
          reassurance: 'Rappels automatiquement espacés tous les 2–3 jours pour ne jamais vous submerger.',
        }
      : {
          stageBadge: 'Spaced follow-up',
          title: 'VersyFlow · Ease back in gently',
          headline: 'We spaced your reminders so you have room to breathe',
          body: `Whenever you have 2 quiet minutes, a Gentle Start (${Math.min(3, Math.max(1, recommendedSize))} verses${refHintEn}) is ready — no overdue counter.`,
          reassurance: 'Follow-ups automatically widen to every 2–3 days so notifications never pile up.',
        };
  }

  if (stage === 'warm-return') {
    return locale === 'fr'
      ? {
          stageBadge: 'Accompagnement discret',
          title: 'VersyFlow · Vos versets restent en vous',
          headline: 'Rien n’est perdu après une pause',
          body: `Ce que vous avez déjà médité ne s’efface pas d’un coup. Renouez simplement par un verset familier${refHintFr} (~1 min).`,
          reassurance: 'Relances limitées à ~2 fois par semaine : présence discrète, zéro culpabilité.',
        }
      : {
          stageBadge: 'Quiet accompaniment',
          title: 'VersyFlow · Your verses stay with you',
          headline: 'Nothing is lost after a busy week',
          body: `What you already meditated on is still inside you. Reconnect with one familiar verse${refHintEn} (~1 min) whenever ready.`,
          reassurance: 'Follow-ups slow to ~twice a week: supportive presence, zero guilt.',
        };
  }

  // weekly-companion (14+ days)
  return locale === 'fr'
    ? {
        stageBadge: 'Veille hebdomadaire',
        title: 'VersyFlow · Toujours à votre rythme',
        headline: 'Une simple présence hebdomadaire, sans attente',
        body: `Votre espace est prêt quand le moment sera propice${refHintFr}. Reprenez par 1 verset aimé, comme au premier jour.`,
        reassurance: 'Un seul rappel doux par semaine tant que vous êtes en pause.',
      }
    : {
        stageBadge: 'Weekly companion',
        title: 'VersyFlow · Here whenever you’re ready',
        headline: 'One calm weekly check-in, zero expectations',
        body: `Your space is waiting whenever life slows down${refHintEn}. Start with a single favorite verse.`,
        reassurance: 'Only one gentle weekly check-in while you are away.',
      };
}

/**
 * Evaluate the learner's real FSRS + activity state and produce both an immediate
 * accompaniment snapshot for UI screens and a spaced, non-guilt local notification
 * horizon (`IDs 201..210`) for OS/Web scheduling.
 */
export function evaluateAdaptiveAccompaniment(
  input: AdaptiveScheduleInput,
): AccompanimentSnapshot {
  const locale = resolveReminderLocale(input.locale);
  const nowDate = resolveFsrsClock(input.now);
  const nowMs = nowDate.getTime();
  const records = input.records ?? [];
  const logs = input.reviewLogs ?? [];

  // Find latest real practice timestamp across logs and records
  let latestPracticeMs: number | null = null;
  for (const log of logs) {
    if (typeof log.answeredAt === 'number' && Number.isFinite(log.answeredAt) && log.answeredAt <= nowMs) {
      if (latestPracticeMs == null || log.answeredAt > latestPracticeMs) {
        latestPracticeMs = log.answeredAt;
      }
    }
  }
  for (const r of records) {
    if (typeof r.lastReviewedAt === 'number' && Number.isFinite(r.lastReviewedAt) && r.lastReviewedAt <= nowMs) {
      if (latestPracticeMs == null || r.lastReviewedAt > latestPracticeMs) {
        latestPracticeMs = r.lastReviewedAt;
      }
    }
  }

  const completedToday = latestPracticeMs != null && isSameLocalDay(latestPracticeMs, nowMs);
  const daysSinceLastPractice =
    latestPracticeMs != null ? calendarDaysBetween(latestPracticeMs, nowMs) : 0;

  // Compute due and fragile records deterministically at `nowMs`
  // Mastered records are included once their FSRS maintenance date (`nextReviewAt <= nowMs`) arrives.
  const dueRecords = records.filter(
    (r) =>
      r.nextReviewAt != null &&
      r.nextReviewAt <= nowMs,
  );

  let fragileCount = 0;
  for (const r of records) {
    const s = sanitizeFsrsState(r.fsrsState, nowMs);
    const elapsed =
      r.lastReviewedAt != null
        ? Math.max(0, (nowMs - r.lastReviewedAt) / MS_PER_DAY)
        : s.elapsedDays;
    const recall = s.stability > 0 ? (estimateRecall(s.stability, elapsed) ?? 1) : 0.7;
    if (recall < 0.85) fragileCount++;
  }

  const backlogPlan = buildGentleBacklogPlan(
    dueRecords.map((r) => ({
      id: r.id,
      reference: r.bibleVerseReference,
      fsrsState: r.fsrsState,
      nextReviewAt: r.nextReviewAt,
      lastReviewedAt: r.lastReviewedAt,
    })),
    nowDate,
    locale,
    daysSinceLastPractice >= 2 ? 3 : 4,
  );

  const stage = stageForAbsence(daysSinceLastPractice, completedToday);
  const recommendedSessionSize =
    dueRecords.length === 0
      ? records.length > 0
        ? 0
        : 1
      : stage === 'gentle-nudge' || stage === 'warm-return' || stage === 'weekly-companion'
        ? Math.min(dueRecords.length, 2)
        : backlogPlan.recommendedBatchSize;

  const estimatedMinutes =
    recommendedSessionSize === 0
      ? 1
      : Math.max(1, Math.ceil((recommendedSessionSize * 38) / 60));

  const focusReference =
    backlogPlan.prioritizedSlice[0]?.reference ??
    dueRecords[0]?.bibleVerseReference ??
    records.find((r) => r.favorite)?.bibleVerseReference ??
    records[0]?.bibleVerseReference ??
    null;

  const copy = buildCopyForStage({
    stage,
    locale,
    dueCount: dueRecords.length,
    recommendedSize: Math.max(1, recommendedSessionSize),
    estimatedMinutes,
    focusReference,
    totalMemorized: records.length,
  });

  // Anchor timestamp that prevents J+7 check-ins from drifting forward on
  // subsequent app opens / resynchronizations when no new practice occurred.
  let latestRecordCreatedMs: number | null = null;
  for (const r of records) {
    if (
      typeof r.createdAt === 'number' &&
      Number.isFinite(r.createdAt) &&
      r.createdAt <= nowMs
    ) {
      if (latestRecordCreatedMs == null || r.createdAt > latestRecordCreatedMs) {
        latestRecordCreatedMs = r.createdAt;
      }
    }
  }
  const validInputAnchorMs =
    typeof input.scheduleAnchorMs === 'number' &&
    Number.isFinite(input.scheduleAnchorMs) &&
    input.scheduleAnchorMs <= nowMs
      ? input.scheduleAnchorMs
      : null;
  const effectiveAnchorMs =
    latestPracticeMs ?? validInputAnchorMs ?? latestRecordCreatedMs ?? nowMs;

  // Build progressive spaced local notifications when enabled
  const plannedNotifications: PlannedLocalNotification[] = [];
  if (input.enabled) {
    const quietGuard = input.quietHoursGuard !== false;
    const slots = buildHumaneDaytimeSlots(
      input.preferredTime,
      input.frequency ?? 1,
      quietGuard,
    );
    const primarySlot = quietGuard
      ? clampToHumaneWakingTime(slots[0].hour, slots[0].minute)
      : slots[0];

    const isStrictWeeklyCadence = input.cadence === 'weekly';
    const baseAbsence = completedToday ? 0 : daysSinceLastPractice;

    // Check whether any verse becomes due before `anchor + 7 days`
    const anchorPlusSevenCutoff = new Date(effectiveAnchorMs);
    anchorPlusSevenCutoff.setHours(0, 0, 0, 0);
    anchorPlusSevenCutoff.setDate(anchorPlusSevenCutoff.getDate() + 7);
    anchorPlusSevenCutoff.setHours(23, 59, 59, 999);
    const hasDueBeforeAnchorPlusSeven = records.some(
      (r) =>
        r.nextReviewAt != null &&
        r.nextReviewAt <= anchorPlusSevenCutoff.getTime(),
    );

    // Anchored 7-day cadence applies when:
    //  - learner explicitly chose `cadence === 'weekly'`, OR
    //  - learner has been away >= 14 days (`weekly-companion`), OR
    //  - in default `adaptive` mode, all memorized verses are consolidated beyond `anchor + 7d`.
    const isConsolidatedUntilWeekly =
      !isStrictWeeklyCadence &&
      input.cadence !== 'daily' &&
      input.adaptiveSpacing !== false &&
      records.length > 0 &&
      dueRecords.length === 0 &&
      !hasDueBeforeAnchorPlusSeven;

    const useAnchoredWeeklyMilestones =
      isStrictWeeklyCadence || baseAbsence >= 14 || isConsolidatedUntilWeekly;

    // 1. Optional today slot ONLY when user has NOT practiced today, is not in
    //    strict weekly cadence (which uses anchored 7-day milestones exclusively),
    //    time is still in the future, and either dueCount > 0 or user has 0 verses yet.
    if (
      !completedToday &&
      !isStrictWeeklyCadence &&
      (dueRecords.length > 0 || records.length === 0)
    ) {
      for (const slot of slots) {
        const candidate = new Date(nowDate);
        candidate.setHours(slot.hour, slot.minute, 0, 0);
        if (
          candidate.getTime() > nowMs + 60_000 &&
          isAllowedByWeeklyPlan(candidate, input.weeklyPlan)
        ) {
          plannedNotifications.push({
            id: ADAPTIVE_ID_BASE + plannedNotifications.length,
            title: copy.title,
            body: copy.body,
            at: candidate,
            stage,
            dayOffset: 0,
            suggestedVerseCount: Math.max(1, recommendedSessionSize),
            focusReference,
          });
          // Only 1 gentle reminder today if learner has been away >= 2 days
          if (daysSinceLastPractice >= 2) break;
        }
      }
    }

    const seenFutureDates = new Set<string>(
      plannedNotifications.map((n) => localCalendarKey(n.at)),
    );
    let lastScheduledMs: number | null =
      plannedNotifications.length > 0
        ? plannedNotifications[plannedNotifications.length - 1].at.getTime()
        : null;

    const appendPlannedTarget = (targetDate: Date) => {
      // Search up to 7 days for the next allowed weekday in the learner's weekly plan
      let weekdayShift = 0;
      while (!isAllowedByWeeklyPlan(targetDate, input.weeklyPlan) && weekdayShift < 7) {
        targetDate.setDate(targetDate.getDate() + 1);
        weekdayShift++;
      }
      if (!isAllowedByWeeklyPlan(targetDate, input.weeklyPlan)) {
        return false;
      }
      if (targetDate.getTime() <= nowMs + 60_000) {
        return false;
      }

      if (
        useAnchoredWeeklyMilestones &&
        lastScheduledMs !== null &&
        calendarDaysBetween(lastScheduledMs, targetDate.getTime()) < 7
      ) {
        return false;
      }

      const dateKey = localCalendarKey(targetDate);
      if (seenFutureDates.has(dateKey)) {
        return false;
      }

      const actualDayOffset = Math.max(
        0,
        calendarDaysBetween(nowMs, targetDate.getTime()),
      );

      const futureDue = records.filter(
        (r) =>
          r.nextReviewAt != null &&
          r.nextReviewAt <= targetDate.getTime(),
      );

      // When non-anchored adaptive mode has memorized verses and none are due by `targetDate`
      // within 7 days of the practice anchor, skip premature J+1 / J+2 / J+4 nudges.
      const daysFromAnchor = calendarDaysBetween(effectiveAnchorMs, targetDate.getTime());
      if (
        !useAnchoredWeeklyMilestones &&
        input.cadence !== 'daily' &&
        input.adaptiveSpacing !== false &&
        daysFromAnchor < 7 &&
        records.length > 0 &&
        futureDue.length === 0
      ) {
        return false;
      }

      seenFutureDates.add(dateKey);
      lastScheduledMs = targetDate.getTime();

      const projectedAbsence = baseAbsence + actualDayOffset;
      const projectedStage = stageForAbsence(
        actualDayOffset === 1 && baseAbsence === 0 ? 1 : projectedAbsence,
        false,
      );
      const futureFocus =
        futureDue[0]?.bibleVerseReference ?? focusReference;
      const futureBatch =
        projectedStage === 'steady'
          ? Math.min(4, Math.max(1, futureDue.length || 1))
          : Math.min(2, Math.max(1, futureDue.length || 1));
      const futureCopy = buildCopyForStage({
        stage: projectedStage,
        locale,
        dueCount: Math.max(1, futureDue.length),
        recommendedSize: futureBatch,
        estimatedMinutes: Math.max(1, Math.ceil((futureBatch * 38) / 60)),
        focusReference: futureFocus,
        totalMemorized: records.length,
      });

      plannedNotifications.push({
        id: ADAPTIVE_ID_BASE + plannedNotifications.length,
        title: futureCopy.title,
        body: futureCopy.body,
        at: targetDate,
        stage: projectedStage,
        dayOffset: actualDayOffset,
        suggestedVerseCount: futureBatch,
        focusReference: futureFocus,
      });
      return true;
    };

    // 2. Follow-up horizon:
    //    - Anchored weekly (`cadence === 'weekly'`, `weekly-companion`, or consolidated `adaptive`):
    //      milestones are anchored to `effectiveAnchorMs + 7*k` days so repeated resyncs on
    //      intermediate days NEVER push `J+7` out to `J+8`, `J+9`, etc.
    //    - Otherwise: progressive offsets from `nowDate`.
    if (useAnchoredWeeklyMilestones) {
      const anchorDay = new Date(effectiveAnchorMs);
      anchorDay.setHours(0, 0, 0, 0);
      const daysSinceAnchor = Math.max(0, calendarDaysBetween(effectiveAnchorMs, nowMs));
      const firstStep = Math.max(1, Math.floor(daysSinceAnchor / 7));
      let emittedWeekly = 0;
      for (let step = firstStep; step <= firstStep + 16 && emittedWeekly < WEEKLY_CADENCE_OFFSETS_DAYS.length; step++) {
        const targetDate = new Date(anchorDay);
        targetDate.setDate(targetDate.getDate() + step * 7);
        targetDate.setHours(primarySlot.hour, primarySlot.minute, 0, 0);
        if (appendPlannedTarget(targetDate)) {
          emittedWeekly++;
        }
      }
    } else {
      const offsets =
        input.cadence === 'daily' || input.adaptiveSpacing === false
          ? [1, 2, 3, 4, 5, 6]
          : baseAbsence >= 7
            ? [3, 7, 14, 21]
            : baseAbsence >= 3
              ? [2, 5, 9, 16]
              : [...SPACED_FOLLOWUP_OFFSETS_DAYS];

      for (const dayOffset of offsets) {
        const targetDate = new Date(nowDate);
        targetDate.setDate(targetDate.getDate() + dayOffset);
        targetDate.setHours(primarySlot.hour, primarySlot.minute, 0, 0);
        appendPlannedTarget(targetDate);
      }
    }
  }

  return {
    stage,
    stageBadge: copy.stageBadge,
    headline: copy.headline,
    body: copy.body,
    reassurance: copy.reassurance,
    completedToday,
    daysSinceLastPractice,
    dueCount: dueRecords.length,
    fragileCount,
    recommendedSessionSize,
    estimatedMinutes,
    focusReference,
    nextReminderAt: plannedNotifications[0]?.at ?? null,
    spacedHorizonDays: plannedNotifications.map((p) => p.dayOffset),
    plannedNotifications,
    scheduleAnchorMs: effectiveAnchorMs,
  };
}
