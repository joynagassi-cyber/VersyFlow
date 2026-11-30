import { beforeEach, describe, expect, it } from 'vitest';
import { TsFsrsEngine, Rating } from '@/domains/fsrs';
import { MemorizationSessionEngine } from '@/domains/memorization/session-engine';
import type { ILocalBibleRepository } from '@/domains/bible';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import { LocalMemorizationService } from '@/services/local-memorization-service';
import { ReviewQueueService } from '@/services/review-queue-service';
import { StatsCalculator } from '@/services/stats-calculator';
import { evaluateAdaptiveAccompaniment } from '@/domains/notifications/adaptive-reminder-engine';
import { mockDb } from '@/dev/mock/db';
import {
  MockMemorizationRepository,
  MockReviewLogRepository,
} from '@/dev/mock/repositories';
import { recordUuid } from '@/infrastructure/repository/ports';

const DAY_MS = 86_400_000;
const USER_ID = 'usr_functional_test';
const PROFILE_ID = 'prf_functional_test';

function makeBibleRepo(): ILocalBibleRepository {
  const verses: Record<number, string> = {
    16: "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
    17: 'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
    18: 'Celui qui croit en lui n’est point jugé.',
  };
  return {
    getTranslations: async () => [],
    getBooks: async () => [],
    getChapters: async () => [],
    getVerses: async () => [],
    getVerse: async (
      translationId: string,
      bookId: string,
      chapter: number,
      verse: number,
    ) => {
      const text = verses[verse];
      if (!text) return null;
      return { translationId, bookId, chapter, verse, text };
    },
    search: async () => [],
  } as unknown as ILocalBibleRepository;
}

