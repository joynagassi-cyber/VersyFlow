import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { load, t } = vi.hoisted(() => ({
  load: vi.fn(),
  t: (_key: string, fallback?: unknown) =>
    typeof fallback === 'string' ? fallback : _key,
}));
vi.mock('@/services/bible-text-service', () => ({
  loadTranslationBooks: load,
}));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t }) }));
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('@/components/layout/FullScreenPage', () => ({
  FullScreenPage: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));
import Search from '../../app/search';
import { useSettingsStore } from '@/store/settings-store';
beforeEach(() => {
  load.mockReset();
  localStorage.clear();
  useSettingsStore.setState({ bibleTranslation: 'lsg' });
});
afterEach(cleanup);
describe('search index recovery', () => {
  it('retains the query and retries in place after a failed index read', async () => {
    load.mockResolvedValueOnce(null).mockResolvedValueOnce([]);
    render(<Search />);
    await screen.findByRole('alert');
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Jean' } });
    expect(screen.queryByText('Aucun resultat')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(input).toHaveValue('Jean');
    expect(load).toHaveBeenCalledTimes(2);
    await screen.findByText('Aucun resultat');
  });
  it('shows a read rejection as an error rather than a successful empty result', async () => {
    load.mockRejectedValue(new Error('disk unavailable'));
    render(<Search />);
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'amour' },
    });
    await screen.findByRole('alert');
    expect(screen.queryByText('Aucun resultat')).toBeNull();
  });
});
