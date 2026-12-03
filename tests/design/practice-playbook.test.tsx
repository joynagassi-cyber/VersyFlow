import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const mocks = vi.hoisted((): {
  navigate: ReturnType<typeof vi.fn>;
  getChapter: ReturnType<typeof vi.fn>;
  reload: ReturnType<typeof vi.fn>;
  queue: ReturnType<typeof vi.fn>;
  review: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  incrementStreak: ReturnType<typeof vi.fn>;
  notifyCompleted: ReturnType<typeof vi.fn>;
  params: URLSearchParams;
  state: { reference?: string } | null;
} => ({
  navigate: vi.fn(), getChapter: vi.fn(), reload: vi.fn(),
  queue: vi.fn(), review: vi.fn(), update: vi.fn(),
  incrementStreak: vi.fn().mockResolvedValue(undefined),
  notifyCompleted: vi.fn(),
  params: new URLSearchParams(), state: null,
}));
vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate, useSearchParams: () => [mocks.params],
  useLocation: () => ({ state: mocks.state }),
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }) }));
vi.mock('@/components/layout/FullScreenPage', () => {
  const Page = ({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) => <main><h1>{title}</h1>{right}{children}</main>;
  return { default: Page, FullScreenPage: Page };
});
vi.mock('@/hooks/useBibleData', () => ({ useBibleData: () => ({ getChapter: mocks.getChapter, status: 'ready', reload: mocks.reload }) }));
vi.mock('@/hooks/useActiveProfile', () => ({ useActiveProfile: () => ({ activeProfile: { id: 'test' } }) }));
vi.mock('@/services/fsrs-factory', () => ({ getFsrsEngine: () => ({ review: mocks.review }) }));
vi.mock('@/services/review-queue-service', () => ({ ReviewQueueService: class { getPrioritizedQueue = mocks.queue; } }));
vi.mock('@/services/memorization-service-factory', () => ({ getMemorizationService: () => ({ updateRecordAfterReview: mocks.update }) }));
vi.mock('@/services/streak-service', () => ({ streakService: { incrementStreak: mocks.incrementStreak } }));
vi.mock('@/services/notification-service', () => ({ notifyPracticeCompleted: mocks.notifyCompleted }));
vi.mock('@/services/events-service', () => ({ eventBus: { emit: vi.fn() }, DomainEventTypes: {} }));
import Start from '../../app/memorization/start';
import Confirm from '../../app/memorization/confirm';
import Review from '../../app/review/session';

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.incrementStreak.mockResolvedValue(undefined);
  mocks.params = new URLSearchParams();
  mocks.state = null;
});

describe('choix de méthode — passage complet et choix clavier', () => {
  it('ne permet pas de démarrer avec seulement une partie du passage', async () => {
    mocks.params = new URLSearchParams('bookId=JHN&chapter=3&verseStart=16&verseEnd=17');
    mocks.getChapter.mockResolvedValue({ verses: [{ number: 16, text: 'Texte' }] });
    render(<Start />);
    await screen.findByText('practice.passageUnavailable');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'memory.start' }).disabled).toBe(true);
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it('transmet le passage et la méthode sélectionnée', async () => {
    mocks.params = new URLSearchParams('bookId=JHN&chapter=3&verse=16');
    mocks.getChapter.mockResolvedValue({ verses: [{ number: 16, text: 'Texte complet' }] });
    render(<Start />);
    await screen.findByText('Texte complet');
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    expect(radios).toHaveLength(6);
    fireEvent.click(radios[1]);
    expect(radios[1].checked).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'memory.start' }));
    expect(mocks.navigate).toHaveBeenCalledWith(expect.stringContaining('strategy=incremental-reveal&bookId=JHN&chapter=3&verseStart=16&verseEnd=16'));
  });
});

describe('confirmation — aucun résultat fabriqué', () => {
  it('traite une ouverture directe sans prétendre à une mémorisation', () => {
    render(<Confirm />);
    expect(screen.getByText('practice.noSession')).toBeTruthy();
    expect(screen.queryByText('practice.sessionEnd')).toBeNull();
  });
  it('ne fabrique pas de délai pour une séance sans planification transmise', () => {
    mocks.state = { reference: 'Jean 3:16' };
    render(<Confirm />);
    expect(screen.getByText('practice.scheduleUnknown')).toBeTruthy();
    expect(screen.queryByText('3j')).toBeNull();
  });
});

