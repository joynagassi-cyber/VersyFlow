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
 *    `write`, `review`, and `memorization/session`) that serializes mutations per
 *    canonical record, persists durable `appliedAttempts` alongside progression
 *    so idempotency and resume survive service recreation, writes an immutable
 *    `ReviewLogEntry`, emits telemetry/streak events, and refreshes reminders.
 */

import { MemorizationService } from '@/domains/memorization/service';
import { eventBus, DomainEventTypes } from '@/domains/events';
import {
  MemorizationRecordCasConflictError,
  areOptionalRecordsEquivalent,
  areRecordsEquivalentForCas,
  fsrsRatingToString,
  getRatingOrigin,
  isMemorizationRecordCasConflictError,
  mergeAppliedAttempts,
} from '@/domains/memorization/entities';
import { activityFamily } from '@/domains/memorization/attempt-contract';
export { MemorizationRecordCasConflictError };
import type {
  MemorizationRecord,
  MemorizationStatus,
  PersistedAttemptRecord,
  RatingOriginMetadata,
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
  normalizeEndVerse,
  recordUuid,
  type CanonicalEndVerseCandidate,
} from '@/infrastructure/repository/ports';
import {
  getMemorizationRepository,
  getReviewLogRepository,
} from '@/infrastructure/repository/mode-repositories';

const MS_PER_DAY = 86_400_000;
const MAX_APPLIED_ATTEMPTS_PER_RECORD = 64;
const COMMITTED_ATTEMPT_TOKENS_STORAGE_KEY =
  'versyflow:memorization:committed-attempt-logs:v1';
const MAX_STORED_COMMITTED_TOKENS = 4096;

/**
 * Module-scoped per-record mutation queues keyed by `${userId}:${canonicalRecordId}`
 * so concurrent writes on the same verse/passage (even across separate
 * `LocalMemorizationService` instances or session screens) execute atomically
 * without lost updates or rollbacks wiping out another succeeded attempt.
 */
const recordMutationQueues = new Map<string, Promise<void>>();

export async function withRecordMutationLock<T>(
  lockKey: string,
  fn: () => Promise<T>,
): Promise<T> {
  const previous = recordMutationQueues.get(lockKey) ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const queued = previous.catch(() => {}).then(() => gate);
  recordMutationQueues.set(lockKey, queued);
  await previous.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (recordMutationQueues.get(lockKey) === queued) {
      recordMutationQueues.delete(lockKey);
    }
  }
}

const committedAttemptTokensMemory = new Set<string>();

function readPersistedCommittedTokens(): string[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(COMMITTED_ATTEMPT_TOKENS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    return [];
  }
}

function isAttemptTokenCommitted(commitToken: string): boolean {
  if (committedAttemptTokensMemory.has(commitToken)) return true;
  const persisted = readPersistedCommittedTokens();
  if (persisted.includes(commitToken)) {
    committedAttemptTokensMemory.add(commitToken);
    return true;
  }
  return false;
}

function markAttemptTokenCommitted(commitToken: string): void {
  committedAttemptTokensMemory.add(commitToken);
  try {
    if (typeof localStorage === 'undefined') return;
    const existing = readPersistedCommittedTokens().filter(
      (token) => token !== commitToken,
    );
    existing.push(commitToken);
    const bounded = existing.slice(-MAX_STORED_COMMITTED_TOKENS);
    localStorage.setItem(
      COMMITTED_ATTEMPT_TOKENS_STORAGE_KEY,
      JSON.stringify(bounded),
    );
  } catch {
    /* ignore storage quota errors; in-memory set remains active */
  }
}

function appendAppliedAttempt(
  previous: readonly PersistedAttemptRecord[] | undefined,
  entry: PersistedAttemptRecord,
): PersistedAttemptRecord[] {
  const filtered = (previous ?? []).filter(
    (item) => item.attemptId !== entry.attemptId,
  );
  filtered.push(entry);
  return filtered.slice(-MAX_APPLIED_ATTEMPTS_PER_RECORD);
}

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
      typeof obs.recallTimeMs === 'number' &&
      Number.isFinite(obs.recallTimeMs) &&
      obs.recallTimeMs >= 0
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
    options?: { expectedPrior?: MemorizationRecord | null },
  ): Promise<void>;
  remove?(userId: string, recordId: string): Promise<void>;
  compareAndRollback?(
    userId: string,
    persistedId: string,
    expectedWritten: MemorizationRecord,
    previousRecord:
      | Omit<MemorizationRecord, 'id' | 'learnerProfileId' | 'updatedAt'>
      | null,
  ): Promise<boolean>;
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
    return Promise.resolve(null);
  },
  async set() {},
  async delete() {},
  async getAllKeys() {
    return Promise.resolve([]);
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
  /** Optional idempotency token for safe retry without double FSRS progression. */
  attemptId?: string;
}

export interface RecordLearningAttemptResult {
  record: MemorizationRecord;
  scheduledDays: number;
  due: Date;
}

export interface MutateMemorizedRecordCoords {
  bookId: string;
  chapterNumber: number;
  verseNumber: number;
  endVerse?: number;
  translationId: string;
}

export interface AtomicRecordMutationStep<T> {
  skipWrite?: boolean;
  nextRecord: Omit<MemorizationRecord, 'id' | 'learnerProfileId'>;
  result: T;
}

export interface SaveMemorizedRecordOptions {
  expectedPrior?: MemorizationRecord | null;
  ratingOrigin?: RatingOriginMetadata;
}

type ReviewLogWriteEntry = Omit<ReviewLogEntry, 'id'> & { id?: string };

