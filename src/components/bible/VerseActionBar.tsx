import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import i18next from 'i18next';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Tooltip } from '@/components/ui/Tooltip';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  SparklesIcon as Sparkles,
  CheckIcon as Check,
  Copy01Icon as Copy,
  HeartIcon as Heart,
  HeartFilledIcon as HeartFilled,
  HighlighterIcon as Highlighter,
  NoteIcon as Note,
  Tag01Icon as Tag,
  ArrowLeftRightIcon as ArrowLeftRight,
  Image01Icon as ImageIcon,
  Share08Icon as Share,
  Cancel01Icon as Close,
  Upload01Icon as UploadIcon,
  Search01Icon as SearchIcon,
  Download01Icon as DownloadIcon,
} from '@/components/ui/solar-icons';
import {
  SOBER_VERSE_BACKGROUND,
  decodeUploadedVerseImage,
  drawCoverImage,
  filterUnsplashBackgrounds,
  loadCanvasImage,
  parseDirectUnsplashUrl,
  resolveBackgroundPreviewUrl,
  type VerseImageBackground,
} from './verse-image-backgrounds';
import type { Icon } from '@solar-icons/react/lib/types';
import { BIBLE_BOOKS_LIST as BIBLE_BOOKS } from '@/services/memorization-session-service';
import { eventBus, DomainEventTypes } from '@/services/events-service';
import { getVerseNote, saveVerseNote } from '@/services/verse-note-service';
import { getSemanticService } from '@/services/semantic-query-service';
import { getMemorizationService } from '@/services/memorization-service-factory';
import {
  useHighlightStore,
  HIGHLIGHT_THEMES,
  type HighlightColorId,
  type HighlightState,
} from '@/store/highlight-store';
import { useScrollFade } from '@/hooks/useScrollFade';
import { usePrefersReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';
import {
  DEFAULT_BIBLE_TRANSLATIONS,
  DEFAULT_TRANSLATION_ID,
} from '@/domains/bible/registry';
import { formatSelectionReference } from '@/lib/verse-selection';

export interface VerseActionBarProps {
  bookId: string;
  chapter: number;
  verses: number[];
  verseText?: string;
  translationId?: string;
  /** Ferme la barre et vide la sélection. */
  onClearSelection?: () => void;
  /** Callback optionnel déclenché au clic sur « Mémoriser ». */
  onMemorize?: () => void;
}

/**
 * Formats d'export d'image (extensible à `story` 1080×1920 et `landscape` 1920×1080
 * sans réécriture du moteur Canvas 2D ; seul `square` est livré en Phase 2.5).
 */
export const VERSE_IMAGE_FORMATS = {
  square: {
    id: 'square',
    width: 1080,
    height: 1080,
    aspectRatio: '1 / 1',
  },
} as const;

export type VerseImageFormatId = keyof typeof VERSE_IMAGE_FORMATS;

export interface VerseImageAttribution {
  versionCode: string;
  versionName: string;
  requiresLicenseNotice: boolean;
  licenseNotice: string | null;
}

export function resolveVerseImageAttribution(
  translationId: string,
  licenseFallbackText: string,
): VerseImageAttribution {
  const normalized = (translationId || DEFAULT_TRANSLATION_ID).toLowerCase();
  const manifest = DEFAULT_BIBLE_TRANSLATIONS.find((m) => m.id === normalized);
  const versionCode = normalized.toUpperCase();
  if (!manifest) {
    return {
      versionCode,
      versionName: versionCode,
      requiresLicenseNotice: false,
      licenseNotice: null,
    };
  }
  const requiresLicenseNotice = manifest.license !== 'VERIFIED_FREE';
  return {
    versionCode,
    versionName: manifest.name,
    requiresLicenseNotice,
    licenseNotice: requiresLicenseNotice
      ? `${manifest.name} — ${licenseFallbackText}`
      : null,
  };
}

function normalizeWheelDelta(event: globalThis.WheelEvent): number {
  const dominant =
    Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ? event.deltaX
      : event.deltaY;
  if (event.deltaMode === 1) return dominant * 16;
  if (event.deltaMode === 2) return dominant * 120;
  return dominant;
}

function copyTextWithFallback(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => execCommandCopyFallback(text));
  }
  return Promise.resolve(execCommandCopyFallback(text));
}

function execCommandCopyFallback(text: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    document.body.appendChild(area);
    area.select();
    const ok =
      typeof document.execCommand === 'function' &&
      document.execCommand('copy');
    document.body.removeChild(area);
    return Boolean(ok);
  } catch {
    return false;
  }
}

interface RailActionItem {
  id: string;
  label: string;
  icon: Icon;
  onClick: () => void;
  active?: boolean;
  favorite?: boolean;
  favoriteBouncing?: boolean;
  disabled?: boolean;
  ariaPressed?: boolean;
  ariaExpanded?: boolean;
  swatchColor?: HighlightColorId | null;
  showSwatchDot?: boolean;
  dataFav?: 'true';
}

