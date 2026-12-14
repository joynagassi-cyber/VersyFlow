/**
 * Review Summary Screen — session stats after a review pass.
 * Real data via ProgressService (streak, retention, counts).
 * Tailwind + i18n + Lucide.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { AlertCircleIcon as AlertCircle } from '@/components/ui/solar-icons';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { getFsrsEngine } from '@/services/fsrs-factory';
import { ProgressService } from '@/services/progress-service';
import { getMemorizationService } from '@/services/memorization-service-factory';
import type { ProgressStats } from '@/services/stats-calculator';
import { ReviewSummarySkeleton } from '@/components/ui/ScreenSkeletons';

export default function ReviewSummaryScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';

  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [loading, setLoading] = useState(true);
  // Un échec de lecture produisait un résumé de zéros : « 0 verset mémorisé,
  // 0 % de rétention » se lit comme un constat, pas comme une panne.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const service = getMemorizationService(profileId);
        const progress = new ProgressService(service, getFsrsEngine(), undefined, profileId);
        const data = await progress.getStats();
        if (!cancelled) setStats(data);
      } catch (error) {
        console.error('[ReviewSummary] stats load failed:', error);
        if (!cancelled) {
          setStats(null);
          setFailed(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    setFailed(false);
    setLoading(true);
    void load();
    return () => {
      cancelled = true;
    };
  }, [profileId, attempt]);

  if (loading) {
    return (
      <FullScreenPage title={t('review.summary', 'Résumé de session')} backPath="/review/queue">
        <ReviewSummarySkeleton label={t('common.loading', 'Chargement du résumé...')} />
      </FullScreenPage>
    );
  }

  if (failed || !stats) {
    return (
      <FullScreenPage title={t('review.summary', 'Résumé de session')} backPath="/review/queue">
        <div role="alert" className="g2 flex flex-col items-start gap-3 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-text-primary">
            <DuoIcon icon={AlertCircle} size={20} className="text-error" />
            {t('review.summaryUnavailable', 'Résumé indisponible pour le moment')}
          </p>
          <p className="text-sm text-text-muted">
            {t(
              'practice.summaryReadError',
              'Les statistiques n’ont pas pu être lues. Réessayez pour consulter votre cheminement.',
            )}
          </p>
          <Button variant="default" onClick={() => setAttempt((n) => n + 1)}>
            {t('common.retry', 'Réessayer')}
          </Button>
        </div>
      </FullScreenPage>
    );
  }

  const statCards = [
    { value: stats.totalVerses, label: t('progress.totalVerses', 'Versets') },
    { value: stats.masteredVerses, label: t('progress.versesMastered', 'Versets maîtrisés') },
    { value: stats.inProgressVerses, label: t('progress.inProgress', 'En cours') },
  ];

  return (
    <FullScreenPage title={t('review.summary', 'Résumé de session')} backPath="/review/queue">
      {/* §06 / §27 : le bilan global ne prétend pas mesurer cette séance. */}
      <section className="py-8" aria-labelledby="review-overview">
        <p className="section-label">{t('practice.sessionEnd')}</p>
        <h2 id="review-overview" className="mt-4 font-serif text-2xl">
          {t('practice.journeyOverview')}
        </h2>
        <p className="mt-4 max-w-prose text-base leading-relaxed text-text-secondary">
          {t('practice.globalStatsHint')}
        </p>
        <dl className="my-8 divide-y divide-border border-y border-border">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="flex flex-wrap items-baseline justify-between gap-4 py-5"
            >
              <dt className="text-base text-text-secondary">{card.label}</dt>
              <dd className="stat-value text-2xl">{card.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Actions */}
      <div className="flex flex-col gap-3">
        <Button onClick={() => navigate('/review/queue')}>
          {t('review.startReview', 'Revenir à la file')}
        </Button>
        <Button variant="outline" onClick={() => navigate('/tabs/progress')}>
          {t('progress.yourProgress', 'Voir ma progression')}
        </Button>
      </div>
    </FullScreenPage>
  );
}
