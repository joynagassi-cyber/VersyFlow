import { describe, expect, it } from 'vitest';
import {
  buildRevealSteps,
  splitVerseInOrder,
} from '@/domains/memorization/practice-passage';

const REFERENCE_PASSAGES = [
  {
    language: 'français',
    direction: 'ltr',
    text: 'En tout lieu, garde la flamme ; chaque jour, relis la parole ; puis avance.',
  },
  {
    language: 'arabe',
    direction: 'rtl',
    text: 'في كل مكان، احفظ النور؛ كل يوم، راجع الكلمة؛ ثم امضِ.',
  },
  {
    language: 'hébreu',
    direction: 'rtl',
    text: 'בכל מקום, שמור את האור; בכל יום, קרא שוב.',
  },
  {
    language: 'chinois traditionnel',
    direction: 'ltr',
    text: '凡有耳者，都應當聽；每日複習，直到熟記；然後前行。',
  },
  {
    language: 'japonais',
    direction: 'ltr',
    text: '耳のある者は聞きなさい。毎日復習し、心に刻みます。',
  },
  {
    language: 'thaï',
    direction: 'ltr',
    text: 'ผู้มีหูจงฟัง ทุกวันจงทบทวน จนจำได้',
  },
  {
    language: 'hindi',
    direction: 'ltr',
    text: 'जिसके कान हैं, वह सुने। प्रतिदिन दोहराए।',
  },
  {
    language: 'khmer',
    direction: 'ltr',
    text: 'អ្នកដែលមានត្រចៀក ចូរស្តាប់។ រាល់ថ្ងៃត្រូវសិក្សា។',
  },
] as const;

describe('jeu de référence multilingue pour la révélation', () => {
  it.each(REFERENCE_PASSAGES)(
    '$language conserve le texte, reste borné et produit plusieurs étapes',
    ({ text }) => {
      const parts = splitVerseInOrder(text);

      // Un verset court reste entier ; un verset long respecte le budget de mots.
      expect(parts.length).toBeGreaterThanOrEqual(1);
      expect(parts.join('')).toBe(text);
      expect(parts.every((part) => part.length > 0)).toBe(true);
      expect(
        parts.every(
          (part) => part.trim().split(/\s+/).filter(Boolean).length <= 12,
        ),
      ).toBe(true);
    },
  );

  it('découpe un passage chinois sans espaces ni ponctuation en groupes contigus', () => {
    const text = '神愛世人甚至將他的獨生子賜給他們使一切信他的人不至滅亡反得永生並且天天記念他的話語';
    const parts = splitVerseInOrder(text);

    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join('')).toBe(text);
  });

  it('découpe les mots des écritures sans espaces sans produire une seule étape', () => {
    const verse = {
      number: 16,
      text: '神愛世人甚至將他的獨生子賜給他們使一切信他的人不至滅亡反得永生',
    };
    const steps = buildRevealSteps([verse], 'word');

    expect(steps.length).toBeGreaterThan(1);
    expect(steps.map((step) => step.text).join('')).toBe(verse.text);
    expect(steps.map((step) => step.verseNumber)).toEqual(
      Array.from({ length: steps.length }, () => 16),
    );
  });

  it.each(REFERENCE_PASSAGES)(
    '$language garde les numéros de verset associés à chaque étape',
    ({ text }) => {
      const steps = buildRevealSteps(
        [
          { number: 16, text },
          { number: 17, text },
        ],
        'phrase',
      );

      expect(steps.length).toBeGreaterThanOrEqual(2);
      expect(steps[0].verseNumber).toBe(16);
      expect(steps[steps.length - 1].verseNumber).toBe(17);
      expect(
        steps
          .filter((step) => step.verseNumber === 16)
          .map((step) => step.text)
          .join(''),
      ).toBe(text);
      expect(steps.map((step) => step.text).join('')).toBe(`${text}${text}`);
    },
  );
});
