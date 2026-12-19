import { createUuid } from '@/lib/uuid';
/**
 * Session Engine — Deterministic workflow for memorization sessions
 * See MEMORY_ENGINE_SPEC.md §3
 * Extension passage: revealNextVerse() pour navigation verset par verset
 */

import type {
  SessionState,
  VerificationResult,
  ExerciseStrategy,
  MaskingConfig,
  MemorizationTargetType,
  MemorizationStatus,
  SessionPhase,
} from './entities';
import { DEFAULT_MVP_STRATEGY, attachRatingOrigin } from './entities';
import { ComparisonEngine } from './comparison-engine';
import type { IWordFailureTracker } from './tracker';
import { Rating } from '@/domains/fsrs';
import type { ILocalBibleRepository } from '@/domains/bible';
import type { IFsrsEngine, FsrsState } from '@/domains/fsrs';
import type { MemorizationRecord } from './entities';
import { eventBus, DomainEventTypes } from '@/domains/events';
import { localDateKey } from '@/lib/calendar-day';

// =====================================================================
// PassageMemorizationEngine types
// =====================================================================

/** Verse data snapshot loaded during session start */
export interface VerseData {
  bookId: string;
  chapter: number;
  verse: number;
  text: string;
  translationId: string;
}

/** Parameters for starting a passage memorization session */
export interface PassageTargetParams {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  translationId: string;
  /** Identifier of the learner profile (for record scoping) */
  learnerProfileId: string;
}

/** Optional records to initialize the engine with (preserves translation history) */
export interface PassageStartOptions {
  /** Pre-existing records keyed by (bookId:chapter:verse:translationId) */
  initialRecords?: MemorizationRecord[];
}

/** Snapshot of a single verse slot inside `MemorizationSessionEngine` for atomic rollback on persistence failure */
export interface EngineVerseSnapshot {
  verseIndex: number;
  phase: 'idle' | 'preview' | 'rated';
  wasRated: boolean;
  priorRecord: MemorizationRecord | null;
}

function cloneEngineRecord(record: MemorizationRecord): MemorizationRecord {
  return {
    ...record,
    fsrsState: { ...record.fsrsState },
    verseTexts: record.verseTexts ? [...record.verseTexts] : undefined,
    tags: [...record.tags],
    wordPerformance: record.wordPerformance.map((w) => ({ ...w })),
    ...(record.appliedAttempts
      ? {
          appliedAttempts: record.appliedAttempts.map((attempt) => ({
            ...attempt,
            nextState: { ...attempt.nextState },
            logEntry: {
              ...attempt.logEntry,
              wordPerformance: attempt.logEntry.wordPerformance.map((w) => ({
                ...w,
              })),
            },
          })),
        }
      : {}),
  };
}

/** Interface for the passage-level session engine */
export interface IMemorizationSessionEngine {
  /** Start a passage session by loading all verses from the bible repo */
  startPassage(params: PassageTargetParams, options?: PassageStartOptions): Promise<void>;
  /** Move to next verse; returns false if already at last verse */
  nextVerse(): boolean;
  /** Move to previous verse; returns false if already at first verse */
  prevVerse(): boolean;
  /** Jump to a verse by zero-based index; returns false when out of range */
  goToVerse(index: number): boolean;
  /** Whether the verse at the given zero-based index was rated in this mounted session */
  isVerseRated(index?: number): boolean;
  /** Snapshot of zero-based indices rated in this mounted passage session. */
  getRatedVerseIndices(): number[];
  /** Restore ratings known in this mounted session without touching records or FSRS. */
  restoreRatedVerseIndices(indices: readonly number[]): void;

  /** Rate the current verse with FSRS. Returns the built MemorizationRecord (null on guard). */
  rateCurrentVerse(rating: Rating, now?: Date | number): Promise<MemorizationRecord | null>;
  /** Get data for the currently displayed verse */
  getCurrentVerseData(): VerseData | null;
  /** Get overall passage progress in [0, 1] */
  getProgress(): number;
  /** Check if all verses have been rated */
  isComplete(): boolean;
  /** Abandon the session without saving */
  abandon(): void;
  /** Total number of verses in the passage */
  getTotalVerses(): number;
}

