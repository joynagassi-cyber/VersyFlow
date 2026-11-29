import { fsrs } from 'ts-fsrs';

// Same library and default parameters as the production TsFsrsEngine.
const model = fsrs();
/** Probability, not a measured score. Unknown stability is not 0% recall. */
export function estimateRecall(
  stability: number,
  elapsedDays: number,
): number | null {
  if (
    !Number.isFinite(stability) ||
    stability <= 0 ||
    !Number.isFinite(elapsedDays) ||
    elapsedDays < 0
  )
    return null;
  return Math.max(
    0,
    Math.min(1, model.forgetting_curve(elapsedDays, stability)),
  );
}
