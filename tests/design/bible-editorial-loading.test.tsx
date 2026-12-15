import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ContinuousBibleReader from '@/components/bible/ContinuousBibleReader';
import { RouteFallback } from '@/components/ui/RouteSkeletons';
import { useAppearanceStore } from '@/store/appearance-store';
import type { SplitBibleIndex } from '@/domains/bible/split-index';
import type { BibleChapterData } from '@/domains/bible/repository-local';

vi.mock('@/hooks/useSemanticTags', () => ({ useChapterSemanticTags: () => ({ tags: null }) }));
vi.mock('@/components/bible/VerseActionBar', () => ({ default: () => null }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
    t: (key: string, fallback?: string | { defaultValue?: string }) =>
      typeof fallback === 'string' ? fallback : fallback?.defaultValue || key,
  }),
}));
const index: SplitBibleIndex = {
  id: 'lsg',
  language: 'fr',
  name: 'LSG',
  year: 1910,
  books: [
    {
      id: 'gen',
      name: { fr: 'Genèse' },
      testament: 'old',
      chapterCount: 1,
      chapterVerseCounts: [{ number: 1, verses: 2 }],
    },
  ],
};
const chapter: BibleChapterData = {
  number: 1,
  verses: [
    { number: 1, text: 'Au commencement, Dieu créa les cieux et la terre.' },
    { number: 2, text: 'La terre était informe et vide.' },
  ],
};
function reader(
  load: (book: string, chapter: number) => Promise<BibleChapterData | null>,
  translationId = 'lsg',
) {
  return (
    <MemoryRouter>
      <ContinuousBibleReader
        index={index}
        initialBookId="gen"
        initialChapter={1}
        translationId={translationId}
        getChapter={load}
      />
    </MemoryRouter>
  );
}
beforeEach(() =>
  useAppearanceStore.setState({
    bibleContinuous: false,
    bibleVerseLayout: 'flow',
    showVerseNumbers: true,
  }),
);
afterEach(cleanup);

describe('lecture éditoriale — contexte réel et états de texte', () => {
  it('garde livre et chapitre pendant l’attente, sans carte ni faux état absent', async () => {
    let resolve!: (data: BibleChapterData) => void;
    const load = vi.fn(
      () =>
        new Promise<BibleChapterData>((done) => {
          resolve = done;
        }),
    );
    const { container } = render(reader(load));
    expect(screen.getByRole('heading', { name: 'Genèse' })).toBeTruthy();
    expect(container.querySelector('.chapter-number')?.textContent).toBe('1');
    const status = screen.getByRole('status');
    const busy = container.querySelector('[aria-busy="true"]');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).not.toHaveAttribute('aria-busy');
    expect(status.parentElement).toBe(busy?.parentElement);
    expect(container.querySelector('.verse-text-skeleton')).toBeTruthy();
    expect(container.querySelector('.bible-card,.reading-card')).toBeNull();
    expect(screen.queryByText('Ce chapitre n’est pas présent dans cette traduction.')).toBeNull();
    resolve(chapter);
    await waitFor(() => expect(container.querySelectorAll('.manuscript-verse')).toHaveLength(2));
    expect(container.querySelector('.verse-text-skeleton')).toBeNull();
    expect(container.querySelector('.chapter-numeral')).toBeNull();
    expect(container.querySelector('.verse-flow')?.textContent).toContain(chapter.verses[0].text);
  });
  it('ne laisse pas un rejet de lecture en squelette infini et permet de reprendre', async () => {
    const load = vi
      .fn()
      .mockRejectedValueOnce(new Error('local read'))
      .mockResolvedValueOnce(chapter);
    const { container } = render(reader(load));
    await screen.findByRole('alert');
    expect(container.querySelector('.verse-text-skeleton')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Genèse' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(container.querySelectorAll('.manuscript-verse')).toHaveLength(2));
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('distingue un chapitre absent d’une attente', async () => {
    const { container } = render(reader(vi.fn().mockResolvedValue(null)));
    expect(
      await screen.findByText('Ce chapitre n’est pas présent dans cette traduction.'),
    ).toBeTruthy();
    expect(container.querySelector('.verse-text-skeleton')).toBeNull();
  });
  it('ne réutilise pas le texte d’une autre traduction', async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce(chapter)
      .mockResolvedValueOnce({
        ...chapter,
        verses: [{ number: 1, text: 'Text from a different translation.' }],
      });
    const { container, rerender } = render(reader(load));
    await waitFor(() => expect(container.querySelectorAll('.manuscript-verse')).toHaveLength(2));
    rerender(reader(load, 'web'));
    await waitFor(() =>
      expect(container.querySelector('.verse-flow')?.textContent).toContain(
        'Text from a different translation.',
      ),
    );
    expect(container.querySelector('.verse-flow')?.textContent).not.toContain('Au commencement');
  });
  it('révèle le verset demandé sans créer une sélection durable, puis retire le repère', async () => {
    const load = vi.fn().mockResolvedValue(chapter);
    const { container } = render(
      <div className="app-canvas">
        <MemoryRouter>
          <ContinuousBibleReader
            index={index}
            initialBookId="gen"
            initialChapter={1}
            initialVerse={2}
            translationId="lsg"
            getChapter={load}
          />
        </MemoryRouter>
      </div>,
    );
    await waitFor(() =>
      expect(container.querySelector('[data-verse="2"]')).toHaveAttribute('data-arrival', 'true'),
    );
    expect(container.querySelector('[data-verse="2"]')).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(container.querySelector('[data-arrival]')).toBeNull(), {
      timeout: 4000,
    });
  });
  it('annonce le livre demandé dès le chargement du module de route', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/bible/explorer/gen/3']}>
        <RouteFallback />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Genèse' })).toBeTruthy();
    expect(container.querySelector('.chapter-number')?.textContent).toBe('3');
    const status = screen.getByRole('status');
    const busy = container.querySelector('[aria-busy="true"]');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).not.toHaveAttribute('aria-busy');
    expect(status.parentElement).toBe(busy?.parentElement);
  });
});
