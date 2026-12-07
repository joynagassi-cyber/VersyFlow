import { DragHandle } from './DragHandle';
import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import * as Dialog from '@radix-ui/react-dialog';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { MoreHorizontalIcon, Cancel01Icon } from '@/components/ui/solar-icons';
import { useUiStore } from '@/store/ui-store';
import { NAVIGATION_PAGES } from '@/domains/navigation/catalog';
import { PageIcon } from './PageIcon';

export function BottomTabs() {
  const { t } = useTranslation(),
    navigate = useNavigate(),
    { pathname } = useLocation();
  const paths = useUiStore((s) => s.mobilePaths),
    [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const pages = paths
    .map((path) => NAVIGATION_PAGES.find((p) => p.path === path))
    .filter((p): p is (typeof NAVIGATION_PAGES)[number] => !!p);
  const overflow = [
    ...pages.slice(5).filter((p) => p.path !== '/tabs/settings'),
    NAVIGATION_PAGES.find((p) => p.path === '/tabs/settings')!,
  ];
  const active = (path: string) =>
    pathname === path ||
    (path === '/tabs/explore' && pathname.startsWith('/bible/'));
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <nav
        aria-label={t('shell.mainNav', 'Navigation principale')}
        className="mobile-tabs"
      >
        <div className="mobile-tabs-row">
          {pages.slice(0, 5).map((page) => (
            <button
              type="button"
              className="tab-item"
              key={page.path}
              aria-label={t(page.labelKey, page.label)}
              aria-current={active(page.path) ? 'page' : undefined}
              onClick={() => navigate(page.path)}
            >
              <span
                className={`tab-pill ${active(page.path) ? 'is-active' : ''}`}
              >
                <PageIcon group={page.group} path={page.path} size={20} />
              </span>
              <span className="tab-label">{t(page.labelKey, page.label)}</span>
            </button>
          ))}
          <Dialog.Trigger asChild>
            <button
              type="button"
              className="tab-item"
              aria-label={t('settingsPolish.more', 'Plus')}
              aria-expanded={open}
            >
              <span className={`tab-pill ${open ? 'is-active' : ''}`}>
                <DuoIcon icon={MoreHorizontalIcon} size={20} />
              </span>
              <span className="tab-label">
                {t('settingsPolish.more', 'Plus')}
              </span>
            </button>
          </Dialog.Trigger>
        </div>
      </nav>
      <Dialog.Portal>
        <Dialog.Overlay className="nav-more-overlay" />
        <Dialog.Content
          className="nav-more-panel"
        >
          <div className="nav-more-heading">
            <Dialog.Title>{t('settingsPolish.more', 'Plus')}</Dialog.Title>
            <Dialog.Close
              className="nav-more-close"
              aria-label={t('common.close', 'Fermer')}
            >
              <DuoIcon icon={Cancel01Icon} size={16} />
            </Dialog.Close>
          </div>
          <Dialog.Description
            className="sr-only"
          >
            {t(
              'settingsPolish.moreHint',
              'Vos autres raccourcis et les réglages, toujours à portée de main.',
            )}
          </Dialog.Description>
          <div className="nav-more-grid">
            {overflow.map((page) => (
              <button
                type="button"
                key={page.path}
                onClick={() => {
                  setOpen(false);
                  navigate(page.path);
                }}
              >
                <PageIcon group={page.group} path={page.path} size={16} />
                <span>{t(page.labelKey, page.label)}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="nav-customize"
            onClick={() => {
              setOpen(false);
              navigate('/settings/navigation');
            }}
          >
            <DragHandle />
            {t('settingsPolish.customizeNav', 'Organiser mes raccourcis')}
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export default BottomTabs;
