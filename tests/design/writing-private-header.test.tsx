import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  useSearchParams: () => [
    new URLSearchParams('bookId=gen&chapter=3&verses=15,17&translationId=lsg'),
  ],
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/components/layout/FullScreenPage', () => ({
  FullScreenPage: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock('@/components/memorization/TranslationMenu', () => ({
  TranslationMenu: () => <span>LSG</span>,
}));
vi.mock('@/hooks/useMemorizationWorkspace', () => ({
  parseWorkspaceReference: vi.fn(),
  useMemorizationWorkspace: () => ({
    status: 'ready',
    passageReference: 'Genèse 3:15.17',
    referenceLabel: 'Genèse 3:15',
    verseText: 'Texte exact',
    verses: [
      { number: 15, text: 'Texte exact' },
      { number: 17, text: 'Autre texte' },
    ],
    activeVerseIndex: 0,
    selectVerse: vi.fn(),
    record: null,
    nextReviewAt: null,
    rate: vi.fn(),
    retry: vi.fn(),
  }),
}));
import Workspace from '../../app/memorization/workspace';
afterEach(cleanup);
describe('écriture de mémoire sans réponse offerte dans l’interface', () => {
  it('ouvre Référence avec 4 et Écrire avec 5, sauf dans un champ texte', () => {
    render(<Workspace />);
    fireEvent.keyDown(window, { key: '4' });
    expect(screen.getByRole('button', { name: 'Référence' })).toHaveAttribute('aria-pressed', 'true');
    const input = screen.getByRole('textbox');
    fireEvent.keyDown(input, { key: '5' });
    expect(screen.getByRole('button', { name: 'Référence' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(window, { key: '5' });
    expect(screen.getByRole('button', { name: 'journey.mode_write' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('cache la référence, le vrai numéro et la comparaison, y compris sur une sélection multiple', () => {
    render(<Workspace />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Genèse 3:15.17',
    );
    fireEvent.click(screen.getByRole('button', { name: 'journey.mode_write' }));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'workspace.writingRecall',
    );
    expect(screen.queryByText(/Genèse/)).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'workspace.compare' }),
    ).toBeNull();
    expect(screen.queryByText('Texte exact')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'journey.mode_reveal' }),
    );
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Genèse 3:15.17',
    );
  });
});
