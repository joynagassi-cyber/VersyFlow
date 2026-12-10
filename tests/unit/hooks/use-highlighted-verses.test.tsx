/**
 * `useHighlightedVerses` — le pont entre les clés surlignées et le texte.
 *
 * Les deux risques de ce pont sont testés ici :
 *   1. une lecture par chapitre, pas une par verset (sinon la page ouvre un
 *      fichier JSON par surlignage) ;
 *   2. les alias USFM (`jhn`) sont ramenés aux identifiants du corpus (`joh`)
 *      avant la lecture, sinon le chapitre n'est jamais trouvé.
 */

import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/bible-text-service', () => ({
  loadBibleChapter: vi.fn(),
}));

import { loadBibleChapter } from '@/services/bible-text-service';
import { useHighlightedVerses } from '@/hooks/useHighlightedVerses';
import { useHighlightStore } from '@/store/highlight-store';

const loadChapter = vi.mocked(loadBibleChapter);

function seed(marks: Record<string, 'gold' | 'blue'>) {
  useHighlightStore.setState({
    marks,
    keys: Object.keys(marks),
    preferredColor: 'gold',
  });
}

describe('useHighlightedVerses', () => {
  beforeEach(() => {
    loadChapter.mockReset();
    seed({});
  });

  it('lit un chapitre une seule fois pour plusieurs versets surlignés', async () => {
    loadChapter.mockResolvedValue({
      number: 3,
      verses: [
        { number: 16, text: 'Car Dieu a tant aimé le monde' },
        { number: 17, text: 'Dieu, en effet, n’a pas envoyé son Fils' },
      ],
    });
    seed({ 'joh:3:16': 'gold', 'joh:3:17': 'blue' });

    const { result } = renderHook(() => useHighlightedVerses());

    await waitFor(() => {
      expect(result.current.verses.every((v) => v.text !== null)).toBe(true);
    });

    expect(loadChapter).toHaveBeenCalledTimes(1);
    expect(loadChapter).toHaveBeenCalledWith('lsg', 'joh', 3);
    expect(result.current.verses).toHaveLength(2);
    // Le plus récent d'abord : 3:17 a été posé après 3:16.
    expect(result.current.verses[0].key).toBe('joh:3:17');
    expect(result.current.verses[0].color).toBe('blue');
    expect(result.current.verses[1].text).toBe('Car Dieu a tant aimé le monde');
  });

  it('normalise les alias USFM avant la lecture', async () => {
    loadChapter.mockResolvedValue({
      number: 3,
      verses: [{ number: 16, text: 'Car Dieu a tant aimé le monde' }],
    });
    seed({ 'jhn:3:16': 'gold' });

    const { result } = renderHook(() => useHighlightedVerses());

    await waitFor(() => {
      expect(result.current.verses[0]?.text).toBe('Car Dieu a tant aimé le monde');
    });

    expect(loadChapter).toHaveBeenCalledWith('lsg', 'joh', 3);
    expect(result.current.verses[0].key).toBe('joh:3:16');
    expect(result.current.verses[0].bookId).toBe('joh');
  });

  it('garde la référence quand le chapitre est absent de la traduction', async () => {
    loadChapter.mockResolvedValue(null);
    seed({ 'joh:3:16': 'gold' });

    const { result } = renderHook(() => useHighlightedVerses());

    await waitFor(() => {
      expect(loadChapter).toHaveBeenCalled();
    });
    // Le texte reste absent : la citation affichera sa référence seule.
    expect(result.current.verses[0].text).toBeNull();
    expect(result.current.verses[0].key).toBe('joh:3:16');
  });

  it('affiche le surlignage le plus récent en premier et compte le total', () => {
    loadChapter.mockResolvedValue(null);
    seed({ 'joh:3:16': 'gold', 'psa:23:1': 'gold' });

    const { result } = renderHook(() => useHighlightedVerses());

    expect(result.current.total).toBe(2);
    expect(result.current.verses[0].key).toBe('psa:23:1');
  });

  it('ne lit aucun chapitre sans surlignage', () => {
    const { result } = renderHook(() => useHighlightedVerses());

    expect(loadChapter).not.toHaveBeenCalled();
    expect(result.current.verses).toEqual([]);
    expect(result.current.total).toBe(0);
  });
});
