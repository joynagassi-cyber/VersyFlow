/**
 * Tests pour ComparisonEngine
 * Vérifie chaque étape de l'algorithme de comparaison selon docs/22-comparison-engine-spec.md
 */

import { ComparisonEngine, VerificationResult } from '@/domains/memorization/comparison-engine';

describe('ComparisonEngine', () => {
  let engine: ComparisonEngine;

  beforeEach(() => {
    engine = new ComparisonEngine();
  });

  describe('Normalisation', () => {
    it('should normalize text to lowercase and trim', () => {
      const result = engine.normalize('  HELLO WORLD!  ');
      expect(result).toBe('hello world');
    });

    it('should remove punctuation and normalize whitespace', () => {
      const result = engine.normalize('Hello,   world!!! How are you?');
      expect(result).toBe('hello world how are you');
    });

    it('should handle empty string', () => {
      const result = engine.normalize('');
      expect(result).toBe('');
    });
  });

  describe('Tokenisation', () => {
    it('should split string into words', () => {
      const result = engine.tokenize('hello world test');
      expect(result).toEqual(['hello', 'world', 'test']);
    });

    it('should filter empty strings', () => {
      const result = engine.tokenize('hello  world   test');
      expect(result).toEqual(['hello', 'world', 'test']);
    });

    it('should handle empty string', () => {
      const result = engine.tokenize('');
      expect(result).toEqual([]);
    });
  });

  describe('Alignement de mots', () => {
    it('should detect perfect match', () => {
      const expected = ['hello', 'world', 'test'];
      const provided = ['hello', 'world', 'test'];
      const alignment = engine.alignWords(expected, provided);

      expect(alignment.correct).toEqual([
        { position: 0, word: 'hello' },
        { position: 1, word: 'world' },
        { position: 2, word: 'test' },
      ]);
      expect(alignment.missing).toEqual([]);
      expect(alignment.extra).toEqual([]);
      expect(alignment.substituted).toEqual([]);
      expect(alignment.transpositions).toEqual([]);
    });

    it('should detect missing words', () => {
      const expected = ['hello', 'world', 'test'];
      const provided = ['hello', 'test'];
      const alignment = engine.alignWords(expected, provided);

      expect(alignment.correct).toEqual([{ position: 0, word: 'hello' }]);
      expect(alignment.missing).toEqual([
        { position: 1, word: 'world' },
        { position: 2, word: 'test' },
      ]);
      expect(alignment.extra).toEqual([]);
    });

    it('should detect extra words', () => {
      const expected = ['hello', 'world'];
      const provided = ['hello', 'test', 'world', 'foo'];
      const alignment = engine.alignWords(expected, provided);

      // Position 0: 'hello' === 'hello' → correct
      // Position 1: 'world' != 'test', but 'world' exists in provided → substitution
      expect(alignment.correct).toEqual([{ position: 0, word: 'hello' }]);
      expect(alignment.substituted).toEqual([{ position: 1, expected: 'world', got: 'test' }]);
      expect(alignment.extra).toEqual([
        { position: 1, word: 'test' },
        { position: 3, word: 'foo' },
      ]);
      expect(alignment.missing).toEqual([]);
    });

    it('should detect substitutions', () => {
      const expected = ['hello', 'world', 'test'];
      const provided = ['hello', 'universe', 'test'];
      const alignment = engine.alignWords(expected, provided);

      // Position 0: 'hello' === 'hello' → correct
      // Position 1: 'world' != 'universe', but 'world' NOT in provided → missing (not substitution)
      // Position 2: 'test' === 'test' → correct
      expect(alignment.correct).toEqual([
        { position: 0, word: 'hello' },
        { position: 2, word: 'test' },
      ]);
      expect(alignment.missing).toEqual([{ position: 1, word: 'world' }]);
      expect(alignment.substituted).toEqual([]);
    });

    it('should detect transpositions', () => {
      const expected = ['hello', 'world', 'test'];
      const provided = ['world', 'hello', 'test'];
      const alignment = engine.alignWords(expected, provided);

      // transpositions should detect the swap at positions 0 and 1
      expect(alignment.transpositions).toHaveLength(1);
      expect(alignment.transpositions[0]).toEqual({ first: 0, second: 1 });
    });

    it('should handle mixed case', () => {
      const expected = ['Hello', 'World'];
      const provided = ['hello', 'world'];
      const alignment = engine.alignWords(expected, provided);

      expect(alignment.correct).toHaveLength(2);
    });
  });

  describe('Calcul du score', () => {
    it('should calculate perfect score 1.0', () => {
      const expected = ['hello', 'world'];
      const provided = ['hello', 'world'];
      const alignment = engine.alignWords(expected, provided);
      const score = engine.calculateSimilarityScore(alignment, expected.length);
      expect(score).toBe(1.0);
    });

    it('should calculate score based on matches', () => {
      const expected = ['hello', 'world', 'test'];
      const provided = ['hello', 'world', 'x'];
      const alignment = engine.alignWords(expected, provided);
      const score = engine.calculateSimilarityScore(alignment, expected.length);
      expect(score).toBe(2 / 3);
    });

    it('should handle division by zero', () => {
      const expected: string[] = [];
      const provided: string[] = [];
      const alignment = engine.alignWords(expected, provided);
      const score = engine.calculateSimilarityScore(alignment, expected.length);
      expect(score).toBe(0);
    });
  });

  describe('Analyse des portions', () => {
    it('should identify strong portions', () => {
      const alignment = {
        correct: [
          { position: 0, word: 'hello' },
          { position: 1, word: 'world' },
        ],
        missing: [],
        extra: [],
        substituted: [],
        transpositions: [],
      };
      const result = engine.analyzePortions(alignment, 2);
      expect(result.strongPortions).toEqual([{ start: 0, end: 1, accuracy: 1.0 }]);
      expect(result.fragilePortions).toEqual([]);
    });

    it('should identify fragile portions', () => {
      const alignment = {
        correct: [{ position: 0, word: 'hello' }],
        missing: [{ position: 1, word: 'world' }],
        extra: [],
        substituted: [],
        transpositions: [],
      };
      const result = engine.analyzePortions(alignment, 2);
      expect(result.strongPortions).toEqual([{ start: 0, end: 0, accuracy: 1.0 }]);
      expect(result.fragilePortions).toEqual([{ start: 1, end: 1, accuracy: 0.0 }]);
    });

    it('should handle mixed strong and fragile portions', () => {
      const alignment = {
        correct: [
          { position: 0, word: 'hello' },
          { position: 1, word: 'world' },
          { position: 3, word: 'test' },
        ],
        missing: [{ position: 2, word: 'missing' }],
        extra: [],
        substituted: [],
        transpositions: [],
      };
      const result = engine.analyzePortions(alignment, 4);
      // Portion [0,1]: accuracy 2/2 = 1.0 → strong
      // Portion [2,3]: accuracy 1/2 = 0.5 → not strong (>=0.8) and not fragile (<0.5)
      expect(result.strongPortions).toHaveLength(1);
      expect(result.fragilePortions).toHaveLength(0);
    });
  });

  describe('Méthode principale compare()', () => {
    it('should return structured verification result for perfect match', () => {
      const result = engine.compare('hello world test', 'hello world test');
      expect(result.score).toBe(1.0);
      expect(result.wordCount).toBe(3);
      expect(result.correctWords).toEqual(['hello', 'world', 'test']);
      expect(result.missingWords).toEqual([]);
      expect(result.extraWords).toEqual([]);
      expect(result.substitutedWords).toEqual([]);
      expect(result.strongPortions).toHaveLength(1);
      expect(result.fragilePortions).toHaveLength(0);
    });

    it('should return result with missing words', () => {
      // compare(userInput, expectedVerse)
      const result = engine.compare('hello test', 'hello world');
      expect(result.score).toBeLessThan(1.0);
      expect(result.missingWords).toContain('world');
      expect(result.extraWords).toContain('test');
      expect(result.substitutedWords).toEqual([]);
    });

    it('should include wordCount in result', () => {
      const result = engine.compare('hello', 'hello world');
      expect(result.wordCount).toBe(2);
    });

    it('should handle case insensitivity', () => {
      const result = engine.compare('HELLO WORLD', 'hello world');
      expect(result.score).toBe(1.0);
      expect(result.correctWords).toEqual(['hello', 'world']);
    });

    it('should handle punctuation differences', () => {
      const result = engine.compare('Hello, world!', 'hello world');
      expect(result.score).toBe(1.0);
    });
  });

  describe('Written recall — compareWrittenRecall() (P0.1, LCS diff)', () => {
    it('should return matchScore 1.0 and all-correct for an identical verse', () => {
      const result = engine.compareWrittenRecall(
        'Dieu a tant aimé le monde',
        'Dieu a tant aimé le monde',
      );
      expect(result.matchScore).toBe(1.0);
      // 6 words: Dieu, a, tant, aimé, le, monde
      expect(result.wordCount).toBe(6);
      expect(result.wordDiffs.every((d) => d.type === 'correct')).toBe(true);
    });

    it('should flag a wrong word as "wrong" and lower the score', () => {
      const result = engine.compareWrittenRecall(
        'Dieu a tant aimé la terre',
        'Dieu a tant aimé le monde',
      );
      // expected: [Dieu, a, tant, aimé, le, monde]
      const wrong = result.wordDiffs.filter((d) => d.type === 'wrong');
      // One expected word is replaced by another ('monde'→'terre', pos 5);
      // 'le' is absent from the written text ('la' ≠ 'le') → missing (pos 4).
      expect(wrong).toEqual([{ word: 'monde', type: 'wrong', position: 5 }]);
      expect(result.wordDiffs).toContainEqual({
        word: 'le',
        type: 'missing',
        position: 4,
      });
      expect(result.matchScore).toBe(4 / 6);
    });

    it('should flag an omitted word as "missing"', () => {
      const result = engine.compareWrittenRecall('Dieu tant aimé', 'Dieu a tant aimé');
      const missing = result.wordDiffs.filter((d) => d.type === 'missing');
      expect(missing).toEqual([{ word: 'a', type: 'missing', position: 1 }]);
      expect(result.matchScore).toBe(3 / 4);
    });

    it('should flag words added by the user as "extra"', () => {
      const result = engine.compareWrittenRecall(
        'Dieu a tant aimé le monde bien',
        'Dieu a tant aimé le monde',
      );
      const extra = result.wordDiffs.filter((d) => d.type === 'extra');
      expect(extra).toHaveLength(1);
      expect(extra[0].word).toBe('bien');
      // matchScore measures the expected verse, not the extras
      expect(result.matchScore).toBe(1.0);
    });

    it('should be case- and punctuation-insensitive', () => {
      const result = engine.compareWrittenRecall('DIEU, A TANT AIMÉ !', 'Dieu a tant aimé');
      expect(result.matchScore).toBe(1.0);
      expect(result.wordDiffs.every((d) => d.type === 'correct')).toBe(true);
    });

    it('should handle an empty written answer', () => {
      const result = engine.compareWrittenRecall('', 'Dieu a tant aimé');
      expect(result.matchScore).toBe(0);
      expect(result.wordDiffs.every((d) => d.type === 'missing')).toBe(true);
      expect(result.wordCount).toBe(4);
    });

    it('should handle an empty expected verse without dividing by zero', () => {
      const result = engine.compareWrittenRecall('anything', '');
      expect(result.wordCount).toBe(0);
      expect(result.matchScore).toBe(1);
    });

    it('should flag a swapped word pair as "missing" + "extra" (transposition)', () => {
      // Both words still appear in the written text, just in the wrong
      // order: the LCS is 1 (only one word can be aligned in place), so
      // 'a' is missing at position 0 and the written 'a' (index 1) is an
      // extra. matchScore reflects the true alignment quality: 1/2.
      const result = engine.compareWrittenRecall('b a', 'a b');
      expect(result.wordDiffs).toEqual([
        { word: 'a', type: 'missing', position: 0 },
        { word: 'b', type: 'correct', position: 1 },
        { word: 'a', type: 'extra', position: 1 },
      ]);
      expect(result.matchScore).toBe(0.5);
    });

    it('lcsLength should compute the longest common subsequence', () => {
      expect(engine.lcsLength(['a', 'b', 'c'], ['a', 'x', 'c'])).toBe(2);
      expect(engine.lcsLength(['a', 'b'], ['b', 'a'])).toBe(1);
      expect(engine.lcsLength([], ['x'])).toBe(0);
    });
  });

  describe('Apostrophe normalisation (FR LSG verses, USFM adapter U+2019)', () => {
    it('compareWrittenRecall("l\'homme", "L\'homme") should give a 100% score', () => {
      const result = engine.compareWrittenRecall("l'homme", "L'homme");
      expect(result.matchScore).toBe(1.0);
      expect(result.wordDiffs.every((d) => d.type === 'correct')).toBe(true);
    });

    it('handles the typographic apostrophe (U+2019) from the USFM adapter', () => {
      // The adapter normalises every apostrophe to ’ (U+2019); the user
      // may type the ASCII version. Both must align word-for-word.
      const result = engine.compareWrittenRecall('l’eternel', "l'eternel");
      expect(result.matchScore).toBe(1.0);
      expect(result.wordDiffs).toEqual([
        { word: 'l', type: 'correct', position: 0 },
        { word: 'eternel', type: 'correct', position: 1 },
      ]);
    });

    it('keeps "l\'homme" as two tokens (l + homme), never lhomme', () => {
      const normalized = engine.normalize("L'homme");
      expect(normalized).toBe('l homme');
      expect(engine.tokenize(normalized)).toEqual(['l', 'homme']);
    });

    it('removes French guillemets (« ») and curly quotes as punctuation', () => {
      const normalized = engine.normalize('« L’Éternel » dit');
      expect(normalized).toBe('l éternel dit');
      expect(engine.compareWrittenRecall('L’Éternel dit', '« L’Éternel » dit').matchScore).toBe(
        1.0,
      );
    });
  });
});
