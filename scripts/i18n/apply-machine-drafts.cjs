#!/usr/bin/env node
// Explicit, additive integration of machine translations. NOT human approval.
// The worldwide release gate and the approved-review importer stay unchanged.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { createHash } = require('node:crypto');
const { expandedSource } = require('./review-contract.cjs');
function read(file) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    { exports },
    { timeout: 2000 },
  );
  return exports;
}
const variables = (text) =>
  [...text.matchAll(/{{[^}]+}}|(?<!{){[^{}]+}(?!})/g)]
    .map((x) => x[0])
    .sort()
    .join('|');
const hash = (text) => createHash('sha256').update(text).digest('hex');
const neutralPluralFamilies = {
  'homeDesign.reviewEvents':
    'Recorded memory practice sessions: {{count, worldInteger}}',
  'homeDesign.memberEvents':
    'Members with recorded activity: {{count, worldInteger}}',
  'homeDesign.reviewedToday':
    'Bible verses practised today: {{count, worldInteger}}',
  'practice.reviewInDays': 'Days until the next practice: {{days}}',
  'demo.familyReviews': 'Simulated memory practice sessions: {{count}}',
  'demo.cleared':
    'Demo keys removed: {{count}}. Database reset with demo data.',
};
const invariantFonts = new Set([
  'EB Garamond',
  'Libre Baskerville',
  'Lora',
  'Crimson Pro',
  'Merriweather',
  'Spectral',
  'Bitter',
  'Noto Serif',
  'Playfair Display',
  'Source Serif 4',
]);
const isInvariant = (entry) =>
  entry.review === 'technical-invariant' &&
  entry.translation === entry.source &&
  ((entry.key.startsWith('settings.fonts.') &&
    invariantFonts.has(entry.source)) ||
    (entry.key === 'tree.verseRefPlaceholder' && entry.source === 'joh:3:16'));
