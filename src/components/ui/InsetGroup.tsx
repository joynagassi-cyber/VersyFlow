import type { ComponentPropsWithoutRef } from 'react';
import { cn } from '@/lib/utils';

/** Structural surface only: colours/materials belong to theme tokens.
 * `group` separates adjacent rows; `panel` is the single desktop canvas.
 * Neither variant supplies scrolling or wraps editorial Bible text. */
export function InsetGroup({
  variant = 'group',
  className,
  ...props
}: ComponentPropsWithoutRef<'div'> & { variant?: 'group' | 'panel' }) {
  return (
    <div
      {...props}
      className={cn('inset-surface', `inset-surface--${variant}`, className)}
    />
  );
}
