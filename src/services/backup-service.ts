import { z } from 'zod';
import { BIBLE_BOOKS } from '@/domains/bible/entities';
import { bibleBookName } from '@/lib/bible-book-name';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import {
  canonicalizeRecordEndVerse,
  type CanonicalEndVerseCandidate,
} from '@/infrastructure/repository/ports';
import { isCalendarDateKey } from '@/lib/calendar-day';

export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
const nonnegative = z.number().finite().nonnegative();
const timestamp = nonnegative.max(8640000000000000);
const localDateKey = z.string().refine(isCalendarDateKey, 'Invalid local calendar date').optional();
const integer = nonnegative.int();
const fsrs = z.object({
  stability: nonnegative,
  difficulty: nonnegative.max(10),
  recallProbability: nonnegative.max(1),
  lastInterval: nonnegative,
  nextInterval: nonnegative,
  elapsedDays: nonnegative,
  repetitions: integer,
  requestedRetention: z.number().finite().gt(0).lt(1),
});
const word = z.object({
  wordIndex: integer,
  correctRecalls: integer,
  failedRecalls: integer,
  avgRecallTimeMs: nonnegative,
  word: z.string().max(10000),
  totalAttempts: integer.optional(),
  errorCount: integer.optional(),
});
const recordSchema = z
  .object({
    bookId: z.string().min(1).max(30),
    chapterNumber: z.number().int().positive().max(150),
    verseNumber: z.number().int().positive().max(200),
    endVerse: z.number().int().positive().max(200).optional(),
    translationId: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
    bibleVerseReference: z.string().max(1000),
    bibleVerseText: z.string().min(1).max(200000),
    verseTexts: z.array(z.string().max(200000)).max(200).optional(),
    status: z.enum(['new', 'in-progress', 'mastered']),
    fsrsState: fsrs,
    favorite: z.boolean(),
    tags: z.array(z.string().max(1000)).max(200),
    createdAt: timestamp,
    createdLocalDate: localDateKey,
    lastReviewedAt: timestamp.nullable(),
    lastReviewedLocalDate: localDateKey,
    nextReviewAt: timestamp.nullable(),
    reviewCount: integer,
    totalReviewMinutes: nonnegative,
    wordPerformance: z.array(word).max(20000),
    targetId: z.string().max(300).optional(),
    targetType: z.enum(['single-verse', 'passage']).optional(),
  })
  .superRefine((r, ctx) => {
    const book = BIBLE_BOOKS.find((b) => b.id === r.bookId);
    if (
      !book ||
      r.chapterNumber > book.chapterCount ||
      (r.endVerse !== undefined && r.endVerse < r.verseNumber)
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid reference',
      });
  });
export type BackupRecord = Omit<MemorizationRecord, 'id' | 'learnerProfileId'>;
/** Parse the whole document before the first write. Unknown ownership fields are stripped. */
export function parseBackup(text: string): BackupRecord[] {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error('backup-size');
  const raw: unknown = JSON.parse(text);
  const list = Array.isArray(raw)
    ? raw
    : z
        .object({
          app: z.literal('versyflow'),
          version: z.literal(1),
          records: z.array(z.unknown()),
        })
        .parse(raw).records;
  // Bound work before per-record validation (including malformed tiny rows).
  if (list.length > 10000) throw new Error('backup-count');
  return z.array(recordSchema).max(10000).parse(list);
}
function key(r: CanonicalEndVerseCandidate, siblings?: readonly CanonicalEndVerseCandidate[]) {
  const normalizedEnd = canonicalizeRecordEndVerse(r, siblings) ?? 0;
  return JSON.stringify([r.bookId, r.chapterNumber, r.verseNumber, normalizedEnd, r.translationId]);
}

function normalizeImportedRecord(
  record: BackupRecord,
  siblings: readonly BackupRecord[],
): BackupRecord {
  const canonicalEnd = canonicalizeRecordEndVerse(record, siblings);
  const singleVerseKey = `${record.bookId}:${record.chapterNumber}:${record.verseNumber}:${record.translationId}`;
  if (canonicalEnd !== undefined) {
    return {
      ...record,
      endVerse: canonicalEnd,
      targetId: record.targetId === singleVerseKey ? undefined : record.targetId,
      targetType: 'passage',
    };
  }
  const normalizedRef = /^\d+$/.test(record.bibleVerseReference.trim())
    ? `${bibleBookName(record.bookId, 'fr')} ${record.chapterNumber}:${record.verseNumber}`
    : record.bibleVerseReference;
  return {
    ...record,
    bibleVerseReference: normalizedRef,
    endVerse: undefined,
    verseTexts: [record.bibleVerseText],
    targetId: undefined,
    targetType: 'single-verse',
  };
}

/** Add-only import: existing passages and their FSRS progress are never overwritten.
 * Not transactional: a device write failure reports how many records were saved.
 * A retry reads current records again and safely skips those already added.
 */
export async function importBackup(
  records: BackupRecord[],
  service: {
    getAllMemorized: () => Promise<MemorizationRecord[]>;
    saveMemorizedRecord: (r: BackupRecord) => Promise<void>;
  },
  sameOwner: () => boolean,
) {
  let added = 0,
    skipped = 0;
  try {
    if (!sameOwner()) throw new Error('owner changed');
    const existing = await service.getAllMemorized();
    const seen = new Set(existing.map((r) => key(r, existing)));
    for (const record of records) {
      if (!sameOwner()) throw new Error('owner changed');
      const recordKey = key(record, records);
      if (seen.has(recordKey)) {
        skipped++;
        continue;
      }
      await service.saveMemorizedRecord(normalizeImportedRecord(record, records));
      seen.add(recordKey);
      added++;
    }
    return { added, skipped, failed: false };
  } catch {
    return { added, skipped, failed: true };
  }
}
