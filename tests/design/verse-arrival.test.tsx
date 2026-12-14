import { StrictMode, useRef } from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useVerseArrival } from '@/hooks/useVerseArrival';
function Harness({ verse = 16, ready = true }: { verse?: number; ready?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const marker = useVerseArrival(root, 'lsg:gen:1', verse, ready);
  return (
    <div className="app-canvas" data-testid="scroller">
      <div ref={root}>
        <article data-arrival-target="true">
          <span data-verse={verse} data-marked={marker === verse}>
            Verse
          </span>
        </article>
      </div>
    </div>
  );
}
function geometry(container: HTMLElement) {
  const scroll = container.querySelector<HTMLElement>('.app-canvas')!;
  Object.defineProperties(scroll, {
    clientHeight: { value: 600, configurable: true },
    scrollHeight: { value: 3000, configurable: true },
  });
  vi.spyOn(scroll, 'getBoundingClientRect').mockReturnValue({ top: 76 } as DOMRect);
  const span = container.querySelector<HTMLElement>('[data-verse]')!;
  vi.spyOn(span, 'getClientRects').mockImplementation(
    () => [{ top: 1000 - scroll.scrollTop }] as unknown as DOMRectList,
  );
  return scroll;
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe('arrivée sur un verset — position réelle et cycle React', () => {
  it('survit au montage/nettoyage/remontage StrictMode avec du texte déjà prêt', async () => {
    const { container } = render(
      <StrictMode>
        <Harness />
      </StrictMode>,
    );
    const scroll = geometry(container);
    await waitFor(() => expect(container.querySelector('[data-marked="true"]')).toBeTruthy());
    expect(scroll.scrollTop).toBe(804);
    expect(document.documentElement.scrollTop).toBe(0);
  });
  it('attend le texte puis refait le positionnement pour un autre verset du même chapitre', async () => {
    const { container, rerender } = render(<Harness ready={false} />);
    const scroll = geometry(container);
    expect(container.querySelector('[data-marked="true"]')).toBeNull();
    rerender(<Harness />);
    await waitFor(() => expect(scroll.scrollTop).toBe(804));
    scroll.scrollTop = 0;
    rerender(<Harness verse={20} />);
    await waitFor(() =>
      expect(container.querySelector('[data-verse="20"]')).toHaveAttribute('data-marked', 'true'),
    );
    expect(scroll.scrollTop).toBe(804);
  });
  it('ne ramène pas le lecteur au verset après une interaction manuelle', async () => {
    let resize!: ResizeObserverCallback;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          resize = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(<Harness />);
    const scroll = geometry(container);
    await waitFor(() => expect(scroll.scrollTop).toBe(804));
    fireEvent.wheel(scroll);
    scroll.scrollTop = 1500;
    act(() => resize([], {} as ResizeObserver));
    expect(scroll.scrollTop).toBe(1500);
    vi.unstubAllGlobals();
  });
});
