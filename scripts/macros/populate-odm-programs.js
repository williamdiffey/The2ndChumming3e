// SR3E — Populate sr3e-odm-programs from local rawdata/ODM-Programs.json
// Orthodox SR3 programs: Name, size multiplier, category, brief description.
// Size (Mp) = Rating² × Multiplier. Run as a world macro (GM only).

const PACK_ID = 'The2ndChumming3e.sr3e-odm-programs';
const IMG     = 'systems/The2ndChumming3e/styles/textures/programs-default.webp';

// ── Program data with categories and descriptions ─────────────────────────────
// category: 'utility' | 'comms' | 'attack' | 'defense'
// mult, desc and src checked against SR3 pp.220–222 and Matrix (MTX) pp.70–75.
// Descriptions are paraphrased; each ends with its book page.

const PROGRAMS = [
  // ── Operational utilities: each lowers the TN of the named System Tests by its rating (SR3 p.220) ──
  { name: 'Analyze',       mult: 3, cat: 'utility', src: 'SR3 p.220', desc: 'Lowers the TN of System Tests that identify IC, programs and other host resources or events. Operations: Analyze Host, IC, Icon, Security, Subsystem; Locate IC.' },
  { name: 'Browse',        mult: 1, cat: 'utility', src: 'SR3 p.220; MTX 75', desc: 'Lowers the TN of Index Tests that look for specific data or system addresses. Operations: Locate Access Node, Locate File, Locate Slave. MTX adds Trace MXP Address.' },
  { name: 'Commlink',      mult: 1, cat: 'utility', src: 'SR3 p.220', desc: 'Lowers the TN of any test that affects the decker\'s communications link. Operations: Make Comcall, Tap Comcall.' },
  { name: 'Deception',     mult: 2, cat: 'utility', src: 'SR3 p.220', desc: 'Lowers the TN of Access Tests unless stated otherwise. Operations: Graceful Logoff, Logon to LTG, RTG or Host, Null Operation.' },
  { name: 'Decrypt',       mult: 1, cat: 'utility', src: 'SR3 p.220', desc: 'Lowers the TN of System Tests made to beat scramble IC. Operations: Decrypt Access, Decrypt File, Decrypt Slave.' },
  { name: 'Read/Write',    mult: 2, cat: 'utility', src: 'SR3 p.220', desc: 'Lowers the TN of System Tests that move, read, edit or create data. Operations: Download Data, Edit File, Upload Data.' },
  { name: 'Scanner',       mult: 3, cat: 'utility', src: 'SR3 p.220; MTX 75', desc: 'Lowers the TN of System Tests that search for deckers. Operation: Locate Decker. MTX adds Locate Frame, Locate Tortoise User and Scan Icon.' },
  { name: 'Spoof',         mult: 3, cat: 'utility', src: 'SR3 p.220', desc: 'Lowers the TN of System Tests that affect slaves. Operations: Control Slave, Edit Slave, Monitor Slave.' },
  { name: 'Camo',          mult: 3, cat: 'utility', src: 'MTX 70', desc: 'Its rating is added to the base number of turns a trace IC or track utility needs for its location cycle. Also lowers the TN of the Redirect Datatrail operation.' },
  { name: 'Crash',         mult: 3, cat: 'utility', src: 'MTX 70', desc: 'Lowers the TN to crash an application or host. Operations: Block System Operation, Crash Application, Crash Host.' },
  { name: 'Defuse',        mult: 2, cat: 'utility', src: 'MTX 70', desc: 'Lowers the TN of System Tests to disarm data bombs. Operation: Disarm Data Bomb.' },
  { name: 'Doorstop',      mult: 2, cat: 'utility', src: 'MTX 70', desc: 'Holds a vanishing SAN open and fools it into reporting that it closed, so no alert goes off. Operation: Freeze Vanishing SAN.' },
  { name: 'Encrypt',       mult: 1, cat: 'utility', src: 'MTX 70', desc: 'Lowers the TN of System Tests to encrypt data. Operations: Encrypt Access, Encrypt File, Encrypt Slave.' },
  { name: 'Evaluate',      mult: 2, cat: 'utility', src: 'MTX 70–71', degradable: true, desc: 'Lowers the TN to find paydata on a host. Operation: Locate Paydata. Degrades: after each run or month of game time its rating drops by 1D6 + 2. Upgrading it uses Data Brokerage; 1 Karma restores 1 point if the GM allows.' },
  { name: 'Mirrors',       mult: 3, cat: 'utility', src: 'MTX 71', desc: 'Lowers the TN of System Tests for the Decoy operation (cloning the user\'s icon).' },
  { name: 'Purge',         mult: 2, cat: 'utility', src: 'MTX 71', desc: 'Lowers the TN of Disinfect operations and of tests to remove worms from programs, files or MPCPs.' },
  { name: 'Redecorate',    mult: 2, cat: 'utility', src: 'MTX 71', desc: 'Lowers the TN of tests to change an icon\'s look. Operation: Alter Icon. To change another icon, attack it in cybercombat; it resists with its Icon Rating vs the utility\'s rating and each net success changes one feature.' },
  { name: 'Sniffer',       mult: 3, cat: 'utility', src: 'MTX 71', desc: 'Watches a subsystem\'s data traffic for set keywords. Lowers the TN of Intercept Data System Tests.' },
  { name: 'Snooper',       mult: 2, cat: 'utility', src: 'MTX 71', desc: 'Spies on a target icon. Lowers the TN of the Analyze Operation System Test.' },
  { name: 'Swerve',        mult: 3, cat: 'utility', src: 'MTX 71', desc: 'Lowers the TN of System Tests for the Abort Host Shutdown operation.' },
  { name: 'Triangulation', mult: 2, cat: 'utility', src: 'MTX 71', desc: 'Works out a wireless device\'s physical location from relay signal data (e.g. a powered cell phone). Lowers the TN of Triangulate System Tests.' },
  { name: 'Validate',      mult: 4, cat: 'utility', src: 'MTX 71', desc: 'Lowers the TN of administrative System Tests. Operations: Dump Log, Invalidate Account, Restrict Icon, Validate Account.' },

  // ── Special utilities (SR3 p.220–221; MTX 71–73) ──
  { name: 'Relocate',      mult: 2, cat: 'utility', src: 'SR3 p.220; MTX 75', desc: 'Used against a track utility in its location cycle: a Success Contest of the decker\'s Computer Test (TN = tracker\'s Sensor − Relocate) against the tracker\'s MPCP Test (TN = Relocate). If the decker wins, the track fails and must hit again. MTX: also lowers the TN against trace IC in its location cycle.' },
  { name: 'Sleaze',        mult: 3, cat: 'utility', src: 'SR3 p.221', desc: 'Adds to the deck\'s Masking for the Detection Factor: (Masking + Sleaze) ÷ 2, round up.' },
  { name: 'Track',         mult: 8, cat: 'utility', src: 'SR3 p.221; MTX 75', desc: 'A trace program used as a combat utility against deckers. After each hit the target makes an Evasion Test (TN = Track rating); if it gets fewer successes than the attack, the location cycle starts and takes 10 ÷ net successes full Combat Turns. Logging off gets harder. MTX: also works on frames, agents, sprites, daemons, SKs and AIs.' },
  { name: 'BattleTac Matrixlink', mult: 5, cat: 'comms', src: 'MTX 71–72', desc: 'Shares status and sensor data across a BattleTac network of up to (rating) users, linked by Make Comcall. Lets a user roll Small Unit Tactics (Matrix Tactics) at TN 2 to give Matrix teammates an Initiative bonus.' },
  { name: 'Cellular Link',        mult: 1, cat: 'comms', src: 'MTX 72', desc: 'Needed for a wireless cellular link through a cellular interface. The interface\'s rating can\'t exceed the utility\'s.' },
  { name: 'Compressor',           mult: 2, cat: 'comms', src: 'MTX 72', desc: 'Halves the size of uploads and downloads, up to (rating × 100) Mp per file. Decompressing takes a Complex Action; active memory must still fit the full size.' },
  { name: 'Guardian',             mult: 2, cat: 'comms', src: 'MTX 72', desc: 'Access control for a cyberterminal: one authentication method per 2 full rating points (passcode or biometric scan). On a failed attempt it can send an alarm, trigger a device or jolt the intruder for (rating)M Stun.' },
  { name: 'Laser Link',           mult: 1, cat: 'comms', src: 'MTX 72', desc: 'Connects through a laser interface to a laser receiver. I/O Speed is capped at rating × 100.' },
  { name: 'Maser Link',           mult: 1, cat: 'comms', src: 'MTX 72', desc: 'Connects through a maser interface to a maser power-grid connection. I/O Speed is capped at rating × 100.' },
  { name: 'Microwave Link',       mult: 1, cat: 'comms', src: 'MTX 73', desc: 'Connects through a microwave interface to a microwave receiver. I/O Speed is capped at rating × 100.' },
  { name: 'Radio Link',           mult: 1, cat: 'comms', src: 'MTX 73', desc: 'Needed for a wireless radio link through a radio interface. The interface\'s rating can\'t exceed the utility\'s.' },
  { name: 'Remote Control',       mult: 3, cat: 'comms', src: 'MTX 73', desc: 'With a rigger protocol emulation module, controls drones or a rigged security system, in captain\'s-chair mode only. No Hacking Pool or Control Pool.' },
  { name: 'Satellite Link',       mult: 2, cat: 'comms', src: 'MTX 73', desc: 'Connects through a satellite interface to an orbital satellite. The interface\'s rating can\'t exceed the utility\'s.' },

  // ── Offensive utilities (SR3 p.221–222; MTX 73–75) ──
  { name: 'Attack-L',     mult: 2, cat: 'attack', src: 'SR3 p.221', desc: 'Damages the Condition Monitor of personas and IC: (rating)L. The Armor utility lowers its Power. No effect on the meatbody or the deck. MTX: also targets frames, agents, sprites, daemons, SKs and AIs.' },
  { name: 'Attack-M',     mult: 3, cat: 'attack', src: 'SR3 p.221', desc: 'Damages the Condition Monitor of personas and IC: (rating)M. The Armor utility lowers its Power. No effect on the meatbody or the deck. MTX: also targets frames, agents, sprites, daemons, SKs and AIs.' },
  { name: 'Attack-S',     mult: 4, cat: 'attack', src: 'SR3 p.221', desc: 'Damages the Condition Monitor of personas and IC: (rating)S. The Armor utility lowers its Power. No effect on the meatbody or the deck. MTX: also targets frames, agents, sprites, daemons, SKs and AIs.' },
  { name: 'Attack-D',     mult: 5, cat: 'attack', src: 'SR3 p.221', desc: 'Damages the Condition Monitor of personas and IC: (rating)D. The Armor utility lowers its Power. No effect on the meatbody or the deck. MTX: also targets frames, agents, sprites, daemons, SKs and AIs.' },
  { name: 'Black Hammer', mult: 20, cat: 'attack', src: 'SR3 p.221; MTX 75', desc: 'Targets the decker, not the deck: works like lethal black IC (SR3 p.230) but without black IC\'s blaster effects, so the deck stays online and traceable. MTX: max programmable rating = ½ Computer (Programming), round up.' },
  { name: 'Killjoy',      mult: 10, cat: 'attack', src: 'SR3 p.221; MTX 75', desc: 'Like Black Hammer, but mimics non-lethal black IC: Stun damage to the meatbody. MTX: max programmable rating = ½ Computer (Programming), round up.' },
  { name: 'Slow',         mult: 4, cat: 'attack', src: 'SR3 p.222; MTX 75', desc: 'Against proactive IC: an Opposed Test of Security Value vs Slow rating. The IC loses 1 action per 2 net successes and hangs when it has none left; it resumes next turn unless suppressed. Reactive IC is immune. MTX: trace IC only during its hunting cycle.' },
  { name: 'Erosion: Blinder',  mult: 3, cat: 'attack', src: 'MTX 73', desc: 'Attacks the Sensor rating, like crippler IC. The target rolls Sensor vs the utility\'s rating; its successes cut the attacker\'s. Every 2 net successes lower Sensor by 1. Armor doesn\'t protect.' },
  { name: 'Erosion: Poison',   mult: 3, cat: 'attack', src: 'MTX 73', desc: 'Attacks the Bod rating, like crippler IC. The target rolls Bod vs the utility\'s rating; its successes cut the attacker\'s. Every 2 net successes lower Bod by 1. Armor doesn\'t protect.' },
  { name: 'Erosion: Restrict', mult: 3, cat: 'attack', src: 'MTX 73', desc: 'Attacks the Evasion rating, like crippler IC. The target rolls Evasion vs the utility\'s rating; its successes cut the attacker\'s. Every 2 net successes lower Evasion by 1. Armor doesn\'t protect.' },
  { name: 'Erosion: Reveal',   mult: 3, cat: 'attack', src: 'MTX 73', desc: 'Attacks the Masking rating, like crippler IC. The target rolls Masking vs the utility\'s rating; its successes cut the attacker\'s. Every 2 net successes lower Masking by 1. Armor doesn\'t protect.' },
  { name: 'Hog',          mult: 3, cat: 'attack', src: 'MTX 73–74', desc: 'Floods a persona\'s active memory. The target makes an MPCP Test (TN = Hog rating, lowered by Hardening); its successes cut the attacker\'s. Every 2 net successes crash one running utility, highest rating first. Armor doesn\'t help.' },
  { name: 'Steamroller',  mult: 3, cat: 'attack', src: 'MTX 74', desc: 'Built to destroy tar baby and tar pit IC: a hit does (rating)D, and it\'s immune to tar effects. Crashing tar IC this way raises the security tally unless it has the stealth option or the IC is suppressed.' },

  // ── Defensive utilities (SR3 p.222; MTX 74–75) ──
  { name: 'Armor',    mult: 3, cat: 'defense', src: 'SR3 p.222; MTX 75', degradable: true, desc: 'Lowers the Power of damage to the icon by its rating. Against black IC it only protects the icon, not the meatbody or deck. Loses 1 rating point each time it fails to absorb a hit; reload with Swap Memory. MTX: +2 against area-option attacks.' },
  { name: 'Cloak',    mult: 3, cat: 'defense', src: 'SR3 p.222', desc: 'Lowers the TN of Evasion Tests in combat maneuvers (SR3 p.224).' },
  { name: 'Lock-On',  mult: 3, cat: 'defense', src: 'SR3 p.222', desc: 'Lowers the TN of opposed Sensor Tests in combat maneuvers (SR3 p.224).' },
  { name: 'Medic',    mult: 4, cat: 'defense', src: 'SR3 p.222', degradable: true, desc: 'Repairs the icon\'s Condition Monitor: roll (rating) dice vs TN 4 Light, 5 Moderate, 6 Serious; each success clears 1 box. Loses 1 rating point per use; reload with Swap Memory.' },
  { name: 'Restore',  mult: 3, cat: 'defense', src: 'MTX 74', desc: 'Repairs damage to persona ratings (e.g. from crippler IC or erosion). Complex Action; Restore Test vs TN = the rating of the program that did the damage (highest if several). 1 point repaired per 2 successes. Can\'t fix permanent chip damage from gray or black IC.' },
  { name: 'Shield',   mult: 4, cat: 'defense', src: 'MTX 74', degradable: true, desc: 'Parries attacks: when hit, roll Shield vs TN = the attacker\'s skill (Computer for a decker, Security Value for IC). Each success cuts the attacker\'s net successes. Works against all offensive utilities and IC. Loses 1 rating point per use; reload with Swap Memory.' },
];

