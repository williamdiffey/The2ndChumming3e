// TESTING.md section 11 (Magic) and section 24 (spirits): spellcasting, resistance, drain,
// elemental manipulations and summoning (SR3 pp.182–196, 264–267).
import { describe, test, before } from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../harness.mjs';
import { makeMage, makeTarget, makeShooter } from '../fixtures.mjs';

let page, mage;

/** Fresh Mage + Target, then cast `spell` at Target. Returns the caster's result card. */
async function cast(spell, faces, { force = null, pool = 0, mageSystem = null } = {}) {
  await H.resetWorld(page);
  mage = await makeMage(page);
  await makeTarget(page);
  if (mageSystem) await page.evaluate(([id, s]) => game.actors.get(id).update(s), [mage, mageSystem]);
  const before = await H.messageCount(page);
  await H.rig(page, faces);
  await H.start(page, (id, s) => game.actors.get(id).items.getName(s).rollSpell(), mage, spell);
  const d = await H.dialog(page, `Cast ${spell}`);
  if (force) await d.locator('#spell-force').fill(String(force));
  await H.press(d, 'Next');
  await H.press(await H.dialog(page, 'Select Target'), 'Confirm');
  const sp = await H.dialog(page, 'Spell Pool');
  await sp.locator('#magic-dice').fill(String(pool));
  await H.press(sp, 'Confirm');
  return H.waitForMessage(page, /successes/, { after: before });
}

/** Click a button on a card and return the next card it posts. */
async function follow(msg, selector) {
  const before = await H.messageCount(page);
  await H.clickInMessage(page, msg.id, selector);
  return H.nextMessage(page, before);
}

/** The value of an input on a chat card. */
const inputValue = (msg, selector) =>
  page.locator(`#chat [data-message-id="${msg.id}"] ${selector}`).first().inputValue();

/** Summon a spirit with the Mage. Returns the conjuring card. */
async function summon(type, force, faces) {
  const before = await H.messageCount(page);
  await H.start(page, (id, t) => game.sr3e.SR3ESpiritSummoning.openSummonDialog(game.actors.get(id), t), mage, type);
  const d = await H.dialog(page, 'Summon Spirit');
  await d.locator('#sr3e-spirit-type').selectOption(type);
  await d.locator('#sr3e-spirit-force').fill(String(force));
  await H.rig(page, faces);
  await H.press(d, 'Summon');
  return H.waitForMessage(page, /Conjure/, { after: before });
}

