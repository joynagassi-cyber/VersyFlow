import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import AuthEditorialScreen from '@/components/auth/AuthEditorialScreen';
import { useAuthStore } from '@/store/auth-store';
import { completeOnboardingForAccount } from '@/onboarding/completion';

/**
 * Login screen — architecture éditoriale en diptyque avec carrousel de
 * versets inclinés, motifs d'enluminure et connexion directe ou mode démo.
 */
export default function LoginScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const signIn = useAuthStore((s) => s.signIn);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (email: string, password: string) => {
    setError(null);
    setBusy(true);
    try {
      await signIn(email, password);
      const accountId = useAuthStore.getState().user?.userId;
      if (!accountId) {
        throw new Error(t('auth.loginError', 'Connexion impossible'));
      }
      await completeOnboardingForAccount(accountId);
      navigate('/tabs/home', { replace: true });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('auth.loginError', 'Connexion impossible'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <FullScreenPage column={false} className="!p-0">
      <AuthEditorialScreen
        mode="login"
        heading={<h1>{t('onboardingJourney.signInTitle')}</h1>}
        subtitle={t('onboardingJourney.signInDesc')}
        submitLabel={t('onboardingJourney.signIn')}
        busy={busy}
        error={error}
        onSubmitCredentials={handleSubmit}
      />
    </FullScreenPage>
  );
}