/**
 * MemorizationSessionEngine — passage-level orchestrator.
 * Loads verses from ILocalBibleRepository, calls IFsrsEngine for scheduling,
 * and builds MemorizationRecord objects for persistence.
 * Pure domain logic — zero UI dependencies.
 */
export class MemorizationSessionEngine implements IMemorizationSessionEngine {
  private verses: VerseData[] = [];
  private currentIndex: number = 0;
  private phase: 'idle' | 'preview' | 'rated' = 'idle';
  private completedCount: number = 0;
  private passageParams: PassageTargetParams | null = null;
  private records: MemorizationRecord[] = [];
  private ratedVerseIndices: Set<number> = new Set();
  private abandoned: boolean = false;
  private startedAt: number = 0;

  constructor(
    private readonly bibleRepo: ILocalBibleRepository,
    private readonly fsrsEngine: IFsrsEngine,
  ) {}

  // ---- startPassage ----

  async startPassage(params: PassageTargetParams, options?: PassageStartOptions): Promise<void> {
    const { bookId, chapter, verseStart, verseEnd, translationId, learnerProfileId } = params;

    if (verseEnd < verseStart) {
      throw new Error(`Passage range invalid: endVerse(${verseEnd}) < startVerse(${verseStart})`);
    }

    const loaded: VerseData[] = [];
    for (let v = verseStart; v <= verseEnd; v++) {
      const raw = await this.bibleRepo.getVerse(translationId, bookId, chapter, v);
      if (!raw) {
        throw new Error(`Verse ${v} not found in ${bookId}:${chapter} (${translationId})`);
      }
      loaded.push({
        bookId,
        chapter,
        verse: v,
        text: raw.text,
        translationId,
      });
    }

    this.verses = loaded;
    this.currentIndex = 0;
    this.phase = 'preview';
    this.completedCount = 0;
    this.ratedVerseIndices.clear();
    this.startedAt = Date.now();
    this.records = options?.initialRecords ? [...options.initialRecords] : [];
    this.abandoned = false;
    this.passageParams = { bookId, chapter, verseStart, verseEnd, translationId, learnerProfileId };

    // Telemetry: a passage session has started (no PII in payload).
    eventBus.emit({
      id: createUuid(),
      type: DomainEventTypes.PASSAGE_STARTED,
      timestamp: Date.now(),
      payload: {
        targetId: `${bookId}:${chapter}:${verseStart}-${verseEnd}`,
        displayReference: `${bookId} ${chapter}:${verseStart}${verseEnd !== verseStart ? `-${verseEnd}` : ''}`,
        passageLength: verseEnd - verseStart + 1,
        exerciseType: 'active-recall',
        context: {
          bookId,
          chapterNumber: chapter,
          startVerse: verseStart,
          endVerse: verseEnd,
          translationId,
        },
      },
    });
  }

  // ---- navigation ----

  nextVerse(): boolean {
    if (this.verses.length <= 1 || this.currentIndex >= this.verses.length - 1) return false;
    this.currentIndex++;
    this.phase = this.isVerseRated(this.currentIndex) ? 'rated' : 'preview';
    return true;
  }

  prevVerse(): boolean {
    if (this.currentIndex <= 0) return false;
    this.currentIndex--;
    this.phase = this.isVerseRated(this.currentIndex) ? 'rated' : 'preview';
    return true;
  }

  /** Jump directly to a verse in the active passage, preserving rated state. */
  goToVerse(index: number): boolean {
    if (!Number.isInteger(index) || index < 0 || index >= this.verses.length) return false;
    this.currentIndex = index;
    this.phase = this.isVerseRated(index) ? 'rated' : 'preview';
    return true;
  }

  isVerseRated(index: number = this.currentIndex): boolean {
    return this.ratedVerseIndices.has(index);
  }

  getRatedVerseIndices(): number[] {
    return [...this.ratedVerseIndices].sort((a, b) => a - b);
  }

  restoreRatedVerseIndices(indices: readonly number[]): void {
    this.ratedVerseIndices.clear();
    for (const index of indices) {
      if (Number.isSafeInteger(index) && index >= 0 && index < this.verses.length) {
        this.ratedVerseIndices.add(index);
      }
    }
    this.completedCount = this.ratedVerseIndices.size;
    this.phase = this.isVerseRated(this.currentIndex) ? 'rated' : 'preview';
  }

