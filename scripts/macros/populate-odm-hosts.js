// SR3E — Populate sr3e-odm-hosts: grid System Ratings for the Orthodox SR3 Matrix.
// Each grid is a host actor (Security Code–Value / Access / Control / Index / Files / Slave),
// so a decker can log on to it and make System Tests against it like any host (SR3 p.207–209).
//   • Core rulebook: North American RTG System Ratings Table (SR3 p.203).
//   • Shadowrun Matrix: Sample RTGs from Around the World (MTX 160–161). Where the two books
//     differ for the same grid, each copy keeps its own book's values and the note says so.
// Run as a world macro (GM only). Ids are fixed, so rebuilding keeps links working.

const PACK_ID = 'The2ndChumming3e.sr3e-odm-hosts';
const IMG     = 'systems/The2ndChumming3e/styles/textures/data-host-default.webp';

// [name, code, value, access, control, index, files, slave, note?]
const CORE = [
  ['Aztlan',                 'Orange', 3, 8, 8, 6, 7, 7],
  ['California Free State',  'Green',  4, 6, 8, 6, 6, 7],
  ['Caribbean League — Cuba',          'Orange', 3, 8, 8, 7, 8, 7],
  ['Caribbean League — Grenada',       'Orange', 4, 8, 8, 8, 8, 8],
  ['Caribbean League — Jamaica',       'Green',  3, 6, 7, 6, 6, 6],
  ['Caribbean League — South Florida', 'Green',  2, 6, 7, 6, 6, 6],
  ['Caribbean League — Virgin Islands','Green',  2, 6, 7, 6, 6, 6, 'Shadowrun Matrix (p.161) gives Green-2/6/8/7/8/8.'],
  ['CAS',                    'Green',  3, 6, 8, 7, 8, 8],
  ['NAN — Algonkian-Manitou','Green',  4, 7, 8, 7, 6, 6],
  ['NAN — Athabaskan',       'Green',  3, 6, 8, 6, 6, 6],
  ['NAN — Pueblo',           'Orange', 4, 8, 8, 8, 8, 8, 'Shadowrun Matrix (p.160) gives Orange-5 for the Pueblo Council.'],
  ['NAN — Salish-Shidhe',    'Green',  3, 6, 8, 7, 6, 6],
  ['NAN — Sioux',            'Orange', 3, 7, 8, 8, 7, 7],
  ['NAN — Trans-Polar Aleut','Green',  2, 6, 6, 6, 6, 6],
  ['NAN — Ute',              'Orange', 3, 7, 8, 7, 7, 7],
  ['Québec',                 'Green',  2, 6, 8, 8, 7, 7],
  ['Tir Tairngire',          'Orange', 5, 7, 8, 8, 7, 7],
  ['Tsimshian',              'Orange', 5, 8, 8, 8, 8, 8, 'Shadowrun Matrix (p.160) gives Orange-4.'],
  ['UCAS',                   'Green',  4, 6, 8, 6, 6, 6],
];

