// Interactive tools. State is saved in this browser only.
const KEY = 'sr3-ref-v1';
const TIERS = ['Ivory', 'Blue', 'Green', 'Orange', 'Red', 'Black', 'Ultraviolet'];
const fresh = () => ({
  init: { pass: 1, turn: 1, L: [{ n: 'Street samurai', r: 6, d: 3, w: 0, s: 0 }, { n: 'Mage', r: 4, d: 1, w: 0, s: 0 }, { n: 'Guard', r: 4, d: 1, w: 0, s: 0 }] },
  host: { n: 'Sample corp office', sys: 6, tier: 2, main: false, ow: 0, nodes: [{ t: 'SAN', n: 'Public lobby', p: 0 }, { t: 'SPU', n: 'Staff calendar', p: 1 }, { t: 'DS', n: 'Project files', p: 1 }, { t: 'SN', n: 'Cameras and maglocks', p: 1 }, { t: 'CPU', n: 'Core', p: 1 }], sheaf: [[['System Sweep', 0]], [['Authenticator', 4]], [['Alert', 0]], [], [['Barrier', 6], ['Tracker', 4]], [['System Sweep', 0]], [['Alert', 0], ['Crippler', 6]], [], [['Gemini', 4]]] },
  deck: { n: 'Custom deck', m: 6, f: 3, r: 1, wifi: false, int: 5, p: [['Exploit', 4], ['Analyze', 4], ['Attack, Moderate', 5], ['Read/Write', 4]] },
  char: { n: '', race: 'Human', mag: 'None', pr: { Race: 'E', Magic: 'D', Attributes: 'B', Skills: 'C', Resources: 'A' }, at: { Body: 4, Quickness: 5, Strength: 4, Charisma: 3, Intelligence: 5, Willpower: 5 }, sk: [], it: [] }
});
let State = fresh();
function loadState(hot) {
  let s = hot && hot.init ? hot : null;
  if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch { }
  if (s) State = { ...fresh(), ...s };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(State)); } catch { } }
