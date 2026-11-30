/**
 * NotificationService — Local Push Notifications & Humane Adaptive Accompaniment
 *
 * Preserves legacy daily (`IDs 1..3`) and weekly (`IDs 101..117`) contracts while
 * powering intelligent, FSRS-aware, non-guilt spaced local push notifications
 * (`IDs 201..225`) across Capacitor native devices AND Web browsers (`Notification` API),
 * with strict Demo Mode isolation.
 */

import { isNativePlatform } from '@/lib/platform';
import { isMockMode } from '@/dev/mode';
import { getStorageIsolationState } from '@/dev/mock/storage-scope';
import {
  evaluateAdaptiveAccompaniment,
  type AccompanimentSnapshot,
  type PlannedLocalNotification,
} from '@/domains/notifications/adaptive-reminder-engine';
import { loadWeeklyPlan } from './weekly-reminder-plan';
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
}

export const ADAPTIVE_REMINDER_SETTINGS_KEY = 'versyflow:adaptive-reminder-settings';
export const ADAPTIVE_SNAPSHOT_CACHE_KEY = 'versyflow:adaptive-reminder-snapshot';

export const DEFAULT_ADAPTIVE_SETTINGS: AdaptiveReminderSettings = {
  enabled: true,
  frequency: 1,
  time: '09:00',
  adaptiveSpacing: true,
  quietHoursGuard: true,
};

let demoPermissionsGranted = false;
let activeWebTimer: ReturnType<typeof setTimeout> | null = null;

function isIsolatedDemo(): boolean {
  try {
    const state = getStorageIsolationState();
    if (state.installed && state.scopeActive) return true;
  } catch {
    // Module de mode partiellement mocké dans certains tests unitaires.
  }
  return isMockMode();
}

export function loadAdaptiveReminderSettings(): AdaptiveReminderSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(ADAPTIVE_REMINDER_SETTINGS_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_ADAPTIVE_SETTINGS };
    const freq = raw.frequency === 2 || raw.frequency === 3 ? raw.frequency : 1;
    const time =
      typeof raw.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time)
        ? raw.time
        : DEFAULT_ADAPTIVE_SETTINGS.time;
    return {
      enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_ADAPTIVE_SETTINGS.enabled,
      frequency: freq,
      time,
      adaptiveSpacing: raw.adaptiveSpacing !== false,
      quietHoursGuard: raw.quietHoursGuard !== false,
    };
  } catch {
    return { ...DEFAULT_ADAPTIVE_SETTINGS };
  }
}

