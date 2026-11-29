import { useEffect, useRef } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { AppIcon } from '@/components/brand/AppIcon';
import {
  Cancel01Icon,
  Home01Icon,
  BookOpen01Icon,
  BrainCircuitIcon,
  Clock01Icon,
  UserGroupIcon,
  Search01Icon,
  Layers01Icon,
  SparklesIcon,
  GitCompareIcon,
  Analytics01Icon,
  Medal01Icon,
  DashboardSquare01Icon,
  HistoryIcon,
  Notification01Icon,
  SlidersHorizontalIcon,
  PaletteIcon,
  UserCircleIcon,
  LogOutIcon,
  ChevronDownIcon,
  ArrowRight01Icon,
} from '@/components/ui/solar-icons';
import { useAuthStore } from '@/store/auth-store';
import { useUiStore, ALL_MENU_ITEMS } from '@/store/ui-store';
import { cn } from '@/lib/utils';

const ICONS = {
  '/tabs/home': Home01Icon,
  '/bible/explorer': BookOpen01Icon,
  '/tabs/memorization': BrainCircuitIcon,
  '/review/queue': Clock01Icon,
  '/family/home': UserGroupIcon,
  '/search': Search01Icon,
  '/semantic': SparklesIcon,
  '/collections': Layers01Icon,
  '/comparison/translation': GitCompareIcon,
  '/analytics/dashboard': Analytics01Icon,
  '/achievements': Medal01Icon,
  '/mastery': DashboardSquare01Icon,
  '/review/history': HistoryIcon,
  '/notifications': Notification01Icon,
};
const GROUPS = [
  {
    key: 'drawer.practice',
    paths: [
      '/bible/explorer',
      '/tabs/memorization',
      '/review/queue',
      '/family/home',
    ],
  },
  {
    key: 'drawer.library',
    paths: ['/semantic', '/collections', '/comparison/translation'],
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
];

/** A modal navigation, not a second page: one scroll region, trapped focus,
 * Escape/outside dismissal, and no invisible tab stops when closed. */
export function HamburgerMenu() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const menuOpen = useUiStore((s) => s.menuOpen);
  const openMenu = useUiStore((s) => s.openMenu);
  const closeMenu = useUiStore((s) => s.closeMenu);
  const visibleMenuPaths = useUiStore((s) => s.visibleMenuPaths);
  const signOut = useAuthStore((s) => s.signOut);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const opener = useRef<HTMLElement | null>(null);
  const navigating = useRef(false);
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current !== pathname) closeMenu();
    previousPath.current = pathname;
  }, [pathname, closeMenu]);
  // Resizing to the desktop shell must not leave a latent open mobile menu.
  useEffect(() => () => closeMenu(), [closeMenu]);
  const name = user?.display_name || t('profile.localMode', 'Mode local');
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
  const go = (path: string) => {
    navigating.current = true;
    closeMenu();
    navigate(path);
  };
  const active = (path: string) =>
    pathname === path ||
    pathname.startsWith(`${path}/`) ||
    (path === '/bible/explorer' && pathname === '/tabs/explore');
  const rowClass =
    'touch-target flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-3 text-start text-sm transition-colors hover:bg-surface-tint';
  const renderItem = (path: string) => {
    const item = ALL_MENU_ITEMS.find((candidate) => candidate.path === path);
    if (!item || !visibleMenuPaths.includes(path)) return null;
    const Icon = ICONS[path as keyof typeof ICONS];
    return (
      <button
        key={path}
        type="button"
        onClick={() => go(path)}
        aria-label={t(item.labelKey, item.label)}
        aria-current={active(path) ? 'page' : undefined}
        className={cn(
          rowClass,
          active(path)
            ? 'bg-surface-tint font-semibold text-text-primary'
            : 'font-medium text-text-secondary',
        )}
      >
        <DuoIcon icon={Icon} size={20} className="shrink-0" />
        <span className="min-w-0 flex-1 break-words">
          {t(item.labelKey, item.label)}
        </span>
        {active(path) && (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
          />
        )}
      </button>
    );
  };
  return (
    <Dialog.Root
      open={menuOpen}
      onOpenChange={(value) => (value ? openMenu() : closeMenu())}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[color:var(--scrim-strong)] backdrop-blur-sm" />
        <Dialog.Content
          id="mobile-navigation"
          onOpenAutoFocus={() => {
            opener.current =
              document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;
            navigating.current = false;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (!navigating.current) opener.current?.focus();
          }}
          className="fixed inset-y-2 start-2 z-50 flex w-[calc(100vw-24px)] max-w-sm flex-col overflow-hidden rounded-3xl border border-border bg-surface text-text-primary shadow-xl outline-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
        >
          <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-3 pt-4">
            <div className="flex items-center gap-3">
              <AppIcon size={32} rounded alt="" className="shrink-0 shadow-sm" />
              <div>
                <Dialog.Title className="!font-sans !text-lg font-semibold tracking-tight">
                  VersyFlow
                </Dialog.Title>
                <Dialog.Description className="mt-0.5 text-xs text-text-secondary">
                  {t('drawer.subtitle')}
                </Dialog.Description>
              </div>
            </div>
            <button
              onClick={closeMenu}
              type="button"
              className="touch-target flex min-h-12 min-w-12 items-center justify-center rounded-full text-text-secondary hover:bg-surface-tint"
              aria-label={t('common.close', 'Fermer')}
            >
              <DuoIcon icon={Cancel01Icon} size={20} />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
            <button
              type="button"
              onClick={() => go('/profile')}
              aria-label={t('nav.profile', 'Profil')}
              className="touch-target mb-3 flex min-h-16 w-full items-center gap-3 border-b border-border px-2 pb-4 pt-1 text-start"
            >
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-tint text-sm font-semibold text-text-primary"
              >
                {initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold">
                  {name}
                </span>
                <span className="mt-0.5 block text-xs text-text-secondary">
                  {t('drawer.viewProfile')}
                </span>
              </span>
              <DuoIcon
                icon={ArrowRight01Icon}
                size={16}
                className="directional shrink-0 text-text-secondary"
              />
            </button>
            {visibleMenuPaths.includes('/search') && (
              <button
                type="button"
                aria-label={t('nav.search', 'Recherche')}
                onClick={() => go('/search')}
                className="touch-target mb-3 flex min-h-12 w-full items-center gap-3 rounded-xl border border-border px-3 text-start text-sm text-text-secondary"
              >
                <DuoIcon icon={Search01Icon} size={20} />
                {t('drawer.search')}
              </button>
            )}
            <nav aria-label={t('nav.menu', 'Navigation')}>
              <button
                type="button"
                onClick={() => go('/tabs/home')}
                aria-label={t('nav.home', 'Accueil')}
                aria-current={active('/tabs/home') ? 'page' : undefined}
                className={cn(
                  rowClass,
                  active('/tabs/home')
                    ? 'bg-surface-tint font-semibold'
                    : 'text-text-secondary',
                )}
              >
                <DuoIcon icon={Home01Icon} size={20} />
                <span className="flex-1">{t('nav.home', 'Accueil')}</span>
                {active('/tabs/home') && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-primary"
                  />
                )}
              </button>
              {GROUPS.map((group, index) => {
                const items = group.paths.filter((path) =>
                  visibleMenuPaths.includes(path),
                );
                if (!items.length) return null;
                if (index === 0)
                  return (
                    <div key={group.key} className="mt-1 space-y-0.5">
                      {items.map(renderItem)}
                    </div>
                  );
                return (
                  <details
                    key={group.key}
                    open={items.some(active) || undefined}
                    className="group mt-3 border-t border-border pt-2"
                  >
                    <summary className="touch-target flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-medium text-text-secondary marker:content-none hover:bg-surface-tint [&::-webkit-details-marker]:hidden">
                      <span>{t(group.key)}</span>
                      <DuoIcon
                        icon={ChevronDownIcon}
                        size={16}
                        className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      />
                    </summary>
                    <div className="pb-1 pt-1">{items.map(renderItem)}</div>
                  </details>
                );
              })}
              <details className="group mt-3 border-t border-border pt-2">
                <summary className="touch-target flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-3 text-sm font-medium text-text-secondary marker:content-none hover:bg-surface-tint [&::-webkit-details-marker]:hidden">
                  <span>{t('nav.account', 'Compte')}</span>
                  <DuoIcon
                    icon={ChevronDownIcon}
                    size={16}
                    className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <button
                  type="button"
                  className={rowClass}
                  onClick={() => go('/settings/theme-picker')}
                  aria-label={t('nav.themeImage', 'Thèmes d’image')}
                >
                  <DuoIcon icon={PaletteIcon} size={20} />
                  {t('nav.themeImage', 'Thèmes d’image')}
                </button>
                {!isAuthenticated && (
                  <button
                    type="button"
                    className={rowClass}
                    onClick={() => go('/auth/login')}
                    aria-label={t('auth.login', 'Se connecter')}
                  >
                    <DuoIcon icon={UserCircleIcon} size={20} />
                    {t('auth.login', 'Se connecter')}
                  </button>
                )}
                {isAuthenticated && (
                  <button
                    type="button"
                    className={cn(rowClass, 'text-error')}
                    aria-label={t('nav.signOut', 'Se déconnecter')}
                    onClick={() => {
                      closeMenu();
                      void signOut();
                      navigate('/auth');
                    }}
                  >
                    <DuoIcon icon={LogOutIcon} size={20} />
                    {t('nav.signOut', 'Se déconnecter')}
                  </button>
                )}
              </details>
            </nav>
          </div>
          <footer className="grid shrink-0 grid-cols-2 gap-2 border-t border-border p-3">
            <button
              type="button"
              onClick={() => go('/settings/appearance')}
              className="touch-target flex min-h-12 items-center justify-center gap-2 rounded-xl px-2 py-3 text-sm text-text-secondary hover:bg-surface-tint"
              aria-label={t('nav.theme', 'Thème et apparence')}
            >
              <DuoIcon icon={PaletteIcon} size={20} />
              <span>{t('drawer.appearance')}</span>
            </button>
            <button
              type="button"
              onClick={() => go('/tabs/settings')}
              aria-current={active('/tabs/settings') ? 'page' : undefined}
              className="touch-target flex min-h-12 items-center justify-center gap-2 rounded-xl bg-surface-tint px-2 py-3 text-sm font-medium"
              aria-label={t('nav.settings', 'Réglages')}
            >
              <DuoIcon icon={SlidersHorizontalIcon} size={20} />
              <span>{t('nav.settings', 'Réglages')}</span>
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export default HamburgerMenu;
