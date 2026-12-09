#!/usr/bin/env node
/**
 * File de relecture du récit d'accueil.
 *
 * `welcomeStory` est le seul contenu narratif livré en fr et en. Il n'est pas
 * enregistré dans i18next (`structural-completion` exigerait 81 phrases dans
 * les 43 autres langues), et le composant le lit via `welcome-copy.ts` avec
 * l'anglais en repli. Ce script prépare le travail des traducteurs : une file
 * par langue, textes anglais en source, traductions vides, aucune écriture
 * dans les dictionnaires.
 *
 * Usage:
 *   node scripts/i18n/export-welcome-story.cjs                 # les 43 langues
 *   node scripts/i18n/export-welcome-story.cjs --locale ar     # une seule
 *   node scripts/i18n/export-welcome-story.cjs --locale ar --output /tmp/queue.json
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const ROOT = path.resolve(__dirname, '../..');
const DEFAULT_DIR = path.join(ROOT, 'docs/i18n/welcome-story');
const GOLD = new Set(['fr', 'en']);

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

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (!['--locale', '--output'].includes(flag) || !value) {
      throw new Error(
        'Usage: node scripts/i18n/export-welcome-story.cjs [--locale ar] [--output file.json]',
      );
    }
    options[flag.slice(2)] = value;
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const { SUPPORTED_LANGUAGES } = moduleExports(
    path.join(ROOT, 'src/domains/i18n/config.ts'),
  );
  const english = moduleExports(
    path.join(ROOT, 'src/i18n/locales/en.ts'),
  ).en.welcomeStory;
  const source = flatten(english);
  const keys = Object.keys(source);
  if (!keys.length) throw new Error('Aucune clé welcomeStory dans en.ts.');

  const targets = SUPPORTED_LANGUAGES.filter(
    (language) =>
      !GOLD.has(language.code) &&
      (!options.locale || language.code === options.locale),
  );
  if (!targets.length) throw new Error('Langue cible inconnue ou dorée.');

  let written = 0;
  let skipped = 0;
  for (const language of targets) {
    const bundle = {
      locale: language.code,
      nativeName: language.name,
      direction: language.rtl ? 'rtl' : 'ltr',
      sourceLocale: 'en',
      namespace: 'welcomeStory',
      instructions:
        'Traduisez le sens et l’action, pas les mots. Le récit est lu à voix haute dans une séquence animée : gardez des phrases courtes, sans jargon. Une traduction vide reste en attente ; ne recopiez jamais l’anglais. La relecture native et le contrôle en contexte sont requis avant approbation. Ce fichier ne modifie aucune ressource de l’application.',
      count: keys.length,
      entries: keys.map((key) => ({
        key,
        source: source[key],
        translation: '',
        placeholders: [
          ...new Set(
            [...String(source[key]).matchAll(/{{\s*([^},\s]+)[^}]*}}/g)].map(
              (match) => match[1],
            ),
          ),
        ],
        review: 'untranslated',
      })),
    };
    const target =
      options.output ??
      path.join(DEFAULT_DIR, `queue-${language.code}.json`);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    try {
      // `wx` : une file existante peut contenir le travail d'un traducteur.
      fs.writeFileSync(target, `${JSON.stringify(bundle, null, 2)}\n`, {
        flag: 'wx',
      });
      written += 1;
      console.log(`${language.code}: ${keys.length} chaînes → ${target}`);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      skipped += 1;
      console.log(`${language.code}: file existante conservée (${target})`);
    }
  }
  console.log(
    `\n${written} file(s) écrite(s), ${skipped} conservée(s). Aucun dictionnaire modifié.`,
  );
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
