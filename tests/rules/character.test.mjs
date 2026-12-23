// Derived character numbers: Reaction, wounds, pools, Karma (CR 43, 56, 126, 246, 285; MD 11).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSystem, makeActor, item, resetRecords } from '../helpers/foundry.mjs';

const { SR3EActor, SR3EActorSheet } = await loadSystem();
resetRecords();

test('Reaction is (Quickness + Intelligence) ÷ 2, round down; Initiative is Reaction + 1D6', () => {
  const a = makeActor(SR3EActor, { attrs: { quickness: 5, intelligence: 4 } });
  assert.equal(a.system.attributes.reaction.value, 4);
  assert.equal(a.system.derived.initiative, 4);
  assert.equal(a.system.derived.initiativeDice, 1);
});

test('CR 43: Combat Pool is (Quickness + Intelligence + Willpower) ÷ 2, round down', () => {
  const a = makeActor(SR3EActor, { attrs: { quickness: 5, intelligence: 4, willpower: 6 } });
  assert.equal(a.system.derived.combatPool, 7);
  assert.equal(a.system.derived.availableCombatPool, 7);
});

test('Spent Combat Pool comes off the available dice', () => {
  const a = makeActor(SR3EActor, { attrs: { quickness: 5, intelligence: 4, willpower: 6 }, system: { combatPoolSpent: 3 } });
  assert.equal(a.system.derived.availableCombatPool, 4);
});

test('CR 126: wound modifiers. Light 1 box +1, Moderate 3 boxes +2, Serious 6 boxes +3', () => {
  const mod = SR3EActor._trackMod;
  assert.deepEqual([0, 1, 2, 3, 5, 6, 9, 10].map(mod), [0, 1, 1, 2, 2, 3, 3, 3]);
});

test('CR 126: Stun and Physical modifiers add together and also lower Initiative', () => {
  const a = makeActor(SR3EActor, {
    attrs: { quickness: 5, intelligence: 4 },
    system: { wounds: { stun: { value: 3, max: 10 }, physical: { value: 1, max: 10 }, overflow: { value: 0 } } },
  });
  assert.equal(a.system.woundMod, -3);
  assert.equal(a.system.derived.initiative, 1, 'Reaction 4 − 3');
});

test('Wounds do not shrink the Combat Pool', () => {
  const a = makeActor(SR3EActor, {
    attrs: { quickness: 5, intelligence: 4, willpower: 6 },
    system: { wounds: { stun: { value: 6, max: 10 }, physical: { value: 6, max: 10 }, overflow: { value: 0 } } },
  });
  assert.equal(a.system.derived.combatPool, 7);
});

test('CR 285: armour heavier than Quickness costs 1 Combat Pool die per 2 full points over', () => {
  const pool = (ballistic, impact) => {
    const armor = item('armor', 'Armour', { ballistic, impact });
    return makeActor(SR3EActor, {
      attrs: { quickness: 5, intelligence: 4, willpower: 6 },
      items: [armor], system: { equippedArmor: armor.id },
    }).system.derived.combatPool;
  };
  assert.equal(pool(5, 3), 7, 'equal to Quickness: no penalty');
  assert.equal(pool(6, 3), 7, '1 point over: no penalty');
  assert.equal(pool(7, 3), 6, '2 points over: −1');
  assert.equal(pool(4, 9), 5, 'the higher of Ballistic or Impact counts: 4 over → −2');
});

test('Armour encumbrance does not lower Quickness itself', () => {
  const armor = item('armor', 'Heavy', { ballistic: 9, impact: 9 });
  const a = makeActor(SR3EActor, { attrs: { quickness: 5 }, items: [armor], system: { equippedArmor: armor.id } });
  assert.equal(a.system.attributes.quickness.value, 5);
});

test('Spell Pool is (Intelligence + Willpower + Magic) ÷ 3; mundanes have none', () => {
  const mage = makeActor(SR3EActor, { attrs: { intelligence: 4, willpower: 6, magic: 6 } });
  assert.equal(mage.system.derived.spellPool, 5);
  const mundane = makeActor(SR3EActor, { attrs: { intelligence: 4, willpower: 6 } });
  assert.equal(mundane.system.derived.spellPool, null);
  assert.equal(mundane.system.derived.astralPool, null);
});

test('Astral Combat Pool is (Intelligence + Charisma + Willpower) ÷ 2', () => {
  const mage = makeActor(SR3EActor, { attrs: { intelligence: 4, charisma: 5, willpower: 6, magic: 6 } });
  assert.equal(mage.system.derived.astralPool, 7);
});

test('MD 11: Hacking Pool (Defragged) is Intelligence + ⌊MPCP ÷ 3⌋', () => {
  const deck = item('cyberdeck', 'Deck', { attributes: { mpcp: { base: 8 } } });
  const a = makeActor(SR3EActor, { attrs: { intelligence: 6 }, items: [deck], system: { equippedCyberdeck: deck.id } });
  assert.equal(a.system.derived.hackingPool, 8);
});

test('CR 44: Hacking Pool (Orthodox) is (Intelligence + MPCP) ÷ 3', () => {
  const a = makeActor(SR3EActor, { attrs: { intelligence: 6 }, system: { orthodoxDeck: { mccp: 8 } } });
  assert.equal(a.system.derived.orthodoxHackingPool, 4);
});

test('CR 246: available Karma Pool = pool − spent', () => {
  const a = makeActor(SR3EActor, { system: { karmaPool: 5, karmaPoolSpent: 2 } });
  assert.equal(a.system.derived.availableKarmaPool, 3);
});

test('CR 246: extra Karma dice cost 1, then 2 more, then 3 more…', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(SR3EActor.karmaTriangle), [0, 1, 3, 6, 10]);
});

test('CR 178: each sustained spell is +2 TN', () => {
  assert.equal(SR3EActor.sustainMod({ system: { sustainedSpells: 2 } }), 4);
  assert.equal(SR3EActor.sustainMod({ system: {} }), 0);
});

test('CR 245: skill costs (book example: Sneaking 6 with Quickness 6 costs 3, then 7 costs 7)', () => {
  assert.equal(SR3EActorSheet._specCost(6, 6), 3);
  assert.equal(SR3EActorSheet._specCost(7, 6), 7);
});

test('CR 245: skill cost multipliers, fractions rounded down', () => {
  const c = SR3EActorSheet._skillCost;
  assert.equal(c(3, 6, true), 4, 'Active ≤ Attribute: ×1.5 = 4.5 → 4');
  assert.equal(c(5, 3, true), 10, 'Active ≤ 2× Attribute: ×2');
  assert.equal(c(7, 3, true), 17, 'Active > 2× Attribute: ×2.5 = 17.5 → 17');
  assert.equal(c(3, 6, false), 3, 'Knowledge ≤ Attribute: ×1');
  assert.equal(c(5, 3, false), 7, 'Knowledge ≤ 2×: ×1.5 = 7.5 → 7');
  assert.equal(c(7, 3, false), 14, 'Knowledge > 2×: ×2');
});

test('CR 245: Racial Modified Limits', () => {
  const lim = (metatype, key) => SR3EActorSheet._racialLimit({ system: { metatype } }, key);
  assert.equal(lim('Human', 'body'), 6);
  assert.equal(lim('Troll', 'body'), 11);
  assert.equal(lim('Troll', 'intelligence'), 4);
  assert.equal(lim('Elf', 'charisma'), 8);
  assert.equal(lim('Dwarf', 'strength'), 8);
  assert.equal(lim('Ork', 'charisma'), 5);
});
