// TESTING.md sections 15 (Rules Reference window), 20 (page-reference tooltips) and 22q.
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeShooter, makeTarget, makeMage, makeRigger, makeCar, makeDecker } from '../fixtures.mjs';
import { fire } from '../flows.mjs';

let page, shooter, target, mage, rigger, car, decker;

/** The data-tooltip of the first element matching `sel` inside `root` (a locator). */
const tip = (root, sel) => root.locator(sel).first().getAttribute('data-tooltip');

describe('Page-reference tooltips and the Rules Reference window', () => {
  before(async () => {
    ({ page } = await H.openGM());
    await H.resetWorld(page);
    shooter = await makeShooter(page, { karma: 3 });
    target  = await makeTarget(page);
    mage    = await makeMage(page);
    rigger  = await makeRigger(page);
    car     = await makeCar(page, { driverId: rigger });
    decker  = await makeDecker(page);
  });

  test('20a: skill, weapon and spell rolls keep their hover text and add the page', async () => {
    const sheet = await H.openSheet(page, shooter);
    const skill = await tip(sheet, '.skill-name[data-action="rollSkill"]');
    assert.match(skill, /^Roll Pistols — 📖 CR 91 \(defaulting CR 84\)$/);
    assert.match(await tip(sheet, '[data-action="rollWeapon"]'), /📖 CR 109$/);
    const m = await H.openSheet(page, mage);
    assert.match(await tip(m, '[data-action="rollSpell"]'), /📖 CR 181$/);
  });

  test('20b/22q: wound boxes, initiative, Full Defense, Karma calculator and Karma ↺ show a reference', async () => {
    const sheet = await H.openSheet(page, shooter);
    assert.match(await tip(sheet, '[data-action="woundBox"]'), /📖 CR 125–126/);
    assert.match(await tip(sheet, '[data-action="rollInitiative"]'), /📖 CR 100/);
    assert.match(await tip(sheet, '[data-action="toggleFullDefense"]'), /📖 CR 123/);
    assert.match(await tip(sheet, '[data-action="spendKarmaCalculator"]'), /📖 CR 244–245/);
    assert.match(await tip(sheet, '[data-action="refreshKarmaPool"]'), /📖 CR 246/);
  });

  test('20c: vehicle sheet Driving Test CR 134, Drone Comprehension CR 157, EW buttons R3', async () => {
    const sheet = await H.openSheet(page, car);
    assert.match(await tip(sheet, '[data-action="drivingTest"]'), /📖 CR 134/);
    assert.match(await tip(sheet, '[data-action="droneComprehension"]'), /📖 CR 157/);
    assert.match(await tip(sheet, '[data-action="mijiAttack"]'), /📖 R3 38–40/);
    assert.match(await tip(sheet, '[data-action="eccmRepair"]'), /📖 R3 145/);
  });

  test('20d: GM tools on the Rollable Tables tab; Falling Damage has none', async () => {
    await page.evaluate(() => ui.sidebar.changeTab('tables', 'primary'));
    const dir = page.locator('#tables');
    await dir.locator('.sr3e-surprise-btn').first().waitFor({ state: 'attached' });
    const expect = {
      'sr3e-chase-btn': 'CR 138–145', 'sr3e-salsa-btn': 'CR 119', 'sr3e-barrier-btn': 'CR 124–125',
      'sr3e-escape-btn': 'CR 87', 'sr3e-surprise-btn': 'CR 108–109', 'sr3e-reward-btn': 'CR 242–244',
      'sr3e-driving-btn': 'CR 134',
    };
    for (const [cls, ref] of Object.entries(expect)) {
      assert.match(await tip(dir, `.${cls}`) ?? '', new RegExp(`📖 ${ref}`), cls);
    }
    assert.doesNotMatch(await tip(dir, '.sr3e-falling-btn') ?? '', /📖/);
  });

  test('20e/22q: chat-card buttons carry references in the chat log and the pop-up', async () => {
    const msg = await fire(page, shooter, target, { faces: H.faces(5, 2) });
    for (const root of ['#chat', '#chat-notifications']) {
      const card = page.locator(`${root} [data-message-id="${msg.id}"]`).first();
      if (!(await card.count())) { assert.equal(root, '#chat-notifications', 'the chat log always has it'); continue; }
      assert.match(await tip(card, '.sr-defend-btn'), /📖 CR 113/);
      assert.match(await tip(card, '.sr-karma-btn'), /📖 CR 246/);
    }
  });

  test('20g: Matrix Defragged references on the Matrix tab (user modes MD 10)', async () => {
    const sheet = await H.openSheet(page, decker);
    assert.match(await tip(sheet, '[data-action="setMatrixMode"]'), /📖 MD 10/);
  });

  test('20h: re-opening a sheet never repeats the reference', async () => {
    for (let i = 0; i < 3; i++) {
      await page.evaluate(id => game.actors.get(id).sheet.close(), shooter);
      await page.waitForTimeout(200);
      await H.openSheet(page, shooter);
    }
    const sheet = await H.openSheet(page, shooter);
    await page.evaluate(id => game.actors.get(id).sheet.render(), shooter);   // a plain re-render too
    await page.waitForTimeout(300);
    const all = await sheet.locator('[data-tooltip*="📖"]').evaluateAll(els => els.map(e => e.dataset.tooltip));
    assert.ok(all.length > 10);
    assert.deepEqual(all.filter(t => (t.match(/📖/g) ?? []).length > 1), []);
  });

  test('15a/15b: the header button opens the Rules Reference; search and the Driving Test table work', async () => {
    const sheet = await H.openSheet(page, shooter);
    // The 📖 button in the title bar; the window's ⋮ menu also lists it.
    await sheet.locator('[data-action="toggleControls"]').first().click();
    await page.locator('#context-menu .context-item', { hasText: 'SR3 Rules Reference' }).waitFor({ state: 'visible', timeout: 5_000 });
    await page.keyboard.press('Escape');
    const btn = sheet.locator('.window-header .sr3e-rules-ref-btn');
    await btn.waitFor({ state: 'visible', timeout: 5_000 });
    await btn.click();
    const frame = page.frameLocator('iframe[title="Shadowrun 3e reference"]');
    await frame.locator('#q').waitFor({ state: 'visible', timeout: 15_000 });
    await frame.locator('#nav a[href="#rigging"]').waitFor({ state: 'attached', timeout: 15_000 });   // data loaded
    await frame.locator('#q').fill('driving test');
    const first = frame.locator('#results button').first();
    await first.waitFor({ state: 'visible' });
    assert.match(await frame.locator('#results').innerText(), /Driving Test/);
    await frame.locator('#results button', { hasText: 'Driving Test' }).first().click();
    await frame.locator('#main', { hasText: 'Jacked-in rigger (VCR)' }).waitFor({ timeout: 10_000 });
    const main = await frame.locator('#main').innerText();
    assert.match(main, /Jacked-in rigger \(VCR\)\s*[-−]VCR rating; [-−]\(VCR x 2\) in combat/);
    // In-page links switch section inside the window (they used to load the raw page: blank).
    const before = await frame.locator('#main').innerText();
    await frame.locator('#nav a[href="#home"]').click();
    await frame.locator('#main').filter({ hasNotText: 'Jacked-in rigger (VCR)' }).waitFor({ timeout: 10_000 });
    assert.notEqual(await frame.locator('#main').innerText(), before);
    await frame.locator('#nav a[href="#rigging"]').click();
    await frame.locator('#q').waitFor({ state: 'visible', timeout: 5_000 });
    const href = await page.locator('iframe[title="Shadowrun 3e reference"]').evaluate(f => f.contentWindow.location.href);
    assert.match(href, /^blob:.*#rigging$/, `the window stays on the reference page: ${href}`);
    assert.ok((await frame.locator('#main').innerText()).length > 50, 'the Rigging section has content');
  });

  test('20f: the combat tracker Action Tracker buttons show CR 105–107 (the Token HUD needs the canvas)', async () => {
    const combatId = await page.evaluate(async ([a, b]) => {
      const c = await Combat.create({ scene: null, active: true });
      await c.createEmbeddedDocuments('Combatant', [{ actorId: a, initiative: 12 }, { actorId: b, initiative: 8 }]);
      await c.update({ round: 1, turn: 0 });
      return c.id;
    }, [shooter, target]);
    await page.evaluate(() => ui.sidebar.changeTab('combat', 'primary'));
    await page.evaluate(() => ui.combat.render(true));
    const tracker = page.locator('#combat .sr3e-action-tracker').first();
    await tracker.waitFor({ state: 'attached', timeout: 10_000 });
    const tips = await page.locator('#combat .sr3e-action-tracker button').evaluateAll(b => b.map(x => x.dataset.tooltip ?? ''));
    assert.ok(tips.length >= 2);
    for (const t of tips) assert.match(t, /📖 CR 105–107/);
    await page.evaluate(id => game.combats.get(id).delete(), combatId);
  });
});

