import type * as FamilyKit from '@/components/family/FamilyKit';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { room, navigate } = vi.hoisted(() => {
  const room: {
    family: { id: string; name: string } | null;
    familyId: string | null;
    signedOut: boolean;
    members: Array<{ accountId: string; name: string; hasProfile: boolean; role: string }>;
    loading: boolean;
    error: string | null;
    reload: ReturnType<typeof vi.fn>;
  } = {
    family: { id: 'a', name: 'Family A' },
    familyId: 'a',
    signedOut: false,
    members: [
      { accountId: 'alice', name: 'Alice', hasProfile: true, role: 'member' },
    ],
    loading: false,
    error: null,
    reload: vi.fn(),
  };
  return { room, navigate: vi.fn() };
});
vi.mock('@/hooks/useFamilyRoom', () => ({ useFamilyRoom: () => room }));
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown, vars?: Record<string, unknown>) =>
      typeof fallback === 'string'
        ? fallback.replace(/{{(\w+)}}/g, (_, name: string) =>
            (typeof vars?.[name] === 'string' || typeof vars?.[name] === 'number' || typeof vars?.[name] === 'boolean' ? String(vars[name]) : ''),
          )
        : key,
  }),
}));
vi.mock('@/components/family/FamilyKit', async (importOriginal) => {
  const original = await importOriginal<typeof FamilyKit>();
  return {
    ...original,
    FamilyHubPage: ({
      children,
      right,
    }: {
      children: React.ReactNode;
      right?: React.ReactNode;
    }) => (
      <main>
        {right}
        {children}
      </main>
    ),
  };
});
import List from '../../app/family/challenges';
import Activity from '../../app/family/activity';
import Leaderboard from '../../app/family/leaderboard';
import { challengeProgress } from '@/services/family-challenge-progress';
import {
  useFamilyRoomStore as store,
  type FamilyChallenge,
} from '@/store/family-room-store';
function fixture(patch: Partial<FamilyChallenge> = {}): FamilyChallenge {
  return {
    id: 'one',
    familyId: 'a',
    title: 'Visible challenge',
    passage: 'Jean 3:16',
    kind: 'passage',
    unit: 'verses',
    target: 2,
    participants: ['Alice', 'Bob'],
    progress: { Alice: 1, Bob: 0 },
    durationDays: 7,
    createdAt: Date.now(),
    status: 'active',
    ...patch,
  };
}
beforeEach(() => {
  navigate.mockReset();
  Object.assign(room, {
    family: { id: 'a', name: 'Family A' },
    familyId: 'a',
    signedOut: false,
  });
  store.setState({
    challenges: [fixture()],
    activities: [],
    sessions: [],
    settings: {},
  });
});
afterEach(cleanup);
describe('challenge list — persisted progress and scope', () => {
  it('hides retained activity and ranking after signout', () => {
    store.setState({
      activities: [
        {
          id: 'event',
          familyId: 'a',
          actor: 'PRIVATE ACTOR',
          kind: 'challenge-started',
          target: 'PRIVATE TARGET',
          at: Date.now(),
          reactions: {},
        },
      ],
    });
    const ui = render(<Activity />);
    expect(screen.getByText('PRIVATE ACTOR')).toBeTruthy();
    room.signedOut = true;
    ui.rerender(<Activity />);
    expect(screen.queryByText('PRIVATE ACTOR')).toBeNull();
    expect(screen.queryByText('PRIVATE TARGET')).toBeNull();
    ui.unmount();
    render(<Leaderboard />);
    expect(screen.queryByText('Alice')).toBeNull();
    expect(screen.getByText('family.signedInRequired')).toBeTruthy();
  });
  it('counts only named participants, bounds each contribution and deduplicates names', () => {
    expect(
      challengeProgress(
        fixture({
          participants: ['Alice', 'Bob', 'Bob'],
          progress: { Alice: 200, Bob: 0, Ghost: 999 },
        }),
      ),
    ).toMatchObject({
      percent: 50,
      finished: 1,
      participants: ['Alice', 'Bob'],
    });
  });
  it('neutralizes nonfinite, negative or invalid-target legacy values', () => {
    expect(
      challengeProgress(fixture({ progress: { Alice: NaN, Bob: -2 } })),
    ).toMatchObject({ percent: 0, started: false, finished: 0 });
    expect(
      challengeProgress(
        fixture({ target: Infinity, progress: { Alice: Infinity, Bob: 1 } }),
      ),
    ).toMatchObject({ percent: 0, finished: 0 });
    expect(challengeProgress(fixture({ participants: [] }))).toMatchObject({
      percent: 0,
      finished: 0,
    });
  });
  it('hides persisted private challenges and creation after signout', () => {
    const ui = render(<List />);
    expect(screen.getByText('Visible challenge')).toBeTruthy();
    room.signedOut = true;
    ui.rerender(<List />);
    expect(screen.queryByText('Visible challenge')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Créer un défi' })).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'onboardingJourney.signIn' }),
    );
    expect(navigate).toHaveBeenCalledWith('/auth/login');
  });
  it('hides challenges when family is missing or changed', () => {
    const ui = render(<List />);
    room.familyId = 'b';
    room.family = { id: 'b', name: 'B' };
    ui.rerender(<List />);
    expect(screen.queryByText('Visible challenge')).toBeNull();
    room.family = null;
    room.familyId = null;
    ui.rerender(<List />);
    expect(screen.getByText('family.noFamily')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Créer un défi' })).toBeNull();
  });
  it('ignores orphan progress for grouping and shows a not-started filter', () => {
    store.setState({
      challenges: [fixture({ progress: { Alice: 0, Bob: 0, Ghost: 40 } })],
    });
    render(<List />);
    expect(screen.queryByText('Visible challenge')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'familyPlus.tabNotStarted' }),
    );
    expect(screen.getByText('Visible challenge')).toBeTruthy();
    expect(screen.getByText('0 %')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Visible challenge/ }));
    expect(navigate).toHaveBeenCalledWith('/family/challenges/one');
  });
  it('renders bounded progress and leaves persisted legacy data unchanged', () => {
    store.setState({
      challenges: [fixture({ progress: { Alice: 200, Bob: 0, Ghost: 999 } })],
    });
    const before = localStorage.getItem('versyflow-family-room');
    render(<List />);
    expect(screen.getByText('50 %')).toBeTruthy();
    expect(screen.getByText('1 sur 2 ont fini')).toBeTruthy();
    expect(localStorage.getItem('versyflow-family-room')).toBe(before);
  });
});
