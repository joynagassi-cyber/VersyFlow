import { test } from 'vitest';
import assert from 'node:assert/strict';
import { declaredRoutePaths } from './route-inventory.mjs';
test('resolves multiline, nested, pathless, absolute and self-closing routes', () => {
  const source = `<Routes><Route path="/tabs"><Route\n path="home"\n element={<Home />}\n/><Route element={<Guard />}><Route path="settings" /><Route path="/profile" /></Route></Route><Route path="/family/:id"/><Route path="*" /></Routes>`;
  assert.deepEqual(declaredRoutePaths(source), [
    '/tabs',
    '/tabs/home',
    '/tabs/settings',
    '/profile',
    '/family/:id',
  ]);
});
test('does not mistake comments, text, RouteFallback or element JSX for route declarations', () => {
  assert.deepEqual(
    declaredRoutePaths(
      `// <Route path="/fake" />\nconst x=<RouteFallback/>; const y=<Route path="/real" element={<div title=">"/>}/>;`,
    ),
    ['/real'],
  );
});
