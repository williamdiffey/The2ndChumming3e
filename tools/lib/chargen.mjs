// Shared helpers for the compendium generators in tools/ (build-johnson-contacts.mjs,
// build-core-characters.mjs): read the system's item compendiums and turn a stat block's
// skills, cyberware, spells, adept powers and gear into embedded-item data, matching each book
// name to a compendium entry (close-enough stand-ins via the ALIAS tables).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { ClassicLevel } = await import(path.join(ROOT, 'node_modules/classic-level/index.js'));
export const { SR3E, skillTypeForCategory } = await import(path.join(ROOT, 'scripts/config.js'));

// ── Close-enough matches: book name (normalised) → compendium name ───────────────────────────
export const WEAPON_ALIAS = {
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
export const VEHICLE_ALIAS = {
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
export const SPELL_ALIAS = { 'hot potato': 'Hot Potatoe', 'increase reflexes': 'Incr. Reflexes +2INI DIE',
  'clean air': 'Clean(Element)->', 'clean water': 'Clean(Element)->' };
// Active skill names the book shortens.
export const SKILL_ALIAS = {
  'smg': 'Submachine Guns', 'throwing': 'Throwing Weapons', 'polearms/staffs': 'Pole Arms',
  'assault rifle b/r': 'Assault Rifles B/R', 'assault rifle': 'Assault Rifles',
  'pistol': 'Pistols', 'shotgun': 'Shotguns',
};

export const GRADE = { alphaware: 0.8, betaware: 0.6, deltaware: 0.5 };
export const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '').replace(/&/g, ' and ')
  .replace(/[^a-z0-9/]+/g, ' ').replace(/\s+/g, ' ').trim();
export const title = s => s.replace(/^\s*[a-z]/, c => c.toUpperCase());

// ── Read the compendiums (from a copy, in case Foundry has them open) ────────────────────────
export async function readPack(name) {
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
export const PACKS = {};
for (const p of ['sr3e-firearms', 'sr3e-melee', 'sr3e-projectiles', 'sr3e-armor', 'sr3e-cyberware',
  'sr3e-bioware', 'sr3e-spells', 'sr3e-adept-powers', 'sr3e-vehicles', 'sr3e-drones']) PACKS[p] = await readPack(p);
export const byName = (packs, name) => {
  for (const p of packs) { const d = PACKS[p].find(x => x.name === name); if (d) return { pack: p, doc: d }; }
  return null;
};
export const byNorm = (packs, n) => {
  for (const p of packs) { const d = PACKS[p].find(x => norm(x.name) === n); if (d) return { pack: p, doc: d }; }
  return null;
};

/** Split a list on commas that aren't inside () or []. */
export function splitList(s) {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if ('([' .includes(ch)) depth++;
    if (')]'.includes(ch)) depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(x => x.trim().replace(/[.;]$/, '')).filter(Boolean);
}

// ── Skills ────────────────────────────────────────────────────────────────────────────────
export const LANGUAGE = /language|^(english|french|german|spanish|japanese|chinese|cantonese|mandarin|korean|russian|italian|latin|greek|arabic|sperethiel|orzet|or zet|sioux|salish|cree|dakota|lakota|hindi|portuguese|aztlaner|navajo)\b/i;
export function skillConf(name, tier) {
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
export function guessActive(name) {
  const n = norm(name);
  if (/b\/r$/.test(n)) return { category: 'Build/Repair skills', linkedAttribute: 'intelligence' };
  if (/bike|car|truck|boat|aircraft|hover|rotor|winged|vehicle/.test(n)) return { category: 'Vehicle skills', linkedAttribute: 'reaction' };
  if (/sorcery|conjur|aura|enchant|talismon|herbal|centering|divining|ritual/.test(n)) return { category: 'Magical skills', linkedAttribute: 'willpower' };
  if (/gun|pistol|rifle|weapon|blade|club|staff|unarmed|throw|bow|launch|whip|arms/.test(n)) return { category: 'Combat skills', linkedAttribute: 'quickness' };
  if (/athlet|stealth|swim|climb|dive|parachut|surviv|navigat|tracking|escape/.test(n)) return { category: 'Physical skills', linkedAttribute: /surviv/.test(n) ? 'willpower' : /navigat|track/.test(n) ? 'intelligence' : 'quickness' };
  if (/etiquette|negotiat|leader|intimid|interrog|instruct|con\b|seduc|perform/.test(n)) return { category: 'Social skills', linkedAttribute: 'charisma' };
  return { category: 'Technical skills', linkedAttribute: 'intelligence' };
}

export const oddities = [];   // per contact, things the book prints that don't fit the system
export function parseSkills(list, tier, { detectLanguage = true } = {}) {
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
    if (detectLanguage && tier === 'knowledge' && LANGUAGE.test(name.replace(/[[\]]/g, ''))) t = 'language';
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
export const CYBER_NAME = [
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
  // Names the core rulebook's archetypes use (CR 65–80) and its sample contacts (CR 257–259).
  [/^headware memory.*?\[(\d+)\s*mp/i, (r, m) => `Memory (${m[1]} Mps)`],
  [/^(\d+)\s*mp of memory/i, (r, m) => `Memory (${m[1]} Mps)`],
  [/^cyberears/i, () => 'Ears Cyber Repl'],
  [/^dampener/i, () => 'Ear Dampener'],
  [/^hearing amplification/i, () => 'Ear Hearing Amp'],
  [/^ear recorder/i, () => 'Ear Recorder'],
  [/^chipjack/i, () => 'Chipjack'],
  [/^knowsoft link/i, () => 'Knowsoft Link'],
  [/^commlink/i, r => `Commlink [${r || 1}]`],
  [/^display link/i, () => 'Eyes, Disp Link'],
  [/^image link/i, () => 'Eyes, Image Link'],
  [/^retinal clock/i, () => 'Eyes, Retinal Clock'],
  [/^retinal duplication/i, r => `Eyes, Ret Dup. [${r || 1}]`],
  [/^flare compensation/i, () => 'Eyes, Flare Comp'],
  [/^select sound filter/i, r => `Sound Filter [${r || 1}]`],
  [/^titanium bone lacing/i, () => 'Bone Lace, Titanium'],
  [/^(?:two\s+)?obvious cyber(?:arms?|limb)/i, () => 'Obv. CyberArm'],
  [/^retractable handblade/i, () => 'Hand Blade,retract(CYB)'],
  [/^smartgun link/i, () => 'Smartlink'],
];
export const BIO_NAME = [
  [/^cerebral booster/i, r => `Cerebral Booster[${r || 1}]`],
  [/^mnemonic enhancer/i, r => `Mnemonic Enhanc.[${r || 1}]`],
  [/^synaptic accelerator/i, r => `Synaptic Accel.[${r || 1}]`],
  [/^clean metabolism/i, () => 'Clean Metabolism'],
  [/^dietware/i, () => 'Dietware'],
];
export function ratingOf(entry) {
  const m = entry.match(/\[(?:rating\s*)?(\d+)\]|\s(\d+)$|rating\s*(\d+)|\((\d+)\)$/i);
  return m ? Number(m[1] ?? m[2] ?? m[3] ?? m[4]) : 0;
}
export function implants(list, kind, totalCost, gradeLabel) {
  const pack = kind === 'cyberware' ? 'sr3e-cyberware' : 'sr3e-bioware';
  const costKey = kind === 'cyberware' ? 'essenceCost' : 'bioIndex';
  const table = kind === 'cyberware' ? CYBER_NAME : BIO_NAME;
  const grade = Object.entries(GRADE).find(([g]) => new RegExp(g, 'i').test(gradeLabel ?? ''));
  const items = splitList(list).map(full => {
    // "2 Datajacks (Alphaware)", "Two Obvious Cyberarms [...]": one item, its cost times the count.
    const cm = full.match(/^(\d+|two|three|four)\s+(.*)$/i);
    const count = cm ? ({ two: 2, three: 3, four: 4 }[cm[1].toLowerCase()] ?? Number(cm[1])) : 1;
    const entry = cm && !/^\d+\s*mp/i.test(full) ? cm[2] : full;
    const r = ratingOf(entry.replace(/\[with[^\]]*\]/i, ''));
    const rule = table.find(([re]) => re.test(entry));
    const compName = rule ? rule[1](r, entry.match(rule[0])) : null;
    const hit = compName ? byName([pack], compName) : null;
    // A grade written on the item itself ("(Alphaware)") beats the one on the list's label.
    const g = Object.entries(GRADE).find(([k]) => new RegExp(k, 'i').test(entry)) ?? grade;
    const cost = hit ? (hit.doc.system[costKey] ?? 0) * (g ? g[1] : 1) * (cm && entry !== full ? count : 1) : null;
    return { entry: full, r, hit, cost, g };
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
    const sys = { [costKey]: Math.round(i.cost * 1000) / 1000, grade: i.g ? title(i.g[0]) : 'Standard', rating: i.r };
    const name = i.entry.replace(/\s+/g, ' ');
    return i.hit
      ? { ref: { pack, id: i.hit.doc._id }, overrides: { name, system: sys } }
      : { data: { name, type: kind, system: sys } };
  });
}

// ── Gear: weapons, armour and vehicles become real items; everything else stays gear ─────────
export const WEAPON_PACKS = ['sr3e-firearms', 'sr3e-melee', 'sr3e-projectiles'];
export function matchWeapon(phrase) {
  const n = norm(phrase.replace(/\(.*?\)/g, '').replace(/\[.*?\]/g, ''));
  const alias = WEAPON_ALIAS[n];
  if (alias) return byName(WEAPON_PACKS, alias);
  return byNorm(WEAPON_PACKS, n);
}
export function matchVehicle(phrase) {
  const n = norm(phrase.replace(/\(([^)]*)\)/g, ' $1 '));
  for (const [k, v] of Object.entries(VEHICLE_ALIAS)) if (n === k || n.startsWith(k + ' ') || n.endsWith(' ' + k)) return byName(['sr3e-vehicles', 'sr3e-drones'], v);
  return byNorm(['sr3e-vehicles', 'sr3e-drones'], n);
}
export const magSize = cap => { const m = String(cap ?? '').match(/(\d+)/); return m ? Number(m[1]) : 0; };
export const mechOf  = cap => { const m = String(cap ?? '').match(/\(([a-z]+)\)/i); return m ? m[1].toLowerCase() : ''; };

export function parseGear(list, notes) {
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

export function parseSpells(list) {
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
export function parseAdept(list) {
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

