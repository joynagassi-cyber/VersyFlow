/**
 * Tests for StreakService — streak calculation and daily fact recording
 */

import { eventBus } from '@/domains/events';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { StreakService } from '@/services/streak-service';
import type { MemorizationService } from '@/domains/memorization/service';
import type { IStreakRepository } from '@/domains/streaks/repository';
import type { MemorizationRecord, ReviewLogEntry } from '@/domains/memorization/entities';
import { addCalendarDays, calendarDateToLocalDate, localDateKey } from '@/lib/calendar-day';

function makeMockMemorizationService(
  overrides: Partial<MemorizationService> = {},
): MemorizationService {
  return {
    getAllMemorized: vi.fn(async () => []),
    getReviewLogsForRecord: vi.fn(async () => []),
    ...overrides,
  } as unknown as MemorizationService;
}

function makeMockRepository(overrides: Partial<IStreakRepository> = {}): IStreakRepository {
  return {
    insert: vi.fn(async () => {}),
    getForDate: vi.fn(async () => null),
    ...overrides,
  };
}

function makeActivityRecord(
  id: string,
  timestamp: number,
  activityDate: string,
): MemorizationRecord {
  return {
    id,
    learnerProfileId: 'profile-1',
    bookId: 'joh',
    chapterNumber: 3,
    verseNumber: 16,
    translationId: 'lsg',
    bibleVerseReference: 'Jean 3:16',
    bibleVerseText: 'Texte de test',
    status: 'in-progress',
    fsrsState: {
      stability: 1,
      difficulty: 5,
      recallProbability: 0.9,
      lastInterval: 0,
      nextInterval: 1,
      elapsedDays: 0,
      repetitions: 1,
      requestedRetention: 0.9,
    },
    favorite: false,
    tags: [],
    createdAt: timestamp,
    createdLocalDate: activityDate,
    lastReviewedAt: timestamp,
    lastReviewedLocalDate: activityDate,
    nextReviewAt: timestamp + 86_400_000,
    reviewCount: 1,
    totalReviewMinutes: 0,
    wordPerformance: [],
  };
}

