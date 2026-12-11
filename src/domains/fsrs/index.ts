/**
 * FSRS Domain — Barrel Exports
 */

export { Rating } from './engine';
export { DEFAULT_FSRS_STATE } from './entities';
export type { FsrsState, FsrsReview, FsrsCardPhase } from './engine';
export type { IFsrsEngine } from './engine';
export { Sm2FallbackEngine } from './fallback-engine';
export { WasmFsrsEngine } from './wasm-engine';
export {
  TsFsrsEngine,
  resolveFsrsClock,
  sanitizeFsrsState,
  sanitizeRating,
} from './ts-fsrs-engine';
export {
  ReviewRatingButton,
  REVIEW_RATING_BUTTONS,
  ratingButtonToFsrsRating,
  ratingButtonToSm2Quality,
  ratingButtonI18nKey,
  buildReviewCompletedPayload,
} from './rating';
export {
  resolvePedagogyLocale,
  describeMemoryPhase,
  formatIntervalHuman,
  buildRatingPreviews,
  evaluateLearningAttempt,
  reconcileModalityReview,
  buildGentleBacklogPlan,
  type LearningModality,
  type PedagogyLocale,
  type MemoryPhaseKind,
  type MemoryPhaseSummary,
  type RatingIntervalPreview,
  type LearningAttemptSignals,
  type PedagogicalRecommendation,
  type BacklogRecordLike,
  type GentleBacklogPlan,
} from './pedagogy';
