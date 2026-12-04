/**
 * ModeReferenceRecall — « Rappel par référence » (P-005).
 *
 * La référence est la question, jamais le texte : l'apprenant voit
 * « Jean 3:16 » et restitue le verset de mémoire. C'est le maillon objectif
 * entre les Cartes (rappel auto-noté) et Écrire (production totale, texte et
 * référence depuis la mémoire) — un effort intermédiaire, mesuré sans
 * complaisance par comparaison LCS.
 *
 *  - Même moteur de diff que Écrire (`compareWrittenRecall`) et même analyse
 *    d'occurrences (`evaluateWordOccurrences`).
 *  - Aucune question sur la référence : elle est *affichée*, pas demandée ;
 *    `referenceCorrect` est donc `null` dans la preuve de tentative (jamais
 *    « false »).
 *  - Note FSRS via la modality dédiée `reference-recall` (famille `recall`).
 */

import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  CheckIcon as Check,
  RefreshIcon as Refresh,
  Link01Icon as Link,
  ArrowRightIcon as ArrowRight,
} from '@/components/ui/solar-icons';
import { cn } from '@/lib/utils';
import { getComparisonEngine } from '@/services/recall-comparison-service';
import type {
  WordOccurrenceDiagnostic,
  WrittenRecallResult,
} from '@/domains/memorization/comparison-engine';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import { Rating as FsrsRating } from '@/services/review-rating-service';
import {
  buildRatingPreviews,
  evaluateLearningAttempt,
} from '@/domains/fsrs';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';
import type { WordAttemptObservation } from '@/services/local-memorization-service';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { RatingBar } from '@/components/ui/RatingBar';
import { hapticSuccess, hapticTap } from '@/lib/haptics';

export interface ModeReferenceRecallProps {
  /** The passage text — used ONLY as the comparison key after Vérifier, never rendered. */
  text: string;
  referenceLabel: string;
  record?: MemorizationRecord | null;
  onRate: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
  onNextMode?: () => void;
}

type RatingKeyDef = { value: FsrsRating; labelKey: string; label: string; className: string };

const RATING_KEYS: RatingKeyDef[] = [
  { value: FsrsRating.AGAIN, labelKey: 'session.ratingAgain', label: 'À revoir', className: 'bg-error-light text-error' },
  { value: FsrsRating.HARD, labelKey: 'session.ratingHard', label: 'Difficile', className: 'bg-warning-light text-warning' },
  { value: FsrsRating.GOOD, labelKey: 'session.ratingGood', label: 'Bon', className: 'bg-primary text-on-primary' },
  { value: FsrsRating.EASY, labelKey: 'session.ratingEasy', label: 'Facile', className: 'bg-success-light text-success' },
];

