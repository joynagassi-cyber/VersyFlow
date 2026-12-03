import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import {
  buildRevealSteps,
  type PracticeVerse,
  type RevealLevel,
} from '@/domains/memorization/practice-passage';
import {
  Rating as FsrsRating,
  describeMemoryPhase,
  evaluateLearningAttempt,
} from '@/domains/fsrs';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';

export interface ModeRevealProps {
  text: string;
  referenceLabel: string;
  verses?: PracticeVerse[];
  record?: MemorizationRecord | null;
  onRate?: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
  onNextMode?: () => void;
}

export function ModeReveal(props: ModeRevealProps) {
  // A changed passage is a new exercise, even if the component stays mounted.
  const identity = JSON.stringify(props.verses ?? props.text);
  return <RevealPassage key={identity} {...props} />;
}

function RevealPassage({
  text,
  verses,
  referenceLabel,
  record,
  onRate,
  onRecommendNext,
  onNextMode,
}: ModeRevealProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const startedAtRef = useRef<number>(Date.now());

  const source = useMemo(
    () =>
      verses ??
      text
        .split(/\n+/)
        .filter((line) => line.trim())
        .map((line, index) => ({ number: index + 1, text: line })),
    [verses, text],
  );
  const [level, setLevel] = useState<RevealLevel>('phrase');
  const steps = useMemo(() => buildRevealSteps(source, level), [source, level]);
  const [revealed, setRevealed] = useState(0);
  const [anchored, setAnchored] = useState(false);
  const [anchoring, setAnchoring] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const complete = steps.length > 0 && revealed === steps.length;
  const phaseSummary = useMemo(
    () => describeMemoryPhase(record?.fsrsState, undefined, lang),
    [record?.fsrsState, lang],
  );
  const pedagogy = useMemo(
    () => evaluateLearningAttempt({ modality: 'discover', accuracy: 1 }, lang),
    [lang],
  );

  const advance = () => {
    if (revealed >= steps.length) return;
    const next = revealed + 1;
    setRevealed(next);
    if (next === steps.length) {
      hapticSuccess();
      onRecommendNext?.(1);
    } else {
      hapticTap();
    }
  };

  const handleAnchorInitial = async () => {
    if (!onRate || anchoring || anchored) return;
    setAnchoring(true);
    setSaveError(false);
    try {
      await onRate(FsrsRating.GOOD, {
        modality: 'discover',
        startedAt: startedAtRef.current,
        durationMs: Math.max(1000, Date.now() - startedAtRef.current),
      });
      hapticSuccess();
      setAnchored(true);
    } catch {
      setSaveError(true);
    } finally {
      setAnchoring(false);
    }
  };

  let offset = 0;
  return (
    <section className="space-y-8 py-4" aria-label={referenceLabel}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-2xl text-text-primary">
            {t('rehearsal.revealTitle')}
          </h2>
          {record && (
            <span className="rounded-full bg-surface-tint px-3 py-1 text-xs font-semibold text-text-secondary">
              {phaseSummary.badge}
            </span>
          )}
        </div>
        <p className="max-w-prose text-base leading-relaxed text-text-secondary">
          {t('rehearsal.revealHint')}
        </p>
        <p
          role="status"
          aria-live="polite"
          className="text-sm text-text-secondary"
        >
          {t('rehearsal.revealProgress', {
            current: revealed,
            total: steps.length,
          })}
        </p>
      </div>
      <fieldset className="border-y border-border py-4">
        <legend className="px-1 text-sm text-text-secondary">
          {t('practicePolish.revealLevel')}
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {(['word', 'phrase', 'verse'] as const).map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={level === value}
              onClick={() => {
                setLevel(value);
                setRevealed(0);
                onRecommendNext?.(0);
              }}
              className={`min-h-12 rounded-sm border px-2 text-sm ${level === value ? 'border-primary font-semibold text-text-primary' : 'border-border text-text-secondary'}`}
            >
              {t(`practicePolish.level_${value}`)}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-text-secondary">
          {t('practicePolish.levelHint')}
        </p>
      </fieldset>
      {source.map((verse) => {
        const verseSteps = steps.filter(
          (step) => step.verseNumber === verse.number,
        );
        const from = offset;
        offset += verseSteps.length;
        const shown = verseSteps.slice(0, Math.max(0, revealed - from));
        const unfinished = shown.length < verseSteps.length;
        return (
          <section
            key={verse.number}
            data-practice-verse={verse.number}
            className="border-t border-border pt-5"
          >
            <h3 className="mb-4 text-sm font-medium text-text-secondary">
              {t('rehearsal.verseNumber', { number: verse.number })}
            </h3>
            <p className="whitespace-pre-wrap font-serif text-2xl leading-relaxed text-text-primary">
              {shown.map((step, index) => (
                <span key={index} data-revealed-text className="done">
                  {step.text}
                </span>
              ))}
              {unfinished && (
                <span
                  aria-hidden="true"
                  className="inline-block h-4 w-24 rounded-sm bg-surface-tint align-baseline"
                />
              )}
            </p>
            {unfinished && shown.length === 0 && (
              <p className="text-sm text-text-secondary">
                {t('rehearsal.notRevealed')}
              </p>
            )}
          </section>
        );
      })}
      {steps.length === 0 ? (
        <p role="alert">{t('practice.passageUnavailable')}</p>
      ) : (
        <div className="flex flex-wrap gap-3 border-t border-border pt-6">
          {!complete && (
            <Button className="min-h-12" onClick={advance}>
              {t('workspace.revealNext', 'Révéler le bloc')}
            </Button>
          )}
          {complete && onNextMode && (
            <Button className="min-h-12" onClick={onNextMode}>
              {t('rehearsal.tryMask')}
            </Button>
          )}
          {complete && onRate && !anchored && (
            <Button
              variant="secondary"
              className="min-h-12"
              disabled={anchoring}
              onClick={() => void handleAnchorInitial()}
            >
              {copy.anchorInitialCta}
            </Button>
          )}
          <Button
            variant="outline"
            className="min-h-12"
            disabled={revealed === 0}
            onClick={() => {
              setRevealed((value) => Math.max(0, value - 1));
              onRecommendNext?.(0);
            }}
          >
            {t('rehearsal.hideLast')}
          </Button>
          <Button
            variant="ghost"
            className="min-h-12"
            disabled={revealed === 0}
            onClick={() => {
              setRevealed(0);
              onRecommendNext?.(0);
            }}
          >
            {t('rehearsal.restart')}
          </Button>
        </div>
      )}
      {saveError && (
        <p role="alert" className="text-base text-error">
          {t('practice.ratingSaveError')}
        </p>
      )}
      {complete && (
        <div className="space-y-1.5">
          <p role="status" className="text-base text-text-secondary">
            {t('rehearsal.revealedHint')}
          </p>
          {onRate && (
            <p className="text-xs text-text-muted">
              {anchored ? copy.anchorInitialSaved : pedagogy.guidance}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
export default ModeReveal;
