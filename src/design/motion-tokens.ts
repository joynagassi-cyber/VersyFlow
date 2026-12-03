/**
 * Horloge et jetons de mouvement (Dossier Premium §5.1, D7, D8, D11 & Annexe A).
 *
 *  - `PAGE_MOTION` : horloge commune de route / squelette (apparition différée à
 *    200 ms selon D11, présence minimale 400 ms, transition <= 400 ms selon D8).
 *  - `PREMIUM_SPRINGS` : les 4 ressorts / courbes du dossier (tap, standard,
 *    panel, reveal) et le facteur de sortie (65 % de la durée d'entrée).
 */
export const PAGE_MOTION = {
  durationMs: 400,
  duration: 0.4,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  /** D11 : aucun squelette affiché sous 200 ms (lecture locale instantanée). */
  revealDelayMs: 200,
  /** D11 : durée minimale d'affichage une fois le squelette apparu. */
  minimumVisibleMs: 400,
  assemblyStepMs: 40,
} as const;

export const PREMIUM_SPRINGS = {
  tap: {
    mass: 1,
    stiffness: 700,
    damping: 53,
    zeta: 1.0,
    durationMs: 221,
    cssVarDuration: 'var(--dur-tap, 221ms)',
    cssVarEase: 'var(--ease-tap)',
  },
  standard: {
    mass: 1,
    stiffness: 300,
    damping: 26,
    zeta: 0.75,
    durationMs: 331,
    cssVarDuration: 'var(--dur-standard, 331ms)',
    cssVarEase: 'var(--ease-standard-spring, var(--ease-standard))',
  },
  panel: {
    mass: 1,
    stiffness: 180,
    damping: 24,
    zeta: 0.9,
    durationMs: 346,
    cssVarDuration: 'var(--dur-panel, 346ms)',
    cssVarEase: 'var(--ease-panel)',
  },
  reveal: {
    durationMs: 480,
    ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
    cssVarDuration: 'var(--dur-reveal, 480ms)',
    cssVarEase: 'var(--ease-reveal)',
  },
  exitFactor: 0.65,
} as const;
