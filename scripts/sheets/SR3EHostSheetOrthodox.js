// SR3E Host Sheet — Orthodox SR3 matrix rules
// Registered in place of SR3EHostSheet when game setting matrixRuleset === 'orthodox'.

// Security Codes (SR3 p.203): Blue, Green, Orange, Red. 'Black' isn't in the books; older
// hosts set to it show a warning until another code is picked.
import { orthoGenerateSheaf, orthoNastySurprise, orthoPaydata, ORTHO_TRIGGER_MOD, orthoHostRatings, orthoShutdown, ORTHO_HOST_RATINGS } from '../config.js';

const SEC_CODES  = ['Blue', 'Green', 'Orange', 'Red'];
const SEC_COLORS = {
  Blue:   '#3377cc',
  Green:  '#00aa44',
  Orange: '#dd6600',
  Red:    '#cc2222',
  Black:  '#111111',
};

// Alert statuses (SR3 p.211): no alert (normal), passive, active. Passive and active
// both raise every Subsystem Rating by 2. Older hosts may hold 'shutdown': read as active.
const ALERT_LEVELS = ['none', 'passive', 'active'];
const ALERT_LABELS = { none: 'No Alert', passive: 'Passive', active: 'Active' };
const ALERT_COLORS = {
  none:    'var(--sr-muted)',
  passive: 'var(--sr-amber)',
  active:  'var(--sr-red)',
};
const _alertOf = sys => {
  const a = sys?.orthodoxAlertLevel ?? 'none';
  return a === 'shutdown' ? 'active' : (ALERT_LEVELS.includes(a) ? a : 'none');
};

const SUBSYSTEMS = [
  { key: 'access',  label: 'Access'  },
  { key: 'files',   label: 'Files'   },
  { key: 'control', label: 'Control' },
  { key: 'index',   label: 'Index'   },
  { key: 'slave',   label: 'Slave'   },
];

// ─────────────────────────────────────────────────────────────────────────────

export class SR3EHostSheetOrthodox extends foundry.applications.sheets.ActorSheetV2 {

  _activeTab = 'overview';

  static DEFAULT_OPTIONS = {
    classes: ['sr3e', 'sheet', 'actor', 'host', 'host-orthodox'],
    tag: 'form',
    position: { width: 620, height: 560 },
    resizable: true,
    window: { resizable: true },
    form: {
      submitOnChange: true,
      closeOnSubmit:  false,
    },
    actions: {
      switchTab:       SR3EHostSheetOrthodox._onSwitchTab,
      setAlertLevel:   SR3EHostSheetOrthodox._onSetAlertLevel,
      setSecCode:      SR3EHostSheetOrthodox._onSetSecCode,
      addIC:              SR3EHostSheetOrthodox._onAddIC,
      removeIC:           SR3EHostSheetOrthodox._onRemoveIC,
      deployIC:           SR3EHostSheetOrthodox._onDeployIC,
      openLinkedActor:    SR3EHostSheetOrthodox._onOpenLinkedActor,
      addTriggerStep:     SR3EHostSheetOrthodox._onAddTriggerStep,
      removeTriggerStep:  SR3EHostSheetOrthodox._onRemoveTriggerStep,
      generateTriggers:   SR3EHostSheetOrthodox._onGenerateTriggers,
      nastySurprise:      SR3EHostSheetOrthodox._onNastySurprise,
      hostReset:          SR3EHostSheetOrthodox._onHostReset,
      toggleUV:           SR3EHostSheetOrthodox._onToggleUV,
      rollPaydata:        SR3EHostSheetOrthodox._onRollPaydata,
      buildHost:          SR3EHostSheetOrthodox._onBuildHost,
      hostShutdown:       SR3EHostSheetOrthodox._onHostShutdown,
    },
  };

  get title() { return `${this.actor.name} — DataHost`; }

  async render(options = {}, _options2 = {}) {
    if (!game.user.isGM) {
      ui.notifications.warn('Host sheets are visible to Game Masters only.');
      return this;
    }
    return super.render(options, _options2);
  }

  async _renderHTML(_context, _options) {
    const div = document.createElement('div');
    div.style.cssText = 'flex:1;min-height:0;display:flex;flex-direction:column;';
    div.innerHTML = this._buildSheet(this.actor, this.actor.system);
    return div;
  }

  _replaceHTML(result, content, _options) {
    const savedScroll = content.querySelector('.host-body')?.scrollTop ?? 0;
    content.replaceChildren(result);
    const body = content.querySelector('.host-body');
    if (body) body.scrollTop = savedScroll;
  }

  _onRender(_context, _options) {
    // TODO: enrich notes field, wire drag-drop for IC assignment
  }

