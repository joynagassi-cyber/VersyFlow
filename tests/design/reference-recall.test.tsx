/**
 * Rappel par référence (P-005) — le maillon objectif de la boucle.
 *
 * Ce que ce fichier tient, et qu'aucun autre ne tenait :
 *  1. la référence est la question ; le texte n'est jamais rendu avant Vérifier ;
 *  2. la notation est impossible avant vérification (le RatingBar n'existe pas) ;
 *  3. une tentative parfaite passe par `modality: 'reference-recall'` avec un
 *     score objectif LCS — et `referenceCorrect` reste `null`, jamais `false`.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { resolvedLanguage: 'fr', language: 'fr' },
  }),
}));

import { ModeReferenceRecall } from '@/components/memorization/ModeReferenceRecall';

const verseText = 'Au commencement, Dieu créa les cieux et la terre.';

afterEach(cleanup);

describe('Rappel par référence (P-005)', () => {
  it('affiche la référence seule, jamais le texte', () => {
    const onRate = vi.fn();
    render(
      <ModeReferenceRecall
        text={verseText}
        referenceLabel="Genèse 1:1"
        onRate={onRate}
      />,
    );
    expect(screen.getByText('Genèse 1:1')).toBeTruthy();
    expect(screen.queryByText(verseText)).toBeNull();
  });

  it('ne rend aucun bouton de notation avant la vérification', () => {
    const onRate = vi.fn();
    render(
      <ModeReferenceRecall
        text={verseText}
        referenceLabel="Genèse 1:1"
        onRate={onRate}
      />,
    );
    expect(screen.queryByRole('button', { name: 'session.ratingGood' })).toBeNull();
  });

  it('vérifie via LCS, recommande la suite, puis sauvegarde avec la modality dédiée', async () => {
    const onRate = vi.fn().mockResolvedValue(undefined);
    const recommend = vi.fn();
    const { container } = render(
      <ModeReferenceRecall
        text={verseText}
        referenceLabel="Genèse 1:1"
        onRate={onRate}
        onRecommendNext={recommend}
      />,
    );

    fireEvent.change(
      container.querySelector('#mem-reference-recall-text') as HTMLTextAreaElement,
      { target: { value: verseText } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));

    // Parfaite : LCS complet, recommandation transmise comme score objectif.
    expect(recommend).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1));

    const [, context] = onRate.mock.calls[0] as [
      number,
      {
        modality: string;
        objectiveScore?: number;
        referenceCorrect?: boolean | null;
        durationMs?: number;
      },
    ];
    expect(context.modality).toBe('reference-recall');
    expect(context.objectiveScore).toBe(1);
    // La référence est la consigne, pas une réponse : jamais notée.
    expect(context.referenceCorrect).toBeUndefined();
    expect(context.durationMs).toBeGreaterThan(0);
  });

  it('un rappel raté produit un score modeste et déconseille la suite', () => {
    const onRate = vi.fn().mockResolvedValue(undefined);
    const recommend = vi.fn();
    const { container } = render(
      <ModeReferenceRecall
        text={verseText}
        referenceLabel="Genèse 1:1"
        onRate={onRate}
        onRecommendNext={recommend}
      />,
    );

    fireEvent.change(
      container.querySelector('#mem-reference-recall-text') as HTMLTextAreaElement,
      { target: { value: '???' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));

    const score = recommend.mock.calls[0]?.[0] as number;
    expect(score).toBeLessThan(0.85);
  });
});
