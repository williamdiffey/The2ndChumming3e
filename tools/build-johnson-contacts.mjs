// Builds scripts/macros/populate-mr-johnsons-contacts.js from the book itself.
//
//   node tools/build-johnson-contacts.mjs
//
// Reads the stat blocks of Mr. Johnson's Little Black Book (pp.38–67) from the extracted text in
// `rules pdfs/text/raw/` (git-ignored; made with `pdftotext -raw`), and the system's own item and
// vehicle compendiums, then writes the populate macro with every contact's attributes, skills,
// cyberware, spells and gear. Only stats are taken from the book: no flavour text, Interaction or
// Hooks (that's the book's IP).
//
// Gear the book only names ("Browning Max-Power", "stun baton") is matched to the system's
// compendium entry so it can be rolled; where the exact item isn't in a compendium a close
// equivalent is used (see the ALIAS tables) and the contact's notes say so. Anything that isn't
// a weapon, armour or vehicle stays a plain gear item.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BOOK = path.join(ROOT, 'rules pdfs/text/raw/ShadowrunMrJohnsonsLittleBlackBook.txt');
const OUT  = path.join(ROOT, 'scripts/macros/populate-mr-johnsons-contacts.js');
const { ClassicLevel } = await import(path.join(ROOT, 'node_modules/classic-level/index.js'));
const { SR3E, skillTypeForCategory } = await import(path.join(ROOT, 'scripts/config.js'));

// ── The 62 contacts, in book order (the book's headings are section titles in capitals) ──────
const NAMES = [
  'Corporate Security Guard', 'Rent-a-Cop', 'Parasecurity Expert', 'Supply Sergeant', 'Mercenary',
  'Security Rigger', 'Sleazy Tabloid Reporter', 'Earnest Muckraker', 'Trid Pirate', 'Club Owner',
  'Club Hopper', 'Simsense Star', 'Ork Nation Organizer', 'Upright Humanis Member',
  'Terra First! Activist', 'Terrorist', 'Cult Member', 'Freedom Fighter', 'Corporate Headhunter',
  'Mr. Fix-It', 'Mixed-up Middle Manager', 'Corp Bodyguard', 'Corp Decker', 'Corp Scientist', 'Pimp',
  'Tamanous Member', 'Reluctant Ganger', 'Joygirl', 'Squatter', 'Street Vendor', 'Ghoul',
  'Yakuza Elder', 'Ambitious Mafia Lieutenant', 'Triad Member', 'Family Member', 'Bookie',
  'Shark Lawyer', 'High Stakes Negotiator', 'Troll Street Dealer', 'Talent Scout', 'ID Manufacturer',
  'Gunsmith', 'Fence', 'Lorekeeper', 'Antiquities and Oddities Dealer', 'Artificer/Enchanter',
  'Talislegger', 'Wiz Kid Ganger', 'Hermetic Academic', 'Highway Patrol', 'SWAT Team Member',
  'Police Chief', 'Metroplex Guardsman', 'Forensics Expert', 'Prison Guard', 'DocWagon Paramedic',
  'Elite Black Clinic Cybersurgeon', 'Paramed Shaman', 'Firefighter', 'Dock Worker', 'Taxi Driver',
  'City Services Worker',
];

