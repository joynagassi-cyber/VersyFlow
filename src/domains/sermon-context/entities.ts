/**
 * Sermon Context — entités du domaine Verse Moments (Sprint 1, brouillon).
 *
 * Statut : BROUILLON non intégré. Les contrats suivent docs/38-verse-moments.md §6.
 * Ce module ne dépend ni de React/Ionic/Capacitor, ni de YouTube, ni d'un fournisseur IA.
 */

export type ReviewStatus =
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'suspended'
  | 'expired';

export type RightsStatus = 'unverified' | 'cleared' | 'restricted' | 'rejected';

export type Availability = 'available' | 'unavailable' | 'unknown';

export interface VideoSource {
  id: string;
  provider: 'youtube';
  externalId: string;
  canonicalUrl: string;
  availability: Availability;
  rightsStatus: RightsStatus;
  provenanceRecordId: string;
  lastCheckedAt?: string;
}

export interface BibleReference {
  translationId: string;
  bookId: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
}

export interface ContextAnalysis {
  sermonPurpose: string;
  preacherArgument: string;
  biblicalContext: string;
  learningTakeaway: string;
  interpretationNotes: string[];
  confidence: number;
  reviewRequired: boolean;
  provenanceRecordId: string;
}

export interface TimeRange {
  startSeconds: number;
  endSeconds: number;
}

export interface SermonSegment {
  id: string;
  sourceId: string;
  timeRange: TimeRange;
  bibleReferences: BibleReference[];
  context: ContextAnalysis;
  reviewStatus: ReviewStatus;
  contentVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicationReview {
  id: string;
  segmentId: string;
  status: ReviewStatus;
  reviewerId?: string;
  reason?: string;
  reviewedAt?: string;
}

export type LearningAction = 'view' | 'save' | 'recall' | 'review';

export interface LearningLink {
  segmentId: string;
  bibleReference: BibleReference;
  learningAction: LearningAction;
}