describe('Functional regression — PR #22 progression, review logs, mastery due queue & J+7 cadence', () => {
  let fsrs: TsFsrsEngine;
  let memRepo: MockMemorizationRepository;
  let logRepo: MockReviewLogRepository;
  let service: LocalMemorizationService;

  beforeEach(() => {
    localStorage.clear();
    mockDb.reset();
    fsrs = new TsFsrsEngine();
    memRepo = new MockMemorizationRepository();
    logRepo = new MockReviewLogRepository();
    service = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => memRepo,
      async (uid, entry) => {
        await logRepo.append(uid, { id: crypto.randomUUID(), ...entry });
      },
    );
  });

  it('1. Unifies Jean 3:16 identity across session (single & passage), workspace, flashcard, and review modes with zero duplication', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();
    const bibleRepo = makeBibleRepo();

    // Mode A: MemorizationSessionEngine single-verse (verseStart=16, verseEnd=16)
    const singleSession = new MemorizationSessionEngine(bibleRepo, fsrs);
    await singleSession.startPassage({
      bookId: 'joh',
      chapter: 3,
      verseStart: 16,
      verseEnd: 16,
      translationId: 'lsg',
      learnerProfileId: PROFILE_ID,
    });
    const ratedInSession = await singleSession.rateCurrentVerse(Rating.GOOD, T0);
    expect(ratedInSession).not.toBeNull();
    expect(ratedInSession?.endVerse).toBeUndefined();
    await service.saveMemorizedRecord(ratedInSession!, PROFILE_ID);
    await service.saveReviewLog(
      {
        memorizationRecordId: ratedInSession!.id,
        answeredAt: T0,
        rating: 'good',
        actualInterval: null,
        predictedInterval: ratedInSession!.fsrsState.nextInterval,
        stabilityBefore: 0,
        stabilityAfter: ratedInSession!.fsrsState.stability,
        difficultyBefore: 0,
        difficultyAfter: ratedInSession!.fsrsState.difficulty,
        wordPerformance: [],
      },
      PROFILE_ID,
    );

    // Mode B: Flashcard / Write (`recordLearningAttempt`) on the same Jean 3:16
    const afterFlashcard = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 16, // even when caller passes endVerse === verseNumber
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: ratedInSession!.bibleVerseText,
      rating: Rating.GOOD,
      modality: 'flashcard',
      now: T0 + DAY_MS,
    });

    // Mode C: MemorizationSessionEngine passage (16..18) hydrating existing Jean 3:16
    const existingJ316 = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    expect(existingJ316).not.toBeNull();
    const passageSession = new MemorizationSessionEngine(bibleRepo, fsrs);
    await passageSession.startPassage(
      {
        bookId: 'joh',
        chapter: 3,
        verseStart: 16,
        verseEnd: 18,
        translationId: 'lsg',
        learnerProfileId: PROFILE_ID,
      },
      { initialRecords: [existingJ316!] },
    );
    const ratedInPassage = await passageSession.rateCurrentVerse(Rating.EASY, T0 + 3 * DAY_MS);
    expect(ratedInPassage?.endVerse).toBeUndefined();
    await service.saveMemorizedRecord(ratedInPassage!, PROFILE_ID);
    await service.saveReviewLog(
      {
        memorizationRecordId: 'joh:3:16:lsg',
        answeredAt: T0 + 3 * DAY_MS,
        rating: 'easy',
        actualInterval: 2,
        predictedInterval: ratedInPassage!.fsrsState.nextInterval,
        stabilityBefore: afterFlashcard.record.fsrsState.stability,
        stabilityAfter: ratedInPassage!.fsrsState.stability,
        difficultyBefore: afterFlashcard.record.fsrsState.difficulty,
        difficultyAfter: ratedInPassage!.fsrsState.difficulty,
        wordPerformance: [],
      },
      PROFILE_ID,
    );

    // Mode D: ReviewSession (`updateRecordAfterReview`)
    const reviewStep = await fsrs.review(
      ratedInPassage!.fsrsState,
      Rating.GOOD,
      T0 + 10 * DAY_MS,
    );
    await service.updateRecordAfterReview(
      afterFlashcard.record.id,
      Rating.GOOD,
      reviewStep.state,
      reviewStep.due.getTime(),
      [],
      ratedInPassage!.fsrsState.stability,
      ratedInPassage!.fsrsState.difficulty,
      reviewStep.scheduledDays,
      7,
      PROFILE_ID,
      T0 + 10 * DAY_MS,
    );

    const allRecords = await memRepo.listByUser(USER_ID);
    const joh316Records = allRecords.filter(
      (r) => r.bookId === 'joh' && r.chapterNumber === 3 && r.verseNumber === 16,
    );
    expect(joh316Records).toHaveLength(1);
    expect(joh316Records[0].reviewCount).toBe(4);

    // Defect 3 verification: all 4 reviews across all modes were persisted in review_logs (never dropped by NoopStorage)
    const allLogs = await logRepo.listByUser(USER_ID);
    expect(allLogs).toHaveLength(4);
    expect(allLogs.every((l) => l.memorizationRecordId === joh316Records[0].id)).toBe(true);
  });

  it('1b. Automatically merges pre-existing duplicate records (endVerse=16 vs undefined) and re-links orphaned review_logs', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();
    const canonicalId = recordUuid(USER_ID, {
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: undefined,
      translationId: 'lsg',
    });
    const legacySplitId = 'legacy-split-joh-3-16-end16';

    // Simulate pre-existing split database state created before normalization
    mockDb.put('memorization_records', {
      id: legacySplitId,
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: 'Car Dieu a tant aimé le monde...',
      verseTexts: ['Car Dieu a tant aimé le monde...'],
      status: 'in-progress',
      fsrsState: {
        stability: 3,
        difficulty: 5,
        recallProbability: 0.9,
        lastInterval: 1,
        nextInterval: 3,
        elapsedDays: 0,
        repetitions: 1,
        requestedRetention: 0.9,
      },
      favorite: true,
      tags: ['évangile'],
      createdAt: T0 - 5 * DAY_MS,
      lastReviewedAt: T0 - 4 * DAY_MS,
      nextReviewAt: T0 - DAY_MS,
      reviewCount: 1,
      totalReviewMinutes: 1.5,
      wordPerformance: [],
    });

    mockDb.put('memorization_records', {
      id: canonicalId,
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: undefined,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: 'Car Dieu a tant aimé le monde...',
      verseTexts: ['Car Dieu a tant aimé le monde...'],
      status: 'in-progress',
      fsrsState: {
        stability: 7.5,
        difficulty: 4.4,
        recallProbability: 0.9,
        lastInterval: 3,
        nextInterval: 8,
        elapsedDays: 3,
        repetitions: 2,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: ['amour'],
      createdAt: T0 - 2 * DAY_MS,
      lastReviewedAt: T0 - DAY_MS,
      nextReviewAt: T0 + 7 * DAY_MS,
      reviewCount: 2,
      totalReviewMinutes: 3,
      wordPerformance: [],
    });

    await logRepo.append(USER_ID, {
      id: 'log_old_split',
      memorizationRecordId: legacySplitId,
      answeredAt: T0 - 4 * DAY_MS,
      rating: 'good',
      actualInterval: null,
      predictedInterval: 3,
      stabilityBefore: 0,
      stabilityAfter: 3,
      difficultyBefore: 0,
      difficultyAfter: 5,
      wordPerformance: [],
    });

    const healed = await memRepo.listByUser(USER_ID);
    expect(healed).toHaveLength(1);
    expect(healed[0].id).toBe(canonicalId);
    expect(healed[0].endVerse).toBeUndefined();
    expect(healed[0].favorite).toBe(true);
    expect(healed[0].tags).toEqual(expect.arrayContaining(['amour', 'évangile']));
    expect(healed[0].reviewCount).toBe(3);

    const linkedLogs = await logRepo.listByRecord(canonicalId);
    expect(linkedLogs).toHaveLength(1);
    expect(linkedLogs[0].id).toBe('log_old_split');
  });

  it('2. Re-queues mastered verses once their FSRS maintenance date (nextReviewAt <= now) arrives', async () => {
    const now = Date.now();
    await service.saveMemorizedRecord(
      {
        bookId: 'psa',
        chapterNumber: 23,
        verseNumber: 1,
        translationId: 'lsg',
        bibleVerseReference: 'Psaume 23:1',
        bibleVerseText: "L'Éternel est mon berger : je ne manquerai de rien.",
        status: 'mastered',
        fsrsState: {
          stability: 42,
          difficulty: 3.1,
          recallProbability: 0.9,
          lastInterval: 30,
          nextInterval: 42,
          elapsedDays: 30,
          repetitions: 8,
          requestedRetention: 0.9,
        },
        favorite: true,
        tags: [],
        createdAt: now - 120 * DAY_MS,
        lastReviewedAt: now - 43 * DAY_MS,
        nextReviewAt: now - DAY_MS, // Mastered AND now past due!
        reviewCount: 8,
        totalReviewMinutes: 12,
        wordPerformance: [],
      },
      PROFILE_ID,
    );

    const dueFromRepo = await memRepo.listDueByUser(USER_ID, now);
    expect(dueFromRepo).toHaveLength(1);
    expect(dueFromRepo[0].status).toBe('mastered');

    const queueService = new ReviewQueueService(service, fsrs, PROFILE_ID);
    const prioritized = await queueService.getPrioritizedQueue();
    expect(prioritized).toHaveLength(1);
    expect(prioritized[0].bibleVerseReference).toBe('Psaume 23:1');

    const stats = await new StatsCalculator(service, PROFILE_ID).getStats(5);
    expect(stats.masteredVerses).toBe(1);
    expect(stats.dueForReview).toBe(1);

    const snap = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '09:00',
      records: dueFromRepo,
      now: new Date(now),
      locale: 'fr',
    });
    expect(snap.dueCount).toBe(1);
  });

  it('5. Enforces J+7 cadence globally in weekly mode and suppresses < J+7 nudges after practice when no verse is due', () => {
    const practiceMorning = new Date(2026, 10, 29, 10, 0, 0);
    const practiceMs = practiceMorning.getTime();

    // Case A: Default adaptive mode right after completing practice when all verses are consolidated (> J+10)
    const consolidatedRecord: MemorizationRecord = {
      id: 'rec_consolidated',
      learnerProfileId: PROFILE_ID,
      bookId: 'php',
      chapterNumber: 4,
      verseNumber: 13,
      translationId: 'lsg',
      bibleVerseReference: 'Philippiens 4:13',
      bibleVerseText: 'Je puis tout par celui qui me fortifie.',
      status: 'in-progress',
      fsrsState: {
        stability: 14,
        difficulty: 4,
        recallProbability: 0.99,
        lastInterval: 6,
        nextInterval: 14,
        elapsedDays: 0,
        repetitions: 4,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: [],
      createdAt: practiceMs - 20 * DAY_MS,
      lastReviewedAt: practiceMs - 10 * 60_000,
      nextReviewAt: practiceMs + 14 * DAY_MS,
      reviewCount: 4,
      totalReviewMinutes: 5,
      wordPerformance: [],
    };

    const adaptiveAfterPractice = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '09:00',
      cadence: 'adaptive',
      records: [consolidatedRecord],
      now: practiceMorning,
      locale: 'fr',
    });

    expect(adaptiveAfterPractice.completedToday).toBe(true);
    // Zero J+1, J+2, or J+4 reminders when no verse is due — first check-in is strictly >= J+7!
    expect(adaptiveAfterPractice.plannedNotifications.length).toBeGreaterThan(0);
    expect(adaptiveAfterPractice.plannedNotifications[0].dayOffset).toBeGreaterThanOrEqual(7);
    expect(adaptiveAfterPractice.spacedHorizonDays.every((d) => d >= 7)).toBe(true);

    // Case B: Explicit `cadence: 'weekly'` guarantees [7, 14, 21, 28] even when verses ARE overdue!
    const overdueRecord: MemorizationRecord = {
      ...consolidatedRecord,
      id: 'rec_overdue',
      nextReviewAt: practiceMs - 2 * DAY_MS,
    };

    const strictWeekly = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '09:00',
      cadence: 'weekly',
      records: [overdueRecord],
      now: practiceMorning,
      locale: 'fr',
    });

    expect(strictWeekly.plannedNotifications.map((n) => n.dayOffset)).toEqual([7, 14, 21, 28]);
    for (let i = 1; i < strictWeekly.plannedNotifications.length; i++) {
      const prev = strictWeekly.plannedNotifications[i - 1].at.getTime();
      const curr = strictWeekly.plannedNotifications[i].at.getTime();
      expect(Math.round((curr - prev) / DAY_MS)).toBeGreaterThanOrEqual(7);
    }
  });
});
