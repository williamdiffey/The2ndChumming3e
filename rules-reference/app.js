// Data loading, search, rule pages and lookup tables. Interactive tools live in tools.js.
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = v => esc(v).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const DB = {};
const FILES = ['rules', 'weapons', 'implants', 'gear', 'spells', 'powers', 'totems', 'vehicles', 'prompts', 'utilities', 'agents', 'decks', 'grids', 'pages'];

// Column labels: key -> label
const LAB = { src: 'Source', cat: 'Type', sub: 'Group', con: 'Conceal', reach: 'Reach', str: 'Strength min', dmg: 'Damage', ammo: 'Ammo', mode: 'Mode', rc: 'Recoil comp', blast: 'Blast', int: 'Intelligence', scat: 'Scatter', mount: 'Mount', rat: 'Rating', bal: 'Ballistic', imp: 'Impact', wt: 'Weight', av: 'Availability', cost: 'Cost', si: 'Street Index', leg: 'Legality', ess: 'Essence or Bio Index', ecu: 'Capacity units', type: 'Type', tgt: 'Target', dur: 'Duration', rng: 'Range', drain: 'Drain', env: 'Environment', adv: 'Advantages', dis: 'Disadvantages', hand: 'Handling', speed: 'Speed', accel: 'Accel', body: 'Body', armor: 'Armor', sig: 'Signature', auto: 'Autonav', pilot: 'Pilot', sensor: 'Sensor', cargo: 'Cargo', load: 'Load', seats: 'Seating', ch: 'Chassis', roll: 'Roll', tn: 'Target number', util: 'Helpful utility', ow: 'Overwatch if failed', mult: 'Multiplier', deg: 'Degrades', skills: 'Extra skills', utils: 'Utilities', abil: 'Special ability', mpcp: 'MPCP', fw: 'Firewall', resp: 'Response', mem: 'Memory (Mp)', io: 'Transfer (Mp)', sys: 'System', tier: 'Security', karma: 'Bonding Karma', vec: 'Vector', spd: 'Speed', add: 'Addiction', tol: 'Tolerance', edge: 'Edge', fix: 'Fix Factor', mod: 'Design rating', mag: 'Magnification', fx: 'Effect', cost2: 'Direct input price', limit: 'Transaction limit', raw: 'Raw form', refd: 'Refined form', rad: 'Radical form' };
const SHORT = { con: 'Conc', ess: 'Ess/BI', av: 'Avail', sub: 'Group', hand: 'Hand', auto: 'Auto', sensor: 'Sens', tn: 'TN', si: 'SI', leg: 'Legal', bal: 'Ball', util: 'Utility', ow: 'OW', mult: 'Mult', mem: 'Memory', io: 'I/O', sig: 'Sig' };