function cloneRecordSnapshot(record: MemorizationRecord): MemorizationRecord {
  return {
    ...record,
    fsrsState: { ...record.fsrsState },
    verseTexts: record.verseTexts ? [...record.verseTexts] : undefined,
    tags: Array.isArray(record.tags) ? [...record.tags] : [],
    fragileWordsAck: record.fragileWordsAck ? [...record.fragileWordsAck] : undefined,
    wordPerformance: Array.isArray(record.wordPerformance)
      ? record.wordPerformance.map((wp) => ({ ...wp }))
      : [],
    appliedAttempts: Array.isArray(record.appliedAttempts)
      ? record.appliedAttempts.map((att) => ({
          ...att,
          nextState: { ...att.nextState },
          logEntry: { ...att.logEntry },
        }))
      : undefined,
  };
}

function parseLegacyCompositeKey(recordIdOrKey: string): {
  bookId: string;
  chapterNumber: number;
  verseNumber: number;
  endVerse: number | undefined;
  translationId: string;
} | null {
  const parts = recordIdOrKey.split(':');
  if (parts.length !== 4) return null;
  const [bookId, chapRaw, verseRaw, translationId] = parts;
  const chapterNumber = Number(chapRaw);
  if (!bookId || !Number.isFinite(chapterNumber) || !translationId) return null;

  const rangeMatch = /^(\d+)-(\d+)$/.exec(verseRaw.trim());
  if (rangeMatch) {
    const verseNumber = Number(rangeMatch[1]);
    const rawEnd = Number(rangeMatch[2]);
    if (!Number.isFinite(verseNumber) || !Number.isFinite(rawEnd)) return null;
    return {
      bookId,
      chapterNumber,
      verseNumber,
      endVerse: normalizeEndVerse(verseNumber, rawEnd),
      translationId,
    };
  }

  const verseNumber = Number(verseRaw);
  if (!Number.isFinite(verseNumber)) return null;
  return {
    bookId,
    chapterNumber,
    verseNumber,
    endVerse: undefined,
    translationId,
  };
}

export class LocalMemorizationService extends MemorizationService {
  private readonly localFsrsEngine: IFsrsEngine;
  private readonly repo: MemorizationRepoLike;
  private readonly userIdProvider: () => Promise<string | null>;
  private readonly myProfileId: string;
  private readonly reviewLogWriter: (
    userId: string,
    entry: ReviewLogWriteEntry,
  ) => Promise<void>;
  private readonly completedLearningAttempts = new Map<
    string,
    RecordLearningAttemptResult
  >();
  private readonly unrolledBackLearningAttempts = new Map<
    string,
    {
      finalRecord: MemorizationRecord;
      scheduledDays: number;
      due: Date;
      logEntry: ReviewLogWriteEntry;
      rating: FsrsRating;
      nextState: FsrsState;
      durationMs: number;
      commitToken: string;
    }
  >();
  private readonly completedReviewUpdates = new Set<string>();
  private readonly unrolledBackReviewUpdates = new Map<
    string,
    {
      persistedId: string;
      rating: FsrsRating;
      nextState: FsrsState;
      logEntry: ReviewLogWriteEntry;
      commitToken: string;
    }
  >();