const n0 = (v, a, b) => Math.max(a, Math.min(b, Math.floor(+v) || 0));
const fmt = v => Math.round(v).toLocaleString('en');
const opts = (L, v) => L.map(x => { const [k, t] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`; }).join('');
const headT = (t, d) => `<div class="head"><h1>${t}</h1><p>${d}</p></div>`;
const wmod = b => b >= 10 ? 9 : b >= 6 ? 3 : b >= 3 ? 2 : b >= 1 ? 1 : 0;

const Tools = {
  // ---------- initiative ----------
  initiative() {
    const S = State.init, cut = (S.pass - 1) * 10;
    $('#main').innerHTML = headT('Initiative tracker', 'Reaction + dice. Subtract 10 each pass. SR3 103-104. Wounds lower the score. SR3 126.') +
      `<div class="stats"><div><span>Turn</span><b class="big">${S.turn}</b></div><div><span>Pass</span><b class="big">${S.pass}</b></div></div>
      <div class="row" style="margin:14px 0"><button id="ir" class="go">Roll new turn</button><button id="ip">Next pass</button><button id="ia">Add character</button><button id="ic">Clear all</button></div>
      <div class="list scroll"><table><thead><tr><th>Name</th><th>Reaction</th><th>Dice</th><th>Rolled</th><th>Wound boxes</th><th>Acts on</th><th></th></tr></thead><tbody id="il"></tbody></table></div>`;
    const now = c => c.s ? c.s - wmod(c.w) - cut : 0;
    const draw = () => {
      const top = Math.max(...S.L.map(now), 0);
      $('#il').innerHTML = S.L.map((c, i) => ({ c, i })).sort((a, b) => now(b.c) - now(a.c)).map(({ c, i }) => `<tr class="${now(c) > 0 && now(c) === top ? 'act' : ''}" style="cursor:default"><td><input data-i="${i}" data-k="n" value="${esc(c.n)}" aria-label="Name"></td><td data-l="Reaction"><input type="number" min="0" max="60" data-i="${i}" data-k="r" value="${c.r}" aria-label="Reaction"></td><td data-l="Dice"><input type="number" min="1" max="8" data-i="${i}" data-k="d" value="${c.d}" aria-label="Initiative dice"></td><td data-l="Rolled"><input type="number" min="0" max="99" data-i="${i}" data-k="s" value="${c.s}" aria-label="Rolled score"></td><td data-l="Wounds"><input type="number" min="0" max="10" data-i="${i}" data-k="w" value="${c.w}" aria-label="Wound boxes"></td><td data-l="Acts on"><b class="big">${c.w >= 10 ? 'Down' : now(c) > 0 ? now(c) : '—'}</b></td><td><button class="x" data-x="${i}" aria-label="Remove ${esc(c.n)}">✕</button></td></tr>`).join('');
      save();
    };
    $('#il').onchange = e => { const { i, k } = e.target.dataset; S.L[i][k] = k === 'n' ? e.target.value : n0(e.target.value, k === 'd' ? 1 : 0, 99); draw(); };
    $('#il').onclick = e => { const x = e.target.closest('[data-x]'); if (x) { S.L.splice(+x.dataset.x, 1); draw(); } };
    $('#ir').onclick = () => { S.L.forEach(c => { c.s = c.r; for (let i = 0; i < c.d; i++) c.s += 1 + Math.floor(Math.random() * 6); }); if (S.rolled) S.turn++; S.rolled = true; S.pass = 1; Tools.initiative(); };
    $('#ip').onclick = () => { S.pass++; Tools.initiative(); };
    $('#ia').onclick = () => { S.L.push({ n: 'New', r: 4, d: 1, w: 0, s: 0 }); draw(); };
    $('#ic').onclick = () => { State.init = { pass: 1, turn: 1, L: [] }; Tools.initiative(); };
    draw();
  },

  // ---------- host builder ----------
  host() {
    const S = State.host, ag = Object.fromEntries(DB.agents.map(a => [a.n, a]));
    const size = ([n, r]) => n === 'Alert' || n === 'System Sweep' ? 100 : r * r * (n === 'Barrier' ? 3 : ag[n] ? ag[n].mult : 0);
    const label = ([n, r]) => r ? `${n}-${r}` : n;
    const all = S.sheaf.flat(), used = all.reduce((a, x) => a + size(x), 0), cap = S.sys * 500;
    const warn = [];
    if (!S.main && used > cap) warn.push(`The sheaf uses ${fmt(used)} Mp of ${fmt(cap)}. Remove IC or add Mainframe Support. MD 24.`);
    if (!S.main && all.some(x => ag[x[0]] && ag[x[0]].sub !== 'White')) warn.push('Gray and Black IC need the Mainframe Support Module. MD 24.');
    if (all.filter(x => x[0] === 'Alert').length > 2) warn.push('Two Alerts is the limit. MD 25.');
    if (all.filter(x => x[0] === 'System Sweep').length > 2) warn.push('Two System Sweeps is the limit. MD 25.');
    const alerts = S.sheaf.slice(0, S.ow).flat().filter(x => x[0] === 'Alert').length;
    const cpu = S.sys + S.sheaf.slice(0, S.ow).flat().filter(x => x[0] === 'Barrier').reduce((a, x) => a + Math.floor(x[1] / 2), 0);
    $('#main').innerHTML = headT('Host builder', 'Matrix Defragged hosts. Fill the sheaf picks IC at random within the limits; the mix is a tool choice, not a rule.') + `
    <div class="row" style="margin-bottom:16px"><label class="f">Name<input id="hn" value="${esc(S.n)}"></label><label class="f">System Rating<input id="hs" type="number" min="1" max="15" value="${S.sys}"></label><label class="f">Security tier<select id="ht">${opts(TIERS.map((t, i) => [i, `${t} (${i})`]), S.tier)}</select></label><label class="c"><input id="hm" type="checkbox" ${S.main ? 'checked' : ''}>Mainframe Support</label><button id="hg" class="go">Fill the sheaf</button><button id="hc">Copy as text</button></div>
    <div class="stats"><div><span>Hacking TN, MD 23, 25</span><b class="big">${S.sys + 2 * alerts}</b></div><div><span>Successes to hack, MD 12, 23</span><b class="big">${Math.max(S.tier, 1)}</b></div><div><span>CPU barrier, MD 18</span><b class="big">${cpu}</b></div><div><span>Dumpshock, MD 27</span><b class="big">${S.sys}S</b></div><div><span>Sheaf size, MD 24</span><b class="big">${fmt(used)}${S.main ? '' : ' / ' + fmt(cap)}</b></div></div>
    ${warn.map(w => `<p class="warn">${esc(w)}</p>`).join('')}<p id="hx" class="count" aria-live="polite"></p>
    <div class="two"><section class="sec"><header><h2>Overwatch</h2><span class="ref">MD 23</span></header><p>Tap a box to set the decker's total.</p><div class="track" id="ho">${[...Array(10)].map((_, i) => `<button type="button" data-o="${i + 1}" aria-pressed="${i < S.ow}" aria-label="Overwatch ${i + 1}">${i === 9 ? 'C' : i + 1}</button>`).join('')}</div>
    ${S.ow >= 10 ? '<p class="warn">Convergence. The host may dump the user, record the icon and location, and send security. MD 24.</p>' : ''}
    <div id="hl">${S.sheaf.map((st, i) => `<div class="step ${S.ow === i + 1 ? 'on' : ''}"><b>Step ${i + 1}</b><div class="row">${st.map((x, j) => `<span class="tag">${esc(label(x))}<button data-rm="${i},${j}" aria-label="Remove ${esc(label(x))}">✕</button></span>`).join('')}<button data-add="${i}" aria-label="Add to step ${i + 1}">Add</button></div></div>`).join('')}</div></section>
    <section class="sec"><header><h2>System map</h2><span class="ref">MD 6, 18-22</span></header>${hostMap(S)}<div id="hd">${S.nodes.map((n, i) => `<div class="row" style="margin-top:6px"><select data-i="${i}" data-k="t" aria-label="Node type" style="width:90px">${opts(['SAN', 'SPU', 'DS', 'SN', 'CPU'], n.t)}</select><input data-i="${i}" data-k="n" value="${esc(n.n)}" aria-label="Contents" style="flex:1 1 140px"><select data-i="${i}" data-k="p" aria-label="Access">${opts([[0, 'Public'], [1, 'Private']], n.p)}</select><button class="x" data-x="${i}" aria-label="Remove node">✕</button></div>`).join('')}</div><button id="ha" style="margin-top:10px">Add node</button></section></div>`;
    const re = () => { save(); const y = scrollY; Tools.host(); scrollTo(0, y); };
    $('#hn').onchange = e => { S.n = e.target.value; save(); };
    $('#hs').onchange = e => { S.sys = n0(e.target.value, 1, 15); re(); };
    $('#ht').onchange = e => { S.tier = +e.target.value; re(); };
    $('#hm').onchange = e => { S.main = e.target.checked; re(); };
    $('#ho').onclick = e => { const o = +e.target.dataset.o; if (o) { S.ow = S.ow === o ? o - 1 : o; re(); } };
    $('#hd').onchange = e => { const { i, k } = e.target.dataset; S.nodes[i][k] = k === 'p' ? +e.target.value : e.target.value; re(); };
    $('#hd').onclick = e => { const x = e.target.closest('[data-x]'); if (x) { S.nodes.splice(+x.dataset.x, 1); re(); } };
    $('#ha').onclick = () => { S.nodes.push({ t: 'DS', n: 'New data store', p: 1 }); re(); };
    $('#hl').onclick = e => {
      const r = e.target.closest('[data-rm]'), a = e.target.closest('[data-add]');
      if (r) { const [i, j] = r.dataset.rm.split(',').map(Number); S.sheaf[i].splice(j, 1); re(); }
      if (a) {
        const i = +a.dataset.add, L = ['Alert', 'System Sweep', 'Barrier', ...DB.agents.map(x => x.n)];
        $('#card').innerHTML = `<h2>Add to step ${i + 1}</h2><div class="row"><label class="f">Entry<select id="aw">${opts(L.map(x => [x, ag[x] ? `${x} (${ag[x].sub})` : x]), 'Alert')}</select></label><label class="f">Rating<input id="ar" type="number" min="1" max="12" value="${Math.min(S.sys, 10)}"></label></div><p class="fx" id="af"></p><div class="row"><button id="ay" class="go">Add</button><button id="an">Cancel</button></div>`;
        const show = () => { const w = $('#aw').value; $('#ar').disabled = w === 'Alert' || w === 'System Sweep'; $('#af').textContent = ag[w] ? ag[w].fx : { Alert: '+2 TN to all Hacking.', 'System Sweep': 'False marks must pass Hacking vs Sys/Sec.', Barrier: 'Blocks a pathway and strengthens the CPU barrier.' }[w]; };
        $('#aw').onchange = show; show();
        $('#ay').onclick = () => { const w = $('#aw').value; S.sheaf[i].push([w, $('#ar').disabled ? 0 : n0($('#ar').value, 1, 12)]); $('#card').close(); re(); };
        $('#an').onclick = () => $('#card').close();
        $('#card').showModal();
      }
    };
    $('#hg').onclick = () => { S.sheaf = rollSheaf(S, size); S.ow = 0; re(); };
    $('#hc').onclick = async () => {
      const t = [`${S.n}: System ${S.sys}, ${TIERS[S.tier]} (${S.tier})${S.main ? ', Mainframe Support' : ''}`, '', ...S.nodes.map(n => `${n.t}: ${n.n} (${n.p ? 'Private' : 'Public'})`), '', ...S.sheaf.map((s, i) => `Step ${i + 1}: ${s.map(label).join(', ') || '-'}`), 'Convergence: dump the icon, report location'].join('\n');
      try { await navigator.clipboard.writeText(t); $('#hx').textContent = 'Copied.'; } catch { $('#hx').textContent = 'Copying is blocked in this browser.'; }
    };
  },

  // ---------- deck builder ----------
  deck() {
    const S = State.deck, U = Object.fromEntries([...DB.utilities, ...DB.agents].map(u => [u.n, u]));
    const maxF = Math.floor(S.m / 2), maxR = Math.max(1, Math.floor(S.m / 3)), pool = S.int + Math.floor(S.m / 3);
    const respC = [0, 12000, 60000, 300000][S.r] || 0, hw = S.m * S.m * 8 * 300 + S.f * S.f * 8 * 200 + respC + (S.wifi ? 100 * S.m : 0);
    const P = S.p.map(([n, r]) => { const s = r * r * U[n].mult; return { n, r, s, c: s * progRate(r)[0], a: progRate(r)[1] }; });
    const mp = P.reduce((a, x) => a + x.s, 0), sw = P.reduce((a, x) => a + x.c, 0), warn = [];
    if (S.f > maxF) warn.push(`Firewall cannot exceed ${maxF} with this MPCP. MD 13.`);
    if (S.r > maxR) warn.push(`Response cannot exceed ${maxR} with this MPCP. MD 14.`);
    if (P.some(x => x.r > S.m)) warn.push('A program is rated above the MPCP.');
    if (P.length > S.m) warn.push(`Only ${S.m} programs can be active at once. The rest wait in Memory.`);
    if (mp > S.m * 500) warn.push('Programs exceed base Memory. Memory can be doubled. MD 13.');
    $('#main').innerHTML = headT('Deck builder', 'Matrix Defragged limits and prices, MD 13-14 and 33.') + `
    <div class="row" style="margin-bottom:16px"><label class="f">Start from a stock deck<select id="ds"><option value="">Choose a model</option>${opts(DB.decks.map((d, i) => [i, `${d.n} (${d.sub})`]), '')}</select></label><label class="f">MPCP<input id="dm" type="number" min="1" max="15" value="${S.m}"></label><label class="f">Firewall<input id="df" type="number" min="0" max="8" value="${S.f}"></label><label class="f">Response<input id="dr" type="number" min="0" max="3" value="${S.r}"></label><label class="f">User's Intelligence<input id="di" type="number" min="1" max="15" value="${S.int}"></label><label class="c"><input id="dw" type="checkbox" ${S.wifi ? 'checked' : ''}>Wireless adapter</label></div>
    <div class="stats"><div><span>Hacking Pool, MD 11</span><b class="big">${pool}</b></div><div><span>Utility slots, MD 14</span><b class="big">${Math.min(P.length, S.m)} / ${S.m}</b></div><div><span>Memory, MD 13</span><b class="big">${fmt(mp)} / ${fmt(S.m * 500)}</b></div><div><span>Transfer per turn, MD 13</span><b class="big">${S.m * 10} Mp</b></div><div><span>Hot sim bonus, MD 14</span><b class="big">+${S.r * 2}, ${1 + S.r}D6</b></div></div>
    ${warn.map(w => `<p class="warn">${w}</p>`).join('')}
    <div class="two" style="margin-top:14px"><section class="sec"><h2>Programs</h2><div class="scroll"><table><thead><tr><th>Program</th><th>Rating</th><th>Mp</th><th>Cost</th><th>Avail</th><th></th></tr></thead><tbody id="dp">${P.map((x, i) => `<tr><td>${esc(x.n)}</td><td><input type="number" min="1" max="12" data-i="${i}" value="${x.r}" aria-label="Rating of ${esc(x.n)}"></td><td>${fmt(x.s)}</td><td>${fmt(x.c)}¥</td><td>${x.a}</td><td><button class="x" data-x="${i}" aria-label="Remove ${esc(x.n)}">✕</button></td></tr>`).join('')}</tbody></table></div>
    <div class="row"><label class="f">Add a program<select id="da">${opts([...DB.utilities.map(u => u.n), ...DB.agents.map(a => [a.n, a.n + ' (agent)'])], 'Sleaze')}</select></label><button id="db">Add</button></div></section>
    <section class="sec"><h2>Price</h2><table><tbody><tr><td>MPCP ${S.m}</td><td>${fmt(S.m * S.m * 8 * 300)}¥</td></tr><tr><td>Firewall ${S.f}</td><td>${fmt(S.f * S.f * 8 * 200)}¥</td></tr><tr><td>Response ${S.r}</td><td>${fmt(respC)}¥</td></tr>${S.wifi ? `<tr><td>Wireless adapter</td><td>${fmt(100 * S.m)}¥</td></tr>` : ''}<tr><td>Programs</td><td>${fmt(sw)}¥</td></tr><tr><td><b>Total before Street Index</b></td><td><b class="big">${fmt(hw + sw)}¥</b></td></tr></tbody></table></section></div>`;
    const re = () => { save(); const y = scrollY; Tools.deck(); scrollTo(0, y); };
    $('#ds').onchange = e => { const d = DB.decks[e.target.value]; if (d) { S.m = +d.mpcp; S.f = +d.fw; S.r = +d.resp; re(); } };
    [['dm', 'm', 1, 15], ['df', 'f', 0, 8], ['dr', 'r', 0, 3], ['di', 'int', 1, 15]].forEach(([i, k, a, b]) => $('#' + i).onchange = e => { S[k] = n0(e.target.value, a, b); re(); });
    $('#dw').onchange = e => { S.wifi = e.target.checked; re(); };
    $('#dp').onchange = e => { S.p[e.target.dataset.i][1] = n0(e.target.value, 1, 12); re(); };
    $('#dp').onclick = e => { const x = e.target.closest('[data-x]'); if (x) { S.p.splice(+x.dataset.x, 1); re(); } };
    $('#db').onclick = () => { S.p.push([$('#da').value, Math.min(S.m, 4)]); re(); };
  },

  // ---------- character planner ----------
  planner() {
    const S = State.char, AT = ['Body', 'Quickness', 'Strength', 'Charisma', 'Intelligence', 'Willpower'];
    const RM = { Human: {}, Dwarf: { Body: 1, Strength: 2, Willpower: 1 }, Elf: { Quickness: 1, Charisma: 2 }, Ork: { Body: 3, Strength: 2, Charisma: -1, Intelligence: -1 }, Troll: { Body: 5, Quickness: -1, Strength: 4, Intelligence: -2, Charisma: -2 } };
    const RP = { Human: 'E', Dwarf: 'D', Ork: 'D', Elf: 'C', Troll: 'C' }, AP = { A: 30, B: 27, C: 24, D: 21, E: 18 }, SP = { A: 50, B: 40, C: 34, D: 30, E: 27 }, NY = { A: 1e6, B: 4e5, C: 9e4, D: 2e4, E: 5e3 };
    const SK = { Body: ['Athletics', 'Diving'], Strength: ['Edged Weapons', 'Clubs', 'Pole Arms/Staffs', 'Cyber-Implant Combat', 'Unarmed Combat', 'Throwing Weapons', 'Projectile Weapons', 'Heavy Weapons', 'Underwater Combat'], Quickness: ['Pistols', 'Submachine Guns', 'Rifles', 'Assault Rifles', 'Shotguns', 'Laser Weapons', 'Whips', 'Stealth'], Intelligence: ['Computer', 'Hacking', 'Cybercombat', 'Programming', 'Electronics', 'Biotech', 'Demolitions', 'Gunnery', 'Launch Weapons', 'Aura Reading', 'Build/Repair skill'], Willpower: ['Sorcery', 'Conjuring'], Charisma: ['Etiquette', 'Instruction', 'Interrogation', 'Intimidation', 'Leadership', 'Negotiation'], Reaction: ['Bike', 'Car', 'Hovercraft', 'Motorboat', 'Ship', 'Winged Aircraft', 'Rotor Aircraft', 'Vector Thrust Aircraft'] };
    const link = {}; Object.entries(SK).forEach(([a, L]) => L.forEach(s => link[s] = a));
    const fin = Object.fromEntries(AT.map(a => [a, S.at[a] + (RM[S.race][a] || 0)])), rea = Math.floor((fin.Quickness + fin.Intelligence) / 2);
    const val = a => a === 'Reaction' ? rea : fin[a], cost = ([n, r]) => { const v = val(link[n]); return r <= v ? r : v + 2 * (r - v); };
    const ptsA = AT.reduce((a, x) => a + S.at[x], 0), ptsS = S.sk.reduce((a, x) => a + cost(x), 0), nu = S.it.reduce((a, x) => a + x.c * x.q, 0);
    const ess = 6 - S.it.reduce((a, x) => a + (x.t === 'c' ? x.e * x.q : 0), 0), bio = S.it.reduce((a, x) => a + (x.t === 'b' ? x.e * x.q : 0), 0), magic = S.mag === 'None' ? 0 : Math.max(0, Math.floor(ess + 1e-9));
    const warn = [], need = { 'Full magician': 'A', 'Aspected magician': 'B', Adept: 'B' }[S.mag];
    if (new Set(Object.values(S.pr)).size < 5) warn.push('Each priority letter must be used once.');
    if (S.pr.Race !== RP[S.race]) warn.push(`${S.race} needs Race at priority ${RP[S.race]}.`);
    if (need && S.pr.Magic !== need) warn.push(`${S.mag} needs Magic at priority ${need}.`);
    if (ptsA > AP[S.pr.Attributes]) warn.push(`${ptsA - AP[S.pr.Attributes]} Attribute points over.`);
    if (ptsS > SP[S.pr.Skills]) warn.push(`${ptsS - SP[S.pr.Skills]} skill points over.`);
    if (nu > NY[S.pr.Resources]) warn.push(`${fmt(nu - NY[S.pr.Resources])}¥ over budget.`);
    if (AT.some(a => fin[a] < 1)) warn.push('An Attribute is below 1 after racial modifiers.');
    if (ess <= 0) warn.push('Essence must stay above 0.');
    const cp = Math.floor((fin.Quickness + fin.Intelligence + fin.Willpower) / 2), st = (l, v) => `<div><span>${l}</span><b class="big">${v}</b></div>`;
    const items = [...DB.weapons, ...DB.implants, ...DB.gear, ...DB.vehicles, ...DB.decks].filter(d => money(d.cost) != null);
    $('#main').innerHTML = headT('Character planner', 'Priorities and points SR3 54-59, budget SR3 60, derived ratings SR3 56, pools SR3 63, Matrix skills MD 11. Implant bonuses are not added.') + `
    <div class="row" style="margin-bottom:14px"><label class="f">Name<input id="cn" value="${esc(S.n)}"></label><label class="f">Race<select id="cr">${opts(Object.keys(RM), S.race)}</select></label><label class="f">Magic<select id="cm">${opts(['None', 'Full magician', 'Aspected magician', 'Adept'], S.mag)}</select></label><button id="cz">Start over</button></div>
    <div class="row" id="cp" style="margin-bottom:14px">${Object.keys(S.pr).map(k => `<label class="f">${k}<select data-k="${k}">${opts(['A', 'B', 'C', 'D', 'E'], S.pr[k])}</select></label>`).join('')}</div>
    ${warn.map(w => `<p class="warn">${esc(w)}</p>`).join('') || '<p>All points and priorities fit.</p>'}
    <div class="stats" style="margin:14px 0">${st('Reaction', rea)}${st('Initiative', rea + '+1D6')}${st('Combat Pool', cp)}${S.mag === 'Full magician' || S.mag === 'Aspected magician' ? st('Spell Pool', Math.floor((fin.Intelligence + fin.Willpower + magic) / 3)) + st('Spell Points', S.mag === 'Full magician' ? 25 : 35) : ''}${S.mag !== 'None' ? st('Magic', magic) : ''}${S.mag === 'Adept' ? st('Power Points', magic) : ''}${st('Essence', ess.toFixed(2))}${bio ? st('Bio Index', bio.toFixed(2)) : ''}${st('Knowledge points', fin.Intelligence * 5)}${st('Language points', Math.floor(fin.Intelligence * 1.5))}</div>
    <div class="two"><section class="sec"><header><h2>Attributes</h2><span>${ptsA} of ${AP[S.pr.Attributes]}</span></header><table><thead><tr><th></th><th>Points</th><th>Racial</th><th>Rating</th></tr></thead><tbody id="ca">${AT.map(a => `<tr><td>${a}</td><td><input type="number" min="1" max="6" data-a="${a}" value="${S.at[a]}" aria-label="${a} points"></td><td>${RM[S.race][a] ? (RM[S.race][a] > 0 ? '+' : '') + RM[S.race][a] : ''}</td><td><b>${fin[a]}</b></td></tr>`).join('')}</tbody></table></section>
    <section class="sec"><header><h2>Active Skills</h2><span>${ptsS} of ${SP[S.pr.Skills]}</span></header><div class="scroll"><table><tbody id="cs">${S.sk.map((x, i) => `<tr><td>${esc(x[0])}<br><small>${link[x[0]]}</small></td><td><input type="number" min="1" max="6" data-i="${i}" value="${x[1]}" aria-label="${esc(x[0])} rating"></td><td>${cost(x)} pts</td><td><button class="x" data-x="${i}" aria-label="Remove ${esc(x[0])}">✕</button></td></tr>`).join('')}</tbody></table></div><div class="row"><label class="f">Add a skill<select id="ck">${Object.entries(SK).map(([a, L]) => `<optgroup label="${a}">${opts(L.filter(s => s === 'Build/Repair skill' || !S.sk.some(x => x[0] === s)), '')}</optgroup>`).join('')}</select></label><button id="cb">Add</button></div></section>
    <section class="sec" style="grid-column:1/-1"><header><h2>Purchases</h2><span>${fmt(nu)}¥ of ${fmt(NY[S.pr.Resources])}¥</span></header><div class="scroll"><table><thead><tr><th>Item</th><th>Cost</th><th>Qty</th><th>Ess/BI</th><th></th></tr></thead><tbody id="ci">${S.it.map((x, i) => `<tr><td>${esc(x.n)}</td><td><input type="number" style="width:120px" min="0" data-i="${i}" data-k="c" value="${x.c}" aria-label="Cost of ${esc(x.n)}"></td><td><input type="number" min="1" data-i="${i}" data-k="q" value="${x.q}" aria-label="Quantity of ${esc(x.n)}"></td><td>${x.e || ''}</td><td><button class="x" data-x="${i}" aria-label="Remove ${esc(x.n)}">✕</button></td></tr>`).join('')}</tbody></table></div>
    <div class="row"><label class="f" style="flex:1 1 220px">Add an item<input id="cq" list="cl" placeholder="Type a name, or anything custom"></label><datalist id="cl">${items.map(d => `<option value="${esc(d.n)}">`).join('')}</datalist><label class="f">Grade<select id="cg">${opts([['1,1', 'Standard'], ['0.8,2', 'Alphaware'], ['0.6,4', 'Betaware'], ['0.5,8', 'Deltaware']], '1,1')}</select></label><button id="cy">Add</button></div><p class="foot">Items priced by rating need their cost typed in. Grades change cyberware only. M&M 45. Creation limit: rating 6 and Availability 8. SR3 60.</p></section></div>`;
    const re = () => { save(); const y = scrollY; Tools.planner(); scrollTo(0, y); };
    $('#cn').onchange = e => { S.n = e.target.value; save(); };
    $('#cr').onchange = e => { S.race = e.target.value; re(); };
    $('#cm').onchange = e => { S.mag = e.target.value; re(); };
    $('#cp').onchange = e => { const k = e.target.dataset.k, v = e.target.value, o = Object.keys(S.pr).find(x => S.pr[x] === v); if (o) S.pr[o] = S.pr[k]; S.pr[k] = v; re(); };
    $('#cz').onclick = () => { State.char = fresh().char; re(); };
    $('#ca').onchange = e => { S.at[e.target.dataset.a] = n0(e.target.value, 1, 6); re(); };
    $('#cs').onchange = e => { S.sk[e.target.dataset.i][1] = n0(e.target.value, 1, 6); re(); };
    $('#cs').onclick = e => { const x = e.target.closest('[data-x]'); if (x) { S.sk.splice(+x.dataset.x, 1); re(); } };
    $('#cb').onclick = () => { if ($('#ck').value) { S.sk.push([$('#ck').value, 3]); re(); } };
    $('#ci').onchange = e => { const { i, k } = e.target.dataset; S.it[i][k] = n0(e.target.value, k === 'q' ? 1 : 0, 1e8); re(); };
    $('#ci').onclick = e => { const x = e.target.closest('[data-x]'); if (x) { S.it.splice(+x.dataset.x, 1); re(); } };
    $('#cy').onclick = () => {
      const v = $('#cq').value.trim(); if (!v) return;
      const d = items.find(x => x.n.toLowerCase() === v.toLowerCase()), isB = d?.cat === 'Bioware', isC = d?.ess && !isB, [ge, gc] = isC ? $('#cg').value.split(',').map(Number) : [1, 1], g = isC && ge < 1 ? ` (${$('#cg').selectedOptions[0].text})` : '';
      S.it.push({ n: (d ? d.n : v) + g, c: d ? money(d.cost) * gc : 0, q: 1, e: d?.ess ? Math.round((parseFloat(d.ess) || 0) * ge * 100) / 100 : 0, t: isC ? 'c' : isB ? 'b' : '' }); re();
    };
  }
};

// Map shapes follow MD 18-22: SAN rectangle, SPU hexagon, DS square, SN circle, CPU double hexagon.
function hostMap(S) {
  const cols = { SAN: 60, SPU: 190, DS: 330, SN: 330, CPU: 470 }, by = { SAN: [], SPU: [], DS: [], SN: [], CPU: [] }, P = [];
  S.nodes.forEach((n, i) => by[n.t].push(i));
  const side = [...by.DS, ...by.SN], H = Math.max(1, by.SAN.length, by.SPU.length, by.CPU.length, side.length) * 84 + 24;
  const put = (L, x) => L.forEach((i, k) => P[i] = [x, (k + .5) * H / L.length]);
  put(by.SAN, cols.SAN); put(by.SPU, cols.SPU); put(side, cols.DS); put(by.CPU, cols.CPU);
  const mid = by.SPU.length ? by.SPU : by.SAN, E = [];
  if (by.SPU.length) by.SAN.forEach(a => by.SPU.forEach(b => E.push([a, b])));
  side.forEach((b, k) => mid.length && E.push([mid[k % mid.length], b]));
  const last = side.length ? side : mid; by.CPU.forEach(c => last.forEach(a => E.push([a, c])));
  const hex = (x, y, r) => [...Array(6)].map((_, k) => `${(x + r * Math.cos(k * Math.PI / 3)).toFixed(1)},${(y + r * Math.sin(k * Math.PI / 3)).toFixed(1)}`).join(' ');
  const shape = (t, x, y) => ({ SAN: `<rect x="${x - 34}" y="${y - 18}" width="68" height="36"/>`, SPU: `<polygon points="${hex(x, y, 27)}"/>`, DS: `<rect x="${x - 22}" y="${y - 22}" width="44" height="44"/>`, SN: `<circle cx="${x}" cy="${y}" r="24"/>`, CPU: `<polygon points="${hex(x, y, 34)}"/><polygon points="${hex(x, y, 26)}"/>` }[t]);
  return `<svg viewBox="0 0 530 ${H}" width="100%" role="img" aria-label="System map with ${S.nodes.length} nodes"><g stroke="var(--soft)" stroke-width="2">${E.map(([a, b]) => `<line x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}"/>`).join('')}</g>${S.nodes.map((n, i) => `<g stroke="${n.p ? 'var(--link)' : 'var(--teal)'}" stroke-width="2.5" fill="var(--bg)">${shape(n.t, ...P[i])}</g><text x="${P[i][0]}" y="${P[i][1] + 5}" text-anchor="middle">${n.t}</text>`).join('')}</svg><p class="count">Teal is Public, red is Private.</p>`;
}

// Random sheaf that respects tier, Memory and the Mainframe rule.
function rollSheaf(S, size) {
  const pick = L => L[Math.floor(Math.random() * L.length)], out = [...Array(9)].map(() => []);
  const white = ['Authenticator', 'Crippler', 'Tracker', 'Scrambler', 'Gemini', 'Looper'], gray = ['Killer', 'Tar Baby', 'Blaster', 'Data Worm', 'Hydra'], black = ['Ripper', 'Sparky'];
  const cap = S.main ? 1e9 : S.sys * 500, count = Math.min(9, 2 + S.tier * 2); let used = 0;
  const add = (i, x) => { if (used + size(x) <= cap) { out[i].push(x); used += size(x); return true; } };
  if (S.tier) add(0, ['System Sweep', 0]);
  if (S.tier > 1) add(2, ['Alert', 0]);
  if (S.tier > 2) { add(5, ['System Sweep', 0]); add(6, ['Alert', 0]); }
  const steps = [1, 4, 8, 6, 3, 7, 5, 2, 0].slice(0, Math.max(0, count - 2)).sort((a, b) => a - b);
  steps.forEach((i, k) => {
    const late = k / Math.max(1, steps.length - 1), pool = S.main && S.tier >= 4 && late > .6 ? black : S.main && S.tier >= 3 && late > .3 ? gray : white;
    const base = Math.max(1, Math.min(10, Math.round(S.sys * (.6 + .4 * late))));
    for (let r = base; r > 0; r--) if (add(i, [Math.random() < .2 && !S.main ? 'Barrier' : pick(pool), r])) break;
  });
  return out;
}
