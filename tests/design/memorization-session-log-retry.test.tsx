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
      <MemoryRouter
        initialEntries={[
          '/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg',
        ]}
      >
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
      <MemoryRouter
        initialEntries={[
          '/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg',
        ]}
      >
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
    expect(upsertPayload.appliedAttempts?.map((a) => a.attemptId)).toEqual(['att-prior-discover']);
    expect(upsertPayload.appliedAttempts?.map((a) => a.commitToken)).toEqual([
      'tok-prior-discover',
    ]);
  });

  it('recalcule la notation depuis la fiche courante sous verrou sans écraser compteur, état FSRS, favori ni tags plus récents', async () => {
    const staleAtSessionStart = {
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
      fsrsState: {
        stability: 2.4,
        difficulty: 5.2,
        recallProbability: 0.9,
        lastInterval: 0,
        nextInterval: 2,
        elapsedDays: 0,
        repetitions: 1,
        requestedRetention: 0.9,
      },
      favorite: false,
      tags: [],
      createdAt: 1_764_700_000_000,
      lastReviewedAt: 1_764_800_000_000,
      nextReviewAt: 1_765_000_000_000,
      reviewCount: 1,
      totalReviewMinutes: 0.5,
      wordPerformance: [],
      writeRevision: 1,
    };

    const fresherLiveRecord = {
      ...staleAtSessionStart,
      fsrsState: {
        stability: 18.5,
        difficulty: 4.1,
        recallProbability: 0.94,
        lastInterval: 10,
        nextInterval: 19,
        elapsedDays: 10,
        repetitions: 5,
        requestedRetention: 0.9,
      },
      favorite: true,
      tags: ['favori-soir', 'jean-3'],
      lastReviewedAt: 1_766_000_000_000,
      nextReviewAt: 1_767_600_000_000,
      reviewCount: 5,
      totalReviewMinutes: 4.25,
      writeRevision: 5,
    };

    // Session s'initialise avec compteur = 1, favori = false, tags = []
    mocks.getMemorizedRecord.mockResolvedValueOnce(staleAtSessionStart);
    mocks.getById.mockResolvedValueOnce(staleAtSessionStart);

    render(
      <MemoryRouter
        initialEntries={[
          '/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg',
        ]}
      >
        <Routes>
          <Route path="/memorization/session" element={<MemorizationSession />} />
        </Routes>
      </MemoryRouter>,
    );

    const revealButton = await screen.findByRole('button', { name: 'journey.showText' });

    // Entre-temps, la fiche courante passe à reviewCount = 5, favorite = true et tags récents
    mocks.getById.mockResolvedValue(fresherLiveRecord);
    mocks.getMemorizedRecord.mockResolvedValue(fresherLiveRecord);

    fireEvent.click(revealButton);
    fireEvent.click(screen.getByRole('button', { name: 'Bon' }));

    await waitFor(() => {
      expect(mocks.upsert).toHaveBeenCalledTimes(1);
      expect(mocks.saveReviewLog).toHaveBeenCalledTimes(1);
    });

    const savedPayload = mocks.upsert.mock.calls[0]?.[1] as {
      reviewCount: number;
      favorite: boolean;
      tags: string[];
      totalReviewMinutes: number;
      fsrsState: { stability: number; repetitions: number };
    };
    expect(savedPayload.reviewCount).toBe(6);
    expect(savedPayload.favorite).toBe(true);
    expect(savedPayload.tags).toEqual(['favori-soir', 'jean-3']);
    expect(savedPayload.totalReviewMinutes).toBe(4.25);
    expect(savedPayload.fsrsState.repetitions).toBe(6);
    expect(savedPayload.fsrsState.stability).toBeGreaterThan(18.5);

    const savedLog = mocks.saveReviewLog.mock.calls[0]?.[0] as {
      stabilityBefore: number;
      stabilityAfter: number;
    };
    expect(savedLog.stabilityBefore).toBe(18.5);
    expect(savedLog.stabilityAfter).toBe(savedPayload.fsrsState.stability);

    // Et fermer la session n'écrase jamais le dépôt avec d'anciennes fiches en mémoire
    fireEvent.click(screen.getByRole('button', { name: /Fermer|common\.close/ }));
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
  });

  it('ne recompte pas une première écriture échouée (repo.upsert) au nouvel essai sur une nouvelle fiche', async () => {
    mocks.getById.mockResolvedValue(null);
    mocks.getMemorizedRecord.mockResolvedValue(null);
    mocks.upsert
      .mockRejectedValueOnce(new Error('upsert-disk-full'))
      .mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter
        initialEntries={[
          '/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg',
        ]}
      >
        <Routes>
          <Route path="/memorization/session" element={<MemorizationSession />} />
          <Route
            path="/memorization/confirm"
            element={<div data-testid="confirm-screen">Confirmé</div>}
          />
        </Routes>
      </MemoryRouter>,
    );

    const revealButton = await screen.findByRole('button', { name: 'journey.showText' });
    fireEvent.click(revealButton);

    const goodButton = screen.getByRole('button', { name: 'Bon' });
    fireEvent.click(goodButton);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('practice.ratingSaveError');
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(mocks.saveReviewLog).toHaveBeenCalledTimes(0);

    const failedPayload = mocks.upsert.mock.calls[0]?.[1] as {
      reviewCount: number;
      fsrsState: { repetitions: number; stability: number };
    };
    expect(failedPayload.reviewCount).toBe(1);
    expect(failedPayload.fsrsState.repetitions).toBe(1);

    // La séance n'est pas marquée terminée tant que l'écriture a échoué
    const continueButton = screen.getByRole('button', { name: /Continuer|session\.proceed/ });
    expect((continueButton as HTMLButtonElement).disabled).toBe(true);
    expect((goodButton as HTMLButtonElement).disabled).toBe(false);

    // Second clic : nouvel essai de la même notation -> reviewCount = 1 et 1 seule répétition FSRS
    fireEvent.click(goodButton);

    await waitFor(() => {
      expect(mocks.upsert).toHaveBeenCalledTimes(2);
      expect(mocks.saveReviewLog).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('alert')).toBeNull();

    const succeededPayload = mocks.upsert.mock.calls[1]?.[1] as {
      reviewCount: number;
      fsrsState: { repetitions: number; stability: number };
    };
    expect(succeededPayload.reviewCount).toBe(1);
    expect(succeededPayload.fsrsState.repetitions).toBe(1);
    expect(succeededPayload.fsrsState.stability).toBe(failedPayload.fsrsState.stability);

    const savedLog = mocks.saveReviewLog.mock.calls[0]?.[0] as {
      rating: string;
      stabilityBefore: number;
      stabilityAfter: number;
    };
    expect(savedLog.rating).toBe('good');
    expect(savedLog.stabilityBefore).toBe(0);
    expect(savedLog.stabilityAfter).toBe(succeededPayload.fsrsState.stability);

    // Après réussite du nouvel essai, Continuer valide bien la fin du passage
    expect((continueButton as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(continueButton);
    expect(await screen.findByTestId('confirm-screen')).toBeTruthy();
  });

  it('ne recompte pas une première écriture échouée (repo.upsert) au nouvel essai sur une fiche existante', async () => {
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
      fsrsState: {
        stability: 9.4,
        difficulty: 4.8,
        recallProbability: 0.91,
        lastInterval: 5,
        nextInterval: 9,
        elapsedDays: 5,
        repetitions: 3,
        requestedRetention: 0.9,
      },
      favorite: true,
      tags: ['matin'],
      createdAt: 1_764_000_000_000,
      lastReviewedAt: 1_765_000_000_000,
      nextReviewAt: 1_765_800_000_000,
      reviewCount: 3,
      totalReviewMinutes: 2.0,
      wordPerformance: [],
      writeRevision: 3,
    };

    mocks.getMemorizedRecord.mockResolvedValue(existingRecord);
    mocks.getById.mockResolvedValue(existingRecord);
    mocks.upsert
      .mockRejectedValueOnce(new Error('upsert-lock-timeout'))
      .mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter
        initialEntries={[
          '/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg',
        ]}
      >
        <Routes>
          <Route path="/memorization/session" element={<MemorizationSession />} />
        </Routes>
      </MemoryRouter>,
    );

    const revealButton = await screen.findByRole('button', { name: 'journey.showText' });
    fireEvent.click(revealButton);

    const goodButton = screen.getByRole('button', { name: 'Bon' });
    fireEvent.click(goodButton);

    await screen.findByRole('alert');
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(mocks.saveReviewLog).toHaveBeenCalledTimes(0);

    const failedPayload = mocks.upsert.mock.calls[0]?.[1] as {
      reviewCount: number;
      fsrsState: { repetitions: number; stability: number };
    };
    expect(failedPayload.reviewCount).toBe(4);
    expect(failedPayload.fsrsState.repetitions).toBe(4);

    // Même si les lectures retournent temporairement null au nouvel essai, l'état antérieur restauré du moteur garde reviewCount = 3 -> 4
    mocks.getById.mockResolvedValueOnce(null);
    mocks.getMemorizedRecord.mockResolvedValueOnce(null);

    fireEvent.click(goodButton);

    await waitFor(() => {
      expect(mocks.upsert).toHaveBeenCalledTimes(2);
      expect(mocks.saveReviewLog).toHaveBeenCalledTimes(1);
    });

    const succeededPayload = mocks.upsert.mock.calls[1]?.[1] as {
      reviewCount: number;
      favorite: boolean;
      tags: string[];
      fsrsState: { repetitions: number; stability: number };
    };
    expect(succeededPayload.reviewCount).toBe(4);
    expect(succeededPayload.fsrsState.repetitions).toBe(4);
    expect(succeededPayload.fsrsState.stability).toBe(failedPayload.fsrsState.stability);
    expect(succeededPayload.favorite).toBe(true);
    expect(succeededPayload.tags).toEqual(['matin']);

    const savedLog = mocks.saveReviewLog.mock.calls[0]?.[0] as {
      stabilityBefore: number;
      stabilityAfter: number;
    };
    expect(savedLog.stabilityBefore).toBe(9.4);
    expect(savedLog.stabilityAfter).toBe(succeededPayload.fsrsState.stability);
  });

  it('permet de choisir une autre note après un échec de première écriture sans cumuler la tentative échouée', async () => {
    mocks.getById.mockResolvedValue(null);
    mocks.getMemorizedRecord.mockResolvedValue(null);
    mocks.upsert
      .mockRejectedValueOnce(new Error('upsert-transient'))
      .mockResolvedValueOnce(undefined);

    render(
      <MemoryRouter
        initialEntries={[
          '/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg',
        ]}
      >
        <Routes>
          <Route path="/memorization/session" element={<MemorizationSession />} />
        </Routes>
      </MemoryRouter>,
    );

    const revealButton = await screen.findByRole('button', { name: 'journey.showText' });
    fireEvent.click(revealButton);

    // 1er clic sur « Bon » échoue
    fireEvent.click(screen.getByRole('button', { name: 'Bon' }));
    await screen.findByRole('alert');
    expect(mocks.upsert).toHaveBeenCalledTimes(1);

    // 2e clic sur « Facile » : le moteur a été restauré avant de recalculer -> reviewCount = 1 (jamais 2)
    fireEvent.click(screen.getByRole('button', { name: 'Facile' }));

    await waitFor(() => {
      expect(mocks.upsert).toHaveBeenCalledTimes(2);
      expect(mocks.saveReviewLog).toHaveBeenCalledTimes(1);
    });

    const succeededPayload = mocks.upsert.mock.calls[1]?.[1] as {
      reviewCount: number;
      fsrsState: { repetitions: number };
    };
    expect(succeededPayload.reviewCount).toBe(1);
    expect(succeededPayload.fsrsState.repetitions).toBe(1);

    const savedLog = mocks.saveReviewLog.mock.calls[0]?.[0] as {
      rating: string;
      stabilityBefore: number;
    };
    expect(savedLog.rating).toBe('easy');
    expect(savedLog.stabilityBefore).toBe(0);
  });

  it('propage les erreurs de lecture pendant la notation sans écraser la fiche existante, puis aboutit au nouvel essai après rétablissement', async () => {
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
      fsrsState: {
        stability: 9.4,
        difficulty: 4.8,
        recallProbability: 0.91,
        lastInterval: 5,
        nextInterval: 9,
        elapsedDays: 5,
        repetitions: 3,
        requestedRetention: 0.9,
      },
      favorite: true,
      tags: ['matin'],
      createdAt: 1_764_000_000_000,
      lastReviewedAt: 1_765_000_000_000,
      nextReviewAt: 1_765_800_000_000,
      reviewCount: 3,
      totalReviewMinutes: 2.0,
      wordPerformance: [],
      writeRevision: 3,
    };

    mocks.getMemorizedRecord.mockResolvedValueOnce(existingRecord);

    render(
      <MemoryRouter
        initialEntries={[
          '/memorization/session?bookId=joh&chapter=3&verseStart=16&verseEnd=16&translationId=lsg',
        ]}
      >
        <Routes>
          <Route path="/memorization/session" element={<MemorizationSession />} />
        </Routes>
      </MemoryRouter>,
    );

    const revealButton = await screen.findByRole('button', {
      name: 'journey.showText',
    });
    fireEvent.click(revealButton);

    // Forcer une erreur de stockage sur la lecture live pendant la notation
    mocks.getById.mockRejectedValueOnce(new Error('session-read-io-error'));

    const goodButton = screen.getByRole('button', { name: 'Bon' });
    fireEvent.click(goodButton);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('practice.ratingSaveError');
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.saveReviewLog).not.toHaveBeenCalled();

    // Rétablissement du stockage -> nouvel essai réussi avec reviewCount = 4 et métadonnées préservées
    mocks.getById.mockResolvedValue(existingRecord);
    mocks.getMemorizedRecord.mockResolvedValue(existingRecord);

    fireEvent.click(goodButton);

    await waitFor(() => {
      expect(mocks.upsert).toHaveBeenCalledTimes(1);
      expect(mocks.saveReviewLog).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('alert')).toBeNull();

    const succeededPayload = mocks.upsert.mock.calls[0]?.[1] as {
      reviewCount: number;
      favorite: boolean;
      tags: string[];
    };
    expect(succeededPayload.reviewCount).toBe(4);
    expect(succeededPayload.favorite).toBe(true);
    expect(succeededPayload.tags).toEqual(['matin']);
  });
});
