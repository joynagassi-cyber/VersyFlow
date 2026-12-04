import { describe, expect, it } from 'vitest';
import {
  Rating,
  TsFsrsEngine,
  buildGentleBacklogPlan,
  buildRatingPreviews,
  evaluateLearningAttempt,
  reconcileModalityReview,
  sanitizeFsrsState,
} from '@/domains/fsrs';
import { ComparisonEngine } from '@/domains/memorization/comparison-engine';
import {
  MemorizationSessionEngine,
  SessionEngine,
} from '@/domains/memorization/session-engine';
import {
  LocalMemorizationService,
  mergeWordPerformance,
} from '@/services/local-memorization-service';
import { MockMemorizationRepository } from '@/dev/mock/repositories';
import { mockDb } from '@/dev/mock/db';
import {
  buildHumaneDaytimeSlots,
  evaluateAdaptiveAccompaniment,
} from '@/domains/notifications/adaptive-reminder-engine';
import type { MemorizationRecord, ReviewLogEntry } from '@/domains/memorization/entities';
import type { ILocalBibleRepository } from '@/domains/bible/repository-local';

const DAY_MS = 86_400_000;
const T0 = Date.UTC(2026, 10, 29, 8, 0, 0); // 2026-11-29T08:00:00Z

describe('Deterministic FSRS-5 Engine & Edge Cases', () => {
  const engine = new TsFsrsEngine();

  it('produces bit-for-bit deterministic schedules for identical timestamps', async () => {
    const s0 = await engine.newState(0, T0);
    const a1 = await engine.review(s0, Rating.GOOD, T0);
    const b1 = await engine.review(s0, Rating.GOOD, T0);

    expect(a1.due.getTime()).toBe(b1.due.getTime());
    expect(a1.state).toEqual(b1.state);
  });

  it('computes real multi-day elapsed_days instead of resetting last_review to now', async () => {
    let state = await engine.newState(0, T0);
    // Graduate card into Review state
    const r1 = await engine.review(state, Rating.EASY, T0);
    state = r1.state;
    expect(r1.scheduledDays).toBeGreaterThanOrEqual(1);

    // Review on the SAME day (elapsed = 0) vs 10 DAYS later (elapsed = 10)
    const sameDay = await engine.review(state, Rating.GOOD, T0 + 60_000);
    const afterTenDays = await engine.review(state, Rating.GOOD, T0 + 10 * DAY_MS);

    expect(sameDay.state.elapsedDays).toBe(0);
    expect(afterTenDays.state.elapsedDays).toBe(10);
    // Real spaced delay produces substantially higher long-term stability than same-minute repetition
    expect(afterTenDays.state.stability).toBeGreaterThan(sameDay.state.stability * 1.5);
  });

  it('preserves intra-day short-term due timestamps when scheduledDays === 0 (AGAIN)', async () => {
    const s0 = await engine.newState(0, T0);
    const r1 = await engine.review(s0, Rating.AGAIN, T0);
    expect(r1.scheduledDays).toBe(0);
    // Must schedule minutes ahead for short-term learning, never 0ms instant loop
    expect(r1.due.getTime()).toBeGreaterThan(T0);
    expect(r1.due.getTime() - T0).toBeLessThan(DAY_MS);
  });

  it('sanitizes corrupt NaN, negative, out-of-range ratings, and future clock skew without error', async () => {
    const corrupted = sanitizeFsrsState(
      {
        stability: Number.NaN,
        difficulty: -99,
        recallProbability: 5,
        lastInterval: -3,
        nextInterval: Number.POSITIVE_INFINITY,
        elapsedDays: -10,
        repetitions: 3,
        requestedRetention: 2.5,
        // Clock skew: lastReviewedAt 5 days in the future!
        lastReviewedAt: T0 + 5 * DAY_MS,
      },
      T0,
    );

    expect(corrupted.stability).toBeGreaterThan(0);
    expect(corrupted.difficulty).toBeGreaterThanOrEqual(1);
    expect(corrupted.difficulty).toBeLessThanOrEqual(10);
    expect(corrupted.requestedRetention).toBe(0.9);
    expect(corrupted.lastReviewedAt).toBe(T0); // Clamped to now

    const resLow = await engine.review(corrupted, 0 as Rating, T0);
    const resHigh = await engine.review(corrupted, 99 as Rating, T0);
    expect(Number.isFinite(resLow.state.stability)).toBe(true);
    expect(Number.isFinite(resHigh.state.stability)).toBe(true);
  });

  it('honors custom requestedRetention deterministically (higher target retention -> shorter interval)', async () => {
    const base = await engine.newState(0, T0);
    const graduated = (await engine.review(base, Rating.EASY, T0)).state;
    const tNext = T0 + 8 * DAY_MS;

    const relaxed = await engine.review({ ...graduated, requestedRetention: 0.8 }, Rating.GOOD, tNext);
    const strict = await engine.review({ ...graduated, requestedRetention: 0.95 }, Rating.GOOD, tNext);

    expect(strict.scheduledDays).toBeLessThanOrEqual(relaxed.scheduledDays);
  });
});

