import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import WelcomeScreen from '../../app/onboarding/welcome';
import JourneyScreen from '../../app/onboarding/journey';
import { useAuthStore } from '@/store/auth-store';

vi.mock('@/hooks/useActiveProfile', () => ({
  useActiveProfile: () => ({ activeProfile: null, createProfile: vi.fn(), selectProfile: vi.fn() }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) => (typeof fallback === 'string' ? fallback : key),
  }),
}));
afterEach(cleanup);

describe('accueil et préparation sans carrousel obligatoire', () => {
  it('propose une inscription et une connexion sans accès direct à l’application', () => {
    useAuthStore.setState({ isAuthenticated: false, user: null });
    render(
      <MemoryRouter>
        <WelcomeScreen />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('setup.welcomeTitle');
    expect(screen.getByRole('link', { name: 'setup.begin' })).toHaveAttribute(
      'href',
      '/auth/signup',
    );
    expect(screen.getByRole('link', { name: 'setup.returning' })).toHaveAttribute(
      'href',
      '/auth/login',
    );
    expect(screen.queryByRole('link', { name: '/tabs/home' })).toBeNull();
  });
  it('ne rend plus la découverte obligatoire avant le profil', async () => {
    render(
      <MemoryRouter initialEntries={['/onboarding/journey/bible']}>
        <Routes>
          <Route path="/onboarding/journey/:step" element={<JourneyScreen />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('setup.profileTitle')).toBeTruthy();
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});
