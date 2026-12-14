import { describe, expect, it } from 'vitest';
import {
  clearMemorizationSessionDraft,
  memorizationDraftKey,
  parseMemorizationSessionDraft,
  readMemorizationSessionDraft,
  stringifyMemorizationSessionDraft,
  writeMemorizationSessionDraft,
  type MemorizationSessionDraftV1,
} from '@/domains/memorization/session-draft';

const expected = {
  profileId: 'prof-test',
  translationId: 'lsg',
  bookId: 'joh',
  chapter: 3,
  verseStart: 16,
  verseEnd: 17,
} as const;

const draft: MemorizationSessionDraftV1 = {
  version: 1,
  ...expected,
  sessionId: 'session-test',
  verseStartedAt: 1_765_000_000_000,
  currentIndex: 1,
  revealed: true,
  ratedIndices: [1, 0, 1],
  pendingAttempts: [
    {
      index: 1,
      attemptId: 'attempt-test',
      commitToken: 'token-test',
      rating: 3,
      answeredAt: 1_765_000_001_000,
      sessionId: 'session-test',
      startedAt: 1_765_000_000_000,
      recordSaved: true,
      logSaved: false,
    },
  ],
  lastScheduledDays: 3,
  updatedAt: 1_765_000_002_000,
};

describe('brouillon local de passage', () => {
  it('normalise les indices et conserve une clé propre à l’apprenant et au passage', () => {
    const keyA = memorizationDraftKey(expected);
    const keyB = memorizationDraftKey({ ...expected, profileId: 'prof-autre' });

    expect(keyA).not.toEqual(keyB);
    expect(keyA).toContain('joh');
    expect(
      parseMemorizationSessionDraft(stringifyMemorizationSessionDraft(draft), expected)
        ?.ratedIndices,
    ).toEqual([0, 1]);
  });

  it('refuse les données d’un autre apprenant, d’un autre passage ou corrompues', () => {
    const raw = stringifyMemorizationSessionDraft(draft);

    expect(parseMemorizationSessionDraft(raw, { ...expected, profileId: 'prof-autre' })).toBeNull();
    expect(parseMemorizationSessionDraft(raw, { ...expected, verseStart: 15 })).toBeNull();
    expect(parseMemorizationSessionDraft('{not-json', expected)).toBeNull();
    expect(
      parseMemorizationSessionDraft(JSON.stringify({ ...draft, currentIndex: 99 }), expected),
    ).toBeNull();
  });

  it('écrit, relit et efface uniquement le brouillon local demandé', () => {
    const key = memorizationDraftKey(expected);
    localStorage.removeItem(key);

    expect(writeMemorizationSessionDraft(key, draft)).toBe(true);
    expect(readMemorizationSessionDraft(key, expected)?.sessionId).toBe('session-test');
    expect(clearMemorizationSessionDraft(key)).toBe(true);
    expect(readMemorizationSessionDraft(key, expected)).toBeNull();
  });
});
