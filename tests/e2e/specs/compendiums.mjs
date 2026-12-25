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

  test('Core Rules Characters: archetypes, sample contacts and dragons from the book', async () => {
    await H.resetWorld(page);
    const info = await page.evaluate(async () => {
      const pack = game.packs.get('The2ndChumming3e.sr3e-core-characters');
      const docs = await pack.getDocuments();
      const folder = name => docs.filter(d => d.folder?.name === name).length;
      const sam = await game.actors.importFromCompendium(pack, docs.find(d => d.name === 'Street Samurai').id);
      const s = sam.system, a = s.attributes;
      const spur = sam.items.get(s.equippedMelee);
      const samPool = game.sr3e.SR3EItem._buildMeleePoolInfo(sam, spur);
      const mage = docs.find(d => d.name === 'Combat Mage');
      const dragon = docs.find(d => d.name === 'Western Dragon');
      const bite = dragon.items.get(dragon.system.equippedMelee);
      const dragonPool = game.sr3e.SR3EItem._buildMeleePoolInfo(dragon, bite);
      const johnson = docs.find(d => d.name === 'Mr. Johnson');
      return {
        archetypes: folder('Archetypes'), contacts: folder('Sample Contacts'), dragons: folder('Dragons'),
        live: game.sr3e.isLiveActor(sam),
        stats: [a.body.value, a.quickness.value, a.strength.value, a.charisma.value, a.intelligence.value, a.willpower.value].join(' '),
        essence: a.essence.value, init: `${s.derived.initiative}+${s.derived.initiativeDice}D6`, nuyen: s.nuyen,
        samSkill: samPool.skillName, samDice: samPool.skillDice,
        mageSpells: mage.items.filter(i => i.type === 'spell').map(i => `${i.name}|${i.system.drain}`),
        rigger: docs.find(d => d.name === 'Vehicle Rigger').system.derived.vcrRating,
        dragon: { init: `${dragon.system.derived.initiative}+${dragon.system.derived.initiativeDice}D6`, armour: dragon.items.get(dragon.system.equippedArmor)?.system.ballistic,
          damage: bite.system.damage, reach: bite.system.reach, skill: dragonPool.skillName, dice: dragonPool.skillDice },
        johnson: { pr: /Professional Rating 3/.test(johnson.system.notes), etiquette: johnson.items.getName('Etiquette')?.system.specialisations },
      };
    });
    assert.deepEqual([info.archetypes, info.contacts, info.dragons], [16, 6, 3]);
    assert.equal(info.live, false, 'an imported archetype stays out of target lists until marked live');
    // CR 75: B 4 (6) Q 6 S 5 (7) C 3 I 6 W 3, E .01, Reaction 6 (11) with Wired Reflexes 2.
    assert.equal(info.stats, '6 6 7 3 6 3');
    assert.equal(info.essence, 0.01);
    assert.equal(info.init, '11+3D6');
    assert.equal(info.nuyen, 1000000);
    assert.match(info.samSkill, /Cyber Implant Combat/, 'spurs roll Cyber Implant Combat (CR 85)');
    assert.equal(info.samDice, 6, 'Cyber Implant Combat 4 + Spurs specialisation 6');
    assert.equal(info.mageSpells.length, 7);
    // Book names are kept; the rules data (drain etc.) comes from the Spells compendium.
    assert.ok(info.mageSpells.some(n => /^Mana Bolt \(F4\)\|.+/.test(n)), `Mana Bolt carries Manabolt's drain: ${info.mageSpells}`);
    assert.equal(info.rigger, 3, 'Vehicle Control Rig 3');
    // CR 268: Western Dragon B 15/8, R 7, INTV 7 + 2D6, Attacks 14D +3 Reach; attacks with Reaction (CR 265).
    assert.deepEqual(info.dragon, { init: '7+2D6', armour: 8, damage: '14D', reach: 3, skill: 'Reaction (critter, SR3 p.265)', dice: 7 });
    assert.ok(info.johnson.pr, 'Karma Pool / Professional Rating in the notes');
    assert.deepEqual(info.johnson.etiquette, [{ name: 'Corporate', level: 4 }], 'Etiquette 4 (Corporate 8)');
  });

  test('29a: Matrix Contacts — the Matrix sourcebook\'s eight contacts, usable in a Matrix Defragged world (MTX 126–128)', async () => {
    await H.resetWorld(page);
    const info = await page.evaluate(async () => {
      const pack = game.packs.get('The2ndChumming3e.sr3e-matrix-contacts');
      const docs = await pack.getDocuments();
      const row = n => { const a = docs.find(d => d.name === n), s = a.system, t = s.attributes;
        return `${t.body.value} ${t.quickness.value} ${t.strength.value} ${t.intelligence.value} ${t.willpower.value} ${t.charisma.value} E${t.essence.value} ${s.derived.initiative}+${s.derived.initiativeDice}D6 CP${s.derived.combatPool}`; };
      const broker = await game.actors.importFromCompendium(pack, docs.find(d => d.name === 'Info Broker').id);
      const sysop = docs.find(d => d.name === 'Security Sysop');
      const otaku = docs.find(d => d.name === 'Otaku');
      return {
        ruleset: game.settings.get('The2ndChumming3e', 'matrixRuleset'),
        names: docs.map(d => d.name).sort(),
        decker: row('Decker'), deckmeister: row('Deckmeister'), pirate: row('Software Pirate'),
        live: game.sr3e.isLiveActor(broker),
        search: broker.items.getName('Computer')?.system.specialisations,
        gun: broker.items.find(i => i.type === 'firearm')?.name,
        sut: sysop.items.getName('Small Unit Tactics')?.system.skillType,
        channels: otaku.items.filter(i => i.system.category === 'Otaku channels').map(i => `${i.name} ${i.system.rating}`).sort(),
        coat: otaku.items.get(otaku.system.equippedArmor)?.name,
        notes: /Karma Pool 2, Professional Rating 2/.test(broker.system.notes) && /Hacking Pool 4 \(6\)/.test(broker.system.notes),
      };
    });
    assert.equal(info.ruleset, 'defragged');
    assert.deepEqual(info.names, ['Decker', 'Deckmeister', 'Info Broker', 'Otaku', 'Researcher', 'Security Sysop', 'Software Pirate', 'Telecommuting Wage Slave']);
    // MTX 126: Decker B3 Q5 S3 I6 (7) W5 C3 E3.9 R5 (6), INIT 5 (6) + 1D6, Combat 8.
    assert.equal(info.decker, '3 5 3 7 5 3 E3.9 6+1D6 CP8');
    // MTX 126: Deckmeister E 4.23 (cybereyes carry 0.5 Essence of options free, CR 61).
    assert.equal(info.deckmeister, '4 4 3 8 5 2 E4.23 6+1D6 CP8');
    // MTX 128: Software Pirate INIT 5 + 3D6, E 2.9.
    assert.equal(info.pirate, '4 5 3 6 6 4 E2.9 5+3D6 CP8');
    assert.equal(info.live, false, 'an imported contact stays out of target lists until marked live');
    assert.deepEqual(info.search, [{ name: 'Search Operations', level: 3 }], 'Computer 4 (Search Operations 7)');
    assert.equal(info.gun, 'Ares Predator II');
    assert.equal(info.sut, 'active', 'Small Unit Tactics is Active (CC 104)');
    assert.deepEqual(info.channels, ['Access 6', 'Control 6', 'Files 5', 'Index 5', 'Slave 3']);
    assert.equal(info.coat, 'Lined coat');
    assert.ok(info.notes, 'Karma Pool / Professional Rating and the Matrix pools are in the notes');
  });

  test('the startup macros are real scripts (no leftovers from removed files)', async () => {
    const macros = await page.evaluate(() => game.macros.map(m => ({ name: m.name, html: /^\s*</.test(m.command ?? '') })));
    assert.ok(!macros.some(m => /Sample Characters/.test(m.name)), 'no sample-character macros');
    assert.deepEqual(macros.filter(m => m.html), [], 'no macro holds an HTML page');
  });
});
