// TESTING.md section 17: Knockdown after damage is assigned (CR 124).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget, makeBrawler, makeRigger, makeCar } from '../fixtures.mjs';
import { fire, defend, soak, assign, startMelee, rollMelee } from '../flows.mjs';

let page;

/** Assign `boxes` of a wound at `level` (Power 8, ranged) to a fresh Target. Returns the next card. */
async function assignWound(level, { boxes = 3, ...kd } = {}) {
  await H.resetWorld(page);
  const shooter = await makeShooter(page);
  const target = await makeTarget(page);
  const before = await H.messageCount(page);
  await H.pressHandler(page, 'SR3EActor.handleAssignDamage', {
    actorId: target, boxes, track: 'physical',
    knockdown: { power: 8, level, isMelee: false, strikerActorId: shooter, gel: false, ...kd },
  });
  await H.handlerDone(page);
  const msgs = await H.messagesSince(page, before);
  return { target, card: msgs.at(-1) ?? null };
}

/** Roll a Knockdown card's Body Test with rigged dice. Returns the result card. */
async function rollKnockdown(card, faces) {
  await H.rig(page, faces);
  const before = await H.messageCount(page);
  await H.clickInMessage(page, card.id, '.sr-knockdown-btn');
  return H.nextMessage(page, before);
}
const prone = id => page.evaluate(i => game.actors.get(i).statuses.has('prone'), id);

describe('Knockdown (CR 124)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('17a: a ranged hit assigned in play posts a Body Test vs ½ Power', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page);
    const target = await makeTarget(page);
    const attack = await fire(page, shooter, target, { faces: H.faces(5, 2) });
    const { result } = await soak(page, await defend(page, attack), { faces: H.faces(4, 2) });   // net 0: 9M
    const kd = await assign(page, result);
    assert.match(kd.text, /Body Test vs TN 4/, '⌊9 ÷ 2⌋');
    assert.match(kd.text, /Needs 3 successes/, 'Moderate');
  });

  // The Body Test takes the injury modifier of the wound just taken (CR 126: it isn't a test to
  // resist damage): TN 4 + 2 for a Moderate wound = 6.
  test('17b: 0 successes = knocked down, prone', async () => {
    const { target, card } = await assignWound('M');
    const res = await rollKnockdown(card, [2, 2, 2, 2]);
    assert.match(res.text, /vs TN 6/);
    assert.match(res.text, /Knocked down/);
    assert.equal(await prone(target), true);
  });

  test('17c: fewer than needed = staggers 1 m, not prone', async () => {
    const { target, card } = await assignWound('M');
    const res = await rollKnockdown(card, [6, 6, 2, 2]);
    assert.match(res.text, /stagger/i);
    assert.equal(await prone(target), false);
  });

  test('17d: enough successes = stays standing', async () => {
    const { target, card } = await assignWound('M');
    const res = await rollKnockdown(card, [6, 6, 6, 2]);
    assert.match(res.text, /standing/i);
    assert.doesNotMatch(res.text, /Knocked down/);
    assert.equal(await prone(target), false);
  });

  test('17e: Light needs 2 successes, Serious 4', async () => {
    assert.match((await assignWound('L', { boxes: 1 })).card.text, /Needs 2 successes/);
    assert.match((await assignWound('S', { boxes: 6 })).card.text, /Needs 4 successes/);
  });

  test('17f: a Deadly wound always knocks down, no roll', async () => {
    const { target, card } = await assignWound('D', { boxes: 10 });
    assert.match(card.text, /always knocks the character down/);
    assert.doesNotMatch(card.html, /sr-knockdown-btn/);
    assert.equal(await prone(target), true);
  });

  test('17g: when the attacker wins a melee, the TN is the striker\'s Strength', async () => {
    await H.resetWorld(page);
    const brawler = await makeBrawler(page);                    // Strength 5
    const target = await makeTarget(page, { unarmed: 3 });
    const res = await rollMelee(page, await startMelee(page, brawler, target), [5, 5, 2, 2, 2, 2, 2]);
    const { result } = await soak(page, res, { faces: H.faces(4, 0) });
    const kd = await assign(page, result);
    assert.match(kd.text, /Body Test vs TN 5 \(Brawler's Strength 5\)/);
  });

  test('17h: when the defender wins and deals damage, the TN is the defender\'s Strength', async () => {
    await H.resetWorld(page);
    const brawler = await makeBrawler(page);
    const target = await makeTarget(page, { unarmed: 3 });     // Strength 3
    const res = await rollMelee(page, await startMelee(page, brawler, target), [2, 2, 2, 2, 5, 5, 2]);
    assert.match(res.text, /Target wins/);
    const { result } = await soak(page, res, { faces: H.faces(4, 0) });
    const kd = await assign(page, result);
    assert.match(kd.text, /Body Test vs TN 3 \(Target's Strength 3\)/);
  });

  test('17k: damage assigned to a vehicle posts no Knockdown card', async () => {
    await H.resetWorld(page);
    const car = await makeCar(page, { driverId: await makeRigger(page) });
    const before = await H.messageCount(page);
    await H.pressHandler(page, 'SR3EActor.handleAssignDamage', {
      vehicleActorId: car, boxes: 3, knockdown: { power: 8, level: 'M', isMelee: false, strikerActorId: car, gel: false },
    });
    await H.handlerDone(page);
    assert.equal(await H.messageCount(page), before);
    assert.equal(await page.evaluate(i => game.actors.get(i).system.damage.value, car), 3);
  });
});
