/**
 * Bloc d'en-tête des Réglages — hiérarchie visuelle.
 *
 * Constat (914×587, mode sombre) : « Réglages » à 22 px en serif fine pesait
 * moins que le sélecteur de 49 px placé dessous, et le sur-titre « VERSYFLOW »
 * sortait presque blanc — trois niveaux pour un seul bloc, dans le désordre.
 * Le séparateur titre/segment tombait aussi à 8 px.
 *
 * Ces tests lisent la feuille réelle : si l'échelle revient à 22 px ou si la
 * pastille active redevient un aplat plus sombre que sa piste, le défaut
 * revient sans bruit.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles/globals.css', 'utf8');
const screen = readFileSync('app/(tabs)/settings.tsx', 'utf8');

const block = (selector: string): string => {
  const start = css.indexOf(selector);
  expect(start, selector).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf('}', start) + 1);
};

describe('en-tête Réglages', () => {
  it('donne au titre d’écran une taille supérieure à celle du sélecteur', () => {
    expect(block('.settings-heading .page-title')).toContain(
      'font-size: clamp(26px, 2.8vw, 30px)',
    );
    // Le sélecteur reste à 14 px : l'écart d'échelle est le sujet.
    expect(css).toMatch(/\.settings-tabs button \{[^}]*font-size: 14px/);
  });

  it('ne touche pas au matériau d’en-tête partagé par les onglets', () => {
    // Le padding du bloc reste celui de `.tab-heading` (contrat
    // `scale-and-switches`) : aucune règle `.settings-heading { … }` propre.
    expect(css).not.toContain('.settings-heading {');
    expect(css).toMatch(/\.tab-heading \{ @apply px-0 pb-8 pt-2/);
  });

  it('garde le sur-titre en retrait du titre', () => {
    const eyebrow = block('.settings-heading .section-label');
    expect(eyebrow).toContain('color: color-mix(in srgb, var(--tx) 55%, transparent)');
    expect(eyebrow).toContain('font-size: 12px');
  });

  it('sépare le titre du sélecteur de 28 px, pas de 8', () => {
    expect(screen).toContain('page-title mt-3 mb-7');
  });

  it('pose la pastille active sur la piste, jamais dans un puits', () => {
    const pressed = block(".settings-tabs button[aria-pressed='true']");
    expect(pressed).toContain('color-mix(in srgb,var(--tx) 10%,var(--gc))');
    expect(pressed).not.toContain('background: var(--gc)');
  });

  it('laisse les libellés inactifs en retrait de la pastille', () => {
    expect(css).toContain(
      ':root .settings-tabs button { color:color-mix(in srgb, var(--tx) 78%, transparent); }',
    );
    expect(css).toContain(
      ":root .settings-tabs button[aria-pressed='true'] { color:var(--tx); }",
    );
  });
});
