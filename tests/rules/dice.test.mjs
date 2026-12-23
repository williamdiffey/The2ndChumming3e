// Rule of Six (CR 38): every 6 explodes, a die keeps rolling while its running total is below
// the TN and the newest face is a 6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSystem, makeActor, withDice, resetRecords } from '../helpers/foundry.mjs';

const { SR3EActor } = await loadSystem();
resetRecords();
const actor = makeActor(SR3EActor);
const hits  = dice => dice.filter(d => d.success).length;

test('CR 38: dice at or above the TN are successes; a 6 that already meets the TN does not explode', () => {
  const dice = withDice([4, 3, 6, 1], () => actor._rollWave(4, 4, true));
  assert.equal(hits(dice), 2);
  assert.ok(dice.every(d => d.done), 'nothing left to explode');
});

test('CR 38: a 6 below the TN explodes and its rolls are added', () => {
  let dice = withDice([6, 2], () => actor._rollWave(2, 8, true));
  assert.equal(dice[0].needsExplosion, true);
  assert.equal(dice[1].done, true);
  dice = withDice([2], () => actor._rollWave(2, 8, false, dice, [0]));
  assert.equal(dice[0].total, 8);
  assert.equal(dice[0].success, true, '6 + 2 = 8 meets TN 8');
});

test('CR 38: an exploded die that misses on a non-6 is a final failure', () => {
  let dice = withDice([6], () => actor._rollWave(1, 8, true));
  dice = withDice([1], () => actor._rollWave(1, 8, false, dice, [0]));
  assert.equal(dice[0].total, 7);
  assert.equal(dice[0].success, false);
  assert.equal(dice[0].done, true);
});

test('CR 38: a die keeps exploding on 6s until it reaches the TN (TN 13 = 6 + 6 + 1)', () => {
  let dice = withDice([6], () => actor._rollWave(1, 13, true));
  dice = withDice([6], () => actor._rollWave(1, 13, false, dice, [0]));
  assert.equal(dice[0].needsExplosion, true, '12 is still below 13');
  dice = withDice([1], () => actor._rollWave(1, 13, false, dice, [0]));
  assert.equal(dice[0].total, 13);
  assert.equal(dice[0].success, true);
});

test('CR 38: once an exploding die reaches the TN it stops, even on another 6', () => {
  let dice = withDice([6], () => actor._rollWave(1, 7, true));
  dice = withDice([6], () => actor._rollWave(1, 7, false, dice, [0]));
  assert.equal(dice[0].total, 12);
  assert.equal(dice[0].done, true);
  assert.equal(dice[0].needsExplosion, false);
});

test('Rolling all explosions at once finishes every die (20,000 random rolls, TN 2–15)', () => {
  for (let i = 0; i < 20000; i++) {
    const tn = 2 + (i % 14);
    const dice = actor._rollResolved(6, tn);
    assert.ok(dice.every(d => d.done), `unfinished die at TN ${tn}`);
    for (const d of dice) {
      assert.equal(d.success, d.total >= tn);
      // Only 6s are ever rolled again.
      assert.ok(d.faces.slice(0, -1).every(f => f === 6), `re-rolled a non-6: ${d.faces}`);
    }
  }
});
