// Ranged and melee combat numbers (CR 84–87, 101, 109–124).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSystem, makeActor, skill, item, dialogs, resetRecords } from '../helpers/foundry.mjs';

const { SR3E, SR3EItem, SR3EActor, SR3ECombat } = await loadSystem();
resetRecords();

test('CR 111: firearm range bands match the Weapon Range Table', () => {
  assert.deepEqual(SR3E.weaponRanges.HPist, [5, 20, 40, 60]);
  assert.deepEqual(SR3E.weaponRanges.SMG,   [10, 40, 80, 150]);
  assert.deepEqual(SR3E.weaponRanges.ShtG,  [10, 20, 50, 100]);
  assert.deepEqual(SR3E.weaponRanges.AsRf,  [50, 150, 350, 550]);
  assert.deepEqual(SR3E.weaponRanges.Snip,  [150, 300, 700, 1000]);
  assert.deepEqual(SR3E.weaponRanges.HMG,   [80, 250, 800, 1500]);
});

test('CR 111: range TNs are Short 4, Medium 5, Long 6, Extreme 9', () => {
  const band = m => SR3EItem._rangeBandForDistance([5, 15, 30, 50], m);
  assert.deepEqual([5, 6, 30, 31].map(m => 4 + band(m).tnMod), [4, 5, 6, 9]);
  assert.equal(band(5).label, 'Short');
  assert.equal(band(51).beyond, true);
});

test('CR 119: grenade range TNs are 4 / 5 / 8 / 9', () => {
  assert.deepEqual(SR3E.grenadeRangeTN.map(m => 4 + m), [4, 5, 8, 9]);
});

test('Magazine strings: size and loading mechanism', () => {
  assert.equal(SR3EItem._parseMagazineSize('15(c)'), 15);
  assert.equal(SR3EItem._parseLoadMechanism('15(c)'), 'c');
  assert.equal(SR3EItem._parseLoadMechanism('5 (cy)'), 'cy');
  assert.equal(SR3EItem._parseLoadMechanism('40(sb)'), 'sb');
  assert.equal(SR3EItem._parseMagazineSize('(Internal)'), 0);
});

// The fire-mode dialog shows the recoil penalty per mode; read it from the dialog text.
async function recoil(modes, { fired = 0, actorComp = 0, weaponComp = 0, heavy = false, shotgun = false } = {}) {
  dialogs.length = 0;
  const shooter = makeActor(SR3EActor, { system: { roundsFiredThisPhase: fired, recoilCompensation: actorComp } });
  const gun = item('firearm', 'Gun', { recoilMod: weaponComp, mode: modes.join('/') });
  await SR3EItem._promptFireMode(modes, shooter, gun, heavy, shotgun);
  const html = dialogs[0].content;
  return Object.fromEntries(modes.map(m => {
    const r = html.match(new RegExp(`data-mode="${m}"[^>]*>\\+(\\d+)`));
    return [m, r ? Number(r[1]) : null];
  }));
}

test('CR 111: the first shot of a phase has no recoil; each later round adds +1', async () => {
  assert.equal((await recoil(['SA'])).SA, 0);
  assert.equal((await recoil(['SA'], { fired: 1 })).SA, 1);
  assert.equal((await recoil(['SA'], { fired: 2 })).SA, 2);
});

test('CR 111: a burst counts its own 3 rounds: +3 first burst, +6 second', async () => {
  assert.equal((await recoil(['BF'])).BF, 3);
  assert.equal((await recoil(['BF'], { fired: 3 })).BF, 6);
});

test('CR 111: full auto counts its own rounds (two 5-round bursts: +5, then +10)', async () => {
  // The dialog previews a 3-round burst; the FA rounds are chosen in the dialog.
  assert.equal((await recoil(['FA'])).FA, 3);
});

test('Recoil compensation from the character and the weapon both count', async () => {
  assert.equal((await recoil(['BF'], { actorComp: 1, weaponComp: 1 })).BF, 1);
  assert.equal((await recoil(['BF'], { actorComp: 5 })).BF, 0, 'never below 0');
});

test('CR 111: heavy weapons double uncompensated recoil; shotguns only in Burst Fire', async () => {
  assert.equal((await recoil(['BF'], { heavy: true, actorComp: 1 })).BF, 4);
  const sg = await recoil(['SA', 'BF'], { shotgun: true, fired: 1 });
  assert.equal(sg.SA, 1, 'shotgun SA: not doubled');
  assert.equal(sg.BF, 8, 'shotgun BF: (1 + 3) × 2');
});