// ── Close-enough matches: book name (normalised) → compendium name ───────────────────────────
const WEAPON_ALIAS = {
  'ares predator 2': 'Ares Predator II', 'predator 2': 'Ares Predator II', 'ares predator ii': 'Ares Predator II',
  'ares viper': 'Ares Viper Slivergun', 'ares viper silvergun': 'Ares Viper Slivergun',
  'hk g12a3z': 'Heckler & Koch G12A3z', 'hk227 s': 'Heckler & Koch HK227-S', 'hk 227s': 'Heckler & Koch HK227-S',
  'hk227s': 'Heckler & Koch HK227-S', 'hk 227 s': 'Heckler & Koch HK227-S',
  'ingram smartgun': 'Ingram Smartgun Mod. 20t', 'colt america l36': 'Colt American L36',
  'taser': 'Defiance Super Shock', 'serrated knife': 'Knife', 'knife': 'Knife',
  'ceremonial katana': 'Katana', 'fireaxe': 'Axe', 'fire axe': 'Axe',
  'enfield as 7': 'Enfield AS7', 'morrisey elan': 'Morrissey Elan', 'ceska v2120': 'Ceska vz/120',
  'narcoject pistol': 'Stundart Pistol',
};
const VEHICLE_ALIAS = {
  'armored toyota elite': 'Toyota Elite', 'toyota elite': 'Toyota Elite',
  'banged up suzuki aurora': 'Suzuki Aurora', 'suzuki aurora': 'Suzuki Aurora',
  'chrysler nissan sentra xi': 'Ford Americar',
  'eurocar westwind': 'Eurocar Westwind 2000',
  'gmc bulldog step van security model': 'GMC Bulldog Step-Van(Security)',
  'gmc bulldog step van': 'GMC Bulldog Step-Van',
  'jeep': 'Gaz-Willys Nomad',
  'land rover model 2046 van configuration': 'Land Rover Model 2046(Van)',
  'land rover model 2046 van': 'Land Rover Model 2046(Van)',
  'land rover model 2046': 'Land Rover Model 2046(Van)',
  'lone star honda 3220 turbo': 'Lone Star Honda-GM 3220 Turbo',
  'tricked out honda gm 3220 turbo': 'Honda-GM 3220 Turbo', 'honda gm 3220 turbo': 'Honda-GM 3220 Turbo',
  'nissan jackrabbit': 'Chrysler-Nissan Jackrabbit(E)',
  'renault fiat eurovan': 'Renault-Fiat Eurovan(Camper)',
  'saab dynamit': 'Saab Dynamit 778 TI',
  'mitsubishi nightsky': 'Mitsubishi Nightsky', 'dodge scoot': 'Dodge Scoot',
  'ford americar': 'Ford Americar', 'gaz willys nomad': 'Gaz-Willys Nomad',
  'gmc bulldog step van sec model': 'GMC Bulldog Step-Van(Security)',
  'buick park avenue': 'Toyota Elite', 'taxi cab': 'Mitsubishi Citycab',
};
const SPELL_ALIAS = { 'hot potato': 'Hot Potatoe', 'increase reflexes': 'Incr. Reflexes +2INI DIE',
  'clean air': 'Clean(Element)->', 'clean water': 'Clean(Element)->' };
// Active skill names the book shortens.
const SKILL_ALIAS = {
  'smg': 'Submachine Guns', 'throwing': 'Throwing Weapons', 'polearms/staffs': 'Pole Arms',
  'assault rifle b/r': 'Assault Rifles B/R', 'assault rifle': 'Assault Rifles',
  'pistol': 'Pistols', 'shotgun': 'Shotguns',
};

const GRADE = { alphaware: 0.8, betaware: 0.6, deltaware: 0.5 };
const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9/]+/g, ' ').replace(/\s+/g, ' ').trim();
const title = s => s.replace(/^\s*[a-z]/, c => c.toUpperCase());

// ── Read the compendiums (from a copy, in case Foundry has them open) ────────────────────────
async function readPack(name) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sr3e-pack-'));
  fs.cpSync(path.join(ROOT, 'packs', name), tmp, { recursive: true });
  fs.rmSync(path.join(tmp, 'LOCK'), { force: true });
  const db = new ClassicLevel(tmp, { valueEncoding: 'json' });
  const docs = [];
  for await (const [k, v] of db.iterator()) if (/^!(items|actors)!/.test(k)) docs.push(v);
  await db.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  return docs;
}
const PACKS = {};
for (const p of ['sr3e-firearms', 'sr3e-melee', 'sr3e-projectiles', 'sr3e-armor', 'sr3e-cyberware',
  'sr3e-bioware', 'sr3e-spells', 'sr3e-adept-powers', 'sr3e-vehicles', 'sr3e-drones']) PACKS[p] = await readPack(p);
const byName = (packs, name) => {
  for (const p of packs) { const d = PACKS[p].find(x => x.name === name); if (d) return { pack: p, doc: d }; }
  return null;
};
const byNorm = (packs, n) => {
  for (const p of packs) { const d = PACKS[p].find(x => norm(x.name) === n); if (d) return { pack: p, doc: d }; }
  return null;
};

// ── Read the book ─────────────────────────────────────────────────────────────────────────
const lines = [];
fs.readFileSync(BOOK, 'utf8').split('\f').forEach((pg, i) => {
  for (const l of pg.split('\n')) if (!l.includes('order #')) lines.push({ pdf: i + 1, text: l.trimEnd() });
});
const starts = lines.map((l, i) => (l.text.startsWith('Metatype:') ? i : -1)).filter(i => i >= 0);
if (starts.length !== NAMES.length) throw new Error(`Found ${starts.length} stat blocks, expected ${NAMES.length}`);

/** Split a list on commas that aren't inside () or []. */
function splitList(s) {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if ('([' .includes(ch)) depth++;
    if (')]'.includes(ch)) depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(x => x.trim().replace(/[.;]$/, '')).filter(Boolean);
}

