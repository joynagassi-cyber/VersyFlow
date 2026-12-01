/**
 * Service Layer — Memorization orchestration
 * See MEMORY_ENGINE_SPEC.md
 */

import { SessionEngine } from './session-engine';
import { MemorizationStorageAdapter } from './storage-adapter';
import { fsrsRatingToString } from './entities';
import type { IFsrsEngine, FsrsState } from '@/domains/fsrs';
import { Rating as FsrsRating } from '@/domains/fsrs';
import type { IStorage } from '@/infrastructure/storage/storage-types';
import { eventBus, DomainEventTypes } from '../events';
import type { MemorizationRecord, ReviewLogEntry, WordPerformance, WordPerformanceSnapshot, MemorizationTarget} from './entities';
import { MemorizationTargetType, ContentReference } from './entities';

export class MemorizationService {
  private storageAdapter: MemorizationStorageAdapter;

  constructor(
    storage: IStorage,
    private fsrsEngine: IFsrsEngine,
    private profileId: string = 'default',
  ) {
    this.storageAdapter = new MemorizationStorageAdapter(storage, `versyflow:${profileId}:`);
  }

  /**
   * Generate storage key prefix for a learner profile
   */
  private profileKeyPrefix(profileId: string): string {
    return `versyflow:${profileId}:`;
  }

  /**
   * Save a memorized record to storage (profile-scoped)
   */
  async saveMemorizedRecord(record: Omit<MemorizationRecord, 'id' | 'learnerProfileId'>, profileId?: string): Promise<void> {
    const effectiveId = profileId || this.profileId;
    const recordId = `${record.bookId}:${record.chapterNumber}:${record.verseNumber}:${record.translationId}`;
    // The service derives the profile id; it is the single source of truth, so it
    // is applied AFTER the spread and is not part of the input type.
    const fullRecord: MemorizationRecord = { id: recordId, ...record, learnerProfileId: effectiveId };
    await this.storageAdapter.saveRecord(fullRecord);
  }

  /**
   * Save a review log entry for a memorization record (profile-scoped)
   */
  async saveReviewLog(logEntry: Omit<ReviewLogEntry, 'id'>, profileId?: string): Promise<void> {
    // Profile scoping is enforced by the storage adapter's key prefix; ReviewLogEntry
    // itself carries no learnerProfileId. `profileId` is accepted for signature
    // stability and future per-profile adapter instances.
    void profileId;
    const logId = crypto.randomUUID();
    const fullLog: ReviewLogEntry = { id: logId, ...logEntry };
    await this.storageAdapter.saveReviewLog(fullLog);
  }

  /**
   * Get all review logs for a memorization record (profile-scoped)
   */
  async getReviewLogsForRecord(recordId: string, profileId?: string): Promise<ReviewLogEntry[]> {
    return this.storageAdapter.getReviewLogs(recordId);
  }

  /**
   * Get all review logs across all records for a profile (profile-scoped)
   */
  async getAllReviewLogs(profileId?: string): Promise<ReviewLogEntry[]> {
    return this.storageAdapter.getAllReviewLogs();
  }

  /**
   * Get a memorized record by its composite key (profile-scoped)
   */
  async getMemorizedRecord(bookId: string, chapter: number, verse: number, translationId: string, profileId?: string): Promise<MemorizationRecord | null> {
    const recordId = `${bookId}:${chapter}:${verse}:${translationId}`;
    return this.storageAdapter.getRecord(recordId);
  }

  /**
   * Get all memorized records for a profile (profile-scoped)
   */
  async getAllMemorized(profileId?: string): Promise<MemorizationRecord[]> {
    return this.storageAdapter.getAllRecords();
  }

  /**
   * Get all memorized records that are due for review (profile-scoped)
   */
  async getDueRecords(profileId?: string): Promise<MemorizationRecord[]> {
    return this.storageAdapter.getDueRecords();
  }

