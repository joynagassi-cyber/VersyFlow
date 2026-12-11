import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildRevealSteps,
  parsePracticeSelection,
  splitVerseInOrder,
} from '@/domains/memorization/practice-passage';
import { ModeReveal } from '@/components/memorization/ModeReveal';
import { ModeCards } from '@/components/memorization/ModeCards';
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
afterEach(cleanup);
const chapter = JSON.parse(readFileSync('public/data/bible/lsg/gen/3.json', 'utf8')) as {
  verses: { number: number; text: string }[];
};
const passage = chapter.verses.filter((verse) => verse.number >= 15 && verse.number <= 17);
function revealAll() {
  for (let index = 0; index < 100; index++) {
    const next = screen.queryByRole('button', { name: 'workspace.revealNext' });
    if (!next) return;
    fireEvent.click(next);
  }
  throw new Error('Reveal did not finish');
}
describe('texte original et limites réelles des versets', () => {
  it('ne réordonne pas Genèse 3:15 (régression signalée par capture)', () => {
    expect(splitVerseInOrder(passage[0].text).join('')).toBe(passage[0].text);
    expect(
      buildRevealSteps(passage)
        .map((step) => step.text)
        .join(''),
    ).toBe(passage.map((verse) => verse.text).join(''));
  });
  it('préserve exactement tous les versets de la Bible LSG livrée', () => {
    const index = JSON.parse(readFileSync('public/data/bible/lsg/index.json', 'utf8')) as {
      books: { id: string; chapterVerseCounts: { number: number }[] }[];
    };
    let count = 0;
    for (const book of index.books)
      for (const meta of book.chapterVerseCounts) {
        const data = JSON.parse(
          readFileSync(`public/data/bible/lsg/${book.id}/${meta.number}.json`, 'utf8'),
        ) as { verses: { number: number; text: string }[] };
        for (const verse of data.verses) {
          expect(
            splitVerseInOrder(verse.text).join(''),
            `${book.id}:${meta.number}:${verse.number}`,
          ).toBe(verse.text);
          count++;
        }
      }
    expect(count).toBeGreaterThan(30000);
  });
  it('affiche un passage de trois versets dans l’ordre exact avec les bons numéros', () => {
    const { container } = render(
      <ModeReveal text="ignored" verses={passage} referenceLabel="Genèse 3:15-17" />,
    );
    expect(container.querySelector('[data-revealed-text]')).toBeNull();
    revealAll();
    expect(
      [...container.querySelectorAll('[data-practice-verse]')].map((node) =>
        Number(node.getAttribute('data-practice-verse')),
      ),
    ).toEqual([15, 16, 17]);
    for (const verse of passage) {
      const section = container.querySelector(`[data-practice-verse="${verse.number}"]`)!;
      expect(
        [...section.querySelectorAll('[data-revealed-text]')]
          .map((node) => node.textContent)
          .join(''),
      ).toBe(verse.text);
    }
    fireEvent.click(screen.getByRole('button', { name: 'rehearsal.hideLast' }));
    expect(screen.getByRole('button', { name: 'workspace.revealNext' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'rehearsal.restart' }));
    expect(container.querySelector('[data-revealed-text]')).toBeNull();
  });
  it('remet la révélation à zéro quand le passage change', () => {
    const { container, rerender } = render(
      <ModeReveal text="" verses={[passage[0]]} referenceLabel="Genèse 3:15" />,
    );
    revealAll();
    rerender(<ModeReveal text="" verses={[passage[1]]} referenceLabel="Genèse 3:16" />);
    expect(container.querySelector('[data-revealed-text]')).toBeNull();
  });
  it('accepte des plages et sélections disjointes sans inventer les versets intermédiaires', () => {
    expect(parsePracticeSelection('15-17')).toEqual([15, 16, 17]);
    expect(parsePracticeSelection('17,15,17')).toEqual([15, 17]);
    expect(parsePracticeSelection('15.17')).toEqual([15, 17]);
    for (const raw of ['17-15', '0', '-1', '1-999999', 'abc', '15-'])
      expect(parsePracticeSelection(raw)).toBeNull();
  });
  it('les cartes ne réutilisent pas le texte d’un ancien passage et gardent un seul bouton de bascule', () => {
    render(
      <ModeCards
        text={passage[1].text}
        referenceLabel="Genèse 3:16"
        record={{ verseTexts: ['Wrong previous passage'] } as never}
        onRate={vi.fn()}
      />,
    );
    expect(screen.getByText(passage[1].text).closest('[aria-hidden]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'workspace.flip' }));
    expect(screen.getByText(passage[1].text)).toBeTruthy();
    expect(screen.queryByText('Wrong previous passage')).toBeNull();
    const hide = screen.getByRole('button', { name: 'workspace.flipBack' });
    hide.focus();
    fireEvent.click(hide);
    expect(screen.getByText(passage[1].text).closest('[aria-hidden]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(screen.getByRole('button', { name: 'workspace.flip' })).toBe(document.activeElement);
  });
});
