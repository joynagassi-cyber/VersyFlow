/**
 * LocalMemorizationService — Repository-backed MemorizationService.
 *
 * Extends the pure {@link MemorizationService} and re-targets every record
 * read/write onto the {@link IMemorizationRepository} — the single write path
 * of the app.
 *
 * Key deterministic guarantees:
 * 1. Resolves records seamlessly across BOTH RFC-4122 `recordUuid(userId, tuple)`
 *    ids (used by `MockMemorizationRepository.upsert`) AND legacy composite keys
 *    (`${bookId}:${chapter}:${verse}:${translationId}`).
 * 2. Merges per-occurrence `wordPerformance` by exact `wordIndex` so repeated
 *    words in a verse preserve independent accuracy & hesitation histories
 *    (powering `ModeMask`'s `forgottenFirst` strategy).
 * 3. Provides `recordLearningAttempt()` — a single unified, modality-aware FSRS-5
 *    write path shared by every learning mode (`discover`, `cloze`, `flashcard`,
 *    `write`, `review`, and `memorization/session`) that always updates the record,
 *    writes an immutable `ReviewLogEntry`, emits telemetry/streak events, and
 *    refreshes intelligent local reminders.
 */

import { MemorizationService } from '@/domains/memorization/service';
import { eventBus, DomainEventTypes } from '@/domains/events';
import { fsrsRatingToString } from '@/domains/memorization/entities';
import type {
  MemorizationRecord,
  MemorizationStatus,
  ReviewLogEntry,
  WordPerformance,
  WordPerformanceSnapshot,
} from '@/domains/memorization/entities';
import {
  Rating as FsrsRatingValue,
  reconcileModalityReview,
  resolveFsrsClock,
  type IFsrsEngine,
  type LearningModality,
  type Rating as FsrsRating,
  type FsrsState,
} from '@/domains/fsrs';
import type { IStorage } from '@/infrastructure/storage/storage-types';
import {
  canonicalizeRecordEndVerse,
  recordUuid,
  type CanonicalEndVerseCandidate,
} from '@/infrastructure/repository/ports';
import {
  getMemorizationRepository,
  getReviewLogRepository,
} from '@/infrastructure/repository/mode-repositories';

const MS_PER_DAY = 86_400_000;

export interface WordAttemptObservation {
  wordIndex: number;
  word: string;
  recalled: boolean;
  recallTimeMs?: number;
}

/**
 * Deterministically merge incremental per-token recall observations into an
 * existing `WordPerformance[]` array, keyed by exact `wordIndex` so repeated
 * occurrences of the same word in a verse stay distinct.
 */
export function mergeWordPerformance(
  existing: WordPerformance[] | undefined,
  observations: WordAttemptObservation[] | undefined,
): WordPerformance[] {
  const byIndex = new Map<number, WordPerformance>();
  for (const item of existing ?? []) {
    if (!item || typeof item.wordIndex !== 'number' || item.wordIndex < 0) continue;
    byIndex.set(item.wordIndex, { ...item });
  }

  for (const obs of observations ?? []) {
    if (!obs || typeof obs.wordIndex !== 'number' || obs.wordIndex < 0) continue;
    const prev = byIndex.get(obs.wordIndex);
    const prevCorrect = prev?.correctRecalls ?? 0;
    const prevFailed = prev?.failedRecalls ?? 0;
    const prevTotal = prevCorrect + prevFailed;
    const nextCorrect = prevCorrect + (obs.recalled ? 1 : 0);
    const nextFailed = prevFailed + (obs.recalled ? 0 : 1);
    const nextTotal = nextCorrect + nextFailed;

    const sampleMs =
      typeof obs.recallTimeMs === 'number' && Number.isFinite(obs.recallTimeMs) && obs.recallTimeMs >= 0
        ? obs.recallTimeMs
        : prev?.avgRecallTimeMs ?? 0;
    const avgRecallTimeMs =
      prevTotal === 0
        ? Math.round(sampleMs)
        : Math.round(((prev?.avgRecallTimeMs ?? 0) * prevTotal + sampleMs) / nextTotal);

    byIndex.set(obs.wordIndex, {
      wordIndex: obs.wordIndex,
      word: obs.word || prev?.word || '',
      correctRecalls: nextCorrect,
      failedRecalls: nextFailed,
      avgRecallTimeMs,
      totalAttempts: nextTotal,
      errorCount: nextFailed,
    });
  }

  return Array.from(byIndex.values()).sort((a, b) => a.wordIndex - b.wordIndex);
}

