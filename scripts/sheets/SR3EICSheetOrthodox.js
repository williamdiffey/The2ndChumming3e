import { ORTHO_IC_TYPES, orthoICType, orthoConstructCheck } from '../config.js';
// SR3E IC Sheet — Orthodox SR3 matrix rules (SR3 Core p.212–223)
// Registered in place of SR3EICSheet when game setting matrixRuleset === 'orthodox'.
//
// Orthodox IC has one mechanical stat: Rating.
// Attack pool and damage resistance both use the HOST's Security Value.
// Initiative = IC Rating + Nd6, where N is set by the host's security code.

const SEC_COLORS = {
  Blue:   '#3377cc',
  Green:  '#00aa44',
  Orange: '#dd6600',
  Red:    '#cc2222',
  Black:  '#111111',
};

// SR3 Core p.223 — IC Initiative Table
const INIT_DICE = { Blue: 1, Green: 2, Orange: 3, Red: 4 };

// SR3 Core p.223 — IC Damage Table
const DAMAGE_LEVEL = { Blue: 'Moderate', Green: 'Moderate', Orange: 'Serious', Red: 'Serious' };

// SR3 Core p.223 — Cybercombat Target Numbers (TN for IC to hit an intruder)
const TN_VS_INTRUDER = { Blue: 6, Green: 5, Orange: 4, Red: 3 };

// IC types by grade, from the core rulebook and Shadowrun Matrix (config.js ORTHO_IC_TYPES).
const ORTH_IC_TYPES = ORTHO_IC_TYPES.map(t => t.name);

// ─────────────────────────────────────────────────────────────────────────────

export class SR3EICSheetOrthodox extends foundry.applications.sheets.ActorSheetV2 {

  static DEFAULT_OPTIONS = {
    classes: ['sr3e', 'sheet', 'actor', 'ic', 'ic-orthodox'],
    tag: 'form',
    position: { width: 420, height: 640 },
    resizable: false,
    form: {
      submitOnChange: true,
      closeOnSubmit:  false,
    },
    actions: {
      rollInit:        SR3EICSheetOrthodox._onRollInit,
      rollAttack:      SR3EICSheetOrthodox._onRollAttack,
      openHost:        SR3EICSheetOrthodox._onOpenHost,
      clearHost:       SR3EICSheetOrthodox._onClearHost,
      setHost:         SR3EICSheetOrthodox._onSetHost,
      toggleProactive: SR3EICSheetOrthodox._onToggleProactive,
      toggleTemplate:  SR3EICSheetOrthodox._onToggleTemplate,
      deployTemplate:  SR3EICSheetOrthodox._onDeployTemplate,
      markAsLive:      SR3EICSheetOrthodox._onMarkAsLive,
      icDamageBox:     SR3EICSheetOrthodox._onDamageBox,
      resetCascade:    SR3EICSheetOrthodox._onResetCascade,
      rollICEffect:    SR3EICSheetOrthodox._onRollICEffect,
      consAdd:         SR3EICSheetOrthodox._onConsAdd,
      consRemove:      SR3EICSheetOrthodox._onConsRemove,
    },
  };

  get title() { return `${this.actor.name} — IC`; }

  async _renderHTML(_context, _options) {
    const div = document.createElement('div');
    div.style.cssText = 'flex:1;min-height:0;display:flex;flex-direction:column;';
    div.innerHTML = this._buildSheet(this.actor, this.actor.system);
    return div;
  }

  _replaceHTML(result, content, _options) {
    content.replaceChildren(result);
  }

