import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { getVerse, getRecord, save, saveLog, compute } = vi.hoisted(() => ({
  getVerse: vi.fn(),
  getRecord: vi.fn(),
  save: vi.fn(),
  saveLog: vi.fn(),
  compute: vi.fn(),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { language: 'fr', resolvedLanguage: 'fr' } }),
}));
vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({ activeProfile: { id: 'p' } }),
}));
vi.mock('@/services/bible-text-service', () => ({
  resolveBibleTextSource: () => Promise.resolve({}),
}));
vi.mock('@/domains/bible/repository-local', () => ({
  LocalBibleRepository: class {
    getVerse = getVerse;
  },
}));
vi.mock('@/services/fsrs-factory', () => ({ getFsrsEngine: () => ({}) }));
vi.mock('@/services/streak-service', () => ({
  streakService: { incrementStreak: () => Promise.resolve(true) },
}));
vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({
    getMemorizedRecord: getRecord,
    getReviewLogsForRecord: () => Promise.resolve([]),
    saveMemorizedRecord: save,
    saveReviewLog: saveLog,
  }),
}));
vi.mock('@/services/memorization-session-service', () => ({
  createWorkspaceEngine: () => {
    let number = 0;
    return {
      startPassage: (params: { verseStart: number }) => {
        number = params.verseStart;
        return Promise.resolve();
      },
      rateCurrentVerse: () => {
        compute(number);
        return Promise.resolve({
          id: String(number),
          verseNumber: number,
          bibleVerseText: `Text ${number}`,
          fsrsState: { stability: 0 },
          createdAt: 1,
        });
      },
    };
  },
  compareWrittenRecall: vi.fn(),
  resolveBookIdFromText: (name: string) =>
    name === 'Genèse' ? 'gen' : undefined,
}));
import {
  WORKSPACE_LOAD_TIMEOUT_MS,
  parseWorkspaceReference,
  useMemorizationWorkspace,
} from '@/hooks/useMemorizationWorkspace';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
beforeEach(() => {
  vi.clearAllMocks();
  getVerse.mockImplementation(
    (_t: string, _b: string, _c: number, number: number) =>
      Promise.resolve({ text: `Text ${number}` }),
  );
  getRecord.mockResolvedValue(null);
  save.mockResolvedValue(undefined);
  saveLog.mockResolvedValue(undefined);
});
const coords = {
  bookId: 'gen',
  chapter: 3,
  verse: 15,
  verseNumbers: [15, 17],
  translationId: 'lsg',
};
describe('atelier multi-versets — source et notation du bon verset', () => {
  it('conserve la sélection exacte, puis note le verset actif et non le premier', async () => {
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.verses.map((verse) => verse.number)).toEqual([
      15, 17,
    ]);
    expect(result.current.passageReference).toBe('Genèse 3:15.17');
    act(() => result.current.selectVerse(1));
    expect(result.current.verseText).toBe('Text 17');
    await act(async () => {
      await result.current.rate(3);
    });
    expect(compute).toHaveBeenCalledWith(17);
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ verseNumber: 17 }),
      'p',
    );
  });
  it('ne présente pas une sélection partielle comme prête si un verset manque', async () => {
    getVerse.mockImplementation(
      (_t: string, _b: string, _c: number, n: number) =>
        Promise.resolve(n === 17 ? null : { text: 'Text 15' }),
    );
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.verses).toHaveLength(0);
  });
  it('propage l’échec de sauvegarde et reprend sans calculer FSRS deux fois', async () => {
    save
      .mockRejectedValueOnce(new Error('quota'))
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(async () => {
      await expect(result.current.rate(3)).rejects.toThrow('quota');
    });
    expect(result.current.record).toBeNull();
    await act(async () => {
      await result.current.rate(3);
    });
    expect(compute).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.current.record?.verseNumber).toBe(15);
  });
  it('rend visible un échec de saveReviewLog et reprend de façon idempotente sans recalculer FSRS ni réécrire la fiche', async () => {
    saveLog
      .mockRejectedValueOnce(new Error('journal-indisponible'))
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    await act(async () => {
      await expect(result.current.rate(3)).rejects.toThrow('journal-indisponible');
    });
    expect(result.current.record).toBeNull();
    expect(compute).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(saveLog).toHaveBeenCalledTimes(1);

    await act(async () => {
      await result.current.rate(3);
    });
    // Aucune double application de la révision FSRS ni double écriture de la fiche
    expect(compute).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(saveLog).toHaveBeenCalledTimes(2);
    expect(result.current.record?.verseNumber).toBe(15);
    expect(result.current.reviewLogCount).toBe(1);
  });
  it('recalcule sur la fiche fraîche après un échec suivi d’une écriture concurrente sans écraser favori ni tags', async () => {
    save
      .mockRejectedValueOnce(new Error('quota'))
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await waitFor(() => expect(result.current.status).toBe('ready'));

    await act(async () => {
      await expect(result.current.rate(3)).rejects.toThrow('quota');
    });
    expect(compute).toHaveBeenCalledTimes(1);

    // Une écriture concurrente met à jour la fiche avant le nouvel essai
    const concurrentRecord = {
      id: '15',
      learnerProfileId: 'p',
      bookId: 'gen',
      chapterNumber: 3,
      verseNumber: 15,
      translationId: 'lsg',
      bibleVerseReference: 'Genèse 3:15',
      bibleVerseText: 'Text 15',
      status: 'in-progress' as const,
      fsrsState: {
        stability: 4.5,
        difficulty: 5,
        recallProbability: 0.9,
        lastInterval: 1,
        nextInterval: 4,
        elapsedDays: 1,
        repetitions: 2,
        requestedRetention: 0.9,
      },
      favorite: true,
      tags: ['concurrent'],
      createdAt: 1,
      lastReviewedAt: 100,
      nextReviewAt: 200,
      reviewCount: 2,
      totalReviewMinutes: 1.5,
      wordPerformance: [],
      appliedAttempts: [
        {
          attemptId: 'att-concurrent',
          commitToken: 'tok-concurrent',
          kind: 'learning' as const,
          scheduledDays: 4,
          dueMs: 200,
          answeredAt: 100,
          rating: 3,
          nextState: {
            stability: 4.5,
            difficulty: 5,
            recallProbability: 0.9,
            lastInterval: 1,
            nextInterval: 4,
            elapsedDays: 1,
            repetitions: 2,
            requestedRetention: 0.9,
          },
          durationMs: 15_000,
          logEntry: {
            memorizationRecordId: '15',
            answeredAt: 100,
            rating: 'good' as const,
            actualInterval: null,
            predictedInterval: 4,
            stabilityBefore: 2,
            stabilityAfter: 4.5,
            difficultyBefore: 5,
            difficultyAfter: 5,
            wordPerformance: [],
          },
        },
      ],
    };
    getRecord.mockResolvedValue(concurrentRecord);

    await act(async () => {
      await result.current.rate(3);
    });
    expect(compute).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        verseNumber: 15,
        favorite: true,
        tags: ['concurrent'],
        totalReviewMinutes: 1.75,
        appliedAttempts: expect.arrayContaining([
          expect.objectContaining({ attemptId: 'att-concurrent' }) as unknown,
        ]) as unknown,
      }),
      'p',
    );
  });
  it('sort d’une lecture bloquée, permet de réessayer et ignore le résultat tardif', async () => {
    vi.useFakeTimers();
    let finish!: (value: null) => void;
    getVerse.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { result } = renderHook(() => useMemorizationWorkspace(coords));
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.status).toBe('loading');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(WORKSPACE_LOAD_TIMEOUT_MS);
    });
    expect(result.current.status).toBe('error');
    expect(result.current.verses).toHaveLength(0);
    await act(async () => {
      result.current.retry();
      await Promise.resolve();
    });
    expect(result.current.status).toBe('ready');
    expect(result.current.verses.map((v) => v.number)).toEqual([15, 17]);
    await act(async () => {
      finish(null);
      await Promise.resolve();
    });
    expect(result.current.status).toBe('ready');
    expect(result.current.verses.map((v) => v.number)).toEqual([15, 17]);
  });
  it('nettoie le délai et ne poursuit pas le chargement après démontage', async () => {
    vi.useFakeTimers();
    let finish!: (value: { text: string }) => void;
    getVerse.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const { unmount } = renderHook(() => useMemorizationWorkspace(coords));
    await act(async () => {
      await Promise.resolve();
    });
    unmount();
    await act(async () => {
      finish({ text: 'late' });
      await vi.advanceTimersByTimeAsync(WORKSPACE_LOAD_TIMEOUT_MS);
    });
    expect(getVerse).toHaveBeenCalledTimes(1);
  });
  it('résout les anciennes références à plusieurs versets', () => {
    expect(parseWorkspaceReference('Genèse 3:15-17')?.verseNumbers).toEqual([
      15, 16, 17,
    ]);
    expect(parseWorkspaceReference('Genèse 3:15.17')?.verseNumbers).toEqual([
      15, 17,
    ]);
    expect(parseWorkspaceReference('Genèse 3:17-15')).toBeNull();
  });
});
