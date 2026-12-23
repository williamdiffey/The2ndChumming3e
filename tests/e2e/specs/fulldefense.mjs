// TESTING.md section 18: Full Defense in melee (CR 123–124).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeBrawler, makeTarget } from '../fixtures.mjs';
import { startMelee, rollMelee, defend, soak } from '../flows.mjs';

let page;

/** Brawler (Clubs 4, TN 3) vs Target (Unarmed 3, TN 4). Returns { brawler, target, card }. */
async function setup({ fullDefense = false } = {}) {
  await H.resetWorld(page);
  const brawler = await makeBrawler(page);
  const target = await makeTarget(page, { unarmed: 3, extra: { fullDefense } });
  const card = await startMelee(page, brawler, target);
  return { brawler, target, card };
}
const box = card => page.locator(`#chat [data-message-id="${card.id}"] .sr-melee-def-fulldef`).first();
/** Tick the box (the chat sidebar is off-screen, so set it rather than click it). */
const tick = card => box(card).evaluate(el => { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); });

describe('Full Defense (CR 123–124)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('18a: the boxing card has a defender Full Defense box, unticked', async () => {
    const { card } = await setup();
    assert.equal(await box(card).count(), 1);
    assert.equal(await box(card).isChecked(), false);
  });

  test('18b: it is pre-ticked when the defender has Full Defense on', async () => {
    const { card } = await setup({ fullDefense: true });
    assert.equal(await box(card).isChecked(), true);
  });

  test('18c: Full Defense takes no Combat Pool: warns, zeroes and does not spend it', async () => {
    const { target, card } = await setup();
    await tick(card);
    await page.locator(`#chat [data-message-id="${card.id}"] .sr-melee-def-pool`).first().fill('2');
    await H.clearNotes(page);
    await rollMelee(page, card, [2, 2, 2, 2, 5, 2, 2]);
    const warns = (await H.notes(page)).map(n => n.msg).join(' | ');
    assert.match(warns, /Full Defense/);
    assert.equal(await page.evaluate(i => game.actors.get(i).system.combatPoolSpent ?? 0, target), 0);
  });

  test('18d: more defender successes = blocked, no damage either way', async () => {
    const { card } = await setup();
    await tick(card);
    const res = await rollMelee(page, card, [5, 2, 2, 2, 5, 5, 2]);
    assert.match(res.text, /blocks the attack on Full Defense \(1 vs 2\)/);
    assert.doesNotMatch(res.html, /sr-soak-btn|sr-assign-damage-btn/);
  });

  test('18e: an attacker win posts Defend; the defender never deals damage', async () => {
    const { card } = await setup();
    await tick(card);
    const res = await rollMelee(page, card, [5, 5, 5, 5, 5, 2, 2]);   // 4 vs 1: net 3
    assert.match(res.html, /sr-defend-btn/);
    assert.doesNotMatch(res.text, /Target wins/);
  });

  test('18f: dodge 1 vs net 3: soak stages up by 2, then down by soak ÷ 2', async () => {
    const { card } = await setup();
    await tick(card);
    const res = await rollMelee(page, card, [5, 5, 5, 5, 5, 2, 2]);
    const dodge = await defend(page, res, { dice: 1, faces: [5] });
    assert.match(dodge.text, /Not a clean miss \(1 vs 3\)/);
    const { soakCard, result } = await soak(page, dodge, { faces: H.faces(4, 2) });
    void soakCard;
    assert.match(result.text, /3 net − 1 dodge = 2 to stage up \(6S\), then 2 resist → 6M Physical/);
  });

  test('18g: dodging more than the net successes is a clean miss', async () => {
    const { card } = await setup();
    await tick(card);
    const res = await rollMelee(page, card, [5, 5, 5, 5, 5, 2, 2]);
    const next = await defend(page, res, { dice: 4, faces: [5, 5, 5, 5] });
    assert.match(next.text, /miss/i);
  });
});
