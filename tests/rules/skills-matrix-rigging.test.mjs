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

test('SR3 p.205: Host Rating Table — Security Value and each subsystem by Intrusion Difficulty', () => {
  const { orthoHostRatings } = config;
  const always = n => () => n;
  // 1D3 = ⌈1D6 ÷ 2⌉: a 1 is 1, a 6 is 3.
  assert.deepEqual(orthoHostRatings({ difficulty: 'Easy', d6: always(1) }),
    { sv: 4, subsystems: { access: 8, control: 8, index: 8, files: 8, slave: 8 } }, 'Easy 1D3+3, 1D3+7');
  assert.deepEqual(orthoHostRatings({ difficulty: 'Average', d6: always(6) }),
    { sv: 9, subsystems: { access: 15, control: 15, index: 15, files: 15, slave: 15 } }, 'Average 1D3+6, 2D3+9');
  assert.deepEqual(orthoHostRatings({ difficulty: 'Hard', d6: always(6) }),
    { sv: 12, subsystems: { access: 18, control: 18, index: 18, files: 18, slave: 18 } }, 'Hard 2D3+6, 1D6+12');
  const seq = [1, 2, 3, 4, 5, 6]; let i = 0;
  const each = orthoHostRatings({ difficulty: 'Hard', d6: () => seq[i++ % 6] });
  assert.equal(new Set(Object.values(each.subsystems)).size > 1, true, 'each subsystem is rolled separately');
});

test('MTX 112: host shutdown — ⌈Security Value ÷ 2⌉ D6 turns, final warning at 1D6 + 2 left', () => {
  const { orthoShutdown } = config;
  assert.deepEqual(orthoShutdown({ sv: 7, d6: () => 3 }), { turns: 12, warning: 5 }, '4D6 at 3 each; 3 + 2');
  assert.deepEqual(orthoShutdown({ sv: 4, d6: () => 6 }), { turns: 12, warning: 8 }, '2D6');
});

test('MTX 76–81: programming — size, plan, TN, upgrade, task period, teams', () => {
  const { orthoProgramSize, orthoProgramPlan, orthoProgrammingTN, orthoUpgradeBase, orthoProgrammingResult, orthoProgrammingTeam } = config;
  assert.equal(orthoProgramSize(8, 4), 256, 'Attack-S with targeting: design rating 8 × 4 = 256 Mp (MTX 79 example)');
  assert.equal(orthoProgramSize(0, 3), 3, 'a rating below 1 counts as 1');
  assert.deepEqual(orthoProgramPlan({ rating: 6, options: 1, mult: 4, size: 256 }), { tn: 5, hours: 28, mp: 25 },
    'TN 4 + 0 (rating 5–9) + 1 option; (6 + 1) × 4 hours; 256 ÷ 10 Mp');
  assert.equal(orthoProgramPlan({ rating: 3 }).tn, 3, 'rating 1–4: −1');
  assert.equal(orthoProgramPlan({ rating: 10 }).tn, 5, 'rating 10+: +1');
  assert.equal(orthoProgrammingTN({ rating: 6, plan: 3, doubleMem: true }), 2, 'example: 6 − 3 − 2 = 1, raised to 2');
  assert.equal(orthoProgrammingTN({ rating: 6 }), 8, 'no plan: +2');
  assert.equal(orthoProgrammingTN({ rating: 8, plan: 0, mainframe: 'Red' }), 2, 'mainframe Red −4 and the extra memory −2');
  assert.equal(orthoProgrammingTN({ rating: 8, plan: 2, doubleMem: true }), 4, 'team example: 8 − 2 − 2');
  assert.equal(orthoUpgradeBase(256, 144), 112, 'upgrade = new base − current base');
  assert.equal(orthoUpgradeBase(256, 256), 64, 'never under 25% of the new base');
  assert.deepEqual(orthoProgrammingResult({ base: 256, successes: 8 }), { ok: true, days: 32, perMember: 32 }, '256 ÷ 8');
  assert.deepEqual(orthoProgrammingResult({ base: 192, successes: 6, members: 4 }), { ok: true, days: 32, perMember: 7 },
    'team example: 32 ÷ (4 + 1), rounded up');
  assert.deepEqual(orthoProgrammingResult({ base: 100, successes: 0, flaw2d6: 7 }), { ok: false, flawDays: 15 }, 'failure: base ÷ 2D6, rounded up');
  assert.deepEqual(orthoProgrammingTeam([5, 2, 8, 7]), { dice: 5, maxMembers: 4, maxRating: 8 }, 'team example: average 5.5 → 5');
});

