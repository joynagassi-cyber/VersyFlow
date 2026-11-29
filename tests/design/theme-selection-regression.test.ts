import { afterEach, describe, expect, it } from 'vitest';
import { useAppearanceStore } from '@/store/appearance-store';
import { resolveTheme } from '@/theme/resolve-theme';
import { FIXED_ACCENTS } from '@/theme/fixed-accents';
import { accentPlan, colorThemeValues } from '@/theme/theme-presets';
import { bestTextOn } from '@/theme/image-accent';

const initial = useAppearanceStore.getState();
afterEach(() => useAppearanceStore.setState(initial));
const base = {
  presetId: 'emerald',
  accent: '',
  backgroundType: 'none' as const,
  gradientId: null,
  colorThemeId: null,
  isDark: false,
  reducedTransparency: false,
  highContrast: false,
  wide: false,
};

describe('application cohérente des thèmes', () => {
  it('un preset remplace le dégradé et tout accent fixe précédent', () => {
    useAppearanceStore.setState({
      backgroundType: 'gradient',
      gradientId: 'warm-flame',
      fixedAccentId: 'lara-red',
    });
    useAppearanceStore.getState().setPreset('emerald');
    expect(useAppearanceStore.getState()).toMatchObject({
      presetId: 'emerald',
      backgroundType: 'none',
      gradientId: null,
      fixedAccentId: null,
      colorThemeId: null,
    });
  });
  it('une nouvelle image ou un dégradé repart de sa propre palette', () => {
    for (const action of [
      () => useAppearanceStore.getState().setColorTheme('nat-trees'),
      () => useAppearanceStore.getState().setGradient('warm-flame'),
    ]) {
      useAppearanceStore.setState({ fixedAccentId: 'lara-red' });
      action();
      expect(useAppearanceStore.getState().fixedAccentId).toBeNull();
    }
  });
  it.each(FIXED_ACCENTS)(
    '$label aligne boutons CSS, Ionic et leur encre',
    (choice) => {
      const plan = resolveTheme({
        ...base,
        fixedAccentId: choice.id,
        backgroundType: 'image',
        colorThemeId: 'nat-trees',
        accentValues: colorThemeValues('#123456'),
      });
      for (const key of ['--primary', '--color-primary', '--ion-color-primary'])
        expect(plan.vars[key]).toBe(choice.color);
      expect(plan.vars['--color-on-primary']).toBe(bestTextOn(choice.color));
      expect(plan.vars['--theme-image']).toContain('nat-trees');
    },
  );
  it('un accent fixe choisi après le dégradé reste effectif', () => {
    const choice = FIXED_ACCENTS[0];
    const plan = resolveTheme({
      ...base,
      backgroundType: 'gradient',
      gradientId: 'warm-flame',
      fixedAccentId: choice.id,
    });
    expect(plan.vars['--color-primary']).toBe(choice.color);
    expect(plan.attributes['data-fixed-accent']).toBe(choice.id);
    expect(plan.vars['--app-bg-image']).toContain('linear-gradient');
  });
  it('une extraction ne remplace aucun jeton d’accent fixe', () => {
    const plan = accentPlan(
      colorThemeValues('#123456'),
      '/image.webp',
      false,
      true,
    );
    expect(Object.keys(plan.vars)).toEqual(['--theme-image']);
  });
  it('le retour au preset retire aussi l’encre temporaire des images', () => {
    expect(resolveTheme(base).removedVars).toContain('--color-on-primary');
    expect(colorThemeValues('#ffffff').primaryForeground).toBe('#000000');
    expect(colorThemeValues('#000000').primaryForeground).toBe('#ffffff');
  });
});
