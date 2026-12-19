import type { Availability, RightsStatus, VideoSource } from './entities';
import type { DomainIssue } from './errors';

// Identifiant vidéo YouTube : 11 caractères [A-Za-z0-9_-]. Le domaine ne parse pas d'URL :
// l'adaptateur (hors domaine) extrait et normalise l'identifiant.
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export interface CreateVideoSourceInput {
  id: string;
  externalId: string;
  provenanceRecordId: string;
  rightsStatus?: RightsStatus;
  availability?: Availability;
  lastCheckedAt?: string;
}

export type CreateVideoSourceResult =
  | { ok: true; source: VideoSource }
  | { ok: false; issues: DomainIssue[] };

export function createVideoSource(input: CreateVideoSourceInput): CreateVideoSourceResult {
  const issues: DomainIssue[] = [];
  if (!input.id.trim()) issues.push({ code: 'SOURCE_ID_EMPTY', message: 'id requis' });
  if (!YOUTUBE_ID.test(input.externalId)) {
    issues.push({ code: 'SOURCE_BAD_EXTERNAL_ID', message: 'identifiant YouTube invalide' });
  }
  if (!input.provenanceRecordId.trim()) {
    issues.push({ code: 'SOURCE_NO_PROVENANCE', message: 'dossier de provenance requis' });
  }
  if (issues.length) return { ok: false, issues };

  return {
    ok: true,
    source: {
      id: input.id,
      provider: 'youtube',
      externalId: input.externalId,
      canonicalUrl: buildCanonicalUrl(input.externalId),
      availability: input.availability ?? 'unknown',
      rightsStatus: input.rightsStatus ?? 'unverified',
      provenanceRecordId: input.provenanceRecordId,
      lastCheckedAt: input.lastCheckedAt,
    },
  };
}

/** Clé de déduplication : deux sources identiques ne créent pas de doublon (spec M01). */
export function sourceDedupeKey(source: Pick<VideoSource, 'provider' | 'externalId'>): string {
  return `${source.provider}:${source.externalId}`;
}

export function buildCanonicalUrl(externalId: string): string {
  return `https://www.youtube.com/watch?v=${externalId}`;
}

/** Une source non vérifiée, restreinte ou rejetée ne peut pas être publiée (spec M01). */
export function isRightsClearedForPublication(source: Pick<VideoSource, 'rightsStatus'>): boolean {
  return source.rightsStatus === 'cleared';
}
