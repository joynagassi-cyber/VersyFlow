/**
 * Route contract from a chosen memorization method to the surface that
 * actually executes it. Pure: no React, no router, no storage.
 */

export type MemorizationMethod =
  | 'progressive-masking'
  | 'incremental-reveal'
  | 'active-recall'
  | 'flashcard'
  | 'recall-writing'
  | 'smart-masking';

export type MemorizationWorkspaceMode = 'mask' | 'reveal' | 'cards' | 'write';

export interface MemorizationMethodCoords {
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  translationId: string;
}

export type MemorizationMethodTarget =
  | { surface: 'session'; strategy: 'active-recall'; href: string }
  | { surface: 'workspace'; mode: MemorizationWorkspaceMode; href: string };

const METHODS: readonly MemorizationMethod[] = [
  'progressive-masking',
  'incremental-reveal',
  'active-recall',
  'flashcard',
  'recall-writing',
  'smart-masking',
];

const WORKSPACE_MODES: Record<
  Exclude<MemorizationMethod, 'active-recall'>,
  MemorizationWorkspaceMode
> = {
  'progressive-masking': 'mask',
  'incremental-reveal': 'reveal',
  flashcard: 'cards',
  'recall-writing': 'write',
  'smart-masking': 'mask',
};

export const MEMORIZATION_METHOD_LABEL_KEYS: Record<MemorizationMethod, string> = {
  'progressive-masking': 'memory.methodProgressive',
  'incremental-reveal': 'memory.methodIncremental',
  'active-recall': 'memory.methodRecall',
  flashcard: 'memory.methodCards',
  'recall-writing': 'memory.methodWriting',
  'smart-masking': 'memory.methodSmart',
};

export function isMemorizationMethod(
  value: string | null | undefined,
): value is MemorizationMethod {
  return typeof value === 'string' && (METHODS as readonly string[]).includes(value);
}

function verseSelection(coords: MemorizationMethodCoords): string {
  return coords.verseEnd > coords.verseStart
    ? `${coords.verseStart}-${coords.verseEnd}`
    : String(coords.verseStart);
}

export function memorizationMethodTarget(
  method: MemorizationMethod,
  coords: MemorizationMethodCoords,
): MemorizationMethodTarget {
  if (method === 'active-recall') {
    const params = new URLSearchParams({
      strategy: 'active-recall',
      bookId: coords.bookId,
      chapter: String(coords.chapter),
      verseStart: String(coords.verseStart),
      verseEnd: String(coords.verseEnd),
    });
    return {
      surface: 'session',
      strategy: 'active-recall',
      href: `/memorization/session?${params.toString()}`,
    };
  }

  const mode = WORKSPACE_MODES[method];
  const params = new URLSearchParams({
    bookId: coords.bookId,
    chapter: String(coords.chapter),
    verses: verseSelection(coords),
    translationId: coords.translationId,
    mode,
    method,
  });
  return {
    surface: 'workspace',
    mode,
    href: `/memorization/workspace?${params.toString()}`,
  };
}

/**
 * Old session links (`/memorization/session?strategy=…`) used to ignore the
 * strategy. Redirect known non-active methods to the workspace surface that
 * actually executes them. `active-recall`, unknown values and absent values
 * stay in the session.
 */
export function sessionStrategyRedirect(
  method: string | null | undefined,
  coords: MemorizationMethodCoords,
): string | null {
  if (!isMemorizationMethod(method) || method === 'active-recall') return null;
  const target = memorizationMethodTarget(method, coords);
  return target.surface === 'workspace' ? target.href : null;
}