describe('Realistic Non-Mechanical Pedagogy Across All Learning Modes', () => {
  const engine = new TsFsrsEngine();

  it('caps passive discovery reading on a brand-new card and avoids same-hour Review inflation', async () => {
    const fresh = await engine.newState(0, T0);
    const rawEasy = await engine.review(fresh, Rating.EASY, T0);
    const reconciledDiscover = reconcileModalityReview({
      previousState: fresh,
      rawReview: rawEasy,
      modality: 'discover',
      rating: Rating.EASY,
      now: T0,
    });
    expect(reconciledDiscover.scheduledDays).toBeLessThanOrEqual(1);

    // Graduate card into multi-day Review
    const reviewCard = (await engine.review(rawEasy.state, Rating.GOOD, T0 + 6 * DAY_MS)).state;
    const thirtyMinLater = T0 + 6 * DAY_MS + 30 * 60_000;
    const rawSecondPass = await engine.review(reviewCard, Rating.EASY, thirtyMinLater);

    // Light cloze (20% mask) 30 min later must NOT multiply stability again
    const guarded = reconcileModalityReview({
      previousState: reviewCard,
      rawReview: rawSecondPass,
      modality: 'cloze',
      maskRatio: 0.2,
      rating: Rating.EASY,
      now: thirtyMinLater,
    });
    expect(guarded.stability).toBeCloseTo(reviewCard.stability, 6);

    // Honest AGAIN lapse in Write mode IS immediately honored even 30 min later
    const rawLapse = await engine.review(reviewCard, Rating.AGAIN, thirtyMinLater);
    const lapseGuarded = reconcileModalityReview({
      previousState: reviewCard,
      rawReview: rawLapse,
      modality: 'write',
      rating: Rating.AGAIN,
      now: thirtyMinLater,
    });
    expect(lapseGuarded.stability).toBeLessThan(reviewCard.stability);
  });

  it('recommends realistic ratings per mode and builds interval previews', async () => {
    const lowMask = evaluateLearningAttempt({ modality: 'cloze', accuracy: 1, maskRatio: 0.2 }, 'fr');
    expect(lowMask.recommendedRating).toBe(Rating.GOOD);
    expect(lowMask.suggestDeeperMode).toBe(true);

    const highMask = evaluateLearningAttempt({ modality: 'cloze', accuracy: 1, maskRatio: 0.67 }, 'fr');
    expect(highMask.recommendedRating).toBe(Rating.EASY);

    const writeWrongRef = evaluateLearningAttempt(
      { modality: 'write', accuracy: 1, referenceExact: false },
      'fr',
    );
    expect(writeWrongRef.recommendedRating).toBe(Rating.GOOD);

    const previews = buildRatingPreviews(undefined, { now: T0, locale: 'fr', modality: 'write' });
    expect(previews[Rating.AGAIN].intervalText).toContain('min');
    expect(previews[Rating.EASY].dueAt).toBeGreaterThan(previews[Rating.AGAIN].dueAt);
  });

  it('builds a compassionate Reprise douce batch starting with a confidence anchor', () => {
    const makeDue = (id: string, stability: number, overdueDays: number) => ({
      id,
      reference: `Ref ${id}`,
      fsrsState: {
        stability,
        difficulty: 5,
        recallProbability: 0.75,
        lastInterval: 3,
        nextInterval: 3,
        elapsedDays: 3 + overdueDays,
        repetitions: 3,
        requestedRetention: 0.9,
      },
      nextReviewAt: T0 - overdueDays * DAY_MS,
      lastReviewedAt: T0 - (3 + overdueDays) * DAY_MS,
    });

    const backlog = [
      makeDue('fragile-1', 2, 5),
      makeDue('fragile-2', 3, 4),
      makeDue('anchor', 18, 2),
      makeDue('fragile-3', 2.5, 6),
      makeDue('fragile-4', 1.5, 7),
      makeDue('fragile-5', 4, 3),
      makeDue('fragile-6', 2.2, 5),
    ];

    const plan = buildGentleBacklogPlan(backlog, T0, 'fr', 4);
    expect(plan.needsGentleMode).toBe(true);
    expect(plan.recommendedBatchSize).toBe(4);
    expect(plan.prioritizedSlice[0].id).toBe('anchor');
  });
});

