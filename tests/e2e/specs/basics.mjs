// TESTING.md sections 1–6, 9b, 10 and 11e: Rule of One, sustaining vs Spell Resistance,
// defaulting, the AoE roll dialog, the Defend dialog's ✕, damage overflow, troll reach,
// initiative and area spells.
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget, makeMage, makeRigger, makeCar } from '../fixtures.mjs';

let page;
const SMG = { name: 'Uzi III', type: 'firearm', system: { damage: '6M', category: 'SMG', mode: 'SA/BF', ammunition: '24(c)', loadedRounds: 24, loadedAmmoType: 'regular' } };
const warns = async () => (await H.notes(page)).filter(n => n.kind === 'warn').map(n => n.msg).join(' | ');

/** Fire the Shooter's SMG (no SMG skill) and choose a defaulting option. Returns the roll-options dialog. */
async function fireSMG(shooter, choose) {
  await H.start(page, id => game.actors.get(id).items.getName('Uzi III').rollWeapon(), shooter);
  await H.press(await H.dialog(page, 'Select Target'), 'Confirm');
  await H.press(await H.dialog(page, 'Fire Mode'), 'Confirm Mode');
  const def = await H.dialog(page, 'Defaulting');
  await choose(def);
  await H.press(def, 'Confirm');
  return H.dialog(page, 'Weapon Roll Options');
}

