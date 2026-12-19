import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { useAppearanceStore, appearanceStorePersist } from '@/store/appearance-store';
import { settingsStorePersist } from '@/store/settings-store';
import { useAuthStore } from '@/store/auth-store';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useLearnerProfile } from '@/hooks/useLearnerProfile';
import { markOnboardingReady } from '@/onboarding/progress';
import { isMockMode } from '@/dev/mode';
import { notificationService } from '@/services/notification-service';
import { isNativePlatform } from '@/lib/platform';

const FREQUENCIES = [1, 2, 3, 5];

export default function OnboardingReminderConfig() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const reminderFrequency = useAppearanceStore((state) => state.reminderFrequency);
  const reminderTime = useAppearanceStore((state) => state.reminderTime);
  const setReminderFrequency = useAppearanceStore((state) => state.setReminderFrequency);
  const setReminderTime = useAppearanceStore((state) => state.setReminderTime);
  // Explicit opt-in for a new setup; a previous account's preference is not consent.
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const user = useAuthStore((state) => state.user);
  const { activeProfile } = useActiveProfile();
  const { getScopedProfile } = useLearnerProfile();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const locked = useRef(false);
  const finish = async () => {
    if (locked.current) return;
    locked.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      if (
        !user ||
        !activeProfile ||
        activeProfile.accountId !== user.userId ||
        !(await getScopedProfile(activeProfile.id))
      )
        throw new Error('Profile not saved');
      useAppearanceStore.setState({ reminderEnabled });
      await settingsStorePersist.save();
      await appearanceStorePersist.save();
      if (
        !localStorage.getItem('versyflow-settings-storage') ||
        !localStorage.getItem('versyflow:appearance:settings')
      )
        throw new Error('Settings not saved');
      if (!isMockMode()) {
        try {
          if (reminderEnabled) await notificationService.ensurePermissions(true);
          const safeFreq: 1 | 2 | 3 = reminderFrequency >= 3 ? 3 : reminderFrequency === 2 ? 2 : 1;
          await notificationService.syncIntelligentSchedule({
            settings: {
              enabled: reminderEnabled,
              frequency: safeFreq,
              time: reminderTime,
            },
            locale: i18n?.resolvedLanguage || i18n?.language || 'fr',
          });
        } catch {
          /* Refused OS permissions do not block access to the saved space. */
        }
      }
      markOnboardingReady(user.userId, activeProfile.id);
      navigate('/onboarding/journey/success');
    } catch {
      setSaveError(true);
    } finally {
      locked.current = false;
      setSaving(false);
    }
  };
  return (
    <OnboardingShell
      step={5}
      title={t('onboarding.reminderTitle', 'Rappels quotidiens')}
      subtitle={t('setup.reminderHint')}
      onBack={saving ? undefined : () => navigate('/onboarding/session-config')}
      footer={
        <div className="space-y-3">
          {saveError && (
            <p role="alert" className="text-sm text-text-primary">
              {t(
                'onboardingJourney.saveError',
                'Impossible d’enregistrer votre espace. Réessayez.',
              )}
            </p>
          )}
          <Button
            type="button"
            className="w-full"
            disabled={saving}
            aria-busy={saving}
            onClick={() => void finish()}
          >
            {saving ? t('common.saving', 'Enregistrement…') : t('common.continue', 'Continuer')}
          </Button>
        </div>
      }
    >
      <label className="flex min-h-16 cursor-pointer items-start gap-4 border-y border-border py-6">
        <input
          type="checkbox"
          checked={reminderEnabled}
          disabled={saving}
          onChange={(event) => setReminderEnabled(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-primary"
        />
        <span>
          <span className="block font-serif text-xl text-text-primary">
            {t('onboarding.reminderEnabled', 'Activer les rappels')}
          </span>
          <span className="mt-2 block text-sm text-text-secondary">
            {reminderEnabled ? t('common.on', 'Activé') : t('common.off', 'Désactivé')}
          </span>
        </span>
      </label>
      {!reminderEnabled && (
        <p id="reminder-enable-hint" className="mt-4 text-sm leading-relaxed text-text-secondary">
          {t('setup.reminderEnableHint')}
        </p>
      )}
      <fieldset
        disabled={!reminderEnabled || saving}
        aria-describedby={!reminderEnabled ? 'reminder-enable-hint' : undefined}
        className="mt-8"
      >
        <legend className="mb-4 font-serif text-xl text-text-primary">
          {t('onboarding.reminderFrequency', 'Fréquence par jour')}
        </legend>
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {FREQUENCIES.map((frequency) => (
            <label
              key={frequency}
              className="flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border px-2 py-4 text-base text-text-primary has-[:checked]:border-primary has-[:checked]:bg-surface-tint has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
            >
              <input
                type="radio"
                name="setup-reminder-frequency"
                value={frequency}
                checked={reminderFrequency === frequency}
                onChange={() => setReminderFrequency(frequency)}
                className="h-4 w-4 shrink-0 accent-primary"
              />
              {frequency}
            </label>
          ))}
        </div>
        <label
          htmlFor="onboarding-reminder-time"
          className="mb-3 mt-8 block text-base text-text-primary"
        >
          {t('onboarding.reminderTime', 'Heure du premier rappel')}
        </label>
        <input
          aria-label={t('onboarding.reminderTime')}
          id="onboarding-reminder-time"
          type="time"
          value={reminderTime}
          onChange={(event) => setReminderTime(event.target.value)}
          className="block min-h-12 w-full max-w-xs rounded-lg border border-border bg-surface px-4 text-base text-text-primary"
        />
      </fieldset>
      {!isNativePlatform() && (
        <p className="mt-8 border-t border-border pt-5 text-sm leading-relaxed text-text-secondary">
          {t(
            'reminders.weeklySavedWeb',
            'Sur navigateur Web, votre horaire est enregistré localement ; les notifications en arrière-plan nécessitent l’application mobile.',
          )}
        </p>
      )}
    </OnboardingShell>
  );
}
