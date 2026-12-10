/**
 * Fond de thème — ce que le CSS doit garantir pour que le fond choisi traverse
 * TOUTE l'application, pas seulement les gouttières du rail.
 *
 * Constat de départ (capture bureau, thème image) : le rail laissait voir la
 * photo, le reste était un aplat noir. Trois causes se cumulaient :
 *  1. `--app-bg-image` est enregistrée avec `none` : le repli de `var()` ne
 *     pouvait jamais choisir `--theme-image`, donc `html::before` ne peignait
 *     rien et la coque repeignait la photo sous un voile à 92 % ;
 *  2. `.desktop-shell` restait opaque au-dessus du fond ;
 *  3. le panneau intérieur gardait une surface pleine.
 *
 * Les tests lisent le CSS réel : si une de ces trois pièces disparaît, le
 * défaut revient silencieusement.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ALL_THEMES, findThemeById } from '@/theme/theme-catalog';
import { imagePath } from '@/theme/resolve-theme';

const css = readFileSync('src/styles/globals.css', 'utf8');

describe('fond image appliqué à toute la fenêtre', () => {
  it('alimente la variable que peint `html::before`', () => {
    // Sans cette liaison, `var(--app-bg-image, var(--theme-image))` renvoie
    // toujours `none` : la propriété enregistrée a `none` pour valeur initiale.
    expect(css).toContain(
      "html[data-bg='image'] { --app-bg-image: var(--theme-image, none); }",
    );
    expect(css).toMatch(/html\[data-bg='image'\]::before\s*\{\s*background-image: var\(--theme-image, none\);/);
  });

  it('rend la coque transparente au-dessus du fond', () => {
    expect(css).toMatch(
      /html\[data-bg='image'\] \.desktop-shell,\s*html\[data-bg='image'\] \.mobile-shell \{\s*background: transparent;\s*background-image: none;/,
    );
  });

  it('pose un verre teinté sur le rail, le panneau et la barre mobile', () => {
    const block = css.slice(
      css.indexOf("html[data-bg='image']\n  :is("),
      css.indexOf('}', css.indexOf("html[data-bg='image']\n  :is(")) + 1,
    );
    for (const selector of [
      '.desktop-rail',
      '.desktop-shell .desktop-inset',
      '.mobile-shell .app-main',
      '.mobile-tabs',
    ]) {
      expect(block).toContain(selector);
    }
    expect(block).toContain('background: var(--panel-glass);');
  });

  it('remonte le plancher du verre quand le voile descend', () => {
    // Verre à .72 avec un voile franc ; .88 quand le voile est à zéro.
    expect(css).toContain(
      'rgba(var(--bg-rgb), max(.72, calc(.88 - var(--veil-alpha, .62) * .26)))',
    );
    const formula = (veil: number) => Math.max(0.72, 0.88 - veil * 0.26);
    expect(formula(0)).toBeCloseTo(0.88, 5);
    expect(formula(0.62)).toBeCloseTo(0.72, 5);
    expect(formula(1)).toBeCloseTo(0.72, 5);
  });

  it('laisse le dégradé peint par la coque, avec un panneau teinté', () => {
    expect(css).toContain("html[data-app-bg='gradient'] .desktop-shell .desktop-inset,");
    expect(css).toContain("html[data-app-bg='gradient'] .mobile-shell .app-main {");
  });

  it('retombe sur une surface pleine quand la transparence est refusée', () => {
    expect(css).toMatch(
      /html:is\(\[data-transparency='reduced'\],\[data-contrast='high'\]\)\s*:is\(\.desktop-rail, \.desktop-shell \.desktop-inset, \.mobile-shell \.app-main\) \{\s*background: var\(--panel-bg\);/,
    );
  });
});

describe('les 46 fonds ont une source valide', () => {
  it('résout un paysage et un portrait pour chaque thème', () => {
    for (const theme of ALL_THEMES) {
      expect(findThemeById(theme.id)?.id, theme.id).toBe(theme.id);
      expect(imagePath(theme.id, true), theme.id).toMatch(/-landscape\.webp$/);
      expect(imagePath(theme.id, false), theme.id).toMatch(/-portrait\.webp$/);
    }
    expect(ALL_THEMES).toHaveLength(46);
  });
});
