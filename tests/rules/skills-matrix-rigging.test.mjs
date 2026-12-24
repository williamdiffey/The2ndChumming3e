// Skill classification, Matrix and rigging helpers (CR 63, 227; R3 145; CC 88).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSystem, makeActor, skill, item, resetRecords } from '../helpers/foundry.mjs';

const { config, SR3EActor } = await loadSystem();
const { isActiveSkillItem, isMartialArtSkill, skillTypeForCategory } = config;
resetRecords();

test('CC 88: Martial Arts is an Active combat skill; Martial Arts Knowledge is not', () => {
  assert.equal(skillTypeForCategory('Martial Arts'), 'active');
  assert.equal(skillTypeForCategory('Martial Arts Knowledge'), 'knowledge');
  assert.equal(isMartialArtSkill(skill('Karate', 4, { category: 'Martial Arts' })), true);
  assert.equal(isMartialArtSkill(skill('MA:Karate', 4, { category: 'Martial Arts Knowledge' })), false);
});

test('Knowledge and Language skills are never rolled as Active skills, whatever their name', () => {
  assert.equal(isActiveSkillItem(skill('Computer Theory', 5, { category: 'Knowledge' })), false);
  assert.equal(isActiveSkillItem(skill('Japanese', 5, { category: 'Language' })), false);
  assert.equal(isActiveSkillItem(skill('Pistols', 5, { category: 'Combat skills' })), true);
  assert.equal(isActiveSkillItem(skill('Old skill', 5, { category: '', skillType: 'knowledge' })), false);
  assert.equal(isActiveSkillItem(item('melee', 'Pistols')), false, 'not a skill item');
});

test('CR 227: Orthodox dumpshock level by Security Code', () => {
  const lvl = SR3EActor._orthodoxDumpLevel;
  assert.deepEqual(['Blue', 'Green', 'Orange', 'Red', 'Black'].map(lvl), ['L', 'M', 'S', 'D', 'D']);
});

test('R3 145: Signal Monitor degradation. 1–3 boxes +1, 4–6 +2, 7–9 +3, 10 = channel lost', () => {
  assert.deepEqual([0, 1, 3, 4, 6, 7, 9, 10].map(SR3EActor._signalTierMod), [0, 1, 1, 2, 2, 3, 3, 0]);
});

test('CR 63: Control Pool is unmodified Reaction + 2 × VCR rating, only while rigged', () => {
  const vcr = item('cyberware', 'VCR', { rating: 2 });
  const rigger = makeActor(SR3EActor, {
    attrs: { quickness: 6, intelligence: 4, reaction: { reactionBonus: 2 } },
    items: [vcr], system: { activeVCRItemId: vcr.id },
  });
  assert.equal(rigger.system.attributes.reaction.base, 5);
  const veh = mode => ({ system: { driverActorId: rigger.id, controlMode: mode } });
  assert.equal(SR3EActor._controlPoolFor(veh('vcr')), 9, '5 + 2 × 2, wired bonus ignored');
  assert.equal(SR3EActor._controlPoolFor(veh('rcd')), 9);
  assert.equal(SR3EActor._controlPoolFor(veh('')), 0, 'not rigged');
});

test('CR 301: a VCR is recognised by name, including the compendium\'s "Vehicle Ctrl Rig [3]"; its level comes from its rating or name', () => {
  const { isVCRItem, vcrItemRating } = config;
  const cyber = (name, rating = 0) => ({ type: 'cyberware', name, system: { rating } });
  for (const n of ['Vehicle Control Rig 2', 'Vehicle Ctrl Rig [3]', 'VCR (alphaware)']) assert.ok(isVCRItem(cyber(n)), n);
  for (const n of ['Datajack', 'Remote Control Deck [6]', 'Reflex Trig [1]']) assert.ok(!isVCRItem(cyber(n)), n);
  assert.ok(!isVCRItem({ type: 'gear', name: 'Vehicle Control Rig', system: {} }), 'only cyberware');
  assert.equal(vcrItemRating(cyber('Vehicle Ctrl Rig [3]')), 3, 'rating 0: read the name');
  assert.equal(vcrItemRating(cyber('Vehicle Control Rig 2')), 2);
  assert.equal(vcrItemRating(cyber('Vehicle Ctrl Rig [3]', 1)), 1, 'a set rating wins');
  assert.equal(vcrItemRating(cyber('VCR')), 1);
});

