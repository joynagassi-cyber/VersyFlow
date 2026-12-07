/**
 * TsFsrsEngine - Deterministic TypeScript adapter wrapping the ts-fsrs FSRS-5 library
 *
 * Guarantees:
 * 1. 100% deterministic for any injected `now` clock (`Date | number`).
 * 2. Preserves real FSRS-5 lifecycle fields (`cardState`, `lapses`, `learningSteps`,
 *    `lastReviewedAt`, `dueAt`) so `elapsed_days` reflects real time between reviews
 *    instead of resetting to 0 on every review.
 * 3. Preserves intra-day learning / relearning step due dates (`1 min`, `5 min`, `10 min`)
 *    when `scheduled_days === 0`.
 * 4. Defensively sanitizes legacy, partial, NaN, out-of-bounds, and future clock-skewed
 *    states without ever throwing.
 */

import { fsrs, createEmptyCard, type Card, type FSRS, type Grade } from 'ts-fsrs';
import { estimateRecall } from './retention';
import {
  Rating,
  type IFsrsEngine,
  type FsrsState,
  type FsrsReview,
  type FsrsCardPhase,
} from './engine';

const MS_PER_DAY = 86_400_000;
const DEFAULT_RETENTION = 0.9;
const MIN_RETENTION = 0.7;
const MAX_RETENTION = 0.97;

export function resolveFsrsClock(now?: Date | number): Date {
  if (now instanceof Date) {
    const ms = now.getTime();
    return Number.isFinite(ms) ? new Date(ms) : new Date();
  }
  if (typeof now === 'number' && Number.isFinite(now) && now > 0) {
    return new Date(now);
  }
  return new Date();
}

export function sanitizeRating(rating: Rating | number): Grade {
  if (!Number.isFinite(rating)) return 3 as Grade;
  const rounded = Math.round(rating);
  if (rounded <= 1) return 1 as Grade;
  if (rounded >= 4) return 4 as Grade;
  return rounded as Grade;
}

export interface SanitizedFsrsState extends FsrsState {
  cardState: FsrsCardPhase;
  lapses: number;
  learningSteps: number;
  lastReviewedAt: number | null;
  dueAt: number | null;
}

/**
 * Normalize any raw / legacy / partially-corrupted `FsrsState` into a valid
 * deterministic FSRS-5 state at `nowMs` (handling NaN, negative numbers, and
 * device clock skew where `lastReviewedAt > nowMs`).
 */
