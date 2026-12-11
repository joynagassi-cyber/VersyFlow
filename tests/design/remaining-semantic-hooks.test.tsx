import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { service } = vi.hoisted(() => ({
  service: {
    indexView: vi.fn(),
    myConcepts: vi.fn(),
    conceptView: vi.fn(),
    communityView: vi.fn(),
    verseView: vi.fn(),
  },
}));
vi.mock('@/services/semantic-query-service', () => ({ getSemanticService: () => service }));
import {
  useSemanticIndex,
  useMyConcepts,
  useConceptView,
  useCommunityView,
  useVerseView,
} from '@/hooks/useSemanticViews';
afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());
describe('mémoire sémantique — une panne ne devient pas un contenu vide', () => {
  it('reprend les concepts et communautés de l’index après une erreur', async () => {
    service.indexView
      .mockRejectedValueOnce(new Error('read'))
      .mockResolvedValueOnce({ communities: [], featuredConcepts: [] });
    const { result } = renderHook(() => useSemanticIndex());
    await waitFor(() => expect(result.current.error).toBe(true));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe(false);
  });
  it('les tags personnels distinguent erreur et absence de tags', async () => {
    service.myConcepts.mockRejectedValueOnce(new Error('read')).mockResolvedValueOnce([]);
    const { result } = renderHook(() => useMyConcepts());
    await waitFor(() => expect(result.current.error).toBe(true));
    act(() => result.current.refresh());
    await waitFor(() => expect(result.current.error).toBe(false));
  });
  it.each(['concept', 'community', 'verse'])(
    'la fiche %s permet une reprise réelle',
    async (kind) => {
      const method =
        kind === 'concept'
          ? service.conceptView
          : kind === 'community'
            ? service.communityView
            : service.verseView;
      method.mockRejectedValueOnce(new Error('read')).mockResolvedValueOnce(null);
      const { result } = renderHook(() =>
        kind === 'concept'
          ? useConceptView('c')
          : kind === 'community'
            ? useCommunityView('c')
            : useVerseView('gen:1:1'),
      );
      await waitFor(() => expect(result.current.error).toBe(true));
      act(() => result.current.retry());
      await waitFor(() => expect(result.current.loading).toBe(false));
      expect(result.current.error).toBe(false);
    },
  );
});
