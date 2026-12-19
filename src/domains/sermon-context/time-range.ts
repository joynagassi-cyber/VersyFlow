import type { TimeRange } from './entities';
import type { DomainIssue } from './errors';

/**
 * Valide une plage temporelle (VM-105).
 * Règles : bornes finies, start >= 0, end > start, durée maximale optionnelle.
 * Une plage est une instruction de lecture, pas un clip (spec §8.3).
 */
export function validateTimeRange(range: TimeRange, maxDurationSeconds?: number): DomainIssue[] {
  const issues: DomainIssue[] = [];
  const { startSeconds: s, endSeconds: e } = range;

  if (!Number.isFinite(s) || !Number.isFinite(e)) {
    issues.push({
      code: 'TIME_NOT_FINITE',
      message: 'start et end doivent être des nombres finis',
    });
    return issues;
  }
  if (s < 0) issues.push({ code: 'TIME_NEGATIVE_START', message: 'start doit être >= 0' });
  if (e <= s)
    issues.push({
      code: 'TIME_EMPTY_RANGE',
      message: 'end doit être strictement supérieur à start',
    });
  if (maxDurationSeconds !== undefined && e - s > maxDurationSeconds) {
    issues.push({ code: 'TIME_TOO_LONG', message: `durée supérieure à ${maxDurationSeconds} s` });
  }
  return issues;
}

/** Deux plages se chevauchent-elles (bornes ouvertes à droite) ? */
export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.startSeconds < b.endSeconds && b.startSeconds < a.endSeconds;
}