  // ---- rating / scoring ----

  private matchesVerseSlot(record: MemorizationRecord, verse: VerseData): boolean {
    const recordKey = `${verse.bookId}:${verse.chapter}:${verse.verse}:${verse.translationId}`;
    return (
      record.id === recordKey ||
      (record.bookId === verse.bookId &&
        record.chapterNumber === verse.chapter &&
        record.verseNumber === verse.verse &&
        record.translationId === verse.translationId)
    );
  }

  /**
   * Synchronize an in-memory verse record with the latest persisted snapshot
   * before computing a rating under a per-record lock, so external updates to
   * `reviewCount`, `fsrsState`, `favorite`, `tags`, or `appliedAttempts` are
   * never overwritten by stale session state.
   */
  syncRecord(record: MemorizationRecord): void {
    const cloned = cloneEngineRecord(record);
    const idx = this.records.findIndex(
      (r) =>
        r.id === cloned.id ||
        (r.bookId === cloned.bookId &&
          r.chapterNumber === cloned.chapterNumber &&
          r.verseNumber === cloned.verseNumber &&
          r.translationId === cloned.translationId),
    );
    if (idx >= 0) {
      this.records[idx] = cloned;
    } else {
      this.records.push(cloned);
    }
  }

  /**
   * Align the active verse slot with `record` (or clear any uncommitted record
   * when `record === null`) before computing a rating.
   */
  syncCurrentVerseRecord(record: MemorizationRecord | null): void {
    const verse = this.verses[this.currentIndex];
    if (!verse) return;
    if (record === null) {
      this.records = this.records.filter((r) => !this.matchesVerseSlot(r, verse));
      return;
    }
    this.syncRecord(record);
  }

  /**
   * Capture the current verse's pre-rating engine state so a failed persistence
   * attempt can roll the engine back without leaving an uncommitted repetition.
   */
  captureVerseSnapshot(): EngineVerseSnapshot | null {
    const verse = this.verses[this.currentIndex];
    if (!verse) return null;
    const existing = this.records.find((r) => this.matchesVerseSlot(r, verse)) ?? null;
    return {
      verseIndex: this.currentIndex,
      phase: this.phase,
      wasRated: this.ratedVerseIndices.has(this.currentIndex),
      priorRecord: existing ? cloneEngineRecord(existing) : null,
    };
  }

  /**
   * Restore a snapshot captured via `captureVerseSnapshot()` after a persistence
   * failure so retrying never double-applies the rating on top of uncommitted state.
   */
  restoreVerseSnapshot(snapshot: EngineVerseSnapshot): void {
    const verse = this.verses[snapshot.verseIndex];
    if (!verse) return;
    this.records = this.records.filter((r) => !this.matchesVerseSlot(r, verse));
    if (snapshot.priorRecord !== null) {
      this.records.push(cloneEngineRecord(snapshot.priorRecord));
    }
    if (snapshot.wasRated) {
      this.ratedVerseIndices.add(snapshot.verseIndex);
    } else {
      this.ratedVerseIndices.delete(snapshot.verseIndex);
    }
    this.completedCount = this.ratedVerseIndices.size;
    if (this.currentIndex === snapshot.verseIndex) {
      this.phase = snapshot.phase;
    }
  }

  /**
   * Commit a durably persisted verse record into the engine's active slot and
   * mark the verse rated (used both after fresh computation and when retrying a
   * cached pending computation whose first write failed).
   */
  commitVerseRecord(record: MemorizationRecord): void {
    this.syncRecord(record);
    this.ratedVerseIndices.add(this.currentIndex);
    this.completedCount = this.ratedVerseIndices.size;
    this.phase = 'rated';
  }