export function sanitizeFsrsState(
  raw: Partial<FsrsState> | null | undefined,
  nowMs: number,
): SanitizedFsrsState {
  const s = raw ?? {};

  const requestedRetention =
    typeof s.requestedRetention === 'number' &&
    Number.isFinite(s.requestedRetention) &&
    s.requestedRetention >= MIN_RETENTION &&
    s.requestedRetention <= MAX_RETENTION
      ? Number(s.requestedRetention.toFixed(4))
      : DEFAULT_RETENTION;

  const repetitions =
    typeof s.repetitions === 'number' && Number.isFinite(s.repetitions) && s.repetitions > 0
      ? Math.floor(s.repetitions)
      : 0;

  const lastInterval =
    typeof s.lastInterval === 'number' && Number.isFinite(s.lastInterval) && s.lastInterval > 0
      ? Math.max(0, s.lastInterval)
      : 0;

  const nextInterval =
    typeof s.nextInterval === 'number' && Number.isFinite(s.nextInterval) && s.nextInterval > 0
      ? Math.max(0, s.nextInterval)
      : 0;

  const rawStability =
    typeof s.stability === 'number' && Number.isFinite(s.stability) && s.stability > 0
      ? s.stability
      : 0;

  const isBrandNew = repetitions === 0 && rawStability === 0;

  // ts-fsrs requires stability > 0 whenever card.state !== State.New.
  // If a legacy/corrupted record has repetitions > 0 with missing/NaN stability,
  // recover a conservative positive stability floor so scheduling never throws.
  const stability = isBrandNew
    ? 0
    : rawStability > 0
      ? rawStability
      : Math.max(0.4, lastInterval || nextInterval || 0.4);

  const difficulty = isBrandNew
    ? 0
    : typeof s.difficulty === 'number' && Number.isFinite(s.difficulty) && s.difficulty > 0
      ? Math.min(10, Math.max(1, s.difficulty))
      : 5;

  const lapses =
    typeof s.lapses === 'number' && Number.isFinite(s.lapses) && s.lapses > 0
      ? Math.floor(s.lapses)
      : 0;

  const learningSteps =
    typeof s.learningSteps === 'number' && Number.isFinite(s.learningSteps) && s.learningSteps > 0
      ? Math.floor(s.learningSteps)
      : 0;

  let cardState: FsrsCardPhase;
  if (s.cardState === 0 || s.cardState === 1 || s.cardState === 2 || s.cardState === 3) {
    cardState = isBrandNew ? 0 : s.cardState;
  } else if (isBrandNew) {
    cardState = 0;
  } else if (lastInterval === 0 && nextInterval === 0) {
    cardState = lapses > 0 ? 3 : 1;
  } else {
    cardState = 2;
  }

  const fallbackElapsedDays =
    typeof s.elapsedDays === 'number' && Number.isFinite(s.elapsedDays) && s.elapsedDays > 0
      ? s.elapsedDays
      : 0;

  let lastReviewedAt: number | null = null;
  if (cardState !== 0) {
    if (
      typeof s.lastReviewedAt === 'number' &&
      Number.isFinite(s.lastReviewedAt) &&
      s.lastReviewedAt > 0
    ) {
      // Guard against device clock skew (never let lastReviewedAt sit in the future)
      lastReviewedAt = Math.min(nowMs, s.lastReviewedAt);
    } else if (fallbackElapsedDays > 0) {
      lastReviewedAt = Math.max(0, Math.round(nowMs - fallbackElapsedDays * MS_PER_DAY));
    } else {
      lastReviewedAt = nowMs;
    }
  }

  const realElapsedDays =
    lastReviewedAt != null ? Math.max(0, (nowMs - lastReviewedAt) / MS_PER_DAY) : fallbackElapsedDays;

  const recallProbability =
    stability > 0
      ? (estimateRecall(stability, realElapsedDays) ?? 0)
      : typeof s.recallProbability === 'number' && Number.isFinite(s.recallProbability)
        ? Math.min(1, Math.max(0, s.recallProbability))
        : 0;

  const dueAt =
    typeof s.dueAt === 'number' && Number.isFinite(s.dueAt) && s.dueAt > 0
      ? s.dueAt
      : lastReviewedAt != null && nextInterval > 0
        ? Math.round(lastReviewedAt + nextInterval * MS_PER_DAY)
        : null;

  return {
    stability,
    difficulty,
    recallProbability,
    lastInterval,
    nextInterval,
    elapsedDays: cardState === 0 ? 0 : fallbackElapsedDays,
    repetitions,
    requestedRetention,
    cardState,
    lapses,
    learningSteps,
    lastReviewedAt,
    dueAt,
  };
}

export class TsFsrsEngine implements IFsrsEngine {
  private readonly defaultScheduler: FSRS = fsrs();
  private readonly customSchedulers = new Map<number, FSRS>();

  private getScheduler(requestedRetention: number): FSRS {
    if (Math.abs(requestedRetention - DEFAULT_RETENTION) < 1e-4) {
      return this.defaultScheduler;
    }
    const key = Number(requestedRetention.toFixed(4));
    let cached = this.customSchedulers.get(key);
    if (!cached) {
      cached = fsrs({ request_retention: key });
      this.customSchedulers.set(key, cached);
    }
    return cached;
  }

  /** Map ts-fsrs Card -> domain FsrsState */
  private toFsrsState(
    card: Card,
    requestedRetention: number,
    reviewedAtMs: number | null,
  ): FsrsState {
    const dueMs = card.due instanceof Date ? card.due.getTime() : null;
    const liveElapsed =
      reviewedAtMs != null && card.last_review instanceof Date
        ? Math.max(0, (reviewedAtMs - card.last_review.getTime()) / MS_PER_DAY)
        : card.elapsed_days;

    return {
      stability: card.stability,
      difficulty: card.difficulty,
      recallProbability: estimateRecall(card.stability, liveElapsed) ?? 0,
      lastInterval: card.scheduled_days,
      nextInterval: card.scheduled_days,
      elapsedDays: card.elapsed_days,
      repetitions: card.reps,
      requestedRetention,
      cardState: (card.state as FsrsCardPhase) ?? 0,
      lapses: card.lapses,
      learningSteps: card.learning_steps,
      lastReviewedAt: card.last_review instanceof Date ? card.last_review.getTime() : reviewedAtMs,
      dueAt: dueMs,
    };
  }

  /** Map domain FsrsState -> ts-fsrs Card deterministically at `nowDate` */
  private fromFsrsState(state: FsrsState, nowDate: Date): { card: Card; sanitized: SanitizedFsrsState } {
    const nowMs = nowDate.getTime();
    const sanitized = sanitizeFsrsState(state, nowMs);

    if (sanitized.cardState === 0 || sanitized.stability <= 0) {
      return {
        card: createEmptyCard(nowDate),
        sanitized,
      };
    }

    const card: Card = {
      due: sanitized.dueAt != null ? new Date(sanitized.dueAt) : new Date(nowMs),
      stability: Math.max(0.1, sanitized.stability),
      difficulty: Math.min(10, Math.max(1, sanitized.difficulty)),
      elapsed_days: sanitized.elapsedDays,
      scheduled_days: sanitized.nextInterval,
      reps: sanitized.repetitions,
      lapses: sanitized.lapses,
      learning_steps: sanitized.learningSteps,
      state: sanitized.cardState,
      last_review:
        sanitized.lastReviewedAt != null ? new Date(sanitized.lastReviewedAt) : new Date(nowMs),
    };

    return { card, sanitized };
  }

