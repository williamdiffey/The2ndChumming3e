// TESTING.md section 28 (Matrix, Orthodox ruleset): Hacking Pool, alerts, running IC and
// cybercombat per the core rulebook (SR3 pp.207–226). Switches the world to Orthodox for this
// spec and back to Defragged afterwards.
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';

let page, host, decker, ic;

const attrs = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { base: v }]));

/**
 * Orange host, Security Value 6, Access 5. Decker: INT 6, MPCP 6 (Hacking Pool ⌊12 ÷ 3⌋ = 4),
 * persona Bod 4, Masking 4, Computer 5, Attack-S 4 and Armor 2. Killer IC rating 6.
 */
async function fresh({ alert = 'none', icOnHost = true } = {}) {
  await H.resetWorld(page);
  host = await H.createActor(page, {
    name: 'Orange Host', type: 'host',
    system: {
      orthodoxSecurityCode: 'Orange', orthodoxSecurityValue: 6, orthodoxAlertLevel: alert,
      orthodoxSubsystems: { access: 5, control: 6, index: 4, files: 5, slave: 4 },
    },
  });
  ic = await H.createActor(page, {
    name: 'Killer', type: 'ic',
    system: { rating: 6, orthodoxIcType: 'Killer', activeHostId: host },
  });
  if (icOnHost) {
    await page.evaluate(([h, i]) => game.actors.get(h).update({
      'system.orthodoxActiveIC': [{ actorId: i, name: 'Killer', icType: 'Killer', rating: 6, alertRequired: 'any' }],
    }), [host, ic]);
  }
  decker = await H.createActor(page, {
    name: 'Decker', type: 'character',
    system: {
      attributes: attrs({ body: 4, quickness: 4, strength: 3, charisma: 3, intelligence: 6, willpower: 4 }),
      orthodoxDeck: { mccp: 6, bod: 4, evasion: 4, masking: 4, sensor: 4 },
      orthodoxRunState: { currentHostId: host },
    },
    items: [
      { name: 'Computer', type: 'skill', system: { rating: 5, category: 'Technical skills', linkedAttribute: 'intelligence' } },
      { name: 'Attack-S', type: 'program', system: { rating: 4, multiplier: 4, category: 'attack' } },
      { name: 'Armor', type: 'program', system: { rating: 2, multiplier: 3, category: 'defense' } },
    ],
  });
}

/** Opens the decker's Cybercombat dialog, applies `set` to it, posts the card; returns it. */
async function deckerAttack(set = async () => {}) {
  const before = await H.messageCount(page);
  await H.start(page, id => game.actors.get(id).rollOrthodoxCybercombat(), decker);
  const d = await H.dialog(page, 'Cybercombat Attack');
  await set(d);
  await H.press(d, 'Attack');
  return H.nextMessage(page, before);
}

/** Rolls a posted decker-attack card with rigged faces; returns the result card. */
async function rollCard(card, btnClass, faces) {
  await H.rig(page, faces);
  const before = await H.messageCount(page);
  await H.clickInMessage(page, card.id, btnClass);
  return H.waitForMessage(page, /Result/, { after: before });
}

