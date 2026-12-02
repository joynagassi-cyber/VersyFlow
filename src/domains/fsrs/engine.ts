/**
 * IFsrsEngine Interface (Port)
 * Abstraction layer for FSRS engine - enables swapping WASM/Rust ↔ JS fallback
 * See docs/13-fsrs-domain.md and docs/09-architecture.md
 */

export enum Rating {
  AGAIN = 1,   // Forgot / didn't recall at all
  HARD = 2,    // Recall with difficulty
  GOOD = 3,    // Recall correctly and smoothly
  EASY = 4,    // Recall effortlessly
}

/** FSRS-5 card lifecycle phase: 0=New, 1=Learning, 2=Review, 3=Relearning */
export type FsrsCardPhase = 0 | 1 | 2 | 3;

export interface FsrsState {
  /** Days until P(recall) = requestedRetention */
  stability: number;
  /** 0-10 scale, higher = harder */
  difficulty: number;
  /** Current recall probability at last review / evaluation */
  recallProbability: number;
  /** Days since last review (0 for new) */
  lastInterval: number;
  /** Predicted days until next review */
  nextInterval: number;
  /** Days since creation or last review */
  elapsedDays: number;
  /** Total review count */
  repetitions: number;
  /** Target retention (default 0.9) */
  requestedRetention: number;
  /** Optional FSRS-5 card lifecycle state: 0=New, 1=Learning, 2=Review, 3=Relearning */
  cardState?: FsrsCardPhase;
  /** Optional cumulative lapse count (AGAIN on graduated Review cards) */
  lapses?: number;
  /** Optional intra-day learning / relearning step index */
  learningSteps?: number;
  /** Optional deterministic epoch ms of the previous review */
  lastReviewedAt?: number | null;
  /** Optional deterministic epoch ms when the next review is due */
  dueAt?: number | null;
}

export interface FsrsReview {
  /** Updated state after review */
  state: FsrsState;
  /** Next review date (intra-day learning step or multi-day review) */
  due: Date;
  /** New stability in days */
  stability: number;
  /** New scheduled interval in days */
  scheduledDays: number;
  /** Is this a recurring review item? */
  recurring: boolean;
}

/**
 * Core FSRS engine interface.
 * Implementations:
 * - WasmFsrsEngine (Rust/WASM) — optional bridge
 * - TsFsrsEngine (TypeScript FSRS-5) — deterministic primary
 * - Sm2FallbackEngine (JavaScript) — backup
 */
export interface IFsrsEngine {
  /** Create a new FSRS state for a new verse (deterministic at optional `now`) */
  newState(requestedRetries: number, now?: Date | number): Promise<FsrsState>;

  /** Get the current FSRS state without mutating input (optionally evaluated at `now`) */
  currentState(state: FsrsState, now?: Date | number): FsrsState;

  /** Process a review rating at deterministic clock `now` and return updated state + due date */
  review(state: FsrsState, rating: Rating, now?: Date | number): Promise<FsrsReview>;

  /** Preview all 4 rating outcomes deterministically at `now` without mutating state */
  previewRatings?(state: FsrsState, now?: Date | number): Record<Rating, FsrsReview>;

  /** Explain what each parameter means for UI tooltips */
  explain(state: FsrsState, rating: Rating): Record<string, string>;

  /** Get IDs of verses needing review based on `now` */
  getDueItems(states: FsrsState[], now: Date): string[];
}
