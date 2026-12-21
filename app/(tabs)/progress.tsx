/**
 * Progress Tab — l'essentiel, puis les détails sur demande.
 *
 * La page avait accumulé six graphiques, deux échelles de gris et quatre
 * couleurs d'accent : on ne savait plus ce qui comptait. Elle garde ici une
 * seule famille de cartes (même surface, même rayon, même padding), quatre
 * chiffres, une comparaison honnête et un seul appel à l'action. Les courbes
 * profondes existent toujours, mais derrière « Statistiques détaillées ».
 *
 * Tailwind + i18n + tokens : aucune couleur littérale.
 */

import { useEffect, useState } from 'react';
import { ProgressSkeleton } from '@/components/ui/ScreenSkeletons';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  TrendingUpIcon as TrendingUp,
  TrendingDownIcon as TrendingDown,
  ArrowRight01Icon as ArrowRight,
  BookOpen01Icon as BookOpen,
} from '@/components/ui/solar-icons';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { StatsDashboard } from '@/components/charts/StatsDashboard';
import { isMockMode } from '@/dev/mode';
import { getFsrsEngine } from '@/services/fsrs-factory';
import { ProgressService } from '@/services/progress-service';
import type { ProgressStats } from '@/services/stats-calculator';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { formatProgressLabel } from '@/lib/progress-label';

// Exemples de présentation : jamais écrits dans les dépôts ou services FSRS.
const DEMO_STATS: ProgressStats = {
  totalVerses: 42,
  masteredVerses: 18,
  inProgressVerses: 24,
  dueForReview: 5,
  streakCount: 7,
  longestStreak: 12,
  weeklyTrend: { thisWeek: 6, lastWeek: 4, changePercentage: 50 },
  avgSessionDurationMin: 4.5,
};

