/**
 * `useHighlightedVerses` — le pont entre les clés surlignées et le texte.
 *
 * Les deux risques de ce pont sont testés ici :
 *   1. une lecture par chapitre, pas une par verset (sinon la page ouvre un
 *      fichier JSON par surlignage) ;
 *   2. les alias USFM (`jhn`) sont ramenés aux identifiants du corpus (`joh`)
 *      avant la lecture, sinon le chapitre n'est jamais trouvé.
 */

import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/bible-text-service', () => ({
  loadBibleChapter: vi.fn(),
}));

import { loadBibleChapter } from '@/services/bible-text-service';
import { useHighlightedVerses } from '@/hooks/useHighlightedVerses';
import { useHighlightStore, type HighlightDetails } from '@/store/highlight-store';
import { useSettingsStore } from '@/store/settings-store';

const loadChapter = vi.mocked(loadBibleChapter);

function seed(
  marks: Record<string, 'gold' | 'blue'>,
  details: Record<string, HighlightDetails> = {},
) {
  useHighlightStore.setState({
    marks,
    keys: Object.keys(marks),
    details,
    preferredColor: 'gold',
  });
}

describe('useHighlightedVerses', () => {
  beforeEach(() => {
    loadChapter.mockReset();
    seed({});
    useSettingsStore.setState({ bibleTranslation: 'lsg' });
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

  it('lit le texte dans la traduction stockée avec le surlignage', async () => {
    loadChapter.mockImplementation((translationId) =>
      Promise.resolve({
        number: 3,
        verses: [{ number: 16, text: `texte ${translationId}` }],
      }),
    );
    seed(
      { 'joh:3:16': 'gold' },
      { 'joh:3:16': { createdAt: 1700000000000, translationId: 'kujv' } },
    );

    const { result } = renderHook(() => useHighlightedVerses());

    await waitFor(() => {
      expect(result.current.verses[0]?.text).toBe('texte kujv');
    });

    expect(loadChapter).toHaveBeenCalledWith('kujv', 'joh', 3);
    expect(result.current.verses[0].translationId).toBe('kujv');
    expect(result.current.verses[0].createdAt).toBe(1700000000000);
  });

  it('ordonne les entrées datées par horodatage et garde les anciennes ensuite', async () => {
    loadChapter.mockResolvedValue(null);
    seed(
      { 'joh:3:16': 'gold', 'psa:23:1': 'gold', 'gen:1:1': 'blue' },
      {
        'joh:3:16': { createdAt: 100, translationId: 'lsg' },
        'psa:23:1': { createdAt: 300, translationId: 'lsg' },
      },
    );

    const { result } = renderHook(() => useHighlightedVerses());

    await waitFor(() => expect(loadChapter).toHaveBeenCalledTimes(3));
    expect(result.current.verses.map((verse) => verse.key)).toEqual([
      'psa:23:1',
      'joh:3:16',
      'gen:1:1',
    ]);
    expect(result.current.verses[2].createdAt).toBeNull();
  });

  it('révèle les surlignages au-delà de 60 par lots, sans relire un chapitre déjà chargé', async () => {
    loadChapter.mockResolvedValue({
      number: 3,
      verses: Array.from({ length: 61 }, (_, index) => ({
        number: index + 1,
        text: `verset ${index + 1}`,
      })),
    });
    const marks = Object.fromEntries(
      Array.from({ length: 61 }, (_, index) => [`joh:3:${index + 1}`, 'gold' as const]),
    );
    seed(marks);

    const { result } = renderHook(() => useHighlightedVerses());

    await waitFor(() => {
      expect(result.current.verses[0]?.text).toBe('verset 61');
      expect(result.current.verses[59]?.text).toBe('verset 2');
    });
    expect(result.current.verses).toHaveLength(60);
    expect(result.current.hasMore).toBe(true);

    act(() => result.current.showMore());
    await waitFor(() => {
      expect(result.current.verses[60]?.text).toBe('verset 1');
    });
    expect(result.current.verses).toHaveLength(61);
    expect(result.current.hasMore).toBe(false);
    expect(loadChapter).toHaveBeenCalledTimes(1);
  });

  it('affiche le surlignage le plus récent en premier et compte le total', async () => {
    loadChapter.mockResolvedValue(null);
    seed({ 'joh:3:16': 'gold', 'psa:23:1': 'gold' });

    const { result } = renderHook(() => useHighlightedVerses());

    await waitFor(() => expect(loadChapter).toHaveBeenCalledTimes(2));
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
