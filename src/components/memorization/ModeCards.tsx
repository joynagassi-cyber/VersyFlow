import { RecallFlipCard } from './RecallFlipCard';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { RatingBar } from '@/components/ui/RatingBar';
import { Rating as FsrsRating } from '@/services/review-rating-service';
import {
  buildRatingPreviews,
  describeMemoryPhase,
  evaluateLearningAttempt,
} from '@/domains/fsrs';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { cn } from '@/lib/utils';

export interface ModeCardsProps {
  text: string;
  referenceLabel: string;
  record?: MemorizationRecord | null;
  onRate: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
  onNextMode?: () => void;
}

/** One explicitly selected verse. Never substitute historical record.verseTexts
 * for the actual current passage, and never advance another verse's scheduler. */
export function ModeCards(props: ModeCardsProps) {
  return (
    <RecallCard key={`${props.referenceLabel}:${props.text}`} {...props} />
  );
}

function RecallCard({
  text,
  referenceLabel,
  record,
  onRate,
  onRecommendNext,
  onNextMode,
}: ModeCardsProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;

  const [flipped, setFlipped] = useState(false);
  const [flipCount, setFlipCount] = useState(0);
  const [firstRecallMs, setFirstRecallMs] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [validatedPeak, setValidatedPeak] = useState(false);
  const [failed, setFailed] = useState(false);

  const mountedAtRef = useRef<number>(Date.now());
  const lock = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);

  const wordCount = useMemo(
    () => text.split(/\s+/).filter(Boolean).length,
    [text],
  );

  const phaseSummary = useMemo(
    () => describeMemoryPhase(record?.fsrsState, undefined, lang),
    [record?.fsrsState, lang],
  );

  const pedagogy = useMemo(
    () =>
      evaluateLearningAttempt(
        {
          modality: 'flashcard',
          recallDurationMs: firstRecallMs,
          wordCount,
          flipCount: Math.max(1, flipCount),
        },
        lang,
      ),
    [firstRecallMs, wordCount, flipCount, lang],
  );

  const previews = useMemo(
    () =>
      buildRatingPreviews(record?.fsrsState, {
        locale: lang,
        modality: 'flashcard',
      }),
    [record?.fsrsState, lang],
  );

  const options = useMemo(
    () =>
      [
        {
          value: FsrsRating.AGAIN,
          label: t('session.ratingAgain'),
          hint: previews[FsrsRating.AGAIN].intervalText,
          recommended: flipped && pedagogy.recommendedRating === FsrsRating.AGAIN,
        },
        {
          value: FsrsRating.HARD,
          label: t('session.ratingHard'),
          hint: previews[FsrsRating.HARD].intervalText,
          recommended: flipped && pedagogy.recommendedRating === FsrsRating.HARD,
        },
        {
          value: FsrsRating.GOOD,
          label: t('session.ratingGood'),
          hint: previews[FsrsRating.GOOD].intervalText,
          recommended: flipped && pedagogy.recommendedRating === FsrsRating.GOOD,
        },
        {
          value: FsrsRating.EASY,
          label: t('session.ratingEasy'),
          hint: previews[FsrsRating.EASY].intervalText,
          recommended: flipped && pedagogy.recommendedRating === FsrsRating.EASY,
        },
      ].map((option) => ({
        ...option,
        className:
          'min-h-12 !rounded-sm border border-border !bg-transparent !text-text-primary',
      })),
    [t, previews, flipped, pedagogy.recommendedRating],
  );

  const handleFlip = () => {
    setFlipped((prev) => {
      const next = !prev;
      if (next) {
        setFlipCount((c) => c + 1);
        if (firstRecallMs === 0) {
          setFirstRecallMs(Math.max(200, Date.now() - mountedAtRef.current));
        }
      }
      return next;
    });
  };

  const rate = async (value: string | number) => {
    if (lock.current || saved || !flipped) return;
    lock.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await onRate(value as FsrsRating, {
        modality: 'flashcard',
        startedAt: mountedAtRef.current,
        durationMs: Math.max(500, Date.now() - mountedAtRef.current),
      });
      setSaved(true);
      const isValidated = Number(value) >= Number(FsrsRating.GOOD);
      if (isValidated) {
        hapticSuccess();
        setValidatedPeak(true);
      } else {
        // §7.1 : Oubli (« À revoir ») -> impact léger unique, jamais punitif
        hapticTap();
      }
      // Graduated signal, not a raw self-note: confident recall (single or
      // double flip) recommends the next objective rung; hesitant recall
      // stays in this mode and does not auto-advance the loop.
      onRecommendNext?.(isValidated ? (flipCount <= 2 ? 1 : 0.5) : 0);
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  return (
    <section
      data-validated-peak={validatedPeak ? 'true' : undefined}
      className={cn(
        'space-y-6 rounded-2xl py-4 transition-shadow duration-[var(--dur-standard,331ms)]',
        validatedPeak && 'px-4 ring-1 ring-primary/50',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-2xl text-text-primary">
          {t('rehearsal.cardsTitle')}
        </h2>
        <span className="rounded-full bg-surface-tint px-3 py-1 text-xs font-semibold text-text-secondary">
          {phaseSummary.badge}
        </span>
      </div>
      <p className="text-base leading-relaxed text-text-secondary">
        {t('journey.recallBeforeReveal')}
      </p>
      <RecallFlipCard
        flipped={flipped}
        reference={referenceLabel}
        text={text}
        answerId="workspace-card-answer"
      />
      <Button
        ref={toggle}
        className="min-h-12"
        variant={flipped ? 'outline' : 'default'}
        aria-expanded={flipped}
        aria-controls="workspace-card-answer"
        disabled={saving}
        onClick={handleFlip}
      >
        {t(flipped ? 'workspace.flipBack' : 'workspace.flip')}
      </Button>
      <div className="space-y-1">
        <p className="text-sm text-text-secondary">
          {t('journey.rateAfterReveal')}
        </p>
        {flipped && (
          <p className="text-xs text-text-muted">
            {pedagogy.headline} — {pedagogy.guidance}
          </p>
        )}
      </div>
      <RatingBar
        options={options}
        disabled={!flipped || saving || saved}
        onSelect={(value) => {
          void rate(value);
        }}
      />
      {failed && (
        <p role="alert" className="text-base text-error">
          {t('practice.ratingSaveError')}
        </p>
      )}
      {saved && (
        <p role="status" className="text-base text-text-secondary">
          {t('rehearsal.ratingSaved')}
        </p>
      )}
      {saved && onNextMode && (
        <Button variant="outline" className="min-h-12" onClick={onNextMode}>
          {t('rehearsal.tryWriting')}
        </Button>
      )}
    </section>
  );
}
export default ModeCards;
