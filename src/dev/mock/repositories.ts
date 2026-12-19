import { createUuid } from '@/lib/uuid';
/**
 * Mock repositories — the mock-mode adapters for every domain port.
 *
 * They implement the ports declared in `@/infrastructure/repository/ports`
 * (`IMemorizationRepository`, `IReviewLogRepository`, …) and store domain
 * entities in `MockDb` (localStorage) instead of SQLite rows. The rest of the
 * app — domain services, hooks, screens — is unchanged: swapping the
 * composition root is enough to run the whole frontend with no backend.
 *
 * Every mutation is also forwarded to the local test collector
 * (`recordMockMutation`) so a manual session can be replayed from the
 * dashboard.
 */

import type {
  IMemorizationRepository,
  MemorizationUpsertOptions,
} from '@/infrastructure/repository/ports';
import type { IReviewLogRepository } from '@/infrastructure/repository/ports';
import type { ITranslationPreferenceRepository } from '@/infrastructure/repository/ports';
import type { ILearnerProfileRepository } from '@/domains/learner-profile/repository';
import type { IFamilyRepository } from '@/domains/family/repository';
import type { IFamilyInvitationRepository } from '@/domains/family-invitation/repository';
import type { IStreakRepository, StreakRecord } from '@/domains/streaks/repository';
import type { ITelemetryUploadPort } from '@/infrastructure/telemetry/upload-adapter';
import type { MemorizationRecord } from '@/domains/memorization';
import type { ReviewLogEntry } from '@/domains/memorization';
import {
  MemorizationRecordCasConflictError,
  areOptionalRecordsEquivalent,
  areRecordsEquivalentForCas,
} from '@/domains/memorization/entities';
import type { LearnerProfile } from '@/domains/learner-profile';
import type { Family, FamilyMembership } from '@/domains/family';
import type { FamilyInvitation } from '@/domains/family-invitation';
import type { TelemetryEvent } from '@/domains/telemetry/entities';
import {
  canonicalizeRecordEndVerse,
  legacySingleVerseRecordUuid,
  normalizeEndVerse,
  recordUuid,
  type CanonicalEndVerseCandidate,
} from '@/infrastructure/repository/ports';
import { bibleBookName } from '@/lib/bible-book-name';
import { DEFAULT_BIBLE_TRANSLATIONS } from '@/domains/bible/registry';
import { mockDb } from './db';
import { getMockUserId, stableId } from './identity';
import { recordTestEvent } from '../local-backend';

/** Synthetic `user_id` owner for rows created before a login. */
function owner(userId: string | null | undefined): string {
  return userId ?? getMockUserId();
}

/** Preserve async-method semantics for synchronous mock storage operations. */
function settlePromiseSynchronously<T>(operation: () => T): Promise<T> {
  return (async () => await operation())();
}

/** Mirror a mutation to the local collector (fire-and-forget). */
export function recordMockMutation(
  collection: string,
  action: 'create' | 'update' | 'delete',
  details: Record<string, unknown>,
): void {
  recordTestEvent('mock.write', { collection, action, ...details });
}

function randomId(prefix: string): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return createUuid();
    }
  } catch {
    /* ignore */
  }
  return stableId(prefix, `${Date.now()}:${Math.random()}`);
}

// =====================================================================
// Memorization records
// =====================================================================

interface StoredRecord extends MemorizationRecord {
  userId: string;
}

interface StoredRecordAlias {
  id: string; // `${uid}:${legacyId}`
  userId: string;
  legacyId: string;
  canonicalId: string;
  updatedAt: number;
}

function canonicalRecordEndVerse(
  record: CanonicalEndVerseCandidate,
  siblings?: readonly CanonicalEndVerseCandidate[],
): number | undefined {
  return canonicalizeRecordEndVerse(record, siblings);
}

function persistRecordAlias(uid: string, legacyId: string, canonicalId: string): void {
  if (!legacyId || !canonicalId || legacyId === canonicalId) return;
  const now = Date.now();
  mockDb.put<StoredRecordAlias>('memorization_record_aliases', {
    id: `${uid}:${legacyId}`,
    userId: uid,
    legacyId,
    canonicalId,
    updatedAt: now,
  });
  // Keep multi-hop migrations transitive (`A -> B` + `B -> C` => `A -> C`)
  const existingAliases = mockDb.list<StoredRecordAlias>('memorization_record_aliases');
  for (const alias of existingAliases) {
    if (alias.userId === uid && alias.canonicalId === legacyId && alias.legacyId !== canonicalId) {
      mockDb.put<StoredRecordAlias>('memorization_record_aliases', {
        ...alias,
        canonicalId,
        updatedAt: now,
      });
    }
  }
}

