// GM tools on the Rollable Tables tab, the Surprise Test (TESTING.md 19, CR 108–109) and the
// Chase Scene's Open Test (23d).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget, makeRigger, makeCar } from '../fixtures.mjs';
import { fire, startMelee } from '../flows.mjs';

let page;

const TOOLS = {
  'sr3e-chase-btn':    'Vehicle Chase',
  'sr3e-driving-btn':  'Driving Test',
  'sr3e-clocks-btn':   'Threat Clocks',
  'sr3e-reward-btn':   'Session Rewards',
  'sr3e-salsa-btn':    'Chunky Salsa',
  'sr3e-barrier-btn':  'Barrier Damage',
  'sr3e-falling-btn':  'Falling Damage',
  'sr3e-escape-btn':   'Escape Artist',
  'sr3e-surprise-btn': 'Surprise Test',
};

/** Run a Surprise Test: Shooter on side A, Target on side B (optionally ambushing). */
async function surprise(faces, { ambush = true } = {}) {
  const shooter = await makeShooter(page);
  const target  = await makeTarget(page);
  const before  = await H.messageCount(page);
  await H.start(page, () => game.sr3e.SR3ESurprise.open());
  const d = await H.dialog(page, 'Surprise Test');
  const row = id => d.locator(`tr.sp-row[data-id="${id}"]`);
  await row(shooter).locator('.sp-side').selectOption('A');
  await row(target).locator('.sp-side').selectOption('B');
  if (ambush) await row(target).locator('.sp-amb').check();
  await H.rig(page, faces);                       // Shooter's 5 dice, then Target's 3
  await H.press(d, 'Roll Surprise');
  return { shooter, target, card: await H.nextMessage(page, before) };
}

/** Fire the Shooter's Predator at Target (first in the list). */
async function shoot(shooter) {
  await H.clearNotes(page);
  await H.rig(page, H.faces(5, 1));
  const before = await H.messageCount(page);
  await H.start(page, id => game.actors.get(id).items.getName('Ares Predator').rollWeapon(), shooter);
  await H.press(await H.dialog(page, 'Select Target'), 'Confirm');
  await H.press(await H.dialog(page, 'Fire Mode'), 'Confirm Mode');
  await H.press(await H.dialog(page, 'Weapon Roll Options'), 'Roll');
  await H.nextMessage(page, before);
  return (await H.notes(page)).filter(n => n.kind === 'warn').map(n => n.msg).join(' | ');
}

