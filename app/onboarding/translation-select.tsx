import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { useSettingsStore, type BibleVersionType } from '@/store/settings-store';
import { useTranslationPreference } from '@/hooks/useTranslationPreference';
import { hasBundledDataset } from '@/services/bible-text-service';
import { getTranslationDisplayInfo } from '@/services/bible-translation-names';

export const TRANSLATION_CHOICES: { id: string; versionTypes: BibleVersionType[] }[] = [
  { id: 'lsg', versionTypes: ['classical', 'revised'] },
  { id: 'ostervald', versionTypes: ['classical'] },
  { id: 'kujv', versionTypes: ['classical', 'revised'] },
  { id: 'web', versionTypes: ['modern'] },
  { id: 'webu', versionTypes: ['modern'] },
  { id: 'rv1909', versionTypes: ['classical', 'revised'] },
  { id: 'es-onbv', versionTypes: ['modern'] },
  { id: 'luther1912', versionTypes: ['classical', 'revised'] },
  { id: 'schlatter1951', versionTypes: ['modern'] },
  { id: 'da-1931', versionTypes: ['classical'] },
  { id: 'ru-synodal', versionTypes: ['classical', 'revised'] },
  { id: 'nl-nbg1951', versionTypes: ['classical'] },
  { id: 'sv-ntplus', versionTypes: ['modern'] },
  { id: 'la-vulgate', versionTypes: ['classical'] },
  { id: 'hi-irv', versionTypes: ['revised'] },
  { id: 'so-bible', versionTypes: ['modern'] },
];

export default function TranslationPickerScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const bibleTranslation = useSettingsStore((state) => state.bibleTranslation);
  const setBibleTranslation = useSettingsStore((state) => state.setBibleTranslation);
  const setBibleVersionType = useSettingsStore((state) => state.setBibleVersionType);
  const { setPreference } = useTranslationPreference();
  const available = TRANSLATION_CHOICES.filter((choice) => hasBundledDataset(choice.id));
  const unavailable = TRANSLATION_CHOICES.filter((choice) => !hasBundledDataset(choice.id));
  const [selected, setSelected] = useState(
    available.some((choice) => choice.id === bibleTranslation)
      ? bibleTranslation
      : available[0]?.id || '',
  );
  const proceed = () => {
    const choice = available.find((item) => item.id === selected);
    if (!choice) return;
    setBibleTranslation(selected);
    setBibleVersionType(choice.versionTypes[0]);
    setPreference(selected);
    navigate('/onboarding/journey/profile');
  };
  return (
    <OnboardingShell
      step={2}
      title={t('onboarding.selectTranslation', 'Choisir votre Bible')}
      subtitle={t('setup.bibleHint')}
      onBack={() => navigate('/onboarding/language-select')}
      footer={
        <Button
          type="button"
          className="w-full"
          disabled={!selected}
          aria-describedby={!selected ? 'setup-no-bible' : undefined}
          onClick={proceed}
        >
          {t('common.continue', 'Continuer')}
        </Button>
      }
    >
      <fieldset>
        <legend className="mb-3 font-serif text-xl">{t('setup.availableBibles')}</legend>
        {available.map(({ id }) => {
          const info = getTranslationDisplayInfo(id);
          return (
            <label
              key={id}
              className="flex min-h-16 cursor-pointer items-center gap-4 border-b border-border py-5"
            >
              <input
                type="radio"
                name="setup-bible"
                value={id}
                checked={selected === id}
                onChange={() => setSelected(id)}
                className="h-5 w-5 shrink-0 accent-primary"
              />
              <span className="min-w-0">
                <span className="block font-serif text-xl text-text-primary">{info.name}</span>
                <span className="mt-1 block text-sm text-text-secondary">
                  {info.abbreviation} · {info.language}
                </span>
              </span>
            </label>
          );
        })}
      </fieldset>
      {!selected && (
        <p id="setup-no-bible" role="status" className="mt-4 text-base text-text-secondary">
          {t('setup.noBible')}
        </p>
      )}
      <p className="mt-6 max-w-prose text-sm leading-relaxed text-text-secondary">
        {t('setup.bibleLater')}
      </p>
      {unavailable.length > 0 && (
        <details className="mt-6 border-t border-border py-4">
          <summary className="touch-target min-h-12 cursor-pointer py-3 text-sm text-text-secondary">
            {t('setup.otherBibles')}
          </summary>
          <p className="mb-3 text-sm leading-relaxed text-text-secondary">
            {t('setup.unavailableBibles')}
          </p>
          <ul className="space-y-2 text-sm text-text-secondary">
            {unavailable.map(({ id }) => (
              <li key={id}>{getTranslationDisplayInfo(id).name}</li>
            ))}
          </ul>
        </details>
      )}
    </OnboardingShell>
  );
}