function resolveUserRecordAlias(uid: string, rows: StoredRecord[], candidateId: string): string {
  if (!candidateId) return candidateId;
  if (rows.some((row) => row.userId === uid && row.id === candidateId)) {
    return candidateId;
  }

  const storedAlias = mockDb
    .list<StoredRecordAlias>('memorization_record_aliases')
    .find((alias) => alias.id === `${uid}:${candidateId}`);
  if (storedAlias && rows.some((row) => row.userId === uid && row.id === storedAlias.canonicalId)) {
    return storedAlias.canonicalId;
  }

  // Deterministic pre-normalization single-verse UUID (`end = verseNumber`)
  for (const row of rows) {
    if (row.userId !== uid || row.endVerse !== undefined) continue;
    if (legacySingleVerseRecordUuid(uid, row) === candidateId) {
      persistRecordAlias(uid, candidateId, row.id);
      return row.id;
    }
  }

  return candidateId;
}

function mergeDuplicateBucket(
  uid: string,
  bucket: StoredRecord[],
  canonicalId: string,
  canonicalEnd: number | undefined,
): StoredRecord {
  const sorted = [...bucket].sort((a, b) => {
    const revDiff = (b.lastReviewedAt ?? 0) - (a.lastReviewedAt ?? 0);
    if (revDiff !== 0) return revDiff;
    const countDiff = (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
    if (countDiff !== 0) return countDiff;
    return (b.fsrsState?.stability ?? 0) - (a.fsrsState?.stability ?? 0);
  });

  const winner = sorted[0];
  const earliestCreatedRecord = bucket.reduce((earliest, record) =>
    (record.createdAt ?? Number.POSITIVE_INFINITY) <
    (earliest.createdAt ?? Number.POSITIVE_INFINITY)
      ? record
      : earliest,
  );
  const sameLineage = bucket.every((r) => r.createdAt === bucket[0].createdAt);
  const mergedReviewCount =
    bucket.length > 1 && !sameLineage
      ? bucket.reduce((sum, r) => sum + (r.reviewCount || 0), 0)
      : Math.max(...bucket.map((r) => r.reviewCount || 0));

  const wordsByIndex = new Map<number, MemorizationRecord['wordPerformance'][number]>();
  for (const row of sorted) {
    for (const wp of row.wordPerformance ?? []) {
      const prev = wordsByIndex.get(wp.wordIndex);
      if (!prev) {
        wordsByIndex.set(wp.wordIndex, { ...wp });
      } else {
        const correctRecalls = Math.max(prev.correctRecalls, wp.correctRecalls);
        const failedRecalls = Math.max(prev.failedRecalls, wp.failedRecalls);
        wordsByIndex.set(wp.wordIndex, {
          ...prev,
          word: prev.word || wp.word,
          correctRecalls,
          failedRecalls,
          totalAttempts: correctRecalls + failedRecalls,
          errorCount: failedRecalls,
        });
      }
    }
  }

  const rawBestRef =
    sorted.find((r) => r.bibleVerseReference?.includes(':'))?.bibleVerseReference ??
    winner.bibleVerseReference;
  const bestRef =
    canonicalEnd === undefined && /^\d+$/.test((rawBestRef ?? '').trim())
      ? `${bibleBookName(winner.bookId, 'fr')} ${winner.chapterNumber}:${winner.verseNumber}`
      : rawBestRef;

  // Multi-verse passages keep the richest `verseTexts`; single-verse records
  // (including migrated legacy per-verse passage segments) keep `[bibleVerseText]`.
  const richestVerseTexts = sorted.reduce<string[] | undefined>(
    (best, row) => ((row.verseTexts?.length ?? 0) > (best?.length ?? 0) ? row.verseTexts : best),
    winner.verseTexts,
  );
  const resolvedVerseTexts =
    canonicalEnd !== undefined
      ? richestVerseTexts
      : winner.bibleVerseText
        ? [winner.bibleVerseText]
        : richestVerseTexts;

  const singleVerseKey = `${winner.bookId}:${winner.chapterNumber}:${winner.verseNumber}:${winner.translationId}`;
  const resolvedTargetId =
    canonicalEnd !== undefined && winner.targetId && winner.targetId !== singleVerseKey
      ? winner.targetId
      : canonicalId;

  const attemptsById = new Map<
    string,
    NonNullable<MemorizationRecord['appliedAttempts']>[number]
  >();
  for (const row of sorted) {
    for (const att of row.appliedAttempts ?? []) {
      if (!attemptsById.has(att.attemptId)) {
        attemptsById.set(att.attemptId, att);
      }
    }
  }
  const mergedAppliedAttempts =
    attemptsById.size > 0
      ? Array.from(attemptsById.values())
          .sort((a, b) => a.answeredAt - b.answeredAt)
          .slice(-64)
      : undefined;

  return {
    ...winner,
    id: canonicalId,
    userId: uid,
    endVerse: canonicalEnd,
    bibleVerseReference: bestRef,
    verseTexts: resolvedVerseTexts,
    targetId: resolvedTargetId,
    targetType: canonicalEnd ? 'passage' : 'single-verse',
    favorite: bucket.some((r) => Boolean(r.favorite)),
    tags: Array.from(new Set(bucket.flatMap((r) => r.tags ?? []))),
    createdAt: Math.min(...bucket.map((r) => r.createdAt || Date.now())),
    createdLocalDate: earliestCreatedRecord.createdLocalDate,
    reviewCount: mergedReviewCount,
    totalReviewMinutes: Number(
      Math.max(...bucket.map((r) => r.totalReviewMinutes ?? 0)).toFixed(2),
    ),
    wordPerformance: Array.from(wordsByIndex.values()).sort((a, b) => a.wordIndex - b.wordIndex),
    appliedAttempts: mergedAppliedAttempts,
    writeRevision: Math.max(0, ...bucket.map((r) => r.writeRevision ?? 0)) + 1,
    learnerProfileId: bucket.find((r) => r.learnerProfileId)?.learnerProfileId ?? '',
  };
}

export class MockMemorizationRepository implements IMemorizationRepository {
  private rows(): StoredRecord[] {
    mockDb.syncExternalStorage();
    return mockDb.list<StoredRecord>('memorization_records');
  }

  /**
   * Reconcile and merge any pre-existing duplicate records for `uid` (such as
   * legacy `endVerse === verseNumber` rows alongside `endVerse === undefined`),
   * persisting old->canonical aliases in `memorization_record_aliases` and
   * re-linking `review_logs` to the surviving canonical UUID.
   */
  deduplicateUserRecords(uid: string): StoredRecord[] {
    const userRows = this.rows().filter((row) => row.userId === uid);
    if (userRows.length === 0) return [];

    const buckets = new Map<string, StoredRecord[]>();
    for (const row of userRows) {
      const canonicalEnd = canonicalRecordEndVerse(row, userRows);
      const key = `${row.bookId}|${row.chapterNumber}|${row.verseNumber}|${canonicalEnd ?? 0}|${row.translationId}`;
      const list = buckets.get(key);
      if (list) list.push(row);
      else buckets.set(key, [row]);
    }

    const result: StoredRecord[] = [];
    const staleIds = new Map<string, string>(); // oldId -> canonicalId

    for (const bucket of buckets.values()) {
      // If any row in the bucket is a multi-verse passage, preserve its upper bound
      const canonicalEnd = bucket.reduce<number | undefined>((maxEnd, row) => {
        const candidate = canonicalRecordEndVerse(row, userRows);
        if (candidate === undefined) return maxEnd;
        return maxEnd === undefined ? candidate : Math.max(maxEnd, candidate);
      }, undefined);

      const sample = bucket[0];
      const canonicalId = recordUuid(uid, {
        bookId: sample.bookId,
        chapterNumber: sample.chapterNumber,
        verseNumber: sample.verseNumber,
        endVerse: canonicalEnd,
        translationId: sample.translationId,
      });

      const sampleSingleVerseKey = `${sample.bookId}:${sample.chapterNumber}:${sample.verseNumber}:${sample.translationId}`;
      const hasSingleVerseSiblingBucket = buckets.has(
        `${sample.bookId}|${sample.chapterNumber}|${sample.verseNumber}|0|${sample.translationId}`,
      );
      const expectedTargetType = canonicalEnd ? 'passage' : 'single-verse';
      const needsSingleVerseCleanup =
        canonicalEnd === undefined &&
        ((sample.verseTexts?.length ?? 0) > 1 ||
          /^\d+$/.test((sample.bibleVerseReference ?? '').trim()) ||
          sample.targetId !== canonicalId);
      const needsPassageTargetCleanup =
        canonicalEnd !== undefined && sample.targetId === sampleSingleVerseKey;

      const needsHeal =
        bucket.length > 1 ||
        sample.id !== canonicalId ||
        sample.endVerse !== canonicalEnd ||
        sample.targetType !== expectedTargetType ||
        needsSingleVerseCleanup ||
        needsPassageTargetCleanup;

      if (!needsHeal) {
        result.push(sample);
        continue;
      }

      const merged = mergeDuplicateBucket(uid, bucket, canonicalId, canonicalEnd);
      for (const old of bucket) {
        if (old.id !== canonicalId) {
          const skipClaimingSharedSingleKey =
            canonicalEnd !== undefined &&
            hasSingleVerseSiblingBucket &&
            old.id === sampleSingleVerseKey;
          if (!skipClaimingSharedSingleKey) {
            staleIds.set(old.id, canonicalId);
            persistRecordAlias(uid, old.id, canonicalId);
          }
        }
        if (old.targetId && old.targetId !== canonicalId && old.targetId !== merged.targetId) {
          const skipClaimingSharedSingleTarget =
            canonicalEnd !== undefined &&
            hasSingleVerseSiblingBucket &&
            old.targetId === sampleSingleVerseKey;
          if (!skipClaimingSharedSingleTarget) {
            staleIds.set(old.targetId, canonicalId);
            persistRecordAlias(uid, old.targetId, canonicalId);
          }
        }
      }
      if (staleIds.size > 0) {
        mockDb.removeWhere<StoredRecord>(
          'memorization_records',
          (r) => r.userId === uid && staleIds.has(r.id),
        );
      }
      mockDb.put('memorization_records', merged);
      result.push(merged);
    }

    if (staleIds.size > 0) {
      const logs = mockDb.list<StoredReviewLog>('review_logs');
      for (const log of logs) {
        if (log.userId !== uid) continue;
        const targetId = staleIds.get(log.memorizationRecordId);
        if (targetId && log.memorizationRecordId !== targetId) {
          mockDb.put<StoredReviewLog>('review_logs', {
            ...log,
            memorizationRecordId: targetId,
          });
        }
      }
    }

    return result;
  }

  computeId(
    userId: string,
    record: Pick<
      MemorizationRecord,
      'bookId' | 'chapterNumber' | 'verseNumber' | 'endVerse' | 'translationId'
    >,
  ): string {
    return recordUuid(owner(userId), {
      ...record,
      endVerse: normalizeEndVerse(record.verseNumber, record.endVerse),
    });
  }

  upsert(
    userId: string,
    record: Omit<MemorizationRecord, 'id' | 'learnerProfileId' | 'updatedAt'>,
    options?: MemorizationUpsertOptions,
  ): Promise<void> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      const healedRows = this.deduplicateUserRecords(uid);
      const canonicalEnd = canonicalRecordEndVerse(record, healedRows);
      const normalizedRef =
        canonicalEnd === undefined && /^\d+$/.test((record.bibleVerseReference ?? '').trim())
          ? `${bibleBookName(record.bookId, 'fr')} ${record.chapterNumber}:${record.verseNumber}`
          : record.bibleVerseReference;
      const normalizedRecord = {
        ...record,
        bibleVerseReference: normalizedRef,
        endVerse: canonicalEnd,
        verseTexts:
          canonicalEnd !== undefined
            ? record.verseTexts
            : record.bibleVerseText
              ? [record.bibleVerseText]
              : record.verseTexts,
        targetType: canonicalEnd ? ('passage' as const) : ('single-verse' as const),
      };
      const id = recordUuid(uid, normalizedRecord);
      const existing = healedRows.find((row) => row.id === id);
      if (options && 'expectedPrior' in options) {
        if (!areOptionalRecordsEquivalent(existing ?? null, options.expectedPrior ?? null)) {
          throw new MemorizationRecordCasConflictError(existing ?? null);
        }
      }
      const resolvedAppliedAttempts =
        record.appliedAttempts !== undefined
          ? record.appliedAttempts.length > 0
            ? record.appliedAttempts
            : undefined
          : existing?.appliedAttempts;
      const next: StoredRecord = {
        ...normalizedRecord,
        id,
        targetId: canonicalEnd ? normalizedRecord.targetId || id : id,
        userId: uid,
        learnerProfileId: existing?.learnerProfileId ?? '',
        createdAt: existing?.createdAt ?? record.createdAt ?? Date.now(),
        createdLocalDate: normalizedRecord.createdLocalDate ?? existing?.createdLocalDate,
        lastReviewedLocalDate:
          normalizedRecord.lastReviewedLocalDate ?? existing?.lastReviewedLocalDate,
        ...(resolvedAppliedAttempts !== undefined
          ? { appliedAttempts: resolvedAppliedAttempts }
          : { appliedAttempts: undefined }),
        writeRevision: (existing?.writeRevision ?? 0) + 1,
      };
      mockDb.put('memorization_records', next);
      mockDb.removeWhere<StoredRecordAlias>(
        'memorization_record_aliases',
        (alias) => alias.userId === uid && alias.legacyId === id,
      );
      mockDb.flush();
      recordMockMutation('memorization_records', existing ? 'update' : 'create', {
        id,
        reference: record.bibleVerseReference,
        status: record.status,
      });
    });
  }

  getById(userId: string, recordId: string): Promise<MemorizationRecord | null> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      const rows = this.deduplicateUserRecords(uid);
      const resolvedId = resolveUserRecordAlias(uid, rows, recordId);
      return rows.find((row) => row.id === resolvedId && row.userId === uid) ?? null;
    });
  }

  listByUser(userId: string): Promise<MemorizationRecord[]> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      return this.deduplicateUserRecords(uid).sort((a, b) => b.createdAt - a.createdAt);
    });
  }

  listDueByUser(userId: string, beforeMs?: number): Promise<MemorizationRecord[]> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      const cutoff = beforeMs ?? Date.now();
      return this.deduplicateUserRecords(uid)
        .filter(
          (row) => row.userId === uid && row.nextReviewAt !== null && row.nextReviewAt <= cutoff,
        )
        .sort((a, b) => (a.nextReviewAt ?? 0) - (b.nextReviewAt ?? 0));
    });
  }

  listByStatus(
    userId: string,
    status: MemorizationRecord['status'],
  ): Promise<MemorizationRecord[]> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      return this.deduplicateUserRecords(uid).filter(
        (row) => row.userId === uid && row.status === status,
      );
    });
  }

  remove(userId: string, recordId: string): Promise<void> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      const rows = this.deduplicateUserRecords(uid);
      const resolvedId = resolveUserRecordAlias(uid, rows, recordId);
      mockDb.removeWhere<StoredRecord>(
        'memorization_records',
        (row) => row.id === resolvedId && row.userId === uid,
      );
      mockDb.removeWhere<StoredRecordAlias>(
        'memorization_record_aliases',
        (alias) =>
          alias.userId === uid && (alias.canonicalId === resolvedId || alias.legacyId === recordId),
      );
      mockDb.flush();
      recordMockMutation('memorization_records', 'delete', { id: resolvedId });
    });
  }

  compareAndRollback(
    userId: string,
    persistedId: string,
    expectedWritten: MemorizationRecord,
    previousRecord: Omit<MemorizationRecord, 'id' | 'learnerProfileId' | 'updatedAt'> | null,
  ): Promise<boolean> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      const healedRows = this.deduplicateUserRecords(uid);
      const resolvedId = resolveUserRecordAlias(uid, healedRows, persistedId);
      const current = healedRows.find((row) => row.id === resolvedId && row.userId === uid) ?? null;

      if (!current) {
        return previousRecord === null;
      }

      if (!areRecordsEquivalentForCas(current, expectedWritten)) {
        return false;
      }

      if (previousRecord === null) {
        mockDb.removeWhere<StoredRecord>(
          'memorization_records',
          (row) => row.id === resolvedId && row.userId === uid,
        );
        mockDb.removeWhere<StoredRecordAlias>(
          'memorization_record_aliases',
          (alias) =>
            alias.userId === uid &&
            (alias.canonicalId === resolvedId || alias.legacyId === persistedId),
        );
        mockDb.flush();
        recordMockMutation('memorization_records', 'delete', { id: resolvedId });
        return true;
      }

      const canonicalEnd = canonicalRecordEndVerse(previousRecord, healedRows);
      const normalizedRef =
        canonicalEnd === undefined &&
        /^\d+$/.test((previousRecord.bibleVerseReference ?? '').trim())
          ? `${bibleBookName(previousRecord.bookId, 'fr')} ${previousRecord.chapterNumber}:${previousRecord.verseNumber}`
          : previousRecord.bibleVerseReference;
      const resolvedAppliedAttempts =
        previousRecord.appliedAttempts !== undefined
          ? previousRecord.appliedAttempts.length > 0
            ? previousRecord.appliedAttempts
            : undefined
          : undefined;

      const restored: StoredRecord = {
        ...previousRecord,
        bibleVerseReference: normalizedRef,
        endVerse: canonicalEnd,
        verseTexts:
          canonicalEnd !== undefined
            ? previousRecord.verseTexts
            : previousRecord.bibleVerseText
              ? [previousRecord.bibleVerseText]
              : previousRecord.verseTexts,
        targetType: canonicalEnd ? ('passage' as const) : ('single-verse' as const),
        id: resolvedId,
        targetId: canonicalEnd ? previousRecord.targetId || resolvedId : resolvedId,
        userId: uid,
        learnerProfileId: current.learnerProfileId ?? '',
        createdAt: previousRecord.createdAt ?? current.createdAt ?? Date.now(),
        ...(resolvedAppliedAttempts !== undefined
          ? { appliedAttempts: resolvedAppliedAttempts }
          : { appliedAttempts: undefined }),
        writeRevision: (current.writeRevision ?? 0) + 1,
      };
      mockDb.put('memorization_records', restored);
      mockDb.flush();
      recordMockMutation('memorization_records', 'update', {
        id: resolvedId,
        reference: restored.bibleVerseReference,
        status: restored.status,
      });
      return true;
    });
  }
}

