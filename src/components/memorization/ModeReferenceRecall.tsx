/**
 * ModeReferenceRecall — « Rappel par référence » (P-005), habillé avec les
 * classes du design maison (`mem4-*`).
 *
 * La référence EST la question : l'apprenant voit « Jean 3:16 » et restitue le
 * verset de mémoire. C'est le maillon objectif entre les Cartes (rappel
 * auto-noté) et Écrire (production totale, texte et référence de mémoire).
 *
 *  - même moteur de comparaison que Écrire (`compareWrittenRecall` +
 *    `evaluateWordOccurrences`) ;
 *  - aucune question sur la référence : elle est affichée, donc
 *    `referenceCorrect` reste `null` dans la preuve de tentative ;
 *  - note FSRS via la modalité dédiée `reference-recall` (famille `recall`).
 */

import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  CheckIcon as Check,
  RotateCcwIcon as RotateCcw,
  BookOpen01Icon as BookOpen,
} from '@/components/ui/solar-icons';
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
import { hapticSuccess, hapticTap } from '@/lib/haptics';

export interface ModeReferenceRecallProps {
  /** Texte du passage — sert uniquement de clé de comparaison après vérification. */
  text: string;
  referenceLabel: string;
  record?: MemorizationRecord | null;
  onRate: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
}

const RATING_KEYS: Array<{
  value: FsrsRating;
  labelKey: string;
  label: string;
}> = [
  { value: FsrsRating.AGAIN, labelKey: 'session.ratingAgain', label: 'À revoir' },
  { value: FsrsRating.HARD, labelKey: 'session.ratingHard', label: 'Difficile' },
  { value: FsrsRating.GOOD, labelKey: 'session.ratingGood', label: 'Bon' },
  { value: FsrsRating.EASY, labelKey: 'session.ratingEasy', label: 'Facile' },
];

