// SR3E — Populate sr3e-odm-ic: one IC actor for each Orthodox SR3 IC type.
// Types and grades follow ORTHO_IC_TYPES (config.js): the core rulebook's white, gray and black IC
// (SR3 p.227–230) and the Shadowrun Matrix additions (MTX 91–92, 103–108). Each is a template at
// rating 6: set the rating for the host (the IC Rating Table, MTX 116, gives one by security code),
// link it to a host on its sheet, and set any IC options there. Descriptions are paraphrased.
// Run as a world macro (GM only). Ids are fixed, so rebuilding keeps links working.

const PACK_ID = 'The2ndChumming3e.sr3e-odm-ic';
const IMG = { White: 'icons/svg/shield.svg', Gray: 'icons/svg/lightning.svg', Black: 'icons/svg/skull.svg', Construct: 'icons/svg/net.svg' };

// [name, grade, proactive, source, description]
const IC = [
  ['Crippler (Acid)',   'White', true,  'SR3 p.227–228', 'Attacks the persona\'s Bod: IC rating against the attribute; every 2 net successes lower it by 1, never below 1. Armor and Hardening don\'t help.'],
  ['Crippler (Binder)', 'White', true,  'SR3 p.227–228', 'Attacks the persona\'s Evasion, as acid attacks Bod. Never below 1.'],
  ['Crippler (Jammer)', 'White', true,  'SR3 p.227–228', 'Attacks the persona\'s Sensor, as acid attacks Bod. Never below 1.'],
  ['Crippler (Marker)', 'White', true,  'SR3 p.227–228', 'Attacks the persona\'s Masking, as acid attacks Bod. Never below 1.'],
  ['Killer',            'White', true,  'SR3 p.228',     'Damages icons in cybercombat. Its damage level comes from the host\'s security code (IC Damage Table); the icon resists with Bod.'],
  ['Probe',             'White', false, 'SR3 p.228',     'Reactive. On every System Test it makes a Probe Test, its rating against the decker\'s Detection Factor; each success adds 1 to the security tally.'],
  ['Scramble',          'White', false, 'SR3 p.228',     'Reactive. Guards a subsystem, file or slave; a Decrypt operation beats it. If decryption fails, it rolls its rating against the decker\'s Computer skill and any success destroys the data.'],
  ['Tar Baby',          'White', false, 'SR3 p.228',     'Reactive. Targets one type of utility: when the decker runs it, an Opposed Test of IC rating against utility rating. If the tar baby wins, it crashes itself and the utility.'],
  ['Data Bomb',         'White', false, 'MTX 103–104',   'Reactive. Attached to a file or device; goes off when it is accessed or attacked without being disarmed: rating D damage, resisted with Bod against Power − Armor. The bomb crashes when it goes off.'],
  ['Pavlov',            'White', false, 'MTX 104',       'Reactive. A data bomb that stays armed: rating M damage each time, and the access test needs more than half its rating in successes.'],
  ['Scout',             'White', true,  'MTX 104',       'Proactive probe. Its attack does no damage: each success adds 1 die, up to its rating, to the next proactive IC attack on that decker.'],
  ['Trace',             'Gray',  true,  'MTX 105–106',   'Hunts the datatrail: an attack resisted with Evasion (Redirect Datatrail adds TN). Once it locks on, its location cycle traces the jackpoint; a traced decker gets +1 more tally per increase, and IC attack him at −1 TN.'],
  ['Blaster',           'Gray',  true,  'SR3 p.228',     'Damages icons like killer IC. If it crashes the deck, it attacks the MPCP: rating against MPCP + Hardening, −1 MPCP per 2 successes.'],
  ['Ripper (Acid-Rip)', 'Gray',  true,  'SR3 p.229',     'Gray crippler on Bod. Can reduce it to 0, and then attacks the MPCP.'],
  ['Ripper (Bind-Rip)', 'Gray',  true,  'SR3 p.229',     'Gray crippler on Evasion. Can reduce it to 0, and then attacks the MPCP.'],
  ['Ripper (Jam-Rip)',  'Gray',  true,  'SR3 p.229',     'Gray crippler on Sensor. Can reduce it to 0, and then attacks the MPCP.'],
  ['Ripper (Mark-Rip)', 'Gray',  true,  'SR3 p.229',     'Gray crippler on Masking. Can reduce it to 0, and then attacks the MPCP.'],
  ['Sparky',            'Gray',  true,  'SR3 p.229',     'Damages icons like killer IC. If it crashes the deck, a Sparky Test against the MPCP, and the decker takes (rating)M damage. Hardening counts against both.'],
  ['Tar Pit',           'Gray',  false, 'SR3 p.229',     'Reactive. Works like tar baby; if it wins, a Tar Pit Test against MPCP + Hardening corrupts every copy of the utility on any success.'],
  ['Lethal Black IC',   'Black', true,  'SR3 p.230',     'Attacks the icon, and the decker resists Physical damage with Body at Power − Hardening (no Hacking Pool). Jacking out takes a Willpower Test against its rating. When the icon is down it holds the connection; once the decker is dead it takes a final shot at the MPCP.'],
  ['Non-Lethal Black IC', 'Black', true, 'SR3 p.230',    'As lethal black IC, but Stun damage resisted with Willpower. When the decker is out, it takes a final shot at the MPCP.'],
  ['Cerebropathic Black IC', 'Black', true, 'MTX 107',   'Non-lethal black IC that, once the decker is unconscious, rolls double its rating against his Willpower or Intelligence: each success is 1 Stress Point to Intelligence, Willpower or an implant.'],
  ['Psychotropic Black IC',  'Black', true, 'MTX 108',   'Non-lethal black IC that imprints a lasting psychological effect: Willpower Test against its rating (+1 to +4 by damage level, −2 with cold ASIST) each time it does damage.'],
  ['IC Construct',      'Construct', true, 'MTX 91–92',  'A frame core carrying several IC programs, using one at a time. Core rating up to the host\'s Security Value; IC Payload = core × 2; Hacking Pool by security code. Add its programs on its sheet.'],
];

