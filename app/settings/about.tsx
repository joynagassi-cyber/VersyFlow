import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { AppIcon } from '@/components/brand/AppIcon';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  ExternalLinkIcon,
  ChevronRightIcon,
} from '@/components/ui/solar-icons';
import { version } from '../../package.json';

/** Factual product information; no placeholder support URLs or false test alerts. */
export default function AboutScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <FullScreenPage
      title={t('settings.about', 'À propos')}
      backPath="/tabs/settings"
    >
      <div className="screen-column-narrow space-y-8 py-4">
        <header className="flex items-center gap-5 border-b border-border pb-8">
          <AppIcon size={64} rounded alt="VersyFlow" />
          <div>
            <h2 className="font-serif text-3xl">VersyFlow</h2>
            <p className="mt-2 text-sm text-text-secondary">
              {t('settingsPolish.version', { version })}
            </p>
          </div>
        </header>
        <section>
          <h2 className="mb-3 font-serif text-xl">
            {t('settingsPolish.mission')}
          </h2>
          <p className="max-w-prose text-base leading-relaxed text-text-secondary">
            {t(
              'settings.aboutDescription',
              'VersyFlow vous aide à mémoriser les versets bibliques grâce à la répétition espacée (FSRS).',
            )}
          </p>
        </section>
        <section className="border-t border-border pt-6">
          <h2 className="mb-3 font-serif text-xl">
            {t('settingsPolish.onThisDevice')}
          </h2>
          <p className="max-w-prose text-base leading-relaxed text-text-secondary">
            {t('settingsPolish.localData')}
          </p>
        </section>
        <nav
          aria-label={t('settingsPolish.resources')}
          className="divide-y divide-border border-y border-border"
        >
          <a
            href="https://github.com/joynagassi-cyber/VersyFlow"
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target flex min-h-16 items-center justify-between gap-3 py-4 text-base"
          >
            <span>{t('settingsPolish.projectCode')}</span>
            <DuoIcon icon={ExternalLinkIcon} size={20} />
            <span className="sr-only">{t('settingsPolish.newWindow')}</span>
          </a>
          <button
            type="button"
            className="touch-target flex min-h-16 w-full items-center justify-between gap-3 py-4 text-start text-base"
            onClick={() => navigate('/settings/privacy')}
          >
            <span>{t('settings.privacy', 'Confidentialité & données')}</span>
            <DuoIcon
              icon={ChevronRightIcon}
              size={20}
              className="directional"
            />
          </button>
          <button
            type="button"
            className="touch-target flex min-h-16 w-full items-center justify-between gap-3 py-4 text-start text-base"
            onClick={() => navigate('/settings/reminders')}
          >
            <span>{t('settings.reminders', 'Rappels & notifications')}</span>
            <DuoIcon
              icon={ChevronRightIcon}
              size={20}
              className="directional"
            />
          </button>
        </nav>
        <p className="text-sm leading-relaxed text-text-secondary">
          {t(
            'settings.creditMission',
            'Développé avec amour pour la gloire de Dieu',
          )}
        </p>
      </div>
    </FullScreenPage>
  );
}
