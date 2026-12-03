import { RecallFlipCard } from '@/components/memorization/RecallFlipCard';
import { bibleBookName } from '@/lib/bible-book-name';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { RatingBar } from '@/components/ui/RatingBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { LocalReadError } from '@/components/ui/LocalReadError';
import { FlashcardSkeleton } from '@/components/ui/ScreenSkeletons';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { notifyPracticeCompleted } from '@/services/notification-service';
import { streakService } from '@/services/streak-service';
import {
  Rating as FsrsRating,
  buildRatingPreviews,
  describeMemoryPhase,
} from '@/domains/fsrs';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { useBibleBooks } from '@/hooks/useBibleBooks';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { LocalMemorizationService } from '@/services/local-memorization-service';

export default function FlashcardScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language || 'fr';
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const navigate = useNavigate();
  const { byId } = useBibleBooks();
  const [cards, setCards] = useState<MemorizationRecord[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [ratedCurrent, setRatedCurrent] = useState(false);
  const [savingRating, setSavingRating] = useState(false);
  const [ratingFailed, setRatingFailed] = useState(false);
  const attemptSeedRef = useRef<string>(crypto.randomUUID());

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    void getMemorizationService()
      .getAllMemorized()
      .then((records) => {
        if (cancelled) return;
        setCards(records.filter((record) => record.bibleVerseText?.trim()));
        setPosition(0);
        setRevealed(false);
        setRatedCurrent(false);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const card = cards[position];
  const reference = card
    ? `${byId.get(card.bookId)?.displayName ?? bibleBookName(card.bookId, lang)} ${card.chapterNumber}:${card.verseNumber}`
    : '';

  const phase = useMemo(
    () => describeMemoryPhase(card?.fsrsState, undefined, lang),
    [card?.fsrsState, lang],
  );
  const previews = useMemo(
    () =>
      buildRatingPreviews(card?.fsrsState, {
        locale: lang,
        modality: 'flashcard',
      }),
    [card?.fsrsState, lang],
  );

  const canPersistRating = useMemo(() => {
    const svc = getMemorizationService() as Partial<LocalMemorizationService>;
    return typeof svc.recordLearningAttempt === 'function';
  }, []);

  const ratingOptions = useMemo(
    () => [
      {
        value: FsrsRating.AGAIN,
        label: t('session.ratingAgain'),
        hint: previews[FsrsRating.AGAIN].intervalText,
        className: 'border border-border bg-surface text-text-primary',
      },
      {
        value: FsrsRating.HARD,
        label: t('session.ratingHard'),
        hint: previews[FsrsRating.HARD].intervalText,
        className: 'border border-border bg-surface text-text-primary',
      },
      {
        value: FsrsRating.GOOD,
        label: t('session.ratingGood'),
        hint: previews[FsrsRating.GOOD].intervalText,
        recommended: true,
        className: 'border border-primary/50 bg-surface text-text-primary',
      },
      {
        value: FsrsRating.EASY,
        label: t('session.ratingEasy'),
        hint: previews[FsrsRating.EASY].intervalText,
        className: 'border border-border bg-surface text-text-primary',
      },
    ],
    [t, previews],
  );

  const handleRate = async (val: string | number) => {
    if (!card || savingRating || ratedCurrent) return;
    const svc = getMemorizationService() as Partial<LocalMemorizationService>;
    if (typeof svc.recordLearningAttempt !== 'function') return;
    setSavingRating(true);
    setRatingFailed(false);
    try {
      const updated = await svc.recordLearningAttempt({
        bookId: card.bookId,
        chapterNumber: card.chapterNumber,
        verseNumber: card.verseNumber,
        endVerse: card.endVerse,
        translationId: card.translationId || 'lsg',
        bibleVerseReference: card.bibleVerseReference || reference,
        bibleVerseText: card.bibleVerseText,
        verseTexts: card.verseTexts,
        rating: val as FsrsRating,
        modality: 'flashcard',
        attemptId: `${attemptSeedRef.current}:${val}`,
      });
      setCards((prev) =>
        prev.map((item, idx) => (idx === position ? updated.record : item)),
      );
      setRatedCurrent(true);
      if (streakService && typeof streakService.incrementStreak === 'function') {
        void streakService.incrementStreak().catch(() => {});
      }
      notifyPracticeCompleted(lang);
    } catch {
      setRatingFailed(true);
    } finally {
      setSavingRating(false);
    }
  };

  return (
    <FullScreenPage
      title={t('session.flashcards', 'Flashcards')}
      backPath="/tabs/home"
    >
      <div className="mx-auto max-w-prose space-y-8 py-8 pb-16">
        <p className="text-base leading-relaxed text-text-secondary">
          {t('journey.freeRecallHint')}
        </p>
        {status === 'loading' ? (
          <FlashcardSkeleton label={t('common.loading')} />
        ) : status === 'error' ? (
          <LocalReadError onRetry={() => setAttempt((n) => n + 1)} />
        ) : cards.length === 0 ? (
          <EmptyState
            tone="inline"
            title={t('session.noFlashcards')}
            description={t('session.noFlashcardsHint')}
            actionLabel={t('editorial.choosePassage')}
            onAction={() => navigate('/bible/explorer')}
          />
        ) : !card ? (
          <EmptyState
            tone="inline"
            title={t('practice.sessionEnd')}
            description={t('journey.freeRecallEnd')}
            actionLabel={t('practice.openReviewQueue')}
            onAction={() => navigate('/review/queue')}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-sm text-text-secondary">
                {t('session.verseOf', {
                  current: position + 1,
                  total: cards.length,
                })}
              </p>
              {card.fsrsState && (
                <span className="rounded-full bg-surface-tint px-3 py-1 text-xs text-text-secondary">
                  {phase.badge}
                </span>
              )}
            </div>
            <section className="space-y-6">
              <RecallFlipCard
                key={card.id}
                flipped={revealed}
                reference={reference}
                text={card.bibleVerseText}
                answerId="recall-answer"
              />
              <Button
                variant={revealed ? 'outline' : 'default'}
                className="min-h-12"
                aria-expanded={revealed}
                aria-controls="recall-answer"
                onClick={() => setRevealed((value) => !value)}
              >
                {t(revealed ? 'journey.hideText' : 'journey.showText')}
              </Button>
            </section>
            {revealed && canPersistRating && (
              <div className="space-y-2 rounded-2xl bg-surface-tint p-4">
                <RatingBar
                  options={ratingOptions}
                  disabled={savingRating || ratedCurrent}
                  onSelect={(v) => void handleRate(v)}
                />
                {ratedCurrent && (
                  <p role="status" className="text-xs font-semibold text-success">
                    {copy.standaloneSaved}
                  </p>
                )}
                {ratingFailed && (
                  <p role="alert" className="text-xs text-text-primary">
                    {t('practice.ratingSaveError')}
                  </p>
                )}
              </div>
            )}
            {revealed && (
              <Button
                className="min-h-12"
                onClick={() => {
                  attemptSeedRef.current = crypto.randomUUID();
                  setPosition((value) => value + 1);
                  setRevealed(false);
                  setRatedCurrent(false);
                  setRatingFailed(false);
                }}
              >
                {t(
                  position === cards.length - 1
                    ? 'journey.finishPractice'
                    : 'session.proceed',
                )}
              </Button>
            )}
          </>
        )}
      </div>
    </FullScreenPage>
  );
}
