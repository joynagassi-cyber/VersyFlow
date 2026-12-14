import { forwardRef } from 'react';
import IconBase from '@solar-icons/react/lib/IconBase';
import type { IconProps } from '@solar-icons/react/lib/types';

/** Chisel-tip marker, distinct from the note pencil. Solar 2.3 has no highlighter export. */
export const HighlighterIcon = forwardRef<SVGSVGElement, Omit<IconProps, 'ref'>>(
  function HighlighterIcon(props, ref) {
    return (
      <IconBase {...props} ref={ref} iconName="highlighter-linear">
        <path
          d="m9 11 7-7a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3l-7 7-4-4Z"
          stroke="currentColor"
          strokeLinejoin="round"
        />
        <path
          d="m9 11-3 3 4 4 3-3M6 14l-3 5h5l2-1M3 22h12"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </IconBase>
    );
  },
);
