// TESTING.md section 9: melee (SR3 pp.122–123) and Rule-of-Six explosions in opposed tests.
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeBrawler, makeTarget } from '../fixtures.mjs';

let page;

/** Brawler (Club, reach 1, Clubs 4) attacks Target (Unarmed Combat 3). Returns the boxing card. */
async function startMelee({ defKarma = 0, atkKarma = 0 } = {}) {
  await H.resetWorld(page);
  const atk = await makeBrawler(page, { karma: atkKarma });
  const def = await makeTarget(page, { unarmed: 3, karma: defKarma });
  await H.start(page, id => game.actors.get(id).items.getName('Club').rollMelee(), atk);
  await H.press(await H.dialog(page, 'Select Target'), 'Confirm');
  await H.press(await H.dialog(page, 'Called Shot'), 'Confirm');
  const card = await H.waitForMessage(page, /sr-melee-roll-btn/);
  return { atk, def, card };
}

const field = (card, cls) => page.locator(`#chat [data-message-id="${card.id}"] .${cls}`).first();

/** Roll the boxing card with rigged dice (attacker's 4 dice first, then the defender's 3). */
async function roll(card, faces) {
  await H.rig(page, faces);
  const before = await H.messageCount(page);
  await H.clickInMessage(page, card.id, '.sr-melee-roll-btn');
  return before;
}