  /**
   * Update a record after a review (FSRS state update) AND save review log
   */
  async updateRecordAfterReview(
    recordId: string,
    rating: FsrsRating,
    newFsrsState: FsrsState,
    newNextReviewAt: number,
    wordPerformance?: WordPerformance[],
    stabilityBefore?: number,
    difficultyBefore?: number,
    predictedInterval?: number,
    actualInterval?: number | null,
    profileId?: string,
    _now?: Date | number,
    _attemptId?: string,
  ): Promise<boolean> {
    try {
      const effectiveProfileId = profileId || this.profileId;
      const recordStr = await this.storageAdapter.getRecord(recordId);
      if (!recordStr) return false;

      const previousSnapshot: MemorizationRecord = {
        ...recordStr,
        fsrsState: { ...recordStr.fsrsState },
        verseTexts: recordStr.verseTexts ? [...recordStr.verseTexts] : undefined,
        tags: Array.isArray(recordStr.tags) ? [...recordStr.tags] : [],
        wordPerformance: Array.isArray(recordStr.wordPerformance)
          ? recordStr.wordPerformance.map((wp) => ({ ...wp }))
          : [],
      };
      const record: MemorizationRecord = {
        ...previousSnapshot,
        fsrsState: newFsrsState,
        nextReviewAt: newNextReviewAt,
        lastReviewedAt: Date.now(),
        reviewCount: (recordStr.reviewCount || 0) + 1,
        wordPerformance: wordPerformance ?? previousSnapshot.wordPerformance,
      };

      // Capture state before update
      const stabilityBeforeValue = stabilityBefore ?? previousSnapshot.fsrsState.stability;
      const difficultyBeforeValue = difficultyBefore ?? previousSnapshot.fsrsState.difficulty;
      const actualIntervalValue =
        actualInterval !== undefined
          ? actualInterval
          : (previousSnapshot.fsrsState.lastInterval ?? null);
      const predictedIntervalValue =
        predictedInterval !== undefined
          ? predictedInterval
          : previousSnapshot.fsrsState.nextInterval ?? 0;

      await this.storageAdapter.saveRecord(record);

      // Create and save review log entry
      const reviewLog: Omit<ReviewLogEntry, 'id'> = {
        memorizationRecordId: recordId,
        answeredAt: Date.now(),
        rating: fsrsRatingToString(rating),
        actualInterval: actualIntervalValue,
        predictedInterval: predictedIntervalValue,
        stabilityBefore: stabilityBeforeValue,
        stabilityAfter: newFsrsState.stability,
        difficultyBefore: difficultyBeforeValue,
        difficultyAfter: newFsrsState.difficulty,
        wordPerformance: (wordPerformance ?? []) as unknown as WordPerformanceSnapshot[],
      };
      try {
        await this.saveReviewLog(reviewLog, effectiveProfileId);
      } catch (logError) {
        await this.storageAdapter.saveRecord(previousSnapshot).catch(() => {});
        throw logError;
      }

      // Emit the record-level review event. The enriched payload carries
      // before/after FSRS state so TelemetryListener can record a
      // `review.completed` telemetry event without a PII round-trip.
      eventBus.emit({
        id: crypto.randomUUID(),
        type: DomainEventTypes.RECORD_REVIEWED,
        timestamp: Date.now(),
        payload: {
          recordId,
          rating,
          previousStability: stabilityBeforeValue,
          newStability: newFsrsState.stability,
          previousDifficulty: difficultyBeforeValue,
          newDifficulty: newFsrsState.difficulty,
          predictedInterval: predictedIntervalValue,
        },
      });

      // Emit the session-level completion event (used by TelemetryListener
      // and any other consumers that track session boundaries).
      eventBus.emit({
        id: crypto.randomUUID(),
        type: DomainEventTypes.REVIEW_COMPLETED,
        timestamp: Date.now(),
        payload: {
          recordId,
          rating,
          previousStability: stabilityBeforeValue,
          newStability: newFsrsState.stability,
          previousDifficulty: difficultyBeforeValue,
          newDifficulty: newFsrsState.difficulty,
          predictedInterval: predictedIntervalValue,
          timeSpentMs: 0,
        },
      });

      return true;
    } catch (error) {
      console.error('[MemorizationService] updateRecordAfterReview failed:', error);
      return false;
    }
  }

