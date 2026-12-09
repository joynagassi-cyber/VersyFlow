#!/usr/bin/env node
/**
 * Importe des files de relecture du récit d'accueil (voir
 * `export-welcome-story.cjs`).
 *
 * Contrôles avant toute écriture :
 *   - langue connue, jamais fr/en ;
 *   - clés exactement celles de l'anglais (ni manquante, ni inconnue) ;
 *   - traduction non vide, variables `{{…}}` conservées ;
 *   - `review: "approved"` avec un relecteur nommé ;
 *   - copie de l'anglais refusée sauf `identicalSourceApproved: true` ;
 *   - dictionnaire déjà pourvu en `welcomeStory` : refus, une traduction
 *     existante se corrige par une modification de code relue.
 *
 * Simulation par défaut. `--write` écrit le dictionnaire (remplacement
 * atomique). Le script ne touche pas à i18next : l'enregistrement du namespace
 * reste une décision de code, prise quand les 43 langues sont complètes.
 *
 * Usage:
 *   node scripts/i18n/apply-welcome-story.cjs queue-ar.json [autre.json …]
 *   node scripts/i18n/apply-welcome-story.cjs --write queue-ar.json
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '../..');
const GOLD = new Set(['fr', 'en']);
const EXPORT_ALIASES = { 'zh-Hant': 'zhHant' };

function moduleExports(file) {
  const exports = {};
  const { outputText } = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  vm.runInNewContext(outputText, { exports }, { timeout: 2000 });
  return exports;
}

function flatten(value, prefix = '', out = {}) {
  for (const [key, child] of Object.entries(value ?? {})) {
    const next = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === 'object') flatten(child, next, out);
    else out[next] = child;
  }
  return out;
}

function placeholders(text) {
  return [
    ...new Set(
      [...String(text).matchAll(/{{\s*([^},\s]+)[^}]*}}/g)].map(
        (match) => match[1],
      ),
    ),
  ].sort();
}

function validate(bundle, source) {
  const problems = [];
  if (!bundle || typeof bundle !== 'object') return ['file illisible'];
  if (GOLD.has(bundle.locale) || !bundle.locale)
    problems.push(`langue refusée : ${bundle.locale}`);
  const entries = Array.isArray(bundle.entries) ? bundle.entries : [];
  const seen = new Set();
  for (const entry of entries) {
    if (!entry || typeof entry.key !== 'string') {
      problems.push('entrée sans clé');
      continue;
    }
    if (seen.has(entry.key)) problems.push(`clé dupliquée : ${entry.key}`);
    seen.add(entry.key);
    if (!(entry.key in source)) {
      problems.push(`clé inconnue : ${entry.key}`);
      continue;
    }
    const translation = typeof entry.translation === 'string'
      ? entry.translation.trim()
      : '';
    if (!translation) problems.push(`traduction vide : ${entry.key}`);
    if (entry.review !== 'approved')
      problems.push(`non approuvée : ${entry.key}`);
    if (typeof entry.reviewer !== 'string' || !entry.reviewer.trim())
      problems.push(`relecteur manquant : ${entry.key}`);
    if (
      translation &&
      translation === source[entry.key] &&
      entry.identicalSourceApproved !== true
    ) {
      problems.push(`copie de l'anglais non justifiée : ${entry.key}`);
    }
    const expected = placeholders(source[entry.key]);
    const got = placeholders(translation);
    if (expected.join('|') !== got.join('|'))
      problems.push(`variables modifiées : ${entry.key}`);
  }
  for (const key of Object.keys(source))
    if (!seen.has(key)) problems.push(`clé manquante : ${key}`);
  return problems;
}

/** `demo.verse3` → { demo: { verse3: '…' } } */
function nest(entries) {
  const tree = {};
  for (const entry of entries) {
    const steps = entry.key.split('.');
    let node = tree;
    for (const step of steps.slice(0, -1)) node = node[step] ??= {};
    node[steps.at(-1)] = entry.translation.trim();
  }
  return tree;
}

function serialize(tree, indent = '  ') {
  const inner = `${indent}  `;
  const lines = Object.entries(tree).map(([key, value]) =>
    value && typeof value === 'object'
      ? `${inner}${key}: {\n${serialize(value, inner)}\n${inner}},`
      : `${inner}${key}: ${JSON.stringify(value)},`,
  );
  return lines.join('\n');
}

function main() {
  const argv = process.argv.slice(2);
  const write = argv.includes('--write');
  const files = argv.filter((arg) => arg !== '--write');
  if (!files.length) throw new Error('Aucune file fournie.');

  const { SUPPORTED_LANGUAGES } = moduleExports(
    path.join(ROOT, 'src/domains/i18n/config.ts'),
  );
  const source = flatten(
    moduleExports(path.join(ROOT, 'src/i18n/locales/en.ts')).en.welcomeStory,
  );

  let applied = 0;
  let complete = 0;
  const pending = [];
  for (const file of files) {
    const bundle = JSON.parse(fs.readFileSync(file, 'utf8'));
    const problems = validate(bundle, source);
    if (problems.length) {
      console.error(`✗ ${file}`);
      for (const problem of problems.slice(0, 8))
        console.error(`    ${problem}`);
      if (problems.length > 8) console.error(`    … ${problems.length - 8} autres`);
      process.exitCode = 1;
      continue;
    }
    const code = bundle.locale;
    const localePath = path.join(ROOT, 'src/i18n/locales', `${code}.ts`);
    let content = fs.readFileSync(localePath, 'utf8');
    if (/^\s{0,4}welcomeStory:\s*\{/m.test(content)) {
      console.error(`✗ ${code}: le dictionnaire contient déjà welcomeStory`);
      process.exitCode = 1;
      continue;
    }
    const insertion = `  welcomeStory: {\n${serialize(nest(bundle.entries))}\n  },\n`;
    const end = content.lastIndexOf('} as const;');
    if (end < 0) {
      console.error(`✗ ${code}: fin de fichier inattendue`);
      process.exitCode = 1;
      continue;
    }
    content = content.slice(0, end) + insertion + content.slice(end);
    if (write) {
      const temporary = `${localePath}.tmp`;
      fs.writeFileSync(temporary, content);
      fs.renameSync(temporary, localePath);
    }
    applied += 1;
    console.log(
      `${write ? '✓' : '·'} ${code}: ${bundle.entries.length} chaînes relues`,
    );

    const dictionary = moduleExports(localePath)[
      EXPORT_ALIASES[code] ?? code
    ];
    const coverage = flatten(dictionary?.welcomeStory ?? {});
    if (Object.keys(source).every((key) => key in coverage)) complete += 1;
    else pending.push(code);
  }

  const targets = SUPPORTED_LANGUAGES.filter(
    (language) => !GOLD.has(language.code),
  ).length;
  console.log(
    `\n${applied} file(s) traitée(s)${write ? ' et écrite(s)' : ' (simulation)'}.`,
  );
  if (complete === targets)
    console.log(
      `Les ${targets} langues cibles portent maintenant le récit : l'étape suivante est d'enregistrer « welcomeStory » dans NAMESPACES et de retirer welcome-copy.ts.`,
    );
  else
    console.log(
      `${complete}/${targets} langues complètes. Le namespace reste non enregistré, le repli anglais continue de s'appliquer.`,
    );
  if (pending.length) console.log(`En attente : ${pending.join(', ')}`);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
