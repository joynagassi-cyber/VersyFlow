/**
 * ModeMask — le rappel par mots masqués, en saisie réelle (E).
 *
 * Connecté de bout en bout au moteur FSRS-5 et au suivi des occurrences de mots :
 *  1. Chaque mot masqué est une vraie case à remplir (`.mem-mask-input`).
 *  2. Trois paliers progressifs (`1/3`, `2/3`, `1`), avec priorité aux indices
 *     les plus oubliés (`forgottenFirst` alimenté par `wordPerformance`).
 *  3. Ignore proprement les jetons de pure ponctuation isolée (« , » , —) lors
 *     du masquage automatique afin de ne jamais piéger l'apprenant.
 *  4. Distingue chaque occurrence d'un mot répété par son indice exact `index`,
 *     propose une recommandation FSRS réaliste selon la densité de masquage,
 *     affiche les prochains intervalles réels et enregistre la performance mot à mot.
 */

import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  ArrowRight01Icon as ArrowRight,
  CheckIcon as Check,
  MinusSignIcon as Minus,
  PlusSignIcon as Plus,
  RefreshIcon as Refresh,
  SparklesIcon as Sparkles,
} from '@/components/ui/solar-icons';
import { RatingBar } from '@/components/ui/RatingBar';
import { cn } from '@/lib/utils';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { getComparisonEngine } from '@/services/recall-comparison-service';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import {
  Rating as FsrsRating,
  buildRatingPreviews,
  evaluateLearningAttempt,
} from '@/domains/fsrs';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';
import type { WordAttemptObservation } from '@/services/local-memorization-service';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';

export interface ModeMaskProps {
  text: string;
  referenceLabel: string;
  /** Existing record (used to seed the "auto" mask with the
   *  most-forgotten words of this verse, when available). */
  record?: MemorizationRecord | null;
  onRate?: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
  onNextMode?: () => void;
}

type MaskMode = 'auto' | 'manual';

/** Trois paliers : le verset se masque progressivement, jamais d'un coup. */
export const MASK_LEVELS = [1 / 3, 2 / 3, 1] as const;
export type MaskLevel = 1 | 2 | 3;

/** Nombre de mots à retrouver pour un niveau donné (au moins un). */
export function maskedCountFor(level: MaskLevel, wordTotal: number): number {
  if (wordTotal <= 0) return 0;
  const ratio = MASK_LEVELS[level - 1];
  return Math.min(wordTotal, Math.max(1, Math.round(wordTotal * ratio)));
}

/**
 * Répartit `count` indices sur `total` de façon régulière : les mots masqués
 * ne s'agglutinent jamais en début de verset. Les indices prioritaires
 * (mots les plus oubliés) passent devant, sans doublon.
 */
export function spreadMaskedIndices(
  count: number,
  total: number,
  priority: number[] = [],
): number[] {
  if (count <= 0 || total <= 0) return [];
  if (count >= total) return Array.from({ length: total }, (_, index) => index);

  const picked: number[] = [];
  const seen = new Set<number>();
  for (const index of priority) {
    if (picked.length >= count) break;
    if (index >= 0 && index < total && !seen.has(index)) {
      seen.add(index);
      picked.push(index);
    }
  }
  if (picked.length >= count) return picked.sort((a, b) => a - b);

  let cursor = 0;
  while (picked.length < count && cursor < total) {
    const index = Math.round((cursor * (total - 1)) / Math.max(1, count - 1));
    if (!seen.has(index)) {
      seen.add(index);
      picked.push(index);
    }
    cursor += 1;
  }
  for (let index = 0; picked.length < count && index < total; index += 1) {
    if (!seen.has(index)) {
      seen.add(index);
      picked.push(index);
    }
  }
  return picked.sort((a, b) => a - b);
}

