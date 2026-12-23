// Layer 2 entry point: one Foundry server and one browser for every spec.
// Run with `npm run test:e2e` (about a minute; Foundry and Google Chrome must be installed).
import { before, after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { openGM, closeAll, setCurrentTest } from './harness.mjs';

let errors;
before(async () => { ({ errors } = await openGM()); });
beforeEach(t => setCurrentTest(t.name));
after(async () => {
  await closeAll();
});

test('The world loads with no console errors', () => {
  assert.deepEqual(errors, []);
});

await import('./specs/compendiums.mjs');
await import('./specs/ranged.mjs');
await import('./specs/melee.mjs');
await import('./specs/karma.mjs');
await import('./specs/magic.mjs');
await import('./specs/vehicles.mjs');
await import('./specs/matrix.mjs');
await import('./specs/gmtools.mjs');

test('No console errors during the whole run', () => {
  assert.deepEqual(errors, []);
});