export function ModeReferenceRecall({
  text,
  referenceLabel,
  record,
  onRate,
  onRecommendNext,
  onNextMode,
}: ModeReferenceRecallProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const startedAtRef = useRef<number>(Date.now());

  const [written, setWritten] = useState('');
  const [verified, setVerified] = useState<WrittenRecallResult | null>(null);
  const [occurrenceDiag, setOccurrenceDiag] =
    useState<WordOccurrenceDiagnostic | null>(null);
  const [priorFeedbackViews, setPriorFeedbackViews] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [validatedPeak, setValidatedPeak] = useState(false);

  const originalWords = useMemo(
    () => text.split(/\s+/).filter(Boolean),
    [text],
  );

  const handleVerify = () => {
    if (!written.trim()) return;
    const engine = getComparisonEngine();
    const result = engine.compareWrittenRecall(written, text);
    const occ = engine.evaluateWordOccurrences(text, written);
    setVerified(result);
    setOccurrenceDiag(occ);
    setSaved(false);
    setSaveError(false);
    onRecommendNext?.(result.matchScore);
  };

  const handleRetry = () => {
    setPriorFeedbackViews((count) => count + 1);
    setVerified(null);
    setOccurrenceDiag(null);
    setSaved(false);
    setSaveError(false);
    startedAtRef.current = Date.now();
  };

  const pedagogy = useMemo(
    () =>
      evaluateLearningAttempt(
        {
          modality: 'reference-recall',
          accuracy: verified?.matchScore ?? 0,
          repeatedOccurrenceMisses: occurrenceDiag?.repeatedOccurrenceMisses ?? 0,
        },
        lang,
      ),
    [verified?.matchScore, occurrenceDiag?.repeatedOccurrenceMisses, lang],
  );

  const previews = useMemo(
    () =>
      buildRatingPreviews(record?.fsrsState, {
        locale: lang,
        modality: 'reference-recall',
      }),
    [record?.fsrsState, lang],
  );

  const options = useMemo(
    () =>
      RATING_KEYS.map((option) => ({
        ...option,
        label: t(option.labelKey, option.label),
        hint: previews[option.value].intervalText,
        recommended: verified != null && pedagogy.recommendedRating === option.value,
      })),
    [t, previews, verified, pedagogy.recommendedRating],
  );

  const handleRate = async (value: number | string) => {
    if (saving || saved) return;
    setSaving(true);
    setSaveError(false);
    const wordObservations: WordAttemptObservation[] | undefined =
      occurrenceDiag?.outcomes.map((o) => ({
        wordIndex: o.wordIndex,
        word: o.surfaceWord,
        recalled: o.matched,
      }));
    try {
      await onRate(value as FsrsRating, {
        modality: 'reference-recall',
        wordObservations,
        startedAt: startedAtRef.current,
        objectiveScore: verified?.matchScore,
        priorFeedbackViews,
        // The reference is the prompt — not an answer to grade: never sent.
        durationMs: Math.max(1500, Date.now() - startedAtRef.current),
      });
      setSaved(true);
      if (Number(value) >= Number(FsrsRating.GOOD)) {
        hapticSuccess();
        setValidatedPeak(true);
      } else {
        hapticTap();
      }
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      data-validated-peak={validatedPeak ? 'true' : undefined}
      className={cn(
        'space-y-3 rounded-2xl py-4 transition-shadow duration-[var(--dur-standard,331ms)]',
        validatedPeak && 'px-4 ring-1 ring-primary/50',
      )}
      aria-label={copy.referenceRecallTitle}
    >
      {/* La référence EST la question : le texte n'est jamais affiché avant Vérifier. */}
      <div className="mem-card !rounded-none !border-0 !border-b !border-border !bg-transparent !bg-none !px-0 !shadow-none before:!hidden after:!hidden">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-tint text-primary">
            <DuoIcon icon={Link} size={16} />
          </span>
          <div>
            <p className="text-sm font-extrabold text-text-primary">
              {copy.referenceRecallTitle}
            </p>
            <p className="text-xs text-text-muted">{copy.referenceRecallPrompt}</p>
          </div>
        </div>

        <p className="text-center">
          <span className="font-serif text-3xl text-text-primary">
            {referenceLabel}
          </span>
          <span className="mt-1 block text-xs text-text-muted">
            {copy.referenceRecallSubtitle}
          </span>
        </p>

        <label htmlFor="mem-reference-recall-text" className="sr-only">
          {t('workspace.writePlaceholder', 'Écrivez le verset...')}
        </label>
        <textarea
          id="mem-reference-recall-text"
          value={written}
          onChange={(e) => setWritten(e.target.value)}
          rows={4}
          placeholder={t('workspace.writePlaceholder', 'Écrivez le verset...')}
          className={cn(
            'mt-3 min-h-[120px] w-full resize-y rounded-2xl p-4 text-base outline-none transition',
            verified && verified.matchScore < 0.7 && 'border-2 border-error/40 bg-error/5',
            verified && verified.matchScore >= 0.7 && 'border-2 border-success/40 bg-success/5',
            !verified && 'bg-surface-tint focus:ring-2 focus:ring-primary',
          )}
        />
        {verified == null ? (
          <button
            type="button"
            onClick={handleVerify}
            disabled={!written.trim()}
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

      {/* Diff result — original on the left, written on the right */}
      {verified && (
        <div
          className={cn(
            'mem-card !rounded-none !border-0 !border-b !border-border !bg-transparent !bg-none !px-0 !shadow-none relative',
            verified.matchScore >= 0.9 && 'overflow-hidden',
          )}
          style={
            verified.matchScore >= 0.9
              ? {
                  background:
                    'color-mix(in srgb, var(--color-success) 8%, var(--color-surface))',
                }
              : undefined
          }
          role="status"
          aria-live="polite"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="mem-label">
              {t('workspace.result', 'RÉSULTAT')} · {t('workspace.diffWord', 'diff mot à mot')}
            </span>
            <span
              className={cn(
                'stat-value text-2xl',
                verified.matchScore >= 0.9
                  ? 'text-success'
                  : verified.matchScore >= 0.7
                    ? 'text-warning'
                    : 'text-error',
              )}
            >
              {Math.round(verified.matchScore * 100)}%
            </span>
          </div>

          <div className="mem-diff-grid">
            <div className="mem-diff-col original">
              <span className="col-label">{referenceLabel}</span>
              <p className="verse">{originalWords.join(' ')}</p>
            </div>

            <div className="mem-diff-col written">
              <span className="col-label">{t('workspace.youWrote', 'Vous avez écrit')}</span>
              <p className="verse">
                {verified.wordDiffs.map((d, i) => {
                  if (d.type === 'extra') {
                    return (
                      <span key={`${i}-extra`} className="word-extra">
                        {d.word}{' '}
                      </span>
                    );
                  }
                  if (d.type === 'missing') {
                    return (
                      <span key={`${i}-missing`} className="word-missing">
                        {d.word}{' '}
                      </span>
                    );
                  }
                  if (d.type === 'wrong') {
                    return (
                      <span key={`${i}-wrong`} className="word-wrong">
                        {d.word}{' '}
                      </span>
                    );
                  }
                  return <span key={`${i}`}>{d.word} </span>;
                })}
              </p>
            </div>
          </div>

          {(occurrenceDiag?.repeatedOccurrenceMisses ?? 0) > 0 && (
            <p className="mt-3 rounded-xl bg-surface-tint px-3 py-2 text-xs text-text-secondary">
              {copy.repeatedWordNotice(occurrenceDiag!.repeatedOccurrenceMisses)}
            </p>
          )}

          <div className="mt-3 rounded-2xl bg-surface-tint px-3 py-2.5">
            <p className="text-xs font-semibold text-text-primary">
              {pedagogy.headline}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
              {pedagogy.guidance}
            </p>
          </div>

          {/* 4 FSRS buttons at the bottom of the mode */}
          <p className="mem-label mt-4">{t('workspace.commentWasIt', 'COMMENT C\'ÉTAIT ?')}</p>
          <RatingBar disabled={saving || saved} options={options} onSelect={(v) => void handleRate(v)} />
          {saveError && <p role="alert" className="mt-3 text-sm text-error">{t('practice.ratingSaveError')}</p>}
          {saved && (
            <>
              <p role="status" className="mt-3 text-xs font-semibold text-success">
                {copy.referenceRecallSaved}
              </p>
              {onNextMode && (
                <button
                  type="button"
                  onClick={onNextMode}
                  className="mem-cta-success mt-3"
                >
                  <DuoIcon icon={ArrowRight} size={16} className="directional" />
                  {t('workspace.passNextMode', 'Passer au mode suivant')}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default ModeReferenceRecall;
