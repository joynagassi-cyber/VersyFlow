/**
 * NotificationService — Local Push Notifications & Humane Adaptive Accompaniment
 *
 * Uses `versyflow:appearance:settings` (`useAppearanceStore`) as the single
 * canonical source of reminder consent (`reminderEnabled`, defaulting to `false`
 * until explicit opt-in), migrates/cancels legacy repeating daily IDs (`1..3`)
 * alongside adaptive IDs (`201..299`) on native devices while preserving weekly
 * planner IDs (`101..117`), and chains in-session Web `Notification` timers
 * with honest browser-capability reporting.
 */

import type { LocalNotificationsPlugin } from '@capacitor/local-notifications';
import { isNativePlatform } from '@/lib/platform';
import { isMockMode } from '@/dev/mode';
import { getStorageIsolationState } from '@/dev/mock/storage-scope';
import {
  evaluateAdaptiveAccompaniment,
  type AccompanimentSnapshot,
  type PlannedLocalNotification,
  type ReminderCadence,
} from '@/domains/notifications/adaptive-reminder-engine';
import { useAppearanceStore, appearanceStorePersist } from '@/store/appearance-store';
import {
  ADAPTIVE_REMINDER_SETTINGS_KEY,
  ADAPTIVE_SNAPSHOT_CACHE_KEY,
  allocateDeferredWeeklyHorizons,
  armDeferredWeeklyReconvergence,
  beginGlobalDisableMutation,
  beginGlobalEnableMutation,
  buildDeferredWeeklyOccurrences,
  clampWeeklyReminderTime,
  commitPrimaryNotificationsTarget,
  commitWeeklyEnabledTarget,
  countActiveWeeklySlots,
  getCompletedNativeWriteSeq,
  getGlobalNotificationMutationEpoch,
  importLocalNotifications,
  IOS_PENDING_NOTIFICATION_CAP,
  isGlobalNotificationDisabled,
  isGlobalNotificationMutationCurrent,
  isWeeklyNotificationMutationCurrent,
  isWeeklyReminderId,
  loadWeeklyPlan,
  loadWeeklyPlanBodies,
  markManagedNotificationStorageWritten,
  MIN_HEALTHY_DEFERRED_HORIZON_WEEKS,
  performNativeCancel,
  performNativeSchedule,
  persistWeeklyCapacityState,
  planWeeklyNotifications,
  reconcileNativeNotifications,
  type ReminderDay,
  type WeeklyPlanCapacityStatus,
} from './weekly-reminder-plan';

export { ADAPTIVE_REMINDER_SETTINGS_KEY, ADAPTIVE_SNAPSHOT_CACHE_KEY };
import { getMemorizationService } from './memorization-service-factory';

export interface ReminderScheduleConfig {
  enabled: boolean;
  frequency: number;
  time: string; // "HH:MM"
}

export interface ScheduledReminderInfo {
  id: number;
  time: string;
}

export interface AdaptiveReminderSettings extends ReminderScheduleConfig {
  adaptiveSpacing: boolean;
  quietHoursGuard: boolean;
  cadence?: ReminderCadence;
}

export type ReminderDeliveryCapability =
  | 'native-local-push'
  | 'web-in-session'
  | 'web-permission-needed'
  | 'web-unsupported'
  | 'demo';

export const APPEARANCE_SETTINGS_KEY = 'versyflow:appearance:settings';

export const DEFAULT_ADAPTIVE_SETTINGS: AdaptiveReminderSettings = {
  enabled: false,
  frequency: 1,
  time: '09:00',
  adaptiveSpacing: true,
  quietHoursGuard: true,
  cadence: 'adaptive',
};

/** Safe 32-bit signed timer ceiling (~24.8 days) so multi-day in-session timers never overflow. */
const MAX_WEB_TIMEOUT_MS = 2_147_483_647;
/** Grace window when a tab resumes from short device sleep right after a scheduled slot. */
const WEB_WAKE_GRACE_MS = 15 * 60_000;

let demoPermissionsGranted = false;
let activeWebTimer: ReturnType<typeof setTimeout> | null = null;
let pendingWebNotifications: PlannedLocalNotification[] = [];
const firedWebNotificationKeys = new Set<string>();
let webVisibilityListenerAttached = false;

function isIsolatedDemo(): boolean {
  try {
    const state = getStorageIsolationState();
    if (state.installed && state.scopeActive) return true;
  } catch {
    // Module de mode partiellement mocké dans certains tests unitaires.
  }
  return isMockMode();
}

function normalizeFrequency(value: unknown): 1 | 2 | 3 {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value >= 3) return 3;
    if (value === 2) return 2;
  }
  return 1;
}

function normalizeTimeString(value: unknown, fallback = DEFAULT_ADAPTIVE_SETTINGS.time): string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    ? value
    : fallback;
}

/**
 * Resolve reminder settings from the single canonical consent source
 * (`versyflow:appearance:settings` / `useAppearanceStore`), never opting a
 * learner in unless `reminderEnabled` was explicitly set to `true`.
 */
