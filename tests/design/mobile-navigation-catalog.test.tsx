import { describe, it, expect, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import {
  NAVIGATION_PAGES,
  CONTEXTUAL_PAGES,
  normalizeMobilePaths,
  moveMobilePath,
  DEFAULT_MOBILE_PATHS,
} from '@/domains/navigation/catalog';
import { useUiStore, uiStorePersist } from '@/store/ui-store';
import { NavigationEditor } from '@/components/navigation/NavigationEditor';
import { BottomTabs } from '@/components/navigation/BottomTabs';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (
      key: string,
      fallback?: string | { defaultValue: string; page?: string },
    ) =>
      typeof fallback === 'string'
        ? fallback
        : typeof fallback === 'object'
          ? fallback.defaultValue.replace('{{page}}', fallback.page ?? '')
          : key,
  }),
}));
const state = useUiStore.getState();
afterEach(() => {
  cleanup();
  useUiStore.setState(state);
});
describe('mobile navigation catalogue', () => {
  it('covers standalone routes and indexes contextual screens without broken links', () => {
    const source = readFileSync('src/main.tsx', 'utf8');
    const routePaths = [
      ...source.matchAll(/<Route path="([^"]+)" element=\{<(\w+)/g),
    ]
      .filter(
        ([, path, component]) =>
          path.startsWith('/') &&
          !path.startsWith('/onboarding') &&
          !path.startsWith('/auth') &&
          !path.startsWith('/dev') &&
          !path.startsWith('/__dev') &&
          !['/', '/tabs', '/splash'].includes(path) &&
          !['Navigate', 'BibleLegacyRedirect'].includes(component),
      )
      .map(([, path]) => path);
    const all = [
      ...NAVIGATION_PAGES.map((p) => p.path),
      ...CONTEXTUAL_PAGES.map((p) => p.path),
    ];
    expect(routePaths.filter((path) => !all.includes(path))).toEqual([]);
    expect(new Set(NAVIGATION_PAGES.map((p) => p.path)).size).toBe(
      NAVIGATION_PAGES.length,
    );
  });
  it('fixes Home/Bible, deduplicates and rejects unknown routes', () => {
    expect(
      normalizeMobilePaths([
        '/search',
        '/tabs/explore',
        '/tabs/home',
        '/search',
        '/bad',
      ]),
    ).toEqual(['/tabs/home', '/tabs/explore', '/search']);
    expect(
      moveMobilePath(DEFAULT_MOBILE_PATHS, '/tabs/home', '/tabs/progress'),
    ).toEqual(DEFAULT_MOBILE_PATHS);
    expect(
      moveMobilePath(DEFAULT_MOBILE_PATHS, '/review/queue', '/tabs/explore'),
    ).toEqual(DEFAULT_MOBILE_PATHS);
  });
  it('persists order and optional pages', async () => {
    useUiStore.setState({ mobilePaths: DEFAULT_MOBILE_PATHS });
    useUiStore.getState().setMobilePath('/search', true);
    useUiStore.getState().moveMobilePath('/search', '/tabs/memorization');
    await uiStorePersist.save();
    useUiStore.setState({ mobilePaths: [] });
    await uiStorePersist.hydrate();
    expect(useUiStore.getState().mobilePaths.slice(0, 3)).toEqual([
      '/tabs/home',
      '/tabs/explore',
      '/search',
    ]);
    useUiStore.getState().setMobilePath('/tabs/explore', false);
    expect(useUiStore.getState().mobilePaths).toContain('/tabs/explore');
  });
  it('supports tap-to-place and keyboard movement instead of switches', () => {
    render(<NavigationEditor />);
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Déplacer Révisions' }));
    fireEvent.click(screen.getByRole('button', { name: /^Mémoire/ }));
    expect(useUiStore.getState().mobilePaths[2]).toBe('/review/queue');
    fireEvent.keyDown(
      screen.getByRole('button', { name: 'Déplacer Révisions' }),
      { key: 'ArrowDown' },
    );
    expect(useUiStore.getState().mobilePaths[3]).toBe('/review/queue');
    expect(screen.queryByRole('button', { name: 'Déplacer Bible' })).toBeNull();
  });
  it('renders six default buttons and always includes settings in More', () => {
    useUiStore.setState({ mobilePaths: [...DEFAULT_MOBILE_PATHS, '/search'] });
    const { container } = render(
      <MemoryRouter>
        <BottomTabs />
      </MemoryRouter>,
    );
    expect(container.querySelectorAll('nav button')).toHaveLength(6);
    fireEvent.click(screen.getByRole('button', { name: 'Plus' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Réglages' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Recherche' })).toBeTruthy();
  });
});