describe('Melee (SR3 pp.122–123)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('9a: reach 1 vs 0 gives the longer reach −1 TN (attacker 3, defender 4)', async () => {
    const { card } = await startMelee();
    assert.equal(await field(card, 'sr-melee-atk-tn').inputValue(), '3');
    assert.equal(await field(card, 'sr-melee-def-tn').inputValue(), '4');
    assert.match(card.text, /Reach: Brawler is 1 longer/);
    assert.equal(await field(card, 'sr-melee-atk-damage').inputValue(), '6M', 'Club (STR+1)M with STR 5');
  });

  test('9c: a 2–2 tie goes to the attacker, base damage', async () => {
    const { card } = await startMelee();
    const before = await roll(card, [5, 5, 2, 2, 5, 5, 2]);
    const res = await H.waitForMessage(page, /Result/, { after: before });
    assert.match(res.text, /Brawler wins! 2 vs 2 \(net 0\)/);
    assert.match(res.text, /6M Physical/);
    assert.match(res.html, /sr-soak-btn/, 'the defender gets Resist Damage');
  });

  test('9d: 0–0 means nobody hits', async () => {
    const { card } = await startMelee();
    const before = await roll(card, [2, 2, 2, 2, 2, 2, 2]);
    const res = await H.waitForMessage(page, /Result/, { after: before });
    assert.doesNotMatch(res.html, /sr-soak-btn/);
    assert.match(res.text, /no one|nobody|neither|0 vs 0/i);
  });

  test('9d2: a 6 below the TN waits for the 💥 button; the result posts after it', async () => {
    const { card } = await startMelee();
    await field(card, 'sr-melee-atk-tn').fill('8');
    const before = await roll(card, [6, 2, 2, 2, 5, 2, 2]);
    const atkCard = await H.waitForMessage(page, /attacks/, { after: before });
    assert.match(atkCard.html, /sr-explode-btn/);
    assert.match(atkCard.text, /result appears when both sides are finished/);
    await page.waitForTimeout(500);
    const early = await H.messagesSince(page, before);
    assert.ok(!early.some(m => /Result/.test(m.text)), 'no result before the explosion is rolled');
    await H.rig(page, [2]);                              // 6 + 2 = 8: a success at TN 8
    await H.clickInMessage(page, atkCard.id, '.sr-explode-btn');
    const res = await H.waitForMessage(page, /Result/, { after: before });
    assert.match(res.text, /1 vs 1/, 'the exploded die counts');
    const results = (await H.messagesSince(page, before)).filter(m => /Result/.test(m.text));
    assert.equal(results.length, 1, 'the result posts once');
  });

  test('9e: Combat Pool above the skill dice warns but still rolls', async () => {
    const { card } = await startMelee();
    await field(card, 'sr-melee-atk-pool').fill('6');
    await H.clearNotes(page);
    const before = await roll(card, [...H.faces(10, 2), ...H.faces(3, 1)]);
    const atkCard = await H.waitForMessage(page, /attacks/, { after: before });
    assert.match(atkCard.text, /10 dice/);
    const warns = (await H.notes(page)).map(n => n.msg).join(' | ');
    assert.match(warns, /maximum|max/i);
  });

  test('22k: a Karma re-roll on the melee result card recomputes the winner', async () => {
    const { card } = await startMelee({ defKarma: 3 });
    const before = await roll(card, [5, 5, 2, 2, 5, 2, 2]);   // attacker 2, defender 1
    const res = await H.waitForMessage(page, /Result/, { after: before });
    assert.match(res.text, /Brawler wins! 2 vs 1/);
    const n = await H.messageCount(page);
    await page.locator(`#chat [data-message-id="${res.id}"] .sr-opposed-karma-btn`, { hasText: 'Target' }).first().dispatchEvent('click');
    const dlg = await H.dialog(page, 'Target — Karma Pool');
    await H.rig(page, [5, 5]);                                  // the defender's 2 failed dice now succeed
    await H.press(dlg, 'Spend Karma');
    const res2 = await H.waitForMessage(page, /Result/, { after: n });
    assert.match(res2.text, /3 vs 2|Target wins/);
    const spent = await page.evaluate(() => game.actors.getName('Target').system.karmaPoolSpent);
    assert.equal(spent, 1);
  });

  test('22j: the boxing card has a Karma dice box per side; 2 attacker dice cost 3 Karma', async () => {
    const { card } = await startMelee({ atkKarma: 5 });
    assert.equal(await page.locator(`#chat [data-message-id="${card.id}"] .sr-melee-def-karma`).count(), 0, 'no box for a side without Karma');
    await field(card, 'sr-melee-atk-karma').fill('2');
    const before = await roll(card, [...H.faces(6, 3), ...H.faces(3, 1)]);
    const atkCard = await H.waitForMessage(page, /attacks/, { after: before });
    assert.match(atkCard.text, /6 dice/);
    const res = await H.waitForMessage(page, /Result/, { after: before });
    assert.match(res.text, /3 vs 1/);
    const spent = await page.evaluate(() => game.actors.getName('Brawler').system.karmaPoolSpent);
    assert.equal(spent, 3);
  });

  test('9d4: a Karma re-roll on the result card that shows a 6 below the TN posts a 💥 card first', async () => {
    const { card } = await startMelee({ atkKarma: 3 });
    await field(card, 'sr-melee-atk-tn').fill('8');
    const before = await roll(card, [2, 2, 2, 2, 5, 2, 2]);      // attacker 0 at TN 8, defender 1
    const res = await H.waitForMessage(page, /Result/, { after: before });
    const n = await H.messageCount(page);
    await page.locator(`#chat [data-message-id="${res.id}"] .sr-opposed-karma-btn`, { hasText: 'Brawler' }).first().dispatchEvent('click');
    const dlg = await H.dialog(page, 'Brawler — Karma Pool');
    await H.rig(page, [6, 2, 2, 2]);
    await H.press(dlg, 'Spend Karma');
    const side = await H.waitForMessage(page, /sr-explode-btn/, { after: n });
    assert.match(side.text, /Karma re-roll/);
    await page.waitForTimeout(400);
    assert.ok(!(await H.messagesSince(page, n)).some(m => /Result/.test(m.text)), 'no result yet');
    await H.rig(page, [3]);                                       // 6 + 3 = 9 ≥ 8
    await H.clickInMessage(page, side.id, '.sr-explode-btn');
    const res2 = await H.waitForMessage(page, /Result/, { after: n });
    assert.match(res2.text, /1 vs 1/);
  });
});

