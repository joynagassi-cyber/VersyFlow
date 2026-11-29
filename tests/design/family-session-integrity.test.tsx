import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { room } = vi.hoisted(() => ({
  room: {
    familyId: 'family-a',
    family: { id: 'family-a', name: 'Family A' },
    me: 'Alice',
    signedOut: false,
  },
}));
vi.mock('@/hooks/useFamilyRoom', () => ({ useFamilyRoom: () => room }));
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
import { useFamilyRoomStore as store } from '@/store/family-room-store';
import Live from '../../app/family/session/live';
import Summary from '../../app/family/session/summary';
import Detail from '../../app/family/challenges/detail';
import Results from '../../app/family/challenges/results';
const makeSession = () =>
  store.getState().planSession({
    familyId: 'family-a',
    passage: 'Jean 3:16',
    mode: 'flashcard',
    participants: [{ name: 'Alice', state: 'online' }],
  });
const makeChallenge = () =>
  store.getState().createChallenge({
    familyId: 'family-a',
    title: 'Challenge A',
    kind: 'passage',
    unit: 'verses',
    passage: 'Jean 3:16',
    target: 2,
    durationDays: 7,
    participants: ['Alice', 'Bob'],
  });
function mount(component: React.ReactElement, path: string, entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path={path} element={component} />
      </Routes>
    </MemoryRouter>,
  );
}
beforeEach(() => {
  store.setState({
    sessions: [],
    challenges: [],
    activities: [],
    settings: {},
  });
  room.familyId = 'family-a';
  room.family = { id: 'family-a', name: 'Family A' };
  room.signedOut = false;
});
afterEach(cleanup);
describe('family challenges and sessions — integrity', () => {
  it('counts an unsuccessful answer and resumes saved counters after remount', () => {
    const session = makeSession();
    store.getState().recordCards(session.id, 'Alice', 2, 3);
    const ui = mount(<Live />, '/live', `/live?sessionId=${session.id}`);
    fireEvent.click(screen.getByRole('button', { name: 'Pas su' }));
    expect(store.getState().sessions[0].cards.Alice).toEqual({
      known: 2,
      total: 4,
    });
    ui.unmount();
    mount(<Live />, '/live', `/live?sessionId=${session.id}`);
    expect(screen.getByText('2 / 4')).toBeTruthy();
    expect(screen.queryByText('En direct')).toBeNull();
  });
  it('refuses nonparticipants, malformed counts and edits after completion', () => {
    const s = makeSession();
    const api = store.getState();
    api.recordCards(s.id, 'Unknown', 1, 1);
    api.recordCards(s.id, 'Alice', 2, 1);
    api.recordCards(s.id, 'Alice', NaN, 1);
    expect(store.getState().sessions[0].cards).toEqual({});
    api.recordCards(s.id, 'Alice', 1, 2);
    api.endSession(s.id);
    const ended = store.getState().sessions[0].endedAt;
    api.endSession(s.id);
    api.recordCards(s.id, 'Alice', 2, 3);
    expect(store.getState().sessions[0].cards.Alice).toEqual({
      known: 1,
      total: 2,
    });
    expect(store.getState().sessions[0].endedAt).toBe(ended);
  });
  it('cannot mark a challenge successful before everyone reaches the target, or award twice', () => {
    const c = makeChallenge(),
      api = store.getState();
    api.completeChallenge(c.id);
    expect(store.getState().challenges[0].status).toBe('active');
    api.advanceChallenge(c.id, 'Unknown');
    api.advanceChallenge(c.id, 'Alice', Infinity);
    api.advanceChallenge(c.id, 'Alice', -2);
    expect(store.getState().challenges[0].progress).toEqual({
      Alice: 0,
      Bob: 0,
    });
    api.advanceChallenge(c.id, 'Alice', 2);
    api.advanceChallenge(c.id, 'Bob', 2);
    api.completeChallenge(c.id);
    api.completeChallenge(c.id);
    expect(store.getState().challenges[0].status).toBe('done');
    expect(
      store.getState().activities.filter((a) => a.kind === 'challenge-done'),
    ).toHaveLength(1);
  });
  it('disables challenge completion until the real target is reached', () => {
    const c = makeChallenge();
    mount(<Detail />, '/challenge/:challengeId', `/challenge/${c.id}`);
    expect(
      screen.getByRole('button', { name: 'Marquer comme réussi' }),
    ).toBeDisabled();
    act(() => {
      store.getState().advanceChallenge(c.id, 'Alice', 2);
      store.getState().advanceChallenge(c.id, 'Bob', 2);
    });
    expect(
      screen.getByRole('button', { name: 'Marquer comme réussi' }),
    ).not.toBeDisabled();
  });
  it('summarizes real counters without inventing a badge or points award', () => {
    const session = makeSession();
    store.getState().recordCards(session.id, 'Alice', 1, 3);
    mount(<Summary />, '/summary', `/summary?sessionId=${session.id}`);
    expect(screen.getByText('familyPlus.summaryLocalScoring')).toBeTruthy();
    expect(
      screen.queryByText('Badge d’équipe débloqué pour cette séance.'),
    ).toBeNull();
    expect(screen.queryByText('+5')).toBeNull();
  });
  it('shows provisional local scores without claiming a badge or credit', () => {
    const c = makeChallenge();
    store.getState().advanceChallenge(c.id, 'Alice', 1);
    const before = localStorage.getItem('versyflow-family-room');
    mount(<Results />, '/challenge/:challengeId', `/challenge/${c.id}`);
    expect(screen.getByText('familyPlus.localChallengeScores')).toBeTruthy();
    expect(
      screen.getByText('familyPlus.challengeScoreExplanation'),
    ).toBeTruthy();
    expect(screen.getByText('familyPlus.resultsProvisional')).toBeTruthy();
    const rows = screen.getAllByRole('listitem');
    expect(within(rows[0]).getByText('Alice')).toBeTruthy();
    expect(within(rows[0]).getByText('25', { exact: true })).toBeTruthy();
    expect(within(rows[1]).getByText('0', { exact: true })).toBeTruthy();
    expect(screen.queryByText('Badge d’équipe')).toBeNull();
    expect(screen.queryByText('Récompenses')).toBeNull();
    expect(screen.queryByText('+50')).toBeNull();
    expect(localStorage.getItem('versyflow-family-room')).toBe(before);
  });
  it('shows completed local scores without awarding a badge on render or reload', () => {
    const c = makeChallenge();
    store.getState().advanceChallenge(c.id, 'Alice', 2);
    store.getState().advanceChallenge(c.id, 'Bob', 2);
    store.getState().completeChallenge(c.id);
    const before = localStorage.getItem('versyflow-family-room');
    const ui = mount(
      <Results />,
      '/challenge/:challengeId',
      `/challenge/${c.id}`,
    );
    expect(screen.getByText('Défi réussi !')).toBeTruthy();
    expect(screen.queryByText('familyPlus.resultsProvisional')).toBeNull();
    expect(screen.getAllByText('50', { exact: true })).toHaveLength(2);
    ui.unmount();
    mount(<Results />, '/challenge/:challengeId', `/challenge/${c.id}`);
    expect(screen.queryByText('Badge d’équipe')).toBeNull();
    expect(
      screen.getByText('familyPlus.challengeScoreExplanation'),
    ).toBeTruthy();
    expect(localStorage.getItem('versyflow-family-room')).toBe(before);
  });
  it('does not render another family’s challenge or results via a guessed URL', () => {
    const c = makeChallenge();
    room.family = { id: 'other', name: 'Other' };
    room.familyId = 'other';
    const ui = mount(
      <Detail />,
      '/challenge/:challengeId',
      `/challenge/${c.id}`,
    );
    expect(screen.getByText('Défi introuvable')).toBeTruthy();
    ui.unmount();
    mount(<Results />, '/challenge/:challengeId', `/challenge/${c.id}`);
    expect(screen.getByText('Défi introuvable')).toBeTruthy();
  });
  it('does not render another family’s session or summary via a guessed URL', () => {
    const s = makeSession();
    room.familyId = 'other';
    const ui = mount(<Live />, '/live', `/live?sessionId=${s.id}`);
    expect(screen.getByText('Séance introuvable')).toBeTruthy();
    ui.unmount();
    mount(<Summary />, '/summary', `/summary?sessionId=${s.id}`);
    expect(screen.getByText('Séance introuvable')).toBeTruthy();
  });
});
