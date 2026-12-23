// TESTING.md sections 4–5: Combat Pool in the roll dialog, attack → Defend → soak → assign (SR3 pp.109–112, 124).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget } from '../fixtures.mjs';

let page, shooter, target;

/** Fire the Predator at Target. Rigs the attack dice; fills the roll-options fields given. */
async function fire({ attackFaces, combatDice = 0, tn = null }) {
  await H.rig(page, attackFaces);
  const before = await H.messageCount(page);
  await H.start(page, id => game.actors.get(id).items.getName('Ares Predator').rollWeapon(), shooter);
  await H.press(await H.dialog(page, 'Select Target'), 'Confirm');
  await H.press(await H.dialog(page, 'Fire Mode'), 'Confirm Mode');
  const opts = await H.dialog(page, 'Weapon Roll Options');
  if (tn !== null) await opts.locator('#sr-tn').fill(String(tn));
  if (combatDice) await opts.locator('#sr-combat-dice').fill(String(combatDice));
  await H.press(opts, 'Roll');
  return H.nextMessage(page, before);
}

/** Click Defend on an attack card and dodge with `dice` (0 = no dodge). Returns the next card. */
async function defend(attackMsg, { dice = 0, dodgeFaces = [] } = {}) {
  const before = await H.messageCount(page);
  await H.clickInMessage(page, attackMsg.id, '.sr-defend-btn');
  const dlg = await H.dialog(page, 'Dodge');
  if (dice) {
    await dlg.locator('#dg-dice').fill(String(dice));
    await H.rig(page, dodgeFaces);
    await H.press(dlg, 'Dodge');
  } else {
    await H.press(dlg, 'No dodge');
  }
  return H.nextMessage(page, before);
}

/** From a dodge result (or a soak card), roll the soak with the given faces. Returns the result card. */
async function soak(msg, { soakFaces, combatDice = 0, armour = null }) {
  let card = msg;
  if (!/sr-soak-roll-btn/.test(card.html)) {
    const before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-soak-btn');
    card = await H.nextMessage(page, before);
  }
  const root = `#chat [data-message-id="${card.id}"]`;
  if (armour) await page.locator(`${root} .sr-soak-armor-type`).first().selectOption({ label: new RegExp(armour) });
  if (combatDice) await page.locator(`${root} .sr-soak-cpool`).first().fill(String(combatDice));
  await H.rig(page, soakFaces);
  const before = await H.messageCount(page);
  await H.clickInMessage(page, card.id, '.sr-soak-roll-btn');
  return { soakCard: card, result: await H.nextMessage(page, before) };
}

