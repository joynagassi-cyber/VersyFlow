import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  EyeIcon as Eye,
  EyeOffIcon as EyeOff,
  Layers01Icon as Layers,
  PenLineIcon as PenLine,
  Link01Icon as Link,
} from '@/components/ui/solar-icons';
import { cn } from '@/lib/utils';
import { hapticSelection } from '@/lib/haptics';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';

export type ModeId = 'reveal' | 'mask' | 'cards' | 'reference' | 'write';
export const MODES: Array<{
  id: ModeId;
  label: string;
  shortcut: '1' | '2' | '3' | '4' | '5';
  icon: typeof Eye;
}> = [
  { id: 'reveal', label: 'Révéler', shortcut: '1', icon: Eye },
  { id: 'mask', label: 'Masquer', shortcut: '2', icon: EyeOff },
  { id: 'cards', label: 'Cartes', shortcut: '3', icon: Layers },
  { id: 'reference', label: 'Référence', shortcut: '4', icon: Link },
  { id: 'write', label: 'Écrire', shortcut: '5', icon: PenLine },
];
export interface ModeSwitcherProps {
  active: ModeId;
  onChange: (mode: ModeId) => void;
  recommendedNext?: ModeId | null;
}

/**
 * Cinq modes à largeur égale, alignés sur la colonne de lecture (§5.4 / D8) :
 *  - libellé du mode actif toujours visible, cibles >= 44 px (`min-h-14`),
 *  - raccourcis clavier `1–5` sur ordinateur,
 *  - repli discret sur mobile lorsque le clavier virtuel est ouvert.
 */
export function ModeSwitcher({
  active,
  onChange,
  recommendedNext,
}: ModeSwitcherProps) {
  const { t, i18n } = useTranslation();
  const copy = getMemorizationModeCopy(i18n?.resolvedLanguage || i18n?.language);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isTextField = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        el.isContentEditable
      );
    };
    const onFocusIn = (event: FocusEvent) => {
      if (window.innerWidth < 768 && isTextField(event.target)) {
        setKeyboardOpen(true);
      }
    };
    const onFocusOut = () => {
      setKeyboardOpen(false);
    };
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  return (
    <nav
      aria-label={t('journey.chooseExercise')}
      data-keyboard-open={keyboardOpen ? 'true' : 'false'}
      className={cn(
        'mx-auto w-full max-w-prose px-4 pt-3 transition-opacity duration-[var(--dur-tap,221ms)] sm:px-6',
        keyboardOpen && 'max-md:invisible',
      )}
    >
      <div className="grid grid-cols-5 border-b border-border">
        {MODES.map((mode) => {
          const isActive = active === mode.id;
          const isRecommended = recommendedNext === mode.id && !isActive;
          return (
            <button
              key={mode.id}
              type="button"
              aria-pressed={isActive}
              aria-keyshortcuts={mode.shortcut}
              onClick={() => {
                if (active !== mode.id) hapticSelection();
                onChange(mode.id);
              }}
              className={cn(
                'touch-target flex min-h-14 min-w-0 flex-col items-center justify-center gap-1.5 border-b-2 px-1 py-2.5 text-xs transition-colors duration-[var(--dur-tap,221ms)] sm:flex-row sm:gap-2 sm:text-sm',
                isActive
                  ? 'border-primary font-semibold text-text-primary'
                  : 'border-transparent text-text-secondary',
                isRecommended && 'underline underline-offset-4',
              )}
            >
              <DuoIcon icon={mode.icon} size={20} />
              <span>{mode.id === 'reference' ? copy.referenceModeLabel : t(`journey.mode_${mode.id}`)}</span>
              <kbd
                aria-hidden="true"
                className="hidden rounded border border-border/70 px-1 py-0.5 font-sans text-2xs text-text-muted md:inline-block"
              >
                {mode.shortcut}
              </kbd>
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