  // ── Sheet build ─────────────────────────────────────────────────────────────

  _buildSheet(actor, sys) {
    return `
      <div class="sr3e-inner">
        ${this._buildHeader(actor, sys)}
        ${this._buildTabBar()}
        <div class="host-body" style="flex:1;overflow-y:auto;padding:12px;">
          ${this._activeTab === 'overview' && actor.getFlag('The2ndChumming3e', 'orthoUV') ? SR3EHostSheetOrthodox.uvPanel(sys) : ''}
          ${this._activeTab === 'overview' ? this._buildOverviewTab(actor, sys) : ''}
          ${this._activeTab === 'ic'       ? this._buildICTab(actor, sys)       : ''}
          ${this._activeTab === 'notes'    ? this._buildNotesTab(actor, sys)    : ''}
        </div>
      </div>`;
  }

  _buildHeader(actor, sys) {
    const code  = sys.orthodoxSecurityCode ?? 'Green';
    const uv    = !!actor.getFlag('The2ndChumming3e', 'orthoUV');
    const alert = _alertOf(sys);
    const badCode = SEC_CODES.includes(code) ? '' : `<span style="color:var(--sr-red);font-size:11px;margin-left:4px"
      data-tooltip="Security Codes are Blue, Green, Orange and Red (SR3 p.203)">⚠ "${code}" isn't a security code: pick one</span>`;

    const codeBtns = SEC_CODES.map(c => {
      const active = c === code;
      return `<button type="button" data-action="setSecCode" data-code="${c}"
        style="padding:2px 8px;border-radius:3px;font-size:11px;cursor:pointer;
          background:${active ? SEC_COLORS[c] : 'var(--sr-surface)'};
          color:${active ? '#fff' : 'var(--sr-muted)'};
          border:1px solid ${active ? SEC_COLORS[c] : 'var(--sr-border)'};"
        >${c}</button>`;
    }).join('');

    const alertBtns = ALERT_LEVELS.map(a => {
      const active = a === alert;
      return `<button type="button" data-action="setAlertLevel" data-level="${a}"
        style="padding:2px 8px;border-radius:3px;font-size:11px;cursor:pointer;
          background:${active ? ALERT_COLORS[a] : 'var(--sr-surface)'};
          color:${active ? '#fff' : 'var(--sr-muted)'};
          border:1px solid ${active ? ALERT_COLORS[a] : 'var(--sr-border)'};"
        >${ALERT_LABELS[a]}</button>`;
    }).join('');

    return `
      <header style="display:flex;align-items:center;gap:10px;padding:8px 12px;
                     border-bottom:1px solid var(--sr-border);background:var(--sr-surface);">
        <img src="${actor.img}"
          style="width:44px;height:44px;object-fit:cover;border-radius:4px;border:1px solid var(--sr-border);">
        <div style="flex:1;min-width:0;">
          <input type="text" name="name" value="${actor.name}"
            style="font-size:16px;font-weight:bold;background:none;border:none;color:var(--sr-text);width:100%;padding:0;">
          <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:5px;align-items:center;">
            <span style="font-size:11px;color:var(--sr-muted);margin-right:2px;">Security:</span>
            ${codeBtns}${badCode}
            <button type="button" data-action="toggleUV"
              data-tooltip="Ultraviolet host: physical rules, hot ASIST only, damage goes to the meat body (MTX 48–49)"
              style="padding:2px 8px;border-radius:3px;font-size:11px;cursor:pointer;
                background:${uv ? '#7a3fc2' : 'var(--sr-surface)'};color:${uv ? '#fff' : 'var(--sr-muted)'};
                border:1px solid ${uv ? '#7a3fc2' : 'var(--sr-border)'};">UV</button>
            <button type="button" data-action="buildHost"
              data-tooltip="Build this host: roll its Security Value and subsystem ratings by Intrusion Difficulty (SR3 p.205), optionally its sheaf and paydata"
              style="padding:2px 8px;border-radius:3px;font-size:11px;cursor:pointer;
                background:var(--sr-surface);color:var(--sr-accent);border:1px solid var(--sr-accent);">🏗 Build</button>
            <span style="font-size:11px;color:var(--sr-muted);margin-left:8px;margin-right:2px;">Alert:</span>
            ${alertBtns}
          </div>
        </div>
      </header>`;
  }