function toWordPerformanceSnapshot(
  w: WordPerformance,
): WordPerformanceSnapshot {
  const total = (w.totalAttempts ?? 0) || w.correctRecalls + w.failedRecalls;
  const recalled = w.failedRecalls === 0 && total > 0;
  return {
    wordIndex: w.wordIndex,
    word: w.word,
    recalled,
    incorrect: !recalled,
    timeToRevealMs: w.avgRecallTimeMs || null,
    suggestedWord: w.word,
    expectedWord: w.word,
  };
}

function deriveNextStatus(
  previousStatus: MemorizationStatus | undefined,
  rating: FsrsRating,
  nextState: FsrsState,
): MemorizationStatus {
  // Honest lapse recovery: if a previously mastered verse fails recall (AGAIN),
  // move it back to 'in-progress' so `listDueByUser` schedules gentle reactivation
  // instead of hiding a forgotten verse forever.
  if (rating === FsrsRatingValue.AGAIN) {
    return 'in-progress';
  }
  if (
    previousStatus === 'mastered' ||
    (nextState.stability > 30 && nextState.repetitions >= 5)
  ) {
    return 'mastered';
  }
  return 'in-progress';
}

/**
 * Minimal write surface of the repository used here. Keeps the class testable
 * with a stub and identical to the production `IMemorizationRepository`.
 */
export interface MemorizationRepoLike {
  getById(userId: string, recordId: string): Promise<MemorizationRecord | null>;
  listDueByUser(
    userId: string,
    beforeMs?: number,
  ): Promise<MemorizationRecord[]>;
  listByUser(userId: string): Promise<MemorizationRecord[]>;
  upsert(
    userId: string,
    record: Omit<MemorizationRecord, 'id' | 'learnerProfileId' | 'updatedAt'>,
  ): Promise<void>;
  computeId?(
    userId: string,
    record: Pick<
      MemorizationRecord,
      'bookId' | 'chapterNumber' | 'verseNumber' | 'endVerse' | 'translationId'
    >,
  ): string;
}

/** A no-op `IStorage` used only to satisfy the parent constructor. */
export const NoopStorage: IStorage = {
  async get() {
    return null;
  },
  async set() {},
  async delete() {},
  async getAllKeys() {
    return [];
  },
  async clear() {},
};

export interface RecordLearningAttemptParams {
  bookId: string;
  chapterNumber: number;
  verseNumber: number;
  endVerse?: number;
  translationId: string;
  bibleVerseReference: string;
  bibleVerseText: string;
  verseTexts?: string[];
  rating: FsrsRating;
  modality: LearningModality;
  maskRatio?: number;
  wordObservations?: WordAttemptObservation[];
  durationMs?: number;
  profileId?: string;
  now?: Date | number;
}

export interface RecordLearningAttemptResult {
  record: MemorizationRecord;
  scheduledDays: number;
  due: Date;
}

export class LocalMemorizationService extends MemorizationService {
  private readonly localFsrsEngine: IFsrsEngine;
  private readonly repo: MemorizationRepoLike;
  private readonly userIdProvider: () => Promise<string | null>;
  private readonly myProfileId: string;
  private readonly reviewLogWriter: (
    userId: string,
    entry: Omit<ReviewLogEntry, 'id'>,
  ) => Promise<void>;

  constructor(
    fsrsEngine: IFsrsEngine,
    profileId: string = 'default',
    userIdProvider: () => Promise<string | null> = async () => null,
    repoFactory: () => MemorizationRepoLike = getMemorizationRepository,
    reviewLogWriter: (
      userId: string,
      entry: Omit<ReviewLogEntry, 'id'>,
    ) => Promise<void> = getReviewLogBridge,
  ) {
    super(NoopStorage, fsrsEngine, profileId);
    this.localFsrsEngine = fsrsEngine;
    this.repo = repoFactory();
    this.userIdProvider = userIdProvider;
    this.myProfileId = profileId;
    this.reviewLogWriter = reviewLogWriter;
  }

  private async ownerOrThrow(): Promise<string> {
    const id = await this.userIdProvider();
    if (!id) {
      throw new Error(
        '[LocalMemorizationService] no authenticated user; cannot persist review',
      );
    }
    return id;
  }

