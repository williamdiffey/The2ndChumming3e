// Builds scripts/macros/populate-core-characters.js: the "Core Rules Characters" compendium.
//
//   node tools/build-core-characters.mjs
//
// The core rulebook's sample characters, transcribed from `rules pdfs/text/` (book pages; core
// rules book page = PDF page − 2):
//   • the 16 archetypes (CR 65–80): attributes, skills, cyberware, spells / adept powers, starting
//     nuyen. The book lists no gear for them (the player buys it with the nuyen).
//   • the 6 sample contacts (CR 257–259), with Karma Pool / Professional Rating.
//   • the 3 dragons (CR 268), as characters flagged `critter` (the npc type has no equipped armour,
//     Reaction bonus or extra Initiative dice).
// Only stats are reproduced: no flavour text. Skills, cyberware, spells and powers are matched to
// the system's compendiums by the shared helpers in tools/lib/chargen.mjs (stand-ins are noted).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  ROOT, PACKS, SKILL_ALIAS, SPELL_ALIAS, byName, oddities, parseSkills, implants, parseSpells, parseAdept,
} from './lib/chargen.mjs';

const OUT = path.join(ROOT, 'scripts/macros/populate-core-characters.js');

// Names the core rulebook spells differently from the config / compendiums.
Object.assign(SKILL_ALIAS, {
  'submachine gun': 'Submachine Guns', 'computers': 'Computer', 'computers b/r': 'Computer B/R',
  'negotiations': 'Negotiation', 'negotiate': 'Negotiation',
  'cyber implant weaponry': 'Cyber Implant Combat', 'cyber implant combat': 'Cyber Implant Combat',
});
Object.assign(SPELL_ALIAS, { 'mana bolt': 'Manabolt', 'increase reaction': 'Increased Reaction' });

