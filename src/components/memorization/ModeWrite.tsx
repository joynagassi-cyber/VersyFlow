/**
 * ModeWrite — Phase 4 rappel par écriture (§4.5), connecté au moteur d'alignement LCS
 * (`compareWrittenRecall` + `evaluateWordOccurrences`), à la vérification explicite
 * de la référence biblique et à FSRS-5.
 */

import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  BookOpen01Icon as BookOpen,
  Cancel01Icon as CancelIcon,
  CheckIcon as Check,
  RotateCcwIcon as RotateCcw,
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
import {
  parseWorkspaceReference,
  type WorkspaceRateContext,
} from '@/hooks/useMemorizationWorkspace';
import type { WordAttemptObservation } from '@/services/local-memorization-service';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { hapticSuccess, hapticTap } from '@/lib/haptics';

export interface ModeWriteProps {
  text: string;
  referenceLabel: string;
  record?: MemorizationRecord | null;
  onRate: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
}

type RatingKeyDef = {
  value: FsrsRating;
  labelKey: string;
  label: string;
};

const RATING_KEYS: RatingKeyDef[] = [
  { value: FsrsRating.AGAIN, labelKey: 'session.ratingAgain', label: 'À revoir' },
  { value: FsrsRating.HARD, labelKey: 'session.ratingHard', label: 'Difficile' },
  { value: FsrsRating.GOOD, labelKey: 'session.ratingGood', label: 'Bon' },
  { value: FsrsRating.EASY, labelKey: 'session.ratingEasy', label: 'Facile' },
];

function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function foldReference(value: string): string {
  return stripDiacritics(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
}

function normalizeVerseSeparator(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/(\d+)\s*(?:[:.,vV])\s*(\d[\d.,-]*)$/, '$1:$2')
    .replace(/(\p{L})\s+(\d+)\s+(\d+)$/u, '$1 $2:$3');
}

