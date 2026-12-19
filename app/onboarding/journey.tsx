import { useRef, useState } from 'react';
import { z } from 'zod';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ProfileAvatar } from '@/components/profile/ProfileAvatar';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useAuthStore } from '@/store/auth-store';
import {
  clearOnboardingProgress,
  clearOnboardingReady,
  isOnboardingReady,
} from '@/onboarding/progress';
import { completeOnboardingForAccount } from '@/onboarding/completion';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';

/** Legacy discovery URLs remain valid, but no longer impose eight slides. */
export default function JourneyScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { step = 'profile' } = useParams();
  const { activeProfile: selectedProfile, createProfile, selectProfile } = useActiveProfile();
  const user = useAuthStore((state) => state.user);
  const activeProfile = user && selectedProfile?.accountId === user.userId ? selectedProfile : null;
  // Le compte ne demande qu'un e-mail : `display_name` peut donc être le début
  // de l'adresse. On ne pré-remplit que ce qui ressemble à un nom.
  const suggestedName = activeProfile?.displayName || user?.display_name || '';
  const [name, setName] = useState(/[0-9+@]/.test(suggestedName) ? '' : suggestedName);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const success = step === 'success';

  if (!success && step !== 'profile') return <Navigate to="/onboarding/journey/profile" replace />;
  if (success && !isOnboardingReady(user?.userId, activeProfile?.id))
    return <Navigate to="/onboarding/reminder-config" replace />;

  const saveProfile = async () => {
    if (locked.current) return;
    const parsed = z.string().trim().min(2).max(30).safeParse(name);
    if (!activeProfile && !parsed.success) {
      setError(t('setup.profileNameError'));
      return;
    }
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      if (!activeProfile) {
        const profile = await createProfile(parsed.success ? parsed.data : name);
        selectProfile(profile.id);
      }
      navigate('/onboarding/session-config');
    } catch {
      setError(t('profile.createError', 'Impossible de créer le profil'));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  const finish = async () => {
    if (!user || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try {
      await completeOnboardingForAccount(user.userId);
      clearOnboardingProgress(user.userId);
      clearOnboardingReady(user.userId);
      navigate('/tabs/home', { replace: true });
    } catch {
      setError(
        t('onboardingJourney.saveError', 'Impossible d’enregistrer votre espace. Réessayez.'),
      );
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return (
    <OnboardingShell
      step={success ? 5 : 3}
      title={success ? t('setup.readyTitle') : t('setup.profileTitle')}
      subtitle={success ? t('setup.readyDescription') : t('setup.profileDescription')}
      onBack={
        busy || success
          ? undefined
          : () => navigate('/onboarding/translation-select')
      }
      footer={
        <Button
          type={success ? 'button' : 'submit'}
          form={success ? undefined : 'setup-profile-form'}
          className="w-full"
          disabled={busy || (!success && !activeProfile && name.trim().length < 2)}
          aria-busy={busy}
          aria-describedby={!success && !activeProfile ? 'setup-profile-hint' : undefined}
          onClick={success ? () => void finish() : undefined}
        >
          {busy
            ? t('common.saving', 'Enregistrement…')
            : success
              ? t('setup.enter')
              : t('common.continue', 'Continuer')}
        </Button>
      }
    >
      <form
        id="setup-profile-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!success) void saveProfile();
        }}
      >
        {(activeProfile?.displayName || name) && (
          <div className="flex items-center gap-4 border-b border-border pb-6">
            <ProfileAvatar name={activeProfile?.displayName || name} size={64} />
            <p className="font-serif text-xl text-text-primary">
              {activeProfile?.displayName || name}
            </p>
          </div>
        )}
        {!success && !activeProfile && (
          <div className="mt-6">
            <label htmlFor="setup-profile-name" className="mb-2 block text-sm text-text-secondary">
              {t('profile.displayName', 'Nom d’affichage')}
            </label>
            <Input
              id="setup-profile-name"
              disabled={busy}
              autoComplete="nickname"
              maxLength={30}
              value={name}
              aria-invalid={!!error}
              aria-describedby={error ? 'setup-profile-error' : 'setup-profile-hint'}
              onChange={(event) => {
                setName(event.target.value);
                setError('');
              }}
            />
            <p id="setup-profile-hint" className="mt-3 text-sm text-text-secondary">
              {t('setup.profileNameHint')}
            </p>
          </div>
        )}
        {error && (
          <p id="setup-profile-error" role="alert" className="mt-4 text-sm text-text-primary">
            {error}
          </p>
        )}
        <p className="mt-6 max-w-prose text-sm leading-relaxed text-text-secondary">
          {t('setup.adjustLater')}
        </p>
      </form>
    </OnboardingShell>
  );
}