// ── The archetypes (CR 65–80). Attribute rows are B Q S C I W E M R; [base, boosted]. ─────────
// `init` is the book's Reaction + Initiative dice outside a vehicle (a rigger's printed boosted
// Reaction is rigged-only and comes from the VCR at roll time). Skills use "Name rating (Spec n)".
const ARCHETYPES = [
  { name: 'Adept', page: 65, meta: 'human', nuyen: 20000,
    attrs: { B: 5, Q: 6, S: [6, 7], C: 3, I: 6, W: 4, E: 6, M: 6, R: [6, 8] }, init: [8, 2],
    active: 'Athletics 6, Clubs 5 (Rattan Sticks 7), Etiquette 3, Stealth 6, Throwing Weapons 6, Unarmed Combat 6',
    language: 'Chinese 4, Chinese Read/Write 2, English 5, English Read/Write 2, Filipino 4, Filipino Read/Write 2',
    knowledge: 'Legendary Martial Artists 3, Magic Background 4, Medicine 4, Meditation 4, Philosophy 4, Professional Bodyguarding 4, Sculpture 3',
    adept: 'Improved Strength 1, Improved Unarmed Combat 1, Increased Reflexes 1, Killing Hands (M), Pain Resistance 3',
    notes: ['Unarmed Combat prints as 6 (7): the extra die is the Improved Unarmed Combat power.'] },
  { name: 'Combat Decker', page: 66, meta: 'ork', nuyen: 1000000,
    attrs: { B: 6, Q: 4, S: [5, 7], C: 2, I: 5, W: 5, E: 1.54, M: 0, R: [4, 6] }, init: [6, 2],
    active: 'Bike 4, Computer 6, Computer B/R 4, Cyber Implant Combat 4 (Spur 6), Electronics B/R 4, Etiquette 1 (Matrix 3), Pistols 5, Stealth 4, Unarmed Combat 4',
    language: 'English 3 (Decker Lingo 5), English Read/Write 2, Japanese 3, Japanese Read/Write 1',
    knowledge: 'Data Havens 5, Jackpoint Locations 4, Matrix Gangs 4, Seattle Corporate Hosts 4, Seedy Ork Bars 4, 20th Century Comic Books 4',
    cyberware: '2 Datajacks (Alphaware), Headware Memory (Alphaware) [200 MP], Headware Radio (Alphaware, Rating 5), Obvious Cyberlimb [with built-in Smartgun Link, Strength Enhancement (Rating 2) and Retractable Spur], Wired Reflexes (Alphaware, Rating 1) [with Reflex Trigger]',
    weapons: [['sr3e-melee', 'sr3emelee0000155']] },
  { name: 'Combat Mage', page: 67, meta: 'troll', nuyen: 20000,
    attrs: { B: [6, 7], Q: 5, S: 6, C: 4, I: 4, W: 6, E: 6, M: 6, R: 4 }, init: [4, 1],
    active: 'Conjuring 6, Etiquette 2 (Street 4), Intimidation 4, Edged Weapons 4 (Sword 6), Sorcery 5 (Spellcasting 7), Submachine Gun 3',
    language: 'Chinese 1 (Triad 3), English 3 (Cityspeak 5), English Read/Write 1',
    knowledge: 'Gang Identification 4, Magic Background 4, Paranormal Animals 1 (Urban 3), Redmond Barrens 4, Seattle Ork Underground 4, Triad Politics 2',
    spells: 'Heal 4, Increase Reaction 3, Lightning Bolt 4, Manaball (E) 5, Mana Bolt 4, Powerball (E) 5, Stunbolt 4',
    notes: ['A hermetic mage. (E) marks an exclusive spell.'] },
  { name: 'Covert Ops Specialist', page: 68, meta: 'elf', nuyen: 400000,
    attrs: { B: 3, Q: 5, S: 3, C: 6, I: 4, W: 3, E: 3.22, M: 0, R: 4 }, init: [4, 2],
    active: 'Athletics 6, Clubs 3 (Stun Baton 5), Computers 4, Electronics 3 (Maglock Systems 5), Etiquette 5 (Corporate 7), Negotiations 5 (Fast Talking 7), Pistols 4, Stealth 6, Unarmed Combat 3 (Kick Attacks 5)',
    language: 'English 4, English Read/Write 2, Japanese 4, Japanese Read/Write 2',
    knowledge: 'Corporate Finances 4, Corporate Politics 4, Elven Wines 1, Japanese Culture 4, Modern Jazz 1, Psychology 4',
    cyberware: 'Boosted Reflexes (Rating 1), Cyberears (Alphaware) [with Dampener, Hearing Amplification, Recorder], Cybereyes (Alphaware) [with Camera, Flare Compensation, Low-light, Retinal Duplication (Rating 3) and Thermographic Vision], Datajack (Alphaware), Headware Memory (Alphaware) [150 MP], Headware Radio (Alphaware, Rating 6), Smartgun Link (Alphaware)' },
  { name: 'Drone Rigger', page: 69, meta: 'dwarf', nuyen: 400000,
    attrs: { B: 5, Q: 5, S: 5, C: 3, I: 5, W: 5, E: 1.43, M: 0, R: 5 }, init: [5, 1],
    active: 'Car 5, Car B/R 3, Computer 3, Electronics 5, Electronics B/R 4, Etiquette 3, Gunnery 6, Pistols 4, Rotor Aircraft 5, Rotor Aircraft B/R 3, Vector Thrust Aircraft 5, Vector Thrust Aircraft B/R 3',
    language: 'English 6, English Read/Write 3',
    knowledge: 'Computer Background 4, Mafia Finances 4, Opera 3, Pirate Trid Broadcasters 5, Safehouse Locations 4, Seattle Junkyards 5',
    cyberware: 'Cybereyes (Alphaware) [with Image Link, Thermographic Vision, and Flare Compensation], Commlink 5, 2 Datajacks (Alphaware), Headware Memory (Alphaware) [100 MP], Headware Radio (Alphaware, Rating 5), Knowsoft Link (Alphaware), Smartlink (Alphaware), Vehicle Control Rig (Alphaware, Rating 2)',
    notes: ['Reaction prints as 5 (9): 9 while rigging, from the VCR (applied when you roll rigged Initiative).'] },
  { name: 'Face', page: 70, meta: 'elf', nuyen: 1000000,
    attrs: { B: 3, Q: 6, S: 3, C: 8, I: 6, W: 4, E: 4.26, M: 0, R: 6 }, init: [6, 1],
    active: 'Car 2, Etiquette 6, Interrogation 6, Negotiation 6, Pistols 2 (Fichetti Security 4), Stealth 4, Unarmed Combat 2 (Carromeleg 4)',
    language: 'English 5, English Read/Write 2, Sperethiel 4, Sperethiel Read/Write 2',
    knowledge: 'Elven Society 4, Esoteric Trivia 4, Literature 3, Megacorporate Politics 5, Modern Art 4, Seattle High Society 5, Underworld Politics 5',
    cyberware: 'Datajack (Alphaware), Display Link (Alphaware Retinal Mod), Ear Recorder (Alphaware), Headware Memory (Alphaware) [150 MP], Knowsoft Link (Alphaware), Retinal Clock (Alphaware Retinal Mod), Retinal Duplication (Rating 5), Select Sound Filter (Rating 5), Voice Modulator with Playback and Secondary Pattern (Rating 6)' },
  { name: 'Investigator', page: 71, meta: 'ork', nuyen: 90000,
    attrs: { B: 5, Q: 5, S: 5, C: 5, I: 5, W: 5, E: 6, M: 0, R: 5 }, init: [5, 1],
    active: 'Athletics 3, Biotech 3, Car 3, Computer 5, Electronics 4, Etiquette 5, Interrogation 5, Intimidation 4, Negotiation 5, Pistols 4, Stealth 5, Unarmed Combat 4',
    language: 'English 4 (Cityspeak 6), English Read/Write 2, Spanish 3, Spanish Read/Write 1',
    knowledge: 'Chemistry 2 (Pharmaceuticals 4), Forensics 4, Gang Identification 4, Magic Background 2, Medicine 4, Police Procedures 4, Underworld Politics 4' },
  { name: 'Mercenary', page: 72, meta: 'troll', nuyen: 400000,
    attrs: { B: [10, 13], Q: [5, 7], S: [9, 11], C: 2, I: 4, W: 4, E: 1.02, M: 0, R: [4, 5] }, init: [5, 2],
    active: 'Assault Rifles 5, Etiquette 1 (Mercenary 3), Heavy Weapons 6, Launch Weapons 4, Pistols 4, Stealth 2 (Sneaking 4), Unarmed Combat 6',
    language: 'English 5, English Read/Write 2',
    knowledge: 'Desert Wars 4, Electronics Background 4, Mercenary Groups 4, Mercenary Hot Spots 4, Weightlifting 4',
    cyberware: 'Boosted Reflexes (Alphaware, Rating 2), Electronic Vision Magnification (Retinal Mod, Rating 3), Flare Compensation (Alphaware Retinal Mod), Muscle Replacement (Alphaware, Rating 2), Smartlink (Alphaware), Titanium Bone Lacing (Alphaware)' },
  { name: 'Sprawl Ganger', page: 73, meta: 'troll', nuyen: 20000,
    attrs: { B: [11, 13], Q: 5, S: 10, C: 2, I: 3, W: 3, E: 5.25, M: 0, R: 4 }, init: [4, 1],
    active: 'Athletics 4, Bike 3, Clubs 6, Cyber Implant Combat 3 (Handblade 5), Etiquette 1 (Street 3), Intimidation 3 (Physical 5), Pistols 4, Unarmed Combat 6, Whips 4 (Heavy Chains 6)',
    language: 'English 3 (Cityspeak 5), English Read/Write 1',
    knowledge: 'BTL Dealers 3, Cheap Synthahol Guzzling 3, Gang Identification 3, Gang Turf 3, Prostitution Rings 3',
    cyberware: 'Dermal Plating (Rating 1), Retractable Handblade',
    weapons: [['sr3e-melee', 'sr3emelee0000129', { name: 'Retractable Handblade', system: { category: 'CYB', skill: 'Cyber Implant Combat' } }]] },
  { name: 'Street Mage', page: 74, meta: 'elf', nuyen: 400000,
    attrs: { B: 2, Q: 4, S: 1, C: 6, I: 5, W: 6, E: 6, M: 6, R: 4 }, init: [4, 1],
    active: 'Aura Reading 5, Conjuring 6, Etiquette 4, Pistols 3, Sorcery 6, Stealth 3',
    language: 'English 4, English Read/Write 2, Sperethiel 3, Sperethiel Read/Write 1',
    knowledge: 'Magic Background 5, Magical Groups 3, Magical Threats 4, Named Spirits 5, Parapsychology 5, Tir Tairngire Politics 3',
    spells: 'Armor 5, Detect Enemies 4, Influence 5, Heal 5, Levitate 5, Mana Bolt 6, Physical Mask 4',
    notes: ['A hermetic mage.'] },
  { name: 'Street Samurai', page: 75, meta: 'human', nuyen: 1000000,
    attrs: { B: [4, 6], Q: 6, S: [5, 7], C: 3, I: 6, W: 3, E: 0.01, M: 0, R: [6, 11] }, init: [11, 3],
    active: 'Athletics 4, Cyber Implant Weaponry 4 (Spurs 6), Edged Weapons 3, Etiquette 2 (Street 4), Leadership 3, Pistols 6, Stealth 4, Submachine Guns 6',
    language: 'English 5, English Read/Write 2, Japanese 4, Japanese Read/Write 2',
    knowledge: 'Bushido Philosophy 5, Gang Identification 4, Japanese Society 3, Megacorporate Security 4, Security Procedures 4, Shadowrunner Haunts 4, Small Unit Tactics 6',
    cyberware: 'Cybereyes (Alphaware) [with Flare Compensation, Display Link, Low-light, Protective Covers, and Thermographic Vision], Dampener (Alphaware), Datajack (Alphaware), Dermal Plating (Alphaware, Rating 1), Hearing Amplification (Alphaware), Two Obvious Cyberarms [with built-in Smartlink, two Retractable Spurs, and Strength Enhancement (Rating 3)], Reaction Enhancer (1), Wired Reflexes (Alphaware, Rating 2)',
    weapons: [['sr3e-melee', 'sr3emelee0000155', { name: 'Spurs (two)' }]],
    notes: ['The book lists Small Unit Tactics as a Knowledge skill here; the Cannon Companion makes it Active (CC 104–105).'] },
  { name: 'Street Shaman', page: 76, meta: 'ork', nuyen: 5000,
    attrs: { B: 5, Q: 5, S: 4, C: 5, I: 5, W: 6, E: 6, M: 6, R: 5 }, init: [5, 1],
    active: 'Conjuring 6, Electronics B/R 4, Etiquette 4 (Street 6), Pistols 3, Sorcery 6, Stealth 6, Unarmed Combat 2 (Bite 4)',
    language: 'English 5 (Cityspeak 7), English Read/Write 2',
    knowledge: 'Ecology 3 (Sewers 5), Magic Background 5, Mechanical Traps 4, Scrounging 5, Seattle Ork Underground 3, Toxic Hazards 4',
    spells: 'Analyze Device (F) 4, Chaotic World 5, Detect Life 4, Improved Invisibility 5, Magic Fingers 4, Silence 4',
    notes: ['A shaman: the book doesn\'t name the totem. (F) marks a fetish-limited spell.'] },
  { name: 'Tech-Wiz', page: 77, meta: 'dwarf', nuyen: 400000,
    attrs: { B: 4, Q: 5, S: 5, C: 3, I: 6, W: 5, E: 4.72, M: 0, R: 5 }, init: [5, 1],
    active: 'Bike B/R 4, Biotech 3, Car B/R 4, Computer 6, Computer B/R 6, Demolitions 4, Electronics 5, Electronics B/R 6, Etiquette 2 (Matrix 4), Heavy Weapons B/R 3, Pistols 3, Stealth 3',
    language: 'English 6, English Read/Write 3, Japanese 3, Japanese Read/Write 1',
    knowledge: 'Conspiracy Theories 4, Cybertechnology 5, Engineering 4, Matrix Topography 4, Megacorporate Research 4, Metallurgy 4, Physics 5',
    cyberware: 'Chipjack (Alphaware), Datajack (Alphaware), Headware Memory (Alphaware) [300 MP], Image Link (Alphaware Retinal Mod)' },
  { name: 'Tribal Shaman', page: 78, meta: 'dwarf', nuyen: 5000,
    attrs: { B: 4, Q: 4, S: 4, C: 5, I: 4, W: 7, E: 6, M: 6, R: 4 }, init: [4, 1],
    active: 'Athletics 3, Aura Reading 4, Biotech 2 (First Aid 4), Conjuring 6, Etiquette 2 (Tribal 4), Negotiation 3 (Con 5), Projectile Weapons 3 (Bow 5), Sorcery 6, Stealth 4, Unarmed Combat 3',
    language: 'English 5, English Read/Write 2',
    knowledge: 'Anthropology 4, Cooking 4, Magic Background 4, Tribal Politics 4, Zoology 3 (Wilderness 5)',
    spells: 'Confusion 5, Heal (F) 5, Ignite 4, Influence 4, Lightning Bolt 4, Physical Barrier 4',
    notes: ['A shaman: the book doesn\'t name the totem. (F) marks a fetish-limited spell.'] },
  { name: 'Vehicle Rigger', page: 79, meta: 'dwarf', nuyen: 1000000,
    attrs: { B: 4, Q: 5, S: 5, C: 3, I: 6, W: 5, E: 0.44, M: 0, R: 5 }, init: [5, 1],
    active: 'Car 5, Car B/R 3, Electronics B/R 4, Etiquette 3, Hovercraft 3, Gunnery 5, Rotor Aircraft 5, Rotor Aircraft B/R 5, Shotguns 3 (Enfield 5), Vector Thrust Aircraft 3',
    language: 'English 4 (Cityspeak 6), English Read/Write 2, Sioux 4, Sioux Read/Write 2',
    knowledge: 'Engineering 4, Gang Identification 4 (Go-gangs 6), Hardcore Punk Bands 3, Military Winged Aircraft 3, NAN Border Patrol Tactics 4, Smuggler Havens 5, Smuggler Routes 5',
    cyberware: 'Datajack (Alphaware), Smartlink (Alphaware), Vehicle Control Rig (Rating 3)',
    notes: ['Reaction prints as 5 (11): 11 while rigging, from the VCR (applied when you roll rigged Initiative).'] },
  { name: 'Weapons Specialist', page: 80, meta: 'human', nuyen: 90000,
    attrs: { B: 4, Q: 6, S: 5, C: 3, I: 6, W: 3, E: 4.15, M: 0, R: [6, 7] }, init: [7, 2],
    active: 'Biotech 1 (First Aid 3), Edged Weapons 5, Etiquette 3, Gunnery 6, Heavy Weapons 5, Heavy Weapons B/R 3, Pistols 6, Pistols B/R 4, Projectile Weapons 4, Submachine Guns 6, Stealth 1 (Sneaking 3), Throwing Weapons 4',
    language: 'English 5, English Read/Write 2, German 4, German Read/Write 2',
    knowledge: 'Arms Dealers 4, Body Armor Fabrication 3, Demolitions Background 4, Gambling Card Games 4, Gunsmithing 5, Miltech Manufacturers 3, Physics 2 (Ballistics 4), SWAT Team Tactics 4',
    cyberware: 'Boosted Reflexes (Rating 2), Cybereyes [with Display Link, Flare Compensation, Low Light, Electronic Vision Magnification (Rating 3)], Smartlink (Alphaware)' },
];

