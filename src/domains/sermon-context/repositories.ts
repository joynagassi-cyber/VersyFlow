import type { PublicationReview, SermonSegment, VideoSource } from './entities';

/**
 * Contrats de repository (VM-104). Types seulement : les implémentations
 * vivront dans src/infrastructure/ (Sprint 2+), jamais dans le domaine.
 */
export interface VideoSourceRepository {
  getById(id: string): Promise<VideoSource | null>;
  findByDedupeKey(key: string): Promise<VideoSource | null>;
  save(source: VideoSource): Promise<void>;
}

export interface SegmentRepository {
  getById(id: string): Promise<SermonSegment | null>;
  listBySource(sourceId: string): Promise<SermonSegment[]>;
  listPublished(): Promise<SermonSegment[]>;
  save(segment: SermonSegment): Promise<void>;
}

export interface PublicationReviewRepository {
  listForSegment(segmentId: string): Promise<PublicationReview[]>;
  append(review: PublicationReview): Promise<void>;
}
