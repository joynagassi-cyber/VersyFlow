import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { room, navigate, reload } = vi.hoisted(() => ({
  room: vi.fn(),
  navigate: vi.fn(),
  reload: vi.fn(),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => navigate }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}));
vi.mock('@/hooks/useFamilyRoom', () => ({ useFamilyRoom: room }));
vi.mock('@/components/family/FamilyKit', () => ({
  FamilyHubPage: ({
    title,
    children,
  }: {
    title: string;
    children: React.ReactNode;
  }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
  MemberAvatar: () => null,
}));
import { useFamilyRoomStore } from '@/store/family-room-store';
import { useFamilySyncStore } from '@/store/family-sync-store';
import FamilyHome from '../../app/family/home';
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  room.mockReturnValue({
    family: { id: 'f', name: 'Famille réelle' },
    familyId: 'f',
    members: [],
    loading: false,
    error: null,
    reload,
    signedOut: false,
  });
  useFamilySyncStore.setState({ families: [] });
  useFamilyRoomStore.setState({ activities: [], challenges: [] });
});
describe('famille — calendrier, défi, activité de la famille active', () => {
  it('n’affiche aucune activité ni aucun défi inventé', () => {
    render(<FamilyHome />);
    expect(screen.getByText('homeDesign.activityEmpty')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'homeDesign.launchChallenge' }),
    );
    expect(navigate).toHaveBeenCalledWith('/family/challenges/new');
  });
  it('exclut les autres familles et enregistre une seule réaction par activation', () => {
    const entry = {
      id: 'a',
      familyId: 'f',
      actor: 'Marie',
      kind: 'challenge-done' as const,
      target: 'Jean 3:16',
      at: Date.now(),
      reactions: {},
    };
    useFamilyRoomStore.setState({
      activities: [
        entry,
        { ...entry, id: 'b', familyId: 'other', target: 'private' },
      ],
    });
    render(<FamilyHome />);
    expect(screen.queryByText(/private/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'homeDesign.cheer' }));
    expect(useFamilyRoomStore.getState().activities[0].reactions.cheer).toBe(1);
    expect(
      screen.getByRole('button', {name: /homeDesign.cheered/}).hasAttribute('disabled'),
    ).toBe(true);
  });
  it('permet de reprendre le chargement des membres en échec', () => {
    room.mockReturnValue({
      family: { id: 'f' },
      familyId: 'f',
      members: [],
      error: 'storage',
      reload,
    });
    render(<FamilyHome />);
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    expect(reload).toHaveBeenCalledOnce();
  });
  it('oriente un compte déconnecté vers la connexion plutôt que créer sans identité', () => {
    room.mockReturnValue({
      family: null,
      familyId: null,
      members: [],
      signedOut: true,
      reload,
    });
    render(<FamilyHome />);
    fireEvent.click(screen.getByRole('button', { name: 'auth.login' }));
    expect(navigate).toHaveBeenCalledWith('/auth/login');
    expect(
      screen.queryByRole('button', { name: 'homeDesign.create' }),
    ).toBeNull();
  });
});
