/**
 * Structure éditoriale du lecteur.
 *
 * Les fichiers de chapitre ne contiennent que les versets : ni titres de
 * section, ni référence de parallèle. Cette table porte la structure que le
 * texte seul ne peut pas deviner. Elle est volontairement limitée aux passages
 * dont la structure a été vérifiée ; tout le reste garde le flux simple.
 */

export interface ReaderSection {
  startVerse: number;
  endVerse: number;
  title?: string;
  /** Références de parallèles affichées sous le titre, telles qu'éditées. */
  reference?: string;
  /** Versets qui ouvrent un nouveau paragraphe dans cette section. */
  paragraphStarts?: number[];
}

const READER_SECTIONS: Record<string, ReaderSection[]> = {
  'lsg:mar:7': [
    {
      startVerse: 1,
      endVerse: 13,
      title: 'Les pharisiens et la tradition',
      reference: 'V. 1-13: cf. (Mt 15:1-9.) Lu 11:37-41.',
      paragraphStarts: [1],
    },
    {
      startVerse: 14,
      endVerse: 23,
      title: 'Ce qui souille l’homme',
      reference: 'V. 14-23: cf. Mt 15:10-20.',
      paragraphStarts: [14, 15, 17],
    },
    {
      startVerse: 24,
      endVerse: 30,
      title: 'La foi de la femme païenne',
      reference: 'V. 24-30: cf. Mt 15:21-28.',
      paragraphStarts: [24],
    },
    {
      startVerse: 31,
      endVerse: 37,
      title: 'L’homme sourd et muet',
      reference: 'V. 31-37: cf. Mt 15:29-31.',
      paragraphStarts: [31],
    },
  ],
};

/** Sections connues d'un chapitre, ou un seul bloc sans titre. */
export function readerSectionsFor(
  bookId: string,
  chapter: number,
  verseNumbers: number[],
  translationId = 'lsg',
): ReaderSection[] {
  const first = verseNumbers[0] ?? 1;
  const last = verseNumbers[verseNumbers.length - 1] ?? first;
  const configured = READER_SECTIONS[`${translationId}:${bookId}:${chapter}`];
  if (!configured?.length) {
    return [{ startVerse: first, endVerse: last, paragraphStarts: [first] }];
  }

  const sections: ReaderSection[] = [];
  for (const section of configured) {
    const hasVerse = verseNumbers.some(
      (number) => number >= section.startVerse && number <= section.endVerse,
    );
    if (hasVerse) sections.push(section);
  }

  if (sections.length === 0) {
    return [{ startVerse: first, endVerse: last, paragraphStarts: [first] }];
  }

  const covered = new Set<number>();
  for (const section of sections) {
    for (let number = section.startVerse; number <= section.endVerse; number += 1) {
      covered.add(number);
    }
  }
  const unassigned = verseNumbers.filter((number) => !covered.has(number));
  if (unassigned.length > 0) {
    sections.push({
      startVerse: unassigned[0],
      endVerse: unassigned[unassigned.length - 1],
      paragraphStarts: [unassigned[0]],
    });
  }
  return sections;
}