describe('Matrix — Orthodox (SR3 pp.207–226)', () => {
  before(async () => {
    ({ page } = await H.openGM());
    await H.setMatrixRuleset(page, 'orthodox');
  });
  after(async () => {
    await H.resetWorld(page);
    await H.setMatrixRuleset(page, 'defragged');
  });

  test('28a: the System Test offers the Orthodox Hacking Pool, ⌊(INT + MPCP) ÷ 3⌋ (SR3 p.207)', async () => {
    await fresh();
    const before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
    const d = await H.dialog(page, 'System Test');
    assert.match(await d.textContent(), /Hacking Pool: 4/);
    await d.locator('#ost-hp').fill('2');
    await H.press(d, 'Roll');
    const card = await H.nextMessage(page, before);
    const dice = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
      .querySelector('.sr-ost-decker-dice').value, card.id);
    assert.equal(String(dice), '7');   // Computer 5 + 2 Hacking Pool
    assert.equal(await H.actorData(page, decker, a => a.system.derived.availableOrthodoxHackingPool), 2);
  });

  test('28b: no alert leaves the subsystem as the TN; passive and active add 2 (SR3 p.211)', async () => {
    for (const [alert, tn] of [['none', 5], ['passive', 7], ['active', 7], ['shutdown', 7]]) {
      await fresh({ alert });
      const before = await H.messageCount(page);
      await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
      await H.press(await H.dialog(page, 'System Test'), 'Roll');
      const card = await H.nextMessage(page, before);
      const val = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
        .querySelector('.sr-ost-decker-tn').value, card.id);
      assert.equal(String(val), String(tn), `alert ${alert}`);
    }
  });

  test('28c: the decker sheet shows the host\'s alert; setting it there changes the host (SR3 p.211)', async () => {
    await fresh({ alert: 'passive' });
    const sheet = await H.openSheet(page, decker);
    await sheet.locator('nav.sheet-tabs [data-tab="matrix"]').click();
    const passive = sheet.locator('[data-action="setOrthoAlertLevel"][data-level="passive"]');
    await passive.waitFor();
    assert.match(await passive.getAttribute('class'), /sr-veh-vcr-active/);
    await sheet.locator('[data-action="setOrthoAlertLevel"][data-level="active"]').click();
    await page.waitForFunction(h => game.actors.get(h).system.orthodoxAlertLevel === 'active', host);
    await page.evaluate(id => game.actors.get(id).sheet.close(), decker);
  });

  test('28d: the Hacking Pool refresh button on the Orthodox Matrix tab clears what was spent', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).update({ 'system.hackingPoolSpent': 3 }), decker);
    const sheet = await H.openSheet(page, decker);
    await sheet.locator('nav.sheet-tabs [data-tab="matrix"]').click();
    await sheet.locator('.derived-block [data-action="refreshHackingPool"]').click();
    await page.waitForFunction(id => game.actors.get(id).system.hackingPoolSpent === 0, decker);
    await page.evaluate(id => game.actors.get(id).sheet.close(), decker);
  });

  test('28e: Deploy on the host sheet marks the IC as running there; Cybercombat lists it', async () => {
    await fresh({ icOnHost: false });
    // Nothing running yet.
    await H.clearNotes(page);
    await page.evaluate(id => game.actors.get(id).rollOrthodoxCybercombat(), decker);
    assert.ok((await H.notes(page)).some(n => /No IC is running on Orange Host/.test(n.msg)));
    // Add it to the host's Active IC and deploy it from the host sheet.
    await page.evaluate(([h, i]) => game.actors.get(h).update({
      'system.orthodoxActiveIC': [{ actorId: i, name: 'Killer', icType: 'Killer', rating: 6, alertRequired: 'any' }],
    }), [host, ic]);
    await page.evaluate(i => game.actors.get(i).update({ 'system.activeHostId': '' }), ic);
    const hs = await H.openSheet(page, host);
    await hs.locator('[data-action="switchTab"][data-tab="ic"]').click();
    await hs.locator('[data-action="deployIC"]').first().click();
    await page.waitForFunction(([i, h]) => {
      const s = game.actors.get(i).system; return s.deployed === true && s.activeHostId === h;
    }, [ic, host]);
    await page.evaluate(id => game.actors.get(id).sheet.close(), host);
    const card = await deckerAttack();
    assert.match(card.text, /attacks Killer/);
  });

  test('28f: the decker\'s attack uses the utility: rating dice, Power = rating, its level; IC are Legitimate (SR3 p.221, 224, 226)', async () => {
    await fresh();
    let seen;
    const card = await deckerAttack(async d => {
      seen = {
        dice:  await d.locator('#occ-dice').inputValue(),
        power: await d.locator('#occ-pwr').inputValue(),
        level: await d.locator('#occ-level').inputValue(),
        tn:    await d.locator('#occ-tn').inputValue(),
      };
      await d.locator('#occ-status').selectOption('intruding');
      seen.tnIntruding = await d.locator('#occ-tn').inputValue();
      await d.locator('#occ-status').selectOption('legitimate');
    });
    assert.deepEqual(seen, { dice: '4', power: '4', level: 'S', tn: '5', tnIntruding: '4' });
    assert.match(card.text, /Attack-S: 4S \(Serious\)/);
  });

  test('28g: a tie does the base damage; the IC Condition Monitor fills from the card (SR3 p.226)', async () => {
    await fresh();
    const card = await deckerAttack();
    // Attack: 4 dice at TN 5, 2 hits. Resist: 6 dice at TN 4, 2 hits.
    const res = await rollCard(card, '.sr-occ-roll-btn', [5, 5, 2, 2, 5, 5, 2, 2, 2, 2]);
    assert.match(res.text, /2 vs 2, not staged → 4S \(6 boxes\)/);
    await H.clickInMessage(page, res.id, '.sr-occ-assign-btn');
    await page.waitForFunction(i => game.actors.get(i).system.woundValue === 6, ic);
  });

  test('28h: every 2 net for the defender stages down; below Light is no damage; 0 hits misses (SR3 p.226)', async () => {
    await fresh();
    // 1 vs 4: net −3 → down 1 → Moderate.
    let res = await rollCard(await deckerAttack(), '.sr-occ-roll-btn', [5, 2, 2, 2, 5, 5, 5, 5, 2, 2]);
    assert.match(res.text, /1 vs 4, staged down 1 → 4M \(3 boxes\)/);
    // 1 vs 6: net −5 → down 2 → Light.
    res = await rollCard(await deckerAttack(), '.sr-occ-roll-btn', [5, 2, 2, 2, 5, 5, 5, 5, 5, 5]);
    assert.match(res.text, /staged down 2 → 4L/);
    // A Light attack staged down 1 (1 vs 3) drops below Light: no damage.
    res = await rollCard(await deckerAttack(async d => d.locator('#occ-level').selectOption('L')),
      '.sr-occ-roll-btn', [5, 2, 2, 2, 5, 5, 5, 2, 2, 2]);
    assert.match(res.text, /resists all the damage/);
    // No attack successes: a miss, and no Damage Resistance roll is made.
    await page.evaluate(() => { window.__t.rolled = 0; });
    res = await rollCard(await deckerAttack(), '.sr-occ-roll-btn', [2, 2, 2, 2]);
    assert.match(res.text, /No successes: the attack misses/);
    assert.equal(await page.evaluate(() => window.__t.rolled), 4);
  });

  test('28al: Slow is an Opposed Test against the Security Value; 1 action lost per 2 net (SR3 p.222)', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).createEmbeddedDocuments('Item',
      [{ name: 'Slow', type: 'program', system: { rating: 5, multiplier: 4, category: 'attack' } }]), decker);
    const card = await deckerAttack(async d => {
      const v = await d.locator('#occ-utilsel option', { hasText: 'Slow' }).getAttribute('value');
      await d.locator('#occ-utilsel').selectOption(v);
    });
    assert.match(card.text, /Opposed Test: Slow 5 against Security Value 6/);
    const tns = await page.evaluate(id => { const h = new DOMParser().parseFromString(game.messages.get(id).content, 'text/html');
      return [h.querySelector('.sr-occ-atk-tn').value, h.querySelector('.sr-occ-soak-dice').value, h.querySelector('.sr-occ-soak-tn').value]; }, card.id);
    assert.deepEqual(tns.map(String), ['5', '6', '5']);   // Orange, Legitimate; Security Value 6 dice vs the Slow rating
    // 5 dice at TN 5: 5 hits. IC 6 dice at TN 5: 1 hit. Net 4 → 2 actions.
    let res = await rollCard(card, '.sr-occ-roll-btn', [5, 5, 5, 5, 5, 5, 2, 2, 2, 2, 2]);
    assert.match(res.text, /5 vs 1: Killer loses 2 actions this turn/);
    await H.clickInMessage(page, res.id, '.sr-ic-suppress-btn');
    await page.waitForFunction(id => (game.actors.get(id).getFlag('The2ndChumming3e', 'suppressedIC') ?? []).length === 1, decker);
    // Net 1: nothing happens.
    res = await rollCard(await deckerAttack(async d => {
      const v = await d.locator('#occ-utilsel option', { hasText: 'Slow' }).getAttribute('value');
      await d.locator('#occ-utilsel').selectOption(v);
    }), '.sr-occ-roll-btn', [5, 5, 2, 2, 2, 5, 2, 2, 2, 2, 2]);
    assert.match(res.text, /2 vs 1: nothing happens to Killer/);
  });

  test('28i: an IC attack is resisted with persona Bod against Power − Armor; no opposed roll (SR3 p.212, 226)', async () => {
    await fresh();
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    const d = await H.dialog(page, 'Attack Decker');
    const seen = {
      tn:    await d.locator('#icia-atk-tn').inputValue(),
      level: await d.locator('#icia-level').inputValue(),
      bod:   await d.locator('#icia-bod').inputValue(),
      armor: await d.locator('#icia-armor').inputValue(),
    };
    assert.deepEqual(seen, { tn: '4', level: 'S', bod: '4', armor: '2' });   // Orange: Intruding TN 4, Serious
    await d.locator('#icia-def-hp').fill('1');
    await H.press(d, 'Post Card');
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /Damage: 6S \(Serious\)/);
    assert.match(card.text, /Resists: Bod 4 \+ 1 HP/);
    const tn = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
      .querySelector('.sr-icia-def-tn').value, card.id);
    assert.equal(String(tn), '4');   // Power 6 − Armor 2
    assert.equal(await H.actorData(page, decker, a => a.system.derived.availableOrthodoxHackingPool), 3);
    // IC 6 dice at TN 4, 3 hits; decker 5 dice at TN 4, 4 hits: defender +1, not staged → 6S.
    const res = await rollCard(card, '.sr-icia-roll-btn', [5, 5, 5, 2, 2, 2, 5, 5, 5, 5, 2]);
    assert.match(res.text, /3 vs 4, not staged → 6S \(6 boxes\)/);
    await H.clickInMessage(page, res.id, '.sr-icia-assign-btn');
    await page.waitForFunction(id => game.actors.get(id).system.orthodoxMatrixCM.value === 6, decker);
  });

  test('28j: Orthodox chat buttons show core-rulebook pages; the Defragged one keeps MD 26', async () => {
    await fresh();
    const res = await rollCard(await deckerAttack(), '.sr-occ-roll-btn', [5, 5, 2, 2, 5, 5, 2, 2, 2, 2]);
    await page.evaluate(() => ui.sidebar?.changeTab?.('chat', 'primary'));
    const tip = await page.locator(`#chat [data-message-id="${res.id}"] .sr-occ-assign-btn`).first().getAttribute('data-tooltip');
    assert.match(tip ?? '', /CR 226/);
    const refs = await page.evaluate(async () => {
      const { applyPageRefs } = await import('/systems/The2ndChumming3e/scripts/SR3EPageRefs.js');
      const out = {};
      for (const cls of ['sr-icia-roll-btn', 'sr-icia-assign-btn', 'sr-cc-roll-btn']) {
        const w = document.createElement('div'); const b = document.createElement('button');
        b.className = cls; w.append(b); applyPageRefs(w); out[cls] = b.dataset.tooltip ?? '';
      }
      return out;
    });
    assert.match(refs['sr-icia-roll-btn'], /CR 222, 226/);
    assert.match(refs['sr-icia-assign-btn'], /CR 226/);
    assert.match(refs['sr-cc-roll-btn'], /MD 26/);
  });

  test('28k: persona damage raises Matrix TNs: 3 boxes = +2 (SR3 p.125, 226)', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).update({ 'system.orthodoxMatrixCM.value': 3 }), decker);
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
    await H.press(await H.dialog(page, 'System Test'), 'Roll');
    let card = await H.nextMessage(page, before);
    const tn = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
      .querySelector('.sr-ost-decker-tn').value, card.id);
    assert.equal(String(tn), '7');   // Access 5 + 2
    let seen;
    await deckerAttack(async d => { seen = await d.locator('#occ-tn').inputValue(); });
    assert.equal(seen, '7');         // Legitimate Orange 5 + 2
  });

  test('28l: stored programs leave active memory and the utility list; storage memory counts them all (SR3 p.207)', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).update({ 'system.orthodoxDeck.activeMemory': 200, 'system.orthodoxDeck.storageMemory': 500 }), decker);
    const atk = await page.evaluate(id => game.actors.get(id).items.find(i => i.name === 'Attack-S').id, decker);
    await page.evaluate(([a, i]) => game.actors.get(a).items.get(i).setFlag('The2ndChumming3e', 'stored', true), [decker, atk]);
    const sheet = await H.openSheet(page, decker);
    await sheet.locator('nav.sheet-tabs [data-tab="matrix"]').click();
    const text = (await sheet.locator('.tab[data-tab="matrix"]').textContent()).replace(/\s+/g, ' ');
    assert.match(text, /Active memory: 12 \/ 200 Mp/);    // Armor 2: 2² × 3
    assert.match(text, /Storage memory: 76 \/ 500 Mp/);   // + Attack-S 4: 4² × 4
    assert.match(text, /Attack-S \(storage only\)/);
    await page.evaluate(id => game.actors.get(id).sheet.close(), decker);
    let opts;
    await deckerAttack(async d => { opts = await d.locator('#occ-utilsel option').allTextContents(); });
    assert.deepEqual(opts, ['Other (enter below)']);
  });

  test('28m: a loaded Sleaze program feeds the Detection Factor (SR3 p.207)', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).createEmbeddedDocuments('Item',
      [{ name: 'Sleaze', type: 'program', system: { rating: 6, multiplier: 3, category: 'utility' } }]), decker);
    const before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
    await H.press(await H.dialog(page, 'System Test'), 'Roll');
    const card = await H.nextMessage(page, before);
    const tn = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
      .querySelector('.sr-ost-host-tn').value, card.id);
    assert.equal(String(tn), '5');   // ⌈(Masking 4 + Sleaze 6) ÷ 2⌉
  });

  test('28n: Matrix Initiative on the sheet uses base Reaction (SR3 p.223)', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).update({ 'system.orthodoxDeck.responseIncrease': 1 }), decker);
    const base = await H.actorData(page, decker, a => a.system.attributes.reaction.base);
    const sheet = await H.openSheet(page, decker);
    await sheet.locator('nav.sheet-tabs [data-tab="matrix"]').click();
    const init = (await sheet.locator('.derived-block', { hasText: 'Matrix Init' }).textContent()).replace(/\s+/g, ' ');
    assert.match(init, new RegExp(`${base + 2} \\+ 2d6`));
    await page.evaluate(id => game.actors.get(id).sheet.close(), decker);
  });

  test('28o: IC types follow the books; an older "Marker" IC reads as a crippler (SR3 p.227–230)', async () => {
    await fresh();
    await page.evaluate(i => game.actors.get(i).update({ 'system.orthodoxIcType': 'Marker' }), ic);
    const sheet = await H.openSheet(page, ic);
    const groups = await sheet.locator('select[name="system.orthodoxIcType"] optgroup').evaluateAll(gs => gs.map(g => g.label));
    assert.deepEqual(groups, ['White IC', 'Gray IC', 'Black IC', 'Constructs']);
    assert.equal(await sheet.locator('select[name="system.orthodoxIcType"]').inputValue(), 'Crippler (Marker)');
    const opts = await sheet.locator('select[name="system.orthodoxIcType"] option').allTextContents();
    for (const t of ['Tar Pit', 'Lethal Black IC', 'Non-Lethal Black IC', 'Ripper (Jam-Rip)']) assert.ok(opts.includes(t), t);
    await page.evaluate(id => game.actors.get(id).sheet.close(), ic);
    // Its attack dialog treats it as a crippler that attacks Masking.
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    const d = await H.dialog(page, 'Attack Decker');
    assert.match(await d.textContent(), /Crippler \(Marker\) attacks the icon's Masking/);
    await H.press(d, 'Cancel');
  });

  test('28p: white or gray IC damage brings a simsense overload Willpower Test; black IC doesn\'t (SR3 p.226–227)', async () => {
    await fresh();
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    await H.press(await H.dialog(page, 'Attack Decker'), 'Post Card');
    const card = await H.nextMessage(page, before);
    const res = await rollCard(card, '.sr-icia-roll-btn', [5, 5, 5, 2, 2, 2, 5, 5, 5, 5]);   // 3 vs 4 → 6S
    before = await H.messageCount(page);
    await H.clickInMessage(page, res.id, '.sr-icia-assign-btn');
    const ov = await H.waitForMessage(page, /Simsense overload/, { after: before });
    assert.match(ov.text, /Willpower Test against TN 5/);
    await H.rig(page, [2, 2, 2, 2]);                                                     // WIL 4, no successes
    before = await H.messageCount(page);
    await H.clickInMessage(page, ov.id, '.sr-overload-btn');
    const fail = await H.waitForMessage(page, /Failed: a Light Stun wound/, { after: before });
    await H.clickInMessage(page, fail.id, '.sr-assign-damage-btn');
    await page.waitForFunction(id => game.actors.get(id).system.wounds.stun.value === 1, decker);
    // Lethal black IC: no overload card.
    await page.evaluate(i => game.actors.get(i).update({ 'system.orthodoxIcType': 'Lethal Black IC' }), ic);
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    await H.press(await H.dialog(page, 'Attack Decker'), 'Post Card');
    const card2 = await H.nextMessage(page, before);
    const res2 = await rollCard(card2, '.sr-icia-roll-btn', [5, 5, 5, 2, 2, 2, 5, 5, 5, 5]);
    before = await H.messageCount(page);
    await H.clickInMessage(page, res2.id, '.sr-icia-assign-btn');
    await page.waitForFunction(id => game.actors.get(id).system.orthodoxMatrixCM.value >= 10, decker);
    await new Promise(r => setTimeout(r, 500));
    assert.ok(!(await H.messagesSince(page, before)).some(m => /Simsense overload/.test(m.html)));
  });

  test('28q: the host sheet offers only the four book security codes (SR3 p.203)', async () => {
    await fresh();
    await page.evaluate(h => game.actors.get(h).update({ 'system.orthodoxSecurityCode': 'Black' }), host);
    const hs = await H.openSheet(page, host);
    const codes = await hs.locator('[data-action="setSecCode"]').allTextContents();
    assert.deepEqual(codes.map(c => c.trim()), ['Blue', 'Green', 'Orange', 'Red']);
    assert.match(await hs.textContent(), /"Black" isn't a security code/);
    await page.evaluate(id => game.actors.get(id).sheet.close(), host);
  });

  test('28t: black IC also hits the decker: Body vs Physical (or Willpower vs Stun), Hardening lowers both Powers (SR3 p.206, 230)', async () => {
    await fresh();
    await page.evaluate(([i, d]) => Promise.all([
      game.actors.get(i).update({ 'system.orthodoxIcType': 'Non-Lethal Black IC' }),
      game.actors.get(d).update({ 'system.orthodoxDeck.hardening': 2 }),
    ]), [ic, decker]);
    // Non-lethal: the decker resists with Willpower.
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    let d = await H.dialog(page, 'Attack Decker');
    assert.match(await d.textContent(), /Non-lethal black IC[\s\S]*Willpower/);
    assert.equal(await d.locator('#icia-meat').inputValue(), '4');
    await H.press(d, 'Cancel');
    // Lethal: Body, Physical damage.
    await page.evaluate(i => game.actors.get(i).update({ 'system.orthodoxIcType': 'Lethal Black IC' }), ic);
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    d = await H.dialog(page, 'Attack Decker');
    assert.deepEqual([await d.locator('#icia-meat').inputValue(), await d.locator('#icia-hard').inputValue()], ['4', '2']);
    await H.press(d, 'Post Card');
    const card = await H.nextMessage(page, before);
    const tns = await page.evaluate(id => {
      const doc = new DOMParser().parseFromString(game.messages.get(id).content, 'text/html');
      return [doc.querySelector('.sr-icia-def-tn').value, doc.querySelector('.sr-icia-meat-tn').value];
    }, card.id);
    assert.deepEqual(tns.map(String), ['2', '4']);   // icon: 6 − Armor 2 − Hardening 2; decker: 6 − Hardening 2
    // IC 6 dice at TN 4: 4 hits. Icon Bod 4 at TN 2: 2 hits. Body 4 at TN 4: 1 hit → 3 net, staged to 6D.
    const res = await rollCard(card, '.sr-icia-roll-btn', [5, 5, 5, 5, 2, 2, 3, 3, 1, 1, 5, 1, 1, 1]);
    assert.match(res.text, /Biofeedback: 4 vs 1 → 6D Physical \(10 boxes\)/);
    assert.match(res.text, /Willpower \(6\) Test/);
    await H.clickInMessage(page, res.id, '.sr-assign-damage-btn');
    await page.waitForFunction(id => game.actors.get(id).system.wounds.physical.value === 10, decker);
  });

  test('28u: black IC holds the link when the icon dies, is +2 rating against a downed icon, and takes a last shot at the MPCP (SR3 p.229–230)', async () => {
    await fresh();
    await page.evaluate(([i, d]) => Promise.all([
      game.actors.get(i).update({ 'system.orthodoxIcType': 'Lethal Black IC' }),
      game.actors.get(d).update({ 'system.orthodoxDeck.mccp': 3, 'system.orthodoxMatrixCM.value': 4 }),
    ]), [ic, decker]);
    // The icon dies to black IC: no dumpshock, the IC keeps the connection.
    let before = await H.messageCount(page);
    await page.evaluate(([d, h]) => {
      const btn = document.createElement('button');
      btn.dataset.payload = JSON.stringify({ deckerActorId: d, deckerName: 'Decker', hostActorId: h, dmgCode: '6S',
        boxes: 6, icName: 'Killer', grade: 'Black' });
      return game.sr3e.SR3EActor.handleOrthodoxICAssign(btn);
    }, [decker, host]);
    const held = await H.waitForMessage(page, /icon is down/, { after: before });
    assert.match(held.text, /holds the connection/);
    assert.ok(!(await H.messagesSince(page, before)).some(m => /Dumpshock|Crashed/i.test(m.text)));
    // Next attack: Power 6 + 2, no icon resistance.
    await page.evaluate(d => game.actors.get(d).update({ 'system.wounds.physical.value': 10 }), decker);
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    const d = await H.dialog(page, 'Attack Decker');
    assert.equal(await d.locator('#icia-pwr').inputValue(), '8');
    assert.ok(await d.locator('#icia-down').isVisible());
    await H.press(d, 'Post Card');
    const card = await H.nextMessage(page, before);
    // IC 6 dice at TN 4: 4 hits. Body 4 at TN 8: none. The decker is already at 10 Physical.
    const res = await rollCard(card, '.sr-icia-roll-btn', [5, 5, 5, 5, 2, 2, 1, 1, 1, 1]);
    assert.match(res.text, /icon is already down/);
    assert.match(res.text, /Biofeedback: 4 vs 0 → 9D Physical/);
    // The wound kills him: the IC's last shot is 12 dice vs TN 3 (MPCP 3, no Hardening).
    before = await H.messageCount(page);
    await H.clickInMessage(page, res.id, '.sr-assign-damage-btn');
    const shot = await H.waitForMessage(page, /last shot/, { after: before });
    assert.match(shot.text, /12 dice vs TN 3/);
    await H.rig(page, [4, 4, 4, 4, 1, 1, 1, 1, 1, 1, 1, 1]);
    before = await H.messageCount(page);
    await H.clickInMessage(page, shot.id, '.sr-black-final-btn');
    const out = await H.waitForMessage(page, /MPCP attack result/, { after: before });
    assert.match(out.text, /MPCP 3 → 1/);
    assert.equal(await H.actorData(page, decker, a => a.system.orthodoxDeck.mccp), 1);
  });

  test('28v: a crashed IC can be suppressed (Detection Factor −1) or left to raise the tally; release gives the point back (SR3 p.212)', async () => {
    await fresh();
    const crash = async () => {
      const before = await H.messageCount(page);
      await page.evaluate(([i, d]) => {
        const btn = document.createElement('button');
        btn.dataset.payload = JSON.stringify({ icActorId: i, icName: 'Killer', deckerActorId: d, dmgCode: '4D', boxes: 10 });
        return game.sr3e.SR3EActor.handleOrthodoxICDamage(btn);
      }, [ic, decker]);
      return H.waitForMessage(page, /crashes/, { after: before });
    };
    const df = () => page.evaluate(d => game.actors.get(d).orthoDetectionFactor(), decker);
    assert.equal(await df(), 2);                               // Masking 4, no Sleaze
    let card = await crash();
    await H.clickInMessage(page, card.id, '.sr-ic-suppress-btn[data-mode="suppress"]');
    await page.waitForFunction(d => game.actors.get(d).orthoSuppressed().length === 1, decker);
    assert.equal(await df(), 1);
    await page.evaluate(([d, i]) => game.actors.get(d).orthoReleaseSuppressed(i), [decker, ic]);
    assert.equal(await df(), 2);
    assert.equal(await H.actorData(page, decker, a => a.system.orthodoxRunState.securityTally), 6);
    await page.evaluate(i => game.actors.get(i).update({ 'system.woundValue': 0 }), ic);
    card = await crash();
    await H.clickInMessage(page, card.id, '.sr-ic-suppress-btn[data-mode="crash"]');
    await page.waitForFunction(d => game.actors.get(d).system.orthodoxRunState.securityTally === 12, decker);
  });

  test('28w: crippler IC lowers a persona rating by 1 per 2 net successes, never below 1; a ripper at 0 attacks the MPCP (SR3 p.227, 229)', async () => {
    await fresh();
    await page.evaluate(i => game.actors.get(i).update({ 'system.orthodoxIcType': 'Crippler (Acid)' }), ic);
    const attack = async () => {
      const before = await H.messageCount(page);
      await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
      const d = await H.dialog(page, 'Attack Decker');
      const seen = [await d.locator('#icia-bod').inputValue(), await d.locator('#icia-armor').inputValue()];
      await H.press(d, 'Post Card');
      const card = await H.nextMessage(page, before);
      const tn = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
        .querySelector('.sr-icia-def-tn').value, card.id);
      // IC 6 dice at TN 4: 5 hits; Bod at TN 6 (the IC's rating): none → 5 net, 2 points.
      return { seen, tn: String(tn), res: await rollCard(card, '.sr-icia-roll-btn', [5, 5, 5, 5, 5, 2, 1, 1, 1, 1]) };
    };
    let { seen, tn, res } = await attack();
    assert.deepEqual(seen, ['4', '0']);
    assert.equal(tn, '6');
    assert.match(res.text, /Bod −2/);
    await H.clickInMessage(page, res.id, '.sr-cripple-btn');
    await page.waitForFunction(d => game.actors.get(d).system.orthodoxDeck.bod === 2, decker);
    // A crippler stops at 1.
    ({ res } = await attack());
    await H.clickInMessage(page, res.id, '.sr-cripple-btn');
    await page.waitForFunction(d => game.actors.get(d).system.orthodoxDeck.bod === 1, decker);
    // A ripper takes it to 0 and goes for the MPCP: 6 dice vs MPCP 6.
    await page.evaluate(([i, d]) => Promise.all([
      game.actors.get(i).update({ 'system.orthodoxIcType': 'Ripper (Acid-Rip)' }),
      game.actors.get(d).update({ 'system.orthodoxDeck.bod': 2 }),
    ]), [ic, decker]);
    ({ res } = await attack());
    const before = await H.messageCount(page);
    await H.clickInMessage(page, res.id, '.sr-cripple-btn');
    const mp = await H.waitForMessage(page, /attack on Decker's MPCP/, { after: before });
    assert.match(mp.text, /6 dice vs TN 6/);
    assert.equal(await H.actorData(page, decker, a => a.system.orthodoxDeck.bod), 0);
  });

  test('28x: a combat maneuver is Evasion vs the IC\'s Security Value; evading buys Combat Turns (SR3 p.224–225)', async () => {
    await fresh();
    const before = await H.messageCount(page);
    // Decker: Evasion 4 at TN 6 (Security Value), three 6s. IC: 6 dice at TN 4 (his Evasion), one hit.
    await H.rig(page, [6, 6, 6, 1, 5, 1, 1, 1, 1, 1]);
    await H.start(page, id => game.actors.get(id).rollOrthodoxManeuver(), decker);
    await H.press(await H.dialog(page, 'Combat Maneuver'), 'Roll');
    const card = await H.waitForMessage(page, /Evade detection/, { after: before });
    assert.match(card.text, /4 dice vs TN 6: 3/);
    assert.match(card.text, /6 dice vs TN 4: 1/);
    assert.match(card.text, /re-detects him after 2 Combat Turns/);
  });

  test('28y: Medic rolls its rating against the icon\'s damage level, repairs a box per success and loses a rating point (SR3 p.222)', async () => {
    await fresh();
    await page.evaluate(d => Promise.all([
      game.actors.get(d).update({ 'system.orthodoxMatrixCM.value': 4 }),
      game.actors.get(d).createEmbeddedDocuments('Item', [{ name: 'Medic', type: 'program', system: { rating: 4, multiplier: 4, category: 'defense' } }]),
    ]), decker);
    const before = await H.messageCount(page);
    await H.rig(page, [5, 5, 1, 1]);                         // Moderate: TN 5, two successes
    await H.start(page, id => game.actors.get(id).rollOrthodoxMedic(), decker);
    const card = await H.waitForMessage(page, /repairing/, { after: before });
    assert.match(card.text, /4 dice vs TN 5 \(Moderate damage\): 2 successes/);
    assert.equal(await H.actorData(page, decker, a => a.system.orthodoxMatrixCM.value), 2);
    assert.equal(await H.actorData(page, decker, a => a.items.getName('Medic').system.rating), 3);
  });

  test('28z: Probe IC adds a Probe Test to every System Test; reaching trigger steps whispers their events to the GM (SR3 p.210–211, 228)', async () => {
    await fresh();
    const probe = await H.createActor(page, { name: 'Probe', type: 'ic', system: { rating: 3, orthodoxIcType: 'Probe', activeHostId: host } });
    await page.evaluate(([h, k, p]) => game.actors.get(h).update({
      'system.orthodoxActiveIC': [
        { actorId: k, name: 'Killer', icType: 'Killer', rating: 6, alertRequired: 'any' },
        { actorId: p, name: 'Probe', icType: 'Probe', rating: 3, alertRequired: 'any' },
      ],
      'system.triggerSteps': [{ tally: 2, event: 'Probe 5 activates' }, { tally: 4, event: 'Passive alert' }, { tally: 20, event: 'Black IC' }],
    }), [host, ic, probe]);
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
    await H.press(await H.dialog(page, 'System Test'), 'Roll');
    const card = await H.nextMessage(page, before);
    // Decker 5 dice at TN 5: 2. Host 6 dice vs Detection Factor 2: 2. Probe 3 dice vs 2: 2.
    await H.rig(page, [5, 5, 1, 1, 1, 3, 3, 1, 1, 1, 1, 3, 3, 1]);
    before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-ost-roll-btn');
    const res = await H.waitForMessage(page, /Result/, { after: before });
    assert.match(res.text, /Probe \(Probe 3 vs TN 2\): 2 successes/);
    assert.match(res.text, /Security Tally \+4 \(host 2, probe 2\)/);
    const trig = await H.waitForMessage(page, /trigger steps reached/, { after: before });
    assert.match(trig.text, /Probe 5 activates/);
    assert.match(trig.text, /Passive alert/);
    assert.doesNotMatch(trig.text, /Black IC/);
    assert.ok(await page.evaluate(id => game.messages.get(id).whisper.length > 0, trig.id), 'GM only');
  });

  test('28aa: the host sheet rolls a random security sheaf with events, a host reset and a nasty surprise (SR3 p.211–212, MTX 113–116)', async () => {
    await fresh();
    const hs = await H.openSheet(page, host);
    await hs.locator('[data-action="generateTriggers"]').click();
    await page.waitForFunction(h => (game.actors.get(h).system.triggerSteps ?? []).length > 0, host);
    const steps = await H.actorData(page, host, a => a.system.triggerSteps);
    steps.forEach((t, i) => {
      const gap = t.tally - (i ? steps[i - 1].tally : 0);
      assert.ok(gap >= 3 && gap <= 5, `Orange: ${gap}`);
    });
    assert.ok(steps.length <= 8);
    steps.forEach(t => assert.ok(t.event && !/undefined|NaN|null/.test(t.event), `event: ${t.event}`));
    assert.match(steps[0].event, /^(Probe|Trace|Tar Baby|Tar Pit|Scout|Killer|Crippler|Construct)/, 'no alert yet: white or reactive gray IC');
    const before = await H.messageCount(page);
    await hs.locator('[data-action="hostReset"]').click();
    const reset = await H.waitForMessage(page, /host reset/, { after: before });
    assert.match(reset.text, /Orange host, no alert: it resets after \d+ minutes/);
    const b2 = await H.messageCount(page);
    await hs.locator('[data-action="nastySurprise"]').click();
    const ns = await H.waitForMessage(page, /nasty surprise/, { after: b2 });
    assert.match(ns.text, /\((MTX|SR3 p\.)[ \d–]+\)/, 'the surprise names its page');
    await page.evaluate(id => game.actors.get(id).sheet.close(), host);
  });

  test('28am: 🏗 Build rolls the host on the Host Rating Table; ⏻ Shutdown rolls the sequence (SR3 p.205, MTX 112)', async () => {
    await fresh();
    const hs = await H.openSheet(page, host);
    await hs.locator('[data-action="buildHost"]').click();
    const d = await H.dialog(page, 'Build Host');
    await d.locator('#hb-code').selectOption('Red');
    await d.locator('#hb-diff').selectOption('Hard');
    await H.press(d, 'Build');
    await page.waitForFunction(h => game.actors.get(h).system.orthodoxSecurityCode === 'Red', host);
    const sys = await H.actorData(page, host, a => a.system);
    assert.ok(sys.orthodoxSecurityValue >= 8 && sys.orthodoxSecurityValue <= 12, `Hard SV 2D3+6: ${sys.orthodoxSecurityValue}`);
    for (const k of ['access', 'control', 'index', 'files', 'slave'])
      assert.ok(sys.orthodoxSubsystems[k] >= 13 && sys.orthodoxSubsystems[k] <= 18, `Hard ${k} 1D6+12: ${sys.orthodoxSubsystems[k]}`);
    assert.ok(sys.triggerSteps.length > 0, 'a sheaf was rolled');
    const before = await H.messageCount(page);
    await hs.locator('[data-action="hostShutdown"]').waitFor();
    await hs.locator('[data-action="hostShutdown"]').click();
    const sd = await H.waitForMessage(page, /shutdown sequence/, { after: before });
    const turns = +/end of (\d+) Combat Turn/.exec(sd.text)[1];
    const n = Math.ceil(sys.orthodoxSecurityValue / 2);
    assert.ok(turns >= n && turns <= n * 6, `${n}D6: ${turns}`);
    assert.match(sd.text, /final warning goes to every user when [3-8] turns?/);
    await page.evaluate(id => game.actors.get(id).sheet.close(), host);
  });

  test('28an: 📝 Program plan then ⌨ Programming: TN, base time and task period (MTX 76–81)', async () => {
    await fresh();
    await page.evaluate(id => game.actors.get(id).createEmbeddedDocuments('Item', [{ name: 'Combat Utility Design', type: 'skill',
      system: { rating: 4, skillName: 'Combat Utility Design', category: 'Background knowledge', linkedAttribute: 'intelligence' } }]), decker);
    // Plan: rating 6, 1 option, ×4 → TN 5; 4 dice, 3 successes.
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxProgramPlan(), decker);
    let d = await H.dialog(page, 'Program Plan');
    await d.locator('#ppl-name').fill('Attack-S');
    await d.locator('#ppl-mult').fill('4');
    await d.locator('#ppl-rating').fill('6');
    await d.locator('#ppl-opts').fill('1');
    await d.locator('#ppl-inc').fill('2');
    assert.equal(await d.locator('#ppl-tn').inputValue(), '5');
    assert.match(await d.locator('#ppl-preview').textContent(), /28 hours; the plan uses 25 Mp/);
    await H.rig(page, [5, 5, 5, 2]);
    await H.press(d, 'Roll');
    let card = await H.waitForMessage(page, /Program plan/, { after: before });
    assert.match(card.text, /−3 TN on the Programming Test/);
    // Programming: the plan is remembered. 6 − 3 − 2 (double memory) = 1 → TN 2. Design 8 × 4 = 256 days.
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxProgramming(), decker);
    d = await H.dialog(page, 'Programming');
    assert.equal(await d.locator('#prg-name').inputValue(), 'Attack-S');
    assert.equal(await d.locator('#prg-plan').inputValue(), '3');
    await d.locator('#prg-mult').fill('4');
    await d.locator('#prg-inc').fill('2');
    await d.locator('#prg-dbl').check();
    assert.equal(await d.locator('#prg-tn').inputValue(), '2');
    assert.match(await d.locator('#prg-preview').textContent(), /256 Mp → base time 256 days/);
    await H.rig(page, [3, 3, 1, 1, 1, 3, 4]);
    await H.press(d, 'Roll');
    card = await H.waitForMessage(page, /Programming —/, { after: before });
    assert.match(card.text, /Done in 128 days/);
    assert.equal(await H.actorData(page, decker, a => a.getFlag('The2ndChumming3e', 'orthoProgramPlan') ?? null), null, 'the plan is used up');
  });

  test('28ao: 🔎 Data search in Orthodox: cold ASIST +1, a sample database modifier, specific-area Wrong Party (MTX 129–131)', async () => {
    await fresh();
    await page.evaluate(d => game.actors.get(d).setFlag('The2ndChumming3e', 'orthoInterface', { asist: 'cold' }), decker);
    const before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollMatrixSearch(), decker);
    const d = await H.dialog(page, 'Data Search');
    assert.equal(await d.locator('#msr-cold').isChecked(), true, 'cold ASIST is read from the interface');
    assert.equal(await d.locator('#msr-tn').inputValue(), '6');
    await d.locator('#msr-area').selectOption('specific');
    await d.locator('#msr-db').selectOption({ label: 'Department of Motor Vehicles (state) (+1)' });
    assert.equal(await d.locator('#msr-dbmod').inputValue(), '1');
    assert.equal(await d.locator('#msr-tn').inputValue(), '7');
    await d.locator('#msr-type').selectOption('detailed');
    assert.equal(await d.locator('#msr-tn').inputValue(), '10');
    await d.locator('#msr-type').selectOption('standard');
    await H.rig(page, [2, 3, 1, 1, 1, 1, 1]);   // 2D6 = 5 hours; no successes
    await H.press(d, 'Search');
    const card = await H.waitForMessage(page, /Data search — Standard, specific database/, { after: before });
    assert.match(card.text, /Nothing found after 5 hours/);
    const wp = await H.waitForMessage(page, /Wrong Party Test/, { after: before });
    assert.match(wp.text, /Roll 1D6 vs TN 6/);
  });

  test('29b: the Matrix Contacts compendium also loads in an Orthodox world (MTX 126–128)', async () => {
    const n = await page.evaluate(async () => {
      const docs = await game.packs.get('The2ndChumming3e.sr3e-matrix-contacts').getDocuments();
      const d = docs.find(x => x.name === 'Decker');
      return { count: docs.length, ortho: game.settings.get('The2ndChumming3e', 'matrixRuleset'), init: d.system.derived.initiative };
    });
    assert.deepEqual(n, { count: 8, ortho: 'orthodox', init: 6 });
  });

  test('28ab: cold ASIST has no Hacking Pool or Response Increase and turns lethal black IC into Stun; pure DNI and ICCM (MTX 18–21, 26)', async () => {
    await fresh();
    const setIface = f => page.evaluate(([d, f]) => game.actors.get(d).setFlag('The2ndChumming3e', 'orthoInterface', f), [decker, f]);
    await page.evaluate(d => game.actors.get(d).update({ 'system.orthodoxDeck.responseIncrease': 1, 'system.attributes.reaction.base': 5 }), decker);
    const mi = () => page.evaluate(d => game.actors.get(d).orthoMatrixInit(), decker);
    // Hot (default): Reaction 5 + Response 2 = 7, 2D6; Hacking Pool 4.
    assert.deepEqual(await mi().then(m => [m.reaction, m.dice]), [7, 2]);
    assert.equal(await H.actorData(page, decker, a => a.system.derived.orthodoxHackingPool), 4);
    // Hot + pure DNI: Intelligence 6 + 2 + 2 = 10, 3D6.
    await setIface({ asist: 'hot', dni: true });
    assert.deepEqual(await mi().then(m => [m.reaction, m.dice]), [10, 3]);
    // Cold + pure DNI: Intelligence only, 1D6, no Hacking Pool.
    await setIface({ asist: 'cold', dni: true });
    assert.deepEqual(await mi().then(m => [m.reaction, m.dice]), [6, 1]);
    assert.equal(await H.actorData(page, decker, a => a.system.derived.orthodoxHackingPool), 0);
    // Cold ASIST + ICCM against lethal black IC: Willpower and Stun, Body as the ICCM second test.
    await setIface({ asist: 'cold', iccm: true });
    await page.evaluate(i => game.actors.get(i).update({ 'system.orthodoxIcType': 'Lethal Black IC' }), ic);
    const before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    const d = await H.dialog(page, 'Attack Decker');
    assert.equal(await d.locator('#icia-meat-lbl').textContent(), 'Willpower');
    await H.press(d, 'Post Card');
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /resists Stun damage/);
    assert.match(card.text, /ICCM: also 4 Body dice/);
    assert.match(card.text, /Cold ASIST: the lethal black IC does Stun instead/);
    // IC 4 hits; icon Bod 4 at TN 4 none; Willpower none; ICCM Body: 2 → the better (2) counts.
    // The biofeedback TN is set to 5 on the card so the 5s count.
    await page.evaluate(id => document.querySelectorAll(`[data-message-id="${id}"] .sr-icia-meat-tn`).forEach(i => { i.value = 5; }), card.id);
    const res = await rollCard(card, '.sr-icia-roll-btn', [5, 5, 5, 5, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 1, 1]);
    assert.match(res.text, /Biofeedback: 4 vs 2 → \d+[LMSD] Stun/);
    assert.match(res.text, /−2 TN with the ICCM filter/);
  });

  test('28ac: Hacking Pool dice over a test\'s base dice bring a warning (MTX 26)', async () => {
    await fresh();
    await H.clearNotes(page);
    await deckerAttack(async d => d.locator('#occ-hp').fill('4'));   // Attack-S 4: exactly at the cap, no warning
    assert.ok(!(await H.notes(page)).some(n => /MTX 26/.test(JSON.stringify(n))));
    await page.evaluate(d => game.actors.get(d).update({ 'system.hackingPoolSpent': 0 }), decker);
    await page.evaluate(d => game.actors.get(d).items.getName('Computer').update({ 'system.rating': 3 }), decker);
    await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
    const s = await H.dialog(page, 'System Test');
    await s.locator('#ost-hp').fill('4');
    await H.rig(page, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    const before = await H.messageCount(page);
    await H.press(s, 'Roll');
    await H.nextMessage(page, before);
    assert.ok((await H.notes(page)).some(n => /MTX 26/.test(JSON.stringify(n))), 'warned');
  });

  test('28ad: IC options — shield, party cluster, armor and expert defense; cascading after a miss; trap on crashing (MTX 85–86)', async () => {
    await fresh();
    const setOpts = o => page.evaluate(async ([i, o]) => {   // setFlag merges objects: clear first
      const a = game.actors.get(i);
      await a.unsetFlag('The2ndChumming3e', 'orthoICOptions');
      return a.setFlag('The2ndChumming3e', 'orthoICOptions', o);
    }, [ic, o]);
    await setOpts({ armor: true, shield: true, party: 3, expertDefense: 2 });
    // Decker attacking it: Legitimate on Orange 5, + shield 2 + party cluster 3 = 10.
    const card = await deckerAttack(async d => {
      assert.equal(await d.locator('#occ-tn').inputValue(), '10');
      assert.match(await d.locator('#occ-icopts').textContent(), /armor, shield, expert defense 2, party cluster of 3/);
    });
    // The IC resists with Security Value 6 + 2 expert defense, at Power 4 − 2 armor = TN 2.
    assert.match(card.text, /Resists with Security Value 6 \+ 2 expert defense/);
    assert.match(card.text, /TN \(Power − 2 armor\)/);
    // The IC attacking: 6 − 2 expert defense = 4 dice; Intruding on Orange 4, + 2 for the other party IC = 6.
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    let d = await H.dialog(page, 'Attack Decker');
    assert.equal(await d.locator('#icia-atk-dice').inputValue(), '4');
    assert.equal(await d.locator('#icia-atk-tn').inputValue(), '6');
    await H.press(d, 'Cancel');
    // Cascading: a miss adds 1 to the Security Value for its next attack.
    await setOpts({ cascading: true });
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    d = await H.dialog(page, 'Attack Decker');
    await H.press(d, 'Post Card');
    const atk = await H.nextMessage(page, before);
    const res = await rollCard(atk, '.sr-icia-roll-btn', [1, 1, 1, 1, 1, 1]);
    assert.match(res.text, /Cascading: Killer's Security Value is \+1 for its next attacks \(most \+3/);
    assert.deepEqual(await page.evaluate(i => game.actors.get(i).getFlag('The2ndChumming3e', 'orthoCascade'), ic), { sv: 1, rating: 0 });
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    d = await H.dialog(page, 'Attack Decker');
    assert.equal(await d.locator('#icia-atk-dice').inputValue(), '7');
    await H.press(d, 'Cancel');
    // Trap: crashing it sets off the linked IC.
    await setOpts({ trap: 'Blaster-6' });
    before = await H.messageCount(page);
    await page.evaluate(([i, dk]) => {
      const btn = document.createElement('button');
      btn.dataset.payload = JSON.stringify({ icActorId: i, icName: 'Killer', deckerActorId: dk, dmgCode: '4D', boxes: 10 });
      return game.sr3e.SR3EActor.handleOrthodoxICDamage(btn);
    }, [ic, decker]);
    const crash = await H.waitForMessage(page, /crashes/, { after: before });
    assert.match(crash.text, /Trap: destroying it sets off Blaster-6/);
    // The IC sheet shows the options.
    const sheet = await H.openSheet(page, ic);
    assert.equal(await sheet.locator('.ic-opt[data-key="trap"]').inputValue(), 'Blaster-6');
    await page.evaluate(i => game.actors.get(i).sheet.close(), ic);
  });

  test('28ae: IC effects — scout dice, trace lock and location cycle, blaster and sparky dumps, tar baby, data bomb (SR3 p.228–229, MTX 104–106)', async () => {
    await fresh();
    const setIC = (type, rating) => page.evaluate(([i, t, r]) => game.actors.get(i).update({ 'system.orthodoxIcType': t, 'system.rating': r, 'system.woundValue': 0 }), [ic, type, rating]);
    const icAttack = async (set = async () => {}) => {
      const before = await H.messageCount(page);
      await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
      const d = await H.dialog(page, 'Attack Decker');
      await set(d);
      await H.press(d, 'Post Card');
      return H.nextMessage(page, before);
    };
    const flag = k => page.evaluate(([d, k]) => game.actors.get(d).getFlag('The2ndChumming3e', k), [decker, k]);
    // Scout-4: 3 hits → +3 dice for the next proactive IC attack, used up by it.
    await setIC('Scout', 4);
    let res = await rollCard(await icAttack(), '.sr-icia-roll-btn', [5, 5, 5, 1, 1, 1]);
    assert.match(res.text, /probes Decker: the next proactive IC attack on him gets \+3 dice/);
    assert.equal(await flag('scoutDice'), 3);
    await setIC('Killer', 6);
    await icAttack(async d => assert.equal(await d.locator('#icia-atk-dice').inputValue(), '9'));
    assert.equal(await flag('scoutDice'), undefined, 'used up');
    // Trace-6: 4 hits vs Evasion 0 → 4 net; jackpoint −2 → (10 − 2) ÷ 4 = 2 turns.
    await setIC('Trace', 6);
    const card = await icAttack(async d => {
      assert.equal(await d.locator('#icia-bod').inputValue(), '4', 'Evasion');
      await d.locator('#icia-redirect').fill('2');
      await d.locator('#icia-redirect').dispatchEvent('input');
      assert.equal(await d.locator('#icia-atk-tn').inputValue(), '6', 'Intruding on Orange 4, +2 for redirects');
      await d.locator('#icia-redirect').fill('0');
      await d.locator('#icia-redirect').dispatchEvent('input');
      await d.locator('#icia-jack').fill('-2');
    });
    res = await rollCard(card, '.sr-icia-roll-btn', [5, 5, 5, 5, 1, 1, 1, 1, 1, 1]);
    assert.match(res.text, /Trace locked on \(4 vs 0\): the location cycle takes 2 full Combat Turns/);
    let before = await H.messageCount(page);
    await H.clickInMessage(page, res.id, '.sr-trace-done-btn');
    await H.waitForMessage(page, /has traced Decker/, { after: before });
    assert.equal(await flag('traced'), host);
    const t0 = await H.actorData(page, decker, a => a.system.orthodoxRunState.securityTally ?? 0);
    await page.evaluate(d => game.actors.get(d).orthoAddTally(1, 'test'), decker);
    assert.equal(await H.actorData(page, decker, a => a.system.orthodoxRunState.securityTally), t0 + 2, 'traced: +1 extra');
    await setIC('Killer', 6);
    await icAttack(async d => assert.equal(await d.locator('#icia-atk-tn').inputValue(), '3', 'traced: −1 TN'));
    // Blaster and sparky that dump the decker.
    const dump = (type, rating) => page.evaluate(([d, i, t, r, h]) => {
      const btn = document.createElement('button');
      btn.dataset.payload = JSON.stringify({ deckerActorId: d, deckerName: 'Decker', hostActorId: h, dmgCode: `${r}S`, boxes: 10,
        icName: t, grade: 'Gray', icActorId: i, icType: t, icRating: r });
      return game.actors.get(d).update({ 'system.orthodoxMatrixCM.value': 0 }).then(() => game.sr3e.SR3EActor.handleOrthodoxICAssign(btn));
    }, [decker, ic, type, rating, host]);
    before = await H.messageCount(page);
    await dump('Blaster', 5);
    const mp = await H.waitForMessage(page, /attacks the MPCP/, { after: before });
    assert.match(mp.text, /blaster IC attacks the MPCP with 5 dice vs TN 6/);
    before = await H.messageCount(page);
    await dump('Sparky', 5);
    const sp = await H.waitForMessage(page, /overloads/, { after: before });
    await H.rig(page, [1, 1, 1, 1, 1, 5, 5, 1, 1]);
    before = await H.messageCount(page);
    await H.clickInMessage(page, sp.id, '.sr-sparky-btn');
    const spr = await H.waitForMessage(page, /Sparky Test —/, { after: before });
    assert.match(spr.text, /takes 5L Stun/, '5M, not staged up; Body 2 successes stage it down to L; non-lethal = Stun');
    assert.doesNotMatch(spr.text, /Physical/);
    // Tar baby beats the utility: unload it.
    await setIC('Tar Baby', 6);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICEffect(), ic);
    let d = await H.dialog(page, 'Tar Baby');
    const utilId = await d.locator('#oice-util').inputValue();
    await H.rig(page, [5, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 1]);
    before = await H.messageCount(page);
    await H.press(d, 'Roll');
    const tar = await H.waitForMessage(page, /Tar Baby\] vs/, { after: before });
    assert.match(tar.text, /crashes .* and itself/);
    await H.clickInMessage(page, tar.id, '.sr-tar-crash-btn');
    await page.waitForFunction(([dk, it]) => game.actors.get(dk).items.get(it).getFlag('The2ndChumming3e', 'stored') === true, [decker, utilId]);
    // Data bomb-6: 6D, Bod 4 at TN 6 fails; the bomb crashes and offers the suppress choice.
    await setIC('Data Bomb', 6);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICEffect(), ic);
    d = await H.dialog(page, 'Data Bomb');
    await H.rig(page, [1, 1, 1, 1]);
    before = await H.messageCount(page);
    await H.press(d, 'Roll');
    const bomb = await H.waitForMessage(page, /goes off on Decker/, { after: before });
    assert.match(bomb.text, /6D staged to 6D \(10 boxes\)/);
    assert.match(bomb.text, /Suppress it/);
    assert.equal(await H.actorData(page, ic, a => a.system.woundValue), 10);
  });

  test('28af: Ultraviolet hosts — hot ASIST only, UV attributes, jack-out test and dumpshock; random paydata (MTX 48–50)', async () => {
    await fresh();
    await page.evaluate(([h]) => game.actors.get(h).update({ 'system.orthodoxSecurityValue': 2 }), [host]);
    // Mark the host Ultraviolet from its sheet; roll paydata from there too.
    const hs = await H.openSheet(page, host);
    await hs.locator('[data-action="toggleUV"]').click();
    await page.waitForFunction(h => game.actors.get(h).getFlag('The2ndChumming3e', 'orthoUV') === true, host);
    await hs.locator('[data-action="rollPaydata"]').waitFor();
    let before = await H.messageCount(page);
    await hs.locator('[data-action="rollPaydata"]').click();
    const pay = await H.nextMessage(page, before);
    assert.match(pay.text, /Orange host: \d+ Paydata Points?/);
    assert.match(pay.text, /5,000¥/);
    await page.evaluate(id => game.actors.get(id).sheet.close(), host);
    // A cold-ASIST decker logging on gets a warning (not a block).
    await page.evaluate(d => game.actors.get(d).setFlag('The2ndChumming3e', 'orthoInterface', { asist: 'cold' }), decker);
    await page.evaluate(d => game.actors.get(d).update({ 'system.orthodoxRunState.currentHostId': '' }), decker);
    const sheet = await H.openSheet(page, decker);
    await sheet.locator('nav.sheet-tabs [data-tab="matrix"]').click();
    await H.clearNotes(page);
    await sheet.locator('[data-action="setOrthoHost"]').click();
    const logon = await H.dialog(page, 'Log On To Host');
    await logon.locator('#ortho-host-sel').selectOption(host);
    await H.press(logon, 'Log On');
    await page.waitForFunction(([d, h]) => game.actors.get(d).system.orthodoxRunState.currentHostId === h, [decker, host]);
    assert.ok((await H.notes(page)).some(n => /Ultraviolet host: a cold ASIST or tortoise-mode connection simply fails/.test(n.msg)));
    // The Matrix tab shows UV attributes from the persona (Body = Bod 4, Quickness = Evasion 4).
    const uv = sheet.locator('[data-action="rollOrthodoxUVJackOut"]');
    await uv.waitFor();
    assert.match(await sheet.locator('.tab[data-tab="matrix"]').innerText(), /Body 4 · Quickness 4 · Strength 4/);
    await page.evaluate(id => game.actors.get(id).sheet.close(), decker);
    // Jacking out: Willpower 4 vs SV 2 + 4 = 6. All fail → still in.
    await page.evaluate(d => game.actors.get(d).unsetFlag('The2ndChumming3e', 'orthoInterface'), decker);
    await H.rig(page, [1, 2, 3, 4]);
    before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollOrthodoxUVJackOut(), decker);
    let out = await H.nextMessage(page, before);
    assert.match(out.text, /Willpower 4 vs TN 6: 0 successes/);
    assert.match(out.text, /Still trapped/);
    // One success → out, logged off, and a 6D Stun dumpshock.
    await H.rig(page, [6, 2, 2, 2]);
    before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollOrthodoxUVJackOut(), decker);
    await H.waitForMessage(page, /a 6D Stun dumpshock follows/, { after: before });
    await H.waitForMessage(page, /UV dumpshock[\s\S]*6D Stun/, { after: before });
    assert.equal(await H.actorData(page, decker, a => a.system.orthodoxRunState.currentHostId), '');
    // With ICCM: TN 4, and the dumpshock is (SV + 2)S.
    await page.evaluate(([d, h]) => game.actors.get(d).update({ 'system.orthodoxRunState.currentHostId': h }), [decker, host]);
    await page.evaluate(d => game.actors.get(d).setFlag('The2ndChumming3e', 'orthoInterface', { asist: 'hot', iccm: true }), decker);
    await H.rig(page, [4, 2, 2, 2]);
    before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollOrthodoxUVJackOut(), decker);
    await H.waitForMessage(page, /Willpower 4 vs TN 4 \(ICCM −2\): 1 success[\s\S]*a 4S Stun dumpshock/, { after: before });
    await H.waitForMessage(page, /UV dumpshock[\s\S]*4S Stun/, { after: before });
  });

  test('28ag: frames and agents — design check, attacking IC, being attacked by IC, Comprehension Test (MTX 88–91)', async () => {
    await fresh();
    // Agent, core 6: 12 Persona Points; 36 Frame Points = Pilot 4 (8) + 1 extra die (3) + payload 25.
    const agent = await H.createActor(page, { name: 'Agent', type: 'agent', system: {
      frameKind: 'agent', rating: 6, designerSkill: 6, orthoPersona: { bod: 4, evasion: 3, masking: 3, sensor: 2 },
      pilot: 4, extraInitDice: 1, utilityPayload: 25, activeHostId: host, operatorActorId: decker,
      orthoUtilities: [{ name: 'Attack-M', rating: 5 }, { name: 'Armor', rating: 3 }] } });
    const sheet = await H.openSheet(page, agent);
    let text = await sheet.textContent();
    assert.match(text, /Reaction 6 · Initiative 6 \+ 2D6/);
    assert.match(text, /Hacking Pool 6/);
    assert.match(text, /Core size 360 Mp/);
    assert.match(text, /Frame Points 36\/36/);
    assert.doesNotMatch(text, /⚠/);
    await page.evaluate(id => game.actors.get(id).update({ 'system.pilot': 7 }), agent);
    await page.waitForFunction(id => /Pilot 7 is over the core rating 6/.test(game.actors.get(id).sheet.element.textContent), agent);
    text = await sheet.textContent();
    assert.match(text, /Frame Points spent 42: only 36/);
    await page.evaluate(id => game.actors.get(id).update({ 'system.pilot': 4 }), agent);
    await page.evaluate(id => game.actors.get(id).sheet.close(), agent);

    // The agent attacks the IC with its own utility and Hacking Pool.
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxCybercombat(), agent);
    let d = await H.dialog(page, 'Cybercombat Attack');
    assert.match(await d.textContent(), /Hacking Pool available: 6/);
    assert.equal(await d.locator('#occ-dice').inputValue(), '5');
    assert.equal(await d.locator('#occ-level').inputValue(), 'M');
    await d.locator('#occ-hp').fill('2');
    await H.press(d, 'Attack');
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /Agent attacks Killer/);
    const dice = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
      .querySelector('.sr-occ-atk-dice').value, card.id);
    assert.equal(String(dice), '7');
    assert.equal(await H.actorData(page, agent, a => a.system.hackingPoolSpent), 2);
    const res = await rollCard(card, '.sr-occ-roll-btn', [2, 2, 2, 2, 2, 2, 2]);
    assert.match(res.text, /No successes: the attack misses/);

    // The IC goes after the agent: Bod 4 against Power − Armor 3; filling the monitor crashes it.
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), ic);
    d = await H.dialog(page, 'Attack Decker');
    assert.match(await d.locator('#icia-target').textContent(), /Agent \(frame on Orange Host\)/);
    await d.locator('#icia-target').selectOption(agent);
    assert.equal(await d.locator('#icia-bod').inputValue(), '4');
    assert.equal(await d.locator('#icia-armor').inputValue(), '3');
    await H.press(d, 'Post Card');
    const icCard = await H.nextMessage(page, before);
    assert.match(icCard.text, /Killer \[Killer\] attacks Agent/);
    assert.match(icCard.text, /Resists: Bod 4/);
    const icRes = await rollCard(icCard, '.sr-icia-roll-btn', [5, 5, 5, 5, 5, 5, 2, 2, 2, 2]);
    assert.match(icRes.text, /D \(10 boxes\) on Agent/);
    before = await H.messageCount(page);
    await H.clickInMessage(page, icRes.id, '.sr-icia-assign-btn');
    await page.waitForFunction(id => game.actors.get(id).system.woundValue === 10, agent);
    const crash = await H.waitForMessage(page, /Agent crashes/, { after: before });
    assert.doesNotMatch(crash.text, /Dumpshock|dumpshock/);
    await page.evaluate(id => game.actors.get(id).update({ 'system.woundValue': 0 }), agent);

    // Comprehension Test: Pilot 4 + 2 controller dice + 1 Hacking Pool.
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxComprehension(), agent);
    d = await H.dialog(page, 'Comprehension Test');
    await d.locator('#cmp-tn').fill('5');
    await d.locator('#cmp-help').fill('2');
    await d.locator('#cmp-hp').fill('1');
    await H.rig(page, [5, 5, 2, 2, 2, 2, 2]);
    await H.press(d, 'Roll');
    const cmp = await H.waitForMessage(page, /Comprehension Test/, { after: before });
    assert.match(cmp.text, /Pilot 4 \+ 2 controller \+ 1 Hacking Pool vs TN 5: 2 successes/);
    assert.match(cmp.text, /2 successes of leeway/);
    assert.equal(await H.actorData(page, agent, a => a.system.hackingPoolSpent), 3);

    // Dumb frames have no Pilot: no Comprehension Test.
    await page.evaluate(id => game.actors.get(id).update({ 'system.frameKind': 'dumb' }), agent);
    await H.clearNotes(page);
    await page.evaluate(id => game.actors.get(id).rollOrthodoxComprehension(), agent);
    assert.ok((await H.notes(page)).some(n => /Dumb frames have no Pilot/.test(n.msg)));
  });

  test('28ah: IC constructs — programs, payload and Hacking Pool; the program in use sets the effect and probes (MTX 91–92)', async () => {
    await fresh();
    const cons = await H.createActor(page, { name: 'Construct', type: 'ic',
      system: { rating: 6, orthodoxIcType: 'IC Construct', activeHostId: host },
      flags: { The2ndChumming3e: { orthoConstruct: { programs: [{ name: 'Probe', rating: 4 }, { name: 'Blaster', rating: 8 }], active: 1 } } } });
    await page.evaluate(([h, c]) => game.actors.get(h).update({
      'system.orthodoxActiveIC': [{ actorId: c, name: 'Construct', icType: 'IC Construct', rating: 6, alertRequired: 'any' }],
    }), [host, cons]);
    const sheet = await H.openSheet(page, cons);
    const text = await sheet.textContent();
    assert.match(text, /IC Payload 12\/12/);
    assert.match(text, /Hacking Pool 2 \(Orange\)/);
    assert.match(text, /Size 108 Mp/);
    assert.doesNotMatch(text, /⚠/);
    await page.evaluate(id => game.actors.get(id).sheet.close(), cons);

    // Using its Blaster-8: Power 8; it attacks with Security Value 6 + 2 Hacking Pool.
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxICAttack(), cons);
    const d = await H.dialog(page, 'Attack Decker');
    assert.match(await d.textContent(), /construct using its Blaster-8/);
    assert.equal(await d.locator('#icia-pwr').inputValue(), '8');
    await d.locator('#icia-chp').fill('2');
    await H.press(d, 'Post Card');
    const card = await H.nextMessage(page, before);
    assert.match(card.text, /Construct \[Blaster\] attacks Decker/);
    const dice = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
      .querySelector('.sr-icia-atk-dice').value, card.id);
    assert.equal(String(dice), '8');

    // Switched to its Probe-4, it makes Probe Tests on System Tests.
    await page.evaluate(id => game.actors.get(id).setFlag('The2ndChumming3e', 'orthoConstruct.active', 0), cons);
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
    await H.press(await H.dialog(page, 'System Test'), 'Roll');
    const st = await H.nextMessage(page, before);
    await H.rig(page, [5, 5, 1, 1, 1, 3, 3, 1, 1, 1, 1, 3, 3, 1, 1]);
    before = await H.messageCount(page);
    await H.clickInMessage(page, st.id, '.sr-ost-roll-btn');
    const res = await H.waitForMessage(page, /Result/, { after: before });
    assert.match(res.text, /Construct \(Probe 4 vs TN 2\): 2 successes/);
  });

  test('28ai: worms — infection beats Hardening, deathworm TNs, spawnworm drain, dataworm report, disinfect (MTX 92–94)', async () => {
    await fresh();
    const infect = async (type, rating, faces) => {
      const before = await H.messageCount(page);
      await H.start(page, id => game.actors.get(id).rollOrthodoxWormInfection(), decker);
      const d = await H.dialog(page, 'Worm infection');
      await d.locator('#worm-type').selectOption(type);
      await d.locator('#worm-rating').fill(String(rating));
      await H.rig(page, faces);
      await H.press(d, 'Roll');
      return H.waitForMessage(page, new RegExp(`${type}-${rating} vs Decker`), { after: before });
    };
    const worms = () => H.actorData(page, decker, a => a.getFlag('The2ndChumming3e', 'orthoWorms') ?? []);

    // Deathworm-6 vs MPCP 6: 2 successes, more than Hardening 0 → in. Persona tests +3 TN.
    let card = await infect('Deathworm', 6, [6, 6, 1, 1, 1, 1]);
    assert.match(card.text, /Infected/);
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
    await H.press(await H.dialog(page, 'System Test'), 'Roll');
    const st = await H.nextMessage(page, before);
    const tn = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
      .querySelector('.sr-ost-decker-tn').value, st.id);
    assert.equal(String(tn), '8');   // Access 5 + 3 (deathworm 6 ÷ 2)

    // Hardening 2: a tapeworm with 2 successes doesn't get in.
    await page.evaluate(id => game.actors.get(id).update({ 'system.orthodoxDeck.hardening': 2 }), decker);
    card = await infect('Tapeworm', 4, [6, 6, 1, 1]);
    assert.match(card.text, /fails to get into the MPCP/);
    await page.evaluate(id => game.actors.get(id).update({ 'system.orthodoxDeck.hardening': 0 }), decker);

    // Spawnworm-5: in, then 4 drain successes take Attack-S 4 (the highest running utility) to 0.
    before = await H.messageCount(page);
    card = await infect('Spawnworm', 5, [6, 6, 1, 1, 1, 6, 6, 6, 6, 1]);
    assert.match(card.text, /loses 4 points/);
    await H.waitForMessage(page, /Attack-S crashes/, { after: before });
    const atk = await H.actorData(page, decker, a => { const i = a.items.getName('Attack-S'); return [i.system.rating, !!i.getFlag('The2ndChumming3e', 'stored')]; });
    assert.deepEqual(atk, [4, true]);

    // Dataworm-4: a logon roll of 1 sends a report; Sensor 4 vs TN 8, no successes → unnoticed.
    await infect('Dataworm', 4, [6, 6, 1, 1]);
    let list = await worms();
    assert.deepEqual(list.map(w => w.type), ['Deathworm', 'Spawnworm', 'Dataworm']);
    before = await H.messageCount(page);
    await H.rig(page, [1, 1, 1, 1, 1]);
    await page.evaluate(id => game.actors.get(id).rollOrthodoxWormEffect(2, 'data'), decker);
    const rep = await H.waitForMessage(page, /report sent/, { after: before });
    assert.match(rep.text, /Sensor 4 vs TN 8: 0 successes/);
    assert.match(rep.text, /goes out unnoticed/);

    // Disinfect the deathworm: Computer 5 vs MPCP 6 + 6 − Disinfect 6 = TN 6; 1 success removes it.
    await page.evaluate(id => game.actors.get(id).createEmbeddedDocuments('Item', [
      { name: 'Disinfect', type: 'program', system: { rating: 6, multiplier: 3, category: 'utility' } }]), decker);
    before = await H.messageCount(page);
    await H.rig(page, [6, 1, 1, 1, 1]);
    await page.evaluate(id => game.actors.get(id).rollOrthodoxWormEffect(0, 'disinfect'), decker);
    const dis = await H.waitForMessage(page, /disinfects Deathworm-6/, { after: before });
    assert.match(dis.text, /5 dice vs TN 6/);
    assert.match(dis.text, /The worm is removed/);
    list = await worms();
    assert.deepEqual(list.map(w => w.type), ['Spawnworm', 'Dataworm']);
  });

  test('28aj: otaku — living persona, channels in System Tests, DF, worm immunity, gray IC Stun damage, complex forms, sprites (MTX 136–146)', async () => {
    await fresh();
    // INT 6, WIL 4, CHA 3 → MPCP ⌈13/3⌉ 5, Bod 4, Evasion 6, Masking ⌈7/2⌉ 4, Sensor 6, Hardening 2, I/O 600.
    await page.evaluate(id => game.actors.get(id).update({
      'flags.The2ndChumming3e.orthoOtaku': { on: true, path: 'technoshaman', grade: 2, age: 23 },
    }), decker);
    await page.evaluate(id => game.actors.get(id).createEmbeddedDocuments('Item', [
      { name: 'Access', type: 'skill', system: { rating: 3, category: 'Otaku channels', skillName: 'Access', linkedAttribute: 'willpower' } }]), decker);
    const sheet = await H.openSheet(page, decker);
    const text = async () => (await sheet.textContent()).replace(/\s+/g, ' ');
    assert.match(await text(), /Living persona \(MTX 137\): MPCP 5 · Bod 4 · Evasion 6 · Masking 4 · Sensor 6 · Hardening 2 · I\/O 600 Mp · Reaction 6 \+ 4D6/);
    assert.match(await text(), /Next submersion \(grade 3\): 16 Karma/);
    await page.evaluate(id => game.actors.get(id).orthoSetLivingPersona(), decker);
    const deck = await H.actorData(page, decker, a => { const d = a.system.orthodoxDeck; return [d.mccp, d.bod, d.evasion, d.masking, d.sensor, d.hardening, d.ioSpeed]; });
    assert.deepEqual(deck, [5, 4, 6, 4, 6, 2, 600]);
    // Detection Factor ⌈4/2⌉ + 1 (otaku); Hacking Pool ⌊(6 + 5) ÷ 3⌋ = 3; Matrix Init 6 + 4D6.
    const [df, hp, mi] = await H.actorData(page, decker, a => [a.orthoDetectionFactor(), a.system.derived.orthodoxHackingPool, a.orthoMatrixInit()]);
    assert.equal(df, 3);
    assert.equal(hp, 3);
    assert.deepEqual([mi.reaction, mi.dice], [6, 4]);

    // System Test on Access 5: the Access channel 3 + 1 (technoshaman) comes off the TN.
    let before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxSystemTest(), decker);
    const d = await H.dialog(page, 'System Test');
    assert.equal(await d.locator('#ost-util').inputValue(), '4');
    await d.locator('#ost-sub').selectOption('index');
    assert.equal(await d.locator('#ost-util').inputValue(), '0');        // no Index channel
    await d.locator('#ost-sub').selectOption('access');
    await H.press(d, 'Roll');
    const st = await H.nextMessage(page, before);
    const tn = await page.evaluate(id => new DOMParser().parseFromString(game.messages.get(id).content, 'text/html')
      .querySelector('.sr-ost-decker-tn').value, st.id);
    assert.equal(String(tn), '2');                                        // 5 − 4 = 1, minimum 2

    // Worms can't infect a living persona.
    before = await H.messageCount(page);
    await page.evaluate(id => game.actors.get(id).rollOrthodoxWormInfection(), decker);
    const w = await H.waitForMessage(page, /no effect on otaku/, { after: before });
    assert.match(w.text, /MTX 138/);

    // Gray IC damage: 3 boxes on the icon and 3 on the Stun track.
    before = await H.messageCount(page);
    await H.pressHandler(page, 'SR3EActor.handleOrthodoxICAssign', { deckerActorId: decker, deckerName: 'Decker', hostActorId: host,
      boxes: 3, grade: 'Gray', dmgCode: '6M', icName: 'Blaster', icType: 'Blaster', icActorId: ic });
    await H.handlerDone(page);
    await H.waitForMessage(page, /living persona hit/, { after: before });
    const dmg = await H.actorData(page, decker, a => [a.system.orthodoxMatrixCM.value, a.system.wounds.stun.value]);
    assert.deepEqual(dmg, [3, 3]);

    // Complex forms: no memory; a cyberadept's count 1 higher.
    await page.evaluate(id => { const a = game.actors.get(id); return a.items.getName('Attack-S').setFlag('The2ndChumming3e', 'complexForm', true); }, decker);
    await page.evaluate(id => game.actors.get(id).update({ 'flags.The2ndChumming3e.orthoOtaku.path': 'cyberadept' }), decker);
    const cf = await H.actorData(page, decker, a => a.orthoProgRating(a.items.getName('Attack-S')));
    assert.equal(cf, 5);
    assert.match(await text(), /Attack-S \(complex form, \+1\)/);

    // Fading Test at 23: grade 2 + 1 = 3 dice vs TN 7.
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).rollOrthodoxFading(), decker);
    const fd = await H.dialog(page, 'Fading Test');
    await H.rig(page, [1, 2, 3]);
    await H.press(fd, 'Roll');
    const fade = await H.waitForMessage(page, /Fading Test — Decker/, { after: before });
    assert.match(fade.text, /3 dice vs TN 7/);
    assert.match(fade.text, /lose a submersion grade/);

    // A sprite controlled by the otaku: persona points cover its channels, none above his own.
    const sprite = await H.createActor(page, {
      name: 'Sprite', type: 'agent',
      system: { frameKind: 'sprite', rating: 4, orthoPersona: { bod: 2, evasion: 2, masking: 2, sensor: 2 }, pilot: 2, utilityPayload: 4, operatorActorId: decker },
      flags: { The2ndChumming3e: { orthoChannels: { access: 4 } } },
    });
    const ss = await H.openSheet(page, sprite);
    const txt = (await ss.textContent()).replace(/\s+/g, ' ');
    assert.match(txt, /Persona 12\/12/);
    assert.match(txt, /Access channel 4 is over the otaku's own 3 \(MTX 141\)/);
    assert.match(txt, /costs the otaku 4 Good Karma/);
  });

  test('28ak: the Orthodox IC and grid compendiums — every IC type, and the RTG ratings from both books (SR3 p.203, 227–230; MTX 91–108, 160–161)', async () => {
    const r = await page.evaluate(async () => {
      const ic = await game.packs.get('The2ndChumming3e.sr3e-odm-ic').getDocuments();
      const hp = game.packs.get('The2ndChumming3e.sr3e-odm-hosts');
      const hosts = await hp.getDocuments();
      const rating = n => { const h = hosts.find(d => d.name === n); const s = h.system, x = s.orthodoxSubsystems;
        return `${s.orthodoxSecurityCode}-${s.orthodoxSecurityValue}/${x.access}/${x.control}/${x.index}/${x.files}/${x.slave}`; };
      // Import one into the world and check it works as IC there.
      const tar = ic.find(d => d.name === 'Tar Pit');
      const imported = await Actor.create(tar.toObject(), { renderSheet: false });
      const out = {
        icNames: ic.map(d => d.name).sort(),
        reactive: ic.filter(d => !d.system.orthodoxProactive).map(d => d.name).sort(),
        hostCount: hosts.length,
        folders: hp.folders.size,
        seattle: rating('RTG: UCAS — Seattle (NA/UCAS/SEA)'),
        vatican: rating('RTG: Vatican City (EU/VAT)'),
        puebloCore: rating('RTG: NAN — Pueblo'),
        puebloMtx: rating('RTG: NAN — Pueblo Council (NA/PUE)'),
        puebloNote: hosts.find(d => d.name === 'RTG: NAN — Pueblo Council (NA/PUE)').system.notes,
        importedType: imported.system.orthodoxIcType,
        importedActive: imported.orthoICActive().type,
      };
      await imported.delete();
      return out;
    });
    const cfg = await page.evaluate(async () => (await import('/systems/The2ndChumming3e/scripts/config.js')).ORTHO_IC_TYPES.map(t => t.name).sort());
    assert.deepEqual(r.icNames, cfg);                                   // one per IC type
    assert.deepEqual(r.reactive, ['Data Bomb', 'Pavlov', 'Probe', 'Scramble', 'Tar Baby', 'Tar Pit']);
    assert.equal(r.hostCount, 99);
    assert.equal(r.folders, 5);
    assert.equal(r.seattle, 'Green-5/6/9/6/6/6');                       // MTX 160
    assert.equal(r.vatican, 'Red-6/11/9/8/7/7');                        // MTX 161
    assert.equal(r.puebloCore, 'Orange-4/8/8/8/8/8');                   // SR3 p.203
    assert.equal(r.puebloMtx, 'Orange-5/8/8/8/8/8');
    assert.match(r.puebloNote, /core rulebook \(p\.203\) gives Orange-4/);
    assert.equal(r.importedType, 'Tar Pit');
    assert.equal(r.importedActive, 'Tar Pit');
  });

  test('28s: the Orthodox program compendium follows the books, with a page on every entry (SR3 p.220–222, MTX 70–75)', async () => {
    const r = await page.evaluate(async () => {
      const docs = await game.packs.get('The2ndChumming3e.sr3e-odm-programs').getDocuments();
      const by = n => docs.find(d => d.name === n);
      return {
        total: docs.length,
        noPage: docs.filter(d => !/(SR3 p\.\d|MTX \d)/.test(d.system.description)).map(d => d.name),
        commlink: by('Commlink')?.system.multiplier,
        restrict: by('Erosion: Restrict')?.system.description,
        reveal: by('Erosion: Reveal')?.system.description,
        track: by('Track')?.system.multiplier,
        degradable: docs.filter(d => d.system.degradable).map(d => d.name).sort(),
      };
    });
    assert.equal(r.total, 54);
    assert.deepEqual(r.noPage, []);
    assert.equal(r.commlink, 1);                       // core utility (SR3 p.220)
    assert.match(r.restrict, /Evasion rating/);         // MTX 73
    assert.match(r.reveal, /Masking rating/);
    assert.equal(r.track, 8);
    assert.deepEqual(r.degradable, ['Armor', 'Evaluate', 'Medic', 'Shield']);
  });
});
