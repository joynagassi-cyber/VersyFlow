import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import AuthEditorialScreen from '@/components/auth/AuthEditorialScreen';
import { useAuthStore } from '@/store/auth-store';
import { hasCompletedOnboarding } from '@/onboarding/completion';
import { useSettingsStore, settingsStorePersist } from '@/store/settings-store';
import { readOnboardingProgress } from '@/onboarding/progress';

/**
 * Signup screen — architecture éditoriale en diptyque avec carrousel de
 * versets inclinés, motifs d'enluminure et création de compte.
 */
export default function SignupScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const signUp = useAuthStore((s) => s.signUp);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState(false);

  const handleSubmit = async (email: string, password: string) => {
    setError(null);
    setBusy(true);
    try {
      await signUp(email, password);
      await useAuthStore.getState().checkSession();
      if (useAuthStore.getState().isAuthenticated) {
        const accountId = useAuthStore.getState().user?.userId;
        const completed = hasCompletedOnboarding(accountId);
        useSettingsStore.setState({ onboardingCompleted: completed });
        await settingsStorePersist.save();
        navigate(completed ? '/tabs/home' : readOnboardingProgress(accountId), {
          replace: true,
        });
      } else {
        setConfirmation(true);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('auth.signupError', 'Inscription impossible'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <FullScreenPage column={false} className="!p-0">
      <AuthEditorialScreen
        mode="signup"
        heading={<h1>{t('onboardingJourney.signUpTitle')}</h1>}
        subtitle={t('onboardingJourney.signUpDesc')}
        submitLabel={t('onboardingJourney.createAccount')}
        busy={busy}
        error={error}
        statusMessage={
          confirmation ? t('onboardingJourney.confirmEmail') : null
        }
        onSubmitCredentials={handleSubmit}
      />
    </FullScreenPage>
  );
}
