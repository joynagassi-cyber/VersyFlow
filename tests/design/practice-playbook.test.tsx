import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const mocks = vi.hoisted<{
  navigate: ReturnType<typeof vi.fn>;
  getChapter: ReturnType<typeof vi.fn>;
  reload: ReturnType<typeof vi.fn>;
  queue: ReturnType<typeof vi.fn>;
  review: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  incrementStreak: ReturnType<typeof vi.fn>;
  notifyCompleted: ReturnType<typeof vi.fn>;
  params: URLSearchParams;
  state: unknown;
}>(() => ({
  navigate: vi.fn(),
  getChapter: vi.fn(),
  reload: vi.fn(),
  queue: vi.fn(),
  review: vi.fn(),
  update: vi.fn(),
  incrementStreak: vi.fn().mockResolvedValue(undefined),
  notifyCompleted: vi.fn(),
  params: new URLSearchParams(),
  state: null,
}));
vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useSearchParams: () => [mocks.params],
  useLocation: () => ({ state: mocks.state }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}));
vi.mock('@/components/layout/FullScreenPage', () => {
  const Page = ({
    title,
    children,
    right,
  }: {
    title: string;
    children: ReactNode;
    right?: ReactNode;
  }) => (
    <main>
      <h1>{title}</h1>
      {right}
      {children}
    </main>
  );
  return { default: Page, FullScreenPage: Page };
});
vi.mock('@/hooks/useBibleData', () => ({
  useBibleData: () => ({ getChapter: mocks.getChapter, status: 'ready', reload: mocks.reload }),
}));
vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({ activeProfile: { id: 'test' } }),
}));
vi.mock('@/services/fsrs-factory', () => ({ getFsrsEngine: () => ({ review: mocks.review }) }));
vi.mock('@/services/review-queue-service', () => ({
  ReviewQueueService: class {
    getPrioritizedQueue = mocks.queue;
  },
}));
vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({ updateRecordAfterReview: mocks.update }),
}));
vi.mock('@/services/streak-service', () => ({
  streakService: { incrementStreak: mocks.incrementStreak },
}));
vi.mock('@/services/notification-service', () => ({
  notifyPracticeCompleted: mocks.notifyCompleted,
}));
vi.mock('@/services/events-service', () => ({ eventBus: { emit: vi.fn() }, DomainEventTypes: {} }));
import Start from '../../app/memorization/start';
import Confirm from '../../app/memorization/confirm';
import Review from '../../app/review/session';
import { useSettingsStore } from '@/store/settings-store';

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  useSettingsStore.setState({ bibleTranslation: 'lsg' });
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
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'memory.start' }).disabled).toBe(
      true,
    );
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it('route chaque méthode vers la surface qui l’exécute', async () => {
    mocks.params = new URLSearchParams('bookId=JHN&chapter=3&verse=16');
    mocks.getChapter.mockResolvedValue({ verses: [{ number: 16, text: 'Texte complet' }] });
    render(<Start />);
    await screen.findByText('Texte complet');
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    expect(radios).toHaveLength(6);
    const startButton = screen.getByRole<HTMLButtonElement>('button', { name: 'memory.start' });
    const cases: Array<[number, string]> = [
      [
        0,
        '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=mask&method=progressive-masking',
      ],
      [
        1,
        '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=reveal&method=incremental-reveal',
      ],
      [
        2,
        '/memorization/session?strategy=active-recall&bookId=JHN&chapter=3&verseStart=16&verseEnd=16',
      ],
      [
        3,
        '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=cards&method=flashcard',
      ],
      [
        4,
        '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=write&method=recall-writing',
      ],
      [
        5,
        '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=mask&method=smart-masking',
      ],
    ];
    for (const [index, href] of cases) {
      mocks.navigate.mockClear();
      fireEvent.click(radios[index]);
      expect(radios[index].checked).toBe(true);
      fireEvent.click(startButton);
      expect(mocks.navigate).toHaveBeenCalledWith(href);
    }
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

  it('affiche l’intervalle transmis par la session', () => {
    mocks.state = { reference: 'Jean 3:16', scheduledDays: 3 };
    render(<Confirm />);
    expect(screen.getByText('practice.reviewInDays')).toBeTruthy();
    expect(screen.queryByText('practice.scheduleUnknown')).toBeNull();
  });
});

