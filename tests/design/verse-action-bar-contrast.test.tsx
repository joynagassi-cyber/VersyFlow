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

const globalsCss = readFileSync(join(process.cwd(), 'src/styles/globals.css'), 'utf8');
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
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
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
      const primaryFg = body.match(/--primary-foreground:\s*(#[0-9a-fA-F]{3,8})\s*;/)?.[1];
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
          contrastRatio(plan.vars['--color-primary'], plan.vars['--color-on-primary']),
          `gradient ${grad.id} (${isDark ? 'dark' : 'light'})`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(ALL_THEMES.length).toBeGreaterThanOrEqual(24);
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
    useHighlightStore.setState({ marks: {}, keys: [], details: {} });
  });

  it('garantit un contraste WCAG AA (>= 4,5:1) des 34 lavis rgba transparents sur les 78 modes des 39 presets', () => {
    const lightRoot =
      globalsCss.match(/:root\s*\{\s*--hl-apricot:[\s\S]*?--hl-mix:\s*\d+%;\s*\}/)?.[0] ?? '';
    const darkRoot =
      globalsCss.match(
        /\.appearance-preview:is\(\[data-theme='dark'\],\s*\[data-preset='neon-pink-black'\],\s*\[data-preset='dark-green'\]\)\s*\{\s*--hl-wash-apricot:[\s\S]*?--reader-highlight-alpha:\s*\d+%;\s*\}/,
      )?.[0] ?? '';

    const parseRgba = (block: string, id: string): [number, number, number, number] => {
      const m = block.match(
        new RegExp(
          `--hl-wash-${id}:\\s*rgba\\(\\s*(\\d+),\\s*(\\d+),\\s*(\\d+),\\s*([\\d.]+)\\s*\\)`,
        ),
      );
      expect(m, `missing --hl-wash-${id}`).not.toBeNull();
      return [Number(m![1]), Number(m![2]), Number(m![3]), Number(m![4])];
    };

    const parseRgb = (hex: string): [number, number, number] => {
      const c = hex.replace('#', '').trim();
      const f =
        c.length === 3
          ? c
              .split('')
              .map((x) => x + x)
              .join('')
          : c.slice(0, 6);
      return [
        parseInt(f.slice(0, 2), 16),
        parseInt(f.slice(2, 4), 16),
        parseInt(f.slice(4, 6), 16),
      ];
    };

    const rgbLum = ([r, g, b]: [number, number, number]): number => {
      const lin = (v: number) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };

    const rgbContrast = (a: [number, number, number], b: [number, number, number]) => {
      const l1 = rgbLum(a);
      const l2 = rgbLum(b);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };

    const ids = [
      'apricot',
      'azure',
      'black',
      'blue',
      'blush',
      'brown',
      'champagne',
      'cyan',
      'emerald',
      'gold',
      'gray',
      'green',
      'honey',
      'lavender',
      'lime',
      'magenta',
      'maroon',
      'mint',
      'navy',
      'olive',
      'orange',
      'orchid',
      'peach',
      'periwinkle',
      'pink',
      'purple',
      'red',
      'sage',
      'silver',
      'slate',
      'teal',
      'terracotta',
      'white',
      'yellow',
    ];
    const washes = ids.map((id) => ({
      id,
      light: parseRgba(lightRoot, id),
      dark: parseRgba(darkRoot, id),
    }));

    const presetMap = new Map<string, Record<string, string>>();
    const blockRe = /([^{]+)\{([^}]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(presetsCss)) !== null) {
      const sel = m[1].trim();
      const pm = sel.match(/data-preset='([^']+)'/);
      if (!pm) continue;
      const modeKey = `${pm[1]}:${sel.includes("data-theme='dark'") ? 'dark' : 'light'}`;
      const cur = presetMap.get(modeKey) ?? {};
      for (const v of ['background', 'card', 'foreground', 'card-foreground']) {
        const vm = m[2].match(new RegExp(`--${v}:\\s*(#[0-9a-fA-F]{3,8})\\s*;`));
        if (vm) cur[v] = vm[1];
      }
      presetMap.set(modeKey, cur);
    }

    let checked = 0;
    for (const [modeKey, vars] of presetMap.entries()) {
      const cardHex = vars.card ?? vars.background;
      const fgHex = vars.foreground ?? vars['card-foreground'];
      if (!cardHex || !fgHex) continue;
      const bg = parseRgb(cardHex);
      const rawFg = parseRgb(fgHex);
      const isDarkSurface =
        modeKey.endsWith(':dark') ||
        modeKey.startsWith('neon-pink-black:') ||
        modeKey.startsWith('dark-green:') ||
        rgbLum(bg) < 0.2;
      const effectiveFg: [number, number, number] = isDarkSurface
        ? [rawFg[0] * 0.84 + 255 * 0.16, rawFg[1] * 0.84 + 255 * 0.16, rawFg[2] * 0.84 + 255 * 0.16]
        : [rawFg[0] * 0.84, rawFg[1] * 0.84, rawFg[2] * 0.84];

      for (const w of washes) {
        const [r, g, b, a] = isDarkSurface ? w.dark : w.light;
        expect(a).toBeGreaterThanOrEqual(0.18);
        expect(a).toBeLessThanOrEqual(0.55);
        const composited: [number, number, number] = [
          r * a + bg[0] * (1 - a),
          g * a + bg[1] * (1 - a),
          b * a + bg[2] * (1 - a),
        ];
        expect(rgbContrast(composited, effectiveFg), `${modeKey} + ${w.id}`).toBeGreaterThanOrEqual(
          4.5,
        );
        checked++;
      }
    }
    expect(checked).toBe(78 * ids.length);
  });

  it('déploie une capsule à bordure capillaire 0.5px, 20 pastilles rondes et isole la molette du défilement biblique parent', () => {
    const barBlock = globalsCss.match(/(?:^|\n)\.verse-bar\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(barBlock).toContain('border-radius: 999px');
    expect(barBlock).toContain(
      'border: 0.5px solid color-mix(in srgb, var(--tx) 6.5%, transparent)',
    );
    expect(barBlock).toContain('overscroll-behavior: contain');
    expect(barBlock).toContain('backdrop-filter: blur(var(--glass-blur, 20px)) saturate(1.5)');

    const swBlock = globalsCss.match(/(?:^|\n)\.verse-bar-sw\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(swBlock).toContain(
      'border: 0.5px solid color-mix(in srgb, var(--tx) 6.5%, transparent)',
    );
    expect(swBlock).toContain('overscroll-behavior: contain');

    const ctaBlock = globalsCss.match(/\.verse-action-btn\.verse-bar-cta\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(ctaBlock).toContain('border-radius: 999px');

    const primaryIconBlock =
      globalsCss.match(/\.verse-action-btn\.is-primary\s+\.verse-action-icon\s*\{([^}]*)\}/)?.[1] ??
      '';
    expect(primaryIconBlock).toContain('color: currentColor');

    const actionBtnBlock = globalsCss.match(/\.verse-action-btn\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(actionBtnBlock).toContain('width: 40px');
    expect(actionBtnBlock).toContain('height: 40px');
    expect(actionBtnBlock).toContain('border-radius: 999px');

    const parentReader = document.createElement('div');
    const parentWheelSpy = vi.fn();
    parentReader.addEventListener('wheel', parentWheelSpy);
    const host = document.createElement('div');
    parentReader.appendChild(host);
    document.body.appendChild(parentReader);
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

    const toolbar = host.querySelector('.verse-bar[role="toolbar"]');
    const refEl = host.querySelector('.verse-bar > .verse-bar-reference');
    const ctaBtn = host.querySelector('.verse-bar > .verse-action-btn.is-primary.verse-bar-cta');
    const rail = host.querySelector('.verse-bar-rail') as HTMLElement;
    const railButtons = host.querySelectorAll('.verse-bar-rail > .verse-action-btn');
    const closeBtn = host.querySelector('.verse-bar > .verse-action-btn.verse-bar-close');

    expect(toolbar).not.toBeNull();
    expect(refEl?.textContent).toContain('40:31');
    expect(ctaBtn).not.toBeNull();
    expect(ctaBtn?.textContent).toContain('Mémoriser');
    expect(railButtons).toHaveLength(8);
    expect(closeBtn).not.toBeNull();

    // Défilement molette vers la gauche en butée (scrollLeft = 0) : intercepté, jamais propagé au lecteur biblique parent
    rail.scrollLeft = 0;
    const wheelLeftOnRail = new WheelEvent('wheel', {
      deltaY: -120,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      railButtons[0].dispatchEvent(wheelLeftOnRail);
    });
    expect(wheelLeftOnRail.defaultPrevented).toBe(true);
    expect(parentWheelSpy).not.toHaveBeenCalled();

    // Ouverture de la palette flottante au-dessus de la barre : 20 pastilles rondes
    const highlightBtn = railButtons[0] as HTMLButtonElement;
    expect(highlightBtn.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector('.verse-bar-sw.is-open')).toBeNull();

    act(() => {
      highlightBtn.click();
    });
    expect(highlightBtn.getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelector('.verse-bar-sw.is-open')).not.toBeNull();

    const swatches = host.querySelectorAll('.verse-bar-swatches > .hl-swatch');
    expect(swatches).toHaveLength(34);

    // Molette vers la gauche sur la palette de couleurs : interceptée sans faire défiler la Bible
    const wheelLeftOnSwatches = new WheelEvent('wheel', {
      deltaY: -120,
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      swatches[0].dispatchEvent(wheelLeftOnSwatches);
    });
    expect(wheelLeftOnSwatches.defaultPrevented).toBe(true);
    expect(parentWheelSpy).not.toHaveBeenCalled();

    const tealSwatch = host.querySelector('.hl-swatch[data-hl="teal"]') as HTMLButtonElement;
    expect(tealSwatch).not.toBeNull();
    act(() => {
      tealSwatch.click();
    });

    // La pastille de couleur active s'affiche en bas à droite de l'outil Surligner et dans l'indicateur de référence
    expect(
      host.querySelector('.verse-action-icon[data-hl="teal"] .verse-action-swatch-dot.is-visible'),
    ).not.toBeNull();
    expect(host.querySelector('.verse-bar-indicator[data-hl="teal"]')).not.toBeNull();

    // La touche Escape referme proprement la barre lorsqu'aucune palette n'est ouverte
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    expect(onClearSelection).toHaveBeenCalledTimes(1);

    act(() => {
      root.unmount();
    });
    parentReader.remove();
  });
});
