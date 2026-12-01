import { isNativePlatform } from '@/lib/platform';
import { isMockMode } from '@/dev/mode';
import { getStorageIsolationState } from '@/dev/mock/storage-scope';
import type { Weekday } from '@capacitor/local-notifications';

export type ReminderDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type WeeklyReminderKind = 'review' | 'memorization';
export interface WeeklyReminder { enabled: boolean; time: string; days: ReminderDay[] }
export type WeeklyReminderPlan = Record<WeeklyReminderKind, WeeklyReminder>;
export const WEEKLY_PLAN_KEY = 'versyflow:weekly-reminder-plan';
export const WEEKLY_BODIES_CACHE_KEY = 'versyflow:weekly-reminder-bodies';
export const ADAPTIVE_REMINDER_SETTINGS_KEY = 'versyflow:adaptive-reminder-settings';
export const ADAPTIVE_SNAPSHOT_CACHE_KEY = 'versyflow:adaptive-reminder-snapshot';

export const DEFAULT_WEEKLY_PLAN: WeeklyReminderPlan = {
  review: { enabled: false, time: '09:00', days: [2, 3, 4, 5, 6] },
  memorization: { enabled: false, time: '19:00', days: [2, 3, 4, 5, 6] },
};

function validTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * Clamp weekly reminder times to humane waking hours (`07:30 – 21:00`) when
 * the quiet-hours guard is active, matching `clampToHumaneWakingTime`.
 */
export function clampWeeklyReminderTime(
  hour: number,
  minute: number,
  quietHoursGuard = true,
): { hour: number; minute: number } {
  if (!quietHoursGuard) return { hour, minute };
  const totalMins = (((hour * 60 + minute) % 1440) + 1440) % 1440;
  const clamped = Math.min(21 * 60, Math.max(7 * 60 + 30, totalMins));
  return {
    hour: Math.floor(clamped / 60),
    minute: clamped % 60,
  };
}

