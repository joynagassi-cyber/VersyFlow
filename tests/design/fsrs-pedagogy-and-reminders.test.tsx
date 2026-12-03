import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ModeWrite } from '@/components/memorization/ModeWrite';
import { ModeMask } from '@/components/memorization/ModeMask';
import SettingsRemindersScreen from '../../app/settings/reminders';
import NotificationsScreen from '../../app/notifications';
import ReviewQueueScreen from '../../app/review/queue';
import { Rating, type FsrsState } from '@/domains/fsrs';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));

const dueState: FsrsState = {
  stability: 4,
  difficulty: 5,
  recallProbability: 0.72,
  lastInterval: 4,
  nextInterval: 4,
  elapsedDays: 7,
  repetitions: 3,
  requestedRetention: 0.9,
  cardState: 2,
  lastReviewedAt: Date.now() - 7 * 86_400_000,
};

const overdueRecords: MemorizationRecord[] = Array.from({ length: 8 }, (_, idx) => ({
  id: `psa:23:${idx + 1}:lsg`,
  learnerProfileId: 'default',
  bookId: 'PSA',
  chapterNumber: 23,
  verseNumber: idx + 1,
  translationId: 'lsg',
  bibleVerseReference: `Psaume 23:${idx + 1}`,
  bibleVerseText: `Verset ${idx + 1} du Psaume 23`,
  status: 'in-progress',
  fsrsState: { ...dueState, stability: idx === 2 ? 20 : 3 },
  favorite: idx === 0,
  tags: [],
  createdAt: Date.now() - 20 * 86_400_000,
  lastReviewedAt: Date.now() - 6 * 86_400_000,
  nextReviewAt: Date.now() - 2 * 86_400_000,
  reviewCount: 3,
  totalReviewMinutes: 3,
  wordPerformance: [],
}));

vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({
    getAllMemorized: () => Promise.resolve(overdueRecords),
    getAllReviewLogs: () => Promise.resolve([]),
    getDueRecords: () => Promise.resolve(overdueRecords),
    getReviewLogsForRecord: () => Promise.resolve([]),
  }),
  createMemorizationService: () => ({
    getAllMemorized: () => Promise.resolve(overdueRecords),
    getAllReviewLogs: () => Promise.resolve([]),
    getDueRecords: () => Promise.resolve(overdueRecords),
    getReviewLogsForRecord: () => Promise.resolve([]),
  }),
}));

