import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  CalendarClockIcon as CalendarClock,
  CompassIcon as Compass,
  LibraryIcon as Library,
  GitCompareArrowsIcon as GitCompareArrows,
  BrainCircuitIcon as BrainCircuit,
  GemIcon as Gem,
  MessageCircleHeartIcon as MessageCircleHeart,
  Search01Icon as Search,
} from '@/components/ui/solar-icons';

interface QuickAction {
  icon: typeof BrainCircuit;
  key: string;
  path: string;
}

const ACTIONS: QuickAction[] = [
  { icon: Gem, key: 'dock.memorize', path: '/memorization/session' },
  { icon: CalendarClock, key: 'dock.review', path: '/review/queue' },
  { icon: Compass, key: 'dock.explore', path: '/bible/explorer' },
  {
    icon: Library,
    key: 'dock.versions',
    path: '/settings/available-translations',
  },
  {
    icon: GitCompareArrows,
    key: 'dock.compare',
    path: '/comparison/translation',
  },
  { icon: BrainCircuit, key: 'dock.semantic', path: '/semantic' },
  { icon: MessageCircleHeart, key: 'dock.family', path: '/family/home' },
  { icon: Search, key: 'dock.search', path: '/search' },
];

const DOCK_LABELS: Record<string, string> = {
  memorize: 'Mémoriser',
  review: 'Réviser',
  explore: 'Explorer',
  versions: 'Versions',
  compare: 'Comparer',
  semantic: 'Sémantique',
  family: 'Famille',
  search: 'Recherche',
};

/**
 * Bottom dock: a slim white home-indicator bar centred at the very bottom
 * of the screen (below the tab bar) that pulls up a bottom sheet with
 * quick-access features. The handle is an absolute overlay; the sheet is a
 * fixed overlay.
 */
export function QuickDock() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const go = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {/* Home indicator — centred at the very bottom, below the tab bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex justify-center pb-[max(8px,env(safe-area-inset-bottom))]">
        {/* Poignée de l'indicateur d'accueil : 5 px de haut, mais une cible
            réelle de 32 px — on ne demande pas de viser 5 px au pouce. */}
        <DialogTrigger asChild>
          <button
            onClick={() => setOpen(true)}
            aria-label={t('dock.open', 'Ouvrir les raccourcis')}
            className="touch-target pointer-events-auto flex h-12 w-32 items-center justify-center"
          >
            <span className="h-[5px] w-32 rounded-full bg-surface shadow-md transition-transform" />
          </button>
        </DialogTrigger>
      </div>

      <DialogContent aria-describedby={undefined}>
        <DialogTitle className="mb-5">
          {t('dock.title', 'Accès rapide')}
        </DialogTitle>
        {/* Feature grid */}
        <div className="grid grid-cols-4 gap-3 px-5 pb-6">
          {ACTIONS.map((a) => {
            const Icon = a.icon;
            return (
              <button
                key={a.key}
                onClick={() => go(a.path)}
                className="flex min-h-20 flex-col items-center rounded-2xl bg-surface-tint/60 p-3 text-center transition-colors hover:bg-surface-tint active:scale-[0.97]"
              >
                <span className="icon-chip mb-2 flex h-11 w-11 items-center justify-center rounded-full">
                  <DuoIcon icon={Icon} size={20} />
                </span>
                <span className="text-2xs font-semibold text-text-primary">
                  {t(a.key, DOCK_LABELS[a.key.split('.').pop() ?? ''])}
                </span>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default QuickDock;
