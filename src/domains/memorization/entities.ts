/**
 * Memorization Domain — Entities & Types
 * See docs/MEMORY_ENGINE_SPEC.md for complete memory engine specification
 */

import type { FsrsState } from '@/domains/fsrs';
import { Rating } from '@/domains/fsrs';
import type { AttemptEvidenceV1 } from './attempt-contract';

/**
 * Map FSRS Rating enum to string representation for logging/storage
 */
export function fsrsRatingToString(rating: Rating): 'again' | 'hard' | 'good' | 'easy' {
  switch (rating) {
    case Rating.AGAIN:
      return 'again';
    case Rating.HARD:
      return 'hard';
    case Rating.GOOD:
      return 'good';
    case Rating.EASY:
      return 'easy';
  }
}

// ====================
// Content Reference
// ====================
/**
 * Stable reference to biblical content.
 * Represents a range of verses (single verse or passage).
 */
export interface ContentReference {
  bookId: string;
  chapter: number;
  startVerse: number;
  endVerse?: number; // undefined for single verse
  translationId: string;
}

/**
 * Type of memorization target
 */
export type MemorizationTargetType = 'single-verse' | 'passage';

/**
 * MemorizationTarget — What the user wants to memorize
 * Single verse is a special case of passage (startVerse === endVerse)
 */
export interface MemorizationTarget {
  id: string; // targetId (UUID or hash)
  type: MemorizationTargetType;
  reference: ContentReference;
  displayReference: string; // "Jean 3:16" or "Jean 3:16-18"
  createdAt: number;
}

// ====================
// Memorization Record
// ====================
export interface MemorizationRecord {
  /** Unique ID: bookId:chapter:verse:translationId hashed (legacy) or targetId (new) */
  id: string;

  /** Learner Profile ID — scoping memorization data per profile */
  learnerProfileId: string;

  /** Book identifier (gen, exo, joh...) */
  bookId: string;

  /** Chapter number */
  chapterNumber: number;

  /** Verse number (start for passage) */
  verseNumber: number;

  /** End verse for passage (undefined for single verse) */
  endVerse?: number;

  /** Translation ID (lsg, kjv, niv...) */
  translationId: string;

  /** Cached display reference ("Jean 3:16" or "Jean 3:16-18") */
  bibleVerseReference: string;

  /** Cached verse text from selected translation (single verse text or concatenated passage) */
  bibleVerseText: string;

  /** Texts of each verse in the passage (for multi-verse passages) */
  verseTexts?: string[];

  /** Current memorization status */
  status: MemorizationStatus;

  /** FSRS state for scheduling reviews */
  fsrsState: FsrsState;

  /** User can favorite verses */
  favorite: boolean;

  /** Thematic tags (future V1+) */
  tags: string[];

  /** Creation timestamp (Unix ms) */
  createdAt: number;

  /** Civil date captured in device-local time when the record was created (YYYY-MM-DD). */
  createdLocalDate?: string;

  /** Last review timestamp */
  lastReviewedAt: number | null;

  /** Civil date captured in device-local time when the latest review was recorded. */
  lastReviewedLocalDate?: string;

  /** Next optimal review timestamp */
  nextReviewAt: number | null;

  /** Total review count */
  reviewCount: number;

  /** Total time spent in minutes */
  totalReviewMinutes: number;

  /** Word-by-word engagement data */
  wordPerformance: WordPerformance[];

  /**
   * Word indices the learner dismissed in the « Mots à risque » panel —
   * a reversible UI preference, not a deletion of the underlying
   * `wordPerformance` history and not an FSRS signal.
   */
  fragileWordsAck?: number[];

  /** Target ID (new field, for backward compat: same as id) */
  targetId?: string;

  /** Target type (new field) */
  targetType?: MemorizationTargetType;

  /**
   * Bounded durable ledger of applied attempt mutations on this record so
   * idempotent retry and crash/log-write resume survive service recreation.
   */
  appliedAttempts?: PersistedAttemptRecord[];