// =====================================================================
// Review logs
// =====================================================================

interface StoredReviewLog extends ReviewLogEntry {
  userId: string;
}

function buildOwnerEquivalentIds(
  uid: string,
  recordId: string,
  userRecords: readonly StoredRecord[],
  userAliases: readonly StoredRecordAlias[],
): Set<string> {
  const equivalentIds = new Set<string>([recordId]);
  for (const alias of userAliases) {
    if (alias.userId === uid && alias.legacyId === recordId) {
      equivalentIds.add(alias.canonicalId);
    }
  }
  for (const alias of userAliases) {
    if (alias.userId === uid && equivalentIds.has(alias.canonicalId)) {
      equivalentIds.add(alias.legacyId);
    }
  }
  for (const row of userRecords) {
    if (row.userId !== uid) continue;
    const normalizedEnd = canonicalRecordEndVerse(row, userRecords);
    if (normalizedEnd !== undefined) continue;
    const legacyId = legacySingleVerseRecordUuid(uid, row);
    if (equivalentIds.has(row.id) || equivalentIds.has(legacyId)) {
      equivalentIds.add(row.id);
      equivalentIds.add(legacyId);
    }
  }
  return equivalentIds;
}

export class MockReviewLogRepository implements IReviewLogRepository {
  append(userId: string, entry: ReviewLogEntry): Promise<void> {
    return settlePromiseSynchronously(() => {
      mockDb.syncExternalStorage();
      const uid = owner(userId);
      const rows = new MockMemorizationRepository().deduplicateUserRecords(uid);
      const canonicalRecordId = resolveUserRecordAlias(uid, rows, entry.memorizationRecordId);
      const id = entry.id || randomId('log_');
      mockDb.put<StoredReviewLog>('review_logs', {
        ...entry,
        id,
        memorizationRecordId: canonicalRecordId,
        userId: uid,
      });
      mockDb.flush();
      recordMockMutation('review_logs', 'create', {
        id,
        recordId: canonicalRecordId,
        rating: entry.rating,
      });
    });
  }

