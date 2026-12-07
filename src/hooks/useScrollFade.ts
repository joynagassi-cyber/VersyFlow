import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';

export interface ScrollFadeVars extends CSSProperties {
  '--ml': string;
  '--mr': string;
}

export interface ScrollMetrics {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}

const EDGE_EPSILON_PX = 1;

/**
 * Calcule purement les largeurs de fondu gauche (`--ml`) et droite (`--mr`)
 * à partir des métriques de défilement horizontales d'un conteneur.
 */
export function computeScrollFade(
  metrics: ScrollMetrics,
  fadePx: number = 24,
): { ml: string; mr: string } {
  const maxScroll = Math.max(0, metrics.scrollWidth - metrics.clientWidth);
  if (maxScroll <= EDGE_EPSILON_PX) {
    return { ml: '0px', mr: '0px' };
  }
  const hasLeft = metrics.scrollLeft > EDGE_EPSILON_PX;
  const hasRight = maxScroll - metrics.scrollLeft > EDGE_EPSILON_PX;
  const size = `${fadePx}px`;
  return {
    ml: hasLeft ? size : '0px',
    mr: hasRight ? size : '0px',
  };
}

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Hook `useScrollFade(ref)` — maintient les variables CSS `--ml` et `--mr`
 * (`24px` par défaut si du contenu déborde à gauche / à droite, sinon `0px`)
 * pour piloter un `mask-image: linear-gradient(90deg, transparent 0, #000 var(--ml), #000 calc(100% - var(--mr)), transparent 100%)`.
 *
 * Mis à jour au montage (après layout), au `scroll`, au `resize` fenêtre,
 * via `ResizeObserver` et lorsque les enfants du conteneur changent.
 */
export function useScrollFade(
  ref: RefObject<HTMLElement | null>,
  fadePx: number = 24,
): ScrollFadeVars {
  const [fade, setFade] = useState<{ ml: string; mr: string }>({
    ml: '0px',
    mr: '0px',
  });

  const sync = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const next = computeScrollFade(
      {
        scrollLeft: el.scrollLeft,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
      },
      fadePx,
    );
    el.style.setProperty('--ml', next.ml);
    el.style.setProperty('--mr', next.mr);
    setFade((prev) =>
      prev.ml === next.ml && prev.mr === next.mr ? prev : next,
    );
  }, [ref, fadePx]);

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    sync();

    let rafId = 0;
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => sync());
    }

    const onScroll = () => sync();
    const onWindowResize = () => sync();

    el.addEventListener('scroll', onScroll, { passive: true });
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', onWindowResize, { passive: true });
    }

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => sync())
        : null;
    ro?.observe(el);

    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => sync())
        : null;
    mo?.observe(el, { childList: true, subtree: false });

    return () => {
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      el.removeEventListener('scroll', onScroll);
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onWindowResize);
      }
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [ref, sync]);

  return {
    '--ml': fade.ml,
    '--mr': fade.mr,
  };
}
