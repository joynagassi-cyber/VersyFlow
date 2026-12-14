import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { useAuthStore } from '@/store/auth-store';
import { settingsStorePersist, useSettingsStore } from '@/store/settings-store';
import {
  completeOnboardingForAccount,
  hasCompletedOnboarding,
  rememberOnboardingCompletion,
  restoreOnboardingCompletion,
} from '@/onboarding/completion';
import { findLanguages, LANGUAGE_PAGE_SIZE, suggestedLanguages } from '@/onboarding/languages';
import {
  markOnboardingReady,
  isOnboardingReady,
  saveOnboardingProgress,
} from '@/onboarding/progress';
import Languages from '../../app/onboarding/language-select';
import Layout from '../../app/onboarding/_layout';
import Login from '../../app/(tabs)/auth/login';
import Signup from '../../app/(tabs)/auth/signup';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      language: 'fr',
      resolvedLanguage: 'fr',
      changeLanguage: vi.fn().mockResolvedValue(undefined),
    },
  }),
}));
vi.mock('@/components/layout/FullScreenPage', () => ({
  FullScreenPage: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.dir = 'ltr';
});
beforeEach(() => {
  localStorage.clear();
  useAuthStore.setState({ isAuthenticated: false, user: null });
  useSettingsStore.setState({ onboardingCompleted: false, uiLanguage: 'fr' });
  vi.spyOn(settingsStorePersist, 'save').mockResolvedValue(undefined);
});

describe('complétion durable, indépendante des préférences', () => {
  it('survit à une déconnexion, un reset des réglages et une réhydratation', async () => {
    await completeOnboardingForAccount('one');
    useAuthStore.setState({ user: null, isAuthenticated: false });
    useSettingsStore.getState().resetToDefaults();
    expect(hasCompletedOnboarding('one')).toBe(true);
    restoreOnboardingCompletion('one');
    expect(useSettingsStore.getState().onboardingCompleted).toBe(true);
  });
  it('ne considère pas un second compte ou une valeur corrompue comme terminé', () => {
    rememberOnboardingCompletion('one');
    expect(hasCompletedOnboarding('two')).toBe(false);
    localStorage.setItem('versyflow:onboarding:completed:v2:one', '{broken');
    expect(hasCompletedOnboarding('one')).toBe(false);
  });
  it('migre le témoin historique pour l’identité connue au démarrage', () => {
    useSettingsStore.setState({ onboardingCompleted: true });
    restoreOnboardingCompletion('legacy');
    expect(hasCompletedOnboarding('legacy')).toBe(true);
    expect(hasCompletedOnboarding('other')).toBe(false);
  });
  it('redirige une URL onboarding terminée sans écraser le checkpoint', async () => {
    rememberOnboardingCompletion('one');
    useAuthStore.setState({
      user: { userId: 'one', email: 'one@example.com' },
      isAuthenticated: true,
    });
    saveOnboardingProgress('one', '/onboarding/reminder-config');
    render(
      <MemoryRouter initialEntries={['/onboarding/language-select']}>
        <Routes>
          <Route path="/onboarding" element={<Layout />}>
            <Route path="language-select" element={<p>setup-content</p>} />
          </Route>
          <Route path="/tabs/home" element={<p>home-content</p>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('home-content')).toBeTruthy();
    expect(screen.queryByText('setup-content')).toBeNull();
    expect(localStorage.getItem('versyflow:onboarding:progress:v1:one')).toContain(
      '/onboarding/reminder-config',
    );
  });
  it('ne détruit pas la préparation de fin de parcours au rechargement de son URL', async () => {
    useAuthStore.setState({
      user: { userId: 'one', email: 'one@example.com' },
      isAuthenticated: true,
    });
    markOnboardingReady('one', 'profile');
    render(
      <MemoryRouter initialEntries={['/onboarding/journey/success']}>
        <Routes>
          <Route path="/onboarding" element={<Layout />}>
            <Route path="journey/success" element={<p>ready-content</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    await screen.findByText('ready-content');
    expect(isOnboardingReady('one', 'profile')).toBe(true);
  });
});

describe('connexion ≠ inscription', () => {
  it('une connexion réussie rejoint l’accueil, jamais le tutoriel incomplet', async () => {
    saveOnboardingProgress('returning', '/onboarding/journey/review');
    useAuthStore.setState({
      signIn: vi.fn(() => {
        useAuthStore.setState({
          isAuthenticated: true,
          user: { userId: 'returning', email: 'one@example.com' },
        });
        return Promise.resolve();
      }),
    });
    render(
      <MemoryRouter initialEntries={['/auth/login']}>
        <Routes>
          <Route path="/auth/login" element={<Login />} />
          <Route path="/tabs/home" element={<p>home-after-login</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('auth.email'), { target: { value: 'one@example.com' } });
    fireEvent.change(screen.getByLabelText('onboardingJourney.password'), {
      target: { value: 'test-local' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: 'onboardingJourney.signIn' }).closest('form')!,
    );
    await screen.findByText('home-after-login');
    expect(hasCompletedOnboarding('returning')).toBe(true);
  });
  it('une connexion échouée ne marque pas l’onboarding terminé', async () => {
    useAuthStore.setState({ signIn: vi.fn().mockRejectedValue(new Error('login failed')) });
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );
    fireEvent.submit(
      screen.getByRole('button', { name: 'onboardingJourney.signIn' }).closest('form')!,
    );
    await screen.findByRole('alert');
    expect(useSettingsStore.getState().onboardingCompleted).toBe(false);
  });
  it('un nouveau compte passe par la préparation, même si un autre l’a terminée', async () => {
    await completeOnboardingForAccount('old');
    useAuthStore.setState({
      signUp: vi.fn().mockResolvedValue(undefined),
      checkSession: vi.fn(() => {
        useAuthStore.setState({
          isAuthenticated: true,
          user: { userId: 'new', email: 'new@example.com' },
        });
        return Promise.resolve();
      }),
    });
    render(
      <MemoryRouter initialEntries={['/auth/signup']}>
        <Routes>
          <Route path="/auth/signup" element={<Signup />} />
          <Route path="/onboarding/language-select" element={<p>new-account-setup</p>} />
        </Routes>
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('auth.email'), {
      target: { value: 'new@example.com' },
    });
    fireEvent.change(screen.getByLabelText('onboardingJourney.password'), {
      target: { value: 'password123' },
    });
    fireEvent.submit(
      screen.getByRole('button', { name: 'onboardingJourney.createAccount' }).closest('form')!,
    );
    await screen.findByText('new-account-setup');
    expect(hasCompletedOnboarding('new')).toBe(false);
    expect(useSettingsStore.getState().onboardingCompleted).toBe(false);
  });
});

describe('langues sans défilement de catalogue', () => {
  it('recherche avec accents, noms natifs, noms anglais et codes', () => {
    expect(findLanguages('francais', 'fr').map((item) => item.code)).toContain('fr');
    expect(findLanguages('German', 'fr').map((item) => item.code)).toContain('de');
    expect(findLanguages('العربية', 'fr').map((item) => item.code)).toContain('ar');
    expect(findLanguages('zh-Hant', 'fr').map((item) => item.code)).toContain('zh-Hant');
    expect(suggestedLanguages('fr', 'fr-FR').map((item) => item.code)).toEqual(['fr', 'en']);
  });
  it('commence par quelques suggestions, pagine par huit et cherche toutes les langues', async () => {
    render(
      <MemoryRouter>
        <Languages />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('radio').length).toBeLessThanOrEqual(4);
    fireEvent.click(screen.getByRole('button', { name: 'setup.showAllLanguages' }));
    expect(screen.getAllByRole('radio')).toHaveLength(LANGUAGE_PAGE_SIZE);
    const first = screen.getAllByRole<HTMLInputElement>('radio')[0].value;
    fireEvent.click(screen.getByRole('button', { name: 'setup.nextPage' }));
    expect(screen.getAllByRole<HTMLInputElement>('radio')[0].value).not.toBe(first);
    fireEvent.change(screen.getByLabelText('setup.searchLanguage'), {
      target: { value: 'العربية' },
    });
    expect(screen.getAllByRole('radio')).toHaveLength(1);
    fireEvent.click(screen.getByRole('radio'));
    await waitFor(() => expect(useSettingsStore.getState().uiLanguage).toBe('ar'));
    expect(document.documentElement.dir).toBe('rtl');
  });
  it('explique une recherche sans résultat et permet de la réinitialiser', () => {
    render(
      <MemoryRouter>
        <Languages />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText('setup.searchLanguage'), {
      target: { value: 'zzzzzz' },
    });
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByText('setup.noLanguage')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'common.clear' }));
    expect(screen.getAllByRole('radio').length).toBeGreaterThan(0);
  });
  it('déploie le diptyque éditorial avec carrousel à 3 cartes, les 4 cercles du HTML uniquement, mots espacés et bascule mot de passe sur Connexion et Inscription', () => {
    const { unmount } = render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );
    expect(document.querySelectorAll('.auth-card')).toHaveLength(3);
    const motifs = document.querySelector('svg.auth-motifs');
    expect(motifs).not.toBeNull();
    expect(motifs?.getAttribute('viewBox')).toBe('0 0 600 800');
    expect(motifs?.querySelectorAll('circle')).toHaveLength(4);
    expect(motifs?.querySelectorAll('path, ellipse, rect, radialGradient, pattern')).toHaveLength(
      0,
    );

    const wave = document.querySelector('svg.auth-wave');
    expect(wave).not.toBeNull();
    expect(wave?.getAttribute('viewBox')).toBe('0 0 100 100');
    expect(
      screen.getByRole('region', { name: 'onboardingJourney.verseDeckLabel' }),
    ).toHaveAttribute('aria-roledescription', 'onboardingJourney.carouselRoleDescription');
    expect(
      screen.getByRole('group', { name: 'onboardingJourney.carouselSlideLabel' }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole('button', { name: 'onboardingJourney.showVerseSlide' }),
    ).toHaveLength(3);

    const frontVerse = document.querySelector('.auth-card[data-p="0"] .auth-card-verse');
    const wordSpans = [...document.querySelectorAll('.auth-card[data-p="0"] .auth-verse-word')];
    expect(wordSpans.length).toBeGreaterThan(0);
    for (const span of wordSpans) {
      expect(span.textContent).toBe(span.textContent?.trim());
    }
    if (wordSpans.length > 1) {
      const nextNode = wordSpans[0].nextSibling;
      expect(nextNode?.nodeType).toBe(Node.TEXT_NODE);
      expect(nextNode?.textContent).toBe(' ');
      expect(frontVerse?.textContent).toContain(
        `${wordSpans[0].textContent} ${wordSpans[1].textContent}`,
      );
    }

    const pwInput = screen.getByLabelText<HTMLInputElement>('onboardingJourney.password');
    expect(pwInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'onboardingJourney.showPassword' }));
    expect(pwInput.type).toBe('text');
    unmount();

    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>,
    );
    expect(document.querySelectorAll('.auth-card')).toHaveLength(3);
    const signupMotifs = document.querySelector('svg.auth-motifs');
    expect(signupMotifs?.querySelectorAll('circle')).toHaveLength(4);
    expect(
      signupMotifs?.querySelectorAll('path, ellipse, rect, radialGradient, pattern'),
    ).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'onboardingJourney.createAccount' })).toBeTruthy();
  });
});
