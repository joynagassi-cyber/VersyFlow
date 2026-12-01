import { isNativePlatform } from '@/lib/platform';
import { isMockMode } from '@/dev/mode';
import { getStorageIsolationState } from '@/dev/mock/storage-scope';
import type { LocalNotificationsPlugin, Weekday } from '@capacitor/local-notifications';

export type ReminderDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type WeeklyReminderKind = 'review' | 'memorization';
export interface WeeklyReminder { enabled: boolean; time: string; days: ReminderDay[] }
export type WeeklyReminderPlan = Record<WeeklyReminderKind, WeeklyReminder>;
export const WEEKLY_PLAN_KEY = 'versyflow:weekly-reminder-plan';
export const WEEKLY_BODIES_CACHE_KEY = 'versyflow:weekly-reminder-bodies';
export const WEEKLY_CAPACITY_STATE_KEY = 'versyflow:weekly-reminder-capacity';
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
export const MIN_HEALTHY_DEFERRED_HORIZON_WEEKS = 20;
export const MAX_DEFERRED_WEEKLY_HORIZON_WEEKS = 52;
export const DEFERRED_WEEKLY_HORIZON_WEEKS = MAX_DEFERRED_WEEKLY_HORIZON_WEEKS;

export type WeeklyPlanCapacityStatus =
  | 'ok'
  | 'horizon-reduced'
  | 'partial'
  | 'unscheduled';

export type WeeklyPlanApplyOutcome =
  | 'native'
  | 'native-partial'
  | 'native-unscheduled'
  | 'native-horizon-reduced'
  | 'web'
  | 'demo';

export interface WeeklyPlanCapacityReport {
  status: WeeklyPlanCapacityStatus;
  degraded: boolean;
  requestedSlots: number;
  scheduledSlots: number;
  omittedSlots: number;
  deferredSlots: number;
  scheduledDeferredSlots: number;
  minDeferredHorizonWeeks: number | null;
  maxDeferredHorizonWeeks: number | null;
  availableCapacity: number;
  reservedNotifications: number;
}

export interface StoredWeeklyCapacityState {
  globallyEnabled: boolean;
  capacity: WeeklyPlanCapacityReport;
  updatedAt: number;
}

export function countActiveWeeklySlots(plan: WeeklyReminderPlan): number {
  const normalized = normalizeWeeklyPlan(plan);
  return (
    (normalized.review.enabled ? normalized.review.days.length : 0) +
    (normalized.memorization.enabled ? normalized.memorization.days.length : 0)
  );
}

/**
 * Distribute the remaining pending-notification budget across `deferredTodaySlots`
 * deferred weekly slots without ever exceeding `IOS_PENDING_NOTIFICATION_CAP`
 * and without dropping all slots to `0` when `0 < remaining < deferredTodaySlots`.
 */
export function allocateDeferredWeeklyHorizons(params: {
  perpetualWeeklySlots: number;
  deferredTodaySlots: number;
  reservedNotifications?: number;
}): number[] {
  const deferredCount = Math.max(0, Math.floor(params.deferredTodaySlots));
  if (deferredCount === 0) {
    return [];
  }
  const perpetual = Math.max(0, Math.floor(params.perpetualWeeklySlots));
  const reserved = Math.max(
    0,
    Math.floor(params.reservedNotifications ?? ADAPTIVE_NOTIFICATION_RESERVE),
  );
  const remainingForDeferred = Math.max(
    0,
    IOS_PENDING_NOTIFICATION_CAP - reserved - perpetual,
  );
  if (remainingForDeferred === 0) {
    return Array.from({ length: deferredCount }, () => 0);
  }
  const base = Math.floor(remainingForDeferred / deferredCount);
  const extra = remainingForDeferred % deferredCount;
  return Array.from({ length: deferredCount }, (_, index) =>
    Math.min(
      MAX_DEFERRED_WEEKLY_HORIZON_WEEKS,
      base + (index < extra ? 1 : 0),
    ),
  );
}

export function computeDeferredWeeklyHorizonWeeks(params: {
  perpetualWeeklySlots: number;
  deferredTodaySlots: number;
  reservedNotifications?: number;
  slotIndex?: number;
}): number {
  const horizons = allocateDeferredWeeklyHorizons({
    perpetualWeeklySlots: params.perpetualWeeklySlots,
    deferredTodaySlots: Math.max(1, params.deferredTodaySlots),
    reservedNotifications: params.reservedNotifications,
  });
  const index = Math.max(0, Math.floor(params.slotIndex ?? 0));
  return horizons[index] ?? 0;
}

export function loadWeeklyPlanCapacityState(): StoredWeeklyCapacityState | null {
  try {
    const raw = localStorage.getItem(WEEKLY_CAPACITY_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredWeeklyCapacityState> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.globallyEnabled !== 'boolean' ||
      !parsed.capacity ||
      typeof parsed.capacity !== 'object'
    ) {
      return null;
    }
    return parsed as StoredWeeklyCapacityState;
  } catch {
    return null;
  }
}

let persistedWeeklyCapacityKey = false;
let persistedManagedStorageKey = false;

export function markManagedNotificationStorageWritten(): void {
  persistedManagedStorageKey = true;
}

export function persistWeeklyCapacityState(params: {
  globallyEnabled: boolean;
  capacity: WeeklyPlanCapacityReport;
  nowDate?: Date;
}): void {
  try {
    const payload: StoredWeeklyCapacityState = {
      globallyEnabled: params.globallyEnabled,
      capacity: params.capacity,
      updatedAt: (params.nowDate ?? new Date()).getTime(),
    };
    localStorage.setItem(WEEKLY_CAPACITY_STATE_KEY, JSON.stringify(payload));
    persistedWeeklyCapacityKey = true;
    persistedManagedStorageKey = true;
  } catch {
    persistedWeeklyCapacityKey = false;
  }
}

export function markWeeklySchedulingDisabled(nowDate?: Date): void {
  const existing = loadWeeklyPlanCapacityState();
  persistWeeklyCapacityState({
    globallyEnabled: false,
    capacity: existing?.capacity ?? {
      status: 'ok',
      degraded: false,
      requestedSlots: 0,
      scheduledSlots: 0,
      omittedSlots: 0,
      deferredSlots: 0,
      scheduledDeferredSlots: 0,
      minDeferredHorizonWeeks: null,
      maxDeferredHorizonWeeks: null,
      availableCapacity: IOS_PENDING_NOTIFICATION_CAP,
      reservedNotifications: 0,
    },
    nowDate,
  });
}

