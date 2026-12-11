import { useEffect, useState, type RefObject } from 'react';

/** Reveal only within the reader's scroll container, after layout/font loading.
 * No persisted "already done" flag: a cancelled StrictMode effect must be
 * free to restart. Stop layout corrections as soon as the reader interacts. */
export function useVerseArrival(
  root: RefObject<HTMLElement | null>,
  targetKey: string,
  verseNumber: number | undefined,
  ready: boolean,
): number | null {
  const [marker, setMarker] = useState<number | null>(null);
  useEffect(() => {
    setMarker(null);
    if (!ready || !verseNumber) return;
    const verse = root.current?.querySelector<HTMLElement>(
      `[data-arrival-target="true"] [data-verse="${verseNumber}"]`,
    );
    const scroller = root.current?.closest<HTMLElement>('.app-canvas');
    if (!verse || !scroller) return;
    let cancelled = false;
    let interacted = false;
    let frame = 0;
    let settleTimer = 0;
    let clearTimer = 0;
    const reveal = () => {
      if (cancelled || interacted) return;
      const line = verse.getClientRects()[0] ?? verse.getBoundingClientRect();
      const viewport = scroller.getBoundingClientRect();
      const top =
        scroller.scrollTop + line.top - viewport.top - Math.min(120, scroller.clientHeight * 0.22);
      // A direct assignment is instant on Safari too and never scrolls ancestors.
      scroller.scrollTop = Math.max(
        0,
        Math.min(top, scroller.scrollHeight - scroller.clientHeight),
      );
    };
    const stopCorrections = () => {
      interacted = true;
    };
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
      scroller.addEventListener(event, stopCorrections, { passive: true });
    let observer: ResizeObserver | undefined;
    const start = () => {
      if (cancelled) return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (cancelled) return;
          reveal();
          setMarker(verseNumber);
          if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(reveal);
            if (root.current) observer.observe(root.current);
            observer.observe(scroller);
          }
          settleTimer = window.setTimeout(() => observer?.disconnect(), 1200);
          clearTimer = window.setTimeout(() => setMarker(null), 2800);
        });
      });
    };
    // Fonts can change every line break. A slow font must not block navigation.
    let started = false;
    const startOnce = () => {
      if (!started && !cancelled) {
        started = true;
        start();
      }
    };
    const fontTimer = window.setTimeout(startOnce, 350);
    if (typeof document.fonts !== 'undefined') void document.fonts.ready.then(startOnce);
    else startOnce();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(fontTimer);
      window.clearTimeout(settleTimer);
      window.clearTimeout(clearTimer);
      observer?.disconnect();
      for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown'])
        scroller.removeEventListener(event, stopCorrections);
    };
  }, [root, targetKey, verseNumber, ready]);
  return marker;
}
