import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';

/** Local-only facts, rather than consent switches with no persistence or effect. */
export default function PrivacyScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <FullScreenPage
      title={t('settings.privacyTitle', 'Données & confidentialité')}
      backPath="/tabs/settings"
    >
      <div className="screen-column-narrow space-y-8 py-4">
        <section>
          <h2 className="mb-4 font-serif text-2xl">
            {t('settingsPolish.privacyLocal')}
          </h2>
          <p className="max-w-prose text-base leading-relaxed text-text-secondary">
            {t('settingsPolish.privacyHint')}
          </p>
          <p className="mt-4 max-w-prose text-base leading-relaxed text-text-secondary">
            {t('settingsPolish.localData')}
          </p>
        </section>
        <section className="border-t border-border pt-6">
          <h2 className="mb-4 font-serif text-xl">
            {t('settings.dataManagement', 'Gestion des données')}
          </h2>
          <div className="flex flex-wrap gap-3">
            <Button
              className="min-h-12 whitespace-normal"
              onClick={() => navigate('/settings/backup')}
            >
              {t('settingsPolish.backup')}
            </Button>
            <Button
              variant="outline"
              className="min-h-12 whitespace-normal"
              onClick={() => navigate('/settings/data')}
            >
              {t('settingsPolish.dataTools')}
            </Button>
          </div>
        </section>
        <p className="border-t border-border pt-6 text-sm leading-relaxed text-text-secondary">
          {t('settingsPolish.deleteUnavailable')}
        </p>
      </div>
    </FullScreenPage>
  );
}
