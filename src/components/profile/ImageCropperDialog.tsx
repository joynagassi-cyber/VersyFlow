/**
 * ImageCropperDialog — recadrage avant validation (photo de profil, couverture).
 *
 * Le cadre montre exactement ce qui sera enregistré : déplacement au doigt ou
 * à la souris, zoom contrôlé, flèches du clavier pour affiner, Entrée pour
 * valider, Échap pour annuler. L'export se fait au format natif de l'image
 * (jusqu'à 1600 px), jamais agrandi au-delà de la source.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { PlusSignIcon, MinusSignIcon } from '@/components/ui/solar-icons';
import { hapticTap } from '@/lib/haptics';

export interface ImageCropperDialogProps {
  open: boolean;
  /** Image source (data URL ou URL de même origine). */
  src: string | null;
  /** Largeur / hauteur du cadre (1 = carré, 2.6 = couverture). */
  aspect: number;
  title: string;
  description?: string;
  /** Largeur maximale du fichier produit. */
  maxWidth?: number;
  onCancel: () => void;
  onConfirm: (dataUrl: string) => void;
}

const MAX_ZOOM = 4;

interface Geometry {
  width: number;
  height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function ImageCropperDialog({
  open,
  src,
  aspect,
  title,
  description,
  maxWidth = 1600,
  onCancel,
  onConfirm,
}: ImageCropperDialogProps) {
  const { t } = useTranslation();
  const [natural, setNatural] = useState<Geometry | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [frame, setFrame] = useState<Geometry>({ width: 0, height: 0 });
  const [exporting, setExporting] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frameNode, setFrameNode] = useState<HTMLDivElement | null>(null);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const imgRef = useRef<HTMLImageElement>(null);

