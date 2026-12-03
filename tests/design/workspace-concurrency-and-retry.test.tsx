import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Rating, TsFsrsEngine } from '@/domains/fsrs';
import { MemorizationSessionEngine } from '@/domains/memorization/session-engine';
import { LocalMemorizationService } from '@/services/local-memorization-service';
import { MOCK_DB_STORAGE_KEY, MockDb, mockDb } from '@/dev/mock/db';
import {
  MockMemorizationRepository,
  MockReviewLogRepository,
} from '@/dev/mock/repositories';
import ModeCards from '@/components/memorization/ModeCards';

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
  useTranslation: () => ({
    t: (key: string, fallback?: string) =>
      typeof fallback === 'string' ? fallback : key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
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

  it('regroupe deux tentatives de l’atelier sans les confondre', async () => {
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(async () => { await result.current.rate(Rating.GOOD, { modality: 'flashcard' }); });
    await act(async () => { await result.current.rate(Rating.HARD, { modality: 'write', objectiveScore: 0.5 }); });
    const saved = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    const logs = await logRepo.listByRecord(saved!.id, USER_ID);
    expect(logs).toHaveLength(2);
    expect(logs[0].id).not.toBe(logs[1].id);
    expect(logs[0].attemptEvidence?.sessionId).toEqual(expect.any(String));
    expect(logs[1].attemptEvidence?.sessionId).toBe(logs[0].attemptEvidence?.sessionId);
    expect(logs.find(log => log.attemptEvidence?.activity === 'flashcard')?.attemptEvidence?.answerReveal).toBe('manual');
    expect(logs.find(log => log.attemptEvidence?.activity === 'write')?.attemptEvidence?.answerReveal).toBeNull();
  });

  it('conserve les observations objectives séparément du ressenti après échec du journal et reprise', async () => {
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    const originalAppend = logRepo.append.bind(logRepo);
    let fail = true;
    vi.spyOn(logRepo, 'append').mockImplementation(async (uid, entry) => {
      if (fail) { fail = false; throw new Error('journal indisponible'); }
      await originalAppend(uid, entry);
    });
    const context = {
      modality: 'write' as const,
      startedAt: Date.now() - 5000,
      objectiveScore: 0.9,
      referenceCorrect: false,
      durationMs: 5000,
    };
    await act(async () => {
      await expect(result.current.rate(Rating.HARD, context)).rejects.toThrow('journal indisponible');
    });
    await act(async () => { await result.current.rate(Rating.HARD); });
    const saved = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    expect(saved?.reviewCount).toBe(1);
    const logs = await logRepo.listByRecord(saved!.id, USER_ID);
    expect(logs).toHaveLength(1);
    expect(logs[0].attemptEvidence).toMatchObject({
      version: 1, activity: 'write', family: 'verify', translationId: 'lsg',
      profileId: PROFILE_ID, startedAt: context.startedAt, hintsUsed: null,
      objective: { score: 0.9, scoreKind: 'written-lcs', referenceCorrect: false },
      subjectiveRating: Rating.HARD, fsrsRating: Rating.HARD,
    });
    expect(saved?.appliedAttempts?.[0].logEntry.attemptEvidence).toEqual(logs[0].attemptEvidence);
  });

  it('enregistre le score du texte à trous avec son niveau de masquage', async () => {
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(async () => {
      await result.current.rate(Rating.GOOD, { modality: 'cloze', maskRatio: 1 / 3, objectiveScore: 1, priorFeedbackViews: 1 });
    });
    const saved = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    const [log] = await logRepo.listByRecord(saved!.id, USER_ID);
    expect(log.attemptEvidence).toMatchObject({
      activity: 'cloze', family: 'reconstruct', maskRatio: 1 / 3, priorFeedbackViews: 1,
      hintsUsed: null, objective: { score: 1, scoreKind: 'cloze-accuracy', referenceCorrect: null },
    });
  });

  it('une découverte ne prétend pas être une auto-évaluation ou une mesure objective', async () => {
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(async () => { await result.current.rate(Rating.GOOD, { modality: 'discover' }); });
    const saved = await service.getMemorizedRecord('joh', 3, 16, 'lsg', PROFILE_ID);
    const [log] = await logRepo.listByRecord(saved!.id, USER_ID);
    expect(log.attemptEvidence).toMatchObject({
      family: 'anchor', subjectiveRating: null, hintsUsed: null,
      objective: { score: null, scoreKind: null, referenceCorrect: null },
      fsrsRating: Rating.GOOD,
    });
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

  it('5. Reproduction revue P1 (UI ModeCards + workspace + service + dépôt mock) : deux lectures getById en erreur ne sont jamais traitées comme une absence, affichent une alerte, préservent intégralement la fiche et permettent un nouvel essai réussi après retour du stockage', async () => {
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
      attemptId: 'seed-read-failure',
    });
    await service.saveMemorizedRecord(
      {
        ...seeded.record,
        favorite: true,
        tags: ['precieux'],
      },
      PROFILE_ID,
    );

    function WorkspaceCardsHarness() {
      const ws = useMemorizationWorkspace(coords);
      if (ws.status !== 'ready') {
        return <div data-testid="ws-loading">loading</div>;
      }
      return (
        <ModeCards
          text={ws.verseText}
          referenceLabel={ws.referenceLabel}
          record={ws.record}
          onRate={ws.rate}
        />
      );
    }

    render(<WorkspaceCardsHarness />);
    const flipBtn = await screen.findByRole('button', {
      name: 'workspace.flip',
    });

    const upsertSpy = vi.spyOn(memRepo, 'upsert');
    const getByIdSpy = vi
      .spyOn(memRepo, 'getById')
      .mockRejectedValueOnce(new Error('storage-read-1-failed'))
      .mockRejectedValueOnce(new Error('storage-read-2-failed'));

    // Retourner la carte puis noter « Bon » pendant la panne de lecture
    fireEvent.click(flipBtn);
    const goodBtn = screen.getByRole('button', { name: /session\.ratingGood/ });
    fireEvent.click(goodBtn);

    // 1er essai : erreur propagée -> alerte visible, aucune écriture destructive !
    const alert1 = await screen.findByRole('alert');
    expect(alert1.textContent).toContain('practice.ratingSaveError');
    expect(upsertSpy).not.toHaveBeenCalled();

    // 2e essai (consomme la seconde erreur injectée) : toujours alerte et aucune écriture !
    fireEvent.click(goodBtn);
    await waitFor(() => {
      expect(getByIdSpy).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByRole('alert').textContent).toContain(
      'practice.ratingSaveError',
    );
    expect(upsertSpy).not.toHaveBeenCalled();

    // La fiche stockée est intégralement intacte (reviewCount=1, favorite=true, tags, seed-read-failure)
    const untouchedRows = mockDb.list<{
      id: string;
      reviewCount: number;
      favorite: boolean;
      tags: string[];
      appliedAttempts?: Array<{ attemptId: string }>;
    }>('memorization_records');
    expect(untouchedRows).toHaveLength(1);
    expect(untouchedRows[0].reviewCount).toBe(1);
    expect(untouchedRows[0].favorite).toBe(true);
    expect(untouchedRows[0].tags).toEqual(['precieux']);
    expect(
      untouchedRows[0].appliedAttempts?.map((a) => a.attemptId),
    ).toEqual(['seed-read-failure']);

    // 3e essai après retour du stockage : réussite propre -> reviewCount=2, favorite=true et tokens préservés
    fireEvent.click(goodBtn);
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.getByRole('status').textContent).toContain(
        'rehearsal.ratingSaved',
      );
    });
    expect(upsertSpy).toHaveBeenCalledTimes(1);

    const recovered = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(recovered).not.toBeNull();
    expect(recovered!.reviewCount).toBe(2);
    expect(recovered!.favorite).toBe(true);
    expect(recovered!.tags).toEqual(['precieux']);
    expect(
      recovered!.appliedAttempts?.some(
        (a) => a.attemptId === 'seed-read-failure',
      ),
    ).toBe(true);
    expect(recovered!.appliedAttempts).toHaveLength(2);
  });

  it('6. Erreur isolée sur la seconde lecture (after, après calcul du mutateur) : interrompt sans écrire, restaure le moteur et aboutit à reviewCount=2 au nouvel essai', async () => {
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
      attemptId: 'seed-after-read-error',
    });
    await service.saveMemorizedRecord(
      {
        ...seeded.record,
        favorite: true,
        tags: ['intact'],
      },
      PROFILE_ID,
    );

    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    const origGetById = memRepo.getById.bind(memRepo);
    const upsertSpy = vi.spyOn(memRepo, 'upsert');
    let readCallIndex = 0;
    vi.spyOn(memRepo, 'getById').mockImplementation(async (uid, recordId) => {
      readCallIndex += 1;
      // 1re lecture (before) réussit ; 2e lecture (after, contrôle CAS) échoue !
      if (readCallIndex === 2) {
        throw new Error('storage-after-read-failed');
      }
      return origGetById(uid, recordId);
    });

    await act(async () => {
      await expect(
        result.current.rate(Rating.GOOD, {
          modality: 'flashcard',
          durationMs: 25_000,
        }),
      ).rejects.toThrow('storage-after-read-failed');
    });

    expect(upsertSpy).not.toHaveBeenCalled();
    const stillUntouched = await origGetById(USER_ID, seeded.record.id);
    expect(stillUntouched?.reviewCount).toBe(1);
    expect(stillUntouched?.favorite).toBe(true);
    expect(stillUntouched?.tags).toEqual(['intact']);
    expect(
      stillUntouched?.appliedAttempts?.map((a) => a.attemptId),
    ).toEqual(['seed-after-read-error']);

    // Nouvel essai après retour du stockage : aucun double comptage, reviewCount passe exactement à 2
    await act(async () => {
      await result.current.rate(Rating.GOOD, {
        modality: 'flashcard',
        durationMs: 25_000,
      });
    });

    expect(upsertSpy).toHaveBeenCalledTimes(1);
    const committed = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(committed?.reviewCount).toBe(2);
    expect(committed?.favorite).toBe(true);
    expect(committed?.tags).toEqual(['intact']);
    expect(
      committed?.appliedAttempts?.some(
        (a) => a.attemptId === 'seed-after-read-error',
      ),
    ).toBe(true);
    expect(committed?.appliedAttempts).toHaveLength(2);
  });

  it('7. saveMemorizedRecord propage les erreurs de lecture (initiale et post-recalcul) sans écrire, et détecte atomiquement une écriture inter-onglets via localStorage au moment d’upsert', async () => {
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
      attemptId: 'seed-save-read-check',
    });
    await service.toggleFavorite(seeded.record.id, true);

    const staleEngine = new MemorizationSessionEngine(
      {
        getBooks: () => Promise.resolve([]),
        getBook: () => Promise.resolve(null),
        getChapter: () => Promise.resolve(null),
        getVerse: () =>
          Promise.resolve({
            number: 16,
            text: VERSE_TEXT,
          }),
        getChapterVerses: () => Promise.resolve([]),
        getVerseCount: () => Promise.resolve(1),
      },
      fsrs,
    );
    await staleEngine.startPassage({
      bookId: 'joh',
      chapter: 3,
      verseStart: 16,
      verseEnd: 16,
      translationId: 'lsg',
      learnerProfileId: PROFILE_ID,
    });
    const staleComputed = await staleEngine.rateCurrentVerse(
      Rating.GOOD,
      T0 + 86_400_000,
    );
    expect(staleComputed).not.toBeNull();

    const origGetById = memRepo.getById.bind(memRepo);
    const upsertSpy = vi.spyOn(memRepo, 'upsert');
    let saveReadCall = 0;
    const getByIdSpy = vi
      .spyOn(memRepo, 'getById')
      .mockImplementation(async (uid, recordId) => {
        saveReadCall += 1;
        // 1er essai : échec lecture initiale (appel 1)
        if (saveReadCall === 1) {
          throw new Error('save-initial-read-failed');
        }
        // 2e essai : lecture initiale réussit (appel 2), lecture post-recalcul échoue (appel 3)
        if (saveReadCall === 3) {
          throw new Error('save-post-read-failed');
        }
        return origGetById(uid, recordId);
      });

    await expect(
      service.saveMemorizedRecord(staleComputed!, PROFILE_ID),
    ).rejects.toThrow('save-initial-read-failed');
    expect(upsertSpy).not.toHaveBeenCalled();

    await expect(
      service.saveMemorizedRecord(staleComputed!, PROFILE_ID),
    ).rejects.toThrow('save-post-read-failed');
    expect(upsertSpy).not.toHaveBeenCalled();

    getByIdSpy.mockRestore();

    upsertSpy.mockRestore();

    // La fiche existante est demeurée intacte
    const intact = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(intact?.reviewCount).toBe(1);
    expect(intact?.favorite).toBe(true);

    // Simulation inter-onglets hors verrou module : juste avant que l'onglet A n'exécute upsert,
    // un second onglet persiste une révision plus récente directement dans localStorage !
    const origUpsert = memRepo.upsert.bind(memRepo);
    let injectedCrossTabWrite = false;
    vi.spyOn(memRepo, 'upsert').mockImplementation(
      async (uid, record, options) => {
        if (!injectedCrossTabWrite) {
          injectedCrossTabWrite = true;
          const otherTabDb = new MockDb();
          const currentRows = otherTabDb.list<Record<string, unknown>>(
            'memorization_records',
          );
          const existingRow = currentRows.find(
            (r) => r.id === seeded.record.id,
          )!;
          otherTabDb.put('memorization_records', {
            ...existingRow,
            id: seeded.record.id,
            reviewCount: 4,
            writeRevision: ((existingRow.writeRevision as number) ?? 1) + 10,
            tags: ['autre-onglet'],
          });
          otherTabDb.flush();
          expect(localStorage.getItem(MOCK_DB_STORAGE_KEY)).toContain(
            'autre-onglet',
          );
        }
        return origUpsert(uid, record, options);
      },
    );

    await service.saveMemorizedRecord(staleComputed!, PROFILE_ID);

    const reconciled = await service.getMemorizedRecord(
      'joh',
      3,
      16,
      'lsg',
      PROFILE_ID,
    );
    expect(reconciled?.reviewCount).toBe(5);
    expect(reconciled?.favorite).toBe(true);
    expect(reconciled?.tags).toEqual(['autre-onglet']);
    expect(
      reconciled?.appliedAttempts?.some(
        (a) => a.attemptId === 'seed-save-read-check',
      ),
    ).toBe(true);
  });
});