  listByRecord(recordId: string, userId?: string): Promise<ReviewLogEntry[]> {
    return settlePromiseSynchronously(() => {
      mockDb.syncExternalStorage();
      const memRepo = new MockMemorizationRepository();

      if (typeof userId === 'string' && userId.length > 0) {
        const scopedUid = owner(userId);
        const userRecords = memRepo.deduplicateUserRecords(scopedUid);
        const userAliases = mockDb
          .list<StoredRecordAlias>('memorization_record_aliases')
          .filter((alias) => alias.userId === scopedUid);
        const equivalentIds = buildOwnerEquivalentIds(
          scopedUid,
          recordId,
          userRecords,
          userAliases,
        );
        return mockDb
          .list<StoredReviewLog>('review_logs')
          .filter((row) => row.userId === scopedUid && equivalentIds.has(row.memorizationRecordId))
          .sort((a, b) => b.answeredAt - a.answeredAt);
      }

      const distinctUsers = new Set<string>([
        ...mockDb.list<StoredRecord>('memorization_records').map((row) => row.userId),
        ...mockDb.list<StoredReviewLog>('review_logs').map((row) => row.userId),
      ]);
      for (const uid of distinctUsers) {
        memRepo.deduplicateUserRecords(uid);
      }

      const allRecords = mockDb.list<StoredRecord>('memorization_records');
      const allAliases = mockDb.list<StoredRecordAlias>('memorization_record_aliases');
      const allLogs = mockDb.list<StoredReviewLog>('review_logs');

      const exactRecordOwners = new Set(
        allRecords.filter((row) => row.id === recordId).map((row) => row.userId),
      );
      let scopedUid: string | null = null;
      if (exactRecordOwners.size === 1) {
        scopedUid = [...exactRecordOwners][0];
      } else {
        const candidateOwners = new Set<string>(exactRecordOwners);
        for (const alias of allAliases) {
          if (alias.legacyId === recordId || alias.canonicalId === recordId) {
            candidateOwners.add(alias.userId);
          }
        }
        for (const uid of distinctUsers) {
          const userRecords = allRecords.filter((r) => r.userId === uid);
          for (const row of userRecords) {
            if (canonicalRecordEndVerse(row, userRecords) !== undefined) continue;
            if (legacySingleVerseRecordUuid(uid, row) === recordId) {
              candidateOwners.add(uid);
            }
          }
        }
        for (const log of allLogs) {
          if (log.memorizationRecordId === recordId) {
            candidateOwners.add(log.userId);
          }
        }
        if (candidateOwners.size === 1) {
          scopedUid = [...candidateOwners][0];
        } else if (candidateOwners.size > 1) {
          scopedUid = owner(undefined);
        }
      }

      if (!scopedUid) {
        return [];
      }

      const userRecords = allRecords.filter((row) => row.userId === scopedUid);
      const userAliases = allAliases.filter((alias) => alias.userId === scopedUid);
      const equivalentIds = buildOwnerEquivalentIds(scopedUid, recordId, userRecords, userAliases);

      return allLogs
        .filter((row) => row.userId === scopedUid && equivalentIds.has(row.memorizationRecordId))
        .sort((a, b) => b.answeredAt - a.answeredAt);
    });
  }

