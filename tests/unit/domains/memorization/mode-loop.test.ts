import { describe, expect, it } from 'vitest';
import {
  MODE_LOOP_ORDER,
  RECOMMENDATION_THRESHOLDS,
  nextModeInLoop,
  recommendedNextMode,
} from '@/domains/memorization/mode-loop';

describe('Boucle mode complémentaire — chaîne de recommandation', () => {
  it('l’ordre de la boucle est l’échelle pédagogique complète', () => {
    expect(MODE_LOOP_ORDER).toEqual([
      'reveal',
      'mask',
      'cards',
      'reference',
      'write',
    ]);
  });

  it('chaîne complète réussie : Révéler → Masquer → Cartes → Référence → Écrire', () => {
    expect(recommendedNextMode('reveal', 1)).toBe('mask');
    expect(recommendedNextMode('mask', 0.8)).toBe('cards');
    expect(recommendedNextMode('cards', 0.9)).toBe('reference');
    expect(recommendedNextMode('reference', 0.85)).toBe('write');
  });

  it('Écrire ne recommande rien : la vérification renvoie vers l’espacement FSRS', () => {
    expect(recommendedNextMode('write', 1)).toBeNull();
    expect(RECOMMENDATION_THRESHOLDS.write).toBeNull();
  });

  it('un score insuffisant maintient l’apprenant dans le mode', () => {
    expect(recommendedNextMode('reveal', 0.89)).toBeNull();
    expect(recommendedNextMode('mask', 0.79)).toBeNull();
    expect(recommendedNextMode('cards', 0.5)).toBeNull();
    expect(recommendedNextMode('reference', 0.84)).toBeNull();
    expect(recommendedNextMode('reveal', null)).toBeNull();
  });

  it('les seuils sont exactement atteints à la frontière', () => {
    expect(recommendedNextMode('reveal', 0.9)).toBe('mask');
    expect(recommendedNextMode('mask', 0.8)).toBe('cards');
    expect(recommendedNextMode('cards', 0.9)).toBe('reference');
    expect(recommendedNextMode('reference', 0.85)).toBe('write');
  });

  it('nextModeInLoop avance sans jamais reculer et reste borné aux deux bouts', () => {
    expect(nextModeInLoop('reveal')).toBe('mask');
    expect(nextModeInLoop('mask')).toBe('cards');
    expect(nextModeInLoop('cards')).toBe('reference');
    expect(nextModeInLoop('reference')).toBe('write');
    expect(nextModeInLoop('write')).toBe('write');
  });
});
