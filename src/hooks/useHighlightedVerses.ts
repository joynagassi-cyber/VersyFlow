/**
 * Surlignages → texte des versets.
 *
 * Le hook regroupe les clés par traduction et chapitre, puis lit chaque
 * chapitre demandé une seule fois. Les entrées récentes (horodatées) sont
 * d'abord ; les anciennes entrées sans métadonnées restent en ordre d'insertion
 * inverse après elles. La liste est paginée par lots, sans plafond global.
 */

import { useEffect, useMemo, useState } from 'react';
import { loadBibleChapter } from '@/services/bible-text-service';
import { normalizeVerseKey } from '@/hooks/useSemanticTags';
import {
  useHighlightStore,
  type HighlightColorId,
  type HighlightDetails,
} from '@/store/highlight-store';
import { useSettingsStore } from '@/store/settings-store';

/** Nombre d'entrées affichées et chargées par lot ; il n'y a pas de plafond global. */
export const HIGHLIGHT_PAGE_SIZE = 60;

export interface HighlightedVerse {
  /** Clé normalisée (`joh:3:16`) pour l'affichage et l'ouverture du lecteur. */
  key: string;
  /** Clé exacte du store (peut être un alias USFM) pour le retrait. */
  storageKey: string;
  color: HighlightColorId;
  bookId: string;
  chapter: number;
  verse: number;
  /** Texte lu dans `translationId` ; `null` tant qu'il n'est pas disponible. */
  text: string | null;
  /** Traduction du texte rendu ; les anciennes données utilisent la traduction active. */
  translationId: string;
  /** Date absente pour les surlignages créés avant le format v3. */
  createdAt: number | null;
}

interface ParsedKey {
  key: string;
  bookId: string;
  chapter: number;
  verse: number;
}

interface ChapterRequest {
  cacheKey: string;
  translationId: string;
  bookId: string;
  chapter: number;
}

function parseKey(raw: string): ParsedKey | null {
  const match = /^([a-z0-9]+):(\d+):(\d+)$/i.exec(raw);
  if (!match) return null;
  const bookId = match[1].toLowerCase();
  const chapter = Number(match[2]);
  const verse = Number(match[3]);
  if (!Number.isFinite(chapter) || !Number.isFinite(verse)) return null;
  // La clé normalisée porte l'identifiant du corpus (`jhn` → `joh`) : c'est
  // lui qu'il faut pour lire le chapitre et pour ouvrir le lecteur.
  const key = normalizeVerseKey(`${bookId}:${chapter}:${verse}`);
  return {
    key,
    bookId: key.slice(0, key.indexOf(':')),
    chapter,
    verse,
  };
}

function hasTimestamp(detail: HighlightDetails | undefined): detail is HighlightDetails & {
  createdAt: number;
} {
  return (
    typeof detail?.createdAt === 'number' &&
    Number.isFinite(detail.createdAt) &&
    detail.createdAt >= 0
  );
}

/** Dates connues d'abord par ordre décroissant ; les anciennes suivent l'insertion. */
function newestFirst(
  marks: Record<string, HighlightColorId>,
  details: Record<string, HighlightDetails>,
): string[] {
  return Object.keys(marks)
    .map((key, index) => ({
      key,
      index,
      createdAt: hasTimestamp(details[key]) ? details[key].createdAt : null,
    }))
    .sort((a, b) => {
      if (a.createdAt !== null && b.createdAt !== null) {
        return b.createdAt - a.createdAt || b.index - a.index;
      }
      if (a.createdAt !== null) return -1;
      if (b.createdAt !== null) return 1;
      return b.index - a.index;
    })
    .map(({ key }) => key);
}

function chapterCacheKey(translationId: string, bookId: string, chapter: number): string {
  return JSON.stringify([translationId, bookId, chapter]);
}

export function useHighlightedVerses(): {
  verses: HighlightedVerse[];
  loading: boolean;
  total: number;
  hasMore: boolean;
  showMore: () => void;
} {
  const marks = useHighlightStore((s) => s.marks);
  const details = useHighlightStore((s) => s.details);
  const activeTranslationId = useSettingsStore((s) => s.bibleTranslation);
  const [visibleCount, setVisibleCount] = useState(HIGHLIGHT_PAGE_SIZE);
  const [chapterTexts, setChapterTexts] = useState<Record<string, Record<number, string> | null>>(
    {},
  );
  const [loading, setLoading] = useState(false);

  const total = Object.keys(marks).length;
  const orderedKeys = useMemo(() => newestFirst(marks, details), [marks, details]);
  const keys = useMemo(() => orderedKeys.slice(0, visibleCount), [orderedKeys, visibleCount]);

  useEffect(() => {
    const requests = new Map<string, ChapterRequest>();
    for (const raw of keys) {
      const parsed = parseKey(raw);
      if (!parsed) continue;
      const translationId = details[raw]?.translationId ?? activeTranslationId;
      const cacheKey = chapterCacheKey(translationId, parsed.bookId, parsed.chapter);
      requests.set(cacheKey, {
        cacheKey,
        translationId,
        bookId: parsed.bookId,
        chapter: parsed.chapter,
      });
    }

    const missing = [...requests.values()].filter(
      (request) => !Object.prototype.hasOwnProperty.call(chapterTexts, request.cacheKey),
    );
    if (missing.length === 0) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void Promise.all(
      missing.map(async (request) => {
        try {
          const data = await loadBibleChapter(
            request.translationId,
            request.bookId,
            request.chapter,
          );
          const verses: Record<number, string> = {};
          for (const verse of data?.verses ?? []) {
            if (verse.text && verse.text.trim().length > 0) verses[verse.number] = verse.text;
          }
          return [request.cacheKey, data ? verses : null] as const;
        } catch {
          // Chapitre non livré dans cette traduction : la référence reste affichée.
          return [request.cacheKey, null] as const;
        }
      }),
    ).then((loaded) => {
      if (cancelled) return;
      setChapterTexts((current) => ({ ...current, ...Object.fromEntries(loaded) }));
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [marks, details, activeTranslationId, keys, chapterTexts]);

  const verses: HighlightedVerse[] = [];
  for (const raw of keys) {
    const parsed = parseKey(raw);
    if (!parsed) continue;
    const translationId = details[raw]?.translationId ?? activeTranslationId;
    const text =
      chapterTexts[chapterCacheKey(translationId, parsed.bookId, parsed.chapter)]?.[parsed.verse] ??
      null;
    verses.push({
      key: parsed.key,
      storageKey: raw,
      color: marks[raw] ?? 'gold',
      bookId: parsed.bookId,
      chapter: parsed.chapter,
      verse: parsed.verse,
      text,
      translationId,
      createdAt: hasTimestamp(details[raw]) ? details[raw].createdAt : null,
    });
  }

  return {
    verses,
    loading,
    total,
    hasMore: keys.length < orderedKeys.length,
    showMore: () => setVisibleCount((current) => current + HIGHLIGHT_PAGE_SIZE),
  };
}
