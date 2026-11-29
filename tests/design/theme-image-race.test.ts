import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyAccentPreset, colorThemeValues } from '@/theme/theme-presets';
import { useAppearanceStore } from '@/store/appearance-store';
import { extractImageAccent } from '@/theme/image-accent';
import type * as ImageAccentModule from '@/theme/image-accent';
vi.mock('@/theme/image-accent', async (importOriginal) => ({
  ...(await importOriginal<typeof ImageAccentModule>()),
  extractImageAccent: vi.fn(),
}));
const initial = useAppearanceStore.getState();
beforeEach(() => {
  document.documentElement.removeAttribute('style');
  useAppearanceStore.setState({
    backgroundType: 'image',
    colorThemeId: 'nat-trees',
    themeMode: 'light',
    fixedAccentId: null,
  });
});
afterEach(() => {
  useAppearanceStore.setState(initial);
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('style');
});
describe('extraction asynchrone de la palette', () => {
  it.each(['preset', 'mode', 'background'] as const)(
    'ignore un résultat arrivé après changement de %s',
    async (change) => {
      let finish!: (value: ReturnType<typeof colorThemeValues>) => void;
      vi.mocked(extractImageAccent).mockReturnValue(
        new Promise((resolve) => {
          finish = resolve;
        }),
      );
      applyAccentPreset('', false, 'nat-trees');
      if (change === 'preset')
        useAppearanceStore.getState().setPreset('emerald');
      if (change === 'mode') useAppearanceStore.setState({ themeMode: 'dark' });
      if (change === 'background')
        useAppearanceStore.setState({ backgroundType: 'none' });
      document.documentElement.style.setProperty('--color-primary', '#abcdef');
      finish(colorThemeValues('#123456'));
      await Promise.resolve();
      expect(
        document.documentElement.style.getPropertyValue('--color-primary'),
      ).toBe('#abcdef');
    },
  );
});
