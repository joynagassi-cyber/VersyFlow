import { describe, expect, it } from 'vitest';
import i18next from 'i18next';
import { initI18next } from '@/i18n/i18next-init';

describe('libellés réellement chargés — pas seulement présents dans les fichiers de langue', () => {
  it('charge le contexte du lecteur et les textes de préparation', async () => {
    await initI18next();
    await i18next.changeLanguage('fr');
    expect(
      i18next.t('reader.loadingPassage', { book: 'Genèse', chapter: 3 }),
    ).toBe('Ouverture de Genèse, chapitre 3…');
    expect(i18next.t('session.verseOf', { current: 1, total: 3 })).toBe(
      'Verset 1 sur 3',
    );
    expect(i18next.t('journey.showText')).toBe('Afficher le texte');
    expect(i18next.t('tree.myTags')).not.toBe('tree.myTags');
    expect(i18next.t('setup.welcomeTitle')).toBe('Lire. Garder. Revenir.');
    expect(i18next.t('editorial.resumeReview')).not.toBe(
      'editorial.resumeReview',
    );
    expect(i18next.t('practice.sessionEnd')).not.toBe('practice.sessionEnd');
    expect(i18next.t('practicePolish.revealLevel')).toBe(
      'Niveau de révélation',
    );
    expect(i18next.t('practicePolish.level_verse')).toBe('Verset entier');
    expect(i18next.t('tree.versesCount', { count: 3 })).toBe('3 versets');
    await i18next.changeLanguage('de');
    expect(i18next.t('reader.openingApp')).toBe('Ihr Bereich wird geöffnet…');
  });
});
