import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@/store/auth-store';
import { useAppearanceStore, appearanceStorePersist } from '@/store/appearance-store';
import { settingsStorePersist } from '@/store/settings-store';

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  create: vi.fn(),
  select: vi.fn(),
  getScoped: vi.fn(),
  profile: null as { id: string; accountId: string; displayName: string } | null,
}));
vi.mock('react-router-dom', () => ({
  useNavigate: () => mocks.navigate,
  useParams: () => ({ step: 'profile' }),
  Navigate: () => null,
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({
    activeProfile: mocks.profile,
    createProfile: mocks.create,
    selectProfile: mocks.select,
  }),
}));
vi.mock('@/hooks/useLearnerProfile', () => ({
  useLearnerProfile: () => ({ getScopedProfile: mocks.getScoped }),
}));
vi.mock('@/dev/mode', () => ({ isMockMode: () => true }));
import Reminders from '../../app/onboarding/reminder-config';
import Profile from '../../app/onboarding/journey';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  useAuthStore.setState({
    user: { userId: 'one', email: 'one@example.com' },
    isAuthenticated: true,
  });
  mocks.profile = { id: 'profile', accountId: 'one', displayName: 'Marie' };
  mocks.getScoped.mockResolvedValue(mocks.profile);
  vi.spyOn(settingsStorePersist, 'save').mockResolvedValue(undefined);
  vi.spyOn(appearanceStorePersist, 'save').mockResolvedValue(undefined);
  localStorage.setItem('versyflow-settings-storage', '{}');
  localStorage.setItem('versyflow:appearance:settings', '{}');
});

describe('rappels : option explicite et non bloquante', () => {
  it('ne reprend pas le consentement du compte précédent et explique les champs désactivés', () => {
    useAppearanceStore.setState({ reminderEnabled: true });
    render(<Reminders />);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByText('setup.reminderEnableHint')).toBeTruthy();
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox'));
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeDisabled();
  });
  it('permet de terminer sans activer les notifications', async () => {
    const { loadAdaptiveReminderSettings, notificationService } =
      await import('@/services/notification-service');
    render(<Reminders />);
    fireEvent.click(screen.getByRole('button', { name: 'common.continue' }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/onboarding/journey/success'));
    expect(useAppearanceStore.getState().reminderEnabled).toBe(false);
    expect(loadAdaptiveReminderSettings().enabled).toBe(false);
    const snap = await notificationService.syncIntelligentSchedule({ locale: 'fr' });
    expect(snap.plannedNotifications).toEqual([]);
  });
});

describe('profil : validation et soumission clavier', () => {
  it('bloque un nom vide avec une erreur liée au champ', async () => {
    mocks.profile = null;
    render(<Profile />);
    fireEvent.submit(screen.getByLabelText('profile.displayName').closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent('setup.profileNameError');
    expect(screen.getByLabelText('profile.displayName')).toHaveAttribute('aria-invalid', 'true');
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it('crée un seul profil valide puis ouvre le rythme', async () => {
    mocks.profile = null;
    mocks.create.mockResolvedValue({ id: 'created' });
    render(<Profile />);
    fireEvent.change(screen.getByLabelText('profile.displayName'), {
      target: { value: '  Marie  ' },
    });
    fireEvent.submit(screen.getByLabelText('profile.displayName').closest('form')!);
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith('/onboarding/session-config'));
    expect(mocks.create).toHaveBeenCalledWith('Marie');
    expect(mocks.select).toHaveBeenCalledWith('created');
  });
});