const FIELD = /(Metatype|(?<!Astral |Rigged )INIT|Dice Pools|Active Skills|Knowledge Skills|Skills|Cyberware(?:\s*[[(][^\])]*[\])])?|Bioware(?:\s*[[(][^\])]*[\])])?|Metamagic(?:\s*\[[^\]]*\])?|Spells|Adept Powers|Gear)\s*:/g;

function parseBlock(s) {
  // Attribute header and values are the two lines after "Metatype:".
  const hdr = lines[s + 1].text.trim().split(/\s+/);
  const raw = lines[s + 2].text.trim().split(/\s+/);
  const vals = [];
  for (const t of raw) {
    const m = t.match(/^\((\d+(?:\.\d+)?)\)$/);
    if (m && vals.length) vals[vals.length - 1].eff = Number(m[1]);
    else vals.push({ base: Number.parseFloat(t), eff: null, raw: t });
  }
  if (vals.length !== hdr.length) throw new Error(`Attribute row mismatch at PDF p.${lines[s].pdf}: ${hdr} / ${raw}`);
  const attrs = Object.fromEntries(hdr.map((h, i) => [h, vals[i]]));
  // The rest of the block, up to the Hooks, as one line with end-of-line hyphens rejoined.
  let text = lines[s].text;
  for (let j = s + 3; j < lines.length && j < s + 80; j++) {
    // Page footers ("39 Mr. Johnson’s Little Black Book") can be glued to the next line's text.
    const t = lines[j].text.replace(/\d*\s*Mr\. Johnson’s Little Black Book\s*\d*/, '').trim();
    if (/^(Hooks?|Interactions?)\s*:/.test(t) || /^•/.test(t)) break;
    if (/^\d+$/.test(t) || !t) continue;
    // A word split over two lines: drop the hyphen when the line goes on in lower case.
    if (text.endsWith('-') && /^[a-z]/.test(t)) text = text.slice(0, -1) + t;
    else text += (text.endsWith('-') ? '' : ' ') + t;
  }
  text = text.replace(/(\w)- ([a-z])/g, '$1$2').replace(/\s+/g, ' ');
  const fields = {};
  const marks = [...text.matchAll(FIELD)];
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
    const key = m[1].replace(/\s*[[(].*$/, '').trim();
    fields[key] = { label: m[1], value: text.slice(m.index + m[0].length, end).trim() };
  });
  return { attrs, fields, pdf: lines[s].pdf };
}

// ── Skills ────────────────────────────────────────────────────────────────────────────────
const LANGUAGE = /language|^(english|french|german|spanish|japanese|chinese|cantonese|mandarin|korean|russian|italian|latin|greek|arabic|sperethiel|orzet|or zet|sioux|salish|cree|dakota|lakota|hindi|portuguese|aztlaner|navajo)\b/i;
function skillConf(name, tier) {
  const n = norm(name), bare = n.replace(/\s*b\/r$/, '');
  for (const [cat, list] of Object.entries(SR3E.skills)) {
    const type = skillTypeForCategory(cat);
    if ((tier === 'active') !== (type === 'active')) continue;
    if (tier !== 'active' && type === 'language' && tier !== 'language') continue;
    const hit = list.find(s => norm(s.name) === n) ?? (n.endsWith(' b/r') && cat === 'Build/Repair skills' ? list.find(s => norm(s.name).replace(/\s*b\/r$/, '') === bare) : null);
    if (hit) return { category: cat, linkedAttribute: hit.linkedAttribute, name: hit.name };
  }
  return null;
}
function guessActive(name) {
  const n = norm(name);
  if (/b\/r$/.test(n)) return { category: 'Build/Repair skills', linkedAttribute: 'intelligence' };
  if (/bike|car|truck|boat|aircraft|hover|rotor|winged|vehicle/.test(n)) return { category: 'Vehicle skills', linkedAttribute: 'reaction' };
  if (/sorcery|conjur|aura|enchant|talismon|herbal|centering|divining|ritual/.test(n)) return { category: 'Magical skills', linkedAttribute: 'willpower' };
  if (/gun|pistol|rifle|weapon|blade|club|staff|unarmed|throw|bow|launch|whip|arms/.test(n)) return { category: 'Combat skills', linkedAttribute: 'quickness' };
  if (/athlet|stealth|swim|climb|dive|parachut|surviv|navigat|tracking|escape/.test(n)) return { category: 'Physical skills', linkedAttribute: /surviv/.test(n) ? 'willpower' : /navigat|track/.test(n) ? 'intelligence' : 'quickness' };
  if (/etiquette|negotiat|leader|intimid|interrog|instruct|con\b|seduc|perform/.test(n)) return { category: 'Social skills', linkedAttribute: 'charisma' };
  return { category: 'Technical skills', linkedAttribute: 'intelligence' };
}

