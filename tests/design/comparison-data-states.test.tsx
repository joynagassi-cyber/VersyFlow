import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const { load, download } = vi.hoisted(() => ({
  load: vi.fn(),
  download: vi.fn(),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    i18n: { language: 'fr' },
    t: (key: string, fallback?: string) => fallback || key,
  }),
}));
vi.mock('@/store/settings-store', () => ({
  useSettingsStore: (select: (s: unknown) => unknown) =>
    select({ bibleTranslation: 'lsg' }),
}));
vi.mock('@/services/translation-preference-service', () => ({
  BIBLE_TRANSLATION_REGISTRY: [
    { id: 'lsg', name: 'Louis Segond', language: 'fr' },
  ],
}));
vi.mock('@/services/bible-text-service', () => ({
  loadTranslationData: load,
  downloadAndLoadTranslationData: download,
  BIBLE_DATASET_CATALOG: [],
}));
vi.mock('@/components/layout/FullScreenPage', () => ({
  FullScreenPage: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
}));
import Comparison from '../../app/comparison/translation';
const dataset = (text: string, verse = 16) => ({
  books: [
    { id: 'joh', chapters: [{ number: 3, verses: [{ number: verse, text }] }] },
  ],
});
function deferred() {
  let resolve!: (v: unknown) => void;
  const promise = new Promise((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
function mount() {
  const router = createMemoryRouter(
    [{ path: '/comparison/translation', element: <Comparison /> }],
    {
      initialEntries: ['/comparison/translation?bookId=joh&chapter=3&verse=16'],
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}
beforeEach(() => {
  vi.clearAllMocks();
  download.mockResolvedValue(null);
});
afterEach(cleanup);
describe('comparison — real async branches', () => {
  it('shows a localized recoverable error, not the technical exception, then retries', async () => {
    load
      .mockRejectedValueOnce(new Error('private-internal-dataset-path'))
      .mockResolvedValueOnce(dataset('Texte après reprise'));
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('common.error');
    expect(screen.queryByText('private-internal-dataset-path')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    expect(await screen.findByText('Texte après reprise')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(load).toHaveBeenCalledTimes(2);
  });
  it('keeps loading distinct from a successfully loaded but absent verse', async () => {
    const pending = deferred();
    load.mockReturnValue(pending.promise);
    mount();
    expect(await screen.findByRole('status')).toBeTruthy();
    await act(async () => {
      pending.resolve(dataset('Other verse', 17));
      await pending.promise;
    });
    expect(await screen.findByText('Verset non disponible')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  it('does not let a late response overwrite a newer reference', async () => {
    const old = deferred(),
      fresh = deferred();
    load.mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
    const router = mount();
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await act(async () => {
      await router.navigate(
        '/comparison/translation?bookId=joh&chapter=3&verse=17',
      );
    });
    await act(async () => {
      fresh.resolve(dataset('Référence actuelle', 17));
      await fresh.promise;
    });
    expect(await screen.findByText('Référence actuelle')).toBeTruthy();
    await act(async () => {
      old.resolve(dataset('Ancienne référence', 16));
      await old.promise;
    });
    expect(screen.queryByText('Ancienne référence')).toBeNull();
    expect(screen.getByText('Référence actuelle')).toBeTruthy();
  });
});
