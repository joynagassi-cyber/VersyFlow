import { describe, expect, it } from 'vitest';
import { welcomeCopy } from '@/components/onboarding/welcome-copy';
import { fr } from '@/i18n/locales/fr';
import { en } from '@/i18n/locales/en';

describe('copie du récit d’accueil', () => {
  it('sert le français aux interfaces francophones', () => {
    const wc = welcomeCopy('fr');
    expect(wc('welcomeStory.axisMemory')).toBe(fr.welcomeStory.axisMemory);
    expect(wc('welcomeStory.demo.memorize')).toBe(fr.welcomeStory.demo.memorize);
  });

  it('sert l’anglais dans une interface anglophone', () => {
    const wc = welcomeCopy('en');
    expect(wc('welcomeStory.axisMemory')).toBe(en.welcomeStory.axisMemory);
    expect(wc('welcomeStory.demo.memorize')).toBe(en.welcomeStory.demo.memorize);
  });

  it('ne laisse jamais du français dans une interface non traduite', () => {
    for (const language of ['ar', 'hi', 'sw', 'yo', 'zh-Hant']) {
      const wc = welcomeCopy(language);
      expect(wc('welcomeStory.whyTitle'), language).toBe(en.welcomeStory.whyTitle);
      expect(wc('welcomeStory.whyTitle'), language).not.toBe(
        fr.welcomeStory.whyTitle,
      );
    }
  });

  it('résout les clés imbriquées et rend une chaîne vide si la clé manque', () => {
    expect(welcomeCopy('fr')('welcomeStory.demo.verse5')).toBe(
      fr.welcomeStory.demo.verse5,
    );
    expect(welcomeCopy('fr')('welcomeStory.introuvable')).toBe('');
  });

  it('couvre les titres des quatre modes de la démonstration en fr et en', () => {
    for (const [language, catalog] of [
      ['fr', fr],
      ['en', en],
    ] as const) {
      const wc = welcomeCopy(language);
      for (const stage of [
        'demoTitle',
        'revealTitle',
        'maskTitle',
        'writeTitle',
      ]) {
        expect(wc(`welcomeStory.${stage}`), `${language} ${stage}`).toBe(
          (catalog.welcomeStory as unknown as Record<string, string>)[stage],
        );
      }
    }
  });
});
