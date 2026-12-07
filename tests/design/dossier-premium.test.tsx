import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  APPEARANCE_READING_FONTS,
  POETIC_BOOK_IDS,
  READING_SIZE_STEPS,
  applyReadingVars,
  findNearestSizeStep,
  resolveVerseLayout,
} from '@/theme/theme-fonts';
import { PAGE_MOTION, PREMIUM_SPRINGS } from '@/design/motion-tokens';
import {
  formatFrenchTypography,
  formatScriptureReference,
} from '@/lib/french-typography';
import { runViewTransition } from '@/lib/view-transition';
import { triggerHaptic } from '@/lib/haptics';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/Sheet';
import { ModeSwitcher } from '@/components/memorization/ModeSwitcher';
import { useAppearanceStore } from '@/store/appearance-store';

afterEach(() => {
  cleanup();
  useAppearanceStore.getState().resetToDefaults();
});

describe('Dossier « Premium » v0.8 — Contrats D1 à D15', () => {
  it('D1 & §4.7 : 5 personnalités nommées avec repli Noto Serif pour les diacritiques africains (sans Playfair Display)', () => {
    expect(APPEARANCE_READING_FONTS).toHaveLength(5);
    expect(APPEARANCE_READING_FONTS.map((f) => f.personality)).toEqual([
      'Lecture',
      'Classique',
      'Raffiné',
      'Littéraire',
      'Lisible',
    ]);
    for (const font of APPEARANCE_READING_FONTS) {
      expect(font.family).toContain('Noto Serif');
      expect(font.subtitle?.length).toBeGreaterThan(10);
    }
    expect(
      APPEARANCE_READING_FONTS.some((f) => f.id === 'playfair-display'),
    ).toBe(false);
  });

  it('D2 & D5 : unifie --font-serif sur la voix de lecture, exprime la taille en rem, la largeur en ch, et plafonne opsz en très grand corps', () => {
    applyReadingVars({
      family: "'Literata Variable', 'Noto Serif', Georgia, serif",
      size: 24,
      lineHeight: 1.75,
      letterSpacing: 0.01,
      lineLength: 62,
    });
    const root = document.documentElement.style;
    expect(root.getPropertyValue('--font-serif')).toContain('Literata Variable');
    expect(root.getPropertyValue('--reading-font-size')).toBe('1.5rem');
    expect(root.getPropertyValue('--reading-line-length')).toBe('62ch');
    // Plafond basse vision (§4.2) : 24 px utilise opsz 20 (inférieur à Ample = 21)
    expect(READING_SIZE_STEPS).toHaveLength(5);
    expect(findNearestSizeStep(24).opsz).toBeLessThanOrEqual(20);

    const appearanceTsx = readFileSync(
      resolve(process.cwd(), 'app/settings/appearance.tsx'),
      'utf8',
    );
    // D2 : suppression du sélecteur séparé « Police de l'interface »
    expect(appearanceTsx).not.toContain('setUiFontId(');
  });

  it('D3 & D4 : mode Automatique (poétiques en blocs, narratifs en paragraphes) et Chapitre par chapitre par défaut', () => {
    expect(useAppearanceStore.getState().bibleVerseLayout).toBe('auto');
    expect(useAppearanceStore.getState().bibleContinuous).toBe(false);
    for (const poetic of ['psa', 'pro', 'job', 'ecc', 'sng', 'lam']) {
      expect(POETIC_BOOK_IDS.has(poetic)).toBe(true);
      expect(resolveVerseLayout('auto', poetic)).toBe('blocks');
    }
    for (const narrative of ['gen', 'mat', 'jhn', 'rom', 'act']) {
      expect(resolveVerseLayout('auto', narrative)).toBe('flow');
    }
    expect(resolveVerseLayout('blocks', 'jhn')).toBe('blocks');
    expect(resolveVerseLayout('flow', 'psa')).toBe('flow');
  });

  it('D6, D7, D10 & D11 : jetons Annexe A, alignement à gauche sans césure, niveaux de mouvement et délai de squelette 200 ms', () => {
    expect(PAGE_MOTION.revealDelayMs).toBe(200);
    expect(PREMIUM_SPRINGS.tap.durationMs).toBe(221);
    expect(PREMIUM_SPRINGS.standard.durationMs).toBe(331);
    expect(PREMIUM_SPRINGS.panel.durationMs).toBe(346);
    expect(PREMIUM_SPRINGS.exitFactor).toBe(0.65);

    const css = readFileSync(
      resolve(process.cwd(), 'src/styles/globals.css'),
      'utf8',
    );
    expect(css).toContain('--dur-tap: 221ms;');
    expect(css).toContain('--dur-standard: 331ms;');
    expect(css).toContain('--dur-panel: 346ms;');
    expect(css).toContain('cubic-bezier(0.2, 0, 0, 1)');
    expect(css).toContain('text-align: start;');
    expect(css).toContain('hyphens: none;');
    expect(css).toContain('font-synthesis: none;');
    expect(css).toContain("html[data-motion='reduced']");
    expect(css).toContain("html[data-motion='none']");
    expect(css).toContain('1.6s var(--ease-standard) 0.7s infinite');

    // D10 : bascule de session à sens unique mais réversible par choix explicite
    const s = useAppearanceStore.getState();
    s.degradeMotionForSession();
    expect(useAppearanceStore.getState().sessionMotionDegraded).toBe(true);
    s.setMotionLevel('full');
    expect(useAppearanceStore.getState().sessionMotionDegraded).toBe(false);
  });

  it('D8 : ViewTransition avec repli sûr et ModeSwitcher accessible (raccourcis 1–5, masquage clavier mobile)', () => {
    let executed = false;
    runViewTransition(() => {
      executed = true;
    });
    expect(executed).toBe(true);

    const onChange = vi.fn();
    const { container } = render(
      <ModeSwitcher active="reveal" onChange={onChange} recommendedNext="mask" />,
    );
    const buttons = container.querySelectorAll('button[aria-keyshortcuts]');
    expect(buttons).toHaveLength(5);
    expect(
      Array.from(buttons).map((b) => b.getAttribute('aria-keyshortcuts')),
    ).toEqual(['1', '2', '3', '4', '5']);
    fireEvent.click(buttons[1]);
    expect(onChange).toHaveBeenCalledWith('mask');
  });

  it('D9 : vaul est épinglé en version exacte (sans ^) et enveloppé par Sheet', () => {
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'),
    );
    expect(pkg.dependencies.vaul).toBe('1.1.2');

    const { baseElement } = render(
      <Sheet open onOpenChange={() => undefined}>
        <SheetContent aria-describedby={undefined}>
          <SheetTitle>Réglages rapides</SheetTitle>
          <p>Contenu du tiroir</p>
        </SheetContent>
      </Sheet>,
    );
    expect(baseElement.textContent).toContain('Réglages rapides');
  });

  it('D12 : module haptique sémantique respecte le réglage utilisateur hapticsEnabled', async () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: vibrate,
    });
    useAppearanceStore.getState().setHapticsEnabled(false);
    await act(async () => {
      await triggerHaptic('success');
    });
    expect(vibrate).not.toHaveBeenCalled();

    useAppearanceStore.getState().setHapticsEnabled(true);
    await act(async () => {
      await triggerHaptic('success');
    });
    expect(vibrate).toHaveBeenCalledWith([10, 36, 14]);
  });

  it('D13 & D14 : typographie française Imprimerie nationale, références insécables et zéro majuscule criée', () => {
    const formatted = formatFrenchTypography(
      "L'Éternel est mon berger : que craindrais-je ? « Paix ; grâce ! »...",
    );
    expect(formatted).toContain('’');
    expect(formatted).toContain('\u00A0:');
    expect(formatted).toContain('\u202F?');
    expect(formatted).toContain('\u202F;');
    expect(formatted).toContain('\u202F!');
    expect(formatted).toContain('«\u00A0Paix');
    expect(formatted).toContain('!\u00A0»');
    expect(formatted).toContain('…');

    // Les heures (09:00) et URL ne sont jamais altérées
    expect(formatFrenchTypography('Rappel à 09:00 sur https://versyflow.app')).toContain('09:00');
    expect(formatFrenchTypography('Rappel à 09:00 sur https://versyflow.app')).toContain('https://versyflow.app');

    expect(formatScriptureReference('Psaume 23:1')).toBe('Psaume\u00A023:1');
    expect(formatScriptureReference('1 Jean 4:8')).toBe('1\u00A0Jean\u00A04:8');

    const modeWrite = readFileSync(
      resolve(process.cwd(), 'src/components/memorization/ModeWrite.tsx'),
      'utf8',
    );
    expect(modeWrite).not.toContain('LA RÉFÉRENCE, DE MÉMOIRE');
    expect(modeWrite).toContain('La référence, de mémoire');
  });
});
