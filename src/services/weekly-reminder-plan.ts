import { isNativePlatform } from '@/lib/platform';
import { isMockMode } from '@/dev/mode';
import { getStorageIsolationState } from '@/dev/mock/storage-scope';
import type { Weekday } from '@capacitor/local-notifications';

export type ReminderDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type WeeklyReminderKind = 'review' | 'memorization';
export interface WeeklyReminder { enabled: boolean; time: string; days: ReminderDay[] }
export type WeeklyReminderPlan = Record<WeeklyReminderKind, WeeklyReminder>;
export const WEEKLY_PLAN_KEY = 'versyflow:weekly-reminder-plan';
export const DEFAULT_WEEKLY_PLAN: WeeklyReminderPlan = {
  review: { enabled: false, time: '09:00', days: [2, 3, 4, 5, 6] },
  memorization: { enabled: false, time: '19:00', days: [2, 3, 4, 5, 6] },
};

function validTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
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

export function isWeeklyReminderId(id: number): boolean {
  return (id >= 101 && id <= 107) || (id >= 111 && id <= 117);
}

/**
 * Cancel all scheduled weekly reminder notifications (`101..107`, `111..117`)
 * on native devices without touching Demo / isolated environments.
 */
export async function cancelWeeklyPlanNotifications(): Promise<void> {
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
}

/** Persist fictional plans in demo mode; never invoke the native plugin. */
export async function applyWeeklyPlan(
  plan: WeeklyReminderPlan,
  bodies: Record<WeeklyReminderKind, string>,
  options?: ApplyWeeklyPlanOptions,
): Promise<'native' | 'web' | 'demo'> {
  const normalized = normalizeWeeklyPlan(plan);
  const isolation = isolationState();
  // Démo isolée sur appareil (ou Web) : on enregistre localement comme sur le
  // Web, sans jamais atteindre le plugin de notifications.
  if (!isNativePlatform() || (isolation?.installed && isolation.scopeActive)) {
    localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(normalized));
    return 'web';
  }
  if (isMockMode()) {
    // Démo sans isolation installée : planning purement fictif.
    localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(normalized));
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
  if (ours.length) await LocalNotifications.cancel({ notifications: ours.map(({ id }) => ({ id })) });
  if (!globallyEnabled) {
    localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(normalized));
    return 'native';
  }
  const notifications = (['review', 'memorization'] as const).flatMap((kind, kindIndex) => {
    const item = normalized[kind];
    if (!item.enabled) return [];
    const [hour, minute] = item.time.split(':').map(Number);
    return item.days.map((day) => ({
      id: 100 + kindIndex * 10 + day,
      title: 'VersyFlow',
      body: bodies[kind],
      schedule: { on: { weekday: day as Weekday, hour, minute }, repeats: true },
    }));
  });
  if (notifications.length) await LocalNotifications.schedule({ notifications });
  localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(normalized));
  return 'native';
}