  /**
   * Complete memorization flow: start session → reveal words → verify → save to storage
   */
  async memorizeVerse(params: {
    bookId: string;
    chapterNumber: number;
    verseNumber: number;
    translationId: string;
    verseText: string;
    referenceDisplay: string;
    profileId: string;
  }): Promise<{ success: boolean; rating: FsrsRating; nextReviewAt: number }> {
    try {
      const engine = new SessionEngine(params.verseText);
      engine.startPreview();
      const isComplete = engine.isComplete();
      if (!isComplete) throw new Error('Session not complete — user must reveal all words');

      const { rating } = engine.endSession(true);
      const newFsrsState = await this.fsrsEngine.newState(0);
      const review = await this.fsrsEngine.review(newFsrsState, rating);

      await this.saveMemorizedRecord({
        bookId: params.bookId,
        chapterNumber: params.chapterNumber,
        verseNumber: params.verseNumber,
        translationId: params.translationId,
        bibleVerseReference: params.referenceDisplay,
        bibleVerseText: params.verseText,
        status: isComplete ? 'mastered' : 'in-progress',
        fsrsState: review.state,
        nextReviewAt: review.due.getTime(),
        createdAt: Date.now(),
        lastReviewedAt: null,
        reviewCount: 0,
        totalReviewMinutes: 0,
        wordPerformance: [],
        favorite: false,
        tags: [],
      }, params.profileId);

      const recordId = `${params.bookId}:${params.chapterNumber}:${params.verseNumber}:${params.translationId}`;
      eventBus.emit({
        id: crypto.randomUUID(),
        type: DomainEventTypes.VERSE_MEMORIZED,
        timestamp: Date.now(),
        payload: { recordId, rating, stability: review.state.stability, nextReviewAt: review.due.getTime() },
      });

      return { success: true, rating, nextReviewAt: review.due.getTime() };
    } catch (error) {
      console.error('[MemorizationService] Memorize failed:', error);
      return { success: false, rating: FsrsRating.AGAIN, nextReviewAt: Date.now() };
    }
  }

  /**
   * Memorize a target (single verse or passage)
   * Main entry point for the new target-oriented architecture
   */
  async memorizeTarget(target: MemorizationTarget, verseText: string, verseTexts?: string[], profileId?: string): Promise<{ success: boolean; rating: FsrsRating; nextReviewAt: number; recordId: string }> {
    try {
      const engine = new SessionEngine(verseText);
      engine.startPreview();
      const isComplete = engine.isComplete();
      if (!isComplete) throw new Error('Session not complete — user must reveal all words');

      const { rating } = engine.endSession(true);
      const newFsrsState = await this.fsrsEngine.newState(0);
      const review = await this.fsrsEngine.review(newFsrsState, rating);

      const isPassage = target.type === 'passage';
      const recordId = this.generateTargetId(target);
      const record: Omit<MemorizationRecord, 'id' | 'learnerProfileId'> = {
        bookId: target.reference.bookId,
        chapterNumber: target.reference.chapter,
        verseNumber: target.reference.startVerse,
        endVerse: target.reference.endVerse,
        translationId: target.reference.translationId,
        bibleVerseReference: target.displayReference,
        bibleVerseText: verseText,
        verseTexts,
        status: isComplete ? 'mastered' : 'in-progress',
        fsrsState: review.state,
        nextReviewAt: review.due.getTime(),
        createdAt: Date.now(),
        lastReviewedAt: null,
        reviewCount: 0,
        totalReviewMinutes: 0,
        wordPerformance: [],
        favorite: false,
        tags: [],
        targetId: recordId,
        targetType: target.type,
      };

      await this.saveMemorizedRecord(record, profileId);

      eventBus.emit({
        id: crypto.randomUUID(),
        type: DomainEventTypes.TARGET_MEMORIZED,
        timestamp: Date.now(),
        payload: {
          targetId: recordId,
          targetType: target.type,
          rating,
          stability: review.state.stability,
          nextReviewAt: review.due.getTime(),
          verseCount: isPassage ? (target.reference.endVerse! - target.reference.startVerse + 1) : 1,
        },
      });

      return { success: true, rating, nextReviewAt: review.due.getTime(), recordId };
    } catch (error) {
      console.error('[MemorizationService] memorizeTarget failed:', error);
      return { success: false, rating: FsrsRating.AGAIN, nextReviewAt: Date.now(), recordId: '' };
    }
  }

  /**
   * Generate a stable target ID from a MemorizationTarget
   */
  private generateTargetId(target: MemorizationTarget): string {
    if (target.type === 'single-verse') {
      return `${target.reference.bookId}:${target.reference.chapter}:${target.reference.startVerse}:${target.reference.translationId}`;
    }
    return target.id;
  }
}