  private computeCanonicalId(
    userId: string,
    tuple: CanonicalEndVerseCandidate,
  ): string {
    const normalizedEnd = canonicalizeRecordEndVerse(tuple);
    const normalizedTuple = {
      bookId: tuple.bookId,
      chapterNumber: tuple.chapterNumber,
      verseNumber: tuple.verseNumber,
      endVerse: normalizedEnd,
      translationId: tuple.translationId,
    };
    if (typeof this.repo.computeId === 'function') {
      return this.repo.computeId(userId, normalizedTuple);
    }
    return recordUuid(userId, normalizedTuple);
  }

  /**
   * Resolve an existing record by RFC-4122 UUID, legacy composite key
   * (`book:chapter:verse:translation`), or exact tuple match.
   */
  private async resolveExistingByIdOrKey(
    userId: string,
    recordIdOrKey: string,
  ): Promise<MemorizationRecord | null> {
    const direct = await this.repo.getById(userId, recordIdOrKey);
    if (direct) return direct;

    // Parse legacy composite key `bookId:chapter:verse:translationId`
    const parts = recordIdOrKey.split(':');
    if (parts.length === 4) {
      const [bookId, chapRaw, verseRaw, translationId] = parts;
      const chapterNumber = Number(chapRaw);
      const verseNumber = Number(verseRaw);
      if (bookId && Number.isFinite(chapterNumber) && Number.isFinite(verseNumber) && translationId) {
        const uuid = this.computeCanonicalId(userId, {
          bookId,
          chapterNumber,
          verseNumber,
          endVerse: undefined,
          translationId,
        });
        const byUuid = await this.repo.getById(userId, uuid);
        if (byUuid) return byUuid;

        const all = await this.repo.listByUser(userId);
        const byTuple = all.find(
          (r) =>
            r.bookId === bookId &&
            r.chapterNumber === chapterNumber &&
            r.verseNumber === verseNumber &&
            r.translationId === translationId,
        );
        if (byTuple) return byTuple;
      }
    }

    return null;
  }

  private toRepoRecord(record: MemorizationRecord) {
    const normalizedEnd = canonicalizeRecordEndVerse(record);
    const resolvedVerseTexts =
      normalizedEnd !== undefined
        ? record.verseTexts
        : record.bibleVerseText
          ? [record.bibleVerseText]
          : record.verseTexts;
    const singleVerseKey = `${record.bookId}:${record.chapterNumber}:${record.verseNumber}:${record.translationId}`;
    const resolvedTargetId =
      normalizedEnd === undefined && record.targetId === singleVerseKey
        ? undefined
        : record.targetId;
    return {
      bookId: record.bookId,
      chapterNumber: record.chapterNumber,
      verseNumber: record.verseNumber,
      endVerse: normalizedEnd,
      translationId: record.translationId,
      bibleVerseReference: record.bibleVerseReference,
      bibleVerseText: record.bibleVerseText,
      verseTexts: resolvedVerseTexts,
      status: record.status,
      fsrsState: record.fsrsState,
      nextReviewAt: record.nextReviewAt,
      createdAt: record.createdAt,
      lastReviewedAt: record.lastReviewedAt,
      reviewCount: record.reviewCount,
      totalReviewMinutes: record.totalReviewMinutes,
      wordPerformance: record.wordPerformance,
      favorite: record.favorite,
      tags: record.tags,
      targetId: resolvedTargetId,
      targetType: normalizedEnd ? 'passage' : 'single-verse',
    } as Omit<MemorizationRecord, 'id' | 'learnerProfileId' | 'updatedAt'>;
  }

  private normalizeRecord(record: MemorizationRecord): MemorizationRecord {
    if (
      record.learnerProfileId !== undefined &&
      record.learnerProfileId !== ''
    ) {
      return record;
    }
    return { ...record, learnerProfileId: this.myProfileId };
  }

  private normalizeRecords(
    records: MemorizationRecord[],
  ): MemorizationRecord[] {
    return records.map((r) => this.normalizeRecord(r));
  }

  async getDueRecords(profileId?: string): Promise<MemorizationRecord[]> {
    void profileId;
    const userId = await this.userIdProvider();
    if (!userId) return [];
    return this.normalizeRecords(await this.repo.listDueByUser(userId));
  }

  async getAllMemorized(
    profileId?: string,
    expectedOwner?: string,
  ): Promise<MemorizationRecord[]> {
    void profileId;
    const userId = await this.userIdProvider();
    if (expectedOwner && userId !== expectedOwner)
      throw new Error('Backup account changed');
    if (!userId) return [];
    return this.normalizeRecords(await this.repo.listByUser(userId));
  }

