// TESTING.md section 22: Karma Pool (CR 246).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget, makeHost, makeDecker } from '../fixtures.mjs';

let page, shooter;

/** Fire the Predator with `karmaDice` extra Karma dice and the given attack faces. */
async function fire(attackFaces, { karmaDice = 0 } = {}) {
  await H.rig(page, attackFaces);
  const before = await H.messageCount(page);
  await H.start(page, id => game.actors.get(id).items.getName('Ares Predator').rollWeapon(), shooter);
  await H.press(await H.dialog(page, 'Select Target'), 'Confirm');
  await H.press(await H.dialog(page, 'Fire Mode'), 'Confirm Mode');
  const opts = await H.dialog(page, 'Weapon Roll Options');
  if (karmaDice) await opts.locator('#sr-karma-dice').fill(String(karmaDice));
  const note = karmaDice ? await opts.innerText() : '';
  await H.press(opts, 'Roll');
  return { msg: await H.waitForMessage(page, /sr-defend-btn|misses/, { after: before }), note };
}

const karma = () => page.evaluate(id => {
  const s = game.actors.get(id).system; return { pool: s.karmaPool, spent: s.karmaPoolSpent };
}, shooter);

/** Open the 🍀 dialog on a card, pick a mode, confirm. Returns the replacement card. */
async function spend(msg, mode, { faces = [], buy = 0 } = {}) {
  const before = await H.messageCount(page);
  await H.clickInMessage(page, msg.id, '.sr-karma-btn');
  const dlg = await H.dialog(page, 'Karma Pool');
  const text = await dlg.innerText();
  await dlg.locator(`input[name="sr-karma-mode"][value="${mode}"]`).check();
  if (buy) await dlg.locator('#sr-karma-buy').fill(String(buy));
  await H.rig(page, faces);
  await H.press(dlg, 'Spend Karma');
  return { text, card: await H.waitForMessage(page, /Karma Pool/, { after: before }) };
}

describe('Karma Pool (CR 246)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  async function fresh() {
    await H.resetWorld(page);
    shooter = await makeShooter(page, { karma: 10 });
    await makeTarget(page);
  }

  test('22a/22b: extra Karma dice cost 1 + 2 = 3 for 2 dice and are added to the roll', async () => {
    await fresh();
    const { msg, note } = await fire(H.faces(7, 3), { karmaDice: 2 });
    assert.match(note, /2 dice cost 3 Karma/);
    assert.match(msg.text, /7 dice/, '5 + 2 Karma dice');
    assert.match(msg.text, /bought 2 extra dice \(3 Karma\)/);
    assert.deepEqual(await karma(), { pool: 10, spent: 3 });
  });

  test('22d: re-rolling failures costs 1, keeps successes, and replaces the old card', async () => {
    await fresh();
    const { msg } = await fire(H.faces(5, 2));
    const { text, card } = await spend(msg, 'reroll', { faces: [5, 5, 2] });
    assert.match(text, /Re-roll the 3 failed dice for 1 Karma/);
    assert.match(card.text, /4 successes|Successes: 4/);
    assert.deepEqual(await karma(), { pool: 10, spent: 1 });
    const old = await page.evaluate(id => game.messages.get(id).getFlag('The2ndChumming3e', 'superseded'), msg.id);
    assert.ok(old, 'the old card is marked as replaced');
    const disabled = await page.locator(`#chat [data-message-id="${msg.id}"] .sr-defend-btn`).first().isDisabled();
    assert.ok(disabled, "the old card's Defend button is disabled");
  });

  test('22e: the second re-roll on the same test costs 2', async () => {
    await fresh();
    const { msg } = await fire(H.faces(5, 1));
    const first = await spend(msg, 'reroll', { faces: [5, 2, 2, 2] });
    const second = await spend(first.card, 'reroll', { faces: [2, 2, 2] });
    assert.match(second.text, /for 2 Karma/);
    assert.deepEqual(await karma(), { pool: 10, spent: 3 });
  });

  test('22f: buying successes burns Karma for good', async () => {
    await fresh();
    const { msg } = await fire(H.faces(5, 2));
    const { card } = await spend(msg, 'buy', { buy: 2 });
    assert.match(card.text, /4 successes|Successes: 4/);
    const k = await karma();
    assert.equal(k.pool, 8, 'burned Karma leaves the pool');
  });

  test('22d2: once the target clicks Dodge / Resist, the attack card\'s Karma button locks', async () => {
    await fresh();
    const { msg } = await fire(H.faces(5, 2));
    await H.clickInMessage(page, msg.id, '.sr-defend-btn');
    await H.press(await H.dialog(page, 'Dodge'), 'No dodge');
    await page.waitForFunction(id => game.messages.get(id).getFlag('The2ndChumming3e', 'karmaLocked'), msg.id);
    const disabled = await page.locator(`#chat [data-message-id="${msg.id}"] .sr-karma-btn`).first().isDisabled();
    assert.ok(disabled);
  });
});

