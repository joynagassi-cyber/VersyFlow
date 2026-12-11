import { beforeEach, describe, expect, it } from 'vitest';
import { MockDb, mockDb } from '@/dev/mock/db';
import { MockMemorizationRepository, MockReviewLogRepository } from '@/dev/mock/repositories';
import { Rating, TsFsrsEngine } from '@/domains/fsrs';
import {
  areRecordsEquivalentForCas,
  type MemorizationRecord,
} from '@/domains/memorization/entities';
import { LocalMemorizationService } from '@/services/local-memorization-service';

const USER_ID = 'fragile-ack-user';
const PROFILE_ID = 'fragile-ack-profile';

describe('fragile word acknowledgements in the local repository', () => {
  beforeEach(() => {
    localStorage.clear();
    mockDb.reset();
  });

  it('persists, survives a practice attempt, and can be cleared without changing learning history', async () => {
    const fsrs = new TsFsrsEngine();
    const repo = new MockMemorizationRepository();
    const logs = new MockReviewLogRepository();
    const service = new LocalMemorizationService(
      fsrs,
      PROFILE_ID,
      () => Promise.resolve(USER_ID),
      () => repo,
      async (uid, entry) => logs.append(uid, { id: crypto.randomUUID(), ...entry }),
    );
    const attempt = {
      bookId: 'joh',
      chapterNumber: 3,
      verseNumber: 16,
      translationId: 'lsg',
      bibleVerseReference: 'Jean 3:16',
      bibleVerseText: 'Car Dieu a tant aimé le monde.',
      rating: Rating.GOOD,
      modality: 'discover' as const,
      profileId: PROFILE_ID,
      now: 1760000000000,
    };
    const initial = await service.recordLearningAttempt({ ...attempt, attemptId: 'ack-seed' });
    expect(await service.setFragileWordAck(initial.record.id, [5, 2, 5], true)).toBe(true);

    const fromDisk = new MockDb().list<MemorizationRecord>('memorization_records')[0];
    expect(fromDisk.fragileWordsAck).toEqual([2, 5]);
    expect(fromDisk.fsrsState).toEqual(initial.record.fsrsState);
    expect(fromDisk.reviewCount).toBe(initial.record.reviewCount);
    expect(fromDisk.wordPerformance).toEqual(initial.record.wordPerformance);
    // Older adapters may not supply writeRevision; CAS must still notice a preference change.
    const unversioned = { ...fromDisk, writeRevision: undefined };
    expect(
      areRecordsEquivalentForCas(unversioned, { ...unversioned, fragileWordsAck: undefined }),
    ).toBe(false);

    await service.recordLearningAttempt({
      ...attempt,
      now: attempt.now + 60_000,
      attemptId: 'ack-next',
    });
    const afterAttempt = await repo.getById(USER_ID, initial.record.id);
    expect(afterAttempt?.fragileWordsAck).toEqual([2, 5]);
    expect(await service.setFragileWordAck(initial.record.id, [2, 5], false)).toBe(true);
    const cleared = new MockDb().list<MemorizationRecord>('memorization_records')[0];
    expect(cleared.fragileWordsAck).toBeUndefined();
    expect(cleared.fsrsState).toEqual(afterAttempt?.fsrsState);
    expect(cleared.reviewCount).toBe(afterAttempt?.reviewCount);
    expect(cleared.wordPerformance).toEqual(afterAttempt?.wordPerformance);
  });
});
