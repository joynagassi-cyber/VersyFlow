import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { profile, read } = vi.hoisted(() => {
  const profile: { activeProfile: { id: string } | null; isAuthenticated: boolean } = {
    activeProfile: { id: 'a' },
    isAuthenticated: true,
  };
  return { profile, read: vi.fn() };
});
vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => profile,
}));
vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({ getAllMemorized: read }),
}));
import { useFamilyPoints } from '@/hooks/useFamilyPoints';
import { useFamilyRoomStore as store } from '@/store/family-room-store';
function challenge(familyId: string, title = familyId) {
  const c = store.getState().createChallenge({
    familyId,
    title,
    kind: 'passage',
    unit: 'verses',
    passage: 'Jean 3:16',
    target: 2,
    durationDays: 7,
    participants: ['Alice'],
  });
  store.getState().advanceChallenge(c.id, 'Alice', 2);
  store.getState().completeChallenge(c.id);
}
beforeEach(() => {
  profile.activeProfile = { id: 'a' };
  profile.isAuthenticated = true;
  read.mockReset().mockResolvedValue([]);
  store.setState({
    challenges: [],
    activities: [],
    sessions: [],
    settings: {},
  });
});
afterEach(cleanup);
describe('family points — scope and asynchronous transitions', () => {
  it('does not aggregate challenges without an active family', async () => {
    challenge('family-a');
    challenge('family-b');
    const { result } = renderHook(() => useFamilyPoints(null, 'Alice'));
    await act(async () => {});
    expect(result.current.available).toBe(false);
    expect(result.current.challengePoints).toEqual([]);
    expect(result.current.total).toBe(0);
  });
  it('includes only the selected family and changes scope immediately', async () => {
    challenge('family-a', 'PRIVATE A');
    challenge('family-b', 'PRIVATE B');
    const { result, rerender } = renderHook(
      ({ family }) => useFamilyPoints(family, 'Alice'),
      { initialProps: { family: 'family-a' } },
    );
    await waitFor(() => expect(result.current.available).toBe(true));
    expect(result.current.challengePoints.map((c) => c.title)).toEqual([
      'PRIVATE A',
    ]);
    rerender({ family: 'family-b' });
    expect(result.current.challengePoints.map((c) => c.title)).toEqual([
      'PRIVATE B',
    ]);
    expect(result.current.total).toBe(50);
  });
  it('never exposes old profile statistics while the new profile is loading', async () => {
    read.mockResolvedValueOnce([{ status: 'mastered' }]);
    const { result, rerender } = renderHook(() =>
      useFamilyPoints('family-a', 'Alice'),
    );
    await waitFor(() => expect(result.current.total).toBe(30));
    let resolve!: (value: unknown[]) => void;
    read.mockImplementationOnce(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    profile.activeProfile = { id: 'b' };
    rerender();
    expect(result.current.available).toBe(false);
    expect(result.current.fromVerses).toBe(0);
    await act(async () => {
      resolve([{ status: 'learning' }]);
      await Promise.resolve();
    });
    expect(result.current.total).toBe(10);
  });
  it('ignores a late response for the previous profile', async () => {
    let resolve!: (value: unknown[]) => void;
    read
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            resolve = r;
          }),
      )
      .mockResolvedValueOnce([]);
    const { result, rerender } = renderHook(() =>
      useFamilyPoints('family-a', 'Alice'),
    );
    profile.activeProfile = { id: 'b' };
    rerender();
    await waitFor(() => expect(result.current.available).toBe(true));
    await act(async () => {
      resolve([{ status: 'mastered' }]);
      await Promise.resolve();
    });
    expect(result.current.total).toBe(0);
  });
  it('hides all contributions immediately on signout or profile removal', async () => {
    challenge('family-a');
    const { result, rerender } = renderHook(() =>
      useFamilyPoints('family-a', 'Alice'),
    );
    await waitFor(() => expect(result.current.total).toBe(50));
    profile.isAuthenticated = false;
    rerender();
    expect(result.current.available).toBe(false);
    expect(result.current.challengePoints).toEqual([]);
    profile.isAuthenticated = true;
    profile.activeProfile = null;
    rerender();
    expect(result.current.total).toBe(0);
  });
  it('marks a challenge-only total as partial after a record-read error', async () => {
    challenge('family-a');
    read.mockRejectedValue(new Error('disk unavailable'));
    const { result } = renderHook(() => useFamilyPoints('family-a', 'Alice'));
    await act(async () => {});
    expect(result.current.available).toBe(true);
    expect(result.current.versesAvailable).toBe(false);
    expect(result.current.total).toBe(50);
  });
  it('treats a successful empty record read as a measured zero', async () => {
    const { result } = renderHook(() => useFamilyPoints('family-a', 'Alice'));
    await waitFor(() => expect(result.current.versesAvailable).toBe(true));
    expect(result.current.total).toBe(0);
  });
  it('does not convert a read failure into measured zero', async () => {
    read.mockRejectedValue(new Error('disk unavailable'));
    const { result } = renderHook(() => useFamilyPoints('family-a', 'Alice'));
    await act(async () => {});
    expect(result.current.available).toBe(false);
  });
});
