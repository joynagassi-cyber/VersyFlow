import fs from 'node:fs';
import path from 'node:path';
import { fr } from '../../src/i18n/locales/fr';
import { referencedLocaleKeys } from '../../tests/unit/i18n/key-references';
const declared = new Set<string>();
function flatten(value: Record<string, unknown>, prefix = '') {
  for (const [name, child] of Object.entries(value)) {
    const key = prefix ? `${prefix}.${name}` : name;
    if (child && typeof child === 'object') flatten(child as Record<string, unknown>, key);
    else declared.add(key);
  }
}
flatten(fr);
const references = new Set<string>();
function walk(directory: string) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (!['node_modules', 'dist', '__dev'].includes(entry.name) && file !== 'src/i18n/locales')
        walk(file);
    } else if (/\.[tj]sx?$/.test(file)) {
      for (const key of referencedLocaleKeys(fs.readFileSync(file, 'utf8'), declared))
        references.add(key);
    }
  }
}
walk('src');
walk('app');
const result = {
  scope:
    'Static candidate references, not exhaustive runtime usage. Dictionaries excluded. Translation-call templates counted as potential references only. Unreferenced candidates must be reviewed, never deleted automatically.',
  declared: declared.size,
  potentialReferences: references.size,
  ratio: declared.size / references.size,
  budgetRatio: 1.25,
  unreferencedCandidates: [...declared].filter((key) => !references.has(key)).sort(),
};
fs.writeFileSync(
  'docs/design/validation/test-contracts/key-references.json',
  JSON.stringify(result, null, 2),
);
console.log(
  JSON.stringify({
    declared: result.declared,
    references: result.potentialReferences,
    ratio: result.ratio,
  }),
);
if (result.ratio >= result.budgetRatio) process.exitCode = 1;
