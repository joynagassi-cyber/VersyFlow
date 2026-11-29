import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  EyeIcon as Eye,
  EyeOffIcon as EyeOff,
  Layers01Icon as Layers,
  PenLineIcon as PenLine,
} from '@/components/ui/solar-icons';
import { cn } from '@/lib/utils';

export type ModeId = 'reveal' | 'mask' | 'cards' | 'write';
export const MODES: Array<{ id: ModeId; label: string; icon: typeof Eye }> = [
  { id: 'reveal', label: 'Révéler', icon: Eye },
  { id: 'mask', label: 'Masquer', icon: EyeOff },
  { id: 'cards', label: 'Cartes', icon: Layers },
  { id: 'write', label: 'Écrire', icon: PenLine },
];
export interface ModeSwitcherProps {
  active: ModeId;
  onChange: (mode: ModeId) => void;
  recommendedNext?: ModeId | null;
}

/** Four equal-width methods, aligned with the reading column. No hidden
 * methods or trailing collapse control that pushes the labels off centre. */
export function ModeSwitcher({
  active,
  onChange,
  recommendedNext,
}: ModeSwitcherProps) {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('journey.chooseExercise')}
      className="mx-auto w-full max-w-prose px-4 pt-4 sm:px-6"
    >
      <div className="grid grid-cols-4 border-b border-border">
        {MODES.map((mode) => {
          const isActive = active === mode.id;
          const isRecommended = recommendedNext === mode.id && !isActive;
          return (
            <button
              key={mode.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange(mode.id)}
              className={cn(
                'touch-target flex min-h-16 min-w-0 flex-col items-center justify-center gap-1.5 border-b-2 px-1 py-3 text-xs transition-colors sm:flex-row sm:gap-2 sm:text-sm',
                isActive
                  ? 'border-primary font-semibold text-text-primary'
                  : 'border-transparent text-text-secondary',
                isRecommended && 'underline underline-offset-4',
              )}
            >
              <DuoIcon icon={mode.icon} size={20} />
              <span>{t(`journey.mode_${mode.id}`)}</span>
              {isRecommended && (
                <span className="sr-only">{t('journey.suggested')}</span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
export default ModeSwitcher;
