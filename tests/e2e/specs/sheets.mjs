// TESTING.md sections 14 (Karma advancement), 16 (martial arts) and the sheet parts of 22 (Karma Pool).
import { describe, test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';

let page;
const attrs = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { base: v }]));

async function makeChar({ name = 'Advancer', type = 'character', metatype = 'human', a = {}, karma = 100, karmaPool = 0, items = [] } = {}) {
  return H.createActor(page, {
    name, type,
    system: {
      metatype, karma, karmaPool,
      attributes: attrs({ body: 4, quickness: 4, strength: 5, charisma: 3, intelligence: 4, willpower: 4, ...a }),
    },
    items,
  });
}

/** Click a sheet button by its data-action (it may sit on a tab that isn't showing). */
async function sheetAction(actorId, action, extra = '') {
  const sheet = await H.openSheet(page, actorId);
  await sheet.locator(`[data-action="${action}"]${extra}`).first().dispatchEvent('click');
  return sheet;
}

/** Open the Spend Karma calculator; return { dlg, row(value) → { text, cost } }. */
async function calculator(actorId) {
  await sheetAction(actorId, 'spendKarmaCalculator');
  const dlg = await H.dialog(page, 'Spend Karma');
  const row = async value => {
    const lbl = dlg.locator('label').filter({ has: page.locator(`input[value="${value}"]`) });
    return { text: (await lbl.innerText()).replace(/\s+/g, ' '), cost: Number(await lbl.locator('input').getAttribute('data-cost')) };
  };
  const choose = async value => { await dlg.locator(`input[value="${value}"]`).check(); await H.press(dlg, 'Spend Karma'); };
  return { dlg, row, choose };
}

const sys = (id, fn) => H.actorData(page, id, fn);
const skillId = (actorId, name) => sys(actorId, `a => a.items.getName(${JSON.stringify(name)}).id`);