  /**
   * Optional monotonic per-record write counter incremented by repositories on
   * every upsert so rollback compare-and-swap checks can detect any intervening
   * write even if all visible fields and `appliedAttempts` were copied forward.
   */
  writeRevision?: number;
}

export interface PersistedAttemptRecord {
  attemptId: string;
  commitToken: string;
  kind: 'learning' | 'review';
  scheduledDays: number;
  dueMs: number;
  answeredAt: number;
  rating: number;
  nextState: FsrsState;
  durationMs: number;
  logEntry: Omit<ReviewLogEntry, 'id'> & { id?: string };
}

/**
 * Merge durable `appliedAttempts` ledgers without losing prior entries when an
 * update path (such as a memorization session rating or record save) omits or
 * carries an older subset of `appliedAttempts`. Returns `undefined` when both
 * inputs are empty so untouched records retain clean payload shapes.
 */
export function mergeAppliedAttempts(
  base: readonly PersistedAttemptRecord[] | undefined,
  incoming: readonly PersistedAttemptRecord[] | undefined,
  maxEntries = 64,
): PersistedAttemptRecord[] | undefined {
  if (!base?.length && !incoming?.length) {
    return undefined;
  }
  const byId = new Map<string, PersistedAttemptRecord>();
  for (const entry of base ?? []) {
    if (entry && typeof entry.attemptId === 'string' && entry.attemptId.length > 0) {
      byId.set(entry.attemptId, entry);
    }
  }
  for (const entry of incoming ?? []) {
    if (entry && typeof entry.attemptId === 'string' && entry.attemptId.length > 0) {
      byId.set(entry.attemptId, entry);
    }
  }
  if (byId.size === 0) {
    return undefined;
  }
  return Array.from(byId.values()).slice(-maxEntries);
}

function sameStringList(
  a: readonly string[] | undefined,
  b: readonly string[] | undefined,
): boolean {
  const left = a ?? [];
  const right = b ?? [];
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

function sameWordPerformanceList(
  a: readonly WordPerformance[] | undefined,
  b: readonly WordPerformance[] | undefined,
): boolean {
  const left = a ?? [];
  const right = b ?? [];
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    const lw = left[i];
    const rw = right[i];
    if (
      lw.wordIndex !== rw.wordIndex ||
      lw.word !== rw.word ||
      lw.correctRecalls !== rw.correctRecalls ||
      lw.failedRecalls !== rw.failedRecalls ||
      lw.avgRecallTimeMs !== rw.avgRecallTimeMs
    ) {
      return false;
    }
  }
  return true;
}

function sameAppliedAttemptSequence(
  a: readonly PersistedAttemptRecord[] | undefined,
  b: readonly PersistedAttemptRecord[] | undefined,
): boolean {
  const left = a ?? [];
  const right = b ?? [];
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    if (left[i].attemptId !== right[i].attemptId || left[i].commitToken !== right[i].commitToken) {
      return false;
    }
  }
  return true;
}

/**
 * Strict compare-and-swap predicate used before rolling back a record write
 * whose subsequent `review_logs` append failed. Returns `true` ONLY when every
 * persisted field, the monotonic `writeRevision` (when present), AND the exact
 * `appliedAttempts` sequence still match the snapshot written by the failed
 * attempt — never allowing a rollback to delete or overwrite a later write that
 * preserved the failed attempt's `commitToken`.
 */
