import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { useAppearanceStore } from '@/store/appearance-store';

const GOALS = [1, 3, 5, 7, 10];

export default function OnboardingSessionConfig() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const sessionGoal = useAppearanceStore((state) => state.sessionGoal);
  const focusMode = useAppearanceStore((state) => state.focusMode);
  const setSessionGoal = useAppearanceStore((state) => state.setSessionGoal);
  const setFocusMode = useAppearanceStore((state) => state.setFocusMode);
  return (
    <OnboardingShell
      step={4}
      title={t('onboarding.sessionTitle', 'Votre rythme de session')}
      subtitle={t('setup.rhythmHint')}
      onBack={() => navigate('/onboarding/journey/profile')}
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
      <fieldset>
        <legend className="mb-4 font-serif text-xl">
          {t('onboarding.sessionGoal', 'Versets par session')}
        </legend>
        <div className="grid grid-cols-5 gap-2 sm:gap-3">
          {GOALS.map((goal) => (
            <label
              key={goal}
              className="flex min-h-16 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border px-1 py-4 text-text-primary has-[:checked]:border-primary has-[:checked]:bg-surface-tint sm:gap-3 sm:px-3"
            >
              <input
                type="radio"
                name="setup-session-goal"
                value={goal}
                checked={sessionGoal === goal}
                onChange={() => setSessionGoal(goal)}
                className="h-4 w-4 shrink-0 accent-primary"
              />
              <span className="font-serif text-xl">{goal}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-8 flex min-h-16 cursor-pointer items-start gap-4 border-y border-border py-6">
        <input
          type="checkbox"
          checked={focusMode}
          onChange={(event) => setFocusMode(event.target.checked)}
          className="mt-1 h-5 w-5 shrink-0 accent-primary"
        />
        <span>
          <span className="block font-serif text-xl text-text-primary">
            {t('onboarding.sessionFocusTitle', 'Mode concentration')}
          </span>
          <span className="mt-2 block max-w-prose text-sm leading-relaxed text-text-secondary">
            {t(
              'onboarding.sessionFocusDesc',
              'Masque les éléments secondaires pendant la récitation.',
            )}
          </span>
        </span>
      </label>
      <p className="mt-6 text-sm leading-relaxed text-text-secondary">{t('setup.adjustLater')}</p>
    </OnboardingShell>
  );
}