  async rateCurrentVerse(rating: Rating, now?: Date | number): Promise<MemorizationRecord | null> {
    if (this.verses.length === 0 || this.phase === 'idle' || this.abandoned) return null;
    if (!this.passageParams) return null;

    const nowMs =
      now instanceof Date
        ? now.getTime()
        : typeof now === 'number' && Number.isFinite(now)
          ? now
          : Date.now();

    const verse = this.verses[this.currentIndex];
    const recordKey = `${verse.bookId}:${verse.chapter}:${verse.verse}:${verse.translationId}`;

    // Match existing record either by session key or by canonical verse tuple
    const existingIndex = this.records.findIndex(
      (r) =>
        r.id === recordKey ||
        (r.bookId === verse.bookId &&
          r.chapterNumber === verse.chapter &&
          r.verseNumber === verse.verse &&
          r.translationId === verse.translationId),
    );
    const existingRecord = existingIndex >= 0 ? this.records[existingIndex] : undefined;
    const priorSnapshot = existingRecord ? cloneEngineRecord(existingRecord) : null;

    const priorState: FsrsState = existingRecord
      ? existingRecord.fsrsState
      : await this.fsrsEngine.newState(0, nowMs);

    const review = await this.fsrsEngine.review(priorState, rating, nowMs);

    const provisionalRecord: MemorizationRecord = {
      id: existingRecord?.id ?? recordKey,
      learnerProfileId: this.passageParams.learnerProfileId,
      bookId: verse.bookId,
      chapterNumber: verse.chapter,
      verseNumber: verse.verse,
      endVerse: undefined,
      translationId: verse.translationId,
      bibleVerseReference: existingRecord?.bibleVerseReference || this.buildReference(verse),
      bibleVerseText: verse.text,
      verseTexts: [verse.text],
      status: existingRecord?.status ?? 'new',
      fsrsState: review.state,
      favorite: existingRecord?.favorite ?? false,
      tags: existingRecord?.tags ?? [],
      createdAt: existingRecord?.createdAt ?? nowMs,
      ...(existingRecord
        ? existingRecord.createdLocalDate
          ? { createdLocalDate: existingRecord.createdLocalDate }
          : {}
        : { createdLocalDate: localDateKey(nowMs) }),
      lastReviewedAt: nowMs,
      lastReviewedLocalDate: localDateKey(nowMs),
      nextReviewAt: review.due.getTime(),
      reviewCount: existingRecord ? existingRecord.reviewCount + 1 : 1,
      totalReviewMinutes: existingRecord?.totalReviewMinutes ?? 0,
      wordPerformance: existingRecord?.wordPerformance ?? [],
      // « Mots à risque » : préférence d'affichage réversible — jamais lue par
      // FSRS, mais perdue si on reconstruit l'enregistrement champ par champ.
      ...(existingRecord?.fragileWordsAck
        ? { fragileWordsAck: [...existingRecord.fragileWordsAck] }
        : {}),
      targetId: existingRecord?.targetId ?? recordKey,
      targetType: 'single-verse',
      ...(existingRecord?.appliedAttempts && existingRecord.appliedAttempts.length > 0
        ? {
            appliedAttempts: existingRecord.appliedAttempts.map((entry) => ({
              ...entry,
            })),
          }
        : {}),
    };

    let status: MemorizationStatus;
    if (rating === Rating.AGAIN) {
      status = 'in-progress';
    } else if (provisionalRecord.status === 'mastered' || this.shouldPromote(provisionalRecord)) {
      status = 'mastered';
    } else {
      status = 'in-progress';
    }
    const newRecord: MemorizationRecord = attachRatingOrigin(
      { ...provisionalRecord, status },
      {
        priorSnapshot,
        rating,
        answeredAt: nowMs,
      },
    );

    // Upsert deterministically so re-rating a verse never duplicates records
    if (existingIndex >= 0) {
      this.records[existingIndex] = newRecord;
    } else {
      this.records.push(newRecord);
    }

    this.ratedVerseIndices.add(this.currentIndex);
    this.completedCount = this.ratedVerseIndices.size;
    this.phase = 'rated';

    // Telemetry: this segment (single verse) of the passage is complete.
    eventBus.emit({
      id: createUuid(),
      type: DomainEventTypes.SEGMENT_COMPLETED,
      timestamp: nowMs,
      payload: {
        targetId: recordKey,
        verseNumber: verse.verse,
        segmentIndex: this.currentIndex,
        totalSegments: this.verses.length,
        wordsRevealed: verse.text.split(/\s+/).filter(Boolean).length,
        totalWords: verse.text.split(/\s+/).filter(Boolean).length,
      },
    });

    return newRecord;
  }

