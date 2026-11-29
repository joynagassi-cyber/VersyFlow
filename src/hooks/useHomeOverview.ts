import { useEffect, useState } from 'react';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { getMemorizationService } from '@/services/memorization-service-factory';
import type {
  MemorizationRecord,
  ReviewLogEntry,
} from '@/domains/memorization/entities';

/** Overview reads the active account's local records/logs; reloads on profile change. */
export function useHomeOverview() {
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';
  const [state, setState] = useState<{
    status: 'loading' | 'ready' | 'error';
    records: MemorizationRecord[];
    due: MemorizationRecord[];
    logs: ReviewLogEntry[];
  }>({ status: 'loading', records: [], due: [], logs: [] });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', records: [], due: [], logs: [] });
    const service = getMemorizationService(profileId);
    void Promise.all([
      service.getAllMemorized(profileId),
      service.getDueRecords(profileId),
      service.getAllReviewLogs(profileId),
    ])
      .then(([records, due, logs]) => {
        if (!cancelled)
          setState({
            status: 'ready',
            records: [...records].sort(
              (a, b) =>
                (b.lastReviewedAt ?? b.createdAt) -
                (a.lastReviewedAt ?? a.createdAt),
            ),
            due,
            logs,
          });
      })
      .catch(() => {
        if (!cancelled)
          setState({ status: 'error', records: [], due: [], logs: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [profileId, attempt]);
  return {
    ...state,
    activeProfile,
    retry: () => setAttempt((value) => value + 1),
  };
}
