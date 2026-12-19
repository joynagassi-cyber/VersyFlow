import { BOOK_ALIASES } from './entities';
import { USFM_TO_VFLOW } from './canon-maps';

export interface SearchableBook {
  id: string;
  displayName: string;
}

const USFM_BY_VFLOW: ReadonlyMap<string, string> = new Map(
  Object.entries(USFM_TO_VFLOW).map(([usfm, id]) => [id, usfm]),
);

const DIACRITICS = /[\u0300-\u036f]/g;

export function normalizeBookSearch(value: string): string {
  return value.normalize('NFD').replace(DIACRITICS, '').toLowerCase().trim();
}

export function filterBibleBooks<T extends SearchableBook>(
  books: readonly T[],
  query: string,
): T[] {
  const normalizedQuery = normalizeBookSearch(query);
  if (!normalizedQuery) return [...books];
  return books.filter((book) => {
    const displayName = normalizeBookSearch(book.displayName);
    const id = normalizeBookSearch(book.id);
    const usfm = normalizeBookSearch(USFM_BY_VFLOW.get(book.id) ?? '');
    const aliases = (BOOK_ALIASES[book.id] ?? []).map(normalizeBookSearch);
    return (
      displayName.includes(normalizedQuery) ||
      id === normalizedQuery ||
      usfm === normalizedQuery ||
      aliases.includes(normalizedQuery)
    );
  });
}
