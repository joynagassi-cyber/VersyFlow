import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
const { changeLanguage, navigate } = vi.hoisted(() => ({
  changeLanguage: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual('react-router-dom')),
  useNavigate: () => navigate,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: unknown) => (typeof fallback === 'string' ? fallback : key),
    i18n: { language: 'fr', resolvedLanguage: 'fr', changeLanguage },
  }),
}));
import Appearance from '../../app/settings/appearance';
import Languages from '../../app/settings/languages';
import Navigation from '../../app/settings/navigation';
import ThemePicker from '../../app/settings/theme-picker';
import Privacy from '../../app/settings/privacy';
import About from '../../app/settings/about';
import { BackgroundPanel } from '@/components/ui/BackgroundPanel';
import { useAppearanceStore } from '@/store/appearance-store';
import { useSettingsStore } from '@/store/settings-store';
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  changeLanguage.mockResolvedValue(undefined);
  useAppearanceStore.setState({
    themeMode: 'system',
    backgroundType: 'none',
    colorThemeId: null,
  });
  useSettingsStore.setState({ uiLanguage: 'fr' });
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
const show = (element: React.ReactNode) => render(<MemoryRouter>{element}</MemoryRouter>);
describe('réglages — application du playbook', () => {
  it('un seul raccourci ouvre toute l’apparence, y compris sans image active', () => {
    show(<BackgroundPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Thème et apparence' }));
    expect(navigate).toHaveBeenCalledWith('/settings/appearance');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('expose immédiatement le mode système et ne monte qu’un titre de page', () => {
    show(<Appearance />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    fireEvent.click(
      within(screen.getByRole('heading', { name: 'Mode' }).closest('section')!).getByRole(
        'button',
        { name: 'Sombre' },
      ),
    );
    expect(useAppearanceStore.getState().themeMode).toBe('dark');
    expect(screen.getByText('settingsPolish.previewVerse')).toBeTruthy();
  });
  it('applique les changements directement, sans un second bouton Appliquer trompeur', () => {
    show(<Appearance />);
    expect(screen.queryByRole('button', { name: 'Appliquer' })).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('settingsPolish.liveAppearance');
    fireEvent.click(screen.getByRole('button', { name: 'Émeraude' }));
    expect(useAppearanceStore.getState().presetId).toBe('emerald');
    expect(useAppearanceStore.getState().backgroundType).toBe('none');
  });
  it('recherche les palettes et garde le thème choisi visible dans la sélection courte', () => {
    show(<Appearance />);
    const query = screen.getByRole('searchbox', {
      name: 'practicePolish.searchThemes',
    });
    fireEvent.change(query, { target: { value: 'Quartz' } });
    fireEvent.click(screen.getByRole('button', { name: /Quartz/ }));
    expect(useAppearanceStore.getState().presetId).toBe('quartz-deco');
    fireEvent.change(query, { target: { value: '' } });
    expect(screen.getByRole('button', { name: /Quartz/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'practicePolish.allThemes' }));
    expect(screen.getByRole('button', { name: /Rêverie/ })).toBeTruthy();
  });
  it('les fonds sobres choisissent vraiment le mode et retirent les images', () => {
    useAppearanceStore.setState({
      backgroundType: 'image',
      colorThemeId: 'nat-trees',
    });
    show(<ThemePicker />);
    fireEvent.click(screen.getByRole('button', { name: 'Sombre' }));
    expect(useAppearanceStore.getState().themeMode).toBe('dark');
    expect(useAppearanceStore.getState().backgroundType).toBe('none');
    expect(useAppearanceStore.getState().colorThemeId).toBeNull();
  });
  it('filtre la galerie par catégorie et garde les thèmes visibles', () => {
    show(<ThemePicker />);
    const filters = screen.getByRole('navigation', { name: 'Catégories' });
    const sanctuaries = within(filters).getByRole('button', { name: /Sanctuaires/ });
    fireEvent.click(sanctuaries);
    expect(sanctuaries).toHaveAttribute('aria-pressed', 'true');
    const grid = document.querySelector<HTMLElement>('.theme-gallery-grid')!;
    expect(within(grid).getByRole('button', { name: /Nef/ })).toBeTruthy();
    expect(within(grid).queryByRole('button', { name: /Studio/ })).toBeNull();
  });
  it('recherche sans accent et applique immédiatement le thème choisi', () => {
    show(<ThemePicker />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Rechercher un thème' }), {
      target: { value: 'jerusalem' },
    });
    const theme = screen.getByRole('button', { name: /Jérusalem/ });
    fireEvent.click(theme);
    expect(useAppearanceStore.getState()).toMatchObject({
      backgroundType: 'image',
      colorThemeId: 'arc-arche-jerusalem',
    });
    expect(theme).toHaveAttribute('aria-pressed', 'true');
  });
  it('les langues sont présentées par petites listes et recherchables par code', () => {
    show(<Languages />);
    expect(screen.getAllByRole('radio').length).toBeLessThanOrEqual(8);
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'en' },
    });
    expect(screen.getAllByRole('radio')).toHaveLength(1);
  });
  it('un échec de changement de langue ne sauvegarde pas une sélection non appliquée', async () => {
    changeLanguage.mockRejectedValueOnce(new Error('load'));
    show(<Languages />);
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'en' },
    });
    fireEvent.click(screen.getByRole('radio'));
    await screen.findByRole('alert');
    expect(useSettingsStore.getState().uiLanguage).toBe('fr');
  });
  it('un changement de langue réussi est appliqué et sauvegardé', async () => {
    show(<Languages />);
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'en' },
    });
    fireEvent.click(screen.getByRole('radio'));
    await waitFor(() => expect(useSettingsStore.getState().uiLanguage).toBe('en'));
    expect(changeLanguage).toHaveBeenCalledWith('en');
  });
  it('la navigation mobile utilise des poignées nommées et un catalogue complet', () => {
    show(<Navigation />);
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByRole('searchbox')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'settingsPolish.movePage' })[0]).toBeTruthy();
  });
  it('la confidentialité ne propose pas des consentements sans effet', () => {
    show(<Privacy />);
    expect(screen.queryByRole('switch')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'settingsPolish.backup' }));
    expect(navigate).toHaveBeenCalledWith('/settings/backup');
  });
  it('À propos n’annonce pas une fausse notification et renvoie vers le vrai dépôt', () => {
    show(<About />);
    expect(screen.queryByText('Rappel planifié')).toBeNull();
    expect(screen.getByRole('link').getAttribute('href')).toBe(
      'https://github.com/joynagassi-cyber/VersyFlow',
    );
    expect(screen.getByRole('link').getAttribute('rel')).toContain('noopener');
  });

  it('annonce la valeur et l’unité des curseurs de confort', () => {
    show(<Appearance />);
    fireEvent.click(screen.getByRole('button', { name: 'Texte' }));
    const sliders = screen.getAllByRole('slider');
    const values = Array.from(document.querySelectorAll('.appearance-slider-value')).map((el) =>
      el.textContent?.trim(),
    );
    expect(sliders).toHaveLength(values.length);
    sliders.forEach((slider, index) => {
      expect(slider).toHaveAttribute('aria-valuetext', values[index]);
    });
  });
});
