#!/usr/bin/env node
// Correct ONLY a machine value whose exact previous text is in provenance.
// Never overwrite a later manual correction; this does not approve a language.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const digest = (value) => createHash('sha256').update(value).digest('hex');
function main() {
  const [historyFile, bundles, evidence, flag] = process.argv.slice(2);
  if (
    !historyFile ||
    !bundles ||
    !evidence ||
    (flag && flag !== '--write-unreviewed') ||
    process.argv.length > 6
  )
    throw Error(
      'Usage: correct-machine-context.cjs PRIOR_PROVENANCE BUNDLES NEW_PROVENANCE [--write-unreviewed]',
    );
  if (fs.existsSync(evidence))
    throw Error('Provenance exists; refusing overwrite');
  const history = JSON.parse(fs.readFileSync(historyFile, 'utf8'));
  if (history.nativeReviewed !== false)
    throw Error('Expected unreviewed machine provenance');
  const report = {
    nativeReviewed: false,
    status: 'machine-context-corrected-native-review-pending',
    corrections: [],
  };
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync('src/i18n/locales/en.ts', 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    { exports },
    { timeout: 2000 },
  );
  const sources = new Map();
  function sourceEntries(value, prefix = '') {
    if (typeof value === 'string') sources.set(prefix, value);
    else if (value && typeof value === 'object' && !Array.isArray(value))
      for (const [key, child] of Object.entries(value))
        sourceEntries(child, prefix ? prefix + '.' + key : key);
  }
  sourceEntries(exports.en);
  const plans = [];
  for (const locale of history.locales) {
    if (
      !/^[a-z]{2,3}(?:-Hant)?$/.test(locale.locale) ||
      ['en', 'fr'].includes(locale.locale)
    )
      throw Error('Unsafe or core locale');
    const candidateFile = path.join(bundles, locale.locale + '.json');
    if (!fs.existsSync(candidateFile)) continue;
    const bundle = JSON.parse(fs.readFileSync(candidateFile, 'utf8'));
    if (bundle.nativeReviewed !== false || bundle.locale !== locale.locale)
      throw Error('Bundle locale or status differs');
    const candidates = new Map(
      bundle.entries.map((entry) => [entry.key, entry]),
    );
    const old = new Map(
      locale.accepted
        .filter(
          (entry) =>
            entry.status === 'machine-translated-native-review-pending',
        )
        .map((entry) => [entry.key, entry]),
    );
    const file = `src/i18n/locales/${locale.locale}.ts`,
      original = fs.readFileSync(file, 'utf8');
    const ast = ts.createSourceFile(
        file,
        original,
        ts.ScriptTarget.Latest,
        true,
      ),
      edits = [];
    function visitObject(object, prefix = '') {
      for (const property of object.properties) {
        if (!ts.isPropertyAssignment(property)) continue;
        const name = property.name.text,
          key = prefix ? prefix + '.' + name : name;
        if (ts.isObjectLiteralExpression(property.initializer)) {
          visitObject(property.initializer, key);
          continue;
        }
        if (!ts.isStringLiteralLike(property.initializer)) continue;
        const before = old.get(key),
          next = candidates.get(key);
        // Neutral count families have their own explicitly validated wording.
        if (
          !before ||
          !next ||
          before.pluralStrategy ||
          /_(zero|one|two|few|many|other)$/.test(key)
        )
          continue;
        if (
          before.source !== next.source ||
          sources.get(key) !== next.source ||
          before.translation !== property.initializer.text ||
          before.translation === next.translation
        )
          continue;
        if (
          next.review !== 'machine-draft' ||
          typeof next.translation !== 'string' ||
          !next.translation.trim()
        )
          throw Error('Invalid correction');
        const tokens = (value) =>
          [...value.matchAll(/{{[^}]+}}|(?<!{){[^{}]+}(?!})/g)]
            .map((x) => x[0])
            .sort()
            .join('|');
        if (
          tokens(next.source) !== tokens(next.translation) ||
          /VFSEG|VFP[0-9A-F]+X/.test(next.translation)
        )
          throw Error('Damaged correction variables');
        edits.push({
          start: property.initializer.getStart(ast),
          end: property.initializer.getEnd(),
          text: JSON.stringify(next.translation),
        });
        report.corrections.push({
          locale: locale.locale,
          key,
          source: next.source,
          before: before.translation,
          after: next.translation,
        });
      }
    }
    for (const statement of ast.statements.filter(ts.isVariableStatement))
      for (const declaration of statement.declarationList.declarations) {
        let value = declaration.initializer;
        while (
          value &&
          (ts.isAsExpression(value) || ts.isSatisfiesExpression(value))
        )
          value = value.expression;
        if (value && ts.isObjectLiteralExpression(value)) visitObject(value);
      }
    let result = original;
    for (const edit of edits.sort((a, b) => b.start - a.start))
      result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
    plans.push({
      file,
      original,
      result,
      beforeSha256: digest(original),
      afterSha256: digest(result),
    });
  }
  report.files = plans
    .filter((p) => p.original !== p.result)
    .map(({ file, beforeSha256, afterSha256 }) => ({
      file,
      beforeSha256,
      afterSha256,
    }));
  if (flag === '--write-unreviewed') {
    for (const plan of plans)
      if (fs.readFileSync(plan.file, 'utf8') !== plan.original)
        throw Error('Concurrent locale change');
    fs.mkdirSync(path.dirname(evidence), { recursive: true });
    fs.writeFileSync(evidence, JSON.stringify(report, null, 2) + '\n', {
      flag: 'wx',
    });
    for (const plan of plans.filter((p) => p.original !== p.result)) {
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
      corrections: report.corrections.length,
      written: flag === '--write-unreviewed',
      nativeReviewed: false,
    }),
  );
}
if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