describe('StreakService', () => {
  let service: StreakService;
  let mockMemService: MemorizationService;
  let mockRepo: IStreakRepository;
  let mockUserIdResolver: ReturnType<typeof vi.fn<() => Promise<string | null>>>;

  beforeEach(() => {
    mockMemService = makeMockMemorizationService();
    mockRepo = makeMockRepository();
    mockUserIdResolver = vi.fn<() => Promise<string | null>>(async () => 'user-1');
    service = new StreakService(mockMemService, 'profile-1', mockRepo, mockUserIdResolver);
  });

  describe('calculateStreak()', () => {
    it('returns 0 when no records exist', async () => {
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([]);
      const streak = await service.calculateStreak();
      expect(streak).toBe(0);
    });

    it('returns 0 when records have no review timestamps', async () => {
      const record = {
        id: 'rec_1',
        lastReviewedAt: null,
      };
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([record as any]);
      vi.spyOn(mockMemService, 'getReviewLogsForRecord').mockResolvedValue([]);

      const streak = await service.calculateStreak();
      expect(streak).toBe(0);
    });

    it('calculates streak from recent activity', async () => {
      const now = Date.now();
      const today = localDateKey(now);

      const record = {
        id: 'rec_1',
        lastReviewedAt: now,
        lastReviewedLocalDate: today,
      };
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([record as any]);
      vi.spyOn(mockMemService, 'getReviewLogsForRecord').mockResolvedValue([
        { answeredAt: now, activityDate: today } as ReviewLogEntry,
      ]);

      const streak = await service.calculateStreak();
      // With activity today, streak should be at least 1
      expect(streak).toBeGreaterThanOrEqual(1);
    });

    it('breaks streak on gap day', async () => {
      const now = Date.now();
      const today = localDateKey(now);
      // Activity from 3 calendar days ago, gap yesterday
      const threeDaysAgo = addCalendarDays(today, -3);

      const record = {
        id: 'rec_1',
        lastReviewedAt: calendarDateToLocalDate(threeDaysAgo).getTime(),
        lastReviewedLocalDate: threeDaysAgo,
      };
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([record as any]);
      vi.spyOn(mockMemService, 'getReviewLogsForRecord').mockResolvedValue([]);

      const streak = await service.calculateStreak();
      // Should be 0 because yesterday (today-1) has no activity
      expect(streak).toBe(0);
    });

    it('keeps a saved activity day when the device timezone changes during travel', async () => {
      const previousTimezone = process.env.TZ;
      const now = Date.parse('2025-01-01T07:00:00.000Z');
      try {
        process.env.TZ = 'America/Los_Angeles';
        const recordedDay = localDateKey(now);
        expect(recordedDay).toBe('2024-12-31');

        process.env.TZ = 'Pacific/Kiritimati';
        vi.useFakeTimers();
        vi.setSystemTime(now);
        expect(localDateKey(now)).toBe('2025-01-01');

        vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([
          {
            id: 'rec_travel',
            lastReviewedAt: now,
            lastReviewedLocalDate: recordedDay,
          } as any,
        ]);
        vi.spyOn(mockMemService, 'getReviewLogsForRecord').mockResolvedValue([
          { answeredAt: now, activityDate: recordedDay } as ReviewLogEntry,
        ]);

        expect(await service.calculateStreak()).toBe(0);
      } finally {
        vi.useRealTimers();
        if (previousTimezone === undefined) delete process.env.TZ;
        else process.env.TZ = previousTimezone;
      }
    });

    it('keeps the invocation-day snapshot when activity loading crosses a timezone change', async () => {
      const previousTimezone = process.env.TZ;
      vi.useFakeTimers();
      try {
        process.env.TZ = 'America/Los_Angeles';
        const startedAt = Date.parse('2025-01-01T07:00:00.000Z');
        vi.setSystemTime(startedAt);
        const recordedDay = localDateKey(startedAt);
        expect(recordedDay).toBe('2024-12-31');

        let resolveRecords!: (records: MemorizationRecord[]) => void;
        const recordsPromise = new Promise<MemorizationRecord[]>((resolve) => {
          resolveRecords = resolve;
        });
        vi.spyOn(mockMemService, 'getAllMemorized').mockReturnValue(recordsPromise);

        const pending = service.calculateStreak();
        process.env.TZ = 'Pacific/Kiritimati';
        expect(localDateKey(Date.now())).toBe('2025-01-01');
        resolveRecords([makeActivityRecord('rec_snapshot', startedAt, recordedDay)]);

        expect(await pending).toBe(1);
      } finally {
        vi.useRealTimers();
        if (previousTimezone === undefined) delete process.env.TZ;
        else process.env.TZ = previousTimezone;
      }
    });

    it('handles service error gracefully', async () => {
      vi.spyOn(mockMemService, 'getAllMemorized').mockRejectedValue(new Error('db error'));
      const streak = await service.calculateStreak();
      expect(streak).toBe(0);
    });
  });

  describe('incrementStreak()', () => {
    it('returns false when streak is 0', async () => {
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([]);
      const result = await service.incrementStreak();
      expect(result).toBe(false);
    });

    it('records daily streak and emits event when streak > 0', async () => {
      const now = Date.now();
      const today = localDateKey(now);

      const record = {
        id: 'rec_1',
        lastReviewedAt: now,
        lastReviewedLocalDate: today,
      };
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([record as any]);
      vi.spyOn(mockMemService, 'getReviewLogsForRecord').mockResolvedValue([]);

      const result = await service.incrementStreak();
      expect(result).toBe(true);
      expect(mockRepo.insert).toHaveBeenCalled();
    });

    it('persists the captured civil date and timestamps the emitted event in order', async () => {
      const previousTimezone = process.env.TZ;
      vi.useFakeTimers();
      const emitSpy = vi.spyOn(eventBus, 'emit');
      try {
        process.env.TZ = 'America/Los_Angeles';
        const startedAt = Date.parse('2025-01-01T07:00:00.000Z');
        vi.setSystemTime(startedAt);
        const recordedDay = localDateKey(startedAt);
        const travelDay = '2025-01-01';

        let resolveRecords!: (records: MemorizationRecord[]) => void;
        const recordsPromise = new Promise<MemorizationRecord[]>((resolve) => {
          resolveRecords = resolve;
        });
        vi.spyOn(mockMemService, 'getAllMemorized').mockReturnValue(recordsPromise);

        let notifyIdentityWait!: () => void;
        const identityWaitStarted = new Promise<void>((resolve) => {
          notifyIdentityWait = resolve;
        });
        let resolveIdentity!: (userId: string | null) => void;
        mockUserIdResolver.mockImplementation(
          () =>
            new Promise<string | null>((resolve) => {
              resolveIdentity = resolve;
              notifyIdentityWait();
            }),
        );

        const pending = service.incrementStreak();
        process.env.TZ = 'Pacific/Kiritimati';
        resolveRecords([
          makeActivityRecord('rec_before-travel', startedAt, recordedDay),
          makeActivityRecord('rec_after-travel', startedAt, travelDay),
        ]);
        await identityWaitStarted;

        // Simulate storage/identity work completing after another local day.
        const completedAt = startedAt + 6 * 60 * 60 * 1000;
        vi.setSystemTime(completedAt);
        resolveIdentity('user-1');

        expect(await pending).toBe(true);
        expect(mockRepo.insert).toHaveBeenCalledWith(
          expect.objectContaining({ streakDate: recordedDay }),
        );
        const streakEvent = emitSpy.mock.calls.find(
          ([event]) => event.type === 'progress.streak_incremented',
        )?.[0];
        expect(streakEvent?.timestamp).toBe(completedAt);
      } finally {
        emitSpy.mockRestore();
        vi.useRealTimers();
        if (previousTimezone === undefined) delete process.env.TZ;
        else process.env.TZ = previousTimezone;
      }
    });

    it('emits STREAK_INCREMENTED domain event', async () => {
      const now = Date.now();
      const today = localDateKey(now);

      const record = {
        id: 'rec_1',
        lastReviewedAt: now,
        lastReviewedLocalDate: today,
      };
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([record as any]);
      vi.spyOn(mockMemService, 'getReviewLogsForRecord').mockResolvedValue([]);

      const emitSpy = vi.spyOn(eventBus, 'emit');

      await service.incrementStreak();
      expect(emitSpy).toHaveBeenCalled();

      const emittedEvent = emitSpy.mock.calls[0][0];
      expect(emittedEvent.type).toBe('progress.streak_incremented');
      expect((emittedEvent.payload as any).streakDelta).toBe(1);

      emitSpy.mockRestore();
    });

    it('returns false when repository is not provided', async () => {
      const serviceNoRepo = new StreakService(mockMemService, 'profile-1');
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([]);
      const result = await serviceNoRepo.incrementStreak();
      expect(result).toBe(false);
    });

    it('returns false when userId resolver returns null and no activity', async () => {
      const serviceNoUser = new StreakService(
        mockMemService,
        'profile-1',
        mockRepo,
        async () => null,
      );
      vi.spyOn(mockMemService, 'getAllMemorized').mockResolvedValue([]);
      vi.spyOn(mockMemService, 'getReviewLogsForRecord').mockResolvedValue([]);

      const result = await serviceNoUser.incrementStreak();
      // Returns false because calculateStreak returns 0 with no records
      expect(result).toBe(false);
    });

    it('handles service error gracefully', async () => {
      vi.spyOn(mockMemService, 'getAllMemorized').mockRejectedValue(new Error('db error'));
      const result = await service.incrementStreak();
      expect(result).toBe(false);
    });
  });

  describe('recordDailyStreak()', () => {
    it('does nothing when no repository', async () => {
      const serviceNoRepo = new StreakService(mockMemService, 'profile-1');
      await serviceNoRepo.recordDailyStreak({ reviewsCompleted: 5 });
      expect(mockRepo.insert).not.toHaveBeenCalled();
    });

    it('does nothing when no userId resolver', async () => {
      const serviceNoResolver = new StreakService(mockMemService, 'profile-1', mockRepo);
      await serviceNoResolver.recordDailyStreak({ reviewsCompleted: 5 });
      expect(mockRepo.insert).not.toHaveBeenCalled();
    });

    it('does nothing when userId resolver returns null', async () => {
      const serviceNoUser = new StreakService(
        mockMemService,
        'profile-1',
        mockRepo,
        async () => null,
      );
      await serviceNoUser.recordDailyStreak({ reviewsCompleted: 5 });
      expect(mockRepo.insert).not.toHaveBeenCalled();
    });

    it('inserts record with correct fields', async () => {
      const insertSpy = vi.spyOn(mockRepo, 'insert').mockResolvedValue(undefined);
      await service.recordDailyStreak({
        versesMemorized: 3,
        reviewsCompleted: 10,
        sessionDurationMinutes: 30,
      });

      expect(insertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          versesMemorized: 3,
          reviewsCompleted: 10,
          sessionDurationMinutes: 30,
        }),
      );
    });

    it('uses defaults when input is undefined', async () => {
      const insertSpy = vi.spyOn(mockRepo, 'insert').mockResolvedValue(undefined);
      await service.recordDailyStreak();

      expect(insertSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          versesMemorized: 0,
          reviewsCompleted: 0,
          sessionDurationMinutes: 0,
        }),
      );
    });

    it('uses today date in YYYY-MM-DD format', async () => {
      const insertSpy = vi.spyOn(mockRepo, 'insert').mockResolvedValue(undefined);
      await service.recordDailyStreak();

      const callArgs = insertSpy.mock.calls[0][0];
      expect(callArgs.streakDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(callArgs.streakDate).toBe(localDateKey(Date.now()));
    });
  });
});