  listByUser(userId: string): Promise<ReviewLogEntry[]> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      new MockMemorizationRepository().deduplicateUserRecords(uid);
      return mockDb
        .list<StoredReviewLog>('review_logs')
        .filter((row) => row.userId === uid)
        .sort((a, b) => b.answeredAt - a.answeredAt);
    });
  }
}

// =====================================================================
// Learner profiles
// =====================================================================

export class MockLearnerProfileRepository implements ILearnerProfileRepository {
  findById(id: string): Promise<LearnerProfile | null> {
    return settlePromiseSynchronously(() => {
      return mockDb.list<LearnerProfile>('learner_profiles').find((p) => p.id === id) ?? null;
    });
  }

  findByAccountId(accountId: string): Promise<LearnerProfile[]> {
    return settlePromiseSynchronously(() => {
      const uid = owner(accountId);
      return mockDb
        .list<LearnerProfile>('learner_profiles')
        .filter((p) => p.accountId === uid)
        .sort((a, b) => b.createdAt - a.createdAt);
    });
  }

  create(profile: Omit<LearnerProfile, 'id' | 'createdAt' | 'updatedAt'>): Promise<LearnerProfile> {
    return settlePromiseSynchronously(() => {
      const now = Date.now();
      const created: LearnerProfile = {
        ...profile,
        accountId: owner(profile.accountId),
        id: randomId('prf_'),
        createdAt: now,
        updatedAt: now,
      };
      mockDb.put('learner_profiles', created);
      recordMockMutation('learner_profiles', 'create', {
        id: created.id,
        displayName: created.displayName,
      });
      return created;
    });
  }

