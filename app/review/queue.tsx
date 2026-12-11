/**
 * Review Queue Screen — list of verses due for review
 * Real data via ReviewQueueService + compassionate "Reprise douce" triage
 * when a learner returns with an overdue backlog.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  AlertCircleIcon as AlertCircle,
  CheckmarkCircle01Icon as CheckCircle,
  PlayIcon as Play,
  SparklesIcon as Sparkles,
} from '@/components/ui/solar-icons';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { relativeDayLabel } from '@/lib/relative-day';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { getFsrsEngine } from '@/services/fsrs-factory';
import { ReviewQueueService } from '@/services/review-queue-service';
import { buildGentleBacklogPlan, describeMemoryPhase } from '@/domains/fsrs';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import { ReviewQueueSkeleton } from '@/components/ui/ScreenSkeletons';
import { EmptyState } from '@/components/ui/EmptyState';

interface ReviewItem {
  record: MemorizationRecord;
  isOverdue: boolean;
}

export default function ReviewQueueScreen() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage || i18n.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';

  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const service = getMemorizationService(profileId);
      const queue = new ReviewQueueService(service, getFsrsEngine(), profileId);
      const prioritized = await queue.getPrioritizedQueue();
      const now = Date.now();
      setItems(
        prioritized.map((r) => ({
          record: r,
          isOverdue: r.nextReviewAt !== null && r.nextReviewAt < now,
        })),
      );
    } catch (error) {
      console.error('[ReviewQueue] load failed:', error);
      setFailed(true);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    void load();
  }, [load]);

  const overdue = items.filter((i) => i.isOverdue);
  const due = items.filter((i) => !i.isOverdue);
  const totalDue = items.length;

  const gentlePlan = useMemo(
    () =>
      buildGentleBacklogPlan(
        items.map(({ record }) => ({
          id: record.id,
          reference:
            record.bibleVerseReference ||
            `${record.bookId} ${record.chapterNumber}:${record.verseNumber}`,
          fsrsState: record.fsrsState,
          nextReviewAt: record.nextReviewAt,
          lastReviewedAt: record.lastReviewedAt,
        })),
        undefined,
        lang,
      ),
    [items, lang],
  );

  const formatDate = (timestamp: number | null) =>
    timestamp ? relativeDayLabel(timestamp, lang) : '';

  const renderSection = (title: string, list: ReviewItem[], icon: React.ReactNode) =>
    list.length === 0 ? null : (
      <section className="mt-5">
        <div className="mb-3 flex items-center gap-2">
          {icon}
          <h2 className="card-title flex-1">{title}</h2>
          <span className="rounded-full bg-surface-tint px-2.5 py-0.5 text-sm font-semibold text-text-muted">
            {list.length}
          </span>
        </div>
        <div className="flex flex-col gap-3">
          {list.map(({ record, isOverdue: over }) => {
            const ref =
              record.bibleVerseReference ||
              `${record.bookId} ${record.chapterNumber}:${record.verseNumber}`;
            const phase = describeMemoryPhase(record.fsrsState, undefined, lang);
            return (
              <button
                key={record.id}
                onClick={() =>
                  navigate(`/review/session?recordId=${encodeURIComponent(record.id)}`)
                }
                className="touch-target w-full border-b border-border py-5 text-start"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="card-title">{ref}</span>
                  <span className="text-sm text-text-secondary">
                    {over ? t('editorial.earlierReviews') : t('editorial.plannedReviews')}
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm text-text-secondary">
                  {record.bibleVerseText}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-muted">
                  <span>{formatDate(record.nextReviewAt)}</span>
                  <span>·</span>
                  <span>{phase.badge}</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );

  if (loading) {
    return (
      <FullScreenPage
        title={t('review.todayReviews', 'Révisions du jour')}
        backPath="/tabs/home"
        column="narrow"
      >
        <ReviewQueueSkeleton label={t('common.loading', 'Chargement des révisions...')} />
      </FullScreenPage>
    );
  }

  if (failed) {
    return (
      <FullScreenPage
        title={t('review.todayReviews', 'Révisions du jour')}
        backPath="/tabs/home"
        column="narrow"
      >
        <EmptyState
          tone="inline"
          title={t('editorial.reviewError')}
          description={t('editorial.localErrorHint')}
          actionLabel={t('common.retry')}
          onAction={() => void load()}
        />
      </FullScreenPage>
    );
  }

  if (totalDue === 0) {
    return (
      <FullScreenPage
        title={t('review.todayReviews', 'Révisions du jour')}
        backPath="/tabs/home"
        column="narrow"
      >
        <EmptyState
          className="border-0 py-16"
          icon={<DuoIcon icon={CheckCircle} size={32} className="text-success" />}
          title={t('home.noReviews', 'Tout est à jour')}
          description={t(
            'review.historyEmptyHint',
            'Vous n’avez aucune révision à faire pour le moment.',
          )}
          actionLabel={t('common.backToHome', 'Retour à l’accueil')}
          onAction={() => navigate('/tabs/home')}
        />
      </FullScreenPage>
    );
  }

  return (
    <FullScreenPage
      title={t('review.todayReviews', 'Révisions du jour')}
      backPath="/tabs/home"
      column="narrow"
    >
      <p className="mb-6 max-w-prose text-base leading-relaxed text-text-secondary">
        {t('editorial.reviewIntro')}
      </p>

      {gentlePlan.needsGentleMode ? (
        <section className="mb-6 space-y-3 rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-center gap-2">
            <DuoIcon icon={Sparkles} size={20} className="text-primary" />
            <span className="text-xs font-bold uppercase tracking-wide text-primary">
              {copy.gentleQueueBadge}
            </span>
          </div>
          <h2 className="font-serif text-xl text-text-primary">{gentlePlan.headline}</h2>
          <p className="text-sm leading-relaxed text-text-secondary">{gentlePlan.reassurance}</p>
          <Button
            className="min-h-12 w-full whitespace-normal"
            onClick={() =>
              navigate(`/review/session?gentle=1&limit=${gentlePlan.recommendedBatchSize}`)
            }
          >
            <DuoIcon icon={Play} size={20} />
            {gentlePlan.ctaLabel}
          </Button>
          <Button
            variant="outline"
            className="min-h-12 w-full whitespace-normal"
            onClick={() =>
              navigate(`/review/session?recordId=${encodeURIComponent(items[0].record.id)}`)
            }
          >
            {copy.fullQueueSecondary(totalDue)}
          </Button>
        </section>
      ) : (
        <Button
          className="mb-6 min-h-12 w-full whitespace-normal"
          onClick={() =>
            navigate(`/review/session?recordId=${encodeURIComponent(items[0].record.id)}`)
          }
        >
          <DuoIcon icon={Play} size={20} />
          {t('review.startReview', 'Commencer la révision')} ({totalDue})
        </Button>
      )}

      {renderSection(
        t('editorial.earlierReviews'),
        overdue,
        <DuoIcon icon={AlertCircle} size={20} className="text-text-secondary" />,
      )}
      {renderSection(
        t('editorial.plannedReviews'),
        due,
        <DuoIcon icon={CheckCircle} size={20} className="text-primary" />,
      )}
    </FullScreenPage>
  );
}