const oddities = [];   // per contact, things the book prints that don't fit the system
function parseSkills(list, tier) {
  const out = [];
  for (let entry of splitList(list)) {
    if (!/\s/.test(entry)) entry = entry.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2');
    entry = entry.replace(/^\[(.*?)\s+(\d+)\]$/, '[$1] $2');
    const m = entry.match(/^(.*?)\s+(\d+)\s*(?:\((.*)\))?$/);
    if (!m) { oddities.push(`skill "${entry}" has no rating`); continue; }
    let [, name, rating, specs] = m;
    rating = Number(rating);
    name = SKILL_ALIAS[norm(name)] ?? name.trim();
    let t = tier;
    if (tier === 'knowledge' && LANGUAGE.test(name.replace(/[[\]]/g, ''))) t = 'language';
    const conf = t === 'language' ? { category: 'Language', linkedAttribute: 'intelligence', name }
      : (skillConf(name, t) ?? (t === 'active' ? { ...guessActive(name), name } : { category: 'Street knowledge', linkedAttribute: 'intelligence', name }));
    const specialisations = [];
    for (const sp of specs ? splitList(specs) : []) {
      const sm = sp.match(/^(.*?)\s+(\d+)$/);
      if (!sm) { specialisations.push({ name: sp, level: 1 }); continue; }
      const level = Number(sm[2]) - rating;
      if (level >= 1) specialisations.push({ name: sm[1], level });
      else oddities.push(`${name} ${rating} (${sp}): the specialisation isn't above the skill`);
    }
    out.push({
      name: conf.name ?? name, type: 'skill',
      system: {
        skillName: conf.name ?? name, rating, category: conf.category, linkedAttribute: conf.linkedAttribute,
        skillType: skillTypeForCategory(conf.category), specialisations,
      },
    });
  }
  return out;
}

