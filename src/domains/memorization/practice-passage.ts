/** Exact source text, with real verse boundaries, shared by practice modes. */
export interface PracticeVerse {
  number: number;
  text: string;
}
export interface RevealStep {
  verseNumber: number;
  text: string;
}

export function splitVerseInOrder(text: string): string[] {
  if (!text.trim()) return [];
  const boundaries = [...text.matchAll(/[,;:.!?…]\s+/gu)].map(
    (match) => match.index + match[0].length,
  );
  const phrases: string[] = [];
  let start = 0;
  for (const end of boundaries) {
    phrases.push(text.slice(start, end));
    start = end;
  }
  if (start < text.length) phrases.push(text.slice(start));
  if (phrases.length > 1) {
    const size = Math.ceil(phrases.length / 4);
    return Array.from({ length: Math.ceil(phrases.length / size) }, (_, i) =>
      phrases.slice(i * size, (i + 1) * size).join(''),
    );
  }
  // No punctuation: contiguous groups, never round-robin distribution.
  const words = text.match(/\s*\S+\s*/gu) ?? [];
  const size = Math.max(1, Math.ceil(words.length / 3));
  return Array.from({ length: Math.ceil(words.length / size) }, (_, i) =>
    words.slice(i * size, (i + 1) * size).join(''),
  );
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
          ? (verse.text.match(/\s*\S+\s*/gu) ?? [])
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
