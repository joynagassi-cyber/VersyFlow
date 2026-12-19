import { RouteContent } from './RouteContent';
/**
 * MobileShell — la structure mobile, extraite telle quelle de
 * `app/(tabs)/_layout.tsx` (aucun changement de comportement).
 *
 * Principes préservés :
 *  - une seule barre d'onglets basse, compacte, atteignable au pouce ;
 *  - bouton de menu (tiroir), sans bouton flottant global ;
 *  - `pb-[env(safe-area-inset-bottom)]` sur la barre basse : pas de commande
 *    sous l'indicateur d'accueil iOS ;
 *  - le clavier : Ionic (`IonPage`) gère le redimensionnement, la zone de
 *    contenu est `min-h-0 flex-1 overflow-hidden` pour que le scroll reste
 *    interne et que le champ actif ne soit jamais masqué ;
 *  - aucune barre latérale de bureau n'est montée ici.
 */

import { IonPage } from '@ionic/react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { Menu01Icon, Search01Icon, UserCircleIcon } from '@/components/ui/solar-icons';
import { BottomTabs } from '@/components/navigation/BottomTabs';
import { HamburgerMenu } from '@/components/navigation/HamburgerMenu';
import { AppIcon } from '@/components/brand/AppIcon';
import { useUiStore } from '@/store/ui-store';
import { DemoModeBadge } from '@/components/dev/DemoModeBadge';
import { SkipLink } from '@/components/layout/SkipLink';

export function MobileShell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const openMenu = useUiStore((s) => s.openMenu);
  const menuOpen = useUiStore((s) => s.menuOpen);

  return (
    <>
      <SkipLink />
      <HamburgerMenu />
      <IonPage className="mobile-shell">
        <div
          id="main-content"
          className="app-main app-canvas relative flex h-full flex-col overflow-hidden bg-background"
        >
          <div className="mobile-header g1 flex items-center justify-between px-4 py-2">
            <button
              onClick={openMenu}
              aria-expanded={menuOpen}
              aria-controls={menuOpen ? 'mobile-navigation' : undefined}
              aria-haspopup="dialog"
              className="touch-target rounded-full active:bg-surface-tint"
              aria-label={t('shell.openMenu', 'Ouvrir le menu')}
            >
              <DuoIcon icon={Menu01Icon} size={24} color="var(--color-text-primary)" />
            </button>
            <div className="flex items-center gap-2">
              <span className="brand-tile" aria-hidden="true">
                <AppIcon size={24} rounded alt="" />
              </span>
              <span className="text-primary text-base font-extrabold">VersyFlow</span>
            </div>
            <div className="flex items-center justify-end gap-1">
              <DemoModeBadge />
              <button
                type="button"
                onClick={() => void navigate('/search')}
                className="touch-target rounded-full active:bg-surface-tint"
                aria-label={t('shell.search', 'Rechercher')}
              >
                <DuoIcon icon={Search01Icon} size={24} color="var(--color-text-primary)" />
              </button>
              <button
                type="button"
                onClick={() => void navigate('/profile')}
                className="touch-target rounded-full active:bg-surface-tint"
                aria-label={t('shell.profile', 'Profil')}
              >
                <DuoIcon icon={UserCircleIcon} size={24} color="var(--color-text-primary)" />
              </button>
            </div>
          </div>

          <main
            className="mobile-content min-h-0 flex-1 overflow-hidden"
            aria-label={t('shell.mainRegion', 'Contenu de l’écran')}
          >
            <RouteContent />
          </main>

          <BottomTabs />
        </div>
      </IonPage>
    </>
  );
}

export default MobileShell;