// Lookup tables: id -> {title, file, blurb, columns, group key, only}
const TABLES = {
  weapons: { t: 'Weapons and ammunition', g: 'Lookup', f: 'weapons', d: 'Consolidated from the Cannon Companion and Man and Machine tables.', c: ['dmg', 'mode', 'ammo', 'con', 'av', 'cost'], by: 'cat', note: 'Ammunition: Concealability drops by 1 per extra 10 rounds. Belted ammo adds rounds / 100 to Availability. CC 119.' },
  armor: { t: 'Armor and clothing', g: 'Lookup', f: 'gear', only: 'Armor', d: 'Ballistic and impact ratings.', c: ['bal', 'imp', 'con', 'wt', 'av', 'cost'], by: 'sub' },
  gear: { t: 'Gear', g: 'Lookup', f: 'gear', not: 'Armor', d: 'Electronics, security, medical, drugs, survival and magical goods.', c: ['fxs', 'con', 'av', 'cost', 'leg'], by: 'cat' },
  implants: { t: 'Cyberware and bioware', g: 'Lookup', f: 'implants', d: 'Bioware lists Bio Index in place of Essence.', c: ['ess', 'cost', 'av', 'leg'], by: 'cat', by2: 'sub', note: 'Grades: alpha is 80% Essence at x2 cost, beta 60% at x4, delta 50% at x8. Used cyberware is half price. M&M 45.' },
  spells: { t: 'Spells', g: 'Lookup', f: 'spells', d: 'All SR3 and Magic in the Shadows spells.', c: ['type', 'tgt', 'dur', 'rng', 'drain'], by: 'cat', by2: 'sub', note: 'M mana, P physical. W Willpower, B Body, I Intelligence, Q Quickness, F Force, OR Object Resistance, DT detection table (SR3 192). (R) resisted, (T) threshold, (V) voluntary, (RC) ranged attack. Duration I instant, S sustained, P permanent. Drain Power is half Force, rounded down, plus the modifier. SR3 162, 191; MitS 165.' },
  powers: { t: 'Adept powers', g: 'Lookup', f: 'powers', d: 'Cost in Power Points.', c: ['cost'], by: null },
  totems: { t: 'Totems, idols and loa', g: 'Lookup', f: 'totems', d: 'Bonuses are extra dice. SR3 163-166, MitS 152-163.', c: ['adv', 'dis'], by: 'sub' },
  vehicles: { t: 'Vehicles and drones', g: 'Lookup', f: 'vehicles', d: 'All models with a table entry in Rigger 3 Revised.', c: ['hand', 'speed', 'accel', 'body', 'armor', 'sig', 'pilot', 'cost'], by: 'cat', note: 'Seating: number of bucket seats, b bench, m motorcycle, e ejection. PS marks space used by patients or crew. Fuel, economy, entry points, set-up time and take-off type are not listed here; see the R3 page.' },
  prompts: { t: 'Matrix prompts', g: 'Matrix', f: 'prompts', d: 'Every action a decker can take, by node.', c: ['roll', 'tn', 'util', 'ow'], by: 'sub' },
  utilities: { t: 'Utilities and protocols', g: 'Matrix', f: 'utilities', d: 'Size is Rating x Rating x Multiplier. MD 33.', c: ['mult', 'deg'], by: 'sub' },
  agents: { t: 'IC agents', g: 'Matrix', f: 'agents', d: 'All have Computer and Cybercombat at their rating. MD 36.', c: ['mult', 'utils', 'abil'], by: 'sub' },
  decks: { t: 'Cyberdecks and commlinks', g: 'Matrix', f: 'decks', d: 'Stock models by era.', c: ['mpcp', 'fw', 'resp', 'mem', 'av', 'cost'], by: 'sub', note: 'All decks have Legality 4P-S. MD 35. Two printed prices do not match the component prices on MD 33: Allegiance Sigma (parts total 23,200¥) and Shiawase Cyber-X (parts total 325,600¥).' },
  grids: { t: 'Regional grids', g: 'Matrix', f: 'grids', d: 'Sys/Sec for each RTG. MD 34.', c: ['sys', 'tier'], by: 'sub' }
};
const TOOLS = {
  screen: { t: 'GM screen', d: 'The most-used tables on one page.' },
  initiative: { t: 'Initiative tracker', d: 'Rolls, passes and wounds.' },
  host: { t: 'Host builder', d: 'Nodes, security sheaf and Overwatch.' },
  deck: { t: 'Deck builder', d: 'Limits, memory and price.' },
  planner: { t: 'Character planner', d: 'Priorities, Attributes, pools and budget.' },
  finder: { t: 'Book page finder', d: 'Where a topic sits in each book.' }
};
const GROUPS = ['Core', 'Characters', 'Combat', 'Magic', 'Matrix', 'Orthodox Matrix', 'Rigging', 'Running the shadows', 'Lookup', 'Tools'];

function sections() {
  const out = {};
  GROUPS.forEach(g => out[g] = []);
  DB.rules.forEach(p => out[p.g].push([p.id, p.t]));
  Object.entries(TABLES).forEach(([id, t]) => out[t.g].push([id, t.t]));
  Object.entries(TOOLS).forEach(([id, t]) => out.Tools.push([id, t.t]));
  return out;
}

