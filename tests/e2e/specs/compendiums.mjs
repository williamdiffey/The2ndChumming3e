// Every system compendium opens, has valid document IDs, and its entries load.
// (Regression: 17 packs had IDs like "sr3e-armor-0000" that Foundry rejected on every launch.)
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';

let page;

describe('Compendiums', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('every system pack has valid IDs and its first entry loads', async () => {
    const report = await page.evaluate(async () => {
      const out = [];
      for (const pack of game.packs.filter(p => p.metadata.packageName === 'The2ndChumming3e')) {
        const index = await pack.getIndex();
        const bad = index.filter(e => !/^[a-zA-Z0-9]{16}$/.test(e._id)).map(e => e._id);
        let loaded = null;
        if (index.size) loaded = (await pack.getDocument(index.contents[0]._id))?.name ?? 'FAILED';
        out.push({ pack: pack.metadata.name, size: index.size, bad, loaded });
      }
      return out;
    });
    assert.ok(report.length >= 20, `found ${report.length} system packs`);
    for (const r of report) {
      assert.deepEqual(r.bad, [], `${r.pack}: invalid IDs`);
      if (r.size) assert.notEqual(r.loaded, 'FAILED', `${r.pack}: first entry did not load`);
    }
    const sizes = Object.fromEntries(report.map(r => [r.pack, r.size]));
    assert.equal(sizes['sr3e-armor'], 320);
    assert.equal(sizes['sr3e-firearms'], 1051);
    assert.equal(sizes['sr3e-hosts'], 10);
  });

  test('the startup macros are real scripts (no leftovers from removed files)', async () => {
    const macros = await page.evaluate(() => game.macros.map(m => ({ name: m.name, html: /^\s*</.test(m.command ?? '') })));
    assert.ok(!macros.some(m => /Sample Characters/.test(m.name)), 'no sample-character macros');
    assert.deepEqual(macros.filter(m => m.html), [], 'no macro holds an HTML page');
  });
});