// ── The sample contacts (CR 257–259). Rows are B Q S I W C E (M) R, plus Karma Pool / PR. ──────
const CONTACTS = [
  { name: 'Bartender', page: 257, meta: 'human', karma: 1, pr: 2,
    attrs: { B: 4, Q: 3, S: 4, I: 2, W: 2, C: 3, E: 6, M: 0, R: 2 }, init: [2, 1],
    active: 'Etiquette 3 (Street 5), Intimidation 3, Shotguns 3, Unarmed Combat 3',
    knowledge: 'Alcohol 5, Street Rumors 5' },
  { name: 'Fixer', page: 257, meta: 'human', karma: 2, pr: 3,
    attrs: { B: 2, Q: 3, S: 2, I: 5, W: 5, C: 3, E: 4.6, M: 0, R: 4 }, init: [4, 1],
    active: 'Computer 3, Electronics 3, Etiquette 4 (Street 6), Pistols 3, Negotiation 7',
    knowledge: 'Corporate Rumors 4, Fences 4, Gear Value 6, Shadowrunner Teams 4',
    cyberware: 'Cybereyes, Datajack, 300 Mp of Memory' },
  { name: 'Mechanic', page: 257, meta: 'human', karma: 1, pr: 2,
    attrs: { B: 2, Q: 3, S: 3, I: 6, W: 4, C: 2, E: 6, M: 0, R: 4 }, init: [4, 1],
    active: 'Aircraft B/R 6, Computer 3, Electronics 4, Electronics B/R 5, Ground Vehicles B/R 8',
    knowledge: 'Chop Shops 4, Computer Background 4' },
  { name: 'Mr. Johnson', page: 258, meta: 'human', karma: 2, pr: 3,
    attrs: { B: 2, Q: 2, S: 2, I: 6, W: 5, C: 4, E: 5.3, M: 0, R: 4 }, init: [4, 1],
    active: 'Computer 5, Etiquette 4 (Corporate 8), Negotiate 6',
    knowledge: 'Corporate Finances 4, Corporate Politics 6, History 4, Psychology 8',
    cyberware: 'Datajack, 150 Mp of Memory' },
  { name: 'Talismonger', page: 259, meta: 'human', karma: 2, pr: 2,
    attrs: { B: 2, Q: 2, S: 2, I: 5, W: 4, C: 4, E: 6, M: 6, R: 3 }, init: [3, 1],
    active: 'Conjuring 4, Etiquette 3 (Magical 6, Street 4), Negotiate 6, Sorcery 4',
    knowledge: 'Magical Background 8, Magical Goods Value 6, Metalworking 4, Woodworking 4' },
  { name: 'Technician', page: 259, meta: 'human', karma: 1, pr: 2,
    attrs: { B: 2, Q: 3, S: 3, I: 6, W: 4, C: 2, E: 5.3, M: 0, R: 4 }, init: [4, 1],
    active: 'Computers B/R 6, Electronics 6, Electronics B/R 9, Etiquette 2 (Corporate 3, Matrix 4, Street 3)',
    knowledge: 'Computer Background 6, Physics 3',
    cyberware: 'Datajack, 150 Mp of Memory' },
];

