/**
 * Repository ports — the contracts the app depends on, with no implementation.
 *
 * These interfaces used to live inside the cloud adapters
 * (once, inside the cloud adapters). VersyFlow is frontend-only: the only
 * implementation is the local one (`src/dev/mock/repositories.ts`), so the
 * contracts live here, in a file that imports nothing but domain types.
 *
 * A future backend plugs in by implementing these ports and changing the
 * single composition root (`./index`), never the screens.
 */

import type { MemorizationRecord, MemorizationStatus, ReviewLogEntry } from '@/domains/memorization/entities';

export interface MemorizationUpsertOptions {
  /**
   * When provided (including `null` for an expected-absent record), the
   * repository atomically verifies in the same indivisible storage step that
   * the current stored record matches `expectedPrior` before writing, and
   * throws `MemorizationRecordCasConflictError` on mismatch.
   */
  expectedPrior?: MemorizationRecord | null;
}

/** Read/write surface for memorization records, scoped by owner id. */
export interface IMemorizationRepository {
  /** Upsert the record for a user + verse + translation. */
  upsert(
    userId: string,
    record: Omit<MemorizationRecord, 'id' | 'learnerProfileId' | 'updatedAt'>,
    options?: MemorizationUpsertOptions,
  ): Promise<void>;
  /** Read a single record by deterministic id, or `null` when absent. */
  getById(userId: string, recordId: string): Promise<MemorizationRecord | null>;
  /** All records for a user. */
  listByUser(userId: string): Promise<MemorizationRecord[]>;
  /**
   * Records with a due review (`nextReviewAt <= beforeMs`), including `mastered`
   * records once their FSRS maintenance date has arrived.
   */
  listDueByUser(userId: string, beforeMs?: number): Promise<MemorizationRecord[]>;
  /** Records matching a status. */
  listByStatus(userId: string, status: MemorizationStatus): Promise<MemorizationRecord[]>;
  /** Delete a record by its deterministic id. */
  remove(userId: string, recordId: string): Promise<void>;
  /**
   * Atomically verify that the stored record for `persistedId` still matches
   * `expectedWritten` and, in the same indivisible repository step without
   * yielding between comparison and mutation, either restore `previousRecord`
   * (when non-null) or delete `persistedId` (when `previousRecord === null`).
   * Returns `true` when rolled back (or already absent on a creation rollback),
   * and `false` when an intervening write or deletion superseded the record.
   */
  compareAndRollback(
    userId: string,
    persistedId: string,
    expectedWritten: MemorizationRecord,
    previousRecord:
      | Omit<MemorizationRecord, 'id' | 'learnerProfileId' | 'updatedAt'>
      | null,
  ): Promise<boolean>;
  /** Deterministic record id for a verse tuple. */
  computeId(
    userId: string,
    record: Pick<
      MemorizationRecord,
      'bookId' | 'chapterNumber' | 'verseNumber' | 'endVerse' | 'translationId'
    >,
  ): string;
}

/** Append-only review log. Entries are immutable once written. */
export interface IReviewLogRepository {
  /** Insert a review log entry. Idempotent on `id`. */
  append(userId: string, entry: ReviewLogEntry): Promise<void>;
  /** All entries for a given memorization record (scoped to `userId` when provided), most recent first. */
  listByRecord(recordId: string, userId?: string): Promise<ReviewLogEntry[]>;
  /** All entries for a user, most recent first. */
  listByUser(userId: string): Promise<ReviewLogEntry[]>;
}

/** Read/write surface for the user's preferred Bible translation. */
export interface ITranslationPreferenceRepository {
  /** The current user's stored preference, or `null` when absent. */
  get(): Promise<string | null>;
  /**
   * Persist a translation id as the current user's preference. `catalog` is
   * the allowed translation id list (defaults to the bundled catalogue when
   * omitted). Rejects an id that is not in the catalogue.
   */
  set(translationId: string, catalog?: readonly string[]): Promise<void>;
}

/**
 * Normalize `endVerse` so single-verse records (`endVerse === undefined` or
 * `endVerse <= verseNumber`) always share a single canonical representation
 * (`undefined`), while genuine multi-verse passage records (`endVerse > verseNumber`)
 * retain their upper bound.
 */
export function normalizeEndVerse(
  verseNumber: number,
  endVerse?: number | null,
): number | undefined {
  return typeof endVerse === 'number' &&
    Number.isFinite(endVerse) &&
    endVerse > verseNumber
    ? endVerse
    : undefined;
}