  _buildTabBar() {
    const tabs = [
      { id: 'overview', label: 'Overview' },
      { id: 'ic',       label: 'IC'       },
      { id: 'notes',    label: 'Notes'    },
    ];
    const btns = tabs.map(t => {
      const active = this._activeTab === t.id;
      return `<button type="button" data-action="switchTab" data-tab="${t.id}"
        style="padding:5px 14px;border:none;border-radius:3px;font-size:12px;cursor:pointer;
          background:${active ? 'var(--sr-accent)' : 'transparent'};
          color:${active ? '#fff' : 'var(--sr-muted)'};"
        >${t.label}</button>`;
    }).join('');
    return `<nav style="display:flex;gap:4px;padding:6px 12px;
                        border-bottom:1px solid var(--sr-border);background:var(--sr-surface);">${btns}</nav>`;
  }

  // ── Overview tab ─────────────────────────────────────────────────────────────

  _buildOverviewTab(_actor, sys) {
    const sub = sys.orthodoxSubsystems ?? {};

    const rows = SUBSYSTEMS.map(s => {
      const val = sub[s.key] ?? 0;
      return `
        <div style="display:flex;align-items:center;gap:10px;padding:4px 0;">
          <label style="width:56px;font-size:13px;color:var(--sr-muted);text-align:right;">${s.label}</label>
          <input type="number" name="system.orthodoxSubsystems.${s.key}"
            value="${val}" min="0" max="12"
            style="width:54px;text-align:center;background:var(--sr-surface);
                   border:1px solid var(--sr-border);color:var(--sr-text);
                   border-radius:3px;padding:3px 4px;font-size:14px;">
          ${val === 0
            ? '<span style="font-size:11px;color:var(--sr-dim);font-style:italic;">not present</span>'
            : `<span style="font-size:11px;color:var(--sr-muted);">Rating ${val}</span>`}
        </div>`;
    }).join('');

    const secVal = sys.orthodoxSecurityValue ?? 0;

    return `
      <section>
        <h3 style="font-size:12px;color:var(--sr-accent);margin:0 0 8px;
                   text-transform:uppercase;letter-spacing:.06em;">Subsystem Ratings</h3>
        <p style="font-size:11px;color:var(--sr-dim);margin:0 0 10px;">
          Set to 0 for subsystems this host does not support.
        </p>
        <div style="display:inline-flex;flex-direction:column;gap:2px;">${rows}</div>

        <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--sr-border);">
          <h3 style="font-size:12px;color:var(--sr-accent);margin:0 0 8px;
                     text-transform:uppercase;letter-spacing:.06em;">Security Value</h3>
          <p style="font-size:11px;color:var(--sr-dim);margin:0 0 8px;">
            Dice pool for IC attack tests and IC damage resistance tests (SR3 p.212).
          </p>
          <div style="display:flex;align-items:center;gap:10px;">
            <input type="number" name="system.orthodoxSecurityValue"
              value="${secVal}" min="0" max="20"
              style="width:54px;text-align:center;background:var(--sr-surface);
                     border:1px solid var(--sr-border);color:var(--sr-text);
                     border-radius:3px;padding:3px 4px;font-size:14px;">
            <span style="font-size:12px;color:var(--sr-muted);">${secVal}d6 for IC attacks &amp; soak</span>
          </div>
        </div>

        ${this._buildTriggerSteps(sys)}
      </section>`;
  }

  // ── IC tab ───────────────────────────────────────────────────────────────────

  _buildICTab(_actor, sys) {
    const icList = sys.orthodoxActiveIC ?? [];

    const rows = icList.length
      ? icList.map((ic, i) => `
          <div style="display:flex;align-items:center;gap:8px;padding:5px 0;
                      border-bottom:1px solid var(--sr-border);">
            <span style="flex:1;font-size:13px;">${ic.name}</span>
            <span style="font-size:11px;color:var(--sr-muted);min-width:70px;">${ic.icType ?? ''}</span>
            <span style="font-size:11px;color:var(--sr-muted);">Rtg ${ic.rating ?? '—'}</span>
            <span style="font-size:11px;color:var(--sr-muted);min-width:80px;">
              ${ic.alertRequired === 'any' ? 'Any alert' : (ic.alertRequired ?? 'any')}
            </span>
            <button type="button" data-action="deployIC" data-index="${i}" title="Deploy to combat tracker"
              style="padding:2px 7px;font-size:11px;background:var(--sr-accent);color:#fff;
                     border:none;border-radius:3px;cursor:pointer;">▶</button>
            <button type="button" data-action="openLinkedActor" data-actor-id="${ic.actorId}"
              title="Open actor sheet"
              style="padding:2px 6px;font-size:11px;background:var(--sr-surface);
                     border:1px solid var(--sr-border);border-radius:3px;cursor:pointer;">✎</button>
            <button type="button" data-action="removeIC" data-index="${i}" title="Remove from host"
              style="padding:2px 6px;font-size:11px;background:none;border:none;
                     color:var(--sr-red);cursor:pointer;">✕</button>
          </div>`)
        .join('')
      : `<p style="color:var(--sr-dim);font-size:12px;font-style:italic;">No IC assigned to this host.</p>`;

    return `
      <section>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <h3 style="font-size:12px;color:var(--sr-accent);margin:0;
                     text-transform:uppercase;letter-spacing:.06em;">IC Programs</h3>
          <button type="button" data-action="addIC"
            style="padding:3px 10px;font-size:12px;background:var(--sr-accent);
                   color:#fff;border:none;border-radius:3px;cursor:pointer;">+ Add IC</button>
        </div>
        ${rows}
      </section>`;
  }