function matchesCanonicalReference(given: string, expected: string): boolean {
  const normalizedGiven = normalizeVerseSeparator(given);
  const normalizedExpected = normalizeVerseSeparator(expected);
  if (!/:\d/.test(normalizedGiven) && /:\d/.test(normalizedExpected)) {
    return false;
  }
  const parsedGiven = parseWorkspaceReference(normalizedGiven);
  const parsedExpected = parseWorkspaceReference(normalizedExpected);
  if (!parsedGiven || !parsedExpected) return false;
  const givenVerses = (parsedGiven.verseNumbers ?? [parsedGiven.verse]).join(',');
  const expectedVerses = (parsedExpected.verseNumbers ?? [parsedExpected.verse]).join(',');
  return (
    parsedGiven.bookId === parsedExpected.bookId &&
    parsedGiven.chapter === parsedExpected.chapter &&
    givenVerses === expectedVerses
  );
}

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
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const typedWordCount = useMemo(() => {
    const trimmed = written.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [written]);

  const handleVerify = () => {
    if (!written.trim()) return;
    const engine = getComparisonEngine();
    const exactResult = engine.compareWrittenRecall(written, text);
    const foldedResult = engine.compareWrittenRecall(
      stripDiacritics(written),
      stripDiacritics(text),
    );
    const result =
      foldedResult.matchScore >= exactResult.matchScore
        ? foldedResult
        : exactResult;
    const surfaceTokens = text.trim().split(/\s+/).filter(Boolean);
    const rawOcc = engine.evaluateWordOccurrences(
      stripDiacritics(text),
      stripDiacritics(written),
    );
    const occ: WordOccurrenceDiagnostic = {
      ...rawOcc,
      outcomes: rawOcc.outcomes.map((o) => ({
        ...o,
        surfaceWord: surfaceTokens[o.wordIndex] ?? o.surfaceWord,
      })),
    };
    setVerified(result);
    setOccurrenceDiag(occ);
    setSaved(false);
    setSaveError(false);
    const exactRef = engine.normalize(givenReference) === engine.normalize(referenceLabel);
    const refOk =
      givenReference.trim().length > 0 &&
      (exactRef ||
        foldReference(givenReference) === foldReference(referenceLabel) ||
        matchesCanonicalReference(givenReference, referenceLabel));
    setReferenceCheck(refOk);
    onRecommendNext?.(refOk ? result.matchScore : result.matchScore * 0.85);
  };

  const handleRetry = () => {
    setVerified(null);
    setOccurrenceDiag(null);
    setReferenceCheck(null);
    setWritten('');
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
          repeatedOccurrenceMisses:
            occurrenceDiag?.repeatedOccurrenceMisses ?? 0,
        },
        lang,
      ),
    [
      verified?.matchScore,
      referenceCheck,
      occurrenceDiag?.repeatedOccurrenceMisses,
      lang,
    ],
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
        modality: 'write',
        wordObservations,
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
  const globalPercent =
    verified != null
      ? Math.round(verified.matchScore * 85 + (referenceCheck ? 15 : 0))
      : 0;

  const typedWordsHeader =
    typedWordCount === 1
      ? t('workspace.wordsTypedOne', '{{count}} mot', { count: 1 })
      : t('workspace.wordsTypedMany', '{{count}} mots', {
          count: typedWordCount,
        });

  const trimmedRef = givenReference.trim();

  return (
    <div>
      {/* Aucune référence affichée avant vérification : elle se retrouve de mémoire */}
      <div className="mem4-card">
        <div className="mem4-meta">
          <span>{t('workspace.writingRecall', 'Rappel par écriture')}</span>
          <span className="tabular-nums">
            {verified != null
              ? referenceCheck
                ? t('workspace.referenceRight', 'Référence exacte')
                : t('workspace.referenceWrong', 'Référence à revoir')
              : typedWordsHeader}
          </span>
        </div>

        {verified == null ? (
          <>
            <label htmlFor="mem-write-text" className="sr-only">
              {t('workspace.writePlaceholder', 'Écrivez le verset de mémoire…')}
            </label>
            <textarea
              id="mem-write-text"
              value={written}
              onChange={(e) => setWritten(e.target.value)}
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
              {globalPercent} %
              <small>
                {t('workspace.wordsScoreSub', '{{correct}} / {{total}} mots', {
                  correct: matchedWordCount,
                  total: expectedWordCount,
                })}
                {' · '}
                {referenceCheck
                  ? t('workspace.referenceScoreOk', 'référence exacte')
                  : t(
                      'workspace.referenceScoreMiss',
                      'texte {{pct}} % · référence à corriger',
                      { pct: wordPercent },
                    )}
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
                : verified.wordDiffs
                    .filter((d) => d.type !== 'extra')
                    .map((d, i) =>
                      d.type === 'correct' ? (
                        <span key={i}>
                          <span className="mem4-ok">{d.word}</span>{' '}
                        </span>
                      ) : (
                        <span key={i}>
                          <span className="mem4-ko">
                            <b>{d.word}</b>
                          </span>{' '}
                        </span>
                      ),
                    )}
            </p>

            {/* Verdict explicite de vérification de la référence biblique */}
            <div
              className={`mem4-ref-verdict ${referenceCheck ? 'is-exact' : 'is-miss'}`}
              data-reference-exact={referenceCheck ? 'true' : 'false'}
            >
              <span className="mem4-ref-verdict-icon" aria-hidden="true">
                <DuoIcon icon={referenceCheck ? Check : CancelIcon} size={16} />
              </span>
              <div className="mem4-ref-verdict-body">
                <span className="mem4-ref-verdict-title">
                  {referenceCheck
                    ? t('workspace.referenceVerifiedExact', 'Référence vérifiée')
                    : trimmedRef.length === 0
                      ? t('workspace.referenceMissing', 'Référence non renseignée')
                      : t('workspace.referenceMismatch', 'Référence incorrecte')}
                </span>
                <span className="mem4-ref-verdict-detail">
                  {referenceCheck ? (
                    <strong>{referenceLabel}</strong>
                  ) : trimmedRef.length === 0 ? (
                    <>
                      {t('workspace.referenceExpectedPrefix', 'Attendu')} :{' '}
                      <strong>{referenceLabel}</strong>
                    </>
                  ) : (
                    <>
                      <s>{trimmedRef}</s>
                      {' → '}
                      <strong>{referenceLabel}</strong>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Champ de référence en pilule (masqué après vérification) */}
      {verified == null && (
        <label className="mem4-rf" htmlFor="mem-write-reference">
          <DuoIcon icon={BookOpen} size={20} />
          <span className="sr-only">
            {t('workspace.referenceFromMemory', 'La référence, de mémoire')}
          </span>
          <input
            id="mem-write-reference"
            type="text"
            value={givenReference}
            onChange={(event) => setGivenReference(event.target.value)}
            placeholder={t(
              'workspace.referencePlaceholder',
              'Livre chapitre:verset',
            )}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="done"
          />
        </label>
      )}

      {/* Dock principal */}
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

      {/* Alimentation FSRS après vérification (non-régression FSRS-5) */}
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
              {copy.writeSaved}
            </p>
          )}
        </div>
      )}

      {/* Pédagogie courte sur l'évaluation et la notation de la performance */}
      <aside
        className="mem4-pedagogy"
        aria-label={t('workspace.scoringGuideTitle', 'Comment votre rappel est évalué')}
      >
        <p className="mem4-pedagogy-title">
          {t('workspace.scoringGuideTitle', 'Comment votre rappel est évalué')}
        </p>
        <ul className="mem4-pedagogy-list">
          <li>
            <strong>{t('workspace.scoringWordsLabel', 'Texte (85 %)')}</strong>
            {' — '}
            {t(
              'workspace.scoringWordsDesc',
              'chaque mot est comparé dans l’ordre (accents, casse et ponctuation tolérés), y compris les mots répétés.',
            )}
          </li>
          <li>
            <strong>{t('workspace.scoringRefLabel', 'Référence (15 %)')}</strong>
            {' — '}
            {t(
              'workspace.scoringRefDesc',
              'livre, chapitre et verset sont vérifiés de mémoire ; l’évaluation « Facile » requiert texte et référence exacts.',
            )}
          </li>
          <li>
            <strong>{t('workspace.scoringFsrsLabel', 'Planification FSRS')}</strong>
            {' — '}
            {t(
              'workspace.scoringFsrsDesc',
              'votre score suggère le prochain intervalle, mais vous gardez toujours le choix final.',
            )}
          </li>
        </ul>
      </aside>
    </div>
  );
}

export default ModeWrite;
