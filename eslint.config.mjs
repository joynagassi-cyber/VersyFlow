/**
 * ESLint 10 flat config — VersyFlow
 *
 * Migration depuis `.eslintrc.js` (ESLint 8, fin de vie). La surface de lint
 * reste identique : uniquement les fichiers .ts/.tsx (l'ancien `eslint . --ext
 * .ts,.tsx`), mêmes règles, mêmes exceptions et mêmes demotions de dette P0.
 */
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import importPlugin from 'eslint-plugin-import';
import globals from 'globals';

const TS_FILES = ['**/*.ts', '**/*.tsx'];

export default [
  {
    ignores: [
      'node_modules',
      '.expo',
      'www',
      'coverage',
      'dist',
      // Stale generated artifact, kept out of the lint graph.
      'vite.config.d.ts',
      // Legacy (InsForge-era) code kept for reference.
      'docs/legacy',
      // Parité avec l'ancien `--ext .ts,.tsx` : le JS n'a jamais été linté.
      '**/*.js',
      '**/*.mjs',
      '**/*.cjs',
      // Projets natifs, kits vendus, sorties d'outils.
      'android',
      'ios',
      'stitch_monochrome_pink_ui_kit',
      '_bmad',
      'versyflow_bmad_output',
      'archive',
      '.agents',
    ],
  },

  // Règles du cœur, puis typescript-eslint : son entrée `eslint-recommended`
  // coupe les règles cœur incompatibles avec TypeScript (no-undef, etc.).
  js.configs.recommended,
  // Inclut `base` (parser + plugin), `eslint-recommended`, `recommended`
  // et les règles type-checked — l'équivalent de l'ancien
  // `plugin:@typescript-eslint/recommended[-requiring-type-checking]`.
  ...tseslint.configs.recommendedTypeChecked,

  {
    languageOptions: {
      parserOptions: {
        // tsconfig.eslint.json étend tsconfig.app.json + couvre scripts/**.
        // Cypress a son propre projet pour isoler ses globals Chai de Vitest.
        project: ['./tsconfig.eslint.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        // `globalThis`, `crypto`, `Math`, etc. — globals Web + Node du code
        // partagé (équivalent de l'ancien `env: es2022/node/browser`).
        ...globals.browser,
        ...globals.node,
        ...globals.es2022,
      },
    },
    plugins: {
      import: importPlugin,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': ['warn', { ignoreRestArgs: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/no-floating-promises': ['warn'],
      '@typescript-eslint/restrict-template-expressions': ['warn'],
      // NOTE: pas d'override `import/resolver` — `eslint-import-resolver-typescript`
      // n'est pas une dépendance. Le résolveur node par défaut suffit à
      // `import/no-cycle` (les imports en alias sont ignorés par la règle,
      // `import/no-unresolved` étant coupé).
      'import/no-cycle': ['error', { maxDepth: Infinity }],
      'import/no-unresolved': 'off',
      'no-console': ['warn', { allow: ['warn', 'error', 'log'] }],
      'no-debugger': 'error',
    },
  },

  /*
   * P0 UNBLOCK (2026-09-20) — règles descendues de `error` à `warn` pour
   * laisser passer la CI tant que la dette de typage legacy (~1000 findings
   * `any` sur ~150 fichiers) n'est pas purgée. Les warnings ne font pas
   * échouer `npm run lint` (pas de --max-warnings).
   * Restauration en `error` suivie dans docs/coordination/AGENT-WORKMAP.md :
   *   - no-unsafe-member-access / -assignment / -call / -argument / -return
   *     / -enum-comparison (795+), require-await (128), unbound-method (28),
   *     await-thenable (7), no-misused-promises (8), consistent-type-imports
   *     (39), no-unused-vars (297).
   */
  {
    files: TS_FILES,
    rules: {
      // `eslint:recommended` réactive no-undef / no-unused-vars sur du TS,
      // où ce sont des faux positifs (remplacés par les règles typées).
      'no-undef': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'warn',
      '@typescript-eslint/no-unsafe-assignment': 'warn',
      '@typescript-eslint/no-unsafe-call': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'warn',
      '@typescript-eslint/no-unsafe-return': 'warn',
      '@typescript-eslint/no-unsafe-enum-comparison': 'warn',
      '@typescript-eslint/require-await': 'warn',
      '@typescript-eslint/unbound-method': 'warn',
      '@typescript-eslint/await-thenable': 'warn',
      '@typescript-eslint/no-misused-promises': 'warn',
      '@typescript-eslint/consistent-type-imports': 'warn',
      '@typescript-eslint/no-unused-vars': 'warn',
      // Dette de typage : reject(unknown) issu d'un catch (profile-media,
      // image-accent) — les deux sites sont corrigés en Error + cause, la
      // règle reste en warn pour les futurs sites le temps de la purge.
      '@typescript-eslint/prefer-promise-reject-errors': 'warn',
    },
  },

  {
    /*
     * Diagnostics de scripts/validateur et messages d'échec de tests sur des
     * lignes `unknown` (données schém-less) : la stringification y est
     * voulue. La règle reste `error` partout ailleurs (app/, src/).
     */
    files: ['scripts/**', 'tests/**'],
    rules: {
      '@typescript-eslint/no-base-to-string': 'warn',
    },
  },

  {
    /*
     * SHIM DE COMPATIBILITÉ REACT NATIVE — exception GELÉE, pas un acquis.
     * `src/components/ui/Primitives.tsx` reproduit l'API React Native sur le
     * DOM ; son contrat EST d'être permissif. Décision du 29/10 : les règles
     * de propagation du `any` sont coupées POUR CE FICHIER SEUL (dette
     * comptée par scripts/audit-plan.mjs, règle C17).
     */
    files: ['src/components/ui/Primitives.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // Le shim est cimenté de casts frontière (spreads `as any` qui
      // désactivent le contrôle des attributs JSX) : les retirer casse le
      // typecheck du fichier — la règle y est sans valeur.
      '@typescript-eslint/no-unnecessary-type-assertion': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
    },
  },

  {
    files: ['**/*.test.ts', '**/*.test.tsx', '**/*.spec.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'off',
    },
  },

  {
    // Cypress injecte des globals Chai (`expect`) incompatibles avec les
    // assertions Vitest de l'app. Un projet TypeScript séparé préserve les
    // types exacts de chaque runner pendant l'analyse typée.
    files: ['cypress/**/*.ts', 'cypress.config.ts'],
    languageOptions: {
      parserOptions: {
        project: ['./cypress/tsconfig.json'],
      },
    },
  },
];
