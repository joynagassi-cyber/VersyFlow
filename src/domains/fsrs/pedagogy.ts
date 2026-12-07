/**
 * FSRS Realistic Pedagogical Accompaniment Layer
 *
 * Bridges raw mathematical FSRS-5 scheduling with real human cognition across
 * every learning mode in VersyFlow
 * (`discover`, `cloze`, `flashcard`, `write`, `reference-recall`, `review`):
 * - Prevents mechanical interval inflation from passive / low-masking modes or
 *   rapid same-hour repetitions of the same verse.
 * - Recommends realistic ratings with clear, encouraging human explanations
 *   (while always leaving the final choice to the learner).
 * - Formats live rating interval previews (`5 min`, `1 j`, `4 j`, `11 j`).
 * - Builds compassionate "Reprise douce" triage plans when a learner returns
 *   after forgetting or missing several days.
 */

import { Rating, type FsrsReview, type FsrsState, type IFsrsEngine } from './engine';
import { TsFsrsEngine, resolveFsrsClock, sanitizeFsrsState } from './ts-fsrs-engine';
import { estimateRecall } from './retention';

export type LearningModality =
  | 'discover'
  | 'cloze'
  | 'flashcard'
  | 'write'
  | 'reference-recall'
  | 'review';
export type PedagogyLocale = 'fr' | 'en';
export type MemoryPhaseKind =
  | 'discovery'
  | 'anchoring'
  | 'consolidating'
  | 'deep'
  | 'reawakening';

const MS_PER_MINUTE = 60_000;
const MS_PER_HOUR = 3_600_000;
const MS_PER_DAY = 86_400_000;
const SAME_SESSION_COOLDOWN_MS = 6 * MS_PER_HOUR;

const sharedPreviewEngine = new TsFsrsEngine();