describe('Ranged attack → Defend → soak (SR3 pp.109–112)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  async function fresh() {
    await H.resetWorld(page);
    shooter = await makeShooter(page);
    target  = await makeTarget(page);
  }

  test('4a: Combat Pool is chosen in the roll dialog; over the cap warns but still rolls', async () => {
    await fresh();
    const msg = await fire({ attackFaces: H.faces(11, 4), combatDice: 6 });
    const warns = (await H.notes(page)).filter(n => n.kind === 'warn').map(n => n.msg);
    assert.ok(warns.some(w => /rules maximum is 5/.test(w)), `cap warning, got: ${warns}`);
    assert.match(msg.text, /11 dice vs TN 4/, '5 Pistols (spec) + 6 pool = 11 dice');
    const pool = await page.evaluate(id => game.actors.get(id).system.combatPoolSpent, shooter);
    assert.equal(pool, 6);
  });

  test('5a/5b: the attack card shows base damage and a Defend button; 0 hits = miss', async () => {
    await fresh();
    let msg = await fire({ attackFaces: H.faces(5, 2) });
    assert.match(msg.text, /base damage 9M/);
    assert.match(msg.html, /sr-defend-btn/);
    await fresh();
    msg = await fire({ attackFaces: H.faces(5, 0) });
    assert.match(msg.text, /misses/);
    assert.doesNotMatch(msg.html, /sr-defend-btn/);
  });

  test('5c: the dodge TN is 4, plus wounds (3 Stun boxes = Moderate +2 → 6)', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).update({ 'system.wounds.stun.value': 3 }), target);
    const msg = await fire({ attackFaces: H.faces(5, 2) });
    await H.clickInMessage(page, msg.id, '.sr-defend-btn');
    const dlg = await H.dialog(page, 'Dodge');
    assert.equal(await dlg.locator('#dg-tn').inputValue(), '6');
    await H.press(dlg, 'No dodge');
  });

  test('5e/5f: dodge must EXCEED the attack successes for a clean miss', async () => {
    await fresh();
    let msg = await fire({ attackFaces: H.faces(5, 3) });
    let res = await defend(msg, { dice: 4, dodgeFaces: H.faces(4, 4) });
    assert.match(res.text, /clean miss/i, '4 dodge vs 3 hits');
    await fresh();
    msg = await fire({ attackFaces: H.faces(5, 3) });
    res = await defend(msg, { dice: 3, dodgeFaces: H.faces(3, 3) });
    assert.match(res.text, /Not a clean miss/, '3 vs 3 is not a miss');
    assert.match(res.html, /sr-soak-btn/);
  });

  test('5g/5h: no dodge goes straight to the soak card; TN = Power − ballistic, Impact recomputes', async () => {
    await fresh();
    const msg = await fire({ attackFaces: H.faces(5, 2) });
    const card = await defend(msg, { dice: 0 });
    assert.match(card.html, /sr-soak-roll-btn/, 'soak card posts straight away');
    const root = `#chat [data-message-id="${card.id}"]`;
    assert.equal(await page.locator(`${root} .sr-soak-tn`).first().inputValue(), '4', '9 − 5 ballistic');
    await page.locator(`${root} .sr-soak-armor-type`).first().selectOption({ index: 1 });
    assert.equal(await page.locator(`${root} .sr-soak-tn`).first().inputValue(), '6', '9 − 3 impact');
  });

  test('5i: Combat Pool on the soak adds dice and is spent', async () => {
    await fresh();
    const msg = await fire({ attackFaces: H.faces(5, 2) });
    const card = await defend(msg, { dice: 0 });
    const { result } = await soak(card, { soakFaces: H.faces(6, 0), combatDice: 2 });
    assert.match(result.text, /resists 6 dice/);
    const spent = await page.evaluate(id => game.actors.get(id).system.combatPoolSpent, target);
    assert.equal(spent, 2);
  });

  // Net staging table (SR3 p.110, 123): net = attack − dodge − soak, every 2 = one stage.
  const rows = [
    ['5j', 4, 0, 0, /9D Physical/],
    ['5k', 4, 1, 1, /net 2 → 9S/],
    ['5l', 3, 0, 2, /net 1 → 9M/],
    ['5m', 2, 0, 4, /9L/],
    ['5n', 2, 0, 6, /no damage/i],
    ['5o', 8, 0, 0, /11D/],
  ];
  for (const [id, atk, dodge, res, expected] of rows) {
    test(`${id}: attack ${atk}, dodge ${dodge}, soak ${res}`, async () => {
      await fresh();
      const atkPool = atk > 5 ? atk - 5 : 0;
      const msg = await fire({ attackFaces: H.faces(5 + atkPool, atk), combatDice: atkPool });
      const card = await defend(msg, dodge ? { dice: dodge, dodgeFaces: H.faces(dodge, dodge) } : {});
      const soakPool = res > 4 ? res - 4 : 0;
      const { result } = await soak(card, { soakFaces: H.faces(4 + soakPool, res), combatDice: soakPool });
      assert.match(result.text, expected);
    });
  }

  test('Assign Damage marks the track and posts a Knockdown test (CR 124)', async () => {
    await fresh();
    const msg = await fire({ attackFaces: H.faces(5, 4) });
    const card = await defend(msg, { dice: 1, dodgeFaces: [5] });
    const { result } = await soak(card, { soakFaces: H.faces(4, 1) });
    assert.match(result.text, /net 2 → 9S/);
    const before = await H.messageCount(page);
    await H.clickInMessage(page, result.id, '.sr-assign-damage-btn');
    const kd = await H.nextMessage(page, before);
    const wounds = await page.evaluate(id => game.actors.get(id).system.wounds.physical.value, target);
    assert.equal(wounds, 6, 'Serious = 6 boxes');
    assert.match(kd.text, /Body Test vs TN 4/, '½ Power 9 rounded down');
    assert.match(kd.text, /Needs 4 successes/, 'Serious needs 4');
  });
});