describe('GM tools (Rollable Tables tab)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('every GM tool button opens its window', async () => {
    await H.resetWorld(page);
    await makeCar(page, { driverId: await makeRigger(page) });   // the Driving Test asks for a vehicle
    await makeShooter(page);                                     // the Surprise Test needs two characters
    await makeTarget(page);
    await page.evaluate(() => ui.sidebar.changeTab('tables', 'primary'));
    await page.locator('.sr3e-table-tools .sr3e-surprise-btn').waitFor({ state: 'attached' });
    const found = await page.locator('.sr3e-table-tools button').evaluateAll(b => b.map(x => x.className));
    assert.deepEqual(found.sort(), Object.keys(TOOLS).sort());
    for (const [cls, title] of Object.entries(TOOLS)) {
      await page.locator(`.sr3e-table-tools .${cls}`).dispatchEvent('click');
      await page.waitForFunction(t => [...foundry.applications.instances.values()]
        .some(a => a.rendered && a.title.includes(t)), title, { timeout: 5_000 })
        .catch(async () => assert.fail(`${cls} did not open "${title}"; open: ${await page.evaluate(() =>
          [...foundry.applications.instances.values()].filter(a => a.rendered && a.title).map(a => a.title).slice(-3).join(', '))}`));
      await page.evaluate(async t => {
        for (const a of [...foundry.applications.instances.values()]) if (a.rendered && a.title.includes(t)) await a.close();
      }, title);
    }
  });

  test('19b/19c: ambushers roll at TN 2; a character every opponent beat is completely surprised', async () => {
    await H.resetWorld(page);
    const { card } = await surprise([2, 2, 2, 2, 2, 5, 5, 5]);   // Shooter 0, Target 3
    assert.match(card.text, /Shooter\s*A\s*5 vs 4\s*0/);
    assert.match(card.text, /Target\s*🎯\s*B\s*3 vs 2\s*3/);
    assert.match(card.text, /Completely surprised/);
    assert.match(card.html, /sr-surprise-clear-btn/);
  });

  test('19 (CR 109): a tie means neither can act against the other, but nobody is completely surprised', async () => {
    await H.resetWorld(page);
    const { card } = await surprise([5, 5, 5, 2, 2, 5, 5, 5]);   // 3 vs 3
    assert.equal((card.text.match(/Surprised by/g) ?? []).length, 2);
    assert.doesNotMatch(card.text, /Completely surprised/);
  });

  test('19e/19i: acting against whoever surprised you warns; 🧹 clears it', async () => {
    await H.resetWorld(page);
    const { shooter, target, card } = await surprise([2, 2, 2, 2, 2, 5, 5, 5]);
    assert.match(await shoot(shooter), /surprised by Target.*p\.109/);
    // Target was not surprised by the Shooter, so the Shooter firing is the only warning case.
    await H.clickInMessage(page, card.id, '.sr-surprise-clear-btn');
    await page.waitForFunction(() => !(game.settings.get('The2ndChumming3e', 'surpriseState')?.pairs ?? []).length);
    assert.equal(await shoot(shooter), '', 'no warning after Clear');
    void target;
  });

  test('23d: the Chase Open Test explodes every 6 by hand and keeps the highest total', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page);
    await H.rig(page, [6, 3, 2]);
    await H.start(page, id => game.sr3e.SR3EVehicleChase._openTestRoll(3, game.actors.get(id), 'Driver Points')
      .then(r => { window.__t.open = r; }), shooter);
    const win = await H.dialog(page, 'Rule of Six');
    const text = await win.innerText();
    assert.match(text, /Open Test/);
    assert.match(text, /Highest so far: 6/);
    await H.rig(page, [6]);                        // explodes again
    await H.press(win, 'Roll explosions');
    await page.waitForTimeout(400);                // the next wave opens a fresh window
    await H.rig(page, [2]);
    await H.press(await H.dialog(page, 'Rule of Six'), 'Roll explosions');
    await page.waitForFunction(() => window.__t.open);
    const res = await page.evaluate(() => window.__t.open);
    assert.equal(res.highest, 14, '6 + 6 + 2');
  });

  const UNARMED = { name: 'Unarmed Combat', type: 'skill', system: { rating: 3, category: 'Combat skills', linkedAttribute: 'strength' } };
  const warnings = async () => (await H.notes(page)).filter(n => n.kind === 'warn').map(n => n.msg).join(' | ');

  /** Surprise Test where the Target (side B, no ambush) rolls 0 and the Shooter 3: Target is surprised. */
  async function targetSurprised() {
    await H.resetWorld(page);
    const shooter = await makeShooter(page, { extraItems: [UNARMED] });
    const target  = await makeTarget(page, { unarmed: 3 });
    const npc2    = await makeTarget(page, { name: 'Bystander', unarmed: 3 });
    await H.start(page, () => game.sr3e.SR3ESurprise.open());
    const d = await H.dialog(page, 'Surprise Test');
    const row = id => d.locator(`tr.sp-row[data-id="${id}"]`);
    await row(shooter).locator('.sp-side').selectOption('A');
    await row(target).locator('.sp-side').selectOption('B');
    if (await row(npc2).count()) await row(npc2).locator('.sp-in').uncheck();
    await H.rig(page, [5, 5, 5, 2, 2, 2, 2, 2]);
    const before = await H.messageCount(page);
    await H.press(d, 'Roll Surprise');
    const card = await H.nextMessage(page, before);
    await page.waitForFunction(([t, s]) => game.sr3e.SR3ESurprise.isSurprisedBy(t, s), [target, shooter]);
    return { shooter, target, npc2, card };
  }

  test('19d: the physical-dice option asks for each character\'s successes', async () => {
    await H.resetWorld(page);
    const shooter = await makeShooter(page);
    const target  = await makeTarget(page);
    await H.start(page, () => game.sr3e.SR3ESurprise.open());
    const d = await H.dialog(page, 'Surprise Test');
    await d.locator(`tr.sp-row[data-id="${shooter}"] .sp-side`).selectOption('A');
    await d.locator(`tr.sp-row[data-id="${target}"] .sp-side`).selectOption('B');
    await d.locator('#sp-physical').check();
    const before = await H.messageCount(page);
    await H.press(d, 'Roll Surprise');
    for (const [name, n] of [['Shooter', 2], ['Target', 1]]) {
      const p = await H.dialog(page, `Surprise: ${name} (Reaction)`);
      await p.locator('#phys-successes').fill(String(n));
      await H.press(p, 'Confirm');
    }
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /Shooter\s*A\s*5 vs 4\s*2/);
    assert.match(card.text, /Target\s*B\s*3 vs 4\s*1/);
  });

  test('19f: a surprised defender who adds Combat Pool to a dodge is warned; the dodge proceeds', async () => {
    const { shooter, target } = await targetSurprised();
    const msg = await fire(page, shooter, target, { faces: H.faces(5, 2) });
    await H.clearNotes(page);
    await H.rig(page, [5]);
    const before = await H.messageCount(page);
    await H.clickInMessage(page, msg.id, '.sr-defend-btn');
    const dlg = await H.dialog(page, 'Dodge');
    assert.match(await dlg.innerText(), /was surprised by Shooter: no Combat Pool/);
    await dlg.locator('#dg-dice').fill('1');
    await H.press(dlg, 'Dodge');
    await H.nextMessage(page, before);
    assert.match(await warnings(), /Target was surprised by Shooter and can't use Combat Pool to defend against them \(SR3 p\.109\)/);
  });

  test('19g/19h: melee warns when the surprised PC attacks, or defends with pool, against who surprised them; not against anyone else', async () => {
    const { shooter, target, npc2 } = await targetSurprised();
    // The surprised Target attacks the Shooter.
    let card = await startMelee(page, target, shooter);
    await H.clearNotes(page);
    await H.rig(page, [...H.faces(3, 1), ...H.faces(3, 1)]);
    let before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-melee-roll-btn');
    await H.waitForMessage(page, /Result/, { after: before });
    assert.match(await warnings(), /Target was surprised by Shooter and can't act against them/);
    // The Shooter attacks; the Target defends with Combat Pool.
    card = await startMelee(page, shooter, target);
    await page.locator(`#chat [data-message-id="${card.id}"] .sr-melee-def-pool`).first().fill('1');
    await H.clearNotes(page);
    await H.rig(page, [...H.faces(3, 1), ...H.faces(4, 1)]);
    before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-melee-roll-btn');
    await H.waitForMessage(page, /Result/, { after: before });
    assert.match(await warnings(), /Target was surprised by Shooter and can't use Combat Pool to defend against them/);
    // 19h: against the Bystander, who didn't surprise them: no warning.
    card = await startMelee(page, target, npc2);
    await page.locator(`#chat [data-message-id="${card.id}"] .sr-melee-def-pool`).first().fill('1');
    await H.clearNotes(page);
    await H.rig(page, [...H.faces(3, 1), ...H.faces(4, 1)]);
    before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-melee-roll-btn');
    await H.waitForMessage(page, /Result/, { after: before });
    assert.doesNotMatch(await warnings(), /surprised/);
  });
});