export function areRecordsEquivalentForCas(
  current: MemorizationRecord,
  expectedWritten: MemorizationRecord,
): boolean {
  if (
    typeof current.writeRevision === 'number' ||
    typeof expectedWritten.writeRevision === 'number'
  ) {
    if (current.writeRevision !== expectedWritten.writeRevision) {
      return false;
    }
  }

  const normalizeEnd = (rec: MemorizationRecord): number | undefined =>
    typeof rec.endVerse === 'number' && rec.endVerse > rec.verseNumber ? rec.endVerse : undefined;

  return (
    current.reviewCount === expectedWritten.reviewCount &&
    current.lastReviewedAt === expectedWritten.lastReviewedAt &&
    current.lastReviewedLocalDate === expectedWritten.lastReviewedLocalDate &&
    current.createdLocalDate === expectedWritten.createdLocalDate &&
    current.nextReviewAt === expectedWritten.nextReviewAt &&
    current.status === expectedWritten.status &&
    Boolean(current.favorite) === Boolean(expectedWritten.favorite) &&
    (current.totalReviewMinutes ?? 0) === (expectedWritten.totalReviewMinutes ?? 0) &&
    current.bibleVerseText === expectedWritten.bibleVerseText &&
    current.bibleVerseReference === expectedWritten.bibleVerseReference &&
    normalizeEnd(current) === normalizeEnd(expectedWritten) &&
    current.fsrsState?.stability === expectedWritten.fsrsState?.stability &&
    current.fsrsState?.difficulty === expectedWritten.fsrsState?.difficulty &&
    current.fsrsState?.repetitions === expectedWritten.fsrsState?.repetitions &&
    current.fsrsState?.lastInterval === expectedWritten.fsrsState?.lastInterval &&
    current.fsrsState?.nextInterval === expectedWritten.fsrsState?.nextInterval &&
    sameStringList(current.tags, expectedWritten.tags) &&
    (current.fragileWordsAck ?? []).length === (expectedWritten.fragileWordsAck ?? []).length &&
    (current.fragileWordsAck ?? []).every(
      (index, position) => index === expectedWritten.fragileWordsAck?.[position],
    ) &&
    sameWordPerformanceList(current.wordPerformance, expectedWritten.wordPerformance) &&
    sameAppliedAttemptSequence(current.appliedAttempts, expectedWritten.appliedAttempts)
  );
}

/**
 * Null-safe CAS equality check for optional record snapshots (`null` matches
 * `null`; non-null pairs delegate to `areRecordsEquivalentForCas`).
 */
export function areOptionalRecordsEquivalent(
  left: MemorizationRecord | null | undefined,
  right: MemorizationRecord | null | undefined,
): boolean {
  const normLeft = left ?? null;
  const normRight = right ?? null;
  if (normLeft === null && normRight === null) return true;
  if (normLeft === null || normRight === null) return false;
  return areRecordsEquivalentForCas(normLeft, normRight);
}

export class MemorizationRecordCasConflictError extends Error {
  readonly currentRecord: MemorizationRecord | null;

  constructor(currentRecord: MemorizationRecord | null) {
    super('[Memorization] CAS conflict: live record changed before write');
    this.name = 'MemorizationRecordCasConflictError';
    this.currentRecord = currentRecord;
  }
}

export function isMemorizationRecordCasConflictError(
  err: unknown,
): err is MemorizationRecordCasConflictError {
  return (
    err instanceof MemorizationRecordCasConflictError ||
    (err instanceof Error && err.name === 'MemorizationRecordCasConflictError')
  );
}

export interface RatingOriginMetadata {
  priorSnapshot: MemorizationRecord | null;
  rating: number;
  answeredAt: number;
  modality?: string;
  maskRatio?: number;
  addedMinutes?: number;
  wordObservations?: Array<{
    wordIndex: number;
    word: string;
    recalled: boolean;
    recallTimeMs?: number;
  }>;
  attemptRecord?: PersistedAttemptRecord;
}

const RATING_ORIGIN_SYMBOL: unique symbol = Symbol('versyflow.memorization.ratingOrigin');

const MAX_DETACHED_RATING_ORIGINS = 128;
const detachedRatingOrigins = new Map<string, RatingOriginMetadata>();

