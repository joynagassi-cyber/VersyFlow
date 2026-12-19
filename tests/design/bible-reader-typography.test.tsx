import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { BibleChapterData } from '@/domains/bible/repository-local';
import type { SplitBibleIndex } from '@/domains/bible/split-index';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string | { count: number }) =>
      typeof fallback === 'string' ? fallback : fallback ? `${fallback.count} versets` : key,
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));
vi.mock('@/hooks/useSemanticTags', () => ({
  useChapterSemanticTags: () => ({ tags: null, loading: false }),
}));
vi.mock('@/components/bible/VerseActionBar', () => ({
  default: () => null,
}));

import ContinuousBibleReader from '@/components/bible/ContinuousBibleReader';

const markChapter: BibleChapterData = {
  number: 7,
  verses: Array.from({ length: 37 }, (_, index) => ({
    number: index + 1,
    text: `Verset ${index + 1}.`,
  })),
};

const index: SplitBibleIndex = {
  id: 'lsg',
  language: 'fr',
  name: 'LSG',
  books: [
    {
      id: 'mar',
      name: { fr: 'Marc' },
      testament: 'new',
      chapterCount: 16,
      chapterVerseCounts: Array.from({ length: 16 }, (_, index) => ({
        number: index + 1,
        verses: index + 1 === 7 ? 37 : 1,
      })),
    },
  ],
};

async function getChapter(_bookId: string, chapter: number) {
  return chapter === 7 ? markChapter : null;
}

const mounted: Array<{ host: HTMLDivElement; root: ReturnType<typeof createRoot> }> = [];

afterEach(async () => {
  for (const { host, root } of mounted.splice(0)) {
    await act(async () => root.unmount());
    host.remove();
  }
});

describe('rendu éditorial du chapitre', () => {
  it('affiche les titres de section, la référence de parallèles et les paragraphes de Marc 7', async () => {
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    mounted.push({ host, root });
    await act(async () => {
      root.render(
        <MemoryRouter>
          <ContinuousBibleReader
            index={index}
            initialBookId="mar"
            initialChapter={7}
            translationId="lsg"
            getChapter={getChapter}
          />
        </MemoryRouter>,
      );
    });

    const titles = [...host.querySelectorAll('.reading-section-title')].map(
      (element) => element.textContent,
    );
    expect(titles).toEqual([
      'Les pharisiens et la tradition',
      'Ce qui souille l’homme',
      'La foi de la femme païenne',
      'L’homme sourd et muet',
    ]);
    expect(host.querySelector('.reading-section-reference')?.textContent).toBe(
      'V. 1-13: cf. (Mt 15:1-9.) Lu 11:37-41.',
    );
    expect(host.querySelector('.reading-chapter-title')?.textContent).toBe('Marc 7');
    expect(host.querySelectorAll('.reading-paragraph')).toHaveLength(6);
    expect(host.querySelectorAll('.manuscript-verse')).toHaveLength(37);
    expect(host.querySelector('.chapter-number')).toBeNull();
  });
});
