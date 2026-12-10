import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
/**
 * Settings Tab — 3 sub-tabs: Données / Préférences / Profil.
 * Tailwind + i18n + Lucide + Shadcn Dialog.
 */
// Fixed: Structure — tab body scroll div mirrors TabLayout #main-content (accepted pattern, see 02-detect #5)
// Fixed: A11y — profile name save button now carries a translated aria-label

import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ProfileContent } from '@/components/profile/ProfileContent';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  Settings01Icon as Settings,
  LanguagesIcon as Languages,
  Timer01Icon as Timer,
  Notification01Icon as Notification,
  ChevronRightIcon as ChevronRight,
  CloudUploadIcon as CloudUpload,
  Delete02Icon as Trash2,
  LogOutIcon as LogOut,
  CheckIcon as Check,
  LayoutGridIcon as LayoutGrid,
  BarChartIcon as BarChart3,
  TrendingUpIcon as TrendingUp,
  RepeatIcon as Repeat,
  HistoryIcon as History,
  Layers01Icon as Layers,
} from '@/components/ui/solar-icons';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';
import { eventBus, DomainEventTypes } from '@/services/events-service';
import { SUPPORTED_LANGUAGES, isRTL } from '@/services/i18n-service';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type SettingsTab = 'data' | 'params' | 'profile';

const TAB_DEFS: { id: SettingsTab; key: string; label: string }[] = [
  { id: 'data', key: 'settingsTab.data', label: 'Données' },
  { id: 'params', key: 'settingsTab.params', label: 'Préférences' },
  { id: 'profile', key: 'settingsTab.profile', label: 'Profil' },
];

import { fireAndForget } from '@/lib/fire-and-forget';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const tab: SettingsTab =
    requestedTab === 'profile' || requestedTab === 'params'
      ? requestedTab
      : 'data';
  const setTab = (value: SettingsTab) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('tab', value);
      return next;
    });
  };

  return (
    <div className="screen-column settings-premium h-full overflow-y-auto">
      <div className="settings-content">
        <header className="g1 tab-heading settings-heading">
          <p className="section-label">VersyFlow</p>
          <h1 className="page-title mt-3 mb-7">
            {t('nav.settings', 'Réglages')}
          </h1>
          <div
            className="settings-tabs"
            role="group"
            aria-label={t('settings.settings', 'Paramètres')}
          >
            {TAB_DEFS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setTab(d.id)}
                aria-pressed={tab === d.id}
              >
                {t(d.key, d.label)}
              </button>
            ))}
          </div>
        </header>
        <main className="settings-panel">
          {tab === 'data' && <DataTab />}
          {tab === 'params' && <ParamsTab />}
          {tab === 'profile' && <ProfileContent />}
        </main>
      </div>
    </div>
  );
}

/* ── Section A: Données ─────────────────────────────────────────────── */

/**
 * Déconnexion — une seule commande pour les deux dispositions (téléphone et
 * bureau). Elle était recopiée à l'identique deux fois dans ce fichier : deux
 * endroits à corriger quand la copie ou l'action change.
 */
function SignOutButton({ onSignOut }: { onSignOut: () => Promise<void> }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => fireAndForget(onSignOut(), 'settings:signOut')}
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-surface px-4 text-base font-semibold text-error shadow-sm"
    >
      <DuoIcon icon={LogOut} size={20} />
      {t('settings.signOut', 'Se déconnecter')}
    </button>
  );
}