  /**
   * Promote a non-mastered record to 'mastered' when the FSRS state shows
   * long-term retention (stability > 30 days AND 5+ repetitions).
   * Mirrors the `MasteryLevel.MASTERED` criteria from entities.ts without
   * the recall-probability term, which the current scheduler keeps high
   * for a fresh card and is therefore not a reliable mastery signal.
   */
  private shouldPromote(record: MemorizationRecord): boolean {
    return record.fsrsState.stability > 30 && record.fsrsState.repetitions >= 5;
  }

  // ---- getters ----

  getCurrentVerseData(): VerseData | null {
    if (this.verses.length === 0) return null;
    return this.verses[this.currentIndex];
  }

  getProgress(): number {
    const total = this.verses.length;
    if (total === 0) return 0;
    return this.completedCount / total;
  }

  isComplete(): boolean {
    return this.completedCount >= this.verses.length && this.verses.length > 0;
  }

  getTotalVerses(): number {
    return this.verses.length;
  }

  getCurrentVerseIndex(): number {
    return this.currentIndex;
  }

  getPhase(): 'idle' | 'preview' | 'rated' {
    return this.phase;
  }

  getState(): SessionState {
    return {
      phase: this.phase as SessionPhase,
      verseText: this.verses[this.currentIndex]?.text ?? '',
      words: this.verses[this.currentIndex]?.text?.split(/\s+/).filter((w) => w.length > 0) ?? [],
      revealedWordIndices: new Set(),
      startedAt: this.startedAt,
      durationSeconds: 0,
      wordsRevealed: 0,
      totalWords: 0,
    };
  }

  getRecords(): MemorizationRecord[] {
    return this.records;
  }

  // ---- abandon ----

  abandon(): void {
    this.abandoned = true;
    this.phase = 'idle';
    this.records = [];
    this.completedCount = 0;
    this.ratedVerseIndices.clear();
  }

  // ---- helpers ----

  private buildReference(verse: VerseData): string {
    if (!this.passageParams) return `${verse.verse}`;
    if (this.passageParams.verseStart === this.passageParams.verseEnd) {
      return `${verse.verse}`;
    }
    // Return only the individual verse number for each record
    return `${verse.verse}`;
  }
}

// =====================================================================
// Legacy SessionEngine (word-by-word progressive reveal)
// =====================================================================

/**
 * SessionEngine: manages the complete lifecycle of a memorization session.
 * Pure domain logic — zero UI dependencies.
 * Extended for passage support: revealNextVerse() navigates verse by verse.
 */
export class SessionEngine {
  private state: SessionState;
  private strategy: ExerciseStrategy;
  private maskingConfig: MaskingConfig;
  private wordFailureTracker: IWordFailureTracker | undefined;
  private targetId?: string;
  private targetType?: MemorizationTargetType;
  private currentVerseIndex: number = 0;
  private passageTexts?: string[];

  constructor(
    verseText: string,
    initialStrategy?: ExerciseStrategy,
    wordFailureTracker?: IWordFailureTracker,
  ) {
    this.state = {
      phase: 'idle',
      verseText,
      words: verseText.split(/\s+/).filter((w) => w.length > 0),
      revealedWordIndices: new Set(),
      startedAt: Date.now(),
      durationSeconds: 0,
      wordsRevealed: 0,
      totalWords: 0,
    };
    this.strategy = initialStrategy || DEFAULT_MVP_STRATEGY;
    this.maskingConfig = {
      maskPercentage: 0,
      smartMasking: false,
      preservedWords: [],
      maskingOrder: 'progressive',
    };
    this.wordFailureTracker = wordFailureTracker;
  }

  /**
   * Initialize for passage mode — sets up verse-by-verse navigation
   */
  initPassage(verseTexts: string[], targetId?: string, targetType?: MemorizationTargetType): void {
    this.passageTexts = verseTexts;
    this.targetId = targetId;
    this.targetType = targetType;
    this.currentVerseIndex = 0;
    this.state.verseText = verseTexts[0];
    this.state.words = verseTexts[0].split(/\s+/).filter((w) => w.length > 0);
    this.state.totalWords = this.state.words.length;
    this.state.revealedWordIndices = new Set();
    this.state.wordsRevealed = 0;
  }

