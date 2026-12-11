import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: '/tabs/home' }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
import { DesktopRail } from '@/components/navigation/DesktopRail';
import { useAuthStore } from '@/store/auth-store';
import { ALL_MENU_ITEMS, useUiStore } from '@/store/ui-store';
const initial = useUiStore.getState();
const initialUser = useAuthStore.getState().user;
afterEach(() => {
  cleanup();
  useUiStore.setState(initial);
  useAuthStore.setState({ user: initialUser });
});
describe('sidebar utilisable repliée et dépliée', () => {
  it('garde le bouton de repli accessible et synchronise largeur et libellé', () => {
    useUiStore.setState({ railMode: 'expanded' });
    render(<DesktopRail />);
    const collapse = screen.getByRole('button', { name: 'nav.collapseRail' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(collapse);
    expect(document.documentElement.dataset.rail).toBe('collapsed');
    expect(useUiStore.getState().railMode).toBe('collapsed');
    const expand = screen.getByRole('button', { name: 'nav.expandRail' });
    expect(expand).toHaveAttribute('aria-controls', 'desktop-rail-navigation');
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(expand);
    expect(document.documentElement.dataset.rail).toBe('expanded');
    expect(useUiStore.getState().railMode).toBe('expanded');
  });
  it('regroupe toutes les destinations visibles sans doublon sans réglage de visibilité desktop', () => {
    useUiStore.setState({
      visibleMenuPaths: ALL_MENU_ITEMS.map((item) => item.path),
    });
    const { rerender } = render(<DesktopRail />);
    for (const key of ['drawer.practice', 'drawer.library', 'drawer.progress'])
      expect(screen.getByRole('region', { name: key })).toBeTruthy();
    const queue = screen.getByRole('button', { name: 'nav.review' });
    expect(queue).toBeTruthy();
    useUiStore.setState({ visibleMenuPaths: ['/collections'] });
    rerender(<DesktopRail />);
    expect(screen.getByRole('button', { name: 'nav.review' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'nav.collections' })).toBeTruthy();
  });
  it('ancre les réglages hors du menu défilant, sans dupliquer la destination', () => {
    const { container } = render(<DesktopRail />);
    const settings = screen.getByRole('button', { name: 'nav.settings' });
    expect(settings.closest('.rail-settings')).toBeTruthy();
    expect(container.querySelector('#desktop-rail-navigation')?.contains(settings)).toBe(false);
    expect(screen.getAllByRole('button', { name: 'nav.settings' })).toHaveLength(1);
  });
  it('affiche la vraie identité locale au pied, sans utilisateur fictif du modèle', () => {
    useAuthStore.setState({
      user: {
        userId: 'local-test',
        display_name: 'Marie Test',
        email: 'marie@example.test',
      },
    });
    render(<DesktopRail />);
    expect(screen.getByRole('button', { name: 'nav.profile — Marie Test' })).toHaveTextContent(
      'marie@example.test',
    );
    expect(screen.queryByText('Nadia Rahman')).toBeNull();
  });
});