  _onRender(_context, _options) {
    // A construct's IC programs live in a flag (MTX 91–92).
    this.element.querySelectorAll('.ic-cons').forEach(el => {
      el.addEventListener('change', async ev => {
        ev.stopPropagation();
        const c = foundry.utils.deepClone(this.actor.getFlag('The2ndChumming3e', 'orthoConstruct') ?? { programs: [], active: 0 });
        const i = parseInt(el.dataset.idx);
        if (el.dataset.key === 'active') c.active = i;
        else if (c.programs?.[i]) c.programs[i][el.dataset.key] = el.dataset.key === 'rating' ? Math.max(0, parseInt(el.value) || 0) : el.value;
        await this.actor.unsetFlag('The2ndChumming3e', 'orthoConstruct');
        await this.actor.setFlag('The2ndChumming3e', 'orthoConstruct', c);
      });
    });
    // IC options live in a flag, not the data model (MTX 85–86).
    this.element.querySelectorAll('.ic-opt').forEach(el => {
      el.addEventListener('change', async ev => {
        ev.stopPropagation();
        const cur = foundry.utils.deepClone(this.actor.getFlag('The2ndChumming3e', 'orthoICOptions') ?? {});
        const key = el.dataset.key;
        cur[key] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (parseInt(el.value) || 0) : el.value;
        // Shield and shift can't go together; nor can expert offense and expert defense (MTX 86).
        if (el.type === 'checkbox' && el.checked && (key === 'shield' || key === 'shift')) {
          if (cur.shield && cur.shift) ui.notifications.warn('Shield and shift are incompatible (MTX 86).');
        }
        if ((key === 'expertOffense' || key === 'expertDefense') && cur.expertOffense && cur.expertDefense) {
          ui.notifications.warn('Expert offense and expert defense are incompatible (MTX 86).');
        }
        if (key === 'cascading' && el.checked && this.actor.system.orthodoxProactive === false) {
          ui.notifications.warn('Only proactive IC can cascade (MTX 85).');
        }
        await this.actor.setFlag('The2ndChumming3e', 'orthoICOptions', cur);
      });
    });
  }

  static async _onRollICEffect() { await this.actor.rollOrthodoxICEffect(); }

  static async _onConsAdd() {
    const c = foundry.utils.deepClone(this.actor.getFlag('The2ndChumming3e', 'orthoConstruct') ?? { programs: [], active: 0 });
    c.programs = [...(c.programs ?? []), { name: 'Killer', rating: 1 }];
    await this.actor.unsetFlag('The2ndChumming3e', 'orthoConstruct');
    await this.actor.setFlag('The2ndChumming3e', 'orthoConstruct', c);
  }

  static async _onConsRemove(_ev, target) {
    const c = foundry.utils.deepClone(this.actor.getFlag('The2ndChumming3e', 'orthoConstruct') ?? { programs: [], active: 0 });
    const i = parseInt(target.dataset.idx);
    c.programs = (c.programs ?? []).filter((_, j) => j !== i);
    if ((c.active ?? 0) >= c.programs.length) c.active = 0;
    await this.actor.unsetFlag('The2ndChumming3e', 'orthoConstruct');
    await this.actor.setFlag('The2ndChumming3e', 'orthoConstruct', c);
  }

