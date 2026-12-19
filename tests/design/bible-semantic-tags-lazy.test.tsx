import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { service, loadBibleChapter, loadTranslationBooks } = vi.hoisted(() => ({
  service: {
    chapterConceptsResolved: vi.fn(),
    chapterConcepts: vi.fn(),
    verseView: vi.fn(),
  },
  loadBibleChapter: vi.fn(),
  loadTranslationBooks: vi.fn(),
}));

vi.mock('@/services/semantic-query-service', () => ({ getSemanticService: () => service }));
vi.mock('@/services/bible-text-service', () => ({ loadBibleChapter, loadTranslationBooks }));

import { useChapterSemanticTags } from '@/hooks/useSemanticTags';

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  service.chapterConceptsResolved.mockResolvedValue({ conceptsByVerse: {}, community: null });
  service.chapterConcepts.mockResolvedValue({ sourcesByVerse: {} });
  loadBibleChapter.mockResolvedValue({
    verses: [{ number: 1, text: 'Commencement de l’Évangile.' }],
  });
});

describe('tags sémantiques du lecteur', () => {
  it('ne charge que le chapitre affiché, jamais tout le canon', async () => {
    const { result } = renderHook(() => useChapterSemanticTags('mar', 7));

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(loadBibleChapter).toHaveBeenCalledWith('lsg', 'mar', 7);
    expect(loadTranslationBooks).not.toHaveBeenCalled();
    expect(result.current.tags?.verseTexts[1]).toBe('Commencement de l’Évangile.');
  });
});