  // ── Notes tab ────────────────────────────────────────────────────────────────

  _buildNotesTab(_actor, sys) {
    return `
      <section>
        <h3 style="font-size:12px;color:var(--sr-accent);margin:0 0 8px;
                   text-transform:uppercase;letter-spacing:.06em;">Notes</h3>
        <textarea name="system.notes"
          style="width:100%;min-height:320px;box-sizing:border-box;
                 background:var(--sr-surface);border:1px solid var(--sr-border);
                 color:var(--sr-text);border-radius:4px;padding:8px;
                 font-size:12px;resize:vertical;">${sys.notes ?? ''}</textarea>
      </section>`;
  }

  // ── Trigger step table ───────────────────────────────────────────────────────

  _buildTriggerSteps(sys) {
    const steps = (sys.triggerSteps ?? []).slice().sort((a, b) => (a.tally ?? 0) - (b.tally ?? 0));
    const code  = sys.orthodoxSecurityCode ?? 'Green';
    const secColor = SEC_COLORS[code] ?? 'var(--sr-accent)';

    const rows = steps.length
      ? steps.map((s, i) => {
          const tally = s.tally ?? 0;
          const event = (s.event ?? '').replace(/"/g, '&quot;');
          return `
            <tr style="border-bottom:1px solid var(--sr-border);">
              <td style="width:56px;padding:4px 6px;text-align:center;">
                <input type="number" id="ost-tally-${i}" data-step-idx="${i}"
                  value="${tally}" min="0"
                  style="width:46px;text-align:center;background:var(--sr-surface);
                         border:1px solid var(--sr-border);color:var(--sr-text);
                         border-radius:3px;padding:2px;font-size:13px;">
              </td>
              <td style="padding:4px 6px;">
                <input type="text" id="ost-event-${i}" data-step-idx="${i}"
                  value="${event}"
                  placeholder="e.g. Probe 5 activates / Passive Alert"
                  style="width:100%;background:var(--sr-surface);
                         border:1px solid var(--sr-border);color:var(--sr-text);
                         border-radius:3px;padding:3px 6px;font-size:12px;box-sizing:border-box;">
              </td>
              <td style="width:28px;padding:4px 2px;text-align:center;">
                <button type="button" data-action="removeTriggerStep" data-index="${i}"
                  title="Remove step"
                  style="background:none;border:none;color:var(--sr-red);
                         font-size:14px;cursor:pointer;padding:2px 4px;">✕</button>
              </td>
            </tr>`;
        }).join('')
      : `<tr><td colspan="3" style="padding:8px 6px;font-size:12px;color:var(--sr-dim);
                                     font-style:italic;">No trigger steps defined.</td></tr>`;

    return `
      <div style="margin-top:16px;padding-top:12px;border-top:1px solid var(--sr-border);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
          <div>
            <h3 style="font-size:12px;color:${secColor};margin:0;
                       text-transform:uppercase;letter-spacing:.06em;">Security Sheaf</h3>
            <p style="font-size:11px;color:var(--sr-dim);margin:2px 0 0;">
              Tally threshold → triggered event (SR3 p.210–211). When a decker's tally reaches a step, the GM gets a whispered card listing its events.
            </p>
          </div>
          <div style="display:flex;gap:4px">
          <button type="button" data-action="generateTriggers"
            data-tooltip="Roll a random sheaf: each step = previous + ⌈1D6 ÷ 2⌉ + ${ORTHO_TRIGGER_MOD[code] ?? 3} for ${code}, its event from the Alert, IC, IC Rating and IC Options tables (SR3 p.211, MTX 113–116)"
            style="padding:3px 10px;font-size:12px;background:var(--sr-surface);
                   color:var(--sr-accent);border:1px solid var(--sr-accent);
                   border-radius:3px;cursor:pointer;">🎲 Generate</button>
          <button type="button" data-action="hostReset"
            data-tooltip="Roll how long this host takes to reset after a decker logs off (SR3 p.212)"
            style="padding:3px 10px;font-size:12px;background:var(--sr-surface);
                   color:var(--sr-accent);border:1px solid var(--sr-accent);
                   border-radius:3px;cursor:pointer;">⟲ Reset</button>
          <button type="button" data-action="rollPaydata"
            data-tooltip="Roll this host's paydata: Paydata Points, each file's size and its defense (MTX 50)"
            style="padding:3px 10px;font-size:12px;background:var(--sr-surface);
                   color:var(--sr-accent);border:1px solid var(--sr-accent);
                   border-radius:3px;cursor:pointer;">💾 Paydata</button>
          <button type="button" data-action="hostShutdown"
            data-tooltip="Start a host shutdown sequence: roll how many Combat Turns it lasts and when the final warning sounds (MTX 112)"
            style="padding:3px 10px;font-size:12px;background:var(--sr-surface);
                   color:var(--sr-accent);border:1px solid var(--sr-accent);
                   border-radius:3px;cursor:pointer;">⏻ Shutdown</button>
          <button type="button" data-action="nastySurprise"
            data-tooltip="Roll a nasty surprise for a tough system and whisper it to the GM (MTX 116)"
            style="padding:3px 10px;font-size:12px;background:var(--sr-surface);
                   color:var(--sr-accent);border:1px solid var(--sr-accent);
                   border-radius:3px;cursor:pointer;">😈 Surprise</button>
          <button type="button" data-action="addTriggerStep"
            style="padding:3px 10px;font-size:12px;background:var(--sr-surface);
                   color:var(--sr-accent);border:1px solid var(--sr-accent);
                   border-radius:3px;cursor:pointer;">+ Step</button>
          </div>
        </div>
        <table id="ost-trigger-table"
          style="width:100%;border-collapse:collapse;font-size:13px;">
          <thead>
            <tr style="border-bottom:1px solid var(--sr-border);">
              <th style="width:56px;padding:2px 6px;font-size:11px;
                         color:var(--sr-muted);font-weight:normal;text-align:center;">Tally</th>
              <th style="padding:2px 6px;font-size:11px;
                         color:var(--sr-muted);font-weight:normal;text-align:left;">Event</th>
              <th style="width:28px;"></th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
  }

  // ── Action handlers ──────────────────────────────────────────────────────────

  static _onSwitchTab(_event, btn) {
    this._activeTab = btn.dataset.tab;
    this.render();
  }

  static async _onSetAlertLevel(_event, btn) {
    await this.actor.update({ 'system.orthodoxAlertLevel': btn.dataset.level });
  }

  static async _onSetSecCode(_event, btn) {
    await this.actor.update({ 'system.orthodoxSecurityCode': btn.dataset.code });
  }

  static async _onAddIC() {
    const icActors = game.actors.filter(a => a.type === 'ic');
    if (!icActors.length) {
      return void ui.notifications.warn('No IC actors found. Create IC actors in the Actors directory first.');
    }

    const actorOpts = icActors
      .map(a => `<option value="${a.id}">${a.name}</option>`)
      .join('');
    const alertOpts = ['any', ...ALERT_LEVELS.filter(a => a !== 'none')]
      .map(a => `<option value="${a}">${a === 'any' ? 'Any (always present)' : ALERT_LABELS[a]}</option>`)
      .join('');

    let result = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'Assign IC to Host' },
      content: `
        <div style="display:flex;flex-direction:column;gap:8px;padding:4px 0;">
          <label style="font-size:12px;color:var(--sr-muted);">IC Actor</label>
          <select id="orth-ic-actor"
            style="background:var(--sr-surface);border:1px solid var(--sr-border);
                   color:var(--sr-text);padding:4px;border-radius:3px;">${actorOpts}</select>
          <label style="font-size:12px;color:var(--sr-muted);margin-top:4px;">Deploys when alert reaches</label>
          <select id="orth-ic-alert"
            style="background:var(--sr-surface);border:1px solid var(--sr-border);
                   color:var(--sr-text);padding:4px;border-radius:3px;">${alertOpts}</select>
        </div>`,
      buttons: [
        {
          label: 'Add',
          action: 'add',
          default: true,
          callback: (_e, _b, dialog) => {
            const actorId      = dialog.element.querySelector('#orth-ic-actor')?.value;
            const alertRequired = dialog.element.querySelector('#orth-ic-alert')?.value;
            const a = game.actors.get(actorId);
            if (a) result = {
              actorId,
              name:          a.name,
              icType:        a.system?.icType ?? '',
              rating:        a.system?.rating ?? 0,
              alertRequired,
            };
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!result) return;

    const current = foundry.utils.deepClone(this.actor.system.orthodoxActiveIC ?? []);
    current.push(result);
    await this.actor.update({ 'system.orthodoxActiveIC': current });
  }

  static async _onRemoveIC(_event, btn) {
    const idx     = parseInt(btn.dataset.index);
    const current = foundry.utils.deepClone(this.actor.system.orthodoxActiveIC ?? []);
    const [gone] = current.splice(idx, 1);
    await this.actor.update({ 'system.orthodoxActiveIC': current });
    // A removed IC is no longer running on this host, so it stops being a cybercombat target.
    const icActor = gone?.actorId ? game.actors.get(gone.actorId) : null;
    if (icActor && (icActor.system.activeHostId ?? '') === this.actor.id && icActor.isOwner) {
      await icActor.update({ 'system.deployed': false });
    }
  }

  static async _onDeployIC(_event, btn) {
    const idx   = parseInt(btn.dataset.index);
    const entry = (this.actor.system.orthodoxActiveIC ?? [])[idx];
    if (!entry) return;

    const icActor = game.actors.get(entry.actorId);
    if (!icActor) return void ui.notifications.warn(`IC actor "${entry.name}" not found in world.`);

    // Running on this host: the IC is now a target for the decker's Cybercombat button
    // and attacks from this host's Security Value (SR3 p.212).
    await icActor.update({ 'system.deployed': true, 'system.activeHostId': this.actor.id });

    const combat = game.combat;
    if (!combat) {
      return void ui.notifications.info(`${icActor.name} is running on ${this.actor.name}. No combat encounter is active, so it wasn't added to the tracker.`);
    }
    if (combat.combatants.some(c => c.actorId === icActor.id)) {
      return void ui.notifications.info(`${icActor.name} is running on ${this.actor.name} and already in the combat tracker.`);
    }
    const token = icActor.getActiveTokens()[0];
    await combat.createEmbeddedDocuments('Combatant', [{
      actorId: icActor.id,
      tokenId: token?.id ?? null,
      name:    icActor.name,
    }]);
    ui.notifications.info(`${icActor.name} deployed to the combat tracker.`);
  }