// ── Cyberware / bioware: real compendium items, costs adjusted so Essence matches the book ────
const CYBER_NAME = [
  [/^headware radio|^radio/i, r => `Radio [${r || 1}]`],
  [/^boosted reflexes/i, r => `Boosted Reflexes [${r || 1}]`],
  [/^wired reflexes/i, r => `Wired Reflexes [${r || 1}]`],
  [/^muscle replacement/i, r => `Muscle Replac. [${r || 1}]`],
  [/^reaction enhancers?/i, r => `Reaction Enhance [${r || 1}]`],
  [/^vehicle control rig|^rigger control rig/i, r => `Vehicle Ctrl Rig [${r || 1}]`],
  [/^smartlink 2|^smartlink ii/i, () => 'Smartlink II'],
  [/^smartlink/i, () => 'Smartlink'],
  [/^datajack/i, () => 'Datajack'],
  [/^subvocal/i, () => 'Subvocal Microphone'],
  [/^bone lacing \(plastic\)|^bone lacing, plastic/i, () => 'Bone Lace, Plastic'],
  [/^bone lacing \(aluminum\)|^bone lacing \(aluminium\)/i, () => 'Bone Lace, Aluminium'],
  [/^bone lacing \(titanium\)/i, () => 'Bone Lace, Titanium'],
  [/^cosmetic cybereyes/i, () => 'Eyes, Cosmetic'],
  [/^cybereyes/i, () => 'Eyes, Cyber Replacement'],
  [/^headware memory \[(\d+)/i, (r, m) => `Memory (${m[1]} Mps)`],
  [/^simlink/i, r => `SimLink Simrig [${r || 1}]`],
  [/^simrig/i, () => 'Simrig Base Cyber'],
  [/^dermal plating/i, r => `Dermal Plating [${r || 1}]`],
  [/^cyberlegs?/i, () => 'Obv. CyberLeg'],
  [/^reflex trigger/i, () => 'Reflex Trig [1]'],
];
const BIO_NAME = [
  [/^cerebral booster/i, r => `Cerebral Booster[${r || 1}]`],
  [/^mnemonic enhancer/i, r => `Mnemonic Enhanc.[${r || 1}]`],
  [/^synaptic accelerator/i, r => `Synaptic Accel.[${r || 1}]`],
  [/^clean metabolism/i, () => 'Clean Metabolism'],
  [/^dietware/i, () => 'Dietware'],
];
function ratingOf(entry) {
  const m = entry.match(/\[(?:rating\s*)?(\d+)\]|\s(\d+)$/i);
  return m ? Number(m[1] ?? m[2]) : 0;
}
function implants(list, kind, totalCost, gradeLabel) {
  const pack = kind === 'cyberware' ? 'sr3e-cyberware' : 'sr3e-bioware';
  const costKey = kind === 'cyberware' ? 'essenceCost' : 'bioIndex';
  const table = kind === 'cyberware' ? CYBER_NAME : BIO_NAME;
  const grade = Object.entries(GRADE).find(([g]) => new RegExp(g, 'i').test(gradeLabel ?? ''));
  const items = splitList(list).map(entry => {
    const r = ratingOf(entry);
    const rule = table.find(([re]) => re.test(entry));
    const compName = rule ? rule[1](r, entry.match(rule[0])) : null;
    const hit = compName ? byName([pack], compName) : null;
    const cost = hit ? (hit.doc.system[costKey] ?? 0) * (grade ? grade[1] : 1) : null;
    return { entry, r, hit, cost };
  });
  // Make the total match the book: spread any difference over unmatched items, else the largest.
  const known = items.reduce((t, i) => t + (i.cost ?? 0), 0);
  let diff = Math.round((totalCost - known) * 1000) / 1000;
  const unknown = items.filter(i => i.cost == null);
  if (unknown.length) { unknown.forEach(i => { i.cost = Math.max(0, diff / unknown.length); }); diff = 0; }
  if (Math.abs(diff) > 0.001 && items.length) {
    const big = items.reduce((a, b) => (b.cost > a.cost ? b : a));
    big.cost = Math.max(0, big.cost + diff);
  }
  return items.map(i => {
    const sys = { [costKey]: Math.round(i.cost * 1000) / 1000, grade: grade ? title(grade[0]) : 'Standard', rating: i.r };
    const name = i.entry.replace(/\s+/g, ' ');
    return i.hit
      ? { ref: { pack, id: i.hit.doc._id }, overrides: { name, system: sys } }
      : { data: { name, type: kind, system: sys } };
  });
}

// ── Gear: weapons, armour and vehicles become real items; everything else stays gear ─────────
const WEAPON_PACKS = ['sr3e-firearms', 'sr3e-melee', 'sr3e-projectiles'];
function matchWeapon(phrase) {
  const n = norm(phrase.replace(/\(.*?\)/g, '').replace(/\[.*?\]/g, ''));
  const alias = WEAPON_ALIAS[n];
  if (alias) return byName(WEAPON_PACKS, alias);
  return byNorm(WEAPON_PACKS, n);
}
function matchVehicle(phrase) {
  const n = norm(phrase.replace(/\(([^)]*)\)/g, ' $1 '));
  for (const [k, v] of Object.entries(VEHICLE_ALIAS)) if (n === k || n.startsWith(k + ' ') || n.endsWith(' ' + k)) return byName(['sr3e-vehicles', 'sr3e-drones'], v);
  return byNorm(['sr3e-vehicles', 'sr3e-drones'], n);
}
const magSize = cap => { const m = String(cap ?? '').match(/(\d+)/); return m ? Number(m[1]) : 0; };
const mechOf  = cap => { const m = String(cap ?? '').match(/\(([a-z]+)\)/i); return m ? m[1].toLowerCase() : ''; };

