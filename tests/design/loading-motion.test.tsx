import { StrictMode, lazy } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { PAGE_MOTION } from '@/design/motion-tokens';
vi.mock('motion/react', async () => {
  const React = await import('react');
  const Div = React.forwardRef<HTMLDivElement, any>(
    ({ children, initial: _, animate: __, exit: ___, transition: ____, ...rest }, ref) => (
      <div ref={ref} {...rest}>
        {children}
      </div>
    ),
  );
  return {
    useReducedMotion: () => false,
    useIsPresent: () => true,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
    motion: { div: Div },
  };
});
vi.mock('@/components/ui/RouteSkeletons', () => ({
  RouteFallback: () => (
    <div role="status" aria-busy="true">
      Patientez
    </div>
  ),
}));
import { RouteScene } from '@/shells/RouteContent';
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe('horloge de chargement commune', () => {
  it('partage 400 ms entre transition et présence minimale', () => {
    expect(PAGE_MOTION.durationMs).toBe(400);
    expect(PAGE_MOTION.duration * 1000).toBe(PAGE_MOTION.durationMs);
    expect(PAGE_MOTION.minimumVisibleMs).toBe(PAGE_MOTION.durationMs);
  });
  it('évite les flashes, puis garde le squelette visible pendant le même plancher', async () => {
    vi.useFakeTimers();
    let resolve!: (value: { default: () => React.ReactElement }) => void;
    const promise = new Promise<{ default: () => React.ReactElement }>((r) => {
      resolve = r;
    });
    const Page = lazy(() => promise);
    const { container } = render(
      <StrictMode>
        <MemoryRouter>
          <RouteScene>
            <Page />
          </RouteScene>
        </MemoryRouter>
      </StrictMode>,
    );
    act(() => {
      vi.advanceTimersByTime(199);
    });
    expect(container.querySelector('.route-loading-layer')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(container.querySelector('.route-loading-layer')).not.toBeNull();
    await act(async () => {
      resolve({ default: () => <h1>Contenu prêt</h1> });
      await promise;
    });
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(container.querySelector('.route-loading-layer')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(container.querySelector('.route-loading-layer')).toBeNull();
    expect(container.textContent).toContain('Contenu prêt');
  });

  it('garde visibles les contrôles pendant le chargement d’une région inline', () => {
    vi.useFakeTimers();
    const { container } = render(
      <StrictMode>
        <MemoryRouter>
          <RouteScene>
            <div data-loading-boundary="inline">
              <span role="status" aria-live="polite">
                Chargement des livres…
              </span>
              <div aria-busy="true">
                <div aria-hidden="true">
                  <div className="skeleton" />
                </div>
              </div>
            </div>
          </RouteScene>
        </MemoryRouter>
      </StrictMode>,
    );
    act(() => {
      vi.advanceTimersByTime(PAGE_MOTION.revealDelayMs);
    });
    expect(container.querySelector('.route-loading-layer')).toBeNull();
    expect(container.querySelector('.route-page')).not.toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('[data-loading-boundary="inline"]')).not.toBeNull();
  });
});