test('CR 211: trigger steps add ⌈1D6 ÷ 2⌉ + Blue 4 / Green 3 / Orange 2 / Red 1 to the previous step', () => {
  const { orthoTriggerSteps } = config;
  const always = n => () => n;
  assert.deepEqual(orthoTriggerSteps('Blue', 3, always(1)), [5, 10, 15], 'Blue: 5–7 per step');
  assert.deepEqual(orthoTriggerSteps('Blue', 3, always(6)), [7, 14, 21]);
  assert.deepEqual(orthoTriggerSteps('Red', 3, always(1)), [2, 4, 6], 'Red: 2–4 per step');
  assert.deepEqual(orthoTriggerSteps('Orange', 2, always(3)), [4, 8], '3 ÷ 2 rounds up to 2');
});

test('MTX 116: IC Rating Table — 2D6 by Security Value (SV 7, roll 8 → Rating 7)', () => {
  const { orthoICRating } = config;
  assert.equal(orthoICRating(7, 8), 7, 'the book\'s worked example');
  assert.equal(orthoICRating(3, 2), 4);
  assert.equal(orthoICRating(4, 12), 7);
  assert.equal(orthoICRating(5, 9), 9);
  assert.equal(orthoICRating(10, 12), 12);
  assert.equal(orthoICRating(11, 2), 8);
  assert.equal(orthoICRating(15, 11), 11);
});

test('MTX 113–116: random sheaf — the Alert Table roll adds the steps passed at the alert level; alerts on Orange/Red also roll IC', () => {
  const { orthoGenerateSheaf } = config;
  const always = n => () => n;
  // All 1s: the event roll is 1 + steps passed, so it climbs one column row per step.
  const blue = orthoGenerateSheaf({ code: 'Blue', sv: 3, d6: always(1) }).map(s => s.event);
  assert.equal(blue.length, 8);
  assert.equal(blue[0], 'Probe-4 (shield)', '1 → reactive white; 1 → probe; 2 → rating 4; reactive option 2 → shield');
  assert.match(blue[3], /^Crippler \(Acid\)-4 \(party cluster\) \+ Crippler \(Acid\)-4 \(party cluster\)$/,
    '1 + 3 passed = 4 → proactive white; 2 → crippler (1 → Bod = acid); proactive option 2 → party cluster');
  assert.equal(blue[5], 'Tar Pit-4 (shield)', '1 + 5 = 6 → reactive gray');
  assert.equal(blue[7], 'Passive alert', '1 + 7 = 8 → passive alert; Blue moves on with no IC');
  const orange = orthoGenerateSheaf({ code: 'Orange', sv: 7, d6: always(1) }).map(s => s.event);
  assert.match(orange[7], /^Passive alert; Crippler \(Acid\)-5/, 'Orange rolls IC on the new column at the alert step');
});

test('MTX 50: random paydata — points and file sizes by security code, defenses per file', () => {
  const { orthoPaydata } = config;
  const always = n => () => n;
  const red = orthoPaydata({ code: 'Red', sv: 7, d6: always(1) });
  assert.equal(red.points, 4, 'Red: 2D6 + 2');
  assert.deepEqual(red.files[0], { size: 10, defense: 'Scramble IC-5' }, '2D6 × 5 Mp; a 1 is scramble, rated on the IC Rating Table');
  const blue = orthoPaydata({ code: 'Blue', sv: 3, d6: always(4) });
  assert.equal(blue.points, 3, 'Blue: 1D6 − 1');
  assert.deepEqual(blue.files[0], { size: 160, defense: 'No defense' }, '2D6 × 20 Mp; the book prints no Blue 4, read as no defense');
  const orange = orthoPaydata({ code: 'Orange', sv: 6, d6: always(6) });
  assert.equal(orange.points, 12);
  assert.deepEqual(orange.files[0], { size: 120, defense: 'Ringworm-9' }, 'a 6 is a worm: Worm Table type, 1D6 + 3 rating');
  const green = orthoPaydata({ code: 'Green', sv: 4, d6: always(1) });
  assert.deepEqual(green, { points: 0, files: [] }, 'Green: 2D6 − 2 can be 0');
});

test('MTX 116: Nasty Surprises — worms roll type on the Worm Table and 1D6 + 3 rating', () => {
  const { orthoNastySurprise } = config;
  const seq = arr => { let i = 0; return () => arr[i++]; };
  assert.equal(orthoNastySurprise(seq([4, 5, 1, 1, 2])), 'Crashworm-5 (MTX 92)');
  assert.equal(orthoNastySurprise(seq([3, 4, 6, 3])), 'Scramble IC guarding the Slave subsystem (SR3 p.228)');
  assert.equal(orthoNastySurprise(seq([6, 6])), 'Virtual host (MTX 121)');
});
