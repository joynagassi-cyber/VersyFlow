import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MockDb, MOCK_DB_STORAGE_KEY } from '@/dev/mock/db';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});
describe('mock write durability before the 60ms debounce', () => {
  it('flushes an imported record on immediate pagehide, without advancing timers', () => {
    const db = new MockDb();
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    db.put('memorization_records', { id: 'synthetic-record', text: 'font test fixture' });
    expect(localStorage.getItem(MOCK_DB_STORAGE_KEY)).toBeNull();
    window.dispatchEvent(new Event('pagehide'));
    expect(new MockDb().list('memorization_records')).toEqual([
      { id: 'synthetic-record', text: 'font test fixture' },
    ]);
    expect(storage).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60);
    expect(storage).toHaveBeenCalledTimes(1);
  });
  it('flushes when the tab is hidden and does not flush again on subsequent pagehide', () => {
    const db = new MockDb();
    db.put('memorization_records', { id: 'synthetic-hidden' });
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(storage).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('pagehide'));
    expect(storage).toHaveBeenCalledTimes(1);
    expect(new MockDb().list('memorization_records')).toEqual([{ id: 'synthetic-hidden' }]);
  });
  it('keeps the existing in-memory privacy fallback if storage is denied at pagehide', () => {
    const db = new MockDb();
    db.put('memorization_records', { id: 'synthetic-private' });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Denied', 'SecurityError');
    });
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() => window.dispatchEvent(new Event('pagehide'))).not.toThrow();
    expect(db.list('memorization_records')).toEqual([{ id: 'synthetic-private' }]);
    expect(warning).toHaveBeenCalled();
  });
});