export function ModeReferenceRecall({
  text,
  referenceLabel,
  record,
  onRate,
  onRecommendNext,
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

  const typedWordCount = useMemo(
    () => written.trim().split(/\s+/).filter(Boolean).length,
    [written],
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
    setWritten('');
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
        recommended:
          verified != null && pedagogy.recommendedRating === option.value,
      })),
    [t, previews, verified, pedagogy.recommendedRating],
  );

  const handleRate = async (value: FsrsRating) => {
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
      await onRate(value, {
        modality: 'reference-recall',
        wordObservations,
        startedAt: startedAtRef.current,
        objectiveScore: verified?.matchScore,
        priorFeedbackViews,
        durationMs: Math.max(1500, Date.now() - startedAtRef.current),
      });
      setSaved(true);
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

  const expectedWordCount = useMemo(
    () => occurrenceDiag?.outcomes.length ?? verified?.wordCount ?? 0,
    [occurrenceDiag?.outcomes.length, verified?.wordCount],
  );
  const matchedWordCount = useMemo(
    () =>
      occurrenceDiag
        ? occurrenceDiag.outcomes.filter((o) => o.matched).length
        : Math.round((verified?.matchScore ?? 0) * expectedWordCount),
    [occurrenceDiag, verified?.matchScore, expectedWordCount],
  );
  const wordPercent = verified != null ? Math.round(verified.matchScore * 100) : 0;

  const typedWordsHeader =
    typedWordCount === 1
      ? t('workspace.wordsTypedOne', '{{count}} mot', { count: 1 })
      : t('workspace.wordsTypedMany', '{{count}} mots', { count: typedWordCount });

  return (
    <div>
      <div className="mem4-card">
        <div className="mem4-meta">
          <span>{copy.referenceRecallTitle}</span>
          <span className="tabular-nums">
            {verified != null
              ? t('workspace.wordsScoreSub', '{{correct}} / {{total}} mots', {
                  correct: matchedWordCount,
                  total: expectedWordCount,
                })
              : typedWordsHeader}
          </span>
        </div>

        {/* La référence est la question : le texte n'est jamais affiché avant vérification. */}
        <div className="mem4-ref-prompt">
          <DuoIcon icon={BookOpen} size={20} />
          <span className="mem4-ref-value">{referenceLabel}</span>
          <span className="mem4-ref-hint">{copy.referenceRecallSubtitle}</span>
        </div>

        {verified == null ? (
          <>
            <label htmlFor="mem-reference-text" className="sr-only">
              {t('workspace.writePlaceholder', 'Écrivez le verset de mémoire…')}
            </label>
            <textarea
              id="mem-reference-text"
              value={written}
              onChange={(event) => setWritten(event.target.value)}
              placeholder={t(
                'workspace.writePlaceholder',
                'Écrivez le verset de mémoire…',
              )}
              spellCheck={false}
              className="mem4-ta"
            />
          </>
        ) : (
          <div>
            <p className="mem4-score">
              {wordPercent} %
              <small>
                {t('workspace.wordsScoreSub', '{{correct}} / {{total}} mots', {
                  correct: matchedWordCount,
                  total: expectedWordCount,
                })}
              </small>
            </p>
            <p className="mem4-ver !mb-0 !mt-2.5">
              {occurrenceDiag
                ? occurrenceDiag.outcomes.map((outcome) =>
                    outcome.matched ? (
                      <span key={outcome.wordIndex}>
                        <span className="mem4-ok">{outcome.surfaceWord}</span>{' '}
                      </span>
                    ) : (
                      <span key={outcome.wordIndex}>
                        <span className="mem4-ko">
                          <b>{outcome.surfaceWord}</b>
                        </span>{' '}
                      </span>
                    ),
                  )
                : null}
            </p>
            {pedagogy && (
              <p className="mt-3 text-sm leading-relaxed text-text-secondary">
                <strong className="text-text-primary">{pedagogy.headline}</strong>{' '}
                {pedagogy.guidance}
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mem4-dk">
        {verified == null ? (
          <button
            type="button"
            onClick={handleVerify}
            disabled={typedWordCount === 0}
            className="mem4-pri"
          >
            <DuoIcon icon={Check} size={20} />
            <span>{t('workspace.verify', 'Vérifier')}</span>
          </button>
        ) : (
          <button type="button" onClick={handleRetry} className="mem4-pri">
            <DuoIcon icon={RotateCcw} size={20} />
            <span>{t('workspace.retry', 'Réessayer')}</span>
          </button>
        )}
      </div>

      {verified != null && (
        <div className="mem4-fsrs-panel space-y-2.5">
          {(occurrenceDiag?.repeatedOccurrenceMisses ?? 0) > 0 && (
            <p className="text-xs text-text-secondary">
              {copy.repeatedWordNotice(occurrenceDiag!.repeatedOccurrenceMisses)}
            </p>
          )}
          <div className="mem4-rt is-on is-instant">
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-label={option.label}
                data-recommended={option.recommended ? 'true' : undefined}
                disabled={saving || saved}
                onClick={() => void handleRate(option.value)}
              >
                <span>{option.label}</span>
                <small aria-hidden="true">{option.hint}</small>
              </button>
            ))}
          </div>
          {saveError && (
            <p role="alert" className="text-center text-xs text-error">
              {t('practice.ratingSaveError')}
            </p>
          )}
          {saved && (
            <p
              role="status"
              className="text-center text-xs font-semibold text-success"
            >
              {copy.referenceRecallSaved}
            </p>
          )}
        </div>
      )}

      <aside
        className="mem4-pedagogy"
        aria-label={t(
          'workspace.scoringGuideTitle',
          'Comment votre rappel est évalué',
        )}
      >
        <p className="mem4-pedagogy-title">{copy.referenceRecallPrompt}</p>
        <ul className="mem4-pedagogy-list">
          <li>{copy.referenceRecallScoreWords}</li>
          <li>{copy.referenceRecallScoreFsrs}</li>
        </ul>
      </aside>
    </div>
  );
}

export default ModeReferenceRecall;