  /**
   * REVEAL NEXT VERSE — navigate to the next verse in a passage
   * Resets word reveal state for the new verse
   */
  revealNextVerse(): boolean {
    if (!this.passageTexts || this.passageTexts.length <= 1) {
      this.revealNextWord();
      return false;
    }

    if (this.state.phase !== 'preview' && this.state.phase !== 'revealing') {
      throw new Error(`SessionEngine: Cannot reveal next verse from state ${this.state.phase}`);
    }

    this.state.phase = 'revealing';

    if (this.currentVerseIndex < this.passageTexts.length - 1) {
      this.currentVerseIndex++;
      this.state.verseText = this.passageTexts[this.currentVerseIndex];
      this.state.words = this.state.verseText.split(/\s+/).filter((w) => w.length > 0);
      this.state.totalWords = this.state.words.length;
      this.state.revealedWordIndices = new Set();
      this.state.wordsRevealed = 0;
      return true;
    }

    return false;
  }

  /**
   * REVEAL PREVIOUS VERSE — navigate to the previous verse in a passage
   */
  revealPrevVerse(): boolean {
    if (!this.passageTexts || this.passageTexts.length <= 1) {
      this.revealNextWord();
      return false;
    }

    if (this.currentVerseIndex > 0) {
      this.currentVerseIndex--;
      this.state.verseText = this.passageTexts[this.currentVerseIndex];
      this.state.words = this.state.verseText.split(/\s+/).filter((w) => w.length > 0);
      this.state.totalWords = this.state.words.length;
      this.state.revealedWordIndices = new Set();
      this.state.wordsRevealed = 0;
      this.state.phase = 'preview';
      return true;
    }

    return false;
  }

  /**
   * Change the exercise strategy during a session
   */
  setStrategy(strategy: ExerciseStrategy): void {
    this.strategy = strategy;
    this.state.revealedWordIndices.clear();
    this.state.wordsRevealed = 0;
    this.state.phase = 'preview';
  }

  /**
   * START preview phase — user sees full verse for 10 seconds
   */
  startPreview(): void {
    if (this.state.phase !== 'idle' && this.state.phase !== 'abandoned') {
      throw new Error(`SessionEngine: Cannot start preview from state ${this.state.phase}`);
    }

    this.state = {
      ...this.state,
      phase: 'preview',
      revealedWordIndices: new Set(),
      startedAt: Date.now(),
      wordsRevealed: 0,
      totalWords: this.state.words.length,
    };
  }

  /**
   * PROGRESSIVE REVEAL — reveal one word at a time (left-to-right)
   */
  revealNextWord(): void {
    if (this.state.phase !== 'preview' && this.state.phase !== 'revealing') {
      throw new Error(`SessionEngine: Cannot reveal words from state ${this.state.phase}`);
    }

    this.state.phase = 'revealing';

    for (let i = 0; i < this.state.totalWords; i++) {
      if (!this.state.revealedWordIndices.has(i)) {
        this.state.revealedWordIndices.add(i);
        this.state.wordsRevealed++;
        break;
      }
    }
  }

  /**
   * TAP-TO-REVEAL — user taps specific word to reveal it
   */
  revealWordAt(index: number): void {
    if (this.state.phase !== 'revealing') {
      throw new Error(`SessionEngine: Cannot reveal specific word from state ${this.state.phase}`);
    }

    if (index < 0 || index >= this.state.totalWords) {
      throw new Error(`SessionEngine: Invalid word index ${index}`);
    }

    if (!this.state.revealedWordIndices.has(index)) {
      this.state.revealedWordIndices.add(index);
      this.state.wordsRevealed++;
    }
  }

