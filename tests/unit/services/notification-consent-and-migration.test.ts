import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  native: false,
  mock: false,
  requestPermissions: vi.fn(async () => ({ display: 'granted' })),
  checkPermissions: vi.fn(async () => ({ display: 'granted' })),
  getPending: vi.fn(async () => ({
    notifications: [
      { id: 1 },
      { id: 2 },
      { id: 102 },
      { id: 201 },
      { id: 202 },
      { id: 999 },
    ],
  })),
  cancel: vi.fn(async (_opts?: { notifications: Array<{ id: number }> }) => undefined),
  schedule: vi.fn(async (_opts: { notifications: Array<{ id: number }> }) => ({
    notifications: [],
  })),
}));

vi.mock('@/dev/mode', () => ({ isMockMode: () => mocks.mock }));
vi.mock('@/lib/platform', () => ({ isNativePlatform: () => mocks.native }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: mocks }));

const nowAnchor = new Date(2026, 10, 29, 8, 0, 0);

vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({
    getAllMemorized: async () => [
      {
        id: 'joh:3:16:lsg',
        learnerProfileId: 'default',
        bookId: 'JOH',
        chapterNumber: 3,
        verseNumber: 16,
        translationId: 'lsg',
        bibleVerseReference: 'Jean 3:16',
        bibleVerseText: 'Car Dieu a tant aimé le monde',
        status: 'in-progress',
        fsrsState: {
          stability: 4,
          difficulty: 5,
          recallProbability: 0.78,
          lastInterval: 4,
          nextInterval: 4,
          elapsedDays: 5,
          repetitions: 2,
          requestedRetention: 0.9,
        },
        favorite: true,
        tags: [],
        createdAt: nowAnchor.getTime() - 10 * 86_400_000,
        lastReviewedAt: nowAnchor.getTime() - 2 * 86_400_000,
        nextReviewAt: nowAnchor.getTime() - 86_400_000,
        reviewCount: 2,
        totalReviewMinutes: 2,
        wordPerformance: [],
      },
    ],
    getAllReviewLogs: async () => [],
  }),
}));

import { useAppearanceStore, appearanceStorePersist } from '@/store/appearance-store';
import {
  ADAPTIVE_REMINDER_SETTINGS_KEY,
  APPEARANCE_SETTINGS_KEY,
  NotificationService,
  loadAdaptiveReminderSettings,
  notifyPracticeCompleted,
} from '@/services/notification-service';

describe('NotificationService — single consent source, legacy migration & Web session chaining', () => {
  const originalNotification = globalThis.window?.Notification;

  beforeEach(() => {
    mocks.native = false;
    mocks.mock = false;
    vi.clearAllMocks();
    localStorage.clear();
    useAppearanceStore.setState({
      reminderEnabled: false,
      reminderFrequency: 1,
      reminderTime: '09:00',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    if (originalNotification) {
      Object.defineProperty(window, 'Notification', {
        configurable: true,
        writable: true,
        value: originalNotification,
      });
    } else {
      // @ts-expect-error test cleanup
      delete window.Notification;
    }
  });

  it('defaults consent to false and ignores stale adaptive storage when onboarding declined reminders', async () => {
    mocks.native = true;
    // Simulate stale adaptive flag while canonical appearance store declined reminders
    localStorage.setItem(
      ADAPTIVE_REMINDER_SETTINGS_KEY,
      JSON.stringify({ enabled: true, frequency: 2, time: '09:00' }),
    );
    useAppearanceStore.setState({ reminderEnabled: false });
    await appearanceStorePersist.save();

    expect(loadAdaptiveReminderSettings().enabled).toBe(false);

    const service = new NotificationService();
    const snap = await service.syncIntelligentSchedule({ now: nowAnchor, locale: 'fr' });

    expect(snap.plannedNotifications).toEqual([]);
    // Global opt-out cancels legacy daily IDs (1, 2), weekly planner IDs (102), and adaptive IDs (201, 202), preserving non-VersyFlow IDs (999)
    expect(mocks.cancel).toHaveBeenCalledWith({
      notifications: [{ id: 1 }, { id: 2 }, { id: 102 }, { id: 201 }, { id: 202 }],
    });
    expect(mocks.schedule).not.toHaveBeenCalled();

    // Post-practice hook also respects opt-out consent
    notifyPracticeCompleted('fr');
    await new Promise((r) => setTimeout(r, 20));
    expect(mocks.schedule).not.toHaveBeenCalled();
  });

  it('migrates legacy repeating daily IDs (1..3) and schedules adaptive IDs (201+) once consented', async () => {
    mocks.native = true;
    useAppearanceStore.getState().setReminderEnabled(true);

    const service = new NotificationService();
    const snap = await service.syncIntelligentSchedule({
      now: nowAnchor,
      locale: 'fr',
    });

    expect(JSON.parse(localStorage.getItem(APPEARANCE_SETTINGS_KEY) ?? '{}').reminderEnabled).toBe(
      true,
    );
    expect(mocks.cancel).toHaveBeenCalledWith({
      notifications: [{ id: 1 }, { id: 2 }, { id: 201 }, { id: 202 }],
    });
    expect(snap.plannedNotifications.length).toBeGreaterThan(0);
    expect(mocks.schedule).toHaveBeenCalledTimes(1);
    const scheduledArg = mocks.schedule.mock.calls[0]?.[0] as
      | { notifications: Array<{ id: number }> }
      | undefined;
    const scheduledIds = (scheduledArg?.notifications ?? []).map((n) => n.id);
    expect(scheduledIds.every((id) => id >= 201 && id <= 299)).toBe(true);
  });

  it('chains multiple in-session Web notifications beyond 12 hours and reports honest Web capability', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(nowAnchor);

    const delivered: Array<{ title: string; options?: NotificationOptions }> = [];
    class FakeWebNotification {
      static permission: NotificationPermission = 'granted';
      static requestPermission = vi.fn(async () => 'granted');
      constructor(title: string, options?: NotificationOptions) {
        delivered.push({ title, options });
      }
    }
    Object.defineProperty(window, 'Notification', {
      configurable: true,
      writable: true,
      value: FakeWebNotification,
    });

    const service = new NotificationService();
    expect(service.getDeliveryCapability()).toBe('web-in-session');

    const snap = await service.syncIntelligentSchedule({
      settings: { enabled: true, frequency: 1, time: '09:00' },
      now: nowAnchor,
      locale: 'en',
    });
    expect(snap.plannedNotifications.length).toBeGreaterThanOrEqual(2);

    // 1 hour later (09:00 today) -> first in-session reminder fires
    await vi.advanceTimersByTimeAsync(65 * 60_000);
    expect(delivered).toHaveLength(1);

    // 24 hours later (09:00 tomorrow, >12h from initial sync!) -> chained second reminder fires while tab stays open
    await vi.advanceTimersByTimeAsync(24 * 3_600_000);
    expect(delivered).toHaveLength(2);

    // Disabling clears remaining chained timers immediately
    await service.syncIntelligentSchedule({
      settings: { enabled: false },
      now: new Date(Date.now()),
      locale: 'en',
    });
    await vi.advanceTimersByTimeAsync(7 * 24 * 3_600_000);
    expect(delivered).toHaveLength(2);
  });
});
