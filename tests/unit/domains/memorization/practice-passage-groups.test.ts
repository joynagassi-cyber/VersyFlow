import { describe, expect, it } from 'vitest';
import {
  GROUP_MAX_WORDS,
  splitVerseInOrder,
} from '@/domains/memorization/practice-passage';

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const groups = (text: string) => splitVerseInOrder(text);

describe('sectionnement de la révélation par phrase', () => {
  it('un verset court reste un seul groupe', () => {
    const text = 'Jésus pleura.';
    expect(groups(text)).toEqual([text]);
  });

  it('coupe à chaque fin de phrase (point, point d’interrogation, exclamation)', () => {
    const text =
      'Dieu créa les cieux. La terre était informe ! Qui donc est-il ? Il est le Seigneur.';
    const parts = groups(text);
    expect(parts.map((part) => part.trim())).toEqual([
      'Dieu créa les cieux.',
      'La terre était informe !',
      'Qui donc est-il ?',
      'Il est le Seigneur.',
    ]);
    expect(parts.join('')).toBe(text);
  });

  it('une phrase longue se coupe aux virgules, pas au hasard', () => {
    const text =
      'Car les armes de notre guerre ne sont pas charnelles, mais elles sont puissantes devant Dieu, pour renverser les forteresses, et pour amener toute pensée captive à l’obéissance de Christ.';
    const parts = groups(text);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join('')).toBe(text);
    expect(parts.every((part) => words(part) <= GROUP_MAX_WORDS)).toBe(true);
    // Chaque groupe (sauf le dernier) se termine à une frontière de proposition.
    for (const part of parts.slice(0, -1)) {
      expect(part.trimEnd()).toMatch(/[,;:]$/);
    }
  });

  it('une phrase sans ponctuation est découpée par budget de mots, équilibré', () => {
    const text =
      'Au commencement était la Parole et la Parole était avec Dieu et la Parole était Dieu elle était au commencement avec Dieu toutes choses ont été faites par elle';
    const parts = groups(text);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join('')).toBe(text);
    expect(parts.every((part) => words(part) <= GROUP_MAX_WORDS)).toBe(true);
    const sizes = parts.map(words);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  it('respecte un budget personnalisé', () => {
    const text =
      'un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize';
    const parts = splitVerseInOrder(text, 6);
    expect(parts.join('')).toBe(text);
    expect(parts.every((part) => words(part) <= 6)).toBe(true);
    expect(parts.map((part) => part.trim())).toEqual([
      'un deux trois quatre cinq six',
      'sept huit neuf dix onze douze',
      'treize quatorze quinze seize',
    ]);
  });

  it('conserve exactement les espaces, retours et caractères spéciaux', () => {
    const text =
      '  Premier point.   Deuxième phrase, avec  une virgule ; puis la fin.  ';
    expect(groups(text).join('')).toBe(text);
  });

  it('ne coupe pas un nombre décimal ni une abréviation chiffrée', () => {
    const text = 'La valeur 3.14 est constante. Elle reste stable.';
    const parts = groups(text);
    expect(parts[0]).toContain('3.14');
    expect(parts.join('')).toBe(text);
  });

  it('gère les écritures sans espaces et leur ponctuation', () => {
    const text = '神愛世人。甚至將他的獨生子賜給他們。使一切信他的人不至滅亡。';
    const parts = groups(text);
    expect(parts.map((part) => part.trim())).toEqual([
      '神愛世人。',
      '甚至將他的獨生子賜給他們。',
      '使一切信他的人不至滅亡。',
    ]);
    expect(parts.join('')).toBe(text);
  });

  it('découpe aussi une écriture sans espaces ni ponctuation', () => {
    const text =
      '神愛世人甚至將他的獨生子賜給他們使一切信他的人不至滅亡反得永生並且天天記念他的話語';
    const parts = groups(text);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join('')).toBe(text);
  });
});
