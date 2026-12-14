import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { navigate, read, location } = vi.hoisted(() => ({
  navigate: vi.fn(),
  read: vi.fn(),
  location: { search: '' },
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate, useLocation: () => location }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/hooks/useBibleBooks', () => ({ useBibleBooks: () => ({ byId: new Map() }) }));
vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({ getAllMemorized: read }),
}));
import Collections from '../../app/collections';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
beforeEach(() => {
  localStorage.clear();
  location.search = '';
  vi.clearAllMocks();
  read.mockResolvedValue([]);
});
describe('collections — sauvegarde honnête et formulaire', () => {
  it('ne détruit pas un stockage corrompu en appuyant sur Réessayer', async () => {
    localStorage.setItem('versyflow:collections', 'broken-json');
    render(<Collections />);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    expect(localStorage.getItem('versyflow:collections')).toBe('broken-json');
    expect(screen.queryByRole('button', { name: 'collections.create' })).toBeNull();
  });
  it('ouvre la collection ciblée par le récapitulatif', async () => {
    localStorage.setItem(
      'versyflow:collections',
      JSON.stringify([{ id: 'c-prayer', name: 'Prière', verses: ['Jean 3:16'] }]),
    );
    location.search = '?collection=c-prayer';
    render(<Collections />);

    const collection = await screen.findByRole('button', { name: /Prière/ });
    expect(collection).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Jean 3:16')).toBeInTheDocument();
  });

  it('crée au clavier, compte les versets réels et refuse les doublons', async () => {
    render(<Collections />);
    fireEvent.click(await screen.findByRole('button', { name: 'collections.create' }));
    fireEvent.change(screen.getByLabelText('collections.namePlaceholder'), {
      target: { value: 'Prière' },
    });
    fireEvent.submit(screen.getByLabelText('collections.namePlaceholder').closest('form')!);
    const saved = JSON.parse(localStorage.getItem('versyflow:collections')!) as { name: string }[];
    expect(saved[0].name).toBe('Prière');
    fireEvent.click(screen.getByRole('button', { name: 'collections.create' }));
    fireEvent.change(screen.getByLabelText('collections.namePlaceholder'), {
      target: { value: 'prière' },
    });
    fireEvent.submit(screen.getByLabelText('collections.namePlaceholder').closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent('journey.collectionDuplicate');
  });
  it('garde la saisie et ne prétend pas réussir si le stockage échoue', async () => {
    render(<Collections />);
    fireEvent.click(await screen.findByRole('button', { name: 'collections.create' }));
    const input = screen.getByLabelText('collections.namePlaceholder');
    fireEvent.change(input, { target: { value: 'Espérance' } });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    fireEvent.submit(input.closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent('journey.collectionSaveError');
    expect(input).toHaveValue('Espérance');
  });
  it('distingue les favoris indisponibles du vide puis reprend leur lecture', async () => {
    read
      .mockRejectedValueOnce(new Error('read'))
      .mockResolvedValueOnce([
        { id: 'v', bookId: 'gen', chapterNumber: 1, verseNumber: 16, favorite: true },
      ]);
    render(<Collections />);
    fireEvent.click(screen.getByRole('button', { name: 'collections.favorites' }));
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    fireEvent.click(await screen.findByRole('button', { name: 'gen 1:16' }));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('/bible/explorer/gen/1?verse=16'));
  });
});
