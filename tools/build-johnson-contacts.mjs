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
import { BIO_NAME, CYBER_NAME, GRADE, LANGUAGE, PACKS, ROOT, SKILL_ALIAS, SPELL_ALIAS, SR3E, VEHICLE_ALIAS, WEAPON_ALIAS, WEAPON_PACKS, byName, byNorm, guessActive, implants, magSize, matchVehicle, matchWeapon, mechOf, norm, oddities, parseAdept, parseGear, parseSkills, parseSpells, ratingOf, readPack, skillConf, skillTypeForCategory, splitList, title } from './lib/chargen.mjs';

const BOOK = path.join(ROOT, 'rules pdfs/text/raw/ShadowrunMrJohnsonsLittleBlackBook.txt');
const OUT  = path.join(ROOT, 'scripts/macros/populate-mr-johnsons-contacts.js');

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

// ── Read the book ─────────────────────────────────────────────────────────────────────────
const lines = [];
fs.readFileSync(BOOK, 'utf8').split('\f').forEach((pg, i) => {
  for (const l of pg.split('\n')) if (!l.includes('order #')) lines.push({ pdf: i + 1, text: l.trimEnd() });
});
const starts = lines.map((l, i) => (l.text.startsWith('Metatype:') ? i : -1)).filter(i => i >= 0);
if (starts.length !== NAMES.length) throw new Error(`Found ${starts.length} stat blocks, expected ${NAMES.length}`);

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
