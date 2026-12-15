/**
 * Ambient Vitest globals for the existing global-style test suite.
 *
 * Runtime globals are enabled by `vitest.config.ts`; these declarations keep
 * the same names visible to `tsc -p tsconfig.app.json` without requiring every
 * test to import the Vitest API individually.
 */
import type * as vitest from 'vitest';

declare global {
  const describe: typeof vitest.describe;
  const it: typeof vitest.it;
  const test: typeof vitest.test;
  const expect: typeof vitest.expect;
  const vi: typeof vitest.vitest;
  const beforeAll: typeof vitest.beforeAll;
  const afterAll: typeof vitest.afterAll;
  const beforeEach: typeof vitest.beforeEach;
  const afterEach: typeof vitest.afterEach;
}

export {};