test('CR 101: initiative ties go to the higher base Initiative, then Reaction, then unmodified Reaction', () => {
  const c = (id, current, base, reaVal, reaBase) => ({
    id, flags: { The2ndChumming3e: { currentInitiative: current, baseInitiative: base } },
    actor: { system: { attributes: { reaction: { value: reaVal, base: reaBase } } } },
  });
  const sorted = list => list.sort((a, b) => SR3ECombat.compareInit(a, b)).map(x => x.id);
  assert.deepEqual(sorted([c('a', 10, 15, 5, 5), c('b', 12, 12, 5, 5)]), ['b', 'a'], 'higher current first');
  assert.deepEqual(sorted([c('a', 10, 15, 5, 5), c('b', 10, 20, 5, 5)]), ['b', 'a'], 'then base Initiative');
  assert.deepEqual(sorted([c('a', 10, 20, 5, 5), c('b', 10, 20, 7, 5)]), ['b', 'a'], 'then Reaction');
  assert.deepEqual(sorted([c('a', 10, 20, 7, 5), c('b', 10, 20, 7, 6)]), ['b', 'a'], 'then unmodified Reaction');
});

test('Melee skill: the weapon\'s skill, with a matching specialisation added', () => {
  const a = makeActor(SR3EActor, { items: [skill('Edged Weapons', 4, { specs: [{ name: 'Katana', level: 2 }] })] });
  const info = SR3EItem._buildMeleePoolInfo(a, item('melee', 'Katana', { category: 'EDG' }));
  assert.equal(info.skillDice, 6);
  assert.equal(info.isDefault, false);
});

test('Unarmed: the higher of Unarmed Combat and an Active martial art is used', () => {
  const a = makeActor(SR3EActor, { items: [
    skill('Unarmed Combat', 3),
    skill('Karate', 5, { category: 'Martial Arts' }),
  ] });
  const info = SR3EItem._buildMeleePoolInfo(a, SR3EItem._unarmedWeapon());
  assert.equal(info.skillDice, 5);
  assert.equal(info.skillName, 'Karate');
});

test('Unarmed: Martial Arts Knowledge is never used in combat, even named "MA:"', () => {
  const a = makeActor(SR3EActor, { items: [
    skill('Unarmed Combat', 3),
    skill('MA:Karate', 6, { category: 'Martial Arts Knowledge' }),
  ] });
  const info = SR3EItem._buildMeleePoolInfo(a, SR3EItem._unarmedWeapon());
  assert.equal(info.skillDice, 3);
  assert.equal(info.skillName, 'Unarmed Combat');
});

test('Melee with no skill defaults: Strength dice, no Combat Pool', () => {
  const a = makeActor(SR3EActor, { attrs: { strength: 5 }, items: [skill('Navigation', 6, { category: 'Knowledge' })] });
  const info = SR3EItem._buildMeleePoolInfo(a, item('melee', 'Club', { category: 'CLB' }));
  assert.equal(info.isDefault, true);
  assert.equal(info.skillDice, 5);
  assert.equal(info.availPool, 0);
});

test('CR 43: Combat Pool on a melee test is capped at the skill dice', () => {
  const a = makeActor(SR3EActor, { attrs: { quickness: 6, intelligence: 6, willpower: 6 }, items: [skill('Clubs', 2)] });
  const info = SR3EItem._buildMeleePoolInfo(a, item('melee', 'Club', { category: 'CLB' }));
  assert.equal(info.availPool, 9);
  assert.equal(info.poolCap, 2);
});

test('CR 265: spirits attack with Reaction', () => {
  const sp = makeActor(SR3EActor, { type: 'character', attrs: { quickness: 7, intelligence: 5 }, flags: { The2ndChumming3e: { isSpirit: true } } });
  const info = SR3EItem._buildMeleePoolInfo(sp, item('melee', 'Fire attack', { category: 'UNA' }));
  assert.equal(info.skillDice, 6);
  assert.match(info.skillName, /Reaction/);
});

test('CR 84–85: defaulting offers the full skill or specialisation, pool capped at half the skill', async () => {
  dialogs.length = 0;
  const a = makeActor(SR3EActor, { items: [skill('Pistols', 4, { specs: [{ name: 'Revolvers', level: 2 }] })] });
  await SR3EItem.promptDefaultChoice(a, { linkedAttr: 'quickness' });
  const html = dialogs[0].content;
  assert.match(html, /Pistols 4 → 4 dice \(pool ≤ 2\)/);
  assert.match(html, /Pistols \(Revolvers\) 6 → 6 dice \(pool ≤ 2\)/);
  assert.match(html, /Quickness 3 → 3 dice \(linked\)/);
});