// ── The dragons (CR 268): B is Body/armour, Q carries a movement multiplier, E is 2D6. ─────────
const DRAGON_POWERS = 'Astral Armor, Enhanced Senses (Wide-Band Hearing, Low-Light Vision, Thermographic Vision), Hardened Armor';
const DRAGONS = [
  { name: 'Eastern Dragon', page: 268, body: 14, armour: 8, Q: 8, move: 3, S: 35, C: 9, I: 8, W: 8, R: 8, attack: '14D', reach: 2 },
  { name: 'Feathered Serpent', page: 268, body: 12, armour: 8, Q: 6, move: 4, S: 30, C: 8, I: 8, W: 8, R: 9, attack: '12D', reach: 2 },
  { name: 'Western Dragon', page: 268, body: 15, armour: 8, Q: 7, move: 3, S: 40, C: 8, I: 8, W: 8, R: 7, attack: '14D', reach: 3 },
];

// ── Build ─────────────────────────────────────────────────────────────────────────────────────
const KEY = { B: 'body', Q: 'quickness', S: 'strength', C: 'charisma', I: 'intelligence', W: 'willpower' };
const pair = v => (Array.isArray(v) ? { base: v[0], eff: v[1] } : { base: v, eff: null });
const actors = [], report = [];
let seq = 0;

