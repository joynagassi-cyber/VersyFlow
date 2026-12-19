import type { BibleReference, ContextAnalysis, SermonSegment, VideoSource } from './entities';
import type { DomainIssue } from './errors';
import { validateTimeRange } from './time-range';
import { isRightsClearedForPublication } from './video-source';

export interface CreateSermonSegmentInput {
  id: string;
  source: VideoSource;
  startSeconds: number;
  endSeconds: number;
  bibleReferences: BibleReference[];
  context: ContextAnalysis;
  maxDurationSeconds?: number;
  now: string;
}

export type CreateSermonSegmentResult =
  { ok: true; segment: SermonSegment } | { ok: false; issues: DomainIssue[] };

/** Valide et construit un segment (VM-103). Statut initial : draft. */
export function createSermonSegment(input: CreateSermonSegmentInput): CreateSermonSegmentResult {
  const issues: DomainIssue[] = [];
  if (!input.id.trim()) issues.push({ code: 'SEGMENT_ID_EMPTY', message: 'id requis' });

  issues.push(
    ...validateTimeRange(
      { startSeconds: input.startSeconds, endSeconds: input.endSeconds },
      input.maxDurationSeconds,
    ),
  );

  if (input.bibleReferences.length === 0) {
    issues.push({
      code: 'SEGMENT_NO_BIBLE_REF',
      message: 'au moins une référence biblique est requise',
    });
  }
  input.bibleReferences.forEach((r, i) => {
    if (!Number.isInteger(r.chapter) || r.chapter < 1) {
      issues.push({ code: 'REF_BAD_CHAPTER', message: `référence ${i}: chapitre invalide` });
    }
    if (
      !Number.isInteger(r.verseStart) ||
      !Number.isInteger(r.verseEnd) ||
      r.verseStart < 1 ||
      r.verseEnd < r.verseStart
    ) {
      issues.push({ code: 'REF_BAD_VERSES', message: `référence ${i}: versets invalides` });
    }
    if (!r.bookId.trim() || !r.translationId.trim()) {
      issues.push({
        code: 'REF_MISSING_IDS',
        message: `référence ${i}: livre ou traduction manquant`,
      });
    }
  });

  const c = input.context;
  if (!c.sermonPurpose.trim())
    issues.push({ code: 'CONTEXT_NO_PURPOSE', message: 'raison du passage requise' });
  if (!c.biblicalContext.trim())
    issues.push({ code: 'CONTEXT_NO_BIBLICAL', message: 'contexte biblique requis' });
  if (!(c.confidence >= 0 && c.confidence <= 1)) {
    issues.push({ code: 'CONTEXT_BAD_CONFIDENCE', message: 'confiance hors de [0, 1]' });
  }
  if (!c.provenanceRecordId.trim()) {
    issues.push({ code: 'CONTEXT_NO_PROVENANCE', message: "provenance de l'explication requise" });
  }

  if (issues.length) return { ok: false, issues };

  return {
    ok: true,
    segment: {
      id: input.id,
      sourceId: input.source.id,
      timeRange: { startSeconds: input.startSeconds, endSeconds: input.endSeconds },
      bibleReferences: input.bibleReferences.map((r) => ({ ...r })),
      context: { ...c, interpretationNotes: [...c.interpretationNotes] },
      reviewStatus: 'draft',
      contentVersion: 1,
      createdAt: input.now,
      updatedAt: input.now,
    },
  };
}

export interface PublicationCheck {
  publishable: boolean;
  issues: DomainIssue[];
}

/**
 * Gate de publication d'un segment (règles P3, P4, P5, P7, P8 de docs/39 §6).
 * Un segment n'est publiable que si sa source a des droits « cleared »,
 * que sa revue est « approved » et que sa revue humaine est faite si nécessaire.
 */
export function checkSegmentPublication(
  segment: SermonSegment,
  source: VideoSource,
): PublicationCheck {
  const issues: DomainIssue[] = [];
  if (segment.sourceId !== source.id) {
    issues.push({ code: 'PUB_SOURCE_MISMATCH', message: 'segment et source ne correspondent pas' });
  }
  if (!isRightsClearedForPublication(source)) {
    issues.push({
      code: 'PUB_RIGHTS_NOT_CLEARED',
      message: `droits « ${source.rightsStatus} » : publication refusée`,
    });
  }
  if (source.availability === 'unavailable') {
    issues.push({ code: 'PUB_SOURCE_UNAVAILABLE', message: 'source indisponible' });
  }
  issues.push(...validateTimeRange(segment.timeRange));
  if (!segment.context.provenanceRecordId.trim()) {
    issues.push({ code: 'PUB_NO_PROVENANCE', message: "provenance de l'explication manquante" });
  }
  if (segment.reviewStatus !== 'approved') {
    issues.push({
      code: 'PUB_NOT_APPROVED',
      message: `revue « ${segment.reviewStatus} » : non approuvée`,
    });
  }
  if (segment.context.reviewRequired && segment.reviewStatus !== 'approved') {
    issues.push({ code: 'PUB_REVIEW_REQUIRED', message: 'revue humaine requise' });
  }
  return { publishable: issues.length === 0, issues };
}