  /**
   * REVEAL SENTENCE — reveal by sentence segments
   */
  revealNextSentence(): void {
    if (this.state.phase !== 'preview' && this.state.phase !== 'revealing') {
      throw new Error(`SessionEngine: Cannot reveal sentences from state ${this.state.phase}`);
    }

    this.state.phase = 'revealing';

    const sentenceEnds: number[] = [];
    for (let i = 0; i < this.state.verseText.length; i++) {
      const char = this.state.verseText[i];
      if (char === '.' || char === '!' || char === '?') {
        let j = i + 1;
        while (j < this.state.verseText.length && this.state.verseText[j] === ' ') {
          j++;
        }
        sentenceEnds.push(j - 1);
      }
    }

    let nextEnd = -1;
    for (const end of sentenceEnds) {
      const wordsUpToEnd = this.getWordsUpToPosition(end);
      if (wordsUpToEnd.some((wIndex) => !this.state.revealedWordIndices.has(wIndex))) {
        nextEnd = end;
        break;
      }
    }

    if (nextEnd !== -1) {
      const wordsUpToNextEnd = this.getWordsUpToPosition(nextEnd);
      for (const wordIndex of wordsUpToNextEnd) {
        if (!this.state.revealedWordIndices.has(wordIndex)) {
          this.state.revealedWordIndices.add(wordIndex);
          this.state.wordsRevealed++;
        }
      }
    } else {
      // Reveal remaining words of the trailing clause if no sentence punctuation remains
      let revealedAny = false;
      for (let idx = 0; idx < this.state.totalWords; idx++) {
        if (!this.state.revealedWordIndices.has(idx)) {
          this.state.revealedWordIndices.add(idx);
          this.state.wordsRevealed++;
          revealedAny = true;
        }
      }
      if (!revealedAny) {
        this.revealNextWord();
      }
    }
  }

  /**
   * Collect sequential token indices (0..N-1) whose start character precedes or
   * touches `pos`. Preserves exact occurrence indices for repeated words instead of
   * collapsing onto `findIndex` (first occurrence).
   */
  private getWordsUpToPosition(pos: number): number[] {
    const indices: number[] = [];
    const text = this.state.verseText;
    let i = 0;
    let tokenIndex = 0;

    while (i < text.length) {
      while (i < text.length && /\s/.test(text[i])) {
        i++;
      }
      if (i >= text.length) break;
      const start = i;
      while (i < text.length && !/\s/.test(text[i])) {
        i++;
      }
      if (start <= pos && tokenIndex < this.state.words.length) {
        indices.push(tokenIndex);
      }
      tokenIndex++;
      if (start > pos) break;
    }

    return indices;
  }

  /**
   * REVEAL RANDOM — reveal words in random order
   */
  revealNextRandomWord(): void {
    if (this.state.phase !== 'preview' && this.state.phase !== 'revealing') {
      throw new Error(`SessionEngine: Cannot reveal random words from state ${this.state.phase}`);
    }

    this.state.phase = 'revealing';

    const unrevealedIndices: number[] = [];
    for (let i = 0; i < this.state.totalWords; i++) {
      if (!this.state.revealedWordIndices.has(i)) {
        unrevealedIndices.push(i);
      }
    }

    if (unrevealedIndices.length > 0) {
      const randomIndex = unrevealedIndices[Math.floor(Math.random() * unrevealedIndices.length)];
      this.state.revealedWordIndices.add(randomIndex);
      this.state.wordsRevealed++;
    }
  }

  /**
   * REVEAL BY DIFFICULTY
   */
  revealNextDifficultyWord(): void {
    if (this.state.phase !== 'preview' && this.state.phase !== 'revealing') {
      throw new Error(`SessionEngine: Cannot reveal by difficulty from state ${this.state.phase}`);
    }

    this.state.phase = 'revealing';
    this.revealNextWord();
  }

  /**
   * VERIFY answer
   */
  verifyAnswer(userInput: string): VerificationResult {
    const comparisonEngine = new ComparisonEngine();
    return comparisonEngine.compare(userInput, this.state.verseText);
  }

  /**
   * Validate session completeness
   */
  isComplete(): boolean {
    return this.state.revealedWordIndices.size >= this.state.totalWords;
  }

  /**
   * Get session progress (0-1)
   */
  getProgress(): number {
    return this.state.totalWords > 0 ? this.state.wordsRevealed / this.state.totalWords : 0;
  }

