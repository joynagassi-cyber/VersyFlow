import { describe, it, expect, vi, beforeEach } from 'vitest';
import { applyWeeklyPlan, DEFAULT_WEEKLY_PLAN, normalizeWeeklyPlan, WEEKLY_PLAN_KEY } from '@/services/weekly-reminder-plan';
import { NotificationService } from '@/services/notification-service';

const mocks = vi.hoisted(() => ({
  native: false,
  mock: false,
  requestPermissions: vi.fn(async () => ({ display: 'granted' })),
  checkPermissions: vi.fn(async () => ({ display: 'granted' })),
  getPending: vi.fn(async () => ({ notifications: [{ id: 1 }, { id: 101 }, { id: 108 }, { id: 113 }, { id: 999 }] })),
  cancel: vi.fn(async (_opts?: { notifications: Array<{ id: number }> }) => undefined),
  schedule: vi.fn(async (_opts?: { notifications: unknown[] }) => ({ notifications: [] })),
}));
vi.mock('@/dev/mode', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/dev/mode')>();
  return { ...actual, isMockMode: () => mocks.mock };
});
vi.mock('@/lib/platform', () => ({ isNativePlatform: () => mocks.native }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: mocks }));

beforeEach(() => { mocks.native = false; mocks.mock = false; vi.clearAllMocks(); localStorage.clear(); });
const bodies = { review: 'review', memorization: 'memorization' };