const MTX = {
  'North American RTGs (MTX 160)': [
    ['California Free State — North (NA/CFS/NOC)', 'Green', 4, 5, 6, 6, 6, 6],
    ['California Free State — South (NA/CFS/SOC)', 'Green', 4, 6, 8, 6, 6, 7],
    ['CAS — Central (NA/CAS/CE)',   'Green', 3, 6, 8, 7, 8, 7],
    ['CAS — Gulf (NA/CAS/GU)',      'Green', 3, 6, 8, 6, 8, 8],
    ['CAS — Seaboard (NA/CAS/SB)',  'Green', 3, 6, 8, 7, 8, 8],
    ['CAS — Texas (NA/CAS/TX)',     'Green', 3, 7, 9, 7, 8, 8],
    ['Denver (NA/DEN)',             'Orange', 4, 8, 9, 7, 6, 6],
    ['NAN — Algonkian-Manitou (NA/ALM)', 'Green', 4, 7, 8, 7, 6, 6],
    ['NAN — Athabascan (NA/ATH)',        'Green', 3, 6, 8, 6, 6, 6],
    ['NAN — Pueblo Council (NA/PUE)',    'Orange', 5, 8, 8, 8, 8, 8, 'The core rulebook (p.203) gives Orange-4.'],
    ['NAN — Salish-Shidhe (NA/SLS)',     'Green', 3, 6, 8, 7, 6, 6],
    ['NAN — Sioux Nation (NA/SIO)',      'Orange', 3, 7, 8, 8, 7, 7],
    ['NAN — Trans-Polar Aleut (NA/TPA)', 'Green', 2, 6, 6, 6, 6, 6],
    ['NAN — Ute Nation (NA/UTE)',        'Orange', 3, 7, 8, 7, 7, 7],
    ['Québec (NA/QU)',              'Green', 2, 6, 8, 8, 7, 7],
    ['Tir Tairngire (NA/TT)',       'Orange', 5, 7, 8, 8, 7, 7],
    ['Tsimshian (NA/TS)',           'Orange', 4, 8, 8, 8, 8, 8, 'The core rulebook (p.203) gives Orange-5.'],
    ['UCAS — Midwest (NA/UCAS/MW)',       'Green', 4, 6, 7, 6, 6, 6],
    ['UCAS — Northeast (NA/UCAS/NE)',     'Green', 3, 6, 8, 6, 6, 6],
    ['UCAS — North Central (NA/UCAS/NC)', 'Green', 4, 6, 8, 6, 6, 6],
    ['UCAS — Seattle (NA/UCAS/SEA)',      'Green', 5, 6, 9, 6, 6, 6],
    ['UCAS — South (NA/UCAS/SO)',         'Green', 4, 7, 8, 6, 6, 6],
    ['UCAS — West (NA/UCAS/WE)',          'Green', 4, 6, 8, 6, 6, 6],
  ],
  'African and Asian RTGs (MTX 160)': [
    ['Asante Nation (AF/ASA)',            'Blue', 2, 3, 3, 3, 3, 3],
    ['Baule Empire (AF/BAU)',             'Blue', 3, 4, 5, 4, 3, 3],
    ['Canton Confederation (AS/CAN)',     'Green', 4, 6, 7, 5, 5, 5],
    ['Free City of Kronstadt (AS/KRO)',   'Orange', 3, 7, 6, 6, 6, 6],
    ['Guangxi (AS/GUA)',                  'Blue', 3, 4, 4, 4, 3, 2],
    ['Hong Kong (AS/HK)',                 'Orange', 6, 8, 9, 8, 7, 7],
    ['Korea (AS/KOR)',                    'Green', 3, 5, 7, 5, 5, 5],
    ['Manchuria (AS/MAN)',                'Green', 2, 5, 6, 4, 3, 4],
    ['Russia — East (AS/RUS/EAS)',        'Green', 2, 5, 4, 5, 5, 5],
    ['Russia — Moscow (AS/RUS/MOS)',      'Orange', 2, 7, 6, 5, 5, 6],
    ['Russia — Siberia (AS/RUS/SIB)',     'Green', 3, 4, 5, 4, 4, 3],
    ['Russia — Vladivostok (AS/RUS/VLA)', 'Orange', 4, 7, 8, 6, 7, 7],
    ['Yakut (AS/YAK)',                    'Blue', 2, 3, 3, 2, 2, 2],
  ],
  'Central and South American RTGs (MTX 161)': [
    ['Amazonia — Central (SA/AMA/CE)',    'Green', 6, 9, 8, 8, 8, 7],
    ['Amazonia — North (SA/AMA/NO)',      'Green', 4, 6, 6, 5, 5, 5],
    ['Amazonia — South (SA/AMA/SU)',      'Green', 6, 9, 10, 8, 8, 7],
    ['Amazonia — Venezuela (SA/AMA/VEN)', 'Green', 3, 4, 4, 3, 3, 4],
    ['Aztlan — Baja California (CA/AZ/BA)', 'Orange', 3, 8, 8, 5, 7, 7],
    ['Aztlan — Central (CA/AZ/CE)',       'Orange', 3, 8, 8, 5, 7, 7],
    ['Aztlan — North (CA/AZ/NO)',         'Orange', 5, 9, 8, 6, 7, 7],
    ['Aztlan — South (CA/AZ/SU)',         'Orange', 5, 9, 8, 6, 7, 7],
    ['Aztlan — Yucatan (CA/AZ/YU)',       'Orange', 3, 8, 7, 6, 7, 7],
    ['Caribbean League — Bermuda (CA/CL/BER)',       'Green', 2, 6, 6, 6, 6, 6],
    ['Caribbean League — Cuba (CA/CL/CU)',           'Orange', 3, 8, 8, 7, 8, 7],
    ['Caribbean League — Grenada (CA/CL/GR)',        'Orange', 4, 8, 8, 8, 8, 8],
    ['Caribbean League — Jamaica (CA/CL/JA)',        'Green', 3, 6, 7, 6, 6, 6],
    ['Caribbean League — South Florida (CA/CL/FLA)', 'Green', 2, 6, 7, 6, 6, 6],
    ['Caribbean League — Virgin Islands (CA/CL/VI)', 'Green', 2, 6, 8, 7, 8, 8, 'The core rulebook (p.203) gives Green-2/6/7/6/6/6.'],
    ['Peru (SA/PER)',                     'Orange', 4, 8, 7, 7, 7, 7],
  ],
  'European RTGs (MTX 161)': [
    ['Allied German States — Badensian Palatinate (EU/ADL/BP)', 'Green', 4, 6, 8, 6, 6, 6],
    ['Allied German States — Bavaria (EU/ADL/BAV)',             'Green', 4, 6, 7, 6, 6, 7],
    ['Allied German States — Berlin (EU/ADL/BER)',              'Orange', 4, 6, 8, 7, 7, 7],
    ['Allied German States — Brandenburg (EU/ADL/BRA)',         'Green', 3, 6, 8, 6, 6, 6],
    ['Allied German States — Duchy of Pomorya (EU/ADL/POM)',    'Orange', 5, 8, 10, 9, 9, 9],
    ['Allied German States — Franconia (EU/ADL/FRA)',           'Green', 3, 6, 8, 6, 6, 6],
    ['Allied German States — Free City of Hamburg (EU/ADL/HAM)','Orange', 4, 6, 8, 6, 7, 7],
    ['Allied German States — Greater Frankfurt (EU/ADL/GFR)',   'Green', 3, 6, 8, 6, 6, 6],
    ['Allied German States — Hessen-Nassau (EU/ADL/HN)',        'Green', 4, 6, 8, 6, 6, 6],
    ['Allied German States — Marienbad Council (EU/ADL/MAR)',   'Green', 2, 6, 7, 6, 6, 6],
    ['Allied German States — North German League (EU/ADL/NDB)', 'Green', 3, 6, 8, 6, 6, 6],
    ['Allied German States — Northrhine-Ruhr (EU/ADL/NR)',      'Green', 4, 6, 8, 6, 6, 6],
    ['Allied German States — Saxony (EU/ADL/SAX)',              'Green', 4, 6, 8, 7, 6, 6],
    ['Allied German States — Thüringen (EU/ADL/THU)',           'Green', 3, 6, 8, 6, 6, 6],
    ['Allied German States — Troll Kingdom of the Black Forest (EU/ADL/KSW)', 'Green', 3, 6, 8, 6, 7, 6],
    ['Allied German States — Westphalia (EU/ADL/WES)',          'Orange', 3, 6, 8, 6, 7, 7],
    ['Allied German States — Westrhine-Luxembourg (EU/ADL/WL)', 'Green', 4, 7, 8, 7, 6, 6],
    ['Allied German States — Württemberg (EU/ADL/WUR)',         'Green', 4, 6, 8, 6, 6, 6],
    ['Austria — Austria Central (EU/AUS/AC)', 'Green', 4, 8, 8, 6, 6, 7],
    ['Austria — Austria West (EU/AUS/AW)',    'Orange', 5, 8, 10, 7, 6, 6],
    ['Free State of Königsberg (EU/FSK)',     'Red', 4, 9, 8, 7, 9, 7],
    ['Great Britain (EU/UK)',                 'Orange', 5, 7, 8, 6, 7, 7],
    ['Portugal (EU/POR)',                     'Green', 3, 6, 7, 5, 6, 6],
    ['Swiss Confederation (EU/SE)',           'Orange', 5, 7, 9, 8, 7, 8],
    ['Swiss-French Confederation (EU/CSF)',   'Green', 3, 6, 6, 6, 6, 6],
    ['Tír na nÓg (EU/TNO)',                   'Red', 5, 9, 9, 7, 8, 8],
    ['United Netherlands (EU/NL)',            'Green', 4, 7, 7, 6, 6, 6],
    ['Vatican City (EU/VAT)',                 'Red', 6, 11, 9, 8, 7, 7],
  ],
};