export function resolvePedagogyLocale(lang?: string | null): PedagogyLocale {
  if (!lang) return 'fr';
  return lang.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export interface MemoryPhaseSummary {
  kind: MemoryPhaseKind;
  badge: string;
  subtitle: string;
  recallPercent: number;
}

export function describeMemoryPhase(
  state: Partial<FsrsState> | null | undefined,
  now?: Date | number,
  localeInput?: string | null,
): MemoryPhaseSummary {
  const locale = resolvePedagogyLocale(localeInput);
  const nowMs = resolveFsrsClock(now).getTime();
  const s = sanitizeFsrsState(state, nowMs);

  const elapsedDays =
    s.lastReviewedAt != null ? Math.max(0, (nowMs - s.lastReviewedAt) / MS_PER_DAY) : s.elapsedDays;
  const liveRecall =
    s.stability > 0 ? (estimateRecall(s.stability, elapsedDays) ?? s.recallProbability) : 0;
  const recallPercent = s.repetitions === 0 ? 0 : Math.round(liveRecall * 100);

  if (s.repetitions === 0 || s.cardState === 0) {
    return {
      kind: 'discovery',
      badge: locale === 'fr' ? 'Premier ancrage' : 'First anchor',
      subtitle:
        locale === 'fr'
          ? 'Nouveau verset : un premier rappel court crée la trace initiale.'
          : 'New verse: a short first recall builds the initial memory trace.',
      recallPercent: 0,
    };
  }

  if (s.cardState === 3 || (s.lapses >= 1 && s.stability < 3) || liveRecall < 0.7) {
    return {
      kind: 'reawakening',
      badge: locale === 'fr' ? 'Réactivation douce' : 'Gentle reactivation',
      subtitle:
        locale === 'fr'
          ? "L'oubli fait partie de la mémoire : un rappel bref relance durablement la trace."
          : 'Forgetting is natural: one brief recall strongly reactivates the trace.',
      recallPercent,
    };
  }

  if (s.cardState === 1 || s.stability < 2.5) {
    return {
      kind: 'anchoring',
      badge: locale === 'fr' ? 'Ancrage court terme' : 'Short-term anchor',
      subtitle:
        locale === 'fr'
          ? 'Trace récente : un espacement court évite de repartir de zéro demain.'
          : 'Fresh trace: a short interval prevents starting over tomorrow.',
      recallPercent,
    };
  }

  if (s.stability < 21) {
    return {
      kind: 'consolidating',
      badge: locale === 'fr' ? 'Consolidation active' : 'Active consolidation',
      subtitle:
        locale === 'fr'
          ? `Mémoire en croissance (~${Math.max(1, Math.round(s.stability))} j de stabilité).`
          : `Growing memory (~${Math.max(1, Math.round(s.stability))}d stability).`,
      recallPercent,
    };
  }

  return {
    kind: 'deep',
    badge: locale === 'fr' ? 'Mémoire durable' : 'Deep memory',
    subtitle:
      locale === 'fr'
        ? `Ancrage profond (~${Math.round(s.stability)} j) : entretien léger et espacé.`
        : `Deep anchor (~${Math.round(s.stability)}d): light, well-spaced upkeep.`,
    recallPercent,
  };
}

/**
 * Format a scheduled `due` date relative to `now` in concise, non-mechanical human units.
 */
export function formatIntervalHuman(
  due: Date | number,
  now?: Date | number,
  localeInput?: string | null,
): string {
  const locale = resolvePedagogyLocale(localeInput);
  const nowMs = resolveFsrsClock(now).getTime();
  const dueMs = due instanceof Date ? due.getTime() : due;
  const deltaMs = Math.max(MS_PER_MINUTE, dueMs - nowMs);

  if (deltaMs < 55 * MS_PER_MINUTE) {
    const mins = Math.max(1, Math.round(deltaMs / MS_PER_MINUTE));
    return `${mins} min`;
  }

  if (deltaMs < 20 * MS_PER_HOUR) {
    const hours = Math.max(1, Math.round(deltaMs / MS_PER_HOUR));
    return `${hours} h`;
  }

  const days = Math.max(1, Math.round(deltaMs / MS_PER_DAY));
  if (days < 30) {
    return locale === 'fr' ? `${days} j` : `${days}d`;
  }

  if (days < 365) {
    const months = Math.max(1, Math.round(days / 30));
    return locale === 'fr' ? `${months} mois` : `${months}mo`;
  }

  const years = Number((days / 365).toFixed(1));
  return locale === 'fr' ? `${years} an${years >= 2 ? 's' : ''}` : `${years}yr`;
}

export interface RatingIntervalPreview {
  rating: Rating;
  label: string;
  intervalText: string;
  scheduledDays: number;
  dueAt: number;
}

/**
 * Deterministically compute the 4 human-readable interval previews for any card state.
 */
export function buildRatingPreviews(
  state: Partial<FsrsState> | null | undefined,
  options?: {
    engine?: IFsrsEngine;
    now?: Date | number;
    locale?: string | null;
    modality?: LearningModality;
    maskRatio?: number;
  },
): Record<Rating, RatingIntervalPreview> {
  const locale = resolvePedagogyLocale(options?.locale);
  const nowDate = resolveFsrsClock(options?.now);
  const nowMs = nowDate.getTime();
  const sanitized = sanitizeFsrsState(state, nowMs);
  const previewer = options?.engine?.previewRatings
    ? options.engine.previewRatings(sanitized, nowDate)
    : sharedPreviewEngine.previewRatings(sanitized, nowDate);

  const labels: Record<Rating, string> =
    locale === 'fr'
      ? {
          [Rating.AGAIN]: 'À revoir',
          [Rating.HARD]: 'Difficile',
          [Rating.GOOD]: 'Bon',
          [Rating.EASY]: 'Facile',
        }
      : {
          [Rating.AGAIN]: 'Again',
          [Rating.HARD]: 'Hard',
          [Rating.GOOD]: 'Good',
          [Rating.EASY]: 'Easy',
        };

  const out = {} as Record<Rating, RatingIntervalPreview>;
  for (const r of [Rating.AGAIN, Rating.HARD, Rating.GOOD, Rating.EASY] as const) {
    const reconciled = reconcileModalityReview({
      previousState: sanitized,
      rawReview: previewer[r],
      modality: options?.modality ?? 'review',
      rating: r,
      maskRatio: options?.maskRatio,
      now: nowDate,
    });
    out[r] = {
      rating: r,
      label: labels[r],
      intervalText: formatIntervalHuman(reconciled.due, nowMs, locale),
      scheduledDays: reconciled.scheduledDays,
      dueAt: reconciled.due.getTime(),
    };
  }
  return out;
}

export interface LearningAttemptSignals {
  modality: LearningModality;
  /** 0..1 word accuracy (for cloze / write) */
  accuracy?: number;
  /** Mask density 0..1 for cloze mode */
  maskRatio?: number;
  /** Number of hints / peeks used */
  hintsUsed?: number;
  /** Whether citation reference matched (for write mode) */
  referenceExact?: boolean;
  /** Count of repeated-word occurrences missed in the verse */
  repeatedOccurrenceMisses?: number;
  /** Recall latency in ms (for flashcard / review) */
  recallDurationMs?: number;
  /** Total word count of the verse */
  wordCount?: number;
  /** Number of times the flashcard was flipped back and forth */
  flipCount?: number;
}

export interface PedagogicalRecommendation {
  recommendedRating: Rating;
  headline: string;
  guidance: string;
  /** True when the exercise was low-effort recognition rather than full free recall */
  suggestDeeperMode: boolean;
}

/**
 * Evaluate concrete performance signals from any learning mode and produce a
 * realistic, non-mechanical rating recommendation + calm pedagogical guidance.
 */
export function evaluateLearningAttempt(
  signals: LearningAttemptSignals,
  localeInput?: string | null,
): PedagogicalRecommendation {
  const locale = resolvePedagogyLocale(localeInput);
  const accuracy = Math.min(1, Math.max(0, signals.accuracy ?? 1));
  const hintsUsed = Math.max(0, Math.floor(signals.hintsUsed ?? 0));
  const repeatedMisses = Math.max(0, Math.floor(signals.repeatedOccurrenceMisses ?? 0));

  if (signals.modality === 'discover') {
    return {
      recommendedRating: Rating.GOOD,
      headline:
        locale === 'fr' ? 'Lecture attentive terminée' : 'Attentive reading complete',
      guidance:
        locale === 'fr'
          ? 'Première empreinte posée. Passez en Masquer ou Écrire quand vous vous sentez prêt.'
          : 'Initial imprint set. Try Mask or Write whenever you feel ready.',
      suggestDeeperMode: true,
    };
  }

  if (signals.modality === 'cloze') {
    const maskRatio = Math.min(1, Math.max(0.1, signals.maskRatio ?? 0.4));

    if (accuracy < 0.6) {
      return {
        recommendedRating: Rating.AGAIN,
        headline:
          locale === 'fr' ? 'Consolidation courte conseillée' : 'Short consolidation advised',
        guidance:
          locale === 'fr'
            ? "Plusieurs mots clés échappent encore : c'est normal, un rappel rapproché va stabiliser le passage."
            : 'Several key words are still slippery — totally normal, a short revisit will steady them.',
        suggestDeeperMode: false,
      };
    }

    if (maskRatio <= 0.25) {
      return {
        recommendedRating: accuracy >= 0.85 && hintsUsed === 0 ? Rating.GOOD : Rating.HARD,
        headline:
          locale === 'fr' ? 'Bon rappel guidé (masquage léger)' : 'Good cued recall (light mask)',
        guidance:
          locale === 'fr'
            ? 'À 20 % de mots masqués, la reconnaissance aide beaucoup : passez à 60 % ou en mode Écrire pour ancrer durablement.'
            : 'At 20% masking, visual context helps a lot: step up to 60% or Write mode for lasting retention.',
        suggestDeeperMode: true,
      };
    }

    if (accuracy >= 0.95 && maskRatio >= 0.6 && hintsUsed === 0 && repeatedMisses === 0) {
      return {
        recommendedRating: Rating.EASY,
        headline:
          locale === 'fr' ? 'Rappel dense et sans hésitation' : 'High-density effortless recall',
        guidance:
          locale === 'fr'
            ? 'Les mots clés et leurs occurrences sont restitués avec aisance : on peut espacer sereinement.'
            : 'Key words and repeated occurrences came back effortlessly: safe to space out.',
        suggestDeeperMode: false,
      };
    }

    if (accuracy >= 0.82 && hintsUsed <= 1) {
      return {
        recommendedRating: Rating.GOOD,
        headline: locale === 'fr' ? 'Rappel solide' : 'Solid recall',
        guidance:
          repeatedMisses > 0
            ? locale === 'fr'
              ? 'Attention à un mot répété dans le verset : rythme Bon recommandé.'
              : 'Watch out for a repeated word occurrence in this verse: Good pace recommended.'
            : locale === 'fr'
              ? 'Bonne restitution globale : un espacement progressif consolidera la trace.'
              : 'Strong overall recall: progressive spacing will consolidate the trace.',
        suggestDeeperMode: false,
      };
    }

    return {
      recommendedRating: Rating.HARD,
      headline:
        locale === 'fr' ? 'Retrouvé avec effort' : 'Recalled with effort',
      guidance:
        locale === 'fr'
          ? 'Quelques hésitations subsistent : garder un intervalle prudent protège votre effort.'
          : 'A few hesitations remain: keeping a gentle interval protects your progress.',
      suggestDeeperMode: false,
    };
  }

  if (signals.modality === 'reference-recall') {
    // The reference itself is the retrieval cue; the produced text is compared
    // objectively (LCS / expected words). Effort sits between the flashcard
    // (self-rated recognition) and the write mode (fully unaided recall).
    if (accuracy >= 0.97 && repeatedMisses === 0 && hintsUsed === 0) {
      return {
        recommendedRating: Rating.EASY,
        headline:
          locale === 'fr'
            ? 'Verset restitué sans hésitation'
            : 'Verse recalled without hesitation',
        guidance:
          locale === 'fr'
            ? 'Depuis la seule référence, le texte est venu naturellement : un grand pas espacé est mérité.'
            : 'From the reference alone, the text came naturally: a wide, confident step.',
        suggestDeeperMode: false,
      };
    }

    if (accuracy >= 0.85) {
      return {
        recommendedRating: Rating.GOOD,
        headline:
          locale === 'fr'
            ? 'Rappel solide depuis la référence'
            : 'Solid recall from the reference',
        guidance:
          repeatedMisses > 0
            ? locale === 'fr'
              ? 'Attention à un mot répété dans le verset : rythme Bon recommandé.'
              : 'Watch out for a repeated word occurrence in this verse: Good pace recommended.'
            : locale === 'fr'
              ? 'Le texte est bien ancré : rythme Bon idéal pour consolider.'
              : 'The text is well anchored: Good pace fits best to consolidate.',
        suggestDeeperMode: false,
      };
    }

    if (accuracy >= 0.65) {
      return {
        recommendedRating: Rating.HARD,
        headline:
          locale === 'fr'
            ? 'Restitution partielle depuis la référence'
            : 'Partial recall from the reference',
        guidance:
          locale === 'fr'
            ? 'La référence guide bien, mais des passages manquent : Difficile maintient un accompagnement rapproché.'
            : 'The reference guides you, but some phrases are missing: Hard keeps supportive short spacing.',
        suggestDeeperMode: false,
      };
    }

    return {
      recommendedRating: Rating.AGAIN,
      headline:
        locale === 'fr'
          ? 'La référence parle, le texte résiste encore'
          : 'The reference speaks, the text resists for now',
        guidance:
          locale === 'fr'
            ? 'C’est le mode charnière : revoir brièvement le Masquer ou les Cartes va débloquer la suite.'
            : 'This is the hinge mode: a brief Mask or Cards pass will unlock it.',
        suggestDeeperMode: false,
      };
  }

  if (signals.modality === 'write') {
    const refOk = signals.referenceExact ?? true;

    if (accuracy >= 0.97 && refOk && repeatedMisses === 0 && hintsUsed === 0) {
      return {
        recommendedRating: Rating.EASY,
        headline:
          locale === 'fr' ? 'Restitution libre exemplaire' : 'Spotless free recall',
        guidance:
          locale === 'fr'
            ? 'Texte intégral et référence exacts sans indice : mémoire prête pour un grand pas.'
            : 'Full text and reference recalled without cues: ready for a wider interval.',
        suggestDeeperMode: false,
      };
    }

    if (accuracy >= 0.85) {
      return {
        recommendedRating: Rating.GOOD,
        headline: locale === 'fr' ? 'Très bonne restitution écrite' : 'Strong written recall',
        guidance: !refOk
          ? locale === 'fr'
            ? 'Le texte est bien là ; un petit coup d’œil sur la référence suffira.'
            : 'The verse text is solid; just double-check the citation reference.'
          : repeatedMisses > 0
            ? locale === 'fr'
              ? "Presque parfait — une occurrence d'un mot répété a glissé."
              : 'Nearly spotless — one occurrence of a repeated word slipped.'
            : locale === 'fr'
              ? 'L’essentiel est bien ancré : rythme Bon idéal.'
              : 'Core wording is well anchored: Good interval fits best.',
        suggestDeeperMode: false,
      };
    }

    if (accuracy >= 0.65) {
      return {
        recommendedRating: Rating.HARD,
        headline:
          locale === 'fr' ? 'Rappel partiel encourageant' : 'Encouraging partial recall',
        guidance:
          locale === 'fr'
            ? 'La trame est présente mais certains passages hésitent : Difficile maintient un accompagnement rapproché.'
            : 'The structure is there with a few gaps: Hard keeps supportive short spacing.',
        suggestDeeperMode: false,
      };
    }

    return {
      recommendedRating: Rating.AGAIN,
      headline:
        locale === 'fr' ? 'Étape normale d’apprentissage' : 'Natural learning step',
      guidance:
        locale === 'fr'
          ? 'Écrire de mémoire est le mode le plus exigeant : revoir brièvement ce verset va débloquer les passages flous.'
          : 'Free writing is the deepest test: a brief revisit now will clear up the fuzzy phrases.',
      suggestDeeperMode: false,
    };
  }

  // Flashcard / Spaced Review modality
  const words = Math.max(4, signals.wordCount ?? 16);
  const flips = Math.max(1, signals.flipCount ?? 1);
  const durationMs = Math.max(0, signals.recallDurationMs ?? 0);
  const comfortableMs = 1500 + words * 380;

  if (flips > 2) {
    return {
      recommendedRating: Rating.HARD,
      headline:
        locale === 'fr' ? 'Plusieurs vérifications effectuées' : 'Checked the card a few times',
      guidance:
        locale === 'fr'
          ? 'Choisir Difficile ou À revoir vous accompagnera sans brûler les étapes.'
          : 'Picking Hard or Again keeps spacing supportive without rushing.',
      suggestDeeperMode: false,
    };
  }

  if (durationMs > 0 && durationMs <= comfortableMs * 0.8 && flips === 1) {
    return {
      recommendedRating: Rating.GOOD,
      headline: locale === 'fr' ? 'Rappel fluide' : 'Smooth recall',
      guidance:
        locale === 'fr'
          ? 'Choisissez Facile si le verset était évident, ou Bon pour un rythme équilibré.'
          : 'Pick Easy if it felt effortless, or Good for a balanced pace.',
      suggestDeeperMode: false,
    };
  }

  if (durationMs > comfortableMs * 2.4) {
    return {
      recommendedRating: Rating.HARD,
      headline:
        locale === 'fr' ? 'Retrouvé après réflexion' : 'Retrieved after reflection',
      guidance:
        locale === 'fr'
          ? "L'effort de recherche renforce la mémoire, mais un intervalle Difficile consolidera mieux."
          : 'Effortful retrieval strengthens memory, and a Hard interval will steady it.',
      suggestDeeperMode: false,
    };
  }

  return {
    recommendedRating: Rating.GOOD,
    headline:
      locale === 'fr' ? 'Comment s’est passé votre rappel ?' : 'How did your recall feel?',
    guidance:
      locale === 'fr'
        ? "Soyez simplement honnête avec vous-même : l'algorithme s'adapte sans jamais pénaliser."
        : 'Simply answer honestly: the schedule adapts to you without any penalty.',
    suggestDeeperMode: false,
  };
}

export interface ReconcileModalityParams {
  previousState: Partial<FsrsState> | null | undefined;
  rawReview: FsrsReview;
  modality: LearningModality;
  rating: Rating;
  maskRatio?: number;
  now?: Date | number;
}

/**
 * Guard FSRS scheduling against unrealistic mechanical distortions:
 * 1. Honest lapses (`AGAIN`) are ALWAYS respected immediately in every mode.
 * 2. Passive reading (`discover`) cannot catapult a brand-new card into a multi-day
 *    `EASY` interval without active recall.
 * 3. Repeating a graduated multi-day `Review` card multiple times within the same
 *    6-hour window in lighter modes (`discover` or low-mask `cloze`) logs practice
 *    without mechanically multiplying long-term stability again.
 */
export function reconcileModalityReview(params: ReconcileModalityParams): FsrsReview {
  const nowDate = resolveFsrsClock(params.now);
  const nowMs = nowDate.getTime();
  const prev = sanitizeFsrsState(params.previousState, nowMs);
  const { rawReview, modality, rating } = params;

  // Lapses are always honored immediately so support arrives right away.
  if (rating === Rating.AGAIN) {
    return rawReview;
  }

  // Passive discovery mode on a brand-new card: cap initial interval to <= 1 day
  // so passive reading doesn't pretend long-term free recall was proven.
  if (modality === 'discover' && prev.repetitions === 0 && rawReview.scheduledDays > 1) {
    const dueMs = nowMs + MS_PER_DAY;
    return {
      ...rawReview,
      due: new Date(dueMs),
      scheduledDays: 1,
      stability: Math.min(rawReview.stability, 1.5),
      state: {
        ...rawReview.state,
        stability: Math.min(rawReview.state.stability, 1.5),
        lastInterval: 1,
        nextInterval: 1,
        dueAt: dueMs,
      },
    };
  }

  // Same-session cooldown on already-graduated Review cards for lighter modes:
  // prevents 4 clicks in 3 minutes from multiplying a 7-day interval into 60 days.
  const recentlyReviewedSameSession =
    prev.cardState === 2 &&
    prev.nextInterval >= 1 &&
    prev.lastReviewedAt != null &&
    nowMs - prev.lastReviewedAt >= 0 &&
    nowMs - prev.lastReviewedAt < SAME_SESSION_COOLDOWN_MS;

  const isLightMode =
    modality === 'discover' ||
    (modality === 'cloze' && (params.maskRatio ?? 0.4) < 0.6);

  if (recentlyReviewedSameSession && isLightMode && prev.dueAt != null && prev.dueAt > nowMs) {
    return {
      state: {
        ...prev,
        repetitions: prev.repetitions + 1,
        lastReviewedAt: nowMs,
      },
      due: new Date(prev.dueAt),
      stability: prev.stability,
      scheduledDays: prev.nextInterval,
      recurring: true,
    };
  }

  return rawReview;
}

export interface BacklogRecordLike {
  id: string;
  reference: string;
  fsrsState: FsrsState;
  nextReviewAt: number | null;
  lastReviewedAt: number | null;
}

export interface GentleBacklogPlan<T extends BacklogRecordLike = BacklogRecordLike> {
  needsGentleMode: boolean;
  totalDue: number;
  recommendedBatchSize: number;
  maxOverdueDays: number;
  estimatedMinutes: number;
  headline: string;
  reassurance: string;
  ctaLabel: string;
  prioritizedSlice: T[];
}

/**
 * Build a compassionate "Reprise douce" plan when a learner has accumulated
 * an overdue backlog (> 5 verses or >= 3 days overdue) so they feel accompanied,
 * never crushed by a wall of due items.
 */
export function buildGentleBacklogPlan<T extends BacklogRecordLike>(
  dueRecords: T[],
  now?: Date | number,
  localeInput?: string | null,
  comfortableCap = 4,
): GentleBacklogPlan<T> {
  const locale = resolvePedagogyLocale(localeInput);
  const nowMs = resolveFsrsClock(now).getTime();
  const totalDue = dueRecords.length;
  const safeCap = Math.max(2, Math.min(6, comfortableCap));

  let maxOverdueDays = 0;
  for (const r of dueRecords) {
    if (r.nextReviewAt != null && r.nextReviewAt < nowMs) {
      const overdue = (nowMs - r.nextReviewAt) / MS_PER_DAY;
      if (overdue > maxOverdueDays) maxOverdueDays = overdue;
    }
  }
  const roundedOverdue = Math.floor(maxOverdueDays);
  const needsGentleMode = totalDue > safeCap + 1 || (totalDue >= 3 && roundedOverdue >= 3);

  if (totalDue === 0) {
    return {
      needsGentleMode: false,
      totalDue: 0,
      recommendedBatchSize: 0,
      maxOverdueDays: 0,
      estimatedMinutes: 0,
      headline: locale === 'fr' ? 'Tout est paisible' : 'All caught up',
      reassurance:
        locale === 'fr'
          ? 'Aucun verset ne demande de révision immédiate.'
          : 'No verses need immediate review right now.',
      ctaLabel: locale === 'fr' ? 'Continuer' : 'Continue',
      prioritizedSlice: [],
    };
  }

  // Score each due record:
  // 1) Pick 1 high-stability "confidence anchor" first so the session starts warmly.
  // 2) Fill remaining slots with "saveable fragile" verses (R between 0.55 and 0.88)
  //    before total re-acquisitions.
  const enriched = dueRecords.map((record) => {
    const s = sanitizeFsrsState(record.fsrsState, nowMs);
    const elapsed =
      record.lastReviewedAt != null
        ? Math.max(0, (nowMs - record.lastReviewedAt) / MS_PER_DAY)
        : s.elapsedDays;
    const recall = s.stability > 0 ? (estimateRecall(s.stability, elapsed) ?? 0.5) : 0.5;
    const saveabilityDistance = Math.abs(recall - 0.76);
    return { record, stability: s.stability, recall, saveabilityDistance };
  });

  const sortedByConfidence = [...enriched].sort(
    (a, b) => b.stability - a.stability || b.recall - a.recall,
  );
  const anchor = sortedByConfidence[0];
  const rest = enriched
    .filter((item) => item.record.id !== anchor.record.id)
    .sort(
      (a, b) =>
        a.saveabilityDistance - b.saveabilityDistance ||
        (a.record.nextReviewAt ?? 0) - (b.record.nextReviewAt ?? 0),
    );

  const batchSize = needsGentleMode ? Math.min(totalDue, safeCap) : totalDue;
  const prioritizedSlice = [anchor, ...rest].slice(0, batchSize).map((x) => x.record);
  const estimatedMinutes = Math.max(1, Math.ceil((batchSize * 38) / 60));

  const headline =
    locale === 'fr'
      ? roundedOverdue >= 3
        ? 'Heureux de vous retrouver — reprenons tout doucement'
        : `Reprise douce · ${batchSize} versets choisis sur ${totalDue}`
      : roundedOverdue >= 3
        ? 'Welcome back — let’s ease back in gently'
        : `Gentle session · ${batchSize} verses picked out of ${totalDue}`;

  const reassurance =
    locale === 'fr'
      ? `Inutile de tout réviser d'un seul bloc : ${batchSize} versets (~${estimatedMinutes} min) suffisent aujourd'hui. Les ${Math.max(0, totalDue - batchSize)} autres attendront sereinement.`
      : `No need to clear everything at once: ${batchSize} verses (~${estimatedMinutes} min) is plenty for today. The remaining ${Math.max(0, totalDue - batchSize)} will wait calmly.`;

  const ctaLabel =
    locale === 'fr'
      ? `Reprise douce (${batchSize} versets · ~${estimatedMinutes} min)`
      : `Gentle start (${batchSize} verses · ~${estimatedMinutes} min)`;

  return {
    needsGentleMode,
    totalDue,
    recommendedBatchSize: batchSize,
    maxOverdueDays: roundedOverdue,
    estimatedMinutes,
    headline,
    reassurance,
    ctaLabel,
    prioritizedSlice,
  };
}