describe('planning hebdomadaire', () => {
  it('normalise les jours et conserve des valeurs sûres', () => {
    expect(normalizeWeeklyPlan({ review: { enabled: true, time: '25:60', days: [2, 2, 99, 7] } }).review).toEqual({ enabled: true, time: '09:00', days: [2, 7] });
  });
  it('sur le Web, enregistre sans prétendre programmer des notifications', async () => {
    expect(await applyWeeklyPlan(DEFAULT_WEEKLY_PLAN, bodies)).toBe('web');
    expect(localStorage.getItem(WEEKLY_PLAN_KEY)).toBeTruthy();
    expect(mocks.schedule).not.toHaveBeenCalled();
  });
  it('sur appareil, remplace seulement les IDs hebdomadaires et utilise les horaires choisis', async () => {
    mocks.native = true;
    const plan = { review: { enabled: true, time: '09:30', days: [2, 7] as (2 | 7)[] }, memorization: { enabled: true, time: '20:15', days: [1] as 1[] } };
    expect(await applyWeeklyPlan(plan, bodies)).toBe('native');
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 101 }, { id: 113 }] });
    expect(mocks.schedule).toHaveBeenCalledWith({ notifications: [
      { id: 102, title: 'VersyFlow', body: 'review', schedule: { on: { weekday: 2, hour: 9, minute: 30 }, repeats: true } },
      { id: 107, title: 'VersyFlow', body: 'review', schedule: { on: { weekday: 7, hour: 9, minute: 30 }, repeats: true } },
      { id: 111, title: 'VersyFlow', body: 'memorization', schedule: { on: { weekday: 1, hour: 20, minute: 15 }, repeats: true } },
    ] });
  });
  it('un refus de permission ne sauvegarde pas un faux succès', async () => {
    mocks.native = true;
    mocks.requestPermissions.mockResolvedValueOnce({ display: 'denied' });
    await expect(applyWeeklyPlan({ ...DEFAULT_WEEKLY_PLAN, review: { enabled: true, time: '09:00', days: [2] } }, bodies)).rejects.toThrow('permission-denied');
    expect(mocks.schedule).not.toHaveBeenCalled();
    expect(localStorage.getItem(WEEKLY_PLAN_KEY)).toBeNull();
  });
  it('en démo native, ne consulte ni ne modifie les notifications de l’appareil', async () => {
    mocks.native = true;
    mocks.mock = true;
    const plan = { ...DEFAULT_WEEKLY_PLAN, review: { enabled: true, time: '09:30', days: [2] as 2[] } };
    expect(await applyWeeklyPlan(plan, bodies)).toBe('demo');
    expect(JSON.parse(localStorage.getItem(WEEKLY_PLAN_KEY)!)).toEqual(plan);
    const service = new NotificationService();
    expect(await service.checkPermission()).toBe(false);
    expect(await service.ensurePermissions(true)).toBe(true);
    expect(await service.scheduleDailyReminders({ enabled: true, frequency: 1, time: '08:00' }, 'demo')).toHaveLength(1);
    await service.scheduleDailyReminders({ enabled: false, frequency: 1, time: '08:00' }, 'demo');
    await service.cancelAll();
    expect(mocks.requestPermissions).not.toHaveBeenCalled();
    expect(mocks.checkPermissions).not.toHaveBeenCalled();
    expect(mocks.getPending).not.toHaveBeenCalled();
    expect(mocks.cancel).not.toHaveBeenCalled();
    expect(mocks.schedule).not.toHaveBeenCalled();
  });
  it('un état prompt au démarrage autorise ensuite une demande explicite', async () => {
    mocks.native = true;
    const service = new NotificationService();
    await service.cancelAll();
    mocks.checkPermissions.mockResolvedValueOnce({ display: 'prompt' }).mockResolvedValueOnce({ display: 'granted' });
    expect(await service.checkPermission()).toBe(false);
    expect(await service.ensurePermissions(true)).toBe(true);
    expect(mocks.requestPermissions).toHaveBeenCalled();
    await service.cancelAll();
  });
  it('les anciens rappels quotidiens restent récurrents sans supprimer les rappels hebdomadaires', async () => {
    mocks.native = true;
    const service = new NotificationService();
    await service.cancelAll();
    // Global cancelAll() sweeps daily (1..3) AND weekly (101..107, 111..117) while leaving foreign IDs (108, 999) untouched
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }, { id: 101 }, { id: 113 }] });

    mocks.cancel.mockClear();
    await service.scheduleDailyReminders({ enabled: true, frequency: 2, time: '08:00' }, 'daily');
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }] });
    expect(mocks.schedule).toHaveBeenCalledWith({ notifications: [
      { id: 1, title: 'VersyFlow', body: 'daily', schedule: { on: { hour: 8, minute: 0 }, repeats: true } },
      { id: 2, title: 'VersyFlow', body: 'daily', schedule: { on: { hour: 20, minute: 0 }, repeats: true } },
    ] });
  });

  it('désactiver globalement les notifications supprime aussi les rappels hebdomadaires (101..107, 111..117) et bloque toute reprogrammation', async () => {
    mocks.native = true;
    const plan = {
      review: { enabled: true, time: '09:30', days: [2, 7] as (2 | 7)[] },
      memorization: { enabled: true, time: '20:15', days: [1] as 1[] },
    };

    // Saving a weekly plan while global notifications are OFF cancels existing weekly IDs and schedules nothing
    expect(await applyWeeklyPlan(plan, bodies, { globalEnabled: false })).toBe('native');
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 101 }, { id: 113 }] });
    expect(mocks.schedule).not.toHaveBeenCalled();

    // Turning off via syncIntelligentSchedule({ settings: { enabled: false } }) also sweeps weekly IDs
    mocks.cancel.mockClear();
    const service = new NotificationService();
    await service.syncIntelligentSchedule({ settings: { enabled: false } });
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }, { id: 101 }, { id: 113 }] });
  });

  it('sur Android, une pratique avant l’heure prévue suspend le rappel hebdomadaire du jour (+7 j) et applique le garde-fou horaire', async () => {
    mocks.native = true;

    // File d’attente native stateful simulant LocalNotifications sur Android
    type PendingEntry = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        at?: Date;
        on?: { weekday?: number; hour?: number; minute?: number };
        repeats?: boolean;
      };
    };
    let pendingQueue: PendingEntry[] = [];
    mocks.getPending.mockImplementation(() => Promise.resolve({ notifications: [...pendingQueue] as Array<{ id: number }> }));
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const cancelled = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((item) => !cancelled.has(item.id));
      return Promise.resolve(undefined);
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const notifications = (opts?.notifications ?? []) as PendingEntry[];
      const incoming = new Set(notifications.map((n) => n.id));
      pendingQueue = [...pendingQueue.filter((item) => !incoming.has(item.id)), ...notifications];
      return Promise.resolve({ notifications: [] });
    });

    // Lundi 30 novembre 2026 à 08:00 (Capacitor weekday = 2 pour lundi, 5 pour jeudi)
    const mondayMorning = new Date(2026, 10, 30, 8, 0, 0);
    const activePlan = {
      review: { enabled: true, time: '09:30', days: [2, 5] as (2 | 5)[] },
      memorization: { enabled: true, time: '23:45', days: [2] as 2[] }, // hors plage calme -> ramené à 21:00
    };

    await applyWeeklyPlan(activePlan, bodies, {
      globalEnabled: true,
      quietHoursGuard: true,
      completedToday: false,
      now: mondayMorning,
    });

    // Avant la pratique : les 3 rappels hebdomadaires sont actifs, et 23:45 est protégé à 21:00
    const memBefore = pendingQueue.find((n) => n.id === 112);
    expect(memBefore?.schedule?.on).toEqual({ weekday: 2, hour: 21, minute: 0 });
    expect(pendingQueue.find((n) => n.id === 102)?.schedule?.on).toEqual({ weekday: 2, hour: 9, minute: 30 });

    // À 08:15 (avant 09:30 !), l’utilisateur pratique un verset puis la synchronisation adaptative s’exécute
    const { useAppearanceStore } = await import('@/store/appearance-store');
    const { getMemorizationService } = await import('@/services/memorization-service-factory');
    useAppearanceStore.getState().setReminderEnabled(true);
    const memService = getMemorizationService();
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0);
    await memService.saveMemorizedRecord({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: 'Car Dieu a tant aimé le monde...',
      status: 'in-progress',
      fsrsState: {
        stability: 10,
        difficulty: 4,
        recallProbability: 0.99,
        lastInterval: 3,
        nextInterval: 10,
        elapsedDays: 0,
        repetitions: 3,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: [],
      createdAt: mondayMorning.getTime() - 5 * 86_400_000,
      lastReviewedAt: practiceAt.getTime(),
      nextReviewAt: practiceAt.getTime() + 10 * 86_400_000,
      reviewCount: 3,
      totalReviewMinutes: 4,
      wordPerformance: [],
    });

    const service = new NotificationService();
    const snap = await service.syncIntelligentSchedule({
      settings: { enabled: true, time: '09:30', quietHoursGuard: true },
      now: practiceAt,
      locale: 'fr',
    });
    expect(snap.completedToday).toBe(true);

    // Inspection des notifications en attente sur Android :
    // 1. Aucune alarme récurrente du lundi (weekday === 2) ne subsiste pour sonner à 09:30 ou 21:00 aujourd’hui
    expect(pendingQueue.some((n) => n.schedule?.on?.weekday === 2)).toBe(false);

    // 2. Les créneaux du lundi (102 et 112) ont été reportés au lundi suivant (+7 jours : 7 décembre 2026)
    const deferredReview = pendingQueue.find((n) => n.id === 102);
    const deferredMem = pendingQueue.find((n) => n.id === 112);
    expect(deferredReview?.schedule?.at?.getFullYear()).toBe(2026);
    expect(deferredReview?.schedule?.at?.getMonth()).toBe(11);
    expect(deferredReview?.schedule?.at?.getDate()).toBe(7);
    expect(deferredReview?.schedule?.at?.getHours()).toBe(9);
    expect(deferredMem?.schedule?.at?.getDate()).toBe(7);
    expect(deferredMem?.schedule?.at?.getHours()).toBe(21);

    // 3. Le rappel hebdomadaire du jeudi (105) reste programmé normalement
    expect(pendingQueue.find((n) => n.id === 105)?.schedule?.on).toEqual({
      weekday: 5,
      hour: 9,
      minute: 30,
    });

    // 4. Aucune notification `at` en attente ne tombe le jour même (30 novembre 2026)
    for (const item of pendingQueue) {
      if (item.schedule?.at) {
        expect(item.schedule.at.getTime()).toBeGreaterThanOrEqual(
          new Date(2026, 11, 1, 0, 0, 0).getTime(),
        );
      }
    }
  });
});
