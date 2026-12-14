import { z } from 'zod';

export const COLLECTIONS_STORAGE_KEY = 'versyflow:collections';
export const COLLECTIONS_UPDATED_EVENT = 'versyflow:collections-updated';

/** Collection data shared by the full collections screen and settings summary. */
export const CollectionSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    verses: z.array(z.string()),
    description: z.string().default(''),
    verseCount: z.number().default(0),
    lastUpdated: z.string().default(''),
    color: z.string().default('var(--color-primary)'),
    icon: z.enum(['heart', 'musicalNotes', 'book', 'bulb']).default('book'),
  })
  .passthrough();

export type Collection = z.infer<typeof CollectionSchema>;

/** Invalid JSON or schema is an error, not an empty collection list. */
export function parseCollections(raw: string | null): Collection[] {
  return z.array(CollectionSchema).parse(raw ? JSON.parse(raw) : []);
}

export function readCollections(): Collection[] {
  return parseCollections(localStorage.getItem(COLLECTIONS_STORAGE_KEY));
}

export function writeCollections(collections: Collection[]): void {
  localStorage.setItem(COLLECTIONS_STORAGE_KEY, JSON.stringify(collections));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(COLLECTIONS_UPDATED_EVENT));
  }
}
