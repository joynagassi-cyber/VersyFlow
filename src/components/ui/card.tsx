import * as React from 'react';
import { cn } from '@/lib/utils';

type CardVariant = 'surface' | 'hero' | 'tint';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
}

const variantClasses: Record<CardVariant, string> = {
  surface: 'bg-surface text-text-primary border-b border-border',
  hero: 'bg-primary text-on-primary',
  tint: 'bg-surface-tint text-text-primary',
};

/** Reusable surface container. `hero` preserves action contrast; ordinary surfaces remain flat. */
export function Card({ variant = 'surface', className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-sm p-5 shadow-none',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}

export type { CardVariant };