  /** An IC construct's programs, payload and Hacking Pool (MTX 91–92). */
  _buildConstruct(actor, sys) {
    const host  = game.actors.get(sys.activeHostId ?? '');
    const code  = host?.system?.orthodoxSecurityCode ?? 'Green';
    const sv    = host?.system?.orthodoxSecurityValue ?? 0;
    const c     = actor.getFlag('The2ndChumming3e', 'orthoConstruct') ?? { programs: [], active: 0 };
    const progs = c.programs ?? [];
    const chk   = orthoConstructCheck({ core: sys.rating ?? 1, sv, code, programs: progs });
    const types = ORTHO_IC_TYPES.filter(t => !t.construct);
    const rows  = progs.map((p, i) => {
      const opts = (types.some(t => t.name === p.name) ? '' : `<option selected>${p.name}</option>`)
        + types.map(t => `<option value="${t.name}" ${t.name === p.name ? 'selected' : ''}>${t.name}</option>`).join('');
      return `<div style="display:flex;gap:6px;align-items:center">
        <input type="radio" class="ic-cons" data-idx="${i}" data-key="active" ${i === (c.active ?? 0) ? 'checked' : ''}
          data-tooltip="The program the construct is using now">
        <select class="ic-cons" data-idx="${i}" data-key="name" style="flex:1">${opts}</select>
        <input type="number" class="ic-cons" data-idx="${i}" data-key="rating" value="${p.rating ?? 1}" min="1" max="20" style="width:48px;text-align:center">
        <button type="button" data-action="consRemove" data-idx="${i}" style="flex:0 0 auto;width:24px;padding:0">✕</button>
      </div>`;
    }).join('');
    return `
      <section style="padding:6px 10px;border-top:1px solid var(--sr-border)">
        <div style="font-size:11px;color:var(--sr-muted);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">Construct (MTX 91–92)</div>
        <div style="font-size:12px;margin-bottom:4px">IC Payload <strong>${chk.used}/${chk.payload}</strong> · Hacking Pool <strong>${chk.hackPool}</strong> (${code}) · Size <strong>${chk.size} Mp</strong></div>
        <div style="display:flex;flex-direction:column;gap:4px">${rows}</div>
        <button type="button" data-action="consAdd" style="margin-top:4px;font-size:11px">＋ Add IC program</button>
        ${chk.warnings.length ? `<ul style="margin:6px 0 0 16px;font-size:11px;color:var(--sr-amber)">${chk.warnings.map(w => `<li>⚠ ${w}</li>`).join('')}</ul>` : ''}
        <div style="font-size:11px;color:var(--sr-muted);margin-top:4px">One icon with one Condition Monitor: it attacks and resists with the
          Security Value, and the program in use sets the effect. Options on this sheet apply to the whole construct; its programs have none of their own.</div>
      </section>`;
  }

  static async _onResetCascade() {
    await this.actor.unsetFlag('The2ndChumming3e', 'orthoCascade');
  }

  _buildICOptions(actor) {
    const o    = game.sr3e.SR3EActor.orthoICOptions(actor);
    const casc = actor.getFlag('The2ndChumming3e', 'orthoCascade');
    const box  = (key, label, tip) => `<label data-tooltip="${tip}" style="display:flex;align-items:center;gap:3px;font-size:12px">
        <input type="checkbox" class="ic-opt" data-key="${key}" ${o[key] ? 'checked' : ''}>${label}</label>`;
    const num  = (key, label, max, tip) => `<label data-tooltip="${tip}" style="display:flex;align-items:center;gap:3px;font-size:12px">${label}
        <input type="number" class="ic-opt" data-key="${key}" value="${o[key] || 0}" min="0" max="${max}" style="width:42px"></label>`;
    return `
      <section style="padding:6px 10px;border-top:1px solid var(--sr-border)">
        <div style="font-size:11px;color:var(--sr-muted);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">IC Options (MTX 85–86)</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px 12px">
          ${box('armor', 'Armor', 'Attacks against it are −2 Power')}
          ${box('shield', 'Shield', '+2 TN to hit it; penetration utilities ignore it')}
          ${box('shift', 'Shift', '+2 TN to hit it; chaser utilities ignore it')}
          ${box('cascading', 'Cascading', 'Proactive IC: a miss adds 1 to its Security Value, a hit that does nothing adds 1 to its rating, up to the Cascading IC Table limit')}
          ${num('expertOffense', 'Expert offense', 3, '+1 attack die and −1 resistance die per point (max 3)')}
          ${num('expertDefense', 'Expert defense', 3, '+1 resistance die and −1 attack die per point (max 3)')}
          ${num('party', 'Party cluster size', 12, 'Programs in its party cluster: its attacks are +1 TN per other program; the decker is + cluster size TN to hit it')}
        </div>
        <label style="display:flex;align-items:center;gap:4px;font-size:12px;margin-top:4px" data-tooltip="IC set off when this one is destroyed in cybercombat">Trap:
          <input type="text" class="ic-opt" data-key="trap" value="${o.trap.replace(/"/g, '&quot;')}" placeholder="e.g. Blaster-6" style="flex:1"></label>
        ${o.cascading && casc && (casc.sv || casc.rating) ? `<div style="font-size:11px;color:var(--sr-amber);margin-top:4px">Cascading so far: Security Value +${casc.sv ?? 0}, rating +${casc.rating ?? 0}
          <button type="button" data-action="resetCascade" style="font-size:10px;padding:0 6px;margin-left:6px">Reset</button></div>` : ''}
      </section>`;
  }