  /**
   * END session and calculate final rating
   */
  endSession(complete: boolean): { rating: Rating; progress: number } {
    const progress = this.getProgress();
    let rating: Rating;

    if (!complete) {
      rating = Rating.AGAIN;
      this.state.phase = 'abandoned';
    } else if (progress >= 0.9) {
      rating = Rating.EASY;
      this.state.phase = 'confirmed';
    } else if (progress >= 0.6) {
      rating = Rating.GOOD;
      this.state.phase = 'confirmed';
    } else if (progress >= 0.3) {
      rating = Rating.HARD;
      this.state.phase = 'confirmed';
    } else {
      rating = Rating.AGAIN;
      this.state.phase = 'confirmed';
    }

    this.state.durationSeconds = Math.round((Date.now() - this.state.startedAt) / 1000);
    return { rating, progress };
  }

  /**
   * Reset session for retry
   */
  resetSession(): void {
    this.state.revealedWordIndices.clear();
    this.state.wordsRevealed = 0;
    this.state.phase = 'preview';
    this.state.startedAt = Date.now();
    this.wordFailureTracker?.clear();
  }

  /**
   * Record word failures based on verification result, matching normalized tokens
   * occurrence-by-occurrence so punctuated words ("Parole,") and 2nd/3rd repeated
   * occurrences record their exact `wordIndex` instead of collapsing onto index 0.
   */
  recordWordFailures(verification: VerificationResult, now: number): void {
    const comparison = new ComparisonEngine();

    // When compare() captured the user's answer, use LCS occurrence alignment so
    // omitted/substituted words never shift subsequent occurrences out of phase.
    if (typeof verification.userInput === 'string') {
      const diag = comparison.evaluateWordOccurrences(this.state.verseText, verification.userInput);
      for (const outcome of diag.outcomes) {
        if (!outcome.matched) {
          this.wordFailureTracker?.recordFailure(
            outcome.normalizedWord || outcome.surfaceWord,
            outcome.wordIndex,
            now,
          );
        }
      }
      return;
    }

    const normalizedVerseTokens = this.state.words.map((surface) =>
      comparison.tokenize(comparison.normalize(surface)),
    );
    const claimedSurfaceIndices = new Set<number>();

    const claimNextOccurrenceIndex = (rawWord: string): number => {
      const targetNorm = comparison.normalize(rawWord);
      if (!targetNorm) return -1;
      for (let idx = 0; idx < normalizedVerseTokens.length; idx++) {
        if (claimedSurfaceIndices.has(idx)) continue;
        const subTokens = normalizedVerseTokens[idx];
        if (
          subTokens.includes(targetNorm) ||
          subTokens.join(' ') === targetNorm ||
          this.state.words[idx]?.toLowerCase() === rawWord.toLowerCase()
        ) {
          claimedSurfaceIndices.add(idx);
          return idx;
        }
      }
      return -1;
    };

    // Reserve correctly recalled words first so a missed later occurrence never blames index 0
    for (const correct of verification.correctWords ?? []) {
      claimNextOccurrenceIndex(correct);
    }

    for (const word of verification.missingWords) {
      const wordIndex = claimNextOccurrenceIndex(word);
      if (wordIndex !== -1) {
        this.wordFailureTracker?.recordFailure(word, wordIndex, now);
      }
    }

    for (const sub of verification.substitutedWords) {
      const wordIndex = claimNextOccurrenceIndex(sub.expected);
      if (wordIndex !== -1) {
        this.wordFailureTracker?.recordFailure(sub.expected, wordIndex, now);
      }
    }
  }

  /**
   * Get the most forgotten words for this session
   */
  getMostForgottenWords(
    count: number = 3,
  ): Array<{ word: string; failCount: number; lastFailedAt: number; position: number }> {
    return this.wordFailureTracker?.getMostForgottenWords(count) ?? [];
  }

  /**
   * Check if a word is frequently forgotten
   */
  isWordForgotten(word: string, threshold: number = 2): boolean {
    return (this.wordFailureTracker?.getFailureRate(word) ?? 0) >= threshold;
  }

  // ====================
  // Passage-specific getters
  // ====================

  getCurrentVerseIndex(): number {
    return this.currentVerseIndex;
  }

  getTotalVerses(): number {
    return this.passageTexts?.length ?? 1;
  }

  isPassage(): boolean {
    return this.targetType === 'passage';
  }

  getTargetId(): string | undefined {
    return this.targetId;
  }

  getTargetType(): MemorizationTargetType | undefined {
    return this.targetType;
  }

  getState(): SessionState {
    return this.state;
  }
}