function DataTab() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const cards = [
    {
      icon: BarChart3,
      label: t('settingsHub.analytics', 'Statistiques détaillées'),
      sub: t('settingsHub.analyticsHint', 'Courbes et rétention'),
      to: '/analytics/dashboard',
    },
    {
      icon: TrendingUp,
      label: t('settingsHub.progress', 'Progression'),
      sub: t('settingsHub.progressHint', 'En cours et à réviser'),
      to: '/tabs/progress',
    },
    {
      icon: Repeat,
      label: t('home.review', 'Réviser'),
      sub: t('settingsHub.reviewHint', 'File de révision'),
      to: '/review/queue',
    },
    {
      icon: CloudUpload,
      label: t('settings.backup', 'Sauvegarde & Sync'),
      sub: t('settingsHub.backupHint', 'Exporter ou importer'),
      to: '/settings/backup',
    },
    {
      icon: History,
      label: t('nav.history', 'Historique'),
      sub: t('settingsHub.historyHint', 'Révisions passées'),
      to: '/review/history',
    },
    {
      icon: Layers,
      label: t('nav.collections', 'Collections'),
      sub: t('settingsHub.collectionsHint', 'Organisez vos versets'),
      to: '/collections',
    },
  ];

  return (
    <div className="settings-data-grid">
      {cards.map((c, i) => (
        <button
          key={i}
          onClick={() => navigate(c.to)}
          className="g2 settings-data-card"
        >
          <span className="icon-chip flex h-11 w-11 shrink-0 items-center justify-center rounded-full">
            <DuoIcon icon={c.icon} size={20} />
          </span>
          <span className="flex-1">
            <span className="block text-base font-semibold text-text-primary">
              {c.label}
            </span>
            <span className="block text-sm text-text-muted">{c.sub}</span>
          </span>
          <DuoIcon
            icon={ChevronRight}
            size={20}
            className="directional text-text-muted"
          />
        </button>
      ))}
    </div>
  );
}

/* ── Section B: Paramètres ──────────────────────────────────────────── */