// ── Build Foundry Item data ───────────────────────────────────────────────────
const CATEGORY_LABELS = {
  utility:  'Utility',
  comms:    'Communications',
  attack:   'Attack',
  defense:  'Defense',
};

const ITEMS = PROGRAMS.map((p, i) => ({
  _id:  `sr3eodmprog${String(i).padStart(5, '0')}`,
  name: p.name,
  type: 'program',
  img:  IMG,
  system: {
    category:    p.cat,
    multiplier:  p.mult,
    degradable:  !!p.degradable,
    description: `<p><strong>Category:</strong> ${CATEGORY_LABELS[p.cat]}</p>
<p><strong>Size multiplier:</strong> ${p.mult} — Active Memory = Rating² × ${p.mult} Mp</p>
<p>${p.desc}</p>
<p><em>${p.src}</em></p>`,
  },
}));

// ── Populate ──────────────────────────────────────────────────────────────────
const pack = game.packs.get(PACK_ID);
if (!pack) return ui.notifications.error(`Pack not found: ${PACK_ID}. Did you restart Foundry after adding it to system.json?`);

const existing = await pack.getDocuments();
if (existing.length > 0) {
  let go = false;
  await foundry.applications.api.DialogV2.wait({
    window: { title: 'Repopulate ODM Programs?' },
    content: `<p>${existing.length} existing entries will be deleted and replaced with ${ITEMS.length} from local data.</p>`,
    buttons: [
      { label: 'Repopulate', action: 'yes', default: true, callback: () => { go = true; } },
      { label: 'Cancel', action: 'cancel' },
    ],
  });
  if (!go) return;
  await pack.configure({ locked: false });
  for (const doc of existing) await doc.delete();
}

await pack.configure({ locked: false });
let created = 0;
for (const data of ITEMS) {
  try {
    const tmp = await Item.create(data, { renderSheet: false, keepId: true });
    await pack.importDocument(tmp, { keepId: true });
    await tmp.delete();
    created++;
  } catch (err) {
    console.error(`SR3E | ODM Programs — failed to create "${data.name}":`, err);
  }
}
await pack.configure({ locked: true });
ui.notifications.info(`SR3E: ${created} Orthodox SR3 programs added to ${PACK_ID}.`);
