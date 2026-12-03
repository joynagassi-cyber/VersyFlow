/**
 * Alignment structure for word comparison results
 */
interface WordAlignment {
  correct: Array<{ position: number; word: string }>;
  missing: Array<{ position: number; word: string }>;
  extra: Array<{ position: number; word: string }>;
  substituted: Array<{ position: number; expected: string; got: string }>;
  transpositions: Array<{ first: number; second: number }>;
}
export type { WordAlignment };

/**
 * Result of a written-recall comparison (P0.1 WRITING RECALL).
 *
 * `wordDiffs` is a deterministic LCS-based alignment:
 *  - `correct` — word present in both (position = index in the expected verse)
 *  - `wrong` — the expected word was replaced by a different word
 *  - `missing` — expected word absent from the written text
 *  - `extra` — word present in the written text but not in the verse
 *            (position = index within the written text)
 *
 * `matchScore` is the LCS length normalised over the expected word count
 * (0..1). No LLM, no network, no new dependency.
 */
export interface WrittenRecallResult {
  /** Similarity score in [0, 1] — LCS length / expected word count. */
  matchScore: number;
  /** Total words in the expected verse. */
  wordCount: number;
  /** One entry per expected word, in verse order, plus trailing extras. */
  wordDiffs: Array<{
    word: string;
    type: 'correct' | 'wrong' | 'missing' | 'extra';
    /** Index of this word in the expected verse (extras: in the written text). */
    position: number;
  }>;
}

export interface WordOccurrenceOutcome {
  /** 0-based index in the whitespace-delimited surface tokens of the verse */
  wordIndex: number;
  /** Original surface token (including attached punctuation if any) */
  surfaceWord: string;
  /** Normalized lexical key for occurrence grouping */
  normalizedWord: string;
  /** 1-based occurrence number of this normalized word within the verse */
  occurrenceIndex: number;
  /** Total number of times this normalized word appears in the verse */
  totalOccurrences: number;
  /** Whether this specific occurrence was matched in sequence */
  matched: boolean;
}

export interface WordOccurrenceDiagnostic {
  outcomes: WordOccurrenceOutcome[];
  accuracy: number;
  repeatedOccurrenceMisses: number;
}

/**
 * Comparison Engine — Compare user answer against expected verse
 * Returns structured diagnostic for UI, FSRS adjustment, and user feedback
 * See docs/22-comparison-engine-spec.md
 */

import type { VerificationResult } from './entities';
export type { VerificationResult } from './entities';

function stripAccidentalLeadingVerseNumber(userInput: string, expectedVerse: string): string {
  const trimmedInput = (userInput ?? '').trim();
  const trimmedExpected = (expectedVerse ?? '').trim();
  // Only strip a leading numeric verse marker (e.g. "16 Car Dieu...") when
  // the expected verse itself does NOT start with that number.
  if (/^\d{1,3}[\s.:)\]-]+\S/.test(trimmedInput) && !/^\d/.test(trimmedExpected)) {
    return trimmedInput.replace(/^\d{1,3}[\s.:)\]-]+/, '');
  }
  return userInput ?? '';
}

/**
 * ComparisonEngine — Pure domain logic for text comparison
 * No external dependencies — fully testable in isolation
 */
export class ComparisonEngine {
  /**
   * Compare the user's input against the expected verse text
   * Returns a structured verification result with word-level analysis
   */
  compare(userInput: string, expectedVerse: string): VerificationResult {
    const cleanedInput = stripAccidentalLeadingVerseNumber(userInput, expectedVerse);
    const normalizedExpected = this.normalize(expectedVerse);
    const normalizedInput = this.normalize(cleanedInput);

    const expectedWords = this.tokenize(normalizedExpected);
    const providedWords = this.tokenize(normalizedInput);

    // Alignment — find matches, missing, extra, substitutions, and transpositions
    const alignment = this.alignWords(expectedWords, providedWords);

    // Calculate similarity score
    const score = this.calculateSimilarityScore(alignment, expectedWords.length);

    // Analyze strong and fragile portions of the verse
    const { strongPortions, fragilePortions } = this.analyzePortions(alignment, expectedWords.length);

    return {
      score,
      wordCount: expectedWords.length,
      correctWords: alignment.correct.map(c => c.word),
      missingWords: alignment.missing.map(m => m.word),
      extraWords: alignment.extra.map(e => e.word),
      substitutedWords: alignment.substituted.map(s => ({
        expected: s.expected,
        got: s.got,
      })),
      characterDiffs: [], // Future: character-level diff
      strongPortions,
      fragilePortions,
      userInput,
    };
  }