export function loadAdaptiveReminderSettings(): AdaptiveReminderSettings {
  let enabled = false;
  const storeState = useAppearanceStore.getState();
  let frequency: number = normalizeFrequency(storeState.reminderFrequency);
  let time = normalizeTimeString(storeState.reminderTime);

  try {
    const rawAppearance = localStorage.getItem(APPEARANCE_SETTINGS_KEY);
    if (rawAppearance !== null) {
      const parsedAppearance = JSON.parse(rawAppearance) as Record<string, unknown> | null;
      if (parsedAppearance && typeof parsedAppearance === 'object') {
        if (typeof parsedAppearance.reminderEnabled === 'boolean') {
          enabled = parsedAppearance.reminderEnabled;
        } else {
          enabled = Boolean(storeState.reminderEnabled);
        }
        if (typeof parsedAppearance.reminderFrequency === 'number') {
          frequency = normalizeFrequency(parsedAppearance.reminderFrequency);
        }
        if (typeof parsedAppearance.reminderTime === 'string') {
          time = normalizeTimeString(parsedAppearance.reminderTime, time);
        }
      }
    }
  } catch {
    enabled = false;
  }

  let adaptiveSpacing = DEFAULT_ADAPTIVE_SETTINGS.adaptiveSpacing;
  let quietHoursGuard = DEFAULT_ADAPTIVE_SETTINGS.quietHoursGuard;
  let cadence: ReminderCadence = DEFAULT_ADAPTIVE_SETTINGS.cadence ?? 'adaptive';
  try {
    const rawAdaptive = JSON.parse(
      localStorage.getItem(ADAPTIVE_REMINDER_SETTINGS_KEY) ?? 'null',
    ) as Record<string, unknown> | null;
    if (rawAdaptive && typeof rawAdaptive === 'object') {
      adaptiveSpacing = rawAdaptive.adaptiveSpacing !== false;
      quietHoursGuard = rawAdaptive.quietHoursGuard !== false;
      if (
        rawAdaptive.cadence === 'adaptive' ||
        rawAdaptive.cadence === 'weekly' ||
        rawAdaptive.cadence === 'daily'
      ) {
        cadence = rawAdaptive.cadence;
      }
    }
  } catch {
    /* ignore malformed auxiliary options */
  }

  return {
    enabled,
    frequency,
    time,
    adaptiveSpacing,
    quietHoursGuard,
    cadence,
  };
}

/**
 * Persist reminder settings back to the canonical `useAppearanceStore`
 * (`versyflow:appearance:settings`) plus adaptive engine options so consent
 * never diverges across screens or background hooks.
 */
export function saveAdaptiveReminderSettings(settings: AdaptiveReminderSettings): void {
  const normalizedFreq = normalizeFrequency(settings.frequency);
  const normalizedTime = normalizeTimeString(settings.time);
  const normalizedEnabled = Boolean(settings.enabled);
  const normalizedCadence: ReminderCadence =
    settings.cadence === 'weekly' || settings.cadence === 'daily'
      ? settings.cadence
      : 'adaptive';

  if (!normalizedEnabled) {
    clearWebTimer();
    beginGlobalDisableMutation();
  }

  useAppearanceStore.setState({
    reminderEnabled: normalizedEnabled,
    reminderFrequency: normalizedFreq,
    reminderTime: normalizedTime,
  });
  void appearanceStorePersist.save();

  try {
    localStorage.setItem(
      ADAPTIVE_REMINDER_SETTINGS_KEY,
      JSON.stringify({
        adaptiveSpacing: settings.adaptiveSpacing !== false,
        quietHoursGuard: settings.quietHoursGuard !== false,
        cadence: normalizedCadence,
      }),
    );
    markManagedNotificationStorageWritten();
  } catch {
    /* ignore quota errors */
  }
}

useAppearanceStore.subscribe((state, prevState) => {
  if (prevState.reminderEnabled && !state.reminderEnabled) {
    clearWebTimer();
    beginGlobalDisableMutation();
  }
});

function webNotificationKey(item: PlannedLocalNotification): string {
  return `${item.id}:${item.at.getTime()}`;
}

function onWebVisibilityChange(): void {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    scheduleNextWebNotification();
  }
}

function detachWebVisibilityListener(): void {
  if (webVisibilityListenerAttached && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onWebVisibilityChange);
    webVisibilityListenerAttached = false;
  }
}

function clearWebTimer(): void {
  if (activeWebTimer !== null) {
    clearTimeout(activeWebTimer);
    activeWebTimer = null;
  }
  pendingWebNotifications = [];
  detachWebVisibilityListener();
}

function deliverWebNotification(item: PlannedLocalNotification): void {
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
      new window.Notification(item.title, {
        body: item.body,
        tag: `versyflow-adaptive-${item.id}`,
      });
    }
  } catch {
    /* ignore browser constructor restrictions */
  }
}

function scheduleNextWebNotification(): void {
  if (activeWebTimer !== null) {
    clearTimeout(activeWebTimer);
    activeWebTimer = null;
  }

  if (
    pendingWebNotifications.length === 0 ||
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    window.Notification.permission !== 'granted'
  ) {
    return;
  }

  const now = Date.now();
  while (pendingWebNotifications.length > 0) {
    const candidate = pendingWebNotifications[0];
    const key = webNotificationKey(candidate);
    if (firedWebNotificationKeys.has(key)) {
      pendingWebNotifications.shift();
      continue;
    }

    const deltaMs = candidate.at.getTime() - now;
    if (deltaMs <= 0) {
      pendingWebNotifications.shift();
      firedWebNotificationKeys.add(key);
      if (Math.abs(deltaMs) <= WEB_WAKE_GRACE_MS) {
        deliverWebNotification(candidate);
      }
      continue;
    }

    const timeoutHopMs = Math.min(deltaMs, MAX_WEB_TIMEOUT_MS);
    activeWebTimer = setTimeout(() => {
      activeWebTimer = null;
      const remaining = candidate.at.getTime() - Date.now();
      if (remaining > 250) {
        scheduleNextWebNotification();
        return;
      }
      firedWebNotificationKeys.add(key);
      if (pendingWebNotifications[0] === candidate) {
        pendingWebNotifications.shift();
      }
      deliverWebNotification(candidate);
      scheduleNextWebNotification();
    }, timeoutHopMs);
    return;
  }
}