  // Nouvelle image = nouveau cadrage.
  useEffect(() => {
    if (!src) return;
    setNatural(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, [src]);

  // Le cadre est mesuré dès que la boîte de dialogue est montée (elle est
  // portalée) : sans largeur, l'aperçu ne serait pas en mode « cover ».
  const attachFrame = useCallback((node: HTMLDivElement | null) => {
    frameRef.current = node;
    setFrameNode(node);
  }, []);

  useEffect(() => {
    if (!open || !frameNode) return;
    const measure = () => {
      const width = frameNode.clientWidth;
      if (width > 0) setFrame({ width, height: width / aspect });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(frameNode);
    return () => observer.disconnect();
  }, [open, aspect, frameNode]);

  const baseScale = useMemo(() => {
    if (!natural || !frame.width) return 1;
    return Math.max(frame.width / natural.width, frame.height / natural.height);
  }, [natural, frame.width, frame.height]);

  const scale = baseScale * zoom;

  const maxOffset = useCallback(
    (axis: 'x' | 'y') => {
      if (!natural || !scale) return 0;
      const size = axis === 'x' ? natural.width : natural.height;
      const view = axis === 'x' ? frame.width : frame.height;
      return Math.max(0, (size * scale - view) / 2);
    },
    [natural, scale, frame.width, frame.height],
  );

  useEffect(() => {
    setOffset((previous) => ({
      x: clamp(previous.x, -maxOffset('x'), maxOffset('x')),
      y: clamp(previous.y, -maxOffset('y'), maxOffset('y')),
    }));
  }, [maxOffset]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!natural) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragStart.current = {
      x: event.clientX,
      y: event.clientY,
      ox: offset.x,
      oy: offset.y,
    };
    setDragging(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const dx = event.clientX - dragStart.current.x;
    const dy = event.clientY - dragStart.current.y;
    setOffset({
      x: clamp(dragStart.current.ox + dx, -maxOffset('x'), maxOffset('x')),
      y: clamp(dragStart.current.oy + dy, -maxOffset('y'), maxOffset('y')),
    });
  };

  const onPointerUp = () => setDragging(false);

  const nudge = (dx: number, dy: number) => {
    setOffset((previous) => ({
      x: clamp(previous.x + dx, -maxOffset('x'), maxOffset('x')),
      y: clamp(previous.y + dy, -maxOffset('y'), maxOffset('y')),
    }));
  };

  const exportCrop = () => {
    const img = imgRef.current;
    const node = frameRef.current;
    if (!img || !node || exporting) return;
    const frameW = node.clientWidth;
    const frameH = node.clientHeight;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!frameW || !frameH || !nw || !nh) return;

    setExporting(true);
    try {
      const liveBase = Math.max(frameW / nw, frameH / nh);
      const liveScale = liveBase * zoom;
      const sourceWidth = frameW / liveScale;
      const sourceHeight = frameH / liveScale;
      const sourceX = clamp(
        (nw - sourceWidth) / 2 - offset.x / liveScale,
        0,
        Math.max(0, nw - sourceWidth),
      );
      const sourceY = clamp(
        (nh - sourceHeight) / 2 - offset.y / liveScale,
        0,
        Math.max(0, nh - sourceHeight),
      );

      const outputWidth = Math.max(1, Math.min(maxWidth, Math.round(sourceWidth)));
      const outputHeight = Math.max(
        1,
        Math.round(outputWidth * (sourceHeight / sourceWidth)),
      );
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(
        img,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        outputWidth,
        outputHeight,
      );
      const url = canvas.toDataURL('image/jpeg', 0.85);
      if (!url || url === 'data:,') throw new Error('empty');
      hapticTap();
      onConfirm(url);
      setExporting(false);
    } catch {
      // Un échec d'export ne doit pas laisser la fenêtre bloquée.
      setExporting(false);
    }
  };

  const percent = Math.round(zoom * 100);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onCancel();
      }}
    >
      <DialogContent className="pf-crop-dialog">
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}

        <div
          ref={attachFrame}
          className="pf-crop-frame"
          style={{ aspectRatio: String(aspect) }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 28 : 10;
            if (event.key === 'ArrowLeft') nudge(-step, 0);
            else if (event.key === 'ArrowRight') nudge(step, 0);
            else if (event.key === 'ArrowUp') nudge(0, -step);
            else if (event.key === 'ArrowDown') nudge(0, step);
            else return;
            event.preventDefault();
          }}
          tabIndex={0}
          role="application"
          aria-label={t('profile.cropGesture', 'Déplacez l’image pour cadrer')}
          data-dragging={dragging ? 'true' : undefined}
        >
          {src ? (
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              onLoad={(event) => {
                const node = event.currentTarget;
                setNatural({
                  width: node.naturalWidth,
                  height: node.naturalHeight,
                });
              }}
              style={{
                width: natural ? natural.width * scale : '100%',
                height: natural ? natural.height * scale : '100%',
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
              }}
            />
          ) : null}
          <span className="pf-crop-mask" aria-hidden="true" />
        </div>

        <div className="pf-crop-zoom">
          <button
            type="button"
            className="pf-crop-step"
            onClick={() => setZoom((value) => clamp(value - 0.2, 1, MAX_ZOOM))}
            aria-label={t('profile.zoomOut', 'Réduire le zoom')}
          >
            <DuoIcon icon={MinusSignIcon} size={20} />
          </button>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            aria-label={t('profile.zoom', 'Zoom')}
            onChange={(event) => setZoom(Number(event.target.value))}
          />
          <button
            type="button"
            className="pf-crop-step"
            onClick={() => setZoom((value) => clamp(value + 0.2, 1, MAX_ZOOM))}
            aria-label={t('profile.zoomIn', 'Agrandir le zoom')}
          >
            <DuoIcon icon={PlusSignIcon} size={20} />
          </button>
          <span className="pf-crop-percent tabular-nums">{percent} %</span>
        </div>

        <div className="pf-crop-actions">
          <button type="button" className="pf-crop-cancel" onClick={onCancel}>
            {t('common.cancel', 'Annuler')}
          </button>
          <button
            type="button"
            className="pf-crop-confirm"
            onClick={exportCrop}
            disabled={exporting}
          >
            {t('profile.cropConfirm', 'Valider le cadrage')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default ImageCropperDialog;
