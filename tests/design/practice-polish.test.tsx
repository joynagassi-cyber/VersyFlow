import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildRevealSteps } from '@/domains/memorization/practice-passage';
import { ModeReveal } from '@/components/memorization/ModeReveal';
import { RecallFlipCard } from '@/components/memorization/RecallFlipCard';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
afterEach(cleanup);
const verses = [
  { number: 15, text: 'Au commencement, Dieu créa. ' },
  { number: 17, text: 'La terre était informe.' },
];
describe('révélation et carte physique', () => {
  it.each(['word', 'phrase', 'verse'] as const)(
    '%s conserve les caractères et les vrais numéros',
    (level) => {
      const steps = buildRevealSteps(verses, level);
      for (const verse of verses)
        expect(
          steps
            .filter((step) => step.verseNumber === verse.number)
            .map((step) => step.text)
            .join(''),
        ).toBe(verse.text);
      expect(new Set(steps.map((step) => step.verseNumber))).toEqual(
        new Set([15, 17]),
      );
      if (level === 'verse') expect(steps).toHaveLength(2);
      if (level === 'word') expect(steps[0].text).toBe('Au ');
    },
  );
  it('changer de niveau remet la progression et la recommandation à zéro', () => {
    const recommend = vi.fn();
    const { container } = render(
      <ModeReveal
        text=""
        verses={verses}
        referenceLabel="Passage"
        onRecommendNext={recommend}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'workspace.revealNext' }),
    );
    expect(container.querySelector('[data-revealed-text]')).not.toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'practicePolish.level_verse' }),
    );
    expect(container.querySelector('[data-revealed-text]')).toBeNull();
    expect(recommend).toHaveBeenLastCalledWith(0);
    fireEvent.click(
      screen.getByRole('button', { name: 'workspace.revealNext' }),
    );
    expect(container.querySelector('[data-revealed-text]')?.textContent).toBe(
      verses[0].text,
    );
  });
  it('garde deux faces et ne présente aux lecteurs d’écran que la face active', () => {
    const { container, rerender } = render(
      <RecallFlipCard
        flipped={false}
        text="Texte secret"
        reference="Genèse 3:15"
        answerId="answer"
      />,
    );
    expect(container.querySelectorAll('.recall-card-face')).toHaveLength(2);
    expect(screen.queryByRole('blockquote')).toBeNull();
    rerender(
      <RecallFlipCard
        flipped
        text="Texte secret"
        reference="Genèse 3:15"
        answerId="answer"
      />,
    );
    expect(screen.getByRole('blockquote')).toHaveTextContent('Texte secret');
    expect(screen.queryByRole('heading', { name: 'Genèse 3:15' })).toBeNull();
    const css = readFileSync('src/styles/globals.css', 'utf8');
    expect(css).toContain('perspective: 1200px');
    expect(css).toContain('transform-style: preserve-3d');
    expect(css).toContain('transform: rotateY(180deg)');
    expect(css).toMatch(
      /prefers-reduced-motion: reduce[^}]*\.recall-card-rotor/,
    );
  });
});
