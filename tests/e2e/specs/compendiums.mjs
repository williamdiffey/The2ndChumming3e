// Every system compendium opens, has valid document IDs, and its entries load.
// (Regression: 17 packs had IDs like "sr3e-armor-0000" that Foundry rejected on every launch.)
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { fire } from '../flows.mjs';
import { makeTarget } from '../fixtures.mjs';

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

  test("Mr. Johnson's Contacts: built from the book, with working gear and vehicles", async () => {
    await H.resetWorld(page);
    const info = await page.evaluate(async () => {
      const pack = game.packs.get('The2ndChumming3e.sr3e-mr-johnsons-contacts');
      const docs = await pack.getDocuments();
      const guard = await game.actors.importFromCompendium(pack, 'sr3ejohnson00001');
      const s = guard.system, a = s.attributes;
      const link = (s.notes.match(/@UUID\[([^\]]+)\]/) ?? [])[1];
      const rigger = docs.find(d => d.name === 'Security Rigger');
      return {
        characters: docs.filter(d => d.type === 'character').length,
        vehicles: docs.filter(d => d.type === 'vehicle').length,
        guardId: guard.id, live: game.sr3e.isLiveActor(guard),
        stats: [a.body.value, a.quickness.value, a.strength.value, a.intelligence.value, a.willpower.value, a.charisma.value].join(' '),
        essence: a.essence.value, init: `${s.derived.initiative}+${s.derived.initiativeDice}D6`,
        armour: guard.items.get(s.equippedArmor)?.name, gun: guard.items.getName('Browning Max-Power')?.system.loadedRounds,
        etiquette: guard.items.getName('Etiquette')?.system.specialisations,
        merc: docs.find(d => d.name === 'Mercenary')?.notes,
        riggerVCR: rigger.system.derived.vcrRating,
        vehicleNote: docs.find(d => d.name === 'Club Owner').system.notes,
        vehicleResolves: !!(await fromUuid((docs.find(d => d.name === 'Club Owner').system.notes.match(/@UUID\[([^\]]+)\]/) ?? [])[1])),
      };
    });
    assert.equal(info.characters, 62);
    assert.ok(info.vehicles >= 10, `${info.vehicles} vehicles`);
    // Book p.38, columns B Q S I W C (the old data had I/W/C scrambled).
    assert.equal(info.stats, '5 4 4 3 3 2');
    assert.equal(info.essence, 4.15);
    assert.equal(info.init, '3+2D6', 'Boosted Reflexes 1');
    assert.equal(info.armour, 'Light security armor');
    assert.ok(info.gun > 0, 'the pistol is loaded');
    assert.deepEqual(info.etiquette, [{ name: 'Corporate', level: 1 }], 'Etiquette 2 (Corporate 3)');
    assert.equal(info.live, false, 'an imported contact stays out of target lists until marked live');
    assert.equal(info.riggerVCR, 3, 'Vehicle Control Rig 3 sits in the VCR slot');
    assert.match(info.vehicleNote, /Eurocar Westwind/);
    assert.ok(info.vehicleResolves, 'the vehicle link opens a real vehicle');
    // The guard fires his Browning with his Pistols skill: no Default dialog.
    const target = await makeTarget(page);
    const card = await fire(page, info.guardId, target, { weapon: 'Browning Max-Power', faces: H.faces(4, 2) });
    assert.match(card.text, /Pistols 4/);
  });

  test('the startup macros are real scripts (no leftovers from removed files)', async () => {
    const macros = await page.evaluate(() => game.macros.map(m => ({ name: m.name, html: /^\s*</.test(m.command ?? '') })));
    assert.ok(!macros.some(m => /Sample Characters/.test(m.name)), 'no sample-character macros');
    assert.deepEqual(macros.filter(m => m.html), [], 'no macro holds an HTML page');
  });
});
