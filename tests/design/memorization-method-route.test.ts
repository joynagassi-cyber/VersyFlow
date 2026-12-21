import { describe, expect, it } from 'vitest';
import {
  isMemorizationMethod,
  MEMORIZATION_METHOD_LABEL_KEYS,
  memorizationMethodTarget,
  sessionStrategyRedirect,
} from '@/services/memorization-method-route';

const single = {
  bookId: 'JHN',
  chapter: 3,
  verseStart: 16,
  verseEnd: 16,
  translationId: 'lsg',
};
const range = { ...single, verseEnd: 17 };

describe('memorizationMethodTarget', () => {
  it.each([
    [
      'progressive-masking',
      '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=mask&method=progressive-masking',
    ],
    [
      'incremental-reveal',
      '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=reveal&method=incremental-reveal',
    ],
    [
      'flashcard',
      '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=cards&method=flashcard',
    ],
    [
      'recall-writing',
      '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=write&method=recall-writing',
    ],
    [
      'smart-masking',
      '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=mask&method=smart-masking',
    ],
  ] as const)('route %s vers l’atelier', (method, href) => {
    expect(memorizationMethodTarget(method, single)).toMatchObject({
      surface: 'workspace',
      href,
    });
  });

  it('route le rappel actif vers la session planifiée', () => {
    expect(memorizationMethodTarget('active-recall', single)).toEqual({
      surface: 'session',
      strategy: 'active-recall',
      href: '/memorization/session?strategy=active-recall&bookId=JHN&chapter=3&verseStart=16&verseEnd=16',
    });
  });

  it('conserve une plage de versets', () => {
    expect(memorizationMethodTarget('progressive-masking', range).href).toBe(
      '/memorization/workspace?bookId=JHN&chapter=3&verses=16-17&translationId=lsg&mode=mask&method=progressive-masking',
    );
    expect(memorizationMethodTarget('active-recall', range).href).toBe(
      '/memorization/session?strategy=active-recall&bookId=JHN&chapter=3&verseStart=16&verseEnd=17',
    );
  });

  it('reconnaît les six méthodes et rejette les autres', () => {
    for (const method of [
      'progressive-masking',
      'incremental-reveal',
      'active-recall',
      'flashcard',
      'recall-writing',
      'smart-masking',
    ]) {
      expect(isMemorizationMethod(method)).toBe(true);
    }
    expect(isMemorizationMethod('cloze-deletion')).toBe(false);
    expect(isMemorizationMethod(null)).toBe(false);
  });
});

describe('sessionStrategyRedirect', () => {
  it('redirige une ancienne session non active vers l’atelier', () => {
    expect(sessionStrategyRedirect('flashcard', single)).toBe(
      '/memorization/workspace?bookId=JHN&chapter=3&verses=16&translationId=lsg&mode=cards&method=flashcard',
    );
    expect(sessionStrategyRedirect('progressive-masking', range)).toBe(
      '/memorization/workspace?bookId=JHN&chapter=3&verses=16-17&translationId=lsg&mode=mask&method=progressive-masking',
    );
  });

  it('laisse le rappel actif et les méthodes inconnues dans la session', () => {
    expect(sessionStrategyRedirect('active-recall', single)).toBeNull();
    expect(sessionStrategyRedirect(null, single)).toBeNull();
    expect(sessionStrategyRedirect('cloze-deletion', single)).toBeNull();
  });
});

describe('MEMORIZATION_METHOD_LABEL_KEYS', () => {
  it('expose un libellé pour chaque méthode', () => {
    expect(Object.keys(MEMORIZATION_METHOD_LABEL_KEYS)).toHaveLength(6);
    expect(MEMORIZATION_METHOD_LABEL_KEYS['smart-masking']).toBe('memory.methodSmart');
    expect(MEMORIZATION_METHOD_LABEL_KEYS['recall-writing']).toBe('memory.methodWriting');
  });
});
