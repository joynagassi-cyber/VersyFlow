/**
 * Stockage des images de profil (photo et couverture personnelle).
 *
 * Ces deux images sont des data URLs JPEG : jusqu'à ~60 Ko pour la photo
 * (512 px) et ~300 Ko pour la couverture (1600 px). Les garder dans
 * `localStorage` consommait l'unique quota de 5 Mo partagé avec les réglages,
 * le cache et les sessions — quelques profils suffisaient à faire échouer
 * l'enregistrement avec un message générique.
 *
 * Elles vivent désormais dans IndexedDB (quota nettement plus large, écriture
 * hors du fil principal, pas de sérialisation synchrone de centaines de Ko).
 * `localStorage` reste le repli quand IndexedDB n'existe pas (tests, modes
 * privés restrictifs) et sert de source de migration pour les images déjà
 * enregistrées : la première lecture les déplace, puis efface l'ancienne clé.
 *
 * Rien ne quitte l'appareil : aucune requête réseau n'est faite ici.
 */

export type ProfileMediaKind = 'avatar' | 'cover';

const DB_NAME = 'versyflow-profile';
const DB_VERSION = 1;
const STORE = 'media';

/** Clés historiques (`localStorage`), migrées à la première lecture. */
function legacyKey(kind: ProfileMediaKind, owner: string): string {
  return kind === 'avatar' ? 'versyflow:profile:avatar' : `versyflow:profile:cover:${owner}`;
}

function keyFor(kind: ProfileMediaKind, owner: string): string {
  return `${kind}:${owner || 'local'}`;
}

let connection: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (connection) return connection;
  connection = new Promise<IDBDatabase | null>((resolve) => {
    let factory: IDBFactory | undefined;
    try {
      factory = typeof indexedDB === 'undefined' ? undefined : indexedDB;
    } catch {
      factory = undefined;
    }
    if (!factory) {
      resolve(null);
      return;
    }
    let settled = false;
    const settle = (db: IDBDatabase | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(db);
    };
    // Un `open` bloqué par un autre onglet ne doit pas figer l'écran de profil.
    const timer = setTimeout(() => settle(null), 2000);
    try {
      const request = factory.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => settle(request.result);
      request.onerror = () => settle(null);
      request.onblocked = () => settle(null);
    } catch {
      settle(null);
    }
  });
  return connection;
}

function transaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction(STORE, mode);
    } catch (error) {
      reject(
        error instanceof Error
          ? error
          : new Error('profile-media: transaction impossible', { cause: error }),
      );
      return;
    }
    const request = run(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('profile-media'));
    tx.onabort = () => reject(tx.error ?? new Error('profile-media'));
  });
}

async function readFromStore<T>(db: IDBDatabase, key: string): Promise<T | undefined> {
  try {
    return await transaction<T | undefined>(
      db,
      'readonly',
      (store) => store.get(key) as IDBRequest<T | undefined>,
    );
  } catch {
    return undefined;
  }
}

function parseLegacy<T>(kind: ProfileMediaKind, raw: string): T | undefined {
  if (kind === 'avatar') return raw as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return undefined;
  }
}

function readLegacy<T>(kind: ProfileMediaKind, owner: string): T | undefined {
  try {
    const raw = localStorage.getItem(legacyKey(kind, owner));
    return raw ? parseLegacy<T>(kind, raw) : undefined;
  } catch {
    return undefined;
  }
}

function dropLegacy(kind: ProfileMediaKind, owner: string): void {
  try {
    localStorage.removeItem(legacyKey(kind, owner));
  } catch {
    // Un stockage refusé n'empêche pas l'image d'exister dans IndexedDB.
  }
}

/**
 * Lit l'image enregistrée. Une image héritée de `localStorage` est déplacée
 * vers IndexedDB au passage, sans perte visible pour l'utilisateur.
 */
export async function readProfileMedia<T>(
  kind: ProfileMediaKind,
  owner: string,
): Promise<T | null> {
  const db = await openDatabase();
  if (db) {
    const stored = await readFromStore<T>(db, keyFor(kind, owner));
    if (stored !== undefined) return stored;
    const legacy = readLegacy<T>(kind, owner);
    if (legacy !== undefined) {
      try {
        await transaction(db, 'readwrite', (store) => store.put(legacy, keyFor(kind, owner)));
        dropLegacy(kind, owner);
      } catch {
        // La migration est un confort : on garde au moins l'image lue.
      }
      return legacy;
    }
    return null;
  }
  return readLegacy<T>(kind, owner) ?? null;
}

/**
 * Enregistre l'image. Rejette si le stockage refuse l'écriture (quota atteint) :
 * l'appelant conserve alors l'ancienne image et affiche son message d'échec.
 */
export async function writeProfileMedia<T>(
  kind: ProfileMediaKind,
  owner: string,
  value: T,
): Promise<void> {
  const db = await openDatabase();
  if (db) {
    await transaction(db, 'readwrite', (store) => store.put(value, keyFor(kind, owner)));
    dropLegacy(kind, owner);
    return;
  }
  const raw = kind === 'cover' ? JSON.stringify(value) : String(value);
  localStorage.setItem(legacyKey(kind, owner), raw);
}

/** Supprime l'image (retour à l'initiale ou à la couverture par défaut). */
export async function removeProfileMedia(kind: ProfileMediaKind, owner: string): Promise<void> {
  const db = await openDatabase();
  if (db) {
    try {
      await transaction(db, 'readwrite', (store) => store.delete(keyFor(kind, owner)));
    } catch {
      // Rien à supprimer : la prochaine lecture retombera sur le défaut.
    }
  }
  dropLegacy(kind, owner);
}
