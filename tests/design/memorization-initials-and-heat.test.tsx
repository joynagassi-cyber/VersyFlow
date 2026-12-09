import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ModeInitials } from '@/components/memorization/ModeInitials';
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

describe('ModeInitials', () => {
  it('ne montre que la charpente : référence et initiales, jamais le texte', () => {
    const { container } = render(
      <ModeInitials text={VERSE} referenceLabel="Jean 1:1" onRate={vi.fn()} />,
    );

    expect(container.textContent).toContain('Jean 1:1');
    expect(container.textContent).toContain(copy.initialsTitle);
    expect(container.textContent).not.toContain('Au commencement était la Parole');
    expect(container.querySelectorAll('.mem4-init-word').length).toBe(
      VERSE.split(/\s+/).filter(Boolean).length,
    );
    // La première lettre de chaque mot sert de repère.
    const cues = Array.from(container.querySelectorAll('.mem4-init-cue')).map(
      (node) => node.textContent,
    );
    expect(cues).toContain('A');
    expect(cues).toContain('P');
    // Aucun champ « référence » à retrouver.
    expect(screen.queryByLabelText('workspace.referenceFromMemory')).toBeNull();
  });

  it('affiche le texte pour se comparer, puis note en modalité flashcard', async () => {
    const onRate = vi.fn<(rating: Rating, meta?: WorkspaceRateContext) => Promise<void>>(
      () => Promise.resolve(),
    );
    const onRecommendNext = vi.fn();

    const { container } = render(
      <ModeInitials
        text={VERSE}
        referenceLabel="Jean 1:1"
        onRate={onRate}
        onRecommendNext={onRecommendNext}
      />,
    );

    expect(container.querySelector('.mem4-init-text')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: copy.initialsReveal }),
    );
    expect(container.querySelector('.mem4-init-text')?.textContent).toBe(VERSE);
    expect(onRecommendNext).toHaveBeenCalledWith(1);

    fireEvent.click(screen.getByRole('button', { name: 'session.ratingGood' }));
    await waitFor(() => expect(onRate).toHaveBeenCalledTimes(1));

    const [rating, meta] = onRate.mock.calls[0];
    expect(rating).toBe(Rating.GOOD);
    expect(meta?.modality).toBe('flashcard');
    expect(meta?.durationMs).toBeGreaterThan(0);
    expect(container.querySelector('.mem4-init-saved')).not.toBeNull();
  });

  it('peut masquer de nouveau le texte avant de noter', () => {
    const { container } = render(
      <ModeInitials text={VERSE} referenceLabel="Jean 1:1" onRate={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: copy.initialsReveal }));
    fireEvent.click(screen.getByRole('button', { name: copy.initialsHide }));
    expect(container.querySelector('.mem4-init-text')).toBeNull();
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
