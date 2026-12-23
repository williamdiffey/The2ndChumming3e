// Spellcasting, drain, conjuring (CR 160, 182–188).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSystem, makeActor, item, resetRecords } from '../helpers/foundry.mjs';

const { SR3EItem, SR3EActor, spirits } = await loadSystem();
const { SR3ESpiritSummoning } = spirits;
resetRecords();
const drain = (code, force, level) => SR3EItem.parseDrainFormula(code, force, level);

test('CR 182: drain TN is half the Force (round down) plus the modifier outside the brackets', () => {
  assert.equal(drain('(DL)', 6, 'M').tn, 3);
  assert.equal(drain('(DL)', 5, 'M').tn, 2);
  assert.equal(drain('+1(DL)', 6, 'M').tn, 4);
  assert.equal(drain('-1(DL)', 6, 'M').tn, 2);
});

test('Drain TN is never below 2', () => {
  assert.equal(drain('(DL)', 1, 'M').tn, 2);
  assert.equal(drain('-2(DL)', 4, 'M').tn, 2);
});

test('CR 182: drain level is the chosen Damage Level shifted by the modifier inside the brackets', () => {
  assert.deepEqual(drain('(DL+1)', 6, 'S'), { tn: 3, level: 'D' }, 'Manaball, Force 6, Serious');
  assert.equal(drain('(DL)', 6, 'M').level, 'M');
  assert.equal(drain('(DL-1)', 6, 'S').level, 'M');
  assert.equal(drain('(Damage Level +1)', 6, 'L').level, 'M', 'written out in full');
  assert.equal(drain('(+1)', 6, 'L').level, 'M', 'bare +1 inside the brackets');
  assert.equal(drain('(DL+1)', 6, 'D').level, 'D', 'nothing above Deadly');
});

test('Non-damaging spells: a fixed letter in the brackets is the drain level', () => {
  assert.deepEqual(drain('(M)', 4, null), { tn: 2, level: 'M' });
  assert.deepEqual(drain('+1(S)', 6, null), { tn: 4, level: 'S' });
});

test('Old-style codes with an F formula still work', () => {
  assert.deepEqual(drain('(F/2+1)S', 6, null), { tn: 4, level: 'S' });
  assert.deepEqual(drain('(F/2)', 6, 'M'), { tn: 3, level: 'M' });
});

test('Spell Target: the attribute named sets the cast TN and the resistance attribute', () => {
  const t = makeActor(SR3EActor, { attrs: { willpower: 5, body: 4, intelligence: 6, quickness: 2 } });
  assert.deepEqual(SR3EItem._parseSpellTarget('W', t, 6, 'Mana'),
    { tn: 5, resistAttr: 'willpower', resistName: 'Willpower', attrLabel: 'Willpower' });
  assert.equal(SR3EItem._parseSpellTarget('B(R)', t, 6, 'Physical').resistAttr, 'body', '(R) suffix ignored');
  assert.equal(SR3EItem._parseSpellTarget('I', t, 6, 'Mana').tn, 6);
  assert.equal(SR3EItem._parseSpellTarget('Q', t, 6, 'Mana').tn, 2);
  assert.equal(SR3EItem._parseSpellTarget('F', t, 6, 'Mana').tn, 6, 'F = the Force is the TN');
  assert.equal(SR3EItem._parseSpellTarget('4(V)', t, 6, 'Mana').tn, 4, 'fixed TN');
});

test('Spell Target blank or OR: Mana is resisted with Willpower, Physical with Body', () => {
  const t = makeActor(SR3EActor, { attrs: { willpower: 5, body: 4 } });
  assert.equal(SR3EItem._parseSpellTarget('', t, 6, 'Mana').resistAttr, 'willpower');
  assert.equal(SR3EItem._parseSpellTarget('OR', t, 6, 'Physical').resistAttr, 'body');
  assert.equal(SR3EItem._parseSpellTarget('', t, 6, 'Physical').tn, 4);
});

test('CR 196: elemental manipulations are recognised by the checkbox or the name', () => {
  assert.equal(SR3EItem.isElementalSpell({ name: 'Anything', system: { elemental: true } }), true);
  assert.equal(SR3EItem.isElementalSpell({ name: 'Flamethrower', system: { category: 'Manipulation' } }), true);
  assert.equal(SR3EItem.isElementalSpell({ name: 'Manabolt', system: { category: 'Combat' } }), false);
  assert.equal(SR3EItem.isElementalSpell({ name: 'Levitate', system: { category: 'Manipulation' } }), false);
});