const FOLDERS = [['North American RTGs — core rulebook (SR3 p.203)', CORE, 'SR3 p.203'],
  ...Object.entries(MTX).map(([k, rows]) => [`${k.replace(/ \(MTX \d+\)$/, '')} — Shadowrun Matrix`, rows, k.match(/MTX \d+/)[0]])];

let n = 0;
const HOSTS = [];
FOLDERS.forEach(([fname, rows, src], fi) => {
  for (const [name, code, sv, a, c, i, f, s, note] of rows) {
    const rating = `${code}-${sv}/${a}/${c}/${i}/${f}/${s}`;
    HOSTS.push({
      _id: `sr3eodmhost${String(n++).padStart(5, '0')}`,
      folder: `sr3eodmhostfld${String(fi).padStart(2, '0')}`,
      name: `RTG: ${name}`,
      type: 'host',
      img: IMG,
      system: {
        orthodoxSecurityCode: code, orthodoxSecurityValue: sv,
        orthodoxSubsystems: { access: a, control: c, index: i, files: f, slave: s },
        notes: [`Regional telecommunications grid, System Rating ${rating} (${src}).`,
                'An LTG usually has its parent RTG\'s ratings (SR3 p.202).', note].filter(Boolean).join('\n\n'),
      },
    });
  }
});

