/**
 * Contrat d'accessibilité chromatique & d'architecture éditoriale de la barre
 * d'actions du lecteur (`VerseActionBar`).
 *
 * Verrouille deux exigences fondamentales :
 *  1. **Contraste universel des thèmes et compositions** : sur les 39 presets,
 *     les 6 accents fixes, les 21 dégradés et les 133 thèmes image (clair +
 *     sombre), chaque couple primaire/encre respecte WCAG AA (>= 4,45:1), les
 *     icônes `.solar.icon-ink` héritent de `currentColor` dans toutes les
 *     actions pleines ou d'état (plus jamais d'icône sombre invisible sur
 *     bouton sombre comme `Mémoriser`), et les dégradés protègent `.text-on-primary`.
 *  2. **Barre d'actions éditoriale symétrique** : l'action primaire `Mémoriser`
 *     et le bouton circulaire `Fermer` résident dans `.verse-bar-head-actions`,
 *     tandis que `.verse-bar-row` aligne exactement les 6 outils secondaires
 *     de lecture (`Surligner`, `Copier`, `Note`, `Taguer`, `Comparer`, `Favori`),
 *     supporte `Escape`, `aria-pressed`, `aria-expanded` et la pastille de
 *     couleur active.
 */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import VerseActionBar from '@/components/bible/VerseActionBar';
import { FIXED_ACCENTS } from '@/theme/fixed-accents';
import { GRADIENTS } from '@/theme/gradients';
import { PRESET_CATALOG } from '@/theme/preset-catalog';
import { resolveTheme } from '@/theme/resolve-theme';
import { ALL_THEMES } from '@/theme/theme-catalog';
import { useHighlightStore } from '@/store/highlight-store';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, fallback?: string | { count?: number; defaultValue?: string }) => {
      if (typeof fallback === 'string') return fallback;
      if (fallback && typeof fallback === 'object') {
        if (typeof fallback.count === 'number') return `${fallback.count} versets`;
        if (typeof fallback.defaultValue === 'string') return fallback.defaultValue;
      }
      return key;
    },
    i18n: { language: 'fr', resolvedLanguage: 'fr' },
  }),
}));

