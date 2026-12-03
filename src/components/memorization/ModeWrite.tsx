/**
 * ModeWrite — write-the-verse-from-memory drill (D).
 *
 * Connecté de bout en bout au moteur FSRS-5 et à l'analyse d'occurrences LCS :
 *  - Diff mot à mot déterministe (`compareWrittenRecall`) + évaluation par
 *    occurrence exacte (`evaluateWordOccurrences`) quand un même mot revient
 *    plusieurs fois dans le verset.
 *  - Vérification séparée de la référence de mémoire (`referenceCheck`).
 *  - Recommandation FSRS réaliste + aperçu des intervalles réels sur les 4 boutons
 *    + sauvegarde de `wordPerformance` pour guider les prochains masquages.
 */

import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  CheckIcon as Check,
  PenLineIcon as PenLine,
  RefreshIcon as Refresh,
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

export interface ModeWriteProps {
  text: string;
  referenceLabel: string;
  record?: MemorizationRecord | null;
  onRate: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
}

type RatingKeyDef = { value: FsrsRating; labelKey: string; label: string; className: string };

const RATING_KEYS: RatingKeyDef[] = [
  { value: FsrsRating.AGAIN, labelKey: 'session.ratingAgain', label: 'À revoir', className: 'bg-error-light text-error' },
  { value: FsrsRating.HARD, labelKey: 'session.ratingHard', label: 'Difficile', className: 'bg-warning-light text-warning' },
  { value: FsrsRating.GOOD, labelKey: 'session.ratingGood', label: 'Bon', className: 'bg-primary text-on-primary' },
  { value: FsrsRating.EASY, labelKey: 'session.ratingEasy', label: 'Facile', className: 'bg-success-light text-success' },
];

