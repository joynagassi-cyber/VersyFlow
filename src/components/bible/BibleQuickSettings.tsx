import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppearanceStore } from '@/store/appearance-store';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface BibleQuickSettingsProps {
  /** Contenu visuel du déclencheur ; le libellé accessible reste identique. */
  trigger?: ReactNode;
  className?: string;
}

export function BibleQuickSettings({ trigger, className }: BibleQuickSettingsProps = {}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const a = useAppearanceStore();
  return (
    <>
      <button
        type="button"
        className={cn('touch-target min-h-12 min-w-12 text-2xl', className)}
        aria-label={t('bible.quickSettings', 'Réglages de lecture')}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {trigger ?? '⋯'}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="reader-tool-dialog" aria-describedby={undefined}>
          <DialogTitle>{t('bible.quickSettings', 'Réglages de lecture')}</DialogTitle>
          <div className="space-y-5">
            <label className="block">
              {t('bible.fontSize', 'Taille du texte')} · {a.bibleFontSize}px
              <input
                className="block min-h-12 w-full"
                type="range"
                min="14"
                max="32"
                value={a.bibleFontSize}
                onChange={(e) => a.setBibleFontSize(Number(e.target.value))}
              />
            </label>
            <label className="flex min-h-12 items-center justify-between">
              {t('bible.continuous', 'Lecture continue')}
              <input
                type="checkbox"
                checked={a.bibleContinuous}
                onChange={(e) => a.setBibleContinuous(e.target.checked)}
              />
            </label>
            <label className="flex min-h-12 items-center justify-between">
              {t('bible.verseNumbers', 'Numéros des versets')}
              <input
                type="checkbox"
                checked={a.showVerseNumbers}
                onChange={() => a.toggleVerseNumbers()}
              />
            </label>
            <button
              type="button"
              className="touch-target min-h-12 w-full rounded-xl bg-primary text-on-primary"
              onClick={() => {
                a.setFocusMode(!a.focusMode);
                setOpen(false);
              }}
            >
              {a.focusMode
                ? t('bible.leaveFocus', 'Quitter le mode focus')
                : t('bible.enterFocus', 'Lire sans distractions')}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
