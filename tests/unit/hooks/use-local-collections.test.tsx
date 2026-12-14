import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useLocalCollections } from '@/hooks/useLocalCollections';
import {
  COLLECTIONS_STORAGE_KEY,
  writeCollections,
  type Collection,
} from '@/services/collection-storage';

const prayerCollection: Collection = {
  id: 'c-prayer',
  name: 'Prière',
  verses: ['Jean 3:16'],
  description: '',
  verseCount: 1,
  lastUpdated: '',
  color: 'var(--color-primary)',
  icon: 'book',
};

describe('useLocalCollections', () => {
  beforeEach(() => localStorage.clear());

  it('relit les collections enregistrées sur cet appareil', async () => {
    localStorage.setItem(COLLECTIONS_STORAGE_KEY, JSON.stringify([prayerCollection]));
    const { result } = renderHook(() => useLocalCollections());

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.collections).toEqual([prayerCollection]);
  });

  it('distingue une lecture invalide d’une liste vide et peut réessayer', async () => {
    localStorage.setItem(COLLECTIONS_STORAGE_KEY, 'broken-json');
    const { result } = renderHook(() => useLocalCollections());

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.collections).toEqual([]);
    expect(localStorage.getItem(COLLECTIONS_STORAGE_KEY)).toBe('broken-json');

    localStorage.setItem(COLLECTIONS_STORAGE_KEY, JSON.stringify([prayerCollection]));
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.collections).toEqual([prayerCollection]);
  });

  it('actualise le récapitulatif après une écriture locale', async () => {
    const { result } = renderHook(() => useLocalCollections());
    await waitFor(() => expect(result.current.status).toBe('ready'));

    act(() => writeCollections([prayerCollection]));
    await waitFor(() => expect(result.current.collections).toEqual([prayerCollection]));
  });
});
