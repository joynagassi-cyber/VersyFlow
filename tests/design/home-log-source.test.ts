import { describe, expect, it, vi } from 'vitest';
const { listByUser } = vi.hoisted(() => ({ listByUser: vi.fn() }));
vi.mock('@/infrastructure/repository/mode-repositories', () => ({
  getReviewLogRepository: () => ({ listByUser }),
  getMemorizationRepository: () => ({}),
}));
import { LocalMemorizationService } from '@/services/local-memorization-service';
import type { IFsrsEngine } from '@/domains/fsrs';
describe('calendrier — événements réellement persistés', () => {
  it('lit la collection review_logs du compte actif, pas le stockage parent vide', async () => {
    listByUser.mockResolvedValue([{ id: 'log' }]);
    const service = new LocalMemorizationService({} as IFsrsEngine, 'profile', () =>
      Promise.resolve('account'),
    );
    expect(await service.getAllReviewLogs()).toEqual([{ id: 'log' }]);
    expect(listByUser).toHaveBeenCalledWith('account');
  });
  it('ne lit aucun événement hors connexion', async () => {
    listByUser.mockClear();
    const service = new LocalMemorizationService({} as IFsrsEngine);
    expect(await service.getAllReviewLogs()).toEqual([]);
    expect(listByUser).not.toHaveBeenCalled();
  });
});
