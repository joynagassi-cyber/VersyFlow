/**
 * MockDB — the in-browser database used in mock mode.
 *
 * A tiny, synchronous, localStorage-backed document store. It replaces the
 * The in-browser store that stands in for a database:
 *
 *   - one JSON blob per app (small data set, easy to snapshot / export /
 *     reset from the Dev panel),
 *   - collections named after the domain tables so the adapters can
 *     mirror the real repository semantics,
 *   - a change bus (`subscribe`) so hooks can re-render when a write lands,
 *   - cross-tab synchronisation through the `storage` event.
 *
 * It is intentionally dependency-free and typed as `unknown[]` per
 * collection: the domain adapters in `./repositories.ts` do the casting.
 */

export const MOCK_DB_STORAGE_KEY = 'versyflow:mock:db:v1';
export const MOCK_DB_VERSION = 1;

export const MOCK_COLLECTIONS = [
  'users',
  'learner_profiles',
  'memorization_records',
  'memorization_record_aliases',
  'review_logs',
  'streaks',
  'families',
  'family_memberships',
  'family_invitations',
  'translation_preferences',
  'telemetry_events',
  'test_events',
] as const;

export type MockCollectionName = (typeof MOCK_COLLECTIONS)[number];

export interface MockDbState {
  version: number;
  updatedAt: number;
  /** The mock account currently "signed in" (see `identity.ts`). */
  activeUserId: string | null;
  collections: Record<MockCollectionName, unknown[]>;
}

export interface MockDbSnapshot extends MockDbState {
  /** Row count per collection, handy for the Dev panel. */
  counts: Record<MockCollectionName, number>;
}

type Listener = (state: MockDbState) => void;

function emptyCollections(): Record<MockCollectionName, unknown[]> {
  const collections = {} as Record<MockCollectionName, unknown[]>;
  for (const name of MOCK_COLLECTIONS) collections[name] = [];
  return collections;
}

