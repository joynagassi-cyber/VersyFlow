import { useEffect, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  EyeIcon as Eye,
  EyeOffIcon as EyeOff,
  Layers01Icon as Layers,
  PenLineIcon as PenLine,
  TextFormatIcon as TextFormat,
} from '@/components/ui/solar-icons';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { cn } from '@/lib/utils';
import { hapticSelection } from '@/lib/haptics';

export type ModeId = 'reveal' | 'mask' | 'cards' | 'initials' | 'write';
export const MODES: Array<{
  id: ModeId;
  label: string;
  shortcut: '1' | '2' | '3' | '4' | '5';
  icon: typeof Eye;
}> = [
  { id: 'reveal', label: 'Révéler', shortcut: '1', icon: Eye },
  { id: 'mask', label: 'Masquer', shortcut: '2', icon: EyeOff },
  { id: 'cards', label: 'Cartes', shortcut: '3', icon: Layers },
  { id: 'initials', label: 'Initiales', shortcut: '4', icon: TextFormat },
  { id: 'write', label: 'Écrire', shortcut: '5', icon: PenLine },
];

export interface ModeSwitcherProps {
  active: ModeId;
  onChange: (mode: ModeId) => void;
  recommendedNext?: ModeId | null;
}

/**
 * §4.1 — Onglets en grille de 4 colonnes égales :
 *  - icône + libellé + raccourci `kbd` (masqué sous 520px et sur appareils tactiles),
 *  - indicateur unique de 2px (accent) large de 25 %, glissant en 450ms,
 *  - repli discret sur mobile lorsque le clavier virtuel est ouvert.
 */
export function ModeSwitcher({
  active,
  onChange,
  recommendedNext,
}: ModeSwitcherProps) {
  const { t, i18n } = useTranslation();
  const modeCopy = getMemorizationModeCopy(
    i18n?.resolvedLanguage || i18n?.language,
  );
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isTextField = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable;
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

  const activeIndex = Math.max(
    0,
    MODES.findIndex((mode) => mode.id === active),
  );

  return (
    <nav
      aria-label={t('journey.chooseExercise')}
      data-keyboard-open={keyboardOpen ? 'true' : 'false'}
      className={cn('mem4-tabs-nav', keyboardOpen && 'max-md:hidden')}
    >
      <div
        className="mem4-tabs"
        style={{ '--m': activeIndex } as CSSProperties}
      >
        {MODES.map((mode) => {
          const isActive = active === mode.id;
          const isRecommended = recommendedNext === mode.id && !isActive;
          return (
            <button
              key={mode.id}
              type="button"
              aria-pressed={isActive}
              aria-keyshortcuts={mode.shortcut}
              data-recommended={isRecommended ? 'true' : undefined}
              onClick={() => {
                if (active !== mode.id) hapticSelection();
                onChange(mode.id);
              }}
            >
              <DuoIcon icon={mode.icon} size={16} />
              <span className="truncate">
                {mode.id === 'initials'
                  ? modeCopy.initialsTab
                  : t(`journey.mode_${mode.id}`)}
              </span>
              <kbd aria-hidden="true">{mode.shortcut}</kbd>
              {isRecommended && (
                <span className="sr-only">{t('journey.suggested')}</span>
              )}
            </button>
          );
        })}
        <i aria-hidden="true" className="mem4-tab-bar" />
      </div>
    </nav>
  );
}
export default ModeSwitcher;
