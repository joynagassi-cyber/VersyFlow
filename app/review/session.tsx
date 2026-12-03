/**
 * Review Session Screen — immersive review with deterministic FSRS-5 rating,
 * realistic recall guidance, interval previews, and "Reprise douce" support.
 */

import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  Bookmark01Icon as Bookmark,
  HandIcon as Hand,
  RefreshIcon as RefreshCw,
  RotateCcwIcon as RotateCcw,
  StarIcon as Star,
  CheckIcon as Check,
  CheckmarkCircle01Icon as CheckCircle,
  Cancel01Icon as X,
} from '@/components/ui/solar-icons';
import { EmptyState } from '@/components/ui/EmptyState';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { getFsrsEngine } from '@/services/fsrs-factory';
import { ReviewQueueService } from '@/services/review-queue-service';
import { Rating } from '@/services/review-rating-service';
import {
  buildGentleBacklogPlan,
  buildRatingPreviews,
  describeMemoryPhase,
} from '@/domains/fsrs';
import {
  fsrsRatingToString,
  type MemorizationRecord,
} from '@/domains/memorization/entities';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { notifyPracticeCompleted } from '@/services/notification-service';
import { streakService } from '@/services/streak-service';
import { eventBus, DomainEventTypes } from '@/services/events-service';
import { fireAndForget } from '@/lib/fire-and-forget';
import { ReviewSessionSkeleton } from '@/components/ui/ScreenSkeletons';

interface ReviewItem {
  record: MemorizationRecord;
  reference: string;
  text: string;
  words: string[];
}

/** F-005-C: auto-reveal after this many seconds without a response. */
const AUTO_REVEAL_MS = 30_000;
const MS_PER_DAY = 86_400_000;

