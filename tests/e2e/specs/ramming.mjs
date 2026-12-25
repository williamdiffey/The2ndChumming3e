// TESTING.md 12i–12l (ramming, SR3 pp.143, 147) and 21a/21b (sustaining on collision resistance
// and on Drain, SR3 p.178).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeRigger, makeCar, makeTarget, makeMage } from '../fixtures.mjs';

let page, rigger, ram, driver, victim, passenger;

/** Click a chat-card button, holding Shift (physical dice) if asked. */
async function clickBtn(msg, selector, { index = 0, shift = false } = {}) {
  await page.evaluate(() => ui.sidebar?.changeTab?.('chat', 'primary'));
  await page.locator(`#chat [data-message-id="${msg.id}"] ${selector}`).nth(index).waitFor({ state: 'attached' });
  await page.evaluate(([id, sel, i, s]) => {
    const b = document.querySelectorAll(`#chat [data-message-id="${id}"] ${sel}`)[i];
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: s }));
  }, [msg.id, selector, index, shift]);
}

/** Rigger's Car rams the victim's Car at 152 vs 300 m/turn with `hits` successes. */
async function rollRam(hits, { defPool = 3 } = {}) {
  await H.rig(page, H.faces(6, hits));
  const before = await H.messageCount(page);
  await page.evaluate(([r, a, d, v, p, dp]) => game.actors.get(r).rollPool(6, 4, 'Ramming — Car', {
    isRammingRoll: true,
    rammingContext: {
      attackerVehicleActorId: a, defenderVehicleActorId: v,
      attackerDriverActorId: r, defenderDriverActorId: d,
      attackerVehicleName: 'Car', defenderVehicleName: 'Van',
      attackerSpeed: 152, defenderSpeed: 300, attackerSoakPool: 3, defenderSoakPool: dp,
      attackerPassengerActorIds: [], defenderPassengerActorIds: [p],
    },
  }), [rigger, ram, driver, victim, passenger, defPool]);
  return H.waitForMessage(page, /collision damage/, { after: before });
}

/** The Van soaks with `succ` successes typed in (physical dice, since TN 15 needs exploding 6s). */
async function vanSoak(ramCard, succ) {
  const before = await H.messageCount(page);
  await clickBtn(ramCard, '.sr-ram-vehicle-soak-btn', { index: 1, shift: true });
  const phys = await H.dialog(page, 'Physical Dice');
  await phys.locator('#phys-successes').fill(String(succ));
  await H.press(phys, 'Confirm');
  return H.waitForMessage(page, /Vehicle Damage Resistance/, { after: before });
}

describe('Ramming and sustaining (SR3 pp.143, 147, 178)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  async function fresh() {
    await H.resetWorld(page);
    rigger    = await makeRigger(page);
    ram       = await makeCar(page, { driverId: rigger });                     // Body 3
    driver    = await makeTarget(page, { name: 'Van Driver' });
    victim    = await makeCar(page, { name: 'Van', driverId: driver });
    passenger = await makeTarget(page, { name: 'Passenger' });                 // Vest: impact 3
  }

  test('12i: 5 successes: collision 15S; the rammer resists 2S, the target 15S', async () => {
    await fresh();
    const card = await rollRam(5);
    assert.match(card.text, /collision damage 15S/);
    assert.match(card.text, /5 successes × Body 3 = Power −15 → 2S \(TN minimum 2\)/);
    assert.match(card.text, /Car: Resist Damage \(2S, TN 2\)/);
    assert.match(card.text, /Van: Resist Damage \(15S, TN 15\)/);
  });

  test('12j/12k/21a: the Van stages to Moderate: Crash Test note, occupants at 15M; a belted passenger with impact 3 resists 12L, no sustaining +2', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).update({ 'system.sustainedSpells': 1 }), passenger);
    const soak = await vanSoak(await rollRam(5), 2);
    assert.match(soak.text, /15S.*staged down to.*15M Physical/);
    assert.match(soak.text, /Van took damage from the ram: its driver must make a Crash Test/);
    assert.match(soak.text, /Van Driver \(Driver\): Resist Damage \(15M/);
    assert.match(soak.text, /Passenger: Resist Passenger Damage \(15M/);
    await clickBtn(soak, '.sr-ram-passenger-resist-btn', { index: 1 });
    const dlg = await H.dialog(page, 'Passenger: Collision Damage');
    assert.equal(await dlg.locator('#rp-imp').inputValue(), '3', 'impact armour from the vest');
    await dlg.locator('#rp-belt').check();
    await H.rig(page, H.faces(4, 0));
    const before = await H.messageCount(page);
    await H.press(dlg, 'Roll');
    const res = await H.waitForMessage(page, /Resist Collision Damage/, { after: before });
    assert.match(res.text, /Resist Collision Damage \(12L\)/);
    assert.match(res.text, /vs TN 12\b/, 'sustaining adds nothing to Damage Resistance');
  });

  test('12l: the Van soaks everything: no damage to its occupants, no occupant buttons', async () => {
    await fresh();
    // 6 successes take 15S to nothing, so the Van needs 6 soak dice: no more successes than dice.
    const soak = await vanSoak(await rollRam(5, { defPool: 6 }), 6);
    assert.match(soak.text, /completely soaked/);
    assert.match(soak.text, /no damage, so its driver and passengers take none/);
    assert.doesNotMatch(soak.html, /sr-ram-passenger-resist-btn/);
  });

  test('21b: sustaining a spell adds +2 to the Drain TN', async () => {
    await H.resetWorld(page);
    const mage = await makeMage(page);
    await makeTarget(page);
    await page.evaluate(id => game.actors.get(id).update({ 'system.sustainedSpells': 1 }), mage);
    await H.rig(page, H.faces(4, 3));
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).items.getName('Manabolt').rollSpell(), mage);
    await H.press(await H.dialog(page, 'Cast Manabolt'), 'Next');
    await H.press(await H.dialog(page, 'Select Target'), 'Confirm');
    await H.press(await H.dialog(page, 'Spell Pool'), 'Confirm');
    const cast = await H.waitForMessage(page, /successes/, { after: before });
    before = await H.messageCount(page);
    await H.clickInMessage(page, cast.id, '.sr-drain-btn');
    const drain = await H.nextMessage(page, before);
    assert.match(drain.text, /TN 4/, '⌊4 ÷ 2⌋ = 2, +2 for 1 sustained spell');
  });
});