function ParamsTab() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const signOut = useAuthStore((s) => s.signOut);
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const currentLanguage = i18n.language ?? 'fr';

  const changeLanguage = (code: string) => {
    useSettingsStore.getState().setUiLanguage(code);
    void i18n.changeLanguage(code);
    document.documentElement.dir = isRTL(code) ? 'rtl' : 'ltr';
    setLanguageModalOpen(false);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  /**
   * Il n'y a **qu'un** hub de réglages : `/settings` (`app/settings/index.tsx`).
   * Cet onglet gardait une seconde arborescence — mêmes écrans, autres libellés,
   * autres icônes — donc deux endroits où ajouter une ligne et deux ordres de
   * lecture. Il ne garde plus que ce qui n'existe nulle part ailleurs :
   *   - la langue en feuille modale (le hub, lui, ouvre `/settings/languages`) ;
   *   - les deux réglages de session/rappels, avec leur sous-titre ;
   *   - la zone de danger, qui n'existe que dans l'onglet.
   * Le reste renvoie au hub, en une ligne, plutôt qu'en le recopiant.
   */
  const groups = [
    {
      title: t('settings.navigationSection', 'Navigation & Pages'),
      rows: [
        {
          icon: <DuoIcon icon={Languages} size={20} />,
          label: t('settings.uiLanguage', 'Choisir la langue'),
          sub: currentLanguage,
          onClick: () => setLanguageModalOpen(true),
        },
        {
          icon: <DuoIcon icon={LayoutGrid} size={20} />,
          label: t('settings.navigationSettings', 'Pages visibles & menu'),
          sub: t(
            'settingsPolish.navigationPageHint',
            'Activer, désactiver et réordonner mes raccourcis',
          ),
          onClick: () => navigate('/settings/navigation'),
        },
      ],
    },
    {
      title: t('settings.sessionReminders', 'Session & Rappels'),
      rows: [
        {
          icon: <DuoIcon icon={Timer} size={20} />,
          label: t('settings.session', 'Session'),
          sub: t('settingsHub.sessionHint', 'Objectif et durée'),
          onClick: () => navigate('/settings/session'),
        },
        {
          icon: <DuoIcon icon={Notification} size={20} />,
          label: t('settings.reminders', 'Rappels'),
          sub: t('settingsHub.remindersHint', 'Heures et fréquence'),
          onClick: () => navigate('/settings/reminders'),
        },
      ],
    },
    {
      title: t('settings.allSettings', 'Tous les réglages'),
      rows: [
        {
          icon: <DuoIcon icon={Settings} size={20} />,
          label: t('settings.openHub', 'Ouvrir les réglages complets'),
          sub: t(
            'settings.openHubHint',
            'Apparence, traduction, données, confidentialité',
          ),
          onClick: () => navigate('/settings'),
        },
      ],
    },
  ];

  return (
    <div className="settings-groups">
      {/* Groups */}
      {groups.map((group) => (
        <section key={group.title}>
          <div className="g2 settings-group-card overflow-hidden">
            <h2>{group.title}</h2>
            {group.rows.map((row, i) => (
              <button
                key={i}
                onClick={row.onClick}
                className={cn(
                  'flex w-full items-center gap-3 p-4 text-start',
                  i < group.rows.length - 1 && 'border-b border-divider',
                )}
              >
                <span className="icon-chip flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                  {row.icon}
                </span>
                <span className="flex-1">
                  <span className="block text-base text-text-primary">
                    {row.label}
                  </span>
                  <span className="block text-sm text-text-muted">
                    {row.sub}
                  </span>
                </span>
                <DuoIcon
                  icon={ChevronRight}
                  size={20}
                  className="directional text-text-muted"
                />
              </button>
            ))}
          </div>
        </section>
      ))}

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title={t('settings.resetProgress', 'Réinitialiser la progression')}
        description={t(
          'settings.resetConfirmText',
          'Cela supprimera TOUS vos versets mémorisés.',
        )}
        confirmLabel={t(
          'settings.resetProgress',
          'Réinitialiser la progression',
        )}
        onConfirm={() => {
          eventBus.emit({
            id: crypto.randomUUID(),
            type: DomainEventTypes.PROGRESS_RESET,
            timestamp: Date.now(),
            payload: {
              reason: 'user_initiated' as const,
              versesDeleted: 0,
              reviewsDeleted: 0,
            },
          });
          useSettingsStore.getState().resetToDefaults();
          navigate('/onboarding/welcome', { replace: true });
        }}
      />
      {/* Danger zone */}
      <section>
        <div className="g2 settings-group-card overflow-hidden">
          <h2>{t('settingsHub.danger', 'Zone de danger')}</h2>
          <button
            onClick={() => setResetOpen(true)}
            className="flex w-full items-center gap-3 p-4 text-start"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-error-light">
              <DuoIcon icon={Trash2} size={20} className="text-error" />
            </span>
            <span className="flex-1">
              <span className="block text-base font-medium text-error">
                {t('settings.resetProgress', 'Réinitialiser la progression')}
              </span>
              <span className="block text-sm text-text-muted">
                {t('common.delete', 'Supprimer toutes les données')}
              </span>
            </span>
            <DuoIcon
              icon={ChevronRight}
              size={20}
              className="directional text-error"
            />
          </button>
        </div>
      </section>

      {isAuthenticated && <SignOutButton onSignOut={handleSignOut} />}

      {/* Language dialog */}
      <Dialog open={languageModalOpen} onOpenChange={setLanguageModalOpen}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>
              {t('settings.uiLanguage', 'Choisir la langue')}
            </DialogTitle>
          </DialogHeader>
          <div className="mt-2 flex flex-col gap-2">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const selected = currentLanguage === lang.code;
              return (
                <button
                  key={lang.code}
                  onClick={() => changeLanguage(lang.code)}
                  className={cn(
                    'flex items-center justify-between rounded-xl p-3 text-start transition-colors',
                    selected ? 'bg-surface-tint' : 'hover:bg-surface-tint/50',
                  )}
                >
                  <span>
                    <span
                      className={cn(
                        'block text-base',
                        selected
                          ? 'font-semibold text-primary'
                          : 'font-medium text-text-primary',
                      )}
                    >
                      {lang.name}
                    </span>
                    <span className="text-sm text-text-muted">
                      {lang.displayName}
                    </span>
                  </span>
                  {selected && (
                    <DuoIcon icon={Check} size={20} className="text-primary" />
                  )}
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