function armWebSessionNotifications(planned: PlannedLocalNotification[]): void {
  clearWebTimer();
  if (planned.length === 0 || typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }
  if (window.Notification.permission !== 'granted') {
    return;
  }

  pendingWebNotifications = [...planned].sort((a, b) => a.at.getTime() - b.at.getTime());
  if (typeof document !== 'undefined' && !webVisibilityListenerAttached) {
    document.addEventListener('visibilitychange', onWebVisibilityChange);
    webVisibilityListenerAttached = true;
  }
  scheduleNextWebNotification();
}

export class NotificationService {
  private permissionsChecked = false;
  private permissionsGranted = false;

  /**
   * Report the true reminder delivery capability of the current runtime so UI
   * surfaces never promise background push on plain Web browsers.
   */
  getDeliveryCapability(): ReminderDeliveryCapability {
    if (isIsolatedDemo()) return 'demo';
    if (isNativePlatform()) return 'native-local-push';
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'web-unsupported';
    }
    return window.Notification.permission === 'granted'
      ? 'web-in-session'
      : 'web-permission-needed';
  }

  /**
   * Check whether notification permissions are currently granted (read-only).
   */
  async checkPermission(): Promise<boolean> {
    if (!isNativePlatform()) {
      if (typeof window !== 'undefined' && 'Notification' in window && !isIsolatedDemo()) {
        return window.Notification.permission === 'granted';
      }
      return false;
    }
    if (isIsolatedDemo()) return demoPermissionsGranted;

    try {
      const { LocalNotifications } = await importLocalNotifications();
      const status = await LocalNotifications.checkPermissions();
      this.permissionsGranted = status.display === 'granted';
      this.permissionsChecked = status.display !== 'prompt';
      return this.permissionsGranted;
    } catch {
      return false;
    }
  }

  /**
   * Ensure notification permissions are granted.
   */
  async ensurePermissions(forceRequest = false): Promise<boolean> {
    if (!isNativePlatform()) {
      if (typeof window !== 'undefined' && 'Notification' in window && !isIsolatedDemo()) {
        if (window.Notification.permission === 'granted') return true;
        if (forceRequest && window.Notification.permission !== 'denied') {
          const res = await window.Notification.requestPermission();
          return res === 'granted';
        }
      }
      return false;
    }
    if (isIsolatedDemo()) {
      if (forceRequest) demoPermissionsGranted = true;
      return demoPermissionsGranted;
    }
    if (this.permissionsChecked && !forceRequest) return this.permissionsGranted;

    try {
      const { LocalNotifications } = await importLocalNotifications();
      let status = await LocalNotifications.checkPermissions();

      if (status.display === 'prompt' || forceRequest) {
        status = await LocalNotifications.requestPermissions();
      }

      this.permissionsGranted = status.display === 'granted';
      this.permissionsChecked = status.display !== 'prompt';
      return this.permissionsGranted;
    } catch {
      this.permissionsChecked = true;
      this.permissionsGranted = false;
      return false;
    }
  }

  /**
   * Legacy daily reminders (`IDs 1..3`) — preserved for backward compatibility
   * while cancelling adaptive IDs (`201..299`) so the two schedules never coexist.
   */
  async scheduleDailyReminders(
    config: ReminderScheduleConfig,
    reminderBody: string = 'Temps de révision !',
  ): Promise<ScheduledReminderInfo[]> {
    if (!config.enabled) {
      clearWebTimer();
      const { globalEpoch: myDisableEpoch } = beginGlobalDisableMutation();
      if (!isNativePlatform() || isIsolatedDemo()) {
        return [];
      }
      try {
        const { LocalNotifications } = await importLocalNotifications();
        if (!isGlobalNotificationMutationCurrent(myDisableEpoch)) {
          return [];
        }
        await this.cancelAllVersyFlowReminderIds(LocalNotifications, myDisableEpoch);
      } catch {
        /* ignore */
      }
      return [];
    }

    if (!isNativePlatform()) {
      return [];
    }

    if (isIsolatedDemo()) {
      const results: ScheduledReminderInfo[] = [];
      for (let i = 0; i < config.frequency; i++) {
        results.push({ id: i + 1, time: this.offsetTime(config.time, i, config.frequency) });
      }
      return results;
    }

    const { globalEpoch: myGlobalEpoch } = beginGlobalEnableMutation({
      preserveWeekly: true,
    });
    const canContinue = () =>
      isGlobalNotificationMutationCurrent(myGlobalEpoch) &&
      !isGlobalNotificationDisabled();

    try {
      const { LocalNotifications } = await importLocalNotifications();
      if (!canContinue()) {
        return [];
      }
      await this.cancelDailyAndAdaptiveReminderIds(LocalNotifications, myGlobalEpoch);
      if (!canContinue()) {
        await reconcileNativeNotifications();
        return [];
      }

      const granted = await this.ensurePermissions();
      if (!granted || !canContinue()) {
        if (!canContinue()) {
          await reconcileNativeNotifications();
        }
        return [];
      }

      const allRequestedDaily: Array<{
        id: number;
        title: string;
        body: string;
        schedule: { on: { hour: number; minute: number }; repeats: boolean };
      }> = [];
      for (let i = 0; i < config.frequency; i++) {
        const timeStr = this.offsetTime(config.time, i, config.frequency);
        const [hourStr, minStr] = timeStr.split(':');
        const hour = parseInt(hourStr, 10);
        const minute = parseInt(minStr, 10);
        allRequestedDaily.push({
          id: i + 1,
          title: 'VersyFlow',
          body: reminderBody,
          schedule: { on: { hour, minute }, repeats: true },
        });
      }
      commitPrimaryNotificationsTarget({
        kind: 'daily',
        epoch: myGlobalEpoch,
        notifications: allRequestedDaily,
      });

      const seqBeforePending = getCompletedNativeWriteSeq();
      const afterCancelPending = await LocalNotifications.getPending();
      if (!canContinue()) {
        return [];
      }
      const availableDailySlots = Math.max(
        0,
        IOS_PENDING_NOTIFICATION_CAP - afterCancelPending.notifications.length,
      );
      if (availableDailySlots === 0) {
        return [];
      }

      const countToSchedule = Math.min(config.frequency, availableDailySlots);
      const notificationsToSchedule = allRequestedDaily.slice(0, countToSchedule);
      const results: ScheduledReminderInfo[] = [];
      for (let i = 0; i < countToSchedule; i++) {
        results.push({ id: i + 1, time: this.offsetTime(config.time, i, config.frequency) });
      }

      await performNativeSchedule(LocalNotifications, notificationsToSchedule);
      if (!canContinue()) {
        await reconcileNativeNotifications();
        return [];
      }
      if (getCompletedNativeWriteSeq() !== seqBeforePending + 1) {
        await reconcileNativeNotifications();
      }
      return results;
    } catch {
      return [];
    }
  }

  /**
   * Compute and schedule intelligent, FSRS-aware, spaced non-guilt reminders
   * (`IDs 201..225`), migrating/cancelling any legacy daily (`IDs 1..3`) on
   * native devices and chaining in-session Web timers when consented.
   */
  async syncIntelligentSchedule(options?: {
    settings?: Partial<AdaptiveReminderSettings>;
    locale?: string | null;
    now?: Date | number;
  }): Promise<AccompanimentSnapshot> {
    const currentSettings = loadAdaptiveReminderSettings();
    const mergedSettings: AdaptiveReminderSettings = {
      ...currentSettings,
      ...(options?.settings ?? {}),
    };
    if (options?.settings) {
      saveAdaptiveReminderSettings(mergedSettings);
    }

    const nowDate =
      options?.now instanceof Date
        ? new Date(options.now.getTime())
        : typeof options?.now === 'number'
          ? new Date(options.now)
          : new Date();

    const mutationHandle = mergedSettings.enabled
      ? beginGlobalEnableMutation()
      : (() => {
          clearWebTimer();
          return beginGlobalDisableMutation(nowDate);
        })();
    const myGlobalEpoch = mutationHandle.globalEpoch;
    const myWeeklyEpoch = mutationHandle.weeklyEpoch;
    const canContinueGlobal = () =>
      isGlobalNotificationMutationCurrent(myGlobalEpoch) &&
      !isGlobalNotificationDisabled();
    const canContinueWeekly = () =>
      canContinueGlobal() &&
      isWeeklyNotificationMutationCurrent(myWeeklyEpoch);

    const weeklyPlan = loadWeeklyPlan();
    const memService = getMemorizationService();
    const [records, reviewLogs] = await Promise.all([
      memService.getAllMemorized().catch(() => []),
      memService.getAllReviewLogs().catch(() => []),
    ]);

    let previousAnchorMs: number | null = null;
    try {
      const rawCache = localStorage.getItem(ADAPTIVE_SNAPSHOT_CACHE_KEY);
      if (rawCache) {
        const parsedCache = JSON.parse(rawCache) as { scheduleAnchorMs?: unknown };
        if (typeof parsedCache.scheduleAnchorMs === 'number' && Number.isFinite(parsedCache.scheduleAnchorMs)) {
          previousAnchorMs = parsedCache.scheduleAnchorMs;
        }
      }
    } catch {
      /* ignore cache parse errors */
    }

    const normalizedFreq = normalizeFrequency(mergedSettings.frequency);

    const snapshot = evaluateAdaptiveAccompaniment({
      enabled: mergedSettings.enabled,
      preferredTime: mergedSettings.time,
      frequency: normalizedFreq,
      cadence: mergedSettings.cadence,
      adaptiveSpacing: mergedSettings.adaptiveSpacing,
      quietHoursGuard: mergedSettings.quietHoursGuard,
      weeklyPlan,
      records,
      reviewLogs,
      scheduleAnchorMs: previousAnchorMs,
      now: nowDate,
      locale: options?.locale,
    });

    const persistSnapshotCache = () => {
      if (!isGlobalNotificationMutationCurrent(myGlobalEpoch)) {
        return;
      }
      try {
        localStorage.setItem(
          ADAPTIVE_SNAPSHOT_CACHE_KEY,
          JSON.stringify({
            stage: snapshot.stage,
            stageBadge: snapshot.stageBadge,
            headline: snapshot.headline,
            body: snapshot.body,
            reassurance: snapshot.reassurance,
            completedToday: snapshot.completedToday,
            daysSinceLastPractice: snapshot.daysSinceLastPractice,
            dueCount: snapshot.dueCount,
            fragileCount: snapshot.fragileCount,
            recommendedSessionSize: snapshot.recommendedSessionSize,
            estimatedMinutes: snapshot.estimatedMinutes,
            focusReference: snapshot.focusReference,
            nextReminderAt: snapshot.nextReminderAt ? snapshot.nextReminderAt.toISOString() : null,
            spacedHorizonDays: snapshot.spacedHorizonDays,
            scheduleAnchorMs: snapshot.scheduleAnchorMs,
            capacityDiagnostics: snapshot.capacityDiagnostics,
            deliveryCapability: this.getDeliveryCapability(),
            updatedAt: nowDate.getTime(),
          }),
        );
        markManagedNotificationStorageWritten();
      } catch {
        /* ignore storage errors */
      }
    };

    if (!mergedSettings.enabled) {
      persistSnapshotCache();
      if (isIsolatedDemo() || !isNativePlatform()) {
        clearWebTimer();
        return snapshot;
      }
      try {
        const { LocalNotifications } = await importLocalNotifications();
        if (!isGlobalNotificationMutationCurrent(myGlobalEpoch)) {
          return snapshot;
        }
        await this.cancelAllVersyFlowReminderIds(LocalNotifications, myGlobalEpoch);
      } catch {
        /* ignore native plugin errors */
      }
      return snapshot;
    }

    if (!canContinueGlobal()) {
      return snapshot;
    }
    persistSnapshotCache();

    if (isIsolatedDemo()) {
      clearWebTimer();
      return snapshot;
    }

    if (!isNativePlatform()) {
      if (canContinueGlobal() && snapshot.plannedNotifications.length > 0) {
        armWebSessionNotifications(snapshot.plannedNotifications);
      } else {
        clearWebTimer();
      }
      return snapshot;
    }

    // Native Capacitor scheduling (`IDs 201..225` + coordinated weekly `101..117`):
    // - When globally disabled (`!mergedSettings.enabled`), cancel ALL VersyFlow reminder IDs
    //   (`1..3`, `101..107`, `111..117`, and `201..299`) so weekly alarms never survive opt-out.
    // - When enabled, coordinate weekly reminders (`101..117`) with `completedToday` and
    //   `quietHoursGuard` so practicing before a scheduled weekly slot silences today's
    //   repeating alarm (deferring it to `+7 days`) and enforces humane waking hours.
    try {
      const { LocalNotifications } = await importLocalNotifications();
      if (!canContinueGlobal()) {
        return snapshot;
      }

      const latestWeeklyPlan = loadWeeklyPlan();
      const includeWeeklyAtPending = canContinueWeekly();
      const hasSavedWeeklyPlan =
        includeWeeklyAtPending &&
        (latestWeeklyPlan.review.enabled || latestWeeklyPlan.memorization.enabled);
      const todayWeekday = (nowDate.getDay() + 1) as ReminderDay;
      const todayWeeklyReviewId = 100 + todayWeekday;
      const todayWeeklyMemId = 110 + todayWeekday;

      const seqBeforePending = getCompletedNativeWriteSeq();
      const pending = await LocalNotifications.getPending();
      if (!canContinueGlobal()) {
        return snapshot;
      }
      const includeWeeklyAfterPending = canContinueWeekly();
      const effectiveHasSavedWeeklyPlan =
        hasSavedWeeklyPlan && includeWeeklyAfterPending;
      const unmanagedDeferredSpecs: Array<{
        primaryId: number;
        kindIndex: 0 | 1;
        hour: number;
        minute: number;
        body: string;
      }> = [];
      const fallbackBodies = loadWeeklyPlanBodies(options?.locale);
      const quietGuard = mergedSettings.quietHoursGuard !== false;
      const unmanagedWeeklyTotal =
        includeWeeklyAfterPending && !effectiveHasSavedWeeklyPlan
          ? pending.notifications.filter(
              (n) => (n.id >= 101 && n.id <= 107) || (n.id >= 111 && n.id <= 117),
            ).length
          : 0;

      const toCancel = pending.notifications
        .filter((notification) => {
          const { id } = notification;
          if ((id >= 1 && id <= 3) || (id >= 201 && id <= 299)) {
            return true;
          }
          if (!includeWeeklyAfterPending) {
            return false;
          }
          if (effectiveHasSavedWeeklyPlan && isWeeklyReminderId(id)) {
            return true;
          }
          if (
            !effectiveHasSavedWeeklyPlan &&
            snapshot.completedToday &&
            (id === todayWeeklyReviewId || id === todayWeeklyMemId)
          ) {
            const onHour = notification.schedule?.on?.hour;
            const onMinute = notification.schedule?.on?.minute;
            const kindIndex: 0 | 1 = id === todayWeeklyMemId ? 1 : 0;
            const rawHour =
              typeof onHour === 'number' ? onHour : kindIndex === 0 ? 9 : 19;
            const rawMinute = typeof onMinute === 'number' ? onMinute : 0;
            const { hour, minute } = clampWeeklyReminderTime(
              rawHour,
              rawMinute,
              quietGuard,
            );
            const todaySlotEnd = new Date(nowDate);
            todaySlotEnd.setHours(hour, minute, 59, 999);
            if (nowDate.getTime() <= todaySlotEnd.getTime()) {
              unmanagedDeferredSpecs.push({
                primaryId: id,
                kindIndex,
                hour,
                minute,
                body:
                  notification.body ||
                  (kindIndex === 0
                    ? fallbackBodies.review
                    : fallbackBodies.memorization),
              });
              return true;
            }
            return false;
          }
          return false;
        })
        .map(({ id }) => ({ id }));

      let ownWrites = 0;
      if (toCancel.length > 0) {
        await performNativeCancel(LocalNotifications, toCancel);
        ownWrites += 1;
        if (!canContinueGlobal()) {
          await reconcileNativeNotifications();
          return snapshot;
        }
      }

      const adaptiveNotifications = snapshot.plannedNotifications.map((item) => ({
        id: item.id,
        title: item.title,
        body: item.body,
        schedule: { at: item.at },
      }));

      const cancelledIds = new Set(toCancel.map((c) => c.id));
      const survivingPending = pending.notifications.filter(
        (n) => !cancelledIds.has(n.id),
      );
      const survivingNonWeeklyCount = survivingPending.filter(
        (n) => !isWeeklyReminderId(n.id),
      ).length;
      const maxAllowedToSchedule = Math.max(
        0,
        IOS_PENDING_NOTIFICATION_CAP - survivingPending.length,
      );

      const includeWeeklyBeforePlan = includeWeeklyAfterPending && canContinueWeekly();
      const requestedWeeklySlots = includeWeeklyBeforePlan
        ? effectiveHasSavedWeeklyPlan
          ? countActiveWeeklySlots(latestWeeklyPlan)
          : unmanagedDeferredSpecs.length
        : 0;
      const keptAdaptive =
        maxAllowedToSchedule >= adaptiveNotifications.length + requestedWeeklySlots
          ? adaptiveNotifications
          : adaptiveNotifications.slice(
              0,
              Math.max(0, maxAllowedToSchedule - requestedWeeklySlots),
            );
      const reservedForWeeklyBudget =
        survivingNonWeeklyCount + keptAdaptive.length;

      const sortedUnmanagedSpecs = includeWeeklyBeforePlan
        ? [...unmanagedDeferredSpecs].sort(
            (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute),
          )
        : [];
      const unmanagedHorizons = includeWeeklyBeforePlan
        ? allocateDeferredWeeklyHorizons({
            perpetualWeeklySlots: Math.max(
              0,
              unmanagedWeeklyTotal - sortedUnmanagedSpecs.length,
            ),
            deferredTodaySlots: sortedUnmanagedSpecs.length,
            reservedNotifications: reservedForWeeklyBudget,
          })
        : [];
      const unmanagedDeferredToSchedule = sortedUnmanagedSpecs.flatMap(
        (spec, idx) =>
          buildDeferredWeeklyOccurrences({
            ...spec,
            day: todayWeekday,
            nowDate,
            horizonWeeks: unmanagedHorizons[idx] ?? 0,
          }),
      );

      const weeklyPlanned =
        includeWeeklyBeforePlan && effectiveHasSavedWeeklyPlan
          ? planWeeklyNotifications(latestWeeklyPlan, fallbackBodies, {
              quietHoursGuard: quietGuard,
              completedToday: snapshot.completedToday,
              now: nowDate,
              reservedNotifications: reservedForWeeklyBudget,
            })
          : null;

      const coordinatedWeeklyNotifications = includeWeeklyBeforePlan
        ? weeklyPlanned
          ? weeklyPlanned.notifications
          : unmanagedDeferredToSchedule
        : [];

      const scheduledWeeklySlots = weeklyPlanned
        ? weeklyPlanned.capacity.scheduledSlots
        : unmanagedHorizons.filter((w) => w > 0).length;
      const minDeferredHorizonWeeks = weeklyPlanned
        ? weeklyPlanned.capacity.minDeferredHorizonWeeks
        : unmanagedHorizons.length > 0
          ? Math.min(...unmanagedHorizons)
          : null;

      let diagStatus: WeeklyPlanCapacityStatus = 'ok';
      const totalRequested = adaptiveNotifications.length + requestedWeeklySlots;
      const totalScheduledSlots = keptAdaptive.length + scheduledWeeklySlots;
      if (totalRequested > 0 && totalScheduledSlots === 0) {
        diagStatus = 'unscheduled';
      } else if (
        scheduledWeeklySlots < requestedWeeklySlots ||
        keptAdaptive.length < adaptiveNotifications.length
      ) {
        diagStatus = 'partial';
      } else if (
        minDeferredHorizonWeeks !== null &&
        minDeferredHorizonWeeks < MIN_HEALTHY_DEFERRED_HORIZON_WEEKS
      ) {
        diagStatus = 'horizon-reduced';
      }

      snapshot.capacityDiagnostics = {
        degraded: diagStatus !== 'ok',
        status: diagStatus,
        scheduledAdaptiveCount: keptAdaptive.length,
        requestedAdaptiveCount: adaptiveNotifications.length,
        scheduledWeeklySlots,
        requestedWeeklySlots,
        minDeferredHorizonWeeks,
      };
      persistSnapshotCache();

      const granted = await this.checkPermission();
      if (!granted || !canContinueGlobal()) {
        if (!canContinueGlobal()) {
          await reconcileNativeNotifications();
        }
        return snapshot;
      }

      commitPrimaryNotificationsTarget({
        kind: 'adaptive',
        epoch: myGlobalEpoch,
        nowDate,
        notifications: adaptiveNotifications.map((n) => ({
          ...n,
          schedule: n.schedule as unknown as Record<string, unknown>,
        })),
        recompute: async (liveNow: Date) => {
          const liveSettings = loadAdaptiveReminderSettings();
          const liveWeeklyPlan = loadWeeklyPlan();
          const [liveRecords, liveLogs] = await Promise.all([
            memService.getAllMemorized().catch(() => []),
            memService.getAllReviewLogs().catch(() => []),
          ]);
          let liveAnchorMs: number | null = previousAnchorMs;
          try {
            const rawCache = localStorage.getItem(ADAPTIVE_SNAPSHOT_CACHE_KEY);
            if (rawCache) {
              const parsed = JSON.parse(rawCache) as {
                scheduleAnchorMs?: unknown;
              };
              if (
                typeof parsed.scheduleAnchorMs === 'number' &&
                Number.isFinite(parsed.scheduleAnchorMs)
              ) {
                liveAnchorMs = parsed.scheduleAnchorMs;
              }
            }
          } catch {
            /* ignore cache parse errors */
          }
          const liveSnapshot = evaluateAdaptiveAccompaniment({
            enabled: liveSettings.enabled,
            preferredTime: liveSettings.time,
            frequency: normalizeFrequency(liveSettings.frequency),
            cadence: liveSettings.cadence,
            adaptiveSpacing: liveSettings.adaptiveSpacing,
            quietHoursGuard: liveSettings.quietHoursGuard,
            weeklyPlan: liveWeeklyPlan,
            records: liveRecords,
            reviewLogs: liveLogs,
            scheduleAnchorMs: liveAnchorMs,
            now: liveNow,
            locale: options?.locale,
          });
          return liveSnapshot.plannedNotifications.map((item) => ({
            id: item.id,
            title: item.title,
            body: item.body,
            schedule: { at: item.at } as unknown as Record<string, unknown>,
          }));
        },
      });

      const includeWeeklyAtSchedule = includeWeeklyBeforePlan && canContinueWeekly();
      if (includeWeeklyAtSchedule && effectiveHasSavedWeeklyPlan) {
        commitWeeklyEnabledTarget({
          epoch: myWeeklyEpoch,
          plan: latestWeeklyPlan,
          bodies: fallbackBodies,
          quietHoursGuard: quietGuard,
          completedToday: snapshot.completedToday,
          nowDate,
        });
      }

      const allToSchedule = (
        includeWeeklyAtSchedule
          ? [...keptAdaptive, ...coordinatedWeeklyNotifications]
          : keptAdaptive
      ).slice(0, maxAllowedToSchedule);

      if (allToSchedule.length > 0) {
        await performNativeSchedule(
          LocalNotifications,
          allToSchedule.map((n) => ({
            ...n,
            schedule: n.schedule as unknown as Record<string, unknown>,
          })),
        );
        ownWrites += 1;
        if (!canContinueGlobal() || (includeWeeklyAtSchedule && !canContinueWeekly())) {
          await reconcileNativeNotifications();
          return snapshot;
        }
      }

      if (
        includeWeeklyAtSchedule &&
        canContinueWeekly() &&
        effectiveHasSavedWeeklyPlan &&
        weeklyPlanned
      ) {
        persistWeeklyCapacityState({
          globallyEnabled: true,
          capacity: weeklyPlanned.capacity,
          nowDate,
        });
        armDeferredWeeklyReconvergence({
          plan: latestWeeklyPlan,
          quietHoursGuard: quietGuard,
          completedToday: snapshot.completedToday,
          nowDate,
        });
      }

      if (
        canContinueGlobal() &&
        getCompletedNativeWriteSeq() !== seqBeforePending + ownWrites
      ) {
        await reconcileNativeNotifications();
      }
    } catch {
      /* ignore native plugin errors */
    }

    return snapshot;
  }

  /**
   * Trigger a gentle preview notification so the learner can verify local push
   * delivery and feel the warm accompaniment tone immediately.
   */
  async sendGentleTestNotification(locale?: string | null): Promise<{
    deliveredChannel: 'native' | 'web' | 'in-app';
    title: string;
    body: string;
    stageBadge: string;
  }> {
    const snapshot = await this.syncIntelligentSchedule({ locale });
    const myTestEpoch = getGlobalNotificationMutationEpoch();
    const canContinueTest = () => isGlobalNotificationMutationCurrent(myTestEpoch);
    const title =
      snapshot.plannedNotifications[0]?.title ??
      (locale?.startsWith('en') ? 'VersyFlow · Gentle companion' : 'VersyFlow · Rappel bienveillant');
    const body = snapshot.body;

    if (isIsolatedDemo()) {
      return { deliveredChannel: 'in-app', title, body, stageBadge: snapshot.stageBadge };
    }

    if (isNativePlatform()) {
      try {
        const granted = await this.ensurePermissions(true);
        if (granted && canContinueTest()) {
          const { LocalNotifications } = await importLocalNotifications();
          if (!canContinueTest()) {
            return { deliveredChannel: 'in-app', title, body, stageBadge: snapshot.stageBadge };
          }
          const pending = await LocalNotifications.getPending();
          if (!canContinueTest()) {
            return { deliveredChannel: 'in-app', title, body, stageBadge: snapshot.stageBadge };
          }
          const nonPreviewCount = pending.notifications.filter((n) => n.id !== 299).length;
          if (nonPreviewCount < IOS_PENDING_NOTIFICATION_CAP) {
            await performNativeSchedule(LocalNotifications, [
              {
                id: 299,
                title,
                body,
                schedule: { at: new Date(Date.now() + 1500) },
              },
            ]);
            if (!canContinueTest()) {
              if (isGlobalNotificationDisabled()) {
                await performNativeCancel(LocalNotifications, [{ id: 299 }]).catch(
                  () => {},
                );
              }
              await reconcileNativeNotifications();
              return { deliveredChannel: 'in-app', title, body, stageBadge: snapshot.stageBadge };
            }
            return { deliveredChannel: 'native', title, body, stageBadge: snapshot.stageBadge };
          }
        }
      } catch {
        /* fall through to in-app */
      }
      return { deliveredChannel: 'in-app', title, body, stageBadge: snapshot.stageBadge };
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        if (window.Notification.permission !== 'granted' && window.Notification.permission !== 'denied') {
          await window.Notification.requestPermission();
        }
        if (canContinueTest() && window.Notification.permission === 'granted') {
          new window.Notification(title, { body, tag: 'versyflow-gentle-preview' });
          return { deliveredChannel: 'web', title, body, stageBadge: snapshot.stageBadge };
        }
      } catch {
        /* fall through to in-app */
      }
    }

    return { deliveredChannel: 'in-app', title, body, stageBadge: snapshot.stageBadge };
  }

  /**
   * Cancel ALL VersyFlow local notifications — daily (`1..3`), weekly (`101..107`, `111..117`),
   * and adaptive (`201..299`) — plus any active Web timers, while leaving non-VersyFlow IDs untouched.
   */
  async cancelAll(): Promise<void> {
    clearWebTimer();
    const { globalEpoch: myDisableEpoch } = beginGlobalDisableMutation();
    if (isIsolatedDemo()) {
      demoPermissionsGranted = false;
      return;
    }
    if (!isNativePlatform()) {
      return;
    }

    try {
      const { LocalNotifications } = await importLocalNotifications();
      if (isGlobalNotificationMutationCurrent(myDisableEpoch)) {
        await this.cancelAllVersyFlowReminderIds(LocalNotifications, myDisableEpoch);
      }
    } catch {
      // Ignore errors on cancel
    }
    this.permissionsChecked = false;
    this.permissionsGranted = false;
  }

  private async cancelDailyAndAdaptiveReminderIds(
    LocalNotifications: LocalNotificationsPlugin,
    expectedGlobalEpoch?: number,
  ): Promise<void> {
    const pending = await LocalNotifications.getPending();
    if (
      typeof expectedGlobalEpoch === 'number' &&
      !isGlobalNotificationMutationCurrent(expectedGlobalEpoch)
    ) {
      return;
    }
    const managed = pending.notifications
      .filter(
        (notification) =>
          (notification.id >= 1 && notification.id <= 3) ||
          (notification.id >= 201 && notification.id <= 299),
      )
      .map(({ id }) => ({ id }));
    if (managed.length > 0) {
      await performNativeCancel(LocalNotifications, managed);
      if (
        typeof expectedGlobalEpoch === 'number' &&
        !isGlobalNotificationMutationCurrent(expectedGlobalEpoch)
      ) {
        await reconcileNativeNotifications();
      }
    }
  }

  private async cancelAllVersyFlowReminderIds(
    LocalNotifications: LocalNotificationsPlugin,
    expectedGlobalEpoch?: number,
  ): Promise<void> {
    const seqBeforePending = getCompletedNativeWriteSeq();
    const pending = await LocalNotifications.getPending();
    if (
      typeof expectedGlobalEpoch === 'number' &&
      !isGlobalNotificationMutationCurrent(expectedGlobalEpoch)
    ) {
      return;
    }
    const managed = pending.notifications
      .filter(
        (notification) =>
          (notification.id >= 1 && notification.id <= 3) ||
          isWeeklyReminderId(notification.id) ||
          (notification.id >= 201 && notification.id <= 299),
      )
      .map(({ id }) => ({ id }));
    let ownWrites = 0;
    if (managed.length > 0) {
      await performNativeCancel(LocalNotifications, managed);
      ownWrites += 1;
      if (
        typeof expectedGlobalEpoch === 'number' &&
        !isGlobalNotificationMutationCurrent(expectedGlobalEpoch)
      ) {
        await reconcileNativeNotifications();
        return;
      }
    }
    if (
      typeof expectedGlobalEpoch === 'number' &&
      isGlobalNotificationMutationCurrent(expectedGlobalEpoch) &&
      getCompletedNativeWriteSeq() !== seqBeforePending + ownWrites
    ) {
      await reconcileNativeNotifications();
    }
  }

  /**
   * Legacy offset helper kept for `scheduleDailyReminders` contract parity.
   */
  private offsetTime(baseTime: string, index: number, total: number): string {
    const [h, m] = baseTime.split(':').map(Number);
    const totalMinutes = h * 60 + m;
    const stepMinutes = Math.floor(1440 / total) * index;
    const newTotal = (totalMinutes + stepMinutes) % 1440;
    const newH = Math.floor(newTotal / 60);
    const newM = newTotal % 60;
    return `${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`;
  }
}

export const notificationService = new NotificationService();

/**
 * Convenience hook called automatically after any completed learning/review attempt
 * so remaining same-day reminders are silenced and the spaced horizon resets cleanly
 * (without ever scheduling if the learner has not opted in).
 */
export function notifyPracticeCompleted(locale?: string | null): void {
  void notificationService.syncIntelligentSchedule({ locale }).catch(() => {});
}
