import { useTranslation } from 'react-i18next';
import { useIsRail } from '@/hooks/useIsDesktop';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { NavigationEditor } from '@/components/navigation/NavigationEditor';
export default function NavigationSettingsScreen() {
  const { t } = useTranslation();
  const desktop = useIsRail();
  return (
    <FullScreenPage
      title={t('settings.navigation', 'Navigation')}
      backPath="/tabs/settings"
    >
      {desktop ? (
        <p className="text-text-secondary">
          {t(
            'settingsPolish.mobileOnly',
            'La personnalisation de la barre basse est disponible sur mobile. Sur ordinateur, toutes les destinations restent dans la navigation latérale.',
          )}
        </p>
      ) : (
        <NavigationEditor />
      )}
    </FullScreenPage>
  );
}
