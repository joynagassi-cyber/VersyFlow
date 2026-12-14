import * as React from 'react';
import { cn } from '@/lib/utils';

interface ProgressRingProps {
  value: number; // 0..100
  size?: number;
  stroke?: number;
  label?: React.ReactNode;
  /**
   * Nom annoncé du chiffre affiché (« participation du jour », « niveau »…).
   * Sans lui, l'anneau reste purement décoratif : un pourcentage peint n'est
   * pas une information accessible.
   */
  ariaLabel?: string;
  trackClass?: string;
  fillClass?: string;
  className?: string;
}

/** Circular progress ring used on dashboards & home stats. */
export const ProgressRing = React.memo(function ProgressRing({
  value,
  size = 72,
  stroke = 8,
  label,
  ariaLabel,
  trackClass = 'stroke-border',
  fillClass = 'stroke-primary',
  className,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <>
      {ariaLabel ? (
        <progress className="sr-only" aria-label={ariaLabel} value={clamped} max={100}>
          {Math.round(clamped)}%
        </progress>
      ) : null}
      <div
        className={cn('relative inline-flex items-center justify-center', className)}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg
          width={size}
          height={size}
          className="-rotate-90 progress-ring-svg"
          aria-hidden="true"
          focusable="false"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            fill="none"
            className={cn(trackClass, 'progress-ring-track')}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className={cn(fillClass, 'progress-ring-value')}
            style={{
              transition: 'stroke-dashoffset var(--motion-slow, 320ms) var(--ease-standard, ease)',
            }}
          />
        </svg>
        {/* Le chiffre reste lisible sur les 39 presets : il hérite de l'encre de
            son conteneur plutôt que d'un gris figé. */}
        {label != null && (
          <span className="absolute text-sm font-semibold tabular-nums">{label}</span>
        )}
      </div>
    </>
  );
});
