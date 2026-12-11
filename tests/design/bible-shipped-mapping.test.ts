import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIBLE_BOOKS } from '@/domains/bible/entities';
import { parseSplitIndex } from '@/domains/bible/split-index';
const root = 'public/data/bible/lsg';
const index = parseSplitIndex(JSON.parse(readFileSync(`${root}/index.json`, 'utf8')));
describe('cartographie complète LSG livrée', () => {
  it('annonce les bons chapitres de chacun des 66 livres', () => {
    expect(index.books).toHaveLength(66);
    for (const canonical of BIBLE_BOOKS) {
      const book = index.books.find((b) => b.id === canonical.id)!;
      expect(book, canonical.id).toBeTruthy();
      expect(book.chapterCount, book.id).toBe(canonical.chapterCount);
      expect(
        book.chapterVerseCounts.map((c) => c.number),
        book.id,
      ).toEqual(Array.from({ length: canonical.chapterCount }, (_, i) => i + 1));
      expect(
        readdirSync(`${root}/${book.id}`).filter((f) => /^\d+\.json$/.test(f)).length,
        book.id,
      ).toBe(book.chapterCount);
      for (const meta of book.chapterVerseCounts) {
        const chapter = JSON.parse(
          readFileSync(`${root}/${book.id}/${meta.number}.json`, 'utf8'),
        ) as { number: number; verses: { number: number; text: string }[] };
        expect(chapter.number, `${book.id}:${meta.number}`).toBe(meta.number);
        expect(chapter.verses.length, `${book.id}:${meta.number}`).toBe(meta.verses);
        expect(new Set(chapter.verses.map((v: { number: number }) => v.number)).size).toBe(
          meta.verses,
        );
      }
    }
    expect(index.books.reduce((n, b) => n + b.chapterCount, 0)).toBe(1189);
  });
});