test('MTX 116: Nasty Surprises — worms roll type on the Worm Table and 1D6 + 3 rating', () => {
  const { orthoNastySurprise } = config;
  const seq = arr => { let i = 0; return () => arr[i++]; };
  assert.equal(orthoNastySurprise(seq([4, 5, 1, 1, 2])), 'Crashworm-5 (MTX 92)');
  assert.equal(orthoNastySurprise(seq([3, 4, 6, 3])), 'Scramble IC guarding the Slave subsystem (SR3 p.228)');
  assert.equal(orthoNastySurprise(seq([6, 6])), 'Virtual host (MTX 121)');
});

test('MTX 89–90: frame and agent design — the book\'s Smiling Bandit agent checks out', () => {
  const { orthoFrameCheck } = config;
  // Computer (Programming) 8 → agent core 8 (×10 = 640 Mp), 16 Persona Points, 48 Frame Points:
  // 4 extra Initiative dice (12) + Pilot 8 (16) + Utility Payload 20; four rating-5 utilities.
  const bandit = orthoFrameCheck({ kind: 'agent', core: 8, designerSkill: 8,
    persona: { bod: 4, evasion: 4, masking: 5, sensor: 3 }, pilot: 8, extraInitDice: 4, payload: 20,
    utilities: [{ rating: 5 }, { rating: 5 }, { rating: 5 }, { rating: 5 }] });
  assert.equal(bandit.size, 640, 'core² × 10');
  assert.equal(bandit.personaPts, 16);
  assert.equal(bandit.framePts, 48);
  assert.equal(bandit.frameUsed, 48);
  assert.equal(bandit.reaction, 8, 'Reaction = core rating');
  assert.equal(bandit.initDice, 5, '+5D6 Initiative');
  assert.equal(bandit.hackPool, 8, 'agents: Hacking Pool = core rating');
  assert.equal(bandit.loadTN, 5, 'loading: TN = average rating');
  assert.equal(bandit.loadDays, 50, 'base time 5 × 5 × 2 days');
  assert.deepEqual(bandit.warnings, []);
});

test('MTX 88–90: frame design limits warn — core caps, persona and Frame Points, Pilot, dice, payload', () => {
  const { orthoFrameCheck } = config;
  const dumb = orthoFrameCheck({ kind: 'dumb', core: 6, designerSkill: 3, persona: { bod: 6 }, pilot: 0, payload: 12 });
  assert.equal(dumb.size, 108, 'dumb: core² × 3');
  assert.equal(dumb.framePts, 12, 'dumb: core × 2 Frame Points');
  assert.equal(dumb.reaction, null, 'dumb frames use the controller\'s Reaction');
  assert.equal(dumb.hackPool, 0);
  assert.deepEqual(dumb.warnings, [], 'core 6 is within Programming 3 × 2');
  const smart = orthoFrameCheck({ kind: 'smart', core: 5, designerSkill: 3, persona: { bod: 6 }, pilot: 0,
    extraInitDice: 4, payload: 10, utilities: [{ rating: 6 }, { rating: 5 }] });
  const w = smart.warnings.join(' | ');
  assert.match(w, /over the 4 a Computer \(Programming\) 3 allows/, 'smart: ⌊3 × 1.5⌋ = 4');
  assert.match(w, /Persona attributes total 6: only 5/);
  assert.match(w, /Bod 6 is over the core rating 5/);
  assert.match(w, /Frame Points spent 22: only 20/, 'smart: core × 4; dice 3 each + payload');
  assert.match(w, /Pilot rating of at least 1/);
  assert.match(w, /5D6 Initiative is over the 4D6/);
  assert.match(w, /Utilities total rating 11: Utility Payload is 10/);
  assert.match(w, /No utility may be rated higher than the core rating 5/);
});