  override async saveReviewLog(
    logEntry: Omit<ReviewLogEntry, 'id'>,
    profileId?: string,
  ): Promise<void> {
    void profileId;
    const userId = await this.ownerOrThrow();
    const existing = await this.resolveExistingByIdOrKey(
      userId,
      logEntry.memorizationRecordId,
    );
    const canonicalRecordId = existing?.id ?? logEntry.memorizationRecordId;
    await this.reviewLogWriter(userId, {
      ...logEntry,
      memorizationRecordId: canonicalRecordId,
    });
  }

  override async getAllReviewLogs(
    profileId?: string,
  ): Promise<ReviewLogEntry[]> {
    void profileId;
    const userId = await this.userIdProvider();
    if (!userId) return [];
    return getReviewLogRepository().listByUser(userId);
  }

  override async getReviewLogsForRecord(
    recordId: string,
    profileId?: string,
  ): Promise<ReviewLogEntry[]> {
    void profileId;
    const userId = await this.userIdProvider();
    if (!userId) return [];
    const existing = await this.resolveExistingByIdOrKey(userId, recordId);
    const canonicalId = existing?.id ?? recordId;
    const byCanonical = await getReviewLogRepository().listByRecord(canonicalId);
    if (canonicalId === recordId) return byCanonical;
    const byRaw = await getReviewLogRepository().listByRecord(recordId);
    const merged = new Map<string, ReviewLogEntry>();
    for (const item of [...byCanonical, ...byRaw]) {
      merged.set(item.id, item);
    }
    return Array.from(merged.values()).sort((a, b) => b.answeredAt - a.answeredAt);
  }

  async getMemorizedRecord(
    bookId: string,
    chapter: number,
    verse: number,
    translationId: string,
    profileId?: string,
    endVerse?: number,
  ): Promise<MemorizationRecord | null> {
    void profileId;
    const userId = await this.userIdProvider();
    if (!userId) return null;

    const normalizedEnd = endVerse && endVerse > verse ? endVerse : undefined;

    // 1. Canonical RFC-4122 UUID lookup (matches MockMemorizationRepository.upsert)
    const canonicalId = this.computeCanonicalId(userId, {
      bookId,
      chapterNumber: chapter,
      verseNumber: verse,
      endVerse: normalizedEnd,
      translationId,
    });
    const byCanonical = await this.repo.getById(userId, canonicalId);
    if (byCanonical) return this.normalizeRecord(byCanonical);

    // 2. Legacy composite string lookup (for in-memory test stubs)
    const legacyId = `${bookId}:${chapter}:${verse}:${translationId}`;
    const byLegacy = await this.repo.getById(userId, legacyId);
    if (byLegacy) return this.normalizeRecord(byLegacy);

    // 3. Fallback tuple scan (normalizes single-verse endVerse while keeping genuine passages distinct)
    const all = await this.repo.listByUser(userId);
    const match = all.find(
      (r) =>
        r.bookId === bookId &&
        r.chapterNumber === chapter &&
        r.verseNumber === verse &&
        canonicalizeRecordEndVerse(r, all) === normalizedEnd &&
        r.translationId === translationId,
    );
    return match ? this.normalizeRecord(match) : null;
  }

  // ---- Persistence (single write path) ----

  async saveMemorizedRecord(
    record: Omit<MemorizationRecord, 'id' | 'learnerProfileId'>,
    profileId?: string,
    expectedOwner?: string,
  ): Promise<void> {
    const userId = await this.ownerOrThrow();
    if (expectedOwner && userId !== expectedOwner)
      throw new Error('Backup account changed');
    const canonicalId = this.computeCanonicalId(userId, record);
    const full: MemorizationRecord = {
      id: canonicalId,
      ...record,
      learnerProfileId: profileId ?? this.myProfileId,
    };
    await this.repo.upsert(userId, this.toRepoRecord(full));
  }

