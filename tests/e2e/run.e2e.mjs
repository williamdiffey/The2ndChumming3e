// Layer 2 entry point: one Foundry server and one browser for every spec.
// Run with `npm run test:e2e` (about a minute; Foundry and Google Chrome must be installed).
import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { openGM, closeAll } from './harness.mjs';

let errors;
before(async () => { ({ errors } = await openGM()); });
after(async () => {
  await closeAll();
});

test('The world loads with no console errors', () => {
  assert.deepEqual(errors, []);
});

await import('./specs/ranged.mjs');

test('No console errors during the whole run', () => {
  assert.deepEqual(errors, []);
});
