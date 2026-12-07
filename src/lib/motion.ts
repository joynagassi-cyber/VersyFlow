import { useEffect, useState } from 'react';
import { useAppearanceStore } from '@/store/appearance-store';
import { cn } from '@/lib/utils';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function systemPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Indique si les animations doivent être désactivées ou réduites :
 * respecte à la fois la préférence système `prefers-reduced-motion: reduce`
 * et le réglage utilisateur / garde-fou de fluidité de VersyFlow (`appearance-store` / `data-motion`).
 */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement?.dataset?.motion;
    if (attr === 'reduced' || attr === 'none') return true;
    if (attr === 'full') return false;
  }

  const { motionLevel, sessionMotionDegraded } = useAppearanceStore.getState();
  if (sessionMotionDegraded || motionLevel === 'reduced' || motionLevel === 'none') {
    return true;
  }
  if (motionLevel === 'full') {
    return false;
  }
  return systemPrefersReducedMotion();
}

/**
 * Version réactive de `prefersReducedMotion()` pour les composants React :
 * se ré-abonne à `window.matchMedia('(prefers-reduced-motion: reduce)')`
 * ainsi qu'au store d'apparence.
 */
export function usePrefersReducedMotion(): boolean {
  const motionLevel = useAppearanceStore((s) => s.motionLevel);
  const sessionMotionDegraded = useAppearanceStore((s) => s.sessionMotionDegraded);
  const [osReduced, setOsReduced] = useState<boolean>(() => systemPrefersReducedMotion());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(REDUCED_MOTION_QUERY);
    setOsReduced(mql.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setOsReduced(event.matches);
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, []);

  if (sessionMotionDegraded || motionLevel === 'reduced' || motionLevel === 'none') {
    return true;
  }
  if (motionLevel === 'full') {
    return false;
  }
  return osReduced;
}

/**
 * Classe utilitaire d'anneau de focus clavier visible :
 * anneau 2px couleur d'accent avec décalage (`outline-offset`) de 2px.
 */
export const FOCUS_RING_CLASS = 'vf-focus-ring';

/**
 * Combine la classe d'anneau de focus visible (`2px` accent, `offset: 2px`)
 * avec les classes existantes d'un contrôle interactif.
 */
export function withFocusRing(...classes: Array<string | false | null | undefined>): string {
  return cn(FOCUS_RING_CLASS, ...classes);
}
