/**
 * Local, versioned draft for a passage memorization session.
 *
 * This is a resume aid for one browser on one device. It is not a sync
 * protocol, an authorization model, or a promise that family devices share
 * unfinished sessions.
 */

export interface PendingSessionDraftV1 {
  index: number;
  attemptId: string;
  commitToken: string;
  rating: number;
  answeredAt: number;
  sessionId: string | null;
  startedAt: number | null;
  recordSaved: boolean;
  logSaved: boolean;
}

export interface MemorizationSessionDraftV1 {
  version: 1;
  profileId: string;
  translationId: string;
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  sessionId: string | null;
  verseStartedAt: number | null;
  currentIndex: number;
  revealed: boolean;
  ratedIndices: number[];
  pendingAttempts: PendingSessionDraftV1[];
  lastScheduledDays: number | null;
  updatedAt: number;
}

export interface MemorizationDraftKeyParams {
  profileId: string;
  translationId: string;
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
}

export function memorizationDraftKey(params: MemorizationDraftKeyParams): string {
  const part = (value: string | number) => encodeURIComponent(String(value));
  return [
    'versyflow:memorization:passage-draft:v1',
    params.profileId,
    params.translationId,
    params.bookId,
    params.chapter,
    params.verseStart,
    params.verseEnd,
  ]
    .map(part)
    .join(':');
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const normalizeIndices = (value: unknown): number[] => {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(value.filter((index): index is number => Number.isSafeInteger(index) && index >= 0)),
  ].sort((a, b) => a - b);
};

export function parseMemorizationSessionDraft(
  raw: string | null,
  expected: MemorizationDraftKeyParams,
): MemorizationSessionDraftV1 | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<MemorizationSessionDraftV1> | null;
    if (!value || value.version !== 1) return null;
    if (
      value.profileId !== expected.profileId ||
      value.translationId !== expected.translationId ||
      value.bookId !== expected.bookId ||
      value.chapter !== expected.chapter ||
      value.verseStart !== expected.verseStart ||
      value.verseEnd !== expected.verseEnd
    )
      return null;

    const currentIndex = value.currentIndex;
    if (
      !Number.isSafeInteger(currentIndex) ||
      currentIndex == null ||
      currentIndex < 0 ||
      currentIndex >= expected.verseEnd - expected.verseStart + 1
    )
      return null;

    const pendingAttempts = Array.isArray(value.pendingAttempts)
      ? value.pendingAttempts
          .filter((attempt): attempt is PendingSessionDraftV1 => {
            if (!attempt || typeof attempt !== 'object') return false;
            return (
              Number.isSafeInteger(attempt.index) &&
              attempt.index >= 0 &&
              typeof attempt.attemptId === 'string' &&
              attempt.attemptId.length > 0 &&
              typeof attempt.commitToken === 'string' &&
              attempt.commitToken.length > 0 &&
              isFiniteNumber(attempt.rating) &&
              isFiniteNumber(attempt.answeredAt) &&
              (attempt.sessionId === null || typeof attempt.sessionId === 'string') &&
              (attempt.startedAt === null || isFiniteNumber(attempt.startedAt)) &&
              typeof attempt.recordSaved === 'boolean' &&
              typeof attempt.logSaved === 'boolean'
            );
          })
          .map((attempt) => ({ ...attempt }))
      : [];

    return {
      version: 1,
      profileId: value.profileId,
      translationId: value.translationId,
      bookId: value.bookId,
      chapter: value.chapter,
      verseStart: value.verseStart,
      verseEnd: value.verseEnd,
      sessionId: typeof value.sessionId === 'string' ? value.sessionId : null,
      verseStartedAt: isFiniteNumber(value.verseStartedAt) ? value.verseStartedAt : null,
      currentIndex,
      revealed: value.revealed === true,
      ratedIndices: normalizeIndices(value.ratedIndices),
      pendingAttempts,
      lastScheduledDays: isFiniteNumber(value.lastScheduledDays) ? value.lastScheduledDays : null,
      updatedAt: isFiniteNumber(value.updatedAt) ? value.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

export function stringifyMemorizationSessionDraft(draft: MemorizationSessionDraftV1): string {
  return JSON.stringify({
    ...draft,
    ratedIndices: normalizeIndices(draft.ratedIndices),
    pendingAttempts: draft.pendingAttempts.map((attempt) => ({ ...attempt })),
  });
}

export function readMemorizationSessionDraft(
  key: string,
  expected: MemorizationDraftKeyParams,
): MemorizationSessionDraftV1 | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    return parseMemorizationSessionDraft(localStorage.getItem(key), expected);
  } catch {
    return null;
  }
}

export function writeMemorizationSessionDraft(
  key: string,
  draft: MemorizationSessionDraftV1,
): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(key, stringifyMemorizationSessionDraft(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearMemorizationSessionDraft(key: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
