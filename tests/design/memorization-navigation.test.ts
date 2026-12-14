import { beforeEach, describe, expect, it, vi } from 'vitest';
const { get, set } = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn() }));
vi.mock('@/infrastructure/storage', () => ({
  MmkvStorage: class {
    get = get;
    set = set;
  },
}));
import { ALL_TABS, uiStorePersist, useUiStore } from '@/store/ui-store';
beforeEach(() => {
  get.mockReset();
  set.mockResolvedValue(undefined);
  useUiStore.setState({ visibleTabs: ['home', 'explore', 'progress', 'settings'] });
});
describe('déplacement de l’accueil — navigation mémorisation', () => {
  it('expose cinq destinations au maximum, dont le nouvel espace', () => {
    expect(ALL_TABS).toHaveLength(5);
    expect(ALL_TABS.find((tab) => tab.id === 'memorization')?.path).toBe('/tabs/memorization');
  });
  it('rend le nouvel espace visible pour les préférences déjà enregistrées', async () => {
    get.mockResolvedValue(
      JSON.stringify({
        visibleTabs: ['home', 'explore', 'progress', 'settings'],
        menuVisible: ['/memorization/session'],
      }),
    );
    await uiStorePersist.hydrate();
    expect(useUiStore.getState().visibleTabs).toContain('memorization');
    expect(useUiStore.getState().visibleMenuPaths).toContain('/tabs/memorization');
  });
  it('respecte ensuite le choix explicite de masquer cet onglet', async () => {
    get.mockResolvedValue(
      JSON.stringify({ navigationVersion: 2, visibleTabs: ['home', 'settings'] }),
    );
    await uiStorePersist.hydrate();
    expect(useUiStore.getState().visibleTabs).toEqual(['home', 'settings']);
  });
});