// ---- rules ----
const secId = (p, i) => `${p.id}-${i + 1}`;
const refTag = r => r ? ` <span class="ref">${esc(r)}</span>` : '';
function block(b) {
  if (b.k === 'p') return `<p>${md(b.x)}${refTag(b.r)}</p>`;
  if (b.k === 'u' || b.k === 'o') { const t = b.k === 'u' ? 'ul' : 'ol'; return `<${t}>${b.x.map((x, i) => `<li>${md(x)}${refTag(b.r[i])}</li>`).join('')}</${t}>`; }
  const [h, ...r] = b.x, last = h[h.length - 1] === 'Page' ? h.length - 1 : -1;
  return `<div class="scroll"><table><thead><tr>${h.map(x => `<th>${md(x)}</th>`).join('')}</tr></thead><tbody>${r.map(row => `<tr>${row.map((x, i) => `<td${i === last ? ' class="ref"' : ''}>${md(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${b.r ? `<p class="src">${esc(b.r)}</p>` : ''}`;
}
const secHtml = (p, s, i, lvl = 2) => `<section class="sec" id="${secId(p, i)}"><header><h${lvl}>${esc(s.h)}</h${lvl}></header>${s.b.map(block).join('')}</section>`;
function rulePage(p, at) {
  $('#main').innerHTML = `<div class="head"><h1>${esc(p.t)}</h1><p>${esc(p.d)}</p></div>
  <div class="toc">${p.s.map((s, i) => `<a href="#${secId(p, i)}">${esc(s.h)}</a>`).join('')}</div>
  <div class="cols">${p.s.map((s, i) => secHtml(p, s, i)).join('')}</div>`;
  if (at) { const e = document.getElementById(at); if (e) { e.scrollIntoView(); e.classList.add('flash'); setTimeout(() => e.classList.remove('flash'), 1400); } }
}
const getSec = (pid, h) => { const p = DB.rules.find(x => x.id === pid), i = p.s.findIndex(s => s.h.startsWith(h)); return i < 0 ? '' : secHtml(p, p.s[i], i, 3); };

// ---- lookup tables ----
const money = v => { const m = /^([\d,.]+)¥$/.exec(v || ''); return m ? +m[1].replace(/,/g, '') : null; };
function sortVal(d, k) {
  const v = d[k]; if (v == null || v === '—') return null;
  const m = /^-?[\d,]*\.?\d+/.exec(String(v)); return m && k !== 'n' ? +m[0].replace(/,/g, '') : String(v).toLowerCase();
}
function rowsOf(t) { return DB[t.f].filter(d => (!t.only || d.cat === t.only) && (!t.not || d.cat !== t.not)); }
const TS = {}; // remembered filters per table for this visit
function tablePage(id) {
  const t = TABLES[id], all = rowsOf(t), st = TS[id] ||= { q: '', g: '', s: '', sort: '', dir: 1, n: 120 };
  const cats = t.by ? [...new Set(all.map(d => d[t.by]))] : [];
  $('#main').innerHTML = `<div class="head"><h1>${esc(t.t)}</h1><p>${esc(t.d)}</p></div>
  ${cats.length ? `<div class="chips" id="chips">${['', ...cats].map(c => `<button type="button" data-g="${esc(c)}">${esc(c || 'All')}</button>`).join('')}</div>` : ''}
  <div class="filters"><input id="tf" type="search" placeholder="Filter this list" aria-label="Filter this list" value="${esc(st.q)}">${t.by2 ? '<select id="ts" aria-label="Group"></select>' : ''}</div>
  <p class="count" id="tc" aria-live="polite"></p><div class="list"><table><thead id="th"></thead><tbody id="tb"></tbody></table></div>
  <button type="button" id="tm" class="more">Show more</button>${t.note ? `<p class="foot">${esc(t.note)}</p>` : ''}`;
  const cell = (d, k) => {
    if (k === 'fxs') return '';
    const v = (k === 'src' ? d.ref && d.fx ? d.src + '; ' + d.ref : d.src : d[k]) ?? '—', wide = ['adv', 'dis', 'utils', 'roll', 'drain'].includes(k);
    return `<td data-l="${esc(SHORT[k] || LAB[k])}"${['adv', 'dis', 'utils'].includes(k) ? ' data-w' : ''} class="${k === 'src' ? 'num ref' : wide ? '' : 'num'}">${esc(v)}</td>`;
  };
  const cols = [...t.c.filter(k => k !== 'fxs'), 'src'];
  function draw() {
    const words = st.q.toLowerCase().split(/\s+/).filter(Boolean);
    let L = all.filter(d => (!st.g || d[t.by] === st.g) && (!st.s || d[t.by2] === st.s) && words.every(w => hay(d).includes(w)));
    if (st.sort) L = [...L].sort((a, b) => { const x = sortVal(a, st.sort), y = sortVal(b, st.sort); if (x == null) return y == null ? 0 : 1; if (y == null) return -1; return (typeof x === typeof y ? (x < y ? -1 : x > y ? 1 : 0) : typeof x === 'number' ? -1 : 1) * st.dir; });
    $('#th').innerHTML = `<tr>${['n', ...cols].map(k => `<th aria-sort="${st.sort === k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-s="${k}">${esc(k === 'n' ? 'Name' : SHORT[k] || LAB[k])}${st.sort === k ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`).join('')}</tr>`;
    $('#tb').innerHTML = L.slice(0, st.n).map(d => `<tr data-i="${DB[t.f].indexOf(d)}"><td><button type="button" class="nm">${esc(d.n)}</button><small>${esc(d.fx || (t.by2 || t.by === 'cat' ? d.sub : ''))}</small></td>${cols.map(k => cell(d, k)).join('')}</tr>`).join('') || '<tr><td>No match. Try fewer words.</td></tr>';
    $('#tc').textContent = `${L.length} of ${all.length}`;
    $('#tm').hidden = L.length <= st.n;
    document.querySelectorAll('#chips button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === st.g));
    if (t.by2) { const o = [...new Set(all.filter(d => !st.g || d[t.by] === st.g).map(d => d[t.by2]))]; $('#ts').innerHTML = `<option value="">All groups</option>${o.map(x => `<option ${x === st.s ? 'selected' : ''}>${esc(x)}</option>`).join('')}`; }
    exportRows = L;
  }
  $('#tf').oninput = e => { st.q = e.target.value; st.n = 120; draw(); };
  if (t.by2) $('#ts').onchange = e => { st.s = e.target.value; draw(); };
  if (cats.length) $('#chips').onclick = e => { const b = e.target.closest('button'); if (b) { st.g = b.dataset.g; st.s = ''; st.n = 120; draw(); } };
  $('#th').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.s; st.dir = st.sort === k ? -st.dir : 1; st.sort = k; draw(); };
  $('#tb').onclick = e => { const r = e.target.closest('tr[data-i]'); if (r) openCard(DB[t.f][+r.dataset.i]); };
  $('#tm').onclick = () => { st.n += 200; draw(); };
  draw();
}
let exportRows = null;
addEventListener('claude:export', e => { if (exportRows && $('#tb')) e.detail.setRows('#tb', exportRows.map(d => Object.fromEntries([['Name', d.n], ...Object.keys(d).filter(k => LAB[k]).map(k => [LAB[k], d[k]])]))); });
const HAY = new WeakMap();
const hay = d => { let h = HAY.get(d); if (!h) { h = Object.entries(d).filter(([k]) => ['n', 'cat', 'sub', 'fx', 'adv', 'dis', 'abil', 'utils', 'dmg', 'mode', 'util'].includes(k)).map(x => x[1]).join(' ').toLowerCase(); HAY.set(d, h); } return h; };

// ---- detail card ----
function openCard(d) {
  const skip = ['n', 'fx', 'src', 'ref', 'cat', 'sub'], drain = d.drain && /Damage Level/.test(d.drain) ? '<p class="foot">Damage Level is chosen by the caster and shifts as shown.</p>' : '';
  $('#card').innerHTML = `<h2>${esc(d.n)}</h2><p class="count">${esc([...new Set([d.cat, d.sub])].filter(Boolean).join(', '))}</p>${d.fx ? `<p class="fx">${esc(d.fx)}</p>` : ''}
  <dl>${Object.keys(d).filter(k => !skip.includes(k) && LAB[k]).map(k => `<dt>${esc(LAB[k])}</dt><dd>${esc(d[k])}</dd>`).join('')}<dt>Table</dt><dd class="ref">${esc(d.src)}</dd>${d.ref ? `<dt>Rules text</dt><dd class="ref">${esc(d.ref)}</dd>` : ''}</dl>${drain}
  ${d.mult ? sizeTable(d.mult) : ''}<div class="row"><button type="button" id="cx" class="go">Close</button></div>`;
  $('#cx').onclick = () => $('#card').close();
  $('#card').showModal();
}
const progRate = r => r < 4 ? [100, '2/7 days', 1] : r < 7 ? [200, '4/7 days', 1.5] : r < 10 ? [500, '8/14 days', 2] : [1000, '16/30 days', 3];
const sizeTable = m => `<div class="scroll"><table><thead><tr><th>Rating</th><th>Size (Mp)</th><th>Cost</th><th>Avail</th></tr></thead><tbody>${[...Array(10)].map((_, i) => { const r = i + 1, s = r * r * m, p = progRate(r); return `<tr><td>${r}</td><td>${s.toLocaleString('en')}</td><td>${(s * p[0]).toLocaleString('en')}¥</td><td>${p[1]}</td></tr>`; }).join('')}</tbody></table></div>`;
$('#card').addEventListener('click', e => { if (e.target.id === 'card') $('#card').close(); });

// ---- search ----
let INDEX = [];
function buildIndex() {
  DB.rules.forEach(p => {
    INDEX.push({ k: 'Rules', n: p.t, s: p.d, h: (p.t + ' ' + p.d).toLowerCase(), go: p.id, w: 18 });
    p.s.forEach((s, i) => INDEX.push({ k: 'Rules', n: s.h, s: `${p.t}${s.r ? ', ' + s.r : ''}`, h: (s.h + ' ' + p.t + ' ' + JSON.stringify(s.b.map(b => b.x))).toLowerCase(), go: secId(p, i), w: 22 }));
  });
  Object.entries(TABLES).forEach(([id, t]) => {
    INDEX.push({ k: 'Sections', n: t.t, s: t.d, h: (t.t + ' ' + t.d).toLowerCase(), go: id, w: 1 });
    rowsOf(t).forEach(d => INDEX.push({ k: t.t, n: d.n, s: line(d), h: hay(d), d, w: 4 }));
  });
  Object.entries(TOOLS).forEach(([id, t]) => INDEX.push({ k: 'Sections', n: t.t, s: t.d, h: (t.t + ' ' + t.d).toLowerCase(), go: id, w: 1 }));
  DB.pages.forEach(d => INDEX.push({ k: 'Book pages', n: d.n, s: `${d.b} ${d.p}${d.old ? ', Orthodox Matrix rules' : ''}`, h: d.n.toLowerCase(), w: -30 }));
}
const line = d => [d.dmg, d.mode, d.bal && `${d.bal}/${d.imp}`, d.ess && `Ess/BI ${d.ess}`, d.drain && `Drain ${d.drain}`, d.roll && `${d.roll} vs ${d.tn}`, d.hand && `Handling ${d.hand}, Speed ${d.speed}`, d.mpcp && `MPCP ${d.mpcp}`, d.sys && `System ${d.sys}, ${d.tier}`, d.adv, d.mult && `Multiplier ${d.mult}`, d.cost].filter(Boolean).join(' · ');
function search(q) {
  q = q.trim().toLowerCase(); if (q.length < 2) return [];
  const words = q.split(/\s+/), out = [];
  for (const e of INDEX) {
    if (!words.every(w => e.h.includes(w))) continue;
    const n = e.n.toLowerCase();
    let s = e.w + (n === q ? 100 : n.startsWith(q) ? 50 : (' ' + n).includes(' ' + q) ? 35 : n.includes(q) ? 20 : words.every(w => n.includes(w)) ? 18 : words.some(w => n.includes(w)) ? 8 : 0);
    s -= n.length / 40; out.push([s, e]);
  }
  return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
let hits = [], cur = -1;
function showResults() {
  const q = $('#q').value, R = $('#results');
  if (q.trim().length < 2) { R.hidden = true; return; }
  const found = search(q), by = new Map(); hits = []; cur = -1;
  found.forEach(e => { if (!by.has(e.k)) by.set(e.k, []); by.get(e.k).push(e); });
  R.innerHTML = [...by].map(([k, L]) => `<h3>${esc(k)}${L.length > 6 ? ` (${L.length})` : ''}</h3>${L.slice(0, 6).map(e => { hits.push(e); return `<button type="button" data-h="${hits.length - 1}">${esc(e.n)}<small>${esc(e.s)}</small></button>`; }).join('')}`).join('') || '<p class="none">No match. Try a shorter word.</p>';
  R.hidden = false; R.scrollTop = 0;
}
function pick(e) {
  if (e.d) openCard(e.d);
  else if (e.go) { $('#results').hidden = true; $('#q').blur(); location.hash === '#' + e.go ? route() : location.hash = e.go; }
}
$('#q').addEventListener('input', showResults);
$('#q').addEventListener('focus', showResults);
$('#q').addEventListener('keydown', e => {
  const b = [...document.querySelectorAll('#results button')];
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, Math.min(b.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); b.forEach((x, i) => x.classList.toggle('on', i === cur)); b[cur]?.scrollIntoView({ block: 'nearest' }); }
  if (e.key === 'Enter' && hits.length) { e.preventDefault(); pick(hits[Math.max(cur, 0)]); }
  if (e.key === 'Escape') { $('#results').hidden = true; $('#q').blur(); }
});
$('#results').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(hits[+b.dataset.h]); });
document.addEventListener('click', e => { if (!e.target.closest('.find') && !e.target.closest('dialog')) $('#results').hidden = true; });
document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && !$('#card').open) { e.preventDefault(); $('#q').focus(); $('#q').select(); } });

