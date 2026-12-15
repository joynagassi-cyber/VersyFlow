import type { CSSProperties } from 'react';
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useOutlet } from 'react-router-dom';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { RouteFallback } from '@/components/ui/RouteSkeletons';
import { PAGE_MOTION } from '@/design/motion-tokens';

/** The fallback signals readiness; it does not own a second animation clock. */
function PendingSignal({ pending }: { pending: (value: boolean) => void }) {
  useEffect(() => {
    pending(true);
    return () => pending(false);
  }, [pending]);
  return null;
}
export function RouteScene({
  children,
  focusOnReady = false,
}: {
  children: React.ReactNode;
  focusOnReady?: boolean;
}) {
  const present = useIsPresent();
  const reduced = useReducedMotion();
  const pageRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    pageRef.current?.toggleAttribute('inert', loading || waiting || !present);
  }, [loading, waiting, present]);
  const showTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const shownAt = useRef(0);
  const mounted = useRef(true);
  const pendingValue = useRef(false);
  const chunkPending = useRef(false);
  const dataPending = useRef(false);
  const initialSettled = useRef(false);
  const scheduleShow = useCallback(() => {
    if (!pendingValue.current || shownAt.current || showTimer.current !== undefined) return;
    showTimer.current = setTimeout(() => {
      showTimer.current = undefined;
      if (!mounted.current || !pendingValue.current) return;
      shownAt.current = performance.now();
      setLoading(true);
    }, PAGE_MOTION.revealDelayMs);
  }, []);
  const scheduleHide = useCallback(() => {
    if (!shownAt.current || hideTimer.current !== undefined) return;
    const remaining = Math.max(
      0,
      PAGE_MOTION.minimumVisibleMs - (performance.now() - shownAt.current),
    );
    hideTimer.current = setTimeout(() => {
      hideTimer.current = undefined;
      if (!mounted.current || pendingValue.current) return;
      shownAt.current = 0;
      setLoading(false);
    }, remaining);
  }, []);
  const setPending = useCallback(
    (value: boolean) => {
      const changed = pendingValue.current !== value;
      if (changed) {
        pendingValue.current = value;
        setWaiting(value);
        clearTimeout(hideTimer.current);
        hideTimer.current = undefined;
        if (value) {
          clearTimeout(showTimer.current);
          showTimer.current = undefined;
          scheduleShow();
        } else {
          clearTimeout(showTimer.current);
          showTimer.current = undefined;
          scheduleHide();
        }
        return;
      }
      // StrictMode replays effect cleanup/setup without resetting refs. If the
      // cleanup canceled a timer, the repeated pending signal must re-arm it.
      if (value) scheduleShow();
      else scheduleHide();
    },
    [scheduleHide, scheduleShow],
  );
  useEffect(() => {
    mounted.current = true;
    if (pendingValue.current) scheduleShow();
    else scheduleHide();
    return () => {
      mounted.current = false;
      clearTimeout(showTimer.current);
      showTimer.current = undefined;
      clearTimeout(hideTimer.current);
      hideTimer.current = undefined;
    };
  }, [scheduleHide, scheduleShow]);
  const pending = useCallback(
    (value: boolean) => {
      chunkPending.current = value;
      setPending(value || dataPending.current);
    },
    [setPending],
  );
  useLayoutEffect(() => {
    const root = pageRef.current;
    if (!root) return;
    const check = () => {
      if (initialSettled.current) return;
      const pendingNodes = Array.from(root.querySelectorAll('.skeleton,[aria-busy="true"]'));
      // A screen-owned inline boundary keeps its stable controls and local status in place.
      dataPending.current = pendingNodes.some(
        (node) => !node.closest('[data-loading-boundary="inline"]'),
      );
      setPending(chunkPending.current || dataPending.current);
      if (!chunkPending.current && !dataPending.current && root.textContent?.trim())
        initialSettled.current = true;
    };
    const observer = new MutationObserver(check);
    observer.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-busy'],
    });
    check();
    return () => observer.disconnect();
  }, [setPending]);
  const focusHandled = useRef(false);
  useEffect(() => {
    const root = pageRef.current;
    if (
      !focusOnReady ||
      !present ||
      loading ||
      waiting ||
      focusHandled.current ||
      !root?.textContent?.trim() ||
      root.querySelector('.skeleton,[aria-busy="true"]')
    )
      return;
    focusHandled.current = true;
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      (root.contains(active) || active.closest('[role="dialog"],[role="alertdialog"]'))
    )
      return;
    const target = root.querySelector<HTMLElement>('h1') ?? root;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }, [focusOnReady, present, loading, waiting]);
  const duration = reduced ? 0 : PAGE_MOTION.duration;
  return (
    <div
      className="route-scene"
      aria-hidden={!present || undefined}
      data-route-loading={loading || undefined}
    >
      <motion.div
        ref={pageRef}
        className="route-page"
        data-page-ready={!loading && !waiting ? 'true' : 'false'}
        initial={false}
        animate={{ opacity: loading || waiting ? 0 : 1, y: 0 }}
        style={{ visibility: waiting && !loading ? 'hidden' : undefined }}
        transition={{ duration, ease: PAGE_MOTION.ease }}
        aria-hidden={loading || waiting || undefined}
      >
        <Suspense fallback={<PendingSignal pending={pending} />}>{children}</Suspense>
      </motion.div>
      <AnimatePresence initial={false}>
        {loading && (
          <motion.div
            key="skeleton"
            className="route-loading-layer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration, ease: PAGE_MOTION.ease }}
          >
            <RouteFallback />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
export function RouteContent() {
  const { pathname, search } = useLocation();
  const outlet = useOutlet();
  // Search identifies real reader/settings views; hash/verse arrival must not remount text.
  const key = pathname + (pathname === '/tabs/settings' ? search : '');
  const reduced = useReducedMotion();
  const previousKey = useRef(key),
    hasNavigated = useRef(false);
  if (previousKey.current !== key) {
    hasNavigated.current = true;
    previousKey.current = key;
  }
  return (
    <div
      className="route-transition-stack"
      style={
        {
          '--page-motion-duration': `${PAGE_MOTION.durationMs}ms`,
          '--page-assembly-step': `${PAGE_MOTION.assemblyStepMs}ms`,
        } as CSSProperties
      }
    >
      <AnimatePresence initial={false} mode="sync">
        <motion.div
          key={key}
          className="route-view"
          initial={reduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
          transition={{
            duration: reduced ? 0 : PAGE_MOTION.duration,
            ease: PAGE_MOTION.ease,
          }}
        >
          <RouteScene focusOnReady={hasNavigated.current}>{outlet}</RouteScene>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
