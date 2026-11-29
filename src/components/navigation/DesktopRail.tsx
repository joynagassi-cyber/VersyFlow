/**
 * DesktopRail — la navigation de bureau.
 *
 * Principes (voir docs/design/desktop-audit-versyflow.md) :
 *  - une seule variable pilote la largeur : `--rail` (236 px / 72 px), posée
 *    sur <html data-rail> et lue par le CSS ;
 *  - le rail RÉUTILISE les listes existantes (`ALL_TABS`, `ALL_MENU_ITEMS`
 *    filtrés par `visibleMenuPaths`) : aucune navigation inventée, aucune
 *    entrée en double avec la barre d'onglets ;
 *  - jamais deux navigations montées en même temps : ce composant n'est rendu
 *    que ≥ 768 px, et la barre basse n'est pas rendue au-delà ;
 *  - icônes : Solar duotone, 20 px, `strokeWidth` renforcé sur l'actif
 *    et `aria-current` (un état ne se signale jamais par la seule couleur).
 */

import { AppIcon } from '@/components/brand/AppIcon';
import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Icon as IconSvgElement } from '@solar-icons/react/lib/types';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  Home01Icon,
  BrainCircuitIcon,
  BookOpen01Icon,
  ChartBarLineIcon,
  SlidersHorizontalIcon,
  PlusSignIcon,
  SidebarLeft01Icon,
  Cards01Icon,
  Clock01Icon,
  SparklesIcon,
  Analytics01Icon,
  Layers01Icon,
  Medal01Icon,
  Search01Icon,
  DashboardSquare01Icon,
  Notification01Icon,
  HistoryIcon,
  GitCompareIcon,
  UserGroupIcon,
  UserCircleIcon,
} from '@/components/ui/solar-icons';
import {
  ALL_MENU_ITEMS,
  ALL_TABS,
  useUiStore,
  type TabId,
} from '@/store/ui-store';
import { useAuthStore } from '@/store/auth-store';
import { cn } from '@/lib/utils';

/** Type des icônes Solar : celui de la bibliothèque, pas une approximation. */
type IconType = IconSvgElement;

const TAB_ICONS: Record<TabId, IconType> = {
  home: Home01Icon,
  memorization: BrainCircuitIcon,
  explore: BookOpen01Icon,
  progress: ChartBarLineIcon,
  settings: SlidersHorizontalIcon,
};

/** Une icône par destination — aucun doublon de signe. */
const MENU_ICONS: Record<string, IconType> = {
  '/bible/explorer': BookOpen01Icon,
  '/tabs/memorization': Cards01Icon,
  '/review/queue': Clock01Icon,
  '/semantic': SparklesIcon,
  '/analytics/dashboard': Analytics01Icon,
  '/collections': Layers01Icon,
  '/achievements': Medal01Icon,
  '/search': Search01Icon,
  '/mastery': DashboardSquare01Icon,
  '/notifications': Notification01Icon,
  '/review/history': HistoryIcon,
  '/comparison/translation': GitCompareIcon,
  '/family/home': UserGroupIcon,
};