  constructor(
    fsrsEngine: IFsrsEngine,
    profileId: string = 'default',
    userIdProvider: () => Promise<string | null> = () => Promise.resolve(null),
    repoFactory: () => MemorizationRepoLike = getMemorizationRepository,
    reviewLogWriter: (
      userId: string,
      entry: ReviewLogWriteEntry,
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

  private matchesRequestedTuple(
    record: MemorizationRecord,
    expected: {
      bookId: string;
      chapterNumber: number;
      verseNumber: number;
      endVerse: number | undefined;
      translationId: string;
    },
    siblings?: readonly MemorizationRecord[],
  ): boolean {
    return (
      record.bookId === expected.bookId &&
      record.chapterNumber === expected.chapterNumber &&
      record.verseNumber === expected.verseNumber &&
      canonicalizeRecordEndVerse(record, siblings) === expected.endVerse &&
      record.translationId === expected.translationId
    );
  }

  private async resolveLockKeyForRecordId(
    userId: string,
    recordIdOrKey: string,
  ): Promise<{ lockKey: string; targetId: string }> {
    const parsedTuple = parseLegacyCompositeKey(recordIdOrKey);
    if (parsedTuple) {
      const canonicalId = this.computeCanonicalId(userId, parsedTuple);
      return { lockKey: `${userId}:${canonicalId}`, targetId: canonicalId };
    }
    const existing = await this.resolveExistingByIdOrKey(userId, recordIdOrKey);
    const targetId = existing
      ? this.computeCanonicalId(userId, existing)
      : recordIdOrKey;
    return { lockKey: `${userId}:${targetId}`, targetId };
  }

  private async rollbackRecordMutation(
    userId: string,
    persistedId: string,
    previousSnapshot: MemorizationRecord | null,
    expectedWritten: MemorizationRecord,
  ): Promise<boolean> {
    try {
      const previousPayload = previousSnapshot
        ? {
            ...this.toRepoRecord(previousSnapshot),
            appliedAttempts: previousSnapshot.appliedAttempts ?? [],
          }
        : null;

      if (typeof this.repo.compareAndRollback === 'function') {
        return await this.repo.compareAndRollback(
          userId,
          persistedId,
          expectedWritten,
          previousPayload,
        );
      }

      const current = await this.repo.getById(userId, persistedId);
      if (!current) {
        return previousSnapshot === null;
      }

      if (!areRecordsEquivalentForCas(current, expectedWritten)) {
        return false;
      }

      if (previousPayload) {
        await this.repo.upsert(userId, previousPayload);
        return true;
      }
      if (typeof this.repo.remove === 'function') {
        await this.repo.remove(userId, persistedId);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  /**
   * Resolve an existing record by RFC-4122 UUID, legacy composite key
   * (`book:chapter:verse:translation` or `book:chapter:verse-end:translation`),
   * or exact tuple match.
   */
  private async resolveExistingByIdOrKey(
    userId: string,
    recordIdOrKey: string,
  ): Promise<MemorizationRecord | null> {
    const parsedTuple = parseLegacyCompositeKey(recordIdOrKey);
    const direct = await this.repo.getById(userId, recordIdOrKey);
    if (direct && (!parsedTuple || this.matchesRequestedTuple(direct, parsedTuple))) {
      return direct;
    }

    if (parsedTuple) {
      const uuid = this.computeCanonicalId(userId, parsedTuple);
      const byUuid = await this.repo.getById(userId, uuid);
      if (byUuid && this.matchesRequestedTuple(byUuid, parsedTuple)) {
        return byUuid;
      }

      const all = await this.repo.listByUser(userId);
      const byTuple = all.find((r) =>
        this.matchesRequestedTuple(r, parsedTuple, all),
      );
      if (byTuple) return byTuple;
    }

    return null;
  }

  /**
   * Resolve an existing record for a known verse/passage coordinate tuple:
   * checks `getById(userId, canonicalId)` first, and when genuinely absent at
   * `canonicalId`, checks `listByUser(userId)` for legacy composite-key rows.
   * Never swallows storage read errors as `null`.
   */
  private async resolveExistingForTuple(
    userId: string,
    canonicalId: string,
    coords: {
      bookId: string;
      chapterNumber: number;
      verseNumber: number;
      endVerse?: number;
      translationId: string;
    },
  ): Promise<MemorizationRecord | null> {
    const expectedTuple = {
      bookId: coords.bookId,
      chapterNumber: coords.chapterNumber,
      verseNumber: coords.verseNumber,
      endVerse: normalizeEndVerse(coords.verseNumber, coords.endVerse),
      translationId: coords.translationId,
    };
    const direct = await this.repo.getById(userId, canonicalId);
    if (direct && this.matchesRequestedTuple(direct, expectedTuple)) {
      return direct;
    }
    const all = await this.repo.listByUser(userId);
    const byTuple = all.find((r) =>
      this.matchesRequestedTuple(r, expectedTuple, all),
    );
    return byTuple ?? null;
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
      record.targetId === singleVerseKey ? undefined : record.targetId;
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
      ...(record.appliedAttempts && record.appliedAttempts.length > 0
        ? { appliedAttempts: record.appliedAttempts }
        : {}),
      ...(record.fragileWordsAck && record.fragileWordsAck.length > 0
        ? { fragileWordsAck: record.fragileWordsAck }
        : {}),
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
    logEntry: Omit<ReviewLogEntry, 'id'> & { id?: string },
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
    const byCanonical = await getReviewLogRepository().listByRecord(
      canonicalId,
      userId,
    );
    if (canonicalId === recordId) return byCanonical;
    const byRaw = await getReviewLogRepository().listByRecord(recordId, userId);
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

    const normalizedEnd = normalizeEndVerse(verse, endVerse);
    const expectedTuple = {
      bookId,
      chapterNumber: chapter,
      verseNumber: verse,
      endVerse: normalizedEnd,
      translationId,
    };

    // 1. Canonical RFC-4122 UUID lookup — verify the full tuple after alias resolution
    const canonicalId = this.computeCanonicalId(userId, expectedTuple);
    const byCanonical = await this.repo.getById(userId, canonicalId);
    if (byCanonical && this.matchesRequestedTuple(byCanonical, expectedTuple)) {
      return this.normalizeRecord(byCanonical);
    }

    // 2. Legacy composite string lookup (for in-memory test stubs), scoped to the exact requested span
    const legacyId =
      normalizedEnd !== undefined
        ? `${bookId}:${chapter}:${verse}-${normalizedEnd}:${translationId}`
        : `${bookId}:${chapter}:${verse}:${translationId}`;
    const byLegacy = await this.repo.getById(userId, legacyId);
    if (byLegacy && this.matchesRequestedTuple(byLegacy, expectedTuple)) {
      return this.normalizeRecord(byLegacy);
    }

    // 3. Fallback tuple scan (normalizes single-verse endVerse while keeping genuine passages distinct)
    const all = await this.repo.listByUser(userId);
    const match = all.find((r) =>
      this.matchesRequestedTuple(r, expectedTuple, all),
    );
    return match ? this.normalizeRecord(match) : null;
  }

  // ---- Persistence (single write path) ----

  /**
   * Execute an atomic read-compute-CAS-write transaction on a canonical record
   * under the shared per-record FIFO lock (`${userId}:${canonicalId}`).
   * If an out-of-band repository write alters the record while `mutator` awaits
   * async computation (such as FSRS scheduling), `mutator` is automatically
   * re-invoked with the freshest persisted snapshot before `upsert`.
   */
  async mutateMemorizedRecordAtomically<T>(
    coords: MutateMemorizedRecordCoords,
    mutator: (
      current: MemorizationRecord | null,
    ) => Promise<AtomicRecordMutationStep<T>>,
    profileId?: string,
    expectedOwner?: string,
  ): Promise<{ persistedRecord: MemorizationRecord; result: T }> {
    const userId = await this.ownerOrThrow();
    if (expectedOwner && userId !== expectedOwner) {
      throw new Error('Backup account changed');
    }
    const canonicalId = this.computeCanonicalId(userId, coords);
    const MAX_CAS_ATTEMPTS = 6;

    return withRecordMutationLock(`${userId}:${canonicalId}`, async () => {
      for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
        const currentOwner = await this.ownerOrThrow();
        if (expectedOwner && currentOwner !== expectedOwner) {
          throw new Error('Backup account changed');
        }

        const rawBefore = await this.resolveExistingForTuple(
          userId,
          canonicalId,
          coords,
        );
        const before = rawBefore
          ? this.normalizeRecord(cloneRecordSnapshot(rawBefore))
          : null;

        const step = await mutator(before ? cloneRecordSnapshot(before) : null);

        const rawAfter = await this.resolveExistingForTuple(
          userId,
          canonicalId,
          coords,
        );
        const after = rawAfter
          ? this.normalizeRecord(cloneRecordSnapshot(rawAfter))
          : null;

        if (!areOptionalRecordsEquivalent(before, after)) {
          if (attempt + 1 < MAX_CAS_ATTEMPTS) {
            continue;
          }
          throw new MemorizationRecordCasConflictError(after);
        }

        if (step.skipWrite && after) {
          return { persistedRecord: after, result: step.result };
        }

        const mergedAttempts = mergeAppliedAttempts(
          after?.appliedAttempts,
          step.nextRecord.appliedAttempts,
          MAX_APPLIED_ATTEMPTS_PER_RECORD,
        );
        const full: MemorizationRecord = {
          ...step.nextRecord,
          id: canonicalId,
          learnerProfileId: profileId ?? this.myProfileId,
          ...(mergedAttempts ? { appliedAttempts: mergedAttempts } : {}),
        };
        try {
          await this.repo.upsert(userId, this.toRepoRecord(full), {
            expectedPrior: after,
          });
        } catch (err) {
          if (
            isMemorizationRecordCasConflictError(err) &&
            attempt + 1 < MAX_CAS_ATTEMPTS
          ) {
            continue;
          }
          throw err;
        }
        const stored =
          (await this.repo.getById(userId, canonicalId).catch(() => null)) ??
          full;
        return {
          persistedRecord: this.normalizeRecord(stored),
          result: step.result,
        };
      }

      throw new MemorizationRecordCasConflictError(null);
    });
  }

  async saveMemorizedRecord(
    record: Omit<MemorizationRecord, 'id' | 'learnerProfileId'>,
    profileId?: string,
    expectedOwner?: string,
    options?: SaveMemorizedRecordOptions,
  ): Promise<void> {
    const userId = await this.ownerOrThrow();
    if (expectedOwner && userId !== expectedOwner)
      throw new Error('Backup account changed');
    const canonicalId = this.computeCanonicalId(userId, record);
    const origin = options?.ratingOrigin ?? getRatingOrigin(record);
    const hasExplicitExpectedPrior = Boolean(
      options && 'expectedPrior' in options,
    );
    const MAX_CAS_ATTEMPTS = 6;

    await withRecordMutationLock(`${userId}:${canonicalId}`, async () => {
      for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
        const currentOwner = await this.ownerOrThrow();
        if (expectedOwner && currentOwner !== expectedOwner)
          throw new Error('Backup account changed');
        const rawExisting = await this.resolveExistingForTuple(
          userId,
          canonicalId,
          record,
        );
        const existing = rawExisting
          ? this.normalizeRecord(cloneRecordSnapshot(rawExisting))
          : null;

        if (
          origin?.attemptRecord?.attemptId &&
          existing?.appliedAttempts?.some(
            (item) => item.attemptId === origin.attemptRecord?.attemptId,
          )
        ) {
          return;
        }

        let candidateRecord: Omit<MemorizationRecord, 'id' | 'learnerProfileId'> =
          record;
        let recomputedFromLive = false;

        if (origin) {
          if (!areOptionalRecordsEquivalent(existing, origin.priorSnapshot)) {
            recomputedFromLive = true;
            const effectiveAnsweredAt = Math.max(
              origin.answeredAt,
              existing?.lastReviewedAt ?? 0,
            );
            const priorState: FsrsState = existing
              ? existing.fsrsState
              : await this.localFsrsEngine.newState(0, effectiveAnsweredAt);
            const rawReview = await this.localFsrsEngine.review(
              priorState,
              origin.rating,
              effectiveAnsweredAt,
            );

            let nextState: FsrsState;
            let nextReviewAt: number;
            if (origin.modality) {
              const reconciled = reconcileModalityReview({
                previousState: existing?.fsrsState ?? null,
                rawReview,
                modality: origin.modality as LearningModality,
                rating: origin.rating,
                maskRatio: origin.maskRatio,
                now: effectiveAnsweredAt,
              });
              nextReviewAt = reconciled.due.getTime();
              nextState = {
                ...reconciled.state,
                lastReviewedAt: effectiveAnsweredAt,
                dueAt: nextReviewAt,
              };
            } else {
              nextState = rawReview.state;
              nextReviewAt = rawReview.due.getTime();
            }

            const nextStatus = deriveNextStatus(
              existing?.status,
              origin.rating,
              nextState,
            );
            const nextWords = origin.wordObservations?.length
              ? mergeWordPerformance(
                  existing?.wordPerformance,
                  origin.wordObservations,
                )
              : existing
                ? existing.wordPerformance
                : record.wordPerformance;
            const nextMinutes =
              (existing?.totalReviewMinutes ?? 0) + (origin.addedMinutes ?? 0);
            const nextFavorite = existing ? existing.favorite : record.favorite;
            const nextTags = existing ? [...existing.tags] : record.tags;
            const nextCreatedAt = existing?.createdAt ?? record.createdAt;
            const nextReference =
              existing?.bibleVerseReference &&
              existing.bibleVerseReference.includes(':')
                ? existing.bibleVerseReference
                : record.bibleVerseReference;

            candidateRecord = {
              ...record,
              bibleVerseReference: nextReference,
              status: nextStatus,
              fsrsState: nextState,
              favorite: nextFavorite,
              tags: nextTags,
              fragileWordsAck: existing ? existing.fragileWordsAck : record.fragileWordsAck,
              createdAt: nextCreatedAt,
              lastReviewedAt: effectiveAnsweredAt,
              nextReviewAt,
              reviewCount: (existing?.reviewCount ?? 0) + 1,
              totalReviewMinutes: nextMinutes,
              wordPerformance: nextWords,
            };
          }
        } else if (options && 'expectedPrior' in options) {
          if (
            !areOptionalRecordsEquivalent(existing, options.expectedPrior ?? null)
          ) {
            throw new MemorizationRecordCasConflictError(existing);
          }
        }

        let latestExisting = existing;
        if (recomputedFromLive) {
          const rawPost = await this.resolveExistingForTuple(
            userId,
            canonicalId,
            record,
          );
          const postExisting = rawPost
            ? this.normalizeRecord(cloneRecordSnapshot(rawPost))
            : null;
          if (!areOptionalRecordsEquivalent(existing, postExisting)) {
            if (attempt + 1 < MAX_CAS_ATTEMPTS) {
              continue;
            }
            throw new MemorizationRecordCasConflictError(postExisting);
          }
          latestExisting = postExisting;
        }

        const incomingAttempts = origin?.attemptRecord
          ? appendAppliedAttempt(
              candidateRecord.appliedAttempts,
              origin.attemptRecord,
            )
          : candidateRecord.appliedAttempts;
        const mergedAttempts = mergeAppliedAttempts(
          latestExisting?.appliedAttempts,
          incomingAttempts,
          MAX_APPLIED_ATTEMPTS_PER_RECORD,
        );
        const full: MemorizationRecord = {
          id: canonicalId,
          ...candidateRecord,
          learnerProfileId: profileId ?? this.myProfileId,
          ...(mergedAttempts ? { appliedAttempts: mergedAttempts } : {}),
        };
        if (origin) {
          try {
            await this.repo.upsert(userId, this.toRepoRecord(full), {
              expectedPrior: latestExisting,
            });
          } catch (err) {
            if (
              isMemorizationRecordCasConflictError(err) &&
              attempt + 1 < MAX_CAS_ATTEMPTS
            ) {
              continue;
            }
            throw err;
          }
        } else if (hasExplicitExpectedPrior) {
          await this.repo.upsert(userId, this.toRepoRecord(full), {
            expectedPrior: options?.expectedPrior ?? null,
          });
        } else {
          await this.repo.upsert(userId, this.toRepoRecord(full));
        }
        return;
      }

      throw new MemorizationRecordCasConflictError(null);
    });
  }

  async toggleFavorite(recordId: string, favorite: boolean): Promise<boolean> {
    const userId = await this.ownerOrThrow();
    const { lockKey, targetId } = await this.resolveLockKeyForRecordId(
      userId,
      recordId,
    );
    return withRecordMutationLock(lockKey, async () => {
      const existing = await this.resolveExistingByIdOrKey(userId, recordId);
      if (!existing) return false;
      const canonicalExistingId = this.computeCanonicalId(userId, existing);
      const executeToggle = async (target: MemorizationRecord) => {
        target.favorite = favorite;
        await this.repo.upsert(userId, this.toRepoRecord(target));
        queueMicrotask(() => {
          eventBus.emit({
            id: crypto.randomUUID(),
            type: DomainEventTypes.FAVORITE_TOGGLED,
            timestamp: Date.now(),
            payload: { recordId: target.id, favorite },
          });
        });
        return true;
      };
      if (canonicalExistingId !== targetId) {
        return withRecordMutationLock(
          `${userId}:${canonicalExistingId}`,
          async () => {
            const refreshed = await this.resolveExistingByIdOrKey(
              userId,
              recordId,
            );
            if (!refreshed) return false;
            return executeToggle(refreshed);
          },
        );
      }
      return executeToggle(existing);
    });
  }

  /**
   * Set or clear a learner's acknowledgement of fragile words in the
   * « Mots à risque » panel. A reversible UI preference only: it never touches
   * FSRS scheduling, review counts, or the `wordPerformance` history — it just
   * hides/shows the rows the learner has already reviewed.
   */
  async setFragileWordAck(
    recordId: string,
    wordIndices: number[],
    acked: boolean,
  ): Promise<boolean> {
    const userId = await this.ownerOrThrow();
    const { lockKey, targetId } = await this.resolveLockKeyForRecordId(
      userId,
      recordId,
    );
    const indices = Array.from(
      new Set(
        (wordIndices ?? []).filter(
          (index) => Number.isInteger(index) && index >= 0,
        ),
      ),
    );
    return withRecordMutationLock(lockKey, async () => {
      const existing = await this.resolveExistingByIdOrKey(userId, recordId);
      if (!existing) return false;
      const canonicalExistingId = this.computeCanonicalId(userId, existing);
      const execute = async (target: MemorizationRecord) => {
        const current = new Set(
          Array.isArray(target.fragileWordsAck) ? target.fragileWordsAck : [],
        );
        for (const index of indices) {
          if (acked) current.add(index);
          else current.delete(index);
        }
        const nextAck = [...current].sort((a, b) => a - b);
        const next: MemorizationRecord = {
          ...target,
          fragileWordsAck: nextAck.length > 0 ? nextAck : undefined,
        };
        await this.repo.upsert(userId, this.toRepoRecord(next));
        return true;
      };
      if (canonicalExistingId !== targetId) {
        return withRecordMutationLock(
          `${userId}:${canonicalExistingId}`,
          async () => {
            const refreshed = await this.resolveExistingByIdOrKey(
              userId,
              recordId,
            );
            if (!refreshed) return false;
            return execute(refreshed);
          },
        );
      }
      return execute(existing);
    });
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
    attemptId?: string,
    evidence?: {
      sessionId: string | null;
      startedAt: number | null;
      answerReveal: 'manual' | 'automatic' | null;
    },
  ): Promise<boolean> {
    const nowMs = resolveFsrsClock(now).getTime();
    const userId = await this.ownerOrThrow();
    const trimmedAttemptId =
      typeof attemptId === 'string' && attemptId.trim().length > 0
        ? attemptId.trim()
        : null;
    const attemptKey = trimmedAttemptId ? `${userId}:${trimmedAttemptId}` : null;

    const executeLocked = async (
      lockedRecord: MemorizationRecord | null,
    ): Promise<boolean> => {
      if (trimmedAttemptId && lockedRecord?.appliedAttempts) {
        const persistedAttempt = lockedRecord.appliedAttempts.find(
          (a) => a.attemptId === trimmedAttemptId,
        );
        if (persistedAttempt) {
          if (isAttemptTokenCommitted(persistedAttempt.commitToken)) {
            if (attemptKey) {
              this.completedReviewUpdates.add(attemptKey);
            }
            return true;
          }
          await this.reviewLogWriter(userId, persistedAttempt.logEntry);
          markAttemptTokenCommitted(persistedAttempt.commitToken);
          if (attemptKey) {
            this.unrolledBackReviewUpdates.delete(attemptKey);
            this.completedReviewUpdates.add(attemptKey);
          }
          emitReviewEvents(
            lockedRecord.id,
            persistedAttempt.rating,
            persistedAttempt.nextState,
            persistedAttempt.logEntry,
            persistedAttempt.durationMs,
          );
          return true;
        }
      }

      if (attemptKey && !lockedRecord) {
        if (this.completedReviewUpdates.has(attemptKey)) {
          return true;
        }
        const pendingUnrolled = this.unrolledBackReviewUpdates.get(attemptKey);
        if (pendingUnrolled) {
          await this.reviewLogWriter(userId, pendingUnrolled.logEntry);
          markAttemptTokenCommitted(pendingUnrolled.commitToken);
          this.unrolledBackReviewUpdates.delete(attemptKey);
          this.completedReviewUpdates.add(attemptKey);
          emitReviewEvents(
            pendingUnrolled.persistedId,
            pendingUnrolled.rating,
            pendingUnrolled.nextState,
            pendingUnrolled.logEntry,
            0,
          );
          return true;
        }
      }

      if (!lockedRecord) return false;
      const previousSnapshot = cloneRecordSnapshot(lockedRecord);

      const priorStability =
        stabilityBefore ?? lockedRecord.fsrsState?.stability ?? 0;
      const priorDifficulty =
        difficultyBefore ?? lockedRecord.fsrsState?.difficulty ?? 0;
      const computedActualInterval =
        actualInterval ??
        (lockedRecord.lastReviewedAt != null
          ? Math.max(
              0,
              Math.round((nowMs - lockedRecord.lastReviewedAt) / MS_PER_DAY),
            )
          : lockedRecord.fsrsState?.lastInterval ?? null);
      const computedPredictedInterval =
        predictedInterval ??
        Math.max(0, Math.round((newNextReviewAt - nowMs) / MS_PER_DAY));

      const nextFsrsState: FsrsState = {
        ...newFsrsState,
        lastReviewedAt: nowMs,
        dueAt: newNextReviewAt,
      };
      const persistedId = lockedRecord.id || recordId;
      const mergedWordPerf =
        wordPerformance && wordPerformance.length > 0
          ? wordPerformance
          : lockedRecord.wordPerformance;
      const snapshots = (wordPerformance ?? mergedWordPerf ?? []).map(
        toWordPerformanceSnapshot,
      );

      const logEntry: ReviewLogWriteEntry = {
        ...(trimmedAttemptId ? { id: trimmedAttemptId } : {}),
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
        ...(evidence ? {
          attemptEvidence: {
            version: 1 as const,
            activity: 'review' as const,
            family: 'recall' as const,
            translationId: lockedRecord.translationId,
            profileId: profileId ?? this.myProfileId,
            sessionId: evidence.sessionId,
            startedAt: evidence.startedAt,
            completedAt: nowMs,
            hintsUsed: null,
            answerReveal: evidence.answerReveal,
            priorFeedbackViews: null,
            maskRatio: null,
            objective: { score: null, scoreKind: null, referenceCorrect: null },
            subjectiveRating: rating,
            fsrsRating: rating,
          },
        } : {}),
      };

      const commitToken = crypto.randomUUID();
      const appliedAttempts = trimmedAttemptId
        ? appendAppliedAttempt(lockedRecord.appliedAttempts, {
            attemptId: trimmedAttemptId,
            commitToken,
            kind: 'review',
            scheduledDays: computedPredictedInterval,
            dueMs: newNextReviewAt,
            answeredAt: nowMs,
            rating,
            nextState: nextFsrsState,
            durationMs: 0,
            logEntry,
          })
        : lockedRecord.appliedAttempts;

      const updated: MemorizationRecord = {
        ...lockedRecord,
        fsrsState: nextFsrsState,
        nextReviewAt: newNextReviewAt,
        lastReviewedAt: nowMs,
        reviewCount: (lockedRecord.reviewCount || 0) + 1,
        status: deriveNextStatus(lockedRecord.status, rating, nextFsrsState),
        wordPerformance: mergedWordPerf,
        appliedAttempts,
      };

      await this.repo.upsert(userId, this.toRepoRecord(updated));
      const storedAfterWrite =
        (await this.repo.getById(userId, persistedId)) ?? updated;

      try {
        await this.reviewLogWriter(userId, logEntry);
      } catch (logError) {
        const rolledBack = await this.rollbackRecordMutation(
          userId,
          persistedId,
          previousSnapshot,
          storedAfterWrite,
        );
        if (!rolledBack && attemptKey) {
          this.unrolledBackReviewUpdates.set(attemptKey, {
            persistedId,
            rating,
            nextState: nextFsrsState,
            logEntry,
            commitToken,
          });
        }
        throw logError;
      }

      if (trimmedAttemptId) {
        markAttemptTokenCommitted(commitToken);
      }
      if (attemptKey) {
        this.completedReviewUpdates.add(attemptKey);
      }
      emitReviewEvents(persistedId, rating, nextFsrsState, logEntry, 0);

      return true;
    };

    const { lockKey, targetId } = await this.resolveLockKeyForRecordId(
      userId,
      recordId,
    );
    return withRecordMutationLock(lockKey, async () => {
      const existing = await this.resolveExistingByIdOrKey(userId, recordId);
      if (existing) {
        const canonicalExistingId = this.computeCanonicalId(userId, existing);
        if (canonicalExistingId !== targetId) {
          return withRecordMutationLock(
            `${userId}:${canonicalExistingId}`,
            async () => {
              const refreshed = await this.resolveExistingByIdOrKey(
                userId,
                recordId,
              );
              return executeLocked(refreshed);
            },
          );
        }
      }
      return executeLocked(existing);
    });
  }

  /**
   * Unified deterministic FSRS-5 + word-occurrence write path across EVERY learning mode
   * (`discover`, `cloze`, `flashcard`, `write`, `review`).
   *
   * Serializes mutations per canonical record, persists durable `appliedAttempts`
   * alongside the progression so idempotency and resume survive service recreation,
   * and rolls back cleanly on `reviewLogWriter` failure without touching other
   * concurrent attempts.
   */
  async recordLearningAttempt(
    params: RecordLearningAttemptParams,
  ): Promise<RecordLearningAttemptResult> {
    const nowDate = resolveFsrsClock(params.now);
    const nowMs = nowDate.getTime();
    const userId = await this.ownerOrThrow();
    const trimmedAttemptId =
      typeof params.attemptId === 'string' && params.attemptId.trim().length > 0
        ? params.attemptId.trim()
        : null;
    const attemptKey = trimmedAttemptId ? `${userId}:${trimmedAttemptId}` : null;
    const normalizedEnd = normalizeEndVerse(params.verseNumber, params.endVerse);
    const canonicalId = this.computeCanonicalId(userId, {
      bookId: params.bookId,
      chapterNumber: params.chapterNumber,
      verseNumber: params.verseNumber,
      endVerse: normalizedEnd,
      translationId: params.translationId,
    });

    return withRecordMutationLock(`${userId}:${canonicalId}`, async () => {
      const existing = await this.getMemorizedRecord(
        params.bookId,
        params.chapterNumber,
        params.verseNumber,
        params.translationId,
        params.profileId,
        normalizedEnd,
      );

      if (trimmedAttemptId && existing?.appliedAttempts) {
        const persistedAttempt = existing.appliedAttempts.find(
          (a) => a.attemptId === trimmedAttemptId,
        );
        if (persistedAttempt) {
          const committedResult: RecordLearningAttemptResult = {
            record: existing,
            scheduledDays: persistedAttempt.scheduledDays,
            due: new Date(persistedAttempt.dueMs),
          };
          if (isAttemptTokenCommitted(persistedAttempt.commitToken)) {
            if (attemptKey) {
              this.completedLearningAttempts.set(attemptKey, committedResult);
            }
            return committedResult;
          }
          await this.reviewLogWriter(userId, persistedAttempt.logEntry);
          markAttemptTokenCommitted(persistedAttempt.commitToken);
          if (attemptKey) {
            this.unrolledBackLearningAttempts.delete(attemptKey);
            this.completedLearningAttempts.set(attemptKey, committedResult);
          }
          emitReviewEvents(
            existing.id,
            persistedAttempt.rating,
            persistedAttempt.nextState,
            persistedAttempt.logEntry,
            persistedAttempt.durationMs,
          );
          return committedResult;
        }
      }

      if (attemptKey && !existing) {
        const pendingUnrolled = this.unrolledBackLearningAttempts.get(attemptKey);
        if (pendingUnrolled) {
          await this.reviewLogWriter(userId, pendingUnrolled.logEntry);
          markAttemptTokenCommitted(pendingUnrolled.commitToken);
          this.unrolledBackLearningAttempts.delete(attemptKey);
          const committedResult: RecordLearningAttemptResult = {
            record: pendingUnrolled.finalRecord,
            scheduledDays: pendingUnrolled.scheduledDays,
            due: pendingUnrolled.due,
          };
          this.completedLearningAttempts.set(attemptKey, committedResult);
          emitReviewEvents(
            pendingUnrolled.finalRecord.id,
            pendingUnrolled.rating,
            pendingUnrolled.nextState,
            pendingUnrolled.logEntry,
            pendingUnrolled.durationMs,
          );
          return committedResult;
        }
      }

      const previousSnapshot = existing ? cloneRecordSnapshot(existing) : null;

      const priorState: FsrsState = existing?.fsrsState
        ? existing.fsrsState
        : await this.localFsrsEngine.newState(0, nowDate);

      const stabilityBefore = priorState.stability ?? 0;
      const difficultyBefore = priorState.difficulty ?? 0;
      const actualInterval =
        existing?.lastReviewedAt != null
          ? Math.max(
              0,
              Math.round((nowMs - existing.lastReviewedAt) / MS_PER_DAY),
            )
          : null;

      const rawReview = await this.localFsrsEngine.review(
        priorState,
        params.rating,
        nowDate,
      );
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
      const nextStatus = deriveNextStatus(
        existing?.status,
        params.rating,
        nextState,
      );
      const targetRecordId = existing?.id ?? canonicalId;

      const logEntry: ReviewLogWriteEntry = {
        ...(trimmedAttemptId ? { id: trimmedAttemptId } : {}),
        memorizationRecordId: targetRecordId,
        answeredAt: nowMs,
        rating: fsrsRatingToString(params.rating),
        actualInterval,
        predictedInterval: reconciled.scheduledDays,
        stabilityBefore,
        stabilityAfter: nextState.stability,
        difficultyBefore,
        difficultyAfter: nextState.difficulty,
        wordPerformance: mergedWords.map(toWordPerformanceSnapshot),
        attemptEvidence: {
          version: 1,
          activity: params.modality,
          family: activityFamily(params.modality),
          translationId: params.translationId,
          profileId: params.profileId ?? existing?.learnerProfileId ?? this.myProfileId,
          sessionId: null,
          startedAt: null,
          completedAt: nowMs,
          hintsUsed: null,
          answerReveal: null,
          priorFeedbackViews: null,
          maskRatio: params.modality === 'cloze' ? (params.maskRatio ?? null) : null,
          objective: { score: null, scoreKind: null, referenceCorrect: null },
          // This low-level API does not establish whether the rating was chosen by a person.
          subjectiveRating: null,
          fsrsRating: params.rating,
        },
      };

      const commitToken = crypto.randomUUID();
      const appliedAttempts = trimmedAttemptId
        ? appendAppliedAttempt(existing?.appliedAttempts, {
            attemptId: trimmedAttemptId,
            commitToken,
            kind: 'learning',
            scheduledDays: reconciled.scheduledDays,
            dueMs,
            answeredAt: nowMs,
            rating: params.rating,
            nextState,
            durationMs: params.durationMs ?? 0,
            logEntry,
          })
        : existing?.appliedAttempts;

      const updatedRecord: MemorizationRecord = {
        id: targetRecordId,
        learnerProfileId:
          params.profileId ?? existing?.learnerProfileId ?? this.myProfileId,
        bookId: params.bookId,
        chapterNumber: params.chapterNumber,
        verseNumber: params.verseNumber,
        endVerse: normalizedEnd,
        translationId: params.translationId,
        bibleVerseReference:
          params.bibleVerseReference || existing?.bibleVerseReference || '',
        bibleVerseText:
          params.bibleVerseText || existing?.bibleVerseText || '',
        verseTexts: params.verseTexts ?? existing?.verseTexts,
        status: nextStatus,
        fsrsState: nextState,
        favorite: existing?.favorite ?? false,
        tags: existing?.tags ?? [],
        fragileWordsAck: existing?.fragileWordsAck ? [...existing.fragileWordsAck] : undefined,
        createdAt: existing?.createdAt ?? nowMs,
        lastReviewedAt: nowMs,
        nextReviewAt: dueMs,
        reviewCount: (existing?.reviewCount ?? 0) + 1,
        totalReviewMinutes: Number(
          ((existing?.totalReviewMinutes ?? 0) + addedMinutes).toFixed(2),
        ),
        wordPerformance: mergedWords,
        targetId: existing?.targetId ?? canonicalId,
        targetType: normalizedEnd ? 'passage' : 'single-verse',
        appliedAttempts,
      };

      await this.repo.upsert(userId, this.toRepoRecord(updatedRecord));

      // Re-read canonical stored id if the repository mutated it
      const stored =
        (await this.repo.getById(userId, canonicalId)) ?? updatedRecord;
      const finalRecord = this.normalizeRecord(stored);
      const effectiveLogEntry: ReviewLogWriteEntry =
        finalRecord.id !== logEntry.memorizationRecordId
          ? { ...logEntry, memorizationRecordId: finalRecord.id }
          : logEntry;

      try {
        await this.reviewLogWriter(userId, effectiveLogEntry);
      } catch (logError) {
        const rolledBack = await this.rollbackRecordMutation(
          userId,
          finalRecord.id,
          previousSnapshot,
          stored,
        );
        if (!rolledBack && attemptKey) {
          this.unrolledBackLearningAttempts.set(attemptKey, {
            finalRecord,
            scheduledDays: reconciled.scheduledDays,
            due: reconciled.due,
            logEntry: effectiveLogEntry,
            rating: params.rating,
            nextState,
            durationMs: params.durationMs ?? 0,
            commitToken,
          });
        }
        throw logError;
      }

      if (trimmedAttemptId) {
        markAttemptTokenCommitted(commitToken);
      }
      const result: RecordLearningAttemptResult = {
        record: finalRecord,
        scheduledDays: reconciled.scheduledDays,
        due: reconciled.due,
      };
      if (attemptKey) {
        this.completedLearningAttempts.set(attemptKey, result);
      }
      emitReviewEvents(
        finalRecord.id,
        params.rating,
        nextState,
        effectiveLogEntry,
        params.durationMs ?? 0,
      );

      return result;
    });
  }
}

// ---- Helpers ----

async function getReviewLogBridge(
  userId: string,
  entry: ReviewLogWriteEntry,
): Promise<void> {
  const full: ReviewLogEntry = {
    ...entry,
    id: entry.id || crypto.randomUUID(),
  };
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