function parseGear(list, notes) {
  const items = [], vehicles = [];
  for (let entry of splitList(list)) {
    let qty = 1;
    const q = entry.match(/^(\d+)\s+(.*)$/);
    if (q && !/^\d+\s*(mp|m|kg)/i.test(entry)) { qty = Number(q[1]); entry = q[2]; }
    const arm = entry.match(/^(.*?)\s*[[(](\d+)\/(\d+)/);
    if (arm) {
      const name = title(arm[1].trim());
      const hit = byNorm(['sr3e-armor'], norm(name));
      const sys = { ballistic: Number(arm[2]), impact: Number(arm[3]) };
      items.push(hit ? { ref: { pack: 'sr3e-armor', id: hit.doc._id }, overrides: { name, system: sys } }
        : { data: { name, type: 'armor', system: sys } });
      continue;
    }
    const w = matchWeapon(entry);
    if (w) {
      const s = w.doc.system;
      const overrides = { system: {} };
      if (w.doc.type === 'firearm') {
        overrides.system.loadedAmmoType = 'regular';
        overrides.system.loadedRounds = magSize(s.ammunition);
      }
      if (['thrown', 'projectile'].includes(w.doc.type) && qty > 1) overrides.system.quantity = qty;
      if (norm(w.doc.name) !== norm(entry)) notes.push(`${title(entry)}: the ${w.doc.name} from the compendium stands in.`);
      items.push({ ref: { pack: w.pack, id: w.doc._id }, overrides, firearmCap: w.doc.type === 'firearm' ? s.ammunition : null });
      continue;
    }
    const v = matchVehicle(entry);
    if (v) {
      vehicles.push({ book: title(entry), pack: v.pack, id: v.doc._id, name: v.doc.name });
      if (norm(v.doc.name) !== norm(entry)) notes.push(`${title(entry)}: the ${v.doc.name} from the compendium stands in.`);
      continue;
    }
    items.push({ data: { name: title(entry), type: 'gear', system: { quantity: qty } } });
  }
  // A spare stock of regular rounds for each kind of magazine: two reloads per gun.
  const stock = {};
  for (const i of items) if (i.firearmCap) {
    const mech = mechOf(i.firearmCap) || 'c';
    stock[mech] = (stock[mech] ?? 0) + 2 * magSize(i.firearmCap);
  }
  for (const [mech, rounds] of Object.entries(stock)) {
    const label = SR3E.ammoLoadMechanisms?.[mech] ?? mech;
    items.push({ data: { name: `Regular Ammo (${typeof label === 'string' ? label : mech})`, type: 'ammunition', system: { ammoType: 'regular', loadMechanism: mech, rounds } } });
  }
  items.forEach(i => delete i.firearmCap);
  return { items, vehicles };
}

function parseSpells(list) {
  return splitList(list).map(entry => {
    const m = entry.match(/^(.*?)\s+(\d+)$/);
    const name = m ? m[1].trim() : entry, force = m ? Number(m[2]) : null;
    const base = name.replace(/\s*\(.*?\)\s*$/, '');
    const pre = PACKS['sr3e-spells'].filter(d => norm(d.name).startsWith(norm(base) + ' '));
    const hit = byName(['sr3e-spells'], SPELL_ALIAS[norm(base)] ?? '') ?? byNorm(['sr3e-spells'], norm(name))
      ?? byNorm(['sr3e-spells'], norm(base)) ?? (pre.length === 1 ? { pack: 'sr3e-spells', doc: pre[0] } : null);
    const label = force ? `${name} (F${force})` : name;
    return hit ? { ref: { pack: 'sr3e-spells', id: hit.doc._id }, overrides: { name: label } }
      : { data: { name: label, type: 'spell', system: { description: '<p>Not in the Spells compendium: fill in its category, type, target and drain before casting.</p>' } }, missing: name };
  });
}
function parseAdept(list) {
  return splitList(list).map(entry => {
    const m = entry.match(/^(.*?)\s+(\d+)$/);
    const name = (m ? m[1] : entry).trim(), level = m ? Number(m[2]) : 1;
    const base = name.replace(/\s*\(.*?\)\s*$/, '');
    const hit = PACKS['sr3e-adept-powers'].find(d => norm(d.name).startsWith(norm(base)));
    // The contact's attributes and Initiative already include the powers, so their bonuses are zeroed.
    const zero = { bonusBod: 0, bonusQui: 0, bonusStr: 0, bonusCha: 0, bonusInt: 0, bonusWil: 0, bonusMag: 0, bonusRea: 0, bonusInitDice: 0 };
    return hit ? { ref: { pack: 'sr3e-adept-powers', id: hit._id }, overrides: { name: entry, system: { level, ...zero } } }
      : { data: { name: entry, type: 'adeptpower', system: { level, hasLevels: !!m } } };
  });
}

// ── Build every contact ───────────────────────────────────────────────────────────────────
const META = { human: 'human', ork: 'ork', elf: 'elf', dwarf: 'dwarf', troll: 'troll' };
const contacts = [], vehicleSet = new Map(), report = [];
starts.forEach((s, idx) => {
  const { attrs, fields, pdf } = parseBlock(s);
  oddities.length = 0;
  const notes = [];
  const name = NAMES[idx];
  const page = pdf - 1;
  const metaRaw = fields.Metatype?.value?.split(/\s/)[0] ?? 'Human';
  const metatype = META[norm(metaRaw)] ?? 'human';
  if (/ghoul/i.test(fields.Metatype?.value ?? '')) notes.push('Ghoul (Human Ghoul).');
  const val = k => (attrs[k] ? (attrs[k].eff ?? attrs[k].base) : 0);
  const essence = Number.isFinite(attrs.E?.base) ? attrs.E.base : 6;
  const init = (fields.INIT?.value ?? '').match(/^(\d+)\s*\+\s*(\d+)D6/i);
  const initBase = init ? Number(init[1]) : val('R'), initDice = init ? Number(init[2]) : 1;
  const Q = val('Q'), I = val('I');
  const naturalR = Math.max(1, Math.floor((Q + I) / 2));
  const karma = Number(((fields['Dice Pools']?.value ?? '').match(/Karma(?: Pool)?\s+(\d+)/i) ?? [])[1] ?? 0);
  const boosted = ['B', 'Q', 'S', 'I', 'W', 'C', 'R'].filter(k => attrs[k]?.eff != null).map(k => `${k} ${attrs[k].base} (${attrs[k].eff})`);
  if (boosted.length) notes.push(`Augmented attributes, shown at their boosted value: ${boosted.join(', ')}.`);
  if (/Rigged INIT|Astral INIT/.test(fields.INIT?.value ?? '')) notes.push(`Initiative: ${fields.INIT.value}.`);
  if (fields.Metamagic) notes.push(`${fields.Metamagic.label}: ${fields.Metamagic.value}.`);

  const items = [
    ...parseSkills(fields['Active Skills']?.value ?? '', 'active').map(d => ({ data: d })),
    ...parseSkills((fields['Knowledge Skills'] ?? fields.Skills)?.value ?? '', 'knowledge').map(d => ({ data: d })),
  ];
  if (fields.Cyberware) items.push(...implants(fields.Cyberware.value, 'cyberware', Math.max(0, 6 - essence - 0), fields.Cyberware.label));
  if (fields.Bioware) {
    const bi = Number(((fields.Bioware.label.match(/(?:Bio|Body) Index\s*([\d.]+)/i)) ?? [])[1] ?? 0);
    items.push(...implants(fields.Bioware.value, 'bioware', bi, fields.Bioware.label));
  }
  if (fields.Spells) {
    const sp = parseSpells(fields.Spells.value);
    for (const x of sp) if (x.missing) notes.push(`${x.missing}: not in the Spells compendium; fill in its details before casting.`);
    items.push(...sp.map(({ missing, ...x }) => x));
  }
  if (fields['Adept Powers']) items.push(...parseAdept(fields['Adept Powers'].value));
  const g = parseGear(fields.Gear?.value ?? '', notes);
  items.push(...g.items);
  for (const v of g.vehicles) if (!vehicleSet.has(v.id)) vehicleSet.set(v.id, { ...v, vid: `sr3ejohnsonv${String(vehicleSet.size + 1).padStart(4, '0')}` });
  if (oddities.length) notes.push(`Printed oddities: ${oddities.join('; ')}.`);

  const magic = attrs.M ? (attrs.M.eff ?? attrs.M.base) : 0;
  contacts.push({
    _id: `sr3ejohnson${String(idx + 1).padStart(5, '0')}`,
    name, page, pr: attrs.PR?.base ?? null, karma, notes,
    vehicles: g.vehicles.map(v => vehicleSet.get(v.id).vid),
    system: {
      metatype, karmaPool: karma,
      attributes: {
        body: { base: val('B') }, quickness: { base: Q }, strength: { base: val('S') },
        intelligence: { base: I }, willpower: { base: val('W') }, charisma: { base: val('C') },
        essence: { base: 6, value: essence }, magic: { base: magic, value: magic },
        // Reaction and initiative dice are set so the sheet shows the book's INIT exactly.
        reaction: { reactionBonus: initBase - naturalR, diceBonus: initDice - 1, override: false },
      },
    },
    items,
  });
  report.push({ name, page, metatype, essence, init: `${initBase}+${initDice}D6`, items: items.length, vehicles: g.vehicles.map(v => v.name), notes });
});

// ── Write the macro ───────────────────────────────────────────────────────────────────────
const vehicles = [...vehicleSet.values()].map(({ vid, pack, id, name }) => ({ vid, pack, id, name }));
const macro = `// ════════════════════════════════════════════════════════════════════════════
//  SR3E — Mr. Johnson's Little Black Book: Contacts Compendium Populator
//  GENERATED by tools/build-johnson-contacts.mjs from the book's stat blocks (pp.38–67): edit the
//  generator, not this file. Only stats are reproduced (no flavour text, Interaction or Hooks).
//
//  Paste into a Foundry macro (Type: Script) and run once as the GM. Weapons, armour, cyberware,
//  spells and vehicles are copied from the system's own compendiums; where the book's item isn't
//  in a compendium a close equivalent stands in and the contact's notes say so. Vehicles go in a
//  "Contact Vehicles" folder in this compendium and are linked from each owner's notes.
// ════════════════════════════════════════════════════════════════════════════

const PACK_ID = 'The2ndChumming3e.sr3e-mr-johnsons-contacts';
const SOURCE  = "Mr. Johnson's Little Black Book";
const FOLDER_ID = 'sr3ejohnsonfldr1';
const VEHICLES = ${JSON.stringify(vehicles, null, 1)};
const CONTACTS = ${JSON.stringify(contacts, null, 1)};

const strip = o => { for (const k of ['_id', 'folder', 'sort', 'ownership', '_stats']) delete o[k]; return o; };
async function fromPack(pack, id) {
  const doc = await game.packs.get(\`The2ndChumming3e.\${pack}\`)?.getDocument(id);
  return doc ? strip(doc.toObject()) : null;
}
async function itemData(entry) {
  if (entry.data) return foundry.utils.deepClone(entry.data);
  const base = await fromPack(entry.ref.pack, entry.ref.id);
  if (!base) return null;
  return foundry.utils.mergeObject(base, entry.overrides ?? {});
}
const vehicleLink = vid => {
  const v = VEHICLES.find(x => x.vid === vid);
  return \`@UUID[Compendium.\${PACK_ID}.Actor.\${vid}]{\${v?.name ?? 'Vehicle'}}\`;
};

const pack = game.packs.get(PACK_ID);
if (!pack) {
  ui.notifications.error(\`SR3E: Compendium pack "\${PACK_ID}" not found. Fully restart Foundry first.\`);
} else {
  let go = true;
  if (pack.index.size > 0) {
    go = false;
    await foundry.applications.api.DialogV2.wait({
      window: { title: "Mr. Johnson's Contacts — Rebuild" },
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
    await Folder.create({ _id: FOLDER_ID, name: 'Contact Vehicles', type: 'Actor' }, { pack: PACK_ID, keepId: true });

    let made = 0, failed = 0;
    for (const v of VEHICLES) {
      try {
        const data = await fromPack(v.pack, v.id);
        data._id = v.vid; data.folder = FOLDER_ID;
        const tmp = await Actor.create(data, { renderSheet: false, keepId: true });
        await tmp.unsetFlag('The2ndChumming3e', 'isTemplate');   // see below
        await pack.importDocument(tmp, { keepId: true });
        await tmp.delete();
      } catch (err) { failed++; console.error(\`SR3E | Vehicle "\${v.name}" failed:\`, err); }
    }
    for (const c of CONTACTS) {
      try {
        const notes = [\`<p>\${SOURCE}, p.\${c.page}.\${c.pr != null ? \` PR \${c.pr}.\` : ''} Karma Pool \${c.karma}.</p>\`];
        for (const vid of c.vehicles) notes.push(\`<p>Vehicle: \${vehicleLink(vid)} (in Contact Vehicles).</p>\`);
        for (const n of c.notes) notes.push(\`<p>\${n}</p>\`);
        const sys = foundry.utils.deepClone(c.system);
        for (const k of ['body', 'quickness', 'strength', 'intelligence', 'willpower', 'charisma']) sys.attributes[k].value = sys.attributes[k].base;
        sys.notes = notes.join('');
        const tmp = await Actor.create({ _id: c._id, name: c.name, type: 'character', system: sys }, { renderSheet: false, keepId: true });
        const items = (await Promise.all(c.items.map(itemData))).filter(Boolean);
        const created = await tmp.createEmbeddedDocuments('Item', items);
        // Wear the best armour (not a helmet) and ready the first melee weapon.
        const armour = created.filter(i => i.type === 'armor' && !/helmet/i.test(i.name))
          .sort((a, b) => (b.system.ballistic ?? 0) - (a.system.ballistic ?? 0))[0];
        const melee = created.find(i => i.type === 'melee');
        // A rigger's VCR goes in the sheet's VCR slot.
        const vcr = created.find(i => i.type === 'cyberware' && /\\bvcr\\b|vehicle\\s*c(?:on)?tr(?:o)?l\\s*rig/i.test(i.name));
        await tmp.update({ 'system.equippedArmor': armour?.id ?? '', 'system.equippedMelee': melee?.id ?? '', 'system.activeVCRItemId': vcr?.id ?? '' });
        // The world copy was stamped "live" (isTemplate: false) when it was created; clear that so
        // contacts imported from the compendium stay out of target lists until marked live.
        await tmp.unsetFlag('The2ndChumming3e', 'isTemplate');
        await pack.importDocument(tmp, { keepId: true });
        await tmp.delete();
        made++;
      } catch (err) { failed++; console.error(\`SR3E | Contact "\${c.name}" failed:\`, err); }
    }
    await pack.configure({ locked: true });
    ui.notifications[failed ? 'warn' : 'info'](\`SR3E: \${made} contacts and \${VEHICLES.length} vehicles built\${failed ? \` — \${failed} failed (see console)\` : ''}.\`);
  }
}
`;
fs.writeFileSync(OUT, macro);
fs.writeFileSync(path.join(os.tmpdir(), 'johnson-report.json'), JSON.stringify(report, null, 1));
console.log(`Wrote ${path.relative(ROOT, OUT)}: ${contacts.length} contacts, ${vehicles.length} vehicles.`);
console.log(`Report: ${path.join(os.tmpdir(), 'johnson-report.json')}`);
