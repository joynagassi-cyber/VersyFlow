/**
 * Fonds photographiques et moteur de rendu d'image de verset.
 *
 * Réunit :
 *   1. Le mode sobre (fond éditorial du thème actif),
 *   2. La collection photographique Unsplash haute résolution embarquée
 *      (`PHOTO_THEMES` + `SACRED_THEMES`, 26 photos vérifiées avec recherche
 *      par mot-clé FR/EN) ainsi que l'ajout d'une URL directe `images.unsplash.com`,
 *   3. L'import d'une image personnelle depuis l'appareil (JPEG, PNG, WebP).
 *
 * Aucune couleur littérale dans ce module TypeScript (conformité C08) :
 * toutes les teintes de rendu lisent les jetons CSS calculés sur `:root`.
 */

import { PHOTO_THEMES } from '@/theme/photo-themes.generated';
import { SACRED_THEMES } from '@/theme/sacred-themes.generated';
import { themeDisplayName } from '@/theme/theme-catalog';

export type VerseBackgroundSourceKind = 'sober' | 'unsplash' | 'upload';

export interface VerseImageBackground {
  id: string;
  kind: VerseBackgroundSourceKind;
  title: string;
  titleEn: string;
  keywords: string;
  thumbUrl?: string;
  landscapeUrl?: string;
  portraitUrl?: string;
  customUrl?: string;
  credit?: string;
}

export const SOBER_VERSE_BACKGROUND: VerseImageBackground = {
  id: 'sober',
  kind: 'sober',
  title: 'Sobre',
  titleEn: 'Minimal',
  keywords: 'sobre minimal sombre uni dark',
};

export const UNSPLASH_VERSE_BACKGROUNDS: VerseImageBackground[] = [
  ...PHOTO_THEMES,
  ...SACRED_THEMES,
].map((entry) => {
  const titleEn = themeDisplayName({ id: entry.id, name: entry.name }, 'en');
  return {
    id: entry.id,
    kind: 'unsplash' as const,
    title: entry.name,
    titleEn,
    keywords: `${entry.name} ${titleEn} ${entry.motif} ${entry.category}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase(),
    thumbUrl: `/themes/${entry.category}/${entry.id}-thumb.${entry.ext}`,
    landscapeUrl: `/themes/${entry.category}/${entry.id}-landscape.${entry.ext}`,
    portraitUrl: `/themes/${entry.category}/${entry.id}-portrait.${entry.ext}`,
    credit: `${entry.name} · Unsplash`,
  };
});

export function filterUnsplashBackgrounds(query: string): VerseImageBackground[] {
  const normalized = query
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!normalized) return UNSPLASH_VERSE_BACKGROUNDS;
  const tokens = normalized.split(/\s+/).filter(Boolean);
  return UNSPLASH_VERSE_BACKGROUNDS.filter((item) =>
    tokens.every((tok) => item.keywords.includes(tok)),
  );
}

/**
 * Valide et normalise une URL directe d'image Unsplash (`https://images.unsplash.com/...`).
 */
export function parseDirectUnsplashUrl(rawInput: string): VerseImageBackground | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' ||
      !['images.unsplash.com', 'plus.unsplash.com'].includes(parsed.hostname)
    ) {
      return null;
    }
    if (!parsed.searchParams.has('auto')) {
      parsed.searchParams.set('auto', 'format');
    }
    if (!parsed.searchParams.has('fit')) {
      parsed.searchParams.set('fit', 'crop');
    }
    if (!parsed.searchParams.has('w')) {
      parsed.searchParams.set('w', '1400');
    }
    if (!parsed.searchParams.has('q')) {
      parsed.searchParams.set('q', '85');
    }
    const finalUrl = parsed.toString();
    return {
      id: `unsplash-url:${finalUrl}`,
      kind: 'unsplash',
      title: 'Photo Unsplash',
      titleEn: 'Unsplash Photo',
      keywords: 'unsplash custom url',
      customUrl: finalUrl,
      thumbUrl: finalUrl,
      credit: 'Unsplash',
    };
  } catch {
    return null;
  }
}

export function resolveBackgroundPreviewUrl(
  bg: VerseImageBackground,
  format: string,
): string | null {
  if (bg.kind === 'sober') return null;
  if (bg.customUrl) return bg.customUrl;
  if (format === 'story' && bg.portraitUrl) return bg.portraitUrl;
  return bg.landscapeUrl ?? bg.portraitUrl ?? bg.thumbUrl ?? null;
}

const ACCEPTED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('invalid-file-result'));
    };
    reader.onerror = () => reject(new Error('file-read-error'));
    reader.readAsDataURL(file);
  });
}

export async function decodeUploadedVerseImage(
  file: File,
  fallbackTitle: string,
): Promise<VerseImageBackground> {
  if (!ACCEPTED_MIME_TYPES.has(file.type) || file.size > MAX_UPLOAD_BYTES) {
    throw new Error('invalid-image-file');
  }
  const rawDataUrl = await readFileAsDataUrl(file);
  try {
    const img = new Image();
    img.src = rawDataUrl;
    if (typeof img.decode === 'function') {
      await img.decode();
    }
    if (img.naturalWidth > 0 && img.naturalHeight > 0) {
      const ratio = Math.min(1, 1600 / img.naturalWidth, 1600 / img.naturalHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.88);
        if (compressed.startsWith('data:image/')) {
          return {
            id: `upload:${Date.now()}`,
            kind: 'upload',
            title: file.name || fallbackTitle,
            titleEn: file.name || fallbackTitle,
            keywords: 'upload personal image',
            customUrl: compressed,
            thumbUrl: compressed,
          };
        }
      }
    }
  } catch {
    /* En environnement sans décodage raster (tests jsdom), conserver le data URL brut */
  }
  return {
    id: `upload:${Date.now()}`,
    kind: 'upload',
    title: file.name || fallbackTitle,
    titleEn: file.name || fallbackTitle,
    keywords: 'upload personal image',
    customUrl: rawDataUrl,
    thumbUrl: rawDataUrl,
  };
}

export async function loadCanvasImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

export function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
): void {
  const srcW = img.naturalWidth || img.width || targetW;
  const srcH = img.naturalHeight || img.height || targetH;
  const scale = Math.max(targetW / srcW, targetH / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;
  const offsetX = (targetW - drawW) / 2;
  const offsetY = (targetH - drawH) / 2;
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}
