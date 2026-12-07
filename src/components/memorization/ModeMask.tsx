/**
 * ModeMask — Phase 4 rappel par mots masqués (§4.3), connecté de bout en bout à FSRS-5.
 */

import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  ArrowRight01Icon as ArrowRight,
  CheckIcon as Check,
  RotateCcwIcon as RotateCcw,
} from '@/components/ui/solar-icons';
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

function forgottenFirst(record: MemorizationRecord | null | undefined): number[] {
  if (!record?.wordPerformance?.length) return [];
  return [...record.wordPerformance]
    .filter((entry) => entry.failedRecalls > 0)
    .sort(
      (a, b) =>
        b.failedRecalls /
          Math.max(1, (b.correctRecalls ?? 0) + b.failedRecalls) -
          a.failedRecalls /
            Math.max(1, (a.correctRecalls ?? 0) + a.failedRecalls) ||
        b.failedRecalls - a.failedRecalls,
    )
    .map((entry) => entry.wordIndex);
}

function splitAttachedPunctuation(token: string): [string, string, string] {
  const match = /^([«“"([\s]*)(.*?)([,.;:!?…»”")\]]*)$/u.exec(token);
  if (!match) return ['', token, ''];
  return [match[1], match[2], match[3]];
}

function foldForMaskComparison(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[^\p{L}\p{N}]/gu, '');
}

