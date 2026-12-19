/** Playbook §07 / §27 : aucun résultat ni rappel inventé sans données de séance. */
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';

interface ConfirmState {
  interval?: number;
  scheduledDays?: number;
  reference?: string;
  rating?: number;
}

export default function MemorizationConfirm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation();
  const state = location.state as ConfirmState | null;
  const reference = typeof state?.reference === 'string' ? state.reference : '';
  const interval =
    typeof state?.interval === 'number' && Number.isFinite(state.interval) && state.interval >= 0
      ? state.interval
      : typeof state?.scheduledDays === 'number' &&
          Number.isFinite(state.scheduledDays) &&
          state.scheduledDays >= 0
        ? state.scheduledDays
        : null;
  const intervalLabel =
    interval === null
      ? null
      : new Intl.NumberFormat(i18n.resolvedLanguage || i18n.language).format(interval);

  return (
    <FullScreenPage
      title={t('session.memorizing', 'Mémorisation')}
      backPath="/tabs/home"
      column="narrow"
    >
      {!reference ? (
        <EmptyState
          tone="inline"
          title={t('practice.noSession')}
          description={t('practice.noSessionHint')}
          actionLabel={t('common.backToHome')}
          onAction={() => navigate('/tabs/home')}
        />
      ) : (
        <div className="py-8">
          <p className="section-label">{t('practice.sessionEnd')}</p>
          <h2 className="mt-4 break-words font-serif text-3xl">{reference}</h2>
          <p className="mt-6 max-w-prose text-base leading-relaxed text-text-secondary">
            {t('practice.sessionEndHint')}
          </p>
          <dl className="my-8 border-y border-border py-6">
            <dt className="text-sm text-text-secondary">{t('practice.nextReviewLabel')}</dt>
            <dd className="mt-3 font-serif text-xl">
              {intervalLabel === null
                ? t('practice.scheduleUnknown')
                : t('practice.reviewInDays', { count: interval!, days: intervalLabel })}
            </dd>
          </dl>
          <Button
            className="min-h-12 w-full whitespace-normal"
            onClick={() => navigate('/tabs/home')}
          >
            {t('common.backToHome')}
          </Button>
          <button
            type="button"
            className="touch-target mt-4 block w-full py-3 text-primary underline underline-offset-4"
            onClick={() => navigate('/bible/explorer')}
          >
            {t('editorial.choosePassage')}
          </button>
          <button
            type="button"
            className="touch-target mt-2 block w-full py-3 text-text-secondary underline underline-offset-4"
            onClick={() => navigate('/review/queue')}
          >
            {t('practice.openReviewQueue')}
          </button>
        </div>
      )}
    </FullScreenPage>
  );
}