  update(id: string, updates: Partial<LearnerProfile>): Promise<LearnerProfile | null> {
    return settlePromiseSynchronously(() => {
      const updated = mockDb.patch<LearnerProfile>('learner_profiles', id, {
        ...updates,
        updatedAt: Date.now(),
      });
      if (updated) {
        recordMockMutation('learner_profiles', 'update', { id });
      }
      return updated;
    });
  }

  delete(id: string): Promise<boolean> {
    return settlePromiseSynchronously(() => {
      const removed = mockDb.removeWhere<LearnerProfile>('learner_profiles', (p) => p.id === id);
      if (removed > 0) recordMockMutation('learner_profiles', 'delete', { id });
      return removed > 0;
    });
  }
}

// =====================================================================
// Family
// =====================================================================

export class MockFamilyRepository implements IFamilyRepository {
  findById(id: string): Promise<Family | null> {
    return settlePromiseSynchronously(() => {
      return mockDb.list<Family>('families').find((f) => f.id === id) ?? null;
    });
  }

  findByOwnerId(ownerId: string): Promise<Family[]> {
    return settlePromiseSynchronously(() => {
      const uid = owner(ownerId);
      return mockDb.list<Family>('families').filter((f) => f.ownerId === uid);
    });
  }

  create(family: Omit<Family, 'id' | 'createdAt'>): Promise<Family> {
    return settlePromiseSynchronously(() => {
      const created: Family = { ...family, id: randomId('fam_'), createdAt: Date.now() };
      mockDb.put('families', created);
      recordMockMutation('families', 'create', { id: created.id, name: created.name });
      return created;
    });
  }