  // ── Sheet build ─────────────────────────────────────────────────────────────

  _buildSheet(actor, sys) {
    const isTemplate  = actor.getFlag('The2ndChumming3e', 'isTemplate');
    const appearsInUI = game.sr3e?.isLiveActor(actor) ?? !isTemplate;

    return `
      <div class="sr3e-inner">
        ${this._buildHeader(actor, sys)}
        <div style="padding:12px;display:flex;flex-direction:column;gap:14px;overflow-y:auto;flex:1;">
          ${this._buildCoreStats(actor, sys)}
          ${sys.orthodoxIcType === 'IC Construct' ? this._buildConstruct(actor, sys) : ''}
          ${this._buildHostSection(sys)}
          ${this._buildDerivedPanel(sys)}
          ${this._buildConditionMonitor(sys)}
          ${this._buildICOptions(actor)}
          ${this._buildRollButtons(sys)}
          <section style="padding:6px 10px;border-top:1px solid var(--sr-border)">
            <div style="font-size:11px;color:var(--sr-muted);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">Notes</div>
            <textarea name="system.notes" rows="4" style="width:100%;font-size:12px;resize:vertical">${sys.notes ?? ''}</textarea>
          </section>
          ${this._buildTemplateControls(actor, isTemplate, appearsInUI)}
        </div>
      </div>`;
  }

  _buildHeader(actor, sys) {
    const raw      = sys.orthodoxIcType ?? 'Probe';
    const icType   = orthoICType(raw)?.name ?? raw;
    // Grouped by grade; a type not in the books (older IC) stays selectable so nothing is lost.
    const group = g => `<optgroup label="${g === 'Construct' ? 'Constructs' : `${g} IC`}">${ORTHO_IC_TYPES.filter(t => t.grade === g).map(t =>
      `<option value="${t.name}" ${t.name === icType ? 'selected' : ''}>${t.name}${t.src ? ` (${t.src})` : ''}</option>`).join('')}</optgroup>`;
    const typeOpts = (ORTH_IC_TYPES.includes(icType) ? '' : `<option value="${icType}" selected>${icType} (not a book type)</option>`)
      + group('White') + group('Gray') + group('Black') + group('Construct');

    const proactive = sys.orthodoxProactive ?? true;

    return `
      <header style="display:flex;align-items:center;gap:10px;padding:8px 12px;
                     border-bottom:1px solid var(--sr-border);background:var(--sr-surface);">
        <img src="${actor.img}"
          style="width:44px;height:44px;object-fit:cover;border-radius:4px;border:1px solid var(--sr-border);">
        <div style="flex:1;min-width:0;">
          <input type="text" name="name" value="${actor.name}"
            style="font-size:15px;font-weight:bold;background:none;border:none;color:var(--sr-text);width:100%;padding:0;">
          <div style="display:flex;align-items:center;gap:8px;margin-top:5px;">
            <select name="system.orthodoxIcType"
              style="font-size:12px;background:var(--sr-surface);border:1px solid var(--sr-border);
                     color:var(--sr-text);padding:2px 4px;border-radius:3px;">${typeOpts}</select>
            <button type="button" data-action="toggleProactive"
              style="padding:2px 8px;font-size:11px;border-radius:3px;cursor:pointer;
                border:1px solid var(--sr-border);
                background:${proactive ? 'var(--sr-accent)' : 'var(--sr-surface)'};
                color:${proactive ? '#fff' : 'var(--sr-muted)'};">
              ${proactive ? 'Proactive' : 'Reactive'}
            </button>
          </div>
        </div>
      </header>`;
  }

