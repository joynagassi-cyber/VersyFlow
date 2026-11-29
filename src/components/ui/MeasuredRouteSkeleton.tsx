import { useLayoutEffect, useRef, useState } from 'react';
import layoutsJson from '@/design/route-layouts.json';

type Rect = [number, number, number, number, number];
export interface MeasuredLayout {
  width: number;
  height: number;
  shapes: number[][];
  surfaces: number[][];
}
interface LayoutFile {
  version: number;
  layouts: Record<string, Record<string, MeasuredLayout>>;
}
const layouts = (layoutsJson as unknown as LayoutFile).layouts;
export function measuredLayoutFor(path: string, viewport: number) {
  const variants = layouts[path];
  if (!variants) return null;
  // Never stretch a mobile composition into a desktop composition (or vice versa).
  const widths = Object.keys(variants)
    .map(Number)
    .filter((w) => w < 768 === viewport < 768);
  if (!widths.length) return null;
  const sampled = widths.reduce((a, b) =>
    Math.abs(a - viewport) <= Math.abs(b - viewport) ? a : b,
  );
  return { layout: variants[sampled], sampled };
}
/** Numeric projection of the actual mock DOM. No page text or private values
 * are present in the manifest. Global navigation stays real, outside this box. */
export function MeasuredRouteSkeleton({
  path,
  label,
}: {
  path: string;
  label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState(() =>
    typeof window === 'undefined' ? 390 : window.innerWidth,
  );
  useLayoutEffect(() => {
    const resize = () => setViewport(window.innerWidth);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  const measured = measuredLayoutFor(path, viewport);
  if (!measured) return null;
  const { layout, sampled } = measured;
  const draw = (rect: number[], index: number, surface: boolean) => {
    const [x, y, w, h, r] = rect as Rect;
    return (
      <div
        key={index}
        className={
          surface
            ? 'measured-skeleton-surface'
            : 'skeleton measured-skeleton-shape'
        }
        style={{
          left: `${(100 * x) / layout.width}%`,
          top: y,
          width: `${(100 * w) / layout.width}%`,
          height: h,
          borderRadius: r,
        }}
      />
    );
  };
  return (
    <div
      ref={host}
      className="measured-route-skeleton"
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-skeleton-route={path}
      data-skeleton-viewport={sampled}
    >
      <span className="sr-only">{label}</span>
      <div
        aria-hidden="true"
        className="measured-skeleton-canvas"
        style={{ height: layout.height, minHeight: '100%' }}
      >
        {layout.surfaces.map((r, i) => draw(r, i, true))}
        {layout.shapes.map((r, i) => draw(r, i, false))}
      </div>
    </div>
  );
}
