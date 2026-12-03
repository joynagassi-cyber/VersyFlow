/**
 * Catalogue de collections thématiques VersyFlow — contrat de curation.
 *
 * Pourquoi ce test existe :
 *   - Les collections sont proposées à l'apprentissage ; une référence erronée
 *     ou un verset hors corpus enverrait l'utilisateur dans un cul-de-sac.
 *   - « Fondamental » ne signifie jamais « verset utile contre verset inutile » :
 *     le catalogue doit continuer à dire que toute Écriture est inspirée.
 *
 * Ce que ce test vérifie :
 *   - schéma minimal (ids, titres, priorités 1–4, icônes autorisées par l'app) ;
 *   - identifiants et ordres uniques ;
 *   - chaque référence parse via `parseReference` et chaque verset cité existe
 *     réellement dans le corpus LSG embarqué (y compris les bornes de plages) ;
 *   - aucune référence dupliquée au sein d'une collection ;
 *   - le principe de curation est présent et explicite.
 */

import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseReference } from '@/domains/bible';

const ROOT = process.cwd();
const CATALOG = resolve(ROOT, 'data/collections/themed-collections.json');
const LSG = resolve(ROOT, 'data/bible/lsg.json');

interface RawBook {
  id: string;
  chapters: Array<{ number: number; verses: Array<{ number: number }> }>;
}
interface RawDataset {
  books: RawBook[];
}

interface CatalogCollection {
  id: string;
  title: string;
  description: string;
  icon: string;
  priority: number;
  order: number;
  estimatedWeeks: number;
  learningOutcome: string;
  sourceNote: string;
  verses: string[];
}
interface Catalog {
  version: number;
  id: string;
  locale: string;
  translationId: string;
  principle: string;
  priorityLevels: Record<string, string>;
  collections: CatalogCollection[];
  sources: Array<{ label: string; url: string; use: string }>;
  verification: { test: string };
}

const catalog = JSON.parse(readFileSync(CATALOG, 'utf8')) as Catalog;
const dataset = JSON.parse(readFileSync(LSG, 'utf8')) as RawDataset;

const verseExists = (() => {
  const byBook = new Map<string, Map<number, Set<number>>>();
  for (const book of dataset.books) {
    const chapters = new Map<number, Set<number>>();
    for (const chapter of book.chapters) {
      chapters.set(chapter.number, new Set(chapter.verses.map(v => v.number)));
    }
    byBook.set(book.id, chapters);
  }
  return (bookId: string, chapter: number, verse: number): boolean =>
    byBook.get(bookId)?.get(chapter)?.has(verse) ?? false;
})();

const ALLOWED_ICONS = new Set(['heart', 'musicalNotes', 'book', 'bulb']);

describe('catalogue de collections thématiques — intégrité', () => {
  it('annonce explicitement que tout verset est utile', () => {
    expect(catalog.principle).toMatch(/inspir/i);
    expect(catalog.principle).toMatch(/aucun verset n'est inutile/i);
  });

  it('a des identifiants de collections uniques', () => {
    const ids = catalog.collections.map(c => c.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('a des ordres uniques et des priorités déclarées dans les niveaux 1–4', () => {
    const orders = catalog.collections.map(c => c.order);
    expect(new Set(orders).size).toBe(orders.length);
    for (const collection of catalog.collections) {
      expect(Object.keys(catalog.priorityLevels)).toContain(String(collection.priority));
      expect(collection.priority).toBeGreaterThanOrEqual(1);
      expect(collection.priority).toBeLessThanOrEqual(4);
    }
  });

  it('n’autorise que les icônes que l’écran Collections sait afficher', () => {
    for (const collection of catalog.collections) {
      expect(ALLOWED_ICONS.has(collection.icon)).toBe(true);
    }
  });

  it('chaque collection a un titre, un descriptif pédagogique, un outcome et une note de source', () => {
    for (const collection of catalog.collections) {
      expect(collection.title.trim().length, collection.id).toBeGreaterThan(0);
      expect(collection.description.trim().length, collection.id).toBeGreaterThan(20);
      expect(collection.learningOutcome.trim().length, collection.id).toBeGreaterThan(20);
      expect(collection.sourceNote.trim().length, collection.id).toBeGreaterThan(20);
      expect(collection.verses.length, collection.id).toBeGreaterThanOrEqual(5);
      expect(Number.isInteger(collection.estimatedWeeks), collection.id).toBe(true);
      expect(collection.estimatedWeeks, collection.id).toBeGreaterThan(0);
    }
  });

  it('aucune collection ne duplique une référence en son sein', () => {
    for (const collection of catalog.collections) {
      expect(new Set(collection.verses).size, collection.id).toBe(collection.verses.length);
    }
  });

  it('chaque référence citée est parseable par l’app', () => {
    for (const collection of catalog.collections) {
      for (const reference of collection.verses) {
        expect(parseReference(reference), `${collection.id} → ${reference}`).not.toBeNull();
      }
    }
  });

  it('chaque verset cité existe dans le corpus LSG embarqué, bornes de plages incluses', () => {
    for (const collection of catalog.collections) {
      for (const reference of collection.verses) {
        const parsed = parseReference(reference);
        expect(parsed, `${collection.id} → ${reference}`).not.toBeNull();
        const start = parsed!.verse ?? 1;
        const end = parsed!.verseEnd ?? start;
        for (let verse = start; verse <= end; verse += 1) {
          expect(
            verseExists(parsed!.bookId, parsed!.chapter, verse),
            `${collection.id} → ${reference} (verset ${verse})`,
          ).toBe(true);
        }
      }
    }
  });

  it('déclare ses sources et le test qui fait respecter leur vérification', () => {
    expect(catalog.sources.length).toBeGreaterThan(0);
    for (const source of catalog.sources) {
      expect(source.url.startsWith('https://'), source.label).toBe(true);
    }
    expect(catalog.verification.test).toBe('tests/unit/data/themed-collections.test.ts');
  });
});
