import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ADAPTIVE_SNAPSHOT_CACHE_KEY,
  allocateDeferredWeeklyHorizons,
  applyWeeklyPlan,
  buildWeeklyPlanNotifications,
  cancelWeeklyPlanNotifications,
  clearDeferredWeeklyReconvergenceTimers,
  computeDeferredWeeklyHorizonWeeks,
  DEFAULT_WEEKLY_PLAN,
  getDeferredWeeklyReconvergenceTimerCount,
  IOS_PENDING_NOTIFICATION_CAP,
  isWeeklyReminderId,
  loadWeeklyPlan,
  loadWeeklyPlanCapacityState,
  normalizeWeeklyPlan,
  readStoredCompletedToday,
  reconvergeDeferredWeeklyReminders,
  type ReminderDay,
  WEEKLY_PLAN_KEY,
} from '@/services/weekly-reminder-plan';
import { NotificationService, saveAdaptiveReminderSettings } from '@/services/notification-service';
import { useAppearanceStore } from '@/store/appearance-store';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import type { isMockMode } from '@/dev/mode';
import { mockDb } from '@/dev/mock/db';

const mocks = vi.hoisted(() => ({
  native: false,
  mock: false,
  requestPermissions: vi.fn(() => Promise.resolve({ display: 'granted' })),
  checkPermissions: vi.fn(() => Promise.resolve({ display: 'granted' })),
  getPending: vi.fn(() =>
    Promise.resolve({
      notifications: [{ id: 1 }, { id: 101 }, { id: 108 }, { id: 113 }, { id: 999 }],
    }),
  ),
  cancel: vi.fn((_opts?: { notifications: Array<{ id: number }> }) => Promise.resolve(undefined)),
  schedule: vi.fn((_opts?: { notifications: unknown[] }) => Promise.resolve({ notifications: [] })),
}));
vi.mock('@/dev/mode', async (importOriginal) => {
  const actual = await importOriginal<{ isMockMode: typeof isMockMode }>();
  return { ...actual, isMockMode: () => mocks.mock };
});
vi.mock('@/lib/platform', () => ({ isNativePlatform: () => mocks.native }));
vi.mock('@capacitor/local-notifications', () => ({ LocalNotifications: mocks }));

beforeEach(() => {
  useAppearanceStore.setState({ reminderEnabled: false });
  clearDeferredWeeklyReconvergenceTimers();
  mocks.native = false;
  mocks.mock = false;
  vi.clearAllMocks();
  localStorage.clear();
});
afterEach(() => {
  clearDeferredWeeklyReconvergenceTimers();
  vi.useRealTimers();
});
const bodies = { review: 'review', memorization: 'memorization' };