export function ModeWrite({
  text,
  referenceLabel,
  record,
  onRate,
  onRecommendNext,
}: ModeWriteProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const startedAtRef = useRef<number>(Date.now());

  const [written, setWritten] = useState('');
  const [verified, setVerified] = useState<WrittenRecallResult | null>(null);
  const [occurrenceDiag, setOccurrenceDiag] =
    useState<WordOccurrenceDiagnostic | null>(null);
  const [givenReference, setGivenReference] = useState('');
  const [referenceCheck, setReferenceCheck] = useState<boolean | null>(null);
  const [priorFeedbackViews, setPriorFeedbackViews] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [validatedPeak, setValidatedPeak] = useState(false);

  const handleVerify = () => {
    if (!written.trim()) return;
    const engine = getComparisonEngine();
    const result = engine.compareWrittenRecall(written, text);
    const occ = engine.evaluateWordOccurrences(text, written);
    setVerified(result);
    setOccurrenceDiag(occ);
    setSaved(false);
    setSaveError(false);
    setReferenceCheck(
      givenReference.trim().length > 0 &&
        engine.normalize(givenReference) === engine.normalize(referenceLabel),
    );
    onRecommendNext?.(result.matchScore);
  };

  const handleRetry = () => {
    setPriorFeedbackViews((count) => count + 1);
    setVerified(null);
    setOccurrenceDiag(null);
    setReferenceCheck(null);
    setGivenReference('');
    setSaved(false);
    setSaveError(false);
    startedAtRef.current = Date.now();
  };

  const pedagogy = useMemo(
    () =>
      evaluateLearningAttempt(
        {
          modality: 'write',
          accuracy: verified?.matchScore ?? 0,
          referenceExact: Boolean(referenceCheck),
          repeatedOccurrenceMisses: occurrenceDiag?.repeatedOccurrenceMisses ?? 0,
        },
        lang,
      ),
    [verified?.matchScore, referenceCheck, occurrenceDiag?.repeatedOccurrenceMisses, lang],
  );

  const previews = useMemo(
    () =>
      buildRatingPreviews(record?.fsrsState, {
        locale: lang,
        modality: 'write',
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
        modality: 'write',
        wordObservations,
        startedAt: startedAtRef.current,
        objectiveScore: verified?.matchScore,
        priorFeedbackViews,
        referenceCorrect: givenReference.trim() ? (referenceCheck ?? undefined) : undefined,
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

  const originalWords = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);

  return (
    <div
      data-validated-peak={validatedPeak ? 'true' : undefined}
      className={cn(
        'space-y-3 rounded-2xl py-4 transition-shadow duration-[var(--dur-standard,331ms)]',
        validatedPeak && 'px-4 ring-1 ring-primary/50',
      )}
    >
      {/* Aucune référence affichée ici : elle se retrouve de mémoire dans la
          case du bas, sinon la question contient sa réponse. */}

      {/* The write area */}
      <div className="mem-card !rounded-none !border-0 !border-b !border-border !bg-transparent !bg-none !px-0 !shadow-none before:!hidden after:!hidden">
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-tint text-primary">
            <DuoIcon icon={PenLine} size={16} />
          </span>
          <div>
            <p className="text-sm font-extrabold text-text-primary">
              {t('workspace.writingRecall', 'Rappel par écriture')}
            </p>
            <p className="text-xs text-text-muted">
              {t('workspace.writeFromMemory', 'Écrivez le verset de mémoire')}
            </p>
          </div>
        </div>
        <label htmlFor="mem-write-text" className="mb-2 block text-sm text-text-secondary">{t('workspace.writePlaceholder')}</label>
        <textarea
          id="mem-write-text"
          value={written}
          onChange={(e) => setWritten(e.target.value)}
          rows={4}
          placeholder={t('workspace.writePlaceholder', 'Écrivez le verset...')}
          className={cn(
            'min-h-[120px] w-full resize-y rounded-2xl p-4 text-base outline-none transition',
            verified && verified.matchScore < 0.7 && 'border-2 border-error/40 bg-error/5',
            verified && verified.matchScore >= 0.7 && 'border-2 border-success/40 bg-success/5',
            !verified && 'bg-surface-tint focus:ring-2 focus:ring-primary',
          )}
        />
        <label className="mem-reference-box" htmlFor="mem-write-reference">
          <span className="mem-label">
            {t('workspace.referenceFromMemory', 'La référence, de mémoire')}
          </span>
          <input
            id="mem-write-reference"
            type="text"
            value={givenReference}
            onChange={(event) => setGivenReference(event.target.value)}
            readOnly={verified != null}
            placeholder={t('workspace.referencePlaceholder', 'Livre chapitre:verset')}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="done"
            aria-invalid={referenceCheck === false || undefined}
            aria-describedby={referenceCheck === false ? 'mem-write-reference-hint' : undefined}
            className={cn(
              'mem-reference-input',
              referenceCheck === true && 'is-correct',
              referenceCheck === false && 'is-wrong',
            )}
          />
        </label>
        {referenceCheck === false && (
          <p id="mem-write-reference-hint" className="mt-1 text-xs font-semibold text-warning">
            {t('workspace.referenceExpected', 'Référence attendue : {{reference}}', {
              reference: referenceLabel,
            })}
          </p>
        )}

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
        <div className={cn('mem-card !rounded-none !border-0 !border-b !border-border !bg-transparent !bg-none !px-0 !shadow-none relative', verified.matchScore >= 0.9 && 'overflow-hidden')} style={verified.matchScore >= 0.9 ? { background: 'color-mix(in srgb, var(--color-success) 8%, var(--color-surface))' } : undefined}>
          <div className="mb-3 flex items-center justify-between">
            <span className="mem-label">{t('workspace.result', 'RÉSULTAT')} · {t('workspace.diffWord', 'diff mot à mot')}</span>
            <span
              className={cn(
                'rounded-full px-2.5 py-1 text-2xs font-bold',
                referenceCheck
                  ? 'bg-success/15 text-success'
                  : 'bg-warning/15 text-warning',
              )}
            >
              {referenceCheck
                ? t('workspace.referenceRight', 'Référence juste')
                : t('workspace.referenceWrong', 'Référence erronée')}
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
          {saved && <p role="status" className="mt-3 text-xs font-semibold text-success">{copy.writeSaved}</p>}
        </div>
      )}
    </div>
  );
}

export default ModeWrite;
