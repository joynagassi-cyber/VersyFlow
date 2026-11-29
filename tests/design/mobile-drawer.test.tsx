import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
const { auth } = vi.hoisted(() => ({
  auth: {
    user: { display_name: 'Marie Dupont' },
    isAuthenticated: true,
    signOut: vi.fn(),
  },
}));
vi.mock('@/store/auth-store', () => ({
  useAuthStore: (select: (value: typeof auth) => unknown) => select(auth),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string) => fallback ?? key,
  }),
}));
import { useUiStore, ALL_MENU_ITEMS } from '@/store/ui-store';
import { HamburgerMenu } from '@/components/navigation/HamburgerMenu';
function Harness() {
  const location = useLocation();
  return (
    <>
      <button onClick={() => useUiStore.getState().openMenu()}>
        Open menu
      </button>
      <p data-testid="route">{location.pathname}</p>
      <HamburgerMenu />
    </>
  );
}
const mount = (path = '/tabs/home') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Harness />
    </MemoryRouter>,
  );
beforeEach(() => {
  useUiStore.setState({
    menuOpen: false,
    visibleMenuPaths: ALL_MENU_ITEMS.map((item) => item.path),
  });
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  useUiStore.setState({ menuOpen: false });
});
async function open() {
  const opener = screen.getByRole('button', { name: 'Open menu' });
  opener.focus();
  fireEvent.click(opener);
  await screen.findByRole('dialog');
  return opener;
}
describe('menu mobile — hiérarchie et dialogue accessible', () => {
  it('ne monte aucune destination ni dialogue au clavier quand il est fermé', () => {
    mount();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('navigation')).toBeNull();
  });
  it('annonce le menu, montre le profil et ferme par Échap avec retour au déclencheur', async () => {
    mount();
    const opener = await open();
    const dialog = screen.getByRole('dialog', { name: 'VersyFlow' });
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(screen.getByText('Marie Dupont')).toBeTruthy();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(opener);
  });
  it('garde les réglages accessibles et annonce la destination courante', async () => {
    mount('/tabs/memorization');
    await open();
    expect(
      screen
        .getByRole('button', { name: 'Memorisation' })
        .getAttribute('aria-current'),
    ).toBe('page');
    fireEvent.click(screen.getByRole('button', { name: 'Réglages' }));
    expect(screen.getByTestId('route').textContent).toBe('/tabs/settings');
    expect(useUiStore.getState().menuOpen).toBe(false);
  });
  it('respecte les destinations masquées et ne perd aucun outil visible', async () => {
    useUiStore.setState({
      visibleMenuPaths: ['/review/queue', '/collections'],
    });
    mount();
    await open();
    expect(screen.queryByRole('button', { name: 'Bible' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Revisions' })).toBeTruthy();
    fireEvent.click(screen.getByText('drawer.library'));
    expect(screen.getByRole('button', { name: 'Collections' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Réglages' })).toBeTruthy();
    expect(screen.queryByText('drawer.progress')).toBeNull();
  });
  it('ouvre le groupe contenant la route courante et signale cette route', async () => {
    mount('/collections');
    await open();
    const item = screen.getByRole('button', { name: 'Collections' });
    expect(item.getAttribute('aria-current')).toBe('page');
    expect(item.closest('details')?.open).toBe(true);
  });
  it('le bouton fermer ne change pas la route', async () => {
    mount();
    await open();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('route').textContent).toBe('/tabs/home');
  });
  it('ferme aussi quand le store est fermé par la navigation globale', async () => {
    mount();
    await open();
    act(() => useUiStore.getState().closeMenu());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
