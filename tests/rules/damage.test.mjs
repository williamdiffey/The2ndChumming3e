// Damage codes and staging (CR 110–113, 122–123).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSystem, makeActor, resetRecords } from '../helpers/foundry.mjs';

const { SR3EItem, SR3EActor } = await loadSystem();
resetRecords();

test('Damage codes: "9M", "6M Stun" and Strength-based melee codes', () => {
  assert.deepEqual(SR3EItem.parseDamageCode('9M'), { power: 9, level: 'M', isStun: false });
  assert.deepEqual(SR3EItem.parseDamageCode('6M Stun'), { power: 6, level: 'M', isStun: true });
  const str5 = makeActor(SR3EActor, { attrs: { strength: 5 } });
  assert.deepEqual(SR3EItem.parseDamageCode('(STR+2)M', str5), { power: 7, level: 'M', isStun: false });
  assert.deepEqual(SR3EItem.parseDamageCode('STR-1S', str5), { power: 4, level: 'S', isStun: false });
  assert.deepEqual(SR3EItem.parseDamageCode('(STR)M Stun', str5), { power: 5, level: 'M', isStun: true });
  assert.equal(SR3EItem.parseDamageCode('(STR+2)M'), null, 'no actor → STR cannot be resolved');
  assert.equal(SR3EItem.parseDamageCode(''), null);
});

const base = { power: 9, level: 'M', isStun: false };

test('CR 112: every 2 net successes raise the Damage Level one step', () => {
  assert.equal(SR3EItem.stageDamage(base, 1).level, 'M', '1 success does nothing');
  assert.equal(SR3EItem.stageDamage(base, 2).level, 'S');
  assert.equal(SR3EItem.stageDamage(base, 4).level, 'D');
  assert.equal(SR3EItem.stageDamage(base, 5).level, 'D');
});

test('CR 123: past Deadly, every further 2 successes add 1 Power (9M + 8 net = 11D)', () => {
  const r = SR3EItem.stageDamage(base, 8);      // M→S→D uses 4, then +2 Power
  assert.equal(r.level, 'D');
  assert.equal(r.power, 11);
});

test('CR 110: net successes are signed. Net 0 is base damage, negative stages down, below Light = none', () => {
  assert.deepEqual(SR3EItem.netStage(base, 0), { ...base, staged: 0 });
  assert.equal(SR3EItem.netStage(base, -1).level, 'M', '1 is not enough to stage down');
  assert.equal(SR3EItem.netStage(base, -2).level, 'L');
  assert.equal(SR3EItem.netStage(base, -4), null, 'Moderate down 2 levels = no damage');
  assert.equal(SR3EItem.netStage({ ...base, level: 'S' }, -3).level, 'M', '3 = one full pair');
  assert.equal(SR3EItem.netStage(base, 3).level, 'S');
});

test('Stun stays Stun through staging', () => {
  assert.equal(SR3EItem.stageDamage({ ...base, isStun: true }, 4).isStun, true);
  assert.equal(SR3EItem.netStage({ ...base, isStun: true }, -2).isStun, true);
});