describe('FSRS non-mechanical pedagogy & intelligent spaced reminders UI', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('ModeWrite detects repeated-word occurrence misses, displays FSRS intervals, and emits wordObservations', async () => {
    const onRate = vi.fn<(rating: Rating, meta?: WorkspaceRateContext) => Promise<void>>(
      () => Promise.resolve(),
    );
    const jean1 =
      'Au commencement était la Parole, et la Parole était avec Dieu, et la Parole était Dieu.';

    render(
      <ModeWrite
        text={jean1}
        referenceLabel="Jean 1:1"
        onRate={onRate}
      />,
    );

    fireEvent.change(screen.getByLabelText('workspace.referenceFromMemory'), {
      target: { value: 'Jean 1:1' },
    });
    fireEvent.change(screen.getByLabelText('workspace.writePlaceholder'), {
      target: { value: 'Au commencement était la Parole, et était avec Dieu.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));

    // Repeated occurrence notice is surfaced to help the learner distinguish repeated words
    expect(screen.getByText(/occurrence/i)).toBeTruthy();

    // Accessible rating button labels stay intact while FSRS interval hints render visually
    const goodBtn = screen.getByRole('button', { name: 'session.ratingGood' });
    expect(goodBtn.textContent).toMatch(/min|j/);

    fireEvent.click(goodBtn);
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1));

    const [rating, meta] = onRate.mock.calls[0];
    expect(rating).toBe(Rating.GOOD);
    expect(meta?.modality).toBe('write');

    const paroleObs = (meta?.wordObservations ?? []).filter(
      (o) => o.word.toLowerCase().replace(/[.,]/g, '') === 'parole',
    );
    expect(paroleObs).toHaveLength(3);
    expect(paroleObs[0].recalled).toBe(true);
    expect(paroleObs[1].recalled).toBe(false);
    expect(paroleObs[2].recalled).toBe(false);
    // Distinct wordIndex per occurrence
    expect(new Set(paroleObs.map((o) => o.wordIndex)).size).toBe(3);
  });

  it('ModeMask reconciles low-density cloze realistically and sends maskRatio + wordObservations', async () => {
    const onRate = vi.fn<(rating: Rating, meta?: WorkspaceRateContext) => Promise<void>>(
      () => Promise.resolve(),
    );
    const text = "L'Éternel est mon berger je ne manquerai de rien";

    render(<ModeMask text={text} referenceLabel="Psaume 23:1" onRate={onRate} />);

    const inputs = screen.getAllByRole('textbox');
    const words = text.split(/\s+/);
    // Fill every masked word accurately at level 1 (20% mask)
    inputs.forEach((input) => {
      // Try each word until check passes; easiest: check after filling expected masked words
      fireEvent.change(input, { target: { value: words[0] } });
    });
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));

    const hardBtn = screen.getByRole('button', { name: 'session.ratingHard' });
    fireEvent.click(hardBtn);
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1));

    const [, meta] = onRate.mock.calls[0];
    expect(meta?.modality).toBe('cloze');
    expect(meta?.maskRatio).toBeGreaterThan(0);
    expect((meta?.wordObservations ?? []).length).toBe(inputs.length);
  });

  it('ModeWrite signale une correction consultée avant un nouvel essai', async () => {
    const onRate = vi.fn<(rating: Rating, meta?: WorkspaceRateContext) => Promise<void>>(() => Promise.resolve());
    render(<ModeWrite text="Dieu est amour" referenceLabel="Jean 4:8" onRate={onRate} />);
    fireEvent.change(screen.getByLabelText('workspace.writePlaceholder'), { target: { value: 'Dieu est' } });
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));
    fireEvent.click(screen.getByRole('button', { name: 'workspace.retry' }));
    fireEvent.change(screen.getByLabelText('workspace.writePlaceholder'), { target: { value: 'Dieu est amour' } });
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1));
    expect(onRate.mock.calls[0][1]).toMatchObject({ objectiveScore: 1, priorFeedbackViews: 1 });
  });

  it('ModeMask conserve le nombre de retours vus avant nouvel essai', async () => {
    const onRate = vi.fn<(rating: Rating, meta?: WorkspaceRateContext) => Promise<void>>(() => Promise.resolve());
    render(<ModeMask text="Dieu est amour" referenceLabel="Jean 4:8" onRate={onRate} />);
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));
    fireEvent.click(screen.getByRole('button', { name: 'workspace.retry' }));
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingHard' }));
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1));
    expect(onRate.mock.calls[0][1]?.priorFeedbackViews).toBe(1);
  });

  it('ReviewQueueScreen offers compassionate Reprise douce triage when backlog >= 6 verses', async () => {
    render(
      <MemoryRouter>
        <ReviewQueueScreen />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Accompagnement bienveillant/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Reprise douce/i })).toBeTruthy();
  });

  it('SettingsRemindersScreen & NotificationsScreen surface spaced non-guilt accompaniment', async () => {
    const { unmount } = render(
      <MemoryRouter>
        <SettingsRemindersScreen />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Accompagnement intelligent & relances espacées/i),
      ).toBeTruthy();
    });
    expect(screen.getByText(/Protection sommeil active/i)).toBeTruthy();
    // Honest Web browser limitation note is surfaced when not running on a native device
    expect(
      screen.getByText(/les notifications en arrière-plan \(navigateur fermé\) nécessitent l’application mobile/i),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /Tester un rappel bienveillant/i }),
    );
    await waitFor(() => {
      expect(screen.getByRole('status')).toBeTruthy();
    });

    unmount();

    render(
      <MemoryRouter>
        <NotificationsScreen />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Compagnon de mémoire/i)).toBeTruthy();
    });
    expect(screen.getByRole('button', { name: /Démarrer en douceur/i })).toBeTruthy();
  });

  it('WeeklyReminderPlanner surfaces an explicit alert (never silent full success) when the 64-notification budget is degraded', async () => {
    const { persistWeeklyCapacityState } = await import('@/services/weekly-reminder-plan');
    const { useAppearanceStore } = await import('@/store/appearance-store');
    useAppearanceStore.getState().setReminderEnabled(true);
    persistWeeklyCapacityState({
      globallyEnabled: true,
      capacity: {
        status: 'partial',
        degraded: true,
        requestedSlots: 2,
        scheduledSlots: 1,
        omittedSlots: 1,
        deferredSlots: 0,
        scheduledDeferredSlots: 0,
        minDeferredHorizonWeeks: null,
        maxDeferredHorizonWeeks: null,
        availableCapacity: 1,
        reservedNotifications: 63,
      },
    });

    render(
      <MemoryRouter>
        <SettingsRemindersScreen />
      </MemoryRouter>,
    );

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/1 créneau sur 2.*64/);
    expect(screen.queryByText('weeklyReminders.native')).toBeNull();
  });
});
