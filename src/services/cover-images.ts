/** Public, anonymous Commons search. No key, HTML injection or secret in client code.
 * Only raster landscapes with explicit reusable licence metadata are offered. */
export interface CoverImage {
  url: string;
  title: string;
  artist: string;
  license: string;
  source: string;
  licenseUrl?: string;
}
export const LOCAL_COVERS: CoverImage[] = [
  ['pho-lac', 'Lac alpin'],
  ['pho-aube-alpine', 'Aube sur les cimes'],
  ['pho-foret-brume', 'Sapins dans la brume'],
  ['pho-dunes', 'Dunes dorées'],
].map(([id, title]) => ({
  url: `/themes/photos-nature/${id}-landscape.webp`,
  title,
  artist: '',
  license: '',
  source: '',
}));
const plain = (value: unknown) => {
  if (typeof value !== 'string') return '';
  return (
    new DOMParser()
      .parseFromString(value, 'text/html')
      .body.textContent?.trim()
      .slice(0, 240) ?? ''
  );
};
function safeRemote(
  value: unknown,
  kind: 'image' | 'source' | 'license',
): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      (kind === 'image'
        ? ['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(url.hostname)
        : kind === 'source'
          ? url.hostname === 'commons.wikimedia.org'
          : url.hostname === 'creativecommons.org')
    );
  } catch {
    return false;
  }
}
export function validCover(value: unknown): value is CoverImage {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<CoverImage>;
  return (
    typeof v.url === 'string' &&
    (LOCAL_COVERS.some((c) => c.url === v.url) ||
      /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=]+$/i.test(v.url) ||
      safeRemote(v.url, 'image')) &&
    ['title', 'artist', 'license', 'source'].every(
      (key) => typeof v[key as keyof CoverImage] === 'string',
    ) &&
    (!v.source || safeRemote(v.source, 'source')) &&
    (!v.licenseUrl || safeRemote(v.licenseUrl, 'license'))
  );
}
export function parseCommonsCovers(payload: unknown): CoverImage[] {
  const data = payload as {
    query?: {
      pages?: Record<
        string,
        {
          index?: number;
          title?: string;
          imageinfo?: {
            thumburl?: string;
            width?: number;
            height?: number;
            descriptionurl?: string;
            extmetadata?: Record<string, { value?: string }>;
          }[];
        }
      >;
    };
  };
  return Object.values(data?.query?.pages ?? {})
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .flatMap((page) => {
      const image = page.imageinfo?.[0],
        meta = image?.extmetadata;
      const license = plain(meta?.LicenseShortName?.value),
        artist = plain(meta?.Artist?.value),
        restrictions = plain(meta?.Restrictions?.value);
      if (
        !image ||
        !safeRemote(image.thumburl, 'image') ||
        !safeRemote(image.descriptionurl, 'source') ||
        !image.width ||
        !image.height ||
        image.width / image.height < 1.3 ||
        !/^(CC BY(?:-SA)?(?: |$)|CC0|Public domain)/i.test(license) ||
        restrictions ||
        (!artist && !/CC0|Public domain/i.test(license))
      )
        return [];
      const licenseUrl = meta?.LicenseUrl?.value;
      return [
        {
          url: image.thumburl,
          title: plain(page.title).replace(/^File:/, ''),
          artist,
          license,
          source: image.descriptionurl,
          ...(safeRemote(licenseUrl, 'license') ? { licenseUrl } : {}),
        },
      ];
    });
}
export async function searchCoverImages(
  query: string,
  signal?: AbortSignal,
): Promise<CoverImage[]> {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `${query.trim().slice(0, 100) || 'mountain landscape'} filetype:bitmap`,
    gsrnamespace: '6',
    gsrlimit: '24',
    prop: 'imageinfo',
    iiprop: 'url|size|extmetadata',
    iiurlwidth: '1280',
    format: 'json',
    origin: '*',
  });
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) controller.abort();
  const timeout = setTimeout(abort, 12000);
  try {
    const response = await fetch(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
      {
        signal: controller.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      },
    );
    if (!response.ok) throw new Error('cover-search');
    const data: unknown = await response.json();
    if (data && typeof data === 'object' && 'error' in data)
      throw new Error('cover-api');
    return parseCommonsCovers(data);
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}
