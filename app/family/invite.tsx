// Fixed: A11y — icon-only buttons now carry translated aria-labels
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  Copy01Icon as Copy,
  Share08Icon as Share2,
  InformationCircleIcon as Info,
  Loading03Icon as Loader2,
  CheckIcon as Check,
  AlertCircleIcon as AlertCircle,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/button';
import { useFamilySyncStore } from '@/store/family-sync-store';
import { useFamilyService } from '@/hooks/useFamilyService';
import { useAuthStore } from '@/store/auth-store';
import { fireAndForget } from '@/lib/fire-and-forget';
import { resolveFamilyIcon } from '@/lib/family-icon';

export default function FamilyInviteScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const activeFamilyId = useFamilySyncStore((s) => s.activeFamilyId);
  const families = useFamilySyncStore((s) => s.families);
  const { createInvitation } = useFamilyService();
  const signedIn = Boolean(useAuthStore((s) => s.user?.userId));

  const [inviteCode, setInviteCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // Sans ce drapeau, un échec de génération ne produisait RIEN : le bouton
  // reprenait son libellé et l'utilisateur, sans code, pouvait recommencer
  // indéfiniment sans comprendre que l'appel avait échoué.
  const [generateFailed, setGenerateFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const family = families.find((f) => f.id === activeFamilyId) || null;

  useEffect(() => {
    if (family && !inviteCode && !isLoading) {
      void handleGenerateCode();
    }
  }, [family]);

  const handleGenerateCode = async () => {
    if (!family) return;
    setIsLoading(true);
    setGenerateFailed(false);
    try {
      const invitation = await createInvitation(family.id);
      setInviteCode(invitation.token);
    } catch (e) {
      console.error('[family/invite] generate failed', e);
      setGenerateFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  const buildInviteText = () => {
    const base = t('family.shareDesc', 'Rejoignez ma famille VersyFlow');
    return inviteCode ? base + ' ' + inviteCode : base;
  };

  const handleCopy = async () => {
    if (!inviteCode) return;
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard unavailable */
    }
  };

  const handleShare = async () => {
    if (sharing) return;
    const text = buildInviteText();
    const nav = navigator as Navigator & {
      share?: (data: { title?: string; text: string }) => Promise<void>;
    };
    if (nav.share) {
      setSharing(true);
      try {
        await nav.share({ title: t('family.shareTitle', 'Invitation famille'), text });
      } catch {
        /* user cancelled */
      } finally {
        setSharing(false);
      }
    } else {
      await handleCopy();
    }
  };

  if (!family || !signedIn) {
    return (
      <FullScreenPage title={t('family.invite', 'Inviter')} showBack column="wide">
        <div className="screen-column">
          <EmptyState
            title={t('family.noFamily', 'Aucune famille active')}
            description={t(
              'family.noFamilyHint',
              'Rejoignez une famille pour inviter des membres.',
            )}
            actionLabel={t('common.back', 'Retour')}
            onAction={() => navigate('/family/home')}
          />
        </div>
      </FullScreenPage>
    );
  }

  return (
    <FullScreenPage
      title={t('family.invite', 'Inviter')}
      showBack
      backPath="/family/members"
      right={
        <span className="px-4 text-primary" aria-hidden>
          <DuoIcon icon={resolveFamilyIcon(family.icon)} size={20} />
        </span>
      }
    >
      <div className="screen-column space-y-5">
        {/* Family header */}
        <div className="bg-primary flex items-center gap-3 rounded-3xl p-5 text-on-primary">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-on-primary/20">
            <DuoIcon icon={resolveFamilyIcon(family.icon)} size={24} />
          </span>
          <span className="text-xl font-bold">{family.name}</span>
        </div>

        {/* Code card */}
        <div className="g2 flex flex-col items-center gap-3 p-6">
          <span className="text-sm font-semibold text-text-secondary">
            {t('family.inviteCode', "Code d'invitation")}
          </span>
          {inviteCode ? (
            <div className="flex items-center gap-3">
              <span className="stat-value text-3xl tracking-[0.18em] text-primary">
                {inviteCode}
              </span>
              <button
                type="button"
                onClick={() => fireAndForget(handleCopy(), 'family:copy')}
                className="touch-target rounded-full bg-surface-tint text-primary active:bg-primary/10"
                aria-label={copied ? t('common.saved', 'Copié') : t('common.copy', 'Copier')}
              >
                {copied ? (
                  <DuoIcon icon={Check} size={20} className="text-success" />
                ) : (
                  <DuoIcon icon={Copy} size={20} className="text-primary" />
                )}
              </button>
            </div>
          ) : (
            <Button
              variant="default"
              onClick={() => fireAndForget(handleGenerateCode(), 'family:generate-code')}
              disabled={isLoading}
            >
              {isLoading ? (
                <DuoIcon icon={Loader2} size={20} className="animate-spin" />
              ) : (
                t('family.generateCode', 'Generer un code')
              )}
            </Button>
          )}
          {generateFailed && (
            <p role="alert" className="flex items-center gap-1.5 text-xs text-error">
              <DuoIcon icon={AlertCircle} size={16} className="text-error" />
              {t(
                'family.generateFailed',
                'Le code n’a pas pu être créé. Réessayez dans un instant.',
              )}
            </p>
          )}
          <span className="text-xs text-text-muted">
            {t('family.expiryHint', 'Ce code expire dans 7 jours.')}
          </span>
        </div>

        <Button
          variant="default"
          className="w-full"
          onClick={() => fireAndForget(handleShare(), 'family:share')}
          disabled={isLoading || !inviteCode || sharing}
        >
          {sharing ? (
            <DuoIcon icon={Loader2} size={20} className="animate-spin" />
          ) : (
            <DuoIcon icon={Share2} size={20} />
          )}
          {t('family.shareCode', 'Partager le code')}
        </Button>

        <div className="flex items-start gap-3 rounded-2xl bg-surface-tint p-4">
          <DuoIcon icon={Info} size={20} className="mt-0.5 text-info" />
          <p className="flex-1 text-sm text-text-secondary">
            {t('family.inviteHint', 'Chaque membre utilise ce code pour rejoindre votre famille.')}
          </p>
        </div>
      </div>
    </FullScreenPage>
  );
}
