import type { ReviewStatus } from './entities';

/**
 * Transitions de statut de revue (VM-106). Proposition de Sprint 1, à valider avec ADR-VM-009.
 * Toute transition absente de cette table est refusée.
 */
export const REVIEW_TRANSITIONS: Readonly<Record<ReviewStatus, readonly ReviewStatus[]>> = {
  draft: ['pending_review'],
  pending_review: ['approved', 'rejected'],
  rejected: ['draft'],
  approved: ['suspended', 'expired'],
  suspended: ['approved', 'expired'],
  expired: ['draft'],
};

export function canTransitionReview(from: ReviewStatus, to: ReviewStatus): boolean {
  return REVIEW_TRANSITIONS[from].includes(to);
}

export function allowedReviewTargets(from: ReviewStatus): readonly ReviewStatus[] {
  return REVIEW_TRANSITIONS[from];
}
