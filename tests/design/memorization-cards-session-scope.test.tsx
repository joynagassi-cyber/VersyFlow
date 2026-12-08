import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ModeCards } from '@/components/memorization/ModeCards';
import { Rating } from '@/domains/fsrs';

const getMemorizationService = vi.fn<(...args: unknown[]) => never>(() => {
  throw new Error('Une carte de session ne doit pas interroger la file de révisions');
});

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));

vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: (...args: unknown[]) => getMemorizationService(...args),
}));

beforeEach(() => {
  getMemorizationService.mockClear();
});

describe('cartes de session', () => {
  it('n’affiche que le verset ouvert et n’interroge pas la file des autres versets dus', async () => {
    const onRate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      <ModeCards
        text="Que votre lumière luise ainsi devant les hommes."
        referenceLabel="Matthieu 5:16"
        translationId="lsg"
        onRate={onRate}
      />,
    );

    expect(container.textContent).toContain('Matthieu 5:16');
    expect(container.textContent).toContain('Carte du passage');
    expect(container.textContent).not.toMatch(/Cartes du jour/);
    // Le service de révisions n'est plus sollicité pour remplir la pile.
    expect(getMemorizationService).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'workspace.flip' }));
    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));

    await waitFor(() =>
      expect(onRate).toHaveBeenCalledTimes(1),
    );
    expect(onRate).toHaveBeenCalledWith(
      Rating.GOOD,
      expect.objectContaining({ modality: 'flashcard' }),
    );
    // La carte reste celle du passage : pas de verset étranger après notation.
    expect(container.textContent).toContain('Matthieu 5:16');
  });

  it('conserve l’état « file vide » du parcours dédié', () => {
    const { container } = render(
      <ModeCards
        text="Que votre lumière luise ainsi devant les hommes."
        referenceLabel="Matthieu 5:16"
        emptyQueue
        onRate={vi.fn()}
      />,
    );
    expect(container.querySelector('.mem4-deck')).toBeNull();
    expect(screen.getByText('workspace.emptyQueueTitle')).toBeTruthy();
    expect(getMemorizationService).not.toHaveBeenCalled();
  });
});