  static _onOpenLinkedActor(_event, btn) {
    game.actors.get(btn.dataset.actorId)?.sheet.render(true);
  }

  static async _onAddTriggerStep() {
    const current = foundry.utils.deepClone(this.actor.system.triggerSteps ?? []);
    current.push({ tally: (current.length ? Math.max(...current.map(s => s.tally ?? 0)) + 1 : 1), event: '' });
    await this.actor.update({ 'system.triggerSteps': current });
  }

  /** Roll a random sheaf of 8 trigger steps and their events (SR3 p.211, MTX 113–116). */
  static async _onGenerateTriggers() {
    const sys  = this.actor.system;
    const code = sys.orthodoxSecurityCode ?? 'Green';
    if ((sys.triggerSteps ?? []).length) {
      const ok = await foundry.applications.api.DialogV2.confirm({
        window: { title: 'Replace the security sheaf?' },
        content: `<p>This host already has ${(sys.triggerSteps ?? []).length} trigger steps. Replace them?</p>`,
      });
      if (!ok) return;
    }
    const steps = orthoGenerateSheaf({ code, sv: sys.orthodoxSecurityValue ?? 4, count: 8 });
    await this.actor.update({ 'system.triggerSteps': steps });
  }

  /**
   * Host builder (SR3 p.205): the GM picks the security code and Intrusion Difficulty; the
   * Security Value and each subsystem are rolled on the Host Rating Table. Optionally rolls a
   * sheaf (SR3 p.211, MTX 113–116) and paydata (MTX 50). Everything stays editable.
   */
  static async _onBuildHost() {
    const sys  = this.actor.system;
    const cur  = sys.orthodoxSecurityCode ?? 'Green';
    const codes = ['Blue', 'Green', 'Orange', 'Red'].map(c => `<option ${c === cur ? 'selected' : ''}>${c}</option>`).join('');
    const diffs = Object.keys(ORTHO_HOST_RATINGS).map(d => `<option ${d === 'Average' ? 'selected' : ''}>${d}</option>`).join('');
    let opts = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.actor.name}: Build Host` },
      content: `<div style="display:flex;flex-direction:column;gap:8px;padding:6px 0">
        <label>Security code: <select id="hb-code">${codes}</select></label>
        <label>Intrusion Difficulty: <select id="hb-diff">${diffs}</select></label>
        <label><input type="checkbox" id="hb-sheaf" checked> Roll a security sheaf (8 steps)</label>
        <label><input type="checkbox" id="hb-pay"> Roll paydata (whispered to the GM)</label>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">
          Easy: Security Value 1D3+3, subsystems 1D3+7. Average: 1D3+6, 2D3+9. Hard: 2D3+6, 1D6+12. Each subsystem is
          rolled separately. The code reflects how sensitive the data is: Blue public, Green average, Orange confidential,
          Red top secret (SR3 p.205). This replaces the host's Security Value, subsystems and, if ticked, its sheaf.</p>
      </div>`,
      buttons: [
        { label: 'Build', action: 'ok', default: true, callback: (_e, _b, dlg) => {
          const q = s => dlg.element.querySelector(s);
          opts = { code: q('#hb-code').value, diff: q('#hb-diff').value, sheaf: q('#hb-sheaf').checked, pay: q('#hb-pay').checked };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!opts) return;
    const r = orthoHostRatings({ difficulty: opts.diff });
    const upd = {
      'system.orthodoxSecurityCode':  opts.code,
      'system.orthodoxSecurityValue': r.sv,
      'system.orthodoxSubsystems':    r.subsystems,
    };
    if (opts.sheaf) upd['system.triggerSteps'] = orthoGenerateSheaf({ code: opts.code, sv: r.sv, count: 8 });
    await this.actor.update(upd);
    const s = r.subsystems;
    ui.notifications.info(`${this.actor.name}: ${opts.code}-${r.sv}/${s.access}/${s.control}/${s.index}/${s.files}/${s.slave} (${opts.diff}, SR3 p.205).`);
    if (opts.pay) await SR3EHostSheetOrthodox._onRollPaydata.call(this);
  }

  /**
   * Host shutdown (MTX 112), whispered to the GM: the sequence length, the final-warning turn,
   * and what happens at each turn and at the end.
   */
  static async _onHostShutdown() {
    const sv = this.actor.system.orthodoxSecurityValue ?? 0;
    const { turns, warning } = orthoShutdown({ sv });
    await ChatMessage.create({
      speaker: { alias: this.actor.name },
      whisper: ChatMessage.getWhisperRecipients('GM').map(u => u.id),
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">⏻ ${this.actor.name}: shutdown sequence</div>
        <div style="font-size:12px">The host shuts down at the end of <strong>${turns} Combat Turn${turns !== 1 ? 's' : ''}</strong>
          (${Math.ceil(sv / 2)}D6). The final warning goes to every user when <strong>${warning} turn${warning !== 1 ? 's' : ''}</strong>
          remain${warning >= turns ? ', so straight away' : ''}.
          <div style="color:var(--sr-muted);margin-top:4px">At the end of each Combat Turn make a secret Sensor Test for each
          user against the number of turns left; once one succeeds that user knows a shutdown is coming but not when.
          At shutdown everyone online is dumped and suffers dumpshock (SR3 p.227); programs, frames, agents and IC crash,
          and ongoing and monitored operations end (MTX 112).</div></div></div>`,
    });
  }

  /** The UV host rules (MTX 48–49), shown on a host marked Ultraviolet. */
  static uvPanel(sys) {
    const sv = sys.orthodoxSecurityValue ?? 0;
    return `<div style="margin-bottom:10px;padding:8px;border:1px solid #7a3fc2;border-radius:4px;font-size:11px;line-height:1.45">
      <strong style="color:#a070e0">Ultraviolet host (MTX 48–49)</strong><br>
      Only a cyberterminal with a <strong>hot ASIST</strong> can connect; cold ASIST or tortoise mode simply fails.
      Treat everyone (IC and programs too) as physical bodies in a physical world: persona ratings aren't used; Body and
      Strength = Bod, Quickness = Evasion, Charisma, Intelligence and Willpower unchanged; Reaction as normal with the
      Response Increase and pure DNI bonuses but no reality filter. Only Hacking Pool (and Task Pool for technical tasks)
      can be used. Normal skills work (magical skills don't); half Computer (Programming), rounded down, stands in for a
      missing skill. Utilities appear as physical tools. <strong>All damage goes to the meat body.</strong> The decker can't
      switch modes or swap utilities (GM may allow a Willpower (${sv}) Test). Jacking out: Willpower (${sv + 4}) Test,
      −2 with ICCM, then (${sv + 4})D Stun dumpshock (ICCM: ${sv + 2}S).
    </div>`;
  }

  static async _onToggleUV() {
    const on = !!this.actor.getFlag('The2ndChumming3e', 'orthoUV');
    if (on) await this.actor.unsetFlag('The2ndChumming3e', 'orthoUV');
    else    await this.actor.setFlag('The2ndChumming3e', 'orthoUV', true);
  }

  /** Random paydata (MTX 50), whispered to the GM. */
  static async _onRollPaydata() {
    const sys  = this.actor.system;
    const code = sys.orthodoxSecurityCode ?? 'Green';
    const { points, files } = orthoPaydata({ code, sv: sys.orthodoxSecurityValue ?? 4 });
    const rows = files.map((f, i) => `<li>Point ${i + 1}: <strong>${f.size} Mp</strong>, ${f.defense}</li>`).join('');
    await ChatMessage.create({
      speaker: { alias: this.actor.name },
      whisper: ChatMessage.getWhisperRecipients('GM').map(u => u.id),
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">💾 ${this.actor.name}: paydata</div>
        <div style="font-size:12px">${code} host: <strong>${points} Paydata Point${points !== 1 ? 's' : ''}</strong>
          (Paydata Points and Paydata File Defenses Tables, MTX 50).${rows ? `<ul style="margin:4px 0 0 16px;padding:0">${rows}</ul>` : ''}
          <div style="color:var(--sr-muted);margin-top:4px">Each Locate Paydata success finds one point (MTX 100). A point sells for
          5,000¥ base, and the decker loses 1 point per day unsold, least valuable first.</div></div></div>`,
    });
  }

  /** Nasty Surprises Table (MTX 116): an esoteric security feature, whispered to the GM. */
  static async _onNastySurprise() {
    const result = orthoNastySurprise();
    await ChatMessage.create({
      speaker: { alias: this.actor.name },
      whisper: ChatMessage.getWhisperRecipients('GM').map(u => u.id),
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">😈 ${this.actor.name}: nasty surprise</div>
        <div style="font-size:12px"><strong>${result}</strong> (Nasty Surprises Table, MTX 116)</div></div>`,
    });
  }

  /**
   * Host reset (SR3 p.212): Blue hosts reset completely in 2D6 minutes. Green, Orange and Red
   * hosts start after 3D6 minutes if no alert was triggered; after an alert their tally drops
   * by 1D6 every 5 / 10 / 15 minutes, and IC keeps running until the tally falls below the
   * step that started it.
   */
  static async _onHostReset() {
    const sys   = this.actor.system;
    const code  = sys.orthodoxSecurityCode ?? 'Green';
    const alert = _alertOf(sys.orthodoxAlertLevel);
    let text;
    if (code === 'Blue') {
      const r = await new Roll('2d6').evaluate();
      text = `Blue host: it resets completely in <strong>${r.total} minutes</strong>: security measures stop and the tally drops to 0.`;
    } else if (alert === 'none') {
      const r = await new Roll('3d6').evaluate();
      text = `${code} host, no alert: it resets after <strong>${r.total} minutes</strong>.`;
    } else {
      const every = { Green: 5, Orange: 10, Red: 15 }[code] ?? 10;
      text = `${code} host on ${alert} alert: roll 1D6 every <strong>${every} minutes</strong> and lower its tally by the result.
        IC keeps running until the tally falls below the step that started it. A decker logging on before the reset ends starts at
        the tally it has dropped to.`;
    }
    await ChatMessage.create({
      speaker: { alias: this.actor.name },
      whisper: ChatMessage.getWhisperRecipients('GM').map(u => u.id),
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">⟲ ${this.actor.name}: host reset</div>
        <div style="font-size:12px">${text} (SR3 p.212)</div></div>`,
    });
  }

  static async _onRemoveTriggerStep(_event, btn) {
    const idx     = parseInt(btn.dataset.index);
    const current = foundry.utils.deepClone(this.actor.system.triggerSteps ?? []);
    // Steps are rendered sorted; find the step by its sorted position
    const sorted = current.map((s, i) => ({ s, i })).sort((a, b) => (a.s.tally ?? 0) - (b.s.tally ?? 0));
    const realIdx = sorted[idx]?.i;
    if (realIdx === undefined) return;
    current.splice(realIdx, 1);
    await this.actor.update({ 'system.triggerSteps': current });
  }

  _onRender(_context, _options) {
    // Save trigger step edits on blur/change
    const table = this.element?.querySelector('#ost-trigger-table');
    if (!table) return;

    const save = async () => {
      const sorted = foundry.utils.deepClone(this.actor.system.triggerSteps ?? [])
        .map((s, i) => ({ s, i })).sort((a, b) => (a.s.tally ?? 0) - (b.s.tally ?? 0));
      const rows = table.querySelectorAll('tbody tr');
      rows.forEach((row, i) => {
        if (i >= sorted.length) return;
        const tallyEl = row.querySelector(`#ost-tally-${i}`);
        const eventEl = row.querySelector(`#ost-event-${i}`);
        if (tallyEl) sorted[i].s.tally = parseInt(tallyEl.value) || 0;
        if (eventEl) sorted[i].s.event = eventEl.value;
      });
      const updated = sorted.map(x => x.s);
      await this.actor.update({ 'system.triggerSteps': updated });
    };

    table.querySelectorAll('input[id^="ost-tally-"], input[id^="ost-event-"]').forEach(inp => {
      inp.addEventListener('blur', save);
      inp.addEventListener('change', save);
    });
  }
}
