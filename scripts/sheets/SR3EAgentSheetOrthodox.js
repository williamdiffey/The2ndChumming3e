import { ORTHO_FRAME_KINDS, ORTHO_CHANNELS, orthoFrameCheck } from '../config.js';
// SR3E Frame / Agent Sheet — Orthodox SR3 Matrix (Shadowrun Matrix p.88–91).
// Registered in place of SR3EAgentSheet when game setting matrixRuleset === 'orthodox'.
//
// A frame or agent is a frame core (rating, persona attributes, Pilot, Initiative dice, Utility
// Payload) carrying utilities. It runs on a host as its own icon, with its own security tally and
// a 10-box Condition Monitor. The design rules warn, never block.

export class SR3EAgentSheetOrthodox extends foundry.applications.sheets.ActorSheetV2 {

  static DEFAULT_OPTIONS = {
    classes: ['sr3e', 'sheet', 'actor', 'agent', 'agent-orthodox'],
    tag: 'form',
    position: { width: 480, height: 700 },
    window: { resizable: true },
    form: {
      submitOnChange: true,
      closeOnSubmit:  false,
    },
    actions: {
      frameCMBox:      SR3EAgentSheetOrthodox._onCMBox,
      frameAttack:     SR3EAgentSheetOrthodox._onAttack,
      frameComprehend: SR3EAgentSheetOrthodox._onComprehend,
      frameInit:       SR3EAgentSheetOrthodox._onInit,
      frameAddUtil:    SR3EAgentSheetOrthodox._onAddUtil,
      frameRemoveUtil: SR3EAgentSheetOrthodox._onRemoveUtil,
    },
  };