  update(id: string, updates: Partial<Family>): Promise<Family | null> {
    return settlePromiseSynchronously(() => {
      const updated = mockDb.patch<Family>('families', id, updates);
      if (updated) recordMockMutation('families', 'update', { id });
      return updated;
    });
  }

  async delete(id: string, ownerId: string): Promise<boolean> {
    const family = await this.findById(id);
    if (!family || family.ownerId !== owner(ownerId)) return false;
    mockDb.removeWhere<Family>('families', (f) => f.id === id);
    mockDb.removeWhere<FamilyMembership>('family_memberships', (m) => m.familyId === id);
    recordMockMutation('families', 'delete', { id });
    return true;
  }

  getMembers(familyId: string): Promise<FamilyMembership[]> {
    return settlePromiseSynchronously(() => {
      return mockDb
        .list<FamilyMembership>('family_memberships')
        .filter((m) => m.familyId === familyId);
    });
  }

  addMember(
    familyId: string,
    membership: Omit<FamilyMembership, 'id' | 'createdAt' | 'joinedAt' | 'familyId'>,
  ): Promise<FamilyMembership> {
    return settlePromiseSynchronously(() => {
      const now = Date.now();
      const created: FamilyMembership = {
        ...membership,
        id: randomId('mbr_'),
        familyId,
        createdAt: now,
        joinedAt: now,
      };
      mockDb.put('family_memberships', created);
      recordMockMutation('family_memberships', 'create', {
        id: created.id,
        familyId,
        role: created.role,
      });
      return created;
    });
  }

  removeMember(familyId: string, accountId: string): Promise<boolean> {
    return settlePromiseSynchronously(() => {
      const removed = mockDb.removeWhere<FamilyMembership>(
        'family_memberships',
        (m) => m.familyId === familyId && m.accountId === accountId,
      );
      if (removed > 0) {
        recordMockMutation('family_memberships', 'delete', { familyId, accountId });
      }
      return removed > 0;
    });
  }
}

export class MockFamilyInvitationRepository implements IFamilyInvitationRepository {
  findById(id: string): Promise<FamilyInvitation | null> {
    return settlePromiseSynchronously(() => {
      return mockDb.list<FamilyInvitation>('family_invitations').find((i) => i.id === id) ?? null;
    });
  }

  findByToken(token: string): Promise<FamilyInvitation | null> {
    return settlePromiseSynchronously(() => {
      return (
        mockDb.list<FamilyInvitation>('family_invitations').find((i) => i.token === token) ?? null
      );
    });
  }

