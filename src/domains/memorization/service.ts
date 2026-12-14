/**
 * Service Layer — Memorization orchestration
 * See MEMORY_ENGINE_SPEC.md
 */

import { SessionEngine } from './session-engine';
import { MemorizationStorageAdapter } from './storage-adapter';
import {
  areOptionalRecordsEquivalent,
  fsrsRatingToString,
  getRatingOrigin,
  mergeAppliedAttempts,
} from './entities';
import type { IFsrsEngine, FsrsState } from '@/domains/fsrs';
import { Rating as FsrsRating } from '@/domains/fsrs';
import type { IStorage } from '@/infrastructure/storage/storage-types';
import { localDateKey, resolveActivityDate } from '@/lib/calendar-day';
import { eventBus, DomainEventTypes } from '../events';
import type {
  MemorizationRecord,
  PersistedAttemptRecord,
  ReviewLogEntry,
  WordPerformance,
  WordPerformanceSnapshot,
  MemorizationTarget,
} from './entities';

const COMMITTED_ATTEMPT_TOKENS_STORAGE_KEY = 'versyflow:memorization:committed-attempt-logs:v1';
const MAX_STORED_COMMITTED_TOKENS = 4096;
const baseServiceRecordQueues = new Map<string, Promise<void>>();
const baseServiceCommittedTokens = new Set<string>();

function isBaseTokenCommitted(commitToken: string): boolean {
  if (baseServiceCommittedTokens.has(commitToken)) return true;
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(COMMITTED_ATTEMPT_TOKENS_STORAGE_KEY);
    if (!raw) return false;
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.includes(commitToken)) {
      baseServiceCommittedTokens.add(commitToken);
      return true;
    }
  } catch {
    /* ignore storage errors */
  }
  return false;
}

function markBaseTokenCommitted(commitToken: string): void {
  baseServiceCommittedTokens.add(commitToken);
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(COMMITTED_ATTEMPT_TOKENS_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(parsed)
      ? parsed.filter((t): t is string => typeof t === 'string' && t !== commitToken)
      : [];
    list.push(commitToken);
    localStorage.setItem(
      COMMITTED_ATTEMPT_TOKENS_STORAGE_KEY,
      JSON.stringify(list.slice(-MAX_STORED_COMMITTED_TOKENS)),
    );
  } catch {
    /* ignore storage errors */
  }
}

