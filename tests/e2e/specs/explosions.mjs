// TESTING.md 23b, 23c, 23e, 23f: the 💥 Rule of Six window for flows that roll behind one button
// (SR3EActor.rollInteractive), and the Surprise Test, which rolls silently on purpose.
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget, makeRigger, makeCar } from '../fixtures.mjs';

let page;

const sixWindows = () => page.locator('.application.dialog .window-title', { hasText: 'Rule of Six' }).count();

/** Start rollInteractive for the actor; the result lands in window.__t.ri. */
async function startInteractive(actorId, pool, tn) {
  await page.evaluate(() => { window.__t.ri = null; });
  await H.start(page, (id, p, t) => game.sr3e.SR3EActor.rollInteractive(game.actors.get(id), p, t, 'Test roll')
    .then(r => { window.__t.ri = { successes: r.successes }; }), actorId, pool, tn);
}
const result = async () => { await page.waitForFunction(() => window.__t.ri); return page.evaluate(() => window.__t.ri); };

describe('💥 Rule of Six window (SR3 p.38)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('23e: no 6s below the TN: no window, the result comes straight back', async () => {
    await H.resetWorld(page);
    const t = await makeTarget(page);
    await H.rig(page, [2, 6, 5]);                       // the 6 already meets TN 5
    await startInteractive(t, 3, 5);
    assert.equal((await result()).successes, 2);
    assert.equal(await sixWindows(), 0);
  });

  test('23b: closing the window with ✕ still rolls the wave', async () => {
    await H.resetWorld(page);
    const t = await makeTarget(page);
    await H.rig(page, [6, 2]);
    await startInteractive(t, 2, 8);
    const win = await H.dialog(page, 'Rule of Six');
    await H.rig(page, [3]);                             // 6 + 3 = 9 ≥ 8
    await win.locator('.window-header [data-action="close"]').click();
    assert.equal((await result()).successes, 1);
  });

  test('23c: electronic-warfare tests use the window (Detect Infiltration, Reduce Footprint, IVIS)', async () => {
    await H.resetWorld(page);
    const rigger = await makeRigger(page);
    const car = await makeCar(page, { driverId: rigger });
    await page.evaluate(([c, r]) => Promise.all([
      game.actors.get(c).update({ 'system.infiltration.intrusionFactor': 8, 'system.ew.footprint': 4, 'system.ew.fluxRating': 3 }),
      game.actors.get(r).update({ 'system.ew.fluxRating': 0 }),
    ]), [car, rigger]);

    // Detect Infiltration: EW (none, 1 die) vs Intrusion Factor 8.
    await H.rig(page, [6]);
    let before = await H.messageCount(page);
    await H.start(page, id => game.sr3e.SR3EMIJI.detectInfiltration(game.actors.get(id)), car);
    let win = await H.dialog(page, 'Rule of Six');
    await H.rig(page, [2]);
    await H.press(win, 'Roll explosions');
    let card = await H.waitForMessage(page, /Detect Infiltration/, { after: before });
    assert.match(card.text, /vs Intrusion Factor 8 → 1 hit/);

    // Reduce Footprint: EW vs Footprint 4 + 4 = 8.
    await H.rig(page, [6]);
    before = await H.messageCount(page);
    await H.start(page, id => game.sr3e.SR3EMIJI.reduceFootprint(game.actors.get(id)), car);
    win = await H.dialog(page, 'Rule of Six');
    await H.rig(page, [1]);                             // 6 + 1 = 7 < 8
    await H.press(win, 'Roll explosions');
    card = await H.waitForMessage(page, /Reduce Footprint/, { after: before });
    assert.match(card.text, /vs TN 8 → 0 successes/);

    // IVIS: Small Unit Tactics (pool set to 1 in the dialog) vs TN 7.
    await H.start(page, id => game.sr3e.SR3EMIJI.openIVIS(game.actors.get(id)), rigger);
    const ivis = await H.dialog(page, 'IVIS Test');
    await ivis.locator('#ivis-pool').fill('1');
    await ivis.locator('#ivis-tn').fill('7');
    await H.rig(page, [6]);
    await H.press(ivis, 'Roll');
    win = await H.dialog(page, 'Rule of Six');
    assert.match(await win.innerText(), /TN 7/);
    await H.rig(page, [2]);
    await H.press(win, 'Roll explosions');
    await page.waitForFunction(() => !document.querySelector('.application.dialog .window-title')?.textContent.includes('Rule of Six'));
  });

  test('23f: the Surprise Test rolls everyone without a window, even with 6s', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page);
    const target  = await makeTarget(page);
    await H.start(page, () => game.sr3e.SR3ESurprise.open());
    const d = await H.dialog(page, 'Surprise Test');
    await d.locator(`tr.sp-row[data-id="${shooter}"] .sp-side`).selectOption('A');
    await d.locator(`tr.sp-row[data-id="${target}"] .sp-side`).selectOption('B');
    for (const id of [shooter, target]) await d.locator(`tr.sp-row[data-id="${id}"] .sp-mod`).fill('4');   // TN 8
    await H.rig(page, [6, 3, 6, 1, 2, 2, 2, 6, 2, 2]);   // Shooter 5 dice (one 6 + 3 = 9 hit), Target 3 dice
    const before = await H.messageCount(page);
    await H.press(d, 'Roll Surprise');
    const card = await H.nextMessage(page, before);
    assert.equal(await sixWindows(), 0);
    assert.match(card.text, /Shooter\s*A\s*5 vs 8\s*1/, 'the 6 exploded silently: 6 + 3 = 9');
  });
});
