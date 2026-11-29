/** Match i18next's keySeparator:false with flat keys of arbitrary depth.
 * Only namespaces explicitly used by the application enter the resource bundle.
 */
export function flattenNamespaces(
  data: Record<string, unknown>,
  namespaces: readonly string[],
): Record<string, string> {
  const flat: Record<string, string> = {};
  function visit(value: unknown, prefix: string) {
    if (typeof value === 'string') {
      flat[prefix] = value;
      return;
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    for (const [key, child] of Object.entries(value))
      visit(child, `${prefix}.${key}`);
  }
  for (const namespace of namespaces) visit(data[namespace], namespace);
  // Reuse existing target-language navigation terms rather than silently
  // falling back to English for duplicate mobile-catalog labels.
  const navigationAliases: Record<string, string> = {
    '0': 'nav.home',
    '1': 'nav.explore',
    '2': 'nav.memorize',
    '3': 'nav.progress',
    '4': 'nav.review',
    '6': 'nav.history',
    '7': 'nav.collections',
    '8': 'nav.search',
    '10': 'nav.mastery',
    '11': 'nav.achievements',
    '12': 'nav.analytics',
    '13': 'nav.notifications',
    '14': 'nav.family',
    '15': 'family.members',
    '16': 'family.invite',
    '17': 'family.joinButton',
    '19': 'family.createFamily',
    '31': 'nav.settings',
  };
  if (namespaces.includes('settingsPolish')) {
    for (const [destination, source] of Object.entries(navigationAliases)) {
      const key = `settingsPolish.destination${destination}`;
      if (!(key in flat) && flat[source]) flat[key] = flat[source];
    }
  }
  // Exact duplicate concepts within the same UI context. Reuse only an
  // existing target-language value; never synthesize an English fallback.
  const contextualAliases: Record<string, string> = {
    'bible.continuousMode': 'bible.continuous',
    'bible.continuousReading': 'bible.continuous',
    'progress.masteredSingle': 'progress.mastered',
    'settings.darkOnly': 'settings.dark',
    'settings.backupScreen.title': 'settings.backup',
    'nav.bible': 'nav.explore',
  };
  for (const [destination, source] of Object.entries(contextualAliases)) {
    if (!(destination in flat) && flat[source])
      flat[destination] = flat[source];
  }
  return flat;
}
