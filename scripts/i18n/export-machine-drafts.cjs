#!/usr/bin/env node
// Prepare a review workbook, NEVER production translations or approvals.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { expandedSource } = require('./review-contract.cjs');
function load(file) {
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
function protect(source) {
  return source.replace(
    /{{[^}]+}}/g,
    (value) => `VFVAR${Buffer.from(value).toString('hex').toUpperCase()}X`,
  );
}
function main() {
  const output = process.argv[2];
  if (!output || process.argv.length !== 3)
    throw Error('Usage: node scripts/i18n/export-machine-drafts.cjs NEW_OUTPUT_DIRECTORY');
  if (fs.existsSync(output))
    throw Error('Output already exists; refusing to overwrite translator work.');
  const init = fs.readFileSync('src/i18n/i18next-init.ts', 'utf8');
  const namespaces = [
    ...init.match(/const NAMESPACES = \[([\s\S]*?)\] as const/)[1].matchAll(/'([^']+)'/g),
  ].map((x) => x[1]);
  const flatten = load('src/i18n/flatten-resources.ts').flattenNamespaces;
  const baseline = flatten(load('src/i18n/locales/en.ts').en, namespaces);
  const languages = load('src/domains/i18n/config.ts').SUPPORTED_LANGUAGES;
  const pending = {},
    unique = new Set();
  for (const { code } of languages) {
    const current = flatten(
      load(`src/i18n/locales/${code}.ts`)[code === 'zh-Hant' ? 'zhHant' : code],
      namespaces,
    );
    pending[code] = Object.entries(expandedSource(baseline, code)).filter(
      ([key]) => !(key in current),
    );
    for (const [, source] of pending[code]) unique.add(source);
  }
  // Confirmed unsupported in the 2026-11-25 pilot. Do not substitute Tibetan for Dzongkha.
  const unsupported = ['dz', 'tw'];
  const locales = languages
    .map((x) => x.code)
    .filter((code) => code !== 'en' && !unsupported.includes(code));
  const sources = [...unique];
  const rows = [
    ['source', ...locales],
    ...sources.map((source, index) => [
      protect(source),
      ...locales.map((code) => {
        const serviceCode = { 'zh-Hant': 'zh-TW', zh: 'zh-CN', fil: 'tl' }[code] || code;
        return `=GOOGLETRANSLATE($A${index + 2},"en","${serviceCode}")`;
      }),
    ]),
  ];
  const quote = (value) => `"${String(value).replaceAll('"', '""')}"`;
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(
    path.join(output, 'draft.csv'),
    rows.map((row) => row.map(quote).join(',')).join('\n') + '\n',
    { flag: 'wx' },
  );
  const manifest = {
    schemaVersion: 1,
    status: 'machine-draft-unreviewed',
    provider: 'Google Sheets GOOGLETRANSLATE',
    sources,
    locales,
    unsupported,
    pending,
  };
  fs.writeFileSync(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', {
    flag: 'wx',
  });
  console.log(
    JSON.stringify({
      uniqueSources: sources.length,
      targetColumns: locales.length,
      pendingIncludingTargetPlurals: Object.values(pending).reduce(
        (n, entries) => n + entries.length,
        0,
      ),
      unsupported,
    }),
  );
}
module.exports = { protect };
if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
