import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from './dialog';
import { Button } from './button';
/** Shared confirmation. Initial focus is always the non-destructive action. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const cancel = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (open) setFailed(false);
  }, [open]);
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!busy) {
          setFailed(false);
          onOpenChange(value);
        }
      }}
    >
      <DialogContent
        role="alertdialog"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancel.current?.focus();
        }}
        onEscapeKeyDown={(e) => {
          if (busy) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="mt-3">{description}</DialogDescription>
        {failed && (
          <p role="alert" className="mt-3 text-error">
            {t('common.actionFailed', 'L’action a échoué. Réessayez.')}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button
            ref={cancel}
            variant="outline"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel', 'Annuler')}
          </Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={() => {
              void (async () => {
                setBusy(true);
                setFailed(false);
                try {
                  await onConfirm();
                  onOpenChange(false);
                } catch {
                  setFailed(true);
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            {busy ? t('common.loading', 'Chargement…') : confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
