import { describe, expect, it, vi } from 'vitest';
import { LocalMemorizationService } from '@/services/local-memorization-service';
import type { IFsrsEngine } from '@/domains/fsrs';
import type { MemorizationRecord } from '@/domains/memorization/entities';

describe('backup — account checked after asynchronous identity resolution', () => {
  it('rejects a changed account before reading or writing its repository', async () => {
    const repo = { getById: vi.fn(), listDueByUser: vi.fn(), listByUser: vi.fn(), upsert: vi.fn() };
    const service = new LocalMemorizationService(
      {} as IFsrsEngine,
      'default',
      () => Promise.resolve('another-account'),
      () => repo,
      vi.fn(),
    );
    await expect(service.getAllMemorized(undefined, 'original-account')).rejects.toThrow(
      'Backup account changed',
    );
    await expect(
      service.saveMemorizedRecord(
        {} as Omit<MemorizationRecord, 'id' | 'learnerProfileId'>,
        undefined,
        'original-account',
      ),
    ).rejects.toThrow('Backup account changed');
    expect(repo.listByUser).not.toHaveBeenCalled();
    expect(repo.upsert).not.toHaveBeenCalled();
  });
  it('keeps the normal account-scoped read path unchanged', async () => {
    const repo = {
      getById: vi.fn(),
      listDueByUser: vi.fn(),
      listByUser: vi.fn().mockResolvedValue([]),
      upsert: vi.fn(),
    };
    const service = new LocalMemorizationService(
      {} as IFsrsEngine,
      'default',
      () => Promise.resolve('original-account'),
      () => repo,
      vi.fn(),
    );
    expect(await service.getAllMemorized(undefined, 'original-account')).toEqual([]);
    expect(repo.listByUser).toHaveBeenCalledWith('original-account');
  });
});