describe('planning hebdomadaire', () => {
  it('normalise les jours et conserve des valeurs sûres', () => {
    expect(
      normalizeWeeklyPlan({ review: { enabled: true, time: '25:60', days: [2, 2, 99, 7] } }).review,
    ).toEqual({ enabled: true, time: '09:00', days: [2, 7] });
  });
  it('sur le Web, enregistre sans prétendre programmer des notifications', async () => {
    expect(await applyWeeklyPlan(DEFAULT_WEEKLY_PLAN, bodies)).toBe('web');
    expect(localStorage.getItem(WEEKLY_PLAN_KEY)).toBeTruthy();
    expect(mocks.schedule).not.toHaveBeenCalled();
  });
  it('sur appareil, remplace seulement les IDs hebdomadaires et utilise les horaires choisis', async () => {
    mocks.native = true;
    const plan = {
      review: { enabled: true, time: '09:30', days: [2, 7] as (2 | 7)[] },
      memorization: { enabled: true, time: '20:15', days: [1] as 1[] },
    };
    expect(await applyWeeklyPlan(plan, bodies)).toBe('native');
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 101 }, { id: 113 }] });
    expect(mocks.schedule).toHaveBeenCalledWith({
      notifications: [
        {
          id: 102,
          title: 'VersyFlow',
          body: 'review',
          schedule: { on: { weekday: 2, hour: 9, minute: 30 }, repeats: true },
        },
        {
          id: 107,
          title: 'VersyFlow',
          body: 'review',
          schedule: { on: { weekday: 7, hour: 9, minute: 30 }, repeats: true },
        },
        {
          id: 111,
          title: 'VersyFlow',
          body: 'memorization',
          schedule: { on: { weekday: 1, hour: 20, minute: 15 }, repeats: true },
        },
      ],
    });
  });
  it('un refus de permission ne sauvegarde pas un faux succès', async () => {
    mocks.native = true;
    mocks.requestPermissions.mockResolvedValueOnce({ display: 'denied' });
    await expect(
      applyWeeklyPlan(
        { ...DEFAULT_WEEKLY_PLAN, review: { enabled: true, time: '09:00', days: [2] } },
        bodies,
      ),
    ).rejects.toThrow('permission-denied');
    expect(mocks.schedule).not.toHaveBeenCalled();
    expect(localStorage.getItem(WEEKLY_PLAN_KEY)).toBeNull();
  });
  it('en démo native, ne consulte ni ne modifie les notifications de l’appareil', async () => {
    mocks.native = true;
    mocks.mock = true;
    const plan = {
      ...DEFAULT_WEEKLY_PLAN,
      review: { enabled: true, time: '09:30', days: [2] as 2[] },
    };
    expect(await applyWeeklyPlan(plan, bodies)).toBe('demo');
    expect(JSON.parse(localStorage.getItem(WEEKLY_PLAN_KEY)!)).toEqual(plan);
    const service = new NotificationService();
    expect(await service.checkPermission()).toBe(false);
    expect(await service.ensurePermissions(true)).toBe(true);
    expect(
      await service.scheduleDailyReminders({ enabled: true, frequency: 1, time: '08:00' }, 'demo'),
    ).toHaveLength(1);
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
    mocks.checkPermissions
      .mockResolvedValueOnce({ display: 'prompt' })
      .mockResolvedValueOnce({ display: 'granted' });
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
    expect(mocks.cancel).toHaveBeenCalledWith({
      notifications: [{ id: 1 }, { id: 101 }, { id: 113 }],
    });

    mocks.cancel.mockClear();
    await service.scheduleDailyReminders({ enabled: true, frequency: 2, time: '08:00' }, 'daily');
    expect(mocks.cancel).toHaveBeenCalledWith({ notifications: [{ id: 1 }] });
    expect(mocks.schedule).toHaveBeenCalledWith({
      notifications: [
        {
          id: 1,
          title: 'VersyFlow',
          body: 'daily',
          schedule: { on: { hour: 8, minute: 0 }, repeats: true },
        },
        {
          id: 2,
          title: 'VersyFlow',
          body: 'daily',
          schedule: { on: { hour: 20, minute: 0 }, repeats: true },
        },
      ],
    });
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
    expect(mocks.cancel).toHaveBeenCalledWith({
      notifications: [{ id: 1 }, { id: 101 }, { id: 113 }],
    });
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
    mocks.getPending.mockImplementation(() =>
      Promise.resolve({ notifications: [...pendingQueue] as Array<{ id: number }> }),
    );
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
    expect(pendingQueue.find((n) => n.id === 102)?.schedule?.on).toEqual({
      weekday: 2,
      hour: 9,
      minute: 30,
    });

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

    // 5. Respect strict de la limite système iOS (<= 64 notifications en attente)
    expect(pendingQueue.length).toBeLessThanOrEqual(IOS_PENDING_NOTIFICATION_CAP);

    // 6. Simulation multi-semaines AU-DELÀ de 20 semaines SANS réouverture de l’application
    //    (processus fermé dès 08:16 le 30 nov. 2026 jusqu’en juin 2027) :
    //    - Silence complet le lundi 30 nov. (ni 09:30 ni 21:00 ne sonnent)
    //    - Récurrence préservée chaque lundi suivant, y compris AU-DELÀ de la 20e semaine
    //      (semaines 21 = 26 avr. 2027, 22 = 3 mai 2027, 24 = 17 mai 2027, 29 = 21 juin 2027) !
    const deliverBetween = (startInclusive: Date, endInclusive: Date) => {
      const fired: Array<{ id: number; body?: string; firedAt: Date }> = [];
      const consumedOneShotIds = new Set<number>();

      for (const item of pendingQueue) {
        const sched = item.schedule;
        if (!sched) continue;
        if (sched.at) {
          const ts = sched.at.getTime();
          if (ts >= startInclusive.getTime() && ts <= endInclusive.getTime()) {
            fired.push({ id: item.id, body: item.body, firedAt: new Date(ts) });
            if (!sched.repeats) {
              consumedOneShotIds.add(item.id);
            }
          }
        } else if (sched.on?.weekday !== undefined && sched.repeats) {
          const cursor = new Date(startInclusive);
          cursor.setHours(sched.on.hour ?? 0, sched.on.minute ?? 0, 0, 0);
          while (cursor.getTime() <= endInclusive.getTime()) {
            const capWeekday = cursor.getDay() + 1;
            if (capWeekday === sched.on.weekday && cursor.getTime() >= startInclusive.getTime()) {
              fired.push({
                id: item.id,
                body: item.body,
                firedAt: new Date(cursor.getTime()),
              });
            }
            cursor.setDate(cursor.getDate() + 1);
            cursor.setHours(sched.on.hour ?? 0, sched.on.minute ?? 0, 0, 0);
          }
        }
      }

      if (consumedOneShotIds.size > 0) {
        pendingQueue = pendingQueue.filter((item) => !consumedOneShotIds.has(item.id));
      }
      return fired.sort((a, b) => a.firedAt.getTime() - b.firedAt.getTime());
    };

    // Jour même (lundi 30 nov. 2026 de 08:16 à 23:59:59) : silence complet
    const sameDayFires = deliverBetween(
      new Date(2026, 10, 30, 8, 16, 0),
      new Date(2026, 10, 30, 23, 59, 59),
    );
    expect(sameDayFires).toHaveLength(0);

    // Vérifie les semaines 1..5 ET les semaines > 20 (semaines 20, 21, 22, 24, 29) sans rouvrir l’application
    const expectedMondays = [
      new Date(2026, 11, 7), // Semaine 1
      new Date(2026, 11, 14), // Semaine 2
      new Date(2026, 11, 21), // Semaine 3
      new Date(2027, 3, 19), // Semaine 20 (19 avril 2027)
      new Date(2027, 3, 26), // Semaine 21 (26 avril 2027 — au-delà de 20 semaines !)
      new Date(2027, 4, 3), // Semaine 22 (3 mai 2027)
      new Date(2027, 4, 17), // Semaine 24 (17 mai 2027)
      new Date(2027, 5, 21), // Semaine 29 (21 juin 2027)
    ];

    for (const monday of expectedMondays) {
      const dayStart = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate(), 0, 0, 0);
      const dayEnd = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate(),
        23,
        59,
        59,
      );
      const mondayFires = deliverBetween(dayStart, dayEnd);
      const weeklyMondayFires = mondayFires.filter(
        (f) => f.body === 'review' || f.body === 'memorization',
      );
      expect(weeklyMondayFires).toHaveLength(2);
      expect(weeklyMondayFires[0].body).toBe('review');
      expect(weeklyMondayFires[0].firedAt.getHours()).toBe(9);
      expect(weeklyMondayFires[0].firedAt.getMinutes()).toBe(30);
      expect(weeklyMondayFires[1].body).toBe('memorization');
      expect(weeklyMondayFires[1].firedAt.getHours()).toBe(21);
      expect(weeklyMondayFires[1].firedAt.getMinutes()).toBe(0);
    }

    // Avec un seul créneau reporté le jour même, l’horizon hors ligne couvre 52 semaines (1 an complet : 29 nov. 2027) sous le plafond de 64
    await applyWeeklyPlan(
      {
        review: { enabled: true, time: '09:30', days: [2] as 2[] },
        memorization: { enabled: false, time: '19:00', days: [] },
      },
      bodies,
      {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: true,
        now: practiceAt,
      },
    );
    expect(pendingQueue.length).toBeLessThanOrEqual(IOS_PENDING_NOTIFICATION_CAP);
    const week52Fires = deliverBetween(
      new Date(2027, 10, 29, 0, 0, 0),
      new Date(2027, 10, 29, 23, 59, 59),
    ).filter((f) => f.body === 'review');
    expect(week52Fires).toHaveLength(1);
    expect(week52Fires[0].firedAt.getHours()).toBe(9);
    expect(week52Fires[0].firedAt.getMinutes()).toBe(30);

    // Et une pratique APRÈS l’heure prévue (ex. lundi 10:15 après 09:30) conserve directement `{ on, repeats: true }`
    const afterSlotMonday = new Date(2026, 10, 30, 10, 15, 0);
    await applyWeeklyPlan(
      {
        review: { enabled: true, time: '09:30', days: [2] as 2[] },
        memorization: { enabled: false, time: '19:00', days: [] },
      },
      bodies,
      {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: true,
        now: afterSlotMonday,
      },
    );
    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
  });

  it('reconverge automatiquement vers une récurrence permanente (`repeats: true`) dès le créneau du jour passé (testé jusqu’à 104 semaines sans ouverture) et expose la note produit', async () => {
    vi.useFakeTimers();
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0); // Lundi 30 nov. 2026 08:15
    vi.setSystemTime(practiceAt);
    mocks.native = true;

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };
    let pendingQueue: SimNotif[] = [];

    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: pendingQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const incoming = (opts?.notifications ?? []) as SimNotif[];
      const incomingIds = new Set(incoming.map((n) => n.id));
      pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
      return Promise.resolve({ notifications: [] });
    });

    await applyWeeklyPlan(
      {
        review: { enabled: true, time: '09:30', days: [2] as 2[] },
        memorization: { enabled: true, time: '20:00', days: [2] as 2[] },
      },
      bodies,
      {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: true,
        now: practiceAt,
      },
    );

    // À 08:15, aucune alarme récurrente du lundi n'est active pour éviter toute sonnerie à 09:30 / 20:00 aujourd’hui
    expect(pendingQueue.some((n) => n.schedule?.on?.weekday === 2)).toBe(false);

    // ÉTAPE INTERMÉDIAIRE CRITIQUE : à 10:00 le même lundi (ENTRE le créneau de 09:30 passé et celui de 20:00 à venir),
    // `102` (09:30) a reconvergé en récurrence permanente, tandis que `112` (20:00) DOIT RESTER REPORTÉ
    // à la semaine suivante (aucune alarme récurrente pour 20:00 le lundi déjà pratiqué !).
    await vi.advanceTimersByTimeAsync(105 * 60_000); // -> 10:00 le lundi 30 nov. 2026
    expect(readStoredCompletedToday(new Date(2026, 10, 30, 10, 0, 0))).toBe(true);
    expect(localStorage.getItem(ADAPTIVE_SNAPSHOT_CACHE_KEY)).toBeTruthy();

    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.on).toBeUndefined();
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.at?.getFullYear()).toBe(2026);
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.at?.getMonth()).toBe(11);
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.at?.getDate()).toBe(7);
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.at?.getHours()).toBe(20);

    // Une fois le second créneau de 20:00 également passé (après 20:01 le même lundi, sans aucune navigation utilisateur),
    // `112` reconverge lui aussi automatiquement vers `{ on: { weekday: 2, hour: 20, minute: 0 }, repeats: true }` !
    await vi.advanceTimersByTimeAsync(10 * 3_600_000 + 15 * 60_000); // -> 20:15 le lundi 30 nov. 2026

    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 112)?.schedule).toEqual({
      on: { weekday: 2, hour: 20, minute: 0 },
      repeats: true,
    });

    // Et la note produit documente explicitement l’horizon hors ligne (jusqu’à 52 semaines / plafond 64) en FR et EN
    expect(getMemorizationModeCopy('fr').weeklyDeferredHorizonNote).toMatch(/52.*64/);
    expect(getMemorizationModeCopy('en').weeklyDeferredHorizonNote).toMatch(/52.*64/);
  });

  it('partage la clé d’état de pratique avec NotificationService lors d’une reconvergence entre 09:30 et 20:00 et respecte strictement <= 64 notifications en cadence quotidienne avec 14 créneaux actifs', async () => {
    vi.useFakeTimers();
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0); // Lundi 30 nov. 2026 08:15
    vi.setSystemTime(practiceAt);
    mocks.native = true;

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };
    // 2 notifications tierces déjà en attente (108, 999) qui survivent aux annulations VersyFlow
    let pendingQueue: SimNotif[] = [
      { id: 108, title: 'OtherPluginA', body: 'foreign-1' },
      { id: 999, title: 'OtherPluginB', body: 'foreign-2' },
    ];

    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: pendingQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const incoming = (opts?.notifications ?? []) as SimNotif[];
      const incomingIds = new Set(incoming.map((n) => n.id));
      pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
      return Promise.resolve({ notifications: [] });
    });

    const { getMemorizationService } = await import('@/services/memorization-service-factory');
    const memSvc = getMemorizationService('default');
    await memSvc.saveMemorizedRecord({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: 'Car Dieu a tant aimé le monde...',
      status: 'in-progress',
      fsrsState: {
        stability: 2,
        difficulty: 5,
        recallProbability: 0.9,
        lastInterval: 1,
        nextInterval: 2,
        elapsedDays: 0,
        repetitions: 1,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: [],
      createdAt: practiceAt.getTime() - 86_400_000,
      lastReviewedAt: practiceAt.getTime(),
      nextReviewAt: practiceAt.getTime() + 2 * 86_400_000,
      reviewCount: 1,
      totalReviewMinutes: 2,
      wordPerformance: [],
    });

    // 14 créneaux hebdomadaires actifs (7 jours × 2 types : 09:30 et 20:00)
    const allDays: ReminderDay[] = [1, 2, 3, 4, 5, 6, 7];
    const full14SlotPlan = {
      review: { enabled: true, time: '09:30', days: allDays },
      memorization: { enabled: true, time: '20:00', days: allDays },
    };
    localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(full14SlotPlan));

    // 1. Appel pur à buildWeeklyPlanNotifications : <= 58 hebdomadaires pour laisser place aux 6 rappels quotidiens (total <= 64, jamais 66)
    const pureBuilt = buildWeeklyPlanNotifications(full14SlotPlan, bodies, {
      quietHoursGuard: true,
      completedToday: true,
      now: practiceAt,
    });
    expect(pureBuilt.length + 6).toBeLessThanOrEqual(IOS_PENDING_NOTIFICATION_CAP);

    // 2. Synchronisation complète en cadence `daily` (6 rappels adaptatifs) + 2 notifications tierces déjà en attente :
    //    le total dans `pendingQueue` reste strictement <= 64 !
    const service = new NotificationService();
    const snap = await service.syncIntelligentSchedule({
      settings: {
        enabled: true,
        time: '09:30',
        cadence: 'daily',
        adaptiveSpacing: false,
        quietHoursGuard: true,
      },
      now: practiceAt,
      locale: 'fr',
    });
    expect(snap.completedToday).toBe(true);
    expect(snap.plannedNotifications).toHaveLength(6);
    expect(pendingQueue.filter((n) => n.id >= 201 && n.id <= 299)).toHaveLength(6);
    expect(pendingQueue.some((n) => n.id === 108)).toBe(true);
    expect(pendingQueue.some((n) => n.id === 999)).toBe(true);
    expect(pendingQueue.length).toBeLessThanOrEqual(IOS_PENDING_NOTIFICATION_CAP);

    // 3. Avance l’horloge à 10:00 le même lundi (entre 09:30 et 20:00) après synchronisation par NotificationService :
    //    la reconvergence lit bien `versyflow:adaptive-reminder-snapshot`, rétablit `102` (09:30) en `repeats: true`,
    //    et NE RECRÉE PAS d’alarme récurrente pour `112` (20:00 le même lundi) !
    await vi.advanceTimersByTimeAsync(105 * 60_000); // -> 10:00 le lundi 30 nov. 2026
    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.on).toBeUndefined();
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.at?.getDate()).toBe(7);
    expect(pendingQueue.length).toBeLessThanOrEqual(IOS_PENDING_NOTIFICATION_CAP);
  });

  it('avec 63 notifications non hebdomadaires en attente et 2 créneaux récurrents, plafonne à 64 (jamais 65), signale une programmation partielle et reprend le créneau omis dès qu’une place se libère', async () => {
    mocks.native = true;
    const mondayMorning = new Date(2026, 10, 30, 8, 0, 0); // Lundi 30 nov. 2026 08:00

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };
    let pendingQueue: SimNotif[] = Array.from({ length: 63 }, (_, i) => ({
      id: 2000 + i,
      title: 'Foreign',
      body: `foreign-${i}`,
    }));

    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: pendingQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const incoming = (opts?.notifications ?? []) as SimNotif[];
      const incomingIds = new Set(incoming.map((n) => n.id));
      pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
      return Promise.resolve({ notifications: [] });
    });

    const twoRecurringSlotsPlan = {
      review: { enabled: true, time: '09:30', days: [2, 7] as (2 | 7)[] },
      memorization: { enabled: false, time: '19:00', days: [] },
    };

    const outcome = await applyWeeklyPlan(twoRecurringSlotsPlan, bodies, {
      globalEnabled: true,
      completedToday: false,
      now: mondayMorning,
    });

    // Pas de succès silencieux ni de dépassement à 65 : 1 seul créneau (le plus proche : lundi 102) est programmé -> 64 au total
    expect(outcome).toBe('native-partial');
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 107)).toBeUndefined();
    expect(loadWeeklyPlanCapacityState()?.capacity).toMatchObject({
      status: 'partial',
      degraded: true,
      requestedSlots: 2,
      scheduledSlots: 1,
      omittedSlots: 1,
    });

    // Une reconvergence déclenchée tant que les 63 notifications étrangères sont là maintient strictement <= 64
    await reconvergeDeferredWeeklyReminders(mondayMorning);
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);

    // Dès qu’une notification étrangère se libère (62 restantes), la reconvergence reprend automatiquement le 2e créneau (107)
    pendingQueue = pendingQueue.filter((n) => n.id !== 2000);
    const recovered = await reconvergeDeferredWeeklyReminders(mondayMorning);
    expect(recovered?.status).toBe('ok');
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule?.repeats).toBe(true);
    expect(pendingQueue.find((n) => n.id === 107)?.schedule).toEqual({
      on: { weekday: 7, hour: 9, minute: 30 },
      repeats: true,
    });

    // Et avec 64 notifications étrangères (0 place libre), aucun ajout au-delà de 64 et statut explicite `native-unscheduled`
    pendingQueue = Array.from({ length: 64 }, (_, i) => ({
      id: 3000 + i,
      title: 'ForeignFull',
      body: `full-${i}`,
    }));
    const fullOutcome = await applyWeeklyPlan(twoRecurringSlotsPlan, bodies, {
      globalEnabled: true,
      completedToday: false,
      now: mondayMorning,
    });
    expect(fullOutcome).toBe('native-unscheduled');
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
    expect(loadWeeklyPlanCapacityState()?.capacity).toMatchObject({
      status: 'unscheduled',
      degraded: true,
      requestedSlots: 2,
      scheduledSlots: 0,
      omittedSlots: 2,
    });
  });

  it('après une pratique avec 2 créneaux du lundi et 63 notifications réservées, utilise la place disponible (1 rappel au lieu de 0), signale la dégradation et assure la reprise complète à la reconvergence', async () => {
    vi.useFakeTimers();
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0); // Lundi 30 nov. 2026 08:15
    vi.setSystemTime(practiceAt);
    mocks.native = true;

    // 1. Calcul d’horizon unitaire : 1 place restante pour 2 créneaux reportés donne [1, 0] (et non [0, 0] !)
    expect(
      allocateDeferredWeeklyHorizons({
        perpetualWeeklySlots: 0,
        deferredTodaySlots: 2,
        reservedNotifications: 63,
      }),
    ).toEqual([1, 0]);
    expect(
      computeDeferredWeeklyHorizonWeeks({
        perpetualWeeklySlots: 0,
        deferredTodaySlots: 2,
        reservedNotifications: 63,
      }),
    ).toBe(1);

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };
    let pendingQueue: SimNotif[] = Array.from({ length: 63 }, (_, i) => ({
      id: 4000 + i,
      title: 'Foreign',
      body: `foreign-${i}`,
    }));

    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: pendingQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const incoming = (opts?.notifications ?? []) as SimNotif[];
      const incomingIds = new Set(incoming.map((n) => n.id));
      pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
      return Promise.resolve({ notifications: [] });
    });

    const twoMondaySlotsPlan = {
      review: { enabled: true, time: '09:30', days: [2] as 2[] },
      memorization: { enabled: true, time: '20:00', days: [2] as 2[] },
    };

    // 2. À 08:15 après pratique : la 64e place disponible est utilisée pour le créneau prioritaire `102` (lundi suivant 09:30),
    //    et le statut retourné est explicitement `native-partial` (aucun succès silencieux)
    const outcome = await applyWeeklyPlan(twoMondaySlotsPlan, bodies, {
      globalEnabled: true,
      quietHoursGuard: true,
      completedToday: true,
      now: practiceAt,
    });
    expect(outcome).toBe('native-partial');
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule?.at?.getDate()).toBe(7);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule?.at?.getHours()).toBe(9);
    expect(pendingQueue.find((n) => n.id === 112)).toBeUndefined();

    // 3. À 10:00 (entre 09:30 et 20:00) avec toujours 63 notifications étrangères :
    //    `102` reconverge en `repeats: true`, `112` reste absent (pas d’alarme à 20:00 le jour pratiqué, total = 64),
    //    et le minuteur de reprise pour 20:01 reste armé malgré l’absence de notification `{ at }` dans la file !
    await vi.advanceTimersByTimeAsync(105 * 60_000); // -> 10:00
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 112)).toBeUndefined();

    // 4. Une notification étrangère expire dans l’après-midi (62 restantes) ; à 20:01 (après le créneau de 20:00),
    //    la reconvergence reprend automatiquement `112` en `repeats: true` même sans notification `{ at }` préalable !
    pendingQueue = pendingQueue.filter((n) => n.id !== 4000);
    await vi.advanceTimersByTimeAsync(10 * 3_600_000 + 15 * 60_000); // -> 20:15
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 112)?.schedule).toEqual({
      on: { weekday: 2, hour: 20, minute: 0 },
      repeats: true,
    });
    expect(loadWeeklyPlanCapacityState()?.capacity.status).toBe('ok');

    // 5. Et avec 62 notifications étrangères dès 08:15 (2 places libres pour 2 créneaux reportés),
    //    les 2 créneaux obtiennent chacun 1 semaine (`native-horizon-reduced`) sans dépasser 64
    vi.setSystemTime(practiceAt);
    pendingQueue = Array.from({ length: 62 }, (_, i) => ({
      id: 5000 + i,
      title: 'Foreign62',
      body: `f-${i}`,
    }));
    const reducedOutcome = await applyWeeklyPlan(twoMondaySlotsPlan, bodies, {
      globalEnabled: true,
      quietHoursGuard: true,
      completedToday: true,
      now: practiceAt,
    });
    expect(reducedOutcome).toBe('native-horizon-reduced');
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule?.at?.getDate()).toBe(7);
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.at?.getDate()).toBe(7);
  });

  it('NotificationService (syncIntelligentSchedule, scheduleDailyReminders, sendGentleTestNotification) respecte aussi <= 64 avec 63/64 notifications réservées et publie capacityDiagnostics', async () => {
    vi.useFakeTimers();
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0); // Lundi 30 nov. 2026 08:15
    vi.setSystemTime(practiceAt);
    mocks.native = true;

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };
    let pendingQueue: SimNotif[] = Array.from({ length: 63 }, (_, i) => ({
      id: 6000 + i,
      title: 'Foreign',
      body: `f-${i}`,
    }));

    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: pendingQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const incoming = (opts?.notifications ?? []) as SimNotif[];
      const incomingIds = new Set(incoming.map((n) => n.id));
      pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
      return Promise.resolve({ notifications: [] });
    });

    const { getMemorizationService } = await import('@/services/memorization-service-factory');
    const memSvc = getMemorizationService('default');
    await memSvc.saveMemorizedRecord({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: 'Car Dieu a tant aimé le monde...',
      status: 'in-progress',
      fsrsState: {
        stability: 2,
        difficulty: 5,
        recallProbability: 0.9,
        lastInterval: 1,
        nextInterval: 2,
        elapsedDays: 0,
        repetitions: 1,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: [],
      createdAt: practiceAt.getTime() - 86_400_000,
      lastReviewedAt: practiceAt.getTime(),
      nextReviewAt: practiceAt.getTime() + 2 * 86_400_000,
      reviewCount: 1,
      totalReviewMinutes: 2,
      wordPerformance: [],
    });

    localStorage.setItem(
      WEEKLY_PLAN_KEY,
      JSON.stringify({
        review: { enabled: true, time: '09:30', days: [2] },
        memorization: { enabled: true, time: '20:00', days: [2] },
      }),
    );

    const service = new NotificationService();
    const snap = await service.syncIntelligentSchedule({
      settings: { enabled: true, time: '09:30', cadence: 'daily', quietHoursGuard: true },
      now: practiceAt,
      locale: 'fr',
    });

    // La place libre (64e) est attribuée au créneau hebdomadaire prioritaire `102` (au lieu de 0 rappel hebdomadaire),
    // le plafond de 64 est strictement respecté, et `capacityDiagnostics` signale explicitement la dégradation
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule?.at?.getDate()).toBe(7);
    expect(snap.capacityDiagnostics).toMatchObject({
      degraded: true,
      status: 'partial',
      scheduledWeeklySlots: 1,
      requestedWeeklySlots: 2,
    });

    // `sendGentleTestNotification` ne pousse jamais la file à 65 quand les 64 emplacements sont occupés
    const preview = await service.sendGentleTestNotification('fr');
    expect(preview.deliveredChannel).toBe('in-app');
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);

    // `scheduleDailyReminders` plafonne également à 64 (1 seul sur 3 programmé quand 63 étrangères occupent la file)
    pendingQueue = Array.from({ length: 63 }, (_, i) => ({
      id: 7000 + i,
      title: 'Foreign',
      body: `f-${i}`,
    }));
    const scheduledDaily = await service.scheduleDailyReminders(
      { enabled: true, frequency: 3, time: '08:00' },
      'daily',
    );
    expect(scheduledDaily).toHaveLength(1);
    expect(pendingQueue).toHaveLength(IOS_PENDING_NOTIFICATION_CAP);
  });

  it('un minuteur exécuté en retard (après suspension au-delà du second créneau à 21 h, ou après un changement de jour) lit l’horloge réelle, reconverge immédiatement tous les créneaux passés et n’arme aucun délai inutile', async () => {
    vi.useFakeTimers();
    mocks.native = true;

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };
    let pendingQueue: SimNotif[] = [];

    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: pendingQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const incoming = (opts?.notifications ?? []) as SimNotif[];
      const incomingIds = new Set(incoming.map((n) => n.id));
      pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
      return Promise.resolve({ notifications: [] });
    });

    // Cas A : Pratique le lundi 30 nov. 2026 à 08:15, créneaux à 09:30 (`102`) et 20:00 (`112`).
    // Le 1er minuteur (délai nominal = 76m00.999s, prévu pour 09:31:00.999) ne s’exécute qu’à 21:00 suite à une suspension.
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0, 0);
    vi.setSystemTime(practiceAt);

    const firstDelayMs =
      new Date(2026, 10, 30, 9, 30, 59, 999).getTime() - practiceAt.getTime() + 1_000;

    await applyWeeklyPlan(
      {
        review: { enabled: true, time: '09:30', days: [2] as 2[] },
        memorization: { enabled: true, time: '20:00', days: [2] as 2[] },
      },
      bodies,
      {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: true,
        now: practiceAt,
      },
    );

    expect(getDeferredWeeklyReconvergenceTimerCount()).toBe(2);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule?.at).toBeInstanceOf(Date);
    expect(pendingQueue.find((n) => n.id === 112)?.schedule?.at).toBeInstanceOf(Date);

    // Décale l’horloge système de sorte qu’à l’expiration du SEUL premier délai (`firstDelayMs`),
    // l’horloge réelle vaille exactement lundi 30 nov. 2026 à 21:00:00.000 (après le créneau de 20:00 !)
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const monday9pm = new Date(2026, 10, 30, 21, 0, 0, 0);
    vi.setSystemTime(new Date(monday9pm.getTime() - firstDelayMs));
    await vi.advanceTimersByTimeAsync(firstDelayMs);

    expect(new Date().getTime()).toBe(monday9pm.getTime());
    // Dès ce premier callback tardif, `102` ET `112` sont tous deux redevenus récurrents permanents (`repeats: true`),
    // aucune occurrence différée ne subsiste, et aucun minuteur résiduel ou réarmé n’existe !
    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 112)?.schedule).toEqual({
      on: { weekday: 2, hour: 20, minute: 0 },
      repeats: true,
    });
    expect(pendingQueue.some((n) => Boolean(n.schedule?.at))).toBe(false);
    expect(getDeferredWeeklyReconvergenceTimerCount()).toBe(0);
    expect(
      setTimeoutSpy.mock.calls.filter(([, delay]) => typeof delay === 'number' && delay > 0),
    ).toHaveLength(0);

    // Cas B : Même pratique le lundi à 08:15 (avec aussi un créneau du mardi à 09:30 `103`),
    // mais la suspension dure jusqu’au lendemain MARDI 1er déc. 2026 à 08:00 (après changement de jour, AVANT 09:30 et 20:00 !).
    pendingQueue = [];
    vi.setSystemTime(practiceAt);

    await applyWeeklyPlan(
      {
        review: { enabled: true, time: '09:30', days: [2, 3] as (2 | 3)[] },
        memorization: { enabled: true, time: '20:00', days: [2] as 2[] },
      },
      bodies,
      {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: true,
        now: practiceAt,
      },
    );
    expect(getDeferredWeeklyReconvergenceTimerCount()).toBe(2);

    setTimeoutSpy.mockClear();
    const tuesday8am = new Date(2026, 11, 1, 8, 0, 0, 0);
    vi.setSystemTime(new Date(tuesday8am.getTime() - firstDelayMs));
    await vi.advanceTimersByTimeAsync(firstDelayMs);

    expect(new Date().getTime()).toBe(tuesday8am.getTime());
    expect(readStoredCompletedToday(tuesday8am)).toBe(false);
    expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
      on: { weekday: 2, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 103)?.schedule).toEqual({
      on: { weekday: 3, hour: 9, minute: 30 },
      repeats: true,
    });
    expect(pendingQueue.find((n) => n.id === 112)?.schedule).toEqual({
      on: { weekday: 2, hour: 20, minute: 0 },
      repeats: true,
    });
    expect(pendingQueue.some((n) => Boolean(n.schedule?.at))).toBe(false);
    expect(getDeferredWeeklyReconvergenceTimerCount()).toBe(0);
    expect(
      setTimeoutSpy.mock.calls.filter(([, delay]) => typeof delay === 'number' && delay > 0),
    ).toHaveLength(0);
    setTimeoutSpy.mockRestore();
  });

  it('une désactivation pendant une reconvergence déjà en vol (à chaque attente native avant ou pendant schedule) n’est jamais annulée et ne recrée ni rappel 102 ni globallyEnabled: true', async () => {
    mocks.native = true;
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0); // Lundi 30 nov. 2026 08:15
    const reconvergeAt = new Date(2026, 10, 30, 10, 0, 0); // Lundi 30 nov. 2026 10:00 (après 09:30)

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };

    const createDeferredGate = <T>() => {
      let release!: (value: T) => void;
      let markEntered!: () => void;
      const entered = new Promise<void>((resolve) => {
        markEntered = resolve;
      });
      const promise = new Promise<T>((resolve) => {
        release = resolve;
      });
      return { entered, markEntered, promise, release };
    };

    const plan = {
      review: { enabled: true, time: '09:30', days: [2] as 2[] },
      memorization: { enabled: true, time: '20:00', days: [2] as 2[] },
    };

    const deactivators: Array<{
      label: string;
      deactivate: (service: NotificationService) => Promise<void> | void;
    }> = [
      {
        label: 'cancelWeeklyPlanNotifications',
        deactivate: async () => {
          await cancelWeeklyPlanNotifications();
        },
      },
      {
        label: 'applyWeeklyPlan(globalEnabled: false)',
        deactivate: async () => {
          await applyWeeklyPlan(plan, bodies, {
            globalEnabled: false,
            now: reconvergeAt,
          });
        },
      },
      {
        label: 'notificationService.cancelAll',
        deactivate: async (service) => {
          await service.cancelAll();
        },
      },
      {
        label: 'consent store setReminderEnabled(false) + cancelWeeklyPlanNotifications',
        deactivate: async () => {
          useAppearanceStore.setState({ reminderEnabled: true });
          useAppearanceStore.getState().setReminderEnabled(false);
          await cancelWeeklyPlanNotifications();
        },
      },
    ];

    const reconvergeStages = ['getPending', 'cancel', 'schedule'] as const;

    for (const stage of reconvergeStages) {
      for (const { label, deactivate } of deactivators) {
        localStorage.clear();
        clearDeferredWeeklyReconvergenceTimers();
        useAppearanceStore.setState({ reminderEnabled: true });
        const service = new NotificationService();

        let pendingQueue: SimNotif[] = [{ id: 999, title: 'Foreign', body: 'keep' }];
        let pauseNextStage = false;
        let scheduleCallsWhileReconverging = 0;
        const gate = createDeferredGate<void>();

        mocks.getPending.mockImplementation(async () => {
          if (pauseNextStage && stage === 'getPending') {
            pauseNextStage = false;
            gate.markEntered();
            await gate.promise;
          }
          return {
            notifications: pendingQueue.map((n) => ({ ...n })),
          };
        });
        mocks.cancel.mockImplementation(async (opts?: { notifications: Array<{ id: number }> }) => {
          const removeFromQueue = () => {
            const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
            pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));
          };
          if (pauseNextStage && stage === 'cancel') {
            pauseNextStage = false;
            gate.markEntered();
            await gate.promise;
            removeFromQueue();
            return;
          }
          removeFromQueue();
        });
        mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
          const applySchedule = () => {
            const incoming = (opts?.notifications ?? []) as SimNotif[];
            const incomingIds = new Set(incoming.map((n) => n.id));
            pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
          };
          if (pauseNextStage && stage === 'schedule') {
            pauseNextStage = false;
            scheduleCallsWhileReconverging += 1;
            gate.markEntered();
            await gate.promise;
            applySchedule();
            return { notifications: [] };
          }
          scheduleCallsWhileReconverging += 1;
          applySchedule();
          return { notifications: [] };
        });

        // Programme initialement les rappels différés à 08:15 (lundi complété)
        await applyWeeklyPlan(plan, bodies, {
          globalEnabled: true,
          quietHoursGuard: true,
          completedToday: true,
          now: practiceAt,
        });
        expect(pendingQueue.some((n) => n.id === 102)).toBe(true);
        expect(loadWeeklyPlanCapacityState()?.globallyEnabled).toBe(true);

        // Lance la reconvergence à 10:00 et la suspend exactement à `stage`
        scheduleCallsWhileReconverging = 0;
        pauseNextStage = true;
        const inFlightReconvergence = reconvergeDeferredWeeklyReminders(reconvergeAt);
        await gate.entered;

        // Désactive pendant que la reconvergence est suspendue à l’attente native
        await deactivate(service);
        expect(pendingQueue.filter((n) => isWeeklyReminderId(n.id))).toEqual([]);
        expect(loadWeeklyPlanCapacityState()?.globallyEnabled).toBe(false);

        // Reprend la reconvergence suspendue : elle ne doit NI recréer `102`/`112`, NI réécrire `globallyEnabled: true`, NI réarmer de minuteur
        gate.release();
        const result = await inFlightReconvergence;

        expect(result, `${stage} via ${label}`).toBeNull();
        if (stage !== 'schedule') {
          expect(scheduleCallsWhileReconverging, `${stage} via ${label}`).toBe(0);
        }
        expect(
          pendingQueue.find((n) => n.id === 102),
          `${stage} via ${label}`,
        ).toBeUndefined();
        expect(
          pendingQueue.filter((n) => isWeeklyReminderId(n.id)),
          `${stage} via ${label}`,
        ).toEqual([]);
        expect(
          pendingQueue.map((n) => n.id),
          `${stage} via ${label}`,
        ).toEqual([999]);
        expect(loadWeeklyPlanCapacityState()?.globallyEnabled, `${stage} via ${label}`).toBe(false);
        expect(getDeferredWeeklyReconvergenceTimerCount(), `${stage} via ${label}`).toBe(0);
      }
    }
  });

  it('une désactivation intervenant à chaque attente native avant (ou pendant) schedule dans applyWeeklyPlan empêche toute programmation tardive et préserve globallyEnabled: false', async () => {
    mocks.native = true;
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0);

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };

    const plan = {
      review: { enabled: true, time: '09:30', days: [2, 7] as (2 | 7)[] },
      memorization: { enabled: true, time: '20:00', days: [2] as 2[] },
    };

    const applyStages = ['requestPermissions', 'getPending', 'cancel', 'schedule'] as const;

    for (const stage of applyStages) {
      localStorage.clear();
      clearDeferredWeeklyReconvergenceTimers();
      useAppearanceStore.setState({ reminderEnabled: true });

      let pendingQueue: SimNotif[] = [
        {
          id: 102,
          title: 'VersyFlow',
          body: 'existing-weekly',
          schedule: { on: { weekday: 2, hour: 9, minute: 0 }, repeats: true },
        },
        { id: 999, title: 'Foreign', body: 'keep' },
      ];

      let pauseStage = true;
      let scheduleInvocations = 0;
      let releaseStage!: () => void;
      let markEntered!: () => void;
      const enteredStage = new Promise<void>((resolve) => {
        markEntered = resolve;
      });
      const stageGate = new Promise<void>((resolve) => {
        releaseStage = resolve;
      });

      mocks.requestPermissions.mockImplementation(async () => {
        if (pauseStage && stage === 'requestPermissions') {
          pauseStage = false;
          markEntered();
          await stageGate;
        }
        return { display: 'granted' };
      });
      mocks.getPending.mockImplementation(async () => {
        if (pauseStage && stage === 'getPending') {
          pauseStage = false;
          markEntered();
          await stageGate;
        }
        return {
          notifications: pendingQueue.map((n) => ({ ...n })),
        };
      });
      mocks.cancel.mockImplementation(async (opts?: { notifications: Array<{ id: number }> }) => {
        const removeIds = () => {
          const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
          pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));
        };
        if (pauseStage && stage === 'cancel') {
          pauseStage = false;
          markEntered();
          await stageGate;
          removeIds();
          return;
        }
        removeIds();
      });
      mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
        scheduleInvocations += 1;
        const applyIncoming = () => {
          const incoming = (opts?.notifications ?? []) as SimNotif[];
          const incomingIds = new Set(incoming.map((n) => n.id));
          pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
        };
        if (pauseStage && stage === 'schedule') {
          pauseStage = false;
          markEntered();
          await stageGate;
          applyIncoming();
          return { notifications: [] };
        }
        applyIncoming();
        return { notifications: [] };
      });

      const inFlightApply = applyWeeklyPlan(plan, bodies, {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: true,
        now: practiceAt,
      });
      await enteredStage;

      // La désactivation intervient pendant l’attente native `stage`
      await cancelWeeklyPlanNotifications();

      releaseStage();
      await inFlightApply;

      if (stage !== 'schedule') {
        expect(scheduleInvocations, `applyWeeklyPlan paused at ${stage}`).toBe(0);
      }
      expect(
        pendingQueue.filter((n) => isWeeklyReminderId(n.id)),
        `applyWeeklyPlan paused at ${stage}`,
      ).toEqual([]);
      expect(
        pendingQueue.map((n) => n.id),
        `applyWeeklyPlan paused at ${stage}`,
      ).toEqual([999]);
      expect(
        loadWeeklyPlanCapacityState()?.globallyEnabled,
        `applyWeeklyPlan paused at ${stage}`,
      ).toBe(false);
      expect(getDeferredWeeklyReconvergenceTimerCount(), `applyWeeklyPlan paused at ${stage}`).toBe(
        0,
      );

      // Et une réactivation explicite ultérieure reprogramme proprement et repasse `globallyEnabled` à `true`
      const reenableOutcome = await applyWeeklyPlan(plan, bodies, {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: false,
        now: practiceAt,
      });
      expect(reenableOutcome, `re-enable after ${stage}`).toBe('native');
      expect(loadWeeklyPlanCapacityState()?.globallyEnabled, `re-enable after ${stage}`).toBe(true);
      expect(
        pendingQueue.some((n) => n.id === 102),
        `re-enable after ${stage}`,
      ).toBe(true);
    }
  });

  it('une désactivation globale ou hebdomadaire intervenant à chaque attente native avant (ou pendant) schedule dans syncIntelligentSchedule ne reprogramme jamais d’alarme obsolète', async () => {
    mocks.native = true;
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0);

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };

    const plan = {
      review: { enabled: true, time: '09:30', days: [2] as 2[] },
      memorization: { enabled: true, time: '20:00', days: [2] as 2[] },
    };

    const syncStages = ['getPending', 'cancel', 'checkPermissions', 'schedule'] as const;

    for (const stage of syncStages) {
      localStorage.clear();
      clearDeferredWeeklyReconvergenceTimers();
      useAppearanceStore.setState({ reminderEnabled: true });
      localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(plan));

      let pendingQueue: SimNotif[] = [
        { id: 201, title: 'VersyFlow', body: 'old-adaptive' },
        {
          id: 102,
          title: 'VersyFlow',
          body: 'old-weekly',
          schedule: { on: { weekday: 2, hour: 9, minute: 30 }, repeats: true },
        },
        { id: 999, title: 'Foreign', body: 'keep' },
      ];

      let pauseStage = true;
      let scheduleInvocations = 0;
      let releaseStage!: () => void;
      let markEntered!: () => void;
      const enteredStage = new Promise<void>((resolve) => {
        markEntered = resolve;
      });
      const stageGate = new Promise<void>((resolve) => {
        releaseStage = resolve;
      });

      mocks.getPending.mockImplementation(async () => {
        if (pauseStage && stage === 'getPending') {
          pauseStage = false;
          markEntered();
          await stageGate;
        }
        return {
          notifications: pendingQueue.map((n) => ({ ...n })),
        };
      });
      mocks.cancel.mockImplementation(async (opts?: { notifications: Array<{ id: number }> }) => {
        const removeIds = () => {
          const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
          pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));
        };
        if (pauseStage && stage === 'cancel') {
          pauseStage = false;
          markEntered();
          await stageGate;
          removeIds();
          return;
        }
        removeIds();
      });
      mocks.checkPermissions.mockImplementation(async () => {
        if (pauseStage && stage === 'checkPermissions') {
          pauseStage = false;
          markEntered();
          await stageGate;
        }
        return { display: 'granted' };
      });
      mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
        scheduleInvocations += 1;
        const applyIncoming = () => {
          const incoming = (opts?.notifications ?? []) as SimNotif[];
          const incomingIds = new Set(incoming.map((n) => n.id));
          pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
        };
        if (pauseStage && stage === 'schedule') {
          pauseStage = false;
          markEntered();
          await stageGate;
          applyIncoming();
          return { notifications: [] };
        }
        applyIncoming();
        return { notifications: [] };
      });

      const service = new NotificationService();
      const inFlightSync = service.syncIntelligentSchedule({
        settings: {
          enabled: true,
          time: '09:30',
          cadence: 'daily',
          adaptiveSpacing: false,
          quietHoursGuard: true,
        },
        now: practiceAt,
        locale: 'fr',
      });
      await enteredStage;

      // Désactivation globale du consentement + annulation pendant l’attente native `stage`
      saveAdaptiveReminderSettings({
        enabled: false,
        frequency: 1,
        time: '09:30',
        adaptiveSpacing: false,
        quietHoursGuard: true,
        cadence: 'daily',
      });
      await service.cancelAll();

      releaseStage();
      await inFlightSync;

      if (stage !== 'schedule') {
        expect(scheduleInvocations, `syncIntelligentSchedule paused at ${stage}`).toBe(0);
      }
      expect(
        pendingQueue.map((n) => n.id),
        `syncIntelligentSchedule paused at ${stage}`,
      ).toEqual([999]);
      expect(
        loadWeeklyPlanCapacityState()?.globallyEnabled,
        `syncIntelligentSchedule paused at ${stage}`,
      ).toBe(false);
      expect(
        getDeferredWeeklyReconvergenceTimerCount(),
        `syncIntelligentSchedule paused at ${stage}`,
      ).toBe(0);
    }

    // Et si seule `cancelWeeklyPlanNotifications()` intervient pendant `checkPermissions` d’un `syncIntelligentSchedule` actif,
    // aucun rappel hebdomadaire n’est programmé et `globallyEnabled` reste `false`.
    localStorage.clear();
    clearDeferredWeeklyReconvergenceTimers();
    useAppearanceStore.setState({ reminderEnabled: true });
    localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(plan));

    let weeklyOnlyQueue: SimNotif[] = [
      {
        id: 102,
        title: 'VersyFlow',
        body: 'old-weekly',
        schedule: { on: { weekday: 2, hour: 9, minute: 30 }, repeats: true },
      },
      { id: 999, title: 'Foreign', body: 'keep' },
    ];
    let pauseCheckPerm = true;
    let releaseCheckPerm!: () => void;
    let markCheckPerm!: () => void;
    const enteredCheckPerm = new Promise<void>((r) => {
      markCheckPerm = r;
    });
    const checkPermGate = new Promise<void>((r) => {
      releaseCheckPerm = r;
    });

    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: weeklyOnlyQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      weeklyOnlyQueue = weeklyOnlyQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });
    mocks.checkPermissions.mockImplementation(async () => {
      if (pauseCheckPerm) {
        pauseCheckPerm = false;
        markCheckPerm();
        await checkPermGate;
      }
      return { display: 'granted' };
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const incoming = (opts?.notifications ?? []) as SimNotif[];
      const incomingIds = new Set(incoming.map((n) => n.id));
      weeklyOnlyQueue = [...weeklyOnlyQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
      return Promise.resolve({ notifications: [] });
    });

    const service = new NotificationService();
    const inFlightSyncWeeklyCancel = service.syncIntelligentSchedule({
      settings: {
        enabled: true,
        time: '09:30',
        cadence: 'daily',
        adaptiveSpacing: false,
        quietHoursGuard: true,
      },
      now: practiceAt,
      locale: 'fr',
    });
    await enteredCheckPerm;
    await cancelWeeklyPlanNotifications();
    releaseCheckPerm();
    await inFlightSyncWeeklyCancel;

    expect(weeklyOnlyQueue.filter((n) => isWeeklyReminderId(n.id))).toEqual([]);
    expect(loadWeeklyPlanCapacityState()?.globallyEnabled).toBe(false);
    expect(getDeferredWeeklyReconvergenceTimerCount()).toBe(0);
  });

  it('une désactivation immédiate (avant la première attente native) ou à chaque attente de scheduleDailyReminders ne laisse aucune notification résiduelle', async () => {
    mocks.native = true;
    const practiceAt = new Date(2026, 10, 30, 8, 15, 0);
    const reconvergeAt = new Date(2026, 10, 30, 10, 0, 0);

    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };

    const plan = {
      review: { enabled: true, time: '09:30', days: [2] as 2[] },
      memorization: { enabled: false, time: '19:00', days: [] },
    };

    // 1. Préemption synchrone immédiate (pendant `import(...)` / `reconvergenceChain`, avant tout appel natif)
    let pendingQueue: SimNotif[] = [{ id: 999, title: 'Foreign', body: 'keep' }];
    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: pendingQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });
    mocks.schedule.mockImplementation((opts?: { notifications: unknown[] }) => {
      const incoming = (opts?.notifications ?? []) as SimNotif[];
      const incomingIds = new Set(incoming.map((n) => n.id));
      pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
      return Promise.resolve({ notifications: [] });
    });

    await applyWeeklyPlan(plan, bodies, {
      globalEnabled: true,
      completedToday: true,
      now: practiceAt,
    });
    expect(pendingQueue.some((n) => n.id === 102)).toBe(true);

    const r1 = reconvergeDeferredWeeklyReminders(reconvergeAt);
    const r2 = reconvergeDeferredWeeklyReminders(reconvergeAt);
    const applyImmediate = applyWeeklyPlan(plan, bodies, {
      globalEnabled: true,
      completedToday: false,
      now: reconvergeAt,
    });
    await cancelWeeklyPlanNotifications();
    await Promise.all([r1, r2, applyImmediate]);

    expect(pendingQueue.map((n) => n.id)).toEqual([999]);
    expect(loadWeeklyPlanCapacityState()?.globallyEnabled).toBe(false);
    expect(getDeferredWeeklyReconvergenceTimerCount()).toBe(0);

    // 2. `scheduleDailyReminders` interrompu à chacune de ses attentes natives avant/pendant `schedule`
    const dailyStages = [
      'getPending-cancel',
      'cancel',
      'checkPermissions',
      'requestPermissions',
      'getPending-budget',
      'schedule',
    ] as const;

    for (const stage of dailyStages) {
      localStorage.clear();
      clearDeferredWeeklyReconvergenceTimers();
      pendingQueue = [
        { id: 1, title: 'VersyFlow', body: 'old-daily' },
        { id: 999, title: 'Foreign', body: 'keep' },
      ];

      let getPendingCount = 0;
      let pauseStage = true;
      let releaseStage!: () => void;
      let markEntered!: () => void;
      const enteredStage = new Promise<void>((r) => {
        markEntered = r;
      });
      const stageGate = new Promise<void>((r) => {
        releaseStage = r;
      });

      mocks.getPending.mockImplementation(async () => {
        getPendingCount += 1;
        if (
          pauseStage &&
          ((stage === 'getPending-cancel' && getPendingCount === 1) ||
            (stage === 'getPending-budget' && getPendingCount === 2))
        ) {
          pauseStage = false;
          markEntered();
          await stageGate;
        }
        return {
          notifications: pendingQueue.map((n) => ({ ...n })),
        };
      });
      mocks.cancel.mockImplementation(async (opts?: { notifications: Array<{ id: number }> }) => {
        const removeIds = () => {
          const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
          pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));
        };
        if (pauseStage && stage === 'cancel') {
          pauseStage = false;
          markEntered();
          await stageGate;
          removeIds();
          return;
        }
        removeIds();
      });
      mocks.checkPermissions.mockImplementation(async () => {
        if (pauseStage && stage === 'checkPermissions') {
          pauseStage = false;
          markEntered();
          await stageGate;
        }
        return {
          display: stage === 'requestPermissions' ? 'prompt' : 'granted',
        };
      });
      mocks.requestPermissions.mockImplementation(async () => {
        if (pauseStage && stage === 'requestPermissions') {
          pauseStage = false;
          markEntered();
          await stageGate;
        }
        return { display: 'granted' };
      });
      mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
        const applyIncoming = () => {
          const incoming = (opts?.notifications ?? []) as SimNotif[];
          const incomingIds = new Set(incoming.map((n) => n.id));
          pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
        };
        if (pauseStage && stage === 'schedule') {
          pauseStage = false;
          markEntered();
          await stageGate;
          applyIncoming();
          return { notifications: [] };
        }
        applyIncoming();
        return { notifications: [] };
      });

      const service = new NotificationService();
      const inFlightDaily = service.scheduleDailyReminders(
        { enabled: true, frequency: 2, time: '08:00' },
        'daily-body',
      );
      await enteredStage;
      await service.scheduleDailyReminders({ enabled: false, frequency: 2, time: '08:00' });
      releaseStage();
      const scheduled = await inFlightDaily;

      expect(scheduled, `scheduleDailyReminders paused at ${stage}`).toEqual([]);
      expect(
        pendingQueue.map((n) => n.id),
        `scheduleDailyReminders paused at ${stage}`,
      ).toEqual([999]);
      expect(
        loadWeeklyPlanCapacityState()?.globallyEnabled,
        `scheduleDailyReminders paused at ${stage}`,
      ).toBe(false);
    }
  });

  it('réconcilie les mutations natives concurrentes hors ordre : schedule/schedule (09 h puis 10 h), cancel/schedule, désactivation puis réactivation, et appels inter-services', async () => {
    mocks.native = true;
    type SimNotif = {
      id: number;
      title?: string;
      body?: string;
      schedule?: {
        on?: { weekday?: number; hour?: number; minute?: number };
        at?: Date;
        repeats?: boolean;
      };
    };
    let pendingQueue: SimNotif[] = [];

    const makePlanAt = (time: string) => ({
      review: { enabled: true, time, days: [2] as 2[] },
      memorization: { enabled: false, time: '19:00', days: [] },
    });

    // 1. `schedule` / `schedule` : une ancienne planification à 09:00 finit son `schedule` APRÈS la nouvelle à 10:00
    {
      let releaseSlowSchedule09h!: () => void;
      const slowSchedule09hGate = new Promise<void>((resolve) => {
        releaseSlowSchedule09h = resolve;
      });
      let enteredSlowSchedule09h!: () => void;
      const onEnteredSlowSchedule09h = new Promise<void>((resolve) => {
        enteredSlowSchedule09h = resolve;
      });
      let interceptFirstSchedule = true;

      mocks.getPending.mockImplementation(() =>
        Promise.resolve({
          notifications: [...pendingQueue],
        }),
      );
      mocks.requestPermissions.mockResolvedValue({ display: 'granted' });
      mocks.checkPermissions.mockResolvedValue({ display: 'granted' });
      mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
        const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
        pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

        return Promise.resolve(undefined);
      });
      mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
        const incoming = (opts?.notifications ?? []) as SimNotif[];
        const applyIncoming = () => {
          const incomingIds = new Set(incoming.map((n) => n.id));
          pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
        };
        if (interceptFirstSchedule) {
          interceptFirstSchedule = false;
          enteredSlowSchedule09h();
          await slowSchedule09hGate;
          applyIncoming();
          return { notifications: [] };
        }
        applyIncoming();
        return { notifications: [] };
      });

      const slow09hPromise = applyWeeklyPlan(makePlanAt('09:00'), bodies, {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: false,
      });
      await onEnteredSlowSchedule09h;

      // La nouvelle planification à 10:00 s’exécute et termine avant la fin du `schedule` à 09:00
      await applyWeeklyPlan(makePlanAt('10:00'), bodies, {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: false,
      });
      expect(pendingQueue.find((n) => n.id === 102)?.schedule?.on?.hour).toBe(10);

      // L’ancien `schedule` à 09:00 se termine en retard : la réconciliation restaure 10:00 !
      releaseSlowSchedule09h();
      await slow09hPromise;

      expect(loadWeeklyPlan().review.time).toBe('10:00');
      expect(pendingQueue.filter((n) => n.id === 102)).toHaveLength(1);
      expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
        on: { weekday: 2, hour: 10, minute: 0 },
        repeats: true,
      });
    }

    // 2. `cancel` / `schedule` : un `cancel` lent d’une opération antérieure se termine APRÈS le `schedule` d’une nouvelle planification à 11:00
    {
      let releaseSlowCancel!: () => void;
      const slowCancelGate = new Promise<void>((resolve) => {
        releaseSlowCancel = resolve;
      });
      let enteredSlowCancel!: () => void;
      const onEnteredSlowCancel = new Promise<void>((resolve) => {
        enteredSlowCancel = resolve;
      });
      let interceptFirstCancel = true;

      mocks.cancel.mockImplementation(async (opts?: { notifications: Array<{ id: number }> }) => {
        const applyCancel = () => {
          const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
          pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));
        };
        if (interceptFirstCancel) {
          interceptFirstCancel = false;
          enteredSlowCancel();
          await slowCancelGate;
          applyCancel();
          return;
        }
        applyCancel();
      });

      const opWithSlowCancel = applyWeeklyPlan(makePlanAt('09:30'), bodies, {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: false,
      });
      await onEnteredSlowCancel;

      await applyWeeklyPlan(makePlanAt('11:00'), bodies, {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: false,
      });

      releaseSlowCancel();
      await opWithSlowCancel;

      expect(loadWeeklyPlan().review.time).toBe('11:00');
      expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
        on: { weekday: 2, hour: 11, minute: 0 },
        repeats: true,
      });
    }

    // 3. Désactivation puis réactivation : un `cancel` lent de `cancelWeeklyPlanNotifications()` (et `cancelAll()`)
    // se termine APRÈS la réactivation à 10:30 -> le rappel réactivé est préservé sur l’appareil !
    {
      let releaseDisableCancel!: () => void;
      const disableCancelGate = new Promise<void>((resolve) => {
        releaseDisableCancel = resolve;
      });
      let enteredDisableCancel!: () => void;
      const onEnteredDisableCancel = new Promise<void>((resolve) => {
        enteredDisableCancel = resolve;
      });
      let interceptDisableCancel = true;

      mocks.cancel.mockImplementation(async (opts?: { notifications: Array<{ id: number }> }) => {
        const applyCancel = () => {
          const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
          pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));
        };
        if (interceptDisableCancel) {
          interceptDisableCancel = false;
          enteredDisableCancel();
          await disableCancelGate;
          applyCancel();
          return;
        }
        applyCancel();
      });

      const slowDisable = cancelWeeklyPlanNotifications();
      await onEnteredDisableCancel;

      await applyWeeklyPlan(makePlanAt('10:30'), bodies, {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: false,
      });

      releaseDisableCancel();
      await slowDisable;

      expect(loadWeeklyPlanCapacityState()?.globallyEnabled).toBe(true);
      expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
        on: { weekday: 2, hour: 10, minute: 30 },
        repeats: true,
      });
    }

    // 4. Appels concurrents inter-services : `NotificationService.syncIntelligentSchedule` (avec ancien planning 10:30)
    // dont le `schedule` lent se termine APRÈS un `applyWeeklyPlan` à 14:00 + `scheduleDailyReminders` (08:00 vs 12:15)
    {
      const service = new NotificationService();
      let releaseSlowSyncSchedule!: () => void;
      const slowSyncScheduleGate = new Promise<void>((resolve) => {
        releaseSlowSyncSchedule = resolve;
      });
      let enteredSlowSyncSchedule!: () => void;
      const onEnteredSlowSyncSchedule = new Promise<void>((resolve) => {
        enteredSlowSyncSchedule = resolve;
      });
      let interceptSyncSchedule = true;

      mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
        const incoming = (opts?.notifications ?? []) as SimNotif[];
        const applyIncoming = () => {
          const incomingIds = new Set(incoming.map((n) => n.id));
          pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
        };
        if (interceptSyncSchedule && incoming.some((n) => n.id >= 201 && n.id <= 298)) {
          interceptSyncSchedule = false;
          enteredSlowSyncSchedule();
          await slowSyncScheduleGate;
          applyIncoming();
          return { notifications: [] };
        }
        applyIncoming();
        return { notifications: [] };
      });

      const slowSync = service.syncIntelligentSchedule({
        settings: { enabled: true, cadence: 'adaptive', time: '09:00', quietHoursGuard: true },
        locale: 'fr',
        now: new Date(2026, 10, 30, 8, 0, 0),
      });
      await onEnteredSlowSyncSchedule;

      // Pendant que `syncIntelligentSchedule` est suspendu dans `schedule`, l’utilisateur change son planning hebdo à 14:00
      await applyWeeklyPlan(makePlanAt('14:00'), bodies, {
        globalEnabled: true,
        quietHoursGuard: true,
        completedToday: false,
        now: new Date(2026, 10, 30, 8, 0, 0),
      });

      releaseSlowSyncSchedule();
      await slowSync;

      expect(loadWeeklyPlan().review.time).toBe('14:00');
      expect(pendingQueue.some((n) => n.id >= 201 && n.id <= 298)).toBe(true);
      expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
        on: { weekday: 2, hour: 14, minute: 0 },
        repeats: true,
      });
      expect(pendingQueue.length).toBeLessThanOrEqual(64);

      // Et concurrence `scheduleDailyReminders(08:00)` lent vs `scheduleDailyReminders(12:15)` rapide
      let releaseSlowDaily08h!: () => void;
      const slowDaily08hGate = new Promise<void>((resolve) => {
        releaseSlowDaily08h = resolve;
      });
      let enteredSlowDaily08h!: () => void;
      const onEnteredSlowDaily08h = new Promise<void>((resolve) => {
        enteredSlowDaily08h = resolve;
      });
      let interceptDaily08h = true;

      mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
        const incoming = (opts?.notifications ?? []) as SimNotif[];
        const applyIncoming = () => {
          const incomingIds = new Set(incoming.map((n) => n.id));
          pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
        };
        if (interceptDaily08h && incoming.some((n) => n.id === 1)) {
          interceptDaily08h = false;
          enteredSlowDaily08h();
          await slowDaily08hGate;
          applyIncoming();
          return { notifications: [] };
        }
        applyIncoming();
        return { notifications: [] };
      });

      const slowDaily = service.scheduleDailyReminders(
        { enabled: true, frequency: 1, time: '08:00' },
        'daily-08',
      );
      await onEnteredSlowDaily08h;

      await service.scheduleDailyReminders(
        { enabled: true, frequency: 1, time: '12:15' },
        'daily-1215',
      );

      releaseSlowDaily08h();
      await slowDaily;

      expect(pendingQueue.find((n) => n.id === 1)?.schedule).toEqual({
        on: { hour: 12, minute: 15 },
        repeats: true,
      });
    }
  });

  it('dans reconcileNativeNotifications, recalcule à l’heure réelle d’exécution et avec l’état de pratique courant (réponse native retardée après le second créneau du même jour, après changement de jour, ou après pratique survenue en vol)', async () => {
    // Le singleton du mock store peut conserver des pratiques d’autres tests ;
    // ce scénario doit démarrer sans historique avant de simuler sa pratique ciblée.
    mockDb.clearCollection('memorization_records');
    mockDb.clearCollection('memorization_record_aliases');
    mockDb.clearCollection('review_logs');
    mocks.native = true;
    mocks.mock = false;
    const bodies = { review: 'Révision', memorization: 'Mémorisation' };

    type SimNotif = { id: number; schedule?: Record<string, unknown> };
    let pendingQueue: SimNotif[] = [];

    mocks.getPending.mockImplementation(() =>
      Promise.resolve({
        notifications: pendingQueue.map((n) => ({ ...n })),
      }),
    );
    mocks.cancel.mockImplementation((opts?: { notifications: Array<{ id: number }> }) => {
      const ids = new Set((opts?.notifications ?? []).map((n) => n.id));
      pendingQueue = pendingQueue.filter((n) => !ids.has(n.id));

      return Promise.resolve(undefined);
    });

    vi.useFakeTimers();
    try {
      // 1. Contre-exemple exact : deux programmations lancées le lundi 30 nov. 2026 à 08:15
      // (`completedToday: true`) avec deux créneaux du lundi (`09:30` ID 102 et `20:00` ID 112).
      // La réponse native lente de la 1re programmation n’aboutit qu’à 21:00 (après 09:30 et 20:00),
      // déclenchant `reconcileNativeNotifications()` à 21:00 -> les deux créneaux DOIVENT être
      // récurrents (`{ on, repeats: true }`), sans aucun one-shot différé ni minuteur résiduel !
      {
        pendingQueue = [];
        vi.setSystemTime(new Date(2026, 10, 30, 8, 15, 0));

        const mondayDualSlotsPlan = normalizeWeeklyPlan({
          review: { enabled: true, time: '09:30', days: [2] },
          memorization: { enabled: true, time: '20:00', days: [2] },
        });

        let releaseDelayedSchedule!: () => void;
        const delayedScheduleGate = new Promise<void>((resolve) => {
          releaseDelayedSchedule = resolve;
        });
        let notifyEnteredDelayedSchedule!: () => void;
        const enteredDelayedSchedule = new Promise<void>((resolve) => {
          notifyEnteredDelayedSchedule = resolve;
        });
        let interceptFirstSchedule = true;

        mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
          const incoming = (opts?.notifications ?? []) as SimNotif[];
          const applyIncoming = () => {
            const incomingIds = new Set(incoming.map((n) => n.id));
            pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
          };
          if (interceptFirstSchedule) {
            interceptFirstSchedule = false;
            notifyEnteredDelayedSchedule();
            await delayedScheduleGate;
            applyIncoming();
            return { notifications: [] };
          }
          applyIncoming();
          return { notifications: [] };
        });

        const firstApply = applyWeeklyPlan(mondayDualSlotsPlan, bodies, {
          globalEnabled: true,
          quietHoursGuard: true,
          completedToday: true,
        });
        await enteredDelayedSchedule;

        // Deuxième programmation également lancée à 08:15 pendant que la première attend le natif :
        await applyWeeklyPlan(mondayDualSlotsPlan, bodies, {
          globalEnabled: true,
          quietHoursGuard: true,
          completedToday: true,
        });
        // À 08:15 avant la réponse retardée, la file contient les one-shots différés (+7j..+36j)
        expect(pendingQueue.find((n) => n.id === 102)?.schedule).toHaveProperty('at');
        expect(pendingQueue.find((n) => n.id === 112)?.schedule).toHaveProperty('at');

        // L’horloge avance jusqu’à 21:00 (après 09:30 ET 20:00) sans que les minuteurs JS aient tourné
        // (suspension OS), puis la réponse native retardée arrive à 21:00 :
        clearDeferredWeeklyReconvergenceTimers();
        vi.setSystemTime(new Date(2026, 10, 30, 21, 0, 0));
        releaseDelayedSchedule();
        await firstApply;

        expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
          on: { weekday: 2, hour: 9, minute: 30 },
          repeats: true,
        });
        expect(pendingQueue.find((n) => n.id === 112)?.schedule).toEqual({
          on: { weekday: 2, hour: 20, minute: 0 },
          repeats: true,
        });
        expect(pendingQueue.filter((n) => n.id >= 10000 && n.id <= 11399)).toHaveLength(0);
        expect(getDeferredWeeklyReconvergenceTimerCount()).toBe(0);
      }

      // 2. Réponse native retardée après un changement de jour calendaire (lundi 08:15 -> mardi 07:00) :
      // sans pratique mardi matin, `completedToday` redevient `false` pour mardi, donc NI les créneaux
      // du lundi (102, 112) NI les créneaux à venir du mardi (103 à 09:30, 113 à 20:00) ne sont différés !
      {
        pendingQueue = [];
        localStorage.clear();
        vi.setSystemTime(new Date(2026, 10, 30, 8, 15, 0));

        const monTuePlan = normalizeWeeklyPlan({
          review: { enabled: true, time: '09:30', days: [2, 3] },
          memorization: { enabled: true, time: '20:00', days: [2, 3] },
        });

        let releaseRolloverSchedule!: () => void;
        const rolloverScheduleGate = new Promise<void>((resolve) => {
          releaseRolloverSchedule = resolve;
        });
        let notifyEnteredRolloverSchedule!: () => void;
        const enteredRolloverSchedule = new Promise<void>((resolve) => {
          notifyEnteredRolloverSchedule = resolve;
        });
        let interceptFirst = true;

        mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
          const incoming = (opts?.notifications ?? []) as SimNotif[];
          const applyIncoming = () => {
            const incomingIds = new Set(incoming.map((n) => n.id));
            pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
          };
          if (interceptFirst) {
            interceptFirst = false;
            notifyEnteredRolloverSchedule();
            await rolloverScheduleGate;
            applyIncoming();
            return { notifications: [] };
          }
          applyIncoming();
          return { notifications: [] };
        });

        const firstApply = applyWeeklyPlan(monTuePlan, bodies, {
          globalEnabled: true,
          quietHoursGuard: true,
          completedToday: true,
        });
        await enteredRolloverSchedule;

        await applyWeeklyPlan(monTuePlan, bodies, {
          globalEnabled: true,
          quietHoursGuard: true,
          completedToday: true,
        });

        // Changement de jour : mardi 1er déc. 2026 à 07:00 (aucune pratique mardi)
        clearDeferredWeeklyReconvergenceTimers();
        vi.setSystemTime(new Date(2026, 11, 1, 7, 0, 0));
        releaseRolloverSchedule();
        await firstApply;

        expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
          on: { weekday: 2, hour: 9, minute: 30 },
          repeats: true,
        });
        expect(pendingQueue.find((n) => n.id === 112)?.schedule).toEqual({
          on: { weekday: 2, hour: 20, minute: 0 },
          repeats: true,
        });
        expect(pendingQueue.find((n) => n.id === 103)?.schedule).toEqual({
          on: { weekday: 3, hour: 9, minute: 30 },
          repeats: true,
        });
        expect(pendingQueue.find((n) => n.id === 113)?.schedule).toEqual({
          on: { weekday: 3, hour: 20, minute: 0 },
          repeats: true,
        });
        expect(pendingQueue.filter((n) => n.id >= 10000 && n.id <= 11399)).toHaveLength(0);
        expect(getDeferredWeeklyReconvergenceTimerCount()).toBe(0);
      }

      // 3. Pratique réalisée ENTRE le début des requêtes (lundi 08:00, `completedToday: false`)
      // et la réconciliation native retardée (lundi 08:45, après une pratique enregistrée à 08:30) :
      // `reconcileNativeNotifications()` lit l’état de pratique courant (`true`) et diffère 09:30 & 20:00 à +7j !
      {
        pendingQueue = [];
        localStorage.clear();
        vi.setSystemTime(new Date(2026, 10, 30, 8, 0, 0));

        const mondayPlan = normalizeWeeklyPlan({
          review: { enabled: true, time: '09:30', days: [2] },
          memorization: { enabled: true, time: '20:00', days: [2] },
        });

        let releasePracticeRaceSchedule!: () => void;
        const practiceRaceGate = new Promise<void>((resolve) => {
          releasePracticeRaceSchedule = resolve;
        });
        let notifyEnteredPracticeRace!: () => void;
        const enteredPracticeRace = new Promise<void>((resolve) => {
          notifyEnteredPracticeRace = resolve;
        });
        let interceptFirst = true;

        mocks.schedule.mockImplementation(async (opts?: { notifications: unknown[] }) => {
          const incoming = (opts?.notifications ?? []) as SimNotif[];
          const applyIncoming = () => {
            const incomingIds = new Set(incoming.map((n) => n.id));
            pendingQueue = [...pendingQueue.filter((n) => !incomingIds.has(n.id)), ...incoming];
          };
          if (interceptFirst) {
            interceptFirst = false;
            notifyEnteredPracticeRace();
            await practiceRaceGate;
            applyIncoming();
            return { notifications: [] };
          }
          applyIncoming();
          return { notifications: [] };
        });

        const firstApply = applyWeeklyPlan(mondayPlan, bodies, {
          globalEnabled: true,
          quietHoursGuard: true,
          completedToday: false,
        });
        await enteredPracticeRace;

        await applyWeeklyPlan(mondayPlan, bodies, {
          globalEnabled: true,
          quietHoursGuard: true,
          completedToday: false,
        });
        // À 08:00 avant pratique, 102 et 112 sont récurrents :
        expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
          on: { weekday: 2, hour: 9, minute: 30 },
          repeats: true,
        });

        // À 08:30 l’utilisateur réalise une pratique de mémorisation, puis à 08:45 la requête retardée se termine :
        vi.setSystemTime(new Date(2026, 10, 30, 8, 30, 0));
        const { getMemorizationService } = await import('@/services/memorization-service-factory');
        const { Rating } = await import('@/domains/fsrs');
        await getMemorizationService().recordLearningAttempt({
          bookId: 'psa',
          chapterNumber: 119,
          verseNumber: 105,
          translationId: 'lsg',
          bibleVerseReference: 'Psaume 119:105',
          bibleVerseText: 'Ta parole est une lampe à mes pieds.',
          rating: Rating.GOOD,
          modality: 'cloze',
          now: new Date(2026, 10, 30, 8, 30, 0).getTime(),
          attemptId: 'reconcile-live-practice-0830',
        });

        vi.setSystemTime(new Date(2026, 10, 30, 8, 45, 0));
        releasePracticeRaceSchedule();
        await firstApply;

        expect(pendingQueue.find((n) => n.id === 102)?.schedule).toEqual({
          at: new Date(2026, 11, 7, 9, 30, 0),
        });
        expect(pendingQueue.find((n) => n.id === 112)?.schedule).toEqual({
          at: new Date(2026, 11, 7, 20, 0, 0),
        });
        clearDeferredWeeklyReconvergenceTimers();
      }
    } finally {
      vi.useRealTimers();
    }
  });
});
