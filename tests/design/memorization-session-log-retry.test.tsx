import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  upsert: vi.fn(),
  getById: vi.fn(),
  getMemorizedRecord: vi.fn(),
  saveReviewLog: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => (typeof fallback === 'string' ? fallback : key),
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));

vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({ activeProfile: { id: 'prof-test' } }),
}));

vi.mock('@/services/bible-text-service', () => ({
  resolveBibleTextSource: () => Promise.resolve({}),
}));

vi.mock('@/services/memorization-session-service', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...(actual as Record<string, unknown>),
    createLocalBibleRepository: () => ({
      getTranslations: () => Promise.resolve([]),
      getBooks: () => Promise.resolve([]),
      getChapters: () => Promise.resolve([]),
      getVerses: () => Promise.resolve([]),
      getVerse: () =>
        Promise.resolve({
          translationId: 'lsg',
          bookId: 'joh',
          chapter: 3,
          verse: 16,
          text: "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
        }),
      search: () => Promise.resolve([]),
    }),
  };
});

vi.mock('@/infrastructure/repository/mode-repositories', () => ({
  getSyncUserIdProvider: () => ({
    resolveUserId: () => Promise.resolve('usr_session_test'),
  }),
  getMemorizationRepository: () => ({
    upsert: mocks.upsert,
    getById: mocks.getById,
    computeId: () => 'uuid-canonical-joh-3-16',
  }),
}));

vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({
    getMemorizedRecord: mocks.getMemorizedRecord,
    saveReviewLog: mocks.saveReviewLog,
  }),
}));

vi.mock('@/services/notification-service', () => ({
  notifyPracticeCompleted: vi.fn(),
}));

vi.mock('@/services/streak-service', () => ({
  streakService: { incrementStreak: () => Promise.resolve(true) },
}));

import MemorizationSession from '../../app/memorization/session';

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.upsert.mockResolvedValue(undefined);
  mocks.getById.mockResolvedValue(null);
  mocks.getMemorizedRecord.mockResolvedValue(null);
  mocks.saveReviewLog.mockResolvedValue(undefined);
});

describe('MemorizationSession — visibilité et reprise idempotente d’une erreur de journal', () => {
  it('affiche une alerte si saveReviewLog échoue et reprend au second clic sans réappliquer FSRS', async () => {
    mocks.saveReviewLog
      .mockRejectedValueOnce(new Error('review-log-quota'))
      .mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter initialEntries={['/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg']}>
        <Routes>
          <Route path="/memorization/session" element={<MemorizationSession />} />
        </Routes>
      </MemoryRouter>,
    );

    // Révéler le texte
    const revealButton = await screen.findByRole('button', { name: 'journey.showText' });
    fireEvent.click(revealButton);

    // Premier clic sur « Bon » : upsert réussit, mais saveReviewLog échoue -> alerte visible !
    const goodButton = screen.getByRole('button', { name: 'Bon' });
    fireEvent.click(goodButton);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('practice.ratingSaveError');
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(mocks.saveReviewLog).toHaveBeenCalledTimes(1);

    // La révision FSRS initiale avait reviewCount = 1
    const firstUpsertPayload = mocks.upsert.mock.calls[0]?.[1] as {
      reviewCount: number;
      fsrsState: { repetitions: number };
    };
    expect(firstUpsertPayload.reviewCount).toBe(1);
    expect(firstUpsertPayload.fsrsState.repetitions).toBe(1);

    // Le bouton de notation reste actif pour reprendre de manière idempotente
    expect((goodButton as HTMLButtonElement).disabled).toBe(false);

    // Second clic : aucune double application de FSRS ni double upsert, seul le journal est réessayé
    fireEvent.click(goodButton);

    await waitFor(() => {
      expect(mocks.saveReviewLog).toHaveBeenCalledTimes(2);
    });
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('préserve appliedAttempts lors de la sauvegarde d’une session afin qu’une tentative antérieure rejouée reste idempotente', async () => {
    const priorAttempt = {
      attemptId: 'att-prior-discover',
      commitToken: 'tok-prior-discover',
      kind: 'learning' as const,
      scheduledDays: 3,
      dueMs: 1_765_000_000_000,
      answeredAt: 1_764_800_000_000,
      rating: 3,
      nextState: {
        stability: 3.1,
        difficulty: 5.0,
        recallProbability: 0.9,
        lastInterval: 0,
        nextInterval: 3,
        elapsedDays: 0,
        repetitions: 1,
        requestedRetention: 0.9,
      },
      durationMs: 4200,
      logEntry: {
        id: 'att-prior-discover',
        memorizationRecordId: 'uuid-canonical-joh-3-16',
        answeredAt: 1_764_800_000_000,
        rating: 'good' as const,
        actualInterval: null,
        predictedInterval: 3,
        stabilityBefore: 0,
        stabilityAfter: 3.1,
        difficultyBefore: 0,
        difficultyAfter: 5.0,
        wordPerformance: [],
      },
    };
    const existingRecord = {
      id: 'uuid-canonical-joh-3-16',
      learnerProfileId: 'prof-test',
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: "Car Dieu a tant aimé le monde qu'il a donné son Fils unique.",
      verseTexts: ["Car Dieu a tant aimé le monde qu'il a donné son Fils unique."],
      status: 'in-progress' as const,
      fsrsState: priorAttempt.nextState,
      favorite: false,
      tags: [],
      createdAt: 1_764_700_000_000,
      lastReviewedAt: 1_764_800_000_000,
      nextReviewAt: 1_765_000_000_000,
      reviewCount: 1,
      totalReviewMinutes: 0.5,
      wordPerformance: [],
      appliedAttempts: [priorAttempt],
    };

    mocks.getMemorizedRecord.mockResolvedValue(existingRecord);
    mocks.getById.mockResolvedValue(existingRecord);

    render(
      <MemoryRouter initialEntries={['/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg']}>
        <Routes>
          <Route path="/memorization/session" element={<MemorizationSession />} />
        </Routes>
      </MemoryRouter>,
    );

    const revealButton = await screen.findByRole('button', { name: 'journey.showText' });
    fireEvent.click(revealButton);

    const goodButton = screen.getByRole('button', { name: 'Bon' });
    fireEvent.click(goodButton);

    await waitFor(() => {
      expect(mocks.upsert).toHaveBeenCalledTimes(1);
    });
    const upsertPayload = mocks.upsert.mock.calls[0]?.[1] as {
      reviewCount: number;
      appliedAttempts?: Array<{ attemptId: string; commitToken: string }>;
    };
    expect(upsertPayload.reviewCount).toBe(2);
    expect(upsertPayload.appliedAttempts?.map((a) => a.attemptId)).toEqual([
      'att-prior-discover',
    ]);
    expect(upsertPayload.appliedAttempts?.map((a) => a.commitToken)).toEqual([
      'tok-prior-discover',
    ]);
  });
});
