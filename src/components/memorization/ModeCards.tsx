import { RecallFlipCard } from './RecallFlipCard';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { RatingBar } from '@/components/ui/RatingBar';
import { Rating as FsrsRating } from '@/services/review-rating-service';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { cn } from '@/lib/utils';

export interface ModeCardsProps {
  text: string;
  referenceLabel: string;
  record?: MemorizationRecord | null;
  onRate: (rating: FsrsRating) => Promise<void>;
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
  onRate,
  onRecommendNext,
  onNextMode,
}: ModeCardsProps) {
  const { t } = useTranslation();
  const [flipped, setFlipped] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [validatedPeak, setValidatedPeak] = useState(false);
  const [failed, setFailed] = useState(false);
  const lock = useRef(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const options = [
    { value: FsrsRating.AGAIN, label: t('session.ratingAgain') },
    { value: FsrsRating.HARD, label: t('session.ratingHard') },
    { value: FsrsRating.GOOD, label: t('session.ratingGood') },
    { value: FsrsRating.EASY, label: t('session.ratingEasy') },
  ].map((option) => ({
    ...option,
    className:
      'min-h-12 !rounded-sm border border-border !bg-transparent !text-text-primary',
  }));
  const rate = async (value: string | number) => {
    if (lock.current || saved || !flipped) return;
    lock.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await onRate(value as FsrsRating);
      setSaved(true);
      const isValidated = Number(value) >= Number(FsrsRating.GOOD);
      if (isValidated) {
        hapticSuccess();
        setValidatedPeak(true);
      } else {
        // §7.1 : Oubli (« À revoir ») -> impact léger unique, jamais punitif
        hapticTap();
      }
      onRecommendNext?.(isValidated ? 1 : 0);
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
      <h2 className="font-serif text-2xl text-text-primary">
        {t('rehearsal.cardsTitle')}
      </h2>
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
        onClick={() => setFlipped((value) => !value)}
      >
        {t(flipped ? 'workspace.flipBack' : 'workspace.flip')}
      </Button>
      <p className="text-sm text-text-secondary">
        {t('journey.rateAfterReveal')}
      </p>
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