function person(p, folder, type = 'character') {
  oddities.length = 0;
  const notes = [...(p.notes ?? [])];
  const a = Object.fromEntries(Object.entries(p.attrs).map(([k, v]) => [k, pair(v)]));
  const val = k => (a[k] ? (a[k].eff ?? a[k].base) : 0);
  const boosted = ['B', 'Q', 'S', 'C', 'I', 'W', 'R'].filter(k => a[k]?.eff != null).map(k => `${k} ${a[k].base} (${a[k].eff})`);
  if (boosted.length) notes.unshift(`Augmented attributes, shown at their boosted value: ${boosted.join(', ')}.`);
  const [initBase, initDice] = p.init;
  const naturalR = Math.max(1, Math.floor((val('Q') + val('I')) / 2));
  const items = [
    ...parseSkills(p.active ?? '', 'active').map(d => ({ data: d })),
    ...parseSkills(p.language ?? '', 'language').map(d => ({ data: d })),
    // Languages are listed separately, so "Japanese Culture" stays a knowledge skill.
    ...parseSkills(p.knowledge ?? '', 'knowledge', { detectLanguage: false }).map(d => ({ data: d })),
  ];
  const essence = a.E.base;
  if (p.cyberware) items.push(...implants(p.cyberware, 'cyberware', Math.max(0, 6 - essence), ''));
  if (p.spells) {
    const sp = parseSpells(p.spells);
    for (const x of sp) if (x.missing) notes.push(`${x.missing}: not in the Spells compendium; fill in its details before casting.`);
    items.push(...sp.map(({ missing, ...x }) => x));
  }
  if (p.adept) items.push(...parseAdept(p.adept));
  for (const [pack, id, overrides] of p.weapons ?? []) items.push({ ref: { pack, id }, overrides: overrides ?? {} });
  if (oddities.length) notes.push(`Printed oddities: ${oddities.join('; ')}.`);
  const magic = val('M');
  const head = folder === 'contacts'
    ? `Shadowrun, Third Edition, p.${p.page} (sample contact). Karma Pool ${p.karma}, Professional Rating ${p.pr}.`
    : `Shadowrun, Third Edition, p.${p.page} (archetype). Starting resources ${p.nuyen.toLocaleString('en-US')}¥: the book lists no gear, so buy it with these.`;
  actors.push({
    _id: `sr3ecorechar${String(++seq).padStart(4, '0')}`, name: p.name, type, folder, head, notes,
    system: {
      metatype: p.meta, karmaPool: p.karma ?? 0, nuyen: p.nuyen ?? 0,
      attributes: {
        ...Object.fromEntries(Object.entries(KEY).map(([k, n]) => [n, { base: val(k) }])),
        essence: { base: 6, value: essence }, magic: { base: magic, value: magic },
        reaction: { reactionBonus: initBase - naturalR, diceBonus: initDice - 1, override: false },
      },
    },
    items,
  });
  report.push({ name: p.name, page: p.page, init: `${initBase}+${initDice}D6`, essence, items: items.length,
    unmatched: items.filter(i => i.data && ['cyberware', 'spell'].includes(i.data.type)).map(i => i.data.name), notes });
}