function patch(file, name, original, additions) {
  const ast = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true);
  const declaration = ast.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => [...s.declarationList.declarations])
    .find((d) => d.name.getText(ast) === name);
  let object = declaration?.initializer;
  while (
    object &&
    (ts.isAsExpression(object) ||
      ts.isSatisfiesExpression(object) ||
      ts.isParenthesizedExpression(object))
  )
    object = object.expression;
  if (!object || !ts.isObjectLiteralExpression(object))
    throw Error('Expected locale object literal');
  const edits = [];
  for (const [namespace, entries] of Object.entries(additions)) {
    const property = object.properties.find(
      (prop) =>
        prop.name?.getText(ast).replace(/^['"]|['"]$/g, '') === namespace,
    );
    const lines = Object.entries(entries)
      .map(
        ([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)},`,
      )
      .join('\n');
    const note =
      '// Machine-translated additions; native review pending. See docs/i18n/machine-drafts/integrations/.\n';
    if (property) {
      if (
        !ts.isPropertyAssignment(property) ||
        !ts.isObjectLiteralExpression(property.initializer)
      )
        throw Error('Expected namespace literal');
      edits.push({
        at: property.initializer.getStart(ast) + 1,
        text: '\n' + note + lines + '\n',
      });
    } else {
      edits.push({
        at: object.getStart(ast) + 1,
        text: `\n${note}${JSON.stringify(namespace)}: {\n${lines}\n},\n`,
      });
    }
  }
  let result = original;
  for (const edit of edits.sort((a, b) => b.at - a.at))
    result = result.slice(0, edit.at) + edit.text + result.slice(edit.at);
  const diagnostics = ts.transpileModule(result, {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).diagnostics;
  if (diagnostics?.some((d) => d.category === ts.DiagnosticCategory.Error))
    throw Error('Invalid resulting locale');
  return result;
}
function main() {
  const [directory, evidence, flag] = process.argv.slice(2);
  if (
    !directory ||
    !evidence ||
    (flag && flag !== '--write-unreviewed') ||
    process.argv.length > 5
  )
    throw Error(
      'Usage: apply-machine-drafts.cjs BUNDLE_DIRECTORY NEW_PROVENANCE_FILE [--write-unreviewed]',
    );
  if (fs.existsSync(evidence))
    throw Error('Provenance path exists; refusing overwrite');
  const languages = read('src/domains/i18n/config.ts').SUPPORTED_LANGUAGES.map(
    (x) => x.code,
  );
  const namespaces = [
    ...fs
      .readFileSync('src/i18n/i18next-init.ts', 'utf8')
      .match(/const NAMESPACES = \[([\s\S]*?)\] as const/)[1]
      .matchAll(/'([^']+)'/g),
  ].map((x) => x[1]);
  const flatten = read('src/i18n/flatten-resources.ts').flattenNamespaces;
  const english = flatten(read('src/i18n/locales/en.ts').en, namespaces);
  const plans = [],
    report = {
      status: 'machine-translated-native-review-pending',
      nativeReviewed: false,
      locales: [],
      total: 0,
    };
  for (const locale of languages.filter(
    (code) => !['en', 'fr'].includes(code),
  )) {
    const bundlePath = path.join(directory, locale + '.json');
    if (!fs.existsSync(bundlePath)) continue;
    const raw = fs.readFileSync(bundlePath, 'utf8'),
      bundle = JSON.parse(raw);
    if (
      bundle.locale !== locale ||
      bundle.sourceLocale !== 'en' ||
      bundle.nativeReviewed !== false ||
      !Array.isArray(bundle.entries)
    )
      throw Error('Invalid machine draft bundle: ' + locale);
    const file = `src/i18n/locales/${locale}.ts`,
      name = locale === 'zh-Hant' ? 'zhHant' : locale;
    const original = fs.readFileSync(file, 'utf8');
    const current = flatten(read(file)[name], namespaces),
      baseline = expandedSource(english, locale);
    const additions = {},
      accepted = [],
      rejected = [],
      seen = new Set();
    for (const entry of bundle.entries) {
      if (typeof entry.key !== 'string' || seen.has(entry.key))
        throw Error('Invalid or duplicate key');
      seen.add(entry.key);
      if (entry.key in current) continue; // Existing translator work ALWAYS wins.
      const reject = (reason) => rejected.push({ key: entry.key, reason });
      if (!(entry.key in baseline) || entry.source !== baseline[entry.key]) {
        reject('source-changed');
        continue;
      }
      const invariant = isInvariant(entry);
      const authored = entry.review === 'assistant-authored';
      if (
        (!invariant && !authored && entry.review !== 'machine-draft') ||
        typeof entry.translation !== 'string' ||
        !entry.translation.trim()
      ) {
        reject('not-a-machine-draft');
        continue;
      }
      const value = entry.translation;
      // An identical legitimate loanword needs an explicit, per-entry linguistic
      // explanation. Machine output alone can NEVER approve an English copy.
      const justifiedLexeme =
        authored &&
        typeof entry.identicalSourceJustification === 'string' &&
        entry.identicalSourceJustification.trim().length > 10;
      if (
        (!invariant &&
          !justifiedLexeme &&
          value.trim() === entry.source.trim()) ||
        /VFSEG|VFVAR|VFP[0-9A-F]+X|^#|^Loading\.\.\./.test(value)
      ) {
        reject('unresolved-or-source-copy');
        continue;
      }
      if (variables(value) !== variables(entry.source)) {
        reject('variables-differ');
        continue;
      }
      // Never infer target agreements from English plural categories. Only
      // six explicitly neutral label + count families can use this draft path.
      const family = entry.key.replace(/_(zero|one|two|few|many|other)$/, '');
      if (
        family !== entry.key &&
        (entry.pluralStrategy !== 'count-neutral-label' ||
          entry.translationInput !== neutralPluralFamilies[family])
      ) {
        reject('plural-needs-linguistic-review');
        continue;
      }
      const [namespace, ...parts] = entry.key.split('.');
      if (
        !namespaces.includes(namespace) ||
        parts.some((p) => ['__proto__', 'constructor', 'prototype'].includes(p))
      )
        throw Error('Unsafe key');
      (additions[namespace] ??= {})[parts.join('.')] = value;
      accepted.push({
        key: entry.key,
        source: entry.source,
        translation: value,
        status: invariant
          ? 'technical-invariant'
          : authored
            ? 'assistant-authored-native-review-pending'
            : 'machine-translated-native-review-pending',
        ...(justifiedLexeme
          ? { identicalSourceJustification: entry.identicalSourceJustification }
          : {}),
        ...(entry.pluralStrategy
          ? {
              pluralStrategy: entry.pluralStrategy,
              translationInput: entry.translationInput,
            }
          : {}),
      });
    }
    const result = accepted.length
      ? patch(file, name, original, additions)
      : original;
    plans.push({ file, original, result });
    report.locales.push({
      locale,
      provider: bundle.provider,
      bundleSha256: hash(raw),
      beforeSha256: hash(original),
      afterSha256: hash(result),
      accepted,
      rejected,
    });
    report.total += accepted.length;
  }
  // Validate the full plan before touching ANY dictionary.
  if (flag === '--write-unreviewed') {
    for (const plan of plans)
      if (fs.readFileSync(plan.file, 'utf8') !== plan.original)
        throw Error('Concurrent locale change');
    fs.mkdirSync(path.dirname(evidence), { recursive: true });
    fs.writeFileSync(evidence, JSON.stringify(report, null, 2) + '\n', {
      flag: 'wx',
    });
    for (const plan of plans) {
      if (plan.original === plan.result) continue;
      const temporary = plan.file + `.${process.pid}.tmp`;
      try {
        fs.writeFileSync(temporary, plan.result, { flag: 'wx' });
        fs.renameSync(temporary, plan.file);
      } finally {
        if (fs.existsSync(temporary)) fs.unlinkSync(temporary);
      }
    }
  }
  console.log(
    JSON.stringify({
      status: report.status,
      written: flag === '--write-unreviewed',
      total: report.total,
      locales: report.locales.map((x) => ({
        locale: x.locale,
        additions: x.accepted.length,
        rejected: x.rejected.length,
      })),
    }),
  );
}
module.exports = { variables, patch };
if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