describe('Karma Pool on plain rolls (CR 246)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  async function plainRoll(pool, tn, rigged, opts = {}) {
    await H.resetWorld(page);
    shooter = await makeShooter(page, { karma: 5 });
    await H.rig(page, rigged);
    const before = await H.messageCount(page);
    await H.start(page, (id, p, t, o) => game.actors.get(id).rollPool(p, t, 'Body', o), shooter, pool, tn, opts);
    return before;
  }
  async function openKarma(msg) {
    await H.clickInMessage(page, msg.id, '.sr-karma-btn');
    return H.dialog(page, 'Karma Pool');
  }

  test('22g: a Rule of One offers Avoid the disaster for 1 Karma; re-roll is flagged', async () => {
    const before = await plainRoll(1, 4, [1]);
    const msg = await H.nextMessage(page, before);
    assert.match(msg.text, /RULE OF ONE/);
    const dlg = await openKarma(msg);
    const text = await dlg.innerText();
    assert.match(text, /Avoid the disaster/);
    assert.match(text, /doesn't allow re-rolling an "oops"/);
    const n = await H.messageCount(page);
    await H.press(dlg, 'Spend Karma');                     // "Avoid" is pre-selected
    const card = await H.nextMessage(page, n);
    assert.doesNotMatch(card.text, /RULE OF ONE/);
    assert.match(card.text, /Rule of One averted/);
    assert.equal((await karma()).spent, 1);
  });

  test('22h: a re-rolled die showing a 6 below the TN brings back the 💥 button, then 🍀', async () => {
    const before = await plainRoll(2, 8, [2, 2]);
    const msg = await H.nextMessage(page, before);
    const dlg = await openKarma(msg);
    await H.rig(page, [6, 2]);
    const n = await H.messageCount(page);
    await H.press(dlg, 'Spend Karma');
    const card = await H.nextMessage(page, n);
    assert.match(card.html, /sr-explode-btn/);
    assert.doesNotMatch(card.html, /sr-karma-btn/, 'no 🍀 until the explosions are rolled');
    await H.rig(page, [3]);
    const m = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-explode-btn');
    const after = await H.nextMessage(page, m);
    assert.match(after.text, /1 success/);
    assert.match(after.html, /sr-karma-btn/);
  });

  test('22i: a physical-dice roll asks how many successes the Karma re-roll scored', async () => {
    const before = await plainRoll(4, 4, [], { physicalDice: true });
    const phys = await H.dialog(page, 'Physical Dice');
    await phys.locator('#phys-successes').fill('1');
    await H.press(phys, 'Confirm');
    const msg = await H.nextMessage(page, before);
    const dlg = await openKarma(msg);
    await H.press(dlg, 'Spend Karma');
    const again = await H.dialog(page, 'Karma re-roll of 3 dice');
    await again.locator('#phys-successes').fill('2');
    const n = await H.messageCount(page);
    await H.press(again, 'Confirm');
    const card = await H.nextMessage(page, n);
    assert.match(card.text, /3 successes|Successes: 3/);
  });

  test('22n: cancelling the Karma dialog spends nothing and leaves the button usable', async () => {
    const before = await plainRoll(3, 4, [2, 2, 5]);
    const msg = await H.nextMessage(page, before);
    let dlg = await openKarma(msg);
    await H.press(dlg, 'Cancel');
    await page.waitForTimeout(300);
    assert.equal((await karma()).spent, 0);
    assert.equal(await H.messageCount(page), before + 1, 'no new card');
    dlg = await openKarma(msg);                            // clickable again
    await H.press(dlg, 'Cancel');
  });
});