export interface CanonicalEndVerseCandidate {
  id?: string;
  bookId: string;
  chapterNumber: number;
  verseNumber: number;
  endVerse?: number | null;
  translationId: string;
  bibleVerseReference?: string;
  bibleVerseText?: string;
  verseTexts?: string[];
  targetId?: string;
  targetType?: 'single-verse' | 'passage';
}

function extractNonEmptyVerseTexts(texts?: readonly string[]): string[] {
  if (!texts || texts.length === 0) return [];
  return texts.map((t) => t.trim()).filter(Boolean);
}

function sameNonEmptyVerseTexts(
  left: readonly string[] | undefined,
  rightNonEmpty: readonly string[],
): boolean {
  const leftNonEmpty = extractNonEmptyVerseTexts(left);
  if (leftNonEmpty.length !== rightNonEmpty.length) return false;
  return leftNonEmpty.every((value, index) => value === rightNonEmpty[index]);
}

/**
 * Detect per-verse records emitted by the legacy `MemorizationSessionEngine`
 * (`73309cb`), which wrote **one record per verse** inside a passage session
 * (`16`, `17`, `18`) while stamping each row with the session's `endVerse`
 * (`18`), `targetType: 'passage'`, and all `verseTexts` (`[v16, v17, v18]`),
 * alongside per-verse `targetId: "${bookId}:${chapter}:${verse}:${translation}"`,
 * bare numeric `bibleVerseReference: "${verse}"`, and single-verse `bibleVerseText`.
 *
 * Ambiguous or nested genuine passages (e.g. coexisting `16–18` and `17–18`
 * whose `bibleVerseText` holds their opening verse, or a standalone passage
 * without per-verse legacy engine markers) are preserved as passages.
 */