  create(
    invitation: Omit<FamilyInvitation, 'id' | 'createdAt' | 'expiresAt'> & {
      expiresInDays?: number;
    },
  ): Promise<FamilyInvitation> {
    return settlePromiseSynchronously(() => {
      const now = Date.now();
      const days = invitation.expiresInDays ?? 7;
      const created: FamilyInvitation = {
        id: randomId('inv_'),
        familyId: invitation.familyId,
        createdBy: invitation.createdBy,
        token: invitation.token || randomId('TOK').toUpperCase().slice(0, 12),
        status: invitation.status ?? 'active',
        createdAt: now,
        expiresAt: now + days * 86_400_000,
      };
      mockDb.put('family_invitations', created);
      recordMockMutation('family_invitations', 'create', {
        id: created.id,
        token: created.token,
      });
      return created;
    });
  }

  markUsed(id: string): Promise<boolean> {
    return settlePromiseSynchronously(() => {
      const updated = mockDb.patch<FamilyInvitation>('family_invitations', id, {
        status: 'used',
      });
      return Boolean(updated);
    });
  }

  revoke(id: string): Promise<boolean> {
    return settlePromiseSynchronously(() => {
      const updated = mockDb.patch<FamilyInvitation>('family_invitations', id, {
        status: 'revoked',
      });
      return Boolean(updated);
    });
  }

  expirePastDue(): Promise<number> {
    return settlePromiseSynchronously(() => {
      const now = Date.now();
      const rows = mockDb.list<FamilyInvitation>('family_invitations');
      let expired = 0;
      for (const row of rows) {
        if (row.status === 'active' && row.expiresAt < now) {
          mockDb.patch<FamilyInvitation>('family_invitations', row.id, { status: 'expired' });
          expired += 1;
        }
      }
      return expired;
    });
  }
}

// =====================================================================
// Streaks
// =====================================================================

export class MockStreakRepository implements IStreakRepository {
  private recordId(userId: string, streakDate: string): string {
    return recordUuid(userId, {
      bookId: `streak:${streakDate}`,
      chapterNumber: 0,
      verseNumber: 0,
      endVerse: undefined,
      translationId: 'streak',
    });
  }

  insert(record: Omit<StreakRecord, 'id' | 'createdAt'>): Promise<void> {
    return settlePromiseSynchronously(() => {
      const uid = owner(record.userId);
      const id = this.recordId(uid, record.streakDate);
      mockDb.put<StreakRecord>('streaks', {
        ...record,
        userId: uid,
        id,
        createdAt: new Date().toISOString(),
      });
      recordMockMutation('streaks', 'create', {
        id,
        date: record.streakDate,
        reviews: record.reviewsCompleted,
      });
    });
  }

  getForDate(userId: string, streakDate: string): Promise<StreakRecord | null> {
    return settlePromiseSynchronously(() => {
      const uid = owner(userId);
      return (
        mockDb
          .list<StreakRecord>('streaks')
          .find((s) => s.userId === uid && s.streakDate === streakDate) ?? null
      );
    });
  }
}

// =====================================================================
// Translation preference
// =====================================================================

interface StoredPreference {
  id: string;
  userId: string;
  translationId: string;
}

const FALLBACK_CATALOG = DEFAULT_BIBLE_TRANSLATIONS.map((t) => t.id);

export class MockTranslationPreferenceRepository implements ITranslationPreferenceRepository {
  get(): Promise<string | null> {
    return settlePromiseSynchronously(() => {
      const uid = owner(null);
      const row = mockDb
        .list<StoredPreference>('translation_preferences')
        .find((p) => p.userId === uid);
      return row?.translationId ?? null;
    });
  }

  set(translationId: string, catalog?: readonly string[]): Promise<void> {
    return settlePromiseSynchronously(() => {
      const allowed = catalog ?? FALLBACK_CATALOG;
      if (!allowed.includes(translationId)) {
        throw new Error(`[mock] Translation inconnue: ${translationId}`);
      }
      const uid = owner(null);
      const existing = mockDb
        .list<StoredPreference>('translation_preferences')
        .find((p) => p.userId === uid);
      const next: StoredPreference = {
        id: existing?.id ?? stableId('pref_', `${uid}:translation`),
        userId: uid,
        translationId,
      };
      mockDb.put('translation_preferences', next);
      recordMockMutation('translation_preferences', 'update', { translationId });
    });
  }
}

// =====================================================================
// Telemetry
// =====================================================================

interface StoredTelemetry {
  id: string;
  userId: string;
  eventType: string;
  payload: Record<string, unknown>;
  sessionId: string | null;
  createdAt: string;
}

export class MockTelemetryUploadPort implements ITelemetryUploadPort {
  upload(events: TelemetryEvent[]): Promise<void> {
    return settlePromiseSynchronously(() => {
      if (events.length === 0) return;
      const uid = owner(null);
      for (const event of events) {
        mockDb.put<StoredTelemetry>('telemetry_events', {
          id: randomId('tel_'),
          userId: uid,
          eventType: event.eventType,
          payload: event.payload ?? {},
          sessionId: event.sessionId ?? null,
          createdAt: new Date(event.timestamp).toISOString(),
        });
      }
      recordTestEvent('telemetry.batch', {
        count: events.length,
        types: events.map((e) => e.eventType),
      });
    });
  }
}