ARCHETYPES.forEach(p => person(p, 'archetypes'));
CONTACTS.forEach(p => person(p, 'contacts'));
for (const d of DRAGONS) {
  const naturalR = Math.floor((d.Q + d.I) / 2);
  actors.push({
    _id: `sr3ecorechar${String(++seq).padStart(4, '0')}`, name: d.name, type: 'character', folder: 'dragons',
    head: `Shadowrun, Third Edition, p.${d.page} (dragon).`,
    notes: [
      `Powers: ${DRAGON_POWERS}. Observed in individuals: Animal Control (Reptiles), Influence, Magical Skills, Innate Spell (Flamethrower), Noxious Breath, Venom.`,
      `Dual-natured. Essence is 2D6: roll it when the dragon appears (set to 7, the average).`,
      `Armor ${d.armour} (ballistic and impact) is Hardened Armor. Movement: Quickness × ${d.move}.`,
      `Attacks with its Reaction (SR3 p.265): ${d.attack}, Reach +${d.reach}.`,
      `A great dragon adds +10 Body / armor 12, +3 Quickness, +10 Strength, +5 Charisma, Intelligence and Willpower, Essence 12, +3 Reaction and +1D6 Initiative, and attacks for 16D, Reach +4 (SR3 p.269). Great dragons are also powerful magicians.`,
    ],
    flags: { critter: true },
    system: {
      metatype: 'dragon', astralMode: 'dual',
      attributes: {
        body: { base: d.body }, quickness: { base: d.Q }, strength: { base: d.S }, charisma: { base: d.C },
        intelligence: { base: d.I }, willpower: { base: d.W },
        essence: { base: 7, value: 7 }, magic: { base: 0, value: 0 },
        reaction: { reactionBonus: d.R - naturalR, diceBonus: 1, override: false },
      },
    },
    items: [
      { data: { name: `${d.name} bite and claws`, type: 'melee', system: { damage: d.attack, reach: d.reach, category: 'UNA' } } },
      { data: { name: 'Scales (Hardened Armor)', type: 'armor', system: { ballistic: d.armour, impact: d.armour } } },
    ],
  });
  report.push({ name: d.name, page: d.page, init: `${d.R}+2D6`, items: 2 });
}