  _buildCoreStats(_actor, sys) {
    const rating = sys.rating ?? 1;
    return `
      <section style="display:flex;align-items:center;gap:16px;">
        <div style="text-align:center;">
          <div style="font-size:11px;color:var(--sr-muted);text-transform:uppercase;letter-spacing:.06em;margin-bottom:3px;">Rating</div>
          <input type="number" name="system.rating" value="${rating}" min="1" max="12"
            style="width:60px;text-align:center;font-size:26px;font-weight:bold;
                   background:var(--sr-surface);border:1px solid var(--sr-border);
                   color:var(--sr-text);border-radius:4px;padding:4px;">
        </div>
        <div style="flex:1;font-size:11px;color:var(--sr-dim);line-height:1.5;">
          Rating = damage Power · sets TN for decker tests · used in IC-specific rolls.<br>
          Attack pool &amp; soak come from the linked host's Security Value.
        </div>
      </section>`;
  }

  _buildHostSection(sys) {
    const hostId   = sys.activeHostId ?? '';
    const host     = hostId ? game.actors.get(hostId) : null;
    const hostName = host?.name ?? '';

    const linkRow = host
      ? `<div style="display:flex;align-items:center;gap:6px;">
           <span style="font-size:13px;color:var(--sr-text);flex:1;">${hostName}</span>
           <button type="button" data-action="openHost" title="Open host sheet"
             style="padding:2px 6px;font-size:11px;background:var(--sr-surface);
                    border:1px solid var(--sr-border);border-radius:3px;cursor:pointer;">✎</button>
           <button type="button" data-action="clearHost" title="Unlink host"
             style="padding:2px 6px;font-size:11px;background:none;border:none;
                    color:var(--sr-red);cursor:pointer;">✕</button>
         </div>`
      : `<div style="display:flex;align-items:center;gap:6px;">
           <span style="font-size:12px;color:var(--sr-dim);font-style:italic;flex:1;">No host linked</span>
           <button type="button" data-action="setHost"
             style="padding:2px 10px;font-size:12px;background:var(--sr-accent);
                    color:#fff;border:none;border-radius:3px;cursor:pointer;">Link Host</button>
         </div>`;

    return `
      <section style="padding:8px 10px;background:var(--sr-surface);border:1px solid var(--sr-border);border-radius:4px;">
        <div style="font-size:11px;color:var(--sr-muted);text-transform:uppercase;letter-spacing:.06em;margin-bottom:6px;">Host</div>
        ${linkRow}
      </section>`;
  }

  _buildDerivedPanel(sys) {
    const hostId = sys.activeHostId ?? '';
    const host   = hostId ? game.actors.get(hostId) : null;
    const hsys   = host?.system;

    if (!host || !hsys) {
      return `
        <section style="padding:8px 10px;background:var(--sr-surface);border:1px solid var(--sr-border);
                        border-radius:4px;opacity:.5;">
          <div style="font-size:11px;color:var(--sr-muted);margin-bottom:4px;">Derived from Host (link a host to see)</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;color:var(--sr-dim);">
            <span>Initiative: —</span>
            <span>Attack pool: —</span>
            <span>Damage level: —</span>
            <span>TN vs intruder: —</span>
          </div>
        </section>`;
    }

    const code     = hsys.orthodoxSecurityCode ?? 'Green';
    const secVal   = hsys.orthodoxSecurityValue ?? 0;
    const rating   = sys.rating ?? 1;
    const initDice = INIT_DICE[code] ?? 2;
    const dmgLevel = DAMAGE_LEVEL[code] ?? 'Moderate';
    const tnHit    = TN_VS_INTRUDER[code] ?? 5;
    const codeColor = SEC_COLORS[code] ?? '#00aa44';

    return `
      <section style="padding:8px 10px;background:var(--sr-surface);border:1px solid var(--sr-border);border-radius:4px;">
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px;">
          <div style="font-size:11px;color:var(--sr-muted);text-transform:uppercase;letter-spacing:.06em;">Derived from Host</div>
          <span style="background:${codeColor};color:#fff;padding:1px 7px;border-radius:3px;font-size:11px;font-weight:bold;">${code}</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;font-size:12px;">
          <div>
            <div style="color:var(--sr-muted);font-size:10px;text-transform:uppercase;margin-bottom:2px;">Initiative</div>
            <div style="color:var(--sr-text);font-weight:bold;">${rating} + ${initDice}d6</div>
          </div>
          <div>
            <div style="color:var(--sr-muted);font-size:10px;text-transform:uppercase;margin-bottom:2px;">Attack Pool</div>
            <div style="color:var(--sr-text);font-weight:bold;">${secVal}d6</div>
          </div>
          <div>
            <div style="color:var(--sr-muted);font-size:10px;text-transform:uppercase;margin-bottom:2px;">Damage Level</div>
            <div style="color:var(--sr-text);font-weight:bold;">${rating}${dmgLevel.charAt(0)} <span style="font-weight:normal;color:var(--sr-muted);">(${dmgLevel})</span></div>
          </div>
          <div>
            <div style="color:var(--sr-muted);font-size:10px;text-transform:uppercase;margin-bottom:2px;">TN vs Intruder</div>
            <div style="color:var(--sr-text);font-weight:bold;">${tnHit}</div>
          </div>
        </div>
        <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--sr-border);
                    font-size:11px;color:var(--sr-muted);">
          Damage Resistance: ${secVal}d6 (Security Value) vs TN = the attack's Power (SR3 p.226) — mid-turn deploy: −10 init per completed pass
        </div>
      </section>`;
  }