interface WordCheck {
  index: number;
  expected: string;
  core: string;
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
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const [maskMode, setMaskMode] = useState<MaskMode>('auto');
  const [level, setLevel] = useState<MaskLevel>(1);
  const [manualMasked, setManualMasked] = useState<Set<number>>(new Set());
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checks, setChecks] = useState<WordCheck[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedRating, setSavedRating] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const comparisonEngine = useMemo(() => getComparisonEngine(), []);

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

  // §4.3 : Niveaux imbriqués (niveau 3 ⊃ niveau 2 ⊃ niveau 1)
  const autoMasked = useMemo(() => {
    const total = lexicalIndices.length;
    if (total === 0) return new Set<number>();
    const lexicalPosByWordIdx = new Map<number, number>();
    lexicalIndices.forEach((wordIdx, pos) =>
      lexicalPosByWordIdx.set(wordIdx, pos),
    );
    const mappedPriority = forgottenFirst(record)
      .map((wordIdx) => lexicalPosByWordIdx.get(wordIdx))
      .filter((pos): pos is number => pos !== undefined);

    const lvl1 = spreadMaskedIndices(
      maskedCountFor(1, total),
      total,
      mappedPriority,
    );
    if (level === 1) {
      return new Set(lvl1.map((pos) => lexicalIndices[pos]));
    }
    const lvl2 = spreadMaskedIndices(maskedCountFor(2, total), total, [
      ...mappedPriority,
      ...lvl1,
    ]);
    if (level === 2) {
      return new Set(lvl2.map((pos) => lexicalIndices[pos]));
    }
    const lvl3 = spreadMaskedIndices(maskedCountFor(3, total), total, [
      ...mappedPriority,
      ...lvl2,
    ]);
    return new Set(lvl3.map((pos) => lexicalIndices[pos]));
  }, [level, record, lexicalIndices]);

  const masked = maskMode === 'auto' ? autoMasked : manualMasked;
  const maskedIndices = useMemo(
    () => [...masked].sort((a, b) => a - b),
    [masked],
  );

  const locked = checks !== null;
  const okCount = useMemo(
    () => (checks ? checks.filter((check) => check.correct).length : 0),
    [checks],
  );
  const score = useMemo(() => {
    if (!checks || checks.length === 0) return 0;
    return okCount / checks.length;
  }, [checks, okCount]);
  const allCorrect = Boolean(checks && checks.length > 0 && okCount === checks.length);

  const effectiveMaskRatio = useMemo(() => {
    if (lexicalIndices.length === 0) return MASK_LEVELS[level - 1];
    return Math.min(
      1,
      Math.max(0.15, maskedIndices.length / lexicalIndices.length),
    );
  }, [lexicalIndices.length, maskedIndices.length, level]);

  const repeatedOccurrenceMisses = useMemo(() => {
    if (!checks) return 0;
    return checks.filter(
      (c) =>
        !c.correct &&
        c.normalizedKey &&
        (occurrenceCounts.get(c.normalizedKey) ?? 1) > 1,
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
      },
      {
        value: FsrsRating.HARD,
        label: t('session.ratingHard', 'Difficile'),
        hint: ratingPreviews[FsrsRating.HARD].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.HARD,
      },
      {
        value: FsrsRating.GOOD,
        label: t('session.ratingGood', 'Bon'),
        hint: ratingPreviews[FsrsRating.GOOD].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.GOOD,
      },
      {
        value: FsrsRating.EASY,
        label: t('session.ratingEasy', 'Facile'),
        hint: ratingPreviews[FsrsRating.EASY].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.EASY,
      },
    ],
    [t, ratingPreviews, pedagogy.recommendedRating],
  );

  const selectMaskMode = (nextMode: MaskMode) => {
    setMaskMode(nextMode);
    setChecks(null);
    setAnswers({});
    setSavedRating(false);
    setSaveError(false);
  };

  const selectLevel = (nextLevel: MaskLevel) => {
    if (locked) return;
    setMaskMode('auto');
    setLevel(nextLevel);
    setChecks(null);
    setAnswers({});
    setSavedRating(false);
    setSaveError(false);
  };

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

  const handleVerify = () => {
    if (maskedIndices.length === 0) return;
    const result: WordCheck[] = maskedIndices.map((index) => {
      const expected = words[index] ?? '';
      const [, core] = splitAttachedPunctuation(expected);
      const normalizedKey = comparisonEngine.normalize(core || expected);
      const foldedExpected = foldForMaskComparison(core || expected);
      const given = (answers[index] ?? '').trim();
      const foldedGiven = foldForMaskComparison(given);
      const correct =
        foldedExpected.length === 0
          ? true
          : given.length > 0 &&
            (comparisonEngine.normalize(given) === normalizedKey ||
              foldedGiven === foldedExpected);
      return {
        index,
        expected,
        core: core || expected,
        normalizedKey,
        given,
        correct,
      };
    });
    setChecks(result);
    setSavedRating(false);
    setSaveError(false);
    const ratio =
      result.filter((check) => check.correct).length / result.length;
    onRecommendNext?.(ratio);
  };

  const handleRetry = () => {
    setChecks(null);
    setAnswers({});
    setSavedRating(false);
    setSaveError(false);
    startedAtRef.current = Date.now();
  };

  const handleRate = async (value: FsrsRating) => {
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
      await onRate(value, {
        modality: 'cloze',
        maskRatio: effectiveMaskRatio,
        wordObservations: observations,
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

  const checkFor = (index: number) =>
    checks?.find((check) => check.index === index);

  const maskedHeaderCount =
    maskedIndices.length === 1
      ? t('workspace.wordsMaskedOne', '1 mot masqué')
      : t('workspace.wordsMaskedMany', '{{count}} mots masqués', {
          count: maskedIndices.length,
        });

  return (
    <section aria-label={referenceLabel}>
      {/* Rangée de contrôle au-dessus de la carte */}
      <div className="mem4-bar2">
        <div
          className="mem4-seg is-two"
          style={{ '--i': maskMode === 'auto' ? 0 : 1 } as CSSProperties}
          role="radiogroup"
          aria-label={t('workspace.maskMode', 'Choix des mots')}
        >
          <button
            type="button"
            role="radio"
            aria-checked={maskMode === 'auto'}
            onClick={() => selectMaskMode('auto')}
          >
            {t('workspace.autoProgressive', 'Auto')}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={maskMode === 'manual'}
            onClick={() => selectMaskMode('manual')}
          >
            {t('workspace.manualPick', 'Je choisis')}
          </button>
        </div>

        {maskMode === 'auto' && (
          <div className="mem4-lv">
            <span className="tabular-nums">
              {t('workspace.levelValue', 'Niveau {{level}} / 3', { level })}
            </span>
            <div
              className="mem4-lv-bars"
              role="group"
              aria-describedby="mem-mask-level-hint"
              aria-label={`${t('workspace.decreaseMask', 'Masquer moins de mots')} / ${t('workspace.increaseMask', 'Masquer plus de mots')}`}
            >
              {([1, 2, 3] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  disabled={locked}
                  aria-pressed={level === lvl}
                  aria-describedby="mem-mask-level-hint"
                  aria-label={t('workspace.levelBarAria', 'Niveau {{level}}', {
                    level: lvl,
                  })}
                  className={cn(lvl <= level && 'is-on')}
                  onClick={() => selectLevel(lvl)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Carte du verset */}
      <div className="mem4-card">
        <div className="mem4-meta">
          <span>{referenceLabel}</span>
          <span className="tabular-nums">{maskedHeaderCount}</span>
        </div>

        <p className="mem4-ver !mb-0">
          {words.map((word, index) => {
            if (!masked.has(index)) {
              if (maskMode === 'manual' && !locked) {
                return (
                  <span key={`${index}-${word}`}>
                    <button
                      type="button"
                      onClick={() => toggleWord(index)}
                      title={t('workspace.maskThisWord', 'Masquer ce mot')}
                      className="mem4-pk"
                    >
                      {word}
                    </button>{' '}
                  </span>
                );
              }
              return <span key={`${index}-${word}`}>{word} </span>;
            }

            const [leading, core, trailing] = splitAttachedPunctuation(word);
            const displayCore = core || word;
            const check = checkFor(index);
            const isInvalid = Boolean(check && !check.correct);

            if (check) {
              if (check.correct) {
                return (
                  <span key={`${index}-${word}`}>
                    {leading}
                    <span className="mem4-ok">{displayCore}</span>
                    {trailing}{' '}
                  </span>
                );
              }
              return (
                <span key={`${index}-${word}`}>
                  {leading}
                  <span className="mem4-ko">
                    <s>{check.given || '…'}</s>
                    <b>{displayCore}</b>
                  </span>
                  {trailing}{' '}
                </span>
              );
            }

            return (
              <span key={`${index}-${word}`}>
                {leading}
                <input
                  ref={(el) => {
                    inputRefs.current[index] = el;
                  }}
                  type="text"
                  value={answers[index] ?? ''}
                  onChange={(event) =>
                    setAnswers((previous) => ({
                      ...previous,
                      [index]: event.target.value,
                    }))
                  }
                  onDoubleClick={() => {
                    if (maskMode === 'manual' && !(answers[index] ?? '')) {
                      toggleWord(index);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      const pos = maskedIndices.indexOf(index);
                      const nextIndex = maskedIndices[pos + 1];
                      if (nextIndex !== undefined) {
                        inputRefs.current[nextIndex]?.focus();
                      } else {
                        handleVerify();
                      }
                    }
                  }}
                  readOnly={locked}
                  aria-label={t('workspace.maskedWordInput', 'Mot {{index}}', {
                    index: index + 1,
                  })}
                  aria-invalid={isInvalid || undefined}
                  aria-describedby="mem-mask-level-hint"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  className={cn('mem-mask-input mem4-bl')}
                  style={{
                    width: `${Math.max(displayCore.length, 3) + 1}ch`,
                  }}
                />
                {trailing}{' '}
              </span>
            );
          })}
        </p>
      </div>

      {/* Texte d'aide unique ou ligne de bilan */}
      <p
        id="mem-mask-level-hint"
        role={checks ? 'status' : undefined}
        aria-live={checks ? 'polite' : undefined}
        className="mem4-note"
      >
        {checks
          ? t(
              'workspace.wordsFoundSummary',
              '{{correct}} / {{total}} mots retrouvés',
              { correct: okCount, total: checks.length },
            )
          : maskMode === 'auto'
            ? t(
                'workspace.typeHint',
                'Écrivez dans les cases : c’est la mémoire qui parle, pas le texte.',
              )
            : t(
                'workspace.manualMaskHint',
                'Touchez les mots que vous voulez masquer.',
              )}
      </p>

      {/* Dock d'action principal */}
      <div className="mem4-dk">
        {!locked ? (
          <button
            type="button"
            disabled={maskedIndices.length === 0}
            onClick={handleVerify}
            className="mem4-pri"
          >
            <DuoIcon icon={Check} size={20} />
            <span>{t('workspace.verify', 'Vérifier')}</span>
          </button>
        ) : allCorrect && onNextMode ? (
          <>
            <button
              type="button"
              onClick={handleRetry}
              aria-label={t('workspace.retry', 'Réessayer')}
              className="mem4-ic"
            >
              <DuoIcon icon={RotateCcw} size={20} />
            </button>
            <button type="button" onClick={onNextMode} className="mem4-pri">
              <span>{t('workspace.passToCards', 'Passer aux Cartes')}</span>
              <DuoIcon icon={ArrowRight} size={20} className="directional" />
            </button>
          </>
        ) : (
          <button type="button" onClick={handleRetry} className="mem4-pri">
            <DuoIcon icon={RotateCcw} size={20} />
            <span>{t('workspace.retry', 'Réessayer')}</span>
          </button>
        )}
      </div>

      {/* Alimentation FSRS après vérification (non-régression FSRS-5) */}
      {checks && onRate && (
        <div className="mem4-fsrs-panel space-y-2.5">
          {repeatedOccurrenceMisses > 0 && (
            <p className="text-xs text-text-secondary">
              {copy.repeatedWordNotice(repeatedOccurrenceMisses)}
            </p>
          )}
          <div className="mem4-rt is-on is-instant">
            {ratingOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-label={option.label}
                data-recommended={option.recommended ? 'true' : undefined}
                disabled={saving || savedRating}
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
          {savedRating && (
            <p
              role="status"
              className="text-center text-xs font-semibold text-success"
            >
              {copy.maskSaved}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default ModeMask;
