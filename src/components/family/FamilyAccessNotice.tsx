import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FamilyHubPage } from './FamilyKit';
import { EmptyState } from '@/components/ui/EmptyState';

/** Shared empty scope, never render retained family data behind it. */
export function FamilyAccessNotice({
  title,
  signedOut,
}: {
  title: string;
  signedOut: boolean;
}) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <FamilyHubPage title={title}>
      <EmptyState
        title={signedOut ? t('family.signedInRequired') : t('family.noFamily')}
        description={signedOut ? undefined : t('family.noFamilyHint')}
        actionLabel={
          signedOut
            ? t('onboardingJourney.signIn')
            : t('familyPlus.backToFamily')
        }
        onAction={() => navigate(signedOut ? '/auth/login' : '/family/home')}
      />
    </FamilyHubPage>
  );
}
