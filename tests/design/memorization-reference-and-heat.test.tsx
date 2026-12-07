import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ModeReferenceRecall } from '@/components/memorization/ModeReferenceRecall';
import { HeatWordsPanel } from '@/components/memorization/HeatWordsPanel';
import { Rating } from '@/domains/fsrs';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';

const setFragileWordAck = vi.fn(() => Promise.resolve(true));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));

vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({ setFragileWordAck }),
}));

vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({ activeProfile: { id: 'default' } }),
}));

const copy = getMemorizationModeCopy('fr');

const VERSE =
  'Au commencement était la Parole, et la Parole était avec Dieu, et la Parole était Dieu.';

function recordWith(
  performance: Array<{
    wordIndex: number;
    word: string;
    correctRecalls?: number;
    failedRecalls: number;
    totalAttempts?: number;
  }>,
): MemorizationRecord {
  return {
    id: 'JHN:1:1:lsg',
    learnerProfileId: 'default',
    bookId: 'JHN',
    chapterNumber: 1,
    verseNumber: 1,
    translationId: 'lsg',
    bibleVerseReference: 'Jean 1:1',
    wordPerformance: performance.map((entry) => ({
      wordIndex: entry.wordIndex,
      word: entry.word,
      correctRecalls: entry.correctRecalls ?? 0,
      failedRecalls: entry.failedRecalls,
      ...(entry.totalAttempts != null ? { totalAttempts: entry.totalAttempts } : {}),
    })),
    fragileWordsAck: [],
  } as unknown as MemorizationRecord;
}

beforeEach(() => {
  localStorage.clear();
  setFragileWordAck.mockClear();
});

describe('ModeReferenceRecall', () => {
  it('la référence est la question : le texte du verset ne fuit pas dans le DOM', () => {
    const { container } = render(
      <ModeReferenceRecall text={VERSE} referenceLabel="Jean 1:1" onRate={vi.fn()} />,
    );

    expect(container.querySelector('.mem4-ref-value')?.textContent).toBe('Jean 1:1');
    expect(container.textContent).not.toContain('Au commencement était la Parole');
    // Aucun champ « référence à retrouver » : elle est affichée.
    expect(screen.queryByLabelText('workspace.referenceFromMemory')).toBeNull();
  });

  it('vérifie la restitution, affiche le score et note via la modalité reference-recall', async () => {
    const onRate = vi.fn<(rating: Rating, meta?: WorkspaceRateContext) => Promise<void>>(
      () => Promise.resolve(),
    );

    const { container } = render(
      <ModeReferenceRecall text={VERSE} referenceLabel="Jean 1:1" onRate={onRate} />,
    );

    fireEvent.change(screen.getByLabelText('workspace.writePlaceholder'), {
      target: { value: 'Au commencement était la Parole, et la Parole était avec Dieu' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));

    expect(container.querySelector('.mem4-score')).not.toBeNull();
    expect(container.querySelector('.mem4-ver')).not.toBeNull();
    expect(container.querySelectorAll('.mem4-ok').length).toBeGreaterThan(0);
    expect(container.querySelector('.mem4-fsrs-panel')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1));

    const [rating, meta] = onRate.mock.calls[0];
    expect(rating).toBe(Rating.GOOD);
    expect(meta?.modality).toBe('reference-recall');
    expect(meta?.objectiveScore).toBeGreaterThan(0);
    expect(meta?.objectiveScore).toBeLessThanOrEqual(1);
    expect((meta?.wordObservations ?? []).length).toBeGreaterThan(0);
  });

  it('« Réessayer » remet la saisie à zéro et incrémente les vues de feedback', () => {
    const { container } = render(
      <ModeReferenceRecall text={VERSE} referenceLabel="Jean 1:1" onRate={vi.fn()} />,
    );

    fireEvent.change(screen.getByLabelText('workspace.writePlaceholder'), {
      target: { value: 'Au commencement' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'workspace.verify' }));
    fireEvent.click(screen.getByRole('button', { name: 'workspace.retry' }));

    expect(container.querySelector('.mem4-score')).toBeNull();
    const textarea = screen.getByLabelText('workspace.writePlaceholder');
    expect((textarea as unknown as HTMLTextAreaElement).value).toBe('');
  });
});

describe('HeatWordsPanel', () => {
  it('reste absent sans échec enregistré (aucune donnée fabriquée)', () => {
    const { container } = render(
      <HeatWordsPanel record={recordWith([{ wordIndex: 0, word: 'Parole', failedRecalls: 0 }])} />,
    );
    expect(container.querySelector('.mem4-heat')).toBeNull();
  });

  it('liste les mots fragiles avec leur taux d’échec et permet de les masquer puis restaurer', async () => {
    const { container } = render(
      <HeatWordsPanel
        record={recordWith([
          { wordIndex: 4, word: 'Parole', failedRecalls: 3, totalAttempts: 4 },
          { wordIndex: 9, word: 'Dieu', failedRecalls: 1, totalAttempts: 4 },
        ])}
      />,
    );

    const head = screen.getByRole('button', { name: new RegExp(copy.heatWordsTitle) });
    expect(head).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(head);

    expect(screen.getByText(copy.heatWordsSource)).toBeTruthy();
    const list = container.querySelectorAll('.mem4-heat-word');
    expect(list).toHaveLength(2);
    expect(list[0].textContent).toContain('Parole');
    expect(list[0].textContent).toContain('75 %');

    fireEvent.click(screen.getByRole('button', { name: `${copy.heatWordsAck} — Parole` }));
    await waitFor(() => expect(setFragileWordAck).toHaveBeenCalledWith('JHN:1:1:lsg', [4], true));

    const restore = await screen.findByRole('button', {
      name: new RegExp(copy.heatWordsHiddenCount(1)),
    });
    fireEvent.click(restore);
    await waitFor(() => expect(setFragileWordAck).toHaveBeenCalledWith('JHN:1:1:lsg', [4], false));
  });

  it('affiche un message honnête si l’acquittement n’a pas pu être enregistré', async () => {
    setFragileWordAck.mockResolvedValueOnce(false);
    render(
      <HeatWordsPanel
        record={recordWith([{ wordIndex: 4, word: 'Parole', failedRecalls: 3, totalAttempts: 4 }])}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: new RegExp(copy.heatWordsTitle) }));
    fireEvent.click(screen.getByRole('button', { name: `${copy.heatWordsAck} — Parole` }));

    expect(await screen.findByRole('alert')).toHaveTextContent(copy.heatWordsNothingSaved);
    // Le mot revient : l'état visuel ne prétend pas avoir enregistré.
    expect(screen.getByText('Parole')).toBeTruthy();
  });
});
