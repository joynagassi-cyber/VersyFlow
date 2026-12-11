#!/usr/bin/env node
// A green unit suite is not a multilingual launch certificate.
const fs = require('node:fs'),
  vm = require('node:vm'),
  ts = require('typescript');
const { createHash } = require('node:crypto');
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
function digest(dictionary) {
  return createHash('sha256')
    .update(
      JSON.stringify(
        Object.keys(dictionary)
          .sort()
          .map((key) => [key, dictionary[key]]),
      ),
    )
    .digest('hex');
}
function main() {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--locale'))
    throw Error('Usage: node scripts/i18n/check-world-release.cjs [--locale ar]');
  const languages = read('src/domains/i18n/config.ts').SUPPORTED_LANGUAGES;
  if (args[1] && !languages.some((language) => language.code === args[1]))
    throw Error('Unknown locale');
  const namespaces = [
    ...fs
      .readFileSync('src/i18n/i18next-init.ts', 'utf8')
      .match(/const NAMESPACES = \[([\s\S]*?)\] as const/)[1]
      .matchAll(/'([^']+)'/g),
  ].map((x) => x[1]);
  const flatten = read('src/i18n/flatten-resources.ts').flattenNamespaces;
  const source = flatten(read('src/i18n/locales/en.ts').en, namespaces),
    sourceHash = digest(source);
  const variableNames = (text) =>
    [...new Set([...text.matchAll(/{{\s*([^},\s]+)[^}]*}}/g)].map((x) => x[1]))].sort().join('|');
  const rows = [];
  for (const { code } of languages.filter((language) => !args[1] || language.code === args[1])) {
    const dictionary = flatten(
      read(`src/i18n/locales/${code}.ts`)[code === 'zh-Hant' ? 'zhHant' : code],
      namespaces,
    );
    const dictionaryHash = digest(dictionary);
    const missing = Object.keys(source).filter((key) => !Object.hasOwn(dictionary, key));
    const empty = Object.keys(dictionary).filter((key) => !dictionary[key].trim());
    const variables = Object.keys(source).filter(
      (key) =>
        Object.hasOwn(dictionary, key) &&
        variableNames(source[key]) !== variableNames(dictionary[key]),
    );
    const evidencePath = `docs/i18n/reviews/${code}.json`;
    let evidenceStatus = 'absent';
    if (fs.existsSync(evidencePath)) {
      try {
        const review = JSON.parse(fs.readFileSync(evidencePath, 'utf8'));
        evidenceStatus =
          review.locale === code &&
          review.sourceHash === sourceHash &&
          review.dictionaryHash === dictionaryHash &&
          review.linguisticApproved === true &&
          typeof review.reviewer === 'string' &&
          review.reviewer.trim() &&
          typeof review.evidence === 'string' &&
          review.evidence.trim() &&
          typeof review.reviewedAt === 'string' &&
          Number.isFinite(Date.parse(review.reviewedAt))
            ? 'present-for-current-content'
            : 'incomplete-or-stale';
      } catch {
        evidenceStatus = 'invalid-json';
      }
    }
    rows.push({
      locale: code,
      missingCount: missing.length,
      emptyCount: empty.length,
      placeholderMismatchCount: variables.length,
      reviewEvidence: evidenceStatus,
      sourceHash,
      dictionaryHash,
      ready:
        !missing.length &&
        !empty.length &&
        !variables.length &&
        evidenceStatus === 'present-for-current-content',
    });
  }
  const report = {
    scope:
      'Structural launch gate and recorded human review evidence. Evidence is not independently authenticated by this script; device/context QA remains necessary.',
    ready: rows.every((row) => row.ready),
    locales: rows,
  };
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  if (!report.ready) process.exitCode = 1;
}
try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