function emptyState(): MockDbState {
  return {
    version: MOCK_DB_VERSION,
    updatedAt: Date.now(),
    activeUserId: null,
    collections: emptyCollections(),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function clone<T>(value: T): T {
  return typeof structuredClone === 'function'
    ? structuredClone(value)
    : (JSON.parse(JSON.stringify(value)) as T);
}

export class MockDb {
  private state: MockDbState;
  private listeners = new Set<Listener>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private memoryOnly = false;
  private lastSeenRaw: string | null = null;

  constructor() {
    const initialRaw = this.readRaw();
    this.lastSeenRaw = initialRaw;
    this.state = initialRaw ? (this.parseRaw(initialRaw) ?? emptyState()) : emptyState();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (event.key !== MOCK_DB_STORAGE_KEY) return;
        const next = this.read();
        if (!next) return;
        this.state = next;
        this.emit();
      });
      // A hard navigation can happen immediately after a successful import,
      // before the debounced write. Flush synchronously while storage is live.
      const flushPending = () => {
        if (this.persistTimer === null) return;
        clearTimeout(this.persistTimer);
        this.persistTimer = null;
        this.persist();
      };
      window.addEventListener('pagehide', flushPending);
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushPending();
      });
    }
  }

  // ------------------------------------------------------------------
  // Persistence
  // ------------------------------------------------------------------

  private readRaw(): string | null {
    try {
      if (typeof localStorage === 'undefined') return null;
      return localStorage.getItem(MOCK_DB_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private parseRaw(raw: string): MockDbState | null {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed) || !isRecord(parsed.collections)) return null;
      const collections = emptyCollections();
      for (const name of MOCK_COLLECTIONS) {
        const rows = parsed.collections[name];
        collections[name] = Array.isArray(rows) ? rows : [];
      }
      return {
        version: typeof parsed.version === 'number' ? parsed.version : MOCK_DB_VERSION,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
        activeUserId:
          typeof parsed.activeUserId === 'string' ? parsed.activeUserId : null,
        collections,
      };
    } catch {
      return null;
    }
  }

  private read(): MockDbState | null {
    const raw = this.readRaw();
    if (!raw) return null;
    this.lastSeenRaw = raw;
    return this.parseRaw(raw);
  }

  private persist(): void {
    if (this.memoryOnly) return;
    try {
      if (typeof localStorage === 'undefined') throw new Error('no localStorage');
      const serialized = JSON.stringify(this.state);
      localStorage.setItem(MOCK_DB_STORAGE_KEY, serialized);
      this.lastSeenRaw = serialized;
    } catch {
      // Quota exceeded / private mode: keep working in memory for this tab so
      // manual testing never breaks on a storage error.
      this.memoryOnly = true;
      console.warn('[mock-db] localStorage indisponible — stockage en mémoire.');
    }
  }

  /**
   * Synchronously flush any pending debounced write to `localStorage` so
   * critical mutations (such as memorization records and review logs) are
   * immediately visible across tabs.
   */
  flush(): void {
    if (this.persistTimer !== null) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    this.persist();
  }

  /**
   * Pull any external (cross-tab) `localStorage` changes committed outside this
   * `MockDb` instance before reading or performing a CAS write, without
   * discarding pending in-tab mutations.
   */
  syncExternalStorage(): void {
    if (this.memoryOnly) return;
    const raw = this.readRaw();
    if (raw === null || raw === this.lastSeenRaw) return;
    this.lastSeenRaw = raw;
    const external = this.parseRaw(raw);
    if (!external) return;

    if (this.persistTimer === null) {
      this.state = external;
      return;
    }

    // Merge newer external memorization records & append-only review logs while
    // keeping local pending mutations intact.
    const localRecords = this.state.collections.memorization_records as Array<{
      id?: string;
      writeRevision?: number;
    }>;
    const byRecordId = new Map<string, { id?: string; writeRevision?: number }>();
    for (const row of localRecords) {
      if (row && typeof row.id === 'string') {
        byRecordId.set(row.id, row);
      }
    }
    for (const extRow of external.collections.memorization_records as Array<{
      id?: string;
      writeRevision?: number;
    }>) {
      if (!extRow || typeof extRow.id !== 'string') continue;
      const current = byRecordId.get(extRow.id);
      if (
        !current ||
        (extRow.writeRevision ?? 0) > (current.writeRevision ?? 0)
      ) {
        byRecordId.set(extRow.id, clone(extRow));
      }
    }
    this.state.collections.memorization_records = Array.from(byRecordId.values());

    const localLogs = this.state.collections.review_logs as Array<{ id?: string }>;
    const logIds = new Set(
      localLogs
        .map((entry) => entry?.id)
        .filter((id): id is string => typeof id === 'string'),
    );
    for (const extLog of external.collections.review_logs as Array<{ id?: string }>) {
      if (extLog && typeof extLog.id === 'string' && !logIds.has(extLog.id)) {
        localLogs.push(clone(extLog));
        logIds.add(extLog.id);
      }
    }
  }

  private schedulePersist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persist();
    }, 60);
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.state);
      } catch (error) {
        console.warn('[mock-db] listener error', error);
      }
    }
  }

  private touch(): void {
    this.state.updatedAt = Date.now();
    this.schedulePersist();
    this.emit();
  }

  // ------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------

  list<T>(name: MockCollectionName): T[] {
    return clone(this.state.collections[name] as T[]);
  }

  /** Replace an entire collection (used by the seeder / snapshot import). */
  replace<T>(name: MockCollectionName, rows: T[]): void {
    this.state.collections[name] = clone(rows);
    this.touch();
  }

  /** Insert or replace a row, keyed on `id` by default. */
  put<T extends { id: string }>(name: MockCollectionName, row: T): T {
    const rows = this.state.collections[name] as T[];
    const index = rows.findIndex((r) => r.id === row.id);
    if (index >= 0) rows[index] = clone(row);
    else rows.push(clone(row));
    this.touch();
    return clone(row);
  }

  /** Patch a row by id; returns the updated row (or null when absent). */
  patch<T extends { id: string }>(
    name: MockCollectionName,
    id: string,
    updates: Partial<T>,
  ): T | null {
    const rows = this.state.collections[name] as T[];
    const index = rows.findIndex((r) => r.id === id);
    if (index < 0) return null;
    const next = { ...rows[index], ...updates } as T;
    rows[index] = next;
    this.touch();
    return clone(next);
  }

  /** Remove every row matching the predicate. Returns the removed count. */
  removeWhere<T>(name: MockCollectionName, predicate: (row: T) => boolean): number {
    const rows = this.state.collections[name] as T[];
    const kept = rows.filter((row) => !predicate(row));
    const removed = rows.length - kept.length;
    if (removed > 0) {
      this.state.collections[name] = kept;
      this.touch();
    }
    return removed;
  }

  clearCollection(name: MockCollectionName): void {
    this.state.collections[name] = [];
    this.touch();
  }

  get activeUserId(): string | null {
    return this.state.activeUserId;
  }

  setActiveUserId(userId: string | null): void {
    if (this.state.activeUserId === userId) return;
    this.state.activeUserId = userId;
    this.touch();
  }

  counts(): Record<MockCollectionName, number> {
    const counts = {} as Record<MockCollectionName, number>;
    for (const name of MOCK_COLLECTIONS) {
      counts[name] = this.state.collections[name].length;
    }
    return counts;
  }

  snapshot(): MockDbSnapshot {
    return {
      ...clone(this.state),
      counts: this.counts(),
    };
  }

  /** Restore a snapshot (import / Dev panel). */
  restore(snapshot: MockDbState): void {
    this.state = {
      version: MOCK_DB_VERSION,
      updatedAt: Date.now(),
      activeUserId: snapshot.activeUserId ?? null,
      collections: {
        ...emptyCollections(),
        ...(snapshot.collections ?? {}),
      },
    };
    this.persist();
    this.emit();
  }

  /** Wipe everything (all collections + active user). */
  reset(): void {
    this.state = emptyState();
    this.persist();
    this.emit();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

/** App-wide singleton. */
export const mockDb = new MockDb();
