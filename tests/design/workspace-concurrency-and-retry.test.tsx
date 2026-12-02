import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Rating, TsFsrsEngine } from '@/domains/fsrs';
import { MemorizationSessionEngine } from '@/domains/memorization/session-engine';
import { LocalMemorizationService } from '@/services/local-memorization-service';
import { mockDb } from '@/dev/mock/db';
import {
  MockMemorizationRepository,
  MockReviewLogRepository,
} from '@/dev/mock/repositories';

const USER_ID = 'usr_workspace_cas_test';
const PROFILE_ID = 'prf_workspace_cas_test';
const VERSE_TEXT =
  "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.";

const shared = vi.hoisted(() => ({
  serviceRef: null as LocalMemorizationService | null,
  fsrsRef: null as TsFsrsEngine | null,
  onRateCurrentVerse: null as (() => Promise<void>) | null,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { language: 'fr', resolvedLanguage: 'fr' } }),
}));

vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({ activeProfile: { id: PROFILE_ID } }),
}));

vi.mock('@/services/bible-text-service', () => ({
  resolveBibleTextSource: () => Promise.resolve({}),
}));

vi.mock('@/domains/bible/repository-local', () => ({
  LocalBibleRepository: class {
    getVerse(
      translationId: string,
      bookId: string,
      chapter: number,
      verse: number,
    ) {
      if (bookId === 'joh' && chapter === 3 && verse === 16) {
        return Promise.resolve({
          translationId,
          bookId,
          chapter,
          verse,
          text: VERSE_TEXT,
        });
      }
      return Promise.resolve(null);
    }
  },
}));

vi.mock('@/services/fsrs-factory', () => ({
  getFsrsEngine: () => shared.fsrsRef!,
}));

vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => shared.serviceRef!,
}));

vi.mock('@/services/notification-service', () => ({
  notifyPracticeCompleted: vi.fn(),
}));

vi.mock('@/services/streak-service', () => ({
  streakService: {
    incrementStreak: () => Promise.resolve(),
  },
}));

vi.mock(
  '@/services/memorization-session-service',
  async (importOriginal) => {
    const actual = await importOriginal<Record<string, unknown>>();
    return {
      ...actual,
      createWorkspaceEngine: (
        repo: ConstructorParameters<typeof MemorizationSessionEngine>[0],
        fsrs: ConstructorParameters<typeof MemorizationSessionEngine>[1],
      ) => {
        const engine = new MemorizationSessionEngine(repo, fsrs);
        const origRate = engine.rateCurrentVerse.bind(engine);
        engine.rateCurrentVerse = async (rating, now) => {
          const computed = await origRate(rating, now);
          if (shared.onRateCurrentVerse) {
            const hook = shared.onRateCurrentVerse;
            shared.onRateCurrentVerse = null;
            await hook();
          }
          return computed;
        };
        return engine;
      },
    };
  },
);

import { useMemorizationWorkspace } from '@/hooks/useMemorizationWorkspace';

const coords = {
  bookId: 'joh',
  chapter: 3,
  verse: 16,
  translationId: 'lsg',
};

