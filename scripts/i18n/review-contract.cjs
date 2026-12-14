// Cardinal plural families can have more target forms than English.
const categories = (locale) =>
  new Intl.PluralRules(locale === 'tw' ? 'ak' : locale).resolvedOptions().pluralCategories;
function expandedSource(baseline, locale) {
  const expanded = { ...baseline };
  for (const [key, value] of Object.entries(baseline)) {
    if (!key.endsWith('_other')) continue;
    const base = key.slice(0, -6);
    for (const category of categories(locale)) expanded[`${base}_${category}`] ??= value;
  }
  return expanded;
}
function assertCompletePlurals(keys, current, locale) {
  const available = new Set([...Object.keys(current), ...keys]);
  for (const key of keys) {
    const match = key.match(/^(.*)_(zero|one|two|few|many|other)$/);
    if (!match) continue;
    for (const category of categories(locale)) {
      if (!available.has(`${match[1]}_${category}`))
        throw Error(`Incomplete plural family: ${match[1]}_${category}`);
    }
  }
}
module.exports = { expandedSource, assertCompletePlurals };
