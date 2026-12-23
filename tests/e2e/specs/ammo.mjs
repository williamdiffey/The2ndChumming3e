// TESTING.md section 7: ammunition types, short bursts and vehicle targets (SR3 pp.115–116, 149).
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget, makeRigger, makeCar } from '../fixtures.mjs';
import { fire, defend, cardInput, soak, assign } from '../flows.mjs';

let page;

/** Fresh Shooter (Predator loaded with `ammo`) and Target. */
async function setup(ammo, { weapon = {} } = {}) {
  await H.resetWorld(page);
  const shooter = await makeShooter(page);
  await page.evaluate(([id, a, w]) => game.actors.get(id).items.getName('Ares Predator').update({ 'system.loadedAmmoType': a, ...w }),
    [shooter, ammo, weapon]);
  const target = await makeTarget(page);
  return { shooter, target };
}

/** Fire with 2 hits and go straight to the soak card. */
async function toSoak(shooter, target, opts = {}) {
  const attack = await fire(page, shooter, target, { faces: H.faces(5, 2), ...opts });
  return { attack, soakCard: await defend(page, attack) };
}

describe('Ammunition and fire modes (SR3 pp.115–116, 149)', () => {
  before(async () => { ({ page } = await H.openGM()); });
  after(async () => { await page.evaluate(() => game.settings.set('The2ndChumming3e', 'trackAmmo', false)); });

  test('7a: APDS halves ballistic armour, rounding down (5 → 2)', async () => {
    const { shooter, target } = await setup('apds');
    const { soakCard } = await toSoak(shooter, target);
    assert.match(soakCard.text, /APDS/);
    assert.equal(await cardInput(page, soakCard, '.sr-soak-tn'), '7', '9 − 2');
  });

  test('7b: Flechette: +1 level vs no armour; vs armour, the higher of ballistic or 2 × impact', async () => {
    let { shooter, target } = await setup('flechette');
    await page.evaluate(id => game.actors.get(id).update({ 'system.equippedArmor': '' }), target);
    let { soakCard } = await toSoak(shooter, target);
    assert.match(soakCard.text, /9S/, 'unarmoured: 9M → 9S');
    assert.match(soakCard.text, /dermal/i);
    ({ shooter, target } = await setup('flechette'));
    ({ soakCard } = await toSoak(shooter, target));
    assert.equal(await cardInput(page, soakCard, '.sr-soak-tn'), '3', '9 − max(5, 2 × 3)');
  });

  test('7c: Gel: Power −2, Stun, Impact armour by default', async () => {
    const { shooter, target } = await setup('gel');
    const { attack, soakCard } = await toSoak(shooter, target);
    assert.match(attack.text, /7M/);
    assert.match(soakCard.text, /7M Stun/);
    assert.equal(await cardInput(page, soakCard, '.sr-soak-tn'), '4', '7 − impact 3');
  });

  test('17i: a gel round knocks down against the full Power (SR3 p.116)', async () => {
    const { shooter, target } = await setup('gel');
    const { soakCard } = await toSoak(shooter, target);
    const { result } = await soak(page, soakCard, { faces: H.faces(4, 0) });
    const kd = await assign(page, result);
    assert.match(kd.text, /Body Test vs TN 7 \(full Power 7/);
  });

  test('7d: Explosive rounds misfire on a Rule of One (SR3 p.116)', async () => {
    const { shooter, target } = await setup('explosive');
    const attack = await fire(page, shooter, target, { faces: [1, 1, 1, 1, 1] });
    assert.match(attack.text, /misfires/);
  });

  test('7e: a burst with only 2 rounds is a short burst: Power +2, no level (SR3 p.115)', async () => {
    await page.evaluate(() => game.settings.set('The2ndChumming3e', 'trackAmmo', true));
    const { shooter, target } = await setup('regular', { weapon: { 'system.mode': 'SA/BF', 'system.loadedRounds': 2 } });
    await H.clearNotes(page);
    const attack = await fire(page, shooter, target, { faces: H.faces(5, 2), mode: 'BF' });
    assert.match(attack.text, /11M/, '9 + 2, level unchanged');
    assert.match(attack.text, /vs TN 6/, '+2 recoil for the 2 rounds');
    assert.match((await H.notes(page)).map(n => n.msg).join(' | '), /short burst/i);
    await page.evaluate(() => game.settings.set('The2ndChumming3e', 'trackAmmo', false));
  });

  test('7g: vs a vehicle, Power is halved (rounded down) and the level drops (SR3 p.149)', async () => {
    const { shooter } = await setup('regular');
    const car = await makeCar(page, { driverId: await makeRigger(page) });
    const { soakCard } = await toSoak(shooter, car);
    assert.match(soakCard.text, /4L/, '9M → 4L');
    assert.equal(await cardInput(page, soakCard, '.sr-soak-tn'), '2', '4 − armour 3, minimum 2');
  });

  test('7g: a Light hit on a vehicle warns that it has no effect', async () => {
    const { shooter } = await setup('regular', { weapon: { 'system.damage': '6L' } });
    const car = await makeCar(page, { driverId: await makeRigger(page) });
    await H.clearNotes(page);
    const attack = await fire(page, shooter, car, { faces: H.faces(5, 2) });
    const all = (await H.notes(page)).map(n => n.msg).join(' | ') + ' ' + attack.text;
    assert.match(all, /can't affect a vehicle.*p\.149/);
  });

  test('7h: Anti-Vehicle ammo skips the halving and halves vehicle armour', async () => {
    const { shooter } = await setup('antiVehicle');
    const car = await makeCar(page, { driverId: await makeRigger(page) });
    const { soakCard } = await toSoak(shooter, car);
    assert.match(soakCard.text, /9M/);
    assert.equal(await cardInput(page, soakCard, '.sr-soak-tn'), '8', '9 − armour 3 halved (1)');
  });

  test('7i: a vehicle dodges with Handling as the TN and Control Pool dice', async () => {
    const { shooter } = await setup('regular');
    const rigger = await makeRigger(page);
    const car = await makeCar(page, { driverId: rigger });
    const attack = await fire(page, shooter, car, { faces: H.faces(5, 2) });
    await H.clickInMessage(page, attack.id, '.sr-defend-btn');
    const dlg = await H.dialog(page, 'Dodge');
    const text = await dlg.innerText();
    assert.match(text, /Control Pool/);
    assert.match(text, /Handling 4|TN.*4/);
    await H.press(dlg, 'No dodge');
  });
});
