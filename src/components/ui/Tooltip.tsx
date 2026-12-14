import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
} from 'react';
import { createPortal } from 'react-dom';
import { usePrefersReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';

const TOP_FLIP_THRESHOLD_PX = 48;
const VIEWPORT_PADDING_PX = 12;
const ANCHOR_GAP_PX = 8;
const DEFAULT_HOVER_DELAY_MS = 220;
const HIDE_HOVER_DELAY_MS = 250;

export interface TooltipProps {
  /** Texte de l'infobulle. Si vide, le rendu reste inerte. */
  label: string;
  /** Élément déclencheur unique (bouton, lien…). */
  children: ReactElement<Record<string, unknown>>;
  /** Délai d'apparition au survol souris (ms). Par défaut 220 ms. */
  delayMs?: number;
  /** Désactive temporairement l'infobulle (ex. popover déjà ouvert). */
  disabled?: boolean;
  /** Classe additionnelle sur la bulle portalisée. */
  className?: string;
}

interface TooltipCoords {
  x: number;
  y: number;
  placement: 'top' | 'bottom';
}

function matchesFocusVisible(el: HTMLElement): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * Infobulle en portail (`document.body`, `position: fixed`).
 *
 * Indispensable pour les barres à défilement horizontal (`overflow-x: auto`),
 * qui rognent aussi verticalement leurs enfants. S'affiche :
 *   - au survol souris uniquement (`pointerType !== 'touch'`, après `delayMs`),
 *   - immédiatement au focus clavier visible (`:focus-visible`),
 * et se masque automatiquement au défilement (`scroll`), redimensionnement ou `Escape`.
 * Bascule automatiquement sous l'ancre si `rect.top < 48px`.
 */
export function Tooltip({
  label,
  children,
  delayMs = DEFAULT_HOVER_DELAY_MS,
  disabled = false,
  className,
}: TooltipProps) {
  const tooltipId = useId();
  const reducedMotion = usePrefersReducedMotion();
  const [coords, setCoords] = useState<TooltipCoords | null>(null);
  const anchorRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerDownRef = useRef(false);

  const clearHoverTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    clearHoverTimer();
    setCoords(null);
  }, [clearHoverTimer]);

  const scheduleHide = useCallback(() => {
    clearHoverTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setCoords(null);
    }, HIDE_HOVER_DELAY_MS);
  }, [clearHoverTimer]);

  const measureAndShow = useCallback(
    (target: HTMLElement) => {
      if (!label || disabled) return;
      const rect = target.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
      const clampedX = Math.max(
        VIEWPORT_PADDING_PX + 36,
        Math.min(vw - VIEWPORT_PADDING_PX - 36, rect.left + rect.width / 2),
      );
      const placement: 'top' | 'bottom' = rect.top < TOP_FLIP_THRESHOLD_PX ? 'bottom' : 'top';
      const y = placement === 'top' ? rect.top - ANCHOR_GAP_PX : rect.bottom + ANCHOR_GAP_PX;

      anchorRef.current = target;
      setCoords({ x: clampedX, y, placement });
    },
    [label, disabled],
  );

  useEffect(() => {
    if (disabled || !label) {
      hide();
    }
  }, [disabled, label, hide]);

  useEffect(() => () => clearHoverTimer(), [clearHoverTimer]);

  const isOpen = coords !== null && !disabled && Boolean(label);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const onScrollOrResize = () => hide();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        hide();
      }
    };

    window.addEventListener('scroll', onScrollOrResize, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', onScrollOrResize, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('scroll', onScrollOrResize, { capture: true });
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, hide]);

  if (!isValidElement(children)) {
    return children;
  }

  const childProps = children.props;

  const handlePointerEnter = (event: ReactPointerEvent<HTMLElement>) => {
    if (typeof childProps.onPointerEnter === 'function') {
      (childProps.onPointerEnter as (e: ReactPointerEvent<HTMLElement>) => void)(event);
    }
    const pointerType =
      (event.nativeEvent as { pointerType?: string } | undefined)?.pointerType ?? event.pointerType;
    if (disabled || !label || pointerType === 'touch') return;
    pointerDownRef.current = false;
    const target = event.currentTarget;
    clearHoverTimer();
    if (delayMs <= 0) {
      measureAndShow(target);
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      measureAndShow(target);
    }, delayMs);
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLElement>) => {
    if (typeof childProps.onPointerLeave === 'function') {
      (childProps.onPointerLeave as (e: ReactPointerEvent<HTMLElement>) => void)(event);
    }
    pointerDownRef.current = false;
    scheduleHide();
  };

  const handleTooltipPointerEnter = () => {
    clearHoverTimer();
  };

  const handleTooltipPointerLeave = () => {
    scheduleHide();
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (typeof childProps.onPointerDown === 'function') {
      (childProps.onPointerDown as (e: ReactPointerEvent<HTMLElement>) => void)(event);
    }
    pointerDownRef.current = true;
    hide();
  };

  const handleFocus = (event: FocusEvent<HTMLElement>) => {
    if (typeof childProps.onFocus === 'function') {
      (childProps.onFocus as (e: FocusEvent<HTMLElement>) => void)(event);
    }
    if (disabled || !label || pointerDownRef.current) return;
    if (matchesFocusVisible(event.currentTarget)) {
      clearHoverTimer();
      measureAndShow(event.currentTarget);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    if (typeof childProps.onBlur === 'function') {
      (childProps.onBlur as (e: FocusEvent<HTMLElement>) => void)(event);
    }
    pointerDownRef.current = false;
    hide();
  };

  const existingDescribedBy =
    typeof childProps['aria-describedby'] === 'string' ? childProps['aria-describedby'] : undefined;
  const mergedDescribedBy = isOpen
    ? existingDescribedBy
      ? `${existingDescribedBy} ${tooltipId}`
      : tooltipId
    : existingDescribedBy;

  const trigger = cloneElement(children, {
    onPointerEnter: handlePointerEnter,
    onPointerLeave: handlePointerLeave,
    onPointerDown: handlePointerDown,
    onFocus: handleFocus,
    onBlur: handleBlur,
    'aria-describedby': mergedDescribedBy,
  });

  return (
    <>
      {trigger}
      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            data-placement={coords.placement}
            data-reduced-motion={reducedMotion ? 'true' : undefined}
            className={cn('vf-tooltip', className)}
            onPointerEnter={handleTooltipPointerEnter}
            onPointerLeave={handleTooltipPointerLeave}
            style={{
              left: `${coords.x}px`,
              top: `${coords.y}px`,
            }}
          >
            {label}
          </div>,
          document.body,
        )}
    </>
  );
}
