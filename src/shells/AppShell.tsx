import { useAppearanceStore } from '@/store/appearance-store';
import { useTranslation } from 'react-i18next';
/**
 * AppShell — le seul aiguillage de structure de l'application.
 *
 * Règle : **un seul shell monté à la fois**. Sous 768 px, aucun élément de
 * bureau n'existe dans le DOM (ni rail, ni en-tête de bureau) ; au-delà, ni
 * barre d'onglets basse, ni tiroir, ni dock. C'est ce qui évite les contrôles
 * dupliqués, les doubles `aria-label` et les pièges de focus que produirait un
 * rendu simultané des trois variantes masquées en CSS.
 *
 * Le choix est fait par `useShellKind()` (média queries réelles, seuils 768 et
 * 1024 déjà utilisés par le reste du produit) : redimensionner la fenêtre
 * change de shell sans rechargement, et l'iframe de prévisualisation déclenche
 * exactement la même bascule puisqu'elle a une largeur de viewport réelle.
 */

import { useEffect, useRef, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { MobileShell } from '@/shells/MobileShell';
import { DesktopShell } from '@/shells/DesktopShell';
import { ShellContext, type ShellContextValue } from '@/shells/shell-context';
import { useShellKind } from '@/hooks/useShell';
import { useIsDesktop } from '@/hooks/useIsDesktop';
import { isReadingRoute } from '@/shells/panel-routes';
import { useRouteFocus } from '@/hooks/useRouteFocus';

export function AppShell() {
  const { t } = useTranslation();
  const focusMode = useAppearanceStore((s) => s.focusMode);
  const setFocusMode = useAppearanceStore((s) => s.setFocusMode);
  const start = useRef<{ x: number; y: number } | null>(null);
  const kind = useShellKind();
  const isDesktop = useIsDesktop();
  const { pathname } = useLocation();
  // Déplacement du focus après navigation : monté UNE fois, pour les deux
  // coquilles (même `Outlet`, même contenu).
  useRouteFocus();

  const focused = focusMode && pathname.startsWith('/bible/');
  useEffect(() => {
    document.documentElement.toggleAttribute('data-bible-focus', focused);
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocusMode(false);
    };
    if (focused) document.addEventListener('keydown', key);
    return () => {
      document.documentElement.removeAttribute('data-bible-focus');
      document.removeEventListener('keydown', key);
    };
  }, [focused, setFocusMode]);
  const hasSidePanel = isDesktop && isReadingRoute(pathname);

  const contextValue = useMemo<ShellContextValue>(
    () => ({ kind, hasSidePanel, withinShell: true }),
    [kind, hasSidePanel],
  );

  return (
    <ShellContext.Provider value={contextValue}>
      <div
        className="shell-host"
        onTouchStart={(e) => {
          const p = e.touches[0];
          start.current = { x: p.clientX, y: p.clientY };
        }}
        onTouchEnd={(e) => {
          const p = e.changedTouches[0],
            s = start.current;
          start.current = null;
          if (
            focused &&
            s &&
            s.y - p.clientY > 60 &&
            Math.abs(p.clientX - s.x) < 60
          )
            setFocusMode(false);
        }}
      >
        {kind === 'mobile' ? <MobileShell /> : <DesktopShell />}
        {focused && (
          <button
            type="button"
            className="focus-exit touch-target"
            onClick={() => setFocusMode(false)}
          >
            {t('bible.leaveFocus', 'Quitter le mode focus')}
          </button>
        )}
      </div>
    </ShellContext.Provider>
  );
}

export default AppShell;
