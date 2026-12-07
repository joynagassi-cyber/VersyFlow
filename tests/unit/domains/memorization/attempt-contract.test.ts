import { describe, expect, it } from 'vitest';
import {
  activityFamily,
  type AttemptEvidenceV1,
} from '@/domains/memorization/attempt-contract';
import type { LearningModality } from '@/domains/fsrs';

describe('Attempt contract — familles d’activité', () => {
  const expected: Array<[LearningModality, AttemptEvidenceV1['family']]> = [
    ['discover', 'anchor'],
    ['cloze', 'reconstruct'],
    ['flashcard', 'recall'],
    ['reference-recall', 'recall'],
    ['review', 'recall'],
    ['write', 'verify'],
  ];

  it.each(expected)("'%s' → famille '%s'", (modality, family) => {
    expect(activityFamily(modality)).toBe(family);
  });

  it('une modality absente ou inconnue ne produit aucune famille', () => {
    expect(activityFamily(undefined)).toBeNull();
  });
});
