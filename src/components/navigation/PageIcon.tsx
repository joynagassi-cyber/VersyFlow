import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  Home01Icon,
  Clock01Icon,
  CalendarClockIcon,
  HistoryIcon,
  Search01Icon,
  NoteIcon,
  TrophyIcon,
  Notification01Icon,
  GitCompareIcon,
  Analytics01Icon,
  SparklesIcon,
  BookOpen01Icon,
  BrainCircuitIcon,
  ChartBarLineIcon,
  Layers01Icon,
  SlidersHorizontalIcon,
  UserGroupIcon,
  UserCircleIcon,
} from '@/components/ui/solar-icons';
const ICONS = {
  home: Home01Icon,
  bible: BookOpen01Icon,
  memory: BrainCircuitIcon,
  progress: ChartBarLineIcon,
  library: Layers01Icon,
  settings: SlidersHorizontalIcon,
  family: UserGroupIcon,
  profile: UserCircleIcon,
};
const ROUTE_ICONS: Record<string, typeof Home01Icon> = {
  '/review/queue': Clock01Icon,
  '/review/calendar': CalendarClockIcon,
  '/review/history': HistoryIcon,
  '/search': Search01Icon,
  '/notes': NoteIcon,
  '/achievements': TrophyIcon,
  '/notifications': Notification01Icon,
  '/comparison/translation': GitCompareIcon,
  '/analytics/dashboard': Analytics01Icon,
  '/semantic': SparklesIcon,
};
export function PageIcon({
  group,
  path = '',
  size = 24,
}: {
  group: string;
  path?: string;
  size?: number;
}) {
  return (
    <DuoIcon
      icon={
        ROUTE_ICONS[path] ?? ICONS[group as keyof typeof ICONS] ?? Layers01Icon
      }
      size={size}
    />
  );
}
