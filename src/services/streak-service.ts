import { createUuid } from '@/lib/uuid';
/**
 * StreakService — Calculate and track learning streaks
 * Extracted from ProgressService (C8 deepening)
 *
 * P2-4: in addition to computing the streak from the record/review history,
 * the service now persists a daily `streaks` fact (insertOnly, local write →
 * server sync) so the streak survives reload and is visible across devices.
 */

import { eventBus, DomainEventTypes } from '@/domains';
import type { MemorizationService } from '@/domains/memorization';
import type { IStreakRepository } from '@/domains/streaks/repository';
import { addCalendarDays, localDateKey, resolveActivityDate } from '@/lib/calendar-day';

export interface StreakRecordInput {
  /** Verses memorized on the streak day */
  versesMemorized?: number;
  /** Reviews completed on the streak day */
  reviewsCompleted?: number;
  /** Session duration in minutes */
  sessionDurationMinutes?: number;
}

export class StreakService {
  constructor(
    private memorizationService: MemorizationService,
    private profileId: string,
    private streakRepository?: IStreakRepository,
    private userIdResolver?: () => Promise<string | null>,
  ) {}

  /**
   * Calculate the current streak using each activity's persisted civil date.
   * New writes keep their device-local `YYYY-MM-DD` even after travel; legacy
   * rows without one fall back to their timestamp interpreted in today's zone.
   */
  async calculateStreak(activityDate: string = localDateKey(Date.now())): Promise<number> {
    const today = resolveActivityDate(activityDate, Date.now());
    try {
      const records = await this.memorizationService.getAllMemorized(this.profileId);
      if (records.length === 0) return 0;

      const activeDates = new Set<string>();
      for (const record of records) {
        if (typeof record.lastReviewedAt === 'number' && Number.isFinite(record.lastReviewedAt)) {
          activeDates.add(resolveActivityDate(record.lastReviewedLocalDate, record.lastReviewedAt));
        }
        const logs = await this.memorizationService.getReviewLogsForRecord(
          record.id,
          this.profileId,
        );
        for (const log of logs) {
          activeDates.add(resolveActivityDate(log.activityDate, log.answeredAt));
        }
      }

      if (activeDates.size === 0) return 0;

      let checkDate = today;
      let currentStreak = 0;
      while (activeDates.has(checkDate)) {
        currentStreak += 1;
        checkDate = addCalendarDays(checkDate, -1);
      }

      return currentStreak;
    } catch (error) {
      console.error('[StreakService] calculateStreak failed:', error);
      return 0;
    }
  }

  /**
   * Increment streak, persist the daily fact to `streaks`, and emit the
   * domain event (which the TelemetryListener turns into `streak.incremented`).
   *
   * The fact is only written when a streak repository and a user session are
   * available (offline-safe: no repo → no-op; no user → skip the write).
   *
   * `reviewsCompleted` in the daily fact is a *fact* about today's activity
   * (reviews performed), not the streak total — the streak total is derived
   * separately by `calculateStreak()`.
   */
  async incrementStreak(): Promise<boolean> {
    // Snapshot the civil day before the first await. A midnight or
    // device-timezone transition while reading activity or resolving identity
    // must not move this write to a different day.
    const activityDate = localDateKey(Date.now());
    try {
      const currentStreak = await this.calculateStreak(activityDate);
      if (currentStreak === 0) return false;

      await this.recordDailyStreak({ reviewsCompleted: 1 }, activityDate);

      const isMilestone = [7, 30, 100].includes(currentStreak);
      eventBus.emit({
        id: createUuid(),
        type: DomainEventTypes.STREAK_INCREMENTED,
        timestamp: Date.now(),
        payload: {
          streakDelta: 1,
          previousStreak: currentStreak - 1,
          newStreak: currentStreak,
          isMilestone,
        },
      });
      return true;
    } catch (error) {
      console.error('[StreakService] incrementStreak failed:', error);
      return false;
    }
  }

  /**
   * Persist today's streak fact through the insertOnly repository.
   * Idempotent: a deterministic (user, day) id means re-writing the same
   * device-local civil day is a server upsert no-op.
   *
   * The input fields are *facts about today's activity* — distinct from
   * `calculateStreak()` (which returns the consecutive-day count). Callers
   * should pass the actual counts they have on hand, not the streak total.
   */
  async recordDailyStreak(
    input?: StreakRecordInput,
    activityDate: string = localDateKey(Date.now()),
  ): Promise<void> {
    if (!this.streakRepository || !this.userIdResolver) return;
    // Resolve the default snapshot before awaiting identity/storage work. The
    // increment path passes its original snapshot through unchanged.
    const streakDate = resolveActivityDate(activityDate, Date.now());
    const userId = await this.userIdResolver();
    if (!userId) return; // No session — skip the sync write (offline-safe).

    await this.streakRepository.insert({
      userId,
      streakDate,
      versesMemorized: input?.versesMemorized ?? 0,
      reviewsCompleted: input?.reviewsCompleted ?? 0,
      sessionDurationMinutes: input?.sessionDurationMinutes ?? 0,
    });
  }
}

export const streakService = {
  async incrementStreak(profileId: string = 'default'): Promise<boolean> {
    try {
      const [{ getMemorizationService }, { getStreakRepository, getSyncUserIdProvider }] =
        await Promise.all([
          import('./memorization-service-factory'),
          import('@/infrastructure/repository/mode-repositories'),
        ]);
      const svc = new StreakService(
        getMemorizationService(profileId),
        profileId,
        getStreakRepository(),
        () => Promise.resolve(getSyncUserIdProvider().resolveUserId()),
      );
      return await svc.incrementStreak();
    } catch {
      return false;
    }
  },
};