describe('séance de révision — erreurs récupérables', () => {
  it('ne confond pas une panne et une file vide', async () => {
    mocks.queue.mockRejectedValue(new Error('lecture'));
    render(<Review />);
    await screen.findByText('editorial.reviewError');
    expect(screen.queryByText('home.noReviews')).toBeNull();
    mocks.queue.mockResolvedValue([]);
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    await screen.findByText('home.noReviews');
  });
  it('ne confirme pas une sauvegarde échouée et permet de réessayer', async () => {
    mocks.queue.mockResolvedValue([{ id: 'v1', bibleVerseReference: 'Jean 3:16', bibleVerseText: 'Texte', fsrsState: {}, nextReviewAt: null }]);
    mocks.review.mockResolvedValue({ state: {}, due: new Date(), scheduledDays: 4 });
    mocks.update.mockRejectedValueOnce(new Error('écriture')).mockResolvedValueOnce(undefined);
    render(<Review />);
    fireEvent.click(await screen.findByRole('button', { name: 'session.tapToReveal' }));
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
    await screen.findByRole('alert');
    expect(screen.queryByText('practice.reviewInDays')).toBeNull();
    expect(mocks.incrementStreak).not.toHaveBeenCalled();
    expect(mocks.notifyCompleted).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(await screen.findByText('practice.reviewInDays')).toBeTruthy();
    expect(mocks.update).toHaveBeenCalledTimes(2);
    const first = mocks.update.mock.calls[0];
    const retry = mocks.update.mock.calls[1];
    expect(first[11]).toBe(retry[11]);
    expect(first[12]).toEqual(retry[12]);
    expect(first[12]).toEqual({
      sessionId: expect.any(String),
      startedAt: expect.any(Number),
      answerReveal: 'manual',
    });
    expect(mocks.incrementStreak).toHaveBeenCalledTimes(1);
    expect(mocks.notifyCompleted).toHaveBeenCalledTimes(1);
  });
  it('distingue la révélation automatique dans les données transmises', async () => {
    mocks.queue.mockResolvedValue([{ id: 'v_auto', bibleVerseReference: 'Jean 3:16', bibleVerseText: 'Texte', fsrsState: {}, nextReviewAt: null }]);
    mocks.review.mockResolvedValue({ state: {}, due: new Date(), scheduledDays: 4 });
    mocks.update.mockResolvedValue(true);
    vi.useFakeTimers();
    try {
      await act(async () => { render(<Review />); });
      expect(screen.getByRole('button', { name: 'session.tapToReveal' })).toBeTruthy();
      await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
      fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
      await act(async () => { await Promise.resolve(); });
      expect(mocks.update).toHaveBeenCalledTimes(1);
      expect(mocks.update.mock.calls[0][12]).toMatchObject({ answerReveal: 'automatic' });
    } finally {
      vi.useRealTimers();
    }
  });
  it('traite updateRecordAfterReview retournant false (fiche introuvable) comme un échec sans streak ni notification et permet de recharger la file', async () => {
    mocks.queue
      .mockResolvedValueOnce([{ id: 'v_stale', bibleVerseReference: 'Jean 3:16', bibleVerseText: 'Texte obsolète', fsrsState: {}, nextReviewAt: null }])
      .mockResolvedValueOnce([{ id: 'v_fresh', bibleVerseReference: 'Psaume 23:1', bibleVerseText: 'L’Éternel est mon berger', fsrsState: {}, nextReviewAt: null }]);
    mocks.review.mockResolvedValue({ state: {}, due: new Date(), scheduledDays: 5 });
    mocks.update.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    render(<Review />);
    fireEvent.click(await screen.findByRole('button', { name: 'session.tapToReveal' }));
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('practice.ratingSaveError');
    expect(screen.queryByText('practice.reviewInDays')).toBeNull();
    expect(mocks.incrementStreak).not.toHaveBeenCalled();
    expect(mocks.notifyCompleted).not.toHaveBeenCalled();

    // Reprise explicite : recharge la file à jour, puis valide la nouvelle fiche
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    await screen.findByText('Psaume 23:1');
    fireEvent.click(await screen.findByRole('button', { name: 'session.tapToReveal' }));
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));

    expect(await screen.findByText('practice.reviewInDays')).toBeTruthy();
    expect(mocks.incrementStreak).toHaveBeenCalledTimes(1);
    expect(mocks.notifyCompleted).toHaveBeenCalledTimes(1);
  });
});