function isActive(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function DesktopRail() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const railMode = useUiStore((s) => s.railMode);
  const toggleRail = useUiStore((s) => s.toggleRail);
  const visibleTabs = ALL_TABS.map((tab) => tab.id);
  const visibleMenuPaths = ALL_MENU_ITEMS.map((item) => item.path);

  // Le repli reste une action explicite, y compris sur tablette.
  const collapsed = railMode === 'collapsed';
  const user = useAuthStore((s) => s.user);
  const profileName =
    user?.display_name || t('profile.localMode', 'Mode local');
  const profileDetail =
    user?.email || t('settingsPolish.onThisDevice', 'Sur cet appareil');
  const initials = profileName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  // La largeur réelle est décidée par le CSS ; ce composant ne fait que dire
  // dans quel état on est. Une seule source pour `--rail`.
  useEffect(() => {
    document.documentElement.dataset.rail = collapsed
      ? 'collapsed'
      : 'expanded';
    return () => {
      delete document.documentElement.dataset.rail;
    };
  }, [collapsed]);

  const tabs = ALL_TABS.filter((tab) => visibleTabs.includes(tab.id));
  const menuItems = ALL_MENU_ITEMS.filter(
    (item) =>
      visibleMenuPaths.includes(item.path) &&
      !(item.path === '/bible/explorer' && visibleTabs.includes('explore')) &&
      !(
        item.path === '/tabs/memorization' &&
        visibleTabs.includes('memorization')
      ),
  );

  const itemBase =
    'group flex min-h-12 w-full items-center gap-2.5 rounded-sm px-3 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';
  const iconColumn = 'flex h-6 w-6 flex-none items-center justify-center';

  return (
    <aside
      aria-label={t('shell.mainNav', 'Navigation principale')}
      className="desktop-rail fixed inset-y-0 start-0 z-30 flex flex-col"
      data-collapsed={collapsed ? 'true' : 'false'}
    >
      {/* En-tête : marque + un seul contrôle de repli */}
      <div className="rail-brand-row flex min-h-20 shrink-0 items-center gap-1 px-3">
        <button
          type="button"
          onClick={() => navigate('/tabs/home')}
          className={cn(
            itemBase,
            'min-w-0 flex-1 gap-2.5 px-1 hover:bg-surface-tint',
            collapsed && 'hidden',
          )}
          aria-label={t('nav.brandHome', 'VersyFlow — Accueil')}
        >
          <span className="rail-brand-mark" aria-hidden="true">
            <AppIcon size={30} rounded alt="" />
          </span>
          <span className="rail-label grid min-w-0 gap-0.5">
            <span className="truncate text-sm font-semibold text-text-primary">
              VersyFlow
            </span>
            <span className="truncate text-xs text-text-secondary">
              {t('shell.workspace', 'Espace de travail')}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={toggleRail}
          aria-label={
            collapsed
              ? t('nav.expandRail', 'Déplier la navigation')
              : t('nav.collapseRail', 'Replier la navigation')
          }
          aria-expanded={!collapsed}
          title={collapsed ? t('nav.expandRail') : t('nav.collapseRail')}
          aria-controls="desktop-rail-navigation"
          className="rail-collapse flex h-12 w-12 flex-none items-center justify-center rounded-sm text-text-secondary hover:bg-surface-tint hover:text-text-primary"
        >
          <DuoIcon icon={SidebarLeft01Icon} size={20} className="directional" />
        </button>
      </div>

      {/* Action principale */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => navigate('/memorization/session')}
          className={cn(
            'rail-session flex min-h-12 w-full items-center gap-2.5 rounded-sm border border-border text-text-primary transition-colors hover:bg-surface-tint',
            collapsed ? 'justify-center px-0' : 'px-3',
          )}
          aria-label={t('shell.newSession', 'Nouvelle session de mémorisation')}
        >
          <DuoIcon icon={PlusSignIcon} size={20} />
          <span className="rail-label text-sm font-semibold">
            {t('shell.newSession', 'Nouvelle session de mémorisation')}
          </span>
        </button>
      </div>

      <nav
        id="desktop-rail-navigation"
        aria-label={t('shell.railNav', 'Navigation des onglets')}
        className="min-h-0 flex-1 overflow-y-auto px-2 pb-3"
      >
        <p className="rail-label rail-group-title">
          {t('shell.workspace', 'Espace de travail')}
        </p>
        <div className="flex flex-col gap-0.5">
          {tabs
            .filter((tab) => tab.id !== 'settings')
            .map((tab) => {
              const active =
                isActive(location.pathname, tab.path) ||
                (tab.id === 'explore' &&
                  location.pathname.startsWith('/bible/'));
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigate(tab.path)}
                  aria-current={active ? 'page' : undefined}
                  aria-label={t(tab.labelKey, tab.label)}
                  title={collapsed ? t(tab.labelKey, tab.label) : undefined}
                  className={cn(
                    itemBase,
                    collapsed && 'justify-center px-0',
                    /* La couleur ne se peint plus ici : `nav-item` la porte
                     depuis globals.css, en un seul endroit. Deux sources de
                     vérité, c'est exactement ce qui faisait basculer l'icône
                     au survol. */
                    active ? 'nav-item font-semibold' : 'nav-item',
                  )}
                >
                  <span className={iconColumn}>
                    <DuoIcon icon={TAB_ICONS[tab.id]} size={20} />
                  </span>
                  <span className="rail-label truncate">
                    {t(tab.labelKey, tab.label)}
                  </span>
                </button>
              );
            })}
        </div>

        {[
          {
            key: 'drawer.practice',
            paths: ['/review/queue', '/tabs/memorization', '/family/home'],
          },
          {
            key: 'drawer.library',
            paths: [
              '/bible/explorer',
              '/semantic',
              '/collections',
              '/search',
              '/comparison/translation',
            ],
          },
          {
            key: 'drawer.progress',
            paths: [
              '/analytics/dashboard',
              '/mastery',
              '/achievements',
              '/review/history',
              '/notifications',
            ],
          },
        ].map((group) => {
          const items = menuItems.filter((item) =>
            group.paths.includes(item.path),
          );
          if (!items.length) return null;
          return (
            <section
              className="rail-nav-group"
              key={group.key}
              aria-label={t(group.key)}
            >
              <h2 className="rail-label rail-group-title">{t(group.key)}</h2>
              <div className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const active = isActive(location.pathname, item.path);
                  const Icon = MENU_ICONS[item.path] ?? Layers01Icon;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => navigate(item.path)}
                      aria-current={active ? 'page' : undefined}
                      aria-label={t(item.labelKey, item.label)}
                      title={
                        collapsed ? t(item.labelKey, item.label) : undefined
                      }
                      className={cn(
                        itemBase,
                        'nav-item',
                        collapsed && 'justify-center px-0',
                        active && 'font-semibold',
                      )}
                    >
                      <span className={iconColumn}>
                        <DuoIcon icon={Icon} size={20} />
                      </span>
                      <span className="rail-label truncate">
                        {t(item.labelKey, item.label)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </nav>

      {tabs.some((tab) => tab.id === 'settings') && (
        <div className="rail-settings shrink-0 px-2 pb-2">
          <button
            type="button"
            onClick={() => navigate('/tabs/settings')}
            aria-label={t('nav.settings', 'Réglages')}
            aria-current={
              isActive(location.pathname, '/tabs/settings') ? 'page' : undefined
            }
            title={collapsed ? t('nav.settings', 'Réglages') : undefined}
            className={cn(
              itemBase,
              'nav-item',
              collapsed && 'justify-center px-0',
            )}
          >
            <span className={iconColumn}>
              <DuoIcon icon={SlidersHorizontalIcon} size={20} />
            </span>
            <span className="rail-label truncate">
              {t('nav.settings', 'Réglages')}
            </span>
          </button>
        </div>
      )}

      <div className="rail-account shrink-0 p-2">
        <button
          type="button"
          onClick={() => navigate('/profile')}
          aria-current={
            isActive(location.pathname, '/profile') ? 'page' : undefined
          }
          aria-label={`${t('nav.profile', 'Profil')} — ${profileName}`}
          className={cn(
            itemBase,
            collapsed && 'justify-center px-0',
            isActive(location.pathname, '/profile')
              ? 'nav-item font-semibold'
              : 'nav-item',
          )}
        >
          <span className="rail-account-avatar" aria-hidden="true">
            {initials}
          </span>
          <span className="rail-label grid min-w-0 flex-1 gap-0.5">
            <span className="truncate text-sm font-medium">{profileName}</span>
            <span className="truncate text-xs text-text-secondary">
              {profileDetail}
            </span>
          </span>
          <span className="rail-label" aria-hidden="true">
            <DuoIcon icon={UserCircleIcon} size={20} />
          </span>
        </button>
      </div>
    </aside>
  );
}

export default DesktopRail;
