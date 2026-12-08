/** Exact source text, with real verse boundaries, shared by practice modes. */
export interface PracticeVerse {
  number: number;
  text: string;
}
export interface RevealStep {
  verseNumber: number;
  text: string;
}

/** Fin de phrase : point, point d'interrogation/exclamation, équivalents non latins. */
const SENTENCE_BOUNDARY = /[.!?…。！？।॥។៕؟]+[»”’"'’)\]】]*\s*/gu;

/** Fin de proposition : virgule, point-virgule, deux-points, tiret cadratin. */
const CLAUSE_BOUNDARY = /[,;:，、；：]\s*|[—–]\s*/gu;

/** Budget de mots par groupe quand aucune ponctuation ne suffit (révéler, masquer). */
export const GROUP_MAX_WORDS = 12;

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

/** Nombre d'unités lisibles (mots, ou caractères pour les écritures sans espaces). */
function countUnits(text: string): number {
  return splitWordLikeUnits(text).length;
}

interface CharRange {
  start: number;
  end: number;
}

/** Coupe le texte aux frontières détectées, sans jamais retirer un caractère. */
function rangesFromCuts(length: number, cuts: readonly number[]): CharRange[] {
  const ranges: CharRange[] = [];
  let start = 0;
  for (const end of [...new Set(cuts)].sort((a, b) => a - b)) {
    if (end <= start || end > length) continue;
    ranges.push({ start, end });
    start = end;
  }
  if (start < length) ranges.push({ start, end: length });
  return ranges;
}

function boundaryCuts(text: string, pattern: RegExp): number[] {
  const cuts: number[] = [];
  for (const match of text.matchAll(pattern)) {
    const end = (match.index ?? 0) + match[0].length;
    if (end <= 0 || end >= text.length) continue;
    // « 1.5 » ou « 3.14 » n'est pas une fin de phrase.
    if (
      match[0].startsWith('.') &&
      /\d/.test(text[(match.index ?? 0) - 1] ?? '') &&
      /\d/.test(text[end] ?? '')
    ) {
      continue;
    }
    cuts.push(end);
  }
  return cuts;
}

/** Répartit équitablement en groupes d'au plus `maxWords` unités. */
function splitByWordBudget(text: string, maxWords: number): CharRange[] {
  const units = splitWordLikeUnits(text);
  if (units.length <= maxWords) return [{ start: 0, end: text.length }];
  const groupCount = Math.ceil(units.length / maxWords);
  const groupSize = Math.ceil(units.length / groupCount);
  const ranges: CharRange[] = [];
  let offset = 0;
  for (let index = 0; index < units.length; index += groupSize) {
    const slice = units.slice(index, index + groupSize).join('');
    ranges.push({ start: offset, end: offset + slice.length });
    offset += slice.length;
  }
  if (offset < text.length) {
    ranges[ranges.length - 1].end = text.length;
  }
  return ranges;
}

/**
 * Groupe une phrase trop longue : d'abord aux virgules (propositions entières),
 * puis, si une proposition dépasse encore le budget, par nombre de mots.
 */
function splitSentence(text: string, maxWords: number): CharRange[] {
  const clauses = rangesFromCuts(
    text.length,
    boundaryCuts(text, CLAUSE_BOUNDARY),
  );
  if (clauses.length <= 1) return splitByWordBudget(text, maxWords);

  const groups: CharRange[] = [];
  let current: CharRange | null = null;
  let currentUnits = 0;

  for (const clause of clauses) {
    const units = countUnits(text.slice(clause.start, clause.end));
    if (units > maxWords) {
      if (current) {
        groups.push(current);
        current = null;
        currentUnits = 0;
      }
      for (const part of splitByWordBudget(
        text.slice(clause.start, clause.end),
        maxWords,
      )) {
        groups.push({ start: clause.start + part.start, end: clause.start + part.end });
      }
      continue;
    }
    if (current && currentUnits + units > maxWords) {
      groups.push(current);
      current = null;
      currentUnits = 0;
    }
    if (!current) {
      current = { start: clause.start, end: clause.end };
      currentUnits = units;
    } else {
      current.end = clause.end;
      currentUnits += units;
    }
  }
  if (current) groups.push(current);
  return groups;
}

/**
 * Découpe un verset en groupes contigus, dans l'ordre exact du texte.
 *
 * 1. une phrase = un groupe ;
 * 2. phrase trop longue : groupes de propositions (virgules, points-virgules…) ;
 * 3. proposition encore trop longue ou texte sans ponctuation : groupes de
 *    `maxWords` unités, répartis équitablement.
 *
 * Aucun caractère n'est perdu : `splitVerseInOrder(t).join('') === t`.
 */
export function splitVerseInOrder(
  text: string,
  maxWords: number = GROUP_MAX_WORDS,
): string[] {
  if (!text.trim()) return [];
  const budget = Math.max(2, Math.floor(maxWords));
  const sentences = rangesFromCuts(
    text.length,
    boundaryCuts(text, SENTENCE_BOUNDARY),
  );
  const parts: string[] = [];
  for (const sentence of sentences) {
    const slice = text.slice(sentence.start, sentence.end);
    if (countUnits(slice) <= budget) {
      parts.push(slice);
      continue;
    }
    for (const range of splitSentence(slice, budget)) {
      parts.push(slice.slice(range.start, range.end));
    }
  }
  return parts.filter((part) => part.length > 0);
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
