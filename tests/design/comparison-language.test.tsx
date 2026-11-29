import {
  fireEvent,
  render,
  screen,
  cleanup,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  LanguageChoice,
  bibleLanguageCode,
} from '@/components/ui/LanguageChoice';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'en' },
    t: (key: string, fallback?: string) => fallback || key,
  }),
}));
afterEach(cleanup);
describe('comparison language choice', () => {
  it('normalizes historical labels to the same ISO group', () => {
    expect(bibleLanguageCode('Français')).toBe('fr');
    expect(bibleLanguageCode('Anglais')).toBe('en');
    expect(bibleLanguageCode('ar')).toBe('ar');
    expect(bibleLanguageCode('Danois')).toBe('da');
    expect(bibleLanguageCode('Suédois')).toBe('sv');
  });
  it('opens a themed searchable dialog, deduplicates and selects a language', async () => {
    const change = vi.fn();
    render(
      <LanguageChoice
        value={null}
        languages={['fr', 'Français', 'en', 'ar']}
        onChange={change}
      />,
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Langue de comparaison' }),
    );
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'French' })).toHaveLength(1);
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'anglais' },
    });
    expect(screen.queryByRole('button', { name: 'French' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(change).toHaveBeenCalledWith('en');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
  it('keeps the automatic choice available when search has no result', () => {
    const change = vi.fn();
    render(<LanguageChoice value="fr" languages={['fr']} onChange={change} />);
    fireEvent.click(
      screen.getByRole('button', { name: 'Langue de comparaison' }),
    );
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'unknownzz' },
    });
    expect(screen.getByRole('status')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Langue de la version active' }),
    );
    expect(change).toHaveBeenCalledWith('');
  });
});