describe('Sheets: Karma advancement, martial arts, Karma Pool', () => {
  before(async () => { ({ page } = await H.openGM()); });
  beforeEach(async () => { await H.resetWorld(page); });

  test('14a: Human Strength 6 → 7 costs 21 (3 × 7, above the racial limit of 6)', async () => {
    const id = await makeChar({ a: { strength: 6 } });
    const c = await calculator(id);
    const r = await c.row('attr:strength');
    assert.equal(r.cost, 21);
    assert.match(r.text, /above racial limit 6: ×3/);
    await c.choose('attr:strength');
    await page.waitForFunction(i => game.actors.get(i).system.attributes.strength.base === 7, id);
    assert.equal(await sys(id, a => a.system.karma), 79);
  });

  test('14b: Human Strength 9 → 10 is flagged over the Attribute Maximum 9 and warns when bought', async () => {
    const id = await makeChar({ a: { strength: 9 } });
    const c = await calculator(id);
    assert.match((await c.row('attr:strength')).text, /⚠ Strength \(over Attribute Maximum 9\)/);
    await c.choose('attr:strength');
    await page.waitForFunction(i => game.actors.get(i).system.attributes.strength.base === 10, id);
    assert.ok((await H.notes(page)).some(n => /above the Attribute Maximum of 9/.test(n.msg)));
  });

  test('14c: Troll Body 10 → 11 costs 22; 11 → 12 costs 36', async () => {
    const id = await makeChar({ metatype: 'troll', a: { body: 10 } });
    let c = await calculator(id);
    assert.equal((await c.row('attr:body')).cost, 22);
    await c.choose('attr:body');
    await page.waitForFunction(i => game.actors.get(i).system.attributes.body.base === 11, id);
    c = await calculator(id);
    assert.equal((await c.row('attr:body')).cost, 36);
    await H.press(c.dlg, 'Cancel');
  });

  test('14f: adding a spec past the linked Attribute is flagged and warns', async () => {
    const id = await makeChar({ a: { strength: 2 }, items: [
      { name: 'Clubs', type: 'skill', system: { rating: 3, category: 'Combat skills', skillName: 'Clubs', linkedAttribute: 'strength',
        specialisations: [{ name: 'Batons', level: 1 }, { name: 'Saps', level: 1 }] } },
    ] });
    const sk = await skillId(id, 'Clubs');
    const c = await calculator(id);
    assert.match((await c.row(`skill:${sk}:addspec`)).text, /⚠ Clubs \+ specialisation \(already 2, max 2\)/);
    await c.choose(`skill:${sk}:addspec`);
    const nd = await H.dialog(page, 'New Specialisation');
    await nd.locator('#new-spec-name').fill('Blackjack');
    await H.press(nd, 'Add');
    await page.waitForFunction(i => game.actors.get(i).items.getName('Clubs').system.specialisations.length === 3, id);
    assert.ok((await H.notes(page)).some(n => /3 specialisations; the maximum is the linked Attribute \(2\)/.test(n.msg)));
  });

  test('14g: raising a spec above 2 × base is flagged and warns', async () => {
    const id = await makeChar({ items: [
      { name: 'Clubs', type: 'skill', system: { rating: 3, category: 'Combat skills', skillName: 'Clubs', linkedAttribute: 'strength',
        specialisations: [{ name: 'Batons', level: 3 }] } },
    ] });
    const sk = await skillId(id, 'Clubs');
    const c = await calculator(id);
    const r = await c.row(`skill:${sk}:improvespec:0`);
    assert.match(r.text, /⚠ Clubs — Batons \(over max 6\)/);
    assert.match(r.text, /6 → 7 dice/);
    await c.choose(`skill:${sk}:improvespec:0`);
    await page.waitForFunction(i => game.actors.get(i).items.getName('Clubs').system.specialisations[0].level === 4, id);
    assert.ok((await H.notes(page)).some(n => /7 is above the maximum of 6/.test(n.msg)));
  });

  test('14h: the item sheet spec level goes past Lv2 and marks levels over the maximum ⚠', async () => {
    const id = await makeChar({ items: [
      { name: 'Clubs', type: 'skill', system: { rating: 3, category: 'Combat skills', skillName: 'Clubs', linkedAttribute: 'strength',
        specialisations: [{ name: 'Batons', level: 1 }] } },
    ] });
    const sk = await skillId(id, 'Clubs');
    await page.evaluate(([a, i]) => game.actors.get(a).items.get(i).sheet.render(true), [id, sk]);
    const sel = page.locator(`.application.sheet[id*="${sk}"] .spec-level-select`).first();
    await sel.waitFor({ state: 'attached' });
    const opts = await sel.locator('option').allInnerTexts();
    assert.deepEqual(opts.map(o => o.trim()), ['Lv1 (4 dice)', 'Lv2 (5 dice)', 'Lv3 (6 dice)', '⚠ Lv4 (7 dice)']);
    await sel.selectOption('3');
    await page.waitForFunction(([a, i]) => game.actors.get(a).items.get(i).system.specialisations[0].level === 3, [id, sk]);
  });

  test('16a/16e/16g: a Martial Arts style is a free-text combat skill linked to Strength, with maneuver specs', async () => {
    const id = await makeChar({ items: [
      { name: 'Martial Arts', type: 'skill', system: { rating: 5, category: 'Martial Arts', skillType: 'active' } },
    ] });
    const sk = await skillId(id, 'Martial Arts');
    await page.evaluate(([a, i]) => game.actors.get(a).items.get(i).sheet.render(true), [id, sk]);
    const sheet = page.locator(`.application.sheet[id*="${sk}"]`).first();
    await sheet.waitFor({ state: 'visible' });
    const text = await sheet.innerText();
    assert.match(text, /\bStyle\b/i);
    assert.match(text, /Custom martial arts styles are allowed \(Cannon Companion p\.88\)\. This is a combat skill\./);
    // A custom style name saves and renames the item.
    await sheet.locator('.skill-freeform-name').fill('Drunken Troll Fist');
    await sheet.locator('.skill-freeform-name').dispatchEvent('change');
    await page.waitForFunction(([a, i]) => game.actors.get(a).items.get(i).name === 'Drunken Troll Fist', [id, sk]);
    const item = await sys(id, `a => { const s = a.items.get(${JSON.stringify(sk)}).system; return { n: s.skillName, l: s.linkedAttribute }; }`);
    assert.deepEqual(item, { n: 'Drunken Troll Fist', l: 'strength' });
    // It's used for unarmed combat (16b) like a book style.
    const info = await page.evaluate(async a => {
      const I = game.sr3e.SR3EItem; const actor = game.actors.get(a);
      return I._buildMeleePoolInfo(actor, I._unarmedWeapon());
    }, id);
    assert.match(JSON.stringify(info), /Drunken Troll Fist/);
    // A maneuver specialisation (custom, since a custom style has no list).
    await sheet.locator('#spec-add-btn').dispatchEvent('click');
    const dlg = await H.dialog(page, 'Add Specialisation');
    await dlg.locator('#new-spec-name').fill('MN: Kick');
    await H.press(dlg, 'Add');
    await page.waitForFunction(([a, i]) => game.actors.get(a).items.get(i).system.specialisations?.[0]?.name === 'MN: Kick', [id, sk]);
  });

  test('16g: a book style offers its maneuvers as specialisations', async () => {
    const id = await makeChar({ items: [
      { name: 'MA:Karate', type: 'skill', system: { rating: 5, category: 'Martial Arts', skillName: 'MA:Karate', linkedAttribute: 'strength', skillType: 'active' } },
    ] });
    const sk = await skillId(id, 'MA:Karate');
    await page.evaluate(([a, i]) => game.actors.get(a).items.get(i).sheet.render(true), [id, sk]);
    const sheet = page.locator(`.application.sheet[id*="${sk}"]`).first();
    await sheet.locator('#spec-add-btn').dispatchEvent('click');
    const dlg = await H.dialog(page, 'Add Specialisation');
    await dlg.locator('#spec-select').selectOption('MN:Kick Attack');
    await H.press(dlg, 'Add');
    await page.waitForFunction(([a, i]) => game.actors.get(a).items.get(i).system.specialisations?.[0]?.name === 'MN:Kick Attack', [id, sk]);
  });

  test('16f: a custom Martial Arts Knowledge skill saves and is listed with Knowledge Skills', async () => {
    const id = await makeChar({ items: [
      { name: 'Martial Arts Knowledge', type: 'skill', system: { rating: 3, category: 'Martial Arts Knowledge', skillType: 'knowledge' } },
    ] });
    const sk = await skillId(id, 'Martial Arts Knowledge');
    await page.evaluate(([a, i]) => game.actors.get(a).items.get(i).sheet.render(true), [id, sk]);
    const sheet = page.locator(`.application.sheet[id*="${sk}"]`).first();
    await sheet.locator('.skill-freeform-name').fill('Sumo History');
    await sheet.locator('.skill-freeform-name').dispatchEvent('change');
    await page.waitForFunction(([a, i]) => game.actors.get(a).items.get(i).name === 'Sumo History', [id, sk]);
    await page.evaluate(([a, i]) => game.actors.get(a).items.get(i).sheet.close(), [id, sk]);
    const actorSheet = await H.openSheet(page, id);
    const skillsTab = await actorSheet.locator('.tab[data-tab="skills"]').innerHTML();
    const kStart = skillsTab.indexOf('Knowledge Skills');
    assert.ok(kStart >= 0, 'there is a Knowledge Skills section');
    assert.ok(skillsTab.indexOf('Sumo History', kStart) > kStart, 'listed under Knowledge Skills');
    assert.equal(skillsTab.slice(0, kStart).indexOf('Sumo History'), -1, 'not among the Active skills');
    // Never used in combat: unarmed defaults instead of using the knowledge skill.
    const info = await page.evaluate(a => {
      const I = game.sr3e.SR3EItem; const actor = game.actors.get(a);
      return I._buildMeleePoolInfo(actor, I._unarmedWeapon());
    }, id);
    assert.equal(info.isDefault, true);
    assert.equal(info.skillName, 'Unarmed Combat');
  });

  test('16h: Karma costs: the Martial Arts style costs as Active, MA Knowledge as Knowledge', async () => {
    const id = await makeChar({ a: { strength: 5, intelligence: 5 }, items: [
      { name: 'MA:Karate', type: 'skill', system: { rating: 3, category: 'Martial Arts', skillName: 'MA:Karate', linkedAttribute: 'strength', skillType: 'active' } },
      { name: 'Karate Lore', type: 'skill', system: { rating: 3, category: 'Martial Arts Knowledge', skillName: 'Karate Lore', linkedAttribute: 'intelligence', skillType: 'knowledge' } },
    ] });
    const ma = await skillId(id, 'MA:Karate');
    const kn = await skillId(id, 'Karate Lore');
    const c = await calculator(id);
    assert.equal((await c.row(`skill:${ma}:rating`)).cost, 6, 'Active: 1.5 × 4');
    assert.equal((await c.row(`skill:${kn}:rating`)).cost, 4, 'Knowledge: 1 × 4');
    await H.press(c.dlg, 'Cancel');
  });

  test('22c: skill and attribute roll dialogs offer Extra Karma dice and no Combat Pool', async () => {
    const id = await makeChar({ karmaPool: 5, items: [
      { name: 'Clubs', type: 'skill', system: { rating: 4, category: 'Combat skills', skillName: 'Clubs', linkedAttribute: 'strength' } },
    ] });
    // Attribute roll: Strength 5 + 2 Karma dice.
    await sheetAction(id, 'rollAttr', '[data-attr="strength"]');
    let dlg = await H.dialog(page, 'Roll Options');
    assert.equal(await dlg.locator('#sr-combat-dice').count(), 0);
    await dlg.locator('#sr-karma-dice').fill('2');
    await H.rig(page, H.faces(7, 2));
    let before = await H.messageCount(page);
    await H.press(dlg, 'Roll');
    let msg = await H.nextMessage(page, before);
    assert.match(msg.text, /7 dice/);
    assert.match(msg.text, /bought 2 extra dice \(3 Karma\)/);
    // Skill roll: Clubs 4 + 1 Karma die.
    const sk = await skillId(id, 'Clubs');
    await sheetAction(id, 'rollSkill', `[data-item-id="${sk}"]`);
    dlg = await H.dialog(page, 'Roll Skill');
    assert.equal(await dlg.locator('#sr-combat-dice').count(), 0);
    await dlg.locator('#sr-karma-dice').fill('1');
    await H.rig(page, H.faces(5, 1));
    before = await H.messageCount(page);
    await H.press(dlg, 'Roll');
    msg = await H.nextMessage(page, before);
    assert.match(msg.text, /5 dice/);
    assert.equal(await sys(id, a => a.system.karmaPoolSpent), 4, '3 + 1');
  });

  test('22o: the sheet ↺ refreshes spent Karma; burned points stay gone', async () => {
    const id = await makeChar({ karmaPool: 4 });
    await page.evaluate(i => game.actors.get(i).update({ 'system.karmaPoolSpent': 3 }), id);
    await sheetAction(id, 'refreshKarmaPool');
    await page.waitForFunction(i => game.actors.get(i).system.karmaPoolSpent === 0, id);
    assert.equal(await sys(id, a => a.system.karmaPool), 4);
  });

  test('NPCs are characters: an old NPC becomes a character with the same id, and "Create Actor" offers no NPC type', async () => {
    const old = await page.evaluate(async () => {
      const a = await Actor.create({ name: 'Old NPC', type: 'npc', system: { karmaPool: 2, attributes: { body: { base: 5, value: 5 } } } });
      await a.createEmbeddedDocuments('Item', [{ name: 'Knife', type: 'melee', system: { damage: '(STR)L' } }]);
      await a.setFlag('The2ndChumming3e', 'isTemplate', false);
      const converted = await game.sr3e.migrateNpcActors();
      const b = game.actors.get(a.id);
      return { converted, type: b.type, karmaPool: b.system.karmaPool, body: b.system.attributes.body.base, armourField: 'equippedArmor' in b.system,
        items: b.items.map(i => i.name), live: game.sr3e.isLiveActor(b) };
    });
    // Same id, same data and items, now with the character fields (e.g. worn armour).
    assert.deepEqual(old, { converted: 1, type: 'character', karmaPool: 2, body: 5, armourField: true, items: ['Knife'], live: true });
    await H.start(page, () => Actor.implementation.createDialog());
    const dlg = await H.dialog(page, 'Create');
    const types = await dlg.locator('select[name="type"] option').evaluateAll(os => os.map(o => o.value));
    assert.ok(types.includes('character'), types.join());
    assert.ok(!types.includes('npc'), `NPC is not offered: ${types.join()}`);
    await dlg.locator('[data-action="close"]').first().click();
  });

  test('22p: an NPC keeps a Karma Pool set on its sheet, and its rolls get the 🍀 button', async () => {
    const id = await makeChar({ name: 'Ganger' });   // NPCs are characters no player owns
    const sheet = await H.openSheet(page, id);
    const field = sheet.locator('.pool-total-input[data-mod-field="system.karmaPool"]').first();
    await field.evaluate(el => { el.value = '3'; el.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForFunction(i => game.actors.get(i).system.karmaPool === 3, id);
    await H.rig(page, H.faces(4, 1));
    const before = await H.messageCount(page);
    await page.evaluate(i => game.actors.get(i).rollPool(4, 4, 'Test'), id);
    const msg = await H.nextMessage(page, before);
    assert.match(msg.html, /sr-karma-btn/);
  });
});
