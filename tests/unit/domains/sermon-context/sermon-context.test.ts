import { describe, it, expect } from 'vitest';
import {
  createVideoSource,
  sourceDedupeKey,
  validateTimeRange,
  rangesOverlap,
  canTransitionReview,
  allowedReviewTargets,
  createSermonSegment,
  checkSegmentPublication,
  type ContextAnalysis,
  type VideoSource,
  type BibleReference,
} from '@/domains/sermon-context';

const VALID_ID = 'dQw4w9WgXcQ';

function issueCodes(r: { ok: boolean; issues?: { code: string }[] }): string[] {
  return r.ok ? [] : (r.issues ?? []).map((i) => i.code);
}

function makeSource(overrides: Partial<VideoSource> = {}): VideoSource {
  const r = createVideoSource({ id: 'src-1', externalId: VALID_ID, provenanceRecordId: 'prov-1' });
  if (!r.ok) throw new Error('fixture invalide');
  return { ...r.source, rightsStatus: 'cleared', availability: 'available', ...overrides };
}

const REF: BibleReference = {
  translationId: 'lsg',
  bookId: 'rom',
  chapter: 8,
  verseStart: 28,
  verseEnd: 28,
};

const CTX: ContextAnalysis = {
  sermonPurpose: 'Répondre à la question des épreuves',
  preacherArgument: 'Dieu oriente toutes choses',
  biblicalContext: 'Fin du chapitre 8 sur l’amour de Dieu',
  learningTakeaway: 'Dieu agit pour le bien de ceux qui l’aiment',
  interpretationNotes: ['Ne dit pas que chaque événement est bon'],
  confidence: 0.9,
  reviewRequired: false,
  provenanceRecordId: 'prov-ctx-1',
};

describe('VideoSource (VM-102)', () => {
  it('crée une source YouTube normalisée', () => {
    const r = createVideoSource({ id: 's', externalId: VALID_ID, provenanceRecordId: 'p' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.source.provider).toBe('youtube');
      expect(r.source.canonicalUrl).toBe(`https://www.youtube.com/watch?v=${VALID_ID}`);
      expect(r.source.rightsStatus).toBe('unverified');
      expect(r.source.availability).toBe('unknown');
    }
  });

  it('refuse un identifiant YouTube invalide', () => {
    for (const bad of ['', 'short', 'way-too-long-id-here', 'bad id chars!']) {
      const r = createVideoSource({ id: 's', externalId: bad, provenanceRecordId: 'p' });
      expect(r.ok).toBe(false);
    }
  });

  it('refuse une source sans provenance', () => {
    const r = createVideoSource({ id: 's', externalId: VALID_ID, provenanceRecordId: '  ' });
    expect(r.ok).toBe(false);
    expect(issueCodes(r)).toContain('SOURCE_NO_PROVENANCE');
  });

  it('déduplique par fournisseur et identifiant externe', () => {
    const a = makeSource({ id: 'a' });
    const b = makeSource({ id: 'b' });
    expect(sourceDedupeKey(a)).toBe(sourceDedupeKey(b));
  });
});

describe('Validateurs temporels (VM-105)', () => {
  it('accepte une plage valide', () => {
    expect(validateTimeRange({ startSeconds: 0, endSeconds: 10 })).toEqual([]);
  });

  it.each([
    [{ startSeconds: -1, endSeconds: 10 }, 'TIME_NEGATIVE_START'],
    [{ startSeconds: 10, endSeconds: 10 }, 'TIME_EMPTY_RANGE'],
    [{ startSeconds: 20, endSeconds: 10 }, 'TIME_EMPTY_RANGE'],
    [{ startSeconds: Number.NaN, endSeconds: 10 }, 'TIME_NOT_FINITE'],
    [{ startSeconds: 0, endSeconds: Infinity }, 'TIME_NOT_FINITE'],
  ])('rejette %j', (range, code) => {
    expect(validateTimeRange(range).map((i) => i.code)).toContain(code);
  });

  it('applique une durée maximale', () => {
    expect(validateTimeRange({ startSeconds: 0, endSeconds: 120 }, 60).map((i) => i.code)).toEqual([
      'TIME_TOO_LONG',
    ]);
  });

  it('détecte le chevauchement avec bornes ouvertes à droite', () => {
    expect(
      rangesOverlap({ startSeconds: 0, endSeconds: 10 }, { startSeconds: 10, endSeconds: 20 }),
    ).toBe(false);
    expect(
      rangesOverlap({ startSeconds: 0, endSeconds: 11 }, { startSeconds: 10, endSeconds: 20 }),
    ).toBe(true);
  });
});