export default function ReviewSessionScreen() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';

  const [items, setItems] = useState<ReviewItem[]>([]);
  const [totalAvailable, setTotalAvailable] = useState(0);
  const [isGentleMode, setIsGentleMode] = useState(false);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [showRating, setShowRating] = useState(false);
  const [selected, setSelected] = useState<Rating | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const sessionStartRef = useRef<number>(Date.now());
  const cardAttemptSeedRef = useRef<string>(crypto.randomUUID());
  const reviewSessionIdRef = useRef<string | null>(null);
  const cardStartedAtRef = useRef<number | null>(null);
  const answerRevealRef = useRef<'manual' | 'automatic' | null>(null);
  const lastAttemptedRatingRef = useRef<Rating | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [missingRecordFailed, setMissingRecordFailed] = useState(false);
  const [feedback, setFeedback] = useState<{ scheduledDays: number; label: string } | null>(null);
  const [ratingsAccum, setRatingsAccum] = useState<{
    again: number;
    hard: number;
    good: number;
    easy: number;
  }>({ again: 0, hard: 0, good: 0, easy: 0 });
  const [autoRevealLeft, setAutoRevealLeft] = useState<number | null>(null);
  const autoRevealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = items[index];
  const progress = items.length > 0 ? ((index + 1) / items.length) * 100 : 0;

  const cancelAutoReveal = () => {
    if (autoRevealTimer.current) {
      clearTimeout(autoRevealTimer.current);
      autoRevealTimer.current = null;
    }
    setAutoRevealLeft(null);
  };

  useEffect(() => {
    cancelAutoReveal();
    if (loading || !current || revealed) return;
    setAutoRevealLeft(30);
    const startedAt = Date.now();
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((AUTO_REVEAL_MS - (Date.now() - startedAt)) / 1000));
      setAutoRevealLeft(remaining);
      if (remaining <= 0) {
        autoRevealTimer.current = null;
        answerRevealRef.current = 'automatic';
        setRevealed(true);
        return;
      }
      autoRevealTimer.current = setTimeout(tick, 1000);
    };
    autoRevealTimer.current = setTimeout(tick, 1000);
    return () => {
      if (autoRevealTimer.current) {
        clearTimeout(autoRevealTimer.current);
        autoRevealTimer.current = null;
      }
    };
  }, [index, revealed, loading, current]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setLoadFailed(false);
      setIndex(0);
      setRevealed(false);
      setShowRating(false);
      setFeedback(null);
      reviewSessionIdRef.current = crypto.randomUUID();
      cardStartedAtRef.current = null;
      answerRevealRef.current = null;
      sessionStartRef.current = Date.now();
      try {
        const service = getMemorizationService(profileId);
        const queue = new ReviewQueueService(service, getFsrsEngine(), profileId);
        const prioritized = await queue.getPrioritizedQueue();
        if (cancelled) return;
        setTotalAvailable(prioritized.length);

        const startId = params.get('recordId');
        const gentleParam = params.get('gentle') === '1';
        const limitRaw = parseInt(params.get('limit') ?? '0', 10);

        let workingRecords = prioritized;
        if (gentleParam && prioritized.length > 0) {
          const cap = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 4;
          const gentle = buildGentleBacklogPlan(
            prioritized.map((r) => ({
              id: r.id,
              reference:
                r.bibleVerseReference ||
                `${r.bookId} ${r.chapterNumber}:${r.verseNumber}`,
              fsrsState: r.fsrsState,
              nextReviewAt: r.nextReviewAt,
              lastReviewedAt: r.lastReviewedAt,
            })),
            undefined,
            lang,
            cap,
          );
          const selectedIds = new Set(gentle.prioritizedSlice.map((x) => x.id));
          workingRecords = prioritized.filter((r) => selectedIds.has(r.id));
          setIsGentleMode(true);
        } else if (Number.isFinite(limitRaw) && limitRaw > 0) {
          workingRecords = prioritized.slice(0, limitRaw);
          setIsGentleMode(false);
        } else {
          setIsGentleMode(false);
        }

        let list = workingRecords.map((record) => ({
          record,
          reference:
            record.bibleVerseReference ||
            `${record.bookId} ${record.chapterNumber}:${record.verseNumber}`,
          text: record.bibleVerseText,
          words: (record.bibleVerseText ?? '').split(/\s+/).filter(Boolean),
        }));
        if (startId) {
          const pos = list.findIndex((i) => i.record.id === startId);
          if (pos > 0) list = [...list.slice(pos), ...list.slice(0, pos)];
        }
        cardStartedAtRef.current = list.length > 0 ? Date.now() : null;
        setItems(list);
        const overdue = list.filter(
          (i) => i.record.nextReviewAt && i.record.nextReviewAt <= Date.now(),
        ).length;
        eventBus.emit({
          id: crypto.randomUUID(),
          type: DomainEventTypes.REVIEW_SESSION_STARTED,
          timestamp: Date.now(),
          payload: {
            versesCount: list.length,
            overdueCount: overdue,
            scheduledCount: list.length - overdue,
          },
        });
      } catch (error) {
        console.error('[ReviewSession] load failed:', error);
        if (!cancelled) {
          setItems([]);
          setLoadFailed(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [profileId, params, attempt, lang]);

  const resetCard = () => {
    cardAttemptSeedRef.current = crypto.randomUUID();
    cardStartedAtRef.current = Date.now();
    answerRevealRef.current = null;
    lastAttemptedRatingRef.current = null;
    setRevealed(false);
    setShowRating(false);
    setSelected(null);
    setFeedback(null);
    setSaveFailed(false);
    setMissingRecordFailed(false);
  };

  const goNext = () => {
    cancelAutoReveal();
    if (index < items.length - 1) {
      setIndex((i) => i + 1);
      resetCard();
    } else {
      eventBus.emit({
        id: crypto.randomUUID(),
        type: DomainEventTypes.REVIEW_SESSION_FINISHED,
        timestamp: Date.now(),
        payload: {
          versesReviewed: items.length,
          ratingsDistribution: ratingsAccum,
          totalTimeMs: Math.max(0, Date.now() - sessionStartRef.current),
          avgStabilityDelta: 0,
        },
      });
      navigate('/review/summary', { replace: true });
    }
  };

  const rate = async (rating: Rating) => {
    if (!current || savingRef.current) return;
    savingRef.current = true;
    lastAttemptedRatingRef.current = rating;
    setSaving(true);
    setSaveFailed(false);
    setMissingRecordFailed(false);
    cancelAutoReveal();
    setSelected(rating);
    setShowRating(true);
    try {
      const nowMs = Date.now();
      const priorState = current.record.fsrsState;
      const stabilityBefore = priorState?.stability ?? 0;
      const difficultyBefore = priorState?.difficulty ?? 0;
      const actualInterval =
        current.record.lastReviewedAt != null
          ? Math.max(0, Math.round((nowMs - current.record.lastReviewedAt) / MS_PER_DAY))
          : priorState?.lastInterval ?? null;

      const engine = getFsrsEngine();
      const review = await engine.review(priorState, rating);
      const attemptId = `${cardAttemptSeedRef.current}:${rating}`;
      const updated = await getMemorizationService(profileId).updateRecordAfterReview(
        current.record.id,
        rating,
        review.state,
        review.due.getTime(),
        current.record.wordPerformance,
        stabilityBefore,
        difficultyBefore,
        review.scheduledDays,
        actualInterval,
        profileId,
        nowMs,
        attemptId,
        {
          sessionId: reviewSessionIdRef.current,
          startedAt: cardStartedAtRef.current,
          answerReveal: answerRevealRef.current,
        },
      );
      if (updated === false) {
        setFeedback(null);
        setShowRating(false);
        setSelected(null);
        setMissingRecordFailed(true);
        setSaveFailed(true);
        return;
      }
      if (streakService && typeof streakService.incrementStreak === 'function') {
        void streakService.incrementStreak().catch(() => {});
      }
      notifyPracticeCompleted(lang);

      const ratingKey = fsrsRatingToString(rating);
      setRatingsAccum((prev) => ({
        ...prev,
        [ratingKey]: (prev[ratingKey] ?? 0) + 1,
      }));
      setFeedback({ scheduledDays: review.scheduledDays, label: ratingLabel(rating) });
    } catch (error) {
      console.error('[ReviewSession] rating failed:', error);
      setFeedback(null);
      setShowRating(false);
      setSelected(null);
      setMissingRecordFailed(false);
      setSaveFailed(true);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const recoverAfterSaveFailure = () => {
    if (savingRef.current) return;
    if (missingRecordFailed || lastAttemptedRatingRef.current === null) {
      resetCard();
      setIndex(0);
      setAttempt((value) => value + 1);
      return;
    }
    void rate(lastAttemptedRatingRef.current);
  };

  const ratingLabel = (rating: Rating) => {
    switch (rating) {
      case Rating.AGAIN:
        return t('session.ratingAgain', 'À revoir');
      case Rating.HARD:
        return t('session.ratingHard', 'Difficile');
      case Rating.GOOD:
        return t('session.ratingGood', 'Bon');
      case Rating.EASY:
        return t('session.ratingEasy', 'Facile');
      default:
        return '';
    }
  };

  const previews = useMemo(
    () =>
      buildRatingPreviews(current?.record?.fsrsState, {
        locale: lang,
        modality: 'review',
      }),
    [current?.record?.fsrsState, lang],
  );

  const phaseSummary = useMemo(
    () => describeMemoryPhase(current?.record?.fsrsState, undefined, lang),
    [current?.record?.fsrsState, lang],
  );

  const ratingOptions = useMemo(
    () => [
      {
        rating: Rating.AGAIN,
        hint: previews[Rating.AGAIN].intervalText,
        icon: <DuoIcon icon={RotateCcw} size={20} />,
        cls: 'border border-border bg-surface text-text-primary',
      },
      {
        rating: Rating.HARD,
        hint: previews[Rating.HARD].intervalText,
        icon: <DuoIcon icon={X} size={20} />,
        cls: 'border border-border bg-surface text-text-primary',
      },
      {
        rating: Rating.GOOD,
        hint: previews[Rating.GOOD].intervalText,
        icon: <DuoIcon icon={Check} size={20} />,
        cls: 'border border-primary/50 bg-surface text-text-primary',
      },
      {
        rating: Rating.EASY,
        hint: previews[Rating.EASY].intervalText,
        icon: <DuoIcon icon={Star} size={20} />,
        cls: 'border border-border bg-surface text-text-primary',
      },
    ],
    [previews],
  );

  if (loading) {
    return (
      <FullScreenPage title={t('review.startReview', 'Révision')} backPath="/review/queue">
        <ReviewSessionSkeleton label={t('common.loading', 'Chargement de la session...')} />
      </FullScreenPage>
    );
  }

  if (loadFailed) {
    return (
      <FullScreenPage title={t('review.todayReviews', 'Révisions du jour')} backPath="/review/queue">
        <EmptyState tone="inline" title={t('editorial.reviewError')} description={t('editorial.localErrorHint')} actionLabel={t('common.retry')} onAction={() => setAttempt((value) => value + 1)} />
      </FullScreenPage>
    );
  }

  if (!current) {
    return (
      <FullScreenPage title={t('review.todayReviews', 'Révisions du jour')} backPath="/review/queue">
        <EmptyState
          className="border-0 py-16"
          icon={<DuoIcon icon={CheckCircle} size={32} className="text-success" />}
          title={t('home.noReviews', 'Tout est à jour')}
          actionLabel={t('review.startReview', 'Retour à la file')}
          onAction={() => navigate('/review/queue')}
        />
      </FullScreenPage>
    );
  }

  return (
    <FullScreenPage
      title={t('review.startReview', 'Révision')}
      showBack={false}
      right={
        <button
          disabled={saving}
          onClick={() => navigate('/review/queue')}
          className="touch-target rounded-full bg-surface px-4 py-1.5 text-sm font-semibold text-text-secondary shadow-sm"
        >
          {t('common.close', 'Fermer')}
        </button>
      }
    >
      {isGentleMode && totalAvailable > items.length && (
        <p className="mb-3 rounded-2xl bg-surface-tint px-4 py-2.5 text-xs text-text-secondary">
          {copy.gentleSessionBanner(items.length, totalAvailable)}
        </p>
      )}

      {/* Progress */}
      <div className="mb-4">
        <div role="progressbar" aria-label={t('practice.sessionPosition')} aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={index + 1} className="h-1.5 w-full overflow-hidden rounded-full bg-surface-tint">
          <div className="h-full rounded-full bg-primary" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-2 text-center text-xs text-text-muted">
          {index + 1} / {items.length}
        </p>
      </div>

      {/* Card */}
      <div className="g2 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-tint px-3 py-1.5 text-xs font-semibold text-primary">
            <DuoIcon icon={Bookmark} size={16} />
            {current.reference}
          </span>
          <span className="rounded-full bg-surface-tint px-3 py-1 text-xs text-text-secondary">
            {phaseSummary.badge}
          </span>
        </div>

        {!revealed ? (
          <button
            onClick={() => {
              cancelAutoReveal();
              answerRevealRef.current = 'manual';
              setRevealed(true);
            }}
            className="flex w-full flex-col items-center gap-4 rounded-xl py-8"
          >
            <div aria-hidden="true" className="flex flex-wrap justify-center gap-2">
              {current.words.map((_, i) => (
                <span
                  key={i}
                  className="rounded-full bg-surface-tint px-3 py-1.5 text-sm text-text-muted"
                >
                  •••
                </span>
              ))}
            </div>
            <span className="flex items-center gap-2 text-sm text-text-muted">
              <DuoIcon icon={Hand} size={16} className="text-primary" />
              {t('session.tapToReveal', 'Tape pour révéler le verset')}
            </span>
            {autoRevealLeft !== null && autoRevealLeft > 0 && (
              <span aria-hidden="true" className="text-xs tabular-nums text-text-tertiary">
                {t('review.autoRevealIn', 'Révélation auto dans {{seconds}}s', { seconds: autoRevealLeft })}
              </span>
            )}
          </button>
        ) : (
          <div className="flex flex-col items-center gap-4 py-4">
            <p className="bible-text text-center text-lg leading-7 text-text-primary">
              {current.text}
            </p>
            <span className="flex items-center gap-2 border-t border-border pt-4 text-sm text-text-muted">
              <DuoIcon icon={RefreshCw} size={16} />
              {t('review.iRecalled', 'Comment te souvenais-tu de ce verset ?')}
            </span>
          </div>
        )}
      </div>

      {/* Rating */}
      {revealed && !showRating && (
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {ratingOptions.map(({ rating, hint, icon, cls }) => {
            const label = ratingLabel(rating);
            return (
              <button
                key={rating}
                aria-label={label}
                onClick={() => fireAndForget(rate(rating), 'review:rate')}
                disabled={saving}
                className={cn(
                  'touch-target flex min-h-12 flex-col items-center justify-center gap-1.5 rounded-xl px-2 py-3.5 text-sm',
                  cls,
                )}
              >
                {icon}
                <span className="font-semibold">{label}</span>
                <span aria-hidden="true" className="text-xs text-text-muted tabular-nums">
                  {hint}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {saving && <p role="status" className="mt-4 text-sm text-text-secondary">{t('common.saving')}</p>}
      {saveFailed && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3.5 text-sm text-text-primary"
        >
          <span>{t('practice.ratingSaveError')}</span>
          <Button
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={recoverAfterSaveFailure}
          >
            {t('common.retry')}
          </Button>
        </div>
      )}

      {/* Feedback */}
      {showRating && feedback && selected && (
        <div className="g2 mt-5 p-5">
          <div className="mb-3 flex items-center gap-2">
            <DuoIcon icon={Check} size={24} className="text-success" />
            <p className="text-lg font-bold text-text-primary">{feedback.label}</p>
          </div>
          <div className="flex items-center justify-between border-b border-divider pb-3">
            <span className="text-sm text-text-tertiary">
              {t('session.nextReview', 'Prochain rappel')}
            </span>
            <span className="text-sm font-semibold text-text-primary">
              {t('practice.reviewInDays', { count: feedback.scheduledDays, days: feedback.scheduledDays })}
            </span>
          </div>
          <Button className="mt-4 w-full" onClick={goNext}>
            {index < items.length - 1 ? t('session.proceed', 'Continuer') : t('common.done', 'Terminer')}
          </Button>
        </div>
      )}
    </FullScreenPage>
  );
}