test('MTX 91: IC constructs — payload core × 2, Hacking Pool by security code, core capped by Security Value', () => {
  const { orthoConstructCheck } = config;
  const ok = orthoConstructCheck({ core: 6, sv: 6, code: 'Orange', programs: [{ name: 'Probe', rating: 4 }, { name: 'Blaster', rating: 8 }] });
  assert.equal(ok.payload, 12);
  assert.equal(ok.used, 12);
  assert.equal(ok.hackPool, 2, 'Orange: 2');
  assert.equal(ok.size, 108, 'core² × 3');
  assert.deepEqual(ok.warnings, []);
  assert.equal(orthoConstructCheck({ code: 'Blue' }).hackPool, 0);
  assert.equal(orthoConstructCheck({ code: 'Red' }).hackPool, 3);
  const bad = orthoConstructCheck({ core: 8, sv: 6, code: 'Green', programs: [{ name: 'Killer', rating: 10 }, { name: 'IC Construct', rating: 8 }] });
  const w = bad.warnings.join(' | ');
  assert.match(w, /Core rating 8 is over the host's Security Value 6/);
  assert.match(w, /IC programs total rating 18: IC Payload is 16/);
  assert.match(w, /not other constructs/);
});

test('MTX 92–94: worms — size multipliers; deathworms add rating ÷ 2 (round down) to persona TNs', () => {
  const { ORTHO_WORMS, orthoDeathwormMod } = config;
  assert.equal(ORTHO_WORMS.Dataworm.mult, 3);
  for (const t of ['Crashworm', 'Deathworm', 'Spawnworm', 'Ringworm', 'Tapeworm']) assert.equal(ORTHO_WORMS[t].mult, 2, t);
  assert.equal(orthoDeathwormMod([{ type: 'Deathworm', rating: 5 }]), 2);
  assert.equal(orthoDeathwormMod([{ type: 'Deathworm', rating: 5 }, { type: 'Deathworm', rating: 4 }, { type: 'Crashworm', rating: 6 }]), 4);
  assert.equal(orthoDeathwormMod([]), 0);
});

test('MTX 137, 144–145: the living persona comes from the Mental attributes; echoes stop at their limits', () => {
  const { orthoLivingPersona } = config;
  // INT 6, WIL 5, CHA 4: MPCP ⌈15/3⌉ = 5, Bod = WIL 5, Evasion = INT 6, Masking ⌈9/2⌉ = 5,
  // Sensor = INT 6, Reaction = INT 6, Hardening ⌈5/2⌉ = 3, I/O 600 Mp, 4D6 Initiative.
  const lp = orthoLivingPersona({ int: 6, wil: 5, cha: 4 });
  assert.deepEqual([lp.mpcp, lp.bod, lp.evasion, lp.masking, lp.sensor, lp.reaction, lp.hardening, lp.ioSpeed, lp.initDice],
    [5, 5, 6, 5, 6, 6, 3, 600, 4]);
  // Overclock: 5D6. Improved Hardening can't pass Willpower; Improved Persona can't pass MPCP × 1.5.
  const up = orthoLivingPersona({ int: 6, wil: 5, cha: 4, echoes: { overclock: true, hardening: 4, evasion: 3, io: 9 } });
  assert.equal(up.initDice, 5);
  assert.equal(up.hardening, 5);          // 3 + 4 = 7, capped at WIL 5
  assert.equal(up.evasion, 7);            // 6 + 3 = 9, capped at ⌊5 × 1.5⌋ = 7
  assert.equal(up.ioSpeed, 1200);         // 600 + 900, capped at INT × 200
  assert.equal(up.warnings.length, 3);
  // Improved MPCP raises the cap for the persona attributes.
  assert.equal(orthoLivingPersona({ int: 6, wil: 5, cha: 4, echoes: { mpcp: 1, evasion: 3 } }).evasion, 9);
});

test('MTX 143, 146: submersion costs grade × 2 + 10 Karma; the Fading Test is grade + 1 dice vs 5 + years past 21', () => {
  const { orthoSubmersionCost, orthoFadingTest } = config;
  assert.equal(orthoSubmersionCost(3), 16);
  assert.deepEqual(orthoFadingTest(2, 24), { dice: 3, tn: 8 });
  assert.deepEqual(orthoFadingTest(0, 21), { dice: 1, tn: 5 });
});

test('MTX 136–139: otaku channels are Active skills; an otaku is hot, DF +1 (Ghosting +1), INT Reaction and 4D6', () => {
  assert.equal(skillTypeForCategory('Otaku channels'), 'active');
  const otaku = makeActor(SR3EActor, {
    attrs: { intelligence: 6, willpower: 5, charisma: 4 },
    items: [skill('Index', 5, { category: 'Otaku channels' }), skill('Access', 3, { category: 'Otaku channels' })],
    system: { orthodoxDeck: { mccp: 5, masking: 5 } },
    flags: { The2ndChumming3e: { orthoOtaku: { on: true, path: 'technoshaman', grade: 1, echoes: { ghosting: true } },
                                 orthoInterface: { asist: 'cold' } } },
  });
  assert.equal(otaku.orthoChannel('index'), 5);
  assert.equal(otaku.orthoChannel('slave'), 0);
  assert.equal(otaku.orthoInterface().asist, 'hot');              // a living persona counts as hot ASIST
  assert.equal(otaku.system.derived.orthodoxHackingPool, 3);     // ⌊(6 + 5) ÷ 3⌋, not zeroed by the cold flag
  assert.equal(otaku.orthoDetectionFactor(), 3 + 1 + 1);         // ⌈5/2⌉ + otaku + Ghosting
  const mi = otaku.orthoMatrixInit();
  assert.deepEqual([mi.reaction, mi.dice], [6, 4]);
});

test('MTX 137: a cyberadept\'s complex forms count 1 higher; ordinary programs don\'t', () => {
  const cf  = item('program', 'Attack-M', { rating: 5 }, { flags: { The2ndChumming3e: { complexForm: true } } });
  const prg = item('program', 'Armor', { rating: 4 });
  const adept = makeActor(SR3EActor, { items: [cf, prg], flags: { The2ndChumming3e: { orthoOtaku: { on: true, path: 'cyberadept' } } } });
  const shaman = makeActor(SR3EActor, { items: [cf, prg], flags: { The2ndChumming3e: { orthoOtaku: { on: true, path: 'technoshaman' } } } });
  assert.equal(adept.orthoProgRating(cf), 6);
  assert.equal(adept.orthoProgRating(prg), 4);
  assert.equal(shaman.orthoProgRating(cf), 5);
});

test('MTX 141–142, 145: sprites and daemons — persona points cover channels, no channel above the otaku\'s', () => {
  const { orthoFrameCheck } = config;
  // Sprite core 4: 12 Persona Points, 16 Frame Points, size 4² × 5 = 80, at most 4D6.
  const s = orthoFrameCheck({ kind: 'sprite', core: 4, persona: { bod: 2, evasion: 3, masking: 3, sensor: 2 },
    channels: { index: 3 }, pilot: 3, extraInitDice: 1, payload: 7, otakuChannels: { index: 2 } });
  assert.deepEqual([s.personaPts, s.personaUsed, s.framePts, s.frameUsed, s.size, s.initDice, s.hackPool], [12, 13, 16, 16, 80, 2, 0]);
  assert.ok(s.warnings.some(w => /Persona attributes and channels total 13/.test(w)));
  assert.ok(s.warnings.some(w => /Index channel 3 is over the otaku's own 2/.test(w)));
  // Daemon core 5: 25 Persona Points, 30 Frame Points, size 5² × 10, Hacking Pool = core, 5D6 max.
  const d = orthoFrameCheck({ kind: 'daemon', core: 5, extraInitDice: 5 });
  assert.deepEqual([d.personaPts, d.framePts, d.size, d.hackPool], [25, 30, 250, 5]);
  assert.ok(d.warnings.some(w => /6D6 Initiative is over the 5D6 a daemon/.test(w)));
});

test('MTX 130–131: Search Test target numbers, base times and success splits', () => {
  const { matrixSearchTN, matrixSearchHours, matrixSearchSplits, matrixSearchMax, MATRIX_SEARCH_TYPES } = config;
  assert.deepEqual([MATRIX_SEARCH_TYPES.simple.tn, MATRIX_SEARCH_TYPES.standard.tn, MATRIX_SEARCH_TYPES.detailed.tn], [4, 5, 8]);
  assert.equal(matrixSearchTN({ type: 'standard', area: 'general' }).tn, 5, 'plain standard search');
  // Detailed, specific DMV (+1), knowledge 6+ (−2), low profile (+2), browse 6+ (−1), agent (−3) with core 6+ (−1).
  assert.equal(matrixSearchTN({ type: 'detailed', area: 'specific', dbMod: 1, knowledge: '6+', lowProfile: true,
    browse6: true, assist: 'agent', assistCore6: true }).tn, 4);
  // General: contact −2, Etiquette (Matrix) 5+ −1, three grids +2, two other searches +2, cold ASIST +1.
  assert.equal(matrixSearchTN({ type: 'standard', area: 'general', contact: true, etiquette5: true, grids: 3,
    extraSearches: 2, coldAsist: true }).tn, 7);
  assert.equal(matrixSearchTN({ type: 'standard', area: 'specific', contact: true, grids: 4 }).tn, 5,
    'general-search modifiers do not apply to a specific database');
  assert.equal(matrixSearchTN({ type: 'standard', assist: 'dumb', assistCore6: true }).tn, 4, 'core 6+ only for smart frames and agents');
  assert.equal(matrixSearchTN({ type: 'simple', knowledge: '6+', init4d6: true, assist: 'agent' }).tn, 2, 'never below 2');
  assert.equal(matrixSearchTN({ type: 'simple', computer: 'tortoise' }).tn, 6, 'tortoise +2');
  assert.equal(matrixSearchHours('standard', [3, 4]), 7);
  assert.equal(matrixSearchHours('detailed', [3]), 36, '1D6 ÷ 2 days: 3 → 1.5 days');
  assert.equal(matrixSearchHours('simple', [4], 'terminal'), 8, 'cyberterminal with Response Increase ≤ 1: ×2');
  assert.equal(matrixSearchHours('simple', [4], 'tortoise'), 12, 'tortoise: ×3');
  const s = matrixSearchSplits(3, 12);
  assert.deepEqual(s.map(x => [x.info, x.hours]), [[3, 12], [2, 12], [1, 6]], 'extra successes divide the time');
  assert.match(s[1].result, /basic data/);
  assert.deepEqual(matrixSearchSplits(0, 5), []);
  assert.equal(matrixSearchMax(5), 3, 'half Intelligence, rounded up');
});