function readStoredQuietHoursGuard(): boolean {
  try {
    const raw = localStorage.getItem(ADAPTIVE_REMINDER_SETTINGS_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { quietHoursGuard?: boolean };
    return parsed.quietHoursGuard !== false;
  } catch {
    return true;
  }
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function readStoredCompletedToday(nowDate: Date): boolean {
  try {
    const raw = localStorage.getItem(ADAPTIVE_SNAPSHOT_CACHE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { completedToday?: boolean; updatedAt?: number };
    if (!parsed.completedToday || typeof parsed.updatedAt !== 'number') return false;
    return isSameCalendarDay(new Date(parsed.updatedAt), nowDate);
  } catch {
    return false;
  }
}

export function persistSharedPracticeDayState(params: {
  completedToday?: boolean;
  quietHoursGuard?: boolean;
  nowDate: Date;
}): void {
  if (typeof params.completedToday === 'boolean') {
    try {
      const existingRaw = localStorage.getItem(ADAPTIVE_SNAPSHOT_CACHE_KEY);
      const existing = existingRaw
        ? (JSON.parse(existingRaw) as Record<string, unknown>)
        : {};
      localStorage.setItem(
        ADAPTIVE_SNAPSHOT_CACHE_KEY,
        JSON.stringify({
          ...(existing && typeof existing === 'object' ? existing : {}),
          completedToday: params.completedToday,
          updatedAt: params.nowDate.getTime(),
        }),
      );
    } catch {
      /* ignore storage errors */
    }
  }
  if (typeof params.quietHoursGuard === 'boolean') {
    try {
      const existingRaw = localStorage.getItem(ADAPTIVE_REMINDER_SETTINGS_KEY);
      const existing = existingRaw
        ? (JSON.parse(existingRaw) as Record<string, unknown>)
        : {};
      localStorage.setItem(
        ADAPTIVE_REMINDER_SETTINGS_KEY,
        JSON.stringify({
          ...(existing && typeof existing === 'object' ? existing : {}),
          quietHoursGuard: params.quietHoursGuard,
        }),
      );
    } catch {
      /* ignore storage errors */
    }
  }
}

export function loadWeeklyPlanBodies(locale?: string | null): Record<WeeklyReminderKind, string> {
  try {
    const raw = localStorage.getItem(WEEKLY_BODIES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Record<WeeklyReminderKind, string>>;
      if (typeof parsed.review === 'string' && typeof parsed.memorization === 'string') {
        return { review: parsed.review, memorization: parsed.memorization };
      }
    }
  } catch {
    /* ignore */
  }
  const isEn = typeof locale === 'string' && locale.toLowerCase().startsWith('en');
  return isEn
    ? {
        review: 'Take a calm moment to review the verses you are learning.',
        memorization: 'Take a calm moment to memorize a Bible passage.',
      }
    : {
        review: 'Prenez un moment pour réviser les versets que vous apprenez.',
        memorization: 'Prenez un moment pour mémoriser un passage biblique.',
      };
}

export function normalizeWeeklyPlan(input: unknown): WeeklyReminderPlan {
  const object = input && typeof input === 'object' ? input as Partial<Record<WeeklyReminderKind, Partial<WeeklyReminder>>> : {};
  const clean = (kind: WeeklyReminderKind): WeeklyReminder => {
    const item = object[kind];
    const fallback = DEFAULT_WEEKLY_PLAN[kind];
    const days = Array.isArray(item?.days)
      ? Array.from(new Set(item.days.filter((day): day is ReminderDay => Number.isInteger(day) && day >= 1 && day <= 7)))
      : [...fallback.days];
    return { enabled: item?.enabled === true, time: validTime(item?.time) ? item.time : fallback.time, days };
  };
  return { review: clean('review'), memorization: clean('memorization') };
}

export function loadWeeklyPlan(): WeeklyReminderPlan {
  try { return normalizeWeeklyPlan(JSON.parse(localStorage.getItem(WEEKLY_PLAN_KEY) ?? 'null')); }
  catch { return normalizeWeeklyPlan(null); }
}

/** État d'isolation du stockage, ou `null` quand le module d'environnement
 *  n'est pas utilisable (harnais de test à module de mode partiellement mocké). */
function isolationState(): { installed: boolean; scopeActive: boolean } | null {
  try {
    return getStorageIsolationState();
  } catch {
    return null;
  }
}

/**
 * Native pending-notification budget and deferred weekly horizon policy.
 *
 * Why a multi-layer strategy is required on Capacitor 8 (`@capacitor/local-notifications`):
 * 1. `{ on: { weekday, hour, minute }, repeats: true }` has no `notBefore` field:
 *    if scheduled *before* `HH:MM` on a practice day, both Android `DateMatch` and
 *    iOS `UNCalendarNotificationTrigger` would fire later today, violating same-day
 *    post-practice silence.
 * 2. `{ at, repeats: true }` repeats on `at - now` (`7d + delta`), drifting later
 *    each week.
 * 3. iOS `UNUserNotificationCenter` caps total pending notifications per app at 64.
 *
 * Resolution:
 * - Once `now > HH:MM:59.999` on the practice day, `{ on: { weekday, hour, minute }, repeats: true }`
 *   is registered directly and repeats perpetually forever.
 * - While `now <= HH:MM:59.999` on the practice day:
 *   a) We pre-schedule `computeDeferredWeeklyHorizonWeeks(...)` exact weekly `{ at }`
 *      occurrences (`24..52` weeks — up to 1 full year — dynamically sized to fit
 *      strictly within iOS's 64-notification ceiling alongside perpetual weekly and
 *      adaptive reminders) so cold-terminated devices continue firing well beyond
 *      20 weeks without reopening the app;
 *   b) `armDeferredWeeklyReconvergence(...)` schedules an automatic post-slot timer
 *      for `HH:MM:59.999 + 1s` today AND subscribes to Capacitor notification
 *      delivery/action + foreground events so as soon as today's slot has passed,
 *      the deferred horizon is automatically upgraded back to permanent
 *      `{ on: { weekday, hour, minute }, repeats: true }` without manual UI action;
 *   c) The offline horizon (`24–52` weeks under the 64-notification OS limit) is
 *      explicitly disclosed in the weekly planner UI.
 */
export const IOS_PENDING_NOTIFICATION_CAP = 64;
/**
 * Default reserve for adaptive notifications when `reservedNotifications` is
 * not explicitly passed (e.g. `daily` cadence after practice schedules 6 items).
 * Live scheduling paths (`syncIntelligentSchedule`, `applyWeeklyPlan`,
 * `reconvergeDeferredWeeklyReminders`) pass the exact count of adaptive +
 * surviving pending notifications so `total <= 64` always holds.
 */
export const ADAPTIVE_NOTIFICATION_RESERVE = 6;
export const WEEKLY_PENDING_NOTIFICATION_BUDGET =
  IOS_PENDING_NOTIFICATION_CAP - ADAPTIVE_NOTIFICATION_RESERVE; // 58
export const MIN_DEFERRED_WEEKLY_HORIZON_WEEKS = 23;
export const MAX_DEFERRED_WEEKLY_HORIZON_WEEKS = 52;
export const DEFERRED_WEEKLY_HORIZON_WEEKS = MAX_DEFERRED_WEEKLY_HORIZON_WEEKS;

export function computeDeferredWeeklyHorizonWeeks(params: {
  perpetualWeeklySlots: number;
  deferredTodaySlots: number;
  reservedNotifications?: number;
}): number {
  const deferred = Math.max(1, params.deferredTodaySlots);
  const perpetual = Math.max(0, params.perpetualWeeklySlots);
  const reserved = Math.max(
    0,
    params.reservedNotifications ?? ADAPTIVE_NOTIFICATION_RESERVE,
  );
  const remainingForDeferred =
    IOS_PENDING_NOTIFICATION_CAP - reserved - perpetual;
  if (remainingForDeferred <= 0) {
    return 0;
  }
  return Math.min(
    MAX_DEFERRED_WEEKLY_HORIZON_WEEKS,
    Math.floor(remainingForDeferred / deferred),
  );
}

export function deferredWeeklyHorizonId(
  kindIndex: 0 | 1,
  day: ReminderDay,
  weekOffset: number,
): number {
  return 10000 + (kindIndex * 7 + (day - 1)) * 100 + weekOffset;
}

export function isDeferredWeeklyHorizonId(id: number): boolean {
  return Number.isInteger(id) && id >= 10000 && id <= 11399;
}

export function isWeeklyReminderId(id: number): boolean {
  return (
    (id >= 101 && id <= 107) ||
    (id >= 111 && id <= 117) ||
    isDeferredWeeklyHorizonId(id)
  );
}

let deferredReconvergenceTimers: Array<ReturnType<typeof setTimeout>> = [];
let reconvergenceListenersInstalled = false;

export function clearDeferredWeeklyReconvergenceTimers(): void {
  for (const timer of deferredReconvergenceTimers) {
    clearTimeout(timer);
  }
  deferredReconvergenceTimers = [];
}

/**
 * Cancel all scheduled weekly reminder notifications (`101..107`, `111..117`)
 * on native devices without touching Demo / isolated environments.
 */
export async function cancelWeeklyPlanNotifications(): Promise<void> {
  clearDeferredWeeklyReconvergenceTimers();
  const isolation = isolationState();
  if (!isNativePlatform() || (isolation?.installed && isolation.scopeActive) || isMockMode()) {
    return;
  }
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const pending = await LocalNotifications.getPending();
    const ours = pending.notifications.filter((n) => isWeeklyReminderId(n.id));
    if (ours.length > 0) {
      await LocalNotifications.cancel({
        notifications: ours.map(({ id }) => ({ id })),
      });
    }
  } catch {
    /* ignore native plugin errors */
  }
}

export interface ApplyWeeklyPlanOptions {
  /**
   * Global notification consent (`appearanceStore.reminderEnabled`).
   * When explicitly `false`, the weekly plan is persisted locally and any
   * pending native `101..107` / `111..117` notifications are cancelled
   * without scheduling repeating alarms behind the user's back.
   */
  globalEnabled?: boolean;
  /** Enforce humane waking hours (`07:30 – 21:00`) on weekly slots (default: stored preference or `true`). */
  quietHoursGuard?: boolean;
  /** When `true`, today's weekday slot is deferred to `+7 days` instead of firing later today. */
  completedToday?: boolean;
  /** Optional clock override for deterministic tests. */
  now?: Date | number;
}

export function buildDeferredWeeklyOccurrences(params: {
  primaryId: number;
  kindIndex: 0 | 1;
  day: ReminderDay;
  hour: number;
  minute: number;
  body: string;
  nowDate: Date;
  horizonWeeks?: number;
}): Array<{
  id: number;
  title: string;
  body: string;
  schedule: { at: Date };
}> {
  const weeks =
    params.horizonWeeks === undefined
      ? DEFERRED_WEEKLY_HORIZON_WEEKS
      : Math.max(0, Math.floor(params.horizonWeeks));
  if (weeks <= 0) {
    return [];
  }
  const occurrences: Array<{
    id: number;
    title: string;
    body: string;
    schedule: { at: Date };
  }> = [];

  for (let weekOffset = 1; weekOffset <= weeks; weekOffset++) {
    const occurrenceAt = new Date(params.nowDate);
    occurrenceAt.setDate(occurrenceAt.getDate() + 7 * weekOffset);
    occurrenceAt.setHours(params.hour, params.minute, 0, 0);
    occurrences.push({
      id:
        weekOffset === 1
          ? params.primaryId
          : deferredWeeklyHorizonId(params.kindIndex, params.day, weekOffset),
      title: 'VersyFlow',
      body: params.body,
      schedule: { at: occurrenceAt },
    });
  }

  return occurrences;
}

export interface WeeklyPlanNotification {
  id: number;
  title: string;
  body: string;
  schedule:
    | { on: { weekday: Weekday; hour: number; minute: number }; repeats: true }
    | { at: Date };
}

export function buildWeeklyPlanNotifications(
  normalized: WeeklyReminderPlan,
  bodies: Record<WeeklyReminderKind, string>,
  options?: {
    quietHoursGuard?: boolean;
    completedToday?: boolean;
    now?: Date | number;
    /** Exact count of non-weekly notifications (adaptive + surviving foreign pending) sharing the 64-item OS budget. */
    reservedNotifications?: number;
  },
): WeeklyPlanNotification[] {
  const nowDate =
    options?.now instanceof Date
      ? new Date(options.now.getTime())
      : typeof options?.now === 'number'
        ? new Date(options.now)
        : new Date();
  const quietGuard = options?.quietHoursGuard ?? readStoredQuietHoursGuard();
  const completedToday = options?.completedToday ?? readStoredCompletedToday(nowDate);
  // JS getDay(): 0=Sun..6=Sat -> Capacitor Weekday: 1=Sun..7=Sat
  const todayWeekday = (nowDate.getDay() + 1) as ReminderDay;

  let perpetualWeeklySlots = 0;
  let deferredTodaySlots = 0;
  for (const kind of ['review', 'memorization'] as const) {
    const item = normalized[kind];
    if (!item.enabled) continue;
    const [rawHour, rawMinute] = item.time.split(':').map(Number);
    const { hour, minute } = clampWeeklyReminderTime(rawHour, rawMinute, quietGuard);
    for (const day of item.days) {
      const todaySlotEnd = new Date(nowDate);
      todaySlotEnd.setHours(hour, minute, 59, 999);
      if (completedToday && day === todayWeekday && nowDate.getTime() <= todaySlotEnd.getTime()) {
        deferredTodaySlots += 1;
      } else {
        perpetualWeeklySlots += 1;
      }
    }
  }

  const horizonWeeks = computeDeferredWeeklyHorizonWeeks({
    perpetualWeeklySlots,
    deferredTodaySlots,
    reservedNotifications: options?.reservedNotifications,
  });

  return (['review', 'memorization'] as const).flatMap<WeeklyPlanNotification>((kind, kindIndex) => {
    const item = normalized[kind];
    if (!item.enabled) return [];
    const [rawHour, rawMinute] = item.time.split(':').map(Number);
    const { hour, minute } = clampWeeklyReminderTime(rawHour, rawMinute, quietGuard);

    return item.days.flatMap<WeeklyPlanNotification>((day) => {
      const id = 100 + kindIndex * 10 + day;
      if (completedToday && day === todayWeekday) {
        const todaySlotEnd = new Date(nowDate);
        todaySlotEnd.setHours(hour, minute, 59, 999);
        // Only defer when today's scheduled minute has not yet fully elapsed;
        // once `now > HH:MM:59.999`, `{ on: { weekday, hour, minute }, repeats: true }`
        // naturally targets next week (`J+7`) and repeats perpetually without firing today.
        if (nowDate.getTime() <= todaySlotEnd.getTime()) {
          return buildDeferredWeeklyOccurrences({
            primaryId: id,
            kindIndex: kindIndex as 0 | 1,
            day,
            hour,
            minute,
            body: bodies[kind],
            nowDate,
            horizonWeeks,
          });
        }
      }
      return [
        {
          id,
          title: 'VersyFlow',
          body: bodies[kind],
          schedule: { on: { weekday: day as Weekday, hour, minute }, repeats: true as const },
        },
      ];
    });
  });
}

/**
 * Reconverge any deferred one-shot weekly occurrences back to permanent
 * `{ on: { weekday, hour, minute }, repeats: true }` once today's scheduled
 * minute has elapsed (`now > HH:MM:59.999`).
 */
export async function reconvergeDeferredWeeklyReminders(
  nowOverride?: Date,
): Promise<void> {
  const isolation = isolationState();
  if (!isNativePlatform() || (isolation?.installed && isolation.scopeActive) || isMockMode()) {
    return;
  }
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const pending = await LocalNotifications.getPending();
    const hasDeferred = pending.notifications.some(
      (n) =>
        isDeferredWeeklyHorizonId(n.id) ||
        (((n.id >= 101 && n.id <= 107) || (n.id >= 111 && n.id <= 117)) &&
          Boolean(n.schedule?.at)),
    );
    if (!hasDeferred) {
      return;
    }
    const nowDate = nowOverride ?? new Date();
    const plan = loadWeeklyPlan();
    if (!plan.review.enabled && !plan.memorization.enabled) {
      return;
    }
    const bodies = loadWeeklyPlanBodies();
    const quietGuard = readStoredQuietHoursGuard();
    const completedToday = readStoredCompletedToday(nowDate);
    const ours = pending.notifications.filter((n) => isWeeklyReminderId(n.id));
    const survivingNonWeeklyCount = pending.notifications.length - ours.length;
    if (ours.length > 0) {
      await LocalNotifications.cancel({
        notifications: ours.map(({ id }) => ({ id })),
      });
    }
    const notifications = buildWeeklyPlanNotifications(plan, bodies, {
      quietHoursGuard: quietGuard,
      completedToday,
      now: nowDate,
      reservedNotifications: survivingNonWeeklyCount,
    });
    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
    armDeferredWeeklyReconvergence({
      plan,
      quietHoursGuard: quietGuard,
      completedToday,
      nowDate,
    });
  } catch {
    /* ignore native plugin errors */
  }
}

export function armDeferredWeeklyReconvergence(params: {
  plan: WeeklyReminderPlan;
  quietHoursGuard: boolean;
  completedToday: boolean;
  nowDate: Date;
}): void {
  clearDeferredWeeklyReconvergenceTimers();
  const isolation = isolationState();
  if (!isNativePlatform() || (isolation?.installed && isolation.scopeActive) || isMockMode()) {
    return;
  }

  if (!reconvergenceListenersInstalled) {
    reconvergenceListenersInstalled = true;
    void import('@capacitor/local-notifications')
      .then(({ LocalNotifications }) => {
        if (typeof LocalNotifications.addListener === 'function') {
          void LocalNotifications.addListener('localNotificationReceived', () => {
            void reconvergeDeferredWeeklyReminders();
          });
          void LocalNotifications.addListener('localNotificationActionPerformed', () => {
            void reconvergeDeferredWeeklyReminders();
          });
        }
      })
      .catch(() => {});
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          void reconvergeDeferredWeeklyReminders();
        }
      });
    }
  }

  if (!params.completedToday) return;

  const todayWeekday = (params.nowDate.getDay() + 1) as ReminderDay;
  const delays = new Set<number>();

  for (const kind of ['review', 'memorization'] as const) {
    const item = params.plan[kind];
    if (!item.enabled || !item.days.includes(todayWeekday)) continue;
    const [rawHour, rawMinute] = item.time.split(':').map(Number);
    const { hour, minute } = clampWeeklyReminderTime(
      rawHour,
      rawMinute,
      params.quietHoursGuard,
    );
    const slotEnd = new Date(params.nowDate);
    slotEnd.setHours(hour, minute, 59, 999);
    const diffMs = slotEnd.getTime() - params.nowDate.getTime();
    if (diffMs >= 0) {
      delays.add(diffMs + 1_000);
    }
  }

  for (const delayMs of delays) {
    const targetTime = new Date(params.nowDate.getTime() + delayMs);
    const timer = setTimeout(() => {
      void reconvergeDeferredWeeklyReminders(targetTime);
    }, delayMs);
    (timer as { unref?: () => void }).unref?.();
    deferredReconvergenceTimers.push(timer);
  }
}

