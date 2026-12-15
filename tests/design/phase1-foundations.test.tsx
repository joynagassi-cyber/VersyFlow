import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computeScrollFade, useScrollFade } from '@/hooks/useScrollFade';
import { Tooltip } from '@/components/ui/Tooltip';
import { ProgressRing } from '@/components/ui/ProgressRing';
import {
  FOCUS_RING_CLASS,
  prefersReducedMotion,
  usePrefersReducedMotion,
  withFocusRing,
} from '@/lib/motion';
import { useAppearanceStore } from '@/store/appearance-store';

const globalStyles = readFileSync(join(process.cwd(), 'src/styles/globals.css'), 'utf8');

function ScrollHarness({ fadePx }: { fadePx?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const vars = useScrollFade(ref, fadePx);
  return (
    <div
      ref={ref}
      data-testid="rail"
      className="vf-scroll-fade-x"
      data-ml={vars['--ml']}
      data-mr={vars['--mr']}
      style={vars}
    >
      <span>Item</span>
    </div>
  );
}

function setScrollGeometry(
  el: HTMLElement,
  metrics: { scrollLeft: number; scrollWidth: number; clientWidth: number },
) {
  Object.defineProperty(el, 'scrollLeft', {
    configurable: true,
    writable: true,
    value: metrics.scrollLeft,
  });
  Object.defineProperty(el, 'scrollWidth', {
    configurable: true,
    value: metrics.scrollWidth,
  });
  Object.defineProperty(el, 'clientWidth', {
    configurable: true,
    value: metrics.clientWidth,
  });
}

describe('Phase 1 — Fondations partagées', () => {
  beforeEach(() => {
    delete document.documentElement.dataset.motion;
    useAppearanceStore.setState({
      motionLevel: 'system',
      sessionMotionDegraded: false,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('1.2 useScrollFade & computeScrollFade', () => {
    it('calcule 0px / 0px quand le contenu ne déborde pas', () => {
      expect(computeScrollFade({ scrollLeft: 0, scrollWidth: 240, clientWidth: 240 })).toEqual({
        ml: '0px',
        mr: '0px',
      });
    });

    it('met à jour --ml et --mr au montage, au scroll et au resize', () => {
      render(<ScrollHarness />);
      const rail = screen.getByTestId('rail');

      // Débordement initial à droite uniquement
      setScrollGeometry(rail, {
        scrollLeft: 0,
        scrollWidth: 420,
        clientWidth: 242,
      });
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(rail.getAttribute('data-ml')).toBe('0px');
      expect(rail.getAttribute('data-mr')).toBe('24px');
      expect(rail.style.getPropertyValue('--mr')).toBe('24px');

      // Défilement au milieu : fondu des deux côtés
      setScrollGeometry(rail, {
        scrollLeft: 80,
        scrollWidth: 420,
        clientWidth: 242,
      });
      act(() => {
        fireEvent.scroll(rail);
      });
      expect(rail.getAttribute('data-ml')).toBe('24px');
      expect(rail.getAttribute('data-mr')).toBe('24px');

      // Arrivée en butée droite : fondu uniquement à gauche
      setScrollGeometry(rail, {
        scrollLeft: 178,
        scrollWidth: 420,
        clientWidth: 242,
      });
      act(() => {
        fireEvent.scroll(rail);
      });
      expect(rail.getAttribute('data-ml')).toBe('24px');
      expect(rail.getAttribute('data-mr')).toBe('0px');

      // Élargissement du conteneur : plus aucun débordement
      setScrollGeometry(rail, {
        scrollLeft: 0,
        scrollWidth: 420,
        clientWidth: 420,
      });
      act(() => {
        window.dispatchEvent(new Event('resize'));
      });
      expect(rail.getAttribute('data-ml')).toBe('0px');
      expect(rail.getAttribute('data-mr')).toBe('0px');
    });
  });

  describe('1.3 Tooltip en portail', () => {
    it('se monte dans document.body hors du conteneur overflow-x, ignore le tactile et se ferme au scroll/Escape', () => {
      expect(globalStyles).toMatch(/\.vf-tooltip\s*\{[^}]*pointer-events:\s*auto/);
      expect(globalStyles).toContain('.vf-tooltip::before');
      vi.useFakeTimers();
      render(
        <div data-testid="clip-rail" style={{ overflowX: 'auto' }}>
          <Tooltip label="Surligner">
            <button type="button">Action</button>
          </Tooltip>
        </div>,
      );

      const btn = screen.getByRole('button', { name: 'Action' });
      const clipRail = screen.getByTestId('clip-rail');
      vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue({
        x: 200,
        y: 300,
        top: 300,
        bottom: 340,
        left: 200,
        right: 240,
        width: 40,
        height: 40,
        toJSON: () => ({}),
      });

      // Le tactile ne doit pas ouvrir l'infobulle
      const touchEnter = new MouseEvent('pointerover', { bubbles: true });
      Object.defineProperty(touchEnter, 'pointerType', { value: 'touch' });
      fireEvent(btn, touchEnter);
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(screen.queryByRole('tooltip')).toBeNull();

      // Le survol souris l'ouvre après 220 ms dans document.body (hors du rail)
      const mouseEnter = new MouseEvent('pointerover', { bubbles: true });
      Object.defineProperty(mouseEnter, 'pointerType', { value: 'mouse' });
      fireEvent(btn, mouseEnter);
      act(() => {
        vi.advanceTimersByTime(220);
      });
      const tip = screen.getByRole('tooltip');
      expect(tip).toHaveTextContent('Surligner');
      expect(tip.getAttribute('data-placement')).toBe('top');
      expect(clipRail.contains(tip)).toBe(false);
      expect(document.body.contains(tip)).toBe(true);
      expect(btn.getAttribute('aria-describedby')).toContain(tip.id);

      // Le scroll masque immédiatement l'infobulle
      act(() => {
        fireEvent.scroll(clipRail);
      });
      expect(screen.queryByRole('tooltip')).toBeNull();

      // Le déplacement vers la bulle bénéficie d'une courte zone de transition;
      // la bulle reste ouverte tant que le pointeur s'y trouve.
      fireEvent(btn, mouseEnter);
      act(() => {
        vi.advanceTimersByTime(220);
      });
      const hoverableTip = screen.getByRole('tooltip');
      fireEvent.pointerLeave(btn);
      act(() => {
        vi.advanceTimersByTime(120);
      });
      expect(screen.getByRole('tooltip')).toBe(hoverableTip);

      fireEvent.pointerEnter(hoverableTip);
      act(() => {
        vi.advanceTimersByTime(300);
      });
      expect(screen.getByRole('tooltip')).toBe(hoverableTip);

      fireEvent.pointerLeave(hoverableTip);
      act(() => {
        vi.advanceTimersByTime(249);
      });
      expect(screen.getByRole('tooltip')).toBe(hoverableTip);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('bascule sous l’élément si trop près du haut (top < 48px) et s’ouvre au focus clavier', () => {
      render(
        <Tooltip label="Fermer">
          <button type="button">X</button>
        </Tooltip>,
      );

      const btn = screen.getByRole('button', { name: 'X' });
      vi.spyOn(btn, 'getBoundingClientRect').mockReturnValue({
        x: 120,
        y: 16,
        top: 16,
        bottom: 56,
        left: 120,
        right: 160,
        width: 40,
        height: 40,
        toJSON: () => ({}),
      });

      act(() => {
        btn.focus();
      });
      const tip = screen.getByRole('tooltip');
      expect(tip.getAttribute('data-placement')).toBe('bottom');

      fireEvent.keyDown(window, { key: 'Escape' });
      expect(screen.queryByRole('tooltip')).toBeNull();
    });
  });

  describe('1.4 prefersReducedMotion & focus ring helper', () => {
    it('reflète data-motion, le store d’apparence et matchMedia', () => {
      const listeners = new Set<(e: MediaQueryListEvent) => void>();
      let matches = false;
      if (typeof window.matchMedia !== 'function') {
        Object.defineProperty(window, 'matchMedia', {
          configurable: true,
          writable: true,
          value: vi.fn(),
        });
      }
      vi.spyOn(window, 'matchMedia').mockImplementation(
        (query: string) =>
          ({
            matches,
            media: query,
            onchange: null,
            addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) =>
              listeners.add(cb),
            removeEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) =>
              listeners.delete(cb),
            addListener: (cb: (e: MediaQueryListEvent) => void) => listeners.add(cb),
            removeListener: (cb: (e: MediaQueryListEvent) => void) => listeners.delete(cb),
            dispatchEvent: () => true,
          }) as unknown as MediaQueryList,
      );

      function Probe() {
        const reduced = usePrefersReducedMotion();
        return <span data-testid="motion">{reduced ? 'reduced' : 'full'}</span>;
      }

      render(<Probe />);
      expect(prefersReducedMotion()).toBe(false);
      expect(screen.getByTestId('motion')).toHaveTextContent('full');

      matches = true;
      act(() => {
        for (const cb of listeners) {
          cb({ matches: true } as MediaQueryListEvent);
        }
      });
      expect(prefersReducedMotion()).toBe(true);
      expect(screen.getByTestId('motion')).toHaveTextContent('reduced');

      expect(withFocusRing('btn')).toBe(`${FOCUS_RING_CLASS} btn`);
    });
  });

  describe('1.5 Anneau de progression', () => {
    it('expose une progression native nommée et garde le SVG visuel hors de l’arbre accessible', () => {
      const { container, rerender } = render(
        <ProgressRing value={125} ariaLabel="Progression globale" label="100 %" />,
      );

      const progress = screen.getByRole('progressbar', { name: 'Progression globale' });
      expect(progress.tagName.toLowerCase()).toBe('progress');
      expect(progress).toHaveAttribute('value', '100');
      expect(progress).toHaveAttribute('max', '100');
      expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
      expect(container.querySelector('.relative')).toHaveAttribute('aria-hidden', 'true');

      rerender(<ProgressRing value={42} label="42 %" />);
      expect(screen.queryByRole('progressbar')).toBeNull();
    });
  });
});