describe('séance de révision — accessibilité', () => {
  it('annonce l’intervalle de chaque notation dans le nom accessible', async () => {
    mocks.queue.mockResolvedValue([
      {
        id: 'v1',
        bibleVerseReference: 'Jean 3:16',
        bibleVerseText: 'Texte',
        fsrsState: {},
        nextReviewAt: null,
      },
    ]);
    render(<Review />);
    fireEvent.click(await screen.findByRole('button', { name: 'session.tapToReveal' }));
    const good = screen.getByRole('button', { name: /session\.ratingGood/ });
    const accessibleName = good.getAttribute('aria-label') ?? '';
    expect(accessibleName).toMatch(/session\.ratingGood/);
    expect(accessibleName).toMatch(/(min|j|mois|an)/);
    expect(accessibleName).not.toBe('session.ratingGood');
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
    mocks.queue.mockResolvedValue([
      {
        id: 'v1',
        bibleVerseReference: 'Jean 3:16',
        bibleVerseText: 'Texte',
        fsrsState: {},
        nextReviewAt: null,
      },
    ]);
    mocks.review.mockResolvedValue({ state: {}, due: new Date(), scheduledDays: 4 });
    mocks.update.mockRejectedValueOnce(new Error('écriture')).mockResolvedValueOnce(undefined);
    render(<Review />);
    fireEvent.click(await screen.findByRole('button', { name: 'session.tapToReveal' }));
    fireEvent.click(screen.getByRole('button', { name: /session\.ratingGood/ }));
    await screen.findByRole('alert');
    expect(screen.queryByText('practice.reviewInDays')).toBeNull();
    expect(mocks.incrementStreak).not.toHaveBeenCalled();
    expect(mocks.notifyCompleted).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /session\.ratingGood/ }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(await screen.findByText('practice.reviewInDays')).toBeTruthy();
    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.incrementStreak).toHaveBeenCalledTimes(1);
    expect(mocks.notifyCompleted).toHaveBeenCalledTimes(1);
  });
  it('traite updateRecordAfterReview retournant false (fiche introuvable) comme un échec sans streak ni notification et permet de recharger la file', async () => {
    mocks.queue
      .mockResolvedValueOnce([
        {
          id: 'v_stale',
          bibleVerseReference: 'Jean 3:16',
          bibleVerseText: 'Texte obsolète',
          fsrsState: {},
          nextReviewAt: null,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'v_fresh',
          bibleVerseReference: 'Psaume 23:1',
          bibleVerseText: 'L’Éternel est mon berger',
          fsrsState: {},
          nextReviewAt: null,
        },
      ]);
    mocks.review.mockResolvedValue({ state: {}, due: new Date(), scheduledDays: 5 });
    mocks.update.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    render(<Review />);
    fireEvent.click(await screen.findByRole('button', { name: 'session.tapToReveal' }));
    fireEvent.click(screen.getByRole('button', { name: /session\.ratingGood/ }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('practice.ratingSaveError');
    expect(screen.queryByText('practice.reviewInDays')).toBeNull();
    expect(mocks.incrementStreak).not.toHaveBeenCalled();
    expect(mocks.notifyCompleted).not.toHaveBeenCalled();

    // Reprise explicite : recharge la file à jour, puis valide la nouvelle fiche
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    await screen.findByText('Psaume 23:1');
    fireEvent.click(await screen.findByRole('button', { name: 'session.tapToReveal' }));
    fireEvent.click(screen.getByRole('button', { name: /session\.ratingGood/ }));

    expect(await screen.findByText('practice.reviewInDays')).toBeTruthy();
    expect(mocks.incrementStreak).toHaveBeenCalledTimes(1);
    expect(mocks.notifyCompleted).toHaveBeenCalledTimes(1);
  });
});