const ACTORS = IC.map(([name, grade, proactive, src, desc], i) => ({
  _id: `sr3eodmice${String(i).padStart(6, '0')}`,
  name, type: 'ic', img: IMG[grade],
  system: {
    rating: 6, orthodoxIcType: name, orthodoxProactive: proactive,
    grading: grade === 'Construct' ? 'Gray' : grade,
    notes: `${grade === 'Construct' ? 'IC construct' : `${grade} IC, ${proactive ? 'proactive' : 'reactive'}`} (${src}).\n\n${desc}\n\nRating 6 is a placeholder: set it for the host (IC Rating Table, MTX 116).`,
  },
}));

const pack = game.packs.get(PACK_ID);
if (!pack) {
  ui.notifications.error(`SR3E: Compendium pack "${PACK_ID}" not found. Fully restart Foundry first.`);
} else {
  let go = true;
  if (pack.index.size > 0) {
    go = false;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'IC — Orthodox SR3: Rebuild' },
      content: `<p>The compendium has <strong>${pack.index.size}</strong> entries. Delete them all and rebuild it?</p>`,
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
    for (const data of ACTORS) {
      try {
        const tmp = await Actor.create(data, { renderSheet: false, keepId: true });
        await tmp.unsetFlag('The2ndChumming3e', 'isTemplate');   // pack documents carry no live/template flag
        await pack.importDocument(tmp, { keepId: true });
        await tmp.delete();
        made++;
      } catch (err) { failed++; console.error(`SR3E | IC "${data.name}" failed:`, err); }
    }
    await pack.configure({ locked: true });
    ui.notifications[failed ? 'warn' : 'info'](`SR3E: ${made} IC built${failed ? ` — ${failed} failed (see console)` : ''}.`);
  }
}
