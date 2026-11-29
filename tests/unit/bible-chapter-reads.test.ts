import { describe, expect, it, vi } from 'vitest';
import {
  LocalBibleRepository,
  type IBibleTextSource,
} from '@/domains/bible/repository-local';
import { SplitBibleTextSource } from '@/infrastructure/bible/split-bible-source';

describe('lectures ciblées pour la mémorisation', () => {
  it('lit un chapitre réel sans reconstruire les 1189 chapitres du corpus', async () => {
    const source = new SplitBibleTextSource({
      useNodeFs: true,
      baseDir: 'public/data/bible',
    });
    const full = vi
      .spyOn(source, 'load')
      .mockRejectedValue(new Error('Full corpus forbidden'));
    const chapter = vi.spyOn(source, 'loadChapter');
    const repo = new LocalBibleRepository(source);
    expect((await repo.getVerse('lsg', 'gen', 3, 15))?.text).toContain(
      'inimitié',
    );
    expect((await repo.getVerse('lsg', 'gen', 3, 17))?.number).toBe(17);
    expect(full).not.toHaveBeenCalled();
    expect(chapter).toHaveBeenCalledWith('lsg', 'gen', 3);
    expect(
      chapter.mock.calls.every((call) => call[1] === 'gen' && call[2] === 3),
    ).toBe(true);
  });
  it('ne charge ni livre non canonique ni chapitre invalide via le raccourci', async () => {
    const source: IBibleTextSource = { load: vi.fn(), loadChapter: vi.fn() };
    const repo = new LocalBibleRepository(source);
    expect(await repo.getChapter('lsg', 'oth', 1)).toBeNull();
    expect(await repo.getChapter('lsg', 'gen', 0)).toBeNull();
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(source.loadChapter).not.toHaveBeenCalled();
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(source.load).not.toHaveBeenCalled();
  });
  it('ne masque pas une erreur de lecture en lançant le corpus complet', async () => {
    const source: IBibleTextSource = {
      load: vi.fn(),
      loadChapter: vi.fn().mockRejectedValue(new Error('offline')),
    };
    await expect(
      new LocalBibleRepository(source).getVerse('lsg', 'gen', 3, 15),
    ).rejects.toThrow('offline');
    // eslint-disable-next-line @typescript-eslint/unbound-method
    expect(source.load).not.toHaveBeenCalled();
  });
});