export default function VerseActionBar({
  bookId,
  chapter,
  verses,
  verseText,
  translationId,
  onClearSelection,
  onMemorize,
}: VerseActionBarProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();

  const book = BIBLE_BOOKS.find((b) => b.id === bookId);
  const lang = i18next.language?.split('-')[0] ?? 'fr';
  const bookName = book?.name?.[lang] ?? book?.name?.fr ?? bookId;

  const sortedVerses = useMemo(
    () => [...verses].sort((a, b) => a - b),
    [verses],
  );
  const verse = sortedVerses[0];
  const isMulti = sortedVerses.length > 1;
  const reference = formatSelectionReference(bookName, chapter, sortedVerses);
  const verseKeys = useMemo(
    () => sortedVerses.map((n) => `${bookId}:${chapter}:${n}`),
    [bookId, chapter, sortedVerses],
  );
  const verseKey = `${bookId}:${chapter}:${verse}`;
  const translation = translationId ?? DEFAULT_TRANSLATION_ID;
  const versionCode = translation.toUpperCase();

  const marks = useHighlightStore((s: HighlightState) => s.marks);
  const preferredColor = useHighlightStore(
    (s: HighlightState) => s.preferredColor,
  );
  const markVerses = useHighlightStore((s: HighlightState) => s.mark);
  const clearMarks = useHighlightStore((s: HighlightState) => s.clear);

  /** Couleur commune à toute la sélection, ou `null` si non surlignée / hétérogène. */
  const commonColor = useMemo<HighlightColorId | null>(() => {
    const colors = verseKeys.map((key) => marks[key]);
    if (colors.some((c) => c == null)) return null;
    return colors.every((c) => c === colors[0]) ? colors[0] : null;
  }, [marks, verseKeys]);

  const dockRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const swatchesRef = useRef<HTMLDivElement | null>(null);
  const highlightBtnRef = useRef<HTMLButtonElement | null>(null);

  const railFadeVars = useScrollFade(railRef, 24);
  const swatchesFadeVars = useScrollFade(swatchesRef, 20);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteSaved, setNoteSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [memorizeAdded, setMemorizeAdded] = useState(false);
  const [tagOpen, setTagOpen] = useState(false);
  const [tagName, setTagName] = useState('');
  const [tagSaving, setTagSaving] = useState(false);
  const [tagged, setTagged] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [imageFormat] = useState<VerseImageFormatId>('square');
  const [imageBg, setImageBg] = useState<VerseImageBackground>(
    SOBER_VERSE_BACKGROUND,
  );
  const [unsplashOpen, setUnsplashOpen] = useState(false);
  const [unsplashQuery, setUnsplashQuery] = useState('');
  const [imageUploadError, setImageUploadError] = useState('');
  const [imageExporting, setImageExporting] = useState(false);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const [favBounce, setFavBounce] = useState(false);
  const [rovingId, setRovingId] = useState<string>('memorize');
  const [swatchRovingId, setSwatchRovingId] = useState<HighlightColorId>(
    commonColor ?? preferredColor,
  );
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const memorizeNavTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const favBounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noteLoadedFor = useRef<string>('');
  const toolTrigger = useRef<HTMLElement | null>(null);

  const rememberTrigger = () => {
    toolTrigger.current = document.activeElement as HTMLElement;
  };
  const restoreTrigger = (event: Event) => {
    if (toolTrigger.current?.isConnected) {
      event.preventDefault();
      toolTrigger.current.focus();
    }
  };

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (memorizeNavTimerRef.current) clearTimeout(memorizeNavTimerRef.current);
      if (favBounceTimerRef.current) clearTimeout(favBounceTimerRef.current);
    },
    [],
  );

  // Aligne la pastille active au centre du rail de surlignage à l'ouverture.
  useEffect(() => {
    if (!paletteOpen) return;
    const targetColor = commonColor ?? preferredColor;
    setSwatchRovingId(targetColor);
    const sw = swatchesRef.current;
    if (!sw) return;
    const appliedEl = sw.querySelector<HTMLElement>(
      `.hl-swatch[data-hl="${targetColor}"]`,
    );
    appliedEl?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [paletteOpen, commonColor, preferredColor]);

  // Molette verticale → défilement horizontal du rail d'actions et de la palette
  // (listener non-passif isolant le lecteur biblique parent).
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const onNativeWheel = (event: globalThis.WheelEvent) => {
      if (event.ctrlKey) return;
      const targetNode = event.target instanceof Element ? event.target : null;
      const inSwatches = Boolean(targetNode?.closest('.verse-bar-sw'));
      const inBar = Boolean(targetNode?.closest('.verse-bar'));
      if (!inSwatches && !inBar) return;

      const scroller = inSwatches ? swatchesRef.current : railRef.current;
      const canScrollOrUnmeasured =
        !scroller ||
        scroller.scrollWidth === 0 ||
        scroller.scrollWidth > scroller.clientWidth;

      if (!canScrollOrUnmeasured && !inSwatches && !inBar) return;

      event.preventDefault();
      event.stopPropagation();

      const delta = normalizeWheelDelta(event);
      if (delta === 0 || !scroller) return;

      if (scroller.scrollWidth >= scroller.clientWidth) {
        scroller.scrollLeft += delta;
      }
    };
    dock.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => dock.removeEventListener('wheel', onNativeWheel);
  }, []);

  // Ferme la palette lors d'un clic extérieur au dock.
  useEffect(() => {
    if (!paletteOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const dock = dockRef.current;
      if (dock && event.target instanceof Node && !dock.contains(event.target)) {
        setPaletteOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [paletteOpen]);

  // Échap : ferme d'abord la palette ouverte (et rend le focus au bouton Surligner),
  // sinon vide la sélection.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || noteOpen || tagOpen || imageOpen) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      if (paletteOpen) {
        event.stopPropagation();
        setPaletteOpen(false);
        highlightBtnRef.current?.focus();
      } else if (onClearSelection) {
        event.stopPropagation();
        onClearSelection();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [noteOpen, tagOpen, imageOpen, paletteOpen, onClearSelection]);

  useEffect(() => {
    let cancelled = false;
    getMemorizationService()
      .getMemorizedRecord(bookId, chapter, verse, translation)
      .then((rec) => {
        if (cancelled) return;
        setIsFavorite(rec?.favorite ?? false);
      })
      .catch(() => {
        if (!cancelled) setIsFavorite(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, verse, translation]);

  useEffect(() => {
    eventBus.emit({
      id: crypto.randomUUID(),
      type: DomainEventTypes.VERSE_SELECTED,
      timestamp: Date.now(),
      payload: {
        bookId,
        chapterNumber: chapter,
        verseNumber: verse,
        referenceDisplay: reference,
      },
    });
    setNoteOpen(false);
    setNoteSaved(false);
    setCopied(false);
    setMemorizeAdded(false);
    setTagOpen(false);
    setTagName('');
    setTagged(false);
    setImageOpen(false);
  }, [bookId, chapter, verse, reference]);

  const handleToolbarKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== 'ArrowRight' &&
      event.key !== 'ArrowLeft' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    ) {
      return;
    }
    const toolbar = toolbarRef.current;
    if (!toolbar) return;
    const buttons = Array.from(
      toolbar.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
    );
    if (buttons.length === 0) return;

    const currentIdx = buttons.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    if (currentIdx < 0) return;

    event.preventDefault();
    let nextIdx = currentIdx;
    if (event.key === 'Home') {
      nextIdx = 0;
    } else if (event.key === 'End') {
      nextIdx = buttons.length - 1;
    } else {
      const isRtl =
        typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
      const step = (event.key === 'ArrowRight' ? 1 : -1) * (isRtl ? -1 : 1);
      nextIdx = (currentIdx + step + buttons.length) % buttons.length;
    }

    const next = buttons[nextIdx];
    const nextRoving = next?.getAttribute('data-roving-id');
    if (nextRoving) setRovingId(nextRoving);
    next?.focus();
    next?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  };

  const handleSwatchesKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    const buttons = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        'button:not(:disabled)',
      ),
    );
    const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (idx < 0) return;
    event.preventDefault();
    const isRtl =
      typeof document !== 'undefined' && document.documentElement.dir === 'rtl';
    const step = (event.key === 'ArrowRight' ? 1 : -1) * (isRtl ? -1 : 1);
    const next = buttons[(idx + step + buttons.length) % buttons.length];
    const hl = next?.getAttribute('data-hl') as HighlightColorId | null;
    if (hl) setSwatchRovingId(hl);
    next?.focus();
    next?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  };

  const applyColor = (color: HighlightColorId) => {
    if (commonColor === color) {
      clearMarks(verseKeys);
    } else {
      markVerses(verseKeys, color);
    }
    setPaletteOpen(false);
    highlightBtnRef.current?.focus();
  };

  const formattedCopyPayload = useMemo(
    () =>
      verseText
        ? `« ${verseText} » — ${reference} (${versionCode})`
        : `${reference} (${versionCode})`,
    [verseText, reference, versionCode],
  );

  const deepLinkUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://versyflow.app';
    const params = new URLSearchParams({
      verse: String(verse),
      translation,
    });
    return `${origin}/bible/explorer/${encodeURIComponent(bookId)}/${chapter}?${params.toString()}`;
  }, [bookId, chapter, verse, translation]);

  const copyToClipboard = async () => {
    if (!verseText && !reference) return;
    const ok = await copyTextWithFallback(formattedCopyPayload);
    if (ok) {
      setCopied(true);
      showToast(t('bible.verseCopiedToast', 'Verset copié avec sa référence'));
      setTimeout(() => setCopied(false), 1500);
    } else {
      showToast(
        t('bible.verseCopyFailedToast', 'Impossible de copier automatiquement'),
      );
    }
  };

  const shareVerse = async () => {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({
          title: reference,
          text: formattedCopyPayload,
          url: deepLinkUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        /* share unsupported or rejected — fall back to copying link */
      }
    }
    const ok = await copyTextWithFallback(`${formattedCopyPayload}\n${deepLinkUrl}`);
    if (ok) {
      showToast(t('bible.verseLinkCopiedToast', 'Lien du verset copié'));
    } else {
      showToast(
        t('bible.verseCopyFailedToast', 'Impossible de copier automatiquement'),
      );
    }
  };

  const attribution = useMemo(
    () =>
      resolveVerseImageAttribution(
        translation,
        t('bible.verseLicenseNotice', 'Texte soumis à licence — usage personnel'),
      ),
    [translation, t],
  );

  const activePreviewUrl = useMemo(
    () =>
      imageLoadFailed ? null : resolveBackgroundPreviewUrl(imageBg, imageFormat),
    [imageBg, imageFormat, imageLoadFailed],
  );

  const filteredUnsplash = useMemo(
    () => filterUnsplashBackgrounds(unsplashQuery),
    [unsplashQuery],
  );

  const directUnsplashCandidate = useMemo(
    () => parseDirectUnsplashUrl(unsplashQuery),
    [unsplashQuery],
  );

  const handleUploadImageFile = async (file: File | undefined) => {
    if (!file) return;
    setImageUploadError('');
    try {
      const uploaded = await decodeUploadedVerseImage(
        file,
        t('bible.verseImagePersonal', 'Image personnelle'),
      );
      setImageLoadFailed(false);
      setImageBg(uploaded);
      setUnsplashOpen(false);
    } catch {
      setImageUploadError(
        t(
          'bible.verseImageFileError',
          'Choisissez une image JPEG, PNG ou WebP de moins de 10 Mo.',
        ),
      );
    }
  };

  const exportVerseImage = async () => {
    if (typeof document === 'undefined' || imageExporting) return;
    setImageExporting(true);
    try {
      if (document.fonts && typeof document.fonts.ready?.then === 'function') {
        try {
          await document.fonts.ready;
        } catch {
          /* ignore font readiness failure */
        }
      }

      const fmt = VERSE_IMAGE_FORMATS[imageFormat];
      const rootStyles = getComputedStyle(document.documentElement);
      const bgStart =
        rootStyles.getPropertyValue('--surface').trim() ||
        rootStyles.getPropertyValue('--gc').trim() ||
        rootStyles.getPropertyValue('--color-surface').trim();
      const bgEnd =
        rootStyles.getPropertyValue('--bg').trim() ||
        rootStyles.getPropertyValue('--color-background').trim();
      const themeInk =
        rootStyles.getPropertyValue('--tx').trim() ||
        rootStyles.getPropertyValue('--color-text-primary').trim();
      const themeMuted =
        rootStyles.getPropertyValue('--mut').trim() ||
        rootStyles.getPropertyValue('--color-text-secondary').trim() ||
        themeInk;
      const borderTone =
        rootStyles.getPropertyValue('--bd').trim() ||
        rootStyles.getPropertyValue('--color-border').trim() ||
        themeMuted;
      const photoInk =
        rootStyles.getPropertyValue('--verse-photo-ink').trim() || themeInk;
      const photoMuted =
        rootStyles.getPropertyValue('--verse-photo-muted').trim() || themeMuted;
      const scrimTop =
        rootStyles.getPropertyValue('--verse-photo-scrim-top').trim() || bgEnd;
      const scrimBottom =
        rootStyles.getPropertyValue('--verse-photo-scrim-bottom').trim() || bgEnd;

      const loadedImg = activePreviewUrl
        ? await loadCanvasImage(activePreviewUrl)
        : null;

      const paintScene = (usePhoto: boolean): HTMLCanvasElement | null => {
        const canvas = document.createElement('canvas');
        canvas.width = fmt.width;
        canvas.height = fmt.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        const hasPhoto = Boolean(usePhoto && loadedImg);
        if (hasPhoto && loadedImg) {
          drawCoverImage(ctx, loadedImg, fmt.width, fmt.height);
          const scrim = ctx.createLinearGradient(0, 0, 0, fmt.height);
          scrim.addColorStop(0, scrimTop);
          scrim.addColorStop(0.5, scrimTop);
          scrim.addColorStop(1, scrimBottom);
          ctx.fillStyle = scrim;
          ctx.fillRect(0, 0, fmt.width, fmt.height);
        } else {
          const grad = ctx.createLinearGradient(0, 0, fmt.width, fmt.height);
          grad.addColorStop(0, bgStart || bgEnd);
          grad.addColorStop(1, bgEnd || bgStart);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, fmt.width, fmt.height);
        }

        const ink = hasPhoto ? photoInk : themeInk;
        const muted = hasPhoto ? photoMuted : themeMuted;
        const marginX = 132;
        const maxMeasureWidth = fmt.width - marginX * 2;

        ctx.strokeStyle = hasPhoto ? ink : borderTone;
        ctx.globalAlpha = hasPhoto ? 0.22 : 0.35;
        ctx.lineWidth = 2;
        ctx.strokeRect(64, 64, fmt.width - 128, fmt.height - 128);
        ctx.globalAlpha = 1;

        ctx.fillStyle = muted;
        ctx.font = '600 23px Inter, system-ui, sans-serif';
        ctx.fillText(t('common.appName', 'VersyFlow').toUpperCase(), marginX, 148);

        const quote = `« ${verseText || reference} »`;
        const words = quote.split(/\s+/);
        let fontSize = 44;
        let lineHeight = 64;
        let lines: string[] = [];

        for (const candidateSize of [44, 38, 34, 30]) {
          fontSize = candidateSize;
          lineHeight = Math.round(candidateSize * 1.46);
          ctx.font = `italic ${fontSize}px Lora, Georgia, serif`;
          const wrapped: string[] = [];
          let currentLine = '';
          for (const word of words) {
            const candidate = currentLine ? `${currentLine} ${word}` : word;
            if (ctx.measureText(candidate).width > maxMeasureWidth && currentLine) {
              wrapped.push(currentLine);
              currentLine = word;
            } else {
              currentLine = candidate;
            }
          }
          if (currentLine) wrapped.push(currentLine);
          lines = wrapped;
          if (wrapped.length <= 9) break;
        }

        const visibleLines = lines.slice(0, 12);
        ctx.fillStyle = ink;
        ctx.font = `italic ${fontSize}px Lora, Georgia, serif`;
        const startY = Math.max(
          240,
          fmt.height / 2 - ((visibleLines.length - 1) * lineHeight) / 2,
        );
        visibleLines.forEach((line, i) => {
          ctx.fillText(line, marginX, startY + i * lineHeight);
        });

        const hasCredit = Boolean(hasPhoto && imageBg.credit);
        const refY =
          fmt.height -
          (attribution.licenseNotice || hasCredit ? 156 : 126);

        ctx.fillStyle = ink;
        ctx.font = '600 28px Inter, system-ui, sans-serif';
        ctx.fillText(
          `${reference} · ${attribution.versionCode}`,
          marginX,
          refY,
        );

        const subFooter = attribution.licenseNotice || (hasCredit ? imageBg.credit : null);
        if (subFooter) {
          ctx.fillStyle = muted;
          ctx.font = '400 20px Inter, system-ui, sans-serif';
          ctx.fillText(subFooter, marginX, fmt.height - 114);
        }

        return canvas;
      };

      let canvas = paintScene(true);
      if (!canvas) return;
      let dataUrl: string;
      try {
        dataUrl = canvas.toDataURL('image/png');
      } catch {
        canvas = paintScene(false);
        if (!canvas) return;
        dataUrl = canvas.toDataURL('image/png');
      }

      const fileName = `${reference
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase()}.png`;
      const link = document.createElement('a');
      link.download = fileName || 'versyflow-verset.png';
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setImageOpen(false);
      showToast(t('bible.verseImageSavedToast', 'Image enregistrée'));
    } finally {
      setImageExporting(false);
    }
  };

  const openNote = async () => {
    if (!noteOpen) {
      if (noteLoadedFor.current !== verseKey) {
        setNoteText(await getVerseNote(bookId, chapter, verse));
        noteLoadedFor.current = verseKey;
      }
    }
    setNoteOpen(true);
  };

  const saveNote = async () => {
    await saveVerseNote(bookId, chapter, verse, noteText);
    setNoteSaved(true);
    setTimeout(() => setNoteOpen(false), 350);
  };

  const tagVerse = async () => {
    if (tagName.trim().length === 0) {
      navigate(`/semantic/verse?verseRef=${encodeURIComponent(verseKey)}`);
      return;
    }
    setTagSaving(true);
    try {
      await getSemanticService().saveVerseTag({
        verseKey,
        conceptId: crypto.randomUUID(),
        canonicalName: tagName.trim(),
        role: 'PRIMARY',
        locale: i18next.language,
        bridgeId: crypto.randomUUID(),
      });
      setTagged(true);
      setTimeout(() => {
        navigate(`/semantic/verse?verseRef=${encodeURIComponent(verseKey)}`);
      }, 400);
    } catch {
      navigate(`/semantic/verse?verseRef=${encodeURIComponent(verseKey)}`);
    } finally {
      setTagSaving(false);
    }
  };

  const toggleFavoriteAction = async () => {
    if (favLoading) return;
    setFavLoading(true);
    const next = !isFavorite;
    setIsFavorite(next);

    if (next && !reducedMotion) {
      setFavBounce(true);
      if (favBounceTimerRef.current) clearTimeout(favBounceTimerRef.current);
      favBounceTimerRef.current = setTimeout(() => setFavBounce(false), 400);
    } else {
      setFavBounce(false);
    }

    try {
      const svc = getMemorizationService();
      const existing = await svc.getMemorizedRecord(
        bookId,
        chapter,
        verse,
        translation,
      );
      if (existing) {
        await svc.toggleFavorite(existing.id, next);
      } else {
        const { getFsrsEngine } = await import('@/services/fsrs-factory');
        const fsrs = getFsrsEngine();
        const fsrsState = await fsrs.newState(0);
        const initialRecord = {
          bookId,
          chapterNumber: chapter,
          verseNumber: verse,
          endVerse: undefined,
          translationId: translation,
          bibleVerseReference: reference,
          bibleVerseText: verseText ?? '',
          verseTexts: verseText ? [verseText] : [],
          status: 'new' as const,
          fsrsState,
          nextReviewAt: 0,
          createdAt: Date.now(),
          lastReviewedAt: null,
          reviewCount: 0,
          totalReviewMinutes: 0,
          wordPerformance: [],
          favorite: next,
          tags: [],
        };
        const atomicSvc = svc as typeof svc & {
          mutateMemorizedRecordAtomically?: (
            coords: {
              bookId: string;
              chapterNumber: number;
              verseNumber: number;
              translationId: string;
            },
            mutator: (current: typeof existing) => Promise<{
              nextRecord: typeof initialRecord;
              result: null;
            }>,
          ) => Promise<unknown>;
        };
        if (typeof atomicSvc.mutateMemorizedRecordAtomically === 'function') {
          await atomicSvc.mutateMemorizedRecordAtomically(
            {
              bookId,
              chapterNumber: chapter,
              verseNumber: verse,
              translationId: translation,
            },
            (liveCurrent) =>
              Promise.resolve({
                nextRecord: liveCurrent
                  ? { ...liveCurrent, favorite: next }
                  : initialRecord,
                result: null,
              }),
          );
        } else {
          await svc.saveMemorizedRecord(initialRecord);
        }
      }
      eventBus.emit({
        id: crypto.randomUUID(),
        type: DomainEventTypes.FAVORITE_TOGGLED,
        timestamp: Date.now(),
        payload: {
          recordId: `${bookId}:${chapter}:${verse}:${translation}`,
          favorite: next,
        },
      });
    } catch (e) {
      setIsFavorite(!next);
      setFavBounce(false);
      showToast(
        t('bible.verseFavoriteErrorToast', 'Impossible de mettre à jour le favori'),
      );
      console.error('[VerseActionBar] favorite toggle failed:', e);
    } finally {
      setFavLoading(false);
    }
  };

  const countLabel = isMulti
    ? t('bible.selectionCount', {
        count: sortedVerses.length,
        defaultValue: '{{count}} versets',
      })
    : null;

  const handleMemorizeClick = () => {
    setMemorizeAdded(true);
    showToast(
      t('bible.verseMemorizeAddedToast', 'Ajouté aux versets à mémoriser'),
    );
    if (onMemorize) {
      onMemorize();
      return;
    }
    const params = new URLSearchParams();
    params.set('bookId', bookId);
    params.set('chapter', String(chapter));
    params.set('verses', sortedVerses.join(','));
    if (translationId) params.set('translationId', translationId);
    if (memorizeNavTimerRef.current) clearTimeout(memorizeNavTimerRef.current);
    memorizeNavTimerRef.current = setTimeout(() => {
      navigate(`/memorization/workspace?${params.toString()}`);
    }, 260);
  };

  const highlightLabel = t('settings.verseBar.highlight', 'Surligner');
  const copyLabel = copied
    ? t('settings.verseBar.copied', 'Copié')
    : t('settings.verseBar.copy', 'Copier');
  const noteLabel = t('settings.verseBar.note', 'Note');
  const tagLabel = t('settings.verseBar.tag', 'Taguer');
  const compareLabel = t('settings.verseBar.compare', 'Comparer');
  const favoriteLabel = t('settings.verseBar.favorite', 'Favori');
  const imageLabel = t('bible.verseBarImage', 'Image');
  const shareLabel = t('bible.verseBarShare', 'Partager');
  const closeLabel = t('common.close', 'Fermer');
  const memorizeLabel = memorizeAdded
    ? t('bible.verseMemorizeAdded', 'Ajouté')
    : t('settings.verseBar.memorize', 'Mémoriser');

  /**
   * Liste ordonnée des 8 actions du rail défilant (2.3) :
   * ajouter une action plus tard = ajouter une entrée ici, sans toucher au layout.
   */
  const railActions: RailActionItem[] = [
    {
      id: 'highlight',
      label: highlightLabel,
      icon: Highlighter,
      ariaExpanded: paletteOpen,
      active: paletteOpen,
      swatchColor: commonColor,
      showSwatchDot: true,
      onClick: () => {
        setTagOpen(false);
        setNoteOpen(false);
        setImageOpen(false);
        setPaletteOpen((open) => !open);
      },
    },
    {
      id: 'copy',
      label: copyLabel,
      icon: Copy,
      active: copied,
      onClick: () => void copyToClipboard(),
    },
    {
      id: 'note',
      label: noteLabel,
      icon: Note,
      active: noteOpen || noteSaved,
      onClick: () => {
        rememberTrigger();
        setPaletteOpen(false);
        setTagOpen(false);
        setImageOpen(false);
        void openNote();
      },
    },
    {
      id: 'tag',
      label: tagLabel,
      icon: Tag,
      active: tagOpen || tagged,
      onClick: () => {
        rememberTrigger();
        setPaletteOpen(false);
        setNoteOpen(false);
        setImageOpen(false);
        setTagOpen((open) => !open);
      },
    },
    {
      id: 'compare',
      label: compareLabel,
      icon: ArrowLeftRight,
      onClick: () =>
        navigate(
          `/comparison/translation?bookId=${bookId}&chapter=${chapter}&verse=${verse}`,
        ),
    },
    {
      id: 'favorite',
      label: favoriteLabel,
      icon: isFavorite ? HeartFilled : Heart,
      ariaPressed: isFavorite,
      disabled: favLoading,
      favorite: isFavorite,
      favoriteBouncing: favBounce,
      dataFav: isFavorite ? 'true' : undefined,
      onClick: () => void toggleFavoriteAction(),
    },
    {
      id: 'image',
      label: imageLabel,
      icon: ImageIcon,
      active: imageOpen,
      onClick: () => {
        rememberTrigger();
        setPaletteOpen(false);
        setNoteOpen(false);
        setTagOpen(false);
        setImageOpen(true);
      },
    },
    {
      id: 'share',
      label: shareLabel,
      icon: Share,
      onClick: () => void shareVerse(),
    },
  ];

  return (
    <>
      <div
        ref={dockRef}
        className="verse-bar-dock"
        data-reduced-motion={reducedMotion ? 'true' : undefined}
      >
        {/* Palette flottante défilante des 20 teintes de surlignage */}
        <div
          className={cn('verse-bar-sw', paletteOpen && 'is-open')}
          role="toolbar"
          aria-orientation="horizontal"
          aria-label={t('bible.highlightColor', 'Couleur de surlignage')}
          aria-hidden={!paletteOpen || undefined}
          onKeyDown={handleSwatchesKeyDown}
        >
          <div
            ref={swatchesRef}
            className="verse-bar-swatches vf-scroll-fade-x"
            style={swatchesFadeVars}
          >
            {HIGHLIGHT_THEMES.map(({ id: color, labelKey }) => {
              const applied = commonColor === color;
              const name = t(labelKey, color);
              const swatchAria = applied
                ? `${name} — ${t('bible.highlightRemove', 'retirer')}`
                : name;
              return (
                <Tooltip key={color} label={name} disabled={!paletteOpen}>
                  <button
                    type="button"
                    tabIndex={
                      paletteOpen ? (swatchRovingId === color ? 0 : -1) : -1
                    }
                    onFocus={() => setSwatchRovingId(color)}
                    onClick={() => applyColor(color)}
                    aria-label={swatchAria}
                    aria-pressed={applied}
                    className={cn(
                      'hl-swatch',
                      `hl-${color}`,
                      applied && 'is-applied',
                    )}
                    data-hl={color}
                  />
                </Tooltip>
              );
            })}
          </div>
        </div>

        {/* Capsule flottante principale (52px) : [référence] [Mémoriser] | [rail 242px] | [croix] */}
        <div
          ref={toolbarRef}
          role="toolbar"
          aria-orientation="horizontal"
          aria-label={t(
            'bible.verseActionsToolbar',
            'Actions sur le verset sélectionné',
          )}
          onKeyDown={handleToolbarKeyDown}
          className="verse-bar"
        >
          <span className="verse-bar-reference" title={reference}>
            <span
              className="verse-bar-indicator"
              data-hl={commonColor ?? undefined}
              aria-hidden="true"
            />
            <span className="verse-bar-reference-text">{reference}</span>
            {countLabel && (
              <span className="verse-bar-count">{countLabel}</span>
            )}
          </span>

          <button
            type="button"
            data-roving-id="memorize"
            tabIndex={rovingId === 'memorize' ? 0 : -1}
            onFocus={() => setRovingId('memorize')}
            onClick={handleMemorizeClick}
            className="verse-action-btn is-primary verse-bar-cta"
          >
            <span className="verse-action-icon" aria-hidden="true">
              <DuoIcon icon={memorizeAdded ? Check : Sparkles} size={16} />
            </span>
            <span className="verse-bar-cta-label">{memorizeLabel}</span>
          </button>

          <span className="verse-bar-divider" aria-hidden="true" />

          <div
            ref={railRef}
            className="verse-bar-rail vf-scroll-fade-x"
            style={railFadeVars}
          >
            {railActions.map((action) => (
              <Tooltip
                key={action.id}
                label={action.label}
                disabled={action.id === 'highlight' && paletteOpen}
              >
                <button
                  ref={action.id === 'highlight' ? highlightBtnRef : undefined}
                  type="button"
                  data-roving-id={action.id}
                  data-action={action.id}
                  data-fav={action.dataFav}
                  tabIndex={rovingId === action.id ? 0 : -1}
                  onFocus={() => setRovingId(action.id)}
                  aria-label={action.label}
                  aria-expanded={action.ariaExpanded}
                  aria-pressed={action.ariaPressed}
                  disabled={action.disabled}
                  onClick={action.onClick}
                  className={cn(
                    'verse-action-btn',
                    action.active && 'is-active',
                    action.favorite && 'is-favorite',
                    action.favoriteBouncing && 'is-bouncing',
                  )}
                >
                  <span
                    className="verse-action-icon"
                    data-hl={
                      action.showSwatchDot
                        ? (action.swatchColor ?? undefined)
                        : undefined
                    }
                    aria-hidden="true"
                  >
                    <DuoIcon icon={action.icon} size={20} />
                    {action.showSwatchDot && (
                      <span
                        className={cn(
                          'verse-action-swatch-dot',
                          action.swatchColor != null && 'is-visible',
                        )}
                      />
                    )}
                  </span>
                </button>
              </Tooltip>
            ))}
          </div>

          {onClearSelection && (
            <>
              <span className="verse-bar-divider" aria-hidden="true" />
              <Tooltip label={closeLabel}>
                <button
                  type="button"
                  data-roving-id="close"
                  tabIndex={rovingId === 'close' ? 0 : -1}
                  onFocus={() => setRovingId('close')}
                  onClick={onClearSelection}
                  aria-label={closeLabel}
                  className="verse-action-btn is-muted verse-bar-close"
                >
                  <span className="verse-action-icon" aria-hidden="true">
                    <DuoIcon icon={Close} size={20} />
                  </span>
                </button>
              </Tooltip>
            </>
          )}
        </div>
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <div
            role="status"
            aria-live="polite"
            className={cn('verse-bar-toast', toastMsg && 'is-visible')}
          >
            {toastMsg ?? ''}
          </div>,
          document.body,
        )}

      <Dialog open={tagOpen} onOpenChange={setTagOpen}>
        <DialogContent
          className="reader-tool-dialog"
          onCloseAutoFocus={restoreTrigger}
        >
          <DialogTitle>{t('settings.verseBar.tag', 'Taguer')}</DialogTitle>
          <DialogDescription>
            {reference}
            {isMulti
              ? ` · ${t('bible.firstSelectedVerse', 'Premier verset de la sélection')}`
              : ''}
          </DialogDescription>
          <div className="verse-bar-field">
            <p className="verse-bar-field-title">
              {t(
                'settings.verseBar.tagTo',
                'Taguer ce verset avec le concept',
              )}
            </p>
            <input
              autoFocus
              type="text"
              aria-label={t(
                'settings.verseBar.tagTo',
                'Taguer ce verset avec le concept',
              )}
              value={tagName}
              onChange={(e) => {
                setTagName(e.target.value);
                setTagged(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void tagVerse();
              }}
              placeholder={t(
                'settings.verseBar.tagPlaceholder',
                'ex. foi, pardon, Éternel…',
              )}
              className="verse-bar-input"
            />
            <div className="verse-bar-field-actions">
              <button
                type="button"
                className="verse-bar-ghost"
                onClick={() => setTagOpen(false)}
              >
                {t('common.cancel', 'Annuler')}
              </button>
              <button
                type="button"
                onClick={() => void tagVerse()}
                disabled={tagSaving}
                className="verse-bar-primary"
              >
                {tagSaving
                  ? t('common.saving', 'Enregistrement…')
                  : t('common.save', 'Enregistrer')}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={noteOpen} onOpenChange={setNoteOpen}>
        <DialogContent
          className="reader-tool-dialog"
          onCloseAutoFocus={restoreTrigger}
        >
          <DialogTitle>
            {t('bible.noteTitle', 'Note personnelle')}
          </DialogTitle>
          <DialogDescription>
            {reference}
            {isMulti
              ? ` · ${t('bible.firstSelectedVerse', 'Premier verset de la sélection')}`
              : ''}
          </DialogDescription>
          <div className="verse-bar-field">
            <div className="verse-bar-field-head">
              <p className="verse-bar-field-title">
                {t('bible.noteTitle', 'Note personnelle')} — {reference}
              </p>
              {noteSaved ? (
                <span className="verse-bar-saved">
                  <DuoIcon icon={Check} size={16} />{' '}
                  {t('common.saved', 'Enregistré')}
                </span>
              ) : null}
            </div>
            <textarea
              autoFocus
              value={noteText}
              onChange={(e) => {
                setNoteText(e.target.value);
                setNoteSaved(false);
              }}
              aria-label={t('bible.noteTitle', 'Note personnelle')}
              rows={5}
              placeholder={t(
                'bible.notePlaceholder',
                'Écrivez une note sur ce verset...',
              )}
              className="verse-bar-textarea"
            />
            <div className="verse-bar-field-actions">
              <button
                type="button"
                className="verse-bar-ghost"
                onClick={() => setNoteOpen(false)}
              >
                {t('common.cancel', 'Annuler')}
              </button>
              <button
                type="button"
                onClick={() => void saveNote()}
                className="verse-bar-primary"
              >
                {t('common.save', 'Enregistrer')}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={imageOpen} onOpenChange={setImageOpen}>
        <DialogContent
          className="reader-tool-dialog verse-image-dialog"
          onCloseAutoFocus={restoreTrigger}
        >
          <DialogTitle className="verse-image-dialog-title">
            {t('bible.verseImagePreview', 'Aperçu de l’image du verset')}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {reference}
          </DialogDescription>

          <div
            className="verse-image-card"
            data-format={imageFormat}
            data-has-photo={activePreviewUrl ? 'true' : undefined}
          >
            {activePreviewUrl && (
              <>
                <img
                  src={activePreviewUrl}
                  alt=""
                  crossOrigin={
                    activePreviewUrl.startsWith('data:')
                      ? undefined
                      : 'anonymous'
                  }
                  className="verse-image-bg-photo"
                  onError={() => setImageLoadFailed(true)}
                />
                <span className="verse-image-scrim" aria-hidden="true" />
              </>
            )}
            <div className="verse-image-layer">
              <span className="verse-image-brand">
                {t('common.appName', 'VersyFlow').toUpperCase()}
              </span>
              <p className="verse-image-quote">
                {`« ${verseText || reference} »`}
              </p>
              <div className="verse-image-footer">
                <span className="verse-image-ref">
                  {reference} · {attribution.versionCode}
                </span>
                {attribution.licenseNotice ? (
                  <span className="verse-image-license">
                    {attribution.licenseNotice}
                  </span>
                ) : activePreviewUrl && imageBg.credit ? (
                  <span className="verse-image-credit">{imageBg.credit}</span>
                ) : null}
              </div>
            </div>
          </div>

          <input
            ref={imageFileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            aria-label={t('bible.verseImageImport', 'Importer une image')}
            onChange={(e) => {
              void handleUploadImageFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div
            className="verse-image-sources"
            role="group"
            aria-label={t('bible.verseImageBackground', 'Fond de l’image')}
          >
            <button
              type="button"
              aria-pressed={imageBg.kind === 'sober' && !unsplashOpen}
              className="verse-image-source-btn"
              onClick={() => {
                setImageBg(SOBER_VERSE_BACKGROUND);
                setImageLoadFailed(false);
                setImageUploadError('');
                setUnsplashOpen(false);
              }}
            >
              <span>{t('bible.verseImageSober', 'Sobre')}</span>
            </button>
            <button
              type="button"
              aria-pressed={imageBg.kind === 'unsplash' || unsplashOpen}
              aria-expanded={unsplashOpen}
              className="verse-image-source-btn"
              onClick={() => {
                setImageUploadError('');
                setUnsplashOpen((prev) => !prev);
              }}
            >
              <DuoIcon icon={SearchIcon} size={16} />
              <span>{'Unsplash'}</span>
            </button>
            <button
              type="button"
              aria-pressed={imageBg.kind === 'upload'}
              className="verse-image-source-btn"
              onClick={() => imageFileInputRef.current?.click()}
            >
              <DuoIcon icon={UploadIcon} size={16} />
              <span>{t('bible.verseImageImportShort', 'Importer')}</span>
            </button>
          </div>

          {imageUploadError && (
            <p role="alert" className="verse-image-error">
              {imageUploadError}
            </p>
          )}

          {unsplashOpen && (
            <div className="verse-unsplash-panel">
              <div className="verse-unsplash-search">
                <DuoIcon icon={SearchIcon} size={16} />
                <input
                  type="search"
                  value={unsplashQuery}
                  onChange={(e) => setUnsplashQuery(e.target.value)}
                  placeholder={t(
                    'bible.verseUnsplashPlaceholder',
                    'Rechercher sur Unsplash (montagne, lumière, mer…) ou coller un lien Unsplash',
                  )}
                  aria-label={t(
                    'bible.verseUnsplashSearchAria',
                    'Rechercher une photo Unsplash',
                  )}
                />
              </div>

              {directUnsplashCandidate && (
                <button
                  type="button"
                  className="verse-unsplash-url-btn"
                  onClick={() => {
                    setImageLoadFailed(false);
                    setImageBg(directUnsplashCandidate);
                    setUnsplashOpen(false);
                  }}
                >
                  {t(
                    'bible.verseUnsplashUseUrl',
                    'Utiliser ce lien photo Unsplash',
                  )}
                </button>
              )}

              {filteredUnsplash.length > 0 ? (
                <div className="verse-unsplash-grid">
                  {filteredUnsplash.map((item) => {
                    const selected = imageBg.id === item.id;
                    const label = lang === 'en' ? item.titleEn : item.title;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={selected}
                        aria-label={label}
                        className="verse-unsplash-thumb"
                        onClick={() => {
                          setImageLoadFailed(false);
                          setImageBg(item);
                        }}
                      >
                        <img
                          src={item.thumbUrl ?? item.landscapeUrl}
                          alt=""
                          loading="lazy"
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : !directUnsplashCandidate ? (
                <p className="verse-unsplash-empty">
                  {t(
                    'bible.verseUnsplashEmpty',
                    'Aucune photo trouvée pour cette recherche.',
                  )}
                </p>
              ) : null}
            </div>
          )}

          <div className="verse-bar-field-actions">
            <button
              type="button"
              className="verse-bar-ghost"
              onClick={() => setImageOpen(false)}
            >
              {t('common.close', 'Fermer')}
            </button>
            <button
              type="button"
              disabled={imageExporting}
              onClick={() => void exportVerseImage()}
              className="verse-bar-primary"
            >
              <DuoIcon icon={DownloadIcon} size={16} />
              <span>{t('common.save', 'Enregistrer')}</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