  /**
   * Compare a verse written from memory against the expected verse text.
   *
   * P0.1 WRITING RECALL: deterministic LCS word diff.
   * Pure and synchronous. Public for unit testing.
   */
  compareWrittenRecall(written: string, expected: string): WrittenRecallResult {
    const cleanedWritten = stripAccidentalLeadingVerseNumber(written, expected);
    const expectedWords = this.tokenize(this.normalize(expected));
    const writtenWords = this.tokenize(this.normalize(cleanedWritten));

    const lcs = this.lcsLength(expectedWords, writtenWords);
    const wordDiffs: WrittenRecallResult['wordDiffs'] = [];

    // Traceback over the LCS table (recomputed lazily, word-level so
    // memory stays O(len^2) of the verse — small and bounded).
    const diff = this.diffWords(expectedWords, writtenWords);
    for (const step of diff) {
      if (step.kind === 'equal') {
        wordDiffs.push({
          word: expectedWords[step.i],
          type: 'correct',
          position: step.i,
        });
      } else if (step.kind === 'substitute') {
        wordDiffs.push({
          word: expectedWords[step.i],
          type: 'wrong',
          position: step.i,
        });
      } else if (step.kind === 'delete') {
        // Expected word absent from the written text.
        wordDiffs.push({
          word: expectedWords[step.i],
          type: 'missing',
          position: step.i,
        });
      } else {
        // Word in the written text that is not part of the verse.
        wordDiffs.push({
          word: writtenWords[step.j],
          type: 'extra',
          position: step.j,
        });
      }
    }

    return {
      matchScore: expectedWords.length === 0 ? 1 : lcs / expectedWords.length,
      wordCount: expectedWords.length,
      wordDiffs,
    };
  }

  /**
   * LCS length between two word arrays (case-insensitive, on normalized
   * words). O(n*m) dynamic programming.
   * Public for unit testing.
   */
  lcsLength(expected: string[], written: string[]): number {
    const a = expected.map((w) => w.toLowerCase());
    const b = written.map((w) => w.toLowerCase());
    const prev = new Array<number>(b.length + 1).fill(0);
    for (let i = 1; i <= a.length; i++) {
      const cur = [0];
      for (let j = 1; j <= b.length; j++) {
        cur[j] = a[i - 1] === b[j - 1]
          ? prev[j - 1] + 1
          : Math.max(prev[j], cur[j - 1]);
      }
      prev.splice(0, prev.length, ...cur);
    }
    return prev[b.length];
  }