const pack = game.packs.get(PACK_ID);
if (!pack) {
  ui.notifications.error(`SR3E: Compendium pack "${PACK_ID}" not found. Fully restart Foundry first.`);
} else {
  let go = true;
  if (pack.index.size > 0) {
    go = false;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'Grids — Orthodox SR3: Rebuild' },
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
    for (const f of pack.folders.contents) await f.delete();
    for (const [fi, [fname]] of FOLDERS.entries())
      await Folder.create({ _id: `sr3eodmhostfld${String(fi).padStart(2, '0')}`, name: fname, type: 'Actor', sort: fi * 1000 }, { pack: PACK_ID, keepId: true });
    let made = 0, failed = 0;
    for (const data of HOSTS) {
      try {
        const tmp = await Actor.create(data, { renderSheet: false, keepId: true });
        await tmp.unsetFlag('The2ndChumming3e', 'isTemplate');   // pack documents carry no live/template flag
        await pack.importDocument(tmp, { keepId: true });
        await tmp.delete();
        made++;
      } catch (err) { failed++; console.error(`SR3E | Grid "${data.name}" failed:`, err); }
    }
    // A world actor can't carry a pack folder, so file each grid after the import.
    await Actor.updateDocuments(HOSTS.map(h => ({ _id: h._id, folder: h.folder })), { pack: PACK_ID });
    await pack.configure({ locked: true });
    ui.notifications[failed ? 'warn' : 'info'](`SR3E: ${made} grids built${failed ? ` — ${failed} failed (see console)` : ''}.`);
  }
}