/** Persist fictional plans in demo mode; never invoke the native plugin. */
export async function applyWeeklyPlan(
  plan: WeeklyReminderPlan,
  bodies: Record<WeeklyReminderKind, string>,
  options?: ApplyWeeklyPlanOptions,
): Promise<'native' | 'web' | 'demo'> {
  const normalized = normalizeWeeklyPlan(plan);
  const savePlanAndBodies = () => {
    localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(normalized));
    try {
      localStorage.setItem(WEEKLY_BODIES_CACHE_KEY, JSON.stringify(bodies));
    } catch {
      /* ignore */
    }
  };
  const isolation = isolationState();
  // Démo isolée sur appareil (ou Web) : on enregistre localement comme sur le
  // Web, sans jamais atteindre le plugin de notifications.
  if (!isNativePlatform() || (isolation?.installed && isolation.scopeActive)) {
    savePlanAndBodies();
    return 'web';
  }
  if (isMockMode()) {
    // Démo sans isolation installée : planning purement fictif.
    savePlanAndBodies();
    return 'demo';
  }

  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const globallyEnabled = options?.globalEnabled !== false;
  const hasEnabledDays =
    globallyEnabled &&
    (['review', 'memorization'] as const).some(
      (kind) => normalized[kind].enabled && normalized[kind].days.length > 0,
    );
  if (hasEnabledDays) {
    const permission = await LocalNotifications.requestPermissions();
    if (permission.display !== 'granted') throw new Error('permission-denied');
  }
  const pending = await LocalNotifications.getPending();
  const ours = pending.notifications.filter((notification) =>
    isWeeklyReminderId(notification.id),
  );
  const survivingNonWeeklyCount = pending.notifications.length - ours.length;
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) });
  const nowDate =
    options?.now instanceof Date
      ? new Date(options.now.getTime())
      : typeof options?.now === 'number'
        ? new Date(options.now)
        : new Date();
  persistSharedPracticeDayState({
    completedToday: options?.completedToday,
    quietHoursGuard: options?.quietHoursGuard,
    nowDate,
  });
  if (!globallyEnabled) {
    clearDeferredWeeklyReconvergenceTimers();
    savePlanAndBodies();
    return 'native';
  }
  const quietGuard = options?.quietHoursGuard ?? readStoredQuietHoursGuard();
  const completedToday = options?.completedToday ?? readStoredCompletedToday(nowDate);
  const notifications = buildWeeklyPlanNotifications(normalized, bodies, {
    quietHoursGuard: quietGuard,
    completedToday,
    now: nowDate,
    reservedNotifications: survivingNonWeeklyCount,
  });
  if (notifications.length) await LocalNotifications.schedule({ notifications });
  savePlanAndBodies();
  armDeferredWeeklyReconvergence({
    plan: normalized,
    quietHoursGuard: quietGuard,
    completedToday,
    nowDate,
  });
  return 'native';
}
