import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { flattenNamespaces } from '@/i18n/flatten-resources';
import { fr } from '@/i18n/locales/fr';
import Login from '../../app/(tabs)/auth/login';
import { AuthEditorialScreen } from '@/components/auth/AuthEditorialScreen';
import * as bibleTextService from '@/services/bible-text-service';
import { useAuthStore } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';

describe('Phase 3 — Page de connexion éditoriale (AuthEditorialScreen)', () => {
  const originalMatchMedia = window.matchMedia;

  beforeAll(async () => {
    if (!i18next.isInitialized) {
      await i18next.use(initReactI18next).init({
        lng: 'fr',
        fallbackLng: 'fr',
        defaultNS: 'translation',
        keySeparator: false,
        resources: {
          fr: {
            translation: flattenNamespaces(
              fr as unknown as Record<string, unknown>,
              Object.keys(fr),
            ),
          },
        },
        interpolation: { escapeValue: false },
      });
    } else {
      await i18next.changeLanguage('fr');
    }
  });

  beforeEach(() => {
    useAuthStore.setState({
      isAuthenticated: false,
      user: null,
      isLoading: false,
      error: null,
    });
    useSettingsStore.setState({ onboardingCompleted: true });
    vi.spyOn(bibleTextService, 'loadBibleChapter').mockImplementation(
      (_translationId, bookId, chapterNumber) => {
        if (bookId === 'psa' && chapterNumber === 119) {
          return Promise.resolve({
            number: 119,
            verses: [
              {
                number: 11,
                text: 'Je serre ta parole dans mon cœur, Afin de ne pas pécher contre toi.',
              },
              {
                number: 105,
                text: 'Ta parole est une lampe à mes pieds, Et une lumière sur mon sentier.',
              },
            ],
          });
        }
        if (bookId === 'mat' && chapterNumber === 4) {
          return Promise.resolve({
            number: 4,
            verses: [
              {
                number: 4,
                text: 'Jésus répondit: Il est écrit: L’homme ne vivra pas de pain seulement, mais de toute parole qui sort de la bouche de Dieu.',
              },
            ],
          });
        }
        return Promise.resolve(null);
      },
    );
  });

  afterEach(() => {
    window.matchMedia = originalMatchMedia;
    vi.restoreAllMocks();
  });

  it('valide email et mot de passe (blur, frappe, soumission) et place le focus sur le premier champ invalide', async () => {
    const signInSpy = vi.fn().mockResolvedValue(undefined);
    useAuthStore.setState({ signIn: signInSpy });

    render(
      <MemoryRouter initialEntries={['/auth/login']}>
        <Routes>
          <Route path="/auth/login" element={<Login />} />
          <Route path="/tabs/home" element={<p>home-dest</p>} />
        </Routes>
      </MemoryRouter>,
    );

    const emailInput = screen.getByLabelText('Adresse e-mail');
    const passwordInput = screen.getByLabelText('Mot de passe');
    const submitBtn = screen.getByRole('button', { name: 'Se connecter' });

    expect(emailInput).toHaveAttribute('name', 'username');
    expect(emailInput).toHaveAttribute('autocomplete', 'username');
    expect(emailInput).toBeRequired();
    expect(passwordInput).toHaveAttribute('name', 'password');
    expect(passwordInput).toHaveAttribute('autocomplete', 'current-password');
    expect(passwordInput).toBeRequired();

    // Blur à vide ne déclenche pas d'erreur prématurée
    fireEvent.blur(emailInput);
    expect(emailInput).not.toHaveAttribute('aria-invalid');

    // Saisie invalide + blur déclenche l'erreur accessible liée par aria-describedby
    fireEvent.change(emailInput, { target: { value: 'invalide@' } });
    fireEvent.blur(emailInput);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    const emailErrId = emailInput.getAttribute('aria-describedby');
    expect(emailErrId).toBeTruthy();
    const emailAlert = document.getElementById(emailErrId!);
    expect(emailAlert).not.toBeNull();
    expect(emailAlert).toHaveAttribute('role', 'alert');
    expect(emailAlert?.textContent).toBe('Entrez une adresse e-mail valide.');

    // Correction à la frappe efface immédiatement l'erreur
    fireEvent.change(emailInput, { target: { value: 'lecteur@versyflow.fr' } });
    expect(emailInput).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByText('Entrez une adresse e-mail valide.')).toBeNull();

    // Soumission avec mot de passe vide : focus déplacé sur le champ mot de passe
    fireEvent.click(submitBtn);
    expect(signInSpy).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(passwordInput);
    expect(passwordInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Entrez votre mot de passe.')).toHaveAttribute('role', 'alert');

    // Soumission avec email invalide + mot de passe vide : focus sur le 1er champ invalide (email)
    fireEvent.change(emailInput, { target: { value: 'mauvais-email' } });
    fireEvent.click(submitBtn);
    expect(document.activeElement).toBe(emailInput);

    // Correction complète et soumission valide
    fireEvent.change(emailInput, { target: { value: 'lecteur@versyflow.fr' } });
    fireEvent.change(passwordInput, { target: { value: 'secret-local' } });
    expect(passwordInput).not.toHaveAttribute('aria-invalid');
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(signInSpy).toHaveBeenCalledWith('lecteur@versyflow.fr', 'secret-local');
    });
  });

  it('configure autofill et requis de l’inscription, puis refuse les champs vides', async () => {
    const submitSpy = vi.fn();
    render(
      <MemoryRouter>
        <AuthEditorialScreen
          mode="signup"
          heading={<h1>Commençons ensemble</h1>}
          subtitle="Créez votre compte."
          submitLabel="Créer un compte"
          busy={false}
          error={null}
          onSubmitCredentials={submitSpy}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(bibleTextService.loadBibleChapter).toHaveBeenCalledWith('lsg', 'mat', 4);
    });
    const emailInput = screen.getByLabelText('Adresse e-mail');
    const passwordInput = screen.getByLabelText('Mot de passe');
    expect(emailInput).toHaveAttribute('name', 'email');
    expect(emailInput).toHaveAttribute('autocomplete', 'email');
    expect(emailInput).toBeRequired();
    expect(passwordInput).toHaveAttribute('name', 'password');
    expect(passwordInput).toHaveAttribute('autocomplete', 'new-password');
    expect(passwordInput).toBeRequired();

    fireEvent.click(screen.getByRole('button', { name: 'Créer un compte' }));
    expect(submitSpy).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(emailInput);
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('bascule Afficher/Masquer sur le mot de passe avec aria-pressed et aria-label dynamiques', async () => {
    render(
      <MemoryRouter>
        <AuthEditorialScreen
          mode="login"
          heading={<h1>Content de vous revoir</h1>}
          subtitle="Reprenez votre mémorisation là où vous l’avez laissée."
          submitLabel="Se connecter"
          busy={false}
          error={null}
          onSubmitCredentials={vi.fn()}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(bibleTextService.loadBibleChapter).toHaveBeenCalledWith('lsg', 'psa', 119);
    });
    const passwordInput = screen.getByLabelText('Mot de passe');
    const toggleBtn = screen.getByRole('button', { name: 'Afficher' });

    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    expect(toggleBtn).toHaveAttribute('aria-label', 'Masquer');

    fireEvent.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
  });

  it('affiche l’état de chargement (spinner 16px + Connexion… désactivé) et les erreurs serveur', async () => {
    render(
      <MemoryRouter>
        <AuthEditorialScreen
          mode="login"
          heading={<h1>Content de vous revoir</h1>}
          subtitle="Reprenez votre mémorisation là où vous l’avez laissée."
          submitLabel="Se connecter"
          busy={true}
          error="Identifiants refusés par le serveur"
          onSubmitCredentials={vi.fn()}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(bibleTextService.loadBibleChapter).toHaveBeenCalledWith('lsg', 'psa', 119);
    });
    expect(screen.getByRole('alert')).toHaveTextContent('Identifiants refusés par le serveur');
    const submitBtn = screen.getByRole('button', { name: 'Connexion…' });
    expect(submitBtn).toBeDisabled();
    expect(submitBtn.querySelector('.auth-spinner')).not.toBeNull();
  });

  it('charge les 3 versets LSG 1910 depuis loadBibleChapter et pilote la rotation par animationend CSS', async () => {
    render(
      <MemoryRouter>
        <AuthEditorialScreen
          mode="login"
          heading={<h1>Content de vous revoir</h1>}
          subtitle="Reprenez votre mémorisation là où vous l’avez laissée."
          submitLabel="Se connecter"
          busy={false}
          error={null}
          onSubmitCredentials={vi.fn()}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(bibleTextService.loadBibleChapter).toHaveBeenCalledWith('lsg', 'psa', 119);
      expect(bibleTextService.loadBibleChapter).toHaveBeenCalledWith('lsg', 'mat', 4);
    });

    const carousel = screen.getByRole('region', { name: 'Versets à méditer' });
    expect(carousel).toHaveAttribute('aria-roledescription', 'carrousel');
    expect(carousel).toHaveAttribute('data-rotation-enabled', 'true');
    const stack = carousel.querySelector('.auth-stack')!;
    expect(stack).toHaveAttribute('aria-live', 'off');

    const cards = [...carousel.querySelectorAll('.auth-card')];
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveAttribute('role', 'group');
    expect(cards[0]).toHaveAttribute('aria-roledescription', 'diapositive');
    expect(cards[0]).toHaveAttribute('aria-label', '1 sur 3 : Psaume 119:11');
    expect(cards[0]).toHaveAttribute('data-p', '0');
    expect(cards[0]).not.toHaveAttribute('aria-hidden');
    expect(cards[1]).toHaveAttribute('data-p', '1');
    expect(cards[1]).toHaveAttribute('aria-hidden', 'true');
    expect(cards[2]).toHaveAttribute('data-p', '2');
    expect(cards[2]).toHaveAttribute('aria-hidden', 'true');

    // Déclencher animationend sur la barre active -> passe au verset suivant (Psaume 119:105)
    const activeFill = document.querySelector('.auth-bar-btn[data-active="true"] .auth-bar-fill')!;
    const animEvt = new Event('animationend', { bubbles: true });
    Object.defineProperty(animEvt, 'animationName', { value: 'auth-bar-progress' });
    act(() => {
      activeFill.dispatchEvent(animEvt);
    });

    expect(cards[1]).toHaveAttribute('data-p', '0');
    expect(cards[1]).not.toHaveAttribute('aria-hidden');
    expect(cards[0]).toHaveAttribute('aria-hidden', 'true');
    // Après rotation, le délai de base des mots passe à 0.42s
    const frontVerse = cards[1].querySelector('.auth-card-verse') as HTMLElement;
    expect(frontVerse.style.getPropertyValue('--d-base')).toBe('0.42s');
  });

  it('fournit les commandes du carrousel et arrête la rotation après une sélection manuelle', async () => {
    render(
      <MemoryRouter>
        <AuthEditorialScreen
          mode="login"
          heading={<h1>Content de vous revoir</h1>}
          subtitle="Reprenez votre mémorisation là où vous l’avez laissée."
          submitLabel="Se connecter"
          busy={false}
          error={null}
          onSubmitCredentials={vi.fn()}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(bibleTextService.loadBibleChapter).toHaveBeenCalledWith('lsg', 'psa', 119);
    });
    const carousel = screen.getByRole('region', { name: 'Versets à méditer' });
    const stack = carousel.querySelector('.auth-stack')!;
    const pause = screen.getByRole('button', { name: 'Mettre en pause la rotation automatique' });
    expect(carousel.querySelector('button')).toBe(pause);
    fireEvent.click(pause);
    expect(carousel).toHaveAttribute('data-rotation-enabled', 'false');
    expect(stack).toHaveAttribute('aria-live', 'polite');

    const next = screen.getByRole('button', { name: 'Afficher le verset suivant' });
    expect(next).toHaveAttribute('aria-controls', `${carousel.id}-slide-2`);
    fireEvent.click(next);
    const picker = screen.getByRole('group', { name: 'Choisir un verset' });
    expect(picker.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    expect(picker.querySelectorAll('[aria-current="true"]')[0]).toHaveAttribute(
      'aria-controls',
      `${carousel.id}-slide-2`,
    );
    expect(carousel).toHaveAttribute('data-rotation-enabled', 'false');

    fireEvent.click(screen.getByRole('button', { name: 'Reprendre la rotation automatique' }));
    expect(carousel).toHaveAttribute('data-rotation-enabled', 'true');
    expect(stack).toHaveAttribute('aria-live', 'off');
  });

  it('respecte le mouvement réduit et suspend le carrousel au focus clavier', async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    render(
      <MemoryRouter>
        <AuthEditorialScreen
          mode="login"
          heading={<h1>Content de vous revoir</h1>}
          subtitle="Reprenez votre mémorisation là où vous l’avez laissée."
          submitLabel="Se connecter"
          busy={false}
          error={null}
          onSubmitCredentials={vi.fn()}
        />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(bibleTextService.loadBibleChapter).toHaveBeenCalledWith('lsg', 'psa', 119);
    });
    const vc = screen.getByRole('region', { name: 'Versets à méditer' });
    expect(vc).toHaveAttribute('data-reduced-motion', 'true');
    expect(vc).toHaveAttribute('data-rotation-enabled', 'false');

    const picker = screen.getByRole('group', { name: 'Choisir un verset' });
    const slides = [...picker.querySelectorAll('button')];
    expect(slides).toHaveLength(3);

    // Le pointeur peut choisir directement une diapositive sans faux focus clavier.
    fireEvent.pointerDown(slides[2]);
    fireEvent.click(slides[2]);
    fireEvent.pointerUp(slides[2]);
    expect(vc).not.toHaveAttribute('data-kbd-paused');
    expect(slides[2]).toHaveAttribute('aria-current', 'true');

    // Navigation clavier (Tab + focus) active la suspension explicite.
    fireEvent.keyDown(vc, { key: 'Tab' });
    act(() => {
      slides[1].focus();
    });
    expect(vc).toHaveAttribute('data-kbd-paused', 'true');

    // Visibilité de l'onglet (document.hidden)
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(vc).toHaveAttribute('data-doc-hidden', 'true');

    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(vc).not.toHaveAttribute('data-doc-hidden');
  });
});
