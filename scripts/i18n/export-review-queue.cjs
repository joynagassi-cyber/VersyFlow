#!/usr/bin/env node
// Read-only translator handoff. Never copy English into a target dictionary.
const fs = require('node:fs');
const { expandedSource } = require('./review-contract.cjs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
function moduleExports(file) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    { exports },
    { timeout: 2000 },
  );
  return exports;
}
function main() {
  const args = process.argv.slice(2),
    options = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!['--locale', '--namespace', '--output'].includes(args[i]) || !args[i + 1])
      throw Error(
        'Usage: node scripts/i18n/export-review-queue.cjs --locale ar [--namespace shell] [--output file.json]',
      );
    options[args[i].slice(2)] = args[i + 1];
  }
  const config = moduleExports('src/domains/i18n/config.ts');
  const language = config.SUPPORTED_LANGUAGES.find((item) => item.code === options.locale);
  if (!language || options.locale === 'en')
    throw Error('Choose a registered target locale other than en.');
  const init = fs.readFileSync('src/i18n/i18next-init.ts', 'utf8');
  const namespaces = [
    ...init.match(/const NAMESPACES = \[([\s\S]*?)\] as const/)[1].matchAll(/'([^']+)'/g),
  ].map((match) => match[1]);
  if (options.namespace && !namespaces.includes(options.namespace))
    throw Error('Unknown runtime namespace.');
  const flatten = moduleExports('src/i18n/flatten-resources.ts').flattenNamespaces;
  const source = expandedSource(
    flatten(moduleExports('src/i18n/locales/en.ts').en, namespaces),
    options.locale,
  );
  const code = options.locale;
  const target = flatten(
    moduleExports(`src/i18n/locales/${code}.ts`)[code === 'zh-Hant' ? 'zhHant' : code],
    namespaces,
  );
  const entries = Object.entries(source)
    .filter(
      ([key]) =>
        !(key in target) && (!options.namespace || key.startsWith(options.namespace + '.')),
    )
    .map(([key, value]) => ({
      key,
      source: value,
      translation: '',
      placeholders: [
        ...new Set([...value.matchAll(/{{\s*([^},\s]+)[^}]*}}/g)].map((match) => match[1])),
      ],
      review: 'untranslated',
    }));
  const result = {
    locale: code,
    nativeName: language.name,
    direction: language.rtl ? 'rtl' : 'ltr',
    sourceLocale: 'en',
    namespace: options.namespace ?? null,
    instructions:
      'Translate meaning and action, preserve {{placeholders}}, review plural families together. An empty translation is pending, never a completed English fallback. Native linguistic review and in-context QA are required before approval. This export does not modify app resources.',
    count: entries.length,
    entries,
  };
  const json = JSON.stringify(result, null, 2) + '\n';
  if (options.output) {
    fs.mkdirSync(path.dirname(options.output), { recursive: true });
    fs.writeFileSync(options.output, json, { flag: 'wx' }); // Never destroy a translator’s work.
    console.log(`${entries.length} pending strings exported to ${options.output}`);
  } else process.stdout.write(json);
}
try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
