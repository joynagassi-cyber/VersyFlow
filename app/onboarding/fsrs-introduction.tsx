/** Optional explanation; never a compulsory marketing slide or a fabricated curve. */
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';

export default function FSRSIntroductionScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <OnboardingShell
      step={4}
      title={t('setup.fsrsTitle')}
      subtitle={t('setup.fsrsDescription')}
      onBack={() => navigate('/onboarding/session-config')}
      footer={
        <Button
          type="button"
          className="w-full"
          onClick={() => navigate('/onboarding/reminder-config')}
        >
          {t('common.continue', 'Continuer')}
        </Button>
      }
    >
      <p className="max-w-prose text-base leading-relaxed text-text-secondary">
        {t('setup.fsrsBody')}
      </p>
    </OnboardingShell>
  );
}
