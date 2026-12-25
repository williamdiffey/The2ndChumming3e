// Builds scripts/macros/populate-matrix-contacts.js: the "Matrix Contacts" compendium.
//
//   node tools/build-matrix-contacts.mjs
//
// The eight sample Matrix contacts from the Matrix sourcebook (MTX 126–128; PDF page = MTX + 1),
// transcribed as data and checked against the printed pages. They are ordinary characters, so the
// compendium sits in the Characters folder and works in both Matrix rulesets: Matrix Initiative,
// Hacking and Task Pools and the cyberdeck are listed in the Notes rather than set on either
// ruleset's deck fields. Only stats are reproduced: no flavour text. Skills, cyberware and bioware
// are matched to the system's compendiums by the shared helpers in tools/lib/chargen.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT, SKILL_ALIAS, CYBER_NAME, oddities, parseSkills, implants, parseGear } from './lib/chargen.mjs';

const OUT = path.join(ROOT, 'scripts/macros/populate-matrix-contacts.js');

// Otaku channels are Active skills named after the subsystem (MTX 139).
Object.assign(SKILL_ALIAS, {
  'access channel': 'Access', 'control channel': 'Control', 'index channel': 'Index',
  'files channel': 'Files', 'slave channel': 'Slave',
});
// Headware the Matrix sourcebook's contacts carry (compendium names).
CYBER_NAME.unshift(
  [/^math spu/i, r => `Math SPU [${r || 1}]`],
  [/^encephalon/i, r => `Encephalon [${r || 1}]`],
  [/^data compactor/i, r => `Data Compactor [${r || 1}]`],
  [/^data lock/i, () => 'Data Lock'],
  [/^asist converter/i, () => 'ASIST (Datajack Mod)'],
  [/^eye laser \(high/i, () => 'Eye Laser (High Power)'],
  [/^tool laser/i, () => 'Eye, Tool Laser'],
  [/^microscopic vision/i, () => 'Eyes, Microscopic Vis.'],
  [/^camera/i, () => 'Eyes, Camera'],
);

// Attribute rows are B Q S I W C E R; [base, boosted] where the book prints "6 (7)".
// `init` = the book's Reaction (boosted) + Initiative dice. `bio` = the bioware's total Body Index
// from the compendium (the book prints Essence only). `others` = the book's unnamed skills.
const CONTACTS = [
  { name: 'Decker', page: 126, meta: 'human', karma: 3, pr: 2,
    attrs: { B: 3, Q: 5, S: 3, I: [6, 7], W: 5, C: 3, E: 3.9, R: [5, 6] }, init: [6, 1],
    active: 'Computer 5 (Decking 7), Computer B/R 4, Electronics 4, Electronics B/R 3, Etiquette 3 (Matrix 5), Negotiation 3, Pistols 3',
    knowledge: 'Data Brokerage 5, Data Havens 4, LTG Familiarity 5, Operational Utility Design 4',
    others: '3 other Knowledge skills at rating 5',
    cyberware: 'Datajack, Encephalon 1, Headware Memory [300 Mp], Math SPU 2',
    bioware: 'Cerebral Booster 1', bio: 0.4,
    gear: 'Dataline tap 8, Microtronics kit',
    deck: 'Renraku Kraftwerk-8 cyberdeck, various programs',
    matrix: 'Matrix Initiative (pure DNI) 11 + 3D6. Hacking Pool 5 (8 with pure DNI), Task Pool 1.' },
  { name: 'Deckmeister', page: 126, meta: 'human', karma: 2, pr: 1,
    attrs: { B: 4, Q: 4, S: 3, I: [6, 8], W: 5, C: 2, E: 4.23, R: [5, 6] }, init: [6, 1],
    active: 'Biotech 3, Computer 5 (Hardware 7), Computer B/R 5 (Hardware 7), Electronics 5, Electronics B/R 4 (Diagnostics 6), Etiquette 2 (Matrix 4), Laser Weapons 2, Pistols 2',
    knowledge: 'Cyberdecks 6, Cyberterminal Code Design 4, Microchips 6',
    others: '7 other Knowledge skills at rating 5',
    cyberware: 'Cybereyes, Eye Laser (High Power), Tool Laser, Microscopic Vision, Datajack, Encephalon 1, Headware Memory [50 Mp], Math SPU 3',
    bioware: 'Cerebral Booster 2, Mnemonic Enhancer 3', bio: 1.4,
    gear: 'Microtronics shop',
    deck: 'various decks and programs',
    matrix: 'Task Pool 1.' },
  { name: 'Info Broker', page: 127, meta: 'human', karma: 2, pr: 2,
    attrs: { B: 3, Q: 3, S: 3, I: [6, 7], W: 5, C: 6, E: 3.05, R: [4, 5] }, init: [5, 1],
    active: 'Computer 4 (Search Operations 7), Etiquette 5 (Matrix 7), Interrogation 4 (Mental 6), Negotiation 6, Pistols 3',
    knowledge: 'Corporate Politics 7, Criminal Organizations 6, Data Brokerage 8, Data Havens 6, Famous Deckers 5',
    others: '10 other Knowledge skills at rating 5',
    cyberware: 'Data Compactor 4, Datajack, Encephalon 2, Headware Memory [300 Mp]',
    bioware: 'Cerebral Booster 1, Mnemonic Enhancer 3', bio: 1.0,
    gear: 'Ares Predator II, Bug scanner 8, Data codebreaker 8, Data encryption system 8, Dataline scanner 8, Dataline tap 8, White noise generator 8',
    deck: 'CMT Avatar cyberdeck',
    matrix: 'Matrix Initiative 4 (7) + 2D6. Hacking Pool 4 (6), Task Pool 2.' },
  { name: 'Otaku', page: 127, meta: 'human', karma: 3, pr: 1,
    attrs: { B: 2, Q: 3, S: 2, I: [7, 9], W: 7, C: 6, E: 3.95, R: [5, 6] }, init: [6, 1],
    active: 'Access Channel 6, Computer 7 (Programming 9), Control Channel 6, Electronics 3, Etiquette 5 (Matrix 7, Street 6), Index Channel 5, Files Channel 5, Slave Channel 3',
    knowledge: 'Deep Resonance 3, Gang Identification 3, Otaku Tribes 5',
    others: '2 other Knowledge skills at rating 4',
    cyberware: 'Datajack, ASIST converter, Encephalon 1, Headware Memory [300 Mp], Math SPU 1',
    bioware: 'Cerebral Booster 2', bio: 0.8,
    gear: 'Lined coat (4/2)',
    deck: 'various complex forms', noDeck: true,
    matrix: 'Matrix Initiative 8 + 4D6. Hacking Pool 7, Task Pool 1. In an Orthodox world, tick Otaku on the Matrix tab and choose a path (MTX 136); the book gives neither path nor age.' },
  { name: 'Researcher', page: 127, meta: 'human', karma: 3, pr: 1,
    attrs: { B: 3, Q: 3, S: 3, I: [6, 8], W: 4, C: 3, E: 3.8, R: [4, 5] }, init: [5, 1],
    active: 'Computer 5 (Search Operations 7), Electronics 4, Etiquette 5 (Matrix 7, Corporate 6), Interrogation 3 (Mental 5), Negotiation 4 (Bribe 6)',
    knowledge: 'Databases 6',
    others: '10 other Knowledge skills at rating 6',
    cyberware: 'Data Compactor 4, Datajack, Encephalon 2, Headware Memory [75 Mp]',
    bioware: 'Cerebral Booster 2, Mnemonic Enhancer 3', bio: 1.4,
    gear: '',
    deck: 'Cyberterminal, various programs',
    matrix: 'Task Pool 1.' },
  { name: 'Security Sysop', page: 128, meta: 'human', karma: 3, pr: 2,
    attrs: { B: 3, Q: 5, S: 3, I: [6, 7], W: 6, C: 5, E: 3.6, R: [5, 6] }, init: [6, 1],
    active: 'Computer 6 (Decking 8), Computer B/R 3, Electronics 4, Etiquette 4 (Matrix 6, Corporate 5), Instruction 2 (Decking 4), Leadership 4, Pistols 4, Small Unit Tactics 4 (Matrix Tactics 6)',
    knowledge: 'Decker Tricks 4, IC Profiles 6, Matrix Topography 5',
    others: '5 other Knowledge skills at rating 5',
    cyberware: 'Datajack, Encephalon 2, Headware Memory [150 Mp], Math SPU 3',
    bioware: 'Cerebral Booster 1', bio: 0.4,
    gear: '',
    deck: 'Transys Highlander cyberdeck, various programs',
    matrix: 'Matrix Initiative (pure DNI) 7 (11) + 1D6 (3D6). Hacking Pool 5 (10), Task Pool 2.',
    notes: ['Small Unit Tactics is an Active skill (CC 104).'] },
  { name: 'Software Pirate', page: 128, meta: 'human', karma: 3, pr: 3,
    attrs: { B: 4, Q: 5, S: 3, I: 6, W: 6, C: 4, E: 2.9, R: 5 }, init: [5, 3],
    active: 'Computer 5 (Programming 9), Computer B/R 2, Electronics 4, Etiquette 2 (Matrix 4), Negotiation 4, Pistols 4, Stealth 4',
    knowledge: 'Corporate Program Designers 4, Data Havens 4, Matrix Programs 8',
    others: '5 program design skills at rating 6 and 3 other Knowledge skills at rating 5',
    cyberware: 'Cybereyes, Camera, Display Link, Datajack, Data Lock 8, Encephalon 2, Headware Memory [300 Mp]',
    gear: 'Data codebreaker 10, Data encryption system 8, Dataline tap 6, Dataline scanner 5, Pocket computer with 1000 Mp memory',
    deck: 'Cyberterminal',
    matrix: '',
    notes: ['The book prints Initiative 5 + 3D6 but lists no reflex enhancement; the extra dice are kept as printed.'] },
  { name: 'Telecommuting Wage Slave', page: 128, meta: 'human', karma: 1, pr: 1,
    attrs: { B: 2, Q: 2, S: 2, I: 4, W: 3, C: 3, E: 5.55, R: 3 }, init: [3, 1],
    active: 'Computer 3, Etiquette 2 (Corporate 4)',
    knowledge: 'Corporate Politics 2',
    others: 'any skill their job needs at rating 4, and 3 other Knowledge skills at rating 3',
    cyberware: 'Datajack, Headware Memory [75 Mp]',
    gear: '',
    deck: 'Cyberterminal',
    matrix: '' },
];

// ── Build ─────────────────────────────────────────────────────────────────────────────────────
const KEY = { B: 'body', Q: 'quickness', S: 'strength', C: 'charisma', I: 'intelligence', W: 'willpower' };
const pair = v => (Array.isArray(v) ? { base: v[0], eff: v[1] } : { base: v, eff: null });
const actors = [], report = [];
let seq = 0;

for (const p of CONTACTS) {
  oddities.length = 0;
  const notes = [...(p.notes ?? [])];
  const a = Object.fromEntries(Object.entries(p.attrs).map(([k, v]) => [k, pair(v)]));
  const val = k => (a[k] ? (a[k].eff ?? a[k].base) : 0);
  const boosted = ['B', 'Q', 'S', 'C', 'I', 'W', 'R'].filter(k => a[k]?.eff != null).map(k => `${k} ${a[k].base} (${a[k].eff})`);
  if (boosted.length) notes.unshift(`Augmented attributes, shown at their boosted value: ${boosted.join(', ')}.`);
  const [initBase, initDice] = p.init;
  const naturalR = Math.max(1, Math.floor((val('Q') + val('I')) / 2));
  const items = [
    ...parseSkills(p.active, 'active').map(d => ({ data: d })),
    ...parseSkills(p.knowledge, 'knowledge', { detectLanguage: false }).map(d => ({ data: d })),
  ];
  const essence = a.E.base;
  const cyber = implants(p.cyberware, 'cyberware', Math.max(0, 6 - essence), '');
  // Cybereyes hold 0.5 Essence of modifications for free (CR 61): take it off the eye options,
  // then give any remaining difference from the book's Essence to the unmatched headware memory.
  if (/cybereyes/i.test(p.cyberware)) {
    const opt = cyber.filter(i => /eye laser|tool laser|microscopic|camera|display link/i.test(i.overrides?.name ?? i.data?.name ?? ''))
      .map(i => (i.overrides ?? i.data).system).sort((x, y) => y.essenceCost - x.essenceCost);
    let free = 0.5;
    for (const sys of opt) { const cut = Math.min(free, sys.essenceCost); sys.essenceCost = Math.round((sys.essenceCost - cut) * 1000) / 1000; free -= cut; }
    const sum = cyber.reduce((t, i) => t + (i.overrides ?? i.data).system.essenceCost, 0);
    const loose = cyber.filter(i => i.data);
    const diff = Math.round(((6 - essence) - sum) * 1000) / 1000;
    if (loose.length && diff > 0) loose.forEach(i => { i.data.system.essenceCost = Math.round((i.data.system.essenceCost + diff / loose.length) * 1000) / 1000; });
    else if (diff) {   // implants() had spread the eye options' cost over the largest item: give it back
      const big = cyber.map(i => (i.overrides ?? i.data).system).reduce((x, y) => (y.essenceCost > x.essenceCost ? y : x));
      big.essenceCost = Math.round((big.essenceCost + diff) * 1000) / 1000;
    }
    notes.push('Cybereyes carry 0.5 Essence of options at no extra cost (SR3 p.61).');
  }
  items.push(...cyber);
  if (p.bioware) items.push(...implants(p.bioware, 'bioware', p.bio, ''));
  const gear = parseGear(p.gear, notes);
  items.push(...gear.items);
  if (gear.vehicles.length) throw new Error(`${p.name}: unexpected vehicle`);
  if (p.others) notes.push(`Also has ${p.others}: name them to suit the campaign.`);
  notes.push(p.noDeck ? `Matrix gear: ${p.deck}. No deck: an otaku uses a living persona (MTX 137).`
    : `Matrix gear: ${p.deck}. Load a matching deck from your Matrix ruleset's cyberdeck compendium.`);
  if (p.matrix) notes.push(p.matrix);
  if (oddities.length) notes.push(`Printed oddities: ${oddities.join('; ')}.`);
  actors.push({
    _id: `sr3emtxcontact${String(++seq).padStart(2, '0')}`, name: p.name, type: 'character',
    head: `Matrix sourcebook, p.${p.page} (Matrix contact). Karma Pool ${p.karma}, Professional Rating ${p.pr}. Deals in the Matrix with Etiquette (Matrix) (MTX 126).`,
    notes,
    system: {
      metatype: p.meta, karmaPool: p.karma,
      attributes: {
        ...Object.fromEntries(Object.entries(KEY).map(([k, n]) => [n, { base: val(k) }])),
        essence: { base: 6, value: essence }, magic: { base: 0, value: 0 },
        reaction: { reactionBonus: initBase - naturalR, diceBonus: initDice - 1, override: false },
      },
    },
    items,
  });
  report.push({ name: p.name, page: p.page, init: `${initBase}+${initDice}D6`, essence,
    items: items.map(i => i.data ? `${i.data.type}: ${i.data.name}` : `${i.ref.pack}: ${i.overrides?.name ?? i.ref.id}`), notes });
}

// ── Write the macro ───────────────────────────────────────────────────────────────────────────
const macro = `// ════════════════════════════════════════════════════════════════════════════
//  SR3E — Matrix Contacts Compendium Populator
//  GENERATED by tools/build-matrix-contacts.mjs from the Matrix sourcebook (pp.126–128).
//  Edit the generator, not this file. Only stats are reproduced (no flavour text).
//
//  Paste into a Foundry macro (Type: Script) and run once as the GM. Cyberware, bioware and
//  weapons are copied from the system's own compendiums.
// ════════════════════════════════════════════════════════════════════════════

const PACK_ID = 'The2ndChumming3e.sr3e-matrix-contacts';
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
      window: { title: 'Matrix Contacts — Rebuild' },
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

    let made = 0, failed = 0;
    for (const c of ACTORS) {
      try {
        const sys = foundry.utils.deepClone(c.system);
        for (const k of ['body', 'quickness', 'strength', 'intelligence', 'willpower', 'charisma']) sys.attributes[k].value = sys.attributes[k].base;
        sys.notes = [c.head, ...c.notes].map(n => \`<p>\${n}</p>\`).join('');
        const tmp = await Actor.create({ _id: c._id, name: c.name, type: c.type, system: sys }, { renderSheet: false, keepId: true });
        const items = (await Promise.all(c.items.map(itemData))).filter(Boolean);
        const created = await tmp.createEmbeddedDocuments('Item', items);
        const armour = created.filter(i => i.type === 'armor').sort((a, b) => (b.system.ballistic ?? 0) - (a.system.ballistic ?? 0))[0];
        await tmp.update({ 'system.equippedArmor': armour?.id ?? '' });
        // Compendium copies carry no isTemplate flag, so imports stay out of target lists until marked live.
        await tmp.unsetFlag('The2ndChumming3e', 'isTemplate');
        await pack.importDocument(tmp, { keepId: true });
        await tmp.delete();
        made++;
      } catch (err) { failed++; console.error(\`SR3E | "\${c.name}" failed:\`, err); }
    }
    await pack.configure({ locked: true });
    ui.notifications[failed ? 'warn' : 'info'](\`SR3E: \${made} Matrix contacts built\${failed ? \` — \${failed} failed (see console)\` : ''}.\`);
  }
}
`;
fs.writeFileSync(OUT, macro);
fs.writeFileSync(path.join(os.tmpdir(), 'matrix-contacts-report.json'), JSON.stringify(report, null, 1));
console.log(`Wrote ${path.relative(ROOT, OUT)}: ${actors.length} contacts.`);
console.log(`Report: ${path.join(os.tmpdir(), 'matrix-contacts-report.json')}`);
