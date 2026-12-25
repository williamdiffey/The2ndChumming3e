// TESTING.md section 30: physical dice. The per-player "Physical dice" setting and Shift-click
// make rolls ask for the player's own result, including the flows that roll behind one button
// (SR3EActor.rollInteractive) and Matrix Defragged cybercombat.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeTarget, makeHost, makeDecker } from '../fixtures.mjs';

let page;

const setPhysical = on => page.evaluate(v => game.settings.set('The2ndChumming3e', 'physicalDice', v), on);
const setIntent   = on => page.evaluate(v => { game.sr3e.SR3EActor._physicalIntent = v; }, on);
const intent      = ()  => page.evaluate(() => game.sr3e.SR3EActor._physicalIntent);

/** Start rollInteractive; the result lands in window.__t.ri. */
// Not H.start, which clears a leftover Shift-click: 30e needs the one it just made.
async function startInteractive(actorId, pool, tn, opts = {}) {
  await page.evaluate(([id, p, t, o]) => {
    window.__t.ri = null;
    game.sr3e.SR3EActor.rollInteractive(game.actors.get(id), p, t, 'Test roll', o)
      .then(r => { window.__t.ri = { successes: r.successes, ones: r.ones, highest: Math.max(...r.dice.map(d => d.total)) }; });
  }, [actorId, pool, tn, opts]);
}
const result = async () => { await page.waitForFunction(() => window.__t.ri); return page.evaluate(() => window.__t.ri); };

/** Type a result into the Physical Dice dialog. */
async function enter(successes, { allOnes = false } = {}) {
  const d = await H.dialog(page, 'Physical Dice');
  await d.locator('#phys-successes').fill(String(successes));
  if (allOnes) await d.locator('#phys-ones').check();
  await H.press(d, 'Confirm');
}

describe('Physical dice (setting and Shift-click)', () => {
  before(async () => { ({ page } = await H.openGM()); });
  after(async () => { await setPhysical(false); await setIntent(false); });

  test('30a: with the setting on, a roll asks for the successes instead of rolling', async () => {
    await H.resetWorld(page);
    await setPhysical(true);
    const t = await makeTarget(page);
    const before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollPool(5, 4, 'Physical test'), t);
    await enter(3);
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /3 successes entered/);
    await setPhysical(false);
  });

  test('30b: "every die showed 1" gives the Rule of One (SR3 p.38)', async () => {
    await H.resetWorld(page);
    await setPhysical(true);
    const t = await makeTarget(page);
    const before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollPool(3, 4, 'Ones test'), t);
    await enter(0, { allOnes: true });
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /RULE OF ONE/);
    await setPhysical(false);
  });

  test('30c: the 💥-window flows ask too, and roll no dice', async () => {
    await H.resetWorld(page);
    await setPhysical(true);
    const t = await makeTarget(page);
    await H.rig(page, [6, 6, 6]);                      // would open the 💥 window if rolled
    await startInteractive(t, 3, 8);
    await enter(2);
    assert.equal((await result()).successes, 2);
    assert.equal(await page.locator('.application.dialog .window-title', { hasText: 'Rule of Six' }).count(), 0);
    await page.evaluate(() => { window.__t.dice.length = 0; });
    await setPhysical(false);
  });

  test('30d: an Open Test asks for the highest die total', async () => {
    await H.resetWorld(page);
    await setPhysical(true);
    const t = await makeTarget(page);
    await startInteractive(t, 4, 0, { open: true });
    const d = await H.dialog(page, 'Physical Dice');
    await d.locator('#phys-open').fill('14');
    await H.press(d, 'Confirm');
    assert.equal((await result()).highest, 14);
    await setPhysical(false);
  });

  test('30e: a Shift-click that starts an action carries through its rolls; dialogs leave it alone', async () => {
    await H.resetWorld(page);
    const click = (sel, shiftKey) => page.evaluate(([s, k]) => {
      document.querySelector(s).dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: k }));
    }, [sel, shiftKey]);
    await page.evaluate(() => {
      const b = document.createElement('button'); b.id = 'phys-start'; document.body.append(b);
      const w = document.createElement('div'); w.className = 'application dialog'; w.id = 'phys-dlg';
      w.innerHTML = '<button id="phys-inner"></button>'; document.body.append(w);
    });
    await click('#phys-start', true);
    assert.equal(await intent(), true);
    await click('#phys-inner', false);                 // confirming a dialog mid-action
    assert.equal(await intent(), true);
    const t = await makeTarget(page);
    await startInteractive(t, 3, 4);
    await enter(1);
    assert.equal((await result()).successes, 1);
    await click('#phys-start', false);                 // the next plain click starts afresh
    assert.equal(await intent(), false);
    await page.evaluate(() => { document.querySelector('#phys-start')?.remove(); document.querySelector('#phys-dlg')?.remove(); });
  });

  test('30f: Shift-clicking Roll on a Defragged cybercombat card asks each side for its successes', async () => {
    await H.resetWorld(page);
    const host  = await makeHost(page, { system: 6 });
    const alice = await makeDecker(page, { name: 'Alice', hostId: host, mode: 'VR-Cold' });
    await makeDecker(page, { name: 'Bob', hostId: host, mode: 'VR-Hot' });
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollCybercombat(), alice);
    await H.press(await H.dialog(page, 'Cybercombat'), 'Confirm');
    const card = await H.nextMessage(page, before);
    before = await H.messageCount(page);
    await page.evaluate(() => ui.sidebar?.changeTab?.('chat', 'primary'));
    await page.evaluate(id => {
      document.querySelector(`#chat [data-message-id="${id}"] .sr-cc-roll-btn`)
        .dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    }, card.id);
    await enter(3);                                    // Alice
    await enter(1);                                    // Bob
    const res = await H.waitForMessage(page, /Cybercombat Result/, { after: before });
    assert.match(res.text, /3 vs 1/);
    await setIntent(false);
  });
});
