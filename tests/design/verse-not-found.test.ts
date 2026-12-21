import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('verset introuvable', () => {
  it('annonce le verset manquant dans une région de statut', () => {
    const source = readFileSync('src/components/bible/ContinuousBibleReader.tsx', 'utf8');
    expect(source).toContain('initialVerseMissing');
    expect(source).toMatch(/role="status"[\s\S]{0,180}errors\.verseNotFound/);
    expect(source).toMatch(/aria-live="polite"[\s\S]{0,180}errors\.verseNotFound/);
  });
});