// ---- home, screen, finder ----
function home() {
  const S = sections();
  $('#main').innerHTML = `<div class="hero"><h1>Shadowrun 3e reference</h1><p>Core rules, six sourcebooks and both Matrix rulesets, Orthodox and the Matrix Defragged, in one search. Every rule shows its book and page.</p></div>
  <div class="quick">${getSec('ranged', 'Attack modifiers')}${getSec('damage', 'Condition levels')}${getSec('mx-basics', 'Matrix rolls')}</div>
  <div class="map">${Object.entries(S).map(([g, L]) => `<section><h2>${esc(g)}</h2>${L.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</section>`).join('')}</div>
  <p class="foot">SR3 core rules. CC Cannon Companion. M&amp;M Man and Machine. MitS Magic in the Shadows. R3 Rigger 3 Revised. MJLBB Mr. Johnson's Little Black Book. MD The Matrix Defragged. MTX Shadowrun Matrix (Orthodox Matrix sourcebook). Rules are condensed from the pages shown; the books settle disputes.</p>
  <p class="foot">Unofficial fan reference, not affiliated with or endorsed by the rights holders. Shadowrun is a registered trademark of The Topps Company, Inc., and the Shadowrun rules, setting and books are the copyright of The Topps Company, Inc. and its licensees, currently Catalyst Game Labs. The Matrix Defragged belongs to its author(s) and publisher. The summaries here are written in our own words for reference at the table and are intended as fair use; they are no substitute for the books, which you need to play.</p>`;
}
function screenPage() {
  const L = [['combat-turn', 'Turn order'], ['combat-turn', 'Order inside'], ['combat-turn', 'Actions'], ['ranged', 'Attack steps'], ['melee', 'Melee steps'], ['ranged', 'Ranges'], ['ranged', 'Attack modifiers'], ['ranged', 'Visibility'], ['ranged', 'Firing modes'], ['ranged', 'Dodge'], ['melee', 'Melee modifiers'], ['damage', 'Condition levels'], ['damage', 'First aid'], ['explosives', 'Grenades'], ['explosives', 'Barrier Ratings'], ['basics', 'Difficulty'], ['basics', 'Defaulting'], ['perception', 'Perception'], ['skills', 'Social'], ['sorcery', 'Casting'], ['sorcery', 'Target number'], ['conjuring', 'Conjuring Drain'], ['conjuring', 'Spirit stats'], ['mx-basics', 'Matrix rolls'], ['mx-basics', 'Security tiers'], ['mx-basics', 'Matrix modifiers'], ['mx-hacking', 'Overwatch'], ['mx-hacking', 'Cybercombat'], ['mx-hacking', 'Dumpshock'], ['rigging', 'Vehicle combat turn'], ['rigging', 'Driving Test'], ['rigging', 'Crashes'], ['rigging', 'Shooting'], ['drones', 'Sensor Test']];
  $('#main').innerHTML = `<div class="head"><h1>GM screen</h1><p>The most-used tables on one page.</p></div><div class="cols">${L.map(([p, h]) => getSec(p, h)).join('')}</div>`;
}
const FS = { q: '', b: '' };
function finderPage() {
  const books = ['SR3', 'CC', 'M&M', 'MitS', 'R3', 'MJLBB', 'MD'];
  $('#main').innerHTML = `<div class="head"><h1>Book page finder</h1><p>Built from the contents pages and indexes. R3 entries are chapter topics.</p></div>
  <div class="chips" id="fb">${['', ...books].map(b => `<button type="button" data-g="${esc(b)}">${esc(b || 'All')}</button>`).join('')}</div>
  <div class="filters"><input id="ff" type="search" placeholder="Topic, such as addiction" aria-label="Topic" value="${esc(FS.q)}"></div><p class="count" id="fc" aria-live="polite"></p><div class="list"><table><thead><tr><th>Topic</th><th>Book</th><th>Page</th></tr></thead><tbody id="fl"></tbody></table></div>`;
  const draw = () => {
    const w = FS.q.toLowerCase().split(/\s+/).filter(Boolean), L = DB.pages.filter(d => (!FS.b || d.b === FS.b) && w.every(x => d.n.toLowerCase().includes(x)));
    $('#fc').textContent = `${L.length} entries${L.length > 200 ? ', first 200 shown' : ''}`;
    $('#fl').innerHTML = L.slice(0, 200).map(d => `<tr><td>${esc(d.n)}${d.old ? '<small>Orthodox Matrix rules (the Matrix Defragged replaces these if you use it)</small>' : ''}</td><td data-l="Book">${esc(d.b)}</td><td data-l="Page">${d.p}</td></tr>`).join('');
    document.querySelectorAll('#fb button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === FS.b));
  };
  $('#ff').oninput = e => { FS.q = e.target.value; draw(); };
  $('#fb').onclick = e => { const b = e.target.closest('button'); if (b) { FS.b = b.dataset.g; draw(); } };
  draw();
}

// ---- routing ----
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home', base = h.replace(/-\d+$/, '');
  exportRows = null; $('#results').hidden = true;
  const p = DB.rules.find(x => x.id === h) || DB.rules.find(x => x.id === base);
  const id = p ? p.id : h;
  if (p) rulePage(p, h !== p.id ? h : null);
  else if (TABLES[h]) tablePage(h);
  else if (h === 'screen') screenPage();
  else if (h === 'finder') finderPage();
  else if (TOOLS[h]) Tools[h]();
  else home();
  if (!p || h === p.id) scrollTo(0, 0);
  document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#nav').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false');
}
$('#menu').onclick = () => { const o = $('#nav').classList.toggle('open'); $('#menu').setAttribute('aria-expanded', o); if (o) scrollTo(0, 0); };

async function boot(hot) {
  try {
    await Promise.all(FILES.map(async f => { const r = await fetch(`data/${f}.json`); if (!r.ok) throw Error(f); DB[f] = await r.json(); }));
  } catch (e) { $('#main').innerHTML = '<p class="warn">The reference data did not load. Reload the page.</p>'; return; }
  loadState(hot);
  buildIndex();
  $('#nav').innerHTML = `<a href="#home">Start</a>` + Object.entries(sections()).map(([g, L]) => `<b>${esc(g)}</b>${L.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}`).join('');
  addEventListener('hashchange', route);
  route();
}
window.claude?.hot?.snapshot?.(() => State);
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
