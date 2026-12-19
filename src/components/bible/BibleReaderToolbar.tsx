import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { BookOpen01Icon, FocusIcon, Minimize01Icon } from '@/components/ui/solar-icons';
import { BibleQuickSettings } from './BibleQuickSettings';
import { useAppearanceStore } from '@/store/appearance-store';
import { cn } from '@/lib/utils';

interface BibleReaderToolbarProps {
  translationLabel: string;
  companionOpen: boolean;
  onToggleCompanion: () => void;
}

/**
 * Barre de confort du lecteur : traduction, réglages, mode focus et compagnon.
 * Le titre et le retour restent dans l'en-tête de `FullScreenPage` ; cette
 * barre ne les répète pas.
 */
export function BibleReaderToolbar({
  translationLabel,
  companionOpen,
  onToggleCompanion,
}: BibleReaderToolbarProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const focusMode = useAppearanceStore((s) => s.focusMode);
  const setFocusMode = useAppearanceStore((s) => s.setFocusMode);

  return (
    <div
      className="bible-reader-toolbar"
      role="group"
      aria-label={t('bible.readerTools', 'Outils de lecture')}
    >
      <button
        type="button"
        className="reader-toolbar-version touch-target"
        onClick={() => void navigate('/settings/available-translations')}
        aria-label={`${t('bible.translation', 'Traduction')} — ${translationLabel}`}
      >
        {translationLabel}
      </button>

      <div className="reader-toolbar-actions">
        <BibleQuickSettings
          className="reader-toolbar-button"
          trigger={
            <span className="reader-toolbar-aa" aria-hidden="true">
              Aa
            </span>
          }
        />
        <button
          type="button"
          className={cn('reader-toolbar-button touch-target', focusMode && 'is-active')}
          aria-pressed={focusMode}
          aria-label={
            focusMode
              ? t('bible.leaveFocus', 'Quitter le mode focus')
              : t('bible.enterFocus', 'Lire sans distractions')
          }
          onClick={() => setFocusMode(!focusMode)}
        >
          <DuoIcon icon={focusMode ? Minimize01Icon : FocusIcon} size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={cn('reader-toolbar-button touch-target', companionOpen && 'is-active')}
          aria-expanded={companionOpen}
          aria-controls="bible-companion"
          aria-label={t('bible.companionToggle', 'Afficher le compagnon d’étude')}
          onClick={onToggleCompanion}
        >
          <DuoIcon icon={BookOpen01Icon} size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default BibleReaderToolbar;