// ── Write the macro ───────────────────────────────────────────────────────────────────────────
const macro = `// ════════════════════════════════════════════════════════════════════════════
//  SR3E — Core Rules Characters Compendium Populator
//  GENERATED by tools/build-core-characters.mjs from Shadowrun, Third Edition: the archetypes
//  (pp.65–80), sample contacts (pp.257–259) and dragons (p.268). Edit the generator, not this file.
//  Only stats are reproduced (no flavour text).
//
//  Paste into a Foundry macro (Type: Script) and run once as the GM. Cyberware, spells, adept
//  powers and cyber-weapons are copied from the system's own compendiums.
// ════════════════════════════════════════════════════════════════════════════

const PACK_ID = 'The2ndChumming3e.sr3e-core-characters';
const FOLDERS = { archetypes: ['sr3ecorefolder01', 'Archetypes'], contacts: ['sr3ecorefolder02', 'Sample Contacts'], dragons: ['sr3ecorefolder03', 'Dragons'] };
const ACTORS = ${JSON.stringify(actors, null, 1)};

const strip = o => { for (const k of ['_id', 'folder', 'sort', 'ownership', '_stats']) delete o[k]; return o; };
async function itemData(entry) {
  if (entry.data) return foundry.utils.deepClone(entry.data);
  const doc = await game.packs.get(\`The2ndChumming3e.\${entry.ref.pack}\`)?.getDocument(entry.ref.id);
  return doc ? foundry.utils.mergeObject(strip(doc.toObject()), entry.overrides ?? {}) : null;
}

const pack = game.packs.get(PACK_ID);
if (!pack) {
  ui.notifications.error(\`SR3E: Compendium pack "\${PACK_ID}" not found. Fully restart Foundry first.\`);
} else {
  let go = true;
  if (pack.index.size > 0) {
    go = false;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'Core Rules Characters — Rebuild' },
      content: \`<p>The compendium has <strong>\${pack.index.size}</strong> entries. Delete them all and rebuild it?</p>\`,
      buttons: [
        { label: 'Delete & Rebuild', action: 'clear', default: true, callback: () => { go = true; } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
  }
  if (go) {
    await pack.configure({ locked: false });
    const old = await pack.getDocuments();
    if (old.length) await Actor.deleteDocuments(old.map(d => d.id), { pack: PACK_ID });
    for (const f of pack.folders.contents) await f.delete();
    for (const [id, name] of Object.values(FOLDERS)) await Folder.create({ _id: id, name, type: 'Actor' }, { pack: PACK_ID, keepId: true });

    let made = 0, failed = 0;
    for (const c of ACTORS) {
      try {
        const sys = foundry.utils.deepClone(c.system);
        for (const k of ['body', 'quickness', 'strength', 'intelligence', 'willpower', 'charisma']) sys.attributes[k].value = sys.attributes[k].base;
        sys.notes = [c.head, ...c.notes].map(n => \`<p>\${n}</p>\`).join('');
        const tmp = await Actor.create({ _id: c._id, name: c.name, type: c.type, folder: FOLDERS[c.folder][0], system: sys,
          flags: c.flags ? { The2ndChumming3e: c.flags } : {} }, { renderSheet: false, keepId: true });
        const items = (await Promise.all(c.items.map(itemData))).filter(Boolean);
        const created = await tmp.createEmbeddedDocuments('Item', items);
        const armour = created.filter(i => i.type === 'armor').sort((a, b) => (b.system.ballistic ?? 0) - (a.system.ballistic ?? 0))[0];
        const melee = created.find(i => i.type === 'melee');
        const vcr = created.find(i => i.type === 'cyberware' && /\\bvcr\\b|vehicle\\s*c(?:on)?tr(?:o)?l\\s*rig/i.test(i.name));
        await tmp.update({ 'system.equippedArmor': armour?.id ?? '', 'system.equippedMelee': melee?.id ?? '', 'system.activeVCRItemId': vcr?.id ?? '' });
        // Compendium copies carry no isTemplate flag, so imports stay out of target lists until marked live.
        await tmp.unsetFlag('The2ndChumming3e', 'isTemplate');
        await pack.importDocument(tmp, { keepId: true });
        await tmp.delete();
        made++;
      } catch (err) { failed++; console.error(\`SR3E | "\${c.name}" failed:\`, err); }
    }
    await pack.configure({ locked: true });
    ui.notifications[failed ? 'warn' : 'info'](\`SR3E: \${made} core rules characters built\${failed ? \` — \${failed} failed (see console)\` : ''}.\`);
  }
}
`;
fs.writeFileSync(OUT, macro);
fs.writeFileSync(path.join(os.tmpdir(), 'core-characters-report.json'), JSON.stringify(report, null, 1));
console.log(`Wrote ${path.relative(ROOT, OUT)}: ${actors.length} characters.`);
console.log(`Report: ${path.join(os.tmpdir(), 'core-characters-report.json')}`);
void PACKS; void byName;
