// TESTING.md section 12 (Vehicles) and 23a (MIJI explosions): Driving Test (SR3 p.134), vehicle
// gunnery (SR3 pp.151–152), and the MIJI contest's Rule of Six window (R3 p.144).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeRigger, makeCar } from '../fixtures.mjs';

let page, rigger, car;

async function fresh() {
  await H.resetWorld(page);
  rigger = await makeRigger(page);
  car    = await makeCar(page, { driverId: rigger });
}

/** Open the Driving Test for the Car. Returns the dialog. */
async function drivingTest() {
  await H.start(page, id => {
    const Sheet = Object.values(CONFIG.Actor.sheetClasses.vehicle).map(s => s.cls).find(c => c.runDrivingTest);
    return Sheet.runDrivingTest(game.actors.get(id));
  }, car);
  return H.dialog(page, 'Driving Test');
}
const drv = async d => ({ pool: await d.locator('#drv-pool').inputValue(), tn: await d.locator('#drv-tn-out').innerText() });

/** Fire the Car Gun at the vehicle `targetId`. Returns the Attack Options dialog. */
async function gunnery(targetId) {
  await H.start(page, id => game.actors.get(id).items.getName('Car Gun').rollVehicleWeapon(), car);
  const sel = await H.dialog(page, 'Select Target');
  await sel.locator(`input[name="target-actor"][value="${targetId}"]`).check();
  await H.press(sel, 'Confirm');
  return H.dialog(page, 'Attack Options');
}
const gun = async d => ({ tn: await d.locator('#vw-tn-out').innerText(), dice: await d.locator('#vw-dice-out').innerText() });

describe('Vehicles (SR3 pp.134, 151–152; R3 p.144)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('12a–12d: Driving Test pool and TN follow VCR and combat, live', async () => {
    await fresh();
    const d = await drivingTest();
    assert.deepEqual(await drv(d), { pool: '6', tn: '4' }, '12a: Car 4 + Autonav 2, TN = Handling 4');
    await d.locator('#drv-rigger').selectOption('1');
    assert.deepEqual(await drv(d), { pool: '10', tn: '3' }, '12b: + Control Pool 4 (7, capped at Car 4); −1 TN for VCR 1');
    await d.locator('#drv-combat').selectOption('2');
    assert.deepEqual(await drv(d), { pool: '8', tn: '4' }, '12c: no Autonav in combat; +2 combat −2 × VCR');
    await H.rig(page, H.faces(8, 2));
    const before = await H.messageCount(page);
    await H.press(d, 'Roll');
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /Driving Test — Car/);
    assert.match(card.text, /8 dice vs TN 4/);
  });

  test('12e/12f: gunnery is sensor-enhanced (TN = Sig, +½ Sensor dice) or manual (range TN)', async () => {
    await fresh();
    const van = await makeCar(page, { name: 'Van', sig: 5 });
    const d = await gunnery(van);
    assert.deepEqual(await gun(d), { tn: '5', dice: '5' }, '12e: TN = Signature 5; Gunnery 4 + ⌊Sensor 3 ÷ 2⌋');
    await d.locator('#vw-mode').selectOption('manual');
    await d.locator('#vw-range').selectOption({ label: 'Long (TN 6)' });
    assert.deepEqual(await gun(d), { tn: '6', dice: '4' }, '12f: Long range TN 6, no sensor dice');
    await H.press(d, 'Cancel');
  });

  test('12g: gunner wounds raise the TN, not the dice', async () => {
    await fresh();
    const van = await makeCar(page, { name: 'Van', sig: 5 });
    await page.evaluate(id => game.actors.get(id).update({ 'system.wounds.stun.value': 3 }), rigger);
    const d = await gunnery(van);
    assert.deepEqual(await gun(d), { tn: '7', dice: '5' }, '3 Stun boxes = Moderate +2');
    await H.press(d, 'Cancel');
  });

  test('12h: gunnery Combat Pool above Gunnery warns, still rolls, and is spent', async () => {
    await fresh();
    const van = await makeCar(page, { name: 'Van', sig: 5 });
    const d = await gunnery(van);
    await d.locator('#vw-mode').selectOption('manual');
    await d.locator('#vw-cp').fill('5');
    await H.clearNotes(page);
    await H.rig(page, H.faces(9, 2));
    const before = await H.messageCount(page);
    await H.press(d, 'Roll');
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /9 dice/);
    const warns = (await H.notes(page)).map(n => n.msg).join(' | ');
    assert.match(warns, /rules maximum is 4/);
    assert.equal(await page.evaluate(id => game.actors.get(id).system.combatPoolSpent, rigger), 5);
  });

  test('23a: a MIJI 6 below the TN opens the Rule of Six window; the result waits for it', async () => {
    await fresh();
    const r2  = await makeRigger(page, { name: 'Rigger 2' });
    const van = await makeCar(page, { name: 'Van', driverId: r2 });
    let before = await H.messageCount(page);
    await H.start(page, id => game.sr3e.SR3EMIJI.openAttackDialog(game.actors.get(id)), van);
    await H.press(await H.dialog(page, 'MIJI Attack'), 'Continue');
    const card = await H.nextMessage(page, before);
    await page.locator(`#chat [data-message-id="${card.id}"] .sr-miji-def-tn`).fill('8');
    await H.rig(page, [5, 6]);                    // intruder 1 hit at TN 2; defender's 6 at TN 8 explodes
    before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-miji-roll-btn');
    const win = await H.dialog(page, 'Rule of Six');
    assert.match(await win.innerText(), /Roll explosions \(1 die\)/);
    assert.equal(await H.messageCount(page), before, 'no result before the explosion is rolled');
    await H.rig(page, [3]);                       // 6 + 3 = 9 ≥ 8: a success
    await H.press(win, 'Roll explosions');
    const result = await H.nextMessage(page, before);
    // 1 vs 1 only if the exploded 6 counted (otherwise the intruder wins 1–0).
    assert.match(result.text, /Defender holds/);
    assert.doesNotMatch(result.html, /sr-miji-degradation-btn/);
  });
});
