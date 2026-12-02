/**
 * Garde-fou de fluidité à sens unique (Dossier Premium §5.2 / §10 / D10).
 *
 * Si le niveau de mouvement effectif est `full` et que l'appareil subit une
 * rafale soutenue d'images lentes (> 55 ms / < 18 fps sur au moins 8 intervalles
 * dans une fenêtre glissante de 24 images, hors onglet masqué), l'application
 * bascule vers `reduced` pour la session en cours — jamais de retour automatique
 * vers `full` (hystérésis à sens unique), mais réversible à tout moment dans les
 * Réglages.
 */
import { useEffect } from 'react';
import { useAppearanceStore } from '@/store/appearance-store';

const WINDOW_FRAMES = 24;
const SLOW_FRAME_THRESHOLD_MS = 55;
const MAX_TAB_SWITCH_GAP_MS = 250;
const DEGRADE_SLOW_COUNT = 8;

export function useMotionGuard(): void {
  const motionLevel = useAppearanceStore((s) => s.motionLevel);
  const sessionMotionDegraded = useAppearanceStore((s) => s.sessionMotionDegraded);
  const degradeMotionForSession = useAppearanceStore((s) => s.degradeMotionForSession);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof requestAnimationFrame !== 'function') return;
    if (sessionMotionDegraded || motionLevel === 'reduced' || motionLevel === 'none') return;
    if (
      motionLevel === 'system' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    let rafId = 0;
    let activeUntil = 0;
    let lastTs = 0;
    const deltas: number[] = [];

    const tick = (now: number) => {
      if (document.visibilityState === 'visible' && lastTs > 0) {
        const dt = now - lastTs;
        // Ignore pauses caused by background tabs or idle main-thread sleep
        if (dt > 0 && dt < MAX_TAB_SWITCH_GAP_MS) {
          deltas.push(dt);
          if (deltas.length > WINDOW_FRAMES) deltas.shift();
          if (deltas.length === WINDOW_FRAMES) {
            const slowCount = deltas.filter((d) => d > SLOW_FRAME_THRESHOLD_MS).length;
            if (slowCount >= DEGRADE_SLOW_COUNT) {
              degradeMotionForSession();
              rafId = 0;
              return;
            }
          }
        }
      }
      lastTs = now;
      if (now < activeUntil) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
        lastTs = 0;
      }
    };

    const armProbe = () => {
      activeUntil = performance.now() + 900;
      if (!rafId) {
        lastTs = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('pointerdown', armProbe, { passive: true });
    window.addEventListener('keydown', armProbe, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', armProbe);
      window.removeEventListener('keydown', armProbe);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [motionLevel, sessionMotionDegraded, degradeMotionForSession]);
}