describe('Karma Pool on other opposed tests (CR 246)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  /** Spend one re-roll from `who`'s 🍀 button on a result card; return the new result card. */
  async function rerollOn(res, who, faces, resultRe) {
    const n = await H.messageCount(page);
    await page.locator(`#chat [data-message-id="${res.id}"] .sr-opposed-karma-btn`, { hasText: who }).first().dispatchEvent('click');
    const dlg = await H.dialog(page, `${who} — Karma Pool`);
    await H.rig(page, faces);
    await H.press(dlg, 'Spend Karma');
    return H.waitForMessage(page, resultRe, { after: n });
  }

  test('22l: cybercombat result cards carry per-side 🍀 buttons and re-post', async () => {
    await H.resetWorld(page);
    const host  = await makeHost(page, { system: 6 });
    const alice = await makeDecker(page, { name: 'Alice', hostId: host });
    const bob   = await makeDecker(page, { name: 'Bob', hostId: host });
    for (const id of [alice, bob]) await page.evaluate(i => game.actors.get(i).update({ 'system.karmaPool': 3 }), id);
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollCybercombat(), alice);
    await H.press(await H.dialog(page, 'Cybercombat'), 'Confirm');
    const card = await H.nextMessage(page, before);
    await H.rig(page, [5, 2, 2, 2, 5, 5, 2, 2]);   // Alice 1, Bob 2
    before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-cc-roll-btn');
    const res = await H.waitForMessage(page, /Cybercombat Result/, { after: before });
    assert.equal(await page.locator(`#chat [data-message-id="${res.id}"] .sr-opposed-karma-btn`).count(), 2);
    const res2 = await rerollOn(res, 'Alice', [5, 5, 5], /Cybercombat Result/);
    assert.match(res2.text, /4 vs 2/);
    assert.match(res2.text, /Alice re-rolled 3 failed dice \(1 Karma\)/);
  });

  test('22l: contested result cards carry per-side 🍀 buttons and re-post', async () => {
    await H.resetWorld(page);
    const a = await makeShooter(page, { karma: 3 });
    const b = await makeTarget(page, { karma: 3 });
    await H.start(page, id => game.sr3e.SR3EActor.openContestedDialog(game.actors.get(id)), a);
    const d = await H.dialog(page, 'Contested Roll Setup');
    await d.locator('#atk-actor').selectOption(a);
    await d.locator('#opp-actor').selectOption(b);
    await d.locator('#atk-pool').fill('3');
    await d.locator('#opp-pool').fill('3');
    let before = await H.messageCount(page);
    await H.press(d, 'Continue');
    const card = await H.waitForMessage(page, /sr-contested-roll-btn/, { after: before });
    await H.rig(page, [5, 2, 2, 5, 5, 2]);         // Shooter 1, Target 2
    before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-contested-roll-btn');
    const res = await H.waitForMessage(page, /— Result/, { after: before });
    assert.match(res.text, /Target wins! 1 vs 2|2 vs 1/);
    assert.equal(await page.locator(`#chat [data-message-id="${res.id}"] .sr-opposed-karma-btn`).count(), 2);
    const res2 = await rerollOn(res, 'Shooter', [5, 5], /— Result/);
    assert.match(res2.text, /Shooter wins! 3 vs 2/);
  });
});

