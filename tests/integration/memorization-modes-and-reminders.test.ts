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
import {
  canonicalizeRecordEndVerse,
  isLegacyPerVersePassageSegment,
  legacySingleVerseRecordUuid,
  recordUuid,
} from '@/infrastructure/repository/ports';
import { importBackup, parseBackup } from '@/services/backup-service';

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

  it('conserve les données de révision et ne recompte pas un rejeu du même identifiant', async () => {
    const now = 1760000000000;
    const seeded = await service.recordLearningAttempt({
      bookId: 'joh', chapterNumber: 3, verseNumber: 16, translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16', bibleVerseText: 'Texte',
      rating: Rating.GOOD, modality: 'discover', profileId: PROFILE_ID, now,
      attemptId: 'review-evidence-seed',
    });
    const reviewed = await fsrs.review(seeded.record.fsrsState, Rating.HARD, now + DAY_MS);
    const evidence = { sessionId: 'session-review-test', startedAt: now + DAY_MS - 5000, answerReveal: 'automatic' as const };
    const apply = () => service.updateRecordAfterReview(
      seeded.record.id, Rating.HARD, reviewed.state, reviewed.due.getTime(),
      [], undefined, undefined, reviewed.scheduledDays, 1, PROFILE_ID,
      now + DAY_MS, 'review-evidence-attempt', evidence,
    );
    expect(await apply()).toBe(true);
    expect(await apply()).toBe(true);
    const saved = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    expect(saved?.reviewCount).toBe(2);
    const logs = await logRepo.listByRecord(seeded.record.id, USER_ID);
    expect(logs).toHaveLength(2);
    expect(logs.find(log => log.id === 'review-evidence-seed')?.attemptEvidence).toMatchObject({
      activity: 'discover', family: 'anchor', translationId: 'lsg', profileId: PROFILE_ID,
      sessionId: null, startedAt: null, subjectiveRating: null, fsrsRating: Rating.GOOD,
    });
    const reviewLog = logs.find(log => log.id === 'review-evidence-attempt');
    expect(reviewLog?.attemptEvidence).toMatchObject({
      activity: 'review', family: 'recall', translationId: 'lsg', profileId: PROFILE_ID,
      sessionId: evidence.sessionId, startedAt: evidence.startedAt,
      completedAt: now + DAY_MS, answerReveal: 'automatic', hintsUsed: null,
      objective: { score: null, scoreKind: null, referenceCorrect: null },
      subjectiveRating: Rating.HARD, fsrsRating: Rating.HARD,
    });
    expect(saved?.appliedAttempts?.find(attempt => attempt.attemptId === 'review-evidence-attempt')?.logEntry.attemptEvidence).toEqual(reviewLog?.attemptEvidence);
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

  it('6. Preserves genuine & ambiguous multi-verse passages (16–18 with display label "Jean 3:16") across migration, merge, and backup restore', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();
    const threeVerses = [
      "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
      'Celui qui croit en lui n’est point jugé.',
    ];

    // Save passage 16–18 whose display reference lacks a dash ("Jean 3:16")
    await service.saveMemorizedRecord(
      {
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: 16,
        endVerse: 18,
        translationId: 'lsg',
        bibleVerseReference: 'Jean 3:16',
        bibleVerseText: threeVerses.join(' '),
        verseTexts: threeVerses,
        targetType: 'passage',
        status: 'in-progress',
        fsrsState: {
          stability: 6,
          difficulty: 4.5,
          recallProbability: 0.9,
          lastInterval: 2,
          nextInterval: 6,
          elapsedDays: 2,
          repetitions: 2,
          requestedRetention: 0.9,
        },
        favorite: true,
        tags: ['passage'],
        createdAt: T0 - 3 * DAY_MS,
        lastReviewedAt: T0 - DAY_MS,
        nextReviewAt: T0 + 5 * DAY_MS,
        reviewCount: 2,
        totalReviewMinutes: 4,
        wordPerformance: [],
      },
      PROFILE_ID,
    );

    // Also save single-verse Jean 3:16 — must coexist as a distinct record without clobbering the passage!
    await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: threeVerses[0],
      rating: Rating.GOOD,
      modality: 'flashcard',
      now: T0,
    });

    const records = await memRepo.listByUser(USER_ID);
    expect(records).toHaveLength(2);

    const passage = records.find((r) => r.endVerse === 18);
    expect(passage).toBeDefined();
    expect(passage?.targetType).toBe('passage');
    expect(passage?.verseTexts).toEqual(threeVerses);

    const single = records.find((r) => r.endVerse === undefined);
    expect(single).toBeDefined();
    expect(single?.targetType).toBe('single-verse');
    expect(single?.verseTexts).toEqual([threeVerses[0]]);

    // Export + restore from backup JSON into a clean database: passage 16–18 with label "Jean 3:16" stays intact
    const backupJson = JSON.stringify({
      app: 'versyflow',
      version: 1,
      records,
    });
    mockDb.reset();
    const parsed = parseBackup(backupJson);
    const importRes = await importBackup(
      parsed,
      {
        getAllMemorized: () => service.getAllMemorized(PROFILE_ID),
        saveMemorizedRecord: (r) => service.saveMemorizedRecord(r, PROFILE_ID),
      },
      () => true,
    );
    expect(importRes).toEqual({ added: 2, skipped: 0, failed: false });

    const restored = await service.getAllMemorized(PROFILE_ID);
    const restoredPassage = restored.find((r) => r.endVerse === 18);
    expect(restoredPassage).toBeDefined();
    expect(restoredPassage?.targetType).toBe('passage');
    expect(restoredPassage?.verseTexts).toEqual(threeVerses);
  });

  it('7. Resolves migrated legacy UUIDs transparently across getById, updateRecordAfterReview, saveReviewLog, and getReviewLogsForRecord', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();
    const oldCustomId = 'old-uuid-before-migration-1234';
    const preNormSameEndUuid = legacySingleVerseRecordUuid(USER_ID, {
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
    });
    const canonicalId = recordUuid(USER_ID, {
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: undefined,
      translationId: 'lsg',
    });

    mockDb.put('memorization_records', {
      id: oldCustomId,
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
        stability: 4,
        difficulty: 5,
        recallProbability: 0.9,
        lastInterval: 1,
        nextInterval: 4,
        elapsedDays: 1,
        repetitions: 1,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: [],
      createdAt: T0 - 4 * DAY_MS,
      lastReviewedAt: T0 - 2 * DAY_MS,
      nextReviewAt: T0 - DAY_MS,
      reviewCount: 1,
      totalReviewMinutes: 1,
      wordPerformance: [],
    });

    // Trigger migration
    const listed = await memRepo.listByUser(USER_ID);
    expect(listed).toHaveLength(1);
    expect(listed[0].id).toBe(canonicalId);

    // 1. Reading by BOTH `oldCustomId` AND `preNormSameEndUuid` returns the canonical record!
    const byOldCustom = await memRepo.getById(USER_ID, oldCustomId);
    expect(byOldCustom?.id).toBe(canonicalId);
    const byPreNormUuid = await memRepo.getById(USER_ID, preNormSameEndUuid);
    expect(byPreNormUuid?.id).toBe(canonicalId);

    // 2. Rating via `updateRecordAfterReview` using `oldCustomId` updates the migrated record & writes review_log!
    const reviewed = await fsrs.review(byOldCustom!.fsrsState, Rating.GOOD, T0);
    const updatedOk = await service.updateRecordAfterReview(
      oldCustomId,
      Rating.GOOD,
      reviewed.state,
      reviewed.due.getTime(),
      [],
      byOldCustom!.fsrsState.stability,
      byOldCustom!.fsrsState.difficulty,
      reviewed.scheduledDays,
      2,
      PROFILE_ID,
      T0,
    );
    expect(updatedOk).toBe(true);

    // 3. Writing another review log using `preNormSameEndUuid` after migration links to canonicalId
    await service.saveReviewLog(
      {
        memorizationRecordId: preNormSameEndUuid,
        answeredAt: T0 + 60_000,
        rating: 'easy',
        actualInterval: 0,
        predictedInterval: 8,
        stabilityBefore: reviewed.state.stability,
        stabilityAfter: reviewed.state.stability + 3,
        difficultyBefore: reviewed.state.difficulty,
        difficultyAfter: reviewed.state.difficulty,
        wordPerformance: [],
      },
      PROFILE_ID,
    );

    // Querying logs by oldCustomId, preNormSameEndUuid, or canonicalId returns all 2 entries
    expect(await service.getReviewLogsForRecord(oldCustomId, PROFILE_ID)).toHaveLength(2);
    expect(await service.getReviewLogsForRecord(preNormSameEndUuid, PROFILE_ID)).toHaveLength(2);
    expect(await logRepo.listByRecord(oldCustomId)).toHaveLength(2);
    expect(await logRepo.listByRecord(canonicalId)).toHaveLength(2);
  });

  it('8. Anchors J+7 to the last practice so repeated resynchronizations never push the reminder date forward', () => {
    // Practice occurred on Monday 2026-11-30 at 10:00 local
    const practiceTime = new Date(2026, 10, 30, 10, 0, 0);
    const practiceMs = practiceTime.getTime();
    const expectedFirstReminderMs = new Date(2026, 11, 7, 9, 0, 0).getTime(); // Monday Dec 7 at 09:00 (exact J+7!)
    const expectedSecondReminderMs = new Date(2026, 11, 14, 9, 0, 0).getTime(); // Monday Dec 14 at 09:00 (exact J+14!)

    const consolidatedRecord: MemorizationRecord = {
      id: 'rec_anchor_test',
      learnerProfileId: PROFILE_ID,
      bookId: 'rom',
      chapterNumber: 8,
      verseNumber: 28,
      translationId: 'lsg',
      bibleVerseReference: 'Romains 8:28',
      bibleVerseText: 'Nous savons, du reste, que toutes choses concourent au bien de ceux qui aiment Dieu.',
      status: 'in-progress',
      fsrsState: {
        stability: 16,
        difficulty: 4.2,
        recallProbability: 0.98,
        lastInterval: 7,
        nextInterval: 16,
        elapsedDays: 0,
        repetitions: 4,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: [],
      createdAt: practiceMs - 25 * DAY_MS,
      lastReviewedAt: practiceMs,
      nextReviewAt: practiceMs + 16 * DAY_MS,
      reviewCount: 4,
      totalReviewMinutes: 6,
      wordPerformance: [],
    };

    // Resynchronize across multiple subsequent opens WITHOUT any new practice:
    // Day 0 (Nov 30 10:05), Day 1 (Dec 1 08:00), Day 3 (Dec 3 19:30), Day 6 (Dec 6 21:00), Day 7 morning (Dec 7 07:30)
    const resyncCheckpoints = [
      new Date(2026, 10, 30, 10, 5, 0),
      new Date(2026, 11, 1, 8, 0, 0),
      new Date(2026, 11, 3, 19, 30, 0),
      new Date(2026, 11, 6, 21, 0, 0),
      new Date(2026, 11, 7, 7, 30, 0),
    ];

    for (const syncNow of resyncCheckpoints) {
      const weeklySnap = evaluateAdaptiveAccompaniment({
        enabled: true,
        preferredTime: '09:00',
        cadence: 'weekly',
        records: [{ ...consolidatedRecord, nextReviewAt: practiceMs - DAY_MS }],
        now: syncNow,
        locale: 'fr',
      });
      expect(weeklySnap.nextReminderAt?.getTime()).toBe(expectedFirstReminderMs);

      const adaptiveSnap = evaluateAdaptiveAccompaniment({
        enabled: true,
        preferredTime: '09:00',
        cadence: 'adaptive',
        records: [consolidatedRecord],
        now: syncNow,
        locale: 'fr',
      });
      expect(adaptiveSnap.nextReminderAt?.getTime()).toBe(expectedFirstReminderMs);
    }

    // Once the Dec 7 09:00 reminder has passed without practice (Dec 7 12:00 & Dec 8 08:30),
    // the next reminder anchors deterministically to Dec 14 09:00 (practice + 14d), never drifting to Dec 15!
    for (const afterFirst of [new Date(2026, 11, 7, 12, 0, 0), new Date(2026, 11, 8, 8, 30, 0)]) {
      const afterSnap = evaluateAdaptiveAccompaniment({
        enabled: true,
        preferredTime: '09:00',
        cadence: 'weekly',
        records: [consolidatedRecord],
        now: afterFirst,
        locale: 'fr',
      });
      expect(afterSnap.nextReminderAt?.getTime()).toBe(expectedSecondReminderMs);
    }
  });

  it('9. Migrates legacy 73309cb per-verse passage session records (Jean 3:16–18 -> 16, 17, 18) with FSRS/favorite/log continuity while preserving ambiguous passages', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();
    const johnTexts = [
      "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
      'Celui qui croit en lui n’est point jugé.',
    ];

    // Exact format produced by 73309cb `MemorizationSessionEngine.rateCurrentVerse` + `MockMemorizationRepository.upsert`
    // for a passage session on Jean 3:16–18: one row per verse, each stamped with `endVerse: 18`,
    // `targetType: 'passage'`, all 3 `verseTexts`, bare numeric `bibleVerseReference` ('16'/'17'/'18'),
    // and `targetId: "joh:3:${verse}:lsg"`.
    const oldSessionRows = [16, 17, 18].map((verse, idx) => {
      const oldRepoId = recordUuid(USER_ID, {
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: verse,
        endVerse: 18,
        translationId: 'lsg',
      });
      return {
        id: oldRepoId,
        userId: USER_ID,
        learnerProfileId: PROFILE_ID,
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: verse,
        endVerse: 18,
        translationId: 'lsg',
        bibleVerseReference: `${verse}`,
        bibleVerseText: johnTexts[idx],
        verseTexts: [...johnTexts],
        status: 'in-progress' as const,
        fsrsState: {
          stability: verse === 16 ? 7.5 : 3.2,
          difficulty: verse === 16 ? 4.3 : 5.1,
          recallProbability: 0.9,
          lastInterval: verse === 16 ? 3 : 1,
          nextInterval: verse === 16 ? 7 : 3,
          elapsedDays: verse === 16 ? 3 : 1,
          repetitions: verse === 16 ? 2 : 1,
          requestedRetention: 0.9,
        },
        favorite: verse === 16,
        tags: verse === 16 ? ['évangile'] : [],
        createdAt: T0 - 10 * DAY_MS,
        lastReviewedAt: T0 - 3 * DAY_MS,
        nextReviewAt: T0 - DAY_MS,
        reviewCount: verse === 16 ? 2 : 1,
        totalReviewMinutes: 2,
        wordPerformance: [],
        targetId: `joh:3:${verse}:lsg`,
        targetType: 'passage' as const,
      };
    });

    for (const row of oldSessionRows) {
      mockDb.put('memorization_records', row);
    }

    // Seed two pre-migration review logs for verse 16 (one keyed by old repository UUID, one by legacy recordKey)
    const oldId16 = oldSessionRows[0].id;
    await logRepo.append(USER_ID, {
      id: 'log_old_1',
      memorizationRecordId: oldId16,
      answeredAt: T0 - 6 * DAY_MS,
      rating: 'good',
      actualInterval: 1,
      predictedInterval: 3,
      stabilityBefore: 2.4,
      stabilityAfter: 4.8,
      difficultyBefore: 5.0,
      difficultyAfter: 4.6,
      wordPerformance: [],
    });
    await logRepo.append(USER_ID, {
      id: 'log_old_2',
      memorizationRecordId: 'joh:3:16:lsg',
      answeredAt: T0 - 3 * DAY_MS,
      rating: 'good',
      actualInterval: 3,
      predictedInterval: 7,
      stabilityBefore: 4.8,
      stabilityAfter: 7.5,
      difficultyBefore: 4.6,
      difficultyAfter: 4.3,
      wordPerformance: [],
    });

    // Coexisting genuine ambiguous passage (Psaume 23:1–3 labeled "Psaume 23:1" without a dash)
    const psalmTexts = [
      "L'Éternel est mon berger : je ne manquerai de rien.",
      'Il me fait reposer dans de verts pâturages.',
      'Il restaure mon âme.',
    ];
    await service.saveMemorizedRecord(
      {
        bookId: 'psa',
        chapterNumber: 23,
        verseNumber: 1,
        endVerse: 3,
        translationId: 'lsg',
        bibleVerseReference: 'Psaume 23:1',
        bibleVerseText: psalmTexts.join(' '),
        verseTexts: psalmTexts,
        targetType: 'passage',
        status: 'in-progress',
        fsrsState: {
          stability: 5,
          difficulty: 4.8,
          recallProbability: 0.9,
          lastInterval: 2,
          nextInterval: 5,
          elapsedDays: 2,
          repetitions: 2,
          requestedRetention: 0.9,
        },
        favorite: false,
        tags: [],
        createdAt: T0 - 5 * DAY_MS,
        lastReviewedAt: T0 - 2 * DAY_MS,
        nextReviewAt: T0 + 3 * DAY_MS,
        reviewCount: 2,
        totalReviewMinutes: 3,
        wordPerformance: [],
      },
      PROFILE_ID,
    );

    // 1. Canonical single-verse lookup for Jean 3:16 succeeds (NOT null!) and none of 16, 17, 18 becomes 16–18, 17–18, or 18–20!
    const migrated16 = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    const migrated17 = await service.getMemorizedRecord('joh', 3, 17, 'lsg', PROFILE_ID);
    const migrated18 = await service.getMemorizedRecord('joh', 3, 18, 'lsg', PROFILE_ID);
    expect(migrated16).not.toBeNull();
    expect(migrated17).not.toBeNull();
    expect(migrated18).not.toBeNull();

    for (const [rec, v, text] of [
      [migrated16!, 16, johnTexts[0]],
      [migrated17!, 17, johnTexts[1]],
      [migrated18!, 18, johnTexts[2]],
    ] as const) {
      expect(rec.verseNumber).toBe(v);
      expect(rec.endVerse).toBeUndefined();
      expect(rec.targetType).toBe('single-verse');
      expect(rec.verseTexts).toEqual([text]);
      expect(rec.bibleVerseReference).toBe(`Jean 3:${v}`);
    }
    expect(migrated16?.favorite).toBe(true);
    expect(migrated16?.reviewCount).toBe(2);
    expect(migrated16?.fsrsState.stability).toBe(7.5);

    // 2. Ambiguous genuine passage Psaume 23:1–3 stays intact alongside the migrated per-verse rows
    const allBeforeReview = await memRepo.listByUser(USER_ID);
    expect(allBeforeReview).toHaveLength(4);
    const psalmPassage = allBeforeReview.find((r) => r.bookId === 'psa');
    expect(psalmPassage?.endVerse).toBe(3);
    expect(psalmPassage?.targetType).toBe('passage');
    expect(psalmPassage?.verseTexts).toEqual(psalmTexts);

    // 3. New review on Jean 3:16 continues FSRS state, preserves favorite/tags, and appends to unified review_logs
    const reviewOutcome = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: johnTexts[0],
      rating: Rating.GOOD,
      modality: 'review',
      now: T0,
    });
    expect(reviewOutcome.record.id).toBe(migrated16!.id);
    expect(reviewOutcome.record.endVerse).toBeUndefined();
    expect(reviewOutcome.record.favorite).toBe(true);
    expect(reviewOutcome.record.tags).toEqual(['évangile']);
    expect(reviewOutcome.record.reviewCount).toBe(3);
    expect(reviewOutcome.record.fsrsState.repetitions).toBe(3);
    expect(reviewOutcome.record.fsrsState.stability).toBeGreaterThan(7.5);

    expect(await memRepo.listByUser(USER_ID)).toHaveLength(4);
    expect(await service.getReviewLogsForRecord(migrated16!.id, PROFILE_ID)).toHaveLength(3);
    expect(await service.getReviewLogsForRecord(oldId16, PROFILE_ID)).toHaveLength(3);
    expect(await service.getReviewLogsForRecord('joh:3:16:lsg', PROFILE_ID)).toHaveLength(3);

    // 4. Backup restore of raw 73309cb old-engine JSON also restores 16, 17, 18 as canonical single verses (never 18–20)
    mockDb.reset();
    const rawOldBackup = parseBackup(
      JSON.stringify({ app: 'versyflow', version: 1, records: oldSessionRows }),
    );
    const restoredRes = await importBackup(
      rawOldBackup,
      {
        getAllMemorized: () => service.getAllMemorized(PROFILE_ID),
        saveMemorizedRecord: (r) => service.saveMemorizedRecord(r, PROFILE_ID),
      },
      () => true,
    );
    expect(restoredRes).toEqual({ added: 3, skipped: 0, failed: false });
    expect((await service.getMemorizedRecord('joh', 3, 18, 'lsg', PROFILE_ID))?.endVerse).toBeUndefined();
    expect((await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID))?.favorite).toBe(true);
  });

  it('10. Preserves genuine multi-verse passages with a bare numeric bibleVerseReference ("16") across canonicalization, migration, and backup import', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();
    const johnTexts = [
      "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
      'Celui qui croit en lui n’est point jugé.',
    ];

    const numericRefPassageCandidate = {
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 18,
      translationId: 'lsg',
      bibleVerseReference: '16',
      bibleVerseText: johnTexts.join(' '),
      verseTexts: johnTexts,
      targetId: 'joh:3:16-18:lsg',
      targetType: 'passage' as const,
    };

    // 1. Canonicalization never collapses an ambiguous numeric-reference passage with its own passage targetId into undefined
    expect(canonicalizeRecordEndVerse(numericRefPassageCandidate)).toBe(18);
    expect(
      canonicalizeRecordEndVerse({
        ...numericRefPassageCandidate,
        targetId: undefined,
      }),
    ).toBe(18);

    // 2. Repository migration preserves the passage 16–18 intact (never turning it into single-verse Jean 3:16)
    const preExistingId = 'uuid-genuine-numeric-passage-16-18';
    mockDb.put('memorization_records', {
      ...numericRefPassageCandidate,
      id: preExistingId,
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      status: 'in-progress' as const,
      fsrsState: {
        stability: 9.2,
        difficulty: 4.1,
        recallProbability: 0.92,
        lastInterval: 4,
        nextInterval: 9,
        elapsedDays: 2,
        repetitions: 3,
        requestedRetention: 0.9,
      },
      favorite: true,
      tags: ['passage-numérique'],
      createdAt: T0 - 7 * DAY_MS,
      lastReviewedAt: T0 - 2 * DAY_MS,
      nextReviewAt: T0 + 7 * DAY_MS,
      reviewCount: 3,
      totalReviewMinutes: 4,
      wordPerformance: [],
    });

    const rowsAfterMigration = await memRepo.listByUser(USER_ID);
    expect(rowsAfterMigration).toHaveLength(1);
    expect(rowsAfterMigration[0].endVerse).toBe(18);
    expect(rowsAfterMigration[0].targetType).toBe('passage');
    expect(rowsAfterMigration[0].targetId).toBe('joh:3:16-18:lsg');
    expect(rowsAfterMigration[0].bibleVerseReference).toBe('16');
    expect(rowsAfterMigration[0].verseTexts).toEqual(johnTexts);

    // Single-verse lookup for Jean 3:16 stays null, while passage lookup for 16–18 finds it
    expect(await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID)).toBeNull();
    const loadedPassage = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID, 18);
    expect(loadedPassage).not.toBeNull();
    expect(loadedPassage?.endVerse).toBe(18);
    expect(loadedPassage?.favorite).toBe(true);

    // 3. Backup parse + import also preserves a genuine numeric-reference passage 16–18 without converting it to single-verse
    mockDb.reset();
    const parsed = parseBackup(
      JSON.stringify({
        app: 'versyflow',
        version: 1,
        records: [
          {
            ...numericRefPassageCandidate,
            status: 'in-progress',
            fsrsState: {
              stability: 9.2,
              difficulty: 4.1,
              recallProbability: 0.92,
              lastInterval: 4,
              nextInterval: 9,
              elapsedDays: 2,
              repetitions: 3,
              requestedRetention: 0.9,
            },
            favorite: true,
            tags: ['passage-numérique'],
            createdAt: T0 - 7 * DAY_MS,
            lastReviewedAt: T0 - 2 * DAY_MS,
            nextReviewAt: T0 + 7 * DAY_MS,
            reviewCount: 3,
            totalReviewMinutes: 4,
            wordPerformance: [],
          },
        ],
      }),
    );

    const importRes = await importBackup(
      parsed,
      {
        getAllMemorized: () => service.getAllMemorized(PROFILE_ID),
        saveMemorizedRecord: (r) => service.saveMemorizedRecord(r, PROFILE_ID),
      },
      () => true,
    );
    expect(importRes).toEqual({ added: 1, skipped: 0, failed: false });

    const importedPassage = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID, 18);
    expect(importedPassage).not.toBeNull();
    expect(importedPassage?.endVerse).toBe(18);
    expect(importedPassage?.targetType).toBe('passage');
    expect(importedPassage?.bibleVerseReference).toBe('16');
    expect(importedPassage?.verseTexts).toEqual(johnTexts);
    expect(await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID)).toBeNull();
  });

  it('10b. Preserves genuine nested passages (16–18 and 17–18) across migration and backup import, even alongside legacy segments and single-verse records', async () => {
    const T0 = Date.UTC(2026, 10, 29, 10, 0, 0);
    const v16 = 'Car Dieu a tant aimé le monde qu’il a donné son Fils unique.';
    const v17 = 'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.';
    const v18 = 'Celui qui croit en lui n’est point jugé; mais celui qui ne croit pas est déjà jugé.';

    const makeBaseFsrs = (stability: number, repetitions: number) => ({
      stability,
      difficulty: 4.5,
      recallProbability: 0.9,
      lastInterval: 3,
      nextInterval: Math.round(stability),
      elapsedDays: 1,
      repetitions,
      requestedRetention: 0.9,
    });

    // Exact reviewer scenario: two genuine nested passages 16–18 and 17–18 whose
    // `bibleVerseText` matches their opening verse (`v16` and `v17` respectively)
    const nestedPassage16to18 = {
      id: recordUuid(USER_ID, {
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: 16,
        endVerse: 18,
        translationId: 'lsg',
      }),
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 18,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16-18',
      bibleVerseText: v16,
      verseTexts: [v16, v17, v18],
      targetType: 'passage' as const,
      targetId: 'joh:3:16-18:lsg',
      status: 'in-progress' as const,
      fsrsState: makeBaseFsrs(8.5, 3),
      favorite: true,
      tags: ['nested-16-18'],
      createdAt: T0 - 12 * DAY_MS,
      lastReviewedAt: T0 - DAY_MS,
      nextReviewAt: T0 + 7 * DAY_MS,
      reviewCount: 3,
      totalReviewMinutes: 4,
      wordPerformance: [],
    };

    const nestedPassage17to18 = {
      id: recordUuid(USER_ID, {
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: 17,
        endVerse: 18,
        translationId: 'lsg',
      }),
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 17,
      endVerse: 18,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:17-18',
      bibleVerseText: v17,
      verseTexts: [v17, v18],
      targetType: 'passage' as const,
      targetId: 'joh:3:17-18:lsg',
      status: 'in-progress' as const,
      fsrsState: makeBaseFsrs(6.2, 2),
      favorite: false,
      tags: ['nested-17-18'],
      createdAt: T0 - 9 * DAY_MS,
      lastReviewedAt: T0 - 2 * DAY_MS,
      nextReviewAt: T0 + 5 * DAY_MS,
      reviewCount: 2,
      totalReviewMinutes: 2.5,
      wordPerformance: [],
    };

    // Part A: Pure nested passages 16–18 + 17–18 survive repository migration untouched
    expect(isLegacyPerVersePassageSegment(nestedPassage16to18, [nestedPassage16to18, nestedPassage17to18])).toBe(false);
    expect(isLegacyPerVersePassageSegment(nestedPassage17to18, [nestedPassage16to18, nestedPassage17to18])).toBe(false);

    mockDb.put('memorization_records', nestedPassage16to18);
    mockDb.put('memorization_records', nestedPassage17to18);

    const migratedNestedOnly = await memRepo.listByUser(USER_ID);
    expect(migratedNestedOnly).toHaveLength(2);
    const mig16to18 = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID, 18);
    const mig17to18 = await service.getMemorizedRecord('joh', 3, 17, 'lsg', PROFILE_ID, 18);
    expect(mig16to18?.endVerse).toBe(18);
    expect(mig16to18?.verseTexts).toEqual([v16, v17, v18]);
    expect(mig17to18?.endVerse).toBe(18);
    expect(mig17to18?.verseTexts).toEqual([v17, v18]);
    expect(await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID)).toBeNull();
    expect(await service.getMemorizedRecord('joh', 3, 17, 'lsg', PROFILE_ID)).toBeNull();

    // Part B: Mixed migration with nested passages 16–18 & 17–18 + legacy `73309cb` per-verse segments + single-verse records
    mockDb.reset();
    const legacySeg16 = {
      id: 'legacy_seg_16',
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 18,
      translationId: 'lsg',
      bibleVerseReference: '16',
      bibleVerseText: v16,
      verseTexts: [v16, v17, v18],
      targetType: 'passage' as const,
      targetId: 'joh:3:16:lsg',
      status: 'in-progress' as const,
      fsrsState: makeBaseFsrs(3.1, 1),
      favorite: false,
      tags: [],
      createdAt: T0 - 20 * DAY_MS,
      lastReviewedAt: T0 - 5 * DAY_MS,
      nextReviewAt: T0 - DAY_MS,
      reviewCount: 1,
      totalReviewMinutes: 1,
      wordPerformance: [],
    };
    const legacySeg17StrippedTarget = {
      ...legacySeg16,
      id: 'legacy_seg_17',
      verseNumber: 17,
      bibleVerseReference: '17',
      bibleVerseText: v17,
      targetId: undefined,
    };
    const singleVerse18 = {
      ...legacySeg16,
      id: recordUuid(USER_ID, {
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: 18,
        endVerse: undefined,
        translationId: 'lsg',
      }),
      verseNumber: 18,
      endVerse: undefined,
      bibleVerseReference: 'Jean 3:18',
      bibleVerseText: v18,
      verseTexts: [v18],
      targetType: 'single-verse' as const,
      targetId: undefined,
    };

    mockDb.put('memorization_records', nestedPassage16to18);
    mockDb.put('memorization_records', nestedPassage17to18);
    mockDb.put('memorization_records', legacySeg16);
    mockDb.put('memorization_records', legacySeg17StrippedTarget);
    mockDb.put('memorization_records', singleVerse18);

    const mixedMigrated = await memRepo.listByUser(USER_ID);
    // Expect 5 distinct canonical records: passages 16–18 & 17–18, plus single verses 16, 17, 18
    expect(mixedMigrated).toHaveLength(5);

    const after16to18 = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID, 18);
    const after17to18 = await service.getMemorizedRecord('joh', 3, 17, 'lsg', PROFILE_ID, 18);
    const afterSingle16 = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    const afterSingle17 = await service.getMemorizedRecord('joh', 3, 17, 'lsg', PROFILE_ID);
    const afterSingle18 = await service.getMemorizedRecord('joh', 3, 18, 'lsg', PROFILE_ID);

    expect(after16to18?.endVerse).toBe(18);
    expect(after16to18?.verseTexts).toEqual([v16, v17, v18]);
    expect(after17to18?.endVerse).toBe(18);
    expect(after17to18?.verseTexts).toEqual([v17, v18]);
    expect(afterSingle16?.endVerse).toBeUndefined();
    expect(afterSingle16?.verseTexts).toEqual([v16]);
    expect(afterSingle17?.endVerse).toBeUndefined();
    expect(afterSingle17?.verseTexts).toEqual([v17]);
    expect(afterSingle18?.endVerse).toBeUndefined();
    expect(afterSingle18?.verseTexts).toEqual([v18]);

    // Part C: Backup parse + import with nested passages + legacy segments + single-verse records
    mockDb.reset();
    const backupPayload = parseBackup(
      JSON.stringify({
        app: 'versyflow',
        version: 1,
        records: [
          nestedPassage16to18,
          nestedPassage17to18,
          legacySeg16,
          legacySeg17StrippedTarget,
          singleVerse18,
        ],
      }),
    );
    const importedResult = await importBackup(
      backupPayload,
      {
        getAllMemorized: () => service.getAllMemorized(PROFILE_ID),
        saveMemorizedRecord: (r) => service.saveMemorizedRecord(r, PROFILE_ID),
      },
      () => true,
    );
    expect(importedResult).toEqual({ added: 5, skipped: 0, failed: false });

    const imp16to18 = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID, 18);
    const imp17to18 = await service.getMemorizedRecord('joh', 3, 17, 'lsg', PROFILE_ID, 18);
    const impSingle16 = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    const impSingle17 = await service.getMemorizedRecord('joh', 3, 17, 'lsg', PROFILE_ID);
    const impSingle18 = await service.getMemorizedRecord('joh', 3, 18, 'lsg', PROFILE_ID);

    expect(imp16to18?.endVerse).toBe(18);
    expect(imp16to18?.verseTexts).toEqual([v16, v17, v18]);
    expect(imp17to18?.endVerse).toBe(18);
    expect(imp17to18?.verseTexts).toEqual([v17, v18]);
    expect(impSingle16?.endVerse).toBeUndefined();
    expect(impSingle16?.verseTexts).toEqual([v16]);
    expect(impSingle17?.endVerse).toBeUndefined();
    expect(impSingle17?.verseTexts).toEqual([v17]);
    expect(impSingle18?.endVerse).toBeUndefined();
    expect(impSingle18?.verseTexts).toEqual([v18]);
  });

  it('11. Partitions migration, record aliases, and review-log reads strictly by owner when two accounts share identical legacy keys', async () => {
    const T0 = Date.UTC(2026, 10, 29, 11, 0, 0);
    const USER_A = 'user-account-A';
    const USER_B = 'user-account-B';
    const sharedLegacyKey = 'joh:3:16:lsg';

    const serviceA = new LocalMemorizationService(
      fsrs,
      'profile-A',
      async () => USER_A,
      () => memRepo,
      async (uid, entry) => {
        await logRepo.append(uid, {
          ...entry,
          id: entry.id || crypto.randomUUID(),
        });
      },
    );
    const serviceB = new LocalMemorizationService(
      fsrs,
      'profile-B',
      async () => USER_B,
      () => memRepo,
      async (uid, entry) => {
        await logRepo.append(uid, {
          ...entry,
          id: entry.id || crypto.randomUUID(),
        });
      },
    );

    const makeLegacyRow = (userId: string, customId: string) => ({
      id: customId,
      userId,
      learnerProfileId: `profile-${userId}`,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: 'Car Dieu a tant aimé le monde.',
      targetId: sharedLegacyKey,
      status: 'in-progress' as const,
      fsrsState: {
        stability: 4.5,
        difficulty: 5,
        recallProbability: 0.9,
        lastInterval: 2,
        nextInterval: 5,
        elapsedDays: 1,
        repetitions: 2,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: [],
      createdAt: T0 - 5 * DAY_MS,
      lastReviewedAt: T0 - DAY_MS,
      nextReviewAt: T0 + 4 * DAY_MS,
      reviewCount: 2,
      totalReviewMinutes: 2,
      wordPerformance: [],
    });

    mockDb.put('memorization_records', makeLegacyRow(USER_A, 'legacy_row_A'));
    mockDb.put('memorization_records', makeLegacyRow(USER_B, 'legacy_row_B'));

    // Both accounts have legacy review logs pointing to the EXACT SAME legacy key `joh:3:16:lsg`
    mockDb.put('review_logs', {
      id: 'log_account_A',
      userId: USER_A,
      memorizationRecordId: sharedLegacyKey,
      answeredAt: T0 - 2 * DAY_MS,
      rating: 'good',
      actualInterval: 1,
      predictedInterval: 4,
      stabilityBefore: 2,
      stabilityAfter: 4.5,
      difficultyBefore: 5,
      difficultyAfter: 5,
      wordPerformance: [],
    });
    mockDb.put('review_logs', {
      id: 'log_account_B',
      userId: USER_B,
      memorizationRecordId: sharedLegacyKey,
      answeredAt: T0 - DAY_MS,
      rating: 'easy',
      actualInterval: 2,
      predictedInterval: 7,
      stabilityBefore: 3,
      stabilityAfter: 6.5,
      difficultyBefore: 4.8,
      difficultyAfter: 4.5,
      wordPerformance: [],
    });

    // Migrate ONLY Account A first
    const migratedA = await memRepo.listByUser(USER_A);
    expect(migratedA).toHaveLength(1);
    const canonicalIdA = migratedA[0].id;

    // Account B's raw review log MUST NOT have been rewritten to Account A's canonicalId!
    const rawLogsAfterAMigration = mockDb.list<{
      id: string;
      userId: string;
      memorizationRecordId: string;
    }>('review_logs');
    const rawLogB = rawLogsAfterAMigration.find((l) => l.id === 'log_account_B');
    expect(rawLogB?.userId).toBe(USER_B);
    expect(rawLogB?.memorizationRecordId).toBe(sharedLegacyKey);

    // Account A only sees `log_account_A` across every read API (even before Account B migrates!)
    const logsForAViaService = await serviceA.getReviewLogsForRecord(sharedLegacyKey);
    expect(logsForAViaService.map((l) => l.id)).toEqual(['log_account_A']);
    expect((await logRepo.listByRecord(canonicalIdA)).map((l) => l.id)).toEqual([
      'log_account_A',
    ]);
    expect((await logRepo.listByRecord(sharedLegacyKey, USER_A)).map((l) => l.id)).toEqual([
      'log_account_A',
    ]);
    expect((await logRepo.listByUser(USER_A)).map((l) => l.id)).toEqual(['log_account_A']);

    // Now migrate Account B and verify Account B still exclusively owns `log_account_B`
    const migratedB = await memRepo.listByUser(USER_B);
    expect(migratedB).toHaveLength(1);
    const canonicalIdB = migratedB[0].id;
    expect(canonicalIdB).not.toBe(canonicalIdA);

    const logsForBViaService = await serviceB.getReviewLogsForRecord(sharedLegacyKey);
    expect(logsForBViaService.map((l) => l.id)).toEqual(['log_account_B']);
    expect((await logRepo.listByRecord(canonicalIdB)).map((l) => l.id)).toEqual([
      'log_account_B',
    ]);
    expect((await logRepo.listByRecord(sharedLegacyKey, USER_B)).map((l) => l.id)).toEqual([
      'log_account_B',
    ]);
    expect((await logRepo.listByUser(USER_B)).map((l) => l.id)).toEqual(['log_account_B']);
  });

  it('12. Verifies the complete verse tuple after alias resolution so passage and single-verse lookups never cross-contaminate', async () => {
    const T0 = Date.UTC(2026, 10, 29, 12, 0, 0);
    const v16 = 'Car Dieu a tant aimé le monde.';
    const v17 = 'Dieu n’a pas envoyé son Fils pour juger.';
    const v18 = 'Celui qui croit en lui n’est point jugé.';

    // 1. Seed a legacy `73309cb` row whose old `id` WAS the 16–18 passage UUID AND whose `targetId` WAS `joh:3:16:lsg`
    const legacyPassageShapedUuid = recordUuid(USER_ID, {
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 18,
      translationId: 'lsg',
    });
    mockDb.put('memorization_records', {
      id: legacyPassageShapedUuid,
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 18,
      translationId: 'lsg',
      bibleVerseReference: '16',
      bibleVerseText: v16,
      verseTexts: [v16, v17, v18],
      targetType: 'passage' as const,
      targetId: 'joh:3:16:lsg',
      status: 'in-progress' as const,
      fsrsState: {
        stability: 12,
        difficulty: 4.2,
        recallProbability: 0.9,
        lastInterval: 6,
        nextInterval: 12,
        elapsedDays: 1,
        repetitions: 4,
        requestedRetention: 0.9,
      },
      favorite: true,
      tags: [],
      createdAt: T0 - 15 * DAY_MS,
      lastReviewedAt: T0 - DAY_MS,
      nextReviewAt: T0 + 11 * DAY_MS,
      reviewCount: 4,
      totalReviewMinutes: 5,
      wordPerformance: [],
    });

    await memRepo.listByUser(USER_ID);

    // Direction A (only single-verse 16 exists after migration):
    const single16 = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    expect(single16).not.toBeNull();
    expect(single16?.endVerse).toBeUndefined();
    expect(single16?.reviewCount).toBe(4);

    // Searching for passage `16–18` MUST return `null` (NEVER single-verse `16`!)
    const missingPassage = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID, 18);
    expect(missingPassage).toBeNull();

    // Starting a new passage `16–18` starts from clean `reviewCount = 1` instead of inheriting `16`'s `reviewCount = 4`
    const createdPassage = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 18,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16-18',
      bibleVerseText: `${v16} ${v17} ${v18}`,
      verseTexts: [v16, v17, v18],
      rating: Rating.GOOD,
      modality: 'review',
      profileId: PROFILE_ID,
      now: T0,
    });
    expect(createdPassage.record.endVerse).toBe(18);
    expect(createdPassage.record.reviewCount).toBe(1);

    // Both records now coexist: lookups in both directions return their own exact record
    const bothSingle = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    const bothPassage = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID, 18);
    expect(bothSingle?.endVerse).toBeUndefined();
    expect(bothSingle?.reviewCount).toBe(4);
    expect(bothPassage?.endVerse).toBe(18);
    expect(bothPassage?.reviewCount).toBe(1);

    // Direction B (only passage `16–18` exists):
    await memRepo.remove(USER_ID, bothSingle!.id);
    expect(await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID)).toBeNull();
    expect(await service.toggleFavorite('joh:3:16:lsg', false)).toBe(false);
    const remainingPassage = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID, 18);
    expect(remainingPassage?.endVerse).toBe(18);
    expect(remainingPassage?.reviewCount).toBe(1);
  });

  it('13. Rolls back record mutations on review-log write failure and stays idempotent on retry across all learning modes and updateRecordAfterReview', async () => {
    const T0 = Date.UTC(2026, 10, 29, 13, 0, 0);
    let failNextLogWrite = false;

    const resilientService = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => memRepo,
      async (uid, entry) => {
        if (failNextLogWrite) {
          failNextLogWrite = false;
          throw new Error('simulated-journal-failure');
        }
        await logRepo.append(uid, {
          ...entry,
          id: entry.id || crypto.randomUUID(),
        });
      },
    );

    // 1. Test every learning modality (`discover`, `cloze`, `flashcard`, `write`, `review`) on a brand-new verse (`0 -> 1`)
    const modalities = ['discover', 'cloze', 'flashcard', 'write', 'review'] as const;
    for (let idx = 0; idx < modalities.length; idx++) {
      const modality = modalities[idx];
      const verseNumber = 20 + idx;

      failNextLogWrite = true;
      await expect(
        resilientService.recordLearningAttempt({
          bookId: 'psa',
          chapterNumber: 23,
          verseNumber,
          translationId: 'lsg',
          bibleVerseReference: `Psaume 23:${verseNumber}`,
          bibleVerseText: `Verset test ${verseNumber}`,
          rating: Rating.GOOD,
          modality,
          wordObservations: [{ wordIndex: 0, word: 'Verset', recalled: true, recallTimeMs: 420 }],
          durationMs: 30_000,
          profileId: PROFILE_ID,
          now: T0,
        }),
      ).rejects.toThrow('simulated-journal-failure');

      // Failed attempt rolled back cleanly: NO phantom unlogged record exists yet
      expect(
        await resilientService.getMemorizedRecord('psa', 23, verseNumber, 'lsg', PROFILE_ID),
      ).toBeNull();

      // Retry (even WITHOUT passing `attemptId`!) succeeds with `reviewCount === 1` and 1 log
      const retried = await resilientService.recordLearningAttempt({
        bookId: 'psa',
        chapterNumber: 23,
        verseNumber,
        translationId: 'lsg',
        bibleVerseReference: `Psaume 23:${verseNumber}`,
        bibleVerseText: `Verset test ${verseNumber}`,
        rating: Rating.GOOD,
        modality,
        wordObservations: [{ wordIndex: 0, word: 'Verset', recalled: true, recallTimeMs: 420 }],
        durationMs: 30_000,
        profileId: PROFILE_ID,
        now: T0,
      });

      expect(retried.record.reviewCount, `modality ${modality}`).toBe(1);
      expect(retried.record.wordPerformance[0]?.totalAttempts, `modality ${modality}`).toBe(1);
      expect(retried.record.totalReviewMinutes, `modality ${modality}`).toBe(0.5);
      const logs = await resilientService.getReviewLogsForRecord(retried.record.id, PROFILE_ID);
      expect(logs, `modality ${modality}`).toHaveLength(1);
    }

    // 2. Existing record (`reviewCount = 1`) fails journal write -> rolls back -> retry advances `1 -> 2` (NEVER `3`) for 1 new log
    const target = await resilientService.getMemorizedRecord('psa', 23, 24, 'lsg', PROFILE_ID);
    expect(target?.reviewCount).toBe(1);
    const stabilityAfterFirst = target!.fsrsState.stability;

    failNextLogWrite = true;
    await expect(
      resilientService.recordLearningAttempt({
        bookId: 'psa',
        chapterNumber: 23,
        verseNumber: 24,
        translationId: 'lsg',
        bibleVerseReference: 'Psaume 23:24',
        bibleVerseText: 'Verset test 24',
        rating: Rating.GOOD,
        modality: 'review',
        profileId: PROFILE_ID,
        now: T0 + 3 * DAY_MS,
        attemptId: 'attempt-psa-23-24-r2',
      }),
    ).rejects.toThrow('simulated-journal-failure');

    const afterRollback = await resilientService.getMemorizedRecord('psa', 23, 24, 'lsg', PROFILE_ID);
    expect(afterRollback?.reviewCount).toBe(1);
    expect(afterRollback?.fsrsState.stability).toBe(stabilityAfterFirst);

    const secondCommit = await resilientService.recordLearningAttempt({
      bookId: 'psa',
      chapterNumber: 23,
      verseNumber: 24,
      translationId: 'lsg',
      bibleVerseReference: 'Psaume 23:24',
      bibleVerseText: 'Verset test 24',
      rating: Rating.GOOD,
      modality: 'review',
      profileId: PROFILE_ID,
      now: T0 + 3 * DAY_MS,
      attemptId: 'attempt-psa-23-24-r2',
    });
    expect(secondCommit.record.reviewCount).toBe(2);
    expect(await resilientService.getReviewLogsForRecord(target!.id, PROFILE_ID)).toHaveLength(2);

    // Repeating the same `attemptId` after commit is an idempotent no-op
    const duplicateCall = await resilientService.recordLearningAttempt({
      bookId: 'psa',
      chapterNumber: 23,
      verseNumber: 24,
      translationId: 'lsg',
      bibleVerseReference: 'Psaume 23:24',
      bibleVerseText: 'Verset test 24',
      rating: Rating.GOOD,
      modality: 'review',
      profileId: PROFILE_ID,
      now: T0 + 3 * DAY_MS,
      attemptId: 'attempt-psa-23-24-r2',
    });
    expect(duplicateCall.record.reviewCount).toBe(2);
    expect(await resilientService.getReviewLogsForRecord(target!.id, PROFILE_ID)).toHaveLength(2);

    // 3. `updateRecordAfterReview`: journal failure rolls back `reviewCount`, and retry advances `2 -> 3` (NEVER `4`)
    const nextReviewCalc = await fsrs.review(
      secondCommit.record.fsrsState,
      Rating.EASY,
      T0 + 10 * DAY_MS,
    );
    failNextLogWrite = true;
    await expect(
      resilientService.updateRecordAfterReview(
        target!.id,
        Rating.EASY,
        nextReviewCalc.state,
        nextReviewCalc.due.getTime(),
        [],
        secondCommit.record.fsrsState.stability,
        secondCommit.record.fsrsState.difficulty,
        nextReviewCalc.scheduledDays,
        7,
        PROFILE_ID,
        T0 + 10 * DAY_MS,
        'review-update-psa-23-24-r3',
      ),
    ).rejects.toThrow('simulated-journal-failure');

    const afterUpdateRollback = await resilientService.getMemorizedRecord(
      'psa',
      23,
      24,
      'lsg',
      PROFILE_ID,
    );
    expect(afterUpdateRollback?.reviewCount).toBe(2);
    expect(await resilientService.getReviewLogsForRecord(target!.id, PROFILE_ID)).toHaveLength(2);

    const updateSucceeded = await resilientService.updateRecordAfterReview(
      target!.id,
      Rating.EASY,
      nextReviewCalc.state,
      nextReviewCalc.due.getTime(),
      [],
      secondCommit.record.fsrsState.stability,
      secondCommit.record.fsrsState.difficulty,
      nextReviewCalc.scheduledDays,
      7,
      PROFILE_ID,
      T0 + 10 * DAY_MS,
      'review-update-psa-23-24-r3',
    );
    expect(updateSucceeded).toBe(true);
    const afterUpdateRetry = await resilientService.getMemorizedRecord(
      'psa',
      23,
      24,
      'lsg',
      PROFILE_ID,
    );
    expect(afterUpdateRetry?.reviewCount).toBe(3);
    expect(await resilientService.getReviewLogsForRecord(target!.id, PROFILE_ID)).toHaveLength(3);
  });

  it('14. Preserves genuine multi-verse passages carrying a unitary legacy id or targetId ("joh:3:16:lsg") across repository migration and backup import', async () => {
    const T0 = Date.UTC(2026, 10, 29, 9, 0, 0);
    const fullPassageText = [
      "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
      'Celui qui croit en lui n’est point jugé.',
    ].join(' ');

    // Direct unit check on `isLegacyPerVersePassageSegment`:
    // A real 16-18 passage with unitary `id` AND `targetId === "joh:3:16:lsg"` MUST NOT be classified as a legacy single-verse segment.
    expect(
      isLegacyPerVersePassageSegment({
        id: 'joh:3:16:lsg',
        targetId: 'joh:3:16:lsg',
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: 16,
        endVerse: 18,
        translationId: 'lsg',
        bibleVerseReference: 'Jean 3:16-18',
        bibleVerseText: fullPassageText,
        verseTexts: [
          "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
          'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
          'Celui qui croit en lui n’est point jugé.',
        ],
      }),
    ).toBe(false);

    // Even an ambiguous 16-18 passage with a single-verse display label ("Jean 3:16") AND unitary `id`/`targetId`
    // MUST NOT be collapsed:
    expect(
      isLegacyPerVersePassageSegment({
        id: 'joh:3:16:lsg',
        targetId: 'joh:3:16:lsg',
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: 16,
        endVerse: 18,
        translationId: 'lsg',
        bibleVerseReference: 'Jean 3:16',
        bibleVerseText: fullPassageText,
        verseTexts: [
          "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
          'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
          'Celui qui croit en lui n’est point jugé.',
        ],
      }),
    ).toBe(false);

    // Contrast: a true `73309cb` opening-verse segment (bare numeric ref "16", single-verse body,
    // multi-verse session `verseTexts`, and unitary `targetId`/`id`) STILL collapses:
    expect(
      isLegacyPerVersePassageSegment({
        id: 'joh:3:16:lsg',
        targetId: 'joh:3:16:lsg',
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: 16,
        endVerse: 18,
        translationId: 'lsg',
        bibleVerseReference: '16',
        bibleVerseText:
          "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
        verseTexts: [
          "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
          'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
          'Celui qui croit en lui n’est point jugé.',
        ],
      }),
    ).toBe(true);

    // (A) Repository migration with BOTH a real passage carrying unitary `id: "joh:3:16:lsg"` + `targetId: "joh:3:16:lsg"`
    // AND a coexisting single-verse `3:16` record in the same user store:
    const baseFsrs = await fsrs.newState(Rating.GOOD, T0 - 5 * DAY_MS);
    mockDb.put('memorization_records', {
      id: 'joh:3:16:lsg',
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      endVerse: 18,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16-18',
      bibleVerseText: fullPassageText,
      verseTexts: [
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
        'Dieu, en effet, n’a pas envoyé son Fils dans le monde pour qu’il juge le monde.',
        'Celui qui croit en lui n’est point jugé.',
      ],
      status: 'in-progress',
      fsrsState: { ...baseFsrs, stability: 9.5, repetitions: 3 },
      favorite: true,
      tags: ['passage'],
      createdAt: T0 - 5 * DAY_MS,
      lastReviewedAt: T0 - DAY_MS,
      nextReviewAt: T0 + 8 * DAY_MS,
      reviewCount: 3,
      totalReviewMinutes: 4,
      wordPerformance: [],
      targetId: 'joh:3:16:lsg',
      targetType: 'passage',
    });
    mockDb.put('memorization_records', {
      id: legacySingleVerseRecordUuid(USER_ID, {
        bookId: 'joh',
        chapterNumber: 3,
        verseNumber: 16,
        translationId: 'lsg',
      }),
      userId: USER_ID,
      learnerProfileId: PROFILE_ID,
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText:
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      verseTexts: [
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      ],
      status: 'in-progress',
      fsrsState: { ...baseFsrs, stability: 3.1, repetitions: 1 },
      favorite: false,
      tags: ['single'],
      createdAt: T0 - 2 * DAY_MS,
      lastReviewedAt: T0 - DAY_MS,
      nextReviewAt: T0 + 2 * DAY_MS,
      reviewCount: 1,
      totalReviewMinutes: 1,
      wordPerformance: [],
      targetId: 'joh:3:16:lsg',
      targetType: 'single-verse',
    });

    const migratedAll = await service.getAllMemorized(PROFILE_ID);
    const migratedPassage = migratedAll.find((r) => r.endVerse === 18);
    const migratedSingle = migratedAll.find((r) => r.endVerse === undefined);

    expect(migratedPassage).toBeDefined();
    expect(migratedPassage?.bibleVerseReference).toBe('Jean 3:16-18');
    expect(migratedPassage?.bibleVerseText).toBe(fullPassageText);
    expect(migratedPassage?.reviewCount).toBe(3);
    expect(migratedPassage?.targetId).not.toBe('joh:3:16:lsg');

    expect(migratedSingle).toBeDefined();
    expect(migratedSingle?.bibleVerseReference).toBe('Jean 3:16');
    expect(migratedSingle?.reviewCount).toBe(1);

    // Single-verse lookup (`endVerse === undefined`) strictly returns the single-verse sibling,
    // while passage lookup (`endVerse === 18`) strictly returns the 16-18 passage:
    const lookupSingle = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    const lookupPassage = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
      18,
    );
    expect(lookupSingle?.endVerse).toBeUndefined();
    expect(lookupSingle?.reviewCount).toBe(1);
    expect(lookupPassage?.endVerse).toBe(18);
    expect(lookupPassage?.reviewCount).toBe(3);

    // (B) Backup import with unitary `id` AND `targetId === "rom:8:31:lsg"` on a genuine 31-33 passage
    // alongside a single-verse `rom:8:31:lsg` entry in the same backup payload:
    const romPassageText =
      'Que dirons-nous donc à l’égard de ces choses ? Lui qui n’a point épargné son propre Fils. Qui accusera les élus de Dieu ?';
    const backupPayload = JSON.stringify({
      app: 'versyflow',
      version: 1,
      records: [
        {
          id: 'rom:8:31:lsg',
          targetId: 'rom:8:31:lsg',
          targetType: 'passage',
          bookId: 'rom',
          chapterNumber: 8,
          verseNumber: 31,
          endVerse: 33,
          translationId: 'lsg',
          bibleVerseReference: 'Romains 8:31-33',
          bibleVerseText: romPassageText,
          verseTexts: [
            'Que dirons-nous donc à l’égard de ces choses ?',
            'Lui qui n’a point épargné son propre Fils.',
            'Qui accusera les élus de Dieu ?',
          ],
          status: 'in-progress',
          fsrsState: {
            stability: 7.4,
            difficulty: 4.5,
            recallProbability: 0.94,
            lastInterval: 3,
            nextInterval: 7,
            elapsedDays: 1,
            repetitions: 2,
            requestedRetention: 0.9,
          },
          favorite: true,
          tags: [],
          createdAt: T0 - 4 * DAY_MS,
          lastReviewedAt: T0 - DAY_MS,
          nextReviewAt: T0 + 6 * DAY_MS,
          reviewCount: 2,
          totalReviewMinutes: 3,
          wordPerformance: [],
        },
        {
          id: 'rom:8:31:lsg',
          targetId: 'rom:8:31:lsg',
          targetType: 'single-verse',
          bookId: 'rom',
          chapterNumber: 8,
          verseNumber: 31,
          translationId: 'lsg',
          bibleVerseReference: 'Romains 8:31',
          bibleVerseText: 'Que dirons-nous donc à l’égard de ces choses ?',
          verseTexts: ['Que dirons-nous donc à l’égard de ces choses ?'],
          status: 'in-progress',
          fsrsState: {
            stability: 2.2,
            difficulty: 5.0,
            recallProbability: 0.9,
            lastInterval: 1,
            nextInterval: 2,
            elapsedDays: 0,
            repetitions: 1,
            requestedRetention: 0.9,
          },
          favorite: false,
          tags: [],
          createdAt: T0 - DAY_MS,
          lastReviewedAt: T0 - DAY_MS,
          nextReviewAt: T0 + DAY_MS,
          reviewCount: 1,
          totalReviewMinutes: 1,
          wordPerformance: [],
        },
      ],
    });

    const parsedBackup = parseBackup(backupPayload);
    const importRes = await importBackup(
      parsedBackup,
      {
        getAllMemorized: () => service.getAllMemorized(PROFILE_ID),
        saveMemorizedRecord: (r) => service.saveMemorizedRecord(r, PROFILE_ID),
      },
      () => true,
    );
    expect(importRes).toEqual({ added: 2, skipped: 0, failed: false });

    const importedPassage = await service.getMemorizedRecord(
      'rom',
      8,
      31,
      'lsg',
      PROFILE_ID,
      33,
    );
    const importedSingle = await service.getMemorizedRecord(
      'rom',
      8,
      31,
      'lsg',
      PROFILE_ID,
    );
    expect(importedPassage?.endVerse).toBe(33);
    expect(importedPassage?.bibleVerseReference).toBe('Romains 8:31-33');
    expect(importedPassage?.bibleVerseText).toBe(romPassageText);
    expect(importedPassage?.reviewCount).toBe(2);
    expect(importedPassage?.targetId).not.toBe('rom:8:31:lsg');
    expect(importedSingle?.endVerse).toBeUndefined();
    expect(importedSingle?.reviewCount).toBe(1);
  });

  it('15. Serializes concurrent attempts on the same verse and prevents a failing attempt rollback from deleting or reverting a succeeded attempt', async () => {
    const T0 = Date.UTC(2026, 10, 29, 11, 0, 0);

    // (A) Concurrent `recordLearningAttempt` on a brand-new verse where Attempt A's journal write
    // suspends and fails AFTER Attempt B was already launched on the exact same verse:
    let releaseAttemptALog!: () => void;
    const attemptALogGate = new Promise<void>((resolve) => {
      releaseAttemptALog = resolve;
    });
    let notifyAttemptAEnteredLog!: () => void;
    const attemptAEnteredLog = new Promise<void>((resolve) => {
      notifyAttemptAEnteredLog = resolve;
    });

    let logCallIndex = 0;
    let failNextUpsert = false;
    const realUpsert = memRepo.upsert.bind(memRepo);
    memRepo.upsert = async (uid, record) => {
      if (failNextUpsert) {
        failNextUpsert = false;
        throw new Error('simulated-upsert-failure');
      }
      return realUpsert(uid, record);
    };

    const concurrentService = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => memRepo,
      async (uid, entry) => {
        logCallIndex += 1;
        if (logCallIndex === 1) {
          notifyAttemptAEnteredLog();
          await attemptALogGate;
          throw new Error('attempt-A-log-failed');
        }
        await logRepo.append(uid, {
          ...entry,
          id: `log_conc_${logCallIndex}`,
        });
      },
    );

    const attemptAPromise = concurrentService.recordLearningAttempt({
      bookId: 'php',
      chapterNumber: 4,
      verseNumber: 13,
      translationId: 'lsg',
      bibleVerseReference: 'Philippiens 4:13',
      bibleVerseText: 'Je puis tout par celui qui me fortifie.',
      rating: Rating.GOOD,
      modality: 'cloze',
      profileId: PROFILE_ID,
      now: T0,
      attemptId: 'conc-attempt-A',
    });

    await attemptAEnteredLog;

    // Launch Attempt B while Attempt A is suspended inside `reviewLogWriter`:
    const attemptBPromise = concurrentService.recordLearningAttempt({
      bookId: 'php',
      chapterNumber: 4,
      verseNumber: 13,
      translationId: 'lsg',
      bibleVerseReference: 'Philippiens 4:13',
      bibleVerseText: 'Je puis tout par celui qui me fortifie.',
      rating: Rating.EASY,
      modality: 'write',
      profileId: PROFILE_ID,
      now: T0 + 10_000,
      attemptId: 'conc-attempt-B',
    });

    releaseAttemptALog();
    const [resA, resB] = await Promise.allSettled([
      attemptAPromise,
      attemptBPromise,
    ]);

    expect(resA.status).toBe('rejected');
    expect(resB.status).toBe('fulfilled');

    const persistedAfterAB = await concurrentService.getMemorizedRecord(
      'php',
      4,
      13,
      'lsg',
      PROFILE_ID,
    );
    expect(persistedAfterAB).not.toBeNull();
    expect(persistedAfterAB?.reviewCount).toBe(1);
    expect(persistedAfterAB?.lastReviewedAt).toBe(T0 + 10_000);
    const logsAfterAB = await concurrentService.getReviewLogsForRecord(
      persistedAfterAB!.id,
      PROFILE_ID,
    );
    expect(logsAfterAB).toHaveLength(1);
    expect(logsAfterAB[0]?.rating).toBe('easy');

    // (B) Concurrent `repo.upsert` failure on Attempt C paired with succeeding Attempt D on the existing verse:
    failNextUpsert = true;
    const [resC, resD] = await Promise.allSettled([
      concurrentService.recordLearningAttempt({
        bookId: 'php',
        chapterNumber: 4,
        verseNumber: 13,
        translationId: 'lsg',
        bibleVerseReference: 'Philippiens 4:13',
        bibleVerseText: 'Je puis tout par celui qui me fortifie.',
        rating: Rating.HARD,
        modality: 'review',
        profileId: PROFILE_ID,
        now: T0 + DAY_MS,
        attemptId: 'conc-attempt-C-upsert-fail',
      }),
      concurrentService.recordLearningAttempt({
        bookId: 'php',
        chapterNumber: 4,
        verseNumber: 13,
        translationId: 'lsg',
        bibleVerseReference: 'Philippiens 4:13',
        bibleVerseText: 'Je puis tout par celui qui me fortifie.',
        rating: Rating.GOOD,
        modality: 'review',
        profileId: PROFILE_ID,
        now: T0 + DAY_MS + 5_000,
        attemptId: 'conc-attempt-D-succeeds',
      }),
    ]);

    expect(resC.status).toBe('rejected');
    expect(resD.status).toBe('fulfilled');
    const persistedAfterCD = await concurrentService.getMemorizedRecord(
      'php',
      4,
      13,
      'lsg',
      PROFILE_ID,
    );
    expect(persistedAfterCD?.reviewCount).toBe(2);
    expect(
      await concurrentService.getReviewLogsForRecord(
        persistedAfterCD!.id,
        PROFILE_ID,
      ),
    ).toHaveLength(2);

    // (C) Defense-in-depth CAS guard: if an out-of-band repository write advances the record
    // while `reviewLogWriter` is pending and then `reviewLogWriter` throws, `rollbackRecordMutation`
    // MUST detect the changed commitToken / fingerprint and refuse to overwrite or delete the newer state:
    const casService = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => memRepo,
      async () => {
        const liveCurrent = await memRepo.getById(
          USER_ID,
          persistedAfterCD!.id,
        );
        await realUpsert(USER_ID, {
          ...liveCurrent!,
          reviewCount: 99,
          lastReviewedAt: T0 + 20 * DAY_MS,
          appliedAttempts: [],
        });
        throw new Error('out-of-band-concurrent-log-failure');
      },
    );

    await expect(
      casService.recordLearningAttempt({
        bookId: 'php',
        chapterNumber: 4,
        verseNumber: 13,
        translationId: 'lsg',
        bibleVerseReference: 'Philippiens 4:13',
        bibleVerseText: 'Je puis tout par celui qui me fortifie.',
        rating: Rating.AGAIN,
        modality: 'review',
        profileId: PROFILE_ID,
        now: T0 + 2 * DAY_MS,
        attemptId: 'conc-attempt-E-cas-guard',
      }),
    ).rejects.toThrow('out-of-band-concurrent-log-failure');

    const preservedOutOfBand = await concurrentService.getMemorizedRecord(
      'php',
      4,
      13,
      'lsg',
      PROFILE_ID,
    );
    expect(preservedOutOfBand?.reviewCount).toBe(99);
    expect(preservedOutOfBand?.lastReviewedAt).toBe(T0 + 20 * DAY_MS);
  });

  it('16. Persists attemptId idempotency across service recreation for both full-completion replay and partial-failure log resumption', async () => {
    const T0 = Date.UTC(2026, 10, 29, 14, 0, 0);
    let upsertCalls = 0;
    const rawUpsert = memRepo.upsert.bind(memRepo);
    let failRollbackUpsertOrRemove = false;
    const rawRemove = memRepo.remove.bind(memRepo);
    const rawCompareAndRollback = memRepo.compareAndRollback.bind(memRepo);

    memRepo.upsert = async (uid, record) => {
      if (failRollbackUpsertOrRemove) {
        throw new Error('simulated-rollback-upsert-failure');
      }
      upsertCalls += 1;
      return rawUpsert(uid, record);
    };
    memRepo.remove = async (uid, id) => {
      if (failRollbackUpsertOrRemove) {
        throw new Error('simulated-rollback-remove-failure');
      }
      return rawRemove(uid, id);
    };
    memRepo.compareAndRollback = async (
      uid,
      persistedId,
      expectedWritten,
      previousRecord,
    ) => {
      if (failRollbackUpsertOrRemove) {
        throw new Error('simulated-rollback-cas-failure');
      }
      return rawCompareAndRollback(
        uid,
        persistedId,
        expectedWritten,
        previousRecord,
      );
    };

    const makeServiceInstance = (shouldFailLog: boolean) =>
      new LocalMemorizationService(
        fsrs,
        PROFILE_ID,
        async () => USER_ID,
        () => memRepo,
        async (uid, entry) => {
          if (shouldFailLog) {
            throw new Error('simulated-log-crash-before-recreation');
          }
          await logRepo.append(uid, {
            ...entry,
            id: entry.id || `log_recreate_${Date.now()}_${Math.random()}`,
          });
        },
      );

    // 1. Répétition après succès complet + recréation d'une nouvelle instance `LocalMemorizationService`:
    const serviceInstance1 = makeServiceInstance(false);
    const firstResult = await serviceInstance1.recordLearningAttempt({
      bookId: 'jos',
      chapterNumber: 1,
      verseNumber: 9,
      translationId: 'lsg',
      bibleVerseReference: 'Josué 1:9',
      bibleVerseText: 'Fortifie-toi et prends courage.',
      rating: Rating.GOOD,
      modality: 'cloze',
      profileId: PROFILE_ID,
      now: T0,
      attemptId: 'durable-attempt-complete-1',
    });
    expect(firstResult.record.reviewCount).toBe(1);
    const upsertsAfterFirst = upsertCalls;
    expect(
      await serviceInstance1.getReviewLogsForRecord(
        firstResult.record.id,
        PROFILE_ID,
      ),
    ).toHaveLength(1);

    // Recreate a brand-new service instance (empty in-memory state!) and replay `durable-attempt-complete-1`:
    const serviceInstance2 = makeServiceInstance(false);
    const replayedAcrossInstance = await serviceInstance2.recordLearningAttempt({
      bookId: 'jos',
      chapterNumber: 1,
      verseNumber: 9,
      translationId: 'lsg',
      bibleVerseReference: 'Josué 1:9',
      bibleVerseText: 'Fortifie-toi et prends courage.',
      rating: Rating.GOOD,
      modality: 'cloze',
      profileId: PROFILE_ID,
      now: T0 + 30_000,
      attemptId: 'durable-attempt-complete-1',
    });
    expect(replayedAcrossInstance.record.reviewCount).toBe(1);
    expect(replayedAcrossInstance.scheduledDays).toBe(
      firstResult.scheduledDays,
    );
    expect(upsertCalls).toBe(upsertsAfterFirst);
    expect(
      await serviceInstance2.getReviewLogsForRecord(
        firstResult.record.id,
        PROFILE_ID,
      ),
    ).toHaveLength(1);

    // Same cross-instance replay guarantee for `updateRecordAfterReview`:
    const nextReview = await fsrs.review(
      firstResult.record.fsrsState,
      Rating.EASY,
      T0 + 2 * DAY_MS,
    );
    expect(
      await serviceInstance2.updateRecordAfterReview(
        firstResult.record.id,
        Rating.EASY,
        nextReview.state,
        nextReview.due.getTime(),
        [],
        firstResult.record.fsrsState.stability,
        firstResult.record.fsrsState.difficulty,
        nextReview.scheduledDays,
        2,
        PROFILE_ID,
        T0 + 2 * DAY_MS,
        'durable-review-update-2',
      ),
    ).toBe(true);
    const upsertsAfterReviewUpdate = upsertCalls;

    const serviceInstance3 = makeServiceInstance(false);
    expect(
      await serviceInstance3.updateRecordAfterReview(
        firstResult.record.id,
        Rating.EASY,
        nextReview.state,
        nextReview.due.getTime(),
        [],
        firstResult.record.fsrsState.stability,
        firstResult.record.fsrsState.difficulty,
        nextReview.scheduledDays,
        2,
        PROFILE_ID,
        T0 + 2 * DAY_MS + 15_000,
        'durable-review-update-2',
      ),
    ).toBe(true);
    const afterReviewReplay = await serviceInstance3.getMemorizedRecord(
      'jos',
      1,
      9,
      'lsg',
      PROFILE_ID,
    );
    expect(afterReviewReplay?.reviewCount).toBe(2);
    expect(upsertCalls).toBe(upsertsAfterReviewUpdate);
    expect(
      await serviceInstance3.getReviewLogsForRecord(
        firstResult.record.id,
        PROFILE_ID,
      ),
    ).toHaveLength(2);

    // 2. Reprise après échec partiel + recréation du service :
    // `repo.upsert` succeeds (`reviewCount: 0 -> 1`), then `reviewLogWriter` fails AND rollback fails,
    // leaving the progressed record persisted WITHOUT its review log.
    // Replaying the same `attemptId` on a newly recreated service instance MUST write the missing log
    // WITHOUT advancing FSRS a second time (`reviewCount` stays `1`, `upsertCalls` unchanged)!
    const failingInstance = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => memRepo,
      async () => {
        failRollbackUpsertOrRemove = true;
        throw new Error('journal-failed-and-rollback-blocked');
      },
    );

    await expect(
      failingInstance.recordLearningAttempt({
        bookId: 'isa',
        chapterNumber: 41,
        verseNumber: 10,
        translationId: 'lsg',
        bibleVerseReference: 'Ésaïe 41:10',
        bibleVerseText: 'Ne crains rien, car je suis avec toi.',
        rating: Rating.GOOD,
        modality: 'write',
        profileId: PROFILE_ID,
        now: T0 + 3 * DAY_MS,
        attemptId: 'durable-attempt-partial-resume',
      }),
    ).rejects.toThrow('journal-failed-and-rollback-blocked');

    failRollbackUpsertOrRemove = false;
    const partialRecord = await serviceInstance3.getMemorizedRecord(
      'isa',
      41,
      10,
      'lsg',
      PROFILE_ID,
    );
    expect(partialRecord?.reviewCount).toBe(1);
    expect(
      await serviceInstance3.getReviewLogsForRecord(
        partialRecord!.id,
        PROFILE_ID,
      ),
    ).toHaveLength(0);

    const upsertsBeforeResume = upsertCalls;
    const freshResumingInstance = makeServiceInstance(false);
    const resumed = await freshResumingInstance.recordLearningAttempt({
      bookId: 'isa',
      chapterNumber: 41,
      verseNumber: 10,
      translationId: 'lsg',
      bibleVerseReference: 'Ésaïe 41:10',
      bibleVerseText: 'Ne crains rien, car je suis avec toi.',
      rating: Rating.GOOD,
      modality: 'write',
      profileId: PROFILE_ID,
      now: T0 + 3 * DAY_MS + 60_000,
      attemptId: 'durable-attempt-partial-resume',
    });

    expect(resumed.record.reviewCount).toBe(1);
    expect(upsertCalls).toBe(upsertsBeforeResume);
    expect(
      await freshResumingInstance.getReviewLogsForRecord(
        partialRecord!.id,
        PROFILE_ID,
      ),
    ).toHaveLength(1);

    // And a subsequent replay across yet another fresh service instance does neither upsert nor second log write:
    const postResumeInstance = makeServiceInstance(false);
    const postResumeReplay = await postResumeInstance.recordLearningAttempt({
      bookId: 'isa',
      chapterNumber: 41,
      verseNumber: 10,
      translationId: 'lsg',
      bibleVerseReference: 'Ésaïe 41:10',
      bibleVerseText: 'Ne crains rien, car je suis avec toi.',
      rating: Rating.GOOD,
      modality: 'write',
      profileId: PROFILE_ID,
      now: T0 + 3 * DAY_MS + 120_000,
      attemptId: 'durable-attempt-partial-resume',
    });
    expect(postResumeReplay.record.reviewCount).toBe(1);
    expect(upsertCalls).toBe(upsertsBeforeResume);
    expect(
      await postResumeInstance.getReviewLogsForRecord(
        partialRecord!.id,
        PROFILE_ID,
      ),
    ).toHaveLength(1);
  });

  it('rollback never deletes or overwrites a subsequent write that preserved the failed attempt commitToken', async () => {
    const T0 = new Date(2026, 10, 29, 10, 0, 0).getTime();

    // 1. Brand-new record (`previousSnapshot === null`) where an intervening write
    //    spreads the stored record (retaining `commitToken`) and mutates either
    //    progression OR a non-fingerprint field (`favorite: true`).
    let triggerInterveningOnCreate: (() => Promise<void>) | null = null;
    const creatingService = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => memRepo,
      async (uid, entry) => {
        if (triggerInterveningOnCreate) {
          const hook = triggerInterveningOnCreate;
          triggerInterveningOnCreate = null;
          await hook();
          throw new Error('create-log-failed-after-intervening-write');
        }
        await logRepo.append(uid, { id: crypto.randomUUID(), ...entry });
      },
    );

    triggerInterveningOnCreate = async () => {
      const createdId = memRepo.computeId(USER_ID, {
        bookId: 'rom',
        chapterNumber: 8,
        verseNumber: 28,
        endVerse: undefined,
        translationId: 'lsg',
      });
      const live = await memRepo.getById(USER_ID, createdId);
      expect(live).not.toBeNull();
      expect(live?.appliedAttempts).toHaveLength(1);
      // Subsequent write preserves `live.appliedAttempts` (and even keeps
      // `reviewCount` / `lastReviewedAt` identical while toggling `favorite`)!
      await memRepo.upsert(USER_ID, {
        ...live!,
        favorite: true,
        tags: ['preserved-after-intervening-write'],
      });
    };

    await expect(
      creatingService.recordLearningAttempt({
        bookId: 'rom',
        chapterNumber: 8,
        verseNumber: 28,
        translationId: 'lsg',
        bibleVerseReference: 'Romains 8:28',
        bibleVerseText: 'Toutes choses concourent au bien de ceux qui aiment Dieu.',
        rating: Rating.GOOD,
        modality: 'flashcard',
        profileId: PROFILE_ID,
        now: T0,
        attemptId: 'att-create-with-intervening-write',
      }),
    ).rejects.toThrow('create-log-failed-after-intervening-write');

    // Rollback MUST NOT have deleted the newly created record or stripped the intervening write!
    const afterCreateRollback = await service.getMemorizedRecord(
      'rom',
      8,
      28,
      'lsg',
      PROFILE_ID,
    );
    expect(afterCreateRollback).not.toBeNull();
    expect(afterCreateRollback?.favorite).toBe(true);
    expect(afterCreateRollback?.tags).toEqual([
      'preserved-after-intervening-write',
    ]);
    expect(afterCreateRollback?.reviewCount).toBe(1);

    // 2. Existing record where an intervening attempt/write preserves the failed
    //    attempt's `commitToken` and advances `reviewCount` (both `recordLearningAttempt`
    //    and `updateRecordAfterReview`, including on a custom repository without `writeRevision`).
    const rawRecords = new Map<string, MemorizationRecord>();
    let removeCalled = false;
    const customRepoWithoutRevision = {
      computeId: (
        uid: string,
        rec: Pick<
          MemorizationRecord,
          'bookId' | 'chapterNumber' | 'verseNumber' | 'endVerse' | 'translationId'
        >,
      ) => recordUuid(uid, rec),
      upsert: async (
        uid: string,
        rec: Omit<MemorizationRecord, 'id' | 'learnerProfileId' | 'updatedAt'>,
      ) => {
        const id = recordUuid(uid, rec);
        const prev = rawRecords.get(id);
        rawRecords.set(id, {
          ...rec,
          id,
          learnerProfileId: prev?.learnerProfileId ?? PROFILE_ID,
          appliedAttempts:
            rec.appliedAttempts !== undefined
              ? rec.appliedAttempts.length > 0
                ? rec.appliedAttempts
                : undefined
              : prev?.appliedAttempts,
        });
      },
      getById: async (_uid: string, id: string) => rawRecords.get(id) ?? null,
      listByUser: async () => Array.from(rawRecords.values()),
      listDueByUser: async () => [],
      remove: async (_uid: string, id: string) => {
        removeCalled = true;
        rawRecords.delete(id);
      },
    };

    let customInterveningHook: (() => Promise<void>) | null = null;
    const customSvc = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => customRepoWithoutRevision,
      async (uid, entry) => {
        if (customInterveningHook) {
          const fn = customInterveningHook;
          customInterveningHook = null;
          await fn();
          throw new Error('custom-log-failed-after-later-attempt');
        }
        await logRepo.append(uid, { id: crypto.randomUUID(), ...entry });
      },
    );

    // Attempt A creates record in custom repo (no `writeRevision`), then before A's
    // log fails, a subsequent write appends Attempt B while preserving A's `commitToken`!
    const customTargetId = recordUuid(USER_ID, {
      bookId: 'php',
      chapterNumber: 4,
      verseNumber: 13,
      endVerse: undefined,
      translationId: 'lsg',
    });
    customInterveningHook = async () => {
      const current = await customRepoWithoutRevision.getById(
        USER_ID,
        customTargetId,
      );
      expect(current).not.toBeNull();
      await customRepoWithoutRevision.upsert(USER_ID, {
        ...current!,
        reviewCount: 2,
        appliedAttempts: [
          ...(current!.appliedAttempts ?? []),
          {
            ...current!.appliedAttempts![0],
            attemptId: 'att-subsequent-b',
            commitToken: 'tok-subsequent-b',
          },
        ],
      });
    };

    await expect(
      customSvc.recordLearningAttempt({
        bookId: 'php',
        chapterNumber: 4,
        verseNumber: 13,
        translationId: 'lsg',
        bibleVerseReference: 'Philippiens 4:13',
        bibleVerseText: 'Je puis tout par celui qui me fortifie.',
        rating: Rating.GOOD,
        modality: 'cloze',
        profileId: PROFILE_ID,
        now: T0 + DAY_MS,
        attemptId: 'att-initial-a',
      }),
    ).rejects.toThrow('custom-log-failed-after-later-attempt');

    expect(removeCalled).toBe(false);
    const survivingCustom = await customRepoWithoutRevision.getById(
      USER_ID,
      customTargetId,
    );
    expect(survivingCustom).not.toBeNull();
    expect(survivingCustom?.reviewCount).toBe(2);
    expect(
      survivingCustom?.appliedAttempts?.map((a) => a.attemptId),
    ).toEqual(['att-initial-a', 'att-subsequent-b']);

    // Also verify `updateRecordAfterReview` on an existing record does NOT overwrite
    // a subsequent write that preserved `commitToken`:
    customInterveningHook = async () => {
      const current = await customRepoWithoutRevision.getById(
        USER_ID,
        customTargetId,
      );
      await customRepoWithoutRevision.upsert(USER_ID, {
        ...current!,
        reviewCount: 4,
      });
    };
    const nextFsrs = await fsrs.review(
      survivingCustom!.fsrsState,
      Rating.GOOD,
      T0 + 2 * DAY_MS,
    );
    await expect(
      customSvc.updateRecordAfterReview(
        customTargetId,
        Rating.GOOD,
        nextFsrs.state,
        nextFsrs.due.getTime(),
        [],
        survivingCustom!.fsrsState.stability,
        survivingCustom!.fsrsState.difficulty,
        nextFsrs.scheduledDays,
        1,
        PROFILE_ID,
        T0 + 2 * DAY_MS,
        'att-review-c',
      ),
    ).rejects.toThrow('custom-log-failed-after-later-attempt');

    const afterReviewRollback = await customRepoWithoutRevision.getById(
      USER_ID,
      customTargetId,
    );
    expect(afterReviewRollback?.reviewCount).toBe(4);
  });

  it('memorization session and repository/service saves preserve appliedAttempts so replaying an earlier attempt never applies twice', async () => {
    const T0 = new Date(2026, 10, 29, 11, 0, 0).getTime();

    // Step 1: Initial learning attempt commits with `attemptId: 'att-pre-session'`
    const first = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText:
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      rating: Rating.GOOD,
      modality: 'discover',
      profileId: PROFILE_ID,
      now: T0,
      attemptId: 'att-pre-session',
    });
    expect(first.record.reviewCount).toBe(1);
    expect(
      first.record.appliedAttempts?.map((a) => a.attemptId),
    ).toEqual(['att-pre-session']);

    // Step 2: Run a MemorizationSessionEngine session hydrated with `initialRecords`
    const sessionEngine = new MemorizationSessionEngine(
      makeBibleRepo(),
      fsrs,
    );
    const hydrated = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(hydrated).not.toBeNull();
    await sessionEngine.startPassage(
      {
        bookId: 'joh',
        chapter: 3,
        verseStart: 16,
        verseEnd: 16,
        translationId: 'lsg',
        learnerProfileId: PROFILE_ID,
      },
      { initialRecords: [hydrated!] },
    );

    const sessionRated = await sessionEngine.rateCurrentVerse(
      Rating.GOOD,
      T0 + DAY_MS,
    );
    expect(sessionRated).not.toBeNull();
    expect(sessionRated!.reviewCount).toBe(2);
    expect(
      sessionRated!.appliedAttempts?.map((a) => a.attemptId),
    ).toEqual(['att-pre-session']);

    // Save through BOTH `service.saveMemorizedRecord` (even with `appliedAttempts` stripped)
    // AND direct `memRepo.upsert` without `appliedAttempts` (matching session screen / workspace paths):
    const {
      appliedAttempts: _omitted,
      id: _id,
      learnerProfileId: _lp,
      ...strippedPayload
    } = sessionRated!;
    void _omitted;
    void _id;
    void _lp;
    await service.saveMemorizedRecord(strippedPayload, PROFILE_ID);
    await memRepo.upsert(USER_ID, {
      ...strippedPayload,
      reviewCount: 3,
    });

    const afterSession = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(afterSession?.reviewCount).toBe(3);
    expect(
      afterSession?.appliedAttempts?.map((a) => a.attemptId),
    ).toEqual(['att-pre-session']);

    const logsBeforeReplay = await logRepo.listByRecord(
      afterSession!.id,
      USER_ID,
    );
    expect(logsBeforeReplay).toHaveLength(1);

    // Step 3: Replay `'att-pre-session'` on BOTH the active service AND a brand-new
    // cold-reloaded service instance — NEITHER may apply FSRS or append a second log!
    const sameInstanceReplay = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText:
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      rating: Rating.GOOD,
      modality: 'discover',
      profileId: PROFILE_ID,
      now: T0 + 2 * DAY_MS,
      attemptId: 'att-pre-session',
    });
    expect(sameInstanceReplay.record.reviewCount).toBe(3);

    const coldReloadService = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => memRepo,
      async (uid, entry) => {
        await logRepo.append(uid, { id: crypto.randomUUID(), ...entry });
      },
    );
    const coldReplay = await coldReloadService.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText:
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      rating: Rating.GOOD,
      modality: 'discover',
      profileId: PROFILE_ID,
      now: T0 + 2 * DAY_MS,
      attemptId: 'att-pre-session',
    });
    expect(coldReplay.record.reviewCount).toBe(3);

    const afterReplays = await coldReloadService.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(afterReplays?.reviewCount).toBe(3);
    expect(await logRepo.listByRecord(afterReplays!.id, USER_ID)).toHaveLength(
      1,
    );
  });

  it('executes CAS and rollback atomically in compareAndRollback so an intervening write to reviewCount=42 is never deleted or reverted', async () => {
    const T0 = new Date(2026, 10, 29, 12, 0, 0).getTime();
    const targetId = memRepo.computeId(USER_ID, {
      bookId: 'mat',
      chapterNumber: 5,
      verseNumber: 9,
      endVerse: undefined,
      translationId: 'lsg',
    });

    // 1. Creation path (`previousRecord === null`): even if a separate `getById`
    //    observed `reviewCount = 1` and a direct `upsert` wrote `reviewCount = 42`
    //    right before `compareAndRollback` executes, the record MUST NOT be deleted.
    const origCompareAndRollback = memRepo.compareAndRollback.bind(memRepo);
    const origRemove = memRepo.remove.bind(memRepo);
    let removeInvocations = 0;
    memRepo.remove = async (uid: string, id: string) => {
      removeInvocations += 1;
      return origRemove(uid, id);
    };

    let injectPostCheckWrite = true;
    memRepo.compareAndRollback = async (
      uid,
      persistedId,
      expectedWritten,
      previousRecord,
    ) => {
      if (injectPostCheckWrite) {
        injectPostCheckWrite = false;
        // Simulate an external read seeing `expectedWritten` (`reviewCount === 1`),
        // followed immediately by an intervening direct write setting `reviewCount = 42`
        // before the atomic repository rollback executes:
        const observedBeforeIntervening = await memRepo.getById(uid, persistedId);
        expect(observedBeforeIntervening?.reviewCount).toBe(1);
        await memRepo.upsert(uid, {
          ...observedBeforeIntervening!,
          reviewCount: 42,
          favorite: true,
          tags: ['concurrent-42'],
        });
      }
      return origCompareAndRollback(
        uid,
        persistedId,
        expectedWritten,
        previousRecord,
      );
    };

    const failingCreateSvc = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      async () => USER_ID,
      () => memRepo,
      async () => {
        throw new Error('log-write-failed-on-create');
      },
    );

    await expect(
      failingCreateSvc.recordLearningAttempt({
        bookId: 'mat',
        chapterNumber: 5,
        verseNumber: 9,
        translationId: 'lsg',
        bibleVerseReference: 'Matthieu 5:9',
        bibleVerseText: 'Heureux ceux qui procurent la paix.',
        rating: Rating.GOOD,
        modality: 'flashcard',
        profileId: PROFILE_ID,
        now: T0,
        attemptId: 'att-atomic-cas-create',
      }),
    ).rejects.toThrow('log-write-failed-on-create');

    expect(removeInvocations).toBe(0);
    const surviving = await memRepo.getById(USER_ID, targetId);
    expect(surviving).not.toBeNull();
    expect(surviving?.reviewCount).toBe(42);
    expect(surviving?.favorite).toBe(true);
    expect(surviving?.tags).toEqual(['concurrent-42']);

    // 2. Existing-record update path (`previousRecord !== null`): an intervening write
    //    bumping `reviewCount` to 84 before `compareAndRollback` MUST NOT be reverted to 42.
    injectPostCheckWrite = true;
    memRepo.compareAndRollback = async (
      uid,
      persistedId,
      expectedWritten,
      previousRecord,
    ) => {
      if (injectPostCheckWrite) {
        injectPostCheckWrite = false;
        const observed = await memRepo.getById(uid, persistedId);
        expect(observed?.reviewCount).toBe(43);
        await memRepo.upsert(uid, {
          ...observed!,
          reviewCount: 84,
        });
      }
      return origCompareAndRollback(
        uid,
        persistedId,
        expectedWritten,
        previousRecord,
      );
    };

    await expect(
      failingCreateSvc.recordLearningAttempt({
        bookId: 'mat',
        chapterNumber: 5,
        verseNumber: 9,
        translationId: 'lsg',
        bibleVerseReference: 'Matthieu 5:9',
        bibleVerseText: 'Heureux ceux qui procurent la paix.',
        rating: Rating.GOOD,
        modality: 'flashcard',
        profileId: PROFILE_ID,
        now: T0 + DAY_MS,
        attemptId: 'att-atomic-cas-update',
      }),
    ).rejects.toThrow('log-write-failed-on-create');

    const afterUpdateRace = await memRepo.getById(USER_ID, targetId);
    expect(afterUpdateRace?.reviewCount).toBe(84);

    // 3. Restore normal `compareAndRollback` and verify unobstructed rollback still works cleanly:
    memRepo.compareAndRollback = origCompareAndRollback;
    await expect(
      failingCreateSvc.recordLearningAttempt({
        bookId: 'mat',
        chapterNumber: 5,
        verseNumber: 9,
        translationId: 'lsg',
        bibleVerseReference: 'Matthieu 5:9',
        bibleVerseText: 'Heureux ceux qui procurent la paix.',
        rating: Rating.GOOD,
        modality: 'flashcard',
        profileId: PROFILE_ID,
        now: T0 + 2 * DAY_MS,
        attemptId: 'att-atomic-cas-clean-rollback',
      }),
    ).rejects.toThrow('log-write-failed-on-create');

    const cleanlyRolledBack = await memRepo.getById(USER_ID, targetId);
    expect(cleanlyRolledBack?.reviewCount).toBe(84);
    expect(
      cleanlyRolledBack?.appliedAttempts?.some(
        (a) => a.attemptId === 'att-atomic-cas-clean-rollback',
      ),
    ).toBe(false);
  });

  it('20. Reconciles deferred engine ratings against concurrent recordLearningAttempt writes in saveMemorizedRecord without losing progression or metadata', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();

    // 1. Seed initial card at reviewCount = 1 via recordLearningAttempt
    const initial = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText:
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      rating: Rating.GOOD,
      modality: 'discover',
      durationMs: 30_000,
      profileId: PROFILE_ID,
      now: T0,
      attemptId: 'att-initial-1',
    });
    expect(initial.record.reviewCount).toBe(1);

    // 2. Hydrate MemorizationSessionEngine from initial (reviewCount = 1) and compute
    //    a deferred rating BEFORE the concurrent write lands (`deferred.reviewCount === 2`).
    const hydrated = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(hydrated?.reviewCount).toBe(1);

    const engine = new MemorizationSessionEngine(makeBibleRepo(), fsrs);
    await engine.startPassage(
      {
        bookId: 'joh',
        chapter: 3,
        verseStart: 16,
        verseEnd: 16,
        translationId: 'lsg',
        learnerProfileId: PROFILE_ID,
      },
      { initialRecords: [hydrated!] },
    );
    const deferred = await engine.rateCurrentVerse(Rating.GOOD, T0 + 2 * DAY_MS);
    expect(deferred).not.toBeNull();
    expect(deferred!.reviewCount).toBe(2);

    // 3. Concurrent `recordLearningAttempt` + favorite + tags update succeed first (`reviewCount = 2`).
    const concurrent = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText:
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      rating: Rating.GOOD,
      modality: 'flashcard',
      durationMs: 60_000,
      wordObservations: [
        { wordIndex: 0, word: 'Car', recalled: true, recallTimeMs: 350 },
      ],
      profileId: PROFILE_ID,
      now: T0 + DAY_MS,
      attemptId: 'att-concurrent-2',
    });
    expect(concurrent.record.reviewCount).toBe(2);
    await service.toggleFavorite(concurrent.record.id, true);
    const beforeDeferredSave = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    await memRepo.upsert(USER_ID, {
      ...beforeDeferredSave!,
      favorite: true,
      tags: ['soir', 'concurrent'],
    });

    // 4. Now persist the deferred rating (`saveMemorizedRecord`), even as a spread payload:
    //    must detect the concurrent progression and advance to reviewCount = 3 instead of collapsing to 2!
    const {
      id: _omitId,
      learnerProfileId: _omitLp,
      ...deferredPayload
    } = deferred!;
    void _omitId;
    void _omitLp;
    await service.saveMemorizedRecord(deferredPayload, PROFILE_ID);

    const finalRecord = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(finalRecord).not.toBeNull();
    expect(finalRecord!.reviewCount).toBe(3);
    expect(finalRecord!.fsrsState.repetitions).toBe(3);
    expect(finalRecord!.fsrsState.stability).toBeGreaterThan(
      concurrent.record.fsrsState.stability,
    );
    expect(finalRecord!.favorite).toBe(true);
    expect(finalRecord!.tags).toEqual(['soir', 'concurrent']);
    expect(finalRecord!.totalReviewMinutes).toBeCloseTo(1.5, 2);
    expect(finalRecord!.wordPerformance).toHaveLength(1);
    expect(
      finalRecord!.appliedAttempts?.map((a) => a.attemptId),
    ).toEqual(['att-initial-1', 'att-concurrent-2']);

    // 5. Replaying `att-concurrent-2` remains strictly idempotent (`reviewCount` stays 3).
    const replay = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText:
        "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      rating: Rating.GOOD,
      modality: 'flashcard',
      profileId: PROFILE_ID,
      now: T0 + DAY_MS,
      attemptId: 'att-concurrent-2',
    });
    expect(replay.record.reviewCount).toBe(3);
  });
});