describe('Word Occurrences, Punctuation, & Session Re-Rating Determinism', () => {
  const comparison = new ComparisonEngine();

  it('handles repeated adjacent words ("Saint, saint, saint") with zero false transpositions', () => {
    const alignment = comparison.alignWords(['saint', 'saint', 'saint'], ['saint', 'saint', 'saint']);
    expect(alignment.transpositions).toEqual([]);
    expect(alignment.correct).toHaveLength(3);
  });

  it('tracks exact occurrence multiplicity in Jean 1:1 when repeated words are partially omitted', () => {
    const jean1 =
      'Au commencement était la Parole, et la Parole était avec Dieu, et la Parole était Dieu.';
    const partial = 'Au commencement était la Parole, et était avec Dieu.';

    const diag = comparison.evaluateWordOccurrences(jean1, partial);
    const paroleOutcomes = diag.outcomes.filter((o) => o.normalizedWord === 'parole');

    expect(paroleOutcomes).toHaveLength(3);
    expect(paroleOutcomes.map((o) => o.occurrenceIndex)).toEqual([1, 2, 3]);
    expect(paroleOutcomes[0].matched).toBe(true);
    expect(paroleOutcomes[1].matched).toBe(false);
    expect(paroleOutcomes[2].matched).toBe(false);
    expect(diag.repeatedOccurrenceMisses).toBeGreaterThanOrEqual(2);
  });

  it('tracks distinct wordIndex positions for repeated and punctuated words in SessionEngine', () => {
    const recorded: Array<{ word: string; position: number }> = [];
    const session = new SessionEngine(
      'La Parole, et la Parole.',
      undefined,
      {
        recordFailure: (word, position) => recorded.push({ word, position }),
        getMostForgottenWords: () => [],
        getFailureRate: () => 0,
        clear: () => {},
        getUniqueForgottenCount: () => recorded.length,
      },
    );
    session.startPreview();
    session.revealNextSentence();
    expect(session.getState().wordsRevealed).toBe(5);

    const verification = session.verifyAnswer('La et la');
    session.recordWordFailures(verification, T0);

    // Both occurrences of "Parole" (index 1 and index 4) get distinct word indices!
    const positions = recorded.map((r) => r.position).sort((a, b) => a - b);
    expect(positions).toEqual([1, 4]);

    // When only the 2nd occurrence of "Parole" is missed, index 4 (not index 1) is recorded
    recorded.length = 0;
    const secondMissOnly = session.verifyAnswer('La Parole, et la chose.');
    session.recordWordFailures(secondMissOnly, T0);
    expect(recorded.map((r) => r.position)).toEqual([4]);
  });

  it('upserts deterministically when re-rating a verse in MemorizationSessionEngine and demotes mastered on AGAIN', async () => {
    const bibleRepo: ILocalBibleRepository = {
      getBooks: async () => [],
      getBook: async () => null,
      getChapter: async () => null,
      getVerse: async (_t, _b, _c, v) => ({ number: v, text: `Verset ${v}` }),
      getChapterVerses: async () => [],
      getVerseCount: async () => 0,
    };
    const fsrs = new TsFsrsEngine();
    const memEngine = new MemorizationSessionEngine(bibleRepo, fsrs);

    await memEngine.startPassage(
      {
        bookId: 'joh',
        chapter: 3,
        verseStart: 16,
        verseEnd: 17,
        translationId: 'lsg',
        learnerProfileId: 'p1',
      },
      {
        initialRecords: [
          {
            id: 'joh:3:16:lsg',
            learnerProfileId: 'p1',
            bookId: 'joh',
            chapterNumber: 3,
            verseNumber: 16,
            translationId: 'lsg',
            bibleVerseReference: 'Jean 3:16',
            bibleVerseText: 'Verset 16',
            status: 'mastered',
            fsrsState: {
              stability: 45,
              difficulty: 4,
              recallProbability: 0.92,
              lastInterval: 30,
              nextInterval: 45,
              elapsedDays: 30,
              repetitions: 8,
              requestedRetention: 0.9,
              cardState: 2,
              lastReviewedAt: T0 - 30 * DAY_MS,
            },
            favorite: true,
            tags: ['gospel'],
            createdAt: T0 - 90 * DAY_MS,
            lastReviewedAt: T0 - 30 * DAY_MS,
            nextReviewAt: T0,
            reviewCount: 8,
            totalReviewMinutes: 10,
            wordPerformance: [],
          },
        ],
      },
    );

    // Lapse on mastered verse -> demotes to 'in-progress' and preserves favorite + createdAt
    const lapsed = await memEngine.rateCurrentVerse(Rating.AGAIN, T0);
    expect(lapsed?.status).toBe('in-progress');
    expect(lapsed?.favorite).toBe(true);
    expect(lapsed?.createdAt).toBe(T0 - 90 * DAY_MS);

    // Re-rating the same verse updates in place without duplicating records or exceeding 50% progress
    await memEngine.rateCurrentVerse(Rating.GOOD, T0 + 5 * 60_000);
    expect(memEngine.getRecords()).toHaveLength(1);
    expect(memEngine.getProgress()).toBeCloseTo(0.5, 5);
  });

  it('resolves RFC-4122 UUID records in LocalMemorizationService and merges per-occurrence wordPerformance', async () => {
    mockDb.reset();
    const repo = new MockMemorizationRepository();
    const logs: Array<Omit<ReviewLogEntry, 'id'>> = [];
    const svc = new LocalMemorizationService(
      new TsFsrsEngine(),
      'prof-1',
      async () => 'user-1',
      () => repo,
      async (_uid, entry) => {
        logs.push(entry);
      },
    );

    const first = await svc.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 1,
      verseNumber: 1,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 1:1',
      bibleVerseText: 'Au commencement était la Parole et la Parole',
      rating: Rating.GOOD,
      modality: 'write',
      wordObservations: [
        { wordIndex: 4, word: 'Parole', recalled: true },
        { wordIndex: 7, word: 'Parole', recalled: false },
      ],
      now: T0,
    });

    // Must retrieve by tuple even though MockMemorizationRepository stores an RFC-4122 UUID id!
    const loaded = await svc.getMemorizedRecord('joh', 1, 1, 'lsg', 'prof-1');
    expect(loaded).not.toBeNull();
    expect(loaded?.id).toBe(first.record.id);
    expect(loaded?.wordPerformance).toHaveLength(2);
    expect(loaded?.wordPerformance.find((w) => w.wordIndex === 4)?.failedRecalls).toBe(0);
    expect(loaded?.wordPerformance.find((w) => w.wordIndex === 7)?.failedRecalls).toBe(1);
    expect(logs).toHaveLength(1);

    const merged = mergeWordPerformance(loaded?.wordPerformance, [
      { wordIndex: 7, word: 'Parole', recalled: true },
    ]);
    expect(merged.find((w) => w.wordIndex === 7)).toMatchObject({
      correctRecalls: 1,
      failedRecalls: 1,
      totalAttempts: 2,
    });
  });
});