/** Indices des mots les plus souvent oubliés, du plus oublié au moins oublié. */
function forgottenFirst(record: MemorizationRecord | null | undefined): number[] {
  if (!record?.wordPerformance?.length) return [];
  return [...record.wordPerformance]
    .filter((entry) => entry.failedRecalls > 0)
    .sort(
      (a, b) =>
        b.failedRecalls / Math.max(1, (b.correctRecalls ?? 0) + b.failedRecalls) -
          a.failedRecalls / Math.max(1, (a.correctRecalls ?? 0) + a.failedRecalls) ||
        b.failedRecalls - a.failedRecalls,
    )
    .map((entry) => entry.wordIndex);
}

interface WordCheck {
  index: number;
  expected: string;
  normalizedKey: string;
  given: string;
  correct: boolean;
}

export function ModeMask({
  text,
  referenceLabel,
  record,
  onRate,
  onRecommendNext,
  onNextMode,
}: ModeMaskProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const startedAtRef = useRef<number>(Date.now());

  const [maskMode, setMaskMode] = useState<MaskMode>('auto');
  const [level, setLevel] = useState<MaskLevel>(1);
  const [manualMasked, setManualMasked] = useState<Set<number>>(new Set());
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checks, setChecks] = useState<WordCheck[] | null>(null);
  const [priorFeedbackViews, setPriorFeedbackViews] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedRating, setSavedRating] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const comparisonEngine = useMemo(() => getComparisonEngine(), []);

  // Indices contenant de vrais caractères lexicaux (exclut « , » ou — isolés)
  const lexicalIndices = useMemo(() => {
    const valid: number[] = [];
    words.forEach((w, idx) => {
      if (comparisonEngine.normalize(w).length > 0) valid.push(idx);
    });
    return valid;
  }, [words, comparisonEngine]);

  const occurrenceCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of words) {
      const k = comparisonEngine.normalize(w);
      if (k) map.set(k, (map.get(k) ?? 0) + 1);
    }
    return map;
  }, [words, comparisonEngine]);

  const autoMasked = useMemo(() => {
    if (lexicalIndices.length === 0) return new Set<number>();
    const count = maskedCountFor(level, lexicalIndices.length);
    const lexicalPosByWordIdx = new Map<number, number>();
    lexicalIndices.forEach((wordIdx, pos) => lexicalPosByWordIdx.set(wordIdx, pos));
    const mappedPriority = forgottenFirst(record)
      .map((wordIdx) => lexicalPosByWordIdx.get(wordIdx))
      .filter((pos): pos is number => pos !== undefined);
    const chosenLexicalPositions = spreadMaskedIndices(
      count,
      lexicalIndices.length,
      mappedPriority,
    );
    return new Set(chosenLexicalPositions.map((pos) => lexicalIndices[pos]));
  }, [level, record, lexicalIndices]);

  const masked = maskMode === 'auto' ? autoMasked : manualMasked;
  const maskedIndices = useMemo(
    () => [...masked].sort((a, b) => a - b),
    [masked],
  );

  const locked = checks !== null;
  const score = useMemo(() => {
    if (!checks || checks.length === 0) return 0;
    return checks.filter((check) => check.correct).length / checks.length;
  }, [checks]);

  const effectiveMaskRatio = useMemo(() => {
    if (lexicalIndices.length === 0) return MASK_LEVELS[level - 1];
    return Math.min(1, Math.max(0.15, maskedIndices.length / lexicalIndices.length));
  }, [lexicalIndices.length, maskedIndices.length, level]);

  const repeatedOccurrenceMisses = useMemo(() => {
    if (!checks) return 0;
    return checks.filter(
      (c) => !c.correct && c.normalizedKey && (occurrenceCounts.get(c.normalizedKey) ?? 1) > 1,
    ).length;
  }, [checks, occurrenceCounts]);

  const pedagogy = useMemo(
    () =>
      evaluateLearningAttempt(
        {
          modality: 'cloze',
          accuracy: score,
          maskRatio: effectiveMaskRatio,
          repeatedOccurrenceMisses,
        },
        lang,
      ),
    [score, effectiveMaskRatio, repeatedOccurrenceMisses, lang],
  );

  const ratingPreviews = useMemo(
    () =>
      buildRatingPreviews(record?.fsrsState, {
        locale: lang,
        modality: 'cloze',
        maskRatio: effectiveMaskRatio,
      }),
    [record?.fsrsState, lang, effectiveMaskRatio],
  );

  const ratingOptions = useMemo(
    () => [
      {
        value: FsrsRating.AGAIN,
        label: t('session.ratingAgain', 'À revoir'),
        hint: ratingPreviews[FsrsRating.AGAIN].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.AGAIN,
        className: 'bg-error-light text-error',
      },
      {
        value: FsrsRating.HARD,
        label: t('session.ratingHard', 'Difficile'),
        hint: ratingPreviews[FsrsRating.HARD].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.HARD,
        className: 'bg-warning-light text-warning',
      },
      {
        value: FsrsRating.GOOD,
        label: t('session.ratingGood', 'Bon'),
        hint: ratingPreviews[FsrsRating.GOOD].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.GOOD,
        className: 'bg-primary text-on-primary',
      },
      {
        value: FsrsRating.EASY,
        label: t('session.ratingEasy', 'Facile'),
        hint: ratingPreviews[FsrsRating.EASY].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.EASY,
        className: 'bg-success-light text-success',
      },
    ],
    [t, ratingPreviews, pedagogy.recommendedRating],
  );

  const toggleWord = (index: number) => {
    if (locked) return;
    setMaskMode('manual');
    setManualMasked((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const changeLevel = (delta: 1 | -1) => {
    if (locked) return;
    setMaskMode('auto');
    setLevel((previous) => {
      const next = Math.min(3, Math.max(1, previous + delta)) as MaskLevel;
      return next;
    });
  };

  const handleVerify = () => {
    if (maskedIndices.length === 0) return;
    const result: WordCheck[] = maskedIndices.map((index) => {
      const expected = words[index] ?? '';
      const normalizedKey = comparisonEngine.normalize(expected);
      const given = (answers[index] ?? '').trim();
      const correct =
        normalizedKey.length === 0
          ? true
          : given.length > 0 && comparisonEngine.normalize(given) === normalizedKey;
      return { index, expected, normalizedKey, given, correct };
    });
    setChecks(result);
    setSavedRating(false);
    setSaveError(false);
    const ratio = result.filter((check) => check.correct).length / result.length;
    onRecommendNext?.(ratio);
  };

  const handleRetry = () => {
    setPriorFeedbackViews((count) => count + 1);
    setChecks(null);
    setAnswers({});
    setSavedRating(false);
    setSaveError(false);
    startedAtRef.current = Date.now();
  };

  const handleRate = async (value: number | string) => {
    if (!onRate || !checks || saving || savedRating) return;
    setSaving(true);
    setSaveError(false);
    const observations: WordAttemptObservation[] = checks
      .filter((c) => c.normalizedKey.length > 0)
      .map((c) => ({
        wordIndex: c.index,
        word: c.expected,
        recalled: c.correct,
      }));
    try {
      await onRate(value as FsrsRating, {
        modality: 'cloze',
        maskRatio: effectiveMaskRatio,
        wordObservations: observations,
        startedAt: startedAtRef.current,
        objectiveScore: score,
        priorFeedbackViews,
        durationMs: Math.max(1000, Date.now() - startedAtRef.current),
      });
      setSavedRating(true);
      if (Number(value) >= Number(FsrsRating.GOOD)) {
        hapticSuccess();
      } else {
        hapticTap();
      }
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  const checkFor = (index: number) => checks?.find((check) => check.index === index);
  const canGoDown = level > 1 && !locked;
  const canGoUp = level < 3 && !locked;

  return (
    <div className="space-y-3">
      <div className="mem-card !rounded-none !border-0 !border-b !border-border !bg-transparent !bg-none !px-0 !shadow-none before:!hidden after:!hidden">
        <div className="mb-4 flex items-center justify-between gap-2">
          <span className="mem-case">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/></svg>
            {referenceLabel}
          </span>
          <div className="inline-flex rounded-full bg-surface-tint p-0.5" role="group" aria-label={t('workspace.maskMode', 'Mode de masquage')}>
            <button
              type="button"
              onClick={() => setMaskMode('auto')}
              aria-pressed={maskMode === 'auto'}
              className={cn(
                'flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition',
                maskMode === 'auto'
                  ? 'bg-text-primary text-background shadow-sm'
                  : 'text-text-secondary',
              )}
            >
              <DuoIcon icon={Sparkles} size={16} />
              {t('workspace.autoProgressive', 'Progressif')}
            </button>
            <button
              type="button"
              onClick={() => setMaskMode('manual')}
              aria-pressed={maskMode === 'manual'}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-bold transition',
                maskMode === 'manual'
                  ? 'bg-text-primary text-background shadow-sm'
                  : 'text-text-secondary',
              )}
            >
              {t('workspace.manualPick', 'Je choisis')}
            </button>
          </div>
        </div>

        {/* Niveau de masquage — deux boutons, une valeur, une explication. */}
        <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl bg-surface-tint px-3 py-2">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-text-primary">
              {t('workspace.maskLevel', 'Niveau de masquage')} ·{' '}
              <span className="tabular-nums">{t('workspace.levelValue', 'Niveau {{level}} / 3', { level })}</span>
            </p>
            <p id="mem-mask-level-hint" className="text-2xs leading-tight text-text-muted">
              {maskMode === 'manual'
                ? t('workspace.manualMaskHint', 'Touchez un mot pour le masquer ou le démasquer.')
                : t('workspace.maskLevelHint', 'Plus le niveau monte, plus il y a de mots à retrouver.')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => changeLevel(-1)}
              disabled={!canGoDown}
              aria-label={t('workspace.decreaseMask', 'Masquer moins de mots')}
              aria-describedby="mem-mask-level-hint"
              className="mem-level-btn"
            >
              <DuoIcon icon={Minus} size={16} />
            </button>
            <button
              type="button"
              onClick={() => changeLevel(1)}
              disabled={!canGoUp}
              aria-label={t('workspace.increaseMask', 'Masquer plus de mots')}
              aria-describedby="mem-mask-level-hint"
              className="mem-level-btn"
            >
              <DuoIcon icon={Plus} size={16} />
            </button>
          </div>
        </div>

        {/* Le verset : mots lisibles, cases vides là où il faut écrire. */}
        <div className="mem-mask-flow">
          {words.map((word, index) => {
            const check = checkFor(index);
            if (!masked.has(index)) {
              return (
                <button
                  key={`${index}-${word}`}
                  type="button"
                  onClick={() => toggleWord(index)}
                  disabled={locked}
                  title={t('workspace.maskThisWord', 'Masquer ce mot')}
                  className={cn('mem-mask-word', maskMode === 'manual' && !locked && 'is-tappable')}
                >
                  {word}
                </button>
              );
            }
            return (
              <span key={`${index}-${word}`} className="inline-flex flex-col items-center">
                <input
                  type="text"
                  value={answers[index] ?? ''}
                  onChange={(event) =>
                    setAnswers((previous) => ({ ...previous, [index]: event.target.value }))
                  }
                  onFocus={() => {
                    /* Une case se remplit au clavier : rien à masquer ici. */
                  }}
                  readOnly={locked}
                  aria-label={t('workspace.maskedWordInput', 'Mot masqué {{index}}', {
                    index: index + 1,
                  })}
                  aria-invalid={check ? !check.correct : undefined}
                  aria-describedby={check && !check.correct ? `mem-mask-answer-${index}` : undefined}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  className={cn(
                    'mem-mask-input',
                    check?.correct && 'is-correct',
                    check && !check.correct && 'is-wrong',
                  )}
                  style={{ width: `${Math.min(14, Math.max(3, word.length + 1))}ch` }}
                />
                {check && !check.correct && (
                  <span
                    id={`mem-mask-answer-${index}`}
                    className="mt-0.5 text-2xs font-bold text-warning"
                  >
                    {t('workspace.expectedWord', 'Attendu : {{word}}', { word: check.expected })}
                  </span>
                )}
              </span>
            );
          })}
        </div>

        <p className="mt-3 text-xs italic text-text-muted">
          {maskMode === 'manual'
            ? t('workspace.manualHint', 'Touchez un mot lisible pour le masquer.')
            : t('workspace.typeHint', 'Écrivez dans les cases : c’est la mémoire qui parle, pas le texte.')}
          {' · '}
          {maskedIndices.length} {t('workspace.wordsMasked', 'mots masqués')}
        </p>

        {!locked ? (
          <button
            type="button"
            onClick={handleVerify}
            disabled={maskedIndices.length === 0}
            className="mem-pill mt-3"
          >
            <DuoIcon icon={Check} size={16} />
            {t('workspace.verify', 'Vérifier')}
          </button>
        ) : (
          <button type="button" onClick={handleRetry} className="mem-pill-ghost mt-3">
            <DuoIcon icon={Refresh} size={16} />
            {t('workspace.retry', 'Nouvel essai')}
          </button>
        )}
      </div>

      {checks && (
        <div
          className={cn('mem-card !rounded-none !border-0 !border-b !border-border !bg-transparent !bg-none !px-0 !shadow-none relative', score >= 0.9 && 'overflow-hidden')}
          style={
            score >= 0.9
              ? { background: 'color-mix(in srgb, var(--color-success) 8%, var(--color-surface))' }
              : undefined
          }
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="mem-label">
              {t('workspace.result', 'RÉSULTAT')} · {t('workspace.wordsFound', 'mots retrouvés')}
            </span>
            <span
              className={cn(
                'stat-value text-2xl',
                score >= 0.9 ? 'text-success' : score >= 0.7 ? 'text-warning' : 'text-error',
              )}
            >
              {checks.filter((check) => check.correct).length}/{checks.length}
            </span>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5" aria-live="polite">
            <span className="rounded-full bg-success/15 px-2.5 py-1 text-xs font-bold text-success">
              {t('workspace.correctCount', 'justes')} {checks.filter((check) => check.correct).length}
            </span>
            {checks.some((check) => !check.correct) && (
              <span className="rounded-full bg-warning/15 px-2.5 py-1 text-xs font-bold text-warning">
                {t('workspace.wrongCount', 'à revoir')}{' '}
                {checks.filter((check) => !check.correct).length}
              </span>
            )}
          </div>

          {repeatedOccurrenceMisses > 0 && (
            <p className="mb-3 rounded-xl bg-surface-tint px-3 py-2 text-xs text-text-secondary">
              {copy.repeatedWordNotice(repeatedOccurrenceMisses)}
            </p>
          )}

          {onRate && (
            <div className="mb-4 space-y-2 rounded-2xl bg-surface-tint p-3">
              <p className="text-xs font-semibold text-text-primary">
                {pedagogy.headline}
              </p>
              <p className="text-xs leading-relaxed text-text-secondary">
                {pedagogy.guidance}
              </p>
              <p className="pt-1 text-xs font-medium text-text-muted">
                {copy.maskRatePrompt}
              </p>
              <RatingBar
                options={ratingOptions}
                disabled={saving || savedRating}
                onSelect={(v) => void handleRate(v)}
              />
              {saveError && (
                <p role="alert" className="text-xs text-error">
                  {t('practice.ratingSaveError')}
                </p>
              )}
              {savedRating && (
                <p role="status" className="text-xs font-semibold text-success">
                  {copy.maskSaved}
                </p>
              )}
            </div>
          )}

          {score >= 0.9 && (
            <button type="button" onClick={onNextMode} className="mem-cta-success">
              <DuoIcon icon={ArrowRight} size={16} className="directional" />
              {t('workspace.passNextMode', 'Passer au mode suivant')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default ModeMask;
