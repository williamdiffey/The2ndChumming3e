// TESTING.md section 13 (Matrix, Defragged ruleset): cybercombat ties (MD p.26), dumpshock by user
// mode (MD p.27) and Convergence (Overwatch 10).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeHost, makeDecker } from '../fixtures.mjs';

let page, host, alice;

async function fresh(mode = 'VR-Cold') {
  await H.resetWorld(page);
  host  = await makeHost(page, { system: 6 });
  alice = await makeDecker(page, { name: 'Alice', hostId: host, mode });
}

/** Run the GM dumpshock trigger on Alice; `power` types a value after the host is picked. */
async function dumpshock({ power = null } = {}) {
  const before = await H.messageCount(page);
  await H.start(page, id => game.actors.get(id).rollDumpshock(), alice);
  const d = await H.dialog(page, 'Dumpshock');
  if (power !== null) await d.locator('#ds-power').fill(String(power));
  await H.press(d, 'Apply Dumpshock');
  return H.nextMessage(page, before);
}

describe('Matrix — Defragged (MD pp.26–27)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('13b: a cybercombat tie goes to the defender (MD p.26)', async () => {
    await fresh();
    await makeDecker(page, { name: 'Bob', hostId: host, mode: 'VR-Hot' });
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollCybercombat(), alice);
    await H.press(await H.dialog(page, 'Cybercombat'), 'Confirm');
    const card = await H.nextMessage(page, before);
    await H.rig(page, [5, 5, 2, 2, 5, 5, 2, 2]);   // Alice 2, Bob 2
    before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-cc-roll-btn');
    const res = await H.waitForMessage(page, /Cybercombat Result/, { after: before });
    assert.match(res.text, /Defender wins! 2 vs 2 \(net 0\)/);
  });

  test('13c: VR-Cold dumpshock is System 6 Serious Stun, +2 TN note, no armour (TN 6)', async () => {
    await fresh('VR-Cold');
    const card = await dumpshock();
    assert.match(card.text, /6S Stun/);
    assert.match(card.text, /\+2 to all target numbers for the next 10 minutes/);
    const before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-soak-btn');
    const soak = await H.nextMessage(page, before);
    assert.match(soak.text, /armour doesn't apply/);
    assert.equal(await page.locator(`#chat [data-message-id="${soak.id}"] .sr-soak-tn`).first().inputValue(), '6');
  });

  test('13d: VR-Hot dumpshock is Physical', async () => {
    await fresh('VR-Hot');
    assert.match((await dumpshock()).text, /6S Physical/);
  });

  test('13e: Tortoise and AR are immune (no soak button)', async () => {
    for (const mode of ['TRM', 'AR']) {
      await fresh(mode);
      const card = await dumpshock();
      assert.match(card.text, /immune to dumpshock/, mode);
      assert.doesNotMatch(card.html, /sr-soak-btn/, mode);
    }
  });

  test('13f: a typed Power overrides the host\'s System Rating', async () => {
    await fresh();
    assert.match((await dumpshock({ power: 9 })).text, /9S Stun/);
  });

  test('13g: Overwatch 10 triggers Convergence with a System S dumpshock', async () => {
    await fresh();
    await page.evaluate(h => game.actors.get(h).update({ 'system.overwatchCurrent': 9 }), host);
    const before = await H.messageCount(page);
    await page.evaluate(([h, a]) => game.sr3e.SR3EActor._incrementOverwatch(h, a), [host, alice]);
    const conv = await H.waitForMessage(page, /CONVERGENCE/, { after: before });
    assert.match(conv.text, /GOD Response activated/);
    assert.match(conv.text, /6S Stun/);
    assert.match(conv.html, /sr-soak-btn/);
  });

  test('13h: 🔎 Data search — Search Test TN, tortoise time, success splits and the GM\'s Wrong Party note (MTX 129–131)', async () => {
    await fresh('TRM');
    await page.evaluate(id => game.actors.get(id).createEmbeddedDocuments('Item', [{ name: 'Computer', type: 'skill',
      system: { rating: 4, category: 'Technical skills', linkedAttribute: 'intelligence' } }]), alice);
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollMatrixSearch(), alice);
    const d = await H.dialog(page, 'Data Search');
    assert.equal(await d.locator('#msr-comp').inputValue(), 'tortoise', 'Tortoise mode is preselected in TRM');
    assert.equal(await d.locator('#msr-tn').inputValue(), '7', 'standard 5 + tortoise 2');
    await d.locator('#msr-type').selectOption('simple');
    assert.equal(await d.locator('#msr-tn').inputValue(), '6');
    await d.locator('#msr-low').check();
    assert.equal(await d.locator('#msr-tn').inputValue(), '8', 'low profile +2');
    await d.locator('#msr-low').uncheck();
    await d.locator('#msr-comp').selectOption('deck');
    assert.equal(await d.locator('#msr-tn').inputValue(), '4');
    await d.locator('#msr-topic').fill('Mr. Johnson');
    await H.rig(page, [4, 5, 5, 5, 1]);   // base time 1D6 = 4 hours; 3 successes
    await H.press(d, 'Search');
    const card = await H.waitForMessage(page, /Data search — Simple/, { after: before });
    assert.match(card.text, /Computer 4 vs TN 4/);
    assert.match(card.text, /3 successes/);
    assert.match(card.text, /3: More details/);
    assert.match(card.text, /1: General info.*2 hours \(÷ 2\)/);
    const wp = await H.waitForMessage(page, /Wrong Party Test/, { after: before });
    assert.match(wp.text, /Roll 3D6 vs TN 6/);
  });
});
