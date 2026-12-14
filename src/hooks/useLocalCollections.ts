import { useCallback, useEffect, useState } from 'react';
import {
  COLLECTIONS_STORAGE_KEY,
  COLLECTIONS_UPDATED_EVENT,
  readCollections,
  type Collection,
} from '@/services/collection-storage';

type ReadStatus = 'loading' | 'ready' | 'error';

/** Reads local collections without treating unreadable data as an empty list. */
export function useLocalCollections(): {
  collections: Collection[];
  status: ReadStatus;
  refresh: () => void;
} {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [status, setStatus] = useState<ReadStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const read = () => {
      try {
        const next = readCollections();
        if (!active) return;
        setCollections(next);
        setStatus('ready');
      } catch {
        if (!active) return;
        setStatus('error');
      }
    };
    const onLocalUpdate = () => read();
    const onStorage = (event: StorageEvent) => {
      if (event.key === COLLECTIONS_STORAGE_KEY || event.key === null) read();
    };

    read();
    window.addEventListener(COLLECTIONS_UPDATED_EVENT, onLocalUpdate);
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.removeEventListener(COLLECTIONS_UPDATED_EVENT, onLocalUpdate);
      window.removeEventListener('storage', onStorage);
    };
  }, [attempt]);

  const refresh = useCallback(() => setAttempt((current) => current + 1), []);
  return { collections, status, refresh };
}
