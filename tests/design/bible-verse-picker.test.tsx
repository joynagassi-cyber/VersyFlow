import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BibleVersePicker from '@/components/bible/BibleVersePicker';
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { verse?: number }) =>
      options?.verse ? `${key} ${options.verse}` : key,
  }),
}));
afterEach(cleanup);
const base = { bookId: 'gen', bookName: 'Genèse', chapter: 50, translation: 'LSG' };
describe('choix du verset réel', () => {
  it('attend le chapitre puis propose uniquement ses numéros réels', async () => {
    let resolve!: (value: { number: number; verses: { number: number; text: string }[] }) => void;
    const getChapter = vi.fn(
      () =>
        new Promise<{ number: number; verses: { number: number; text: string }[] }>((done) => {
          resolve = done;
        }),
    );
    const onChoose = vi.fn();
    render(<BibleVersePicker {...base} getChapter={getChapter} onChoose={onChoose} />);
    expect(screen.getByRole('status')).toBeTruthy();
    resolve({
      number: 50,
      verses: [
        { number: 1, text: 'A' },
        { number: 3, text: 'B' },
      ],
    });
    fireEvent.click(await screen.findByRole('button', { name: 'reader.openVerse 3' }));
    expect(onChoose).toHaveBeenCalledWith(3);
    expect(screen.queryByRole('button', { name: 'reader.openVerse 2' })).toBeNull();
    expect(getChapter).toHaveBeenCalledWith('gen', 50);
  });
  it('permet de reprendre une lecture échouée', async () => {
    const getChapter = vi
      .fn()
      .mockRejectedValueOnce(new Error('read'))
      .mockResolvedValueOnce({ number: 50, verses: [{ number: 26, text: 'Last' }] });
    render(<BibleVersePicker {...base} getChapter={getChapter} onChoose={vi.fn()} />);
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'common.retry' }));
    await screen.findByRole('button', { name: 'reader.openVerse 26' });
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
