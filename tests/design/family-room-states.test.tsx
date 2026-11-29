import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { state, read, t } = vi.hoisted(() => ({
  state: {
    family: { id: 'a', name: 'Family A' },
    user: { userId: 'owner' },
    profile: null as unknown,
  },
  read: vi.fn(),
  t: (key: string, fallback?: string) => fallback || key,
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t }) }));
vi.mock('@/hooks/useFamilyService', () => ({
  useFamilyService: () => ({ getMembersScoped: read }),
}));
vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({ activeProfile: state.profile }),
}));
vi.mock('@/store/auth-store', () => ({
  useAuthStore: (select: (s: unknown) => unknown) =>
    select({ user: state.user }),
}));
vi.mock('@/store/family-sync-store', () => ({
  useFamilySyncStore: (select: (s: unknown) => unknown) =>
    select({
      families: state.family ? [state.family] : [],
      activeFamilyId: state.family?.id,
    }),
}));
import { useFamilyRoom } from '@/hooks/useFamilyRoom';
function pending() {
  let resolve!: (v: unknown) => void;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
beforeEach(() => {
  vi.clearAllMocks();
  state.family = { id: 'a', name: 'Family A' };
  state.user = { userId: 'owner' };
  state.profile = null;
  read.mockResolvedValue([]);
});
afterEach(cleanup);
describe('family room — scope, failure and absence', () => {
  it('distinguishes a failed read from an empty response and retries', async () => {
    read
      .mockRejectedValueOnce(new Error('private-database-path'))
      .mockResolvedValueOnce([]);
    const { result } = renderHook(() => useFamilyRoom());
    expect(result.current.loading).toBe(true);
    await waitFor(() =>
      expect(result.current.error).toBe('Membres indisponibles'),
    );
    expect(result.current.error).not.toContain('private');
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBeNull();
    expect(read).toHaveBeenCalledTimes(2);
  });
  it('never displays technical account IDs or treats the first member as me', async () => {
    read.mockResolvedValue([
      { accountId: 'private-account-id', role: 'member', profile: null },
    ]);
    const { result } = renderHook(() => useFamilyRoom());
    await waitFor(() => expect(result.current.members).toHaveLength(1));
    expect(result.current.members[0].name).toBe('Membre sans nom');
    expect(result.current.me).toBe('');
    expect(result.current.members[0].hasProfile).toBe(false);
  });
  it('hides the previous family immediately and rejects its late response', async () => {
    const old = pending(),
      fresh = pending();
    read.mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
    const { result, rerender } = renderHook(() => useFamilyRoom());
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    state.family = { id: 'b', name: 'Family B' };
    rerender();
    expect(result.current.members).toEqual([]);
    expect(result.current.loading).toBe(true);
    await act(async () => {
      fresh.resolve([
        { accountId: 'b', role: 'member', profile: { displayName: 'Current' } },
      ]);
      await fresh.promise;
    });
    await waitFor(() =>
      expect(result.current.members[0]?.name).toBe('Current'),
    );
    await act(async () => {
      old.resolve([
        { accountId: 'a', role: 'member', profile: { displayName: 'Old' } },
      ]);
      await old.promise;
    });
    expect(result.current.members[0]?.name).toBe('Current');
  });
  it('clears loading when the family disappears and catches synchronous failures', async () => {
    read.mockImplementation(() => {
      throw new Error('sync');
    });
    const { result, rerender } = renderHook(() => useFamilyRoom());
    await waitFor(() => expect(result.current.error).toBeTruthy());
    state.family = null as unknown as typeof state.family;
    rerender();
    expect(result.current.loading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.members).toEqual([]);
  });
});
