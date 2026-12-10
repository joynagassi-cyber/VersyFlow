/**
 * Surlignages → texte des versets.
 *
 * Le store `highlight-store` ne garde que des clés (`bookId:ch:verse`) et une
 * couleur : c'est la donnée exacte dont le lecteur a besoin, rien de plus.
 * Un écran de relecture, lui, doit montrer la phrase. Ce hook fait la seule
 * chose qui manquait : regrouper les clés par chapitre, charger chaque
 * chapitre **une fois** (`loadBibleChapter`, déjà utilisé par le lecteur) et
 * rendre un verset par clé, avec sa couleur.
 *
 * Contraintes tenues :
 *   - une requête par chapitre, pas une par verset ;
 *   - les clés USFM (`jhn`) sont normalisées vers les identifiants du corpus
 *     (`joh`) avant lecture, comme partout ailleurs ;
 *   - le plafond `MAX_HIGHLIGHT_VERSE_KEYS` évite d'ouvrir soixante fichiers
 *     parce qu'un import a déposé un millier de clés ;
 *   - un chapitre introuvable ne casse pas la liste : le verset s'affiche
 *     avec sa référence et `text: null`.
 */

import { useEffect, useState } from 'react';
import { loadBibleChapter } from '@/services/bible-text-service';
import { normalizeVerseKey } from '@/hooks/useSemanticTags';
import { useHighlightStore, type HighlightColorId } from '@/store/highlight-store';
import { useSettingsStore } from '@/store/settings-store';

/** Nombre de surlignages relus (au-delà, la liste s'arrête là). */
export const MAX_HIGHLIGHT_VERSE_KEYS = 60;

export interface HighlightedVerse {
  /** Clé normalisée (`joh:3:16`). */
  key: string;
  color: HighlightColorId;
  bookId: string;
  chapter: number;
  verse: number;
  /** Texte dans la traduction active ; `null` tant qu'il n'est pas lisible. */
  text: string | null;
}

interface ParsedKey {
  key: string;
  bookId: string;
  chapter: number;
  verse: number;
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

/** Dernier surlignage d'abord : `marks` conserve l'ordre d'insertion. */
function newestFirst(marks: Record<string, HighlightColorId>): string[] {
  return Object.keys(marks)
    .reverse()
    .slice(0, MAX_HIGHLIGHT_VERSE_KEYS);
}

export function useHighlightedVerses(): {
  verses: HighlightedVerse[];
  loading: boolean;
  total: number;
} {
  const marks = useHighlightStore((s) => s.marks);
  const translationId = useSettingsStore((s) => s.bibleTranslation);
  const [texts, setTexts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const total = Object.keys(marks).length;
  const keys = newestFirst(marks);

  useEffect(() => {
    const keys = newestFirst(marks);
    if (keys.length === 0) {
      setTexts({});
      setLoading(false);
      return;
    }

    let cancelled = false;
    // Regroupement par chapitre : une lecture couvre tous ses versets.
    const chapters = new Map<string, { bookId: string; chapter: number }>();
    for (const raw of keys) {
      const parsed = parseKey(raw);
      if (!parsed) continue;
      chapters.set(`${parsed.bookId}:${parsed.chapter}`, {
        bookId: parsed.bookId,
        chapter: parsed.chapter,
      });
    }

    setLoading(true);
    void (async () => {
      const next: Record<string, string> = {};
      await Promise.all(
        [...chapters.values()].map(async ({ bookId, chapter }) => {
          try {
            const data = await loadBibleChapter(translationId, bookId, chapter);
            if (!data) return;
            for (const verse of data.verses) {
              const key = normalizeVerseKey(`${bookId}:${chapter}:${verse.number}`);
              if (verse.text && verse.text.trim().length > 0) next[key] = verse.text;
            }
          } catch {
            // Chapitre non livré dans cette traduction : on garde la référence.
          }
        }),
      );
      if (cancelled) return;
      setTexts(next);
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [marks, translationId]);

  const verses: HighlightedVerse[] = [];
  for (const raw of keys) {
    const parsed = parseKey(raw);
    if (!parsed) continue;
    verses.push({
      key: parsed.key,
      color: marks[raw] ?? 'gold',
      bookId: parsed.bookId,
      chapter: parsed.chapter,
      verse: parsed.verse,
      text: texts[parsed.key] ?? null,
    });
  }

  return { verses, loading, total };
}
