/** Exact source text, with real verse boundaries, shared by practice modes. */
export interface PracticeVerse {
  number: number;
  text: string;
}
export interface RevealStep {
  verseNumber: number;
  text: string;
}

const PHRASE_BOUNDARY =
  /(?:[，。！？；：、।॥។៕؟؛،۔]\s*|[,;:.!?…]\s+)/gu;

type Segment = { segment: string };
type SegmenterConstructor = new (
  locale: string,
  options: { granularity: 'word' | 'grapheme' },
) => { segment(input: string): Iterable<Segment> };

function getSegmenter(): SegmenterConstructor | null {
  const intlWithSegmenter = Intl as unknown as {
    Segmenter?: SegmenterConstructor;
  };
  return intlWithSegmenter.Segmenter ?? null;
}

function segment(
  text: string,
  granularity: 'word' | 'grapheme',
): string[] | null {
  const Segmenter = getSegmenter();
  if (!Segmenter) return null;
  try {
    return [...new Segmenter('und', { granularity }).segment(text)].map(
      (entry) => entry.segment,
    );
  } catch {
    return null;
  }
}

function splitWordLikeUnits(text: string): string[] {
  const whitespaceSeparated = text.match(/\s*\S+\s*/gu);
  if (whitespaceSeparated && whitespaceSeparated.length > 1) {
    return whitespaceSeparated;
  }
  return (
    segment(text, 'word') ??
    segment(text, 'grapheme') ??
    Array.from(text)
  );
}

function groupIntoContiguousChunks(
  units: readonly string[],
  maxChunks: number,
): string[] {
  if (units.length === 0) return [];
  const size = Math.max(1, Math.ceil(units.length / maxChunks));
  return Array.from({ length: Math.ceil(units.length / size) }, (_, i) =>
    units.slice(i * size, (i + 1) * size).join(''),
  );
}

export function splitVerseInOrder(text: string): string[] {
  if (!text.trim()) return [];
  const boundaries = [...text.matchAll(PHRASE_BOUNDARY)].map(
    (match) => match.index + match[0].length,
  );
  const phrases: string[] = [];
  let start = 0;
  for (const end of boundaries) {
    phrases.push(text.slice(start, end));
    start = end;
  }
  if (start < text.length) phrases.push(text.slice(start));
  if (phrases.length > 1) return groupIntoContiguousChunks(phrases, 4);
  // No phrase punctuation: divide contiguous word units, never round-robin.
  return groupIntoContiguousChunks(splitWordLikeUnits(text), 3);
}

export type RevealLevel = 'word' | 'phrase' | 'verse';
export function buildRevealSteps(
  verses: readonly PracticeVerse[],
  level: RevealLevel = 'phrase',
): RevealStep[] {
  return verses.flatMap((verse) => {
    const parts =
      level === 'verse'
        ? verse.text.trim()
          ? [verse.text]
          : []
        : level === 'word'
          ? splitWordLikeUnits(verse.text)
          : splitVerseInOrder(verse.text);
    return parts.map((text) => ({ verseNumber: verse.number, text }));
  });
}

/** A range or an explicit selection; no invalid range is silently truncated. */
export function parsePracticeSelection(value: string): number[] | null {
  const raw = value.trim();
  const range = /^(\d+)-(\d+)$/.exec(raw);
  if (range) {
    const start = Number(range[1]);
    const end = Number(range[2]);
    if (start < 1 || end < start || end - start > 199) return null;
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }
  if (!/^\d+(?:[.,]\d+)*$/.test(raw)) return null;
  const numbers = [...new Set(raw.split(/[.,]/).map(Number))].sort(
    (a, b) => a - b,
  );
  return numbers.length <= 200 &&
    numbers.every((number) => Number.isSafeInteger(number) && number > 0)
    ? numbers
    : null;
}
