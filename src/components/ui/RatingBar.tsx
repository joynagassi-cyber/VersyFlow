import * as React from 'react';
import { cn } from '@/lib/utils';

export interface RatingOption {
  value: number | string;
  label: string;
  hint?: string;
  recommended?: boolean;
  recommendedBadge?: string;
  className?: string;
}

interface RatingBarProps {
  options: RatingOption[];
  onSelect: (value: number | string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Generic rating row (used for the FSRS 4-button scale:
 * Again / Hard / Good / Easy). `aria-label` preserves exact accessible button
 * names (`label`) while displaying live FSRS interval hints (`hint`) and an
 * optional non-mechanical pedagogical highlight (`recommended`).
 */
export const RatingBar = React.memo(function RatingBar({
  options,
  onSelect,
  disabled,
  className,
}: RatingBarProps) {
  return (
    <div className={cn('grid grid-cols-4 gap-2', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-label={o.label}
          data-recommended={o.recommended ? 'true' : undefined}
          disabled={disabled}
          onClick={() => onSelect(o.value)}
          className={cn(
            'relative flex min-h-12 flex-col items-center justify-center rounded-2xl px-1.5 py-2.5 text-xs font-semibold transition active:scale-[0.97] disabled:opacity-40',
            o.recommended && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
            o.className,
          )}
        >
          <span>{o.label}</span>
          {o.hint && (
            <span aria-hidden="true" className="mt-0.5 text-xs font-normal opacity-80 tabular-nums">
              {o.hint}
            </span>
          )}
        </button>
      ))}
    </div>
  );
});
