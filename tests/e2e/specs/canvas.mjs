// TESTING.md 8b–8d (grenades) and 20f (Token HUD): these need the game canvas, so they run only
// with `npm run test:e2e:canvas` (SR3E_CANVAS=1; slower, the canvas is software-rendered).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget } from '../fixtures.mjs';

let page, thrower, target;
const GRENADE = { name: 'HE Grenade', type: 'thrown', system: { damage: '10S', category: 'GR', isAoE: true, quantity: 5 } };
const THROWING = { name: 'Throwing Weapons', type: 'skill', system: { rating: 4, category: 'Combat skills', linkedAttribute: 'strength' } };

// Scene: 1 grid square = 100 px = 1 m. Thrower 12 m west of the blast point (Strength 5: Short
// range is 15 m, TN 4, and outside the 10 m blast), Target 3 m east of it.
const BLAST = { x: 2550, y: 1050 };

/** Put an actor's token on the scene with its centre at (cx, cy). */
const placeToken = (actorId, cx, cy) => page.evaluate(async ([id, x, y]) => {
  const a = game.actors.get(id);
  const data = { ...(await a.getTokenDocument()).toObject(), x: x - 50, y: y - 50, actorLink: true };
  await canvas.scene.createEmbeddedDocuments('Token', [data]);
}, [actorId, cx, cy]);

/** Throw the grenade: aim at BLAST with a real click on the canvas, then roll with `blast`. */
async function throwGrenade({ blast = 'offensive', faces = H.faces(4, 3) } = {}) {
  const before = await H.messageCount(page);
  await H.start(page, id => game.actors.get(id).items.getName('HE Grenade').rollWeapon(), thrower);
  // Wait until the aiming circle is live, then click the blast point.
  await page.waitForFunction(() => canvas.stage.listenerCount('pointerdown') > 0);
  // Clear notifications (they sit over the top of the board) and click below them.
  const pt = await page.evaluate(b => {
    ui.notifications.clear?.();
    document.querySelectorAll('#notifications li, #chat-notifications .message').forEach(e => e.remove());
    // Foundry's "new world" tour puts a full-screen overlay over the board.
    try { foundry.nue?.Tour?.activeTour?.exit?.(); } catch { /* none */ }
    document.querySelectorAll('.tour-overlay, .tour-fadeout, aside.tour').forEach(e => e.remove());
    return canvas.clientCoordinatesFromCanvas(b);
  }, BLAST);
  const under = await page.evaluate(p => { const e = document.elementFromPoint(p.x, p.y); return e?.tagName === 'CANVAS' ? 'CANVAS' : `${e?.tagName}#${e?.id}.${e?.className} in ${e?.parentElement?.id}/${e?.closest('[id]')?.id} at ${p.x},${p.y}`; }, pt);
  assert.equal(under, 'CANVAS', 'nothing covers the click point');
  await page.mouse.move(pt.x, pt.y);
  await page.mouse.click(pt.x, pt.y);
  const dlg = await H.dialog(page, 'AoE');
  await dlg.locator('#sr-blast').selectOption(blast);
  const tn = Number(await dlg.locator('#sr-tn').inputValue());
  await H.rig(page, faces);
  await H.press(dlg, 'Roll to Throw');
  const card = await H.waitForMessage(page, /grenade/, { after: before });
  return { card, tn, before };
}

describe('Canvas: grenades and the Token HUD (SR3 pp.118–119)', () => {
  before(async () => {
    ({ page } = await H.openGM());
    await H.resetWorld(page);
    await page.evaluate(async () => {
      for (const s of game.scenes.contents) await s.delete();
      const s = await Scene.create({ name: 'Test grid', width: 4000, height: 2000, padding: 0,
        grid: { type: 1, size: 100, distance: 1, units: 'm' } });
      await s.activate();
      await s.view();
    });
    await page.waitForFunction(() => canvas.ready && canvas.scene?.name === 'Test grid', null, { timeout: 60_000 });
    thrower = await makeShooter(page, { extraItems: [GRENADE, THROWING] });
    target  = await makeTarget(page);
    await page.evaluate(id => game.actors.get(id).update({ 'system.attributes.strength.base': 5, 'system.attributes.strength.value': 5 }), thrower);
    await placeToken(thrower, BLAST.x - 1200, BLAST.y);
    await placeToken(target, BLAST.x + 300, BLAST.y);
    // Pan so the blast point shows in the lower half of the window, clear of the notifications.
    await page.evaluate(b => canvas.animatePan({ x: b.x, y: b.y - 600, scale: 0.25, duration: 0 }), BLAST);
  });

  test('8c/8d: offensive 10S at 3 m = Power 7, defensive = 4; blast soak cards default to Impact', async () => {
    let { card } = await throwGrenade({ blast: 'offensive' });
    assert.match(card.text, /Direct hit/);
    assert.match(card.text, /Target[^]*\b7S\b/);
    // 8d: the Target's soak button opens a card set to Impact armour.
    const before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-soak-btn');
    const soak = await H.nextMessage(page, before);
    const armour = await page.locator(`#chat [data-message-id="${soak.id}"] .sr-soak-armor-type`).first().inputValue();
    assert.equal(armour, 'impact');
    ({ card } = await throwGrenade({ blast: 'defensive' }));
    assert.match(card.text, /Target[^]*\b4S\b/);
    await page.evaluate(() => Promise.all(canvas.scene.regions.map(r => r.delete())));
  });

  test('8b: a wounded thrower adds the wound modifier to the throw TN', async () => {
    await page.evaluate(id => game.actors.get(id).update({ 'system.wounds.stun.value': 3 }), thrower);
    const { card, tn } = await throwGrenade();
    assert.match(card.text, new RegExp(`vs TN ${tn + 2}\\b`), 'Moderate wound: +2');
    await page.evaluate(id => game.actors.get(id).update({ 'system.wounds.stun.value': 0 }), thrower);
    await page.evaluate(() => Promise.all(canvas.scene.regions.map(r => r.delete())));
  });

  test('20f: the Token HUD 🎯 button shows its page reference', async () => {
    await page.evaluate(id => {
      const tok = canvas.tokens.placeables.find(t => t.actor?.id === id);
      tok.control({ releaseOthers: true });
      return canvas.hud.token.bind(tok);
    }, thrower);
    const btn = page.locator('#token-hud .sr3e-attack-hud').first();
    await btn.waitFor({ state: 'attached', timeout: 10_000 });
    assert.match(await btn.getAttribute('data-tooltip'), /📖 CR 109 \(melee CR 120\)/);
  });
});