test('CR 187: Conjuring Drain level from the spirit\'s Force against the conjurer\'s Charisma', () => {
  const lvl = f => SR3ESpiritSummoning._conjuringDrainLevel(f, 6);
  assert.equal(lvl(3), 'L', '½ Charisma or less');
  assert.equal(lvl(4), 'M');
  assert.equal(lvl(6), 'M', 'Charisma or less');
  assert.equal(lvl(7), 'S', 'greater than Charisma');
  assert.equal(lvl(9), 'S', '1.5 × Charisma');
  assert.equal(lvl(10), 'D', 'greater than 1.5 × Charisma');
  assert.equal(SR3ESpiritSummoning._conjuringDrainLevel(3, 5), 'M', 'Charisma 5: 3 is above 2.5');
});

test('CR 266: elemental attributes at Force 5', () => {
  const T = spirits.SPIRIT_TYPES;
  const row = k => { const s = T[k].stats(5); return [s.body, s.quickness, s.strength, s.reaction, s.initiative, s.astralInitiative]; };
  assert.deepEqual(row('earth_elemental'), [9, 3, 9, 3, 13, 25]);
  assert.deepEqual(row('fire_elemental'),  [6, 7, 3, 6, 16, 25]);
  assert.deepEqual(row('water_elemental'), [7, 5, 5, 6, 16, 25]);
  assert.deepEqual(row('air_elemental'),   [3, 8, 2, 7, 17, 25]);
  const s = T.fire_elemental.stats(5);
  assert.deepEqual([s.charisma, s.intelligence, s.willpower, s.essence], [5, 5, 5, 5]);
  assert.equal(T.air_elemental.stats(1).strength, 1, 'attributes never drop below 1');
});

test('CR 266–267: elemental powers as printed', () => {
  const P = k => spirits.SPIRIT_TYPES[k].powers.join(' | ');
  assert.match(P('fire_elemental'), /Flame Aura/);
  assert.match(P('fire_elemental'), /Guard/);
  assert.match(P('fire_elemental'), /Innate Spell \(Flamethrower\)/);
  assert.equal(spirits.SPIRIT_TYPES.fire_elemental.innate, 'Flamethrower');
  assert.match(P('air_elemental'), /Noxious Breath/);
  assert.match(P('air_elemental'), /Psychokinesis/);
  for (const k of ['earth_elemental', 'water_elemental', 'air_elemental', 'fire_elemental']) {
    assert.doesNotMatch(P(k), /Concealment/, `${k} has no Concealment`);
    assert.match(P(k), /Materialization/);
  }
});

test('CR 160: lost Essence costs 1 Magic per full point or fraction (Essence 5.8, Magic 6 → 5)', () => {
  const mage = makeActor(SR3EActor, {
    attrs: { magic: 6 },
    items: [item('cyberware', 'Datajack', { essenceCost: 0.2 })],
  });
  assert.equal(mage.system.attributes.essence.value, 5.8);
  assert.equal(mage.system.attributes.magic.value, 5);
});

test('CR 160: an initiate with Magic 8 who loses 0.2 Essence drops to Magic 7, not to their Essence', () => {
  const initiate = makeActor(SR3EActor, {
    attrs: { magic: 8 },
    items: [item('cyberware', 'Datajack', { essenceCost: 0.2 })],
  });
  assert.equal(initiate.system.attributes.magic.value, 7);
});

test('CR 160: Magic loss at exact and fractional Essence', () => {
  const magicAt = (essenceCost, magic = 6, extra = []) => makeActor(SR3EActor, {
    attrs: { magic },
    items: [item('cyberware', 'Ware', { essenceCost }), ...extra],
  }).system.attributes.magic.value;
  assert.equal(magicAt(0), 6, 'no Essence lost');
  assert.equal(magicAt(1), 5, 'exactly 1 lost');
  assert.equal(magicAt(1.1), 4, '1.1 lost counts as 2');
  assert.equal(magicAt(6), 0, 'never below 0');
  assert.equal(magicAt(0, 6, [item('bioware', 'Bio', { bioIndex: 1 })]), 5, 'Bio Index 1 = ½ Essence lost');
});

test('CR 264, 266–267: a spirit\'s Essence is its Force and costs it no Magic', () => {
  const spirit = makeActor(SR3EActor, {
    type: 'character', attrs: { essence: 4, magic: 4 },
    flags: { The2ndChumming3e: { isSpirit: true } },
  });
  assert.equal(spirit.system.attributes.essence.value, 4, 'Essence (F)A, not 6');
  assert.equal(spirit.system.attributes.magic.value, 4, 'no Magic loss from Essence below 6');
});

test('Mundanes are unaffected by Essence loss', () => {
  const sam = makeActor(SR3EActor, { items: [item('cyberware', 'Wires', { essenceCost: 3 })] });
  assert.equal(sam.system.attributes.magic.value, 0);
  assert.equal(sam.system.attributes.essence.value, 3);
});