function computeRatingOriginFingerprint(target: unknown): string | null {
  if (!target || typeof target !== 'object') return null;
  const rec = target as Partial<MemorizationRecord>;
  if (
    typeof rec.bookId !== 'string' ||
    typeof rec.chapterNumber !== 'number' ||
    typeof rec.verseNumber !== 'number' ||
    typeof rec.translationId !== 'string' ||
    typeof rec.lastReviewedAt !== 'number' ||
    typeof rec.nextReviewAt !== 'number' ||
    typeof rec.reviewCount !== 'number' ||
    typeof rec.createdAt !== 'number' ||
    typeof rec.fsrsState?.stability !== 'number' ||
    typeof rec.fsrsState?.difficulty !== 'number'
  ) {
    return null;
  }
  return [
    rec.bookId,
    rec.chapterNumber,
    rec.verseNumber,
    rec.translationId,
    rec.createdAt,
    rec.lastReviewedAt,
    rec.nextReviewAt,
    rec.reviewCount,
    rec.fsrsState.stability,
    rec.fsrsState.difficulty,
  ].join('|');
}

/**
 * Attach non-enumerable rating provenance to a computed `MemorizationRecord` so
 * `saveMemorizedRecord` can detect concurrent writes between computation and
 * persistence (and replay the rating atomically on top of the live record)
 * without polluting `Object.keys`, JSON serialization, or deep-equality checks.
 * Also indexes an exact 10-field fingerprint so object-spread copies
 * (`const { id, learnerProfileId, ...rest } = rated`) retain provenance.
 */
export function attachRatingOrigin<T extends object>(target: T, origin: RatingOriginMetadata): T {
  Object.defineProperty(target, RATING_ORIGIN_SYMBOL, {
    value: origin,
    enumerable: false,
    configurable: true,
    writable: true,
  });
  const fp = computeRatingOriginFingerprint(target);
  if (fp) {
    if (detachedRatingOrigins.has(fp)) {
      detachedRatingOrigins.delete(fp);
    }
    detachedRatingOrigins.set(fp, origin);
    while (detachedRatingOrigins.size > MAX_DETACHED_RATING_ORIGINS) {
      const oldest = detachedRatingOrigins.keys().next().value;
      if (oldest === undefined) break;
      detachedRatingOrigins.delete(oldest);
    }
  }
  return target;
}

export function getRatingOrigin(target: unknown): RatingOriginMetadata | undefined {
  if (!target || typeof target !== 'object') return undefined;
  const direct = (target as { [RATING_ORIGIN_SYMBOL]?: RatingOriginMetadata })[
    RATING_ORIGIN_SYMBOL
  ];
  if (direct) return direct;
  const fp = computeRatingOriginFingerprint(target);
  return fp ? detachedRatingOrigins.get(fp) : undefined;
}

// ====================
// Memorization Status
// ====================
export type MemorizationStatus = 'new' | 'in-progress' | 'mastered';

export const MEMORIZATION_STATUS_ORDER: MemorizationStatus[] = ['new', 'in-progress', 'mastered'];

/** Transition rules between statuses */
export function canTransition(from: MemorizationStatus, to: MemorizationStatus): boolean {
  const fromIndex = MEMORIZATION_STATUS_ORDER.indexOf(from);
  const toIndex = MEMORIZATION_STATUS_ORDER.indexOf(to);

  // Only allow forward transitions (+1) or reset (-1)
  if (toIndex === fromIndex + 1) return true;
  if (toIndex === fromIndex - 1) return true; // Reset needed

  return false;
}

/** Mastered criteria (per UC-MEM-001 RB-4) */
export function isMastered(record: MemorizationRecord): boolean {
  return record.status === 'mastered';
}