  private runReviewSync(state: FsrsState, domainRating: Rating, now?: Date | number): FsrsReview {
    const nowDate = resolveFsrsClock(now);
    const nowMs = nowDate.getTime();
    const grade = sanitizeRating(domainRating);
    const { card, sanitized } = this.fromFsrsState(state, nowDate);
    const scheduler = this.getScheduler(sanitized.requestedRetention);

    const result = scheduler.next(card, nowDate, grade);
    const scheduledDays = Math.max(0, result.card.scheduled_days);
    const rawDueMs =
      result.card.due instanceof Date && Number.isFinite(result.card.due.getTime())
        ? result.card.due.getTime()
        : nowMs + scheduledDays * MS_PER_DAY;
    // Never schedule in the past relative to `now`
    const safeDueMs = Math.max(nowMs, rawDueMs);
    const outState = this.toFsrsState(
      { ...result.card, due: new Date(safeDueMs) },
      sanitized.requestedRetention,
      nowMs,
    );

    return {
      state: outState,
      due: new Date(safeDueMs),
      stability: result.card.stability,
      scheduledDays,
      recurring: result.card.state >= 1,
    };
  }

  async newState(_requestedRetries: number, now?: Date | number): Promise<FsrsState> {
    const nowDate = resolveFsrsClock(now);
    const card = createEmptyCard(nowDate);
    return this.toFsrsState(card, DEFAULT_RETENTION, null);
  }

  currentState(state: FsrsState, now?: Date | number): FsrsState {
    if (now === undefined) {
      return { ...state };
    }
    const nowMs = resolveFsrsClock(now).getTime();
    const sanitized = sanitizeFsrsState(state, nowMs);
    const realElapsedDays =
      sanitized.lastReviewedAt != null
        ? Math.max(0, (nowMs - sanitized.lastReviewedAt) / MS_PER_DAY)
        : sanitized.elapsedDays;
    return {
      ...sanitized,
      elapsedDays: Number(realElapsedDays.toFixed(4)),
      recallProbability:
        sanitized.stability > 0
          ? (estimateRecall(sanitized.stability, realElapsedDays) ?? 0)
          : sanitized.recallProbability,
    };
  }

  async review(
    state: FsrsState,
    domainRating: Rating,
    now?: Date | number,
  ): Promise<FsrsReview> {
    return this.runReviewSync(state, domainRating, now);
  }

  /**
   * Synchronously preview all 4 rating outcomes at `now` without mutating state.
   * Powers realistic, non-mechanical interval hints on every learning mode UI.
   */
  previewRatings(state: FsrsState, now?: Date | number): Record<Rating, FsrsReview> {
    const snapshot = resolveFsrsClock(now);
    return {
      [Rating.AGAIN]: this.runReviewSync(state, Rating.AGAIN, snapshot),
      [Rating.HARD]: this.runReviewSync(state, Rating.HARD, snapshot),
      [Rating.GOOD]: this.runReviewSync(state, Rating.GOOD, snapshot),
      [Rating.EASY]: this.runReviewSync(state, Rating.EASY, snapshot),
    };
  }

  explain(state: FsrsState, _rating: Rating): Record<string, string> {
    const pct = Math.round(state.recallProbability * 100);
    return {
      stability: `Stabilité: ${state.stability.toFixed(1)} jours avant oubli`,
      difficulty: `Difficulté: ${state.difficulty.toFixed(1)}/10`,
      recallProbability: `Probabilité de rappel: ${pct}%`,
    };
  }

  getDueItems(states: FsrsState[], now: Date): string[] {
    const nowMs = resolveFsrsClock(now).getTime();
    const dueIds: string[] = [];
    for (let i = 0; i < states.length; i++) {
      const s = states[i];
      if (!s) continue;
      if (typeof s.dueAt === 'number' && Number.isFinite(s.dueAt) && s.repetitions > 0) {
        if (s.dueAt <= nowMs) {
          dueIds.push(`item-${dueIds.length}`);
        }
        continue;
      }
      if (s.lastInterval > 0 && s.elapsedDays >= s.lastInterval) {
        dueIds.push(`item-${dueIds.length}`);
      }
    }
    return dueIds;
  }
}