/** The summoned spirit's numbers. */
const spiritStats = () => page.evaluate(() => {
  const a = game.actors.find(x => x.getFlag('The2ndChumming3e', 'isSpirit'));
  if (!a) return null;
  const t = a.system.attributes;
  return {
    id: a.id, img: a.img,
    body: t.body.value, quickness: t.quickness.value, strength: t.strength.value,
    charisma: t.charisma.value, intelligence: t.intelligence.value, willpower: t.willpower.value,
    reaction: t.reaction.value,
    attack: a.items.find(i => i.type === 'melee')?.system.damage,
    attackId: a.items.find(i => i.type === 'melee')?.id,
    equipped: a.system.equippedMelee,
    innate: a.items.filter(i => i.type === 'spell').map(i => ({ name: i.name, innate: !!i.getFlag('The2ndChumming3e', 'innate') })),
    notes: (a.system.notes || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '),
  };
});

describe('Magic and spirits (SR3 pp.182–196, 264–267)', () => {
  before(async () => { ({ page } = await H.openGM()); });

  test('Manabolt: cast TN is the target\'s Willpower and hits stage the base damage', async () => {
    const card = await cast('Manabolt', H.faces(4, 3));
    assert.match(card.text, /4 dice vs TN 3/, 'Target has Willpower 3');
    assert.match(card.text, /Target's Willpower/);
    assert.match(card.text, /4M → 4S/);
    assert.match(card.html, /sr-spell-soak-btn/);
    assert.match(card.html, /sr-drain-btn/);
  });

  test('Spell resistance: Willpower vs TN = Force; net = cast hits − resist hits (SR3 p.183)', async () => {
    const card = await cast('Manabolt', H.faces(4, 3));
    const resist = await follow(card, '.sr-spell-soak-btn');
    assert.match(resist.text, /Willpower 3/);
    assert.match(resist.text, /Force 4/);
    await H.rig(page, H.faces(3, 1));
    const result = await follow(resist, '.sr-spell-resist-roll-btn');
    assert.match(result.text, /3 dice vs TN 4/);
    assert.match(result.text, /net 2 successes → 4S Stun/, 'Mana spell = Stun');
    assert.match(result.html, /sr-assign-damage-btn/);
  });

  test('Drain: (DL) at Force 4 = Moderate Stun, TN ⌊4 ÷ 2⌋ = 2', async () => {
    const card = await cast('Manabolt', H.faces(4, 3));
    const drain = await follow(card, '.sr-drain-btn');
    assert.match(drain.text, /M Stun/);
    assert.match(drain.text, /TN 2/);
  });

  test('11a: Spell Pool dice above Sorcery warn (SR3 p.182)', async () => {
    const card = await cast('Manabolt', H.faces(9, 3), { pool: 5, mageSystem: { 'system.spellPoolMod': 2 } });
    const warns = (await H.notes(page)).filter(n => n.kind === 'warn').map(n => n.msg).join(' | ');
    assert.match(warns, /more than their 4 Sorcery dice/);
    assert.match(card.text, /9 dice/);
  });

  test('11b: a Sorcery Rule of One adds +2 to the Drain TN (SR3 p.182)', async () => {
    const card = await cast('Manabolt', [1, 1, 1, 1]);
    assert.match(card.text, /RULE OF ONE/);
    assert.match(card.text, /spell fails/);
    const drain = await follow(card, '.sr-drain-btn');
    assert.match(drain.text, /\+2 \(Rule of One on the Sorcery Test/);
  });

  test('11c: an astrally projecting caster takes Physical Drain even at Force ≤ Magic (SR3 p.182)', async () => {
    const card = await cast('Manabolt', H.faces(4, 3), { mageSystem: { 'system.astralMode': 'astral' } });
    const drain = await follow(card, '.sr-drain-btn');
    assert.match(drain.text, /M Physical/);
  });

  test('11d: Flamethrower is a ranged attack at TN 4: Defend, then soak with half impact armour (SR3 p.196)', async () => {
    const card = await cast('Flamethrower', H.faces(4, 3));
    assert.match(card.text, /4 dice vs TN 4/, 'TN 4, not the target\'s attribute');
    assert.match(card.html, /sr-defend-btn/);
    assert.doesNotMatch(card.html, /sr-spell-soak-btn/, 'no Spell Resistance');
    const before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-defend-btn');
    await H.press(await H.dialog(page, 'Dodge'), 'No dodge');
    const soak = await H.nextMessage(page, before);
    assert.match(soak.text, /4M Physical/);
    assert.match(soak.text, /Impact armour counts at half/);
    assert.equal(await inputValue(soak, '.sr-soak-tn'), '3', 'Power 4 − half of impact 3 (1)');
  });

  test('11f: summoning above 2 × Magic warns (SR3 p.188)', async () => {
    await H.resetWorld(page);
    mage = await makeMage(page);
    await summon('fire_elemental', 9, H.faces(6, 0));
    const warns = (await H.notes(page)).filter(n => n.kind === 'warn').map(n => n.msg).join(' | ');
    assert.match(warns, /p\.188/);
  });

  test('11g/24: a Force 4 Fire Elemental has the book stats, attack, powers and innate spell (CR 267)', async () => {
    await H.resetWorld(page);
    mage = await makeMage(page);
    const card = await summon('fire_elemental', 4, H.faces(6, 2));
    assert.match(card.text, /6 dice vs TN 4/, 'Conjuring 6 vs TN = Force');
    assert.match(card.text, /bound for 2 services/);
    const before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-summon-confirm-btn');
    const done = await H.waitForMessage(page, /successfully summoned/, { after: before });
    assert.match(done.text, /Flame Aura, Guard, Materialization, Innate Spell \(Flamethrower\)/);
    assert.match(done.text, /Vulnerability \(Water\)/);
    const s = await spiritStats();
    assert.deepEqual(
      [s.body, s.quickness, s.strength, s.charisma, s.intelligence, s.willpower, s.reaction],
      [5, 6, 2, 4, 4, 4, 5], 'F+1, F+2, F−2, F, F, F, F+1');
    assert.equal(s.attack, '2M', 'Attacks (F−2)M');
    assert.ok(s.attackId && s.equipped === s.attackId, 'the attack is the equipped melee weapon');
    assert.deepEqual(s.innate, [{ name: 'Flamethrower (innate)', innate: true }]);
    assert.match(s.notes, /Rolled with Reaction \(SR3 p\.265\)/);
    const status = await page.evaluate(src => fetch(src).then(r => r.status), s.img);
    assert.equal(status, 200, `spirit image ${s.img} loads`);
  });

  test('11h: a materialized spirit soaks with Immunity to Normal Weapons, Armour 2 × Essence (SR3 p.264)', async () => {
    await H.resetWorld(page);
    mage = await makeMage(page);
    const card = await summon('fire_elemental', 4, H.faces(6, 2));
    let before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-summon-confirm-btn');
    await H.waitForMessage(page, /successfully summoned/, { after: before });
    const spirit = (await spiritStats()).id;
    const shooter = await makeShooter(page);

    await H.rig(page, H.faces(5, 2));
    before = await H.messageCount(page);
    await H.start(page, id => game.actors.get(id).items.getName('Ares Predator').rollWeapon(), shooter);
    const sel = await H.dialog(page, 'Select Target');
    await sel.locator(`input[name="target-actor"][value="${spirit}"]`).check();
    await H.press(sel, 'Confirm');
    await H.press(await H.dialog(page, 'Fire Mode'), 'Confirm Mode');
    await H.press(await H.dialog(page, 'Weapon Roll Options'), 'Roll');
    const attack = await H.nextMessage(page, before);
    before = await H.messageCount(page);
    await H.clickInMessage(page, attack.id, '.sr-defend-btn');
    await H.press(await H.dialog(page, 'Dodge'), 'No dodge');
    const soak = await H.nextMessage(page, before);
    assert.match(soak.text, /Immunity to Normal Weapons[^]*\b8\b/);
    assert.equal(await inputValue(soak, '.sr-soak-tn'), '2', '9 − 8 = 1, minimum TN 2');
  });

  /** Summon and confirm a spirit; returns its stats. */
  async function summonConfirmed(type, force) {
    await H.resetWorld(page);
    mage = await makeMage(page);
    await page.evaluate(id => game.actors.get(id).update({ 'system.attributes.magic.base': 6 }), mage);
    const card = await summon(type, force, H.faces(6, 2));
    const before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-summon-confirm-btn');
    await H.waitForMessage(page, /successfully summoned/, { after: before });
    return spiritStats();
  }

  /** The spirit casts its innate spell at Target. Returns { dlgText, card }. */
  async function castInnate(spiritId, spellName, targetId, faces) {
    await H.rig(page, faces);
    const before = await H.messageCount(page);
    await H.start(page, (id, s) => game.actors.get(id).items.getName(s).rollSpell(), spiritId, spellName);
    const d = await H.dialog(page, `Cast ${spellName}`);
    const dlgText = await d.innerText();
    const force = d.locator('#spell-force');
    const readonly = await force.getAttribute('readonly');
    const value = await force.inputValue();
    await H.press(d, 'Next');
    const sel = await H.dialog(page, 'Select Target');
    await sel.locator(`input[name="target-actor"][value="${targetId}"]`).check();
    await H.press(sel, 'Confirm');
    const card = await H.waitForMessage(page, /successes/, { after: before });
    return { dlgText, readonly, value, card };
  }

  test('24b: a Force 5 Fire Elemental\'s Notes carry its stat block', async () => {
    const s = await summonConfirmed('fire_elemental', 5);
    assert.match(s.notes, /3M/);
    assert.match(s.notes, /\+2 Power with Flame Aura/i);
    assert.match(s.notes, /walk 7 m/i);
    assert.match(s.notes, /run 21 m/i);
    assert.match(s.notes, /Armou?r 10/i);
    assert.match(s.notes, /Astral Combat Pool: Force × 1\.5 = 7/);
    const mag = await page.evaluate(id => { const a = game.actors.get(id).system.attributes; return [a.essence.value, a.magic.value]; }, s.id);
    assert.deepEqual(mag, [5, 5], 'Essence and Magic stay at the Force');
  });

  test('24d: the innate Flamethrower casts at Force = Essence, no Spell Pool, elemental attack, no Drain', async () => {
    const s = await summonConfirmed('fire_elemental', 5);
    const target = await makeTarget(page);
    const { dlgText, readonly, value, card } = await castInnate(s.id, 'Flamethrower (innate)', target, H.faces(5, 2));
    assert.equal(readonly, '', 'the Force box is locked');
    assert.equal(value, '5');
    assert.match(dlgText, /Innate Spell: Sorcery and Force are both Essence 5/);
    assert.equal(await page.locator('.application.dialog .window-title', { hasText: 'Spell Pool' }).count(), 0, 'no Spell Pool prompt');
    assert.match(card.text, /vs TN 4/);
    assert.match(card.html, /sr-defend-btn/);
    assert.doesNotMatch(card.html, /sr-drain-btn/);
    assert.match(card.text, /no Drain unless/);
    // Defend → soak with half impact armour (Vest 5/3 → impact 1).
    let before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-defend-btn');
    await H.press(await H.dialog(page, 'Dodge'), 'No dodge');
    const soak = await H.nextMessage(page, before);
    assert.match(soak.text, /Impact armour counts at half, rounding down \(1\)/);
    assert.match(soak.text, /Base damage: 5M Physical/, "Power = Force 5");
  });

  test('24g: a Storm Spirit casts its innate Lightning Bolt; a Wind Spirit has no attack weapon', async () => {
    const storm = await summonConfirmed('storm_spirit', 4);
    assert.deepEqual(storm.innate, [{ name: 'Lightning Bolt (innate)', innate: true }]);
    const target = await makeTarget(page);
    const { readonly, value, card } = await castInnate(storm.id, 'Lightning Bolt (innate)', target, H.faces(4, 2));
    assert.equal(readonly, '');
    assert.equal(value, '4');
    assert.doesNotMatch(card.html, /sr-drain-btn/);
    assert.match(card.text, /no Drain unless/);
    const wind = await summonConfirmed('wind_spirit', 4);
    assert.equal(wind.attack, undefined, 'no attack weapon');
  });
});