async function withBaseServiceRecordLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = baseServiceRecordQueues.get(key) ?? Promise.resolve();
  const { promise: gate, resolve: release } = Promise.withResolvers<void>();
  const queued = previous.catch(() => {}).then(() => gate);
  baseServiceRecordQueues.set(key, queued);
  await previous.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (baseServiceRecordQueues.get(key) === queued) {
      baseServiceRecordQueues.delete(key);
    }
  }
}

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
  async saveMemorizedRecord(
    record: Omit<MemorizationRecord, 'id' | 'learnerProfileId'>,
    profileId?: string,
  ): Promise<void> {
    const effectiveId = profileId || this.profileId;
    const recordId = `${record.bookId}:${record.chapterNumber}:${record.verseNumber}:${record.translationId}`;
    const origin = getRatingOrigin(record);
    await withBaseServiceRecordLock(`${effectiveId}:${recordId}`, async () => {
      const existing = await this.storageAdapter.getRecord(recordId);
      if (
        origin?.attemptRecord?.attemptId &&
        existing?.appliedAttempts?.some(
          (item) => item.attemptId === origin.attemptRecord?.attemptId,
        )
      ) {
        return;
      }

      let candidate: Omit<MemorizationRecord, 'id' | 'learnerProfileId'> = record;
      if (origin && !areOptionalRecordsEquivalent(existing, origin.priorSnapshot)) {
        const effectiveAnsweredAt = Math.max(origin.answeredAt, existing?.lastReviewedAt ?? 0);
        const priorState: FsrsState = existing
          ? existing.fsrsState
          : await this.fsrsEngine.newState(0, effectiveAnsweredAt);
        const review = await this.fsrsEngine.review(priorState, origin.rating, effectiveAnsweredAt);
        const nextStatus =
          (origin.rating as FsrsRating) === FsrsRating.AGAIN
            ? 'in-progress'
            : existing?.status === 'mastered' ||
                (review.state.stability > 30 && review.state.repetitions >= 5)
              ? 'mastered'
              : 'in-progress';
        const activityDate = resolveActivityDate(
          origin.attemptRecord?.logEntry.activityDate,
          origin.answeredAt,
        );
        candidate = {
          ...record,
          status: nextStatus,
          fsrsState: review.state,
          favorite: existing ? existing.favorite : record.favorite,
          tags: existing ? [...existing.tags] : record.tags,
          fragileWordsAck: existing ? existing.fragileWordsAck : record.fragileWordsAck,
          createdAt: existing?.createdAt ?? record.createdAt,
          createdLocalDate: existing
            ? (existing.createdLocalDate ?? record.createdLocalDate)
            : (record.createdLocalDate ?? activityDate),
          lastReviewedAt: effectiveAnsweredAt,
          lastReviewedLocalDate: activityDate,
          nextReviewAt: review.due.getTime(),
          reviewCount: (existing?.reviewCount ?? 0) + 1,
          totalReviewMinutes: (existing?.totalReviewMinutes ?? 0) + (origin.addedMinutes ?? 0),
          wordPerformance: existing ? existing.wordPerformance : record.wordPerformance,
        };
      }

      const incomingAttempts = origin?.attemptRecord
        ? [...(candidate.appliedAttempts ?? []), origin.attemptRecord]
        : candidate.appliedAttempts;
      const mergedAttempts = mergeAppliedAttempts(existing?.appliedAttempts, incomingAttempts);
      // The service derives the profile id; it is the single source of truth, so it
      // is applied AFTER the spread and is not part of the input type.
      const fullRecord: MemorizationRecord = {
        id: recordId,
        ...candidate,
        learnerProfileId: effectiveId,
        ...(mergedAttempts ? { appliedAttempts: mergedAttempts } : {}),
      };
      await this.storageAdapter.saveRecord(fullRecord);
    });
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
    const fullLog: ReviewLogEntry = {
      id: logId,
      ...logEntry,
      activityDate: resolveActivityDate(logEntry.activityDate, logEntry.answeredAt),
    };
    await this.storageAdapter.saveReviewLog(fullLog);
  }

  /**
   * Get all review logs for a memorization record (profile-scoped)
   */
  async getReviewLogsForRecord(recordId: string, profileId?: string): Promise<ReviewLogEntry[]> {
    void profileId; // The adapter's key prefix already scopes this service to its profile.
    return this.storageAdapter.getReviewLogs(recordId);
  }

  /**
   * Get all review logs across all records for a profile (profile-scoped)
   */
  async getAllReviewLogs(profileId?: string): Promise<ReviewLogEntry[]> {
    void profileId; // The adapter's key prefix already scopes this service to its profile.
    return this.storageAdapter.getAllReviewLogs();
  }

  /**
   * Get a memorized record by its composite key (profile-scoped)
   */
  async getMemorizedRecord(
    bookId: string,
    chapter: number,
    verse: number,
    translationId: string,
    profileId?: string,
  ): Promise<MemorizationRecord | null> {
    void profileId; // The adapter's key prefix already scopes this service to its profile.
    const recordId = `${bookId}:${chapter}:${verse}:${translationId}`;
    return this.storageAdapter.getRecord(recordId);
  }

  /**
   * Get all memorized records for a profile (profile-scoped)
   */
  async getAllMemorized(profileId?: string): Promise<MemorizationRecord[]> {
    void profileId; // The adapter's key prefix already scopes this service to its profile.
    return this.storageAdapter.getAllRecords();
  }

  /**
   * Get all memorized records that are due for review (profile-scoped)
   */
  async getDueRecords(profileId?: string): Promise<MemorizationRecord[]> {
    void profileId; // The adapter's key prefix already scopes this service to its profile.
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
    attemptId?: string,
  ): Promise<boolean> {
    const effectiveProfileId = profileId || this.profileId;
    const trimmedAttemptId =
      typeof attemptId === 'string' && attemptId.trim().length > 0 ? attemptId.trim() : null;

    return withBaseServiceRecordLock(`${effectiveProfileId}:${recordId}`, async () => {
      try {
        const recordStr = await this.storageAdapter.getRecord(recordId);
        if (!recordStr) return false;

        if (trimmedAttemptId && Array.isArray(recordStr.appliedAttempts)) {
          const persisted = recordStr.appliedAttempts.find((a) => a.attemptId === trimmedAttemptId);
          if (persisted) {
            if (isBaseTokenCommitted(persisted.commitToken)) {
              return true;
            }
            await this.saveReviewLog(persisted.logEntry, effectiveProfileId);
            markBaseTokenCommitted(persisted.commitToken);
            return true;
          }
        }

        const previousSnapshot: MemorizationRecord = {
          ...recordStr,
          fsrsState: { ...recordStr.fsrsState },
          verseTexts: recordStr.verseTexts ? [...recordStr.verseTexts] : undefined,
          tags: Array.isArray(recordStr.tags) ? [...recordStr.tags] : [],
          wordPerformance: Array.isArray(recordStr.wordPerformance)
            ? recordStr.wordPerformance.map((wp) => ({ ...wp }))
            : [],
          appliedAttempts: Array.isArray(recordStr.appliedAttempts)
            ? recordStr.appliedAttempts.map((att) => ({ ...att }))
            : undefined,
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
            : (previousSnapshot.fsrsState.nextInterval ?? 0);

        const nowMs = Date.now();
        const activityDate = localDateKey(nowMs);
        const reviewLog: Omit<ReviewLogEntry, 'id'> = {
          memorizationRecordId: recordId,
          answeredAt: nowMs,
          activityDate,
          rating: fsrsRatingToString(rating),
          actualInterval: actualIntervalValue,
          predictedInterval: predictedIntervalValue,
          stabilityBefore: stabilityBeforeValue,
          stabilityAfter: newFsrsState.stability,
          difficultyBefore: difficultyBeforeValue,
          difficultyAfter: newFsrsState.difficulty,
          wordPerformance: (wordPerformance ?? []) as unknown as WordPerformanceSnapshot[],
        };
        const commitToken = crypto.randomUUID();
        const nextAttempts: PersistedAttemptRecord[] | undefined = trimmedAttemptId
          ? [
              ...(previousSnapshot.appliedAttempts ?? []).filter(
                (a) => a.attemptId !== trimmedAttemptId,
              ),
              {
                attemptId: trimmedAttemptId,
                commitToken,
                kind: 'review' as const,
                scheduledDays: predictedIntervalValue,
                dueMs: newNextReviewAt,
                answeredAt: nowMs,
                rating,
                nextState: newFsrsState,
                durationMs: 0,
                logEntry: reviewLog,
              },
            ].slice(-64)
          : previousSnapshot.appliedAttempts;

        const record: MemorizationRecord = {
          ...previousSnapshot,
          fsrsState: newFsrsState,
          nextReviewAt: newNextReviewAt,
          lastReviewedAt: nowMs,
          lastReviewedLocalDate: activityDate,
          reviewCount: (recordStr.reviewCount || 0) + 1,
          wordPerformance: wordPerformance ?? previousSnapshot.wordPerformance,
          ...(nextAttempts ? { appliedAttempts: nextAttempts } : {}),
        };

        await this.storageAdapter.saveRecord(record);

        try {
          await this.saveReviewLog(reviewLog, effectiveProfileId);
        } catch (logError) {
          await this.storageAdapter
            .compareAndRestoreRecord(recordId, record, previousSnapshot)
            .catch(() => false);
          throw logError;
        }

        if (trimmedAttemptId) {
          markBaseTokenCommitted(commitToken);
        }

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
    });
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
      const createdAt = Date.now();

      await this.saveMemorizedRecord(
        {
          bookId: params.bookId,
          chapterNumber: params.chapterNumber,
          verseNumber: params.verseNumber,
          translationId: params.translationId,
          bibleVerseReference: params.referenceDisplay,
          bibleVerseText: params.verseText,
          status: isComplete ? 'mastered' : 'in-progress',
          fsrsState: review.state,
          nextReviewAt: review.due.getTime(),
          createdAt,
          createdLocalDate: localDateKey(createdAt),
          lastReviewedAt: null,
          reviewCount: 0,
          totalReviewMinutes: 0,
          wordPerformance: [],
          favorite: false,
          tags: [],
        },
        params.profileId,
      );

      const recordId = `${params.bookId}:${params.chapterNumber}:${params.verseNumber}:${params.translationId}`;
      eventBus.emit({
        id: crypto.randomUUID(),
        type: DomainEventTypes.VERSE_MEMORIZED,
        timestamp: Date.now(),
        payload: {
          recordId,
          rating,
          stability: review.state.stability,
          nextReviewAt: review.due.getTime(),
        },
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
  async memorizeTarget(
    target: MemorizationTarget,
    verseText: string,
    verseTexts?: string[],
    profileId?: string,
  ): Promise<{ success: boolean; rating: FsrsRating; nextReviewAt: number; recordId: string }> {
    try {
      const engine = new SessionEngine(verseText);
      engine.startPreview();
      const isComplete = engine.isComplete();
      if (!isComplete) throw new Error('Session not complete — user must reveal all words');

      const { rating } = engine.endSession(true);
      const newFsrsState = await this.fsrsEngine.newState(0);
      const review = await this.fsrsEngine.review(newFsrsState, rating);
      const createdAt = Date.now();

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
        createdAt,
        createdLocalDate: localDateKey(createdAt),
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
          verseCount: isPassage ? target.reference.endVerse! - target.reference.startVerse + 1 : 1,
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