export function saveAdaptiveReminderSettings(settings: AdaptiveReminderSettings): void {
  try {
    localStorage.setItem(ADAPTIVE_REMINDER_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore quota errors */
  }
}

function clearWebTimer(): void {
  if (activeWebTimer !== null) {
    clearTimeout(activeWebTimer);
    activeWebTimer = null;
  }
}

function armWebBrowserNotification(next: PlannedLocalNotification | undefined): void {
  clearWebTimer();
  if (!next || typeof window === 'undefined' || !('Notification' in window)) return;
  if (window.Notification.permission !== 'granted') return;

  const delayMs = next.at.getTime() - Date.now();
  // Arm in-session timer if within the next 12 hours
  if (delayMs > 0 && delayMs <= 12 * 3_600_000) {
    activeWebTimer = setTimeout(() => {
      activeWebTimer = null;
      try {
        if (window.Notification.permission === 'granted') {
          new window.Notification(next.title, {
            body: next.body,
            tag: `versyflow-adaptive-${next.id}`,
          });
        }
      } catch {
        /* ignore browser constructor restrictions */
      }
    }, delayMs);
  }
}

export class NotificationService {
  private permissionsChecked = false;
  private permissionsGranted = false;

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
      const { LocalNotifications } = await import('@capacitor/local-notifications');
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
      const { LocalNotifications } = await import('@capacitor/local-notifications');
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
   * Legacy daily reminders (`IDs 1..3`) — preserved for backward compatibility.
   */
  async scheduleDailyReminders(
    config: ReminderScheduleConfig,
    reminderBody: string = 'Temps de révision !',
  ): Promise<ScheduledReminderInfo[]> {
    if (!isNativePlatform()) {
      return [];
    }

    if (isIsolatedDemo()) {
      if (!config.enabled) return [];
      const results: ScheduledReminderInfo[] = [];
      for (let i = 0; i < config.frequency; i++) {
        results.push({ id: i + 1, time: this.offsetTime(config.time, i, config.frequency) });
      }
      return results;
    }

    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await this.cancelDailyIds(LocalNotifications);

      if (!config.enabled) {
        return [];
      }

      const granted = await this.ensurePermissions();
      if (!granted) {
        return [];
      }

      const results: ScheduledReminderInfo[] = [];
      const notificationsToSchedule: Array<{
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

        notificationsToSchedule.push({
          id: i + 1,
          title: 'VersyFlow',
          body: reminderBody,
          schedule: { on: { hour, minute }, repeats: true },
        });

        results.push({ id: i + 1, time: timeStr });
      }

      await LocalNotifications.schedule({ notifications: notificationsToSchedule });
      return results;
    } catch {
      return [];
    }
  }

  /**
   * Compute and schedule intelligent, FSRS-aware, spaced non-guilt reminders
   * (`IDs 201..225`) across Native Capacitor AND Web Browser notifications.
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

    const weeklyPlan = loadWeeklyPlan();
    const memService = getMemorizationService();
    const [records, reviewLogs] = await Promise.all([
      memService.getAllMemorized().catch(() => []),
      memService.getAllReviewLogs().catch(() => []),
    ]);

    const normalizedFreq: 1 | 2 | 3 =
      mergedSettings.frequency >= 3 ? 3 : mergedSettings.frequency === 2 ? 2 : 1;

    const snapshot = evaluateAdaptiveAccompaniment({
      enabled: mergedSettings.enabled,
      preferredTime: mergedSettings.time,
      frequency: normalizedFreq,
      weeklyPlan,
      records,
      reviewLogs,
      now: options?.now,
      locale: options?.locale,
    });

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
          updatedAt: Date.now(),
        }),
      );
    } catch {
      /* ignore storage errors */
    }

    if (isIsolatedDemo()) {
      clearWebTimer();
      return snapshot;
    }

    if (!isNativePlatform()) {
      if (mergedSettings.enabled) {
        armWebBrowserNotification(snapshot.plannedNotifications[0]);
      } else {
        clearWebTimer();
      }
      return snapshot;
    }

    // Native Capacitor scheduling (`IDs 201..225`)
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await this.cancelAdaptiveIds(LocalNotifications);

      if (!mergedSettings.enabled || snapshot.plannedNotifications.length === 0) {
        return snapshot;
      }

      const granted = await this.checkPermission();
      if (!granted) {
        return snapshot;
      }

      await LocalNotifications.schedule({
        notifications: snapshot.plannedNotifications.map((item) => ({
          id: item.id,
          title: item.title,
          body: item.body,
          schedule: { at: item.at },
        })),
      });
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
        if (granted) {
          const { LocalNotifications } = await import('@capacitor/local-notifications');
          await LocalNotifications.schedule({
            notifications: [
              {
                id: 299,
                title,
                body,
                schedule: { at: new Date(Date.now() + 1500) },
              },
            ],
          });
          return { deliveredChannel: 'native', title, body, stageBadge: snapshot.stageBadge };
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
        if (window.Notification.permission === 'granted') {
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
   * Cancel legacy daily scheduled notifications (IDs 1..3), leaving weekly reminders untouched.
   */
  async cancelAll(): Promise<void> {
    clearWebTimer();
    if (isIsolatedDemo()) {
      demoPermissionsGranted = false;
      return;
    }
    if (!isNativePlatform()) {
      return;
    }

    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await this.cancelDailyIds(LocalNotifications);
    } catch {
      // Ignore errors on cancel
    }
    this.permissionsChecked = false;
    this.permissionsGranted = false;
  }

  private async cancelDailyIds(
    LocalNotifications: (typeof import('@capacitor/local-notifications'))['LocalNotifications'],
  ): Promise<void> {
    const pending = await LocalNotifications.getPending();
    const daily = pending.notifications
      .filter((notification) => notification.id >= 1 && notification.id <= 3)
      .map(({ id }) => ({ id }));
    if (daily.length > 0) {
      await LocalNotifications.cancel({ notifications: daily });
    }
  }

  private async cancelAdaptiveIds(
    LocalNotifications: (typeof import('@capacitor/local-notifications'))['LocalNotifications'],
  ): Promise<void> {
    const pending = await LocalNotifications.getPending();
    const adaptive = pending.notifications
      .filter((notification) => notification.id >= 201 && notification.id <= 299)
      .map(({ id }) => ({ id }));
    if (adaptive.length > 0) {
      await LocalNotifications.cancel({ notifications: adaptive });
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
 * so remaining same-day reminders are silenced and the spaced horizon resets cleanly.
 */
export function notifyPracticeCompleted(locale?: string | null): void {
  void notificationService.syncIntelligentSchedule({ locale }).catch(() => {});
}