/** Calculate mastery level based on FSRS state */
export function calculateMasteryLevel(record: MemorizationRecord): MasteryLevel {
  if (record.status === 'mastered') return MasteryLevel.MASTERED;

  const stability = record.fsrsState.stability;
  const repetitions = record.fsrsState.repetitions;
  const recallProb = record.fsrsState.recallProbability;

  if (stability > 30 && repetitions >= 5 && recallProb > 0.9) {
    return MasteryLevel.MASTERED;
  } else if (stability > 7) {
    return MasteryLevel.IN_PROGRESS_STRONG;
  } else if (stability > 1) {
    return MasteryLevel.IN_PROGRESS;
  } else {
    return MasteryLevel.IN_PROGRESS_WEAK;
  }
}

export enum MasteryLevel {
  IN_PROGRESS_WEAK = 'in-progress-weak', // stability < 1 day
  IN_PROGRESS = 'in-progress', // 1-7 days stability
  IN_PROGRESS_STRONG = 'in-progress-strong', // 7-30 days stability
  MASTERED = 'mastered', // > 30 days + 5+ reviews
}

// ====================
// Word Performance Tracking
// ====================
export interface WordPerformance {
  /** Word index in the verse */
  wordIndex: number;

  /** How many times this word was recalled correctly */
  correctRecalls: number;

  /** How many times this word was missed or misspelled */
  failedRecalls: number;

  /** Average time to recall this word (ms) */
  avgRecallTimeMs: number;

  /** Word itself (for debugging/display) */
  word: string;

  /** Total attempts (correct + failed) — legacy field for recommendStrategy API */
  totalAttempts?: number;

  /** Error count (alias for failedRecalls) — legacy field for recommendStrategy API */
  errorCount?: number;
}

// ====================
// Exercise Strategy
// ====================
export type ExerciseStrategy =
  | 'active-recall' // MVP: basic recall with progressive masking
  | 'cloze-deletion' // V1: fill-in-the-blank
  | 'progressive-masking' // MVP variant: left-to-right mask
  | 'first-letter-mode' // V1: show first letters only
  | 'reference-recall' // Future: recall verse by reference only
  | 'typing-mode' // Future: type entire verse
  | 'chunk-learning' // Future: learn in segments
  | 'incremental-reveal' // MVP variant: reveal one word at a time
  | 'interleaving' // V1: mix with other verses
  | 'overlearning' // V1: continue after mastery threshold
  | 'heat-words' // V1: highlight words frequently missed
  | 'memory-fingerprint' // V1: personalized pattern of words always forgotten
  | 'smart-masking' // Strategy recommendation: targeted masking for error-prone verses
  | 'flashcard' // Strategy recommendation: flashcard mode for high stability
  | 'recall-writing' // Strategy recommendation: recall-writing for mastery practice
  | 'multi-modal-recall'; // Future: multi-sensory recall (visual + auditory + kinesthetic)

/** Default strategy for MVP */
export const DEFAULT_MVP_STRATEGY: ExerciseStrategy = 'progressive-masking';

/** Strategies available at each version */
export const STRATEGIES_BY_VERSION: Record<string, ExerciseStrategy[]> = {
  mvp: ['active-recall', 'progressive-masking', 'incremental-reveal'],
  v1: [
    'cloze-deletion',
    'first-letter-mode',
    'interleaving',
    'overlearning',
    'heat-words',
    'memory-fingerprint',
  ],
  future: ['reference-recall', 'typing-mode', 'chunk-learning', 'multi-modal-recall'],
};

// ====================
// Masking Configuration
// ====================
export interface MaskingConfig {
  /** Percentage of words to hide (0 = all visible, 100 = all hidden) */
  maskPercentage: number;

  /** Which words to mask first (by frequency of failure) */
  smartMasking: boolean;

  /** Words that are always revealed regardless of mask percentage */
  preservedWords: number[];

  /** Order of masking: progressive (left-to-right) or random */
  maskingOrder: 'progressive' | 'random' | 'by-difficulty';
}

