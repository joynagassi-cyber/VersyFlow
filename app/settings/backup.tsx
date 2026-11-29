import { useState, useRef } from 'react';
import type { ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { useAuthStore } from '@/store/auth-store';
import { getMemorizationService } from '@/services/memorization-service-factory';
import {
  importBackup,
  parseBackup,
  MAX_BACKUP_BYTES,
} from '@/services/backup-service';
import type { BackupRecord } from '@/services/backup-service';

export default function BackupScreen() {
  const { t } = useTranslation();
  const owner = useAuthStore((s) => s.user?.userId);
  const [status, setStatus] = useState<{
    kind: 'ok' | 'error';
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [preview, setPreview] = useState<{
    records: BackupRecord[];
    owner: string;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const start = () => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setStatus(null);
    return true;
  };
  const end = () => {
    lock.current = false;
    setBusy(false);
  };
  const handleExport = async () => {
    if (!owner || !start()) return;
    try {
      const records = await getMemorizationService().getAllMemorized(
        undefined,
        owner,
      );
      if (useAuthStore.getState().user?.userId !== owner)
        throw new Error('owner changed');
      const payload = {
        app: 'versyflow',
        version: 1,
        exportedAt: new Date().toISOString(),
        records,
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(payload, null, 2)], {
          type: 'application/json',
        }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `versyflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
      try {
        a.click();
      } finally {
        URL.revokeObjectURL(url);
      }
      setStatus({
        kind: 'ok',
        message: t('settings.backupScreen.exported', { count: records.length }),
      });
    } catch {
      setStatus({
        kind: 'error',
        message: t('settings.backupScreen.exportFailed'),
      });
    } finally {
      end();
    }
  };
  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !owner || !start()) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('file size');
      const records = parseBackup(await file.text());
      if (useAuthStore.getState().user?.userId !== owner)
        throw new Error('owner changed');
      setPreview({ records, owner });
    } catch {
      setStatus({
        kind: 'error',
        message: t('settings.backupScreen.invalidFile'),
      });
    } finally {
      end();
    }
  };
  const confirmImport = async () => {
    if (!preview || !start()) return;
    try {
      const service = getMemorizationService();
      const result = await importBackup(
        preview.records,
        {
          getAllMemorized: () =>
            service.getAllMemorized(undefined, preview.owner),
          saveMemorizedRecord: (record) =>
            service.saveMemorizedRecord(record, undefined, preview.owner),
        },
        () => useAuthStore.getState().user?.userId === preview.owner,
      );
      setStatus({
        kind: result.failed ? 'error' : 'ok',
        message: t(
          result.failed
            ? 'settings.backupScreen.partial'
            : 'settings.backupScreen.result',
          { count: result.added, skipped: result.skipped },
        ),
      });
      setPreview(null);
    } finally {
      end();
    }
  };
  return (
    <FullScreenPage
      title={t('settings.backup', 'Sauvegarde')}
      showBack
      backPath="/tabs/settings"
    >
      <div className="screen-column-narrow space-y-8 py-4">
        <section className="space-y-4" aria-busy={busy}>
          <h2 className="font-serif text-2xl">
            {t('settings.backupScreen.title')}
          </h2>
          <p className="text-base leading-relaxed text-text-secondary">
            {t('settings.backupScreen.scope')}
          </p>
          {!owner && (
            <p
              id="backup-account-required"
              className="text-sm text-text-secondary"
            >
              {t('settings.backupScreen.accountRequired')}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => void handleExport()}
              disabled={busy || !owner}
              aria-describedby={!owner ? 'backup-account-required' : undefined}
            >
              {t('settings.backupScreen.export')}
            </Button>
            <Button
              variant="secondary"
              disabled={busy || !owner}
              aria-describedby={!owner ? 'backup-account-required' : undefined}
              onClick={() => fileRef.current?.click()}
            >
              {t('settings.backupScreen.import')}
            </Button>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => void handleImportFile(e)}
          />
          {busy && (
            <p role="status" className="text-sm text-text-secondary">
              {t('common.loading')}
            </p>
          )}
          {status && (
            <p
              role={status.kind === 'error' ? 'alert' : 'status'}
              className={
                status.kind === 'error'
                  ? 'text-sm text-error'
                  : 'text-sm text-text-secondary'
              }
            >
              {status.message}
            </p>
          )}
        </section>
        <section className="space-y-3 border-t border-border pt-6">
          <h2 className="font-serif text-2xl">
            {t('settings.backupScreen.cloud')}
          </h2>
          <p className="text-base leading-relaxed text-text-secondary">
            {t('settings.backupScreen.localOnly')}
          </p>
        </section>
      </div>
      <Dialog
        open={!!preview}
        onOpenChange={(open) => {
          if (!open && !busy) setPreview(null);
        }}
      >
        <DialogContent
          onEscapeKeyDown={(e) => {
            if (busy) e.preventDefault();
          }}
          onPointerDownOutside={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <DialogTitle>{t('settings.backupScreen.import')}</DialogTitle>
          <DialogDescription className="mt-3">
            {t('settings.backupScreen.preview', {
              count: preview?.records.length ?? 0,
            })}
          </DialogDescription>
          <p className="mt-3 text-sm leading-relaxed text-text-secondary">
            {t('settings.backupScreen.preserve')}
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setPreview(null)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              disabled={busy || !preview?.records.length}
              onClick={() => void confirmImport()}
            >
              {t('common.confirm')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </FullScreenPage>
  );
}
