import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ManuscriptView } from '@/components/bible/ManuscriptView';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }),
}));

describe('scripture direction is independent of interface direction', () => {
  it.each([
    ['rtl', 'Mais ceux qui se confient en l’Éternel.'],
    ['ltr', 'في البدء كان الكلمة.'],
  ])('isolates the text direction from the %s interface', (direction, text) => {
    document.documentElement.dir = direction;
    const { unmount } = render(
      <ManuscriptView
        bookId="joh"
        chapter={1}
        verses={[{ number: 1, text }]}
        selectedVerses={[]}
        onToggleVerse={() => {}}
        showSemanticTags={false}
      />,
    );
    expect(screen.getByText(text).closest('.verse-flow')).toHaveAttribute('dir', 'auto');
    unmount();
    document.documentElement.dir = 'ltr';
  });
});