describe('useMemorizationWorkspace — concurrence CAS, échec et reprise idempotente', () => {
  let fsrs: TsFsrsEngine;
  let memRepo: MockMemorizationRepository;
  let logRepo: MockReviewLogRepository;
  let service: LocalMemorizationService;

  beforeEach(() => {
    localStorage.clear();
    mockDb.reset();
    shared.onRateCurrentVerse = null;

    fsrs = new TsFsrsEngine();
    memRepo = new MockMemorizationRepository();
    logRepo = new MockReviewLogRepository();
    service = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      () => Promise.resolve(USER_ID),
      () => memRepo,
      async (uid, entry) => {
        await logRepo.append(uid, {
          ...entry,
          id: entry.id || crypto.randomUUID(),
        });
      },
    );

    shared.fsrsRef = fsrs;
    shared.serviceRef = service;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('1. Préserve les deux progressions, les métadonnées et les tokens idempotents lorsqu’un recordLearningAttempt concurrent s’exécute avant rate()', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();

    const seeded = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: VERSE_TEXT,
      rating: Rating.GOOD,
      modality: 'discover',
      durationMs: 30_000,
      profileId: PROFILE_ID,
      now: T0,
      attemptId: 'att-ws-seed-1',
    });
    expect(seeded.record.reviewCount).toBe(1);

    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.record?.reviewCount).toBe(1);

    // Concurrent attempt + metadata changes land while the workspace holds its stale v1 snapshot
    const concurrentPromise = service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: VERSE_TEXT,
      rating: Rating.GOOD,
      modality: 'flashcard',
      durationMs: 60_000,
      wordObservations: [
        { wordIndex: 0, word: 'Car', recalled: true, recallTimeMs: 320 },
      ],
      profileId: PROFILE_ID,
      now: T0 + 86_400_000,
      attemptId: 'att-ws-concurrent-2',
    });

    await act(async () => {
      const [concurrentOut] = await Promise.all([
        concurrentPromise,
        result.current.rate(Rating.GOOD, {
          modality: 'write',
          durationMs: 45_000,
          wordObservations: [
            { wordIndex: 1, word: 'Dieu', recalled: true, recallTimeMs: 410 },
          ],
        }),
      ]);
      expect(concurrentOut.record.reviewCount).toBeGreaterThanOrEqual(2);
    });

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
    expect(result.current.record?.reviewCount).toBe(3);
    expect(finalRecord!.wordPerformance.map((w) => w.wordIndex)).toEqual([0, 1]);
    expect(finalRecord!.totalReviewMinutes).toBeCloseTo(2.25, 2);
    expect(finalRecord!.appliedAttempts).toHaveLength(3);
    expect(
      finalRecord!.appliedAttempts?.some(
        (a) => a.attemptId === 'att-ws-concurrent-2',
      ),
    ).toBe(true);

    const logs = await logRepo.listByRecord(finalRecord!.id, USER_ID);
    expect(logs).toHaveLength(3);
  });

  it('2. Détecte un conflit CAS pendant le calcul FSRS et recalcule sur la fiche fraîche sans écraser favori, tags ni compteur', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();

    const seeded = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: VERSE_TEXT,
      rating: Rating.GOOD,
      modality: 'discover',
      durationMs: 30_000,
      profileId: PROFILE_ID,
      now: T0,
      attemptId: 'att-cas-seed',
    });
    expect(seeded.record.reviewCount).toBe(1);

    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    let computePasses = 0;
    const origGetVerse = shared.fsrsRef!.review.bind(shared.fsrsRef!);
    vi.spyOn(shared.fsrsRef!, 'review').mockImplementation(
      async (state, rating, now) => {
        computePasses += 1;
        return origGetVerse(state, rating, now);
      },
    );

    // Inject an out-of-band repository mutation mid-computation so `before !== after` triggers CAS retry
    shared.onRateCurrentVerse = async () => {
      const current = await memRepo.getById(USER_ID, seeded.record.id);
      const concurrentStep = await origGetVerse(
        current!.fsrsState,
        Rating.EASY,
        T0 + 86_400_000,
      );
      await memRepo.upsert(USER_ID, {
        ...current!,
        fsrsState: concurrentStep.state,
        lastReviewedAt: T0 + 86_400_000,
        nextReviewAt: concurrentStep.due.getTime(),
        reviewCount: 2,
        favorite: true,
        tags: ['cas-live-tag'],
        totalReviewMinutes: 3,
      });
    };

    await act(async () => {
      await result.current.rate(Rating.GOOD, {
        modality: 'write',
        durationMs: 30_000,
      });
    });

    expect(computePasses).toBe(2);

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
    expect(finalRecord!.favorite).toBe(true);
    expect(finalRecord!.tags).toEqual(['cas-live-tag']);
    expect(finalRecord!.totalReviewMinutes).toBeCloseTo(3.5, 2);
    expect(result.current.record?.reviewCount).toBe(3);
    expect(result.current.record?.favorite).toBe(true);
  });

  it('3. Après échec de sauvegarde, écriture concurrente (progression + métadonnées) puis nouvel essai : recalcule et atteint le compteur 3 sans perte', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();

    const seeded = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: VERSE_TEXT,
      rating: Rating.GOOD,
      modality: 'discover',
      durationMs: 30_000,
      profileId: PROFILE_ID,
      now: T0,
      attemptId: 'att-retry-seed-1',
    });
    expect(seeded.record.reviewCount).toBe(1);

    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.record?.reviewCount).toBe(1);

    // 1. First workspace save fails at repository write time
    const origUpsert = memRepo.upsert.bind(memRepo);
    let failFirstUpsert = true;
    vi.spyOn(memRepo, 'upsert').mockImplementation(async (uid, record) => {
      if (failFirstUpsert) {
        failFirstUpsert = false;
        throw new Error('transient-storage-error');
      }
      return origUpsert(uid, record);
    });

    await act(async () => {
      await expect(
        result.current.rate(Rating.GOOD, {
          modality: 'cloze',
          maskRatio: 0.6,
          durationMs: 30_000,
          wordObservations: [
            { wordIndex: 0, word: 'Car', recalled: true, recallTimeMs: 420 },
          ],
        }),
      ).rejects.toThrow('transient-storage-error');
    });

    // Record in repo and hook remains untouched at reviewCount = 1
    expect(result.current.record?.reviewCount).toBe(1);
    const afterFailedSave = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(afterFailedSave?.reviewCount).toBe(1);

    // 2. While awaiting retry, a concurrent learning attempt + favorite + tags succeed (`reviewCount = 2`)
    const concurrent = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: VERSE_TEXT,
      rating: Rating.GOOD,
      modality: 'flashcard',
      durationMs: 60_000,
      wordObservations: [
        { wordIndex: 1, word: 'Dieu', recalled: false, recallTimeMs: 880 },
      ],
      profileId: PROFILE_ID,
      now: T0 + 86_400_000,
      attemptId: 'att-concurrent-during-failure',
    });
    expect(concurrent.record.reviewCount).toBe(2);
    await service.toggleFavorite(concurrent.record.id, true);
    const afterConcurrent = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    await origUpsert(USER_ID, {
      ...afterConcurrent!,
      favorite: true,
      tags: ['pendant-echec'],
    });

    // 3. Retry workspace rating: must NOT overwrite with stale count=2 computation; must land at count=3!
    await act(async () => {
      await result.current.rate(Rating.GOOD);
    });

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
    expect(finalRecord!.tags).toEqual(['pendant-echec']);
    expect(finalRecord!.lastReviewedAt!).toBeGreaterThanOrEqual(
      concurrent.record.lastReviewedAt!,
    );
    expect(finalRecord!.wordPerformance.map((w) => w.wordIndex)).toEqual([0, 1]);
    expect(finalRecord!.totalReviewMinutes).toBeCloseTo(2, 2);
    expect(result.current.record?.reviewCount).toBe(3);
    expect(result.current.reviewLogCount).toBe(3);
    expect(result.current.record?.favorite).toBe(true);
    expect(result.current.record?.tags).toEqual(['pendant-echec']);

    // Idempotence preserved for the concurrent attempt token as well
    expect(
      finalRecord!.appliedAttempts?.some(
        (a) => a.attemptId === 'att-concurrent-during-failure',
      ),
    ).toBe(true);
    expect(finalRecord!.appliedAttempts).toHaveLength(3);

    const replay = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: VERSE_TEXT,
      rating: Rating.GOOD,
      modality: 'flashcard',
      profileId: PROFILE_ID,
      now: T0 + 86_400_000,
      attemptId: 'att-concurrent-during-failure',
    });
    expect(replay.record.reviewCount).toBe(3);

    const logs = await logRepo.listByRecord(finalRecord!.id, USER_ID);
    expect(logs).toHaveLength(3);
  });

  it('4. Si seule l’écriture de ReviewLogEntry échoue puis qu’une écriture concurrente avance la fiche, le nouvel essai écrit uniquement le journal manquant sans écraser ni incrémenter deux fois', async () => {
    const T0 = new Date(2026, 10, 29, 9, 0, 0).getTime();

    const seeded = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: VERSE_TEXT,
      rating: Rating.GOOD,
      modality: 'discover',
      durationMs: 30_000,
      profileId: PROFILE_ID,
      now: T0,
      attemptId: 'att-logfail-seed',
    });
    expect(seeded.record.reviewCount).toBe(1);

    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    const origAppend = logRepo.append.bind(logRepo);
    let failNextLogAppend = true;
    vi.spyOn(logRepo, 'append').mockImplementation(async (uid, entry) => {
      if (failNextLogAppend) {
        failNextLogAppend = false;
        throw new Error('review-log-transient-failure');
      }
      return origAppend(uid, entry);
    });

    // 1. Record saves (reviewCount = 2), ReviewLogEntry fails
    await act(async () => {
      await expect(
        result.current.rate(Rating.GOOD, {
          modality: 'write',
          durationMs: 30_000,
        }),
      ).rejects.toThrow('review-log-transient-failure');
    });

    const afterRecordSaved = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(afterRecordSaved?.reviewCount).toBe(2);

    // 2. Concurrent attempt advances the record to reviewCount = 3 and sets favorite = true
    const concurrent = await service.recordLearningAttempt({
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: VERSE_TEXT,
      rating: Rating.EASY,
      modality: 'flashcard',
      durationMs: 45_000,
      profileId: PROFILE_ID,
      now: T0 + 2 * 86_400_000,
      attemptId: 'att-logfail-concurrent',
    });
    expect(concurrent.record.reviewCount).toBe(3);
    await service.toggleFavorite(concurrent.record.id, true);

    // 3. Retry workspace rate(Rating.GOOD): only writes the missing log; record stays at reviewCount = 3!
    await act(async () => {
      await result.current.rate(Rating.GOOD);
    });

    const finalRecord = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(finalRecord?.reviewCount).toBe(3);
    expect(finalRecord?.favorite).toBe(true);
    expect(result.current.record?.reviewCount).toBe(3);
    expect(result.current.record?.favorite).toBe(true);
    expect(result.current.reviewLogCount).toBe(3);

    const logs = await logRepo.listByRecord(finalRecord!.id, USER_ID);
    expect(logs).toHaveLength(3);
  });
});
