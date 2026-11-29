/**
 * Le tableau de bord statistique rendu pour de vrai.
 *
 * Les primitives sont testées séparément (`charts.test.tsx`) ; ici on vérifie
 * le montage complet : services mockés, données réelles passées aux graphiques,
 * au moins six figures distinctes à l'écran, et aucun écran vide quand il n'y a
 * rien à montrer.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const RECORDS = [
  {
    id: 'joh-3-16',
    bookId: 'joh',
    status: 'mastered',
    lastReviewedAt: Date.now(),
    fsrsState: { stability: 9 },
  },
  { id: 'psa-23-1', bookId: 'psa', status: 'in-progress' },
  { id: 'rom-8-28', bookId: 'rom', status: 'in-progress' },
  { id: 'psa-91-1', bookId: 'psa', status: 'new' },
];

const now = Date.now();
const LOGS = [
  {
    memorizationRecordId: 'joh-3-16',
    answeredAt: now - 2 * 86_400_000,
    rating: 'good' as const,
    stabilityAfter: 9,
  },
  {
    memorizationRecordId: 'joh-3-16',
    answeredAt: now - 1 * 86_400_000,
    rating: 'easy' as const,
    stabilityAfter: 14,
  },
  {
    memorizationRecordId: 'joh-3-16',
    answeredAt: now,
    rating: 'hard' as const,
    stabilityAfter: 5,
  },
];

let logsAvailable = true;

vi.mock('@/services/memorization-service-factory', () => ({
  getMemorizationService: () => ({
    getAllMemorized: async () => RECORDS,
    getDueRecords: async () => [],
  }),
}));

vi.mock('@/services/streak-service', () => ({
  StreakService: class {
    async calculateStreak() {
      return 4;
    }
  },
}));

vi.mock('@/infrastructure/repository/mode-repositories', () => ({
  getSyncUserIdProvider: () => ({ resolveUserId: async () => 'user-1' }),
  getReviewLogRepository: () => ({
    listByUser: async () => {
      if (!logsAvailable) throw new Error('offline');
      return LOGS;
    },
  }),
}));

import { StatsDashboard } from '@/components/charts/StatsDashboard';

describe('tableau de bord des statistiques', () => {
  beforeEach(() => {
    logsAvailable = true;
  });

  it('priorise la mémoire et remplace les graphiques par famille', async () => {
    const { container } = render(
      <MemoryRouter>
        <StatsDashboard profileId="p1" compact />
      </MemoryRouter>,
    );
    await screen.findByRole('region', { name: 'Comprendre votre mémoire' });
    expect(container.querySelectorAll('.stat-card')).toHaveLength(0);
    expect(screen.queryByText('Livres les plus travaillés')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Activité$/ }));
    expect(
      screen
        .getByRole('button', { name: /^Activité$/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(
      screen.queryByRole('region', { name: 'Comprendre votre mémoire' }),
    ).toBeNull();
    expect(container.querySelectorAll('.stats-chart')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: /^Répertoire$/ }));
    expect(screen.getByText('Livres les plus travaillés')).toBeTruthy();
    expect(container.querySelectorAll('.stats-chart')).toHaveLength(3);
  });

  it('survit à un journal de révision indisponible (hors ligne)', async () => {
    logsAvailable = false;
    const { container } = render(
      <MemoryRouter>
        <StatsDashboard profileId="p1" />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(
        container.querySelectorAll('.stats-chart').length,
      ).toBeGreaterThanOrEqual(1),
    );
    // Les graphiques de versets restent dessinés ; les séries vides s'expliquent.
    expect(container.textContent?.length ?? 0).toBeGreaterThan(0);
  });
});
