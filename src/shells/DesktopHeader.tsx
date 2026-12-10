import { DemoModeBadge } from '@/components/dev/DemoModeBadge';
/**
 * DesktopHeader — l'en-tête de bureau (et de tablette) de VersyFlow.
 *
 * Ce que la maquette mobile ne peut pas porter, et qui a une vraie valeur ici :
 *  - **où je suis** : le libellé vient de la route réelle, pas d'un texte fixe ;
 *  - **une commande globale** : la recherche s'ouvre au clic ou au clavier
 *    (`⌘K` / `Ctrl K`), sans ajouter une barre d'outils supplémentaire ;
 *  - **l'état du système** : synchronisation, notifications, profil.
 *
 * Contraintes respectées :
 *  - aucune couleur littérale : uniquement les jetons du thème actif ;
 *  - une seule barre : les actions vivent dans l'en-tête, jamais dupliquées
 *    dans une seconde rangée ;
 *  - ordinateur **et** tablette : sous 1024 px le libellé de page se replie,
 *    les commandes restent, la barre de commande devient un bouton carré ;
 *  - accessibilité : chaque commande a un `aria-label`, le raccourci est
 *    annoncé, et le focus clavier est visible (anneau du design system).
 */

import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { UserCircleIcon as UserCircle } from '@/components/ui/solar-icons';
import { useIsDesktop } from '@/hooks/useIsDesktop';

/**
 * Libellé de l'écran courant. On ne traduit que ce qui est stable : les
 * entrées de premier niveau. Les écrans profonds gardent le libellé de leur
 * section (c'est ce qu'on lit dans un fil d'Ariane) ; aucun nom inventé.
 */
const SECTION_LABELS: { prefix: string; key: string; fallback: string }[] = [
  { prefix: '/tabs/memorization', key: 'shell.memorization', fallback: 'Mémorisation' },
  { prefix: '/tabs/home', key: 'nav.home', fallback: 'Accueil' },
  { prefix: '/tabs/explore', key: 'nav.explore', fallback: 'Explorer' },
  { prefix: '/tabs/progress', key: 'nav.progress', fallback: 'Progrès' },
  { prefix: '/tabs/settings', key: 'nav.settings', fallback: 'Réglages' },
  { prefix: '/settings', key: 'settings.allSettings', fallback: 'Tous les réglages' },
  { prefix: '/bible', key: 'nav.bible', fallback: 'Bible' },
  { prefix: '/memorization', key: 'shell.memorization', fallback: 'Mémorisation' },
  { prefix: '/memory', key: 'shell.memorization', fallback: 'Mémorisation' },
  { prefix: '/review', key: 'nav.review', fallback: 'Révisions' },
  { prefix: '/family', key: 'nav.family', fallback: 'Famille' },
  { prefix: '/semantic', key: 'nav.semantic', fallback: 'Sémantique' },
  { prefix: '/comparison', key: 'nav.compare', fallback: 'Comparer' },
  { prefix: '/profile', key: 'nav.profile', fallback: 'Profil' },
  { prefix: '/notes', key: 'notes.title', fallback: 'Notes' },
  { prefix: '/search', key: 'shell.search', fallback: 'Recherche' },
  { prefix: '/notifications', key: 'notifications.title', fallback: 'Notifications' },
];

function labelFor(pathname: string): { key: string; fallback: string } | null {
  const match = SECTION_LABELS.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`),
  );
  return match ? { key: match.key, fallback: match.fallback } : null;
}

export function DesktopHeader() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation();
  const isDesktop = useIsDesktop();
  const current = labelFor(location.pathname);

  // Raccourci global : ⌘K / Ctrl K ouvre la recherche. Ignoré quand la
  // frappe a lieu dans un champ, sinon on volerait la saisie du verset.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      event.preventDefault();
      navigate('/search');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  return (
    <header className="desktop-header g1 sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 px-4">
      <div className="min-w-0">
        {isDesktop ? (
          <p className="truncate text-sm font-semibold text-text-primary">
            {current ? t(current.key, current.fallback) : t('shell.workspace', 'Espace de travail')}
          </p>
        ) : (
          <p className="truncate text-sm font-semibold text-text-primary">
            {t('shell.workspace', 'Espace de travail')}
          </p>
        )}
      </div>

      {/* Une seule commande, une seule icône.
          L'en-tête portait un badge, un panneau de fond, une barre de
          recherche dépliée, un état de synchronisation, une cloche et un
          avatar. La recherche garde son raccourci (⌘K) et son entrée dans le
          rail ; les notifications aussi. Ici ne reste que la destination
          humaine : le profil. La pastille DÉMO n'est pas une commande : elle
          nomme l'état de l'espace et reste lisible sans icône. */}
      <div className="ms-auto flex items-center gap-2">
        <DemoModeBadge />
        <button
          type="button"
          onClick={() => navigate('/profile')}
          aria-label={t('shell.profile', 'Profil')}
          title={t('shell.profile', 'Profil')}
          className="flex h-10 w-10 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-tint hover:text-text-primary"
        >
          <DuoIcon icon={UserCircle} size={24} />
        </button>
      </div>
    </header>
  );
}

export default DesktopHeader;
