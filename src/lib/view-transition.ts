/**
 * View Transitions du même document (Dossier Premium §5.3 / D8).
 *
 * Règles :
 *  - Appel direct à `document.startViewTransition` quand supporté (Baseline oct. 2025) ;
 *  - Repli immédiat / fondu CSS sur les WebViews anciennes (iOS <= 17.7, Android WebView ancienne) ;
 *  - Respecte le niveau de mouvement (`data-motion="reduced" | "none"` et `prefers-reduced-motion`) ;
 *  - Réservé aux changements de mode (verset persistant) et de page, durée <= 400 ms.
 */
import { flushSync } from 'react-dom';

type DocumentWithViewTransition = Document & {
  startViewTransition?: (callback: () => void | Promise<void>) => {
    finished: Promise<void>;
    ready: Promise<void>;
    skipTransition: () => void;
  };
};

export function isFullMotionAllowed(): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  const level = document.documentElement.dataset.motion;
  if (level === 'reduced' || level === 'none') return false;
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  return true;
}

export function runViewTransition(
  update: () => void,
  options?: { maxDurationMs?: number },
): void {
  if (typeof document === 'undefined') {
    update();
    return;
  }
  const doc = document as DocumentWithViewTransition;
  if (typeof doc.startViewTransition !== 'function' || !isFullMotionAllowed()) {
    update();
    return;
  }

  try {
    const transition = doc.startViewTransition(() => {
      flushSync(() => {
        update();
      });
    });
    const maxMs = Math.min(options?.maxDurationMs ?? 380, 400);
    const guard = window.setTimeout(() => {
      try {
        transition.skipTransition();
      } catch {
        /* Déjà terminée */
      }
    }, maxMs);
    transition.finished
      .catch(() => undefined)
      .finally(() => window.clearTimeout(guard));
  } catch {
    update();
  }
}
