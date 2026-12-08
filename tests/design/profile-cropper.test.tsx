import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ImageCropperDialog } from '@/components/profile/ImageCropperDialog';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (_key: string, fallback: string) => fallback }),
}));

vi.mock('@/lib/haptics', () => ({ hapticTap: () => {} }));

const FRAME = 320;
let exported: { width: number; height: number } | null = null;

beforeEach(() => {
  exported = null;
  // jsdom ne calcule aucune mise en page : on fixe la taille du cadre.
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.classList.contains('pf-crop-frame') ? FRAME : 0;
    },
  );
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.classList.contains('pf-crop-frame') ? FRAME : 0;
    },
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage: vi.fn(),
    imageSmoothingQuality: 'low',
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(
    function (this: HTMLCanvasElement) {
      exported = { width: this.width, height: this.height };
      return 'data:image/jpeg;base64,ZmFrZQ==';
    },
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function setup(maxWidth = 512) {
  const onCancel = vi.fn();
  const onConfirm = vi.fn();
  render(
    <ImageCropperDialog
      open
      src="data:image/png;base64,AAAA"
      aspect={1}
      maxWidth={maxWidth}
      title="Recadrer la photo"
      description="Déplacez et zoomez."
      onCancel={onCancel}
      onConfirm={onConfirm}
    />,
  );
  const frame = document.querySelector('.pf-crop-frame') as HTMLDivElement;
  const img = document.querySelector('.pf-crop-frame img') as HTMLImageElement;
  Object.defineProperty(img, 'naturalWidth', { value: 1200, configurable: true });
  Object.defineProperty(img, 'naturalHeight', { value: 800, configurable: true });
  fireEvent.load(img);
  return { onCancel, onConfirm, frame, img };
}

describe('recadreur de photo', () => {
  it('montre le cadre exact et n’enregistre rien sans confirmation', async () => {
    const { onCancel, onConfirm, frame, img } = setup();
    expect(frame.style.aspectRatio).toBe('1');
    await waitFor(() => expect(img.style.width).toBe(`${1200 * 0.4}px`));

    fireEvent.pointerDown(frame, { pointerId: 1, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 60, clientY: 40 });
    fireEvent.pointerUp(frame, { pointerId: 1 });
    fireEvent.click(screen.getByText('Annuler'));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('exporte le cadrage confirmé en JPEG plafonné', async () => {
    const { onConfirm } = setup(512);
    fireEvent.click(screen.getByText('Valider le cadrage'));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm.mock.calls[0][0]).toBe('data:image/jpeg;base64,ZmFrZQ==');
    expect(exported).not.toBeNull();
    expect(exported!.width).toBeLessThanOrEqual(512);
    expect(exported!.height).toBeLessThanOrEqual(512);
  });

  it('agrandit l’image affichée quand le zoom augmente', async () => {
    const { img } = setup();
    await waitFor(() => expect(img.style.width).toBe('480px'));
    const slider = screen.getByRole('slider');
    fireEvent.change(slider, { target: { value: '2' } });
    await waitFor(() => expect(img.style.width).toBe('960px'));
    expect(screen.getByText('200 %')).toBeTruthy();
  });

  it('cadre la couverture en bandeau large', () => {
    render(
      <ImageCropperDialog
        open
        src="data:image/png;base64,AAAA"
        aspect={2.6}
        title="Recadrer la couverture"
        onCancel={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    const frames = document.querySelectorAll('.pf-crop-frame');
    const frame = frames[frames.length - 1] as HTMLDivElement;
    expect(frame.style.aspectRatio).toBe('2.6');
  });
});