  async toggleFavorite(recordId: string, favorite: boolean): Promise<boolean> {
    const userId = await this.ownerOrThrow();
    const existing = await this.resolveExistingByIdOrKey(userId, recordId);
    if (!existing) return false;

    existing.favorite = favorite;
    await this.repo.upsert(userId, this.toRepoRecord(existing));

    queueMicrotask(() => {
      eventBus.emit({
        id: crypto.randomUUID(),
        type: DomainEventTypes.FAVORITE_TOGGLED,
        timestamp: Date.now(),
        payload: { recordId: existing.id, favorite },
      });
    });

    return true;
  }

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
    now?: Date | number,
  ): Promise<boolean> {
    void profileId;
    const nowMs = resolveFsrsClock(now).getTime();
    const userId = await this.ownerOrThrow();
    const existing = await this.resolveExistingByIdOrKey(userId, recordId);
    if (!existing) return false;

    const priorStability = stabilityBefore ?? existing.fsrsState?.stability ?? 0;
    const priorDifficulty = difficultyBefore ?? existing.fsrsState?.difficulty ?? 0;
    const computedActualInterval =
      actualInterval ??
      (existing.lastReviewedAt != null
        ? Math.max(0, Math.round((nowMs - existing.lastReviewedAt) / MS_PER_DAY))
        : existing.fsrsState?.lastInterval ?? null);
    const computedPredictedInterval =
      predictedInterval ??
      Math.max(0, Math.round((newNextReviewAt - nowMs) / MS_PER_DAY));

    existing.fsrsState = {
      ...newFsrsState,
      lastReviewedAt: nowMs,
      dueAt: newNextReviewAt,
    };
    existing.nextReviewAt = newNextReviewAt;
    existing.lastReviewedAt = nowMs;
    existing.reviewCount = (existing.reviewCount || 0) + 1;
    existing.status = deriveNextStatus(existing.status, rating, existing.fsrsState);
    if (wordPerformance && wordPerformance.length > 0) {
      existing.wordPerformance = wordPerformance;
    }

    await this.repo.upsert(userId, this.toRepoRecord(existing));

    const persistedId = existing.id || recordId;
    const snapshots = (wordPerformance ?? existing.wordPerformance ?? []).map(
      toWordPerformanceSnapshot,
    );

    const logEntry: Omit<ReviewLogEntry, 'id'> = {
      memorizationRecordId: persistedId,
      answeredAt: nowMs,
      rating: fsrsRatingToString(rating),
      actualInterval: computedActualInterval,
      predictedInterval: computedPredictedInterval,
      stabilityBefore: priorStability,
      stabilityAfter: newFsrsState.stability,
      difficultyBefore: priorDifficulty,
      difficultyAfter: newFsrsState.difficulty,
      wordPerformance: snapshots,
    };

    await this.reviewLogWriter(userId, logEntry);
    emitReviewEvents(persistedId, rating, existing.fsrsState, logEntry, 0);

    return true;
  }

  /**
   * Unified deterministic FSRS-5 + word-occurrence write path across EVERY learning mode
   * (`discover`, `cloze`, `flashcard`, `write`, `review`).
   *
   * Creates or updates the record idempotently, reconciles modality-specific pacing
   * (so same-day passive reading cannot mechanically inflate long-term intervals while
   * lapses always reactivate immediately), merges per-occurrence `wordPerformance`,
   * writes an immutable `ReviewLogEntry`, and emits `REVIEW_COMPLETED`.
   */
  async recordLearningAttempt(
    params: RecordLearningAttemptParams,
  ): Promise<RecordLearningAttemptResult> {
    const nowDate = resolveFsrsClock(params.now);
    const nowMs = nowDate.getTime();
    const userId = await this.ownerOrThrow();
    const normalizedEnd =
      params.endVerse && params.endVerse > params.verseNumber
        ? params.endVerse
        : undefined;

    const existing = await this.getMemorizedRecord(
      params.bookId,
      params.chapterNumber,
      params.verseNumber,
      params.translationId,
      params.profileId,
      normalizedEnd,
    );

    const priorState: FsrsState = existing?.fsrsState
      ? existing.fsrsState
      : await this.localFsrsEngine.newState(0, nowDate);

    const stabilityBefore = priorState.stability ?? 0;
    const difficultyBefore = priorState.difficulty ?? 0;
    const actualInterval =
      existing?.lastReviewedAt != null
        ? Math.max(0, Math.round((nowMs - existing.lastReviewedAt) / MS_PER_DAY))
        : null;

    const rawReview = await this.localFsrsEngine.review(priorState, params.rating, nowDate);
    const reconciled = reconcileModalityReview({
      previousState: priorState,
      rawReview,
      modality: params.modality,
      rating: params.rating,
      maskRatio: params.maskRatio,
      now: nowDate,
    });

    const dueMs = reconciled.due.getTime();
    const mergedWords = mergeWordPerformance(
      existing?.wordPerformance,
      params.wordObservations,
    );
    const addedMinutes =
      typeof params.durationMs === 'number' && params.durationMs > 0
        ? Number((params.durationMs / 60_000).toFixed(2))
        : 0.25;

    const nextState: FsrsState = {
      ...reconciled.state,
      lastReviewedAt: nowMs,
      dueAt: dueMs,
    };
    const nextStatus = deriveNextStatus(existing?.status, params.rating, nextState);
    const canonicalId = this.computeCanonicalId(userId, {
      bookId: params.bookId,
      chapterNumber: params.chapterNumber,
      verseNumber: params.verseNumber,
      endVerse: normalizedEnd,
      translationId: params.translationId,
    });

    const updatedRecord: MemorizationRecord = {
      id: existing?.id ?? canonicalId,
      learnerProfileId: params.profileId ?? existing?.learnerProfileId ?? this.myProfileId,
      bookId: params.bookId,
      chapterNumber: params.chapterNumber,
      verseNumber: params.verseNumber,
      endVerse: normalizedEnd,
      translationId: params.translationId,
      bibleVerseReference: params.bibleVerseReference || existing?.bibleVerseReference || '',
      bibleVerseText: params.bibleVerseText || existing?.bibleVerseText || '',
      verseTexts: params.verseTexts ?? existing?.verseTexts,
      status: nextStatus,
      fsrsState: nextState,
      favorite: existing?.favorite ?? false,
      tags: existing?.tags ?? [],
      createdAt: existing?.createdAt ?? nowMs,
      lastReviewedAt: nowMs,
      nextReviewAt: dueMs,
      reviewCount: (existing?.reviewCount ?? 0) + 1,
      totalReviewMinutes: Number(((existing?.totalReviewMinutes ?? 0) + addedMinutes).toFixed(2)),
      wordPerformance: mergedWords,
      targetId: existing?.targetId ?? canonicalId,
      targetType: normalizedEnd ? 'passage' : 'single-verse',
    };

    await this.repo.upsert(userId, this.toRepoRecord(updatedRecord));

    // Re-read canonical stored id if the repository mutated it
    const stored =
      (await this.repo.getById(userId, canonicalId)) ?? updatedRecord;
    const finalRecord = this.normalizeRecord(stored);

    const logEntry: Omit<ReviewLogEntry, 'id'> = {
      memorizationRecordId: finalRecord.id,
      answeredAt: nowMs,
      rating: fsrsRatingToString(params.rating),
      actualInterval,
      predictedInterval: reconciled.scheduledDays,
      stabilityBefore,
      stabilityAfter: nextState.stability,
      difficultyBefore,
      difficultyAfter: nextState.difficulty,
      wordPerformance: mergedWords.map(toWordPerformanceSnapshot),
    };

    await this.reviewLogWriter(userId, logEntry);
    emitReviewEvents(
      finalRecord.id,
      params.rating,
      nextState,
      logEntry,
      params.durationMs ?? 0,
    );

    return {
      record: finalRecord,
      scheduledDays: reconciled.scheduledDays,
      due: reconciled.due,
    };
  }
}

// ---- Helpers ----

async function getReviewLogBridge(
  userId: string,
  entry: Omit<ReviewLogEntry, 'id'>,
): Promise<void> {
  const full: ReviewLogEntry = { id: crypto.randomUUID(), ...entry };
  await getReviewLogRepository().append(userId, full);
}

function emitReviewEvents(
  recordId: string,
  rating: FsrsRating,
  newFsrsState: FsrsState,
  logEntry: Omit<ReviewLogEntry, 'id'>,
  timeSpentMs: number,
): void {
  queueMicrotask(() => {
    const payload = {
      recordId,
      rating,
      previousStability: logEntry.stabilityBefore,
      newStability: newFsrsState.stability,
      previousDifficulty: logEntry.difficultyBefore,
      newDifficulty: newFsrsState.difficulty,
      predictedInterval: logEntry.predictedInterval,
    };
    eventBus.emit({
      id: crypto.randomUUID(),
      type: DomainEventTypes.RECORD_REVIEWED,
      timestamp: Date.now(),
      payload,
    });
    eventBus.emit({
      id: crypto.randomUUID(),
      type: DomainEventTypes.REVIEW_COMPLETED,
      timestamp: Date.now(),
      payload: { ...payload, timeSpentMs },
    });
  });
}