/** Calculate masking config based on FSRS stability */
export function getMaskingConfigForStability(stability: number): MaskingConfig {
  if (stability <= 1) {
    // Almost forgotten — reveal more, mask less
    return {
      maskPercentage: 30,
      smartMasking: false,
      preservedWords: [],
      maskingOrder: 'progressive',
    };
  } else if (stability <= 7) {
    // Medium retention
    return {
      maskPercentage: 50,
      smartMasking: false,
      preservedWords: [],
      maskingOrder: 'progressive',
    };
  } else if (stability <= 30) {
    // Good retention
    return {
      maskPercentage: 80,
      smartMasking: true,
      preservedWords: [],
      maskingOrder: 'by-difficulty',
    };
  } else {
    // Mastery level
    return {
      maskPercentage: 90,
      smartMasking: true,
      preservedWords: [],
      maskingOrder: 'by-difficulty',
    };
  }
}

// ====================
// Review Log Entry
// ====================
export interface ReviewLogEntry {
  /** UUID v4 */
  id: string;

  /** Associated MemorizationRecord */
  memorizationRecordId: string;

  /** Timestamp of the review */
  answeredAt: number;

  /** Civil date captured in device-local time when this activity was recorded (YYYY-MM-DD). */
  activityDate?: string;

  /** User's self-assessment rating */
  rating: 'again' | 'hard' | 'good' | 'easy';

  /** Interval that was in effect before this review */
  actualInterval: number | null;

  /** What FSRS predicted the interval would be */
  predictedInterval: number;

  /** Stability values before and after */
  stabilityBefore: number;
  stabilityAfter: number;

  /** Difficulty values before and after */
  difficultyBefore: number;
  difficultyAfter: number;

  /** Word-level performance during this review */
  wordPerformance: WordPerformanceSnapshot[];

  /** Present only for attempts that captured the versioned pedagogical evidence. */
  attemptEvidence?: AttemptEvidenceV1;
}

export interface WordPerformanceSnapshot {
  wordIndex: number;
  word: string;
  recalled: boolean;
  incorrect: boolean;
  timeToRevealMs: number | null;
  suggestedWord: string;
  expectedWord: string;
}

// ====================
// Session State
// ====================
export type SessionPhase =
  | 'idle' // No session active
  | 'preview' // Showing full verse (10 seconds)
  | 'revealing' // Progressive word reveal
  | 'validating' // User submitting answer
  | 'confirmed' // Session complete, showing results
  | 'abandoned'; // User quit session

export interface SessionState {
  /** Current phase of the session */
  phase: SessionPhase;

  /** The verse being memorized */
  verseText: string;

  /** Split into words for word-by-word interaction */
  words: string[];

  /** Which words have been revealed so far */
  revealedWordIndices: Set<number>;

  /** Start time of current session (Unix ms) */
  startedAt: number;

  /** Duration in seconds when user taps "J'ai mémorisé" */
  durationSeconds: number;

  /** Number of words revealed */
  wordsRevealed: number;

  /** Total words in the verse */
  totalWords: number;
}

// ====================
// Verification Helpers
// ====================
export interface VerificationResult {
  /** Overall similarity score (0-1, higher = better) */
  score: number;

  /** Total number of words in the expected verse */
  wordCount: number;

  /** Words that were correctly recalled */
  correctWords: string[];

  /** Words that were missing */
  missingWords: string[];

  /** Words that were added but shouldn't be */
  extraWords: string[];

  /** Words substituted incorrectly */
  substitutedWords: Array<{ expected: string; got: string }>;

  /** Character-level differences */
  characterDiffs: Array<{ position: number; expected: string; got: string }>;

  /** Portions of the verse that are strong (consistently recalled correctly) */
  strongPortions: Array<{ start: number; end: number; accuracy: number }>;

  /** Portions of the verse that are fragile (frequently missed) */
  fragilePortions: Array<{ start: number; end: number; accuracy: number }>;

  /** Optional raw user answer captured during compare() for occurrence-exact LCS tracking */
  userInput?: string;
}
