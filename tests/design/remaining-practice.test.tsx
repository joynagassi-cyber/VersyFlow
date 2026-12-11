import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { read, navigate } = vi.hoisted(() => ({ read: vi.fn(), navigate: vi.fn() }));
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/hooks/useBibleBooks', () => ({ useBibleBooks: () => ({ byId: new Map() }) }));
vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({ getAllMemorized: read }),
}));
import Flashcards from '../../app/memorization/flashcard';
import { ModeCards } from '@/components/memorization/ModeCards';
import { ModeReveal } from '@/components/memorization/ModeReveal';
import { ModeSwitcher } from '@/components/memorization/ModeSwitcher';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
beforeEach(() => {
  vi.clearAllMocks();
});
describe('entraînement sans faux progrès ni précipitation', () => {
  it('les cartes libres cachent le texte avant le rappel et terminent réellement', async () => {
    read.mockResolvedValue([
      {
        id: 'v',
        bookId: 'gen',
        chapterNumber: 1,
        verseNumber: 1,
        bibleVerseText: 'Au commencement.',
      },
    ]);
    render(<Flashcards />);
    fireEvent.click(await screen.findByRole('button', { name: 'journey.showText' }));
    expect(screen.getByText('Au commencement.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'journey.finishPractice' }));
    expect(screen.getByText('practice.sessionEnd')).toBeTruthy();
    expect(screen.getByText('journey.freeRecallHint')).toBeTruthy();
  });
  it('la session libre permet de relire après une erreur', async () => {
    read.mockRejectedValueOnce(new Error('read')).mockResolvedValueOnce([]);
    render(<Flashcards />);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    fireEvent.click(await screen.findByRole('button', { name: 'editorial.choosePassage' }));
    expect(navigate).toHaveBeenCalledWith('/bible/explorer');
  });
  it('le mode Révéler attend le geste, même après 31 secondes', () => {
    vi.useFakeTimers();
    const { container } = render(
      <ModeReveal
        text="Au commencement, Dieu créa les cieux et la terre."
        referenceLabel="Genèse 1:1"
      />,
    );
    act(() => vi.advanceTimersByTime(31000));
    expect(container.querySelectorAll('.done')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'workspace.revealNext' }));
    expect(container.querySelectorAll('.done').length).toBeGreaterThan(0);
  });
  it('Révéler conserve toutes les phrases d’un passage de deux versets', () => {
    const text =
      'Un. Deux. Trois. Quatre. Cinq. Six. Sept. Huit.\nNeuf. Dix. Onze. Douze. Treize. Quatorze. Quinze. Seize.';
    const { container } = render(<ModeReveal text={text} referenceLabel="Passage" />);
    // Une phrase = un groupe : on révèle jusqu’au bout, pas un nombre fixe de clics.
    for (let n = 0; n < 200; n++) {
      const next = screen.queryByRole('button', { name: 'workspace.revealNext' });
      if (!next) break;
      fireEvent.click(next);
    }
    const shown = Array.from(container.querySelectorAll('.done'))
      .map((node) => node.textContent)
      .join(' ');
    for (const word of ['Huit.', 'Neuf.', 'Seize.']) expect(shown).toContain(word);
  });
  it('le mode Cartes ne recommande pas une suite si la réponse ne se sauvegarde pas', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('write')).mockResolvedValueOnce(undefined);
    const recommend = vi.fn();
    render(
      <ModeCards
        text="Au commencement."
        referenceLabel="Genèse 1:1"
        onRate={save}
        onRecommendNext={recommend}
      />,
    );
    expect(screen.getByRole('button', { name: 'session.ratingGood' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'workspace.flip' }));
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('practice.ratingSaveError');
    expect(recommend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
    await waitFor(() => expect(recommend).toHaveBeenCalledOnce());
  });
  it('le choix de méthode annonce l’état actif et les actions au clavier', () => {
    const change = vi.fn();
    render(<ModeSwitcher active="reveal" onChange={change} />);
    expect(screen.getByRole('button', { name: 'journey.mode_reveal' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'journey.mode_write' }));
    expect(change).toHaveBeenCalledWith('write');
  });
});