describe('Transitions de revue (VM-106)', () => {
  it('autorise le parcours nominal', () => {
    expect(canTransitionReview('draft', 'pending_review')).toBe(true);
    expect(canTransitionReview('pending_review', 'approved')).toBe(true);
    expect(canTransitionReview('approved', 'suspended')).toBe(true);
  });

  it('refuse de publier sans passer par la revue', () => {
    expect(canTransitionReview('draft', 'approved')).toBe(false);
    expect(canTransitionReview('rejected', 'approved')).toBe(false);
  });

  it('expose les cibles autorisées', () => {
    expect(allowedReviewTargets('pending_review')).toEqual(['approved', 'rejected']);
  });
});

describe('SermonSegment (VM-103)', () => {
  const base = {
    id: 'seg-1',
    source: makeSource(),
    startSeconds: 100,
    endSeconds: 160,
    bibleReferences: [REF],
    context: CTX,
    now: '2026-12-18T10:00:00Z',
  };

  it('crée un segment en statut draft', () => {
    const r = createSermonSegment(base);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.segment.reviewStatus).toBe('draft');
      expect(r.segment.sourceId).toBe('src-1');
      expect(r.segment.contentVersion).toBe(1);
    }
  });

  it('refuse un segment sans référence biblique', () => {
    const r = createSermonSegment({ ...base, bibleReferences: [] });
    expect(r.ok).toBe(false);
  });

  it('refuse des versets incohérents et une référence sans chapitre valide', () => {
    const r = createSermonSegment({
      ...base,
      bibleReferences: [
        { ...REF, verseStart: 30, verseEnd: 28 },
        { ...REF, chapter: 0 },
      ],
    });
    expect(r.ok).toBe(false);
    expect(issueCodes(r)).toEqual(expect.arrayContaining(['REF_BAD_VERSES', 'REF_BAD_CHAPTER']));
  });

  it('refuse une explication sans contexte biblique ni provenance', () => {
    const r = createSermonSegment({
      ...base,
      context: { ...CTX, biblicalContext: ' ', provenanceRecordId: '' },
    });
    expect(r.ok).toBe(false);
    expect(issueCodes(r)).toEqual(
      expect.arrayContaining(['CONTEXT_NO_BIBLICAL', 'CONTEXT_NO_PROVENANCE']),
    );
  });

  it('ne partage pas les tableaux avec l’entrée', () => {
    const notes = ['a'];
    const r = createSermonSegment({ ...base, context: { ...CTX, interpretationNotes: notes } });
    notes.push('b');
    if (r.ok) expect(r.segment.context.interpretationNotes).toEqual(['a']);
  });
});

describe('Gate de publication (règles P3–P8)', () => {
  function approvedSegment() {
    const r = createSermonSegment({
      id: 'seg-1',
      source: makeSource(),
      startSeconds: 100,
      endSeconds: 160,
      bibleReferences: [REF],
      context: CTX,
      now: 'now',
    });
    if (!r.ok) throw new Error('fixture invalide');
    return { ...r.segment, reviewStatus: 'approved' as const };
  }

  it('publie un segment approuvé dont la source est cleared', () => {
    const check = checkSegmentPublication(approvedSegment(), makeSource());
    expect(check.publishable).toBe(true);
  });

  it('bloque une source non vérifiée, restreinte ou rejetée', () => {
    for (const rightsStatus of ['unverified', 'restricted', 'rejected'] as const) {
      const check = checkSegmentPublication(approvedSegment(), makeSource({ rightsStatus }));
      expect(check.publishable).toBe(false);
      expect(check.issues.map((i) => i.code)).toContain('PUB_RIGHTS_NOT_CLEARED');
    }
  });

  it('bloque un segment non approuvé', () => {
    const seg = { ...approvedSegment(), reviewStatus: 'pending_review' as const };
    expect(checkSegmentPublication(seg, makeSource()).issues.map((i) => i.code)).toContain(
      'PUB_NOT_APPROVED',
    );
  });

  it('bloque une source indisponible', () => {
    const check = checkSegmentPublication(
      approvedSegment(),
      makeSource({ availability: 'unavailable' }),
    );
    expect(check.publishable).toBe(false);
  });

  it('bloque un segment rattaché à une autre source', () => {
    const check = checkSegmentPublication(approvedSegment(), makeSource({ id: 'autre' }));
    expect(check.issues.map((i) => i.code)).toContain('PUB_SOURCE_MISMATCH');
  });
});