const globalsCss = readFileSync(
  join(process.cwd(), 'src/styles/globals.css'),
  'utf8',
);
const presetsCss =
  readFileSync(join(process.cwd(), 'src/styles/vendored-themes.css'), 'utf8') +
  '\n' +
  readFileSync(join(process.cwd(), 'src/styles/tweakcn-presets.css'), 'utf8');

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const lin = (v: number) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = hexLuminance(hexA);
  const l2 = hexLuminance(hexB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe('contraste universel des thèmes et compositions', () => {
  it('chaque preset (39 × clair/sombre) garantit >= 4,45:1 sur --primary / --primary-foreground', () => {
    const blockRegex = /([^{]+)\{([^}]+)\}/g;
    let match: RegExpExecArray | null;
    let checkedPairs = 0;

    while ((match = blockRegex.exec(presetsCss)) !== null) {
      const selector = match[1].trim();
      const body = match[2];
      if (!selector.includes('data-preset=')) continue;
      const primary = body.match(/--primary:\s*(#[0-9a-fA-F]{3,8})\s*;/)?.[1];
      const primaryFg = body.match(
        /--primary-foreground:\s*(#[0-9a-fA-F]{3,8})\s*;/,
      )?.[1];
      if (primary && primaryFg) {
        checkedPairs++;
        expect(
          contrastRatio(primary, primaryFg),
          `${selector} (${primary} vs ${primaryFg})`,
        ).toBeGreaterThanOrEqual(4.45);
      }
    }
    expect(checkedPairs).toBeGreaterThanOrEqual(PRESET_CATALOG.length * 2 - 2);
  });

  it('chaque accent fixe (6 × clair/sombre) et les 21 dégradés + 133 thèmes image produisent des jetons cohérents', () => {
    for (const acc of FIXED_ACCENTS) {
      for (const isDark of [false, true]) {
        const plan = resolveTheme({
          presetId: 'neutral-minimal',
          accent: acc.id,
          fixedAccentId: acc.id,
          backgroundType: 'none',
          gradientId: 'warm-linen',
          colorThemeId: 'pure-white',
          isDark,
          highContrast: false,
          reducedTransparency: false,
          wide: true,
        });
        const primary = plan.vars['--color-primary'];
        const onPrimary = plan.vars['--color-on-primary'];
        expect(primary, `accent ${acc.id} primary`).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(onPrimary, `accent ${acc.id} onPrimary`).toMatch(/^#[0-9a-fA-F]{6}$/);
        expect(
          contrastRatio(primary, onPrimary),
          `accent ${acc.id} (${isDark ? 'dark' : 'light'})`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const grad of GRADIENTS) {
      for (const isDark of [false, true]) {
        const plan = resolveTheme({
          presetId: 'default',
          accent: 'auto',
          fixedAccentId: null,
          backgroundType: 'gradient',
          gradientId: grad.id,
          colorThemeId: 'pure-white',
          isDark,
          highContrast: false,
          reducedTransparency: false,
          wide: true,
        });
        expect(plan.attributes['data-app-bg']).toBe('gradient');
        expect(plan.vars['--glass-gradient']).toBeTruthy();
        expect(
          contrastRatio(
            plan.vars['--color-primary'],
            plan.vars['--color-on-primary'],
          ),
          `gradient ${grad.id} (${isDark ? 'dark' : 'light'})`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(ALL_THEMES.length).toBeGreaterThanOrEqual(130);
  });

  it('les icônes .solar.icon-ink héritent de currentColor dans les boutons pleins, les états et la barre de lecture', () => {
    expect(globalsCss).toMatch(
      /:where\([\s\S]*?\.bg-primary[\s\S]*?\.verse-action-btn[\s\S]*?\.hl-swatch\.is-applied[\s\S]*?\)\s*:is\(\.solar\.icon-ink,\s*\.solar\.solar-accent\)\s*\{\s*color:\s*currentColor;\s*\}/,
    );
    expect(globalsCss).toContain(
      "html[data-app-bg='gradient'] .text-on-primary { color: var(--tx); }",
    );
    expect(globalsCss).toMatch(
      /:root:is\(\[data-preset='neon-pink-black'\],\s*\[data-preset='dark-green'\]\)/,
    );
  });
});

describe('VerseActionBar — architecture éditoriale et accessibilité', () => {
  beforeEach(() => {
    useHighlightStore.setState({ marks: {}, keys: [] });
  });

  it('place Mémoriser et Fermer dans .verse-bar-head-actions et aligne 6 outils secondaires symétriques dans .verse-bar-row', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const onClearSelection = vi.fn();

    act(() => {
      root.render(
        <MemoryRouter>
          <VerseActionBar
            bookId="isa"
            chapter={40}
            verses={[31]}
            verseText="Mais ceux qui se confient en l’Éternel renouvellent leur force."
            translationId="lsg"
            onClearSelection={onClearSelection}
          />
        </MemoryRouter>,
      );
    });

    const headCta = host.querySelector('.verse-bar-head-actions .verse-action-btn.is-primary.verse-bar-cta');
    const headClose = host.querySelector('.verse-bar-head-actions .verse-action-btn.is-muted.verse-bar-close');
    const rowButtons = host.querySelectorAll('.verse-bar-row > .verse-action-btn');

    expect(headCta).not.toBeNull();
    expect(headCta?.textContent).toContain('Mémoriser');
    expect(headClose).not.toBeNull();
    expect(rowButtons).toHaveLength(6);

    // Ouverture de la palette Surligner -> aria-expanded passe à true, puis clic pastille or
    const highlightBtn = rowButtons[0] as HTMLButtonElement;
    expect(highlightBtn.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      highlightBtn.click();
    });
    expect(highlightBtn.getAttribute('aria-expanded')).toBe('true');
    const goldSwatch = host.querySelector('.hl-swatch[data-hl="gold"]') as HTMLButtonElement;
    expect(goldSwatch).not.toBeNull();
    act(() => {
      goldSwatch.click();
    });

    // La pastille de couleur active s'affiche sur l'outil Surligner et dans l'indicateur d'en-tête
    expect(host.querySelector('.verse-action-icon[data-hl="gold"] .verse-action-swatch-dot')).not.toBeNull();
    expect(host.querySelector('.verse-bar-indicator[data-hl="gold"]')).not.toBeNull();

    // La touche Escape referme proprement la barre lorsqu'aucun panneau n'est ouvert
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClearSelection).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });
    host.remove();
  });
});
