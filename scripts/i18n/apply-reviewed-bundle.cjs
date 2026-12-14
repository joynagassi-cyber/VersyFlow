#!/usr/bin/env node
// Validated, atomic import. Default is dry-run; explicit --write changes one locale.
const { expandedSource, assertCompletePlurals } = require('./review-contract.cjs');
const fs = require('node:fs'),
  vm = require('node:vm'),
  ts = require('typescript');
function read(file) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    { exports },
    { timeout: 2000 },
  );
  return exports;
}
function placeholders(text) {
  return [...new Set([...text.matchAll(/{{\s*([^},\s]+)[^}]*}}/g)].map((x) => x[1]))]
    .sort()
    .join('|');
}
function main() {
  const args = process.argv.slice(2);
  if (!args[0] || args.slice(1).some((arg) => arg !== '--write') || args.length > 2)
    throw Error('Usage: node scripts/i18n/apply-reviewed-bundle.cjs bundle.json [--write]');
  const bundle = JSON.parse(fs.readFileSync(args[0], 'utf8'));
  const config = read('src/domains/i18n/config.ts');
  if (
    !config.SUPPORTED_LANGUAGES.some((x) => x.code === bundle.locale) ||
    ['fr', 'en'].includes(bundle.locale)
  )
    throw Error('Choose a registered target locale other than fr/en.');
  if (bundle.sourceLocale !== 'en' || !Array.isArray(bundle.entries) || !bundle.entries.length)
    throw Error('Expected non-empty English-source review bundle.');
  const namespaceMatch = fs
    .readFileSync('src/i18n/i18next-init.ts', 'utf8')
    .match(/const NAMESPACES = \[([\s\S]*?)\] as const/);
  const namespaces = [...namespaceMatch[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  const flatten = read('src/i18n/flatten-resources.ts').flattenNamespaces;
  const baseline = expandedSource(
    flatten(read('src/i18n/locales/en.ts').en, namespaces),
    bundle.locale,
  );
  const file = `src/i18n/locales/${bundle.locale}.ts`;
  const original = fs.readFileSync(file, 'utf8');
  const name = bundle.locale === 'zh-Hant' ? 'zhHant' : bundle.locale;
  const target = read(file)[name];
  const current = flatten(target, namespaces);
  const seen = new Set();
  for (const entry of bundle.entries) {
    if (typeof entry.key !== 'string' || !Object.hasOwn(baseline, entry.key) || seen.has(entry.key))
      throw Error('Unknown or duplicate key: ' + entry.key);
    seen.add(entry.key);
    if (Object.hasOwn(current, entry.key))
      throw Error('Refusing to overwrite existing translation: ' + entry.key);
    if (entry.source !== baseline[entry.key]) throw Error('Source changed: ' + entry.key);
    if (typeof entry.translation !== 'string' || !entry.translation.trim())
      throw Error('Empty translation: ' + entry.key);
    if (entry.translation.trim() === entry.source.trim() && entry.identicalSourceApproved !== true)
      throw Error('Source copy needs explicit approval: ' + entry.key);
    if (placeholders(entry.translation) !== placeholders(entry.source))
      throw Error('Placeholder mismatch: ' + entry.key);
    if (entry.review !== 'approved' || typeof entry.reviewer !== 'string' || !entry.reviewer.trim())
      throw Error('Named approval required: ' + entry.key);
    const [namespace, ...parts] = entry.key.split('.');
    // Runtime uses flat dotted keys, so preserve the original object without reformatting it.
    // Imports are inserted into a single additive namespace block below.
    if (
      parts.some((part) => ['__proto__', 'prototype', 'constructor'].includes(part)) ||
      !namespaces.includes(namespace)
    )
      throw Error('Unsafe key');
  }
  assertCompletePlurals([...seen], current, bundle.locale);
  const additions = {};
  for (const entry of bundle.entries) {
    const [namespace, ...parts] = entry.key.split('.');
    (additions[namespace] ??= {})[parts.join('.')] = entry.translation;
  }
  // AST positions avoid text/regex corruption when a namespace has quoted keys.
  const ast = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true);
  const declaration = ast.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => [...statement.declarationList.declarations])
    .find((item) => item.name.getText(ast) === name);
  let object = declaration?.initializer;
  while (
    object &&
    (ts.isAsExpression(object) ||
      ts.isSatisfiesExpression(object) ||
      ts.isParenthesizedExpression(object))
  )
    object = object.expression;
  if (!object || !ts.isObjectLiteralExpression(object))
    throw Error('Expected locale object literal.');
  const edits = [];
  for (const [namespace, entries] of Object.entries(additions)) {
    const property = object.properties.find(
      (prop) => prop.name?.getText(ast).replace(/^['"]|['"]$/g, '') === namespace,
    );
    const text = Object.entries(entries)
      .map(([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)},`)
      .join('\n');
    if (property) {
      if (!ts.isPropertyAssignment(property) || !ts.isObjectLiteralExpression(property.initializer))
        throw Error('Namespace is not an object.');
      edits.push({ at: property.initializer.getStart(ast) + 1, text: '\n' + text + '\n' });
    } else
      edits.push({
        at: object.getStart(ast) + 1,
        text: `\n${JSON.stringify(namespace)}: {\n${text}\n},\n`,
      });
  }
  let result = original;
  for (const edit of edits.sort((a, b) => b.at - a.at))
    result = result.slice(0, edit.at) + edit.text + result.slice(edit.at);
  const diagnostics = ts.transpileModule(result, {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).diagnostics;
  if (diagnostics?.some((d) => d.category === ts.DiagnosticCategory.Error))
    throw Error('Resulting module is invalid.');
  if (args.includes('--write')) {
    // Unique same-directory file + rename: an invalid or interrupted import never truncates the dictionary.
    const temporary = `${file}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(temporary, result, { flag: 'wx' });
      if (fs.readFileSync(file, 'utf8') !== original)
        throw Error('Locale changed during import; retry from a fresh bundle.');
      fs.renameSync(temporary, file);
    } finally {
      if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
    }
  }
  console.log(
    `${bundle.locale}: ${bundle.entries.length} validated translations; ${args.includes('--write') ? 'written' : 'dry-run, no files changed'}.`,
  );
}
try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