  get title() { return `${this.actor.name} — Frame / Agent`; }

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
    if (!this.isEditable) return;
    // Utility rows are a list on the actor, not named form fields.
    this.element.querySelectorAll('.fu-field').forEach(el => {
      el.addEventListener('change', async ev => {
        ev.stopPropagation();
        const list = foundry.utils.deepClone(this.actor.system.orthoUtilities ?? []);
        const i = parseInt(el.dataset.idx);
        if (!list[i]) return;
        list[i][el.dataset.key] = el.dataset.key === 'rating' ? Math.max(0, parseInt(el.value) || 0) : el.value;
        await this.actor.update({ 'system.orthoUtilities': list });
      });
    });
    // A sprite's or daemon's channels (MTX 141) live in a flag.
    this.element.querySelectorAll('.fc-chan').forEach(el => {
      el.addEventListener('change', async ev => {
        ev.stopPropagation();
        await this.actor.update({ [`flags.The2ndChumming3e.orthoChannels.${el.dataset.chan}`]: Math.max(0, parseInt(el.value) || 0) });
      });
    });
  }

  static _check(sys, actor = null) {
    const ctrl = actor ? game.actors.get(sys.operatorActorId ?? '') : null;
    return orthoFrameCheck({
      kind: sys.frameKind ?? 'smart', core: sys.rating ?? 1, persona: sys.orthoPersona ?? {},
      pilot: sys.pilot ?? 0, extraInitDice: sys.extraInitDice ?? 0, payload: sys.utilityPayload ?? 0,
      designerSkill: sys.designerSkill ?? 0, utilities: sys.orthoUtilities ?? [],
      channels: actor?.getFlag('The2ndChumming3e', 'orthoChannels') ?? {},
      otakuChannels: ctrl?.orthoOtaku?.() ? ctrl.orthoChannels() : null,
    });
  }

  _buildSheet(actor, sys) {
    const f     = SR3EAgentSheetOrthodox._check(sys, actor);
    const kind  = sys.frameKind ?? 'smart';
    const dumb  = kind === 'dumb';
    const otk   = !!ORTHO_FRAME_KINDS[kind]?.otaku;   // sprite or daemon (MTX 141–142, 145)
    const uWord = otk ? 'complex form' : 'utility';
    const ctrlA = game.actors.get(sys.operatorActorId ?? '');
    const chans = actor.getFlag('The2ndChumming3e', 'orthoChannels') ?? {};
    const otakuWarn = [];
    if (otk && ctrlA && !ctrlA.orthoOtaku?.()) otakuWarn.push(`Only an otaku creates and commands ${kind}s: ${ctrlA.name} isn't one (MTX 141–142).`);
    if (kind === 'daemon' && ctrlA?.orthoOtaku?.() && !ctrlA.orthoOtaku().echoes?.daemon) otakuWarn.push(`${ctrlA.name} hasn't the Daemon Summoning echo (MTX 145).`);
    const lbl   = 'font-size:11px;color:var(--sr-muted);text-transform:uppercase;letter-spacing:.06em';
    const num   = (name, val, tip, max = 30) => `<input type="number" name="${name}" value="${val ?? 0}" min="0" max="${max}"
        ${tip ? `data-tooltip="${tip}"` : ''} style="width:48px;text-align:center">`;
    const kindOpts = Object.entries(ORTHO_FRAME_KINDS).map(([k, v]) =>
      `<option value="${k}" ${k === kind ? 'selected' : ''}>${v.label}</option>`).join('');

    const hosts = game.actors.filter(a => a.type === 'host' && (game.sr3e?.isLiveActor?.(a) ?? true));
    const hostOpts = `<option value="">— not running —</option>` + hosts.map(h =>
      `<option value="${h.id}" ${h.id === sys.activeHostId ? 'selected' : ''}>${h.name}</option>`).join('');
    const ctrls = game.actors.filter(a => a.type === 'character' && (game.sr3e?.isLiveActor?.(a) ?? true));
    const ctrlOpts = `<option value="">— none —</option>` + ctrls.map(c =>
      `<option value="${c.id}" ${c.id === sys.operatorActorId ? 'selected' : ''}>${c.name}</option>`).join('');

    const cm = sys.woundValue ?? 0;
    const boxes = Array.from({ length: 10 }, (_, i) =>
      `<div data-action="frameCMBox" data-idx="${i + 1}" style="width:20px;height:20px;border:1px solid var(--sr-border-hi);cursor:pointer;
        border-radius:2px;background:${i < cm ? 'var(--sr-red)' : 'var(--sr-surface)'}"></div>`).join('');

    const utils = (sys.orthoUtilities ?? []).map((u, i) => `
      <div style="display:flex;gap:6px;align-items:center">
        <input type="text" class="fu-field" data-idx="${i}" data-key="name" value="${String(u.name ?? '').replace(/"/g, '&quot;')}" placeholder="e.g. Attack-S" style="flex:1">
        <input type="number" class="fu-field" data-idx="${i}" data-key="rating" value="${u.rating ?? 0}" min="0" max="20" style="width:48px;text-align:center">
        <button type="button" data-action="frameRemoveUtil" data-idx="${i}" style="flex:0 0 auto;width:24px;padding:0">✕</button>
      </div>`).join('');

    return `
      <div class="sr3e-inner" style="display:flex;flex-direction:column;flex:1;min-height:0">
        <header style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--sr-border);background:var(--sr-surface)">
          <img src="${actor.img}" data-edit="img" style="width:44px;height:44px;object-fit:cover;border-radius:4px;border:1px solid var(--sr-border)">
          <div style="flex:1;min-width:0">
            <input type="text" name="name" value="${actor.name.replace(/"/g, '&quot;')}" style="font-size:15px;font-weight:bold;background:none;border:none;color:var(--sr-text);width:100%;padding:0">
            <div style="display:flex;gap:8px;align-items:center;margin-top:4px">
              <select name="system.frameKind" style="font-size:12px">${kindOpts}</select>
              <span style="font-size:11px;color:var(--sr-muted)">Shadowrun Matrix ${otk ? (kind === 'daemon' ? 'p.141–142, 145' : 'p.141–142') : 'p.88–91'}</span>
            </div>
          </div>
        </header>
        <div style="padding:10px 12px;display:flex;flex-direction:column;gap:12px;overflow-y:auto;flex:1">

          <section>
            <div style="${lbl};margin-bottom:4px">Frame core (MTX 88–90)</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:12px">
              <label>Core rating ${num('system.rating', sys.rating ?? 1, 'Stands in for the MPCP in any test that needs one; also its icon rating', 20)}</label>
              <label>${otk ? "Otaku's" : "Programmer's"} Computer (Programming) ${num('system.designerSkill', sys.designerSkill, otk ? 'Caps the core rating and the Pilot rating. 0 = not checked' : 'Caps the core rating: dumb ×2, smart ×1.5, agent ×1; and the Pilot rating. 0 = not checked', 20)}</label>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:12px;margin-top:6px">
              <span style="color:var(--sr-muted)">Persona ${f.personaUsed}/${f.personaPts}:</span>
              <label>Bod ${num('system.orthoPersona.bod', sys.orthoPersona?.bod)}</label>
              <label>Evasion ${num('system.orthoPersona.evasion', sys.orthoPersona?.evasion)}</label>
              <label>Masking ${num('system.orthoPersona.masking', sys.orthoPersona?.masking)}</label>
              <label>Sensor ${num('system.orthoPersona.sensor', sys.orthoPersona?.sensor)}</label>
            </div>
            ${otk ? `<div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:12px;margin-top:6px"
                data-tooltip="Channels come out of the same Persona Points; none above the otaku's own (MTX 141)">
              <span style="color:var(--sr-muted)">Channels:</span>
              ${ORTHO_CHANNELS.map(c => `<label>${c[0].toUpperCase()}${c.slice(1)} <input type="number" class="fc-chan" data-chan="${c}" value="${chans[c] ?? 0}" min="0" max="20" style="width:44px;text-align:center"></label>`).join('')}
            </div>` : ''}
            <div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:12px;margin-top:6px">
              <span style="color:var(--sr-muted)">Frame Points ${f.frameUsed}/${f.framePts}:</span>
              ${dumb ? '' : `<label data-tooltip="2 Frame Points each; also its Computer skill">Pilot ${num('system.pilot', sys.pilot)}</label>
              <label data-tooltip="3 Frame Points per extra die">Extra Initiative dice ${num('system.extraInitDice', sys.extraInitDice, '', 4)}</label>`}
              <label data-tooltip="1 Frame Point per point: the total rating of ${uWord}s it can carry">${otk ? 'Complex-form payload' : 'Utility Payload'} ${num('system.utilityPayload', sys.utilityPayload, '', 60)}</label>
            </div>
            <div style="font-size:12px;margin-top:6px;padding:6px 8px;background:var(--sr-card);border-radius:4px">
              ${dumb ? 'Reaction and Initiative: its controller\'s' : `Reaction <strong>${f.reaction}</strong> · Initiative <strong>${f.reaction} + ${f.initDice}D6</strong>`}
              · Hacking Pool <strong>${f.hackPool}</strong>${f.hackPool ? ` (${Math.max(0, f.hackPool - (sys.hackingPoolSpent ?? 0))} left)` : ''}
              · Core size <strong>${f.size} Mp</strong> (rating² × ${f.mult})
            </div>
            ${otk ? `<div style="font-size:11px;color:var(--sr-muted);margin-top:4px">Finishing it costs the otaku ${sys.rating ?? 1} Good Karma (its core rating). It obeys only the otaku who made it, and shares his datatrail (MTX 141–142).</div>` : ''}
            ${(f.warnings.length || otakuWarn.length) ? `<ul style="margin:6px 0 0 16px;font-size:11px;color:var(--sr-amber)">${[...otakuWarn, ...f.warnings].map(w => `<li>⚠ ${w}</li>`).join('')}</ul>` : ''}
          </section>

          <section>
            <div style="${lbl};margin-bottom:4px">${otk ? 'Complex forms' : 'Utilities'} (${f.payloadUsed}/${sys.utilityPayload ?? 0} payload)</div>
            <div style="display:flex;flex-direction:column;gap:4px">${utils || '<div style="font-size:12px;color:var(--sr-dim)">None loaded.</div>'}</div>
            <button type="button" data-action="frameAddUtil" style="margin-top:4px;font-size:11px">＋ Add ${uWord}</button>
            ${f.loadTN ? `<div style="font-size:11px;color:var(--sr-muted);margin-top:4px">Loading these: Computer (Programming) Test, TN ${f.loadTN}, base time ${f.loadDays} days (MTX ${otk ? 142 : 90}).</div>` : ''}
          </section>

          <section>
            <div style="${lbl};margin-bottom:4px">Running (MTX 90–91)</div>
            <div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:12px">
              <label>Host <select name="system.activeHostId">${hostOpts}</select></label>
              <label>Controller <select name="system.operatorActorId">${ctrlOpts}</select></label>
              <label data-tooltip="A frame or agent builds up its own security tally; IC it triggers go after it (MTX 90)">Security tally ${num('system.securityTally', sys.securityTally, '', 99)}</label>
            </div>
            <div style="display:flex;align-items:center;gap:6px;margin-top:8px">
              <span style="font-size:12px;color:var(--sr-muted)">Condition Monitor</span>${boxes}
            </div>
            ${dumb ? '<div style="font-size:11px;color:var(--sr-muted);margin-top:4px">A dumb frame crashes if its controller logs off or is dumped, and only follows him to another system with a Logon operation (MTX 91).</div>' : ''}
          </section>

          <section style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" data-action="frameAttack" style="flex:1">⚔ Attack IC</button>
            ${dumb ? '' : `<button type="button" data-action="frameComprehend" style="flex:1">🧠 Comprehension Test</button>
            <button type="button" data-action="frameInit" style="flex:1">🎲 Initiative</button>`}
          </section>

          <section>
            <div style="${lbl};margin-bottom:4px">Notes</div>
            <textarea name="system.notes" rows="4" style="width:100%">${sys.notes ?? ''}</textarea>
          </section>
        </div>
      </div>`;
  }

  static async _onCMBox(_ev, target) {
    const idx = parseInt(target.dataset.idx) || 0;
    const cur = this.actor.system.woundValue ?? 0;
    await this.actor.update({ 'system.woundValue': cur === idx ? idx - 1 : idx });
  }

  static async _onAttack()     { await this.actor.rollOrthodoxCybercombat(); }
  static async _onComprehend() { await this.actor.rollOrthodoxComprehension(); }

  static async _onInit() {
    const f = SR3EAgentSheetOrthodox._check(this.actor.system, this.actor);
    if (!f.initDice) return void ui.notifications.warn('A dumb frame acts on its controller\'s Initiative (MTX 88).');
    const roll = new Roll(`${f.reaction} + ${f.initDice}d6`);
    await roll.evaluate();
    await roll.toMessage({ flavor: `${this.actor.name} Initiative (Reaction ${f.reaction} + ${f.initDice}D6, MTX 88)`, speaker: { actor: this.actor.id } });
    const combatant = game.combat?.combatants.find(c => c.actorId === this.actor.id);
    if (combatant) await combatant.update({ initiative: roll.total });
  }

  static async _onAddUtil() {
    const list = foundry.utils.deepClone(this.actor.system.orthoUtilities ?? []);
    list.push({ name: '', rating: 1 });
    await this.actor.update({ 'system.orthoUtilities': list });
  }

  static async _onRemoveUtil(_ev, target) {
    const list = foundry.utils.deepClone(this.actor.system.orthoUtilities ?? []);
    list.splice(parseInt(target.dataset.idx), 1);
    await this.actor.update({ 'system.orthoUtilities': list });
  }
}
