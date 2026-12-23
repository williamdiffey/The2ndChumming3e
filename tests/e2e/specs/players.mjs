// TESTING.md 9d3 and 22m: a second browser logged in as a player, alongside the GM.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeBrawler, makeTarget, makeShooter } from '../fixtures.mjs';
import { fire, startMelee } from '../flows.mjs';

let gm, player, playerId;

const own = (actorId, userId) => gm.evaluate(([a, u]) =>
  game.actors.get(a).update({ [`ownership.${u}`]: 3 }), [actorId, userId]);

/** Click a chat button in one browser (the GM's or the player's). */
async function clickIn(page, msgId, selector) {
  await page.evaluate(() => ui.sidebar?.changeTab?.('chat', 'primary'));
  const btn = page.locator(`#chat [data-message-id="${msgId}"] ${selector}`).first();
  await btn.waitFor({ state: 'attached', timeout: 10_000 });
  await btn.dispatchEvent('click');
}

describe('Two browsers: a player and the GM', () => {
  before(async () => {
    ({ page: gm } = await H.openGM());
    await H.resetWorld(gm);
    ({ page: player, userId: playerId } = await H.openPlayer(gm, 'Player One'));
  });
  after(async () => { await player?.context().close(); });

  /** Brawler (the player's) attacks Target (the GM's); both TNs 8 so both first waves need 💥. */
  async function meleeBothExploding() {
    await H.resetWorld(gm);
    const atk = await makeBrawler(gm);
    const def = await makeTarget(gm, { unarmed: 3 });
    await own(atk, playerId);
    const card = await startMelee(gm, atk, def);
    for (const cls of ['sr-melee-atk-tn', 'sr-melee-def-tn']) {
      await gm.locator(`#chat [data-message-id="${card.id}"] .${cls}`).first().fill('8');
    }
    await H.rig(gm, [6, 2, 2, 2, 6, 2, 2]);         // attacker 4 dice, defender 3: one 6 each
    const before = await H.messageCount(gm);
    await H.clickInMessage(gm, card.id, '.sr-melee-roll-btn');
    const atkCard = await H.waitForMessage(gm, /Brawler attacks[^]*sr-explode-btn|sr-explode-btn[^]*Brawler attacks/, { after: before });
    const defCard = await H.waitForMessage(gm, /Target defends[^]*sr-explode-btn|sr-explode-btn[^]*Target defends/, { after: before });
    await player.waitForFunction(id => !!game.messages.get(id), atkCard.id);
    return { before, atkCard, defCard };
  }

  async function oneResult(before) {
    const res = await H.waitForMessage(gm, /Result/, { after: before });
    await gm.waitForTimeout(800);
    const all = (await H.messagesSince(gm, before)).filter(m => /— Result|Result</.test(m.html) && /wins|nobody|hits/i.test(m.text));
    return { res, count: all.length };
  }

  test('9d3: the player explodes their side, the GM the other; one result, whoever finishes last', async () => {
    // GM finishes first, the player last.
    let { before, atkCard, defCard } = await meleeBothExploding();
    await H.rig(gm, [3]);                                   // 6 + 3 = 9 ≥ 8
    await clickIn(gm, defCard.id, '.sr-explode-btn');
    await gm.waitForTimeout(600);
    assert.ok(!(await H.messagesSince(gm, before)).some(m => /— Result/.test(m.html)), 'no result while a side is still rolling');
    await H.rig(player, [2]);                               // 6 + 2 = 8 ≥ 8
    await clickIn(player, atkCard.id, '.sr-explode-btn');
    let r = await oneResult(before);
    assert.match(r.res.text, /1 vs 1/);
    assert.equal(r.count, 1, 'the result posts once');

    // The player finishes first, the GM last.
    ({ before, atkCard, defCard } = await meleeBothExploding());
    await H.rig(player, [2]);
    await clickIn(player, atkCard.id, '.sr-explode-btn');
    await gm.waitForTimeout(600);
    assert.ok(!(await H.messagesSince(gm, before)).some(m => /— Result/.test(m.html)));
    await H.rig(gm, [1]);                                   // 6 + 1 = 7 < 8
    await clickIn(gm, defCard.id, '.sr-explode-btn');
    r = await oneResult(before);
    assert.match(r.res.text, /Brawler wins! 1 vs 0/);
    assert.equal(r.count, 1);
  });

  test('22m: a player can\'t spend another character\'s Karma; the owner still can', async () => {
    await H.resetWorld(gm);
    const shooter = await makeShooter(gm, { karma: 3 });   // the GM's character
    const target  = await makeTarget(gm);
    const msg = await fire(gm, shooter, target, { faces: H.faces(5, 2) });
    await player.waitForFunction(id => !!game.messages.get(id), msg.id);
    await player.evaluate(() => { window.__t.notes.length = 0; });
    await clickIn(player, msg.id, '.sr-karma-btn');
    await player.waitForFunction(() => window.__t.notes.some(n => /Karma Pool/.test(n.msg)));
    const warned = await player.evaluate(() => window.__t.notes.map(n => n.msg).join(' | '));
    assert.match(warned, /Only Shooter's owner or the GM can spend their Karma Pool/);
    // The GM (owner) can still use the button.
    await clickIn(gm, msg.id, '.sr-karma-btn');
    const dlg = await H.dialog(gm, 'Karma Pool');
    await H.press(dlg, 'Cancel');
  });
});
