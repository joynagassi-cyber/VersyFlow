import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  parseCommonsCovers,
  searchCoverImages,
  validCover,
  LOCAL_COVERS,
} from '@/services/cover-images';
const image = {
  index: 1,
  title: 'File:Mountains.jpg',
  imageinfo: [
    {
      width: 2000,
      height: 1000,
      thumburl: 'https://upload.wikimedia.org/image.jpg',
      descriptionurl: 'https://commons.wikimedia.org/wiki/File:Mountains.jpg',
      extmetadata: {
        Artist: { value: '<a href="evil">Photographer</a>' },
        LicenseShortName: { value: 'CC BY-SA 4.0' },
        LicenseUrl: {
          value: 'https://creativecommons.org/licenses/by-sa/4.0/',
        },
      },
    },
  ],
};
afterEach(() => vi.unstubAllGlobals());
describe('profile covers', () => {
  it('keeps attribution as plain text and rejects unlicensed or unsafe results', () => {
    const covers = parseCommonsCovers({ query: { pages: { a: image } } });
    expect(covers).toHaveLength(1);
    expect(covers[0].artist).toBe('Photographer');
    expect(validCover(covers[0])).toBe(true);
    expect(
      parseCommonsCovers({
        query: {
          pages: {
            a: {
              ...image,
              imageinfo: [
                { ...image.imageinfo[0], thumburl: 'javascript:alert(1)' },
              ],
            },
          },
        },
      }),
    ).toEqual([]);
    expect(
      parseCommonsCovers({
        query: {
          pages: {
            a: {
              ...image,
              imageinfo: [{ ...image.imageinfo[0], extmetadata: {} }],
            },
          },
        },
      }),
    ).toEqual([]);
    expect(
      validCover({ ...LOCAL_COVERS[0], source: 'javascript:alert(1)' }),
    ).toBe(false);
    expect(validCover(LOCAL_COVERS[0])).toBe(true);
  });
  it('makes a credential-free cancellable search and reports network failure', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({ query: { pages: { a: image } } }),
      });
    vi.stubGlobal('fetch', fetcher);
    expect(await searchCoverImages('forest')).toHaveLength(1);
    const [url, options] = fetcher.mock.calls[0];
    expect(url).toContain('origin=*');
    expect(url).not.toContain('key');
    expect(options.credentials).toBe('omit');
    fetcher.mockResolvedValueOnce({ ok: false });
    await expect(searchCoverImages('forest')).rejects.toThrow();
  });
});
