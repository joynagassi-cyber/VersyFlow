import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { room, navigate } = vi.hoisted(() => ({
  room: {
    familyId: 'a',
    family: { id: 'a', name: 'Family A' },
    members: [] as {
      accountId: string;
      name: string;
      hasProfile: boolean;
      role: 'member';
    }[],
    me: 'Alice',
    loading: false,
    error: null as string | null,
    reload: vi.fn(),
    signedOut: false,
  },
  navigate: vi.fn(),
}));
vi.mock('@/hooks/useFamilyRoom', () => ({ useFamilyRoom: () => room }));
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) =>
      typeof fallback === 'string' ? fallback : key,
  }),
}));
vi.mock('@/components/layout/FullScreenPage', () => ({
  FullScreenPage: ({
    children,
    title,
  }: {
    children: React.ReactNode;
    title: string;
  }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
import NewChallenge from '../../app/family/challenges/new';
import Prepare from '../../app/family/session/prepare';
import { useFamilyRoomStore as store } from '@/store/family-room-store';
const alice = {
  accountId: 'alice',
  name: 'Alice',
  hasProfile: true,
  role: 'member' as const,
};
beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  store.setState({
    challenges: [],
    sessions: [],
    activities: [],
    settings: {},
  });
  Object.assign(room, {
    familyId: 'a',
    family: { id: 'a', name: 'Family A' },
    members: [alice],
    loading: false,
    error: null,
    signedOut: false,
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function denyWrites() {
  // Called below with the original Storage receiver via .call(this, ...).
  // eslint-disable-next-line @typescript-eslint/unbound-method
  const original = Storage.prototype.setItem;
  return vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
    this: Storage,
    key,
    value,
  ) {
    if (key.includes('versyflow-family-room'))
      throw new DOMException('Audit disk full', 'QuotaExceededError');
    original.call(this, key, value);
  });
}
describe('family creation forms', () => {
  it('selects members arriving after initial loading and launches a valid challenge', () => {
    room.loading = true;
    room.members = [];
    const ui = render(<NewChallenge />);
    fireEvent.change(screen.getByLabelText('Titre du défi'), {
      target: { value: 'Mon défi' },
    });
    expect(
      screen.getByRole('button', { name: 'Lancer le défi' }),
    ).toBeDisabled();
    expect(screen.getByRole('status')).toBeTruthy();
    room.loading = false;
    room.members = [alice];
    ui.rerender(<NewChallenge />);
    expect(screen.getByRole('button', { name: 'Alice' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le défi' }));
    expect(store.getState().challenges[0].participants).toEqual(['Alice']);
    expect(store.getState().activities).toHaveLength(1);
    expect(navigate).toHaveBeenCalledTimes(1);
  });
  it('preserves explicit deselection while new members arrive', () => {
    const ui = render(<NewChallenge />);
    fireEvent.click(screen.getByRole('button', { name: 'Alice' }));
    room.members = [alice, { ...alice, accountId: 'bob', name: 'Bob' }];
    ui.rerender(<NewChallenge />);
    expect(screen.getByRole('button', { name: 'Alice' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByRole('button', { name: 'Bob' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
  it('resets the draft when the active family changes', () => {
    const ui = render(<NewChallenge />);
    fireEvent.change(screen.getByLabelText('Titre du défi'), {
      target: { value: 'Private A draft' },
    });
    room.familyId = 'b';
    room.family = { id: 'b', name: 'B' };
    ui.rerender(<NewChallenge />);
    expect(screen.getByLabelText('Titre du défi')).toHaveValue('');
    expect(
      screen.getByRole('button', { name: 'Lancer le défi' }),
    ).toBeDisabled();
  });
  it('does not select missing profiles or ambiguous identical names', () => {
    room.members = [
      alice,
      { ...alice, accountId: 'other-alice' },
      { ...alice, accountId: 'missing', name: 'Unknown', hasProfile: false },
    ];
    render(<NewChallenge />);
    fireEvent.change(screen.getByLabelText('Titre du défi'), {
      target: { value: 'Valid title' },
    });
    expect(
      screen.getByRole('button', { name: 'Lancer le défi' }),
    ).toBeDisabled();
    for (const button of screen.getAllByRole('button', { name: 'Alice' }))
      expect(button).toBeDisabled();
  });
  it('keeps the challenge draft, rolls memory back after quota failure and retries without duplicates', () => {
    render(<NewChallenge />);
    fireEvent.change(screen.getByLabelText('Titre du défi'), {
      target: { value: 'Kept title' },
    });
    const disk = localStorage.getItem('versyflow-family-room');
    const spy = denyWrites();
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le défi' }));
    expect(screen.getByRole('alert')).toHaveTextContent('common.actionFailed');
    expect(screen.getByLabelText('Titre du défi')).toHaveValue('Kept title');
    expect(store.getState().challenges).toEqual([]);
    expect(store.getState().activities).toEqual([]);
    expect(localStorage.getItem('versyflow-family-room')).toBe(disk);
    expect(navigate).not.toHaveBeenCalled();
    spy.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le défi' }));
    expect(store.getState().challenges).toHaveLength(1);
    expect(store.getState().activities).toHaveLength(1);
  });
  it('requires a selected loaded participant and stores only selected local participants', () => {
    const ui = render(<Prepare />);
    fireEvent.change(screen.getByLabelText('Passage'), {
      target: { value: 'Jean 3:16' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'familyPlus.formSelected · Alice' }),
    );
    expect(
      screen.getByRole('button', { name: 'Ouvrir la séance' }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole('button', { name: 'familyPlus.formSelect · Alice' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la séance' }));
    expect(store.getState().sessions[0].participants).toEqual([
      { name: 'Alice', state: 'offline' },
    ]);
    expect(store.getState().sessions[0].startedAt).not.toBeNull();
    ui.unmount();
  });
  it('preserves the session draft after a write failure and retries once', () => {
    render(<Prepare />);
    fireEvent.change(screen.getByLabelText('Passage'), {
      target: { value: 'Jean 3:16' },
    });
    const spy = denyWrites();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la séance' }));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByLabelText('Passage')).toHaveValue('Jean 3:16');
    expect(store.getState().sessions).toEqual([]);
    expect(navigate).not.toHaveBeenCalled();
    spy.mockRestore();
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir la séance' }));
    expect(store.getState().sessions).toHaveLength(1);
  });
  it('validates creation inputs in the store before mutation', () => {
    const input = {
      familyId: 'a',
      title: 'Valid',
      passage: 'John 3:16',
      kind: 'passage' as const,
      unit: 'verses' as const,
      target: 2,
      durationDays: 7,
      participants: ['Alice'],
    };
    expect(() =>
      store.getState().createChallenge({ ...input, target: NaN }),
    ).toThrow();
    expect(() =>
      store
        .getState()
        .createChallenge({ ...input, participants: ['Alice', 'Alice'] }),
    ).toThrow();
    expect(() =>
      store
        .getState()
        .planSession({
          familyId: 'a',
          passage: 'John 3:16',
          mode: 'flashcard',
          participants: [],
        }),
    ).toThrow();
    expect(store.getState().challenges).toEqual([]);
    expect(store.getState().sessions).toEqual([]);
    expect(store.getState().activities).toEqual([]);
  });
  it('keeps a member-read failure distinct from an empty list and offers retry', () => {
    room.error = 'read failed';
    render(<Prepare />);
    expect(screen.getByRole('alert')).toHaveTextContent('family.loadFailed');
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    expect(room.reload).toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Ouvrir la séance' }),
    ).toBeDisabled();
  });
});
