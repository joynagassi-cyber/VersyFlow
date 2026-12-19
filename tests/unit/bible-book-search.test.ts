import { describe, expect, it } from 'vitest';
import { filterBibleBooks, normalizeBookSearch } from '@/domains/bible/book-search';

const books = [
  { id: 'gen', displayName: 'Genèse' },
  { id: 'mat', displayName: 'Matthieu' },
  { id: 'mar', displayName: 'Marc' },
  { id: 'joh', displayName: 'Jean' },
  { id: '1joh', displayName: '1 Jean' },
];

const ids = (query: string) => filterBibleBooks(books, query).map((book) => book.id);

describe('filterBibleBooks', () => {
  it('trouve par nom, abréviation et code USFM', () => {
    expect(ids('Gn')).toEqual(['gen']);
    expect(ids('Mt')).toEqual(['mat']);
    expect(ids('Jn')).toEqual(['joh']);
    expect(ids('JHN')).toEqual(['joh']);
    expect(ids('MRK')).toEqual(['mar']);
    expect(ids('JOH')).toEqual(['joh']);
  });

  it('ignore les accents et la casse', () => {
    expect(ids('genese')).toEqual(['gen']);
    expect(ids('GENÈSE')).toEqual(['gen']);
  });

  it('trouve les épîtres par leur nom', () => {
    expect(ids('Jean')).toEqual(['joh', '1joh']);
    expect(ids('1 Jean')).toEqual(['1joh']);
  });

  it('renvoie tous les livres pour une requête vide', () => {
    expect(filterBibleBooks(books, '   ')).toHaveLength(books.length);
  });

  it('renvoie une liste vide pour une requête inconnue', () => {
    expect(ids('xyz')).toEqual([]);
  });

  it('normalise les diacritiques', () => {
    expect(normalizeBookSearch('Genèse')).toBe('genese');
  });
});