export function isLegacyPerVersePassageSegment(
  record: CanonicalEndVerseCandidate,
  siblings?: readonly CanonicalEndVerseCandidate[],
): boolean {
  if (
    typeof record.endVerse === 'number' &&
    Number.isFinite(record.endVerse) &&
    record.endVerse <= record.verseNumber
  ) {
    return true;
  }

  const singleVerseKey = `${record.bookId}:${record.chapterNumber}:${record.verseNumber}:${record.translationId}`;
  const hasSingleVerseKey =
    record.targetId === singleVerseKey || record.id === singleVerseKey;

  if (Array.isArray(record.verseTexts) && record.verseTexts.length > 1) {
    const nonEmptyTexts = extractNonEmptyVerseTexts(record.verseTexts);
    const trimmedBody = (record.bibleVerseText ?? '').trim();

    if (trimmedBody.length > 0 && nonEmptyTexts.length > 1) {
      // Middle/later verse of a legacy passage session: body matches verseTexts[1..]
      if (
        trimmedBody !== nonEmptyTexts[0] &&
        nonEmptyTexts.slice(1).includes(trimmedBody)
      ) {
        return true;
      }

      // Span mismatch: e.g. verse 17..18 (span 2) carrying all 3 session verseTexts
      if (
        typeof record.endVerse === 'number' &&
        record.endVerse > record.verseNumber &&
        nonEmptyTexts.length > record.endVerse - record.verseNumber + 1 &&
        nonEmptyTexts.includes(trimmedBody)
      ) {
        return true;
      }

      // Opening verse of a `73309cb` per-verse passage session: requires the FULL
      // legacy engine signature — bare numeric `bibleVerseReference` (`"16"`),
      // single-verse `bibleVerseText` (`nonEmptyTexts[0]`, strictly shorter than
      // the full multi-verse `verseTexts`), AND either the per-verse `singleVerseKey`
      // (`targetId`/`id`) or a companion `73309cb` sibling in the same session.
      // Genuine or ambiguous passages carrying an old single-verse `id`/`targetId`
      // (`"joh:3:16:lsg"`) with a full reference or joined passage text are preserved.
      const recordEnd = record.endVerse;
      const trimmedRef = (record.bibleVerseReference ?? '').trim();
      const hasLegacyCompanionSibling =
        Boolean(siblings) &&
        typeof recordEnd === 'number' &&
        recordEnd > record.verseNumber &&
        siblings!.some(
          (other) =>
            other !== record &&
            other.bookId === record.bookId &&
            other.chapterNumber === record.chapterNumber &&
            other.translationId === record.translationId &&
            other.verseNumber > record.verseNumber &&
            other.verseNumber <= recordEnd &&
            other.endVerse === recordEnd &&
            (other.bibleVerseReference ?? '').trim() === String(other.verseNumber) &&
            sameNonEmptyVerseTexts(other.verseTexts, nonEmptyTexts),
        );

      if (
        typeof recordEnd === 'number' &&
        recordEnd > record.verseNumber &&
        trimmedRef === String(record.verseNumber) &&
        trimmedBody === nonEmptyTexts[0] &&
        nonEmptyTexts.some((t) => t !== trimmedBody) &&
        (hasSingleVerseKey || hasLegacyCompanionSibling)
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Resolve the canonical `endVerse` (`undefined` for single-verse records and
 * legacy per-verse passage segments; `> verseNumber` for genuine and ambiguous
 * multi-verse passages).
 */
export function canonicalizeRecordEndVerse(
  record: CanonicalEndVerseCandidate,
  siblings?: readonly CanonicalEndVerseCandidate[],
): number | undefined {
  if (isLegacyPerVersePassageSegment(record, siblings)) {
    return undefined;
  }

  // If `endVerse` was explicitly set to `<= verseNumber`, never extrapolate from `verseTexts`
  if (typeof record.endVerse === 'number' && Number.isFinite(record.endVerse)) {
    return record.endVerse > record.verseNumber ? record.endVerse : undefined;
  }

  if (
    record.targetType === 'passage' &&
    Array.isArray(record.verseTexts) &&
    record.verseTexts.length > 1
  ) {
    return record.verseNumber + record.verseTexts.length - 1;
  }

  return undefined;
}

/**
 * Deterministic, RFC-4122-shaped id derived from a verse tuple
 * (`user | book | chapter | verse | end | translation`).
 *
 * Same tuple → same id, which is what makes a save an upsert instead of a
 * duplicate row. It survives a backend migration unchanged: the id is a pure
 * function of the tuple, so the future server can recompute it too.
 */
function uuidFromSeed(seed: string): string {
  // FNV-1a 64-bit, twice, to fill 128 bits.
  const bytes = [...fnv1a64(seed), ...fnv1a64(`${seed}|versyflow`)];
  bytes[6] = (bytes[6] & 0x0f) | 0x50; // version 5
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10
  return formatUuid(bytes);
}

export function recordUuid(
  userId: string,
  record: Pick<
    MemorizationRecord,
    'bookId' | 'chapterNumber' | 'verseNumber' | 'endVerse' | 'translationId'
  >,
): string {
  const end = normalizeEndVerse(record.verseNumber, record.endVerse) ?? 0;
  const seed = [
    userId,
    record.bookId,
    record.chapterNumber,
    record.verseNumber,
    end,
    record.translationId,
  ].join('|');

  return uuidFromSeed(seed);
}

/**
 * Compute the pre-normalization single-verse UUID (`end = verseNumber`) so
 * legacy references held by queues, screens, or logs before normalization can
 * still resolve to the canonical `end = 0` single-verse UUID.
 */
export function legacySingleVerseRecordUuid(
  userId: string,
  record: Pick<
    MemorizationRecord,
    'bookId' | 'chapterNumber' | 'verseNumber' | 'translationId'
  >,
): string {
  const seed = [
    userId,
    record.bookId,
    record.chapterNumber,
    record.verseNumber,
    record.verseNumber,
    record.translationId,
  ].join('|');
  return uuidFromSeed(seed);
}

/**
 * FNV-1a 64-bit → 8 big-endian bytes.
 *
 * Kept byte-for-byte identical to the implementation that produced every id
 * already persisted on users' devices: changing it would orphan their
 * memorization records.
 */
function fnv1a64(input: string): number[] {
  let h = 0xcbf29ce484222325n;
  const prime = 0x00000100000001b3n;
  for (let index = 0; index < input.length; index += 1) {
    h ^= BigInt(input.charCodeAt(index));
    h = (h * prime) & 0xffffffffffffffffn;
  }
  const out: number[] = [];
  for (let byte = 7; byte >= 0; byte -= 1) {
    out.push(Number((h >> BigInt(byte * 8)) & 0xffn));
  }
  return out;
}

/** 16 bytes → `8-4-4-4-12` hex. */
function formatUuid(bytes: number[]): string {
  const hex = bytes.map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}