describe('Intelligent Local Push & Humane Spaced Follow-Ups', () => {
  const makeRecord = (id: string, dueMs: number, lastRevMs: number): MemorizationRecord => ({
    id,
    learnerProfileId: 'p1',
    bookId: 'psa',
    chapterNumber: 23,
    verseNumber: 1,
    translationId: 'lsg',
    bibleVerseReference: 'Psaume 23:1',
    bibleVerseText: "L'Éternel est mon berger",
    status: 'in-progress',
    fsrsState: {
      stability: 4,
      difficulty: 5,
      recallProbability: 0.8,
      lastInterval: 4,
      nextInterval: 4,
      elapsedDays: 4,
      repetitions: 2,
      requestedRetention: 0.9,
    },
    favorite: true,
    tags: [],
    createdAt: T0 - 10 * DAY_MS,
    lastReviewedAt: lastRevMs,
    nextReviewAt: dueMs,
    reviewCount: 2,
    totalReviewMinutes: 2,
    wordPerformance: [],
  });

  it('never schedules middle-of-the-night slots even when frequency = 3 at 20:00', () => {
    const slots = buildHumaneDaytimeSlots('20:00', 3);
    for (const s of slots) {
      const mins = s.hour * 60 + s.minute;
      expect(mins).toBeGreaterThanOrEqual(7 * 60 + 30);
      expect(mins).toBeLessThanOrEqual(21 * 60);
    }
  });

  it('automatically suppresses remaining same-day reminders once the learner practices today', () => {
    const nowMorning = new Date(2026, 10, 29, 10, 0, 0);
    const snap = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '19:00',
      frequency: 2,
      records: [makeRecord('r1', nowMorning.getTime() - DAY_MS, nowMorning.getTime() - 30 * 60_000)],
      now: nowMorning,
      locale: 'fr',
    });

    expect(snap.completedToday).toBe(true);
    expect(snap.stage).toBe('completed-today');
    expect(snap.plannedNotifications.every((n) => n.dayOffset >= 1)).toBe(true);
  });

  it('spaces follow-ups progressively (non-daily) when the learner misses multiple days', () => {
    const nowMorning = new Date(2026, 10, 29, 8, 0, 0);
    // Learner missed 5 days
    const snapFiveDays = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '09:30',
      frequency: 2,
      records: [makeRecord('r1', nowMorning.getTime() - 2 * DAY_MS, nowMorning.getTime() - 5 * DAY_MS)],
      now: nowMorning,
      locale: 'fr',
    });

    expect(snapFiveDays.stage).toBe('spaced-breath');
    // At most ONE gentle reminder today (even though frequency = 2!), followed by multi-day spacing [2, 5, 9, 16]
    const todayCount = snapFiveDays.plannedNotifications.filter((n) => n.dayOffset === 0).length;
    expect(todayCount).toBe(1);
    const futureOffsets = snapFiveDays.plannedNotifications
      .filter((n) => n.dayOffset > 0)
      .map((n) => n.dayOffset);
    expect(futureOffsets).toEqual([2, 5, 9, 16]);

    // Learner away 15 days -> gentle weekly companion
    const snapTwoWeeks = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '09:30',
      frequency: 1,
      records: [makeRecord('r1', nowMorning.getTime() - 10 * DAY_MS, nowMorning.getTime() - 15 * DAY_MS)],
      now: nowMorning,
      locale: 'fr',
    });
    expect(snapTwoWeeks.stage).toBe('weekly-companion');
    expect(snapTwoWeeks.recommendedSessionSize).toBeLessThanOrEqual(2);
  });

  it('clamps frequency === 1 nighttime preferredTime (03:00 and 23:30) to 07:30–21:00 unless quietHoursGuard is disabled', () => {
    expect(buildHumaneDaytimeSlots('03:00', 1)).toEqual([{ hour: 7, minute: 30 }]);
    expect(buildHumaneDaytimeSlots('23:30', 1)).toEqual([{ hour: 21, minute: 0 }]);
    expect(buildHumaneDaytimeSlots('03:00', 1, false)).toEqual([{ hour: 3, minute: 0 }]);

    const earlyNight = new Date(2026, 10, 29, 1, 0, 0); // 01:00 local
    const snap = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '03:00',
      frequency: 1,
      records: [makeRecord('r1', earlyNight.getTime() - DAY_MS, earlyNight.getTime() - 2 * DAY_MS)],
      now: earlyNight,
      locale: 'en',
    });

    const todaySlot = snap.plannedNotifications.find((n) => n.dayOffset === 0);
    expect(todaySlot).toBeDefined();
    expect(todaySlot?.at.getHours()).toBe(7);
    expect(todaySlot?.at.getMinutes()).toBe(30);
  });

  it('strictly enforces Monday-only weekly plans across the full horizon and deduplicates same-day collisions', () => {
    // Wednesday 2026-12-02 at 08:00 local
    const wednesday = new Date(2026, 11, 2, 8, 0, 0);
    const mondayOnlyPlan = {
      review: { enabled: true, time: '09:00', days: [2 as const] }, // Capacitor 2 = Monday
      memorization: { enabled: false, time: '20:00', days: [] },
    };

    const snap = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '09:00',
      frequency: 1,
      weeklyPlan: mondayOnlyPlan,
      records: [makeRecord('r1', wednesday.getTime() - DAY_MS, wednesday.getTime() - 2 * DAY_MS)],
      now: wednesday,
      locale: 'fr',
    });

    expect(snap.plannedNotifications.length).toBeGreaterThan(0);
    // Every single scheduled notification MUST fall on Monday (JS getDay() === 1)
    for (const item of snap.plannedNotifications) {
      expect(item.at.getDay()).toBe(1);
    }
    // Zero duplicate Mondays when +1d/+2d/+4d all advance to the same upcoming Monday
    const dayKeys = snap.plannedNotifications.map(
      (n) => `${n.at.getFullYear()}-${n.at.getMonth()}-${n.at.getDate()}`,
    );
    expect(new Set(dayKeys).size).toBe(dayKeys.length);

    // Enabled weekly plan with empty days permits zero weekdays -> zero notifications
    const emptyPlanSnap = evaluateAdaptiveAccompaniment({
      enabled: true,
      preferredTime: '09:00',
      frequency: 1,
      weeklyPlan: {
        review: { enabled: true, time: '09:00', days: [] },
        memorization: { enabled: false, time: '20:00', days: [] },
      },
      records: [makeRecord('r1', wednesday.getTime() - DAY_MS, wednesday.getTime() - 2 * DAY_MS)],
      now: wednesday,
      locale: 'fr',
    });
    expect(emptyPlanSnap.plannedNotifications).toEqual([]);
  });
});

