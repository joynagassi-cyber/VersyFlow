const ts = require('typescript');
const fs = require('fs'),
  path = require('path'),
  vm = require('vm');
const flattenExports = {};
vm.runInNewContext(
  ts.transpileModule(fs.readFileSync('src/i18n/flatten-resources.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
  { exports: flattenExports },
);
const out = 'docs/design/validation/locale-resources';
fs.mkdirSync(out, { recursive: true });
const init = fs.readFileSync('src/i18n/i18next-init.ts', 'utf8');
const namespaces = [
  ...init.match(/const NAMESPACES = \[([\s\S]*?)\] as const/)[1].matchAll(/'([^']+)'/g),
].map((m) => m[1]);
const locales = [
  ...init.match(/const LOCALES = \[([\s\S]*?)\] as const/)[1].matchAll(/'([^']+)'/g),
].map((m) => m[1]);
function readLocale(code) {
  const source = fs.readFileSync(`src/i18n/locales/${code}.ts`, 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  vm.runInNewContext(compiled, { exports }, { timeout: 1000 });
  const data = exports[code === 'zh-Hant' ? 'zhHant' : code];
  return flattenExports.flattenNamespaces(data, namespaces);
}
function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory()
        ? walk(path.join(dir, e.name))
        : /\.tsx?$/.test(e.name)
          ? [path.join(dir, e.name)]
          : [],
    );
}
const refs = {};
for (const file of [...walk('app'), ...walk('src')].filter(
  (f) => !f.startsWith('src/i18n/locales/'),
)) {
  const ast = ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  function visit(n) {
    if (
      ts.isCallExpression(n) &&
      ['t', 'i18next.t', 'i18n.t'].includes(n.expression.getText(ast)) &&
      n.arguments[0] &&
      ts.isStringLiteral(n.arguments[0])
    ) {
      const key = n.arguments[0].text;
      (refs[key] ??= []).push(file);
    }
    ts.forEachChild(n, visit);
  }
  visit(ast);
}
const baseline = readLocale('en');
const placeholders = (s) =>
  [...new Set([...s.matchAll(/{{\s*([^},\s]+)[^}]*}}/g)].map((m) => m[1]))].sort();
const rows = [];
for (const code of locales) {
  const dict = readLocale(code),
    missing = Object.keys(baseline).filter((k) => !(k in dict)),
    empty = Object.keys(dict).filter((k) => !dict[k].trim()),
    mismatches = [];
  for (const key of Object.keys(baseline))
    if (
      key in dict &&
      JSON.stringify(placeholders(baseline[key])) !== JSON.stringify(placeholders(dict[key]))
    )
      mismatches.push({
        key,
        expected: placeholders(baseline[key]),
        actual: placeholders(dict[key]),
      });
  rows.push({
    code,
    keys: Object.keys(dict).length,
    missing,
    empty,
    placeholderMismatches: mismatches,
    identicalEnglish:
      code === 'en' ? 0 : Object.keys(dict).filter((k) => baseline[k] === dict[k]).length,
  });
}
const unknown = Object.entries(refs)
  .filter(([key]) => !(key in baseline))
  .map(([key, files]) => ({ key, files: [...new Set(files)] }));
fs.writeFileSync(
  out + '/results.json',
  JSON.stringify(
    {
      scope:
        'Static dictionary audit, using exactly the runtime namespaces. Missing keys fall back to English; identical strings are not automatically wrong. Dynamic translation keys and linguistic quality require separate review.',
      locales: rows,
      sourceLiteralKeys: Object.keys(refs).length,
      sourceKeysAbsentFromEnglish: unknown,
    },
    null,
    2,
  ),
);
let md =
  '# Ressources de traduction — audit structurel\n\nGénéré par `node scripts/design/audit-locale-resources.cjs`. Même filtre de namespaces que le runtime. Les manques utilisent le repli anglais : ils ne sont pas validés comme traductions. Une chaîne identique à l’anglais peut être un nom propre ou une traduction légitime. Les appels à clé dynamique ne sont pas recensés. Cet audit ne juge ni la justesse linguistique ni les glyphes ni le rendu.\n\n| Langue | Clés présentes | Absentes vs EN | Chaînes vides | Variables divergentes | Identiques EN (signal seulement) |\n|---|---:|---:|---:|---:|---:|\n';
for (const r of rows)
  md += `| ${r.code} | ${r.keys} | ${r.missing.length} | ${r.empty.length} | ${r.placeholderMismatches.length} | ${r.identicalEnglish} |\n`;
md += `\n${Object.keys(refs).length} clés littérales repérées dans les appels source ; ${unknown.length} absentes du dictionnaire anglais de référence. La liste complète (fichiers concernés et variables) est dans \`validation/locale-resources/results.json\`. Les valeurs de repli données dans le code peuvent masquer ces absences ; elles ne constituent pas une traduction dans chaque langue.\n`;
fs.writeFileSync('docs/design/AUDIT-RESSOURCES-LANGUES.md', md);
console.log(
  JSON.stringify(
    rows.map((r) => ({
      code: r.code,
      missing: r.missing.length,
      variables: r.placeholderMismatches.length,
    })),
  ),
  '\nsource keys absent EN',
  unknown.length,
);