  /**
   * Word-level diff steps from an LCS alignment (a = expected, b = written).
   * `substitute` pairs one delete + one insert that face each other so the
   * UI can render "expected word → what was written" as a single wrong chip.
   * Public for unit testing.
   */
  diffWords(
    a: string[],
    b: string[],
  ): Array<
    | { kind: 'equal'; i: number; j: number }
    | { kind: 'substitute'; i: number; j: number }
    | { kind: 'delete'; i: number }
    | { kind: 'insert'; j: number }
  > {
    type Step =
      | { kind: 'equal'; i: number; j: number }
      | { kind: 'substitute'; i: number; j: number }
      | { kind: 'delete'; i: number }
      | { kind: 'insert'; j: number };

    const la = a.map((w) => w.toLowerCase());
    const lb = b.map((w) => w.toLowerCase());
    const n = la.length;
    const m = lb.length;

    // dp[i][j] = LCS length of la[i..n] × lb[j..m]
    const dp: number[][] = Array.from({ length: n + 1 }, () =>
      new Array<number>(m + 1).fill(0),
    );
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] =
          la[i] === lb[j]
            ? dp[i + 1][j + 1] + 1
            : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }

    // Tie-breaking rule: at a position where the words differ, prefer to
    // PAIR the expected word with the written word (substitution) unless
    // doing so would break a future equality. This keeps the diff calm:
    // "le monde" vs "la terre" renders as two substitutions, not one
    // deletion + one insertion.
    const steps: Step[] = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (la[i] === lb[j]) {
        steps.push({ kind: 'equal', i, j });
        i++;
        j++;
      } else if (
        // Substitution: pair la[i] with lb[j] only when doing so still
        // preserves the optimal LCS — the pairing must itself be part of
        // an optimal alignment (dp[i][j] = dp[i+1][j+1] + 1) AND no
        // optimal alignment of the remainder avoids pairing
        // la[i+1]/lb[j+1] with each other. This keeps the diff calm
        // ("le monde" vs "la terre" → two substitutions, "a b" vs "b a"
        // → two substitutions) while never sacrificing a future equality
        // ("Dieu a tant" vs "Dieu tant aimé" → 'a' stays missing,
        // 'aimé' stays extra).
        dp[i + 1][j + 1] + 1 === dp[i][j] &&
        dp[i + 1][j + 1] === dp[i + 1][j] &&
        dp[i + 1][j + 1] === dp[i][j + 1]
      ) {
        steps.push({ kind: 'substitute', i, j });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        steps.push({ kind: 'delete', i });
        i++;
      } else {
        steps.push({ kind: 'insert', j });
        j++;
      }
    }
    while (i < n) {
      steps.push({ kind: 'delete', i });
      i++;
    }
    while (j < m) {
      steps.push({ kind: 'insert', j });
      j++;
    }

    // Safety: collapse any residual adjacent delete + insert pairs (can
    // only occur at the very tail of the sequences) into substitutions.
    const merged: Step[] = [];
    let k = 0;
    while (k < steps.length) {
      const s = steps[k];
      const next = steps[k + 1];
      if (
        s &&
        s.kind === 'delete' &&
        next &&
        next.kind === 'insert'
      ) {
        merged.push({ kind: 'substitute', i: s.i, j: next.j });
        k += 2;
      } else {
        merged.push(s);
        k++;
      }
    }
    return merged;
  }

  /**
   * Normalize text: lowercase, trim, remove punctuation, normalize whitespace
   * Public for unit testing.
   *
   * Apostrophes (ASCII `'` and typographic U+2018/U+2019) are replaced by a
   * space — not removed — so `l'homme` and `L'Éternel` stay two tokens
   * (`l homme`) instead of merging into `lhomme`/`l’eternel`, which would
   * break the LCS word alignment and inflate false negatives. The USFM
   * adapter normalises every apostrophe to U+2019 (`’`), which is why the
   * typographic variants are part of the class.
   */
  normalize(text: string): string {
    if (!text) return '';
    return text
      .normalize('NFKC')
      .toLowerCase()
      .replace(/œ/g, 'oe')
      .replace(/æ/g, 'ae')
      .replace(/['‘’ʼ`]/g, ' ') // Apostrophes (ASCII + typographic + modifier) → space
      .replace(/[—–―−]/g, ' ') // Em/en dashes → space so compound clauses separate cleanly
      .replace(/[.,;:!?"«»“”‹›()[\]{}]/g, '') // Remove remaining punctuation
      .replace(/[\s\u00A0\u202F]+/g, ' ') // Normalize standard + non-breaking whitespace
      .trim();
  }

  /**
   * Split text into words, filtering empty strings
   * Public for unit testing.
   */
  tokenize(text: string): string[] {
    if (!text) return [];
    return text.split(' ').filter(w => w.length > 0);
  }

  /**
   * Align expected vs provided words with deterministic occurrence multiplicity:
   * - Exact positional matches consume 1 occurrence first.
   * - Remaining occurrences in `provided` distinguish displaced words (`substituted`)
   *   from genuinely omitted occurrences (`missing`), even when a word repeats
   *   multiple times in the same verse (e.g. Jean 1:1, Ésaïe 6:3).
   * - Repeated identical adjacent words (`"saint saint"`) are never misflagged
   *   as transpositions.
   */
  alignWords(expected: string[], provided: string[]): WordAlignment {
    const alignment: WordAlignment = {
      correct: [],
      missing: [],
      extra: [],
      substituted: [],
      transpositions: [],
    };

    const expectedLower = expected.map(w => w.toLowerCase());
    const providedLower = provided.map(w => w.toLowerCase());

    // Detect true adjacent transpositions (requires distinct swapped tokens)
    for (let i = 0; i < Math.min(expectedLower.length, providedLower.length) - 1; i++) {
      if (
        expectedLower[i] !== expectedLower[i + 1] &&
        expectedLower[i] === providedLower[i + 1] &&
        expectedLower[i + 1] === providedLower[i]
      ) {
        alignment.transpositions.push({ first: i, second: i + 1 });
        i++; // Advance past the swapped pair so overlapping 3-grams aren't double-counted
      }
    }

    // Build remaining occurrence pool of non-positionally-matched provided words
    const remainingProvided = new Map<string, number>();
    for (let j = 0; j < providedLower.length; j++) {
      const isDirectMatch = j < expectedLower.length && expectedLower[j] === providedLower[j];
      if (!isDirectMatch) {
        remainingProvided.set(providedLower[j], (remainingProvided.get(providedLower[j]) ?? 0) + 1);
      }
    }

    // Positional alignment with per-occurrence consumption
    for (let i = 0; i < expectedLower.length; i++) {
      const expWord = expectedLower[i];
      const provWord = i < providedLower.length ? providedLower[i] : null;

      if (i < providedLower.length && expWord === provWord) {
        alignment.correct.push({ position: i, word: expected[i] });
      } else {
        const availableElsewhere = remainingProvided.get(expWord) ?? 0;
        if (availableElsewhere > 0 && i < providedLower.length) {
          remainingProvided.set(expWord, availableElsewhere - 1);
          alignment.substituted.push({
            position: i,
            expected: expected[i],
            got: provided[i] || '',
          });
        } else {
          alignment.missing.push({ position: i, word: expected[i] });
        }
      }
    }

    // Extra words: count occurrences in provided exceeding occurrences in expected
    const remainingExpected = new Map<string, number>();
    for (const w of expectedLower) {
      remainingExpected.set(w, (remainingExpected.get(w) ?? 0) + 1);
    }
    // First consume direct positional matches from remainingExpected so any excess
    // duplicate sits at the non-matching position
    const directMatchedProvidedIndices = new Set<number>();
    for (let j = 0; j < Math.min(expectedLower.length, providedLower.length); j++) {
      if (expectedLower[j] === providedLower[j]) {
        directMatchedProvidedIndices.add(j);
        remainingExpected.set(providedLower[j], (remainingExpected.get(providedLower[j]) ?? 1) - 1);
      }
    }
    for (let j = 0; j < providedLower.length; j++) {
      if (directMatchedProvidedIndices.has(j)) continue;
      const w = providedLower[j];
      const rem = remainingExpected.get(w) ?? 0;
      if (rem > 0) {
        remainingExpected.set(w, rem - 1);
      } else {
        alignment.extra.push({ position: j, word: provided[j] });
      }
    }

    return alignment;
  }

  /**
   * Evaluate every surface word token (0..N-1) of `expectedVerse` against `userInput`
   * using LCS sequence alignment, preserving exact occurrence indices (`1..K`) when
   * the same word appears multiple times in the verse.
   *
   * Used by `ModeWrite`, `recall-writing`, and `LocalMemorizationService` to update
   * `wordPerformance` per exact `wordIndex` (powering `ModeMask`'s `forgottenFirst`).
   */
  evaluateWordOccurrences(expectedVerse: string, userInput: string): WordOccurrenceDiagnostic {
    const surfaceTokens = (expectedVerse ?? '')
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0);
    if (surfaceTokens.length === 0) {
      return { outcomes: [], accuracy: 1, repeatedOccurrenceMisses: 0 };
    }

    const cleanedInput = stripAccidentalLeadingVerseNumber(userInput, expectedVerse);
    // Expand each surface token into its normalized sub-tokens (e.g. "l'homme" → ["l", "homme"])
    // while tracking which surface token index owns each sub-token.
    const flatExpected: string[] = [];
    const ownerSurfaceIndices: number[] = [];
    const surfaceLexicalKeys: string[] = [];

    surfaceTokens.forEach((surface, surfaceIdx) => {
      const subTokens = this.tokenize(this.normalize(surface));
      const lexicalKey = subTokens.join("'") || surface.toLowerCase();
      surfaceLexicalKeys.push(lexicalKey);
      for (const sub of subTokens) {
        flatExpected.push(sub);
        ownerSurfaceIndices.push(surfaceIdx);
      }
    });

    const flatWritten = this.tokenize(this.normalize(cleanedInput));
    const steps = this.diffWords(flatExpected, flatWritten);
    const subMatched = new Array<boolean>(flatExpected.length).fill(false);
    for (const step of steps) {
      if (step.kind === 'equal') {
        subMatched[step.i] = true;
      }
    }

    // A surface token is matched when all of its normalized sub-tokens matched
    // (punctuation-only surface tokens with 0 sub-tokens default to matched).
    const totalCounts = new Map<string, number>();
    for (const key of surfaceLexicalKeys) {
      totalCounts.set(key, (totalCounts.get(key) ?? 0) + 1);
    }

    const runningCounts = new Map<string, number>();
    const outcomes: WordOccurrenceOutcome[] = [];
    let matchedSurfaceCount = 0;
    let lexicallyScorableCount = 0;
    let repeatedOccurrenceMisses = 0;

    for (let sIdx = 0; sIdx < surfaceTokens.length; sIdx++) {
      const key = surfaceLexicalKeys[sIdx];
      const occIdx = (runningCounts.get(key) ?? 0) + 1;
      runningCounts.set(key, occIdx);
      const totalOcc = totalCounts.get(key) ?? 1;

      const ownedPositions: number[] = [];
      for (let fIdx = 0; fIdx < ownerSurfaceIndices.length; fIdx++) {
        if (ownerSurfaceIndices[fIdx] === sIdx) ownedPositions.push(fIdx);
      }

      const isPunctOnly = ownedPositions.length === 0;
      const matched = isPunctOnly ? true : ownedPositions.every((p) => subMatched[p]);
      if (!isPunctOnly) {
        lexicallyScorableCount++;
        if (matched) {
          matchedSurfaceCount++;
        } else if (totalOcc > 1) {
          repeatedOccurrenceMisses++;
        }
      }

      outcomes.push({
        wordIndex: sIdx,
        surfaceWord: surfaceTokens[sIdx],
        normalizedWord: key,
        occurrenceIndex: occIdx,
        totalOccurrences: totalOcc,
        matched,
      });
    }

    const accuracy =
      lexicallyScorableCount === 0 ? 1 : matchedSurfaceCount / lexicallyScorableCount;

    return {
      outcomes,
      accuracy,
      repeatedOccurrenceMisses,
    };
  }

  /**
   * Calculate similarity score based on aligned words
   * Public for unit testing.
   */
  calculateSimilarityScore(alignment: WordAlignment, totalWords: number): number {
    const correctCount = alignment.correct.length;
    return correctCount / Math.max(totalWords, 1);
  }

  /**
   * Analyze the verse into strong (consistently correct) and fragile (error-prone) portions
   * Based on the alignment of correct words
   * Public for unit testing.
   */
  analyzePortions(alignment: WordAlignment, totalWords: number): {
    strongPortions: Array<{ start: number; end: number; accuracy: number }>;
    fragilePortions: Array<{ start: number; end: number; accuracy: number }>;
  } {
    const correctPositions = new Set(alignment.correct.map(c => c.position));
    const strongPortions: Array<{ start: number; end: number; accuracy: number }> = [];
    const fragilePortions: Array<{ start: number; end: number; accuracy: number }> = [];

    let currentStart = 0;
    let currentCorrect = 0;

    for (let i = 0; i <= totalWords; i++) {
      const isCorrect = i < totalWords && correctPositions.has(i);

      if (isCorrect) {
        currentCorrect++;
      }

      // End of a portion segment (either wrong word or end of verse)
      if (!isCorrect || i === totalWords) {
        const length = i - currentStart || 1;
        const accuracy = currentCorrect / length;

        // Classify as strong (>=80% accurate) or fragile (<50% accurate)
        if (accuracy >= 0.8) {
          strongPortions.push({
            start: currentStart,
            end: i - 1,
            accuracy,
          });
        } else if (accuracy < 0.5) {
          fragilePortions.push({
            start: currentStart,
            end: i - 1,
            accuracy,
          });
        }

        currentStart = i;
        currentCorrect = 0;
      }
    }

    return { strongPortions, fragilePortions };
  }
}