describe('Reference-recall pedagogy (P-005)', () => {
  const engine = new TsFsrsEngine();

  it('recommends realistic ratings per objective accuracy', () => {
    expect(
      evaluateLearningAttempt({ modality: 'reference-recall', accuracy: 1 }, 'fr')
        .recommendedRating,
    ).toBe(Rating.EASY);
    expect(
      evaluateLearningAttempt({ modality: 'reference-recall', accuracy: 0.9 }, 'fr')
        .recommendedRating,
    ).toBe(Rating.GOOD);
    expect(
      evaluateLearningAttempt({ modality: 'reference-recall', accuracy: 0.7 }, 'fr')
        .recommendedRating,
    ).toBe(Rating.HARD);
    expect(
      evaluateLearningAttempt({ modality: 'reference-recall', accuracy: 0.3 }, 'fr')
        .recommendedRating,
    ).toBe(Rating.AGAIN);
    // A perfect text with a repeated-word occurrence still blocks the EASY slot.
    expect(
      evaluateLearningAttempt(
        { modality: 'reference-recall', accuracy: 1, repeatedOccurrenceMisses: 1 },
        'fr',
      ).recommendedRating,
    ).toBe(Rating.GOOD);
  });

  it('does NOT apply the passive-discovery new-card cap; AGAIN still honored', async () => {
    const fresh = await engine.newState(0, T0);
    const rawEasy = await engine.review(fresh, Rating.EASY, T0);
    const reconciled = reconcileModalityReview({
      previousState: fresh,
      rawReview: rawEasy,
      modality: 'reference-recall',
      rating: Rating.EASY,
      now: T0,
    });
    // Unlike discover (capped to ≤ 1 day on a new card), an objective
    // reference-recall EASY is a real active-recall signal and schedules normally.
    expect(reconciled.scheduledDays).toBe(rawEasy.scheduledDays);

    const thirtyMinLater = T0 + 30 * 60_000;
    const rawLapse = await engine.review(rawEasy.state, Rating.AGAIN, thirtyMinLater);
    const lapse = reconcileModalityReview({
      previousState: rawEasy.state,
      rawReview: rawLapse,
      modality: 'reference-recall',
      rating: Rating.AGAIN,
      now: thirtyMinLater,
    });
    expect(lapse.stability).toBeLessThan(rawEasy.state.stability);
  });

  it('builds interval previews for the reference-recall modality', () => {
    const previews = buildRatingPreviews(undefined, {
      now: T0,
      locale: 'fr',
      modality: 'reference-recall',
    });
    expect(previews[Rating.GOOD].dueAt).toBeGreaterThan(previews[Rating.AGAIN].dueAt);
    expect(previews[Rating.EASY].dueAt).toBeGreaterThan(previews[Rating.GOOD].dueAt);
  });
});
