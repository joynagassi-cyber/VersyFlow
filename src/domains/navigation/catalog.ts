/** Public navigation destinations, independent from desktop visibility.
 * Parameterised/detail/workflow routes are indexed with their valid entry point,
 * never exposed as broken bare links or duplicated aliases. */
export interface NavigationPage {
  path: string;
  labelKey: string;
  label: string;
  group: string;
}
export const NAVIGATION_PAGES: NavigationPage[] = [
  {
    path: '/settings/navigation',
    labelKey: 'settingsPolish.customizeNav',
    label: 'Organiser mes raccourcis',
    group: 'settings',
  },
  {
    path: '/tabs/home',
    labelKey: 'settingsPolish.destination0',
    label: 'Accueil',
    group: 'home',
  },
  {
    path: '/tabs/explore',
    labelKey: 'settingsPolish.destination1',
    label: 'Bible',
    group: 'bible',
  },
  {
    path: '/tabs/memorization',
    labelKey: 'settingsPolish.destination2',
    label: 'Mémoire',
    group: 'memory',
  },
  {
    path: '/tabs/progress',
    labelKey: 'settingsPolish.destination3',
    label: 'Progression',
    group: 'progress',
  },
  {
    path: '/review/queue',
    labelKey: 'settingsPolish.destination4',
    label: 'Révisions',
    group: 'memory',
  },
  {
    path: '/review/calendar',
    labelKey: 'settingsPolish.destination5',
    label: 'Calendrier',
    group: 'progress',
  },
  {
    path: '/review/history',
    labelKey: 'settingsPolish.destination6',
    label: 'Historique',
    group: 'progress',
  },
  {
    path: '/collections',
    labelKey: 'settingsPolish.destination7',
    label: 'Collections',
    group: 'library',
  },
  {
    path: '/search',
    labelKey: 'settingsPolish.destination8',
    label: 'Recherche',
    group: 'library',
  },
  {
    path: '/notes',
    labelKey: 'settingsPolish.destination9',
    label: 'Notes',
    group: 'library',
  },
  {
    path: '/mastery',
    labelKey: 'settingsPolish.destination10',
    label: 'Maîtrise',
    group: 'progress',
  },
  {
    path: '/achievements',
    labelKey: 'settingsPolish.destination11',
    label: 'Accomplissements',
    group: 'progress',
  },
  {
    path: '/analytics/dashboard',
    labelKey: 'settingsPolish.destination12',
    label: 'Analyses',
    group: 'progress',
  },
  {
    path: '/notifications',
    labelKey: 'settingsPolish.destination13',
    label: 'Notifications',
    group: 'progress',
  },
  {
    path: '/family/home',
    labelKey: 'settingsPolish.destination14',
    label: 'Famille',
    group: 'family',
  },
  {
    path: '/family/members',
    labelKey: 'settingsPolish.destination15',
    label: 'Membres',
    group: 'family',
  },
  {
    path: '/family/invite',
    labelKey: 'settingsPolish.destination16',
    label: 'Inviter',
    group: 'family',
  },
  {
    path: '/family/join',
    labelKey: 'settingsPolish.destination17',
    label: 'Rejoindre une famille',
    group: 'family',
  },
  {
    path: '/family/presentation',
    labelKey: 'settingsPolish.destination18',
    label: 'Découvrir la famille',
    group: 'family',
  },
  {
    path: '/family/create',
    labelKey: 'settingsPolish.destination19',
    label: 'Créer une famille',
    group: 'family',
  },
  {
    path: '/family/profile',
    labelKey: 'settingsPolish.destination20',
    label: 'Profil familial',
    group: 'family',
  },
  {
    path: '/family/leaderboard',
    labelKey: 'settingsPolish.destination21',
    label: 'Classement familial',
    group: 'family',
  },
  {
    path: '/family/points',
    labelKey: 'settingsPolish.destination22',
    label: 'Points de famille',
    group: 'family',
  },
  {
    path: '/family/challenges',
    labelKey: 'settingsPolish.destination23',
    label: 'Défis',
    group: 'family',
  },
  {
    path: '/family/challenges/new',
    labelKey: 'settingsPolish.destination24',
    label: 'Créer un défi',
    group: 'family',
  },
  {
    path: '/family/settings',
    labelKey: 'settingsPolish.destination25',
    label: 'Réglages famille',
    group: 'family',
  },
  {
    path: '/family/activity',
    labelKey: 'settingsPolish.destination26',
    label: 'Activité familiale',
    group: 'family',
  },
  {
    path: '/family/sync',
    labelKey: 'settingsPolish.destination27',
    label: 'Synchronisation famille',
    group: 'family',
  },
  {
    path: '/profile',
    labelKey: 'settingsPolish.destination28',
    label: 'Profil',
    group: 'profile',
  },
  {
    path: '/profile/create',
    labelKey: 'settingsPolish.destination29',
    label: 'Créer un profil',
    group: 'profile',
  },
  {
    path: '/profile/select',
    labelKey: 'settingsPolish.destination30',
    label: 'Choisir un profil',
    group: 'profile',
  },
  {
    path: '/tabs/settings',
    labelKey: 'settingsPolish.destination31',
    label: 'Réglages',
    group: 'settings',
  },
  {
    path: '/settings',
    labelKey: 'settingsPolish.destination32',
    label: 'Tous les réglages',
    group: 'settings',
  },
  {
    path: '/settings/appearance',
    labelKey: 'settingsPolish.destination33',
    label: 'Apparence',
    group: 'settings',
  },
  {
    path: '/settings/languages',
    labelKey: 'settingsPolish.destination34',
    label: 'Langues',
    group: 'settings',
  },
  {
    path: '/settings/backup',
    labelKey: 'settingsPolish.destination35',
    label: 'Sauvegarde',
    group: 'settings',
  },
  {
    path: '/settings/about',
    labelKey: 'settingsPolish.destination36',
    label: 'À propos',
    group: 'settings',
  },
  {
    path: '/settings/privacy',
    labelKey: 'settingsPolish.destination37',
    label: 'Confidentialité',
    group: 'settings',
  },
  {
    path: '/settings/session',
    labelKey: 'settingsPolish.destination38',
    label: 'Réglages de session',
    group: 'settings',
  },
  {
    path: '/settings/reminders',
    labelKey: 'settingsPolish.destination39',
    label: 'Rappels',
    group: 'settings',
  },
  {
    path: '/settings/available-translations',
    labelKey: 'settingsPolish.destination40',
    label: 'Versions bibliques',
    group: 'bible',
  },
  {
    path: '/settings/theme-picker',
    labelKey: 'settingsPolish.destination41',
    label: 'Catalogue de thèmes',
    group: 'settings',
  },
  {
    path: '/settings/data',
    labelKey: 'settingsPolish.destination42',
    label: 'Données',
    group: 'settings',
  },
  {
    path: '/semantic',
    labelKey: 'settingsPolish.destination43',
    label: 'Mémoire sémantique',
    group: 'library',
  },
  {
    path: '/semantic/tags',
    labelKey: 'settingsPolish.destination44',
    label: 'Étiquettes',
    group: 'library',
  },
  {
    path: '/semantic/tags/new',
    labelKey: 'settingsPolish.destination45',
    label: 'Créer une étiquette',
    group: 'library',
  },
  {
    path: '/semantic/tree',
    labelKey: 'settingsPolish.destination46',
    label: 'Arbre sémantique',
    group: 'library',
  },
  {
    path: '/semantic/suggestions',
    labelKey: 'settingsPolish.destination47',
    label: 'Suggestions',
    group: 'library',
  },
  {
    path: '/semantic/review',
    labelKey: 'settingsPolish.destination48',
    label: 'Révision sémantique',
    group: 'memory',
  },
  {
    path: '/semantic/data',
    labelKey: 'settingsPolish.destination49',
    label: 'Données sémantiques',
    group: 'settings',
  },
  {
    path: '/memorization/start',
    labelKey: 'settingsPolish.destination50',
    label: 'Choisir un mode',
    group: 'memory',
  },
  {
    path: '/memorization/session',
    labelKey: 'settingsPolish.destination51',
    label: 'Nouvelle mémorisation',
    group: 'memory',
  },
  {
    path: '/memory/flashcard',
    labelKey: 'settingsPolish.destination52',
    label: 'Cartes mémoire',
    group: 'memory',
  },
  {
    path: '/memory/recall-writing',
    labelKey: 'settingsPolish.destination53',
    label: 'Rappel écrit',
    group: 'memory',
  },
  {
    path: '/comparison/translation',
    labelKey: 'settingsPolish.destination54',
    label: 'Comparer les traductions',
    group: 'bible',
  },
];
export const CONTEXTUAL_PAGES = [
  { path: '/bible/explorer', entry: '/tabs/explore' },
  { path: '/bible/explorer/:bookId', entry: '/tabs/explore' },
  { path: '/bible/explorer/:bookId/:chapter', entry: '/tabs/explore' },
  { path: '/memorization/flashcard', entry: '/tabs/memorization' },
  { path: '/memorization/confirm', entry: '/tabs/memorization' },
  { path: '/memorization/workspace', entry: '/tabs/memorization' },
  { path: '/review/session', entry: '/review/queue' },
  { path: '/review/summary', entry: '/review/history' },
  { path: '/family/member/:accountId', entry: '/family/members' },
  { path: '/family/challenges/:challengeId', entry: '/family/challenges' },
  {
    path: '/family/challenges/:challengeId/results',
    entry: '/family/challenges',
  },
  { path: '/family/session/prepare', entry: '/family/home' },
  { path: '/family/session/live', entry: '/family/home' },
  { path: '/family/session/summary', entry: '/family/home' },
  { path: '/comparison/result', entry: '/comparison/translation' },
  { path: '/semantic/concept', entry: '/semantic' },
  { path: '/semantic/verse', entry: '/semantic' },
  { path: '/semantic/community', entry: '/semantic' },
  { path: '/semantic/node', entry: '/semantic/tree' },
  { path: '/semantic/attach', entry: '/semantic' },
];
export const FIXED_MOBILE_PATHS = ['/tabs/home', '/tabs/explore'];
export const DEFAULT_MOBILE_PATHS = [
  ...FIXED_MOBILE_PATHS,
  '/tabs/memorization',
  '/tabs/progress',
  '/review/queue',
];
export function normalizeMobilePaths(paths: readonly string[]): string[] {
  const known = new Set(NAVIGATION_PAGES.map((page) => page.path));
  return [
    ...FIXED_MOBILE_PATHS,
    ...new Set(
      paths.filter(
        (path) => known.has(path) && !FIXED_MOBILE_PATHS.includes(path),
      ),
    ),
  ];
}
export function moveMobilePath(
  paths: readonly string[],
  path: string,
  before: string,
): string[] {
  const normalized = normalizeMobilePaths(paths);
  if (
    FIXED_MOBILE_PATHS.includes(path) ||
    FIXED_MOBILE_PATHS.includes(before) ||
    !normalized.includes(path) ||
    (before !== '__end__' && !normalized.includes(before))
  )
    return normalized;
  const moved = normalized.filter((item) => item !== path);
  if (before === '__end__') moved.push(path);
  else moved.splice(moved.indexOf(before), 0, path);
  return moved;
}
