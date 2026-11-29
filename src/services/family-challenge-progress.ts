import type { FamilyChallenge } from '@/store/family-room-store';

/** Display projection for persisted challenges; never rewrites legacy data. */
export function challengeProgress(
  challenge: Pick<FamilyChallenge, 'participants' | 'progress' | 'target'>,
) {
  const participants = [...new Set(challenge.participants)];
  const validTarget = Number.isFinite(challenge.target) && challenge.target > 0;
  const values = participants.map((name) => {
    const value = challenge.progress[name];
    return Number.isFinite(value) && value > 0 ? value : 0;
  });
  const started = values.some((value) => value > 0);
  const finished = validTarget
    ? values.filter((value) => value >= challenge.target).length
    : 0;
  const percent =
    validTarget && participants.length > 0
      ? Math.round(
          (values.reduce(
            (sum, value) => sum + Math.min(1, value / challenge.target),
            0,
          ) /
            participants.length) *
            100,
        )
      : 0;
  return { participants, started, finished, percent };
}
