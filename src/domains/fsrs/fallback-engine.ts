/**
 * Fallback SM-2 Engine (JavaScript)
 * Simple spaced repetition algorithm as backup when WASM/Rust unavailable
 * See docs/13-fsrs-domain.md section "Fallback SM-2 en JS"
 */

import type { IFsrsEngine, FsrsState, FsrsReview } from '.';
import { Rating, DEFAULT_FSRS_STATE } from '.';

export class Sm2FallbackEngine implements IFsrsEngine {
  newState(_requestedRetries = 0, now?: Date | number): Promise<FsrsState> {
    void now;
    return Promise.resolve({ ...DEFAULT_FSRS_STATE });
  }

  currentState(state: FsrsState): FsrsState {
    return { ...state };
  }

  review(state: FsrsState, rating: Rating, now?: Date | number): Promise<FsrsReview> {
    const nowMs =
      now instanceof Date
        ? now.getTime()
        : typeof now === 'number' && Number.isFinite(now)
          ? now
          : Date.now();
    // Classic SM-2 algorithm (simpler but functional fallback)
    const currentDifficulty = Number.isFinite(state.difficulty) ? state.difficulty : 5;
    const currentInterval =
      Number.isFinite(state.lastInterval) && state.lastInterval > 0 ? state.lastInterval : 1;
    const safeRating = Math.min(4, Math.max(1, Math.round(Number.isFinite(rating) ? rating : 3)));

    // Update difficulty: harder ratings increase difficulty
    const newDifficulty = Math.max(
      0,
      Math.min(10, currentDifficulty - 1.3 + (4 - safeRating) * 0.5),
    );

    // Calculate new interval based on rating
    let newInterval: number;
    if (safeRating === Rating.AGAIN) {
      // Reset to 1 day
      newInterval = 1;
    } else if (currentInterval === 0 || currentInterval < 1) {
      // First review or near-zero → 1 day
      newInterval = 1;
    } else if (safeRating === Rating.EASY) {
      // Maximum boost × 3.0
      newInterval = Math.max(1, Math.round(currentInterval * 3.0));
    } else if (safeRating === Rating.HARD) {
      // Moderate boost × 1.2
      newInterval = Math.max(1, Math.round(currentInterval * 1.2));
    } else {
      // GOOD — standard boost × 1.5
      newInterval = Math.max(1, Math.round(currentInterval * 1.5));
    }

    // Calculate new stability (approximate)
    const stabilityMultiplier =
      safeRating === Rating.EASY
        ? 3.0
        : safeRating === Rating.GOOD
          ? 2.5
          : safeRating === Rating.HARD
            ? 1.0
            : 0.1;
    const baseStability =
      Number.isFinite(state.stability) && state.stability > 0 ? state.stability : 1;
    const newStability = Math.max(0.1, baseStability * stabilityMultiplier);
    const dueMs = nowMs + newInterval * 86400000;

    const newState: FsrsState = {
      stability: newStability,
      difficulty: newDifficulty,
      recallProbability: Math.max(0.5, 1 - (newDifficulty - 5) * 0.05),
      lastInterval: currentInterval,
      nextInterval: newInterval,
      elapsedDays: newInterval,
      repetitions: (Number.isFinite(state.repetitions) ? state.repetitions : 0) + 1,
      requestedRetention: state.requestedRetention || 0.9,
      cardState: safeRating === Rating.AGAIN ? 3 : 2,
      lapses: (state.lapses ?? 0) + (safeRating === Rating.AGAIN ? 1 : 0),
      lastReviewedAt: nowMs,
      dueAt: dueMs,
    };

    return Promise.resolve({
      state: newState,
      due: new Date(dueMs),
      stability: newStability,
      scheduledDays: newInterval,
      recurring: true,
    });
  }

  explain(state: FsrsState, _rating: Rating): Record<string, string> {
    return {
      stability: `Stabilité: ${state.stability.toFixed(1)} jours avant oubli`,
      difficulty: `Difficulté: ${state.difficulty.toFixed(1)}/10`,
      interval: `Prochain rappel: dans ${state.nextInterval} jour${state.nextInterval > 1 ? 's' : ''}`,
      recallProbability: `Probabilité de rappel: ${(state.recallProbability * 100).toFixed(0)}%`,
    };
  }

  getDueItems(states: FsrsState[], now: Date): string[] {
    // In real implementation, each state would have an ID
    // For now, return IDs of states where nextReviewAt <= now
    return states.filter((s) => s.elapsedDays >= s.nextInterval).map(() => 'placeholder'); // Real IDs come from MemorizationRecord
  }
}