export default function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';

  const [realStats, setStats] = useState<ProgressStats | null>(null);
  const [demo, setDemo] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const stats = demo ? DEMO_STATS : realStats;
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setStats(null);
    const load = async () => {
      try {
        const service = getMemorizationService(profileId);
        const progressService = new ProgressService(service, getFsrsEngine(), undefined, profileId);
        const data = await progressService.getStats();
        if (!cancelled) setStats(data);
      } catch (error) {
        console.error('[Progress] Stats load failed:', error);
        if (!cancelled) setStats(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [profileId, attempt]);

  const change = stats?.weeklyTrend.changePercentage ?? 0;
  const hasComparison = (stats?.weeklyTrend.lastWeek ?? 0) > 0;
  const statCards = stats
    ? [
        {
          label: t('progress.totalVerses', 'Versets'),
          value: stats.totalVerses,
        },
        {
          label: formatProgressLabel(
            t('progress.mastered', 'Maîtrisés'),
            stats.masteredVerses,
            i18n.resolvedLanguage || i18n.language,
          ),
          value: stats.masteredVerses,
        },
        {
          label: t('progress.toReview', 'À réviser'),
          value: stats.dueForReview,
        },
        {
          label: t('progress.streak', 'Série'),
          value: stats.streakCount,
          unit: t('progress.days', 'jours'),
        },
      ]
    : [];
  const mastery =
    stats && stats.totalVerses > 0
      ? Math.round((stats.masteredVerses / stats.totalVerses) * 100)
      : null;
  const isEmpty = !demo && stats?.totalVerses === 0;

  return (
    <div className="screen-column progress-premium h-full overflow-y-auto">
      <div className="progress-content">
        <header className="g1 tab-heading progress-heading">
          <p className="section-label">{t('nav.progress', 'Progression')}</p>
          <div className="progress-head-row">
            <h1 className="page-title">{t('progress.yourProgress', 'Votre progression')}</h1>
            <button
              type="button"
              className="progress-demo-toggle"
              aria-pressed={demo}
              onClick={() => setDemo((value) => !value)}
            >
              {demo
                ? isMockMode()
                  ? t('demo.exitLongPreview', 'Revenir à la session démo')
                  : t('demo.exit', 'Quitter la démo')
                : isMockMode()
                  ? t('demo.enterLongPreview', 'Simuler 6 mois')
                  : t('demo.enter', 'Voir la démo')}
            </button>
          </div>
          {demo && (
            <p className="progress-demo-notice" role="status">
              {t(
                'demo.notice',
                'Données fictives pour cet écran uniquement. Vos données réelles ne sont pas modifiées.',
              )}
            </p>
          )}
        </header>

        {loading && !demo ? (
          <ProgressSkeleton label={t('progress.loading', 'Chargement des statistiques…')} />
        ) : !stats ? (
          <section className="g2 progress-card progress-message" role="status">
            <h2>{t('progress.unavailable', 'Statistiques indisponibles')}</h2>
            <p>
              {t(
                'progress.unavailableHint',
                'Réessayez plus tard pour afficher votre progression.',
              )}
            </p>
            <button
              type="button"
              className="progress-secondary"
              onClick={() => setAttempt((value) => value + 1)}
            >
              {t('common.retry')}
            </button>
          </section>
        ) : isEmpty ? (
          <section className="g2 progress-empty" aria-labelledby="progress-empty-title">
            <span className="progress-empty-mark" aria-hidden="true">
              <DuoIcon icon={BookOpen} size={32} />
            </span>
            <h2 id="progress-empty-title">
              {t('progress.empty', 'Votre progression commence ici')}
            </h2>
            <p>
              {t(
                'progress.emptyHint',
                'Mémorisez un premier verset : votre série, votre maîtrise et votre rythme apparaîtront ici.',
              )}
            </p>
            <div className="progress-empty-actions">
              <button
                type="button"
                className="progress-primary"
                onClick={() => navigate('/bible/explorer')}
              >
                {t('progress.startNow', 'Commencer')}
                <DuoIcon icon={ArrowRight} size={20} className="directional" />
              </button>
            </div>
          </section>
        ) : (
          <>
            {/* Quatre chiffres, une seule tuile : même surface, même hauteur. */}
            <section
              className="progress-stat-grid"
              aria-label={t('progress.yourProgress', 'Votre progression')}
            >
              {statCards.map(({ label, value, unit }) => (
                <article className="g2 progress-stat" key={label}>
                  <span className="progress-stat-label section-label">{label}</span>
                  <strong>
                    {value}
                    {unit && (
                      <span className="text-base font-semibold text-text-muted"> {unit}</span>
                    )}
                  </strong>
                </article>
              ))}
            </section>

            <div className="progress-detail-grid">
              <section className="g2 progress-card">
                <h2>{t('progress.trend', 'Tendance hebdomadaire')}</h2>
                <p className="progress-week-value">
                  <strong>{stats.weeklyTrend.thisWeek}</strong>
                  <span>{t('progress.thisWeek', 'Cette semaine')}</span>
                </p>
                <p className="progress-trend-change">
                  {hasComparison ? (
                    <>
                      <DuoIcon icon={change < 0 ? TrendingDown : TrendingUp} size={16} />
                      {change > 0 ? '+' : ''}
                      {change}% {t('progress.vsLastWeek', 'vs semaine précédente')}
                      <span className="progress-trend-baseline">
                        {t('progress.lastWeek', 'Semaine dernière')} · {stats.weeklyTrend.lastWeek}
                      </span>
                    </>
                  ) : (
                    t('progress.noComparison', 'Pas de comparaison disponible')
                  )}
                </p>
              </section>

              <section className="g2 progress-card">
                <h2>{t('progress.masteryTitle', 'Maîtrise')}</h2>
                <p className="progress-mastery">
                  <strong>{mastery === null ? '—' : `${mastery}%`}</strong>
                  <span>
                    {t('progress.masteryExplanation', 'Versets maîtrisés sur le total mémorisé')}
                  </span>
                </p>
                {mastery !== null && (
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label={t('progress.masteryTitle', 'Maîtrise')}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={mastery}
                  >
                    <span style={{ width: `${mastery}%` }} />
                  </div>
                )}
              </section>
            </div>

            {/* Un seul appel à l'action, pleine largeur, même matériau. */}
            <section className="g2 progress-card progress-cta-card">
              <div className="min-w-0">
                <h2>{t('progress.due', 'À réviser')}</h2>
                <p className="progress-cta-hint">
                  {t('home.reviewDue', { count: stats.dueForReview })}
                </p>
              </div>
              <div className="progress-cta-actions">
                <button
                  type="button"
                  className="progress-primary"
                  onClick={() => navigate('/review/queue')}
                >
                  {t('review.startReview', 'Commencer la révision')}
                  <DuoIcon icon={ArrowRight} size={20} className="directional" />
                </button>
                <button
                  type="button"
                  className="progress-secondary"
                  onClick={() => navigate('/review/calendar')}
                >
                  {t('editorial.openCalendar')}
                </button>
              </div>
            </section>

            <details className="g2 progress-card progress-details">
              <summary className="touch-target">{t('editorial.detailedStats')}</summary>
              <p className="progress-details-note">
                {t(
                  'stats.memoryDisclaimer',
                  'Probabilité de rappel estimée par FSRS, et non résultat mesuré.',
                )}
              </p>
              {!demo && <StatsDashboard key={profileId} profileId={profileId} compact />}
            </details>
          </>
        )}
      </div>
    </div>
  );
}
