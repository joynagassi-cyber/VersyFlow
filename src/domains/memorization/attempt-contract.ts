import type { LearningModality, Rating } from '@/domains/fsrs';

/** A pedagogical classification, not a mandatory sequence of activities. */
export type ActivityFamily = 'recall' | 'reconstruct' | 'verify' | 'anchor';
/**
 * Optional, versioned observations attached to a review log. Missing values are
 * unknown, not zero or success. This is not an authorization or sync model.
 */
export interface AttemptEvidenceV1 {
  version: 1;
  activity: LearningModality | null;
  family: ActivityFamily | null;
  translationId: string;
  profileId: string;
  /** Local interaction grouping only; not a persisted resumable session. */
  sessionId: string | null;
  startedAt: number | null;
  completedAt: number;
  hintsUsed: number | null;
  /** How the answer was shown, when tracked; not a count of hints. */
  answerReveal: 'manual' | 'automatic' | null;
  /** Feedback screens seen before retrying in this mounted activity; null or absent if untracked. */
  priorFeedbackViews?: number | null;
  /** Portion masked in a cloze exercise; not a count of hints. */
  maskRatio: number | null;
  objective: {
    /** LCS / expected words for writing and reference-recall, correct blanks / blanks for cloze. */
    score: number | null;
    scoreKind: 'written-lcs' | 'cloze-accuracy' | 'reference-lcs' | null;
    /** Null when not applicable — e.g. the reference is the cue, not a recall item. */
    referenceCorrect: boolean | null;
  };
  /** Null when no difficulty choice was made, e.g. initial discovery. */
  subjectiveRating: Rating | null;
  fsrsRating: Rating;
}

export function activityFamily(modality?: LearningModality): ActivityFamily | null {
  switch (modality) {
    case 'discover':
      return 'anchor';
    case 'cloze':
      return 'reconstruct';
    case 'flashcard':
    case 'reference-recall':
    case 'review':
      return 'recall';
    case 'write':
      return 'verify';
    default:
      return null;
  }
}
