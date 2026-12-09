import { beforeEach, describe, expect, it, vi } from 'vitest';

/** IndexedDB minimal : get / put / delete, résolution microtâche. */
function fakeIndexedDb(options: { failPut?: boolean } = {}) {
  const data = new Map<string, Map<string, unknown>>();
  const store = (name: string) => {
    if (!data.has(name)) data.set(name, new Map());
    return data.get(name)!;
  };
  const request = () => {
    const req: Record<string, unknown> = {};
    return req as {
      result?: unknown;
      error?: unknown;
      onsuccess?: () => void;
      onerror?: () => void;
    };
  };
  return {
    data,
    open() {
      const req = request() as typeof request extends never ? never : any;
      queueMicrotask(() => {
        const db = {
          objectStoreNames: { contains: (name: string) => data.has(name) },
          createObjectStore: (name: string) => store(name),
          transaction: (name: string) => {
            const bucket = store(name);
            return {
              objectStore: () => ({
                get: (key: string) => {
                  const r = request();
                  queueMicrotask(() => {
                    r.result = bucket.get(key);
                    r.onsuccess?.();
                  });
                  return r;
                },
                put: (value: unknown, key: string) => {
                  const r = request();
                  queueMicrotask(() => {
                    if (options.failPut) {
                      r.error = new Error('QuotaExceededError');
                      r.onerror?.();
                      return;
                    }
                    bucket.set(key, value);
                    r.result = key;
                    r.onsuccess?.();
                  });
                  return r;
                },
                delete: (key: string) => {
                  const r = request();
                  queueMicrotask(() => {
                    bucket.delete(key);
                    r.onsuccess?.();
                  });
                  return r;
                },
              }),
            };
          },
        };
        req.result = db;
        if (!data.has('media')) req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };
}

const AVATAR = 'data:image/jpeg;base64,AAAA';
const COVER = {
  url: 'data:image/jpeg;base64,BBBB',
  title: 'Couverture personnelle',
  artist: '',
  license: '',
  source: '',
};

async function loadService() {
  vi.resetModules();
  return import('@/services/profile-media');
}

describe('stockage des images de profil', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('se replie sur localStorage quand IndexedDB est absent', async () => {
    vi.stubGlobal('indexedDB', undefined);
    const media = await loadService();

    await media.writeProfileMedia('avatar', 'local', AVATAR);
    expect(localStorage.getItem('versyflow:profile:avatar')).toBe(AVATAR);

    await media.writeProfileMedia('cover', 'local', COVER);
    expect(
      JSON.parse(localStorage.getItem('versyflow:profile:cover:local')!),
    ).toEqual(COVER);

    expect(await media.readProfileMedia<string>('avatar', 'local')).toBe(AVATAR);
    expect(await media.readProfileMedia('cover', 'local')).toEqual(COVER);

    await media.removeProfileMedia('avatar', 'local');
    expect(await media.readProfileMedia('avatar', 'local')).toBeNull();
  });

  it('déplace une image héritée de localStorage vers IndexedDB', async () => {
    const factory = fakeIndexedDb();
    vi.stubGlobal('indexedDB', factory);
    localStorage.setItem(
      'versyflow:profile:cover:local',
      JSON.stringify(COVER),
    );
    const media = await loadService();

    expect(await media.readProfileMedia('cover', 'local')).toEqual(COVER);
    // La migration retire la clé historique : le quota de localStorage est rendu.
    expect(localStorage.getItem('versyflow:profile:cover:local')).toBeNull();
    expect(factory.data.get('media')?.get('cover:local')).toEqual(COVER);
  });

  it('sépare les images par propriétaire et remplace sans dupliquer', async () => {
    vi.stubGlobal('indexedDB', fakeIndexedDb());
    const media = await loadService();
    const other = { ...COVER, url: 'data:image/jpeg;base64,CCCC' };

    await media.writeProfileMedia('cover', 'amina', COVER);
    await media.writeProfileMedia('cover', 'jean', other);

    expect(await media.readProfileMedia('cover', 'amina')).toEqual(COVER);
    expect(await media.readProfileMedia('cover', 'jean')).toEqual(other);
    expect(await media.readProfileMedia('cover', 'inconnu')).toBeNull();

    await media.writeProfileMedia('avatar', 'amina', AVATAR);
    await media.writeProfileMedia('avatar', 'amina', 'data:image/jpeg;base64,DDDD');
    expect(await media.readProfileMedia('avatar', 'amina')).toBe(
      'data:image/jpeg;base64,DDDD',
    );
  });

  it('signale un stockage saturé au lieu de perdre l’ancienne image', async () => {
    vi.stubGlobal('indexedDB', fakeIndexedDb({ failPut: true }));
    const media = await loadService();

    await expect(
      media.writeProfileMedia('cover', 'local', COVER),
    ).rejects.toBeTruthy();
    expect(await media.readProfileMedia('cover', 'local')).toBeNull();
  });
});
