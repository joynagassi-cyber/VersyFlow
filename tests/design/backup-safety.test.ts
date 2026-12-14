import { describe, expect, it, vi } from 'vitest';
import { parseBackup, importBackup, MAX_BACKUP_BYTES } from '@/services/backup-service';
import type { MemorizationRecord } from '@/domains/memorization/entities';
export const sample = {
  bookId: 'joh',
  chapterNumber: 3,
  verseNumber: 16,
  translationId: 'lsg',
  bibleVerseReference: 'Jean 3:16',
  bibleVerseText: 'Texte conservé',
  status: 'new' as const,
  fsrsState: {
    stability: 1,
    difficulty: 5,
    recallProbability: 0.9,
    lastInterval: 0,
    nextInterval: 1,
    elapsedDays: 0,
    repetitions: 0,
    requestedRetention: 0.9,
  },
  favorite: false,
  tags: [],
  createdAt: 1,
  lastReviewedAt: null,
  nextReviewAt: null,
  reviewCount: 0,
  totalReviewMinutes: 0,
  wordPerformance: [],
};
const record = (verse = 16) =>
  ({
    ...sample,
    verseNumber: verse,
    id: String(verse),
    learnerProfileId: 'foreign-profile',
  }) as MemorizationRecord;
describe('backup — validated additive import', () => {
  it('accepts v1 and legacy arrays, strips foreign ownership and unknown fields', () => {
    const input = { ...record(), userId: 'foreign', unknown: 'ignored' };
    for (const payload of [[input], { app: 'versyflow', version: 1, records: [input] }]) {
      const parsed = parseBackup(JSON.stringify(payload));
      expect(parsed).toEqual([sample]);
    }
  });
  it('preserves civil-date snapshots through backup parsing and restore', async () => {
    const createdLocalDate = '2024-12-31';
    const lastReviewedLocalDate = '2025-01-01';
    const exportedRecord = {
      ...sample,
      createdAt: Date.parse('2024-12-31T23:00:00.000Z'),
      createdLocalDate,
      lastReviewedAt: Date.parse('2025-01-01T07:00:00.000Z'),
      lastReviewedLocalDate,
    };
    const parsed = parseBackup(
      JSON.stringify({ app: 'versyflow', version: 1, records: [exportedRecord] }),
    );
    expect(parsed[0]).toMatchObject({ createdLocalDate, lastReviewedLocalDate });

    const save = vi.fn(() => Promise.resolve());
    expect(
      await importBackup(
        parsed,
        { getAllMemorized: () => Promise.resolve([]), saveMemorizedRecord: save },
        () => true,
      ),
    ).toEqual({ added: 1, skipped: 0, failed: false });
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ createdLocalDate, lastReviewedLocalDate }),
    );
    expect(() =>
      parseBackup(JSON.stringify([{ ...exportedRecord, createdLocalDate: '2025-02-30' }])),
    ).toThrow();
  });
  it('rejects unrelated objects, unsupported versions, invalid references and FSRS', () => {
    for (const payload of [
      {},
      { records: [sample] },
      { app: 'other', version: 1, records: [sample] },
      { app: 'versyflow', version: 2, records: [sample] },
      [{ ...sample, chapterNumber: 99 }],
      [{ ...sample, endVerse: 1 }],
      [
        {
          ...sample,
          fsrsState: { ...sample.fsrsState, requestedRetention: 9 },
        },
      ],
      [{ ...sample, reviewCount: -1 }],
    ])
      expect(() => parseBackup(JSON.stringify(payload))).toThrow();
    expect(() => parseBackup('x'.repeat(MAX_BACKUP_BYTES + 1))).toThrow();
    expect(() => parseBackup(JSON.stringify(Array(10001).fill(null)))).toThrow('backup-count');
  });
  it('validates the whole list rather than silently skipping malformed rows', () => {
    expect(() =>
      parseBackup(JSON.stringify([sample, { bookId: 'joh', translationId: 'lsg' }])),
    ).toThrow();
  });
  it('preserves existing FSRS progress and skips duplicate tuples within a file', async () => {
    const save = vi.fn();
    const existing = { ...record(), reviewCount: 42 };
    const result = await importBackup(
      [sample, { ...sample, verseNumber: 17 }, { ...sample, verseNumber: 17 }],
      { getAllMemorized: async () => [existing], saveMemorizedRecord: save },
      () => true,
    );
    expect(result).toEqual({ added: 1, skipped: 2, failed: false });
    expect(save).toHaveBeenCalledTimes(1);
    expect(existing.reviewCount).toBe(42);
  });
  it('reports partial writes and resumes without overwriting the first addition', async () => {
    const rows: MemorizationRecord[] = [];
    let reject = true;
    const service = {
      getAllMemorized: async () => rows,
      saveMemorizedRecord: vi.fn(async (r: Omit<MemorizationRecord, 'id' | 'learnerProfileId'>) => {
        if (r.verseNumber === 17 && reject) throw new Error('disk');
        rows.push({
          ...r,
          id: String(r.verseNumber),
          learnerProfileId: 'current',
        });
      }),
    };
    const records = [sample, { ...sample, verseNumber: 17 }];
    expect(await importBackup(records, service, () => true)).toEqual({
      added: 1,
      skipped: 0,
      failed: true,
    });
    reject = false;
    expect(await importBackup(records, service, () => true)).toEqual({
      added: 1,
      skipped: 1,
      failed: false,
    });
    expect(rows).toHaveLength(2);
  });
  it('does not write if reading existing data fails or ownership changes', async () => {
    const save = vi.fn();
    expect(
      (
        await importBackup(
          [sample],
          {
            getAllMemorized: () => Promise.reject(new Error('read')),
            saveMemorizedRecord: save,
          },
          () => true,
        )
      ).failed,
    ).toBe(true);
    expect(
      (
        await importBackup(
          [sample],
          { getAllMemorized: async () => [], saveMemorizedRecord: save },
          () => false,
        )
      ).failed,
    ).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });
});