  /** Icons use the standard 10-box Condition Monitor, one track; 10 boxes = crashed (SR3 p.226). */
  _buildConditionMonitor(sys) {
    const cm = Math.max(0, Math.min(10, sys.woundValue ?? 0));
    const boxes = Array.from({ length: 10 }, (_, i) => {
      const n = i + 1;
      return `<div class="${n <= cm ? 'wound-box filled' : 'wound-box'}${cm >= 10 && n <= cm ? ' wound-box-dead' : ''}"
        data-action="icDamageBox" data-box="${n}" style="cursor:pointer"></div>`;
    }).join('');
    const status = cm >= 10
      ? `<span style="color:var(--sr-red);font-size:11px;font-weight:bold;margin-left:8px">💥 Crashed</span>`
      : '';
    return `
      <section class="wound-track-container">
        <div class="wound-track">
          <span class="wound-track-label">Condition</span>
          <div class="wound-boxes">${boxes}</div>
          ${status}
        </div>
      </section>`;
  }

  _buildRollButtons(sys) {
    const host   = game.actors.get(sys.activeHostId ?? '');
    const noHost = !host;
    const dim    = 'opacity:.4;pointer-events:none;';

    return `
      <div style="display:flex;gap:8px;">
        <button type="button" data-action="rollInit" ${noHost ? 'disabled' : ''}
          style="flex:1;padding:6px;font-size:13px;background:var(--sr-surface);
                 border:1px solid var(--sr-border);border-radius:4px;cursor:pointer;
                 color:var(--sr-text);${noHost ? dim : ''}"
          title="${noHost ? 'Link a host first' : 'Roll initiative'}">
          ⚡ Roll Initiative
        </button>
        <button type="button" data-action="rollAttack" ${noHost ? 'disabled' : ''}
          style="flex:1;padding:6px;font-size:13px;background:var(--sr-accent);
                 color:#fff;border:none;border-radius:4px;cursor:pointer;
                 ${noHost ? dim : ''}"
          title="${noHost ? 'Link a host first' : 'Roll IC attack'}">
          ⚔ Roll Attack
        </button>
      </div>
      ${/^tar|^scramble|data bomb|pavlov/i.test(sys.orthodoxIcType ?? '') ? `<button type="button" data-action="rollICEffect"
          style="width:100%;margin-top:6px;padding:6px;font-size:13px;background:var(--sr-surface);color:var(--sr-text);
                 border:1px solid var(--sr-border);border-radius:4px;cursor:pointer"
          data-tooltip="Roll this IC's own effect against a decker">✴ ${/^tar/i.test(sys.orthodoxIcType) ? 'Tar a utility' : /^scramble/i.test(sys.orthodoxIcType) ? 'Scramble Test' : 'Detonate'}</button>` : ''}`;
  }

