// Layer 2 entry point: one Foundry server and one browser for every spec.
// Run with `npm run test:e2e` (a few minutes; needs the installed Foundry and Playwright's
// chromium-headless-shell). SR3E_SPECS=melee,karma runs only those spec files.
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

const SPECS = ['compendiums', 'basics', 'ranged', 'melee', 'karma', 'magic', 'ammo', 'knockdown', 'fulldefense',
  'vehicles', 'matrix', 'gmtools','sheets','tooltips','ramming','explosions','players','physical',
  // Last: switches the world to the Orthodox Matrix ruleset and back (reloads the page).
  'orthodox'];
// Specs that need the game canvas run only with SR3E_CANVAS=1 (npm run test:e2e:canvas).
if (process.env.SR3E_CANVAS) SPECS.push('canvas');
const only = process.env.SR3E_SPECS?.split(',').map(x => x.trim()).filter(Boolean);
for (const name of SPECS) if (!only || only.includes(name)) await import(`./specs/${name}.mjs`);

test('No console errors during the whole run', () => {
  assert.deepEqual(errors, []);
});