function readStoredWeeklyGlobalConsent(): boolean | null {
  const cap = loadWeeklyPlanCapacityState();
  if (cap && typeof cap.globallyEnabled === 'boolean') {
    return cap.globallyEnabled;
  }
  try {
    const raw = localStorage.getItem('versyflow:appearance:settings');
    if (raw) {
      const parsed = JSON.parse(raw) as { reminderEnabled?: unknown };
      if (typeof parsed.reminderEnabled === 'boolean') {
        return parsed.reminderEnabled;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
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

interface LocalNotificationsModule {
  LocalNotifications: LocalNotificationsPlugin;
}

let deferredReconvergenceTimers: Array<ReturnType<typeof setTimeout>> = [];
let reconvergenceListenersInstalled = false;
let reconvergenceChain: Promise<unknown> = Promise.resolve();
let localNotificationsImportPromise: Promise<LocalNotificationsModule> | null =
  null;
let globalNotificationMutationEpoch = 0;

export function importLocalNotifications(): Promise<LocalNotificationsModule> {
  if (!localNotificationsImportPromise) {
    localNotificationsImportPromise = import('@capacitor/local-notifications').catch(
      (err) => {
        localNotificationsImportPromise = null;
        throw err;
      },
    );
  }
  return localNotificationsImportPromise;
}
let weeklyNotificationMutationEpoch = 0;
let weeklyPlanSaveMutationEpoch = 0;
let lastDisabledGlobalEpoch: number | null = null;
let lastDisabledWeeklyEpoch: number | null = null;
let completedNativeWriteSeq = 0;
let activeReconcilePromise: Promise<void> | null = null;
let reconcileRerunRequested = false;

export interface RawSchedulableNotification {
  id: number;
  title: string;
  body: string;
  schedule: Record<string, unknown>;
}

type PrimaryNotificationTarget =
  | { kind: 'unmanaged'; epoch: number }
  | { kind: 'disabled'; epoch: number }
  | {
      kind: 'daily';
      epoch: number;
      notifications: RawSchedulableNotification[];
    }
  | {
      kind: 'adaptive';
      epoch: number;
      notifications: RawSchedulableNotification[];
      nowDate: Date;
      committedRealMs: number;
      usesSystemClock: boolean;
      recompute?: (liveNow: Date) => Promise<RawSchedulableNotification[]>;
    };

type WeeklyNotificationTarget =
  | { kind: 'unmanaged'; epoch: number }
  | {
      kind: 'disabled';
      epoch: number;
      nowDate: Date;
      committedRealMs: number;
      usesSystemClock: boolean;
    }
  | {
      kind: 'enabled';
      epoch: number;
      plan: WeeklyReminderPlan;
      bodies: Record<WeeklyReminderKind, string>;
      quietHoursGuard: boolean;
      completedToday: boolean;
      nowDate: Date;
      committedRealMs: number;
      usesSystemClock: boolean;
    };

let latestPrimaryTarget: PrimaryNotificationTarget = {
  kind: 'unmanaged',
  epoch: 0,
};
let latestWeeklyTarget: WeeklyNotificationTarget = {
  kind: 'unmanaged',
  epoch: 0,
};

function resolveLiveExecutionDate(snap: {
  nowDate: Date;
  committedRealMs: number;
  usesSystemClock: boolean;
}): Date {
  const currentWallMs = Date.now();
  if (snap.usesSystemClock || currentWallMs < snap.committedRealMs) {
    return new Date(currentWallMs);
  }
  const wallDeltaMs = currentWallMs - snap.committedRealMs;
  if (
    wallDeltaMs > 60_000 &&
    Math.abs(currentWallMs - snap.nowDate.getTime()) < wallDeltaMs
  ) {
    return new Date(currentWallMs);
  }
  return new Date(snap.nowDate.getTime() + Math.max(0, wallDeltaMs));
}

async function resolveLiveCompletedToday(
  liveNow: Date,
  fallbackSnap: { completedToday: boolean; nowDate: Date },
): Promise<boolean> {
  const liveNowMs = liveNow.getTime();
  let latestLivePracticeTodayMs: number | null = null;
  try {
    const { getMemorizationService } = await import(
      './memorization-service-factory'
    );
    const memService = getMemorizationService();
    const [records, logs] = await Promise.all([
      memService.getAllMemorized().catch(() => []),
      memService.getAllReviewLogs().catch(() => []),
    ]);
    for (const rec of records) {
      const ts = rec.lastReviewedAt;
      if (
        typeof ts === 'number' &&
        Number.isFinite(ts) &&
        ts <= liveNowMs &&
        isSameCalendarDay(new Date(ts), liveNow)
      ) {
        if (
          latestLivePracticeTodayMs === null ||
          ts > latestLivePracticeTodayMs
        ) {
          latestLivePracticeTodayMs = ts;
        }
      }
    }
    for (const log of logs) {
      const ts = log.answeredAt;
      if (
        typeof ts === 'number' &&
        Number.isFinite(ts) &&
        ts <= liveNowMs &&
        isSameCalendarDay(new Date(ts), liveNow)
      ) {
        if (
          latestLivePracticeTodayMs === null ||
          ts > latestLivePracticeTodayMs
        ) {
          latestLivePracticeTodayMs = ts;
        }
      }
    }
  } catch {
    /* ignore when memorization service is unavailable */
  }

  try {
    const raw = localStorage.getItem(ADAPTIVE_SNAPSHOT_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        completedToday?: boolean;
        updatedAt?: number;
      };
      if (
        typeof parsed.updatedAt === 'number' &&
        parsed.updatedAt <= liveNowMs &&
        isSameCalendarDay(new Date(parsed.updatedAt), liveNow)
      ) {
        if (parsed.completedToday === true) return true;
        if (
          latestLivePracticeTodayMs !== null &&
          latestLivePracticeTodayMs > parsed.updatedAt
        ) {
          return true;
        }
        return false;
      }
    }
  } catch {
    /* ignore storage parse errors */
  }

  if (isSameCalendarDay(fallbackSnap.nowDate, liveNow)) {
    return (
      fallbackSnap.completedToday ||
      (latestLivePracticeTodayMs !== null &&
        latestLivePracticeTodayMs > fallbackSnap.nowDate.getTime())
    );
  }
  return latestLivePracticeTodayMs !== null;
}

function syncInMemoryDisableEpochsWithStorage(): void {
  try {
    if (
      persistedWeeklyCapacityKey &&
      localStorage.getItem(WEEKLY_CAPACITY_STATE_KEY) === null
    ) {
      persistedWeeklyCapacityKey = false;
      lastDisabledGlobalEpoch = null;
      lastDisabledWeeklyEpoch = null;
    }
    if (
      persistedManagedStorageKey &&
      localStorage.getItem(WEEKLY_CAPACITY_STATE_KEY) === null &&
      localStorage.getItem(WEEKLY_PLAN_KEY) === null &&
      localStorage.getItem(ADAPTIVE_SNAPSHOT_CACHE_KEY) === null &&
      localStorage.getItem('versyflow:appearance:settings') === null
    ) {
      persistedManagedStorageKey = false;
      latestPrimaryTarget = { kind: 'unmanaged', epoch: 0 };
      latestWeeklyTarget = { kind: 'unmanaged', epoch: 0 };
    }
  } catch {
    /* ignore storage errors */
  }
}

export function getCompletedNativeWriteSeq(): number {
  return completedNativeWriteSeq;
}

export async function performNativeCancel(
  LocalNotifications: LocalNotificationsPlugin,
  notifications: Array<{ id: number }>,
): Promise<void> {
  if (notifications.length === 0) return;
  await LocalNotifications.cancel({ notifications });
  completedNativeWriteSeq += 1;
}

export async function performNativeSchedule(
  LocalNotifications: LocalNotificationsPlugin,
  notifications: RawSchedulableNotification[],
): Promise<void> {
  if (notifications.length === 0) return;
  await LocalNotifications.schedule({
    notifications: notifications as unknown as Parameters<
      LocalNotificationsPlugin['schedule']
    >[0]['notifications'],
  });
  completedNativeWriteSeq += 1;
}

export function commitPrimaryNotificationsTarget(
  target:
    | {
        kind: 'daily';
        epoch: number;
        notifications: RawSchedulableNotification[];
      }
    | {
        kind: 'adaptive';
        epoch: number;
        notifications: RawSchedulableNotification[];
        nowDate?: Date;
        recompute?: (liveNow: Date) => Promise<RawSchedulableNotification[]>;
      },
): void {
  if (!isGlobalNotificationMutationCurrent(target.epoch)) return;
  if (target.kind === 'daily') {
    latestPrimaryTarget = {
      kind: 'daily',
      epoch: target.epoch,
      notifications: target.notifications.map((n) => ({ ...n })),
    };
    return;
  }
  const committedRealMs = Date.now();
  const effectiveNow = target.nowDate
    ? new Date(target.nowDate.getTime())
    : new Date(committedRealMs);
  latestPrimaryTarget = {
    kind: 'adaptive',
    epoch: target.epoch,
    notifications: target.notifications.map((n) => ({ ...n })),
    nowDate: effectiveNow,
    committedRealMs,
    usesSystemClock: Math.abs(committedRealMs - effectiveNow.getTime()) < 60_000,
    recompute: target.recompute,
  };
}

export function commitWeeklyEnabledTarget(params: {
  epoch: number;
  plan: WeeklyReminderPlan;
  bodies: Record<WeeklyReminderKind, string>;
  quietHoursGuard: boolean;
  completedToday: boolean;
  nowDate: Date;
}): void {
  if (!isWeeklyNotificationMutationCurrent(params.epoch)) return;
  const committedRealMs = Date.now();
  const effectiveNow = new Date(params.nowDate.getTime());
  latestWeeklyTarget = {
    kind: 'enabled',
    epoch: params.epoch,
    plan: normalizeWeeklyPlan(params.plan),
    bodies: { ...params.bodies },
    quietHoursGuard: params.quietHoursGuard,
    completedToday: params.completedToday,
    nowDate: effectiveNow,
    committedRealMs,
    usesSystemClock: Math.abs(committedRealMs - effectiveNow.getTime()) < 60_000,
  };
}

export function getGlobalNotificationMutationEpoch(): number {
  return globalNotificationMutationEpoch;
}

export function getWeeklyNotificationMutationEpoch(): number {
  return weeklyNotificationMutationEpoch;
}

export function isGlobalNotificationMutationCurrent(epoch: number): boolean {
  return epoch === globalNotificationMutationEpoch;
}

export function isWeeklyNotificationMutationCurrent(epoch: number): boolean {
  return epoch === weeklyNotificationMutationEpoch;
}

export function isGlobalNotificationDisabled(): boolean {
  syncInMemoryDisableEpochsWithStorage();
  return (
    lastDisabledGlobalEpoch !== null &&
    lastDisabledGlobalEpoch === globalNotificationMutationEpoch
  );
}

export function isWeeklyNotificationDisabled(): boolean {
  syncInMemoryDisableEpochsWithStorage();
  if (
    lastDisabledWeeklyEpoch !== null &&
    lastDisabledWeeklyEpoch === weeklyNotificationMutationEpoch
  ) {
    return true;
  }
  return readStoredWeeklyGlobalConsent() === false;
}

/**
 * Synchronously invalidate in-flight weekly scheduling/reconvergence operations,
 * clear pending reconvergence timers, and persist `globallyEnabled: false`.
 */
export function beginWeeklyDisableMutation(nowDate?: Date): number {
  const committedRealMs = Date.now();
  const effectiveNow = nowDate
    ? new Date(nowDate.getTime())
    : new Date(committedRealMs);
  weeklyNotificationMutationEpoch += 1;
  lastDisabledWeeklyEpoch = weeklyNotificationMutationEpoch;
  latestWeeklyTarget = {
    kind: 'disabled',
    epoch: weeklyNotificationMutationEpoch,
    nowDate: effectiveNow,
    committedRealMs,
    usesSystemClock: Math.abs(committedRealMs - effectiveNow.getTime()) < 60_000,
  };
  clearDeferredWeeklyReconvergenceTimers();
  markWeeklySchedulingDisabled(effectiveNow);
  return weeklyNotificationMutationEpoch;
}

/**
 * Synchronously invalidate all in-flight adaptive, daily, test, and weekly
 * notification scheduling/reconvergence operations and persist disabled state.
 */
export function beginGlobalDisableMutation(nowDate?: Date): {
  globalEpoch: number;
  weeklyEpoch: number;
} {
  const committedRealMs = Date.now();
  const effectiveNow = nowDate
    ? new Date(nowDate.getTime())
    : new Date(committedRealMs);
  globalNotificationMutationEpoch += 1;
  weeklyNotificationMutationEpoch += 1;
  lastDisabledGlobalEpoch = globalNotificationMutationEpoch;
  lastDisabledWeeklyEpoch = weeklyNotificationMutationEpoch;
  latestPrimaryTarget = {
    kind: 'disabled',
    epoch: globalNotificationMutationEpoch,
  };
  latestWeeklyTarget = {
    kind: 'disabled',
    epoch: weeklyNotificationMutationEpoch,
    nowDate: effectiveNow,
    committedRealMs,
    usesSystemClock: Math.abs(committedRealMs - effectiveNow.getTime()) < 60_000,
  };
  clearDeferredWeeklyReconvergenceTimers();
  markWeeklySchedulingDisabled(effectiveNow);
  return {
    globalEpoch: globalNotificationMutationEpoch,
    weeklyEpoch: weeklyNotificationMutationEpoch,
  };
}

/**
 * Synchronously start a new weekly scheduling mutation, invalidating older
 * in-flight weekly scheduling or reconvergence operations.
 */
export function beginWeeklyEnableMutation(): number {
  syncInMemoryDisableEpochsWithStorage();
  weeklyNotificationMutationEpoch += 1;
  lastDisabledWeeklyEpoch = null;
  return weeklyNotificationMutationEpoch;
}

/**
 * Synchronously start a new global notification mutation (`syncIntelligentSchedule`,
 * `scheduleDailyReminders`, or `sendGentleTestNotification`).
 */
export function beginGlobalEnableMutation(options?: {
  preserveWeekly?: boolean;
}): {
  globalEpoch: number;
  weeklyEpoch: number;
} {
  syncInMemoryDisableEpochsWithStorage();
  globalNotificationMutationEpoch += 1;
  lastDisabledGlobalEpoch = null;
  if (!options?.preserveWeekly) {
    weeklyNotificationMutationEpoch += 1;
    lastDisabledWeeklyEpoch = null;
  }
  return {
    globalEpoch: globalNotificationMutationEpoch,
    weeklyEpoch: weeklyNotificationMutationEpoch,
  };
}

export function getDeferredWeeklyReconvergenceTimerCount(): number {
  return deferredReconvergenceTimers.length;
}

export function clearDeferredWeeklyReconvergenceTimers(): void {
  for (const timer of deferredReconvergenceTimers) {
    clearTimeout(timer);
  }
  deferredReconvergenceTimers = [];
}

/**
 * Cancel all scheduled weekly reminder notifications (`101..107`, `111..117`,
 * and deferred `10000..11399` horizons) on native devices without touching
 * Demo / isolated environments, while preempting any in-flight weekly
 * scheduling or reconvergence.
 */
export async function cancelWeeklyPlanNotifications(): Promise<void> {
  const myDisableEpoch = beginWeeklyDisableMutation();
  const isolation = isolationState();
  if (!isNativePlatform() || (isolation?.installed && isolation.scopeActive) || isMockMode()) {
    return;
  }
  try {
    const { LocalNotifications } = await importLocalNotifications();
    if (!isWeeklyNotificationMutationCurrent(myDisableEpoch)) return;
    const seqBeforePending = getCompletedNativeWriteSeq();
    const pending = await LocalNotifications.getPending();
    if (!isWeeklyNotificationMutationCurrent(myDisableEpoch)) return;
    const ours = pending.notifications.filter((n) => isWeeklyReminderId(n.id));
    let ownWrites = 0;
    if (ours.length > 0) {
      await performNativeCancel(
        LocalNotifications,
        ours.map(({ id }) => ({ id })),
      );
      ownWrites += 1;
      if (!isWeeklyNotificationMutationCurrent(myDisableEpoch)) {
        await reconcileNativeNotifications();
        return;
      }
    }
    if (
      isWeeklyNotificationMutationCurrent(myDisableEpoch) &&
      getCompletedNativeWriteSeq() !== seqBeforePending + ownWrites
    ) {
      await reconcileNativeNotifications();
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

export interface PlannedWeeklyNotificationsResult {
  notifications: WeeklyPlanNotification[];
  capacity: WeeklyPlanCapacityReport;
}

interface InternalWeeklySlotCandidate {
  canonicalIndex: number;
  kind: WeeklyReminderKind;
  kindIndex: 0 | 1;
  day: ReminderDay;
  primaryId: number;
  hour: number;
  minute: number;
  isDeferredToday: boolean;
  nextFireMs: number;
}

function listExpectedWeeklyPrimaryIds(normalized: WeeklyReminderPlan): number[] {
  const ids: number[] = [];
  (['review', 'memorization'] as const).forEach((kind, kindIndex) => {
    const item = normalized[kind];
    if (!item.enabled) return;
    for (const day of item.days) {
      ids.push(100 + kindIndex * 10 + day);
    }
  });
  return ids;
}

export function planWeeklyNotifications(
  normalized: WeeklyReminderPlan,
  bodies: Record<WeeklyReminderKind, string>,
  options?: {
    quietHoursGuard?: boolean;
    completedToday?: boolean;
    now?: Date | number;
    /** Exact count of non-weekly notifications (adaptive + surviving foreign pending) sharing the 64-item OS budget. */
    reservedNotifications?: number;
  },
): PlannedWeeklyNotificationsResult {
  const nowDate =
    options?.now instanceof Date
      ? new Date(options.now.getTime())
      : typeof options?.now === 'number'
        ? new Date(options.now)
        : new Date();
  const quietGuard = options?.quietHoursGuard ?? readStoredQuietHoursGuard();
  const completedToday = options?.completedToday ?? readStoredCompletedToday(nowDate);
  const reservedNotifications = Math.max(
    0,
    Math.floor(options?.reservedNotifications ?? ADAPTIVE_NOTIFICATION_RESERVE),
  );
  const availableCapacity = Math.max(
    0,
    IOS_PENDING_NOTIFICATION_CAP - reservedNotifications,
  );
  // JS getDay(): 0=Sun..6=Sat -> Capacitor Weekday: 1=Sun..7=Sat
  const todayWeekday = (nowDate.getDay() + 1) as ReminderDay;

  const candidates: InternalWeeklySlotCandidate[] = [];
  let canonicalIndex = 0;

  (['review', 'memorization'] as const).forEach((kind, kindIndex) => {
    const item = normalized[kind];
    if (!item.enabled) return;
    const [rawHour, rawMinute] = item.time.split(':').map(Number);
    const { hour, minute } = clampWeeklyReminderTime(rawHour, rawMinute, quietGuard);

    for (const day of item.days) {
      const primaryId = 100 + kindIndex * 10 + day;
      const todaySlotEnd = new Date(nowDate);
      todaySlotEnd.setHours(hour, minute, 59, 999);
      const slotStillAheadToday = nowDate.getTime() <= todaySlotEnd.getTime();
      const isDeferredToday =
        completedToday && day === todayWeekday && slotStillAheadToday;

      const nextFire = new Date(nowDate);
      if (day === todayWeekday) {
        if (!completedToday && slotStillAheadToday) {
          nextFire.setHours(hour, minute, 0, 0);
        } else {
          nextFire.setDate(nextFire.getDate() + 7);
          nextFire.setHours(hour, minute, 0, 0);
        }
      } else {
        const daysAhead = (day - todayWeekday + 7) % 7;
        nextFire.setDate(nextFire.getDate() + daysAhead);
        nextFire.setHours(hour, minute, 0, 0);
      }

      candidates.push({
        canonicalIndex: canonicalIndex++,
        kind,
        kindIndex: kindIndex as 0 | 1,
        day,
        primaryId,
        hour,
        minute,
        isDeferredToday,
        nextFireMs: nextFire.getTime(),
      });
    }
  });

  const requestedSlots = candidates.length;
  const deferredSlots = candidates.filter((c) => c.isDeferredToday).length;

  if (requestedSlots === 0) {
    return {
      notifications: [],
      capacity: {
        status: 'ok',
        degraded: false,
        requestedSlots: 0,
        scheduledSlots: 0,
        omittedSlots: 0,
        deferredSlots: 0,
        scheduledDeferredSlots: 0,
        minDeferredHorizonWeeks: null,
        maxDeferredHorizonWeeks: null,
        availableCapacity,
        reservedNotifications,
      },
    };
  }

  const scheduledSlots = Math.min(requestedSlots, availableCapacity);
  const omittedSlots = requestedSlots - scheduledSlots;

  const prioritized = [...candidates].sort(
    (a, b) => a.nextFireMs - b.nextFireMs || a.canonicalIndex - b.canonicalIndex,
  );
  const selectedIds = new Set(
    prioritized.slice(0, scheduledSlots).map((c) => c.primaryId),
  );

  const selectedPerpetualCount = candidates.filter(
    (c) => selectedIds.has(c.primaryId) && !c.isDeferredToday,
  ).length;
  const selectedDeferredPrioritized = prioritized.filter(
    (c) => selectedIds.has(c.primaryId) && c.isDeferredToday,
  );

  const allocatedHorizons = allocateDeferredWeeklyHorizons({
    perpetualWeeklySlots: selectedPerpetualCount,
    deferredTodaySlots: selectedDeferredPrioritized.length,
    reservedNotifications,
  });

  const deferredWeeksByPrimaryId = new Map<number, number>();
  selectedDeferredPrioritized.forEach((slot, idx) => {
    deferredWeeksByPrimaryId.set(slot.primaryId, allocatedHorizons[idx] ?? 0);
  });

  const notifications = candidates.flatMap<WeeklyPlanNotification>((slot) => {
    if (!selectedIds.has(slot.primaryId)) {
      return [];
    }
    if (slot.isDeferredToday) {
      const weeks = deferredWeeksByPrimaryId.get(slot.primaryId) ?? 0;
      return buildDeferredWeeklyOccurrences({
        primaryId: slot.primaryId,
        kindIndex: slot.kindIndex,
        day: slot.day,
        hour: slot.hour,
        minute: slot.minute,
        body: bodies[slot.kind],
        nowDate,
        horizonWeeks: weeks,
      });
    }
    return [
      {
        id: slot.primaryId,
        title: 'VersyFlow',
        body: bodies[slot.kind],
        schedule: {
          on: {
            weekday: slot.day as Weekday,
            hour: slot.hour,
            minute: slot.minute,
          },
          repeats: true as const,
        },
      },
    ];
  });

  const allDeferredHorizons = candidates
    .filter((c) => c.isDeferredToday)
    .map((c) => deferredWeeksByPrimaryId.get(c.primaryId) ?? 0);
  const scheduledDeferredSlots = allDeferredHorizons.filter((w) => w > 0).length;
  const minDeferredHorizonWeeks =
    allDeferredHorizons.length > 0 ? Math.min(...allDeferredHorizons) : null;
  const maxDeferredHorizonWeeks =
    allDeferredHorizons.length > 0 ? Math.max(...allDeferredHorizons) : null;

  let status: WeeklyPlanCapacityStatus = 'ok';
  if (scheduledSlots === 0) {
    status = 'unscheduled';
  } else if (omittedSlots > 0) {
    status = 'partial';
  } else if (
    deferredSlots > 0 &&
    minDeferredHorizonWeeks !== null &&
    minDeferredHorizonWeeks < MIN_HEALTHY_DEFERRED_HORIZON_WEEKS
  ) {
    status = 'horizon-reduced';
  }

  return {
    notifications: notifications.slice(0, availableCapacity),
    capacity: {
      status,
      degraded: status !== 'ok',
      requestedSlots,
      scheduledSlots,
      omittedSlots,
      deferredSlots,
      scheduledDeferredSlots,
      minDeferredHorizonWeeks,
      maxDeferredHorizonWeeks,
      availableCapacity,
      reservedNotifications,
    },
  };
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
  return planWeeklyNotifications(normalized, bodies, options).notifications;
}

/**
 * Reconcile the OS pending-notification queue with the latest authoritative
 * primary (`daily` / `adaptive` / `disabled`) and weekly (`enabled` / `disabled`)
 * targets whenever a stale in-flight native `cancel` or `schedule` resolves out
 * of order after a newer mutation.
 */
export async function reconcileNativeNotifications(): Promise<void> {
  const isolation = isolationState();
  if (!isNativePlatform() || (isolation?.installed && isolation.scopeActive) || isMockMode()) {
    return;
  }
  if (activeReconcilePromise) {
    reconcileRerunRequested = true;
    await activeReconcilePromise;
    return;
  }
  activeReconcilePromise = (async () => {
    try {
      for (let pass = 0; pass < 8; pass++) {
        reconcileRerunRequested = false;
        syncInMemoryDisableEpochsWithStorage();

        const primarySnap = latestPrimaryTarget;
        const weeklySnap = latestWeeklyTarget;
        const primaryAuthoritative =
          primarySnap.kind !== 'unmanaged' &&
          primarySnap.epoch === globalNotificationMutationEpoch;
        const weeklyAuthoritative =
          weeklySnap.kind !== 'unmanaged' &&
          weeklySnap.epoch === weeklyNotificationMutationEpoch;

        if (!primaryAuthoritative && !weeklyAuthoritative) {
          if (!reconcileRerunRequested) break;
          continue;
        }

        const { LocalNotifications } = await importLocalNotifications();
        const seqBeforePending = completedNativeWriteSeq;
        const pending = await LocalNotifications.getPending();
        let ownWrites = 0;

        if (
          (primaryAuthoritative &&
            primarySnap.epoch !== globalNotificationMutationEpoch) ||
          (weeklyAuthoritative &&
            weeklySnap.epoch !== weeklyNotificationMutationEpoch)
        ) {
          reconcileRerunRequested = true;
          continue;
        }

        const toCancel = pending.notifications
          .filter((n) => {
            const { id } = n;
            if (
              primaryAuthoritative &&
              ((id >= 1 && id <= 3) || (id >= 201 && id <= 299))
            ) {
              return true;
            }
            if (weeklyAuthoritative && isWeeklyReminderId(id)) {
              return true;
            }
            return false;
          })
          .map(({ id }) => ({ id }));

        if (toCancel.length > 0) {
          await performNativeCancel(LocalNotifications, toCancel);
          ownWrites += 1;
        }

        const cancelledSet = new Set(toCancel.map((c) => c.id));
        const survivingPending = pending.notifications.filter(
          (n) => !cancelledSet.has(n.id),
        );
        const survivingNonWeeklyCount = survivingPending.filter(
          (n) => !isWeeklyReminderId(n.id),
        ).length;
        const maxAllowedToSchedule = Math.max(
          0,
          IOS_PENDING_NOTIFICATION_CAP - survivingPending.length,
        );

        const liveWeeklyPlan =
          weeklySnap.kind === 'enabled'
            ? localStorage.getItem(WEEKLY_PLAN_KEY) !== null
              ? loadWeeklyPlan()
              : weeklySnap.plan
            : null;

        let primaryToSchedule: RawSchedulableNotification[] = [];
        if (primaryAuthoritative) {
          const reserveWeekly =
            weeklyAuthoritative && liveWeeklyPlan
              ? countActiveWeeklySlots(liveWeeklyPlan)
              : 0;
          if (primarySnap.kind === 'daily') {
            primaryToSchedule = primarySnap.notifications.slice(
              0,
              Math.max(0, maxAllowedToSchedule - reserveWeekly),
            );
          } else if (primarySnap.kind === 'adaptive') {
            const livePrimaryNow = resolveLiveExecutionDate(primarySnap);
            let liveAdaptiveNotifications = primarySnap.notifications;
            if (primarySnap.recompute) {
              try {
                liveAdaptiveNotifications =
                  await primarySnap.recompute(livePrimaryNow);
              } catch {
                /* fall back to filtered snapshot notifications */
                liveAdaptiveNotifications = primarySnap.notifications.filter(
                  (item) => {
                    const at = (item.schedule as { at?: unknown } | undefined)
                      ?.at;
                    if (at instanceof Date) {
                      return at.getTime() > livePrimaryNow.getTime();
                    }
                    return true;
                  },
                );
              }
            } else {
              liveAdaptiveNotifications = primarySnap.notifications.filter(
                (item) => {
                  const at = (item.schedule as { at?: unknown } | undefined)
                    ?.at;
                  if (at instanceof Date) {
                    return at.getTime() > livePrimaryNow.getTime();
                  }
                  return true;
                },
              );
            }
            primaryToSchedule =
              maxAllowedToSchedule >=
              liveAdaptiveNotifications.length + reserveWeekly
                ? liveAdaptiveNotifications
                : liveAdaptiveNotifications.slice(
                    0,
                    Math.max(0, maxAllowedToSchedule - reserveWeekly),
                  );
          }
        }

        let weeklyPlanned: PlannedWeeklyNotificationsResult | null = null;
        let weeklyToSchedule: RawSchedulableNotification[] = [];
        let reconciledWeeklyNow: Date | null = null;
        let reconciledWeeklyCompletedToday = false;
        let reconciledWeeklyQuietGuard = false;
        if (weeklyAuthoritative) {
          if (weeklySnap.kind === 'disabled') {
            const liveDisabledNow = resolveLiveExecutionDate(weeklySnap);
            clearDeferredWeeklyReconvergenceTimers();
            markWeeklySchedulingDisabled(liveDisabledNow);
          } else if (weeklySnap.kind === 'enabled' && liveWeeklyPlan) {
            reconciledWeeklyNow = resolveLiveExecutionDate(weeklySnap);
            reconciledWeeklyCompletedToday = await resolveLiveCompletedToday(
              reconciledWeeklyNow,
              weeklySnap,
            );
            reconciledWeeklyQuietGuard =
              localStorage.getItem(ADAPTIVE_REMINDER_SETTINGS_KEY) !== null
                ? readStoredQuietHoursGuard()
                : weeklySnap.quietHoursGuard;
            const liveBodies =
              localStorage.getItem(WEEKLY_BODIES_CACHE_KEY) !== null
                ? loadWeeklyPlanBodies()
                : weeklySnap.bodies;
            const reservedForWeekly =
              survivingNonWeeklyCount + primaryToSchedule.length;
            weeklyPlanned = planWeeklyNotifications(
              liveWeeklyPlan,
              liveBodies,
              {
                quietHoursGuard: reconciledWeeklyQuietGuard,
                completedToday: reconciledWeeklyCompletedToday,
                now: reconciledWeeklyNow,
                reservedNotifications: reservedForWeekly,
              },
            );
            const remainingBudget = Math.max(
              0,
              maxAllowedToSchedule - primaryToSchedule.length,
            );
            weeklyToSchedule = weeklyPlanned.notifications
              .slice(0, remainingBudget)
              .map((n) => ({
                ...n,
                schedule: n.schedule as unknown as Record<string, unknown>,
              }));
          }
        }

        const combinedToSchedule = [
          ...primaryToSchedule,
          ...weeklyToSchedule,
        ].slice(0, maxAllowedToSchedule);

        if (combinedToSchedule.length > 0) {
          await performNativeSchedule(LocalNotifications, combinedToSchedule);
          ownWrites += 1;
        }

        const epochsStillMatch =
          (!primaryAuthoritative ||
            primarySnap.epoch === globalNotificationMutationEpoch) &&
          (!weeklyAuthoritative ||
            weeklySnap.epoch === weeklyNotificationMutationEpoch);

        if (
          epochsStillMatch &&
          weeklyAuthoritative &&
          weeklySnap.kind === 'enabled' &&
          liveWeeklyPlan &&
          weeklyPlanned &&
          reconciledWeeklyNow
        ) {
          persistWeeklyCapacityState({
            globallyEnabled: true,
            capacity: weeklyPlanned.capacity,
            nowDate: reconciledWeeklyNow,
          });
          armDeferredWeeklyReconvergence({
            plan: liveWeeklyPlan,
            quietHoursGuard: reconciledWeeklyQuietGuard,
            completedToday: reconciledWeeklyCompletedToday,
            nowDate: reconciledWeeklyNow,
          });
        }

        if (
          !epochsStillMatch ||
          completedNativeWriteSeq !== seqBeforePending + ownWrites
        ) {
          reconcileRerunRequested = true;
        }

        if (!reconcileRerunRequested) {
          break;
        }
      }
    } catch {
      /* ignore native plugin errors during reconciliation */
    } finally {
      activeReconcilePromise = null;
    }
  })();
  await activeReconcilePromise;
}

/**
 * Reconverge any deferred one-shot weekly occurrences back to permanent
 * `{ on: { weekday, hour, minute }, repeats: true }` once today's scheduled
 * minute has elapsed (`now > HH:MM:59.999`), AND recover any omitted/unscheduled
 * weekly slots whenever pending-notification capacity opens up.
 */
export function reconvergeDeferredWeeklyReminders(
  nowOverride?: Date,
): Promise<WeeklyPlanCapacityReport | null> {
  const capturedWeeklyEpoch = getWeeklyNotificationMutationEpoch();
  const next = reconvergenceChain
    .catch(() => null)
    .then(() =>
      runReconvergeDeferredWeeklyReminders(nowOverride, capturedWeeklyEpoch),
    );
  reconvergenceChain = next;
  return next;
}

async function runReconvergeDeferredWeeklyReminders(
  nowOverride: Date | undefined,
  capturedWeeklyEpoch: number,
): Promise<WeeklyPlanCapacityReport | null> {
  const isolation = isolationState();
  if (!isNativePlatform() || (isolation?.installed && isolation.scopeActive) || isMockMode()) {
    return null;
  }
  const canContinue = () =>
    isWeeklyNotificationMutationCurrent(capturedWeeklyEpoch) &&
    !isWeeklyNotificationDisabled();
  try {
    if (!canContinue()) {
      return null;
    }
    const plan = loadWeeklyPlan();
    const expectedPrimaryIds = listExpectedWeeklyPrimaryIds(plan);
    if (expectedPrimaryIds.length === 0) {
      return null;
    }

    const { LocalNotifications } = await importLocalNotifications();
    if (!canContinue()) {
      return null;
    }
    const seqBeforePending = getCompletedNativeWriteSeq();
    const pending = await LocalNotifications.getPending();
    if (!canContinue()) {
      return null;
    }
    const ours = pending.notifications.filter((n) => isWeeklyReminderId(n.id));
    const hasDeferredInPending = ours.some(
      (n) =>
        isDeferredWeeklyHorizonId(n.id) ||
        (((n.id >= 101 && n.id <= 107) || (n.id >= 111 && n.id <= 117)) &&
          Boolean(n.schedule?.at)),
    );
    const allPrimaryPerpetualPresent = expectedPrimaryIds.every((id) =>
      ours.some((n) => n.id === id && Boolean(n.schedule?.on) && !n.schedule?.at),
    );
    const storedCapacityState = loadWeeklyPlanCapacityState();
    const needsCapacityRecovery =
      storedCapacityState?.globallyEnabled === true &&
      storedCapacityState.capacity.degraded &&
      !allPrimaryPerpetualPresent;

    if (!hasDeferredInPending && !needsCapacityRecovery) {
      clearDeferredWeeklyReconvergenceTimers();
      return null;
    }

    const nowDate = nowOverride ?? new Date();
    const bodies = loadWeeklyPlanBodies();
    const quietGuard = readStoredQuietHoursGuard();
    const completedToday = readStoredCompletedToday(nowDate);
    commitWeeklyEnabledTarget({
      epoch: capturedWeeklyEpoch,
      plan,
      bodies,
      quietHoursGuard: quietGuard,
      completedToday,
      nowDate,
    });
    const survivingNonWeeklyCount = pending.notifications.length - ours.length;
    const hardBudget = Math.max(
      0,
      IOS_PENDING_NOTIFICATION_CAP - survivingNonWeeklyCount,
    );

    const planned = planWeeklyNotifications(plan, bodies, {
      quietHoursGuard: quietGuard,
      completedToday,
      now: nowDate,
      reservedNotifications: survivingNonWeeklyCount,
    });
    const notificationsToSchedule = planned.notifications.slice(0, hardBudget);
    let ownWrites = 0;

    if (ours.length > 0 || notificationsToSchedule.length > 0) {
      if (ours.length > 0) {
        await performNativeCancel(
          LocalNotifications,
          ours.map(({ id }) => ({ id })),
        );
        ownWrites += 1;
        if (!canContinue()) {
          await reconcileNativeNotifications();
          return null;
        }
      }
      if (notificationsToSchedule.length > 0) {
        await performNativeSchedule(
          LocalNotifications,
          notificationsToSchedule.map((n) => ({
            ...n,
            schedule: n.schedule as unknown as Record<string, unknown>,
          })),
        );
        ownWrites += 1;
        if (!canContinue()) {
          await reconcileNativeNotifications();
          return null;
        }
      }
    }

    if (!canContinue()) {
      await reconcileNativeNotifications();
      return null;
    }

    persistWeeklyCapacityState({
      globallyEnabled: true,
      capacity: planned.capacity,
      nowDate,
    });
    armDeferredWeeklyReconvergence({
      plan,
      quietHoursGuard: quietGuard,
      completedToday,
      nowDate,
    });
    if (getCompletedNativeWriteSeq() !== seqBeforePending + ownWrites) {
      await reconcileNativeNotifications();
    }
    return planned.capacity;
  } catch {
    return null;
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
  if (isWeeklyNotificationDisabled()) {
    return;
  }

  if (!reconvergenceListenersInstalled) {
    reconvergenceListenersInstalled = true;
    void importLocalNotifications()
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
    const timer = setTimeout(() => {
      deferredReconvergenceTimers = deferredReconvergenceTimers.filter((t) => t !== timer);
      // Read the real wall clock at callback execution time (`new Date()`) rather
      // than the nominal target time computed before scheduling, so a timer delayed
      // by OS suspension past later slots or across a day change converges immediately
      // without keeping passed slots deferred or arming redundant timers.
      void reconvergeDeferredWeeklyReminders();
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
): Promise<WeeklyPlanApplyOutcome> {
  const normalized = normalizeWeeklyPlan(plan);
  const myPlanSaveEpoch = ++weeklyPlanSaveMutationEpoch;
  const savePlanAndBodies = () => {
    if (myPlanSaveEpoch !== weeklyPlanSaveMutationEpoch) return;
    localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(normalized));
    persistedManagedStorageKey = true;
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

  const nowDate =
    options?.now instanceof Date
      ? new Date(options.now.getTime())
      : typeof options?.now === 'number'
        ? new Date(options.now)
        : new Date();
  const globallyEnabled = options?.globalEnabled !== false;

  if (!globallyEnabled) {
    const myDisableEpoch = beginWeeklyDisableMutation(nowDate);
    persistSharedPracticeDayState({
      completedToday: options?.completedToday,
      quietHoursGuard: options?.quietHoursGuard,
      nowDate,
    });
    savePlanAndBodies();
    const { LocalNotifications } = await importLocalNotifications();
    if (!isWeeklyNotificationMutationCurrent(myDisableEpoch)) {
      return 'native';
    }
    const seqBeforePending = getCompletedNativeWriteSeq();
    const pending = await LocalNotifications.getPending();
    if (!isWeeklyNotificationMutationCurrent(myDisableEpoch)) {
      return 'native';
    }
    const ours = pending.notifications.filter((notification) =>
      isWeeklyReminderId(notification.id),
    );
    let ownWrites = 0;
    if (ours.length) {
      await performNativeCancel(
        LocalNotifications,
        ours.map(({ id }) => ({ id })),
      );
      ownWrites += 1;
      if (!isWeeklyNotificationMutationCurrent(myDisableEpoch)) {
        await reconcileNativeNotifications();
        return 'native';
      }
    }
    if (
      isWeeklyNotificationMutationCurrent(myDisableEpoch) &&
      getCompletedNativeWriteSeq() !== seqBeforePending + ownWrites
    ) {
      await reconcileNativeNotifications();
    }
    return 'native';
  }

  const myWeeklyEpoch = beginWeeklyEnableMutation();
  const canContinue = () => isWeeklyNotificationMutationCurrent(myWeeklyEpoch);

  const { LocalNotifications } = await importLocalNotifications();
  if (!canContinue()) {
    savePlanAndBodies();
    return 'native';
  }

  const hasEnabledDays = (['review', 'memorization'] as const).some(
    (kind) => normalized[kind].enabled && normalized[kind].days.length > 0,
  );
  if (hasEnabledDays) {
    const permission = await LocalNotifications.requestPermissions();
    if (permission.display !== 'granted') throw new Error('permission-denied');
    if (!canContinue()) {
      savePlanAndBodies();
      return 'native';
    }
  }

  if (canContinue()) {
    persistSharedPracticeDayState({
      completedToday: options?.completedToday,
      quietHoursGuard: options?.quietHoursGuard,
      nowDate,
    });
  }
  const quietGuard = options?.quietHoursGuard ?? readStoredQuietHoursGuard();
  const completedToday = options?.completedToday ?? readStoredCompletedToday(nowDate);
  commitWeeklyEnabledTarget({
    epoch: myWeeklyEpoch,
    plan: normalized,
    bodies,
    quietHoursGuard: quietGuard,
    completedToday,
    nowDate,
  });
  savePlanAndBodies();

  const seqBeforePending = getCompletedNativeWriteSeq();
  const pending = await LocalNotifications.getPending();
  if (!canContinue()) {
    savePlanAndBodies();
    return 'native';
  }

  const ours = pending.notifications.filter((notification) =>
    isWeeklyReminderId(notification.id),
  );
  const survivingNonWeeklyCount = pending.notifications.length - ours.length;
  let ownWrites = 0;
  if (ours.length) {
    await performNativeCancel(
      LocalNotifications,
      ours.map(({ id }) => ({ id })),
    );
    ownWrites += 1;
    if (!canContinue()) {
      savePlanAndBodies();
      await reconcileNativeNotifications();
      return 'native';
    }
  }

  const planned = planWeeklyNotifications(normalized, bodies, {
    quietHoursGuard: quietGuard,
    completedToday,
    now: nowDate,
    reservedNotifications: survivingNonWeeklyCount,
  });
  const hardBudget = Math.max(
    0,
    IOS_PENDING_NOTIFICATION_CAP - survivingNonWeeklyCount,
  );
  const notificationsToSchedule = planned.notifications.slice(0, hardBudget);
  if (notificationsToSchedule.length > 0) {
    await performNativeSchedule(
      LocalNotifications,
      notificationsToSchedule.map((n) => ({
        ...n,
        schedule: n.schedule as unknown as Record<string, unknown>,
      })),
    );
    ownWrites += 1;
    if (!canContinue()) {
      savePlanAndBodies();
      await reconcileNativeNotifications();
      return 'native';
    }
  }

  if (!canContinue()) {
    savePlanAndBodies();
    await reconcileNativeNotifications();
    return 'native';
  }

  persistWeeklyCapacityState({
    globallyEnabled: true,
    capacity: planned.capacity,
    nowDate,
  });
  savePlanAndBodies();
  armDeferredWeeklyReconvergence({
    plan: normalized,
    quietHoursGuard: quietGuard,
    completedToday,
    nowDate,
  });
  if (getCompletedNativeWriteSeq() !== seqBeforePending + ownWrites) {
    await reconcileNativeNotifications();
  }
  if (planned.capacity.status === 'partial') return 'native-partial';
  if (planned.capacity.status === 'unscheduled') return 'native-unscheduled';
  if (planned.capacity.status === 'horizon-reduced') return 'native-horizon-reduced';
  return 'native';
}
