#!/usr/bin/env node
/**
 * Contextual language-residue & corruption audit across the 45 locale bundles
 * and production JSX/TSX screens.
 *
 * Never equates structural key presence with native linguistic review:
 * - Hard errors fail exit code 1:
 *   1. Unclassified French leaks (target === fr[key] && en[key] !== fr[key])
 *   2. Pure-ASCII Latin leaks inside non-Latin-script locales (excluding technical invariants)
 *   3. LLM repetition degenerations (e.g. mʼmʼmʼmʼmwina)
 *   4. Mixed-script corruptions (e.g. របible, ག-all་, 만들erek, ډubu, முferred)
 *   5. Unclassified hardcoded visible JSX text / aria-label / placeholder / title in app/** and src/**
 * - Contextual classifications are reported transparently (technical invariants,
 *   true cognates/loanwords, remaining English-identical candidates in Latin-script
 *   locales awaiting native review, and legacy base warnings).
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const NON_LATIN_LOCALES = new Set([
  'ar',
  'zh',
  'zh-Hant',
  'hi',
  'ta',
  'te',
  'th',
  'ru',
  'ja',
  'ko',
  'he',
  'fa',
  'bn',
  'ur',
  'am',
  'ne',
  'ps',
  'sd',
  'ml',
  'si',
  'km',
  'lo',
  'my',
  'dz',
]);

const TECHNICAL_INVARIANT_KEYS = new Set([
  'common.appName',
  'home.reviewDesc',
  'bible.referencePlaceholder',
  'homeDesign.sampleReference',
  'practicePolish.sampleRef',
  'practicePolish.placeholderRef',
  'semantic.sampleVerse',
  'familyPlus.codePlaceholder',
  'settings.accentHexPlaceholder',
  'tree.verseRefPlaceholder',
  'settings.fontFamily.system',
  'settings.fontFamily.serif',
  'settings.fontFamily.dyslexic',
  'settings.fontFamily.mono',
  'setup.searchLanguageExample',
]);

function isTechnicalInvariantKey(key) {
  return TECHNICAL_INVARIANT_KEYS.has(key) || key.startsWith('settings.fonts.');
}

// Verified orthographically identical target-language cognates / standard loanwords
// that happen to match French (while differing from English).
const VERIFIED_FRENCH_COGNATES = {
  de: new Set(['Profil', 'Flamme']),
  es: new Set(['en {{language}}', 'Miel', 'Disponible', 'Principal', 'Bien']),
  pt: new Set(['ou', 'Principal']),
  id: new Set(['Profil']),
  ms: new Set(['Profil']),
  tr: new Set(['Profil', 'Favori']),
  pl: new Set(['Profil']),
  it: new Set(['Facile', 'Difficile']),
  ku: new Set(['Profil']),
  nl: new Set(['Hybride', 'Privé', 'Niveau {{level}} / 3', 'NIVEAU {{level}}']),
};

// Verified orthographically identical target-language cognates / standard loanwords
// in Latin-script locales that match English.
const VERIFIED_ENGLISH_COGNATES = {
  fr: new Set([
    'Bible',
    'Amen',
    'Version',
    'Version {{version}}',
    'Versions',
    'versions',
    'Notifications',
    'Mode',
    'Menu',
    'Collections',
    'Collection',
    'Concepts',
    'Concept',
    'Notes',
    'Note',
    'Suggestions',
    'Style',
    'Stats',
    'Passage',
    'Passages',
    'Image',
    'Documentation',
    'Support',
    'Session',
    'Navigation',
    'Accent',
    'Substitutions',
    'Admin',
    'Correct',
    'Incorrect',
    'Auto',
    'Local',
    'Volume',
    'parent',
    'Opaque',
    'Transparent',
    'Glass',
    'Photos · Nature',
    'Nature',
    'Badges',
    'Indigo',
    'Rose',
    'Violet',
    '{{count}} participants',
    'Participants',
    'participants',
    'points',
    'pts',
    'Continue',
    'Branches',
    'Relations',
    '~{minutes} min',
  ]),
  de: new Set([
    'Name',
    'Version',
    'Version {{version}}',
    'System',
    'Navigation',
    'Admin',
    'Status',
    'Text',
    'Pause',
    'Start',
    'Modern',
    'Links',
    'Support',
    'Psalm 119:105',
    'in {{language}}',
    '~{minutes} min',
  ]),
  es: new Set([
    'Error',
    'Personal',
    'Local',
    'Admin',
    'General',
    'Total',
    'Normal',
    'amen',
    'versos',
    '~{minutes} min',
  ]),
  pt: new Set([
    'Erro',
    'Local',
    'Admin',
    'Total',
    'Normal',
    'Status',
    'Menu',
    'Links',
    '~{minutes} min',
  ]),
  id: new Set(['Modern', 'Data', 'Mode', 'Admin']),
  ms: new Set(['~{minutes} min', 'Data', 'Admin', 'Auto']),
  sw: new Set(['Data']),
  tr: new Set(['Modern']),
  it: new Set([
    'in {{language}}',
    'Account',
    'Admin',
    'Menu',
    'Font',
    'Privacy',
    'Online',
    'Offline',
    'Streak',
    'Reset',
    'Flashcard',
    '~{minutes} min',
  ]),
  nl: new Set([
    'in {{language}}',
    'Account',
    'Privacy',
    'Correct!',
    'Correct',
    'Incorrect',
    'Concept',
    'Backup',
    'Status',
    'Menu',
    'Start',
    'Reset',
    'Modern',
    'Accent',
    'Admin',
    'Auto',
    'Psalm 119:105',
    'Psalm 119:105 · KJV',
    '~{minutes} min',
  ]),
  pl: new Set([
    'Start',
    'Status',
    'Menu',
    'Admin',
    'Reset',
    'Psalm 119:105',
    'Psalm 119:105 · KJV',
    '~{minutes} min',
  ]),
  ku: new Set(['Modern']),
  fil: new Set(['~{minutes} min', 'Profile', 'Account', 'Admin', 'Mode', 'Auto', 'Flashcard']),
  ig: new Set(['~{minutes} min', 'Data']),
  so: new Set(['~{minutes} min']),
};

// Approved production JSX literals (brands, technical format codes, sample names in demo).
const APPROVED_JSX_LITERALS = new Set([
  'VERSYFLOW',
  'VersyFlow',
  'FSRS',
  'FAM-XXXXXX',
  '· Wikimedia Commons',
  'Wikimedia Commons',
  'Sarah ·',
  'David ·',
  'Anna ·',
  'KJV',
  'LSG',
  'UTF-8',
  'JSON',
  'CSV',
  'SQLite',
]);

const CORRUPTION_PATTERNS = [
  { id: 'repetition-degeneration', regex: /([a-zA-Zʼ'’]{2,4})\1{3,}/u },
  { id: 'khmer-latin-bible-splice', regex: /របible/u },
  { id: 'tibetan-latin-all-splice', regex: /ག-all་/u },
  { id: 'korean-turkish-suffix-splice', regex: /만들erek/u },
  { id: 'pashto-latin-dubu-splice', regex: /ډubu/u },
  { id: 'tamil-latin-word-splice', regex: /முferred|முference/u },
  { id: 'pashto-cjk-splice', locales: new Set(['ps']), regex: /[\u4E00-\u9FFF]/u },
  {
    id: 'tw-wrong-language-bantu-leak',
    locales: new Set(['tw']),
    regex:
      /\b(chikumbukiro|kukumbukira|mavesi|kuphunzira|masiku|zapitazo|pitirizani|sungani|chotsani|fufuzani|zosankha|mphotho|chinsinsi|yambani|malizani|onetsetsani|chithunzithunzi|katika|mabadiliko|khethekha|sabata|mulungu|banja|mawu|kuwunika|zidzitsalo|zokonda|baibulo|sankhani|tulukani|lowani|pangani|gawanani|palibe|zonse)\b/iu,
  },
];

function loadModule(file) {
  const exports = {};
  const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  vm.runInNewContext(compiled, { exports }, { timeout: 3000 });
  return exports;
}

function walkTsxFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__dev' || entry.name === 'dev' || entry.name === 'node_modules') {
        return [];
      }
      return walkTsxFiles(full);
    }
    if (!entry.name.endsWith('.tsx') || entry.name === 'DevPanel.tsx') return [];
    return [full];
  });
}

function auditRepository(rootDir = process.cwd()) {
  const initSource = fs.readFileSync(path.join(rootDir, 'src/i18n/i18next-init.ts'), 'utf8');
  const namespaces = [
    ...initSource.match(/const NAMESPACES = \[([\s\S]*?)\] as const/)[1].matchAll(/'([^']+)'/g),
  ].map((m) => m[1]);
  const { flattenNamespaces } = loadModule(path.join(rootDir, 'src/i18n/flatten-resources.ts'));
  const { SUPPORTED_LANGUAGES } = loadModule(path.join(rootDir, 'src/domains/i18n/config.ts'));

  const en = flattenNamespaces(
    loadModule(path.join(rootDir, 'src/i18n/locales/en.ts')).en,
    namespaces,
  );
  const fr = flattenNamespaces(
    loadModule(path.join(rootDir, 'src/i18n/locales/fr.ts')).fr,
    namespaces,
  );

  const frenchLeaks = [];
  const englishLeaks = [];
  const nonLatinAsciiLeaks = [];
  const corruptions = [];
  const enFrenchLeaks = [];
  const englishIdenticalByLocale = {};
  let invariantMatches = 0;
  let verifiedCognateMatches = 0;

  // Check English baseline itself for accidental French strings
  for (const [key, val] of Object.entries(en)) {
    if (typeof val === 'string' && /Sélectionner le verset/u.test(val)) {
      enFrenchLeaks.push({ locale: 'en', key, value: val });
    }
  }

  for (const { code } of SUPPORTED_LANGUAGES) {
    if (code === 'en') continue;
    const exportName = code === 'zh-Hant' ? 'zhHant' : code;
    const localeBundle = flattenNamespaces(
      loadModule(path.join(rootDir, `src/i18n/locales/${code}.ts`))[exportName],
      namespaces,
    );

    const localeEnglishCandidates = [];

    for (const [key, value] of Object.entries(localeBundle)) {
      if (typeof value !== 'string') continue;

      // 1. Corruptions & repetition degenerations
      for (const pattern of CORRUPTION_PATTERNS) {
        if (pattern.locales && !pattern.locales.has(code)) continue;
        if (pattern.regex.test(value)) {
          corruptions.push({ locale: code, key, kind: pattern.id, value });
        }
      }

      // 2. French leaks in non-French locales
      if (code !== 'fr' && fr[key] === value && en[key] !== fr[key]) {
        const allowedFr = VERIFIED_FRENCH_COGNATES[code];
        if (allowedFr && allowedFr.has(value)) {
          verifiedCognateMatches += 1;
        } else {
          frenchLeaks.push({ locale: code, key, value, englishSource: en[key] });
        }
      }

      // 3. Technical invariants vs English-identical candidates
      if (en[key] === value) {
        if (
          isTechnicalInvariantKey(key) ||
          !/[A-Za-z]{2,}/.test(value.replace(/\{\{[^}]+\}\}|\{[^{}]+\}/g, ''))
        ) {
          invariantMatches += 1;
          continue;
        }
        const allowedEn = VERIFIED_ENGLISH_COGNATES[code];
        if (allowedEn && allowedEn.has(value)) {
          verifiedCognateMatches += 1;
          continue;
        }
        localeEnglishCandidates.push({ key, value });
        englishLeaks.push({ locale: code, key, value });
      }

      // 4. Non-Latin script locales must not contain pure-ASCII Latin UI strings
      if (NON_LATIN_LOCALES.has(code) && !isTechnicalInvariantKey(key)) {
        const stripped = value.replace(/\{\{[^}]+\}\}|\{[^{}]+\}/g, '').trim();
        if (
          stripped &&
          /^[\x20-\x7E\u00A0-\u024F\u2000-\u206F]+$/.test(stripped) &&
          /[A-Za-z]{2,}/.test(stripped)
        ) {
          nonLatinAsciiLeaks.push({ locale: code, key, value });
        }
      }
    }

    if (localeEnglishCandidates.length > 0) {
      englishIdenticalByLocale[code] = {
        count: localeEnglishCandidates.length,
        sample: localeEnglishCandidates.slice(0, 5),
      };
    }
  }

  // 5. Static JSX text & user-facing attribute scan across app/** and src/**
  const jsxFiles = [
    ...walkTsxFiles(path.join(rootDir, 'app')),
    ...walkTsxFiles(path.join(rootDir, 'src')),
  ];
  const unclassifiedJsxLiterals = [];

  for (const file of jsxFiles) {
    const rel = path.relative(rootDir, file).replace(/\\/g, '/');
    const source = fs.readFileSync(file, 'utf8');
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

    function visit(node) {
      if (ts.isJsxText(node)) {
        const text = node.getText(ast).replace(/\s+/g, ' ').trim();
        if (text && /[A-Za-zÀ-ÿ]{3,}/.test(text) && !APPROVED_JSX_LITERALS.has(text)) {
          const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
          unclassifiedJsxLiterals.push({ file: rel, line, kind: 'JsxText', text });
        }
      }
      if (
        ts.isJsxAttribute(node) &&
        ['placeholder', 'title', 'aria-label', 'alt'].includes(node.name.getText(ast)) &&
        node.initializer &&
        ts.isStringLiteral(node.initializer)
      ) {
        const text = node.initializer.text.trim();
        if (text && /[A-Za-zÀ-ÿ]{3,}/.test(text) && !APPROVED_JSX_LITERALS.has(text)) {
          const line = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
          unclassifiedJsxLiterals.push({
            file: rel,
            line,
            kind: `attr:${node.name.getText(ast)}`,
            text,
          });
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }

  const hardErrorCount =
    enFrenchLeaks.length +
    frenchLeaks.length +
    englishLeaks.length +
    nonLatinAsciiLeaks.length +
    corruptions.length +
    unclassifiedJsxLiterals.length;

  return {
    status: hardErrorCount === 0 ? 'clean-pending-native-review' : 'residue-errors-detected',
    nativeReviewed: false,
    localesAudited: SUPPORTED_LANGUAGES.length,
    jsxFilesAudited: jsxFiles.length,
    hardErrorCount,
    errors: {
      enFrenchLeaks,
      frenchLeaks,
      englishLeaks,
      nonLatinAsciiLeaks,
      corruptions,
      unclassifiedJsxLiterals,
    },
    contextualClassification: {
      invariantMatches,
      verifiedCognateMatches,
      latinScriptEnglishIdenticalLocalesCount: Object.keys(englishIdenticalByLocale).length,
      latinScriptEnglishIdenticalByLocale: englishIdenticalByLocale,
      knownLegacyWarnings: [],
    },
  };
}

function main() {
  const args = process.argv.slice(2);
  let rootDir = process.cwd();
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--root' && args[i + 1]) {
      rootDir = path.resolve(args[i + 1]);
      i += 1;
    }
  }
  const report = auditRepository(rootDir);
  console.log(JSON.stringify(report, null, 2));
  if (report.hardErrorCount > 0) {
    process.exitCode = 1;
  }
}

module.exports = { auditRepository };
if (require.main === module) {
  main();
}