describe('Basics: Rule of One, defaulting, damage, initiative (SR3 pp.38, 84–87, 101, 125–126)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('1a/1b/1c: Rule of One only when every die shows 1; no SR4 glitch (SR3 p.38)', async () => {
    await H.resetWorld(page);
    const t = await makeTarget(page);
    await H.rig(page, [1]);
    let before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollPool(1, 4, 'Body'), t);
    let card = await H.nextMessage(page, before);
    assert.match(card.text, /RULE OF ONE/);
    await H.rig(page, [1, 3]);
    before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollPool(2, 4, 'Body'), t);
    card = await H.nextMessage(page, before);
    assert.doesNotMatch(card.text, /RULE OF ONE|glitch/i);
    // 1c: four 1s out of six dice is nothing special any more.
    await H.rig(page, [1, 1, 1, 1, 3, 2]);
    before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollPool(6, 4, 'Body'), t);
    card = await H.nextMessage(page, before);
    assert.doesNotMatch(card.text, /RULE OF ONE|glitch/i);
    assert.match(card.text, /1s: 4/);
  });

  test('2c: sustaining a spell adds nothing to Spell Resistance (SR3 p.183)', async () => {
    await H.resetWorld(page);
    const mage = await makeMage(page);
    await page.evaluate(id => game.actors.get(id).update({ 'system.sustainedSpells': 1 }), mage);
    const caster = await makeMage(page);
    await page.evaluate(id => game.actors.get(id).update({ name: 'Caster' }), caster);
    await H.rig(page, H.faces(4, 3));
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).items.getName('Manabolt').rollSpell(), caster);
    await H.press(await H.dialog(page, 'Cast Manabolt'), 'Next');
    const sel = await H.dialog(page, 'Select Target');
    await sel.locator(`input[name="target-actor"][value="${mage}"]`).check();
    await H.press(sel, 'Confirm');
    await H.press(await H.dialog(page, 'Spell Pool'), 'Confirm');
    const cast = await H.waitForMessage(page, /successes/, { after: before });
    before = await H.messageCount(page);
    await H.clickInMessage(page, cast.id, '.sr-spell-soak-btn');
    const resist = await H.nextMessage(page, before);
    assert.match(resist.text, /Force 4/);
    await H.rig(page, H.faces(5, 0));
    before = await H.messageCount(page);
    await H.clickInMessage(page, resist.id, '.sr-spell-resist-roll-btn');
    const rolled = await H.nextMessage(page, before);
    assert.match(rolled.text, /vs TN 4/, 'no +2 for sustaining on Spell Resistance');
  });

  test('3b: defaulting to a skill: full rating, +2 TN, pool capped at half (SR3 pp.84–85)', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page, { extraItems: [SMG] });
    await makeTarget(page);
    const opts = await fireSMG(shooter, async d => {
      await d.locator('#def-mode').selectOption('skill');
      const v = await d.locator('#def-skill option', { hasText: 'Pistols 4 →' }).first().getAttribute('value');
      await d.locator('#def-skill').selectOption(v);
    });
    assert.match(await opts.innerText(), /Defaulting \+2/);
    assert.equal(await opts.locator('#sr-tn').inputValue(), '6', '4 + 2');
    await opts.locator('#sr-combat-dice').fill('3');
    await H.clearNotes(page);
    await H.rig(page, H.faces(7, 2));
    const before = await H.messageCount(page);
    await H.press(opts, 'Roll');
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /7 dice vs TN 6/, 'Pistols 4 (full rating) + 3 pool');
    assert.match(await warns(), /maximum is 2/);
  });

  test('3c: defaulting to the linked attribute: +4 TN, no Combat Pool (SR3 p.85)', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page, { extraItems: [SMG] });
    await makeTarget(page);
    const opts = await fireSMG(shooter, async d => { await d.locator('#def-mode').selectOption('attribute'); });
    assert.match(await opts.innerText(), /No Combat Pool when defaulting to an attribute/);
    assert.equal(await opts.locator('#sr-tn').inputValue(), '8', '4 + 4');
    await H.rig(page, H.faces(5, 1));
    const before = await H.messageCount(page);
    await H.press(opts, 'Roll');
    assert.match((await H.nextMessage(page, before)).text, /5 dice vs TN 8/, 'Quickness 5');
  });

  test('3e: a rigger with a VCR can default a vehicle skill to Reaction at +2 (SR3 p.301)', async () => {
    await H.resetWorld(page);
    const rigger = await makeRigger(page);
    await page.evaluate(id => game.actors.get(id).items.getName('Car').delete(), rigger);
    const car = await makeCar(page, { driverId: rigger });
    await H.start(page, id => {
      const Sheet = Object.values(CONFIG.Actor.sheetClasses.vehicle).map(s => s.cls).find(c => c.runDrivingTest);
      return Sheet.runDrivingTest(game.actors.get(id));
    }, car);
    const def = await H.dialog(page, 'Defaulting');
    assert.match(await def.locator('#def-mode').innerText(), /Reaction via VCR 1 \(\+2 TN/);
    await H.press(def, 'Cancel');
  });

  test('4a2: the grenade roll dialog has the Combat Pool box too', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page);
    await H.start(page, id => game.sr3e.SR3EItem._promptWeaponRollOptionsAoE('10S', game.actors.get(id), { throwDistance: 5, skill: { allowPool: true, poolCap: 4, pool: 4 } }), shooter);
    const d = await H.dialog(page, 'Roll Options');
    assert.equal(await d.locator('#sr-combat-dice').count(), 1);
    await H.press(d, 'Cancel');
  });

  test('5d: closing the Defend dialog with ✕ leaves Defend clickable', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page);
    await makeTarget(page);
    await H.rig(page, H.faces(5, 2));
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).items.getName('Ares Predator').rollWeapon(), shooter);
    await H.press(await H.dialog(page, 'Select Target'), 'Confirm');
    await H.press(await H.dialog(page, 'Fire Mode'), 'Confirm Mode');
    await H.press(await H.dialog(page, 'Weapon Roll Options'), 'Roll');
    const attack = await H.nextMessage(page, before);
    await H.clickInMessage(page, attack.id, '.sr-defend-btn');
    const dlg = await H.dialog(page, 'Dodge');
    await dlg.locator('[data-action="close"]').click();
    await dlg.waitFor({ state: 'detached' });
    const btn = page.locator(`#chat [data-message-id="${attack.id}"] .sr-defend-btn`).first();
    assert.equal(await btn.isDisabled(), false);
    await H.clickInMessage(page, attack.id, '.sr-defend-btn');
    await H.press(await H.dialog(page, 'Dodge'), 'No dodge');
  });

  test('6a: Stun past the track overflows into Physical (SR3 p.125)', async () => {
    await H.resetWorld(page);
    const t = await makeTarget(page);
    await page.evaluate(id => game.actors.get(id).update({ 'system.wounds.stun.value': 9 }), t);
    await H.pressHandler(page, 'SR3EActor.handleAssignDamage', { actorId: t, boxes: 3, track: 'stun' });
    await H.handlerDone(page);
    const w = await H.actorData(page, t, a => [a.system.wounds.stun.value, a.system.wounds.physical.value]);
    assert.deepEqual(w, [10, 2]);
  });

  test('6b: dead only when Physical overflow exceeds Body (SR3 p.126)', async () => {
    await H.resetWorld(page);
    const t = await makeTarget(page);
    await page.evaluate(id => game.actors.get(id).update({ 'system.wounds.physical.value': 10, 'system.wounds.overflow.value': 4 }), t);
    await page.waitForTimeout(500);
    assert.equal(await H.actorData(page, t, a => a.statuses.has('dead')), false, 'overflow 4 = Body 4');
    await page.evaluate(id => game.actors.get(id).update({ 'system.wounds.overflow.value': 5 }), t);
    await page.waitForFunction(id => game.actors.get(id).statuses.has('dead'), t, { timeout: 5_000 });
  });

  test('9b: a troll gets +1 reach; the longer reach takes −1 TN (SR3 p.122)', async () => {
    await H.resetWorld(page);
    const atk = await makeTarget(page, { name: 'Human', unarmed: 3 });
    const troll = await makeTarget(page, { name: 'Troll', unarmed: 3, extra: { metatype: 'Troll' } });
    const before = await H.messageCount(page);
    await H.start(page, id => game.sr3e.SR3EItem.rollMeleeAttack(game.actors.get(id), game.sr3e.SR3EItem._unarmedWeapon()), atk);
    const sel = await H.dialog(page, 'Select Target');
    await sel.locator(`input[name="target-actor"][value="${troll}"]`).check();
    await H.press(sel, 'Confirm');
    await H.press(await H.dialog(page, 'Called Shot'), 'Confirm');
    const card = await H.waitForMessage(page, /sr-melee-roll-btn/, { after: before });
    const root = `#chat [data-message-id="${card.id}"]`;
    assert.equal(await page.locator(`${root} .sr-melee-atk-tn`).first().inputValue(), '4');
    assert.equal(await page.locator(`${root} .sr-melee-def-tn`).first().inputValue(), '3', 'the troll\'s reach');
  });

  test('10b: VCR initiative is REA base + 2 × VCR, (1 + VCR)d6 (SR3 p.301)', async () => {
    await H.resetWorld(page);
    const rigger = await makeRigger(page);
    const car = await makeCar(page, { driverId: rigger });
    await page.evaluate(id => game.actors.get(id).update({ 'system.controlMode': 'vcr' }), car);
    await H.rig(page, [3, 4]);
    const before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollInitiative(), car);
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /REA base 5 \+ VCR 1 = 7 base/);
    assert.match(card.text, /\+ 2d6/);
  });

  test('10c: AR mode uses meat initiative with wired reflexes (MD p.10)', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page, { extraItems: [
      { name: 'Wired Reflexes', type: 'cyberware', system: { rating: 1, bonusRea: 2, bonusInitDice: 1, essenceCost: 2 } },
    ] });
    await page.evaluate(id => game.actors.get(id).update({ 'system.matrixUserMode': 'AR' }), shooter);
    await H.rig(page, [3, 4]);
    const before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollInitiative(), shooter);
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /\b7\b/, 'Reaction 5 + 2');
    assert.match(card.text, /2d6/);
  });

  test('11e: an area elemental spell goes straight to soak (no dodge, SR3 p.196)', async () => {
    await H.resetWorld(page);
    const mage = await makeMage(page);
    await page.evaluate(id => game.actors.get(id).items.getName('Flamethrower').update({ 'system.range': 'LOS (A)' }), mage);
    const target = await makeTarget(page);
    await H.rig(page, H.faces(4, 3));
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).items.getName('Flamethrower').rollSpell(), mage);
    await H.press(await H.dialog(page, 'Cast Flamethrower'), 'Next');
    const multi = await H.dialog(page, 'Select Target(s)');
    await multi.locator(`input[name="target-actor"][value="${target}"]`).check();
    await H.press(multi, 'Cast');
    await H.press(await H.dialog(page, 'Spell Pool'), 'Confirm');
    const card = await H.waitForMessage(page, /successes/, { after: before });
    before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-defend-btn');
    const next = await H.nextMessage(page, before);
    assert.match(next.html, /sr-soak-roll-btn/, 'the soak card, no Dodge dialog');
  });
});
