#!/usr/bin/env node
// Read-only handoff of existing runtime strings, including untranslated and target-only keys.
// This export is not an approval and never writes a release evidence file.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { createHash } = require('node:crypto');
const { expandedSource } = require('./review-contract.cjs');

function read(file) {
  const exports = {};
  const source = fs.readFileSync(file, 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  vm.runInNewContext(compiled.outputText, { exports }, { timeout: 2000 });
  return exports;
}

function digest(dictionary) {
  return createHash('sha256').update(JSON.stringify(Object.keys(dictionary).sort().map(key => [key, dictionary[key]]))).digest('hex');
}

function main() {
  const args = process.argv.slice(2);
  const options = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!['--locale', '--namespace', '--output'].includes(args[i]) || !args[i + 1] || options[args[i]]) {
      throw Error('Usage: node scripts/i18n/export-full-review.cjs --locale ar [--namespace shell] [--output file.json]');
    }
    options[args[i]] = args[i + 1];
  }
  const code = options['--locale'];
  const language = read('src/domains/i18n/config.ts').SUPPORTED_LANGUAGES.find(item => item.code === code);
  if (!language) throw Error('Choose a registered locale.');
  const init = fs.readFileSync('src/i18n/i18next-init.ts', 'utf8');
  const namespaceMatch = init.match(/const NAMESPACES = \[([\s\S]*?)\] as const/);
  if (!namespaceMatch) throw Error('Runtime namespaces not found.');
  const namespaces = [...namespaceMatch[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
  const namespace = options['--namespace'];
  if (namespace && !namespaces.includes(namespace)) throw Error('Unknown runtime namespace.');
  const flatten = read('src/i18n/flatten-resources.ts').flattenNamespaces;
  const baseline = flatten(read('src/i18n/locales/en.ts').en, namespaces);
  const target = flatten(read(`src/i18n/locales/${code}.ts`)[code === 'zh-Hant' ? 'zhHant' : code], namespaces);
  const source = expandedSource(baseline, code);
  const keys = [...new Set([...Object.keys(source), ...Object.keys(target)])].sort()
    .filter(key => !namespace || key.startsWith(namespace + '.'));
  const entries = keys.map(key => ({
    key,
    source: Object.hasOwn(source, key) ? source[key] : null,
    sourceKind: Object.hasOwn(baseline, key) ? 'direct' : Object.hasOwn(source, key) ? 'plural-other-reference' : 'target-only',
    translation: Object.hasOwn(target, key) ? target[key] : null,
    review: 'pending',
  }));
  const result = {
    locale: code, nativeName: language.name, direction: language.rtl ? 'rtl' : 'ltr',
    sourceLocale: 'en', namespace: namespace ?? null,
    sourceHash: digest(baseline), dictionaryHash: digest(target),
    instructions: 'Review all entries in context, including target-only keys and complete plural families. A plural-other reference is a guide, not an approved translation. null means absent, not an English fallback. This export is not an approval; the hashes cover the complete runtime dictionaries, even when a namespace filter is used.',
    count: entries.length, entries,
  };
  const json = JSON.stringify(result, null, 2) + '\n';
  if (options['--output']) {
    const output = options['--output'];
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, json, { flag: 'wx' });
    console.log(`${entries.length} strings exported for human review to ${output}; no approval recorded.`);
  } else process.stdout.write(json);
}

try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
