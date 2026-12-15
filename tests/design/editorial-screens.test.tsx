import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getAllMemorized, getDueRecords, navigate } = vi.hoisted(() => ({
  getAllMemorized: vi.fn(),
  getDueRecords: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));
vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({ activeProfile: { id: 'test', displayName: 'Marie' } }),
}));
vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({ getAllMemorized, getDueRecords }),
}));
import HomeScreen from '../../app/(tabs)/memorization';

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  getDueRecords.mockResolvedValue([]);
});

describe('ancien accueil déplacé en mémorisation — états et action principale', () => {
  it('annonce le chargement sans afficher un faux état vide', () => {
    getAllMemorized.mockReturnValue(new Promise(() => {}));
    const { container } = render(<HomeScreen />);
    const status = screen.getByRole('status');
    const busy = container.querySelector('[aria-busy="true"]');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.hasAttribute('aria-busy')).toBe(false);
    expect(status.parentElement).toBe(busy?.parentElement);
    expect(screen.queryByText('editorial.firstPassage')).toBeNull();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
  it('offre une entrée dans la Bible au premier usage', async () => {
    getAllMemorized.mockResolvedValue([]);
    render(<HomeScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'editorial.choosePassage' }));
    expect(navigate).toHaveBeenCalledWith('/bible/explorer');
  });
  it('distingue une erreur du vide et permet une vraie reprise', async () => {
    getAllMemorized.mockRejectedValueOnce(new Error('storage')).mockResolvedValueOnce([]);
    render(<HomeScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'common.retry' }));
    await screen.findByText('editorial.firstPassage');
    expect(getAllMemorized).toHaveBeenCalledTimes(2);
  });
  it('ouvre l’atelier du passage affiché', async () => {
    getAllMemorized.mockResolvedValue([
      {
        id: 'v1',
        bookId: 'JHN',
        chapterNumber: 3,
        verseNumber: 16,
        bibleVerseReference: 'Jean 3:16',
        bibleVerseText: 'Passage',
        createdAt: 1,
      },
    ]);
    render(<HomeScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'homeDesign.practicePassage' }));
    expect(navigate).toHaveBeenCalledWith(
      '/memorization/workspace?bookId=JHN&chapter=3&verse=16&translationId=lsg',
    );
    await waitFor(() => expect(screen.queryByText('editorial.firstPassage')).toBeNull());
  });
  it('donne priorité aux révisions dues', async () => {
    getAllMemorized.mockResolvedValue([{ id: 'v1', createdAt: 1 }]);
    getDueRecords.mockResolvedValue([{ id: 'v1' }]);
    render(<HomeScreen />);
    fireEvent.click(await screen.findByRole('button', { name: 'review.startReview' }));
    expect(navigate).toHaveBeenCalledWith('/review/queue');
  });
});