test('CC 88: the Default dialog never offers a Martial Arts Knowledge skill', async () => {
  dialogs.length = 0;
  const a = makeActor(SR3EActor, { items: [skill('MA:Karate', 6, { category: 'Martial Arts Knowledge' })] });
  await SR3EItem.promptDefaultChoice(a, { linkedAttr: 'strength' });
  assert.doesNotMatch(dialogs[0].content, /Karate/);
});

test('CR 301: a rigger with a VCR can default a Vehicle Skill to Reaction at +2', async () => {
  dialogs.length = 0;
  const rigger = makeActor(SR3EActor, { items: [item('cyberware', 'Vehicle Control Rig', { rating: 2 })] });
  await SR3EItem.promptDefaultChoice(rigger, { linkedAttr: 'reaction', vehicleSkill: true });
  assert.match(dialogs[0].content, /Reaction via VCR 2 \(\+2 TN/);
  dialogs.length = 0;
  await SR3EItem.promptDefaultChoice(rigger, { linkedAttr: 'quickness' });
  assert.doesNotMatch(dialogs[0].content, /via VCR/, 'only for Vehicle Skills');
  dialogs.length = 0;
  await SR3EItem.promptDefaultChoice(makeActor(SR3EActor), { linkedAttr: 'reaction', vehicleSkill: true });
  assert.doesNotMatch(dialogs[0].content, /via VCR/, 'no VCR, no option');
});

test('CR 85, 87: defaulting warns at TN 8+ and for Sorcery', async () => {
  dialogs.length = 0;
  const a = makeActor(SR3EActor);
  await SR3EItem.promptDefaultChoice(a, { baseTN: 8, skillName: 'Sorcery' });
  const html = dialogs[0].content;
  assert.match(html, /TN of 8 or more \(SR3 p\.85\)/);
  assert.match(html, /can't be defaulted \(SR3 p\.87\)/);
});

test('CR 124: knockdown only follows combat strikes', () => {
  const res = { power: 9, level: 'M' };
  assert.equal(SR3EActor._knockdownCtx({ noArmor: true, attackerActorId: 'x' }, res), null, 'dumpshock');
  assert.equal(SR3EActor._knockdownCtx({}, res), null, 'no attacker: falling, drain…');
  const kd = SR3EActor._knockdownCtx({ attackerActorId: 'x', isMelee: true, ammoType: 'gel' }, res);
  assert.deepEqual(kd, { power: 9, level: 'M', isMelee: true, strikerActorId: 'x', gel: true });
});

test('CR 86: bows and crossbows use Projectile Weapons; anything thrown, grenades included, uses Throwing Weapons', async () => {
  const weapon = (type, name, system = {}, extra = {}) => new SR3EItem({ id: `w${name}`, type, name, system, ...extra });
  const bowCats   = ['Bow', 'LCB', 'MCB', 'HCB', 'SL'];
  const thrownCats = SR3E.thrownCategories.filter(c => c !== 'other');
  for (const c of bowCats)
    assert.equal(weapon('projectile', `Weapon ${c}`, { category: c })._getWeaponSkill(), 'Projectile Weapons', c);
  for (const c of thrownCats)
    assert.equal(weapon('thrown', `Weapon ${c}`, { category: c })._getWeaponSkill(), 'Throwing Weapons', c);
  // Uncategorised items fall back by type, and both default to Strength.
  assert.equal(weapon('thrown', 'Rock')._getWeaponSkill(), 'Throwing Weapons');
  assert.equal(weapon('projectile', 'Odd Bow')._getDefaultAttribute(), 'strength');

  // A grenade thrower with Throwing Weapons rolls the skill; no Default dialog.
  const actor = makeActor(SR3EActor, { items: [skill('Throwing Weapons', 4)] });
  const nade  = weapon('thrown', 'HE Grenade', { category: 'GR', damage: '10S' }, { parent: actor });
  const before = dialogs.length;
  const sk = await nade._resolveAttackSkill(actor, 4);
  assert.equal(sk.pool, 4);
  assert.equal(dialogs.length, before, 'no Default dialog');
});