  _buildTemplateControls(actor, isTemplate, appearsInUI) {
    if (!game.user.isGM) return '';
    if (appearsInUI) return '';

    return `
      <div style="padding:8px;background:var(--sr-surface);border:1px solid var(--sr-border);
                  border-radius:4px;font-size:11px;color:var(--sr-muted);display:flex;gap:8px;align-items:center;">
        <span style="flex:1;">Compendium template — not visible in dialogs</span>
        <button type="button" data-action="deployTemplate"
          style="padding:2px 8px;font-size:11px;background:var(--sr-accent);color:#fff;
                 border:none;border-radius:3px;cursor:pointer;">Deploy as Live</button>
      </div>`;
  }

  // ── Action handlers ──────────────────────────────────────────────────────────

  static async _onRollInit() {
    const sys    = this.actor.system;
    const host   = game.actors.get(sys.activeHostId ?? '');
    if (!host) return void ui.notifications.warn('No host linked — cannot determine initiative formula.');

    const code     = host.system.orthodoxSecurityCode ?? 'Green';
    const initDice = INIT_DICE[code] ?? 2;
    const rating   = sys.rating ?? 1;

    // Roll initiative and post to chat, then update combatant if in tracker
    const roll    = new Roll(`${rating} + ${initDice}d6`);
    await roll.evaluate();
    const total   = roll.total;
    await roll.toMessage({ flavor: `${this.actor.name} Initiative (${code} host)`, speaker: { actor: this.actor.id } });

    const combatant = game.combat?.combatants.find(c => c.actorId === this.actor.id);
    if (combatant) await combatant.update({ initiative: total });
  }

  static async _onRollAttack() {
    await this.actor.rollOrthodoxICAttack();
  }

  static async _onSetHost() {
    const hostActors = game.actors
      .filter(a => a.type === 'host' && !a.getFlag('The2ndChumming3e', 'isTemplate'));
    if (!hostActors.length) return void ui.notifications.warn('No host actors found in the world.');

    const opts = hostActors.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
    let chosen = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'Link IC to Host' },
      content: `
        <div style="padding:4px 0;">
          <label style="font-size:12px;color:var(--sr-muted);">Host actor</label>
          <select id="orth-host-sel"
            style="width:100%;margin-top:4px;background:var(--sr-surface);
                   border:1px solid var(--sr-border);color:var(--sr-text);
                   padding:4px;border-radius:3px;">${opts}</select>
        </div>`,
      buttons: [
        {
          label: 'Link',
          action: 'link',
          default: true,
          callback: (_e, _b, dialog) => {
            chosen = dialog.element.querySelector('#orth-host-sel')?.value ?? null;
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (chosen) await this.actor.update({ 'system.activeHostId': chosen });
  }

  static async _onClearHost() {
    await this.actor.update({ 'system.activeHostId': '' });
  }

  static _onOpenHost() {
    game.actors.get(this.actor.system.activeHostId ?? '')?.sheet.render(true);
  }

  static async _onDamageBox(_event, btn) {
    const n   = parseInt(btn.dataset.box) || 0;
    const cur = this.actor.system.woundValue ?? 0;
    await this.actor.update({ 'system.woundValue': n <= cur ? n - 1 : n });
  }

  static async _onToggleProactive() {
    const current = this.actor.system.orthodoxProactive ?? true;
    await this.actor.update({ 'system.orthodoxProactive': !current });
  }

  static _onToggleTemplate() {
    const current = this.actor.getFlag('The2ndChumming3e', 'isTemplate') ?? false;
    this.actor.setFlag('The2ndChumming3e', 'isTemplate', !current);
  }

  static async _onDeployTemplate() {
    await this.actor.setFlag('The2ndChumming3e', 'isTemplate', false);
    ui.notifications.info(`${this.actor.name} is now a live IC actor.`);
  }

  static async _onMarkAsLive() {
    await this.actor.setFlag('The2ndChumming3e', 'isTemplate', false);
  }
}
