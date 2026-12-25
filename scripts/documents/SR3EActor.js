import { SR3EItem } from './SR3EItem.js';
import { isActiveSkillItem, isMartialArtSkill, isVCRItem, vcrItemRating, orthoICType, orthoFrameCheck, orthoConstructCheck, ORTHO_WORMS, orthoDeathwormMod, ORTHO_FRAME_KINDS, ORTHO_CHANNELS, orthoLivingPersona, orthoFadingTest, orthoSubmersionCost, orthoProgramSize, orthoProgramPlan, orthoProgrammingTN, orthoUpgradeBase, orthoProgrammingResult, orthoProgrammingTeam, MATRIX_SEARCH_TYPES, MATRIX_SAMPLE_DATABASES, matrixSearchTN, matrixSearchHours, matrixSearchSplits, matrixSearchMax } from '../config.js';

export class SR3EActor extends Actor {

  /** The npc type is retired (NPCs are characters): leave it out of the "Create Actor" dialog. */
  static async createDialog(data = {}, createOptions = {}, dialogOptions = {}, renderOptions = {}) {
    const types = (dialogOptions.types ?? this.TYPES).filter(t => t !== 'npc');
    return super.createDialog(data, createOptions, { ...dialogOptions, types }, renderOptions);
  }

  /** @inheritdoc — see SR3EItem.migrateData for explanation */
  static migrateData(source) {
    if ( source.flags ) {
      const desc = Object.getOwnPropertyDescriptor(source.flags, "exportSource");
      if ( desc?.get ) {
        delete source.flags.exportSource;
      } else if ( desc?.value !== undefined ) {
        source._stats ??= {};
        source._stats.exportSource = {
          worldId:       source.flags.exportSource?.world ?? null,
          uuid:          null,
          coreVersion:   source.flags.exportSource?.coreVersion ?? null,
          systemId:      source.flags.exportSource?.system ?? null,
          systemVersion: source.flags.exportSource?.systemVersion ?? null,
        };
        delete source.flags.exportSource;
      }
    }
    return super.migrateData(source);
  }

  // /** @override */
  // constructor(data, context) {
  //   super(data, context);
    
  //   // Ensure system object exists
  //   if (!this.system) {
  //     this.system = {};
  //   }
  //   if (!this.system.attributes) {
  //     this.system.attributes = {};
  //   }
  //   if (!this.system.wounds) {
  //     this.system.wounds = {
  //       stun: { value: 0, max: 10 },
  //       physical: { value: 0, max: 10 },
  //       overflow: { value: 0 }
  //     };
  //   }
  // }

  /** @override */
  prepareDerivedData() {
   // Guard: If system isn't ready yet, don't proceed with data preparation.
    if (!this.system) return;

    const sys  = this.system;
    // Always ensure attributes and wounds exist on sys so writes persist
    if (!sys.attributes) sys.attributes = {};
    if (!sys.wounds)     sys.wounds     = { stun: { value: 0, max: 10 }, physical: { value: 0, max: 10 }, overflow: { value: 0 } };
    const attr = sys.attributes;
    const w    = sys.wounds;

    // FIX: Ensure attributes have value property for rolling
    this._ensureAttributeValues(attr);

    const stunVal = w.stun?.value     ?? 0;
    const physVal = w.physical?.value ?? 0;
    const rawWoundMod = -(SR3EActor._trackMod(stunVal) + SR3EActor._trackMod(physVal));
    sys.rawWoundMod   = rawWoundMod;
    sys.woundMod      = Math.min(0, rawWoundMod + (sys.stimBonus ?? 0));

    if (this.type === 'character' || this.type === 'npc') {
      this._prepareCharacter(sys, attr);
    } else if (this.type === 'vehicle') {
      this._prepareVehicle(sys, attr);
    } else if (this.type === 'host') {
      this._prepareHost(sys);
    } else if (this.type === 'ic') {
      this._prepareIC(sys);
    } else if (this.type === 'agent') {
      this._prepareAgent(sys);
    } else if (this.type === 'ward') {
      this._prepareWard(sys);
    }
  }

  _prepareWard(sys) {
    sys.maxForce = Math.max(1, sys.maxForce ?? 1);
    sys.damage   = Math.max(0, Math.min(sys.maxForce, sys.damage ?? 0));
    sys.force    = Math.max(0, sys.maxForce - sys.damage);
  }

  _prepareHost(sys) {
    if (!sys.derived) sys.derived = {};
    sys.derived.memoryAvailable = (sys.memoryTotal ?? 3000) - (sys.memoryUsed ?? 0);
    sys.derived.alertTNPenalty  = (sys.alertCount ?? 0) * 2;
    sys.derived.overwatchMax    = 10;
  }

  _prepareIC(sys) {
    if (!sys.derived) sys.derived = {};
    sys.derived.woundMax   = (sys.rating ?? 1) * 2;
    sys.derived.initiative = sys.rating ?? 1;
    // Orthodox SR3 (SR3 Core p.223): Blue=1d6 Green=2d6 Orange=3d6 Red=4d6
    // Defragged uses hostSecurityTier; orthodox uses linked host's orthodoxSecurityCode.
    const isOrthodox = (() => { try { return game.settings.get('The2ndChumming3e', 'matrixRuleset') === 'orthodox'; } catch { return false; } })();
    if (isOrthodox) {
      sys.derived.woundMax = 10;   // standard Condition Monitor, one track (SR3 p.226)
      const hostActor = (sys.activeHostId) ? game.actors?.get(sys.activeHostId) : null;
      const secCode   = hostActor?.system?.orthodoxSecurityCode ?? 'Green';
      const tierDice  = { Blue: 1, Green: 2, Orange: 3, Red: 4 };
      sys.derived.initiativeDice = tierDice[secCode] ?? 2;
    } else {
      // Matrix Defragged: tier drives dice count
      const tierDice = { Ivory: 0, Blue: 1, Green: 2, Orange: 3, Red: 4, Black: 4, Ultraviolet: 4 };
      sys.derived.initiativeDice = tierDice[sys.hostSecurityTier ?? 'Green'] ?? 2;
    }
  }

  _prepareAgent(sys) {
    if (!sys.derived) sys.derived = {};
    sys.derived.woundMax   = (sys.rating ?? 1) * 2;
    sys.derived.initiative = sys.rating ?? 1;
    const tierDice = { Ivory: 0, Blue: 1, Green: 2, Orange: 3, Red: 4, Black: 4, Ultraviolet: 4 };
    sys.derived.initiativeDice = tierDice[sys.hostSecurityTier ?? 'Green'] ?? 2;
    // Mp cost = Rating² × totalMultiplier
    const skillsMult    = (sys.additionalSkills ?? []).length;
    const utilitiesMult = (sys.utilities ?? []).reduce((s, u) => s + (u.multiplier ?? 0), 0);
    const abilitiesMult = (sys.specialAbilities ?? []).reduce((s, a) => s + (a.multiplier ?? 0), 0);
    sys.derived.totalMultiplier = 1 + skillsMult + utilitiesMult + abilitiesMult;
    sys.derived.mpCost = (sys.rating ?? 1) ** 2 * sys.derived.totalMultiplier;
    // Orthodox frames and agents (MTX 88–90): Reaction = core rating, 1D6 + extra dice; dumb
    // frames act on their controller's Initiative. Their Condition Monitor has 10 boxes.
    const isOrthodox = (() => { try { return game.settings.get('The2ndChumming3e', 'matrixRuleset') === 'orthodox'; } catch { return false; } })();
    if (isOrthodox) {
      const f = orthoFrameCheck({ kind: sys.frameKind, core: sys.rating ?? 1, extraInitDice: sys.extraInitDice ?? 0 });
      sys.derived.woundMax       = 10;
      sys.derived.initiative     = f.reaction ?? 0;
      sys.derived.initiativeDice = f.initDice;
      sys.derived.mpCost         = f.size;
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix combat — shared helpers                                     */
  /* ------------------------------------------------------------------ */

  // Returns the Firewall rating that acts as armor when actorId soaks matrix damage:
  //   IC   → host's Security Threshold (neither IC nor host has a Firewall stat)
  //   Agent → operator's cyberdeck Firewall (agent runs on the operator's deck)
  static _getMatrixFirewall(actorId) {
    const actor = game.actors.get(actorId);
    if (!actor) return 0;
    if (actor.type === 'ic') {
      for (const host of game.actors.filter(a => a.type === 'host')) {
        if ((host.system.stockedIC ?? []).some(r => r.actorId === actorId)) {
          return host.system.securityTierThreshold ?? 0;
        }
      }
      return 0;
    }
    if (actor.type === 'agent') {
      const operatorId = actor.system.operatorActorId ?? '';
      const operator   = game.actors.get(operatorId);
      if (!operator) return 0;
      const deckId = operator.system.equippedCyberdeck ?? '';
      const deck   = deckId ? operator.items.get(deckId) : null;
      return deck?.system?.attributes?.firewall?.base ?? 0;
    }
    return 0;
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix combat — Decker initiates cybercombat against an IC/Agent  */
  /* ------------------------------------------------------------------ */

  _matrixTNPenalty() {
    const deckId = this.system.equippedCyberdeck ?? '';
    if (!deckId) return 0;
    const deck  = this.items.get(deckId);
    const boxes = deck?.system?.damage?.matrixConditionMonitor?.current ?? 0;
    if (boxes >= 8) return 3;
    if (boxes >= 6) return 2;
    if (boxes >= 3) return 1;
    return 0;
  }

  async rollCybercombat() {
    const targets = SR3EActor._getMatrixCombatTargets(this.id);
    if (!targets.length) {
      const hostId = this.system.activeHostId ?? '';
      if (!hostId) {
        ui.notifications.warn('Not connected to a host. Select a User Mode and host on the Matrix tab.');
      } else {
        ui.notifications.warn('No valid matrix targets on this host. Other actors must be connected to the same host (and IC must be deployed).');
      }
      return;
    }

    const atk = await SR3EActor._buildCCParticipant(this);
    if (!atk) return;   // defaulting cancelled
    const mcmPenalty = this._matrixTNPenalty?.() ?? 0;
    const mcmNote = mcmPenalty > 0
      ? `<p style="margin:0 0 8px;font-size:11px;color:var(--sr-red)">⚠ Deck damage: +${mcmPenalty} TN on all matrix rolls</p>`
      : '';

    const targetOptions = targets.map(a => {
      const typeTag = a.type === 'agent' ? 'Agent' : a.type === 'ic' ? 'IC' : a.type.toUpperCase();
      const rtgTag  = (a.type === 'ic' || a.type === 'agent') ? ` (Rating ${a.system.rating ?? 1})` : '';
      const vrTag   = a.system.matrixUserMode ? ` [${a.system.matrixUserMode}]` : '';
      return `<option value="${a.id}">${a.name} [${typeTag}]${rtgTag}${vrTag}</option>`;
    }).join('');

    let targetId  = null;
    let confirmed = false;

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Cybercombat` },
      content: `
        <div style="padding:8px 0">
          ${mcmNote}
          <p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">
            ${atk.skillName} &nbsp;|&nbsp; Damage: <strong>${atk.damageCode}</strong>
          </p>
          <label style="display:block">
            Target:
            <select id="cc-target" style="width:100%;margin-top:4px">${targetOptions}</select>
          </label>
        </div>`,
      buttons: [
        {
          label: 'Confirm',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dlg) => {
            targetId  = dlg.element.querySelector('#cc-target')?.value ?? null;
            confirmed = true;
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!confirmed || !targetId) return;

    const defActor = game.actors.get(targetId);
    if (!defActor) return;

    const def = await SR3EActor._buildCCParticipant(defActor);
    if (!def) return;   // defaulting cancelled

    await SR3EActor.postCybercombatCard({
      attackerActorId:  this.id,
      defenderActorId:  targetId,

      atkLabel:         atk.label,
      atkSkillName:     atk.skillName,
      atkSkillDice:     atk.skillDice,
      atkHackPoolAvail: atk.hackPoolAvail,
      atkTN:            atk.tn,
      atkDamageCode:    atk.damageCode,
      atkDamageBase:    atk.damageBase,
      atkFirewall:      atk.firewall,
      atkSoakPool:      atk.soakPool,
      atkUserMode:      atk.userMode,

      defLabel:         def.label,
      defSkillName:     def.skillName,
      defSkillDice:     def.skillDice,
      defHackPoolAvail: def.hackPoolAvail,
      defTN:            def.tn,
      defDamageCode:    def.damageCode,
      defDamageBase:    def.damageBase,
      defFirewall:      def.firewall,
      defSoakPool:      def.soakPool,
      defUserMode:      def.userMode,

      attackerProgramId:       atk.programId,
      attackerOperatorActorId: atk.operatorActorId,
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix combat — host-based target resolution                        */
  /* ------------------------------------------------------------------ */

  static _getMatrixCombatTargets(actorId) {
    const actor = game.actors.get(actorId);
    if (!actor) return [];
    const hostId = actor.system.activeHostId ?? '';
    if (!hostId) return [];

    return game.actors.filter(a => {
      if (a.id === actorId) return false;
      // Deployed IC bypass the template filter — deployment is an explicit GM action
      if (a.type === 'ic') return (a.system.activeHostId ?? '') === hostId && (a.system.deployed ?? false);
      // All other types: respect the template flag
      if (a.getFlag('The2ndChumming3e', 'isTemplate') === true) return false;
      if (a.type === 'agent')
        return (a.system.activeHostId ?? '') === hostId;
      if (a.type === 'character' || a.type === 'npc')
        return (a.system.activeHostId ?? '') === hostId && !!(a.system.matrixUserMode ?? '');
      return false;
    });
  }

  static async _buildCCParticipant(actor) {
    const sys = actor.system;

    if (actor.type === 'ic') {
      const rating   = sys.rating ?? 1;
      const dmgCode  = sys.damage?.trim() || `${rating}S`;
      const firewall = SR3EActor._getMatrixFirewall(actor.id);
      return {
        label: 'IC', skillName: `Cybercombat (Rating ${rating})`,
        skillDice: rating, hackPoolAvail: 0, tn: 4,
        damageCode: dmgCode, damageBase: SR3EItem.parseDamageCode(dmgCode),
        firewall, soakPool: rating, userMode: '',
        programId: null, operatorActorId: null,
      };
    }

    if (actor.type === 'agent') {
      const rating    = sys.rating ?? 1;
      const firewall  = SR3EActor._getMatrixFirewall(actor.id);
      const opId      = sys.operatorActorId ?? '';
      const operator  = opId ? game.actors.get(opId) : null;
      let dmgCode     = `${rating}L`;
      let programId   = null;

      if (operator) {
        const progs = operator.items.filter(i => i.type === 'program' && /attack|offensive/i.test(i.system.category ?? ''));
        const best  = progs.reduce((b, p) => {
          const eR  = (p.system.currentRating ?? 0) > 0 ? p.system.currentRating : p.system.rating;
          const bR  = b ? ((b.system.currentRating ?? 0) > 0 ? b.system.currentRating : b.system.rating) : 0;
          return eR > bR ? p : b;
        }, null);
        if (best) {
          const effR = (best.system.currentRating ?? 0) > 0 ? best.system.currentRating : best.system.rating;
          dmgCode   = `${effR}S`;
          programId = best.id;
        }
      }

      return {
        label: 'Agent', skillName: `Cybercombat (Rating ${rating})`,
        skillDice: rating, hackPoolAvail: 0, tn: 4,
        damageCode: dmgCode, damageBase: SR3EItem.parseDamageCode(dmgCode),
        firewall, soakPool: rating, userMode: '',
        programId, operatorActorId: opId || null,
      };
    }

    // character / npc (decker)
    const ccSkill      = actor.items.find(i => isActiveSkillItem(i) && i.name.toLowerCase().includes('cybercombat'));
    const isDefaulting = !ccSkill;
    const d            = sys.derived ?? {};
    const mcmPenalty   = actor._matrixTNPenalty?.() ?? 0;
    const deckId       = sys.equippedCyberdeck ?? '';
    const deck         = deckId ? actor.items.get(deckId) : null;

    let ccRating, hackPoolAvail, skillName, defTnMod = 0;
    if (isDefaulting) {
      // SR3 Default Table — let the user choose specialization / skill / attribute.
      const def = await game.sr3e.SR3EItem.promptDefaultChoice(actor, {
        linkedAttr: 'intelligence',
        title:      `Defaulting — ${actor.name}`,
        message:    `${actor.name} has no <strong>Cybercombat</strong> skill — choose how to default:`,
      });
      if (!def) return null;   // cancelled
      ccRating      = def.pool;
      defTnMod      = def.tnMod;
      hackPoolAvail = def.allowPool ? (d.availableHackingPool ?? d.hackingPool ?? 0) : 0;
      skillName     = `${def.label}${def.allowPool ? ` — ⚠ max ${def.poolCap} pool dice (SR3 p.85)` : ''}`;
    } else {
      ccRating      = ccSkill.system.rating ?? 0;
      hackPoolAvail = d.availableHackingPool ?? d.hackingPool ?? 0;
      skillName     = `Cybercombat ${ccRating}`;
    }

    const deckMpcp     = deck?.system?.attributes?.mpcp?.base ?? ccRating;
    const deckFirewall = deck?.system?.attributes?.firewall?.base ?? 0;
    const attackProg   = actor.items.find(i => i.type === 'program' && /attack|offensive/i.test(i.system.category ?? ''));
    const progEffR     = attackProg ? ((attackProg.system.currentRating ?? 0) > 0 ? attackProg.system.currentRating : attackProg.system.rating) : 0;
    const dmgCode      = progEffR > 0 ? `${progEffR}S` : `${deckMpcp}L`;

    return {
      label: 'Decker', skillName,
      skillDice: ccRating, hackPoolAvail, tn: 4 + mcmPenalty + defTnMod,
      damageCode: dmgCode, damageBase: SR3EItem.parseDamageCode(dmgCode),
      firewall: deckFirewall, soakPool: deckMpcp, userMode: sys.matrixUserMode ?? '',
      programId: attackProg?.id ?? null, operatorActorId: null,
    };
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix combat — Cybercombat boxing card                            */
  /* ------------------------------------------------------------------ */

  static async postCybercombatCard(ctx) {
    const atk = game.actors.get(ctx.attackerActorId);
    const def = game.actors.get(ctx.defenderActorId);
    if (!atk || !def) return;

    const payload = JSON.stringify(ctx).replace(/'/g, '&#39;');

    const _vrBadge = (mode) => {
      if (!mode) return '';
      const map = {
        'VR-Hot':  { label: 'VR-Hot',  color: 'var(--sr-red)' },
        'VR-Cold': { label: 'VR-Cold', color: 'var(--sr-accent)' },
        'AR':      { label: 'AR',       color: 'var(--sr-green)' },
        'TRM':     { label: 'Tortoise', color: 'var(--sr-muted)' },
      };
      const m = map[mode];
      if (!m) return '';
      return `<span style="font-size:10px;font-weight:600;color:${m.color};margin-left:4px">[${m.label}]</span>`;
    };

    const _corner = (name, label, skillName, skillDice, hackPoolAvail, tn, damageCode, firewall, soakPool, userMode,
                     skillClass, poolClass, tnClass, dmgClass) => `
      <div class="sr-melee-corner">
        <div class="sr-melee-name">${name} <span style="font-size:11px;color:var(--sr-muted)">[${label}]</span>${_vrBadge(userMode)}</div>
        <div class="sr-melee-skill">${skillName}</div>
        <div class="sr-melee-field-row">
          <span>Damage:</span>
          <div><input type="text" class="${dmgClass}" value="${damageCode}" style="width:55px"/></div>
        </div>
        <div class="sr-melee-field-row">
          <span>Skill:</span>
          <div style="display:flex;align-items:center;gap:4px">
            <input type="number" class="${skillClass}" value="${skillDice}" min="1" max="30" style="width:40px"/>
          </div>
        </div>
        <div class="sr-melee-field-row">
          <span>Pool:</span>
          <div style="display:flex;align-items:center;gap:4px">
            <input type="number" class="${poolClass}" value="0" min="0" max="${hackPoolAvail}" style="width:40px"/>
            <span>/ ${hackPoolAvail}</span>
          </div>
        </div>
        <div class="sr-melee-field-row">
          <span>TN:</span>
          <div>
            <input type="number" class="${tnClass}" value="${tn}" min="2" max="30" style="width:40px"/>
          </div>
        </div>
        <div style="font-size:10px;color:var(--sr-muted);margin-top:4px">
          Firewall: ${firewall} &nbsp;·&nbsp; Soak pool: ${soakPool}
        </div>
      </div>`;

    await ChatMessage.create({
      speaker: { alias: 'Matrix Combat' },
      content: `
        <div class="sr-roll-card sr-melee-card">
          <div class="sr-roll-header">💻 CYBERCOMBAT — ${atk.name} vs ${def.name}</div>
          <div class="sr-melee-boxing">
            ${_corner(atk.name, ctx.atkLabel, ctx.atkSkillName, ctx.atkSkillDice, ctx.atkHackPoolAvail, ctx.atkTN,
                      ctx.atkDamageCode, ctx.atkFirewall, ctx.atkSoakPool, ctx.atkUserMode ?? '',
                      'sr-cc-atk-skill', 'sr-cc-atk-pool', 'sr-cc-atk-tn', 'sr-cc-atk-dmg')}
            <div class="sr-melee-vs">VS</div>
            ${_corner(def.name, ctx.defLabel, ctx.defSkillName, ctx.defSkillDice, ctx.defHackPoolAvail, ctx.defTN,
                      ctx.defDamageCode, ctx.defFirewall, ctx.defSoakPool, ctx.defUserMode ?? '',
                      'sr-cc-def-skill', 'sr-cc-def-pool', 'sr-cc-def-tn', 'sr-cc-def-dmg')}
          </div>
          <div class="sr-soak-action" style="text-align:center;padding:4px 0">
            <button class="sr-cc-roll-btn" data-payload='${payload}'>
              💻 Roll Cybercombat
            </button>
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async handleCybercombatRoll(btn, physicalDice = false) {
    const ctx  = JSON.parse(btn.dataset.payload);
    const card = btn.closest('.sr-melee-card');

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    // Read live values from card
    const atkSkillDice = parseInt(card.querySelector('.sr-cc-atk-skill')?.value) || ctx.atkSkillDice || 1;
    const defSkillDice = parseInt(card.querySelector('.sr-cc-def-skill')?.value) || ctx.defSkillDice || 1;
    const atkHackPool  = parseInt(card.querySelector('.sr-cc-atk-pool')?.value)  || 0;
    const defHackPool  = parseInt(card.querySelector('.sr-cc-def-pool')?.value)  || 0;
    const atkTN        = Math.max(2, parseInt(card.querySelector('.sr-cc-atk-tn')?.value)  || 4);
    const defTN        = Math.max(2, parseInt(card.querySelector('.sr-cc-def-tn')?.value)  || 4);
    const atkDmgCode   = card.querySelector('.sr-cc-atk-dmg')?.value.trim() || ctx.atkDamageCode;
    const defDmgCode   = card.querySelector('.sr-cc-def-dmg')?.value.trim() || ctx.defDamageCode;
    const atkDmgBase   = SR3EItem.parseDamageCode(atkDmgCode) ?? ctx.atkDamageBase;
    const defDmgBase   = SR3EItem.parseDamageCode(defDmgCode) ?? ctx.defDamageBase;

    const atkPool = Math.max(1, atkSkillDice + atkHackPool);
    const defPool = Math.max(1, defSkillDice + defHackPool);

    const atkActor = game.actors.get(ctx.attackerActorId);
    const defActor = game.actors.get(ctx.defenderActorId);
    if (!atkActor || !defActor) return;

    // Spend hacking pool for decker side
    if (atkHackPool > 0 && (atkActor.type === 'character' || atkActor.type === 'npc')) {
      const avail = atkActor.system.derived?.availableHackingPool ?? 0;
      const spend = Math.min(atkHackPool, avail);
      if (spend > 0) await atkActor.update({ 'system.hackingPoolSpent': (atkActor.system.hackingPoolSpent ?? 0) + spend });
    }

    // Program degradation — attacker's program (may be on operator's deck if agent)
    if (ctx.attackerProgramId) {
      const progOwner = ctx.attackerOperatorActorId
        ? game.actors.get(ctx.attackerOperatorActorId)
        : atkActor;
      const prog = progOwner?.items.get(ctx.attackerProgramId);
      if (prog?.system?.degradable) {
        const effR     = (prog.system.currentRating ?? 0) > 0 ? prog.system.currentRating : prog.system.rating;
        const progName = prog.name;
        if (effR <= 1) {
          await prog.delete();
          await ChatMessage.create({
            content: `
              <div class="sr-roll-card">
                <div class="sr-roll-header" style="color:var(--sr-red)">💻 Program Crash — ${progName}</div>
                <div class="sr-roll-result">${progName} (Rating ${effR}) degraded to 0 — crashed and removed from ${progOwner.name}'s deck.</div>
              </div>`,
            style: CONST.CHAT_MESSAGE_STYLES.OTHER,
          });
        } else {
          await prog.update({ 'system.currentRating': effR - 1 });
          await ChatMessage.create({
            content: `
              <div class="sr-roll-card">
                <div class="sr-roll-header" style="color:var(--sr-amber)">💻 Program Degraded — ${progName}</div>
                <div class="sr-roll-result">${progName} degraded: Rating ${effR} → ${effR - 1} (on ${progOwner.name}'s deck)</div>
              </div>`,
            style: CONST.CHAT_MESSAGE_STYLES.OTHER,
          });
        }
      }
    }

    // Roll both sides. Each side rolls its own 💥 explosions; the result card posts once both
    // sides are finished (see SR3EActor._maybeResolveOpposed).
    let atkDice, defDice;
    if (SR3EActor.physicalMode(physicalDice)) {
      const a = await SR3EActor._promptPhysical(atkPool, atkTN, `💻 ${atkActor.name} attacks`) ?? { successes: 0 };
      const d = await SR3EActor._promptPhysical(defPool, defTN, `💻 ${defActor.name} defends`) ?? { successes: 0 };
      atkDice = SR3EActor._buildPhysicalDice(atkPool, a.successes);
      defDice = SR3EActor._buildPhysicalDice(defPool, d.successes);
      if (a.allOnes) atkDice.forEach(x => { x.isOne = true; });
      if (d.allOnes) defDice.forEach(x => { x.isOne = true; });
    } else {
      atkDice = atkActor._rollWave(atkPool, atkTN, true);
      defDice = defActor._rollWave(defPool, defTN, true);
    }
    const ccCtx = {
      ...ctx,
      atkPool, atkTN, defPool, defTN,
      atkDamageCode: atkDmgCode, atkDamageBase: atkDmgBase,
      defDamageCode: defDmgCode, defDamageBase: defDmgBase,
    };
    const ccOpp = { kind: 'cyber', id: foundry.utils.randomID(), ctx: ccCtx };

    const atkOnes   = atkDice.filter(d => d.isOne).length;
    const defOnes   = defDice.filter(d => d.isOne).length;
    const atkGlitch = (atkPool > 0 && atkOnes === atkPool);
    const defGlitch = (defPool > 0 && defOnes === defPool);

    // Post wave cards for both sides
    await atkActor._postWaveCard({
      actorId: ctx.attackerActorId,
      label:   `💻 ${atkActor.name} attacks`,
      tn: atkTN, pool: atkPool, wave: 0,
      dice: atkDice, ones: atkOnes, glitch: atkGlitch,
      isWeaponRoll: false, isMeleeAtk: true, meleeCtx: null,
      opposed: { ...ccOpp, side: 'atk' },
    });
    await defActor._postWaveCard({
      actorId: ctx.defenderActorId,
      label:   `💻 ${defActor.name} defends`,
      tn: defTN, pool: defPool, wave: 0,
      dice: defDice, ones: defOnes, glitch: defGlitch,
      isWeaponRoll: false, isMeleeDef: true, meleeCtx: null,
      opposed: { ...ccOpp, side: 'def' },
    });
    // The result card is posted by _maybeResolveOpposed once both sides are finished.
  }

  static async _postCCResult(ctx, atkDice, defDice) {
    const atkHits = atkDice.filter(d => d.success).length;
    const defHits = defDice.filter(d => d.success).length;
    const net     = Math.abs(atkHits - defHits);

    const atkActor = game.actors.get(ctx.attackerActorId);
    const defActor = game.actors.get(ctx.defenderActorId);

    let resultHtml;

    // MD p.26: ties are resolved in favour of the DEFENDER (net 0 = base damage if the
    // defender has an attack). 0 vs 0 = nobody hits.
    const defNoAttack = atkHits === defHits && !ctx.defDamageBase;
    if ((atkHits === 0 && defHits === 0) || defNoAttack) {
      resultHtml = `
        <div class="sr-melee-result sr-melee-tie">
          🤝 ${atkHits} vs ${defHits}: ${defNoAttack && atkHits > 0 ? 'the tie goes to the defender (Matrix Defragged p.26), who has no attack to deal damage with' : 'nobody hits'}.
        </div>`;
    } else {
      const atkWins = atkHits > defHits;
      const winner  = atkWins ? atkActor : defActor;
      const loser   = atkWins ? defActor : atkActor;

      const winnerDmgBase = atkWins ? ctx.atkDamageBase : ctx.defDamageBase;
      const winnerDmgCode = atkWins ? ctx.atkDamageCode : ctx.defDamageCode;
      const loserFirewall = atkWins ? (ctx.defFirewall ?? 0) : (ctx.atkFirewall ?? 0);
      const loserSoakPool = atkWins ? (ctx.defSoakPool ?? 1) : (ctx.atkSoakPool ?? 1);

      const staged     = SR3EItem.stageDamage(winnerDmgBase, net);
      const isVRHot    = (loser?.system?.matrixUserMode ?? '') === 'VR-Hot';
      const isStun     = staged.isStun && !isVRHot;
      const trackLabel = isStun ? 'Stun' : 'Physical';

      const stagingHtml = `
        <div class="sr-staging-result">
          💻 ${atkWins ? '⚔ Attacker' : '🛡 Defender'} wins! ${atkHits} vs ${defHits} (net ${net}):
          ${winnerDmgCode} → <strong>${staged.power}${staged.level} ${trackLabel}</strong>
          ${isVRHot ? '<span style="color:var(--sr-red);font-size:11px"> (VR-Hot: Physical)</span>' : ''}
        </div>`;

      const loserIsIC = loser?.type === 'ic' || loser?.type === 'agent';
      let soakBtn;
      if (loserIsIC) {
        const resistCtx = JSON.stringify({
          icActorId:      loser.id,
          stagedPower:    staged.power,
          stagedLevel:    staged.level,
          isStun:         staged.isStun,
          rawDamage:      winnerDmgCode,
          firewallRating: loserFirewall,
        }).replace(/'/g, '&#39;');
        soakBtn = `
          <div class="sr-soak-action">
            <button class="sr-matrix-ic-resist-btn" data-payload='${resistCtx}'>
              💻 ${loser.name}: Resist Matrix Damage (Rating ${loserSoakPool})
            </button>
          </div>`;
      } else {
        const resistCtx = JSON.stringify({
          deckerActorId:  loser.id,
          icActorId:      winner?.id ?? '',
          stagedPower:    staged.power,
          stagedLevel:    staged.level,
          isStun,
          rawDamage:      winnerDmgCode,
          deckerMPCP:     loserSoakPool,
          firewallRating: loserFirewall,
        }).replace(/'/g, '&#39;');
        soakBtn = `
          <div class="sr-soak-action">
            <button class="sr-matrix-decker-resist-btn" data-payload='${resistCtx}'>
              🛡 ${loser.name}: Resist Matrix Damage (MPCP ${loserSoakPool})
            </button>
          </div>`;
      }

      resultHtml = stagingHtml + soakBtn;
    }

    await ChatMessage.create({
      speaker: { alias: 'Matrix Combat' },
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header">💻 Cybercombat Result — ${atkActor?.name ?? 'Attacker'} vs ${defActor?.name ?? 'Defender'}</div>
          ${resultHtml}
          ${SR3EActor._opposedKarmaHtml('cyber', ctx, atkDice, defDice)}
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix combat — Roll a program from the matrix tab                 */
  /* ------------------------------------------------------------------ */

  async rollProgram(item, options = {}) {
    const sys = this.system;
    const d   = sys.derived ?? {};

    const ccSkill       = this.items.find(i => isActiveSkillItem(i) && i.name.toLowerCase().includes('cybercombat'));
    const isDefaulting  = !ccSkill;
    const mcmPenalty    = this._matrixTNPenalty();

    // SR3 Default Table — choose how to default before building the dialog.
    let ccRating, availHackPool, defTnMod = 0, ccNote = '';
    if (isDefaulting) {
      const def = await game.sr3e.SR3EItem.promptDefaultChoice(this, {
        linkedAttr: 'intelligence',
        title:      `Defaulting — ${this.name}`,
        message:    `${this.name} has no <strong>Cybercombat</strong> skill — choose how to default:`,
      });
      if (!def) return;   // cancelled
      ccRating      = def.pool;
      defTnMod      = def.tnMod;
      availHackPool = def.allowPool ? (d.availableHackingPool ?? d.hackingPool ?? 0) : 0;
      ccNote        = ` <span style="color:var(--sr-amber)">(${def.label}${def.allowPool ? ` — ⚠ max ${def.poolCap} pool dice (SR3 p.85)` : ''})</span>`;
    } else {
      ccRating      = ccSkill.system.rating ?? 0;
      availHackPool = d.availableHackingPool ?? d.hackingPool ?? 0;
    }

    const category    = (item.system.category ?? '').toLowerCase();
    const isOffensive = /exploit|attack|offensive|hammer/.test(category);

    const _combatIds = game.combat?.combatants.size
      ? new Set(game.combat.combatants.contents.map(c => c.actorId).filter(Boolean))
      : null;
    const icActors   = isOffensive ? game.actors.filter(a => a.type === 'ic' && game.sr3e.isLiveActor(a) && (!_combatIds || _combatIds.has(a.id))) : [];
    const hostActors = game.actors.filter(a => a.type === 'host' && game.sr3e.isLiveActor(a));

    const firstAlertPenalty = hostActors.length ? (hostActors[0]?.system?.derived?.alertTNPenalty ?? 0) : 0;
    const defaultTN = 6 + mcmPenalty + firstAlertPenalty + defTnMod;   // defaulting TN modifier baked in
    const tnLabel   = isOffensive ? 'Target System Rating' : 'System Rating / Threshold';

    const icOptions = isOffensive && icActors.length
      ? icActors.map(a => `<option value="${a.id}">${a.name} (Rating ${a.system.rating ?? 1}, Sys ${a.system.systemRating ?? 6})</option>`).join('')
      : '';
    const hostOptions = hostActors.length
      ? `<option value="">— none —</option>` + hostActors.map(a => {
          const ap = a.system?.derived?.alertTNPenalty ?? 0;
          return `<option value="${a.id}">${a.name} (Tier: ${a.system.securityTierName ?? '?'}, Threshold: ${a.system.securityTierThreshold ?? 0}${ap > 0 ? `, Alert +${ap}TN` : ''})</option>`;
        }).join('')
      : null;
    const mcmNote = mcmPenalty > 0
      ? `<p style="margin:0 0 8px;font-size:11px;color:var(--sr-red)">⚠ Deck damage: +${mcmPenalty} TN penalty included in default TN</p>`
      : '';
    const alertNote = firstAlertPenalty > 0
      ? `<p style="margin:0 0 8px;font-size:11px;color:var(--sr-amber)">⚠ Host alert: +${firstAlertPenalty} TN included in default TN</p>`
      : '';

    let hackPoolDice = 0;
    let tn           = defaultTN;
    let targetId     = null;
    let hostActorId  = null;
    let confirmed    = false;

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${item.name}: Roll Program` },
      content: `
        <div style="padding:8px 0">
          ${mcmNote}${alertNote}
          <p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">
            ${item.name} [${item.system.category || item.system.type || '?'}] Rating ${item.system.rating ?? 0}
          </p>
          <p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">
            Cybercombat: <strong>${ccRating}</strong>${ccNote} &nbsp;|&nbsp; Hacking Pool: <strong>${availHackPool}</strong>
          </p>
          ${isOffensive && icOptions ? `
          <label style="display:block;margin-bottom:8px">
            Target IC:
            <select id="prog-target" style="width:100%;margin-top:4px">${icOptions}</select>
          </label>` : ''}
          <label style="display:block;margin-bottom:8px">
            Allocate Hacking Pool (0–${availHackPool}):
            <input type="number" id="prog-pool" value="0" min="0" max="${availHackPool}" style="width:60px;margin-left:4px">
          </label>
          <label style="display:block;margin-bottom:8px">
            TN (${tnLabel}):
            <input type="number" id="prog-tn" value="${defaultTN}" min="2" style="width:60px;margin-left:4px">
          </label>
          ${hostOptions ? `
          <label style="display:block">
            Host (for Overwatch tracking):
            <select id="prog-host" style="width:100%;margin-top:4px">${hostOptions}</select>
          </label>` : ''}
        </div>`,
      buttons: [
        {
          label: 'Roll',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dlg) => {
            hackPoolDice = Math.min(availHackPool, parseInt(dlg.element.querySelector('#prog-pool')?.value) || 0);
            tn           = parseInt(dlg.element.querySelector('#prog-tn')?.value) || defaultTN;
            targetId     = dlg.element.querySelector('#prog-target')?.value || null;
            hostActorId  = dlg.element.querySelector('#prog-host')?.value   || null;
            confirmed    = true;
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!confirmed) return;

    const pool = ccRating + hackPoolDice;
    if (pool < 1) { ui.notifications.warn(`${item.name}: roll pool is 0.`); return; }

    await this.spendHackingPool(hackPoolDice);

    const hostActor       = hostActorId ? game.actors.get(hostActorId) : null;
    const securityThreshold = hostActor?.system?.securityTierThreshold ?? 0;

    // Offensive programs damage = program rating + S by default
    const damageCode = `${item.system.rating ?? 1}S`;
    const damageBase = SR3EItem.parseDamageCode(damageCode);

    const label = `${this.name}: ${item.name} (Rating ${item.system.rating ?? 0})`;
    await this.rollPool(pool, tn, label, {
      isProgramRoll:  true,
      programContext: {
        actorId:           this.id,
        itemId:            item.id,
        category,
        isOffensive,
        tn,
        targetActorId:     isOffensive ? (targetId ?? null) : null,
        hostActorId:       hostActorId ?? null,
        securityThreshold,
        damageCode,
        damageBase,
      },
      ...(options.physicalDice ? { physicalDice: true } : {}),
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix — General hacking action (3-step threshold check)           */
  /* ------------------------------------------------------------------ */

  async rollHackingAction() {
    const sys = this.system;
    const d   = sys.derived ?? {};

    const hackSkill      = this.items.find(i => isActiveSkillItem(i) && /hacking|computer/i.test(i.name));
    const isDefaulting   = !hackSkill;
    const mcmPenalty     = this._matrixTNPenalty();
    const mcmNote        = mcmPenalty > 0
      ? `<p style="margin:0 0 8px;font-size:11px;color:var(--sr-red)">⚠ Deck damage: +${mcmPenalty} TN penalty included in default TN</p>`
      : '';

    const hostActors = game.actors.filter(a => a.type === 'host' && game.sr3e.isLiveActor(a));

    // If actor is already connected to a host, use it without prompting for selection
    const activeHostId   = sys.activeHostId ?? '';
    const connectedHost  = activeHostId ? game.actors.get(activeHostId) : null;
    const isConnected    = !!connectedHost;

    if (!isConnected && !hostActors.length) {
      ui.notifications.warn('No host actors found. Create a host actor first.');
      return;
    }

    // SR3 Default Table — choose how to default before building the dialog.
    let hackRating, availHackPool, defTnMod = 0, hackNote = '';
    if (isDefaulting) {
      const def = await game.sr3e.SR3EItem.promptDefaultChoice(this, {
        linkedAttr: 'intelligence',
        title:      `Defaulting — ${this.name}`,
        message:    `${this.name} has no <strong>Hacking/Computer</strong> skill — choose how to default:`,
      });
      if (!def) return;   // cancelled
      hackRating    = def.pool;
      defTnMod      = def.tnMod;
      availHackPool = def.allowPool ? (d.availableHackingPool ?? d.hackingPool ?? 0) : 0;
      hackNote      = ` <span style="color:var(--sr-amber)">(${def.label}${def.allowPool ? ` — ⚠ max ${def.poolCap} pool dice (SR3 p.85)` : ''})</span>`;
    } else {
      hackRating    = hackSkill.system.rating ?? 0;
      availHackPool = d.availableHackingPool ?? d.hackingPool ?? 0;
    }

    const primaryHost      = connectedHost ?? hostActors[0];
    const alertPenalty     = primaryHost?.system?.derived?.alertTNPenalty ?? 0;
    const defaultTN        = (primaryHost?.system.systemRating ?? 6) + mcmPenalty + alertPenalty + defTnMod;   // defaulting TN modifier baked in
    const defaultThresh    = primaryHost?.system.securityTierThreshold ?? 1;
    const alertNote        = alertPenalty > 0
      ? `<p style="margin:0 0 8px;font-size:11px;color:var(--sr-amber)">⚠ Host alert: +${alertPenalty} TN included in default TN</p>`
      : '';

    // Node context for label
    const currentNodeId  = sys.currentMatrixNode ?? '';
    const currentNode    = primaryHost?.system?.nodes?.find(n => n.id === currentNodeId);
    const nodeTag        = currentNode ? ` [${currentNode.abbreviation ?? currentNode.name}]` : '';

    const hostOptions = hostActors.map(a => {
      const ap = a.system?.derived?.alertTNPenalty ?? 0;
      const alertTag = ap > 0 ? ` ⚠+${ap}TN` : '';
      return `<option value="${a.id}" ${a.id === activeHostId ? 'selected' : ''}>${a.name} (Sys ${a.system.systemRating ?? 6}, Threshold ${a.system.securityTierThreshold ?? 1}${alertTag})</option>`;
    }).join('');

    const hostRow = isConnected
      ? `<p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">
           Host: <strong>${primaryHost.name}</strong>${nodeTag ? `&nbsp;|&nbsp; Node: <strong>${currentNode.abbreviation ?? currentNode.name}</strong>` : ''}
         </p>`
      : `<label style="display:block;margin-bottom:8px">Host:
           <select id="ha-host" style="width:100%;margin-top:4px">${hostOptions}</select>
         </label>`;

    let confirmed         = false;
    let hostActorId       = primaryHost?.id ?? null;
    let actionName        = 'Hacking Action';
    let tn                = defaultTN;
    let securityThreshold = defaultThresh;
    let hackPoolDice      = 0;
    let overwatchOnFail   = true;

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Hacking Action` },
      content: `
        <div style="padding:8px 0">
          ${mcmNote}${alertNote}
          <p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">
            Hacking: <strong>${hackRating}</strong>${hackNote} &nbsp;|&nbsp; Hacking Pool: <strong>${availHackPool}</strong>
          </p>
          ${hostRow}
          <label style="display:block;margin-bottom:8px">
            Action name:
            <input type="text" id="ha-name" value="Hacking Action" style="width:100%;margin-top:4px">
          </label>
          <div style="display:flex;gap:12px;margin-bottom:8px">
            <label>TN (System Rating):
              <input type="number" id="ha-tn" value="${defaultTN}" min="2" style="width:60px;margin-left:4px">
            </label>
            <label>Security Threshold:
              <input type="number" id="ha-threshold" value="${defaultThresh}" min="0" style="width:60px;margin-left:4px">
            </label>
          </div>
          <label style="display:block;margin-bottom:8px">
            Allocate Hacking Pool (0–${availHackPool}):
            <input type="number" id="ha-pool" value="0" min="0" max="${availHackPool}" style="width:60px;margin-left:4px">
          </label>
          <label style="display:flex;align-items:center;gap:6px">
            <input type="checkbox" id="ha-overwatch" checked>
            Increment Overwatch if threshold missed
          </label>
        </div>`,
      buttons: [
        {
          label: 'Roll',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dlg) => {
            confirmed         = true;
            if (!isConnected) hostActorId = dlg.element.querySelector('#ha-host')?.value || null;
            actionName        = dlg.element.querySelector('#ha-name')?.value?.trim() || 'Hacking Action';
            tn                = Math.max(2, parseInt(dlg.element.querySelector('#ha-tn')?.value) || defaultTN);
            securityThreshold = parseInt(dlg.element.querySelector('#ha-threshold')?.value) || 0;
            hackPoolDice      = Math.min(availHackPool, parseInt(dlg.element.querySelector('#ha-pool')?.value) || 0);
            overwatchOnFail   = dlg.element.querySelector('#ha-overwatch')?.checked ?? true;
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });

    if (!confirmed || !hostActorId) return;

    const pool = hackRating + hackPoolDice;
    if (pool < 1) { ui.notifications.warn('Hacking pool is 0.'); return; }

    await this.spendHackingPool(hackPoolDice);

    await this.rollPool(pool, tn, `${this.name}: ${actionName}${nodeTag}`, {
      isHackingActionRoll:  true,
      hackingActionContext: {
        attackerActorId: this.id,
        hostActorId,
        securityThreshold,
        overwatchOnFail,
        actionName,
      },
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix — Roll a specific node prompt                               */
  /* ------------------------------------------------------------------ */

  async rollNodePrompt(promptData, nodeId) {
    const sys = this.system;
    const d   = sys.derived ?? {};

    const isHacking    = promptData.overwatchOnFail ?? false;
    const grantsAccess = promptData.grantsAccess ?? false;
    const promptName   = promptData.name ?? 'Node Action';
    const requiresMark = promptData.requiresMark ?? false;

    const marks = Array.isArray(sys.matrixMarks) ? sys.matrixMarks : [];
    if (requiresMark && nodeId && !marks.includes(nodeId)) {
      const proceed = await foundry.applications.api.DialogV2.confirm({
        window: { title: promptName },
        content: `<p style="padding:8px 0">This action requires a mark on this node. Proceed anyway?</p>`,
      });
      if (!proceed) return;
    }

    const skillName     = isHacking ? 'hacking' : 'computer';
    const skill         = this.items.find(i => isActiveSkillItem(i) && new RegExp(skillName, 'i').test(i.name));
    const isDefaulting  = !skill;
    const skillLabel    = isHacking ? 'Hacking' : 'Computer';
    const mcmPenalty    = this._matrixTNPenalty?.() ?? 0;

    // SR3 Default Table — choose how to default before building the dialog.
    let skillRating, availHackPool, defTnMod = 0, skillNote = '';
    if (isDefaulting) {
      const def = await game.sr3e.SR3EItem.promptDefaultChoice(this, {
        linkedAttr: 'intelligence',
        title:      `Defaulting — ${this.name}`,
        message:    `${this.name} has no <strong>${skillLabel}</strong> skill — choose how to default:`,
      });
      if (!def) return;   // cancelled
      skillRating   = def.pool;
      defTnMod      = def.tnMod;
      availHackPool = def.allowPool ? (d.availableHackingPool ?? d.hackingPool ?? 0) : 0;
      skillNote     = ` <span style="color:var(--sr-amber)">(${def.label}${def.allowPool ? ` — ⚠ max ${def.poolCap} pool dice (SR3 p.85)` : ''})</span>`;
    } else {
      skillRating   = skill.system.rating ?? 0;
      availHackPool = d.availableHackingPool ?? d.hackingPool ?? 0;
    }

    const hostId     = sys.activeHostId ?? '';
    const hostActor  = hostId ? game.actors.get(hostId) : null;
    const alertPenalty = hostActor?.system?.derived?.alertTNPenalty ?? 0;
    const defaultTN  = (hostActor?.system?.systemRating ?? 6) + mcmPenalty + alertPenalty + defTnMod;   // defaulting TN modifier baked in
    const threshold  = isHacking ? (hostActor?.system?.securityTierThreshold ?? 0) : 0;

    const mcmNote   = mcmPenalty > 0 ? `<p style="margin:0 0 6px;font-size:11px;color:var(--sr-red)">⚠ Deck damage: +${mcmPenalty} TN</p>` : '';
    const alertNote = alertPenalty > 0 ? `<p style="margin:0 0 6px;font-size:11px;color:var(--sr-amber)">⚠ Host alert: +${alertPenalty} TN</p>` : '';

    let hackPoolDice = 0;
    let tn           = defaultTN;
    let confirmed    = false;

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: ${promptName}` },
      content: `
        <div style="padding:8px 0">
          ${mcmNote}${alertNote}
          ${promptData.description ? `<p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">${promptData.description}</p>` : ''}
          <p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">
            ${skillLabel}: <strong>${skillRating}</strong>${skillNote}
            &nbsp;|&nbsp; Hacking Pool: <strong>${availHackPool}</strong>
          </p>
          <p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">
            Test: <em>${promptData.test ?? 'vs System Rating'}</em>
            ${isHacking && threshold > 0 ? `&nbsp;|&nbsp; Threshold: <strong>${threshold}</strong>` : ''}
          </p>
          <label style="display:block;margin-bottom:8px">
            Allocate Hacking Pool (0–${availHackPool}):
            <input type="number" id="np-pool" value="0" min="0" max="${availHackPool}" style="width:60px;margin-left:4px">
          </label>
          <label style="display:block">
            TN:
            <input type="number" id="np-tn" value="${defaultTN}" min="2" style="width:60px;margin-left:4px">
          </label>
        </div>`,
      buttons: [
        {
          label: 'Roll',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dlg) => {
            hackPoolDice = Math.min(availHackPool, parseInt(dlg.element.querySelector('#np-pool')?.value) || 0);
            tn           = Math.max(2, parseInt(dlg.element.querySelector('#np-tn')?.value) || defaultTN);
            confirmed    = true;
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!confirmed) return;

    const pool = skillRating + hackPoolDice;
    if (pool < 1) { ui.notifications.warn(`${promptName}: roll pool is 0.`); return; }

    if (hackPoolDice > 0) await this.spendHackingPool(hackPoolDice);

    const label = `${this.name}: ${promptName}`;

    if (isHacking) {
      await this.rollPool(pool, tn, label, {
        isHackingActionRoll:  true,
        hackingActionContext: {
          attackerActorId:   this.id,
          hostActorId:       hostId,
          securityThreshold: threshold,
          overwatchOnFail:   true,
          actionName:        promptName,
          grantsAccess,
          nodeId,
        },
      });
    } else {
      await this.rollPool(pool, tn, label);
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Dumpshock — manual trigger for GM                                   */
  /* ------------------------------------------------------------------ */

  /**
   * Shared dumpshock card. Rules differ by Matrix ruleset:
   *  - Matrix Defragged p.27: Serious Biofeedback, Power = System Rating of the grid/host;
   *    Tortoise/AR immune; VR-Cold → Stun, VR-Hot → Physical; +2 TN for 10 minutes.
   *  - Orthodox SR3 p.227: Stun, Power = host Security Value, Level by Security Code
   *    (Blue L, Green M, Orange S, Red D).
   * Neither book names the resistance attribute; Body is used (editable on the soak card).
   * Armour never applies.
   */
  static async _postDumpshockCard(actor, { power, level, orthodox = false, header = '⚡ Dumpshock', sourceActorId = null, lead = '' }) {
    if (!actor) return;
    const mode = actor.system.matrixUserMode ?? '';
    const ref  = orthodox ? 'SR3 p.227' : 'Matrix Defragged p.27';
    if (!orthodox && (mode === 'TRM' || mode === 'AR')) {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="sr-roll-card"><div class="sr-roll-header" style="color:var(--sr-red)">${header} — ${actor.name}</div>
          ${lead}<div class="sr-staging-result">${actor.name} is in ${mode === 'TRM' ? 'Tortoise' : 'AR'} mode: immune to dumpshock damage (${ref}).</div></div>`,
        style: CONST.CHAT_MESSAGE_STYLES.OTHER,
      });
      return;
    }
    const isStun     = orthodox ? true : mode !== 'VR-Hot';
    const trackLabel = isStun ? 'Stun' : 'Physical';
    const modeNote   = orthodox ? 'Stun' : (mode === 'VR-Hot' ? 'VR-Hot → Physical' : mode === 'VR-Cold' ? 'VR-Cold → Stun' : 'user mode not set, treated as VR-Cold → Stun');
    const soakCtx = JSON.stringify({
      attackerActorId: sourceActorId,
      targetActorId:   actor.id,
      isMelee:         false,
      stagedPower:     power,
      stagedLevel:     level,
      isStun,
      rawDamage:       `${power}${level}`,
      noArmor:         true,
      noArmorNote:     `Dumpshock: armour doesn't apply (${ref})`,
    }).replace(/'/g, '&#39;');
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header" style="color:var(--sr-red)">${header} — ${actor.name}</div>
          ${lead}
          <div class="sr-staging-result">Dumpshock (${modeNote}): <strong>${power}${level} ${trackLabel}</strong> (${ref})</div>
          ${orthodox ? '' : `<div class="sr-staging-result" style="color:var(--sr-amber);font-size:11px">⚠ ${actor.name} has +2 to all target numbers for the next 10 minutes (Matrix Defragged p.27). The Biofeedback Filtering utility can absorb this damage.</div>`}
          <div class="sr-soak-action">
            <button class="sr-soak-btn" data-payload='${soakCtx}'>🛡 ${actor.name}: Resist Dumpshock (Body, TN ${power})</button>
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static _orthodoxDumpLevel(code) {
    return ({ blue: 'L', green: 'M', orange: 'S', red: 'D', black: 'D' })[String(code ?? '').toLowerCase()] ?? 'M';
  }

  async rollDumpshock() {
    const orthodox = (() => { try { return game.settings.get('The2ndChumming3e', 'matrixRuleset') === 'orthodox'; } catch { return false; } })();
    const hostActors = game.actors.filter(a => a.type === 'host' && game.sr3e.isLiveActor(a));
    const hostPower  = h => orthodox ? (h.system.orthodoxSecurityValue ?? 6) : (h.system.systemRating ?? 6);
    const hostLevel  = h => orthodox ? SR3EActor._orthodoxDumpLevel(h.system.orthodoxSecurityCode) : 'S';
    const hostOptions = hostActors.map(h =>
      `<option value="${h.id}" data-power="${hostPower(h)}" data-level="${hostLevel(h)}">${h.name} (${orthodox ? `${h.system.orthodoxSecurityCode ?? '?'}-${hostPower(h)}` : `Sys ${hostPower(h)}`})</option>`).join('');
    const p0 = hostActors[0] ? hostPower(hostActors[0]) : 6;
    const l0 = hostActors[0] ? hostLevel(hostActors[0]) : (orthodox ? 'M' : 'S');

    // Picking a host fills the Power/Level fields; the fields are always the value used.
    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      const el = html?.querySelector ? html : html?.[0];
      if (!el?.querySelector?.('#ds-power')) return;
      Hooks.off('renderDialogV2', hookId);
      el.querySelector('#ds-host')?.addEventListener('change', ev => {
        const o = ev.target.selectedOptions[0];
        if (!o?.dataset.power) return;
        el.querySelector('#ds-power').value = o.dataset.power;
        el.querySelector('#ds-level').value = o.dataset.level;
      });
    });

    let res = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Dumpshock` },
      content: `
        <div style="padding:8px 0;font-size:12px">
          <p style="margin:0 0 8px">${orthodox
            ? 'Orthodox SR3 (p.227): Stun damage, Power = host Security Value, Level from the Security Code.'
            : `Matrix Defragged (p.27): Serious, Power = System Rating. Mode <strong>${this.system.matrixUserMode || 'not set'}</strong>: Tortoise/AR immune, VR-Cold Stun, VR-Hot Physical.`}</p>
          ${hostActors.length ? `<label style="display:block;margin-bottom:8px">Host
            <select id="ds-host" style="width:100%;margin-top:4px">${hostOptions}<option value="">Manual</option></select>
          </label>` : ''}
          <label>Power <input type="number" id="ds-power" value="${p0}" min="1" style="width:60px;margin-left:4px"></label>
          <label style="margin-left:10px">Level
            <select id="ds-level">${['L','M','S','D'].map(l => `<option value="${l}" ${l === l0 ? 'selected' : ''}>${l}</option>`).join('')}</select>
          </label>
        </div>`,
      buttons: [
        { label: 'Apply Dumpshock', action: 'confirm', default: true, callback: (_e, _b, dlg) => {
          const el = dlg.element;
          res = {
            power:  Math.max(1, parseInt(el.querySelector('#ds-power')?.value) || p0),
            level:  el.querySelector('#ds-level')?.value || l0,
            hostId: el.querySelector('#ds-host')?.value || null,
          };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (hookId) Hooks.off('renderDialogV2', hookId);
    if (!res) return;
    await SR3EActor._postDumpshockCard(this, { power: res.power, level: res.level, orthodox, sourceActorId: res.hostId });
  }

  /* ------------------------------------------------------------------ */
  /*  Overwatch / Convergence helpers                                     */
  /* ------------------------------------------------------------------ */

  static async _incrementOverwatch(hostActorId, attackerActorId) {
    const hostActor = game.actors.get(hostActorId);
    if (!hostActor) return;
    const current = hostActor.system.overwatchCurrent ?? 0;
    const newOW   = Math.min(10, current + 1);
    await hostActor.update({ 'system.overwatchCurrent': newOW });

    await ChatMessage.create({
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header" style="color:var(--sr-amber)">⚠ Overwatch: ${newOW}/10 — ${hostActor.name}</div>
          <div style="font-size:12px;color:var(--sr-text);margin-top:4px">Hack attempt failed Security Threshold check.</div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    });

    await SR3EActor._postSheafPrompt(hostActor, newOW);

    if (newOW >= 10) {
      await SR3EActor._postConvergenceCard(hostActor, attackerActorId);
    }
  }

  static async _postSheafPrompt(hostActor, owCount) {
    const steps = hostActor.system.triggerSteps ?? [];
    if (!steps.length) return;

    // Match by stored step number first, then fall back to 1-indexed position
    let stepIdx = steps.findIndex(s => (s.step ?? 0) === owCount);
    if (stepIdx === -1) stepIdx = owCount - 1;
    const step = steps[stepIdx];
    if (!step || step.triggered) return;

    const icList = (step.ic ?? []).map(r => r.name ?? 'IC').join(', ') || 'None';
    const desc   = step.description
      ? `<div style="font-size:11px;color:var(--sr-muted);font-style:italic;margin:3px 0">${step.description}</div>`
      : '';

    const gmUsers = game.users.filter(u => u.isGM).map(u => u.id);
    await ChatMessage.create({
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header" style="color:var(--sr-red)">⚠ Security Sheaf — Level ${owCount}</div>
          ${desc}
          <div style="font-size:11px;color:var(--sr-text);margin:3px 0">IC: <strong>${icList}</strong></div>
          <div style="display:flex;gap:6px;margin-top:8px">
            <button class="sheaf-activate-btn" data-choice="public"
                    data-host-id="${hostActor.id}" data-step-index="${stepIdx}">📢 Public</button>
            <button class="sheaf-activate-btn" data-choice="silent"
                    data-host-id="${hostActor.id}" data-step-index="${stepIdx}">🔇 Silent</button>
            <button class="sheaf-activate-btn" data-choice="no"
                    data-host-id="${hostActor.id}" data-step-index="${stepIdx}">✗ No</button>
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
      whisper: gmUsers,
    });
  }

  static async _addMatrixMark(actorId, nodeId, hostActorId) {
    const actor = game.actors.get(actorId);
    if (!actor || !nodeId) return;
    const marks = [...new Set([...(actor.system.matrixMarks ?? []), nodeId])];
    await actor.update({ 'system.matrixMarks': marks });

    const host = hostActorId ? game.actors.get(hostActorId) : null;
    if (host) {
      const activeUsers = foundry.utils.deepClone(host.system.activeUsers ?? []);
      const userEntry   = activeUsers.find(u => u.actorId === actorId);
      if (userEntry) {
        userEntry.marks = [...new Set([...(userEntry.marks ?? []), nodeId])];
        await host.update({ 'system.activeUsers': activeUsers });
      }
    }

    const nodeName = host?.system?.nodes?.find(n => n.id === nodeId)?.abbreviation ?? 'node';
    await ChatMessage.create({
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header" style="color:var(--sr-green)">✓ Mark Granted — ${actor.name}</div>
          <div style="font-size:12px;color:var(--sr-text);margin-top:4px">Access mark added for <strong>${nodeName}</strong>.</div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    });
  }

  static async _postConvergenceCard(hostActor, attackerActorId) {
    const systemRating  = hostActor.system.systemRating ?? 6;
    const attacker      = game.actors.get(attackerActorId);
    const attackerName  = attacker?.name ?? 'Decker';
    if (!attacker) {
      await ChatMessage.create({
        content: `<div class="sr-roll-card"><div class="sr-roll-header" style="color:var(--sr-red)">⚠ CONVERGENCE — ${hostActor.name}</div>
          <div class="sr-roll-result" style="color:var(--sr-red)">GOD Response activated! Overwatch reached 10. (No decker actor found for dumpshock.)</div></div>`,
        style: CONST.CHAT_MESSAGE_STYLES.OTHER,
      });
      return;
    }
    await SR3EActor._postDumpshockCard(attacker, {
      power:         systemRating,
      level:         'S',
      header:        `⚠ CONVERGENCE — ${hostActor.name}`,
      sourceActorId: hostActor.id,
      lead:          `<div class="sr-roll-result" style="color:var(--sr-red)">GOD Response activated! Overwatch reached 10.</div>`,
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix combat — IC/Agent initiates cybercombat against a decker   */
  /* ------------------------------------------------------------------ */

  async rollICAttack() {
    const targets = SR3EActor._getMatrixCombatTargets(this.id);
    if (!targets.length) {
      const hostId = this.system.activeHostId ?? '';
      if (!hostId) {
        ui.notifications.warn('Not deployed to a host. Deploy this IC from a host sheet first.');
      } else {
        ui.notifications.warn('No valid matrix targets on this host. Deckers must be connected to the same host.');
      }
      return;
    }

    const atk = await SR3EActor._buildCCParticipant(this);
    if (!atk) return;   // defaulting cancelled

    const targetOptions = targets.map(a => {
      const typeTag = a.type === 'agent' ? 'Agent' : a.type === 'ic' ? 'IC' : a.type.toUpperCase();
      const rtgTag  = (a.type === 'ic' || a.type === 'agent') ? ` (Rating ${a.system.rating ?? 1})` : '';
      const vrTag   = a.system.matrixUserMode ? ` [${a.system.matrixUserMode}]` : '';
      return `<option value="${a.id}">${a.name} [${typeTag}]${rtgTag}${vrTag}</option>`;
    }).join('');

    let targetId  = null;
    let confirmed = false;

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Attack` },
      content: `
        <div style="padding:8px 0">
          <p style="margin:0 0 8px;font-size:12px;color:var(--color-text-dark-secondary)">
            ${atk.label}: <strong>${atk.skillName}</strong> &nbsp;|&nbsp; Damage: <strong>${atk.damageCode}</strong>
          </p>
          <label style="display:block">
            Target:
            <select id="ic-target" style="width:100%;margin-top:4px">${targetOptions}</select>
          </label>
        </div>`,
      buttons: [
        {
          label: 'Attack',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dlg) => {
            targetId  = dlg.element.querySelector('#ic-target')?.value ?? null;
            confirmed = true;
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!confirmed || !targetId) return;

    const defActor = game.actors.get(targetId);
    if (!defActor) return;

    const def = await SR3EActor._buildCCParticipant(defActor);
    if (!def) return;   // defaulting cancelled

    await SR3EActor.postCybercombatCard({
      attackerActorId:  this.id,
      defenderActorId:  targetId,

      atkLabel:         atk.label,
      atkSkillName:     atk.skillName,
      atkSkillDice:     atk.skillDice,
      atkHackPoolAvail: atk.hackPoolAvail,
      atkTN:            atk.tn,
      atkDamageCode:    atk.damageCode,
      atkDamageBase:    atk.damageBase,
      atkFirewall:      atk.firewall,
      atkSoakPool:      atk.soakPool,
      atkUserMode:      atk.userMode,

      defLabel:         def.label,
      defSkillName:     def.skillName,
      defSkillDice:     def.skillDice,
      defHackPoolAvail: def.hackPoolAvail,
      defTN:            def.tn,
      defDamageCode:    def.damageCode,
      defDamageBase:    def.damageBase,
      defFirewall:      def.firewall,
      defSoakPool:      def.soakPool,
      defUserMode:      def.userMode,

      attackerProgramId:       atk.programId,
      attackerOperatorActorId: atk.operatorActorId,
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Matrix combat — IC resist card and roll handler                     */
  /* ------------------------------------------------------------------ */

  async _postICResistCard(payload) {
    const { stagedPower, stagedLevel, isStun, rawDamage, firewallRating = 0 } = payload;
    const sys        = this.system;
    const ownRating  = sys.rating ?? 1;
    const trackLabel = isStun ? 'Stun' : 'Physical';
    const soakTN     = Math.max(2, stagedPower - firewallRating);

    const resistPayload = JSON.stringify({
      icActorId:   this.id,
      stagedPower,
      stagedLevel,
      isStun,
      rawDamage,
    }).replace(/'/g, '&#39;');

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="sr-soak-card">
          <div class="sr-soak-header">💻 ${this.name}: Resist Matrix Damage</div>
          <div class="sr-soak-incoming">
            Incoming: <strong>${stagedPower}${stagedLevel} ${trackLabel}</strong>
            <span style="color:var(--sr-muted);font-size:11px"> (${rawDamage})</span>
          </div>
          <div class="sr-soak-pool-row">
            <label>Pool (Rating):
              <input type="number" class="sr-matrix-resist-pool" value="${ownRating}" min="1" max="20">
            </label>
            <label style="margin-left:12px">TN (Power − Firewall):
              <input type="number" class="sr-matrix-resist-tn" value="${soakTN}" min="2">
            </label>
          </div>
          <div class="sr-soak-pool-row" style="margin-top:6px">
            <button class="sr-matrix-ic-resist-roll-btn" data-payload='${resistPayload}'>
              🎲 Roll to Resist
            </button>
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    });
  }

  async _postDeckerMatrixSoakCard(payload) {
    const { stagedPower, stagedLevel, isStun, rawDamage, icActorId, deckerMPCP, firewallRating = 0 } = payload;
    const trackLabel = isStun ? 'Stun' : 'Physical';
    const soakTN     = Math.max(2, stagedPower - firewallRating);
    const icName     = game.actors.get(icActorId)?.name ?? 'IC';

    const rollPayload = JSON.stringify({
      deckerActorId: this.id,
      stagedPower,
      stagedLevel,
      isStun,
      rawDamage,
      icActorId,
    }).replace(/'/g, '&#39;');

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="sr-soak-card">
          <div class="sr-soak-header">💻 ${this.name}: Resist Matrix Damage (MPCP)</div>
          <div class="sr-soak-incoming">
            Incoming from ${icName}: <strong>${stagedPower}${stagedLevel} ${trackLabel}</strong>
            <span style="color:var(--sr-muted);font-size:11px"> (${rawDamage})</span>
          </div>
          <div class="sr-soak-pool-row">
            <label>Pool (MPCP):
              <input type="number" class="sr-matrix-decker-resist-pool" value="${deckerMPCP}" min="1" max="20">
            </label>
            <label style="margin-left:12px">TN (Power − Firewall):
              <input type="number" class="sr-matrix-decker-resist-tn" value="${soakTN}" min="2">
            </label>
          </div>
          <div class="sr-soak-pool-row" style="margin-top:6px">
            <button class="sr-matrix-decker-resist-roll-btn" data-payload='${rollPayload}'>
              🎲 Roll to Resist (MPCP)
            </button>
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    });
  }

  static async handleMatrixICResistClick(btn) {
    const payload = JSON.parse(btn.dataset.payload);
    const actor   = game.actors.get(payload.icActorId);
    if (!actor) return;
    await actor._postICResistCard(payload);
  }

  static async handleMatrixICResistRollClick(btn) {
    const payload = JSON.parse(btn.dataset.payload);
    const card    = btn.closest('.sr-soak-card');
    const pool    = parseInt(card.querySelector('.sr-matrix-resist-pool')?.value) || 1;
    const tn      = parseInt(card.querySelector('.sr-matrix-resist-tn')?.value)   || 2;
    const actor   = game.actors.get(payload.icActorId);
    if (!actor) return;

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const label = `${actor.name}: Resist Matrix Damage`;
    await actor.rollPool(pool, tn, label, {
      isMatrixSoakRoll:  true,
      matrixSoakContext: {
        icActorId:   payload.icActorId,
        stagedPower: payload.stagedPower,
        stagedLevel: payload.stagedLevel,
        isStun:      payload.isStun,
        rawDamage:   payload.rawDamage,
      },
    });
  }

  static async handleDeckerMatrixResistClick(btn) {
    const payload = JSON.parse(btn.dataset.payload);
    const actor   = game.actors.get(payload.deckerActorId);
    if (!actor) return;
    await actor._postDeckerMatrixSoakCard(payload);
  }

  static async handleDeckerMatrixResistRollClick(btn) {
    const payload = JSON.parse(btn.dataset.payload);
    const card    = btn.closest('.sr-soak-card');
    const pool    = parseInt(card.querySelector('.sr-matrix-decker-resist-pool')?.value) || 1;
    const tn      = parseInt(card.querySelector('.sr-matrix-decker-resist-tn')?.value)   || 2;
    const actor   = game.actors.get(payload.deckerActorId);
    if (!actor) return;

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const label = `${actor.name}: Resist Matrix Damage (MPCP)`;
    await actor.rollPool(pool, tn, label, {
      isDeckerMatrixSoakRoll:  true,
      deckerMatrixSoakContext: {
        deckerActorId: payload.deckerActorId,
        icActorId:     payload.icActorId,
        stagedPower:   payload.stagedPower,
        stagedLevel:   payload.stagedLevel,
        isStun:        payload.isStun,
        rawDamage:     payload.rawDamage,
      },
    });
  }

  /**
 * Ensure all attributes have a numeric value property
 * @protected
 */
_ensureAttributeValues(attr) {
  if (!attr) {
    this.system.attributes = {};
    return;
  }
  
  const defaults = {
    body: 3, quickness: 3, strength: 3, charisma: 3,
    intelligence: 3, willpower: 3, essence: 6, magic: 0
  };
  
  for (const [key, defaultVal] of Object.entries(defaults)) {
    if (!attr[key]) {
      attr[key] = { base: defaultVal, value: defaultVal };
    } else {
      // Ensure base exists
      if (attr[key].base === undefined || attr[key].base === null) {
        attr[key].base = defaultVal;
      }
      // Ensure value exists and is a number
      if (attr[key].value === undefined || attr[key].value === null) {
        attr[key].value = attr[key].base;
      }
      // Convert to numbers
      attr[key].base = Number(attr[key].base);
      attr[key].value = Number(attr[key].value);
    }
  }
  
  // Special handling for reaction
  if (!attr.reaction) {
    const quick = attr.quickness?.base ?? 3;
    const intel = attr.intelligence?.base ?? 3;
    const reactionBase = Math.max(1, Math.floor((quick + intel) / 2));
    attr.reaction = {
      base: reactionBase,
      value: reactionBase,
      bonus: 0,
      override: false
    };
  } else {
    if (attr.reaction.base === undefined) {
      const quick = attr.quickness?.base ?? 3;
      const intel = attr.intelligence?.base ?? 3;
      attr.reaction.base = Math.max(1, Math.floor((quick + intel) / 2));
    }
    if (attr.reaction.value === undefined) {
      attr.reaction.value = attr.reaction.base + (attr.reaction.bonus ?? 0);
    }
    if (attr.reaction.bonus === undefined) attr.reaction.bonus = 0;
    if (attr.reaction.override === undefined) attr.reaction.override = false;
    
    // Convert to numbers
    attr.reaction.base = Number(attr.reaction.base);
    attr.reaction.value = Number(attr.reaction.value);
    attr.reaction.bonus = Number(attr.reaction.bonus);
  }
}

_prepareVehicle(sys, attr) {
  if (!sys.derived) sys.derived = {};
  if (!sys.damage)  sys.damage  = { value: 0 };
  const body = attr.body?.base ?? 4;
  sys.derived.damageMax      = body * 2;
  sys.derived.damageDisabled = body;
}

_prepareCharacter(sys, attr) {
  const wm      = sys.woundMod ?? 0;
  const isAdept = (sys.magicType ?? '') === 'Adept';

  // Cyber/bio augmentation bonuses — summed from all cyberware and bioware items
  const cyberBonus = { bod: 0, qui: 0, str: 0, cha: 0, int: 0, wil: 0, rea: 0, initDice: 0 };
  for (const item of (this.items ?? [])) {
    if (item.type !== 'cyberware' && item.type !== 'bioware') continue;
    const s = item.system;
    cyberBonus.bod      += s.bonusBod      ?? 0;
    cyberBonus.qui      += s.bonusQui      ?? 0;
    cyberBonus.str      += s.bonusStr      ?? 0;
    cyberBonus.cha      += s.bonusCha      ?? 0;
    cyberBonus.int      += s.bonusInt      ?? 0;
    cyberBonus.wil      += s.bonusWil      ?? 0;
    cyberBonus.rea      += s.bonusRea      ?? 0;
    cyberBonus.initDice += s.bonusInitDice ?? 0;
  }

  // Adept power bonuses — summed from all adeptpower items
  const adeptBonus    = { bod: 0, qui: 0, str: 0, cha: 0, int: 0, wil: 0, mag: 0, rea: 0, initDice: 0 };
  const improvedAbility = {};  // { skillName → total bonus dice }
  if (isAdept) {
    for (const item of (this.items ?? [])) {
      if (item.type !== 'adeptpower') continue;
      const s = item.system;
      adeptBonus.bod      += s.bonusBod      ?? 0;
      adeptBonus.qui      += s.bonusQui      ?? 0;
      adeptBonus.str      += s.bonusStr      ?? 0;
      adeptBonus.cha      += s.bonusCha      ?? 0;
      adeptBonus.int      += s.bonusInt      ?? 0;
      adeptBonus.wil      += s.bonusWil      ?? 0;
      adeptBonus.mag      += s.bonusMag      ?? 0;
      adeptBonus.rea      += s.bonusRea      ?? 0;
      adeptBonus.initDice += s.bonusInitDice ?? 0;
      const skillName = (s.improvedSkillName ?? '').trim();
      if (skillName) {
        const dice = s.hasLevels ? (s.level ?? 1) : 1;
        improvedAbility[skillName] = (improvedAbility[skillName] ?? 0) + dice;
      }
    }
  }

  // Apply cyber/bio + adept power bonuses to core attributes — derivations below use .value
  const _cyberKey = { body: 'bod', quickness: 'qui', strength: 'str', charisma: 'cha', intelligence: 'int', willpower: 'wil' };
  for (const key of ['body', 'quickness', 'strength', 'charisma', 'intelligence', 'willpower']) {
    if (attr[key]) {
      attr[key].value = (attr[key].base ?? 0)
        + (cyberBonus[_cyberKey[key]] ?? 0)
        + (adeptBonus[_cyberKey[key]] ?? 0);
    }
  }

  // Armor encumbrance (SR3 p.285): for every 2 FULL points that the separate Ballistic or
  // Impact rating exceeds Quickness, lose one Combat Pool die. Quickness itself is NOT reduced.
  let armorEncPenalty = 0;
  {
    const armorItem = sys.equippedArmor
      ? (this.items ?? []).find(i => i.id === sys.equippedArmor && i.type === 'armor')
      : null;
    if (armorItem) {
      const armorRating = Math.max(armorItem.system?.ballistic ?? 0, armorItem.system?.impact ?? 0);
      const quickVal    = attr.quickness?.value ?? 0;
      if (armorRating > quickVal) {
        armorEncPenalty = Math.floor((armorRating - quickVal) / 2);
      }
    }
  }

  // Reaction — derived from force-enhanced QUI + INT per RAW, minimum 1
  if (attr.reaction) {
    const baseReaction = Math.max(1, Math.floor(
      ((attr.quickness?.value ?? 0) + (attr.intelligence?.value ?? 0)) / 2
    ));
    attr.reaction.base = baseReaction;

    if (!attr.reaction.override) {
      attr.reaction.value = Math.max(1, baseReaction
        + (attr.reaction.reactionBonus ?? 0) + (attr.reaction.bonus ?? 0)
        + adeptBonus.rea
        + cyberBonus.rea);
    }
  }

  // Essence — reduced by cyberware only (M&M rules: bioware uses Bio Index, not Essence).
  // A spirit's Essence is its Force (set at summoning, SR3 pp.266–267), not 6 − cyberware, and
  // it doesn't cost the spirit Magic.
  // Dragons and other critters (flag `critter`) likewise have a printed Essence (SR3 p.268).
  const isSpirit = !!this.getFlag?.('The2ndChumming3e', 'isSpirit') || !!this.getFlag?.('The2ndChumming3e', 'critter');
  if (attr.essence && isSpirit) {
    attr.essence.value = attr.essence.base ?? attr.essence.value ?? 6;
  } else if (attr.essence) {
    let essenceLoss = 0;
    for (const item of (this.items ?? [])) {
      if (item.type === 'cyberware') {
        essenceLoss += parseFloat(item.system?.essenceCost ?? 0);
      }
    }
    attr.essence.value = Math.max(0, parseFloat((6 - essenceLoss).toFixed(2)));
  }

  // Bio Index (M&M p.XX): capacity = Essence + 3; effective magic = Essence − (totalBioIndex ÷ 2)
  let totalBioIndex = 0;
  for (const item of (this.items ?? [])) {
    if (item.type === 'bioware') {
      totalBioIndex += parseFloat(item.system?.bioIndex ?? 0);
    }
  }
  totalBioIndex = Math.round(totalBioIndex * 1000) / 1000;
  const bioIndexCapacity = Math.round(((attr.essence?.value ?? 6) + 3) * 100) / 100;
  const bioIndexOver     = totalBioIndex > bioIndexCapacity;

  // Magic loses one point for every full point of Essence lost, or fraction thereof (SR3 p.160:
  // Essence 5.8 → −1). It is NOT capped at the Essence rating, so an initiate with Magic 8 at
  // Essence 5.8 has Magic 7. Bioware counts as ½ its Bio Index of lost Essence (M&M). Then add
  // adept power bonuses.
  const magicBase      = attr.magic?.base ?? 0;
  const essenceVal     = attr.essence?.value ?? 6;
  const effectiveMagic = Math.max(0, essenceVal - (totalBioIndex / 2));
  const essenceLost    = Math.max(0, Math.round((6 - effectiveMagic) * 1000) / 1000);
  const magicLost      = magicBase > 0 && !isSpirit ? Math.ceil(essenceLost) : 0;
  if (attr.magic && magicBase > 0) {
    attr.magic.value = Math.max(0, magicBase - magicLost) + adeptBonus.mag;
  }
  const magicSuppressed = magicLost > 0;

  // Derived pools — all use .value so adept force benefits every relevant pool
  const combatPoolBase = Math.max(0, Math.floor(
    ((attr.quickness?.value    ?? 0) +
     (attr.intelligence?.value ?? 0) +
     (attr.willpower?.value    ?? 0)) / 2
  ));
  const combatPool          = Math.max(0, combatPoolBase + (sys.combatPoolMod ?? 0) - armorEncPenalty);   // armour encumbrance (SR3 p.285)
  const combatPoolSpent     = sys.combatPoolSpent ?? 0;
  const availableCombatPool = Math.max(0, combatPool - combatPoolSpent);

  const magicEff      = attr.magic?.value ?? 0;
  const spellPoolBase = magicBase > 0
    ? Math.max(0, Math.floor(
        ((attr.intelligence?.value ?? 0) +
         (attr.willpower?.value    ?? 0) +
         magicEff) / 3
      ))
    : null;
  const spellPool          = spellPoolBase !== null ? spellPoolBase + (sys.spellPoolMod ?? 0) : null;
  const spellPoolSpent     = magicBase > 0 ? (sys.spellPoolSpent ?? 0) : 0;
  const availableSpellPool = spellPool !== null ? Math.max(0, spellPool - spellPoolSpent) : null;

  const deckItem        = sys.equippedCyberdeck ? this.items?.get(sys.equippedCyberdeck) : null;
  const mpcp            = deckItem?.system?.attributes?.mpcp?.base ?? null;
  const hackingPoolBase = mpcp !== null
    ? Math.max(0, (attr.intelligence?.value ?? 0) + Math.floor(mpcp / 3))   // Matrix Defragged p.11
    : null;
  // Orthodox SR3 hacking pool: derived from actor-stored deck stats (same formula, different source)
  const orthodoxMccp         = sys.orthodoxDeck?.mccp ?? 0;
  // Matrix (MTX 26): only a hot ASIST interface gives a Hacking Pool.
  const orthoCold            = this.flags?.The2ndChumming3e?.orthoInterface?.asist === 'cold'
                               && !this.flags?.The2ndChumming3e?.orthoOtaku?.on;   // otaku count as hot (MTX 138)
  const orthodoxHackingPool  = orthodoxMccp > 0 && !orthoCold
    ? Math.max(0, Math.floor(((attr.intelligence?.value ?? 0) + orthodoxMccp) / 3))
    : 0;

  const astralPoolBase = magicBase > 0
    ? Math.max(0, Math.floor(
        ((attr.intelligence?.value ?? 0) +
         (attr.charisma?.value    ?? 0) +
         (attr.willpower?.value   ?? 0)) / 2
      ))
    : null;
  const astralPool          = astralPoolBase !== null ? astralPoolBase + (sys.astralPoolMod ?? 0) : null;
  const astralPoolSpent     = magicBase > 0 ? (sys.astralPoolSpent ?? 0) : 0;
  const availableAstralPool = astralPool !== null ? Math.max(0, astralPool - astralPoolSpent) : null;

  const vcrItem   = sys.activeVCRItemId ? this.items?.get(sys.activeVCRItemId) : null;
  const vcrRating = vcrItem ? vcrItemRating(vcrItem) : 0;

  sys.derived = {
    initiative:         (attr.reaction?.value ?? 0) + wm,
    initiativeDice:     1 + (sys.initiativeDiceBonus ?? 0) + (attr.reaction?.diceBonus ?? 0) + cyberBonus.initDice + adeptBonus.initDice,
    cyberBonus,
    adeptBonus,
    improvedAbility,
    combatPoolBase,
    combatPool,
    availableCombatPool,
    karmaPool:          Math.max(0, sys.karmaPool ?? 0),
    availableKarmaPool: Math.max(0, (sys.karmaPool ?? 0) - (sys.karmaPoolSpent ?? 0)),
    spellPoolBase,
    spellPool,
    availableSpellPool,
    astralPoolBase,
    astralPool,
    availableAstralPool,
    hackingPoolBase,
    hackingPool:          hackingPoolBase !== null ? Math.max(0, hackingPoolBase) : null,
    availableHackingPool: hackingPoolBase !== null ? Math.max(0, hackingPoolBase - (sys.hackingPoolSpent ?? 0)) : null,
    orthodoxHackingPool,
    availableOrthodoxHackingPool: Math.max(0, orthodoxHackingPool - (sys.hackingPoolSpent ?? 0)),
    vcrRating,
    vcrActive:          vcrRating > 0,
    totalBioIndex,
    bioIndexCapacity,
    bioIndexOver,
    effectiveMagic:     Math.round(effectiveMagic * 100) / 100,
    magicSuppressed,
    magicLost,
    armorEncPenalty,
  };
}

  // ---------------------------------------------------------------------------
  // ROLLING — Interactive Rule of Six
  //
  // Each die is tracked as a state object throughout the explosion chain:
  //   { index, total, faces, isOne, needsExplosion, done, success }
  //
  // Wave 0  — initial roll of the full pool, one face per die.
  // Wave N  — roll only dice whose last face was 6 AND whose running total
  //           is still below TN. A die that rolls 6 but is already >= TN
  //           is a success and stops immediately.
  //
  // Between waves the player clicks "Roll explosions" in the chat card.
  // All state is serialised into a data attribute on the button so no
  // server-side storage is needed.
  // ---------------------------------------------------------------------------

  /**
   * Entry point for all skill/weapon/attribute rolls.
   */
  async rollPool(pool, tn = 4, label = 'Roll', options = {}) {
    pool = parseInt(pool) || 0;
    if (pool < 1) {
      ui.notifications.warn(`${this.name}: dice pool is 0.`);
      return null;
    }

    // Extra Karma Pool dice (SR3 p.246): 1 Karma for the first, 2 more for the second, and so
    // on; at most as many as the skill/attribute dice (not counting other pools' dice).
    const karmaDice = Math.max(0, parseInt(options.karmaDice) || 0);
    if (karmaDice > 0) {
      const cap = options.karmaCap ?? pool;
      if (karmaDice > cap) {
        game.sr3e.SR3EItem.ruleWarn(`${this.name} buys ${karmaDice} Karma dice; the maximum is ${cap}, the skill or attribute dice being used (SR3 p.246).`);
      }
      const cost = SR3EActor.karmaTriangle(karmaDice);
      await this.spendKarma(cost, `${karmaDice} extra dice`);
      pool  += karmaDice;
      label += ` + ${karmaDice} Karma ${karmaDice === 1 ? 'die' : 'dice'}`;
      options = { ...options, karmaLog: [...(options.karmaLog ?? []), `bought ${karmaDice} extra ${karmaDice === 1 ? 'die' : 'dice'} (${cost} Karma)`] };
    }

    // Simsense degradation on a VCR-jacked rigger applies to ALL their actions (wound-like).
    const signalMod    = options.skipSignalMod ? 0 : SR3EActor._jackedSignalMod(this);
    // Sustained spells: +2 TN each on all tests (SR3 p.178). Spell Resistance takes no
    // target modifiers (SR3 p.183), so it opts out along with wounds.
    const sustainMod   = (options.skipSustainMod || options.isSpellResist) ? 0 : SR3EActor.sustainMod(this);
    const effectiveTN  = options.skipWoundMod
      ? Math.max(2, tn + signalMod + sustainMod)
      : Math.max(2, tn - (this.system.woundMod ?? 0) + signalMod + sustainMod);
    const woundDisplay = (options.skipWoundMod ? 0 : -(this.system.woundMod ?? 0)) + signalMod + sustainMod;

    // Physical dice: the player rolls at the table and types in the successes (Shift-click, or the
    // "Physical dice" setting). Otherwise the first wave is rolled here.
    let dice, ones, glitch, physical = null;
    if (SR3EActor.physicalMode(options.physicalDice)) {
      physical = await SR3EActor._promptPhysical(pool, effectiveTN, label, tn, woundDisplay);
      if (physical === null) return null;
      dice   = SR3EActor._buildPhysicalDice(pool, physical.successes);
      ones   = physical.allOnes ? pool : 0;
      glitch = physical.allOnes;
    } else {
      dice   = this._rollWave(pool, effectiveTN, /* isFirstWave */ true);
      ones   = dice.filter(d => d.isOne).length;
      glitch = (pool > 0 && ones === pool);
    }

    await this._postWaveCard({
      actorId:         this.id,
      label,
      tn:              effectiveTN,
      pool,
      wave:            0,
      dice,
      ones,
      glitch,
      ...(physical ? { physicalDice: true, physicalSuccesses: physical.successes } : {}),
      isWeaponRoll:          options.isWeaponRoll          ?? false,
      isMelee:               options.isMelee               ?? false,
      isAoE:                 options.isAoE                 ?? false,
      aoeCenter:             options.aoeCenter             ?? null,
      aoeRadius:             options.aoeRadius             ?? null,
      aoeThrowerCenter:      options.aoeThrowerCenter      ?? null,
      aoeChunky:             options.aoeChunky             ?? false,
      rawDamage:             options.rawDamage             ?? '',
      damageBase:            options.damageBase            ?? null,
      weaponItemId:          options.weaponItemId          ?? null,
      ammoType:              options.ammoType              ?? null,
      attackerActorId:       this.id,
      targetActorId:         options.targetActorId         ?? null,
      committedDodgeDice:    options.committedDodgeDice    ?? 0,
      fireRounds:          options.fireRounds         ?? 0,
      calledShot:          options.calledShot         ?? null,
      isSpellRoll:           options.isSpellRoll           ?? false,
      spellContext:          options.spellContext          ?? null,
      isSpellResist:         options.isSpellResist         ?? false,
      spellResistContext:    options.spellResistContext    ?? null,
      isDispelRoll:          options.isDispelRoll          ?? false,
      dispelContext:         options.dispelContext         ?? null,
      isConjuringRoll:       options.isConjuringRoll       ?? false,
      conjuringContext:      options.conjuringContext      ?? null,
      isBanishingRoll:       options.isBanishingRoll       ?? false,
      banishContext:         options.banishContext         ?? null,
      isWardCastRoll:        options.isWardCastRoll        ?? false,
      wardCastContext:       options.wardCastContext       ?? null,
      isWardAttackRoll:      options.isWardAttackRoll      ?? false,
      wardAttackContext:     options.wardAttackContext     ?? null,
      isWardSoakRoll:        options.isWardSoakRoll        ?? false,
      wardSoakContext:       options.wardSoakContext       ?? null,
      isAssensingRoll:       options.isAssensingRoll       ?? false,
      isAuraReadingRoll:     options.isAuraReadingRoll     ?? false,
      auraReadingContext:    options.auraReadingContext     ?? null,
      isRammingRoll:         options.isRammingRoll         ?? false,
      rammingContext:        options.rammingContext        ?? null,
      isCrashRoll:           options.isCrashRoll           ?? false,
      crashContext:          options.crashContext           ?? null,
      isKnockdownRoll:       options.isKnockdownRoll       ?? false,
      knockdownContext:      options.knockdownContext      ?? null,
      isSoakRoll:            options.isSoakRoll            ?? false,
      soakPayload:           options.soakPayload           ?? null,
      isVehicleSoakRoll:     options.isVehicleSoakRoll     ?? false,
      vehicleSoakContext:    options.vehicleSoakContext    ?? null,
      isMatrixSoakRoll:        options.isMatrixSoakRoll        ?? false,
      matrixSoakContext:       options.matrixSoakContext       ?? null,
      isDeckerMatrixSoakRoll:  options.isDeckerMatrixSoakRoll  ?? false,
      deckerMatrixSoakContext: options.deckerMatrixSoakContext ?? null,
      isProgramRoll:           options.isProgramRoll           ?? false,
      programContext:          options.programContext          ?? null,
      isHackingActionRoll:     options.isHackingActionRoll     ?? false,
      hackingActionContext:    options.hackingActionContext    ?? null,
      barrierContext:          options.barrierContext          ?? null,
      fallingContext:          options.fallingContext          ?? null,
      escapeContext:           options.escapeContext           ?? null,
      grenadeType:           options.grenadeType           ?? 'standard',
      footerNote:            options.footerNote            ?? null,
      karmaLog:              options.karmaLog              ?? [],
      blastFalloff:          options.blastFalloff          ?? 1,
    });
    return physical ? physical.successes : undefined;
  }

  /**
   * Roll one wave of dice.
   *
   * Wave 0: builds a fresh array of `count` dice, each rolled once.
   * Wave N: clones prevDice, advances only the indices listed in explodeIdx.
   *
   * Stopping rule: a die stops exploding when either
   *   (a) its running total >= TN  (success, done), or
   *   (b) its latest face != 6     (failure or success without explosion).
   */
  _rollWave(count, tn, isFirstWave = false, prevDice = [], explodeIdx = []) {
    if (isFirstWave) {
      const dice = [];
      for (let i = 0; i < count; i++) {
        const face    = Math.floor(Math.random() * 6) + 1;
        const total   = face;
        const success = total >= tn;
        // A 6 that already meets TN is a success — no explosion.
        const needsExplosion = face === 6 && !success;
        dice.push({
          index: i,
          total,
          faces: [face],
          isOne: face === 1,
          needsExplosion,
          done:    !needsExplosion,
          success,
        });
      }
      return dice;
    }

    // Clone previous state and advance only the exploding dice.
    const dice = prevDice.map(d => ({ ...d, faces: [...d.faces] }));
    for (const idx of explodeIdx) {
      const d    = dice[idx];
      const face = Math.floor(Math.random() * 6) + 1;
      d.faces.push(face);
      d.total  += face;
      d.success = d.total >= tn;

      if (d.success) {
        // Hit or exceeded TN — done regardless of face.
        d.needsExplosion = false;
        d.done           = true;
      } else if (face === 6) {
        // Still below TN and another 6 — keep going.
        d.needsExplosion = true;
        d.done           = false;
      } else {
        // Below TN, no 6 — final failure.
        d.needsExplosion = false;
        d.done           = true;
      }
    }
    return dice;
  }

  /**
   * A complete roll with every Rule-of-Six explosion rolled at once (no chat buttons). Opposed
   * tests use this: both sides must be finished before they are compared.
   */
  _rollResolved(count, tn) {
    let dice = this._rollWave(count, tn, true);
    for (let guard = 0; guard < 50; guard++) {
      const idx = dice.flatMap((d, i) => d.needsExplosion ? [i] : []);
      if (!idx.length) break;
      dice = this._rollWave(count, tn, false, dice, idx);
    }
    return dice;
  }

  /**
   * A roll whose 6s the player explodes by hand, for flows that roll several dice pools behind one
   * button (MIJI and the other EW tests, wards, Orthodox Matrix, a banished spirit's resistance).
   * If any die needs to explode, a dice window opens for whoever pressed the button, with a
   * 💥 Roll explosions button, wave after wave, until every die is finished. A 7+ is always a big
   * deal. → { successes, ones, dice }
   */
  static async rollInteractive(actor, pool, tn, label = '', { open = false, physical = false } = {}) {
    pool = Math.max(1, pool | 0);
    const who = label || actor?.name || 'Roll';
    // Physical dice: ask for the result instead of rolling. Cancelling counts as 0 successes,
    // since these flows can't be stopped half-way.
    if (SR3EActor.physicalMode(physical)) {
      if (open) {
        const h = await SR3EActor._promptPhysicalOpen(pool, who);
        return { successes: 0, ones: 0, dice: [{ index: 0, total: h, faces: [h], isOne: h === 1, needsExplosion: false, done: true, success: false, physical: true }] };
      }
      const t = Math.max(2, tn | 0);
      const r = await SR3EActor._promptPhysical(pool, t, who) ?? { successes: 0, allOnes: false };
      const dice = SR3EActor._buildPhysicalDice(pool, r.successes);
      if (r.allOnes) dice.forEach(d => { d.isOne = true; });
      return { successes: r.successes, ones: r.allOnes ? pool : 0, dice };
    }
    // Open Test (no TN, SR3 p.40): every 6 explodes, so use an unreachable TN.
    tn   = open ? 1000 : Math.max(2, tn | 0);
    let dice = actor._rollWave(pool, tn, true);
    for (let wave = 1; wave <= 50; wave++) {
      const idx = dice.flatMap((d, i) => d.needsExplosion ? [i] : []);
      if (!idx.length) break;
      const diceHtml = dice.map(d => {
        const cls = ['sr-die', d.done ? (d.success ? 'sr-hit' : 'sr-miss') : 'sr-exploding'];
        if (d.isOne) cls.push('sr-one');
        const title = d.faces.length > 1 ? `${d.faces.join(' + ')} = ${d.total}` : `${d.total}`;
        return `<span class="${cls.join(' ')}" title="${title}">${d.total}</span>`;
      }).join('');
      const hits = dice.filter(d => d.success).length;
      await foundry.applications.api.DialogV2.wait({
        window: { title: `💥 ${who} — Rule of Six` },
        content: `
          <div class="sr-roll-card" style="border:none;margin:0">
            <div class="sr-roll-meta">${pool} dice ${open ? '— Open Test' : `vs TN ${tn}`}${wave > 1 ? ` · wave ${wave}` : ''}</div>
            <div class="sr-roll-dice">${diceHtml}</div>
            <div class="sr-roll-stats">
              ${open ? `<span class="sr-stat">🎲 Highest so far: ${Math.max(...dice.map(d => d.total))}</span>` : `<span class="sr-stat">🎲 Successes so far: ${hits}</span>`}
              <span class="sr-stat">💥 Exploding: ${idx.length}</span>
            </div>
          </div>`,
        buttons: [{ label: `💥 Roll explosions (${idx.length} ${idx.length === 1 ? 'die' : 'dice'})`, action: 'roll', default: true }],
      });
      // Closing the window still rolls the wave: a roll can't be taken back.
      dice = actor._rollWave(pool, tn, false, dice, idx);
    }
    return {
      successes: dice.filter(d => d.success).length,
      ones:      dice.filter(d => d.isOne).length,
      dice,
    };
  }

  /**
   * Physical dice: the player rolls real dice and types in the result. On when the roll was
   * Shift-clicked (`flag`), when the click that started this action was a Shift-click (tracked in
   * sr3e.js, so flows several steps deep follow it), or when this player turned on the
   * "Physical dice" setting.
   */
  static physicalMode(flag = false) {
    if (flag || SR3EActor._physicalIntent) return true;
    try { return !!game.settings.get('The2ndChumming3e', 'physicalDice'); } catch { return false; }
  }
  static _physicalIntent = false;

  /** Ask for an Open Test's result: the highest die total, explosions added (SR3 p.40). */
  static async _promptPhysicalOpen(pool, label) {
    let total = 0;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${label} — Physical Dice` },
      content: `
        <div style="padding:8px 0">
          <p>Open Test — Pool: <strong>${pool}</strong> dice. Every 6 rolls again and adds on.</p>
          <label style="display:flex;align-items:center;gap:8px">
            Highest die total:
            <input type="number" id="phys-open" value="1" min="1" style="width:60px" autofocus/>
          </label>
        </div>`,
      buttons: [{
        label: 'Confirm', action: 'confirm', default: true,
        callback: (_e, _b, dlg) => { total = Math.max(1, parseInt(dlg.element.querySelector('#phys-open')?.value) || 1); },
      }],
    });
    return total;
  }

  /** The number of successes only; see _promptPhysical. */
  static async _promptPhysicalSuccesses(pool, tn, label, baseTN = tn, woundPenalty = 0) {
    const r = await SR3EActor._promptPhysical(pool, tn, label, baseTN, woundPenalty);
    return r === null ? null : r.successes;
  }

  /**
   * Ask a player rolling real dice for their result: { successes, allOnes } or null if cancelled.
   * "Every die showed 1" is the Rule of One (SR3 p.38).
   */
  static async _promptPhysical(pool, tn, label, baseTN = tn, woundPenalty = 0) {
    const woundNote = woundPenalty > 0
      ? `<div style="font-size:11px;color:var(--sr-amber);margin-bottom:8px">⚡ TN modifiers: Wound +${woundPenalty} (base ${baseTN} → ${tn})</div>`
      : '';
    let successes = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${label} — Physical Dice` },
      content: `
        <div style="padding:8px 0">
          <p>TN: <strong>${tn}</strong> &nbsp;—&nbsp; Pool: <strong>${pool}</strong> dice</p>
          ${woundNote}
          <label style="display:flex;align-items:center;gap:8px">
            Successes:
            <input type="number" id="phys-successes" value="0" min="0" max="${pool}"
                   style="width:60px" autofocus/>
          </label>
          <label style="display:flex;align-items:center;gap:8px;margin-top:6px;font-size:12px">
            <input type="checkbox" id="phys-ones"/> Every die showed 1 (Rule of One, SR3 p.38)
          </label>
        </div>`,
      buttons: [
        {
          label: 'Confirm',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dlg) => {
            const allOnes = !!dlg.element.querySelector('#phys-ones')?.checked;
            const n = Math.min(pool, Math.max(0, parseInt(dlg.element.querySelector('#phys-successes')?.value) || 0));
            successes = { successes: allOnes ? 0 : n, allOnes };
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    return successes;
  }

  // SR3 wound modifier per track: Light (1+ boxes) = 1, Moderate (3+) = 2, Serious (6+) = 3
  static _trackMod(boxes) { return boxes >= 6 ? 3 : boxes >= 3 ? 2 : boxes >= 1 ? 1 : 0; }

  // Signal-monitor degradation → TN penalty (+N). 0 boxes or full (10, channel lost) → 0;
  // 1-3 → +1, 4-6 → +2, 7-9 → +3 (from SR3E.electronicWarfare.degradationTiers).
  static _signalTierMod(boxes) {
    const tiers = game.sr3e?.SR3E?.electronicWarfare?.degradationTiers ?? [];
    const t = tiers.find(t => boxes >= t.min && boxes <= t.max);
    return (t && t.mod) ? t.mod : 0;   // mod === null (channel lost) → no TN penalty (other effect)
  }

  // A vehicle's Simsense-channel degradation penalty (+N TN).
  static _vehicleSimsenseMod(vehicle) {
    return SR3EActor._signalTierMod(vehicle?.system?.signalMonitor?.simsense ?? 0);
  }

  // For a rigger jumped into a VCR drone, the Simsense degradation acts exactly like a wound
  // modifier (R3 p.145): +N to ALL their target numbers and −N to initiative. Returns +N (0 if
  // not jacked in or no degradation). The VCR is exclusive, so at most one drone applies.
  /** +2 TN per sustained spell (SR3 p.178). */
  static sustainMod(actor) {
    return 2 * Math.max(0, actor?.system?.sustainedSpells ?? 0);
  }

  static _jackedSignalMod(actor) {
    if (!actor || (actor.type !== 'character' && actor.type !== 'npc')) return 0;
    const veh = game.actors?.find(a =>
      a.type === 'vehicle' &&
      a.system?.driverActorId === actor.id &&
      a.system?.controlMode === 'vcr'
    );
    return veh ? SR3EActor._vehicleSimsenseMod(veh) : 0;
  }

  static _buildPhysicalDice(pool, successes) {
    return Array.from({ length: pool }, (_, i) => ({
      index:          i,
      total:          i < successes ? 4 : 1,
      faces:          [i < successes ? 4 : 1],
      isOne:          false,
      needsExplosion: false,
      done:           true,
      success:        i < successes,
      physical:       true,
    }));
  }

  /**
   * Draw a circular blast/area marker visible to all players. Prefers a Region document
   * (v14-native, synced, warning-free to delete); falls back to a local PIXI circle if the
   * caller lacks Region-create permission. `radiusM` is in scene metres.
   * Returns { regionId, markerId } — feed both to the chat 🧹 Clear button (sr3e.js handles each).
   */
  static async _drawBlastArea(center, radiusM, { name = 'Blast', color = '#cc3300' } = {}) {
    const out = { regionId: null, markerId: null };
    if (!canvas?.ready || !center) return out;
    const pxPerM   = canvas.dimensions.size / canvas.dimensions.distance;
    const radiusPx = Math.max(1, radiusM * pxPerM);
    const hex      = Number(`0x${color.replace('#', '')}`);
    try {
      const [region] = await canvas.scene.createEmbeddedDocuments('Region', [{
        name,
        color,
        visibility: CONST.REGION_VISIBILITY?.ALWAYS ?? 2,
        shapes: [{ type: 'circle', x: center.x, y: center.y, radius: radiusPx, hole: false }],
        flags: { 'The2ndChumming3e': { blastResult: true } },
      }]);
      out.regionId = region?.id ?? null;
    } catch {
      // No create permission — local PIXI circle so the caster at least sees it.
      try {
        const layer = canvas.interface ?? canvas.primary ?? canvas.stage;
        const g = new PIXI.Graphics();
        g.beginFill(hex, 0.20);
        g.lineStyle(2, hex, 0.9);
        g.drawCircle(center.x, center.y, radiusPx);
        g.endFill();
        layer.addChild(g);
        out.markerId = foundry.utils.randomID();
        (game.sr3e._blastMarkers ??= new Map()).set(out.markerId, g);
      } catch (err) { console.error('SR3E | could not draw blast marker', err); }
    }
    return out;
  }

  /** Markup for the chat 🧹 Clear-blast-marker button from a { regionId, markerId } pair. */
  static _clearBlastButton({ regionId, markerId } = {}) {
    if (!regionId && !markerId) return '';
    const attrs = regionId
      ? `data-region-id="${regionId}" data-scene-id="${canvas.scene?.id ?? ''}"`
      : `data-marker-id="${markerId}"`;
    return `<div style="margin-top:5px"><button type="button" class="sr3e-clear-blast-btn btn-sm" ${attrs} style="font-size:11px;padding:1px 8px">🧹 Clear blast marker</button></div>`;
  }

  /** Damage-level letter → wound name (L→Light, M→Moderate, S→Serious, D→Deadly).
   *  Used on "Assign … Wound" buttons — the Power number is dropped (it doesn't change the
   *  wound severity; only the level does), and "Wound" is used in place of "damage". */
  static _woundName(level) {
    return ({ L: 'Light', M: 'Moderate', S: 'Serious', D: 'Deadly' })[String(level).toUpperCase()] ?? String(level);
  }

  /**
   * Post a wave result as a chat card.
   *
   * All roll state is embedded as JSON in the explosion button's data-payload
   * attribute so the click handler can resume without any server storage.
   */
  async _postWaveCard(state) {
    const { actorId, label, tn, pool, wave, dice, ones, glitch } = state;
    // Bought Karma successes (SR3 p.246) are added on top of the dice.
    const successes     = (state.physicalDice ? (state.physicalSuccesses ?? 0) : dice.filter(d => d.success).length)
                        + (state.karmaSuccesses ?? 0);
    const explodingDice = state.physicalDice ? [] : dice.filter(d => d.needsExplosion);
    const allDone       = state.physicalDice || explodingDice.length === 0;

    // Build dice display — exploding dice get a pending style (no glyph, just the running total).
    const diceHtml = state.physicalDice
      ? `<span class="sr-phys-summary">📋 ${successes} success${successes !== 1 ? 'es' : ''} entered</span>`
      : dice.map(d => {
          const cls = ['sr-die'];
          if (d.done && d.success)  cls.push('sr-hit');
          else if (d.done)          cls.push('sr-miss');
          else                      cls.push('sr-exploding');
          if (d.isOne)              cls.push('sr-one');

          const title = d.faces.length > 1 ? `${d.faces.join(' + ')} = ${d.total}` : `${d.total}`;
          return `<span class="${cls.join(' ')}" title="${title}">${d.total}</span>`;
        }).join('');

    // Result block — only shown when all dice are resolved.
    let resultHtml = '';
    if (allDone) {
      // SR3 Rule of One (p.38): only when EVERY die shows 1 does disaster strike.
      // (There is no partial "glitch" in SR3 — that is an SR4 mechanic.)
      const glitchHtml = glitch
        ? '<div class="sr-critical-glitch">⚠ RULE OF ONE — every die rolled a 1: disaster! (SR3 p.38) ⚠</div>'
        : '';

      // Weapon roll result — dodge was pre-declared, so we resolve immediately
      let stagingHtml = '';
      let postRollHtml = '';

      if (state.isWeaponRoll && state.damageBase) {
        if (state.isAoE && state.aoeCenter) {
          // Grenade: ALWAYS detonates. Successes only reduce scatter (RAW). Scatter relocates
          // the blast; we re-detect who's caught (incl. the thrower) and apply power − distance.
          const SR3E   = game.sr3e.SR3E;
          const gType  = state.grenadeType ?? 'standard';
          const gCfg   = SR3E.grenadeTypes?.[gType] ?? { scatterDice: 1, scatterReduction: 2 };
          const dirRoll   = Math.ceil(Math.random() * 6);
          const distRolls = Array.from({ length: gCfg.scatterDice ?? 1 }, () => Math.ceil(Math.random() * 6));
          const rawDist   = distRolls.reduce((a, b) => a + b, 0);
          const reduction = successes * (gCfg.scatterReduction ?? 2);
          const scatterDist = Math.max(0, rawDist - reduction);
          const DIRS = ['', 'overthrown (long)', 'long & right', 'short & right', 'short', 'short & left', 'long & left'];

          const basePower = state.damageBase.power;
          const level     = state.damageBase.level;
          const isStun    = state.damageBase.isStun;

          // Relocate the epicentre along the throw axis (1 = overthrow, 4 = short).
          let center = { ...state.aoeCenter };
          let scatterDesc;
          if (scatterDist <= 0) {
            scatterDesc = `🎯 Direct hit (scatter ${rawDist}m − ${reduction}m = 0).`;
          } else {
            const thr = state.aoeThrowerCenter;
            let ax = thr ? state.aoeCenter.x - thr.x : 0;
            let ay = thr ? state.aoeCenter.y - thr.y : -1;
            const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
            const ang = (dirRoll - 1) * Math.PI / 3;
            const cos = Math.cos(ang), sin = Math.sin(ang);
            const dx = ax * cos - ay * sin, dy = ax * sin + ay * cos;
            const pxPerM = canvas?.dimensions ? canvas.dimensions.size / canvas.dimensions.distance : 1;
            center = { x: state.aoeCenter.x + dx * scatterDist * pxPerM, y: state.aoeCenter.y + dy * scatterDist * pxPerM };
            const diceStr = distRolls.length > 1 ? `[${distRolls.join('+')}]=${rawDist}` : `${rawDist}`;
            scatterDesc = `💨 Scattered <strong>${scatterDist}m ${DIRS[dirRoll]}</strong> (${diceStr}m − ${reduction}m).`;
          }

          // Show where it actually went off, visible to ALL players (Region, with a local
          // PIXI fallback if the thrower lacks Region-create permission).
          const { regionId: resultRegionId, markerId: resultMarkerId } =
            await SR3EActor._drawBlastArea(center, state.aoeRadius, { name: 'Grenade Blast' });

          // Re-detect everyone caught in the (scattered) blast — the thrower can be hit.
          const hits = [];
          for (const tok of (canvas?.tokens?.placeables ?? [])) {
            if (!tok.actor) continue;
            let dM; try { dM = canvas.grid.measurePath([center, tok.center])?.distance ?? Infinity; } catch { dM = Infinity; }
            if (dM <= state.aoeRadius) hits.push({ actor: tok.actor, dist: Math.round(dM) });
          }

          // Per-target codes: Chunky Salsa GUI (confined) or open-air power − distance.
          let codes;
          if (state.aoeChunky && game.sr3e.openChunkySalsa && hits.length) {
            codes = (await game.sr3e.openChunkySalsa({
              power: basePower, level, actorIds: hits.map(h => h.actor.id), returnOnly: true,
            })) ?? [];
          } else {
            codes = hits.map(h => ({ actorId: h.actor.id, name: h.actor.name, power: Math.max(0, basePower - h.dist * (state.blastFalloff ?? 1)), level, dist: h.dist }))
                        .filter(t => t.power > 0);
          }

          const hitLines = codes.length
            ? codes.map(t => `<div style="font-size:11px;margin-top:2px"><strong>${t.name}</strong>: ${t.power}${t.level}${t.dist != null ? ` <span style="color:var(--sr-muted)">(${t.dist}m)</span>` : ''}</div>`).join('')
            : '<div style="font-size:11px;color:var(--sr-muted)">No one caught in the blast.</div>';
          const clearBtn = SR3EActor._clearBlastButton({ regionId: resultRegionId, markerId: resultMarkerId });
          stagingHtml = `<div class="sr-staging-result">💥 ${basePower}${level}${isStun ? ' Stun' : ''} grenade — ${successes} hit${successes !== 1 ? 's' : ''}<div style="margin-top:3px">${scatterDesc}</div>${hitLines}${clearBtn}</div>`;

          for (const t of codes) {
            const tActor = game.actors.get(t.actorId);
            if (!tActor) continue;
            // SR3 p.119: the thrower's successes stage the damage against each target's
            // Damage Resistance (Body + Combat Pool vs Power − IMPACT armour). No dodge.
            const soakCtx = JSON.stringify({
              attackerActorId: state.attackerActorId,
              targetActorId:   t.actorId,
              weaponItemId:    state.weaponItemId,
              isMelee:         false,
              armorType:       'impact',
              attackSuccesses: successes,
              dodgeSuccesses:  0,
              stagedPower:     t.power,
              stagedLevel:     t.level,
              isStun,
              rawDamage:       `${t.power}${t.level}`,
            }).replace(/'/g, '&#39;');
            postRollHtml += `<div class="sr-soak-action"><button class="sr-soak-btn" data-payload='${soakCtx}'>🛡 ${tActor.name}: Resist Damage (${t.power}${t.level})</button></div>`;
          }
        } else if (successes === 0) {
          stagingHtml = '<div class="sr-staging-result">0 hits — the attack misses</div>';
          if (state.glitch && ['explosive', 'exExplosive'].includes(state.ammoType)) {
            stagingHtml += '<div class="sr-staging-result sr-warn">💥 Explosive rounds and every die rolled a 1: the round misfires and explodes in the weapon (SR3 p.116). The GM resolves the damage.</div>';
          }
        } else {
          // SR3 p.109–110: damage is NOT staged yet. The target may now dodge (Combat Pool,
          // TN 4 + modifiers) and then resists (Body + Combat Pool). Net successes =
          // attacker − (dodge + resistance) stage the BASE damage; a tie = base damage.
          const base         = state.damageBase;
          const trackLabel   = base.isStun ? 'Stun' : 'Physical';
          const targetActor  = game.actors.get(state.targetActorId);
          const targetName   = targetActor?.name ?? 'Target';
          stagingHtml = `
            <div class="sr-staging-result">
              🎯 <strong>${successes}</strong> attack success${successes !== 1 ? 'es' : ''} — base damage <strong>${base.power}${base.level} ${trackLabel}</strong>
              <div style="font-size:11px;color:var(--sr-muted);margin-top:2px">The target may dodge, then resists. Net = ${successes} − (dodge + resistance successes); each 2 net stage the damage (a tie = base damage) (SR3 p.110).</div>
            </div>`;
          const defendCtx = JSON.stringify({
            attackerActorId: state.attackerActorId,
            targetActorId:   state.targetActorId,
            weaponItemId:    state.weaponItemId,
            ammoType:        state.ammoType ?? null,
            isMelee:         false,
            attackSuccesses: successes,
            fireRounds:      state.fireRounds ?? 0,
            stagedPower:     base.power,    // BASE power — used for the resistance TN
            stagedLevel:     base.level,    // BASE level — staged by net successes at the end
            isStun:          base.isStun,
            rawDamage:       state.rawDamage,
          }).replace(/'/g, '&#39;');
          postRollHtml = `
            <div class="sr-soak-action">
              <button class="sr-defend-btn" data-payload='${defendCtx}'>
                🛡 ${targetName}: Dodge / Resist
              </button>
            </div>`;
        }
      } else if (state.isWeaponRoll && !state.damageBase) {
        stagingHtml = '<div class="sr-staging-result sr-warn">⚠ No damage code set on this weapon</div>';

      } else if (state.isSpellRoll && state.spellContext) {
        const sc = state.spellContext;

        if (successes === 0) {
          stagingHtml = '<div class="sr-staging-result">0 successes — spell fails (targets resist automatically), no effect</div>';
        } else {
          // SR3 opposed test: caster's successes are carried to each target's resistance
          // roll (Willpower/Body vs Force). Net successes there stage the base damage — no
          // pre-staging here, no soak afterwards. Preview the staging from the cast hits.
          const previewStaged = SR3EItem.stageDamage(sc.damageBase, successes);
          const stagedStr     = `${previewStaged.power}${previewStaged.level}`;
          const stages        = Math.floor(successes / 2);
          const hitsTxt       = `${successes} hit${successes !== 1 ? 's' : ''}`;
          const stageLine     = stages > 0
            ? `${hitsTxt} stages up ×${stages}. <strong>${sc.rawDamage} → ${stagedStr}</strong>`
            : `${hitsTxt} — no stage up. <strong>${sc.rawDamage}</strong>`;
          stagingHtml = `
            <div class="sr-staging-result">
              🔮 ${sc.spellName ?? 'Spell'} (${sc.rawDamage}) cast — <strong>${successes} success${successes !== 1 ? 'es' : ''}</strong> vs TN ${tn}${sc.tnSource ? ` <span style="color:var(--sr-muted)">(${sc.tnSource})</span>` : ''}<br>
              ${stageLine}
            </div>`;

          // Elemental manipulations are RANGED ATTACKS (SR3 p.183/196): the target dodges
          // (single target only; area elementals hit like grenades) and resists with
          // Body + Combat Pool vs Power − ½ Impact armour. Net successes stage the damage.
          if (sc.elemental) {
            stagingHtml = `
              <div class="sr-staging-result">
                🔥 ${sc.spellName ?? 'Spell'} (${sc.rawDamage}): <strong>${successes}</strong> success${successes !== 1 ? 'es' : ''} on the ranged attack (TN ${tn}).
                <div style="font-size:11px;color:var(--sr-muted);margin-top:2px">Elemental manipulation (SR3 p.183, p.196): the target can dodge${sc.isAoE ? ' (not area spells)' : ''}, then resists with Body + Combat Pool against Power − ½ Impact armour. Net successes stage the damage. Secondary effects are up to the GM.</div>
              </div>`;
            for (const targetId of (sc.targetActorIds ?? [])) {
              const tA = game.actors.get(targetId);
              const ctx = JSON.stringify({
                attackerActorId: sc.attackerActorId, targetActorId: targetId, isMelee: false,
                attackSuccesses: successes, stagedPower: sc.damageBase.power, stagedLevel: sc.damageBase.level,
                isStun: false, rawDamage: sc.rawDamage, armorType: 'impact', halfImpact: true,
                noDodge: !!sc.isAoE,
              }).replace(/'/g, '&#39;');
              postRollHtml += `<div class="sr-soak-action"><button class="sr-defend-btn" data-payload='${ctx}'>🛡 ${tA?.name ?? 'Target'}: ${sc.isAoE ? 'Resist' : 'Dodge / Resist'}</button></div>`;
            }
          }
          // Counterspelling (Spell Defense) reduces the caster's successes first, if anyone has it.
          const spellDefenders = sc.elemental ? [] : game.actors.contents.filter(
            a => (a.system.spellDefensePool ?? 0) > 0 && a.id !== sc.attackerActorId
          );
          if (sc.elemental) {
            // handled above
          } else if (spellDefenders.length > 0) {
            state._pendingDefenseCard = { currentSuccesses: successes, sc, force: sc.force };
          } else {
            for (const targetId of (sc.targetActorIds ?? [])) {
              postRollHtml += SR3EActor._spellResistButton(sc, targetId, successes);
            }
          }
        }

        // AoE area marker — Clear button (the marker was drawn at cast time).
        if (sc.isAoE && (sc.aoeRegionId || sc.aoeMarkerId)) {
          stagingHtml += SR3EActor._clearBlastButton({ regionId: sc.aoeRegionId, markerId: sc.aoeMarkerId });
        }

        // Drain button always — caster pays drain regardless of hit/miss
        // (except an Innate Spell, which has no Drain unless sustained, SR3 p.264).
        const drainPayload = sc.noDrain ? null : JSON.stringify({
          actorId:          sc.attackerActorId,
          drainStr:         sc.drainStr,
          force:            sc.force,
          drainLevel:       sc.drainLevel ?? undefined,   // nominated Damage Level (combat spells)
          sorceryRating:    sc.sorceryRating,
          drainIsPhysical:  sc.drainIsPhysical,
          spellName:        sc.spellName,
          spellPoolForDrain: sc.spellPoolForDrain ?? 0,
          drainTNMod:       state.glitch ? 2 : 0,   // Rule of One → +2 drain TN (SR3 p.182)
        }).replace(/'/g, '&#39;');
        const casterName = game.actors.get(sc.attackerActorId)?.name ?? 'Caster';
        postRollHtml += drainPayload ? `
          <div class="sr-soak-action">
            <button class="sr-drain-btn" data-payload='${drainPayload}'>
              ⚡ ${casterName}: Resist Drain
            </button>
          </div>` : `<div class="sr-roll-meta">Innate Spell: no Drain unless ${casterName} sustains it, then Drain is (Essence)S (SR3 p.264).</div>`;

      } else if (state.isDispelRoll && state.dispelContext) {
        const dc = state.dispelContext;
        const dispellerName = game.actors.get(dc.actorId)?.name ?? 'Dispeller';
        const dispelled    = Math.min(successes, dc.originalSuccesses);
        const remaining    = dc.originalSuccesses - dispelled;
        stagingHtml = `
          <div class="sr-staging-result">
            ✦ ${dispellerName}: ${successes} dispel hit${successes !== 1 ? 's' : ''}
            — ${dispelled} of ${dc.originalSuccesses} successes dispelled,
            <strong>${remaining}</strong> remain${remaining !== 1 ? '' : 's'}
          </div>`;

        // Drain button — dispeller always resists drain
        const drainPayload = JSON.stringify({
          actorId:         dc.actorId,
          drainStr:        dc.drainCode,
          force:           dc.force,
          sorceryRating:   dc.sorceryRating,
          drainIsPhysical: dc.drainIsPhysical,
          spellName:       `Dispel [F${dc.force}]`,
          spellPoolForDrain: dc.spellPoolForDrain ?? 0,
        }).replace(/'/g, '&#39;');
        postRollHtml += `
          <div class="sr-soak-action">
            <button class="sr-drain-btn" data-payload='${drainPayload}'>
              ⚡ ${dispellerName}: Resist Drain
            </button>
          </div>`;

      } else if (state.isConjuringRoll && state.conjuringContext) {
        const cc       = state.conjuringContext;
        const conjurer = game.actors.get(cc.conjurerActorId);
        const conjName = conjurer?.name ?? 'Conjurer';

        if (successes === 0) {
          stagingHtml = '<div class="sr-staging-result">🌀 Conjuring failed — no spirit appears. (Drain still applies.)</div>';
        } else {
          // SR3: straight Conjuring Test — each success = one service the spirit owes (no spirit resist).
          stagingHtml = `
            <div class="sr-staging-result">
              🌀 <strong>${successes} success${successes !== 1 ? 'es' : ''}</strong> → ${cc.spiritLabel} [F${cc.force}] is bound for <strong>${successes} service${successes !== 1 ? 's' : ''}</strong>.
            </div>`;
          const confirmPayload = JSON.stringify({
            conjurerActorId: cc.conjurerActorId,
            spiritTypeKey:   cc.spiritTypeKey,
            force:           cc.force,
            services:        successes,
          }).replace(/'/g, '&#39;');
          postRollHtml += `
            <div class="sr-soak-action">
              <button class="sr-summon-confirm-btn" data-payload='${confirmPayload}'>
                🌀 Confirm Summoning (${successes} service${successes !== 1 ? 's' : ''})
              </button>
            </div>`;
        }

        // Drain — always, even on failure. Level from the Force-vs-Charisma table (computed at
        // cast); TN = Force; resisted with Charisma + any dice held back from the Conjuring Test.
        const drainPayload = JSON.stringify({
          actorId:          cc.conjurerActorId,
          drainTNOverride:  cc.force,
          drainLevel:       cc.drainLevel ?? 'M',
          drainIsPhysical:  cc.drainIsPhysical,
          resistAttr:       'charisma',
          resistName:       'Charisma',
          bonusDice:        cc.heldBack ?? 0,
          drainNote:        'GM: add totem modifiers / spirit foci dice as applicable.',
          spellName:        `Conjure ${cc.spiritLabel} [F${cc.force}]`,
        }).replace(/'/g, '&#39;');
        postRollHtml += `
          <div class="sr-soak-action">
            <button class="sr-drain-btn" data-payload='${drainPayload}'>
              ⚡ ${conjName}: Resist Drain
            </button>
          </div>`;

      } else if (state.isBanishingRoll && state.banishContext) {
        const bc           = state.banishContext;
        const banisher     = game.actors.get(bc.banisherActorId);
        const spirit       = game.actors.get(bc.spiritActorId);
        const banisherName = banisher?.name ?? 'Banisher';
        const spiritName   = spirit?.name   ?? bc.spiritLabel;

        // Auto-resolve spirit resistance: Force dice vs TN = banisher's effective Magic
        const spiritForce = bc.spiritForce;
        const miji        = game.sr3e?.SR3EMIJI;
        const spiritRes   = miji
          ? await miji._resolveRoll(spirit ?? banisher, spiritForce, bc.effectiveMagic, `${spiritName} resists banishing`)
          : { successes: 0, dice: [] };
        const spiritHits  = spiritRes.successes;

        const net = successes - spiritHits;

        let outcomeHtml = '';
        let newForce    = spiritForce;

        if (net > 0) {
          // Banisher wins — reduce spirit's Force
          newForce = Math.max(0, spiritForce - net);
          await spirit?.setFlag('sr3e', 'force', newForce);
          if (newForce === 0) {
            outcomeHtml = `<div class="sr-staging-result" style="color:var(--sr-green)">
              💀 <strong>${spiritName}</strong> is destroyed — Force reduced to 0.
              Remove it from the tracker when ready.
            </div>`;
          } else {
            outcomeHtml = `<div class="sr-staging-result" style="color:var(--sr-green)">
              🌀 <strong>${banisherName}</strong> wins by ${net} — ${spiritName}'s Force reduced to <strong>${newForce}</strong>.
            </div>
            <div style="font-size:11px;color:var(--sr-muted);margin-top:4px">
              ⚔ Both locked in magical combat until <strong>${banisherName}'s</strong> next Combat Phase.
            </div>`;
          }
        } else if (net < 0) {
          // Spirit wins — temporary Magic loss for banisher
          const magicLost = Math.abs(net);
          const prev      = banisher ? (banisher.getFlag('The2ndChumming3e', 'tempMagicLoss') ?? 0) : 0;
          await banisher?.setFlag('The2ndChumming3e', 'tempMagicLoss', prev + magicLost);
          outcomeHtml = `<div class="sr-staging-result" style="color:var(--sr-red)">
            🌀 <strong>${spiritName}</strong> wins by ${magicLost} — ${banisherName}'s effective Magic reduced by ${magicLost} for this combat (now ${Math.max(0, bc.effectiveMagic - magicLost)}).
            ${Math.max(0, bc.effectiveMagic - magicLost) === 0
              ? `<br><strong>⚠ Magic reached 0 — ${banisherName} takes Deadly Stun damage, passes out. Spirit goes free. Check for Magic Loss!</strong>`
              : ''}
          </div>
          <div style="font-size:11px;color:var(--sr-muted);margin-top:4px">
            ⚔ Both locked in magical combat until <strong>${spiritName}'s</strong> next Combat Phase.
          </div>`;
        } else {
          // Tie
          outcomeHtml = `<div class="sr-staging-result" style="color:var(--sr-muted)">
            🌀 Tie — no change. Contest may continue.
          </div>
          <div style="font-size:11px;color:var(--sr-muted);margin-top:4px">
            ⚔ Both locked in magical combat. Winner decides whether to continue.
          </div>`;
        }

        stagingHtml = `
          <div class="sr-staging-result" style="font-size:12px;color:var(--sr-muted);margin-bottom:4px">
            ${banisherName}: <strong>${successes}</strong> hit${successes !== 1 ? 's' : ''} &nbsp;|&nbsp;
            ${spiritName} resists (${spiritForce}d vs TN ${bc.effectiveMagic}): <strong>${spiritHits}</strong> hit${spiritHits !== 1 ? 's' : ''}
          </div>
          ${outcomeHtml}`;

      } else if (state.isWardCastRoll && state.wardCastContext) {
        // Magic Attribute Test vs TN = desired Force. Successes = weeks the ward lasts
        // (0 successes = it fails to form). Drain is always (Force)L Stun, win or lose.
        const wc = state.wardCastContext;

        if (successes === 0) {
          stagingHtml = '<div class="sr-staging-result sr-soak-blocked">🛡 Ward fails to form — no successes. (Drain still applies.)</div>';
        } else {
          const durationNote = wc.isPermanent
            ? 'Permanent (GM: deduct Force Karma to finalize)'
            : `${successes} week${successes !== 1 ? 's' : ''}`;
          stagingHtml = `
            <div class="sr-staging-result">
              🛡 <strong>${successes} success${successes !== 1 ? 'es' : ''}</strong> — ward (Force ${wc.force}) holds for <strong>${durationNote}</strong>.
            </div>`;
          const placePayload = JSON.stringify({ ...wc, weeks: successes }).replace(/'/g, '&#39;');
          postRollHtml += `
            <div class="sr-soak-action">
              <button class="sr3e-place-ward-btn" data-payload='${placePayload}'>🛡 Place Ward on Canvas</button>
            </div>`;
        }

        const wardDrainPayload = JSON.stringify({
          actorId:         wc.casterActorId,
          drainTNOverride: wc.force,
          drainLevel:      'L',
          drainIsPhysical: false,
          resistAttr:      'willpower',
          resistName:      'Willpower',
          drainStr:        '(Force)L',
          spellName:       'Ward',
        }).replace(/'/g, '&#39;');
        postRollHtml += `
          <div class="sr-soak-action">
            <button class="sr-drain-btn" data-payload='${wardDrainPayload}'>
              ⚡ Resist Ward Drain
            </button>
          </div>`;

      } else if (state.isWardAttackRoll && state.wardAttackContext) {
        // Step 1 (SR3 Core p.174): attacker's success test vs TN = ward's current Force.
        // Every 2 net successes stages the attacker's base damage code up.
        const wac    = state.wardAttackContext;
        const ward   = game.actors.get(wac.wardActorId);
        const staged = SR3EItem.stageDamage(wac.damageBase, successes);

        if (!ward) {
          stagingHtml = '<div class="sr-staging-result sr-soak-blocked">🛡 Ward not found — it may have been destroyed.</div>';
        } else if (successes === 0) {
          stagingHtml = '<div class="sr-staging-result sr-soak-blocked">🛡 Attack fails to connect with the ward.</div>';
        } else {
          stagingHtml = `
            <div class="sr-staging-result">
              ⚔ ${successes} success${successes !== 1 ? 'es' : ''} — staged to
              <strong>${staged.power}${staged.level}${staged.isStun ? ' Stun' : ''}</strong>.
            </div>`;
          const resistPayload = JSON.stringify({
            wardActorId:     wac.wardActorId,
            attackerActorId: wac.attackerActorId,
            stagedPower:     staged.power,
            stagedLevel:     staged.level,
          }).replace(/'/g, '&#39;');
          postRollHtml += `
            <div class="sr-soak-action">
              <button class="sr3e-ward-resist-btn" data-payload='${resistPayload}'>
                🛡 ${ward.name} Resists
              </button>
            </div>`;
        }

      } else if (state.isWardSoakRoll && state.wardSoakContext) {
        // Step 2/3 (SR3 Core p.174): ward rolls Force dice vs TN = attacker's Magic/Force.
        // Every 2 soak successes stages the damage down; staged-to-nothing = attacker bounced
        // back. Surviving Level converts to condition-monitor boxes (same L/M/S/D table used
        // everywhere else in this system) and reduces the ward's Force by that many boxes.
        const wsc     = state.wardSoakContext;
        const ward    = game.actors.get(wsc.wardActorId);
        const STAGES  = ['L', 'M', 'S', 'D'];
        let idx       = STAGES.indexOf(wsc.stagedLevel);
        let remaining = successes;
        while (remaining >= 2 && idx >= 0) { remaining -= 2; idx--; }

        if (idx < 0) {
          stagingHtml = '<div class="sr-staging-result sr-soak-blocked">🛡 Ward holds — attacker bounced back! (Must win another contest to try again.)</div>';
        } else {
          const finalLevel = STAGES[idx];
          const wardBoxes  = ({ L: 1, M: 3, S: 6, D: 10 })[finalLevel] ?? 1;
          const wardName   = ward?.name ?? 'Ward';
          stagingHtml = `
            <div class="sr-staging-result">
              🛡 ${successes} soak hit${successes !== 1 ? 's' : ''} — damage staged down to <strong>${wsc.stagedPower}${finalLevel}</strong>.
            </div>`;
          const assignPayload = JSON.stringify({ wardActorId: wsc.wardActorId, boxes: wardBoxes }).replace(/'/g, '&#39;');
          postRollHtml += `
            <div class="sr-soak-action">
              <button class="sr-assign-damage-btn" data-payload='${assignPayload}'>
                🩸 Assign ${SR3EActor._woundName(finalLevel)} Damage to ${wardName}
              </button>
            </div>`;
        }

      } else if (state.isSpellDefenseRoll && state.spellDefenseContext) {
        // Spell Defense wave resolved — reduce the carried success count
        const sdc         = state.spellDefenseContext;
        const newSuccesses = Math.max(0, sdc.currentSuccesses - successes);
        const defenderName = game.actors.get(sdc.defenderActorId)?.name ?? 'Defender';

        stagingHtml = `
          <div class="sr-staging-result">
            🛡 ${defenderName}: ${successes} defense hit${successes !== 1 ? 's' : ''}
            — caster successes ${sdc.currentSuccesses} → <strong>${newSuccesses}</strong>
          </div>`;

        if (newSuccesses === 0) {
          stagingHtml += `<div class="sr-staging-result sr-soak-blocked">✨ Spell completely defended!</div>`;
          // Only drain remains
          state._pendingDefenseCard = { currentSuccesses: 0, sc: sdc.spellContext, force: sdc.force };
        } else {
          state._pendingDefenseCard = { currentSuccesses: newSuccesses, sc: sdc.spellContext, force: sdc.force };
        }
      } else if (state.isRammingRoll && state.rammingContext) {
        stagingHtml = SR3EActor._buildRamDamageHtml(successes, state.rammingContext);
      } else if (state.isCrashRoll && state.crashContext) {
        if (successes === 0) {
          stagingHtml = SR3EActor._buildCrashDamageHtml(state.crashContext);
        } else {
          stagingHtml = `<div class="sr-staging-result" style="color:#4caf50;">✅ ${successes} success${successes !== 1 ? 'es' : ''} — vehicle remains under control.</div>`;
        }
      } else if (state.isProgramRoll && state.programContext) {
        const pc = state.programContext;

        // Overwatch check
        if (pc.hostActorId && (pc.securityThreshold ?? 0) > 0 && successes < pc.securityThreshold) {
          await SR3EActor._incrementOverwatch(pc.hostActorId, pc.actorId);
        }

        if (pc.isOffensive && pc.targetActorId) {
          // Auto-roll IC defense (program offensive roll vs IC)
          const targetIC = game.actors.get(pc.targetActorId);
          const icRating = targetIC?.system?.rating ?? 1;
          const icName   = targetIC?.name ?? 'IC';

          // The IC's dice follow the Rule of Six too: the player rolls any explosions.
          const icRes   = await SR3EActor.rollInteractive(targetIC ?? this, icRating, state.tn, `${icName} defends`);
          const icHits  = icRes.successes;
          const icFaces = icRes.dice.map(d => d.total);

          const netHits = Math.max(0, successes - icHits);
          stagingHtml = `
            <div class="sr-staging-result" style="color:var(--sr-muted)">
              💻 ${icName} defends: ${icRating}d6 vs TN ${state.tn} → [${icFaces.join(', ')}] = <strong>${icHits}</strong> hit${icHits !== 1 ? 's' : ''}
            </div>`;

          if (netHits <= 0) {
            stagingHtml += '<div class="sr-staging-result sr-soak-blocked">✅ IC blocks all hits — no effect!</div>';
          } else {
            const staged = SR3EItem.stageDamage(pc.damageBase, netHits);
            const trackLabel = staged.isStun ? 'Stun' : 'Physical';
            stagingHtml += `
              <div class="sr-staging-result">
                💻 Net ${netHits} hit${netHits !== 1 ? 's' : ''}: ${pc.damageCode} → <strong>${staged.power}${staged.level} ${trackLabel}</strong>
              </div>`;
            const resistCtx = JSON.stringify({
              icActorId:   pc.targetActorId,
              stagedPower: staged.power,
              stagedLevel: staged.level,
              isStun:      staged.isStun,
              rawDamage:   pc.damageCode,
            }).replace(/'/g, '&#39;');
            postRollHtml = `
              <div class="sr-soak-action">
                <button class="sr-matrix-ic-resist-btn" data-payload='${resistCtx}'>
                  💻 ${icName}: Resist Matrix Damage
                </button>
              </div>`;
          }
        } else {
          // Utility/defensive program — show successes, GM resolves effect
          stagingHtml = `
            <div class="sr-staging-result">
              💻 ${successes} success${successes !== 1 ? 'es' : ''} — apply program effect as appropriate
            </div>`;
        }

      } else if (state.isMatrixSoakRoll && state.matrixSoakContext) {
        // IC soaking damage — same staging logic as normal soak
        const msc     = state.matrixSoakContext;
        const STAGES  = ['L', 'M', 'S', 'D'];
        let idx       = STAGES.indexOf(msc.stagedLevel);
        let remaining = successes;
        const origIdx = idx;
        while (remaining >= 2 && idx >= 0) { remaining -= 2; idx--; }

        if (idx < 0) {
          stagingHtml = '<div class="sr-staging-result sr-soak-blocked">💻 Matrix damage fully resisted!</div>';
        } else {
          const finalLevel = STAGES[idx];
          const unchanged  = idx === origIdx;
          const resultLine = unchanged
            ? `${successes} resist hit${successes !== 1 ? 's' : ''} — damage unchanged: <strong>${msc.stagedPower}${finalLevel} Matrix</strong>`
            : `${successes} resist hit${successes !== 1 ? 's' : ''} — <strong>${msc.stagedPower}${msc.stagedLevel}</strong> staged down to <strong>${msc.stagedPower}${finalLevel} Matrix</strong>`;
          const icBoxes = ({ L: 1, M: 3, S: 6, D: 10 })[finalLevel] ?? 1;
          const icName  = game.actors.get(msc.icActorId)?.name ?? 'IC';
          const icAssignPayload = JSON.stringify({ icActorId: msc.icActorId, boxes: icBoxes }).replace(/'/g, '&#39;');
          stagingHtml = `
            <div class="sr-staging-result">💻 ${resultLine}</div>
            <div class="sr-soak-action">
              <button class="sr-assign-damage-btn" data-payload='${icAssignPayload}'>
                💉 Assign ${SR3EActor._woundName(finalLevel)} Matrix Wound to ${icName}
              </button>
            </div>`;
        }

      } else if (state.isDeckerMatrixSoakRoll && state.deckerMatrixSoakContext) {
        // Decker soaking matrix damage with MPCP
        const dsc    = state.deckerMatrixSoakContext;
        const STAGES = ['L', 'M', 'S', 'D'];
        let idx      = STAGES.indexOf(dsc.stagedLevel);
        let remaining = successes;
        const origIdx = idx;
        while (remaining >= 2 && idx >= 0) { remaining -= 2; idx--; }

        if (idx < 0) {
          stagingHtml = '<div class="sr-staging-result sr-soak-blocked">💻 Matrix damage fully resisted!</div>';
        } else {
          const finalLevel = STAGES[idx];
          const unchanged  = idx === origIdx;
          const resultLine = unchanged
            ? `${successes} resist hit${successes !== 1 ? 's' : ''} — damage unchanged: <strong>${dsc.stagedPower}${finalLevel} Matrix</strong>`
            : `${successes} resist hit${successes !== 1 ? 's' : ''} — <strong>${dsc.stagedPower}${dsc.stagedLevel}</strong> staged down to <strong>${dsc.stagedPower}${finalLevel} Matrix</strong>`;
          stagingHtml = `<div class="sr-staging-result">💻 ${resultLine}</div>`;
        }
      }

      const footerNoteHtml = (state.footerNote
        ? `<div class="sr-roll-note">${state.footerNote.replace('{successes}', successes)}</div>`
        : '') + SR3EActor._karmaLogHtml(state.karmaLog);

      resultHtml = `
        <div class="sr-roll-stats">
          <span class="sr-stat">🎲 Successes: ${successes}</span>
          ${state.physicalDice ? '' : `<span class="sr-stat">⚠️ 1s: ${ones}</span>`}
        </div>
        <div class="sr-roll-result">
          <strong>${successes}</strong> success${successes !== 1 ? 'es' : ''}
        </div>
        ${stagingHtml}
        ${glitchHtml}
        ${postRollHtml}
        ${footerNoteHtml}
      `;
    } else {
      resultHtml = `
        <div class="sr-roll-stats">
          <span class="sr-stat">🎲 Successes so far: ${successes}</span>
          <span class="sr-stat">💥 Exploding: ${explodingDice.length}</span>
        </div>
      `;
    }

    // Explosion button with full state payload.
    let explodeBtn = '';
    if (!allDone) {
      // Carry the WHOLE roll state forward (minus transient `_` keys) so no context
      // field is ever lost between waves (dodge/ammo/falling contexts used to be dropped).
      const carry = Object.fromEntries(Object.entries(state).filter(([k]) => !k.startsWith('_')));
      const payload = JSON.stringify({
        ...carry,
        actorId, label, tn, pool, wave: wave + 1, dice, ones, glitch,
        explodeIdx: explodingDice.map(d => d.index),
      }).replace(/'/g, '&#39;');
      explodeBtn = `
        <div class="sr-explode-action">
          <button class="sr-explode-btn" data-payload='${payload}'>
            💥 Roll explosions (${explodingDice.length} ${explodingDice.length === 1 ? 'die' : 'dice'})
          </button>
        </div>
      `;
    }

    // Karma Pool button (SR3 p.246) — once every die is resolved. Not on the per-side cards of
    // opposed tests (melee, astral, cybercombat, contested): those get it on the result card.
    let karmaBtn = '';
    if (allDone && !state.isMeleeAtk && !state.isMeleeDef && ['character', 'npc'].includes(this.type) && this.availableKarma > 0) {
      const carry = Object.fromEntries(Object.entries(state).filter(([k]) => !k.startsWith('_')));
      const payload = JSON.stringify(carry).replace(/'/g, '&#39;');
      karmaBtn = `
        <div class="sr-karma-action">
          <button class="sr-karma-btn" data-payload='${payload}'>🍀 Karma Pool (${this.availableKarma} left)</button>
        </div>`;
    }

    // Dodge result announcement — shown when dodge wave fully resolves
    let dodgeResultHtml = '';
    if (allDone && state.isDodgeRoll && state.dodgePayload) {
      const dp          = state.dodgePayload;
      const dodgerName  = game.actors.get(dp.targetActorId)?.name   ?? 'Defender';
      const attackerName = game.actors.get(dp.attackerActorId)?.name ?? 'Attacker';
      const A           = dp.attackSuccesses ?? 0;
      if (successes > A) {
        // SR3 p.109: a clean miss requires MORE dodge successes than the attacker's.
        dodgeResultHtml = `
          <div class="sr-dodge-result sr-dodge-success">
            ✅ Clean miss! ${successes} dodge success${successes !== 1 ? 'es' : ''} beat ${A} attack success${A !== 1 ? 'es' : ''}. No damage (SR3 p.109).
          </div>`;
      } else {
        // Not a clean miss — dodge successes count toward the target's side of the net (SR3 p.110).
        const ctx     = { ...dp, dodgeSuccesses: successes };
        const soakBtn = dp.isSpellSoak ? SR3EActor._spellSoakButtonHtml(ctx) : SR3EActor._soakButtonHtml(ctx);
        dodgeResultHtml = `
          <div class="sr-dodge-result sr-dodge-fail">
            ❌ Not a clean miss (${successes} vs ${A}). Your ${successes} dodge success${successes !== 1 ? 'es are' : ' is'} added to your Damage Resistance successes.
          </div>
          ${soakBtn}`;
      }
    }

    // Drain roll result — shown when drain resist wave fully resolves
    let drainResultHtml = '';
    if (allDone && state.isDrainRoll && state.drainPayload) {
      const dp     = state.drainPayload;
      const STAGES = ['L', 'M', 'S', 'D'];
      let idx      = STAGES.indexOf(dp.drainLevel);
      const origIdx = idx;
      let remaining = successes;
      while (remaining >= 2 && idx >= 0) { remaining -= 2; idx--; }
      const trackLabel = dp.drainIsPhysical ? 'Physical' : 'Stun';
      if (idx < 0) {
        drainResultHtml = '<div class="sr-soak-result sr-soak-blocked">⚡ Drain completely resisted!</div>';
      } else {
        const finalLevel = STAGES[idx];
        const unchanged  = idx === origIdx;
        const resultLine = unchanged
          ? `${successes} hit${successes !== 1 ? 's' : ''} — drain unchanged: <strong>${finalLevel} ${trackLabel}</strong>`
          : `${successes} hit${successes !== 1 ? 's' : ''} — <strong>${dp.drainLevel} ${trackLabel}</strong> staged down to <strong>${finalLevel} ${trackLabel}</strong>`;
        const drainBoxes   = ({ L: 1, M: 3, S: 6, D: 10 })[finalLevel] ?? 1;
        const drainTrack   = dp.drainIsPhysical ? 'physical' : 'stun';
        const drainActorName = game.actors.get(dp.actorId)?.name ?? 'Caster';
        const drainAssignPayload = JSON.stringify({ actorId: dp.actorId, track: drainTrack, boxes: drainBoxes }).replace(/'/g, '&#39;');
        drainResultHtml = `
          <div class="sr-soak-result">⚡ ${resultLine}</div>
          <div class="sr-soak-action">
            <button class="sr-assign-damage-btn" data-payload='${drainAssignPayload}'>
              ⚡ Assign ${SR3EActor._woundName(finalLevel)} ${trackLabel} Wound to ${drainActorName}
            </button>
          </div>
        `;
      }
    }

    // Soak result announcement — shown when soak wave fully resolves
    let soakResultHtml = '';
    if (allDone && state.isSoakRoll && state.soakPayload && state.soakPayload.attackSuccesses != null) {
      // Net mode (ranged / grenade): attacker − (dodge + resistance) stages BASE damage (SR3 p.110, p.119).
      const sp   = state.soakPayload;
      const A    = sp.attackSuccesses ?? 0;
      const D    = sp.dodgeSuccesses  ?? 0;
      const net  = A - D - successes;
      const base = { power: sp.stagedPower, level: sp.stagedLevel, isStun: sp.isStun };
      let res  = SR3EItem.netStage(base, net);
      let calc = `${A} attack − ${D ? `${D} dodge − ` : ''}${successes} resist = net ${net}`;
      if (sp.fullDefense) {
        // Full Defense (SR3 p.124): stage UP by (net − dodge), then every 2 resistance successes
        // stage DOWN one level, as two separate steps.
        const up  = SR3EItem.stageDamage(base, Math.max(0, A - D));
        const idx = ['L', 'M', 'S', 'D'].indexOf(up.level) - Math.floor(successes / 2);
        res  = idx < 0 ? null : { ...up, level: ['L', 'M', 'S', 'D'][idx] };
        calc = `Full Defense: ${A} net − ${D} dodge = ${Math.max(0, A - D)} to stage up (${up.power}${up.level}), then ${successes} resist`;
      }
      const tName = game.actors.get(sp.actorId)?.name ?? 'Target';
      const isVeh = game.actors.get(sp.actorId)?.type === 'vehicle';
      if (!res) {
        soakResultHtml = `<div class="sr-soak-result sr-soak-blocked">🛡 ${calc}: the damage is staged below Light. No damage!</div>`;
      } else {
        const trackLabel = res.isStun ? 'Stun' : 'Physical';
        const boxes      = ({ L: 1, M: 3, S: 6, D: 10 })[res.level] ?? 1;
        const track      = res.isStun ? 'stun' : 'physical';
        const assign     = isVeh
          ? JSON.stringify({ vehicleActorId: sp.actorId, boxes }).replace(/'/g, '&#39;')
          : JSON.stringify({ actorId: sp.actorId, track, boxes, knockdown: SR3EActor._knockdownCtx(sp, res) }).replace(/'/g, '&#39;');
        const crash = isVeh && (res.level === 'S' || res.level === 'D')
          ? `<div class="sr-roll-meta" style="color:var(--sr-amber);font-size:11px">⚠ Serious or worse damage from one attack: the driver must make a Crash Test (SR3 p.149).</div>` : '';
        soakResultHtml = `
          <div class="sr-soak-result">🛡 ${calc} → <strong>${res.power}${res.level} ${trackLabel}</strong>${net === 0 ? ' (tie = base damage)' : ''}</div>
          ${crash}
          <div class="sr-soak-action">
            <button class="sr-assign-damage-btn" data-payload='${assign}'>
              🩸 Assign ${SR3EActor._woundName(res.level)} ${isVeh ? 'vehicle damage' : `${trackLabel} Wound`} to ${tName}
            </button>
          </div>`;
      }
    } else if (allDone && state.isSoakRoll && state.soakPayload) {
      const sp      = state.soakPayload;
      const STAGES  = ['L', 'M', 'S', 'D'];
      let idx       = STAGES.indexOf(sp.stagedLevel);
      let power     = sp.stagedPower;
      let remaining = successes;
      const origIdx = idx;

      while (remaining >= 2 && idx >= 0) {
        remaining -= 2;
        idx--;
      }

      if (idx < 0) {
        soakResultHtml = '<div class="sr-soak-result sr-soak-blocked">🛡 Damage completely soaked!</div>';
      } else {
        const finalLevel = STAGES[idx];
        const trackLabel = sp.isStun ? 'Stun' : 'Physical';
        const unchanged  = idx === origIdx && power === sp.stagedPower;
        const resultLine = unchanged
          ? `${successes} soak hit${successes !== 1 ? 's' : ''} — damage unchanged: <strong>${power}${finalLevel} ${trackLabel}</strong>`
          : `${successes} soak hit${successes !== 1 ? 's' : ''} — <strong>${sp.stagedPower}${sp.stagedLevel}</strong> staged down to <strong>${power}${finalLevel} ${trackLabel}</strong>`;
        const soakBoxes      = ({ L: 1, M: 3, S: 6, D: 10 })[finalLevel] ?? 1;
        const soakTrack      = sp.isStun ? 'stun' : 'physical';
        const soakTargetName = game.actors.get(sp.actorId)?.name ?? 'Target';
        const soakAssignPayload = JSON.stringify({ actorId: sp.actorId, track: soakTrack, boxes: soakBoxes,
          knockdown: SR3EActor._knockdownCtx(sp, { power, level: finalLevel }) }).replace(/'/g, '&#39;');
        soakResultHtml = `
          <div class="sr-soak-result">🛡 ${resultLine}</div>
          <div class="sr-soak-action">
            <button class="sr-assign-damage-btn" data-payload='${soakAssignPayload}'>
              🩸 Assign ${SR3EActor._woundName(finalLevel)} ${trackLabel} Wound to ${soakTargetName}
            </button>
          </div>
        `;
      }
    }

    let vehicleSoakResultHtml = '';
    if (allDone && state.isVehicleSoakRoll && state.vehicleSoakContext) {
      vehicleSoakResultHtml = SR3EActor._buildVehicleSoakResultHtml(successes, state.vehicleSoakContext);
    }

    // Spell resistance result — net (caster − resister) successes stage the base damage.
    // No further soak: the resistance test IS the defence.
    // Knockdown Test result (SR3 p.124).
    if (allDone && state.isKnockdownRoll && state.knockdownContext) {
      const kc = state.knockdownContext;
      const who = game.actors.get(kc.actorId);
      let line;
      if (successes === 0) {
        line = `<strong style="color:var(--sr-red)">Knocked down</strong>: ${who?.name ?? 'Target'} falls prone.`;
        try { await who?.toggleStatusEffect('prone', { active: true }); } catch (e) { /* no permission */ }
      } else if (successes < kc.needed) {
        line = `<strong style="color:var(--sr-amber)">Staggered</strong>: ${who?.name ?? 'Target'} stays up but steps about 1 m away from the attack. If they can't step back, +2 TN until they move away.`;
      } else {
        line = `<strong style="color:var(--sr-green)">Stays standing.</strong>`;
      }
      soakResultHtml += `<div class="sr-soak-result">🤸 ${successes} of ${kc.needed} successes needed for a ${SR3EActor._woundName(kc.level)} wound → ${line} (SR3 p.124)</div>`;
    }

    let spellResistResultHtml = '';
    if (allDone && state.isSpellResist && state.spellResistContext) {
      const rc    = state.spellResistContext;
      const net   = Math.max(0, (rc.attackSuccesses ?? 0) - successes);
      const tName = game.actors.get(rc.targetActorId)?.name ?? 'Target';
      if (net <= 0) {
        spellResistResultHtml = `<div class="sr-soak-result sr-soak-blocked">✨ Spell resisted — ${successes} resistance hit${successes !== 1 ? 's' : ''} ≥ ${rc.attackSuccesses ?? 0} casting hit${(rc.attackSuccesses ?? 0) !== 1 ? 's' : ''}. No effect.</div>`;
      } else {
        const staged     = SR3EItem.stageDamage(rc.baseDamage, net);
        const trackLabel = staged.isStun ? 'Stun' : 'Physical';
        const boxes      = ({ L: 1, M: 3, S: 6, D: 10 })[staged.level] ?? 1;
        const track      = staged.isStun ? 'stun' : 'physical';
        const payload    = JSON.stringify({ actorId: rc.targetActorId, track, boxes }).replace(/'/g, '&#39;');
        spellResistResultHtml = `
          <div class="sr-soak-result">🔮 net <strong>${net}</strong> success${net !== 1 ? 'es' : ''} → <strong>${staged.power}${staged.level} ${trackLabel}</strong></div>
          <div class="sr-soak-action">
            <button class="sr-assign-damage-btn" data-payload='${payload}'>
              🩸 Assign ${SR3EActor._woundName(staged.level)} ${trackLabel} Wound to ${tName}
            </button>
          </div>`;
      }
    }

    const waveMeta = wave === 0
      ? `${pool} dice vs TN ${tn}`
      : `Wave ${wave} — ${explodingDice.length} dice exploding`;

    // Opposed tests: a side's FINAL card records its dice so the result can be worked out.
    const opposedFlag = (allDone && state.opposed)
      ? { The2ndChumming3e: { opposed: { id: state.opposed.id, side: state.opposed.side, dice } } }
      : undefined;
    if (state.opposed && !allDone) {
      resultHtml += `<div class="sr-roll-note">⏳ Roll the explosions; the result appears when both sides are finished.</div>`;
    }

    const waveMsg = await ChatMessage.create({
      ...(opposedFlag ? { flags: opposedFlag } : {}),
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header">${label}</div>
          <div class="sr-roll-meta">${waveMeta}</div>
          <div class="sr-roll-dice">${diceHtml}</div>
          ${resultHtml}
          ${dodgeResultHtml}
          ${soakResultHtml}
          ${spellResistResultHtml}
          ${vehicleSoakResultHtml}
          ${drainResultHtml}
          ${explodeBtn}
          ${karmaBtn}
        </div>
      `,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });

    if (allDone && state.opposed) await SR3EActor._maybeResolveOpposed(state.opposed, dice, waveMsg);

    // Post the Spell Defense phase card after the wave card so messages are in order
    if (state._pendingDefenseCard) {
      await SR3EActor.postSpellDefenseCard(state._pendingDefenseCard);
    }

    // Post assensing result after all explosions resolve
    if (allDone && state.isAssensingRoll) {
      const actorName = game.actors.get(state.actorId)?.name ?? 'Unknown';
      await SR3EActor._postAssensingResult(successes, state.tn, actorName, { actorId: state.actorId });
    }

    // Post updated assensing result after Aura Reading complementary roll resolves
    if (allDone && state.isAuraReadingRoll && state.auraReadingContext) {
      const arc      = state.auraReadingContext;
      const bonus    = Math.floor(successes / 2);
      const newTotal = arc.originalSuccesses + bonus;
      await SR3EActor._postAssensingResult(newTotal, state.tn, arc.actorName ?? game.actors.get(arc.actorId)?.name ?? 'Unknown', {
        actorId:       arc.actorId,
        auraBonus:     bonus,
        auraSuccesses: successes,
      });
    }

    // Demolitions barrier damage — apply successes to Power and post result
    if (allDone && state.barrierContext) {
      const { basePower, currentBR, material } = state.barrierContext;
      const effectivePower = basePower + successes;
      const effect = SR3EActor.computeBarrierEffect(effectivePower, currentBR, 'demolitions');
      await SR3EActor._postBarrierDamageCard(effect, material, currentBR, effectivePower, successes);
    }

    // Escape Artist — post success (with time) or failure (with retry time)
    if (allDone && state.escapeContext) {
      const { restraintName, baseTime, actorId } = state.escapeContext;
      const actor = game.actors.get(actorId);
      if (actor) {
        if (successes > 0) {
          const time = Math.ceil(baseTime / successes);
          await ChatMessage.create({
            content: `
              <div class="sr-roll-card">
                <div class="sr-roll-header" style="color:var(--sr-green)">🔓 ${actor.name} — Escaped (${restraintName})</div>
                <div class="sr-roll-result">${successes} success${successes !== 1 ? 'es' : ''} — escaped in <strong>${time} minute${time !== 1 ? 's' : ''}</strong>.</div>
              </div>`,
            style: CONST.CHAT_MESSAGE_STYLES.OTHER,
          });
        } else {
          await ChatMessage.create({
            content: `
              <div class="sr-roll-card">
                <div class="sr-roll-header" style="color:var(--sr-red)">🔒 ${actor.name} — Escape Failed (${restraintName})</div>
                <div class="sr-roll-result">Cannot try again for <strong>${baseTime} minute${baseTime !== 1 ? 's' : ''}</strong>.</div>
              </div>`,
            style: CONST.CHAT_MESSAGE_STYLES.OTHER,
          });
        }
      }
    }

    // Falling damage — subtract Athletics successes from power, then post soak card
    if (allDone && state.fallingContext) {
      const { netPower, level, actorId } = state.fallingContext;
      const finalPower = Math.max(0, netPower - successes);
      const actor = game.actors.get(actorId);
      if (actor) {
        if (finalPower <= 0) {
          await ChatMessage.create({
            content: `
              <div class="sr-roll-card">
                <div class="sr-roll-header">🪂 Falling — ${actor.name}</div>
                <div class="sr-roll-result" style="color:var(--sr-green)">Athletics negates all damage — ${successes} success${successes !== 1 ? 'es' : ''} reduces Power to 0.</div>
              </div>`,
            style: CONST.CHAT_MESSAGE_STYLES.OTHER,
          });
        } else {
          await actor._postSoakCard({
            stagedPower: finalPower, stagedLevel: level, isStun: false, isMelee: true,
            rawDamage: `${finalPower}${level}`, attackerActorId: null, targetActorId: actorId,
          });
        }
      }
    }

    // Hacking action threshold check — increment Overwatch if below Security Threshold
    if (allDone && state.isHackingActionRoll && state.hackingActionContext) {
      const hac = state.hackingActionContext;
      if (successes < hac.securityThreshold) {
        if (hac.overwatchOnFail && hac.hostActorId) {
          await SR3EActor._incrementOverwatch(hac.hostActorId, hac.attackerActorId);
        } else {
          await ChatMessage.create({
            content: `
              <div class="sr-roll-card">
                <div class="sr-roll-header" style="color:var(--sr-amber)">⚠ Threshold Missed — ${hac.actionName}</div>
                <div class="sr-roll-result">${successes} hit${successes !== 1 ? 's' : ''} — need ${hac.securityThreshold}. Action failed.</div>
              </div>`,
            style: CONST.CHAT_MESSAGE_STYLES.OTHER,
          });
        }
      } else {
        await ChatMessage.create({
          content: `
            <div class="sr-roll-card">
              <div class="sr-roll-header" style="color:var(--sr-green)">✅ Threshold Met — ${hac.actionName}</div>
              <div class="sr-roll-result">${successes} hit${successes !== 1 ? 's' : ''} vs threshold ${hac.securityThreshold} — proceed with action.</div>
            </div>`,
          style: CONST.CHAT_MESSAGE_STYLES.OTHER,
        });
        if (hac.grantsAccess && hac.nodeId) {
          await SR3EActor._addMatrixMark(hac.attackerActorId, hac.nodeId, hac.hostActorId);
        }
      }
    }
  }

  // ── Barrier damage ─────────────────────────────────────────────────────────

  static computeBarrierEffect(power, currentBR, attackType = 'blast') {
    const effectiveBR = attackType === 'blast' ? currentBR * 2 : currentBR;
    const halfEffBR   = effectiveBR / 2;
    if (power < halfEffBR) {
      return { result: 'no_effect', effectiveBR, brReduction: 0, holes: 0, remainingPower: null };
    }
    if (power <= effectiveBR) {
      return { result: 'damage', effectiveBR, brReduction: 1, holes: 0, remainingPower: null };
    }
    const halfCurrentBR = currentBR / 2;
    const excess        = power - effectiveBR;
    const increments    = halfCurrentBR > 0 ? Math.floor(excess / halfCurrentBR) : 1;
    const remainPower   = attackType === 'blast' ? power - currentBR : null;
    return { result: 'breach', effectiveBR, brReduction: increments, holes: increments * 0.5, remainingPower: remainPower };
  }

  static async _postBarrierDamageCard(effect, material, currentBR, power, demSuccesses = 0) {
    const { result, effectiveBR, brReduction, holes, remainingPower } = effect;
    const newBR = Math.max(0, currentBR - brReduction);

    let headerBg, headerColor, resultHtml;
    if (result === 'no_effect') {
      headerBg = '#1a1a2a'; headerColor = '#8888cc';
      resultHtml = `<div style="font-size:13px;color:var(--sr-muted);">Barrier holds — no structural damage. Minor cosmetic damage only.</div>`;
    } else if (result === 'damage') {
      headerBg = '#2a1a0a'; headerColor = '#c8a040';
      resultHtml = `<div style="font-size:13px;">Barrier damaged — reduce BR by 1 <span style="color:var(--sr-muted)">(${currentBR} → ${newBR})</span>.</div>`;
    } else {
      headerBg = '#5a1010'; headerColor = '#ff8060';
      if (newBR <= 0) {
        resultHtml = `
          <div style="font-size:13px;"><strong>Barrier destroyed.</strong></div>
          ${remainingPower > 0 ? `<div style="font-size:12px;margin-top:4px;color:var(--sr-amber);">Blast continues through — remaining Power <strong>${Math.round(remainingPower)}</strong>.</div>` : ''}`;
      } else {
        const holeStr = holes === 0.5 ? '0.5m hole' : `${holes}m of holes`;
        resultHtml = `
          <div style="font-size:13px;"><strong>${holeStr} opened.</strong> BR reduced by ${brReduction} <span style="color:var(--sr-muted)">(${currentBR} → ${newBR})</span>.</div>
          ${remainingPower > 0 ? `<div style="font-size:12px;margin-top:4px;color:var(--sr-amber);">Blast continues through — remaining Power <strong>${Math.round(remainingPower)}</strong>.</div>` : ''}`;
      }
    }

    const modNote = effectiveBR !== currentBR
      ? `<span style="color:var(--sr-muted)"> (${currentBR} × 2 for blast)</span>` : '';
    const demNote = demSuccesses > 0
      ? `<div style="font-size:11px;color:var(--sr-muted);">Demolitions: ${demSuccesses} success${demSuccesses !== 1 ? 'es' : ''} added → Power ${power}</div>` : '';

    await ChatMessage.create({
      speaker: { alias: 'GM' },
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header" style="background:${headerBg};color:${headerColor};">🧱 Barrier Damage — ${material}</div>
          <div class="sr-roll-body" style="padding:8px">
            <div style="font-size:11px;color:var(--sr-muted);margin-bottom:6px;">
              Current BR <strong>${currentBR}</strong> · effective BR <strong>${effectiveBR}</strong>${modNote} · Power <strong>${power}</strong>
              ${demNote}
            </div>
            ${resultHtml}
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    });
  }

  /**
   * Handle a click on "Roll explosions".
   * Registered as a static handler in sr3e.js via a delegated click listener
   * on the chat log. Deserialises state from the button payload and fires the
   * next wave.
   *
   * @param {string} payloadJson
   */
  static async handleExplosionClick(payloadJson) {
    const state = JSON.parse(payloadJson);
    const actor = game.actors.get(state.actorId);
    if (!actor) return;

    const newDice = actor._rollWave(
      state.explodeIdx.length,
      state.tn,
      /* isFirstWave */ false,
      state.dice,
      state.explodeIdx,
    );

    await actor._postWaveCard({
      ...state,
      dice: newDice,
      wave: state.wave,
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Ramming damage resolution                                           */
  /* ------------------------------------------------------------------ */

  static _buildRamDamageHtml(successes, ctx) {
    // Speeds are in metres per Combat Turn (m/turn × 1.2 = km/h). SR3 p.143 / p.147:
    //   Power = speed difference ÷ 10, rounded up. Level from the Impact Damage Levels Table.
    //   The RAMMER reduces the Power (not the level) by its Body × Ramming Test successes.
    //   Power is a TN, so it never drops below 2. The target takes the full code.
    const speedDiff = Math.abs((ctx.attackerSpeed ?? 0) - (ctx.defenderSpeed ?? 0));
    const power     = Math.max(1, Math.ceil(speedDiff / 10));
    const baseLevel = speedDiff >= 201 ? 'D' : speedDiff >= 61 ? 'S' : speedDiff >= 21 ? 'M' : 'L';
    const atkVeh    = game.actors.get(ctx.attackerVehicleActorId);
    const atkBody   = atkVeh?.system?.attributes?.body?.base ?? 0;
    const reduction = atkBody * successes;
    const atkPower  = Math.max(2, power - reduction);

    const _ctx = (soakPool, pwr, level, isAtk) => JSON.stringify({
      vehicleActorId:    isAtk ? ctx.attackerVehicleActorId : ctx.defenderVehicleActorId,
      vehicleName:       isAtk ? ctx.attackerVehicleName    : ctx.defenderVehicleName,
      driverActorId:     isAtk ? ctx.attackerDriverActorId  : ctx.defenderDriverActorId,
      soakPool,
      power:             pwr,
      level,
      isRam:             true,
      passengerActorIds: isAtk ? (ctx.attackerPassengerActorIds ?? []) : (ctx.defenderPassengerActorIds ?? []),
    }).replace(/'/g, '&#39;');

    let html = `
      <div class="sr-staging-result">
        💥 Speed difference: ${Math.round(speedDiff)} m/turn (${Math.round(speedDiff * 1.2)} km/h) → collision damage <strong>${power}${baseLevel}</strong> (SR3 p.143)
      </div>
      <div class="sr-staging-result">
        Rammer: ${successes} success${successes !== 1 ? 'es' : ''} × Body ${atkBody} = Power −${reduction} → <strong>${atkPower}${baseLevel}</strong>${power - reduction < 2 ? ' (TN minimum 2)' : ''}
      </div>
      <div class="sr-staging-result" style="font-size:11px;color:var(--sr-muted)">
        Resist with vehicle Body + Control Pool (up to the rigger's Vehicle Skill); armour doesn't reduce the Power. Every 2 successes stage the level down by one (SR3 p.147).
      </div>
      <div class="sr-soak-action">
        <button class="sr-ram-vehicle-soak-btn" data-payload='${_ctx(ctx.attackerSoakPool ?? 4, atkPower, baseLevel, true)}'>
          🚗 ${ctx.attackerVehicleName}: Resist Damage (${atkPower}${baseLevel}, TN ${atkPower})
        </button>
      </div>`;

    if (ctx.defenderVehicleActorId) {
      html += `
      <div class="sr-soak-action">
        <button class="sr-ram-vehicle-soak-btn" data-payload='${_ctx(ctx.defenderSoakPool ?? 4, power, baseLevel, false)}'>
          🚗 ${ctx.defenderVehicleName}: Resist Damage (${power}${baseLevel}, TN ${power})
        </button>
      </div>`;
    } else {
      html += `<div class="sr-staging-result" style="font-size:11px">Target isn't a vehicle: the GM resolves its ${power}${baseLevel} damage.</div>`;
    }
    return html;
  }

  static _buildCrashDamageHtml(ctx) {
    // speedKmct stored in km/ct; standard SR3 impact table
    const speedKmct = ctx.speedKmct ?? 0;
    const power     = Math.max(1, Math.ceil(speedKmct / 10));
    const level     = speedKmct >= 201 ? 'D' : speedKmct >= 61 ? 'S' : speedKmct >= 21 ? 'M' : 'L';
    const soakCtx   = JSON.stringify({
      vehicleActorId:    ctx.vehicleActorId,
      vehicleName:       ctx.vehicleName,
      driverActorId:     ctx.driverActorId,
      soakPool:          ctx.vehicleBody ?? 4,
      power,
      level,
      passengerActorIds: ctx.passengerActorIds ?? [],
      useStaged:         true,
    }).replace(/'/g, '&#39;');

    return `
      <div class="sr-staging-result" style="color:#c94040;">
        💥 CRASH! ${ctx.vehicleName} has crashed — speed reduced to 0.
      </div>
      <div class="sr-staging-result">
        Impact at ${Math.round(speedKmct * 1.2)} km/h (${speedKmct.toFixed(1)} km/ct) → Damage: <strong>${power}${level} Physical</strong>
      </div>
      <div class="sr-soak-action">
        <button class="sr-ram-vehicle-soak-btn" data-payload='${soakCtx}'>
          🚗 ${ctx.vehicleName}: Soak Impact (${power}${level}, ${ctx.vehicleBody ?? 4} Body, TN ${power})
        </button>
      </div>`;
  }

  static _buildVehicleSoakResultHtml(successes, ctx) {
    const STAGES  = ['L', 'M', 'S', 'D'];
    let idx       = STAGES.indexOf(ctx.level);
    const origIdx = idx;
    let remaining = successes;
    while (remaining >= 2 && idx >= 0) { remaining -= 2; idx--; }

    let html = '';
    if (idx < 0) {
      html += `<div class="sr-soak-result sr-soak-blocked">🛡 ${ctx.vehicleName}: Damage completely soaked!</div>`;
    } else {
      const finalLevel = STAGES[idx];
      const unchanged  = idx === origIdx;
      const resultLine = unchanged
        ? `${successes} soak hit${successes !== 1 ? 's' : ''} — damage unchanged: <strong>${ctx.power}${finalLevel} Physical</strong>`
        : `${successes} soak hit${successes !== 1 ? 's' : ''} — <strong>${ctx.power}${ctx.level}</strong> staged down to <strong>${ctx.power}${finalLevel} Physical</strong>`;
      const vehBoxes = ({ L: 1, M: 3, S: 6, D: 10 })[finalLevel] ?? 1;
      const vehAssignPayload = JSON.stringify({ vehicleActorId: ctx.vehicleActorId, boxes: vehBoxes }).replace(/'/g, '&#39;');
      html += `
        <div class="sr-soak-result">🛡 ${ctx.vehicleName}: ${resultLine}</div>
        <div class="sr-soak-action">
          <button class="sr-assign-damage-btn" data-payload='${vehAssignPayload}'>
            🩸 Assign ${SR3EActor._woundName(finalLevel)} Wound to ${ctx.vehicleName}
          </button>
        </div>`;
    }

    // SR3 p.147: occupants resist ONLY if the vehicle took damage, against the Power the
    // vehicle faced at the Damage Level the vehicle actually took (after its resistance).
    const resistLevel = idx >= 0 ? STAGES[idx] : null;
    const resistLabel = resistLevel ? `${ctx.power}${resistLevel}` : 'No damage';
    if (idx >= 0 && ctx.isRam) {
      html += `<div class="sr-staging-result" style="color:var(--sr-amber)">⚠ ${ctx.vehicleName} took damage from the ram: its driver must make a Crash Test (SR3 p.147).</div>`;
    }
    if (idx < 0) {
      html += `<div class="sr-staging-result" style="font-size:11px">The vehicle took no damage, so its driver and passengers take none (SR3 p.147).</div>`;
    }

    // Driver resists damage as a passenger would
    const driverActor = game.actors.get(ctx.driverActorId);
    if (driverActor && resistLevel) {
      const body = driverActor.system?.attributes?.body?.value ?? driverActor.system?.attributes?.body?.base ?? 3;
      const dCtx = JSON.stringify({ passengerActorId: driverActor.id, passengerName: driverActor.name, power: ctx.power, level: resistLevel, body }).replace(/'/g, '&#39;');
      html += `
        <div class="sr-soak-action">
          <button class="sr-ram-passenger-resist-btn" data-payload='${dCtx}'>
            🧑 ${driverActor.name} (Driver): Resist Damage (${resistLabel}, ${body} Body, TN ${ctx.power})
          </button>
        </div>`;
    }

    for (const pid of (ctx.passengerActorIds ?? [])) {
      const pActor = game.actors.get(pid);
      if (!pActor || !resistLevel) continue;
      const body = pActor.system?.attributes?.body?.value ?? pActor.system?.attributes?.body?.base ?? 3;
      const pCtx = JSON.stringify({ passengerActorId: pid, passengerName: pActor.name, power: ctx.power, level: resistLevel, body }).replace(/'/g, '&#39;');
      html += `
        <div class="sr-soak-action">
          <button class="sr-ram-passenger-resist-btn" data-payload='${pCtx}'>
            🧑 ${pActor.name}: Resist Passenger Damage (${resistLabel}, ${body} Body, TN ${ctx.power})
          </button>
        </div>`;
    }

    return html;
  }

  static async handleRamVehicleSoak(btn, physicalDice = false) {
    const ctx       = JSON.parse(btn.dataset.payload);
    btn.disabled    = true;
    btn.textContent = '⏳ Posting…';
    const driverActor = game.actors.get(ctx.driverActorId);
    const rollActor   = driverActor ?? game.actors.get(ctx.vehicleActorId);
    if (!rollActor) { ui.notifications.warn('No driver/vehicle actor found for soak.'); return; }
    const pool = ctx.soakPool ?? 4;
    const tn   = Math.max(2, ctx.power ?? 4);
    // Damage Resistance Tests take no wound modifiers (SR3 p.126).
    await rollActor.rollPool(pool, tn, `🛡 ${ctx.vehicleName}: Vehicle Damage Resistance`, {
      isVehicleSoakRoll:  true,
      vehicleSoakContext: ctx,
      skipWoundMod:       true,
      skipSustainMod:     true,   // not on Damage Resistance (SR3 p.178)
      physicalDice,
    });
  }

  /**
   * Occupant Damage Resistance after a collision (SR3 p.147): Body dice (no Combat Pool,
   * plus any Control Pool the rigger used in the Crash Test) vs TN = Power − Impact armour.
   * A seat belt or other restraint stages the level down one more.
   */
  static async handleRamPassengerResist(btn, physicalDice = false) {
    const ctx    = JSON.parse(btn.dataset.payload);
    const pActor = game.actors.get(ctx.passengerActorId);
    if (!pActor) { ui.notifications.warn('Passenger actor not found.'); return false; }
    const body    = ctx.body ?? pActor.system?.attributes?.body?.value ?? pActor.system?.attributes?.body?.base ?? 3;
    const armorId = pActor.system?.equippedArmor;
    const impact  = (armorId ? pActor.items.get(armorId)?.system?.impact : 0) ?? 0;

    let opts = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${pActor.name}: Collision Damage` },
      content: `
        <p style="font-size:12px">Damage the vehicle took: <strong>${ctx.power}${ctx.level}</strong>. Only Impact armour applies. Passengers can't use Combat Pool (SR3 p.147).</p>
        <div style="display:grid;grid-template-columns:1fr 70px;gap:6px;align-items:center;font-size:12px">
          <label>Body dice</label><input type="number" id="rp-body" value="${body}" min="0"/>
          <label>Control Pool dice the rigger used in the Crash Test</label><input type="number" id="rp-cp" value="0" min="0"/>
          <label>Impact armour (reduces Power)</label><input type="number" id="rp-imp" value="${impact}" min="0"/>
          <label>Wearing a seat belt or restraint (−1 level)</label><input type="checkbox" id="rp-belt"/>
        </div>`,
      buttons: [
        { label: 'Roll', action: 'roll', default: true, callback: (_e, _b, d) => {
          const el = d.element;
          opts = {
            dice:   Math.max(0, parseInt(el.querySelector('#rp-body').value) || 0) + Math.max(0, parseInt(el.querySelector('#rp-cp').value) || 0),
            impact: Math.max(0, parseInt(el.querySelector('#rp-imp').value) || 0),
            belt:   el.querySelector('#rp-belt').checked,
          };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!opts) return false;
    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const STAGES = ['L', 'M', 'S', 'D'];
    const lvlIdx = STAGES.indexOf(ctx.level) - (opts.belt ? 1 : 0);
    if (lvlIdx < 0) {
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: pActor }),
        content: `<div class="sr3e-roll"><div class="sr-roll-header">🧑 ${pActor.name}</div><div class="sr-soak-result sr-soak-blocked">The seat belt stages ${ctx.power}${ctx.level} below Light: no damage (SR3 p.147).</div></div>`,
      });
      return true;
    }
    const power = Math.max(2, (ctx.power ?? 4) - opts.impact);
    await pActor.rollPool(Math.max(1, opts.dice), power, `🧑 ${pActor.name}: Resist Collision Damage (${power}${STAGES[lvlIdx]})`, {
      isSoakRoll:   true,
      soakPayload:  { stagedPower: power, stagedLevel: STAGES[lvlIdx], isStun: false },
      skipWoundMod: true,
      skipSustainMod: true,     // not on Damage Resistance (SR3 p.178)
      physicalDice,
    });
    return true;
  }

  /* ── Karma Pool after the roll (SR3 p.246) ──────────────────────────── */

  /** "🍀 Karma: …" note lines for a card. */
  static _karmaLogHtml(log) {
    if (!log?.length) return '';
    return `<div class="sr-roll-note" style="color:var(--sr-green)">🍀 Karma Pool: ${log.join(' · ')} (SR3 p.246)</div>`;
  }

  /** One freshly rolled die (a Karma re-roll). `explode` resolves the Rule of Six silently. */
  _freshKarmaDie(tn, index, explode = false) {
    const d = explode ? this._rollResolved(1, tn)[0] : this._rollWave(1, tn, true)[0];
    return { ...d, index };
  }

  /**
   * The Karma choice dialog. info = { successes, failures, glitch, rerolls, alreadyOops }.
   * Returns { mode: 'reroll' | 'oops' | 'buy', n } or null.
   */
  static async _promptKarmaChoice(actor, info) {
    const avail      = actor.availableKarma;
    const rerollCost = (info.rerolls ?? 0) + 1;      // 1, then 2 more, then 3 more…
    const warn = t => `<div style="font-size:11px;color:var(--sr-amber);margin:2px 0 0 22px">⚠ ${t}</div>`;
    const row  = (val, checked, html, extra = '') => `
      <label style="display:flex;gap:6px;align-items:flex-start;margin:6px 0;cursor:pointer">
        <input type="radio" name="sr-karma-mode" value="${val}" ${checked ? 'checked' : ''} style="margin-top:3px"/>
        <span>${html}</span>
      </label>${extra}`;
    const showOops = info.glitch && !info.alreadyOops;
    let result = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${actor.name} — Karma Pool` },
      content: `
        <div style="padding:6px 0">
          <p style="margin:0 0 6px"><strong>${avail}</strong> Karma Pool available · ${info.successes} success${info.successes !== 1 ? 'es' : ''}, ${info.failures} failed ${info.failures === 1 ? 'die' : 'dice'}.</p>
          ${row('reroll', !showOops, `<strong>Re-roll the ${info.failures} failed ${info.failures === 1 ? 'die' : 'dice'}</strong> for ${rerollCost} Karma${info.rerolls ? ` (re-roll no. ${info.rerolls + 1} on this test)` : ''}. Successes are kept.`,
               (info.failures === 0 ? warn('No failed dice to re-roll.') : '') +
               (info.glitch ? warn("Every die rolled a 1: SR3 p.246 doesn't allow re-rolling an \"oops\". Use the option below instead.") : '') +
               (rerollCost > avail ? warn(`Costs ${rerollCost}; only ${avail} left.`) : ''))}
          ${showOops ? row('oops', true, `<strong>Avoid the disaster</strong> for 1 Karma: the Rule of One becomes a simple failure.`) : ''}
          ${row('buy', false, `<strong>Buy successes</strong>: burn <input type="number" id="sr-karma-buy" value="1" min="1" max="${Math.max(1, avail)}" style="width:44px"/> Karma, 1 per success. Burned Karma is gone for good and never refreshes.`,
               info.successes === 0 ? warn('You need at least 1 success of your own to buy more.') : '')}
          <p style="font-size:11px;color:var(--sr-muted);margin:8px 0 0">A new card replaces this one. Anything this card already did (Overwatch, status icons, blast markers) isn't undone.</p>
        </div>`,
      buttons: [
        {
          label: 'Spend Karma', action: 'ok', default: true,
          callback: (_e, _b, dialog) => {
            const el   = dialog.element;
            const mode = el.querySelector('input[name="sr-karma-mode"]:checked')?.value ?? 'reroll';
            const n    = Math.max(1, parseInt(el.querySelector('#sr-karma-buy')?.value) || 1);
            result = { mode, n, rerollCost };
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    return result;
  }

  /**
   * Apply a Karma choice to a set of dice. Returns { dice, extraSuccesses, physicalAdded, log }
   * or null if nothing was spent. `physical` = the roll used real dice (successes typed in).
   */
  async _applyKarmaToDice(choice, { dice, tn, label, successes, failures, glitch, physical, explode }) {
    const SR3EItem = game.sr3e.SR3EItem;
    if (choice.mode === 'reroll') {
      if (failures <= 0) { ui.notifications.info('No failed dice to re-roll.'); return null; }
      if (glitch) SR3EItem.ruleWarn(`${this.name} re-rolls an "oops" (every die a 1). SR3 p.246 doesn't allow that; the GM decides.`);
      let physicalAdded = 0;
      let newDice = dice;
      if (physical) {
        const k = await SR3EActor._promptPhysicalSuccesses(failures, tn, `${label} — Karma re-roll of ${failures} ${failures === 1 ? 'die' : 'dice'}`);
        if (k === null) return null;
        physicalAdded = k;
      } else {
        newDice = dice.map(d => d.success ? d : this._freshKarmaDie(tn, d.index, explode));
      }
      await this.spendKarma(choice.rerollCost, 're-roll failures');
      return { dice: newDice, extraSuccesses: 0, physicalAdded, log: `re-rolled ${failures} failed ${failures === 1 ? 'die' : 'dice'} (${choice.rerollCost} Karma)`, rerolled: true };
    }
    if (choice.mode === 'oops') {
      await this.spendKarma(1, 'avoid the Rule of One');
      return { dice, extraSuccesses: 0, physicalAdded: 0, log: 'Rule of One averted, a simple failure instead (1 Karma)', oops: true };
    }
    if (choice.mode === 'buy') {
      if (successes === 0) SR3EItem.ruleWarn(`${this.name} buys successes without scoring one; SR3 p.246 requires at least 1. The GM decides.`);
      await this.burnKarma(choice.n, 'buy successes');
      return { dice, extraSuccesses: choice.n, physicalAdded: 0, log: `bought ${choice.n} success${choice.n !== 1 ? 'es' : ''} (${choice.n} Karma burned)` };
    }
    return null;
  }

  static async _markSuperseded(message) {
    if (!message) return;
    try { await message.setFlag('The2ndChumming3e', 'superseded', true); } catch { /* not the author / GM */ }
  }

  /** 🍀 button on a single-roll card: spend Karma, then re-post the card with the new result. */
  static async handleKarmaClick(payloadJson, message) {
    const state = JSON.parse(payloadJson);
    const actor = game.actors.get(state.actorId);
    if (!actor) return false;
    if (!actor.isOwner) { ui.notifications.warn(`Only ${actor.name}'s owner or the GM can spend their Karma Pool.`); return false; }

    const physical  = !!state.physicalDice;
    const own       = physical ? (state.physicalSuccesses ?? 0) : state.dice.filter(d => d.success).length;
    const successes = own + (state.karmaSuccesses ?? 0);
    const failures  = physical ? Math.max(0, state.pool - (state.physicalSuccesses ?? 0)) : state.dice.filter(d => !d.success).length;
    const choice = await SR3EActor._promptKarmaChoice(actor, {
      successes, failures, glitch: !!state.glitch, rerolls: state.karmaRerolls ?? 0, alreadyOops: !!state.karmaOops,
    });
    if (!choice) return false;
    const res = await actor._applyKarmaToDice(choice, {
      dice: state.dice, tn: state.tn, label: state.label, successes, failures,
      glitch: !!state.glitch, physical, explode: false,
    });
    if (!res) return false;

    await SR3EActor._markSuperseded(message);
    await actor._postWaveCard({
      ...state,
      wave:              0,
      dice:              res.dice,
      physicalSuccesses: physical ? (state.physicalSuccesses ?? 0) + res.physicalAdded : state.physicalSuccesses,
      karmaSuccesses:    (state.karmaSuccesses ?? 0) + res.extraSuccesses,
      karmaRerolls:      (state.karmaRerolls ?? 0) + (res.rerolled ? 1 : 0),
      karmaOops:         state.karmaOops || !!res.oops,
      glitch:            res.oops ? false : state.glitch,
      karmaLog:          [...(state.karmaLog ?? []), res.log],
    });
    return true;
  }

  /**
   * Opposed tests: once BOTH sides' final cards exist, post the result. Each final side card
   * stores its dice in flags.The2ndChumming3e.opposed. If the other side is still rolling
   * explosions, do nothing: its final card will find this one. When both cards exist, only the
   * client that created the later one posts, so the result never appears twice.
   * op.otherDice (Karma re-roll of one side) = the other side's dice are already known.
   */
  static async _maybeResolveOpposed(op, myDice, myMsg) {
    const spec = SR3EActor._OPPOSED[op.kind];
    if (!spec) return;
    let otherDice = op.otherDice ?? null;
    if (!otherDice) {
      const msgs  = game.messages.contents;
      const other = msgs.find(m => {
        const f = m.getFlag?.('The2ndChumming3e', 'opposed');
        return f && f.id === op.id && f.side !== op.side;
      });
      if (!other) return;
      const myIdx = myMsg ? msgs.findIndex(m => m.id === myMsg.id) : -1;
      if (myIdx !== -1 && myIdx < msgs.indexOf(other)) return;   // the later card's client posts
      otherDice = other.getFlag('The2ndChumming3e', 'opposed').dice;
    }
    const atkDice = op.side === 'atk' ? myDice : otherDice;
    const defDice = op.side === 'def' ? myDice : otherDice;
    await SR3EActor[spec.post](op.ctx, atkDice, defDice);
  }

  /* Opposed tests: the Karma buttons live on the result card, one per side. */
  static _OPPOSED = {
    melee:     { post: '_postMeleeResult',     atk: ['attackerActorId', 'atkTN'], def: ['defenderActorId', 'defTN'] },
    astral:    { post: '_postAstralResult',    atk: ['attackerActorId', 'atkTN'], def: ['defenderActorId', 'defTN'] },
    cyber:     { post: '_postCCResult',        atk: ['attackerActorId', 'atkTN'], def: ['defenderActorId', 'defTN'] },
    contested: { post: '_postContestedResult', atk: ['atkActorId',      'atkTN'], def: ['oppActorId',      'oppTN'] },
  };

  static _opposedKarmaHtml(kind, ctx, atkDice, defDice) {
    const spec = SR3EActor._OPPOSED[kind];
    if (!spec) return '';
    const btns = ['atk', 'def'].map(side => {
      const a = game.actors.get(ctx[spec[side][0]]);
      if (!a || !['character', 'npc'].includes(a.type) || a.availableKarma <= 0) return '';
      const payload = JSON.stringify({ kind, side, ctx, atkDice, defDice }).replace(/'/g, '&#39;');
      return `<button class="sr-opposed-karma-btn" data-payload='${payload}'>🍀 ${a.name}: Karma Pool (${a.availableKarma} left)</button>`;
    }).filter(Boolean);
    return SR3EActor._karmaLogHtml(ctx.karmaLog)
      + (btns.length ? `<div class="sr-karma-action" style="display:flex;gap:4px;flex-wrap:wrap">${btns.join('')}</div>` : '');
  }

  static async handleOpposedKarmaClick(payloadJson, message) {
    const p    = JSON.parse(payloadJson);
    const spec = SR3EActor._OPPOSED[p.kind];
    if (!spec) return false;
    const [idKey, tnKey] = spec[p.side];
    const actor = game.actors.get(p.ctx[idKey]);
    if (!actor) return false;
    if (!actor.isOwner) { ui.notifications.warn(`Only ${actor.name}'s owner or the GM can spend their Karma Pool.`); return false; }

    const dice      = p.side === 'atk' ? p.atkDice : p.defDice;
    const tn        = p.ctx[tnKey] ?? 4;
    const physical  = dice.some(d => d.physical);
    const rolled    = dice.filter(d => !d.karma);
    const glitch    = !physical && rolled.length > 0 && rolled.every(d => d.isOne);
    const successes = dice.filter(d => d.success).length;
    const failures  = dice.filter(d => !d.success).length;
    const rerolls   = p.ctx.karmaRerolls?.[p.side] ?? 0;
    const oopsKey   = `karmaOops_${p.side}`;

    const choice = await SR3EActor._promptKarmaChoice(actor, { successes, failures, glitch, rerolls, alreadyOops: !!p.ctx[oopsKey] });
    if (!choice) return false;
    const res = await actor._applyKarmaToDice(choice, {
      dice, tn, label: actor.name, successes, failures, glitch, physical, explode: false,
    });
    if (!res) return false;

    let newDice = res.dice;
    if (res.physicalAdded > 0) {
      // Real dice: mark that many failed dice as successes.
      let left = res.physicalAdded;
      newDice = newDice.map(d => (!d.success && left-- > 0) ? { ...d, success: true, total: tn, faces: [tn] } : d);
    }
    for (let i = 0; i < res.extraSuccesses; i++) {
      newDice = [...newDice, { index: newDice.length, total: tn, faces: [], isOne: false, needsExplosion: false, done: true, success: true, karma: true }];
    }
    const ctx = {
      ...p.ctx,
      karmaRerolls: { ...(p.ctx.karmaRerolls ?? {}), [p.side]: rerolls + (res.rerolled ? 1 : 0) },
      [oopsKey]:    p.ctx[oopsKey] || !!res.oops,
      karmaLog:     [...(p.ctx.karmaLog ?? []), `${actor.name} ${res.log}`],
    };
    await SR3EActor._markSuperseded(message);
    // Re-rolled 6s below the TN: post the side's card with a 💥 button; the result follows once
    // the explosions are rolled (the other side's dice are already final).
    if (newDice.some(d => d.needsExplosion)) {
      await actor._postWaveCard({
        actorId: actor.id, label: `🍀 ${actor.name} — Karma re-roll`,
        tn, pool: newDice.length, wave: 0, dice: newDice, ones: 0, glitch: false,
        isWeaponRoll: false, isMeleeAtk: p.side === 'atk', isMeleeDef: p.side === 'def',
        opposed: { kind: p.kind, id: foundry.utils.randomID(), side: p.side, ctx,
                   otherDice: p.side === 'atk' ? p.defDice : p.atkDice },
      });
      return true;
    }
    const atkDice = p.side === 'atk' ? newDice : p.atkDice;
    const defDice = p.side === 'def' ? newDice : p.defDice;
    await SR3EActor[spec.post](ctx, atkDice, defDice);
    return true;
  }


  // ---------------------------------------------------------------------------
  // MELEE
  // ---------------------------------------------------------------------------

  /**
   * Post the boxing card — shows both combatants side by side.
   * GM can edit TN and pool before clicking Roll.
   */
  static async postMeleeCard(ctx) {
    const atk = game.actors.get(ctx.attackerActorId);
    const def = game.actors.get(ctx.defenderActorId);
    if (!atk || !def) return;

    ctx.atkSkillDice = ctx.atkInfo?.skillDice ?? ctx.atkPool ?? 1;
    ctx.defSkillDice = ctx.defInfo?.skillDice ?? ctx.defPool ?? 1;

    const payload = JSON.stringify(ctx).replace(/'/g, '&#39;');

    const _corner = (name, info, weaponName, rawDamage, damageBase, reach, tn, poolClass, tnClass, damageClass, skillDiceClass, karmaClass = '', karmaAvail = 0) => {
      const specLine  = info?.specName
        ? `<div class="sr-melee-spec">${info.skillRating} (${info.skillRating + info.specBonus}) – ${info.specName}</div>`
        : '';
      const availPool = info?.availPool ?? 0;
      const skillDice = info?.skillDice ?? 1;
      const tnCalc    = [
        '4',
        info?.reachMod ? ` −${-info.reachMod} reach` : '',
        info?.woundTN ? ` +${info.woundTN} wounds` : '',
        (info?.isDefault && info?.defaultTnMod) ? ` +${info.defaultTnMod} defaulting` : '',
      ].join('');
      const displayDamage = damageBase && /STR/i.test(rawDamage)
        ? `${damageBase.power}${damageBase.level}${damageBase.isStun ? ' Stun' : ''}`
        : (rawDamage || '');

      return `
        <div class="sr-melee-corner">
          <div class="sr-melee-name">${name}</div>
          <div class="sr-melee-skill">
            ${info?.isDefault
              ? `<span style="color:var(--sr-amber)">${info.skillName}</span>`
              : `${info?.skillName ?? 'Unknown skill'}${info?.specName ? '' : ` (${info?.skillRating ?? '?'})`}`}
          </div>
          ${specLine}
          <div class="sr-melee-weapon">${weaponName}
            ${reach > 0 ? `<span class="sr-melee-reach"> Reach ${reach}</span>` : ''}
          </div>
          <div class="sr-melee-field-row">
            <span>Damage:</span>
            <div><input type="text" class="${damageClass}" value="${displayDamage}" style="width:55px"/></div>
          </div>
          <div class="sr-melee-field-row">
            <span>Skill:</span>
            <div style="display:flex;align-items:center;gap:4px">
              <input type="number" class="${skillDiceClass}" value="${skillDice}" min="1" max="30" style="width:40px"/>
            </div>
          </div>
          <div class="sr-melee-field-row">
            <span>Pool:</span>
            <div style="display:flex;align-items:center;gap:4px">
              <input type="number" class="${poolClass}" value="0" min="0" max="${availPool}" style="width:40px"/>
              <span>/ ${availPool}</span>
            </div>
          </div>
          ${karmaAvail > 0 ? `
          <div class="sr-melee-field-row" title="Extra Karma Pool dice: 1 Karma for the first, 2 more for the second… max = skill dice (SR3 p.246)">
            <span>🍀 Karma:</span>
            <div style="display:flex;align-items:center;gap:4px">
              <input type="number" class="${karmaClass}" value="0" min="0" max="${skillDice}" style="width:40px"/>
              <span style="font-size:10px">dice (${karmaAvail} left)</span>
            </div>
          </div>` : ''}
          <div class="sr-melee-field-row">
            <span>TN:</span>
            <div style="display:flex;align-items:center;gap:4px">
              <input type="number" class="${tnClass}" value="${tn}" min="2" max="30" style="width:40px"/>
              <span style="font-size:10px">(${tnCalc})</span>
            </div>
          </div>
        </div>`;
    };

    await ChatMessage.create({
      speaker: { alias: 'Melee Combat' },
      content: `
        <div class="sr-roll-card sr-melee-card">
          <div class="sr-roll-header">⚔ MELEE — ${atk.name} vs ${def.name}</div>
          ${ctx.calledShot && ctx.calledShot !== 'none' ? `
            <div style="font-size:11px;color:var(--sr-amber);margin:-2px 0 6px;text-align:center">
              🎯 ${atk.name} called shot${ctx.calledShot === 'stage'
                ? ' — stage damage up (+4 TN)'
                : `${ctx.calledShotTarget ? `: ${ctx.calledShotTarget}` : ''} (+4 TN)`}
            </div>` : ''}
          ${ctx.reachNote ? `<div style="font-size:11px;color:var(--sr-muted);margin:-2px 0 6px;text-align:center">📏 ${ctx.reachNote}</div>` : ''}
          <div style="font-size:11px;color:var(--sr-muted);margin:-2px 0 6px;text-align:center">Combat Pool on the attack: max = skill rating (SR3 p.43). Ties go to the attacker (SR3 p.123).</div>
          <div class="sr-melee-boxing">
            ${_corner(atk.name, ctx.atkInfo, ctx.atkWeaponName, ctx.atkRawDamage, ctx.atkDamageBase,
                      ctx.atkReach ?? 0, ctx.atkTN, 'sr-melee-atk-pool', 'sr-melee-atk-tn', 'sr-melee-atk-damage', 'sr-melee-atk-skill-dice',
                      'sr-melee-atk-karma', atk.availableKarma ?? 0)}
            <div class="sr-melee-vs">VS</div>
            ${_corner(def.name, ctx.defInfo, ctx.defWeaponName, ctx.defRawDamage, ctx.defDamageBase,
                      ctx.defReach ?? 0, ctx.defTN, 'sr-melee-def-pool', 'sr-melee-def-tn', 'sr-melee-def-damage', 'sr-melee-def-skill-dice',
                      'sr-melee-def-karma', def.availableKarma ?? 0)}
          </div>
          <label style="display:flex;gap:6px;align-items:center;justify-content:center;font-size:11px;margin:4px 0;cursor:pointer">
            <input type="checkbox" class="sr-melee-def-fulldef" ${def.system?.fullDefense ? 'checked' : ''}/>
            🛡 ${def.name}: Full Defense (no Combat Pool on the skill test, can't deal damage, may dodge if hit; SR3 p.123)
          </label>
          <div class="sr-soak-action">
            <button class="sr-melee-roll-btn" data-payload='${payload}'>
              ⚔ Roll!
            </button>
          </div>
        </div>
      `,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

    /**
   * Handle the Roll! button click on a melee card.
   * Reads live pool/TN values, rolls both sides, posts results, then compares.
   */
  static async handleMeleeRoll(btn, physicalDice = false) {
    const ctx  = JSON.parse(btn.dataset.payload);
    const card = btn.closest('.sr-melee-card');

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    // Pool = skill dice + combat pool dice added by player
    const atkCombatPool = parseInt(card.querySelector('.sr-melee-atk-pool')?.value) || 0;
    const fullDefense   = !!card.querySelector('.sr-melee-def-fulldef')?.checked;
    let   defCombatPool = parseInt(card.querySelector('.sr-melee-def-pool')?.value) || 0;
    // Full Defense: the defender's Combat Skill Test takes no Combat Pool dice (SR3 p.123);
    // the pool is saved for the Dodge Test and Damage Resistance afterwards.
    if (fullDefense && defCombatPool > 0) {
      game.sr3e.SR3EItem.ruleWarn(`Full Defense: no Combat Pool on the skill test (SR3 p.123). The ${defCombatPool} dice stay in the pool for the dodge.`);
      defCombatPool = 0;
    }
    const atkSkillDice  = parseInt(card.querySelector('.sr-melee-atk-skill-dice')?.value) || ctx.atkSkillDice || 1;
    const defSkillDice  = parseInt(card.querySelector('.sr-melee-def-skill-dice')?.value) || ctx.defSkillDice || 1;
    // Extra Karma Pool dice (SR3 p.246): max = the skill dice; 1 + 2 + … Karma.
    const atkKarma = Math.max(0, parseInt(card.querySelector('.sr-melee-atk-karma')?.value) || 0);
    const defKarma = Math.max(0, parseInt(card.querySelector('.sr-melee-def-karma')?.value) || 0);
    const karmaLog = [];
    for (const [id, n, cap] of [[ctx.attackerActorId, atkKarma, atkSkillDice], [ctx.defenderActorId, defKarma, defSkillDice]]) {
      const a = game.actors.get(id);
      if (!n || !a) continue;
      if (n > cap) game.sr3e.SR3EItem.ruleWarn(`${a.name} buys ${n} Karma dice; the maximum is ${cap}, the skill dice (SR3 p.246).`);
      const cost = SR3EActor.karmaTriangle(n);
      await a.spendKarma(cost, `${n} extra dice`);
      karmaLog.push(`${a.name} bought ${n} extra ${n === 1 ? 'die' : 'dice'} (${cost} Karma)`);
    }
    const atkPool = Math.max(1, atkSkillDice + atkCombatPool + atkKarma);
    const defPool = Math.max(1, defSkillDice + defCombatPool + defKarma);
    const atkTN   = Math.max(2, parseInt(card.querySelector('.sr-melee-atk-tn')?.value) || 4);
    const defTN   = Math.max(2, parseInt(card.querySelector('.sr-melee-def-tn')?.value) || 4);

    // Read edited damage codes
    const atkRawDamage = card.querySelector('.sr-melee-atk-damage')?.value.trim() || ctx.atkRawDamage;
    const defRawDamage = card.querySelector('.sr-melee-def-damage')?.value.trim() || ctx.defRawDamage;
    const atkDamageBase = game.sr3e.SR3EItem.parseDamageCode(atkRawDamage, game.actors.get(ctx.attackerActorId)) ?? ctx.atkDamageBase;
    const defDamageBase = game.sr3e.SR3EItem.parseDamageCode(defRawDamage, game.actors.get(ctx.defenderActorId)) ?? ctx.defDamageBase;

    // Spend combat pool
    const atkActor = game.actors.get(ctx.attackerActorId);
    const defActor = game.actors.get(ctx.defenderActorId);
    const _capWarn = (who, n, info) => {
      const cap = info?.poolCap;
      if (cap != null && n > cap) game.sr3e.SR3EItem.ruleWarn(`${who} adds ${n} Combat Pool dice; the rules maximum is ${cap} (skill rating, SR3 p.43; ½ the default skill when defaulting, p.85).`);
    };
    const _sp = game.sr3e.SR3ESurprise;
    if (_sp?.isSurprisedBy(ctx.attackerActorId, ctx.defenderActorId)) {
      game.sr3e.SR3EItem.ruleWarn(`${atkActor?.name ?? 'Attacker'} was surprised by ${defActor?.name ?? 'the defender'} and can't act against them this action (SR3 p.109).`);
    }
    if (defCombatPool > 0 && _sp?.isSurprisedBy(ctx.defenderActorId, ctx.attackerActorId)) {
      game.sr3e.SR3EItem.ruleWarn(`${defActor?.name ?? 'Defender'} was surprised by ${atkActor?.name ?? 'the attacker'} and can't use Combat Pool to defend against them (SR3 p.109).`);
    }
    _capWarn(atkActor?.name ?? 'Attacker', atkCombatPool, ctx.atkInfo);
    _capWarn(defActor?.name ?? 'Defender', defCombatPool, ctx.defInfo);
    if (atkCombatPool > 0 && atkActor) await atkActor.spendCombatPool(atkCombatPool);
    if (defCombatPool > 0 && defActor) await defActor.spendCombatPool(defCombatPool);

    const atk = game.actors.get(ctx.attackerActorId);
    const def = game.actors.get(ctx.defenderActorId);
    if (!atk || !def) return;

    let atkDice, defDice;
    if ((physicalDice = SR3EActor.physicalMode(physicalDice))) {
      const atkSuccesses = await SR3EActor._promptPhysicalSuccesses(atkPool, atkTN, `⚔ ${atk.name} attacks`);
      if (atkSuccesses === null) { btn.disabled = false; btn.textContent = 'Roll!'; return; }
      const defSuccesses = await SR3EActor._promptPhysicalSuccesses(defPool, defTN, `⚔ ${def.name} defends`);
      if (defSuccesses === null) { btn.disabled = false; btn.textContent = 'Roll!'; return; }
      atkDice = SR3EActor._buildPhysicalDice(atkPool, atkSuccesses);
      defDice = SR3EActor._buildPhysicalDice(defPool, defSuccesses);
    } else {
      // Each side rolls its own 💥 explosions; the result posts once both are finished.
      atkDice = atk._rollWave(atkPool, atkTN, true);
      defDice = def._rollWave(defPool, defTN, true);
    }

    const atkOnes   = atkDice.filter(d => d.isOne).length;
    const defOnes   = defDice.filter(d => d.isOne).length;
    const atkGlitch = (atkPool > 0 && atkOnes === atkPool);
    const defGlitch = (defPool > 0 && defOnes === defPool);

    // Post both wave cards with melee context (use edited damage codes)
    const meleeCtx = {
      ...ctx,
      atkPool, atkTN, defPool, defTN,
      atkRawDamage, atkDamageBase,
      defRawDamage, defDamageBase,
      isMeleeOpposed: true,
      fullDefense,
      karmaLog,
    };
    const meleeOpp = { kind: 'melee', id: foundry.utils.randomID(), ctx: meleeCtx };

    await atk._postWaveCard({
      actorId:          ctx.attackerActorId,
      label:            `⚔ ${atk.name} attacks`,
      tn:               atkTN,
      pool:             atkPool,
      wave:             0,
      dice:             atkDice,
      ones:             atkOnes,
      glitch:           atkGlitch,
      physicalDice,
      physicalSuccesses: physicalDice ? atkDice.filter(d => d.success).length : undefined,
      isWeaponRoll:     false,
      isMeleeAtk:       true,
      meleeCtx,
      opposed:          { ...meleeOpp, side: 'atk' },
    });

    await def._postWaveCard({
      actorId:          ctx.defenderActorId,
      label:            `⚔ ${def.name} defends`,
      tn:               defTN,
      pool:             defPool,
      wave:             0,
      dice:             defDice,
      ones:             defOnes,
      glitch:           defGlitch,
      physicalDice,
      physicalSuccesses: physicalDice ? defDice.filter(d => d.success).length : undefined,
      isWeaponRoll:     false,
      isMeleeDef:       true,
      meleeCtx,
      opposed:          { ...meleeOpp, side: 'def' },
    });
    // The comparison card is posted by _maybeResolveOpposed once both sides are finished.
  }

  /**
   * Post the melee result — announces winner, staged damage, and resist button.
   */
  static async _postMeleeResult(ctx, atkDice, defDice) {
    const atkSuccesses = atkDice.filter(d => d.success).length;
    const defSuccesses = defDice.filter(d => d.success).length;
    const net          = Math.abs(atkSuccesses - defSuccesses);

    const atk = game.actors.get(ctx.attackerActorId);
    const def = game.actors.get(ctx.defenderActorId);

    let resultHtml;

    if (atkSuccesses === 0 && defSuccesses === 0) {
      // Nobody scored a success — no one is hit.
      resultHtml = `
        <div class="sr-melee-result sr-melee-tie">
          🤝 0 vs 0 — neither side lands a blow.
        </div>`;
    } else if (ctx.fullDefense) {
      // Full Defense (SR3 pp.123–124): the defender never deals damage. More defender successes =
      // blocked. Otherwise the attacker's net successes carry into a Dodge Test (Combat Pool only,
      // TN 4 + melee modifiers); dodge successes come off the net, the rest stage the damage up,
      // then Damage Resistance stages it down (2 successes per level).
      if (defSuccesses > atkSuccesses) {
        resultHtml = `<div class="sr-melee-result sr-melee-tie">🛡 ${def?.name ?? 'Defender'} blocks the attack on Full Defense (${atkSuccesses} vs ${defSuccesses}). No damage either way (SR3 p.123).</div>`;
      } else if (!ctx.atkDamageBase) {
        resultHtml = `<div class="sr-melee-result sr-melee-win">⚔ ${atk?.name ?? 'Attacker'} gets through (${atkSuccesses} vs ${defSuccesses}), but the attack has no damage code.</div>`;
      } else {
        const netA   = atkSuccesses - defSuccesses;
        const STAGES = ['L', 'M', 'S', 'D'];
        let lvl = STAGES.indexOf(ctx.atkDamageBase.level);
        if (ctx.calledShot === 'stage') lvl = Math.min(3, lvl + 1);
        const defPayload = JSON.stringify({
          attackerActorId: ctx.attackerActorId,
          strikerActorId:  ctx.attackerActorId,
          targetActorId:   ctx.defenderActorId,
          isMelee:         true,
          fullDefense:     true,
          attackSuccesses: netA,
          stagedPower:     ctx.atkDamageBase.power,
          stagedLevel:     STAGES[lvl],
          isStun:          ctx.atkDamageBase.isStun,
          armorType:       'impact',
          rawDamage:       ctx.atkRawDamage,
        }).replace(/'/g, '&#39;');
        resultHtml = `
          <div class="sr-melee-result sr-melee-win">⚔ ${atk?.name ?? 'Attacker'} gets past the Full Defense: ${atkSuccesses} vs ${defSuccesses}, net <strong>${netA}</strong>${netA === 0 ? ' (tie goes to the attacker)' : ''}.</div>
          <div class="sr-staging-result">Base damage <strong>${ctx.atkDamageBase.power}${STAGES[lvl]}</strong>${ctx.calledShot === 'stage' ? ' (incl. 🎯 called shot)' : ''}. ${def?.name ?? 'Defender'} may now dodge with Combat Pool dice (TN 4 + melee modifiers). A clean miss needs more dodge successes than ${netA} (SR3 p.124).</div>
          <div class="sr-soak-action"><button class="sr-defend-btn" data-payload='${defPayload}'>🛡 ${def?.name ?? 'Defender'}: Dodge / Resist</button></div>`;
      }
    } else {
      // Ties go to the attacker (SR3 p.122–123): net 0 = the weapon's base damage.
      const winnerIsAtk  = atkSuccesses >= defSuccesses;
      const winner       = winnerIsAtk ? atk : def;
      const loser        = winnerIsAtk ? def : atk;
      const winnerName   = winner?.name ?? 'Winner';
      const loserName    = loser?.name  ?? 'Loser';

      // Winner's weapon damage code
      const winnerWeaponId = winnerIsAtk ? ctx.atkWeaponId : ctx.defWeaponId;
      const winnerRawDmg   = winnerIsAtk ? ctx.atkRawDamage : ctx.defRawDamage;
      const winnerDmgBase  = winnerIsAtk ? ctx.atkDamageBase : ctx.defDamageBase;

      let stagingHtml = '';
      let soakBtn     = '';

      if (winnerDmgBase) {
        // Stage damage — need SR3EItem, use inline fallback if import failed
        const STAGES = ['L','M','S','D'];
        let idx   = STAGES.indexOf(winnerDmgBase.level);
        let power = winnerDmgBase.power;
        let rem   = net;
        const origIdx = idx;
        while (rem >= 2 && idx < STAGES.length - 1) { rem -= 2; idx++; }
        if (idx === STAGES.length - 1 && rem >= 2) { power += Math.floor(rem / 2); }

        // Called shot (attacker only): stage damage up one further level (cap Deadly).
        const calledStage = winnerIsAtk && ctx.calledShot === 'stage';
        if (calledStage) idx = Math.min(STAGES.length - 1, idx + 1);
        const calledSub   = winnerIsAtk && ctx.calledShot === 'subtarget';

        const finalLevel = STAGES[idx];
        const trackLabel = winnerDmgBase.isStun ? 'Stun' : 'Physical';
        const unchanged  = idx === origIdx && power === winnerDmgBase.power;

        stagingHtml = unchanged
          ? `<div class="sr-staging-result">${winnerRawDmg} — net ${net} hit${net !== 1 ? 's' : ''}, no stage up → <strong>${power}${finalLevel} ${trackLabel}</strong></div>`
          : `<div class="sr-staging-result">📊 ${winnerRawDmg} + ${net} net hits${calledStage ? ' + 🎯 called shot' : ''} → <strong>${power}${finalLevel} ${trackLabel}</strong></div>`;
        if (calledSub) {
          stagingHtml += `<div class="sr-staging-result">🎯 Called shot${ctx.calledShotTarget ? `: ${ctx.calledShotTarget}` : ''} — damage applies to that component.</div>`;
        }

        const soakPayload = JSON.stringify({
          attackerActorId: ctx.attackerActorId,
          strikerActorId:  winner?.id,          // whoever landed the blow (Knockdown TN, SR3 p.124)
          targetActorId:   loser?.id,
          isMelee:         true,
          stagedPower:     power,
          stagedLevel:     finalLevel,
          isStun:          winnerDmgBase.isStun,
          rawDamage:       winnerRawDmg,
        }).replace(/'/g, '&#39;');

        soakBtn = `
          <div class="sr-soak-action">
            <button class="sr-soak-btn" data-payload='${soakPayload}'>
              🛡 ${loserName}: Resist Damage
            </button>
          </div>`;
      }

      resultHtml = `
        <div class="sr-melee-result sr-melee-win">
          ⚔ ${winnerName} wins! ${atkSuccesses} vs ${defSuccesses} (net ${net})${net === 0 ? ' (tie goes to the attacker, SR3 p.123)' : ''}
        </div>
        ${stagingHtml}
        ${soakBtn}`;
    }

    await ChatMessage.create({
      speaker: { alias: 'Melee Result' },
      content: `
        <div class="sr-roll-card sr-melee-card">
          <div class="sr-roll-header">⚔ ${atk?.name ?? ''} vs ${def?.name ?? ''} — Result</div>
          ${resultHtml}
          ${SR3EActor._opposedKarmaHtml('melee', ctx, atkDice, defDice)}
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  // ---------------------------------------------------------------------------
  // SOAK
  // ---------------------------------------------------------------------------

  /**
   * Present the "who's soaking?" multi-select, then post a soak card for
   * each selected actor. Called from the soak button in a weapon roll card.
   *
   * @param {object} payload  — deserialised from the button's data-payload
   */
  // handleSoakClick removed — target is always identified from the attack context.

    /**
   * Build the soak button HTML — shared between no-dodge and failed-dodge paths.
   */
  static _soakButtonHtml(payload) {
    const targetActor = game.actors.get(payload.targetActorId);
    const targetName  = targetActor?.name ?? 'Target';
    const { actorId: _drop, ...rest } = payload;
    const soakPayload = JSON.stringify(rest).replace(/'/g, '&#39;');

    return `
      <div class="sr-soak-action">
        <button class="sr-soak-btn" data-payload='${soakPayload}'>
          🛡 ${targetName}: Resist Damage
        </button>
      </div>`;
  }

  static _spellSoakButtonHtml(payload) {
    const targetActor      = game.actors.get(payload.targetActorId);
    const targetName       = targetActor?.name ?? 'Target';
    const spellSoakPayload = JSON.stringify({
      actorId:         payload.targetActorId,
      targetActorId:   payload.targetActorId,
      attackerActorId: payload.attackerActorId,
      isSpellSoak:     true,
      spellType:       payload.spellType,
      spellTarget:     payload.spellTarget ?? '',
      force:           payload.force,
      stagedPower:     payload.stagedPower,
      stagedLevel:     payload.stagedLevel,
      isStun:          payload.isStun,
      rawDamage:       payload.rawDamage,
    }).replace(/'/g, '&#39;');
    return `
      <div class="sr-soak-action">
        <button class="sr-spell-soak-btn" data-payload='${spellSoakPayload}'>
          🔮 ${targetName}: Resist Spell
        </button>
      </div>`;
  }

    /**
   * Roll committed dodge dice and post result card.
   * Called automatically after the attack roll resolves.
   */
  /** The character/NPC driving or rigging a vehicle (system.driverActorId), or null. */
  static _vehicleController(veh) {
    const id = veh?.system?.driverActorId;
    return id ? game.actors.get(id) ?? null : null;
  }

  /**
   * Control Pool available to the rigger of a vehicle: Reaction (unaugmented) +
   * 2 × VCR rating (SR3 p.63), only when the rigger has a VCR and is rigged in
   * (jumped in or via remote-control deck) (SR3 p.44). 0 otherwise.
   */
  static _controlPoolFor(veh) {
    const rig  = SR3EActor._vehicleController(veh);
    const vcr  = rig?.system?.derived?.vcrRating ?? 0;
    const mode = veh?.system?.controlMode ?? '';
    if (!rig || vcr <= 0 || !['vcr', 'rcd'].includes(mode)) return 0;
    return Math.max(0, (rig.system.attributes?.reaction?.base ?? 0) + 2 * vcr);
  }

  /** True when a character is jumped into (VCR) any vehicle. */
  static _isJackedIn(actor) {
    if (!actor || (actor.type !== 'character' && actor.type !== 'npc')) return false;
    return !!game.actors?.find(a => a.type === 'vehicle' && a.system?.driverActorId === actor.id && a.system?.controlMode === 'vcr');
  }

  /**
   * "Dodge / Resist" — SR3 p.109/113. The target has seen the attacker's successes and
   * now chooses how many Combat Pool dice (vehicles: rigger's Control Pool, SR3 p.149)
   * to dodge with, at TN 4 + wound modifier + 1 per full 3 rounds of BF/FA (vehicles:
   * Handling). 0 dice = no dodge, straight to Damage Resistance.
   */
  static async handleDefendClick(payload, physicalDice = false) {
    const target = game.actors.get(payload.targetActorId);
    if (!target) { ui.notifications.warn('Target not found.'); return false; }
    if (payload.noDodge) { await target._postSoakCard({ ...payload, dodgeSuccesses: 0 }); return true; }
    const attackerName = game.actors.get(payload.attackerActorId)?.name ?? 'Attacker';
    const A         = payload.attackSuccesses ?? 0;
    const isVehicle = target.type === 'vehicle';
    const parts     = [];
    let tn, poolAvail, poolName;
    if (isVehicle) {
      const handling = target.system.attributes?.handling?.base ?? 4;
      tn        = handling;
      parts.push(`Handling ${handling}`);
      poolName  = 'Control Pool';
      poolAvail = SR3EActor._controlPoolFor(target);
    } else {
      tn        = 4;
      parts.push('Base 4');
      const wound = -(target.system.woundMod ?? 0);
      if (wound > 0) { tn += wound; parts.push(`Wounds +${wound}`); }   // SR3 p.113
      const sus = SR3EActor.sustainMod(target);
      if (sus > 0) { tn += sus; parts.push(`Sustaining +${sus}`); }     // SR3 p.178
      poolName  = 'Combat Pool';
      poolAvail = target.system.derived?.availableCombatPool ?? 0;
    }
    const burst = Math.floor((payload.fireRounds ?? 0) / 3);
    if (burst > 0) { tn += burst; parts.push(`Burst/auto ${payload.fireRounds} rounds +${burst}`); }   // SR3 p.113
    const jacked = !isVehicle && SR3EActor._isJackedIn(target);
    const WARN_S = 'background:var(--sr-amber-bg,#3a2e10);border:1px solid var(--sr-amber,#c8a040);border-radius:4px;padding:4px 6px;margin:6px 0;font-size:11px;color:var(--sr-amber,#c8a040)';

    let choice = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${target.name} — Dodge?` },
      content: `
        <div style="padding:6px 0;font-size:13px">
          <p style="margin:0 0 6px"><strong>${attackerName}</strong> hit with <strong>${A}</strong> success${A !== 1 ? 'es' : ''}.
            A clean miss needs <strong>more</strong> dodge successes than that (${A + 1}+). Otherwise dodge successes are added to your resistance (SR3 p.109–110).</p>
          ${jacked ? `<div style="${WARN_S}">⚠ ${target.name} is jacked into a vehicle and can't dodge (SR3 p.149).</div>` : ''}
          ${game.sr3e.SR3ESurprise?.isSurprisedBy(target.id, payload.attackerActorId) ? `<div style="${WARN_S}">⚠ ${target.name} was surprised by ${attackerName}: no Combat Pool to defend against them (SR3 p.109).</div>` : ''}
          ${isVehicle && poolAvail === 0 ? `<div style="${WARN_S}">⚠ Only a rigger who is rigged in (with a VCR) can dodge for a vehicle, using Control Pool (SR3 p.149).</div>` : ''}
          <label style="display:block;margin-bottom:6px">${poolName} dice to dodge with (available ${poolAvail}, 0 = don't dodge):
            <input type="number" id="dg-dice" value="0" min="0" max="${Math.max(0, poolAvail)}" style="width:60px;margin-left:6px"/></label>
          <label style="display:block">Dodge TN:
            <input type="number" id="dg-tn" value="${Math.max(2, tn)}" min="2" style="width:60px;margin-left:6px"/></label>
          <div style="font-size:11px;color:var(--sr-muted);margin-top:2px">${parts.join(' · ')}</div>
        </div>`,
      buttons: [
        { label: 'Dodge', action: 'dodge', default: true, callback: (_e, _b, dlg) => {
            choice = { dice: Math.max(0, parseInt(dlg.element.querySelector('#dg-dice')?.value) || 0),
                       tn:   Math.max(2, parseInt(dlg.element.querySelector('#dg-tn')?.value) || tn) };
        } },
        { label: 'No dodge — resist', action: 'resist', callback: () => { choice = { dice: 0, tn }; } },
      ],
    });
    if (!choice) return false;   // closed → let the button be used again

    if (choice.dice > 0) {
      if (game.sr3e.SR3ESurprise?.isSurprisedBy(target.id, payload.attackerActorId)) {
        game.sr3e.SR3EItem.ruleWarn(`${target.name} was surprised by ${attackerName} and can't use Combat Pool to defend against them (SR3 p.109).`);
      }
      let dice = choice.dice;
      if (!isVehicle) dice = await target.spendCombatPool(choice.dice);
      if (dice <= 0) { ui.notifications.warn(`${target.name} has no ${poolName} dice left — resisting without a dodge.`); }
      else {
        await SR3EActor._rollDodge(target, dice, { ...payload, dodgeTN: choice.tn }, physicalDice);
        return true;
      }
    }
    await target._postSoakCard({ ...payload, dodgeSuccesses: 0 });
    return true;
  }

  static async _rollDodge(targetActor, dodgeDice, dodgeContext, physicalDice = false) {
    const DODGE_TN = Math.max(2, dodgeContext?.dodgeTN ?? 4);
    const label    = `🎯 ${targetActor.name} dodges`;

    let dice, ones, glitch;
    if ((physicalDice = SR3EActor.physicalMode(physicalDice))) {
      const successes = await SR3EActor._promptPhysicalSuccesses(dodgeDice, DODGE_TN, label);
      if (successes === null) return;
      dice = SR3EActor._buildPhysicalDice(dodgeDice, successes); ones = 0; glitch = false;
    } else {
      dice   = targetActor._rollWave(dodgeDice, DODGE_TN, true);
      ones   = dice.filter(d => d.isOne).length;
      glitch = (dodgeDice > 0 && ones === dodgeDice);
    }

    await targetActor._postWaveCard({
      actorId:           targetActor.id,
      label,
      tn:                DODGE_TN,
      pool:              dodgeDice,
      wave:              0,
      dice,
      ones,
      glitch,
      physicalDice,
      physicalSuccesses: physicalDice ? dice.filter(d => d.success).length : undefined,
      isWeaponRoll:      false,
      isSoakRoll:        false,
      isDodgeRoll:       true,
      dodgePayload:      dodgeContext,
    });
  }

  static async postSoakCard(actorId, payload) {
    const actor = game.actors.get(actorId);
    if (!actor) {
      console.error('SR3E | postSoakCard: actor not found', actorId);
      return;
    }
    return actor._postSoakCard(payload);
  }

  /**
   * Post an editable resist card for this actor.
   */
  async _postSoakCard(payload) {
    const { stagedPower, stagedLevel, isStun, isMelee, rawDamage } = payload;
    const trackLabel = isStun ? 'Stun' : 'Physical';
    let   effStagedLevel = stagedLevel;
    const isVehicle  = this.type === 'vehicle';
    const netMode    = payload.attackSuccesses != null;   // ranged/grenade: one net comparison (SR3 p.110)

    // Ensure derived data is current — prepareDerivedData now guarantees sys.attributes exists
    this.prepareDerivedData();
    const bodyAttr = this.system.attributes?.body;
    const body     = Math.max(bodyAttr?.value ?? 0, bodyAttr?.base ?? 0, isVehicle ? 0 : 1);

    let ballistic, impact;
    if (isVehicle) {
      // Vehicles use their Armor attribute directly; no equipped-armor item
      const vArmor = this.system.attributes?.armor?.base ?? 0;
      ballistic = vArmor;
      impact    = vArmor;
    } else {
      const equippedId = this.system.equippedArmor;
      const armorItem  = equippedId ? this.items.get(equippedId) : null;
      ballistic = armorItem?.system?.ballistic ?? 0;
      impact    = armorItem?.system?.impact    ?? 0;
    }
    // Ammo armour interactions. Other ammo effects resolve at attack time.
    const ammoRules = game.sr3e.SR3E.ammoTypes[payload.ammoType] ?? {};
    const notes = [];
    // Spirits with Immunity to Normal Weapons: Armor = 2 × Force against normal weapons (SR3 p.264).
    const spiritArmor = this.flags?.The2ndChumming3e?.armorNormal ?? 0;
    if (spiritArmor > 0 && !payload.halfImpact) {
      ballistic = Math.max(ballistic, spiritArmor);
      impact    = Math.max(impact, spiritArmor);
      notes.push(`Immunity to Normal Weapons: Armor ${spiritArmor} (2 × Force). Doesn't apply against magic or enchanted weapons; edit the TN if so (SR3 p.264)`);
    }
    if (payload.halfImpact) {
      impact = Math.floor(impact / 2);
      notes.push(`Elemental manipulation: Impact armour counts at half, rounding down (${impact}) (SR3 p.196)`);
    }
    if (payload.noArmor) {
      ballistic = 0;
      impact    = 0;
      notes.push(payload.noArmorNote ?? 'Armour doesn\'t apply to this damage');
    }
    let armorEffect = ammoRules.armorEffect;
    if (armorEffect === 'antiVehicle') {
      if (isVehicle) {
        // SR3 p.149: AV munitions — vehicle armour halved (round down), no Power/2.
        ballistic = impact = Math.floor(ballistic / 2);
        notes.push(`Anti-vehicle: vehicle armour halved, rounding down (now ${ballistic}) (SR3 p.149)`);
      } else {
        armorEffect = 'apds';   // AV rounds act as APDS against non-vehicles (Cannon Companion p.36)
        notes.push('Anti-vehicle rounds act as APDS against non-vehicles (Cannon Companion p.36)');
      }
    }
    if (armorEffect === 'apds') {
      ballistic = Math.floor(ballistic / 2);
      notes.push(`APDS: ballistic armour halved (now ${ballistic}) (SR3 p.116)`);
    } else if (armorEffect === 'flechette') {
      if (isVehicle) {
        ballistic = impact = ballistic * 2;
        notes.push(`Flechette against vehicle armour: armour doubled (now ${ballistic}) (SR3 p.116)`);
      } else if (ballistic <= 0 && impact <= 0) {
        // Unarmoured target — damage level stages up one
        const STAGES = ['L', 'M', 'S', 'D'];
        const li = STAGES.indexOf(effStagedLevel);
        if (li >= 0) effStagedLevel = STAGES[Math.min(3, li + 1)];
        notes.push(`Flechette against an unarmoured target: Damage Level raised to ${effStagedLevel}. Dermal armour cancels this (SR3 p.116)`);
      } else {
        // Armoured — use the higher of Ballistic or double Impact (SR3 p.116)
        const eff = Math.max(ballistic, impact * 2);
        ballistic = impact = eff;
        notes.push(`Flechette against armour: uses the higher of Ballistic or 2 × Impact (${eff}) (SR3 p.116)`);
      }
    }

    // Default armour: explicit (grenades → impact, SR3 p.119), Gel → impact (SR3 p.116),
    // melee → impact, everything else → ballistic.
    const armorType   = payload.armorType ?? ((ammoRules.impactArmor || isMelee) ? 'impact' : 'ballistic');
    const defaultArmor = armorType === 'impact' ? impact : ballistic;
    if (ammoRules.impactArmor) notes.push('Gel: Impact armour applies (SR3 p.116)');

    const soakTN = Math.max(2, stagedPower - defaultArmor);
    // Vehicle armour is hardened: no damage unless the (reduced) Power exceeds it (SR3 p.149).
    if (isVehicle && armorEffect !== 'antiVehicle' && stagedPower <= defaultArmor) {
      notes.push(`⚠ Power ${stagedPower} doesn't exceed vehicle armour ${defaultArmor}, so the attack does no damage (SR3 p.149).`);
    }
    if (isVehicle && armorEffect === 'antiVehicle' && stagedPower <= defaultArmor) {
      notes.push(`⚠ AV Power ${stagedPower} doesn't exceed the halved armour ${defaultArmor}, so the attack does no damage (SR3 p.149).`);
    }

    // Pool dice added to Body: Combat Pool for characters (SR3 p.109/123); vehicles use the
    // rigger's Control Pool, up to their Driving (vehicle) skill rating (SR3 p.149).
    let poolName = 'Combat Pool', poolAvail = 0, poolCapNote = '';
    if (isVehicle) {
      poolName  = 'Control Pool';
      poolAvail = SR3EActor._controlPoolFor(this);
      const rig = SR3EActor._vehicleController(this);
      const veh = rig?.items?.find(i => isActiveSkillItem(i) && /car|bike|hover|rotor|wing|vector|boat|ship|sub|lta|drone|vehicle|driv/i.test(i.name));
      if (veh) poolCapNote = ` (max ${veh.system.rating ?? 0}, ${rig.name}'s ${veh.name}; SR3 p.149)`;
    } else {
      poolAvail = this.system.derived?.availableCombatPool ?? 0;
    }

    const A = payload.attackSuccesses ?? 0;
    const D = payload.dodgeSuccesses  ?? 0;
    const netLine = netMode
      ? `<div class="sr-roll-meta" style="font-size:11px">Attacker <strong>${A}</strong> success${A !== 1 ? 'es' : ''}${D ? ` − your dodge <strong>${D}</strong>` : ''} − your resistance successes = net. Each 2 net stage the base damage up (you're ahead: down); a tie = base damage (SR3 p.110).</div>`
      : '';

    const soakPayload = JSON.stringify({
      ...payload,
      actorId:         this.id,
      targetActorId:   payload.targetActorId ?? this.id,
      isMelee,
      stagedPower,
      stagedLevel:     effStagedLevel,
      isStun,
      rawDamage,
      ballistic,
      impact,
      poolName,
    }).replace(/'/g, '&#39;');

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="sr-roll-card sr-soak-card">
          <div class="sr-roll-header">🛡 ${this.name} — Resist Damage</div>
          <div class="sr-roll-meta">
            ${netMode ? 'Base damage' : 'Incoming'}: <strong>${stagedPower}${effStagedLevel} ${trackLabel}</strong>
          </div>
          ${netLine}
          ${notes.map(n => `<div class="sr-roll-meta" style="color:var(--sr-gold);font-size:11px">🔸 ${n}</div>`).join('')}
          <div class="sr-soak-fields">
            <label class="sr-soak-label">
              ${isVehicle ? 'Body' : 'Body'} dice (${body} + bonuses):
              <input type="number" class="sr-soak-pool" value="${body}" min="0" max="40" style="width:55px"/>
            </label>
            <label class="sr-soak-label">
              ${poolName} dice (available ${poolAvail})${poolCapNote}:
              <input type="number" class="sr-soak-cpool" value="0" min="0" max="${Math.max(0, poolAvail)}" style="width:55px"/>
            </label>
            <label class="sr-soak-label">
              TN (Power ${stagedPower} − Armour):
              <input type="number" class="sr-soak-tn" value="${soakTN}" min="2" max="30" style="width:55px"/>
            </label>
            <label class="sr-soak-label">
              Armour type:
              <select class="sr-soak-armor-type">
                <option value="ballistic" ${armorType === 'ballistic' ? 'selected' : ''}>Ballistic (${ballistic})</option>
                <option value="impact"    ${armorType === 'impact'    ? 'selected' : ''}>Impact (${impact})</option>
              </select>
            </label>
          </div>
          <div class="sr-soak-action">
            <button class="sr-soak-roll-btn" data-payload='${soakPayload}'>
              🎲 ${this.name}: Roll to Resist
            </button>
          </div>
        </div>
      `,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /**
   * Handle a click on "Roll to Resist".
   */
  static async handleSoakRollClick(btn, physicalDice = false) {
    const payload   = JSON.parse(btn.dataset.payload);
    const card      = btn.closest('.sr-soak-card');
    const bodyDice  = Math.max(0, parseInt(card.querySelector('.sr-soak-pool')?.value) || 0);
    let   poolDice  = Math.max(0, parseInt(card.querySelector('.sr-soak-cpool')?.value) || 0);
    const tn        = parseInt(card.querySelector('.sr-soak-tn')?.value)   || 2;

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const actor = game.actors.get(payload.actorId);
    if (!actor) return;
    // Combat Pool dice are spent from the character's pool (vehicles' Control Pool isn't tracked).
    if (poolDice > 0 && actor.type !== 'vehicle') poolDice = await actor.spendCombatPool(poolDice);
    const pool = bodyDice + poolDice;
    payload.resistBreakdown = poolDice > 0 ? `Body ${bodyDice} + ${payload.poolName ?? 'pool'} ${poolDice}` : `Body ${bodyDice}`;
    if (pool < 1) {
      // Zero dice: no resistance successes; resolve immediately via a 0-success card.
      await actor._postWaveCard({ actorId: payload.actorId, label: `🛡 ${actor.name} resists (no dice)`, tn: Math.max(2, tn), pool: 0,
        wave: 0, dice: [], ones: 0, glitch: false, isWeaponRoll: false, isSoakRoll: true, soakPayload: payload });
      return;
    }

    const effectiveTN = Math.max(2, tn);
    const label       = `🛡 ${actor.name} resists`;

    let dice, ones, glitch;
    if ((physicalDice = SR3EActor.physicalMode(physicalDice))) {
      const successes = await SR3EActor._promptPhysicalSuccesses(pool, effectiveTN, label);
      if (successes === null) { btn.disabled = false; btn.textContent = 'Roll Soak'; return; }
      dice = SR3EActor._buildPhysicalDice(pool, successes); ones = 0; glitch = false;
    } else {
      dice  = actor._rollWave(pool, effectiveTN, true);
      ones  = dice.filter(d => d.isOne).length;
      glitch = (pool > 0 && ones === pool);
    }

    await actor._postWaveCard({
      actorId:      payload.actorId,
      label,
      tn:           effectiveTN,
      pool,
      wave:         0,
      dice,
      ones,
      glitch,
      physicalDice,
      physicalSuccesses: physicalDice ? dice.filter(d => d.success).length : undefined,
      isWeaponRoll: false,
      isSoakRoll:   true,
      soakPayload:  payload,
    });
  }

  /**
   * Knockdown context for a hit that landed in ranged or melee combat (SR3 p.124). Null for
   * damage that isn't a combat strike (dumpshock, falling, collisions, drain).
   */
  static _knockdownCtx(sp, res) {
    if (!sp || sp.noArmor || !sp.attackerActorId || !res) return null;
    return {
      power:          res.power,
      level:          res.level,
      isMelee:        !!sp.isMelee,
      strikerActorId: sp.strikerActorId ?? sp.attackerActorId,
      gel:            sp.ammoType === 'gel',
    };
  }

  /**
   * After damage lands: Body Test vs ½ Power (ranged, round down), the striker's Strength
   * (melee) or the full Power (gel rounds). Successes needed by the wound taken: L 2, M 3, S 4;
   * a Deadly wound always knocks the character down (SR3 p.124).
   */
  static async _postKnockdownPrompt(actor, kd) {
    const needed = ({ L: 2, M: 3, S: 4 })[kd.level];
    const head   = `<div class="sr-roll-header">🤸 Knockdown — ${actor.name}</div>`;
    if (!needed) {
      try { await actor.toggleStatusEffect('prone', { active: true }); } catch (e) { /* no permission */ }
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor }),
        content: `<div class="sr-roll-card">${head}<div class="sr-soak-result">A Deadly wound always knocks the character down: ${actor.name} falls prone (SR3 p.124).</div></div>`,
        style: CONST.CHAT_MESSAGE_STYLES.OTHER,
      });
      return;
    }
    const striker = kd.strikerActorId ? game.actors.get(kd.strikerActorId) : null;
    const strTN   = striker?.system?.attributes?.strength?.value ?? null;
    let tn, why;
    if (kd.gel)                          { tn = kd.power;                 why = `full Power ${kd.power} (gel rounds, p.116)`; }
    else if (kd.isMelee && strTN != null) { tn = strTN;                    why = `${striker.name}'s Strength ${strTN}`; }
    else                                 { tn = Math.floor(kd.power / 2); why = `½ Power ${kd.power}, rounded down`; }
    tn = Math.max(2, tn);
    const payload = JSON.stringify({ actorId: actor.id, tn, needed, level: kd.level }).replace(/'/g, '&#39;');
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content: `<div class="sr-roll-card">${head}
        <div class="sr-staging-result">Body Test vs TN <strong>${tn}</strong> (${why}). Needs <strong>${needed}</strong> successes to stay standing after a ${SR3EActor._woundName(kd.level)} wound. 0 = prone; fewer = staggers 1 m (SR3 p.124).</div>
        <div class="sr-soak-action"><button class="sr-knockdown-btn" data-payload='${payload}'>🤸 ${actor.name}: Knockdown Test</button></div></div>`,
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    });
  }

  static async handleKnockdownClick(payload, physicalDice = false) {
    const actor = game.actors.get(payload.actorId);
    if (!actor) return;
    const body = actor.system.attributes?.body?.value ?? actor.system.attributes?.body?.base ?? 1;
    await actor.rollPool(Math.max(1, body), payload.tn, `🤸 ${actor.name}: Knockdown Test (Body)`, {
      isKnockdownRoll:  true,
      knockdownContext: payload,
      physicalDice,
    });
  }

  static async handleAssignDamage(btn) {
    btn.disabled    = true;
    btn.textContent = '✓ Damage Applied';
    const p = JSON.parse(btn.dataset.payload);
    if (p.icActorId) {
      const ic  = game.actors.get(p.icActorId);
      if (!ic) return;
      const current = ic.system.woundValue ?? 0;
      const max     = ic.system.derived?.woundMax ?? (ic.system.rating ?? 1) * 2;
      await ic.update({ 'system.woundValue': Math.min(max, current + p.boxes) });
    } else if (p.vehicleActorId) {
      const veh = game.actors.get(p.vehicleActorId);
      if (!veh) return;
      const current = veh.system.damage?.value ?? 0;
      const max     = (veh.system.attributes?.body?.base ?? 4) * 2;
      await veh.update({ 'system.damage.value': Math.min(max, current + p.boxes) });
    } else if (p.wardActorId) {
      const ward = game.actors.get(p.wardActorId);
      if (!ward) return;
      const current = ward.system.damage ?? 0;
      const max     = ward.system.maxForce ?? 1;
      const newDamage = Math.min(max, current + p.boxes);
      await ward.update({ 'system.damage': newDamage });
      if (newDamage >= max) {
        await ChatMessage.create({
          speaker: { alias: 'GM' },
          content: `<div class="sr-roll-card sr-soak-card"><div class="sr-roll-header">💀 ${ward.name} destroyed</div>
            <div style="font-size:12px;color:var(--sr-muted);padding:4px 0">Force reduced to 0 — dispel it from its sheet when ready.</div></div>`,
        });
      }
    } else {
      const actor = game.actors.get(p.actorId);
      if (!actor) return;
      // SR3 p.125: Stun beyond a full Stun track overflows into the Physical track;
      // Physical beyond a full track is recorded as overflow (death when overflow > Body).
      const w       = actor.system.wounds ?? {};
      const upd     = {};
      let   boxes   = p.boxes;
      let   track   = p.track;
      if (track === 'stun') {
        const cur = w.stun?.value ?? 0, max = w.stun?.max ?? 10;
        const take = Math.min(boxes, Math.max(0, max - cur));
        upd['system.wounds.stun.value'] = cur + take;
        boxes -= take;
        track  = 'physical';
      }
      if (track === 'physical' && boxes > 0) {
        const cur = w.physical?.value ?? 0, max = w.physical?.max ?? 10;
        const take = Math.min(boxes, Math.max(0, max - cur));
        upd['system.wounds.physical.value'] = cur + take;
        boxes -= take;
        if (boxes > 0) upd['system.wounds.overflow.value'] = (w.overflow?.value ?? 0) + boxes;
      }
      await actor.update(upd);
      if (p.blackFinal) {
        // Black IC's last shot at the MPCP once it kills the decker (lethal) or knocks him out
        // (non-lethal), SR3 p.230.
        const w2   = actor.system.wounds ?? {};
        const dead = (w2.overflow?.value ?? 0) > (actor.system.attributes?.body?.value ?? 0);
        const out  = (w2.stun?.value ?? 0) >= (w2.stun?.max ?? 10) || (w2.physical?.value ?? 0) >= (w2.physical?.max ?? 10);
        if (p.blackFinal.nonLethal ? out : dead) await SR3EActor._postBlackFinalShot(actor, p.blackFinal);
      }
      if (p.knockdown && ['character', 'npc'].includes(actor.type)) {
        await SR3EActor._postKnockdownPrompt(actor, p.knockdown);
      }
      if (p.track === 'stun' && (upd['system.wounds.physical.value'] != null)) {
        ui.notifications.info(`${actor.name}: Stun track full. The extra damage overflows into Physical (SR3 p.125).`);
      }
    }
  }

  /**
   * Spend combat pool dice, clamped to available pool.
   * Returns how many were actually spent.
   */
  async spendCombatPool(amount) {
    const available = this.system.derived?.availableCombatPool ?? 0;
    const spend     = Math.min(amount, available);
    if (spend > 0) {
      await this.update({ 'system.combatPoolSpent': (this.system.combatPoolSpent ?? 0) + spend });
    }
    return spend;
  }

  /**
   * Reset combat pool spending.
   */
  async refreshCombatPool() {
    await this.update({ 'system.combatPoolSpent': 0 });
  }

  /* ── Karma Pool (SR3 p.246) ─────────────────────────────────────────── */

  /** Karma Pool points available now (pool − spent since the last refresh). */
  get availableKarma() {
    return Math.max(0, (this.system.karmaPool ?? 0) - (this.system.karmaPoolSpent ?? 0));
  }

  /** Karma cost of buying n extra dice, or of re-rolling n dice on an Open Test: 1 + 2 + … + n. */
  static karmaTriangle(n) { n = Math.max(0, n | 0); return n * (n + 1) / 2; }

  /** Spend Karma Pool points (they come back at the next refresh). Warns, never blocks. */
  async spendKarma(cost, why = '') {
    cost = Math.max(0, cost | 0);
    if (!cost) return 0;
    if (cost > this.availableKarma) {
      game.sr3e.SR3EItem.ruleWarn(`${this.name} spends ${cost} Karma Pool${why ? ` (${why})` : ''} but only has ${this.availableKarma} left (SR3 p.246).`);
    }
    await this.update({ 'system.karmaPoolSpent': (this.system.karmaPoolSpent ?? 0) + cost });
    return cost;
  }

  /** Burn Karma Pool points: they are gone for good and never refresh (SR3 p.246). */
  async burnKarma(n, why = '') {
    n = Math.max(0, n | 0);
    if (!n) return 0;
    if (n > this.availableKarma) {
      game.sr3e.SR3EItem.ruleWarn(`${this.name} burns ${n} Karma Pool${why ? ` (${why})` : ''} but only has ${this.availableKarma} left (SR3 p.246).`);
    }
    await this.update({ 'system.karmaPool': Math.max(0, (this.system.karmaPool ?? 0) - n) });
    return n;
  }

  /** Refresh the Karma Pool: spent points come back, burned ones don't (SR3 p.246). */
  async refreshKarmaPool() {
    await this.update({ 'system.karmaPoolSpent': 0 });
  }

  /**
   * Spend spell pool dice, clamped to available pool.
   */
  async spendSpellPool(amount) {
    // Compute available directly — derived cache may be stale
    const attr       = this.system.attributes ?? {};
    const magicBase  = attr.magic?.base ?? 0;
    let available    = 0;
    if (magicBase > 0) {
      const int2     = attr.intelligence?.base ?? 0;
      const wil2     = attr.willpower?.base    ?? 0;
      const spBase   = Math.max(0, Math.floor((int2 + wil2 + magicBase) / 3));
      const spTotal  = spBase + (this.system.spellPoolMod ?? 0);
      available      = Math.max(0, spTotal - (this.system.spellPoolSpent ?? 0));
    }
    const spend = Math.min(amount, available);
    if (spend > 0) {
      await this.update({ 'system.spellPoolSpent': (this.system.spellPoolSpent ?? 0) + spend });
    }
    return spend;
  }

  /**
   * Reset spell pool spending.
   */
  async refreshSpellPool() {
    await this.update({ 'system.spellPoolSpent': 0 });
  }

  async refreshAstralPool() {
    await this.update({ 'system.astralPoolSpent': 0 });
  }

  /**
   * Toggle Full Defense for this combatant.
   * Declares all available combat pool dice as defense for the current pass.
   * The pool is not pre-spent — it remains available to allocate during dodge declarations.
   */
  async toggleFullDefense() {
    const current = this.system.fullDefense ?? false;
    if (current) {
      await this.update({ 'system.fullDefense': false, 'system.fullDefensePool': 0 });
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `<div class="sr-roll-card"><div class="sr-roll-header">🛡 ${this.name} — Full Defense cancelled</div></div>`,
        style: CONST.CHAT_MESSAGE_STYLES.OTHER,
      });
    } else {
      // Full Defense doesn't need Combat Pool: the skill test is rolled without it anyway.
      await this.update({ 'system.fullDefense': true, 'system.fullDefensePool': 0 });
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `<div class="sr-roll-card"><div class="sr-roll-header">🛡 ${this.name} — Full Defense declared</div><div class="sr-roll-result">Melee only: the Full Defense box on melee cards against ${this.name} starts ticked. No Combat Pool on the skill test, no damage dealt, and a Dodge Test if hit (SR3 p.123).</div></div>`,
        style: CONST.CHAT_MESSAGE_STYLES.OTHER,
      });
    }
  }

  /**
   * Reset hacking pool spending.
   */
  async refreshHackingPool() {
    await this.update({ 'system.hackingPoolSpent': 0 });
  }

  /**
   * Reset recoil accumulation (called at start of each new combat phase).
   */
  async resetRecoil() {
    await this.update({ 'system.roundsFiredThisPhase': 0 });
  }

  /**
   * Spend from the available hacking pool. Returns actual amount spent.
   */
  async spendHackingPool(amount) {
    const avail  = this.system.derived?.availableHackingPool ?? 0;
    const actual = Math.min(amount, avail);
    if (actual > 0) {
      await this.update({ 'system.hackingPoolSpent': (this.system.hackingPoolSpent ?? 0) + actual });
    }
    return actual;
  }

  async spendAstralPool(amount) {
    const available = this.system.derived?.availableAstralPool ?? 0;
    const spend     = Math.min(amount, available);
    if (spend > 0) {
      await this.update({ 'system.astralPoolSpent': (this.system.astralPoolSpent ?? 0) + spend });
    }
    return spend;
  }

  async refreshAstralPool() {
    await this.update({ 'system.astralPoolSpent': 0 });
  }

  // ---------------------------------------------------------------------------
  // SPELL DEFENSE
  // ---------------------------------------------------------------------------

  /**
   * Commit dice to the Spell Defense pool for this round.
   * Spell Pool dice are spent immediately; Sorcery dice are tracked separately
   * so they can be restored at round end without touching spellPoolSpent.
   */
  async commitSpellDefense(sorceryDice, spellDice) {
    const pool = Math.max(0, sorceryDice + spellDice);
    if (pool <= 0) return;
    await this.update({
      'system.spellDefensePool':        pool,
      'system.spellDefenseSorceryDice': sorceryDice,
    });
    if (spellDice > 0) await this.spendSpellPool(spellDice);
  }

  /**
   * Deduct n dice from the Spell Defense pool (clamped to available).
   */
  async useSpellDefenseDice(n) {
    const current = this.system.spellDefensePool ?? 0;
    const spend   = Math.min(n, current);
    if (spend > 0) await this.update({ 'system.spellDefensePool': current - spend });
    return spend;
  }

  /**
   * Clear Spell Defense state at round end.
   * Sorcery dice are "returned" (commitment removed); Spell Pool dice
   * remain spent until the GM manually refreshes pools.
   */
  async clearSpellDefense() {
    await this.update({
      'system.spellDefensePool':        0,
      'system.spellDefenseSorceryDice': 0,
    });
  }

  /**
   * Show the Spell Defense declaration dialog for all Sorcery-capable actors
   * in the current combat. Called after initiative is rolled each round.
   */
  static async promptSpellDefenseDeclaration(combatants) {
    const sorceryActors = combatants
      .map(c => c.actor)
      .filter(a => a && a.items.some(i => isActiveSkillItem(i) && /sorcery/i.test(i.name)));
    if (sorceryActors.length === 0) return;

    const rows = sorceryActors.map(actor => {
      const sorcery      = actor.items.find(i => isActiveSkillItem(i) && /sorcery/i.test(i.name));
      const sorRating    = sorcery?.system?.rating ?? 0;
      const hasSDSpec    = /spell.?defense/i.test(sorcery?.system?.specialisation ?? '');
      const sorEffective = hasSDSpec ? sorRating + 2 : sorRating;
      const specNote     = hasSDSpec ? ` <span style="color:var(--sr-accent)">(${sorRating}+2 spec)</span>` : '';
      const spellAvail   = actor.system.derived?.availableSpellPool ?? 0;
      return `
        <div class="sr-sd-row">
          <span class="sr-sd-name">${actor.name}</span>
          <div class="sr-sd-fields">
            <div class="sr-sd-field">
              <span class="sr-sd-label">Sorcery ${sorEffective}${specNote}</span>
              <input type="number" class="sd-sor" data-actor-id="${actor.id}"
                     value="0" min="0" max="${sorEffective}"/>
            </div>
            <div class="sr-sd-field">
              <span class="sr-sd-label">Spell Pool ${spellAvail}</span>
              <input type="number" class="sd-sp" data-actor-id="${actor.id}"
                     value="0" min="0" max="${spellAvail}"/>
            </div>
          </div>
        </div>`;
    }).join('');

    await ChatMessage.create({
      speaker: { alias: 'Spell Defense' },
      content: `
        <div class="sr-roll-card sr-sd-declare-card">
          <div class="sr-roll-header">🛡 Declare Spell Defense</div>
          <div class="sr-roll-meta">Allocate Sorcery and/or Spell Pool dice for this round. Spell Pool dice are spent immediately; Sorcery dice return at round end.</div>
          ${rows}
          <div class="sr-sd-declare-actions">
            <button class="sr-sd-declare-commit-btn">Commit</button>
            <button class="sr-sd-declare-skip-btn">Skip</button>
          </div>
        </div>`,
    });
  }

  static async handleSpellDefenseDeclareCommit(btn) {
    const card = btn.closest('.sr-sd-declare-card');
    const alloc = {};
    card.querySelectorAll('.sd-sor').forEach(inp => {
      const id = inp.dataset.actorId;
      if (!alloc[id]) alloc[id] = {};
      alloc[id].sorcery = parseInt(inp.value) || 0;
    });
    card.querySelectorAll('.sd-sp').forEach(inp => {
      const id = inp.dataset.actorId;
      if (!alloc[id]) alloc[id] = {};
      alloc[id].spell = parseInt(inp.value) || 0;
    });
    for (const [actorId, a] of Object.entries(alloc)) {
      if ((a.sorcery ?? 0) + (a.spell ?? 0) === 0) continue;
      const actor = game.actors.get(actorId);
      if (actor) await actor.commitSpellDefense(a.sorcery ?? 0, a.spell ?? 0);
    }
    const msgEl = btn.closest('[data-message-id]');
    const msg = msgEl ? game.messages.get(msgEl.dataset.messageId) : null;
    if (msg) await msg.delete();
  }

  /**
   * Post the Spell Defense phase card.
   * Shows remaining hit count and a roll button for each actor with defense dice.
   * When currentSuccesses reaches 0, shows "completely defended" + drain only.
   */
  static async postSpellDefenseCard({ currentSuccesses, sc, force }) {
    const defenders  = game.actors.contents.filter(
      a => (a.system.spellDefensePool ?? 0) > 0 && a.id !== sc.attackerActorId
    );
    const casterName = game.actors.get(sc.attackerActorId)?.name ?? 'Caster';

    if (currentSuccesses === 0 || defenders.length === 0) {
      // Nothing left to defend or no one active — go straight to post-spell cleanup
      await SR3EActor._postSpellResistOrDoneCard({ currentSuccesses, sc, force });
      return;
    }

    const defenderHtml = defenders.map(a => {
      const pool       = a.system.spellDefensePool;
      const btnPayload = JSON.stringify({
        defenderActorId:  a.id,
        currentSuccesses,
        sc,
        force,
      }).replace(/'/g, '&#39;');
      return `
        <div class="sr-soak-action">
          <button class="sr-spell-defense-btn" data-payload='${btnPayload}'>
            🛡 ${a.name}: Roll Spell Defense (${pool} ${pool === 1 ? 'die' : 'dice'} vs TN ${force})
          </button>
        </div>`;
    }).join('');

    const proceedPayload = JSON.stringify({ currentSuccesses, sc, force }).replace(/'/g, '&#39;');

    await ChatMessage.create({
      speaker: { alias: 'Spell Defense' },
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header">🛡 Spell Defense — ${sc.spellName} [F${force}]</div>
          <div class="sr-roll-meta">
            ${casterName} — <strong>${currentSuccesses}</strong> hit${currentSuccesses !== 1 ? 's' : ''} remaining
          </div>
          ${defenderHtml}
          <div class="sr-soak-action">
            <button class="sr-spell-defense-proceed-btn" data-payload='${proceedPayload}'>
              ➡ Proceed to Resist Spell
            </button>
          </div>
        </div>`,
    });
  }

  /**
   * Post the final Resist Spell / drain buttons after defense is resolved.
   */
  static async _postSpellResistOrDoneCard({ currentSuccesses, sc, force }) {
    const casterName = game.actors.get(sc.attackerActorId)?.name ?? 'Caster';
    let html = `<div class="sr-roll-card">`;

    if (currentSuccesses > 0) {
      html += `<div class="sr-roll-meta">
        🔮 ${sc.spellName} — <strong>${currentSuccesses} casting hit${currentSuccesses !== 1 ? 's' : ''}</strong> after defense;
        base <strong>${sc.rawDamage}</strong>. Each target resists vs Force ${force}.
      </div>`;
      for (const targetId of (sc.targetActorIds ?? [])) {
        html += SR3EActor._spellResistButton(sc, targetId, currentSuccesses);
      }
    } else {
      html += `<div class="sr-roll-meta">✨ Spell completely defended — no damage to resist.</div>`;
    }

    // Drain is always owed (except for an Innate Spell, SR3 p.264)
    const drainPayload = sc.noDrain ? null : JSON.stringify({
      actorId:         sc.attackerActorId,
      drainStr:        sc.drainStr,
      force,
      drainLevel:      sc.drainLevel ?? undefined,   // nominated Damage Level (combat spells)
      sorceryRating:   sc.sorceryRating,
      drainIsPhysical: sc.drainIsPhysical,
      spellName:       sc.spellName,
    }).replace(/'/g, '&#39;');
    html += drainPayload ? `<div class="sr-soak-action">
      <button class="sr-drain-btn" data-payload='${drainPayload}'>
        ⚡ ${casterName}: Resist Drain
      </button>
    </div></div>` : `<div class="sr-roll-meta">Innate Spell: no Drain unless sustained (SR3 p.264).</div></div>`;

    await ChatMessage.create({ speaker: { alias: 'Spell Defense' }, content: html });
  }

  /**
   * Handle click on "Roll Spell Defense" button.
   */
  static async handleSpellDefenseRoll(btn, physicalDice = false) {
    const p        = JSON.parse(btn.dataset.payload);
    const { defenderActorId, currentSuccesses, sc, force } = p;

    const defender = game.actors.get(defenderActorId);
    if (!defender) return;

    const poolAvail = defender.system.spellDefensePool ?? 0;
    if (poolAvail <= 0) {
      ui.notifications.warn(`${defender.name} has no Spell Defense dice remaining.`);
      return;
    }

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const rollLabel = `🛡 ${defender.name} — Spell Defense vs ${sc.spellName} [F${force}]`;

    if ((physicalDice = SR3EActor.physicalMode(physicalDice))) {
      const successes = await SR3EActor._promptPhysicalSuccesses(poolAvail, force, rollLabel);
      if (successes === null) { btn.disabled = false; btn.textContent = `🛡 Roll Spell Defense`; return; }
      await defender.useSpellDefenseDice(poolAvail);
      await defender.rollPool(poolAvail, force, rollLabel, {
        isSpellDefenseRoll:  true,
        spellDefenseContext: { defenderActorId, currentSuccesses, spellContext: sc, force },
        physicalDice:        true,
      });
      return;
    }

    let dicesToUse = 0;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${defender.name} — Spell Defense` },
      content: `
        <p>Defending against <strong>${sc.spellName}</strong> [F${force}]</p>
        <p style="font-size:11px;color:var(--sr-muted)">TN: <strong>${force}</strong> &nbsp;|&nbsp; Available: <strong>${poolAvail}</strong></p>
        <label style="display:flex;align-items:center;gap:8px">
          Dice to use:
          <input type="number" id="sd-dice" value="${poolAvail}" min="1" max="${poolAvail}" style="width:55px"/>
        </label>`,
      buttons: [
        {
          label: 'Roll',
          action: 'roll',
          default: true,
          callback: (_e, _b, dialog) => {
            dicesToUse = Math.min(
              parseInt(dialog.element.querySelector('#sd-dice')?.value) || 0,
              poolAvail
            );
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });

    if (dicesToUse <= 0) {
      btn.disabled    = false;
      btn.textContent = `🛡 ${defender.name}: Roll Spell Defense (${poolAvail} ${poolAvail === 1 ? 'die' : 'dice'} vs TN ${force})`;
      return;
    }

    await defender.useSpellDefenseDice(dicesToUse);

    await defender.rollPool(
      dicesToUse,
      force,
      rollLabel,
      {
        isSpellDefenseRoll:   true,
        spellDefenseContext:  { defenderActorId, currentSuccesses, spellContext: sc, force },
      }
    );
  }

  /**
   * Handle click on "Proceed to Resist Spell" button.
   */
  static async handleSpellDefenseProceed(btn) {
    btn.disabled    = true;
    btn.textContent = '⏳ Proceeding…';
    const { currentSuccesses, sc, force } = JSON.parse(btn.dataset.payload);
    await SR3EActor._postSpellResistOrDoneCard({ currentSuccesses, sc, force });
  }

  // ---------------------------------------------------------------------------
  // SPELLCASTING — Spell soak and drain
  // ---------------------------------------------------------------------------

  static async postSpellSoakCard(actorId, payload) {
    const actor = game.actors.get(actorId);
    if (!actor) { console.error('SR3E | postSpellSoakCard: actor not found', actorId); return; }
    return actor._postSpellSoakCard(payload);
  }

  /** The "🔮 Resist Spell" button markup for one target — carries the caster's successes + base damage. */
  static _spellResistButton(sc, targetId, attackSuccesses) {
    const tActor = game.actors.get(targetId);
    if (!tActor) return '';
    const payload = JSON.stringify({
      actorId:         targetId,
      targetActorId:   targetId,
      attackerActorId: sc.attackerActorId,
      spellType:       sc.spellType,
      spellTarget:     sc.spellTarget ?? '',
      spellName:       sc.spellName ?? 'Spell',
      force:           sc.force,
      attackSuccesses,
      baseDamage:      sc.damageBase,
      rawDamage:       sc.rawDamage,
    }).replace(/'/g, '&#39;');
    return `
      <div class="sr-soak-action">
        <button class="sr-spell-soak-btn" data-payload='${payload}'>
          🔮 ${tActor.name}: Resist Spell
        </button>
      </div>`;
  }

  /**
   * Post an editable Resist-Spell card: target rolls the spell's Target attribute (W→Willpower,
   * B→Body, I→Intelligence, Q→Quickness; F/number/other default to Willpower) — attribute only —
   * vs TN = Force. The roll's net vs the caster's successes stages the base damage. No soak.
   */
  async _postSpellSoakCard(payload) {
    const { baseDamage, attackSuccesses, spellType, spellTarget, force, rawDamage, spellName } = payload;
    // Same parser as the cast, so the resist attribute matches the cast's Target code exactly.
    const { resistAttr, resistName } = game.sr3e.SR3EItem._parseSpellTarget(spellTarget, this, force, spellType);

    this.prepareDerivedData();
    const attrVal = this.system.attributes?.[resistAttr]?.value
                 ?? this.system.attributes?.[resistAttr]?.base
                 ?? 1;
    const pool   = Math.max(1, attrVal);
    const tn     = Math.max(2, force);

    const resistPayload = JSON.stringify({
      actorId:         this.id,
      attackerActorId: payload.attackerActorId,
      targetActorId:   this.id,
      attackSuccesses,
      baseDamage,
      force,
      rawDamage,
      spellName,
    }).replace(/'/g, '&#39;');

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="sr-roll-card sr-soak-card">
          <div class="sr-roll-header">🔮 ${this.name} — Resist ${spellName ?? 'Spell'}</div>
          <div class="sr-roll-meta">
            Opposing <strong>${attackSuccesses}</strong> casting hit${attackSuccesses !== 1 ? 's' : ''} — base <strong>${rawDamage}</strong>
          </div>
          <div class="sr-soak-fields">
            <label class="sr-soak-label">
              Resist Pool (${resistName} ${attrVal}):
              <input type="number" class="sr-soak-pool" value="${pool}" min="1" max="30" style="width:55px"/>
            </label>
            <label class="sr-soak-label">
              TN (Force ${force}):
              <input type="number" class="sr-soak-tn" value="${tn}" min="2" max="30" style="width:55px"/>
            </label>
          </div>
          <div class="sr-soak-action">
            <button class="sr-spell-resist-roll-btn" data-payload='${resistPayload}'>
              🎲 ${this.name}: Roll to Resist
            </button>
          </div>
        </div>
      `,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /** Handle "Roll to Resist" on a spell-resist card → interactive Willpower/Body roll vs Force. */
  static async handleSpellResistRoll(btn, physicalDice = false) {
    const payload = JSON.parse(btn.dataset.payload);
    const card    = btn.closest('.sr-soak-card');
    const pool    = parseInt(card?.querySelector('.sr-soak-pool')?.value) || 1;
    const tn      = parseInt(card?.querySelector('.sr-soak-tn')?.value)   || 2;
    const actor   = game.actors.get(payload.actorId);
    if (!actor) return;

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    await actor.rollPool(pool, tn, `🔮 ${actor.name} resists ${payload.spellName ?? 'spell'}`, {
      isSpellResist:      true,
      spellResistContext: {
        attackerActorId: payload.attackerActorId,
        targetActorId:   actor.id,
        attackSuccesses: payload.attackSuccesses ?? 0,
        baseDamage:      payload.baseDamage,
        force:           payload.force,
        rawDamage:       payload.rawDamage,
      },
      skipWoundMod: true,
      physicalDice,
    });
  }

  static async postDrainCard(actorId, payload) {
    const actor = game.actors.get(actorId);
    if (!actor) { console.error('SR3E | postDrainCard: actor not found', actorId); return; }
    return actor._postDrainCard(payload);
  }

  /**
   * Post an editable drain resist card for this actor (the caster).
   */
  async _postDrainCard(payload) {
    const { drainStr, force, sorceryRating, drainIsPhysical, spellName } = payload;

    let drainTN, drainLevel;
    if (payload.drainTNOverride !== undefined) {
      // Pre-computed values (conjuring drain: TN = Force, level from Force/2)
      drainTN    = payload.drainTNOverride;
      drainLevel = payload.drainLevel ?? 'S';
    } else {
      // The drain code = drain Power (→ TN); the level is the nominated Damage Level, optionally
      // shifted by a "Damage Level"/"DL" token in the code. parseDrainFormula folds both in.
      const parsed = SR3EItem.parseDrainFormula(drainStr, force, payload.drainLevel ?? null);
      if (!parsed) {
        ui.notifications.warn(`SR3E: Could not parse drain formula "${drainStr}". Check the spell item.`);
        return;
      }
      drainTN    = parsed.tn;
      drainLevel = parsed.level;
    }
    // Rule of One on the Sorcery Test: the spell fails and the drain TN is +2 (SR3 p.182).
    const drainTNNote = (payload.drainTNMod ? ` +${payload.drainTNMod} (Rule of One on the Sorcery Test, SR3 p.182)` : '')
      + ((this.system.sustainedSpells ?? 0) > 0 ? ` +${SR3EActor.sustainMod(this)} (sustaining, SR3 p.178)` : '');
    const sustainTN = SR3EActor.sustainMod(this);   // sustained spells add to Drain TN too (SR3 p.178)
    drainTN = Math.max(2, drainTN + (payload.drainTNMod ?? 0) + sustainTN);
    const trackLabel = drainIsPhysical ? 'Physical' : 'Stun';

    // Drain is normally resisted with Willpower (spells); conjuring overrides to Charisma and
    // adds any dice the conjurer held back from the Conjuring Test (payload.bonusDice).
    const attr2      = this.system.attributes ?? {};
    const resistAttr = payload.resistAttr ?? 'willpower';
    const resistName = payload.resistName ?? 'Willpower';
    const attrVal    = attr2[resistAttr]?.base ?? attr2[resistAttr]?.value ?? 1;
    const bonusDice  = Math.max(0, payload.bonusDice ?? 0);
    const basePool   = Math.max(1, attrVal + bonusDice);
    const magicBase  = attr2.magic?.base ?? 0;

    // Use the spell pool count computed at roll time and carried in the payload.
    // This avoids any stale-derived-cache or wrong-actor-reference issues.
    const availSpell = payload.spellPoolForDrain ?? 0;

    const drainRollPayload = JSON.stringify({
      actorId:         this.id,
      drainStr,
      drainLevel,
      drainTN,
      drainIsPhysical,
      force,
      sorceryRating,
      spellName,
    }).replace(/'/g, '&#39;');

    const physWarning = drainIsPhysical
      ? `<div style="color:var(--sr-red);font-size:11px;margin-top:4px">⚠ Force (${force}) &gt; Magic (${magicBase}) — Drain is Physical!</div>`
      : '';

    const spellPoolField = availSpell > 0
      ? `<label class="sr-soak-label">
           Spell Pool (${availSpell} available):
           <input type="number" class="sr-drain-spell-pool" value="0" min="0" max="${availSpell}" style="width:55px"/>
         </label>`
      : '';

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="sr-roll-card sr-soak-card">
          <div class="sr-roll-header">⚡ ${this.name} — Resist Drain</div>
          <div class="sr-roll-meta">
            Drain: <strong>${drainLevel} ${trackLabel}</strong>
            (${drainStr ? `formula: ${drainStr}, F=${force} → ` : ''}TN ${drainTN}${drainTNNote})
            ${physWarning}
          </div>
          ${payload.drainNote ? `<div style="color:var(--sr-muted);font-size:11px;margin:2px 0 4px">${payload.drainNote}</div>` : ''}
          <div class="sr-soak-fields">
            <label class="sr-soak-label">
              Drain Pool (${resistName} ${attrVal}${bonusDice ? ` + ${bonusDice} held back` : ''}):
              <input type="number" class="sr-drain-pool" value="${basePool}" min="1" max="30" style="width:55px"/>
            </label>
            ${spellPoolField}
            <label class="sr-soak-label">
              TN:
              <input type="number" class="sr-drain-tn" value="${drainTN}" min="2" max="30" style="width:55px"/>
            </label>
          </div>
          <div class="sr-soak-action">
            <button class="sr-drain-roll-btn" data-payload='${drainRollPayload}'>
              🎲 ${this.name}: Roll to Resist Drain
            </button>
          </div>
        </div>
      `,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /**
   * Handle click on "Roll to Resist Drain".
   */
  static async handleDrainRollClick(btn, physicalDice = false) {
    const payload   = JSON.parse(btn.dataset.payload);
    const card      = btn.closest('.sr-soak-card');
    const willDice  = parseInt(card.querySelector('.sr-drain-pool')?.value)       || 1;
    const spellDice = parseInt(card.querySelector('.sr-drain-spell-pool')?.value) || 0;
    const tn        = parseInt(card.querySelector('.sr-drain-tn')?.value)         || 2;
    const pool      = willDice + spellDice;

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const actor = game.actors.get(payload.actorId);
    if (!actor) return;

    if (spellDice > 0) await actor.spendSpellPool(spellDice);

    const effectiveTN = Math.max(2, tn);
    const label       = `⚡ ${actor.name} resists drain`;

    let dice, ones, glitch;
    if ((physicalDice = SR3EActor.physicalMode(physicalDice))) {
      const successes = await SR3EActor._promptPhysicalSuccesses(pool, effectiveTN, label);
      if (successes === null) { btn.disabled = false; btn.textContent = 'Roll Drain'; return; }
      dice = SR3EActor._buildPhysicalDice(pool, successes); ones = 0; glitch = false;
    } else {
      dice   = actor._rollWave(pool, effectiveTN, true);
      ones   = dice.filter(d => d.isOne).length;
      glitch = (pool > 0 && ones === pool);
    }

    await actor._postWaveCard({
      actorId:           payload.actorId,
      label,
      tn:                effectiveTN,
      pool,
      wave:              0,
      dice,
      ones,
      glitch,
      physicalDice,
      physicalSuccesses: physicalDice ? dice.filter(d => d.success).length : undefined,
      isWeaponRoll:      false,
      isSoakRoll:        false,
      isDrainRoll:       true,
      drainPayload:      payload,
    });
  }

  async rollInitiative(options = {}) {
    // --- Vehicle: VCR, RCD, or Auto initiative ---
    if (this.type === 'vehicle') {
      const controlMode = this.system.controlMode ?? '';
      const driverActId = this.system.driverActorId?.trim() ?? '';
      const pilotRating = this.system.attributes?.pilot?.base ?? 0;

      if (driverActId) {
        const rigger = game.actors.get(driverActId);
        if (rigger) {
          const d = rigger.system.derived ?? {};

          if (controlMode === 'vcr') {
            // VCR: Rigger's reaction BASE (no wired reflexes) + vcrLevel + woundMod, (1 + vcrLevel)d6
            let vcrLevel = 0;
            const activeVCRId = rigger.system.activeVCRItemId ?? '';
            if (activeVCRId) {
              const vcrItem = rigger.items.get(activeVCRId);
              if (vcrItem) vcrLevel = vcrItemRating(vcrItem);
            }
            if (!vcrLevel) {
              const vcrItem = rigger.items.find(isVCRItem);
              if (vcrItem) vcrLevel = vcrItemRating(vcrItem);
            }

            // Wired reflexes excluded in VCR — use reaction.base not reaction.value
            const wm          = rigger.system.woundMod ?? 0;
            const reactionBase = rigger.system.attributes?.reaction?.base ?? 0;
            // Simsense jamming on this drone lowers the jacked rigger's initiative (wound-like).
            const jam = SR3EActor._vehicleSimsenseMod(this);
            const base = reactionBase + wm + 2 * vcrLevel - jam;   // +2 Reaction per VCR level (SR3 p.301)
            const dice = 1 + vcrLevel;

            const rolls    = Array.from({ length: dice }, () => Math.floor(Math.random() * 6) + 1);
            const rolled   = rolls.reduce((s, r) => s + r, 0);
            const score    = base + rolled;
            const diceHtml = rolls.map(r => `<span class="sr-die ${r === 6 ? 'sr-hit' : ''}">${r}</span>`).join('');
            const wmPart  = wm !== 0 ? ` + wound (${wm})` : '';
            const vcrPart = ` + VCR ${vcrLevel}`;
            const jamPart = jam ? ` − Simsense jam (${jam})` : '';
            await ChatMessage.create({
              speaker: ChatMessage.getSpeaker({ actor: this }),
              content: `
                <div class="sr-roll-card">
                  <div class="sr-roll-header">⚡ Initiative — ${this.name}
                    <span style="font-size:11px;font-weight:normal;color:var(--sr-accent)"> VCR: ${rigger.name}</span>
                  </div>
                  <div class="sr-roll-meta">REA base ${reactionBase}${vcrPart}${wmPart}${jamPart} = ${base} base (${rigger.name}) + ${dice}d6</div>
                  <div class="sr-roll-dice">${diceHtml}</div>
                  <div class="sr-roll-result">Score: <strong>${score}</strong>
                    <span style="font-size:11px;color:var(--sr-muted)">(${base} + ${rolled})</span>
                  </div>
                </div>`,
              style: CONST.CHAT_MESSAGE_STYLES.ROLL,
            });
            return score;
          } else {
            // RCD: Rigger's Reaction + normal dice, no modifiers
            const base = d.initiative ?? 0;
            const dice = d.initiativeDice ?? 1;

            const rolls    = Array.from({ length: dice }, () => Math.floor(Math.random() * 6) + 1);
            const rolled   = rolls.reduce((s, r) => s + r, 0);
            const score    = base + rolled;
            const diceHtml = rolls.map(r => `<span class="sr-die ${r === 6 ? 'sr-hit' : ''}">${r}</span>`).join('');
            const reaVal  = rigger.system.attributes?.reaction?.value ?? 0;
            const wm      = rigger.system.woundMod ?? 0;
            const wmPart  = wm !== 0 ? ` + wound (${wm})` : '';
            await ChatMessage.create({
              speaker: ChatMessage.getSpeaker({ actor: this }),
              content: `
                <div class="sr-roll-card">
                  <div class="sr-roll-header">⚡ Initiative — ${this.name}
                    <span style="font-size:11px;font-weight:normal;color:var(--sr-green)"> RCD: ${rigger.name}</span>
                  </div>
                  <div class="sr-roll-meta">REA ${reaVal}${wmPart} = ${base} base (${rigger.name}) + ${dice}d6</div>
                  <div class="sr-roll-dice">${diceHtml}</div>
                  <div class="sr-roll-result">Score: <strong>${score}</strong>
                    <span style="font-size:11px;color:var(--sr-muted)">(${base} + ${rolled})</span>
                  </div>
                </div>`,
              style: CONST.CHAT_MESSAGE_STYLES.ROLL,
            });
            return score;
          }
        } else {
          ui.notifications.warn(`${this.name}: driver not found — rolling Auto instead.`);
        }
      }

      // Auto: Pilot rating base + 2d6
      const base     = pilotRating;
      const rolls    = [Math.floor(Math.random() * 6) + 1, Math.floor(Math.random() * 6) + 1];
      const rolled   = rolls[0] + rolls[1];
      const score    = base + rolled;
      const diceHtml = rolls.map(r => `<span class="sr-die ${r === 6 ? 'sr-hit' : ''}">${r}</span>`).join('');
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `
          <div class="sr-roll-card">
            <div class="sr-roll-header">⚡ Initiative — ${this.name}
              <span style="font-size:11px;font-weight:normal;color:var(--sr-gold)"> Auto</span>
            </div>
            <div class="sr-roll-meta">Pilot ${pilotRating} base + 2d6</div>
            <div class="sr-roll-dice">${diceHtml}</div>
            <div class="sr-roll-result">Score: <strong>${score}</strong>
              <span style="font-size:11px;color:var(--sr-muted)">(${base} + ${rolled})</span>
            </div>
          </div>`,
        style: CONST.CHAT_MESSAGE_STYLES.ROLL,
      });
      return score;
    }

    // --- Character / NPC initiative ---
    const d           = this.system.derived ?? {};
    const matrixMode  = this.system.matrixUserMode ?? '';
    const astralMode  = this.system.astralMode ?? '';
    const useMatrixHot    = matrixMode === 'VR-Hot';
    const useMatrixJacked = matrixMode === 'TRM' || matrixMode === 'AR' || matrixMode === 'VR-Cold';
    const useAstral       = astralMode === 'astral';

    let base, dice, modeNote;

    // VCR (jumped-in): rigger uses reaction BASE + VCR level (wired reflexes excluded).
    const vcrVehicle = game.actors?.find(a =>
      a.type === 'vehicle' &&
      a.system?.driverActorId === this.id &&
      a.system?.controlMode === 'vcr'
    );
    if (vcrVehicle) {
      let vcrLevel = 0;
      const activeVCRId = this.system.activeVCRItemId ?? '';
      if (activeVCRId) {
        const vcrItem = this.items.get(activeVCRId);
        if (vcrItem) vcrLevel = vcrItemRating(vcrItem);
      }
      if (!vcrLevel) {
        const vcrItem = this.items.find(isVCRItem);
        if (vcrItem) vcrLevel = vcrItemRating(vcrItem);
      }
      const wm = this.system.woundMod ?? 0;
      const reactionBase = this.system.attributes?.reaction?.base ?? 0;
      // Simsense jamming on the jumped-in drone lowers initiative (wound-like).
      const jam = SR3EActor._vehicleSimsenseMod(vcrVehicle);
      // SR3 p.301: each VCR level adds +2 Reaction and +1D6 while rigging.
      base = reactionBase + 2 * vcrLevel + wm - jam;
      dice = 1 + vcrLevel;
      modeNote = `<div class="sr-roll-meta" style="color:var(--sr-accent)">🎮 VCR Lv${vcrLevel} — REA base ${reactionBase}${vcrLevel ? ` + VCR ${vcrLevel}×2` : ''}${jam ? ` − Simsense jam (${jam})` : ''} (SR3 p.301)</div>`;
    } else if (this.getFlag?.('The2ndChumming3e', 'isSpirit')) {
      // Spirits (SR3 pp.267–269): physical Force + n + 1D6, astral Force + 20 + 1D6.
      const f = this.flags?.The2ndChumming3e ?? {};
      const astral = useAstral;
      base = (astral ? f.initAstral : f.initPhysical) ?? ((f.force ?? 1) + (astral ? 20 : 10));
      dice = 1;
      modeNote = `<div class="sr-roll-meta" style="color:#c070f5">✦ Spirit Init (${astral ? 'astral' : 'physical'}) — ${base} + 1D6 (SR3 p.267)</div>`;
    } else if (useAstral) {
      // Astral initiative: Intelligence + 20 + 1d6
      const intel = this.system.attributes?.intelligence?.value ?? 0;
      base = intel + 20;
      dice = 1;
      modeNote = `<div class="sr-roll-meta" style="color:#c070f5">✦ Astral Init — INT ${intel} + 20</div>`;
    } else if ((() => { try { return game.settings.get('The2ndChumming3e', 'matrixRuleset') === 'orthodox'; } catch { return false; } })()
              && (this.system.orthodoxRunState?.currentHostId ?? '') !== '') {
      // Orthodox SR3: decker jacked in uses reaction BASE + ResponseIncrease×2 + (1+Response)d6
      // Wired reflexes excluded while jacked in.
      const wm = this.system.woundMod ?? 0;
      const mi = this.orthoMatrixInit();
      base = mi.reaction + wm;
      dice = mi.dice;
      modeNote = `<div class="sr-roll-meta" style="color:var(--sr-accent)">💻 Orthodox Matrix Init — ${mi.srcName} ${mi.src}${mi.resp ? ` + Response ${mi.resp}×2` : ''}${mi.dni ? ' + 2 (hot ASIST, pure DNI)' : ''} (SR3 p.223; MTX 18)</div>`;
    } else if (useMatrixHot) {
      // VR-Hot: (base Reaction + woundMod + Response×2) + (1+Response)d6
      // Wired reflexes excluded — use reaction.base, not reaction.value
      const wm           = this.system.woundMod ?? 0;
      const reactionBase = this.system.attributes?.reaction?.base ?? 0;
      const deckId       = this.system.equippedCyberdeck ?? '';
      const deck         = deckId ? this.items.get(deckId) : null;
      const response     = deck?.system?.attributes?.response?.base ?? 0;
      base = reactionBase + wm + (response * 2);
      dice = 1 + response;
      modeNote = `<div class="sr-roll-meta" style="color:var(--sr-accent)">💻 VR-Hot Init — REA ${reactionBase} + Response ${response}×2</div>`;
    } else if (useMatrixJacked) {
      // TRM / AR / VR-Cold: normal meat-world Initiative (wired reflexes etc. apply);
      // Response does not (Matrix Defragged p.10).
      base = d.initiative ?? 0;
      dice = d.initiativeDice ?? 1;
      modeNote = `<div class="sr-roll-meta" style="color:var(--sr-accent)">🔌 Matrix Init (${matrixMode})</div>`;
    } else {
      base = d.initiative     ?? 0;
      dice = d.initiativeDice ?? 1;
      modeNote = '';
    }

    const woundMod = this.system.woundMod ?? 0;
    const woundNote = (woundMod < 0 && !useAstral && !useMatrixHot)
      ? `<div class="sr-roll-meta" style="color:var(--sr-amber)">Wound −${-woundMod}: reaction ${base - woundMod} → ${base} base</div>`
      : '';

    let score;
    let cardContent;

    if (SR3EActor.physicalMode(options.physicalDice)) {
      let entered = null;
      await foundry.applications.api.DialogV2.wait({
        window: { title: `⚡ Initiative — ${this.name}` },
        content: `
          <div style="padding:8px 0">
            <p style="margin-bottom:8px">${base} base + ${dice}d6 — roll your dice then enter the total.</p>
            <label style="display:flex;align-items:center;gap:8px">
              Score:
              <input type="number" id="init-score" value="${base}" min="0" max="99"
                     style="width:60px" autofocus/>
            </label>
          </div>`,
        buttons: [
          { label: 'Confirm', action: 'confirm', default: true,
            callback: (_e, _b, dlg) => { entered = parseInt(dlg.element.querySelector('#init-score')?.value) || base; } },
          { label: 'Cancel', action: 'cancel' },
        ],
      });
      if (entered === null) return null;
      score = entered;
      cardContent = `
        <div class="sr-roll-card">
          <div class="sr-roll-header">⚡ Initiative — ${this.name}</div>
          <div class="sr-roll-meta">${base} base + ${dice}d6</div>
          ${woundNote}
          ${modeNote}
          <div class="sr-roll-dice"><span class="sr-die sr-hit" title="Physical dice">📋 ${score}</span></div>
          <div class="sr-roll-result">Score: <strong>${score}</strong></div>
        </div>`;
    } else {
      const rolls = Array.from({ length: dice }, () => Math.floor(Math.random() * 6) + 1);
      const initiativeRoll = rolls.reduce((sum, r) => sum + r, 0);
      score = base + initiativeRoll;
      const diceHtml = rolls.map(r =>
        `<span class="sr-die ${r === 6 ? 'sr-hit' : ''}" title="${r}">${r}</span>`
      ).join('');
      cardContent = `
        <div class="sr-roll-card">
          <div class="sr-roll-header">⚡ Initiative — ${this.name}</div>
          <div class="sr-roll-meta">${base} base + ${dice}d6</div>
          ${woundNote}
          ${modeNote}
          <div class="sr-roll-dice">${diceHtml}</div>
          <div class="sr-roll-result">
            Score: <strong>${score}</strong>
            <span style="font-size:11px;color:var(--sr-muted)">(${base} + ${initiativeRoll})</span>
          </div>
        </div>`;
    }

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: cardContent,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });

    return score;
  }

  /**
   * Dispel a spell: roll Sorcery vs TN=Force, report successes vs original cast hits,
   * then post a drain card for the dispeller.
   */
  async rollDispel() {
    const magicBase = this.system.attributes?.magic?.base ?? 0;
    if (magicBase <= 0) {
      ui.notifications.warn(`${this.name} is not Awakened (Magic attribute is 0).`);
      return null;
    }

    // Find Sorcery skill and check Dispelling specialisation
    const sorcerySkill  = this.items.find(i => isActiveSkillItem(i) && /sorcery/i.test(i.name));
    const sorceryRating = sorcerySkill?.system?.rating ?? 0;
    const sorcerySpec   = sorcerySkill?.system?.specialisation ?? '';
    const hasDispelSpec = /dispel/i.test(sorcerySpec);

    // Dialog: gather spell info
    let force = null, originalSuccesses = null, drainCode = '', cancelled = true;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name} — Dispel Spell` },
      content: `
        <p>Enter the details of the spell you are dispelling.</p>
        <div style="font-size:12px;margin-bottom:8px">
          Sorcery dice:
          <strong>${hasDispelSpec
            ? `${sorceryRating} <span style="color:var(--sr-accent)">(${sorceryRating + 2})</span> — Dispelling spec`
            : (sorceryRating || '(none)')
          }</strong>
        </div>
        <div style="display:grid;grid-template-columns:auto 1fr;align-items:center;gap:8px 12px">
          <label>Force:</label>
          <input type="number" id="dispel-force" value="4" min="1" max="99" style="width:70px"/>
          <label>Original Successes:</label>
          <input type="number" id="dispel-orig" value="1" min="0" max="99" style="width:70px"/>
          <label>Drain Code:</label>
          <input type="text" id="dispel-drain" value="" placeholder="e.g. (F/2)S" style="width:120px"/>
        </div>
      `,
      buttons: [
        {
          label: 'Roll Dispel',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dialog) => {
            cancelled           = false;
            force               = Math.max(1, parseInt(dialog.element.querySelector('#dispel-force')?.value) || 1);
            originalSuccesses   = Math.max(0, parseInt(dialog.element.querySelector('#dispel-orig')?.value) || 0);
            drainCode           = dialog.element.querySelector('#dispel-drain')?.value?.trim() ?? '';
          }
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (cancelled || force === null) return null;

    const specBonus   = hasDispelSpec ? 2 : 0;
    const sorceryDice = Math.max(0, sorceryRating + specBonus);

    const intVal  = this.system.attributes?.intelligence?.base ?? 0;
    const wilVal  = this.system.attributes?.willpower?.base    ?? 0;
    const spBase  = Math.max(0, Math.floor((intVal + wilVal + magicBase) / 3));
    const spTotal   = spBase + (this.system.spellPoolMod ?? 0);
    const spSpent   = this.system.spellPoolSpent ?? 0;
    const availSpell = Math.max(0, spTotal - spSpent);

    let spellDice = 0;
    if (availSpell > 0) {
      await foundry.applications.api.DialogV2.wait({
        window: { title: `${this.name} — Spell Pool (Dispel)` },
        content: `
          <p>Allocate Spell Pool dice to the dispel roll.</p>
          <p style="font-size:11px;color:var(--sr-muted)">Available: <strong>${availSpell}</strong> dice (0 = none)</p>
          <input type="number" id="dispel-spell-dice" min="0" max="${availSpell}" value="0" style="width:80px"/>
        `,
        buttons: [
          {
            label: 'Confirm',
            action: 'confirm',
            default: true,
            callback: (_e, _b, dialog) => {
              spellDice = Math.min(availSpell, Math.max(0, parseInt(dialog.element.querySelector('#dispel-spell-dice')?.value) || 0));
            }
          },
          { label: 'Skip', action: 'skip' },
        ],
      });
      if (spellDice > 0) await this.spendSpellPool(spellDice);
    }

    const pool = Math.max(1, sorceryDice + spellDice);
    // Remaining spell pool for drain resist (spent is now updated)
    const spellPoolForDrain = Math.max(0, spTotal - (this.system.spellPoolSpent ?? 0));

    const sorceryLabel = hasDispelSpec
      ? `Sorcery ${sorceryRating} (${sorceryRating + 2}) — Dispelling`
      : `Sorcery ${sorceryRating}`;
    const label = `✦ ${this.name} — Dispel [F${force}] ${sorceryLabel}`;

    // Drain is Physical if Force > Magic attribute (same rule as casting)
    const drainIsPhysical = force > magicBase;

    return this.rollPool(pool, force, label, {
      isDispelRoll:  true,
      dispelContext: {
        actorId:          this.id,
        force,
        originalSuccesses,
        drainCode,
        drainIsPhysical,
        sorceryRating,
        spellPoolForDrain,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // BANISHING
  // ---------------------------------------------------------------------------

  async rollBanish() {
    const magicBase = this.system.attributes?.magic?.base ?? 0;
    if (magicBase <= 0) {
      ui.notifications.warn(`${this.name} is not Awakened (Magic attribute is 0).`);
      return null;
    }

    // Find spirits in the active combat tracker
    const spiritCombatants = (game.combat?.combatants ?? [])
      .map(c => c.actor)
      .filter(a => a && a.getFlag('The2ndChumming3e', 'isSpirit'));
    if (!spiritCombatants.length) {
      ui.notifications.warn('No spirits found in the active combat tracker.');
      return null;
    }

    // Spirit selection (auto-pick if only one)
    let spirit = spiritCombatants.length === 1 ? spiritCombatants[0] : null;
    if (!spirit) {
      const opts = spiritCombatants
        .map(s => `<option value="${s.id}">${s.name} [F${s.getFlag('The2ndChumming3e', 'force') ?? '?'}]</option>`)
        .join('');
      let cancelled = true;
      let spiritId = '';
      await foundry.applications.api.DialogV2.wait({
        window: { title: `${this.name} — Banish Spirit` },
        content: `<p>Select the spirit to banish:</p><select id="ban-spirit" style="width:100%">${opts}</select>`,
        buttons: [
          { label: 'Select', action: 'ok', default: true,
            callback: (_e, _b, dialog) => { cancelled = false; spiritId = dialog.element.querySelector('#ban-spirit')?.value; } },
          { label: 'Cancel', action: 'cancel' },
        ],
      });
      if (cancelled) return null;
      spirit = game.actors.get(spiritId);
      if (!spirit) return null;
    }

    const spiritForce  = spirit.getFlag('The2ndChumming3e', 'force') ?? 4;
    const isSummoner   = spirit.getFlag('The2ndChumming3e', 'conjurerId') === this.id;
    const tempLoss     = this.getFlag('The2ndChumming3e', 'tempMagicLoss') ?? 0;
    const effectiveMagic = Math.max(1, magicBase - tempLoss);

    // Conjuring skill
    const conjSkill   = this.items.find(i => isActiveSkillItem(i) && /conjuring/i.test(i.name));
    const conjRating  = conjSkill?.system?.rating ?? 0;
    const charisma    = this.system.attributes?.charisma?.base ?? 0;

    // Build dialog
    const poolPreview = conjRating + (isSummoner ? charisma : 0);
    let cancelled = true, conjDice = conjRating, chaDice = isSummoner ? charisma : 0;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name} — Banish ${spirit.name}` },
      content: `
        <p style="font-size:12px;color:var(--sr-muted);margin-bottom:8px">
          Banishing: Conjuring vs TN = Force (${spiritForce}). Spirit resists with Force vs TN = your Magic (${effectiveMagic}${tempLoss > 0 ? `, reduced by ${tempLoss} this combat` : ''}).
        </p>
        <div style="display:grid;grid-template-columns:auto 1fr;align-items:center;gap:6px 12px">
          <label>Conjuring dice:</label>
          <input type="number" id="ban-conj" value="${conjRating}" min="0" max="99" style="width:70px"/>
          ${isSummoner ? `
          <label>Charisma dice (you are the summoner):</label>
          <input type="number" id="ban-cha" value="${charisma}" min="0" max="99" style="width:70px"/>` : ''}
        </div>`,
      buttons: [
        { label: 'Roll Banish', action: 'ok', default: true,
          callback: (_e, _b, dialog) => {
            cancelled = false;
            conjDice  = Math.max(0, parseInt(dialog.element.querySelector('#ban-conj')?.value) || 0);
            chaDice   = isSummoner ? Math.max(0, parseInt(dialog.element.querySelector('#ban-cha')?.value) || 0) : 0;
          } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (cancelled) return null;

    const pool  = Math.max(1, conjDice + chaDice);
    const parts = [`Conjuring ${conjDice}`];
    if (chaDice > 0) parts.push(`CHA ${chaDice} (summoner bonus)`);
    const label = `🌀 ${this.name} — Banish ${spirit.name} [F${spiritForce}] — ${parts.join(' + ')}`;

    return this.rollPool(pool, spiritForce, label, {
      isBanishingRoll: true,
      banishContext: {
        banisherActorId: this.id,
        spiritActorId:   spirit.id,
        spiritLabel:     spirit.name,
        spiritForce,
        effectiveMagic,
        isSummoner,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // ASTRAL COMBAT
  // ---------------------------------------------------------------------------

  async rollAstralCombat(options = {}) {
    const magicBase = this.system.attributes?.magic?.base ?? 0;
    if (magicBase <= 0) {
      ui.notifications.warn(`${this.name} is not Awakened and cannot initiate astral combat.`);
      return null;
    }

    const _getAstralInfo = (actor) => {
      const cha        = actor.system.attributes?.charisma?.base   ?? 1;
      const astralPool = actor.system.derived?.availableAstralPool ?? 0;

      // Damage: armed if active weapon focus, unarmed otherwise
      const weaponFocus = actor.items.find(i =>
        i.type === 'melee' && (i.system.isFocus ?? false) && (i.system.focusActive ?? false)
      );
      let rawDamage;
      if (weaponFocus) {
        const focusBase = SR3EItem.parseDamageCode(weaponFocus.system.damage ?? '', actor);
        if (focusBase) {
          rawDamage = `${cha + focusBase.power}${focusBase.level}`;
        } else {
          rawDamage = `${cha}M`; // fallback if focus has no damage code
        }
      } else {
        rawDamage = `${cha}M`;
      }

      // Armed: astral combat uses the same Armed Combat skill resolution as physical melee
      // (matching the focus's weapon category) — Sorcery has nothing to do with it.
      if (weaponFocus) {
        const meleeInfo = SR3EItem._buildMeleePoolInfo(actor, weaponFocus);
        return {
          skillName: meleeInfo.skillName,
          skillDice: meleeInfo.skillDice,
          isDefault: meleeInfo.isDefault,
          rawDamage,
          astralPool: meleeInfo.isDefault ? 0 : astralPool,
        };
      }

      // Unarmed: Unarmed Combat (incl. Martial Arts) OR Sorcery w/ Astral Combat specialisation
      // substitutes for it — use whichever gives more dice. Only default if the actor has neither.
      const unarmedCandidates = actor.items.filter(i =>
        isActiveSkillItem(i) && (i.name === 'Unarmed Combat' || isMartialArtSkill(i))
      );
      const bestUnarmed = unarmedCandidates.length
        ? unarmedCandidates.reduce((best, s) => (s.system.rating ?? 0) > (best.system.rating ?? 0) ? s : best)
        : null;
      const unarmedDice = bestUnarmed ? (bestUnarmed.system.rating ?? 0) : null;

      const sorcery = actor.items.find(i => isActiveSkillItem(i) && i.name.toLowerCase() === 'sorcery');
      let sorceryDice = null;
      let sorceryLabel = 'Sorcery';
      if (sorcery) {
        const rating  = sorcery.system.rating ?? sorcery.system.skillRating ?? 1;
        const hasSpec = (sorcery.system.specialisation ?? '').toLowerCase() === 'astral combat'
          || (sorcery.system.specialisations ?? []).some(sp => (sp.name ?? '').toLowerCase() === 'astral combat');
        sorceryDice  = hasSpec ? rating + 2 : rating;
        sorceryLabel = hasSpec ? 'Sorcery (Astral Combat spec)' : 'Sorcery';
      }

      if (unarmedDice != null || sorceryDice != null) {
        const useSorcery = sorceryDice != null && (unarmedDice == null || sorceryDice > unarmedDice);
        return {
          skillName: useSorcery ? sorceryLabel : bestUnarmed.name,
          skillDice: useSorcery ? sorceryDice : unarmedDice,
          isDefault: false,
          rawDamage,
          astralPool,
        };
      }

      // No Unarmed Combat and no Sorcery — defaulting (resolved interactively below).
      return {
        skillName:    'Unarmed Combat (defaulting)',
        skillDice:    Math.max(1, actor.system.attributes?.strength?.base ?? 1),
        isDefault:    true,
        defaultTnMod: 0,
        rawDamage,
        astralPool:   0,
      };
    };

    const atkInfo     = _getAstralInfo(this);
    const targetActor = await SR3EItem._promptTarget(this);
    if (!targetActor) return null;

    const defInfo = _getAstralInfo(targetActor);

    // SR3 Default Table — either side may lack a usable skill. Prompt each defaulter (attacker first).
    const _applyAstralDefault = async (info, dActor, who) => {
      if (!info.isDefault) return true;
      const def = await SR3EItem.promptDefaultChoice(dActor, {
        linkedAttr: 'strength',
        title:      `Defaulting — ${dActor.name} (${who})`,
        message:    `${dActor.name} has no <strong>Unarmed Combat</strong> or <strong>Sorcery</strong> skill — choose how to default:`,
        skillName:  'Unarmed Combat',
      });
      if (!def) return false;   // cancelled
      info.skillDice    = def.pool;
      info.skillName    = def.label;
      info.defaultTnMod = def.tnMod;
      info.astralPool   = def.allowPool ? (dActor.system.derived?.availableAstralPool ?? 0) : 0;
      return true;
    };
    if (!await _applyAstralDefault(atkInfo, this, 'attacker'))         return null;
    if (!await _applyAstralDefault(defInfo, targetActor, 'defender'))  return null;

    const atkTN = 4 + (atkInfo.defaultTnMod ?? 0);   // defaulting TN modifier
    const defTN = 4 + (defInfo.defaultTnMod ?? 0);

    await SR3EActor.postAstralCard({
      attackerActorId: this.id,
      defenderActorId: targetActor.id,
      atkSkillName:    atkInfo.skillName,
      atkSkillDice:    atkInfo.skillDice,
      atkIsDefault:    atkInfo.isDefault,
      atkAstralPool:   atkInfo.astralPool,
      atkRawDamage:    atkInfo.rawDamage,
      atkTN,
      defSkillName:    defInfo.skillName,
      defSkillDice:    defInfo.skillDice,
      defIsDefault:    defInfo.isDefault,
      defAstralPool:   defInfo.astralPool,
      defRawDamage:    defInfo.rawDamage,
      defTN,
    });
  }

  static async postAstralCard(ctx) {
    const atk = game.actors.get(ctx.attackerActorId);
    const def = game.actors.get(ctx.defenderActorId);
    if (!atk || !def) return;

    const payload = JSON.stringify(ctx).replace(/'/g, '&#39;');

    const _corner = (name, skillName, skillDice, isDefault, rawDamage, astralPool, tn, poolClass, tnClass, dmgClass) => `
      <div class="sr-melee-corner sr-astral-corner">
        <div class="sr-melee-name">${name}</div>
        <div class="sr-astral-skill-line">
          ${isDefault
            ? `<span style="color:var(--sr-amber)">${skillName} (${skillDice})</span>`
            : `${skillName} (${skillDice})`}
        </div>
        <div class="sr-astral-field-row">
          <label class="sr-astral-field-label">Damage</label>
          <input type="text" class="${dmgClass} sr-astral-input" value="${rawDamage}" style="width:60px"/>
        </div>
        <div class="sr-astral-field-row">
          <span class="sr-astral-field-label">Charisma dice</span>
          <strong class="sr-astral-field-value">${skillDice}</strong>
        </div>
        <div class="sr-astral-field-row">
          <label class="sr-astral-field-label">+ Astral Pool (avail. ${astralPool})</label>
          <input type="number" class="${poolClass} sr-astral-input" value="0" min="0" max="${astralPool}"/>
        </div>
        <div class="sr-astral-field-row">
          <label class="sr-astral-field-label">TN</label>
          <input type="number" class="${tnClass} sr-astral-input" value="${tn}" min="2" max="30"/>
        </div>
      </div>`;

    await ChatMessage.create({
      speaker: { alias: 'Astral Combat' },
      content: `
        <div class="sr-roll-card sr-melee-card">
          <div class="sr-roll-header">✦ ASTRAL COMBAT — ${atk.name} vs ${def.name}</div>
          <div class="sr-melee-boxing">
            ${_corner(atk.name, ctx.atkSkillName, ctx.atkSkillDice, ctx.atkIsDefault, ctx.atkRawDamage,
                      ctx.atkAstralPool, ctx.atkTN, 'sr-astral-atk-pool', 'sr-astral-atk-tn', 'sr-astral-atk-damage')}
            <div class="sr-melee-vs">VS</div>
            ${_corner(def.name, ctx.defSkillName, ctx.defSkillDice, ctx.defIsDefault, ctx.defRawDamage,
                      ctx.defAstralPool, ctx.defTN, 'sr-astral-def-pool', 'sr-astral-def-tn', 'sr-astral-def-damage')}
          </div>
          <div style="margin:8px 0 4px;font-size:11px;color:var(--sr-muted)">
            <label style="display:flex;align-items:center;gap:6px">
              <input type="checkbox" class="sr-astral-physical-dmg"/>
              Physical Damage (unchecked = Stun)
            </label>
          </div>
          <div class="sr-soak-action">
            <button class="sr-astral-roll-btn" data-payload='${payload}'>✦ Roll!</button>
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async handleAstralRoll(btn, physicalDice = false) {
    const ctx  = JSON.parse(btn.dataset.payload);
    const card = btn.closest('.sr-melee-card');

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const atkAstralPool = parseInt(card.querySelector('.sr-astral-atk-pool')?.value) || 0;
    const defAstralPool = parseInt(card.querySelector('.sr-astral-def-pool')?.value) || 0;
    const atkPool       = Math.max(1, (ctx.atkSkillDice ?? 1) + atkAstralPool);
    const defPool       = Math.max(1, (ctx.defSkillDice ?? 1) + defAstralPool);
    const atkTN         = Math.max(2, parseInt(card.querySelector('.sr-astral-atk-tn')?.value) || 4);
    const defTN         = Math.max(2, parseInt(card.querySelector('.sr-astral-def-tn')?.value) || 4);
    const atkRawDamage  = card.querySelector('.sr-astral-atk-damage')?.value.trim() || ctx.atkRawDamage;
    const defRawDamage  = card.querySelector('.sr-astral-def-damage')?.value.trim() || ctx.defRawDamage;
    const isPhysical    = card.querySelector('.sr-astral-physical-dmg')?.checked ?? false;

    const atkActor = game.actors.get(ctx.attackerActorId);
    const defActor = game.actors.get(ctx.defenderActorId);
    if (atkAstralPool > 0 && atkActor) await atkActor.spendAstralPool(atkAstralPool);
    if (defAstralPool > 0 && defActor) await defActor.spendAstralPool(defAstralPool);

    const atk = game.actors.get(ctx.attackerActorId);
    const def = game.actors.get(ctx.defenderActorId);
    if (!atk || !def) return;

    let atkDice, defDice;
    if ((physicalDice = SR3EActor.physicalMode(physicalDice))) {
      const atkSuccesses = await SR3EActor._promptPhysicalSuccesses(atkPool, atkTN, `✦ ${atk.name} — Astral Combat`);
      if (atkSuccesses === null) { btn.disabled = false; btn.textContent = 'Roll!'; return; }
      const defSuccesses = await SR3EActor._promptPhysicalSuccesses(defPool, defTN, `✦ ${def.name} — Astral Combat`);
      if (defSuccesses === null) { btn.disabled = false; btn.textContent = 'Roll!'; return; }
      atkDice = SR3EActor._buildPhysicalDice(atkPool, atkSuccesses);
      defDice = SR3EActor._buildPhysicalDice(defPool, defSuccesses);
    } else {
      // Each side rolls its own 💥 explosions; the result posts once both are finished.
      atkDice = atk._rollWave(atkPool, atkTN, true);
      defDice = def._rollWave(defPool, defTN, true);
    }

    const atkOnes   = atkDice.filter(d => d.isOne).length;
    const defOnes   = defDice.filter(d => d.isOne).length;
    const atkGlitch = (atkPool > 0 && atkOnes === atkPool);
    const defGlitch = (defPool > 0 && defOnes === defPool);

    const astralCtx = { ...ctx, atkPool, atkTN, defPool, defTN, atkRawDamage, defRawDamage, isPhysical };
    const astralOpp = { kind: 'astral', id: foundry.utils.randomID(), ctx: astralCtx };

    await atk._postWaveCard({
      actorId: atk.id, label: `✦ ${atk.name} — Astral Combat`,
      tn: atkTN, pool: atkPool, wave: 0,
      dice: atkDice, ones: atkOnes, glitch: atkGlitch,
      physicalDice, physicalSuccesses: physicalDice ? atkDice.filter(d => d.success).length : undefined,
      isWeaponRoll: false, isMeleeAtk: true, meleeCtx: astralCtx,
      opposed: { ...astralOpp, side: 'atk' },
    });

    await def._postWaveCard({
      actorId: def.id, label: `✦ ${def.name} — Astral Combat`,
      tn: defTN, pool: defPool, wave: 0,
      dice: defDice, ones: defOnes, glitch: defGlitch,
      physicalDice, physicalSuccesses: physicalDice ? defDice.filter(d => d.success).length : undefined,
      isWeaponRoll: false, isMeleeDef: true, meleeCtx: astralCtx,
      opposed: { ...astralOpp, side: 'def' },
    });
    // The result card is posted by _maybeResolveOpposed once both sides are finished.
  }

  static async _postAstralResult(ctx, atkDice, defDice) {
    const atkSuccesses = atkDice.filter(d => d.success).length;
    const defSuccesses = defDice.filter(d => d.success).length;
    const net          = Math.abs(atkSuccesses - defSuccesses);

    const atk = game.actors.get(ctx.attackerActorId);
    const def = game.actors.get(ctx.defenderActorId);

    let resultHtml;

    if (atkSuccesses === 0 && defSuccesses === 0) {
      resultHtml = `
        <div class="sr-melee-result sr-melee-tie">
          🤝 0 vs 0 — neither side lands a blow.
        </div>`;
    } else {
      // Astral combat uses the melee rules: ties go to the attacker (SR3 p.123, p.174).
      const winnerIsAtk = atkSuccesses >= defSuccesses;
      const winner      = winnerIsAtk ? atk : def;
      const loser       = winnerIsAtk ? def : atk;
      const winnerName  = winner?.name ?? 'Winner';
      const loserName   = loser?.name  ?? 'Loser';

      const winnerCha    = winner?.system?.attributes?.charisma?.base ?? 1;
      const isStun       = !(ctx.isPhysical ?? false);
      const winnerRaw    = winnerIsAtk ? (ctx.atkRawDamage || `${winnerCha}M`) : (ctx.defRawDamage || `${winnerCha}M`);
      const baseDamage   = SR3EItem.parseDamageCode(winnerRaw, winner) ?? { power: winnerCha, level: 'M', isStun: false };
      const staged       = SR3EItem.stageDamage(baseDamage, net);
      const finalIsStun  = isStun ?? staged.isStun;
      const trackLabel   = finalIsStun ? 'Stun' : 'Physical';

      const stagingHtml = `<div class="sr-staging-result">📊 ${winnerRaw} + ${net} net hit${net !== 1 ? 's' : ''} → <strong>${staged.power}${staged.level} ${trackLabel}</strong></div>`;

      const soakPayload = JSON.stringify({
        actorId:         loser?.id,
        attackerActorId: winner?.id,
        winnerCha,
        stagedPower:     staged.power,
        stagedLevel:     staged.level,
        isStun:          finalIsStun,
      }).replace(/'/g, '&#39;');

      const soakBtn = `
        <div class="sr-soak-action">
          <button class="sr-astral-soak-btn" data-payload='${soakPayload}'>
            🛡 ${loserName}: Resist Damage (Astral)
          </button>
        </div>`;

      resultHtml = `
        <div class="sr-melee-result sr-melee-win">
          ✦ ${winnerName} wins! ${atkSuccesses} vs ${defSuccesses} (net ${net})
        </div>
        ${stagingHtml}
        ${soakBtn}`;
    }

    await ChatMessage.create({
      speaker: { alias: 'Astral Result' },
      content: `
        <div class="sr-roll-card sr-melee-card">
          <div class="sr-roll-header">✦ ${atk?.name ?? ''} vs ${def?.name ?? ''} — Astral Result</div>
          ${resultHtml}
          ${SR3EActor._opposedKarmaHtml('astral', ctx, atkDice, defDice)}
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async postAstralSoakCard(actorId, payload) {
    const actor = game.actors.get(actorId);
    if (!actor) return;
    return actor._postAstralSoakCard(payload);
  }

  async _postAstralSoakCard(payload) {
    const { stagedPower, stagedLevel, isStun, winnerCha } = payload;
    const trackLabel = isStun ? 'Stun' : 'Physical';

    this.prepareDerivedData();
    const wilAttr = this.system.attributes?.willpower;
    const wilVal  = Math.max(wilAttr?.value ?? 0, wilAttr?.base ?? 0, 1);
    // TN = Power of the attack — must reflect any weapon-focus bonus baked into stagedPower,
    // not just the winner's raw Charisma (which ignores that bonus entirely).
    const soakTN  = Math.max(2, stagedPower ?? winnerCha);

    const soakPayload = JSON.stringify({
      actorId:         this.id,
      attackerActorId: payload.attackerActorId,
      stagedPower,
      stagedLevel,
      isStun,
      winnerCha,
    }).replace(/'/g, '&#39;');

    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `
        <div class="sr-roll-card sr-astral-soak-card">
          <div class="sr-roll-header">✦ ${this.name} — Resist Astral Damage</div>
          <div class="sr-roll-meta">
            Incoming: <strong>${stagedPower}${stagedLevel} ${trackLabel}</strong>
          </div>
          <div class="sr-soak-fields">
            <label class="sr-soak-label">
              Resist Pool — Willpower / Astral Body (${wilVal}):
              <input type="number" class="sr-astral-soak-pool" value="${wilVal}" min="1" max="30" style="width:55px"/>
            </label>
            <label class="sr-soak-label">
              TN (Power of the attack — ${soakTN}):
              <input type="number" class="sr-astral-soak-tn" value="${soakTN}" min="2" max="30" style="width:55px"/>
            </label>
          </div>
          <div class="sr-soak-action">
            <button class="sr-astral-soak-roll-btn" data-payload='${soakPayload}'>
              🎲 ${this.name}: Roll to Resist (Astral)
            </button>
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async handleAstralSoakRoll(btn, physicalDice = false) {
    const payload = JSON.parse(btn.dataset.payload);
    const card    = btn.closest('.sr-astral-soak-card');
    const pool    = parseInt(card.querySelector('.sr-astral-soak-pool')?.value) || 1;
    const tn      = parseInt(card.querySelector('.sr-astral-soak-tn')?.value)   || 2;

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const actor = game.actors.get(payload.actorId);
    if (!actor) return;

    const effectiveTN = Math.max(2, tn);
    const label       = `✦ ${actor.name} resists astral damage`;

    let dice, ones, glitch;
    if ((physicalDice = SR3EActor.physicalMode(physicalDice))) {
      const successes = await SR3EActor._promptPhysicalSuccesses(pool, effectiveTN, label);
      if (successes === null) { btn.disabled = false; btn.textContent = 'Roll to Resist'; return; }
      dice = SR3EActor._buildPhysicalDice(pool, successes); ones = 0; glitch = false;
    } else {
      dice   = actor._rollWave(pool, effectiveTN, true);
      ones   = dice.filter(d => d.isOne).length;
      glitch = (pool > 0 && ones === pool);
    }

    await actor._postWaveCard({
      actorId:           payload.actorId,
      label,
      tn:                effectiveTN,
      pool,
      wave:              0,
      dice,
      ones,
      glitch,
      physicalDice,
      physicalSuccesses: physicalDice ? dice.filter(d => d.success).length : undefined,
      isWeaponRoll:      false,
      isSoakRoll:        true,
      soakPayload:       payload,
    });
  }

  // ---------------------------------------------------------------------------
  // ASSENSING
  // ---------------------------------------------------------------------------

  static async _postAssensingResult(successes, tn, actorName, { actorId = null, auraBonus = null, auraSuccesses = null } = {}) {
    const _li = text => `<li class="sr-assen-item">${text}</li>`;

    const TIER_1_2 = `
      <ul class="sr-assen-list">
        ${_li('The general state of the subject\'s health (healthy, injured, ill, etc.) along with the presence or absence of cyberware implants.')}
        ${_li('The subject\'s general emotional state or impression.')}
        ${_li('The class of a magical subject (fire elemental, manipulation spell, power focus, and so on).')}
        ${_li('Whether the subject is mundane or Awakened.')}
        ${_li('If you have seen the subject\'s aura before, you will recognise it regardless of physical disguises or alterations.')}
      </ul>`;

    const TIER_3_4_EXTRA = `
      <ul class="sr-assen-list sr-assen-extra">
        ${_li('Whether the subject\'s Essence and Magic Attribute are higher, lower, or equal to your own.')}
        ${_li('The general location of any implants.')}
        ${_li('A general diagnosis for any maladies (diseases or toxins) the subject suffers from.')}
        ${_li('The subject\'s <em>exact</em> emotional state or impression.')}
        ${_li('Whether the subject\'s Force is higher, lower, or equal to your Magic Attribute.')}
        ${_li('Any astral signatures present on the subject.')}
      </ul>`;

    const TIER_5_EXTRA = `
      <ul class="sr-assen-list sr-assen-extra">
        ${_li('The <strong>exact</strong> Essence, Magic Attribute, and Force of the subject.')}
        ${_li('The exact location of any implants.')}
        ${_li('An accurate diagnosis of any disease or toxin the subject suffers from.')}
        ${_li('The general cause of any emotional impression (a murder, a riot, a religious ceremony, and so on).')}
        ${_li('The general cause of any astral signature (combat spell, hearth spirit, and so on).')}
      </ul>`;

    let tierLabel, tierClass, bodyHtml;

    if (successes === 0) {
      tierLabel = 'No Information';
      tierClass = 'sr-assen-tier-fail';
      bodyHtml  = `
        <p class="sr-assen-fail-text">You learn nothing from this assensing attempt.</p>
        <p class="sr-assen-retry">💡 You may try again with a TN+2 penalty (retry at TN ${tn + 2}).</p>`;
    } else if (successes <= 2) {
      tierLabel = `${successes} Success${successes > 1 ? 'es' : ''} — Basic Reading`;
      tierClass = 'sr-assen-tier-low';
      bodyHtml  = TIER_1_2;
    } else if (successes <= 4) {
      tierLabel = `${successes} Successes — Detailed Reading`;
      tierClass = 'sr-assen-tier-mid';
      bodyHtml  = TIER_1_2 + `<div class="sr-assen-also">Additionally:</div>` + TIER_3_4_EXTRA;
    } else {
      tierLabel = `${successes} Successes — Full Aura Read`;
      tierClass = 'sr-assen-tier-high';
      bodyHtml  = TIER_1_2 + `<div class="sr-assen-also">Additionally:</div>` + TIER_3_4_EXTRA
                + `<div class="sr-assen-also">Furthermore:</div>` + TIER_5_EXTRA;
    }

    // Aura Reading bonus line (shown when a complementary roll was applied)
    const bonusHtml = auraBonus !== null
      ? `<div class="sr-assen-bonus">✦ Aura Reading: ${auraSuccesses} hit${auraSuccesses !== 1 ? 's' : ''} → +${auraBonus} bonus success${auraBonus !== 1 ? 'es' : ''}</div>`
      : '';

    // Complementary roll offer — only when 1–4 successes and not already a bonus result
    const canOfferAura = actorId && successes >= 1 && successes <= 4 && auraBonus === null;
    const auraPayload  = canOfferAura
      ? JSON.stringify({ actorId, originalSuccesses: successes }).replace(/'/g, '&#39;')
      : null;
    const auraBtn = canOfferAura
      ? `<div class="sr-soak-action">
           <button class="sr-aura-reading-btn" data-payload='${auraPayload}'>
             ✦ Roll Aura Reading (Complementary)
           </button>
         </div>`
      : '';

    await ChatMessage.create({
      speaker: { alias: actorName },
      content: `
        <div class="sr-roll-card sr-assen-card">
          <div class="sr-roll-header">👁 ASSENSING — ${actorName}</div>
          ${bonusHtml}
          <div class="sr-assen-tier ${tierClass}">${tierLabel}</div>
          <div class="sr-assen-body">${bodyHtml}</div>
          ${auraBtn}
        </div>
      `,
    });
  }

  static async handleAuraReadingClick(btn, physicalDice = false) {
    const p     = JSON.parse(btn.dataset.payload);
    const actor = game.actors.get(p.actorId);
    if (!actor) return;

    const skill = actor.items.find(i =>
      isActiveSkillItem(i) && i.name.toLowerCase() === 'aura reading'
    );
    if (!skill) {
      ui.notifications.warn(`${actor.name} does not have the Aura Reading skill.`);
      btn.disabled    = false;
      btn.textContent = '✦ Roll Aura Reading (Complementary)';
      return;
    }

    const rating   = skill.system.skillRating ?? 1;
    const basePool = Math.max(1, rating);

    let opts = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'Aura Reading — Complementary Roll' },
      content: `
        <div style="padding:8px 0">
          <div style="margin-bottom:10px">
            <label>Dice Pool (Aura Reading ${rating}):
              <input type="number" id="ar-pool" value="${basePool}" min="1" max="30" style="width:60px;margin-left:8px"/>
            </label>
          </div>
          <div style="margin-bottom:10px">
            <label>Target Number:
              <input type="number" id="ar-tn" value="4" min="2" max="30" style="width:60px;margin-left:8px"/>
            </label>
          </div>
          <div style="color:var(--sr-muted);font-size:11px;margin-top:4px">Every 2 successes add 1 to the Assensing result</div>
        </div>
      `,
      buttons: [
        {
          label: 'Roll',
          action: 'roll',
          default: true,
          callback: (_e, _b, dialog) => {
            const html = dialog.element;
            opts = {
              pool: Math.max(1, parseInt(html.querySelector('#ar-pool')?.value) || 1),
              tn:   Math.max(2, parseInt(html.querySelector('#ar-tn')?.value)   || 4),
            };
          }
        },
        { label: 'Cancel', action: 'cancel' }
      ],
    });
    if (!opts) return;

    await actor.rollPool(opts.pool, opts.tn, `Aura Reading (Complementary)`, {
      isAuraReadingRoll:  true,
      auraReadingContext: {
        originalSuccesses: p.originalSuccesses,
        actorId:           actor.id,
        actorName:         actor.name,
      },
      physicalDice,
    });
  }

  // ---------------------------------------------------------------------------
  // UNIVERSAL CONTESTED ROLL
  // ---------------------------------------------------------------------------

  static async openContestedDialog(defaultActor, shiftKey = false) {
    const buildSources = (a) => {
      const attr    = a.system.attributes ?? {};
      const sources = [];
      const defs = a.type === 'vehicle'
        ? [['handling','Handling'],['speed','Speed'],['accel','Accel'],['body','Body'],['armor','Armor'],['sig','Sig'],['autonav','Autonav'],['pilot','Pilot'],['sensor','Sensor'],['cargo','Cargo'],['load','Load']]
        : [['body','Body'],['quickness','Quickness'],['strength','Strength'],['charisma','Charisma'],
           ['intelligence','Intelligence'],['willpower','Willpower'],['reaction','Reaction'],['essence','Essence']];
      for (const [key, label] of defs) {
        const val = attr[key]?.base ?? attr[key]?.value ?? 0;
        // Always include vehicle stats (even if 0); filter characters to non-zero only
        if (a.type === 'vehicle' || val > 0) sources.push({ group: 'attr', label: `${label} (${val})`, value: val });
      }
      if (a.type !== 'vehicle') {
        const mag = attr.magic?.base ?? 0;
        if (mag > 0) sources.push({ group: 'attr', label: `Magic (${mag})`, value: mag });
      }
      for (const sk of a.items.filter(i => i.type === 'skill').sort((x,y) => x.name.localeCompare(y.name))) {
        const rating = sk.system.skillRating ?? sk.system.rating ?? 0;
        sources.push({ group: 'skill', label: `${sk.name} (${rating})`, value: rating });
      }
      return sources;
    };

    const buildOptions = (sources) => {
      const attrs  = sources.filter(s => s.group === 'attr');
      const skills = sources.filter(s => s.group === 'skill');
      const ao = attrs.map(s  => `<option value="${s.value}">${s.label}</option>`).join('');
      const so = skills.map(s => `<option value="${s.value}">${s.label}</option>`).join('');
      return `${ao.length ? `<optgroup label="Attributes">${ao}</optgroup>` : ''}
              ${so.length ? `<optgroup label="Skills">${so}</optgroup>` : ''}`;
    };

    const allActors    = game.actors.contents;
    const allActorData = {};
    for (const a of allActors) {
      const srcs = buildSources(a);
      allActorData[a.id] = { name: a.name, sources: srcs, firstVal: srcs[0]?.value ?? 4 };
    }

    const defaultAtkId   = defaultActor.id;
    const defaultAtkData = allActorData[defaultAtkId];
    const otherActors    = allActors.filter(a => a.id !== defaultAtkId);
    const defaultOppId   = otherActors[0]?.id ?? 'other';
    const defaultOppData = defaultOppId !== 'other' ? allActorData[defaultOppId] : null;

    const atkActorOptions = allActors.map(a =>
      `<option value="${a.id}"${a.id === defaultAtkId ? ' selected' : ''}>${a.name}</option>`
    ).join('');
    const oppActorOptions = [
      '<option value="other">Other (manual)</option>',
      ...allActors.map(a => `<option value="${a.id}"${a.id === defaultOppId ? ' selected' : ''}>${a.name}</option>`),
    ].join('');

    let result = null;

    const ContestedDialog = class extends foundry.applications.api.DialogV2 {
      async _onRender(context, options) {
        await super._onRender(context, options);
        const el = this.element;

        el.querySelector('#atk-actor')?.addEventListener('change', (e) => {
          const data = allActorData[e.target.value];
          if (!data) return;
          el.querySelector('#atk-source').innerHTML = buildOptions(data.sources);
          el.querySelector('#atk-pool').value = data.firstVal ?? 4;
        });
        el.querySelector('#atk-source')?.addEventListener('change', (e) => {
          el.querySelector('#atk-pool').value = parseInt(e.target.value) || 1;
        });
        el.querySelector('#opp-actor')?.addEventListener('change', (e) => {
          const id  = e.target.value;
          const src = el.querySelector('#opp-source');
          const poo = el.querySelector('#opp-pool');
          if (id === 'other') {
            src.innerHTML = '<option value="4">Manual</option>';
            if (poo) poo.value = 4;
          } else {
            const data = allActorData[id];
            if (data) { src.innerHTML = buildOptions(data.sources); if (poo) poo.value = data.firstVal ?? 4; }
          }
        });
        el.querySelector('#opp-source')?.addEventListener('change', (e) => {
          el.querySelector('#opp-pool').value = parseInt(e.target.value) || 1;
        });
      }
    };

    const _side = (actorOptsHtml, defaultData, srcId, actorId, poolId, tnId, dmgId) => `
      <label style="display:block;margin-bottom:6px;font-size:12px;font-weight:bold">Actor:
        <select id="${actorId}" style="width:100%;margin-top:2px;font-weight:normal">${actorOptsHtml}</select>
      </label>
      <label style="display:block;margin-bottom:6px;font-size:12px">Pool source:
        <select id="${srcId}" style="width:100%;margin-top:2px">${defaultData ? buildOptions(defaultData.sources) : '<option value="4">Manual</option>'}</select>
      </label>
      <label style="display:block;margin-bottom:6px;font-size:12px">Pool:
        <input type="number" id="${poolId}" value="${defaultData?.firstVal ?? 4}" min="1" max="30" style="width:55px;margin-left:4px"/>
      </label>
      <label style="display:block;margin-bottom:6px;font-size:12px">TN:
        <input type="number" id="${tnId}" value="4" min="2" max="30" style="width:55px;margin-left:4px"/>
      </label>
      <label style="display:block;margin-bottom:0;font-size:12px">Damage:
        <input type="text" id="${dmgId}" value="4L" style="width:55px;margin-left:4px"/>
      </label>`;

    await new Promise(resolve => {
      new ContestedDialog({
        window: { title: 'Contested Roll Setup' },
        content: `
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;padding:8px 0">
            <div>${_side(atkActorOptions, defaultAtkData, 'atk-source', 'atk-actor', 'atk-pool', 'atk-tn', 'atk-damage')}</div>
            <div>${_side(oppActorOptions, defaultOppData, 'opp-source', 'opp-actor', 'opp-pool', 'opp-tn', 'opp-damage')}</div>
          </div>`,
        buttons: [
          {
            label: shiftKey ? '✏ Enter Successes' : 'Continue',
            action: 'confirm',
            default: true,
            callback: (_e, _b, dialog) => {
              const el       = dialog.element;
              const atkSrc   = el.querySelector('#atk-source');
              const oppSrc   = el.querySelector('#opp-source');
              const atkActId = el.querySelector('#atk-actor')?.value  ?? defaultAtkId;
              const oppActId = el.querySelector('#opp-actor')?.value  ?? 'other';
              result = {
                atkActorId:     atkActId,
                atkActorName:   game.actors.get(atkActId)?.name ?? 'Actor',
                atkSourceLabel: atkSrc?.options[atkSrc.selectedIndex]?.text ?? '',
                atkPool:   Math.max(1, parseInt(el.querySelector('#atk-pool')?.value)   || 4),
                atkTN:     Math.max(2, parseInt(el.querySelector('#atk-tn')?.value)     || 4),
                atkDamage: el.querySelector('#atk-damage')?.value.trim() || '4L',
                oppActorId:     oppActId === 'other' ? null : oppActId,
                oppActorName:   oppActId === 'other' ? 'Other' : (game.actors.get(oppActId)?.name ?? 'Other'),
                oppSourceLabel: oppSrc?.options[oppSrc.selectedIndex]?.text ?? '',
                oppPool:   Math.max(1, parseInt(el.querySelector('#opp-pool')?.value)   || 4),
                oppTN:     Math.max(2, parseInt(el.querySelector('#opp-tn')?.value)     || 4),
                oppDamage: el.querySelector('#opp-damage')?.value.trim() || '4L',
                physicalDice: shiftKey,
              };
              resolve();
            },
          },
          { label: 'Cancel', action: 'cancel', callback: () => resolve() },
        ],
      }).render(true);
    });

    if (!result) return;
    await SR3EActor.postContestedCard(result);
  }

  static async postContestedCard(ctx) {
    const payload = JSON.stringify(ctx).replace(/'/g, '&#39;');

    const INP = 'background:#1c2030;border:1px solid #3a9fd6;color:#dde1f0;border-radius:3px;padding:2px 5px;width:100%;box-sizing:border-box;';
    const _corner = (name, sourceLabel, pool, tn, damage, poolClass, tnClass, dmgClass, color) => `
      <div class="sr-melee-corner">
        <div class="sr-melee-name" style="color:${color}">${name}</div>
        ${sourceLabel ? `<div style="font-size:11px;color:#7880a0;margin-top:2px">${sourceLabel}</div>` : ''}
        <div class="sr-contested-fields" style="display:grid;grid-template-columns:52px 1fr;gap:4px 8px;align-items:center;margin-top:8px;font-size:11px;color:#7880a0;">
          <span>Pool</span>   <input type="number" class="${poolClass}" value="${pool}" min="1" max="30" style="${INP}"/>
          <span>TN</span>     <input type="number" class="${tnClass}"   value="${tn}"   min="2" max="30" style="${INP}"/>
          <span>Damage</span> <input type="text"   class="${dmgClass}"  value="${damage}"                style="${INP}"/>
        </div>
      </div>`;

    await ChatMessage.create({
      speaker: { alias: 'Contested Roll' },
      content: `
        <div class="sr-roll-card sr-melee-card">
          <div class="sr-roll-header">⚔ CONTESTED — ${ctx.atkActorName} vs ${ctx.oppActorName}</div>
          <div class="sr-melee-boxing">
            ${_corner(ctx.atkActorName, ctx.atkSourceLabel, ctx.atkPool, ctx.atkTN, ctx.atkDamage,
                      'sr-contested-atk-pool', 'sr-contested-atk-tn', 'sr-contested-atk-damage',
                      'var(--sr-accent)')}
            <div class="sr-melee-vs">VS</div>
            ${_corner(ctx.oppActorName, ctx.oppSourceLabel, ctx.oppPool, ctx.oppTN, ctx.oppDamage,
                      'sr-contested-opp-pool', 'sr-contested-opp-tn', 'sr-contested-opp-damage',
                      'var(--sr-red)')}
          </div>
          <div class="sr-soak-action">
            <button class="sr-contested-roll-btn" data-payload='${payload}'
                    title="Shift-click to enter successes manually">
              ${ctx.physicalDice ? '✏ Enter Successes' : '⚔ Roll!'}
            </button>
          </div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  // ---------------------------------------------------------------------------
  // STANDALONE RESIST DAMAGE
  // ---------------------------------------------------------------------------

  async resistDamagePrompt(shiftKey = false) {
    this.prepareDerivedData();
    const sys  = this.system;
    const attr = sys.attributes ?? {};

    const body  = attr.body?.value         ?? attr.body?.base         ?? 1;
    const qui   = attr.quickness?.value    ?? attr.quickness?.base    ?? 1;
    const str   = attr.strength?.value     ?? attr.strength?.base     ?? 1;
    const cha   = attr.charisma?.value     ?? attr.charisma?.base     ?? 1;
    const int_  = attr.intelligence?.value ?? attr.intelligence?.base ?? 1;
    const wil   = attr.willpower?.value    ?? attr.willpower?.base    ?? 1;
    const react = attr.reaction?.value     ?? 0;
    const mag   = attr.magic?.value        ?? attr.magic?.base        ?? 0;

    let ball = 0, imp = 0;
    if (this.type === 'vehicle') {
      ball = imp = attr.armor?.base ?? 0;
    } else {
      const armorItem = sys.equippedArmor ? this.items.get(sys.equippedArmor) : null;
      ball = armorItem?.system?.ballistic ?? 0;
      imp  = armorItem?.system?.impact    ?? 0;
    }

    const statOpts = [
      { label: `Body (${body})`,                                                    dice: body,          ad: 0        },
      { label: `Body + Ballistic Armour (${body} + ${ball} = ${body+ball})`,        dice: body + ball,   ad: ball     },
      { label: `Body + Impact Armour (${body} + ${imp} = ${body+imp})`,             dice: body + imp,    ad: imp      },
      { label: `Body + Ballistic + Impact (${body} + ${ball+imp} = ${body+ball+imp})`, dice: body+ball+imp, ad: ball+imp },
      { label: `Willpower (${wil})`,                                                dice: wil,           ad: 0        },
      { label: `Body + Willpower (${body + wil})`,                                  dice: body + wil,    ad: 0        },
      { label: `Intelligence (${int_})`,                                            dice: int_,          ad: 0        },
      { label: `Quickness (${qui})`,                                                dice: qui,           ad: 0        },
      { label: `Strength (${str})`,                                                 dice: str,           ad: 0        },
      { label: `Charisma (${cha})`,                                                 dice: cha,           ad: 0        },
      { label: `Reaction (${react})`,                                               dice: react,         ad: 0        },
    ];
    if (mag > 0) statOpts.push({ label: `Magic (${mag})`, dice: mag, ad: 0 });

    const optHtml = statOpts.map((o, i) =>
      `<option value="${i}" data-dice="${o.dice}" data-ad="${o.ad}">${o.label}</option>`
    ).join('');

    let config = null;

    const ResistDialog = class extends foundry.applications.api.DialogV2 {
      async _onRender(context, options) {
        await super._onRender(context, options);
        const el       = this.element;
        const statSel  = el.querySelector('#rd-stat');
        const dmgInput = el.querySelector('#rd-dmg');
        const diceInp  = el.querySelector('#rd-dice');
        const tnInp    = el.querySelector('#rd-tn');

        const recalc = () => {
          const sel  = statSel.selectedOptions[0];
          const ad   = parseInt(sel?.dataset.ad   ?? 0);
          const dice = parseInt(sel?.dataset.dice ?? 1);
          const pwr  = parseInt(dmgInput.value) || 0;
          diceInp.value = dice;
          if (pwr > 0) tnInp.value = Math.max(2, pwr - ad);
        };

        statSel.addEventListener('change', recalc);
        dmgInput.addEventListener('input', recalc);
      }
    };

    await new Promise(resolve => {
      new ResistDialog({
        window: { title: `${this.name} — Resist Damage` },
        content: `
          <div style="padding:8px 0">
            <div style="margin-bottom:10px">
              <label style="font-size:12px">Damage code (e.g. <em>9M</em>, <em>12S Stun</em>):
                <input type="text" id="rd-dmg" value="" placeholder="9M" style="width:80px;margin-left:8px"/>
              </label>
            </div>
            <div style="margin-bottom:10px">
              <label style="display:block;font-size:12px">Resist pool:
                <select id="rd-stat" style="width:100%;margin-top:4px">${optHtml}</select>
              </label>
            </div>
            <div style="display:flex;gap:16px;align-items:center;margin-bottom:4px">
              <label style="font-size:12px">Dice:
                <input type="number" id="rd-dice" value="${statOpts[0].dice}" min="1" max="50"
                       style="width:55px;margin-left:4px"/>
              </label>
              <label style="font-size:12px">TN:
                <input type="number" id="rd-tn" value="4" min="2" max="30"
                       style="width:55px;margin-left:4px"/>
              </label>
              <label style="font-size:12px">
                <input type="checkbox" id="rd-stun"/> Stun track
              </label>
            </div>
          </div>
        `,
        buttons: [
          {
            label: shiftKey ? '✏ Enter Successes' : '🎲 Roll',
            action: 'roll',
            default: true,
            callback: (_e, _b, dialog) => {
              const el2    = dialog.element;
              const code   = (el2.querySelector('#rd-dmg')?.value.trim() || '4M').toUpperCase();
              const parsed = game.sr3e.SR3EItem.parseDamageCode(code, this);
              config = {
                dice:   Math.max(1, parseInt(el2.querySelector('#rd-dice')?.value) || 1),
                tn:     Math.max(2, parseInt(el2.querySelector('#rd-tn')?.value)   || 4),
                isStun: el2.querySelector('#rd-stun')?.checked || (parsed?.isStun ?? false),
                power:  parsed?.power ?? (parseInt(code) || 4),
                level:  parsed?.level ?? 'M',
                code,
              };
              resolve();
            },
          },
          { label: 'Cancel', action: 'cancel', callback: () => resolve() },
        ],
      }).render(true);
    });

    if (!config) return;

    const trackLabel = config.isStun ? 'Stun' : 'Physical';
    await this.rollPool(config.dice, config.tn, `🛡 ${this.name} resists ${config.code} ${trackLabel}`, {
      isSoakRoll:  true,
      soakPayload: {
        actorId:     this.id,
        stagedPower: config.power,
        stagedLevel: config.level,
        isStun:      config.isStun,
        rawDamage:   config.code,
      },
      physicalDice: shiftKey,
    });
  }

  static async handleContestedRoll(btn, physicalDice = false) {
    const ctx         = JSON.parse(btn.dataset.payload);
    const usePhysical = SR3EActor.physicalMode(physicalDice || (ctx.physicalDice ?? false));
    const card        = btn.closest('.sr-melee-card');

    btn.disabled    = true;
    btn.textContent = '⏳ Rolling…';

    const atkPool   = Math.max(1, parseInt(card.querySelector('.sr-contested-atk-pool')?.value)   || ctx.atkPool);
    const oppPool   = Math.max(1, parseInt(card.querySelector('.sr-contested-opp-pool')?.value)   || ctx.oppPool);
    const atkTN     = Math.max(2, parseInt(card.querySelector('.sr-contested-atk-tn')?.value)     || ctx.atkTN);
    const oppTN     = Math.max(2, parseInt(card.querySelector('.sr-contested-opp-tn')?.value)     || ctx.oppTN);
    const atkDamage = card.querySelector('.sr-contested-atk-damage')?.value.trim() || ctx.atkDamage;
    const oppDamage = card.querySelector('.sr-contested-opp-damage')?.value.trim() || ctx.oppDamage;

    const atkActor = game.actors.get(ctx.atkActorId);
    const oppActor = ctx.oppActorId ? game.actors.get(ctx.oppActorId) : null;
    if (!atkActor) return;

    let atkDice, oppDice;
    if (usePhysical) {
      const atkSuccesses = await SR3EActor._promptPhysicalSuccesses(atkPool, atkTN, `⚔ ${ctx.atkActorName}`);
      if (atkSuccesses === null) { btn.disabled = false; btn.textContent = 'Roll'; return; }
      const oppSuccesses = await SR3EActor._promptPhysicalSuccesses(oppPool, oppTN, `⚔ ${ctx.oppActorName}`);
      if (oppSuccesses === null) { btn.disabled = false; btn.textContent = 'Roll'; return; }
      atkDice = SR3EActor._buildPhysicalDice(atkPool, atkSuccesses);
      oppDice = SR3EActor._buildPhysicalDice(oppPool, oppSuccesses);
    } else {
      // Each side rolls its own 💥 explosions; the result posts once both are finished.
      atkDice = atkActor._rollWave(atkPool, atkTN, true);
      oppDice = atkActor._rollWave(oppPool, oppTN, true);
    }

    const updatedCtx = { ...ctx, atkPool, oppPool, atkTN, oppTN, atkDamage, oppDamage };
    const contOpp = { kind: 'contested', id: foundry.utils.randomID(), ctx: updatedCtx };

    const atkOnes   = atkDice.filter(d => d.isOne).length;
    const oppOnes   = oppDice.filter(d => d.isOne).length;
    const atkGlitch = (atkPool > 0 && atkOnes === atkPool);
    const oppGlitch = (oppPool > 0 && oppOnes === oppPool);

    await atkActor._postWaveCard({
      actorId: ctx.atkActorId, label: `⚔ ${ctx.atkActorName}`,
      tn: atkTN, pool: atkPool, wave: 0,
      dice: atkDice, ones: atkOnes, glitch: atkGlitch,
      physicalDice: usePhysical, physicalSuccesses: usePhysical ? atkDice.filter(d => d.success).length : undefined,
      isWeaponRoll: false, isMeleeAtk: true, meleeCtx: updatedCtx,
      opposed: { ...contOpp, side: 'atk' },
    });

    const oppCardActorId = oppActor ? ctx.oppActorId : ctx.atkActorId;
    await atkActor._postWaveCard({
      actorId: oppCardActorId, label: `⚔ ${ctx.oppActorName}`,
      tn: oppTN, pool: oppPool, wave: 0,
      dice: oppDice, ones: oppOnes, glitch: oppGlitch,
      physicalDice: usePhysical, physicalSuccesses: usePhysical ? oppDice.filter(d => d.success).length : undefined,
      isWeaponRoll: false, isMeleeDef: true, meleeCtx: updatedCtx,
      opposed: { ...contOpp, side: 'def' },
    });
    // The result card is posted by _maybeResolveOpposed once both sides are finished.
  }

  static async _postContestedResult(ctx, atkDice, oppDice) {
    const atkSuccesses = atkDice.filter(d => d.success).length;
    const oppSuccesses = oppDice.filter(d => d.success).length;
    const net          = Math.abs(atkSuccesses - oppSuccesses);

    let resultHtml;

    if (atkSuccesses === oppSuccesses) {
      resultHtml = `
        <div class="sr-melee-result sr-melee-tie">
          🤝 Tie! ${atkSuccesses} vs ${oppSuccesses} — no effect.
        </div>`;
    } else {
      const winnerIsAtk  = atkSuccesses > oppSuccesses;
      const winnerName   = winnerIsAtk ? ctx.atkActorName : ctx.oppActorName;
      const loserName    = winnerIsAtk ? ctx.oppActorName : ctx.atkActorName;
      const winnerId     = winnerIsAtk ? ctx.atkActorId   : ctx.oppActorId;
      const loserId      = winnerIsAtk ? ctx.oppActorId   : ctx.atkActorId;
      const winnerDamage = winnerIsAtk ? ctx.atkDamage    : ctx.oppDamage;

      const winnerActor  = winnerId ? game.actors.get(winnerId) : null;
      const winnerDmgBase = SR3EItem.parseDamageCode(winnerDamage ?? '4L', winnerActor);

      let stagingHtml = '';
      let soakBtn     = '';

      if (winnerDmgBase) {
        const staged     = SR3EItem.stageDamage(winnerDmgBase, net);
        const trackLabel = staged.isStun ? 'Stun' : 'Physical';

        if (net === 0) {
          stagingHtml = `<div class="sr-staging-result">${winnerDamage} — tie in net, no stage up → <strong>${staged.power}${staged.level} ${trackLabel}</strong></div>`;
        } else {
          stagingHtml = `<div class="sr-staging-result">📊 ${winnerDamage} + ${net} net hit${net !== 1 ? 's' : ''} → <strong>${staged.power}${staged.level} ${trackLabel}</strong></div>`;
        }

        if (loserId) {
          const soakPayload = JSON.stringify({
            attackerActorId: winnerId,
            targetActorId:   loserId,
            isMelee:         false,
            stagedPower:     staged.power,
            stagedLevel:     staged.level,
            isStun:          staged.isStun,
            rawDamage:       winnerDamage,
          }).replace(/'/g, '&#39;');
          soakBtn = `
            <div class="sr-soak-action">
              <button class="sr-soak-btn" data-payload='${soakPayload}'>
                🛡 ${loserName}: Resist Damage
              </button>
            </div>`;
        }
      }

      resultHtml = `
        <div class="sr-melee-result sr-melee-win">
          ⚔ ${winnerName} wins! ${atkSuccesses} vs ${oppSuccesses} (net ${net})
        </div>
        ${stagingHtml}
        ${soakBtn}`;
    }

    await ChatMessage.create({
      speaker: { alias: 'Contested Result' },
      content: `
        <div class="sr-roll-card sr-melee-card">
          <div class="sr-roll-header">⚔ ${ctx.atkActorName} vs ${ctx.oppActorName} — Result</div>
          ${resultHtml}
          ${SR3EActor._opposedKarmaHtml('contested', ctx, atkDice, oppDice)}
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  // ── Orthodox SR3 Matrix Rolls ───────────────────────────────────────────────

  /** Cybercombat Target Numbers table (SR3 p.224). */
  static _orthoCCTN = {
    intruding:  { Blue: 6, Green: 5, Orange: 4, Red: 3 },
    legitimate: { Blue: 3, Green: 4, Orange: 5, Red: 6 },
  };

  /** Damage level IC programs inflict (SR3 p.224). */
  static _orthoICDmgLevel = { Blue: 'Moderate', Green: 'Moderate', Orange: 'Serious', Red: 'Serious' };

  /**
   * A host's alert status (SR3 p.211): 'none' | 'passive' | 'active'. The host actor holds it;
   * the decker's sheet only shows it. Older hosts may hold 'shutdown', read as active.
   */
  static orthoAlert(host) {
    const a = host?.system?.orthodoxAlertLevel ?? 'none';
    if (a === 'shutdown') return 'active';
    return ['none', 'passive', 'active'].includes(a) ? a : 'none';
  }

  /** Passive and active alerts both raise every Subsystem Rating by 2 (SR3 p.211). */
  static orthoAlertMod(host) {
    return SR3EActor.orthoAlert(host) === 'none' ? 0 : 2;
  }

  /**
   * IC running on a host: listed on the host sheet's Active IC, or deployed to it.
   * Both count, so IC added before deploying marked anything still shows up.
   */
  /**
   * An IC's options (MTX 85–86), kept in its flag `orthoICOptions`: armor, shield, shift,
   * cascading, expertOffense / expertDefense (0–3), party (programs in its party cluster), trap.
   */
  static orthoICOptions(ic) {
    const f = ic?.getFlag?.('The2ndChumming3e', 'orthoICOptions') ?? {};
    const n = (v, max) => Math.max(0, Math.min(max, parseInt(v) || 0));
    return { armor: !!f.armor, shield: !!f.shield, shift: !!f.shift, cascading: !!f.cascading,
      expertOffense: n(f.expertOffense, 3), expertDefense: n(f.expertDefense, 3),
      party: n(f.party, 99), trap: String(f.trap ?? '').trim() };
  }

  /** Short list of an IC's options for cards and dialogs. */
  static orthoICOptionsText(o) {
    const w = [];
    if (o.armor) w.push('armor');
    if (o.shield) w.push('shield');
    if (o.shift) w.push('shift');
    if (o.cascading) w.push('cascading');
    if (o.expertOffense) w.push(`expert offense ${o.expertOffense}`);
    if (o.expertDefense) w.push(`expert defense ${o.expertDefense}`);
    if (o.party > 1) w.push(`party cluster of ${o.party}`);
    if (o.trap) w.push(`trap: ${o.trap}`);
    return w.join(', ');
  }

  /** Cascading IC Table (MTX 86): the most a cascading value may rise above its original. */
  static orthoCascadeMax(code, original) {
    const o = original ?? 0;
    return { Blue: 1, Green: Math.max(2, Math.floor(o * 0.25)), Orange: Math.max(3, Math.floor(o * 0.5)),
             Red: Math.max(4, o) }[code] ?? 1;
  }

  static orthoRunningIC(host) {
    if (!host) return [];
    const ids = new Set((host.system.orthodoxActiveIC ?? []).map(e => e.actorId).filter(Boolean));
    for (const a of game.actors) {
      if (a.type === 'ic' && (a.system.activeHostId ?? '') === host.id && (a.system.deployed ?? false)) ids.add(a.id);
    }
    return [...ids].map(id => game.actors.get(id)).filter(a => a?.type === 'ic');
  }

  /**
   * Target-number modifier from an icon's Condition Monitor boxes: icons use the standard monitor
   * (SR3 p.226), whose Light/Moderate/Serious levels at 1/3/6 boxes give +1/+2/+3 (p.125).
   * Not applied to Damage Resistance Tests (p.126).
   */
  static orthoCMMod(boxes) {
    const b = boxes ?? 0;
    return b >= 6 ? 3 : b >= 3 ? 2 : b >= 1 ? 1 : 0;
  }

  /** Program items in active memory (not marked stored): only these run (SR3 p.207, 214). */
  orthoLoadedPrograms() {
    // A frame or agent carries its utilities as a list (MTX 88): shown here as program-like objects.
    if (this.type === 'agent') {
      return (this.system.orthoUtilities ?? []).filter(u => u?.name).map((u, i) => ({
        id: `u${i}`, name: u.name, type: 'program', system: { rating: parseInt(u.rating) || 0,
        category: /^attack/i.test(u.name) ? 'attack' : '' }, getFlag: () => undefined,
      }));
    }
    return this.items.filter(i => i.type === 'program' && !i.getFlag('The2ndChumming3e', 'stored'));
  }

  // ── Otaku (Shadowrun Matrix p.133–146) ──
  /**
   * The character's otaku settings, or null if he isn't one: path (cyberadept or technoshaman),
   * submersion grade, age and echoes (flag orthoOtaku).
   */
  orthoOtaku() {
    if (this.type !== 'character') return null;
    const f = this.getFlag('The2ndChumming3e', 'orthoOtaku');
    if (!f?.on) return null;
    return { path: f.path === 'technoshaman' ? 'technoshaman' : 'cyberadept',
             grade: Math.max(0, parseInt(f.grade) || 0), age: Math.max(0, parseInt(f.age) || 0), echoes: f.echoes ?? {} };
  }
  /** An otaku channel's rating: the Active skill of that name in the Otaku channels category (MTX 136). */
  orthoChannel(sub) {
    const it = this.items.find(i => i.type === 'skill' && (i.system.category ?? '') === 'Otaku channels'
      && String(i.name ?? '').toLowerCase().startsWith(sub));
    return it ? (parseInt(it.system.rating) || 0) : 0;
  }
  orthoChannels() { return Object.fromEntries(ORTHO_CHANNELS.map(c => [c, this.orthoChannel(c)])); }
  /** The Living Persona Table worked out from the Mental attributes and echoes (MTX 137, 144–145). */
  orthoLivingPersona() {
    const a = this.system.attributes ?? {};
    return orthoLivingPersona({ int: a.intelligence?.value ?? 0, wil: a.willpower?.value ?? 0,
      cha: a.charisma?.value ?? 0, echoes: this.orthoOtaku?.()?.echoes ?? {} });
  }
  /**
   * A program's rating as the icon uses it: a cyberadept's complex forms count 1 higher
   * (MTX 137). Complex forms are program items with the complexForm flag.
   */
  orthoProgRating(p) {
    const r = parseInt(p?.system?.rating) || 0;
    const cf = p?.getFlag?.('The2ndChumming3e', 'complexForm');
    return r + (cf && this.orthoOtaku?.()?.path === 'cyberadept' ? 1 : 0);
  }
  /**
   * Write the living persona into the Matrix tab's persona fields, so every Matrix test uses it.
   * The fields stay editable (persona damage from rippers is kept there until it heals).
   */
  async orthoSetLivingPersona() {
    const lp = this.orthoLivingPersona();
    await this.update({
      'system.orthodoxDeck.deckModel': 'Living persona', 'system.orthodoxDeck.mccp': lp.mpcp,
      'system.orthodoxDeck.bod': lp.bod, 'system.orthodoxDeck.evasion': lp.evasion,
      'system.orthodoxDeck.masking': lp.masking, 'system.orthodoxDeck.sensor': lp.sensor,
      'system.orthodoxDeck.hardening': lp.hardening, 'system.orthodoxDeck.ioSpeed': lp.ioSpeed,
      'system.orthodoxDeck.responseIncrease': 0, 'system.orthodoxDeck.activeMemory': 0,
    });
    for (const w of lp.warnings) ui.notifications.warn(w);
    ui.notifications.info(`${this.name}: living persona set (MPCP ${lp.mpcp}, Bod ${lp.bod}, Evasion ${lp.evasion}, Masking ${lp.masking}, Sensor ${lp.sensor}, Hardening ${lp.hardening}; MTX 137).`);
  }
  /**
   * The annual Fading Test from age 21 (MTX 146): submersion grade + 1 dice against 5 + 1 per year
   * over 21. A failure costs a grade and its echo; with none left, every otaku ability is lost.
   */
  async rollOrthodoxFading() {
    const ot = this.orthoOtaku();
    if (!ot) return void ui.notifications.warn(`${this.name} isn't an otaku.`);
    let age = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Fading Test` },
      content: `<div style="padding:8px 0;display:flex;flex-direction:column;gap:8px">
        <label>Age: <input type="number" id="fade-age" value="${ot.age || 21}" min="0" max="99" style="width:55px"></label>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">Once a year from age 21: grade ${ot.grade} + 1 dice against
          5 + 1 per year over 21 (MTX 146).</p>
      </div>`,
      buttons: [
        { label: 'Roll', action: 'ok', default: true, callback: (_e, _b, d) => { age = Math.max(0, parseInt(d.element.querySelector('#fade-age')?.value) || 0); } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (age === null) return;
    if (age < 21) ui.notifications.warn(`The Fading starts at 21: ${this.name} is ${age} (MTX 146).`);
    if (age !== ot.age && this.isOwner) await this.setFlag('The2ndChumming3e', 'orthoOtaku.age', age);
    const t = orthoFadingTest(ot.grade, age);
    const r = await SR3EActor.rollInteractive(this, t.dice, t.tn, `${this.name}: Fading Test`);
    const ok = r.successes > 0;
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">🌗 Fading Test — ${this.name}</div>
        <div style="font-size:12px;text-align:center">Grade ${ot.grade} + 1 = ${t.dice} dice vs TN ${t.tn} (age ${age}): <strong>${r.successes}</strong> successes</div>
        ${SR3EActor._orthoDiceHtml(r)}
        <div class="sr-staging-result" style="color:${ok ? 'var(--sr-green)' : 'var(--sr-red)'}">${ok
          ? 'Passed: nothing fades this year.'
          : ot.grade > 0
            ? 'Failed: lose a submersion grade and one echo, gradually over the coming months (MTX 146).'
            : 'Failed with no grade left: all otaku abilities are lost, gradually over the coming months (MTX 146).'}</div>
      </div>`,
    });
    return r;
  }

  // ── Orthodox icon accessors: a frame or agent (MTX 88–91) stands in for a decker ──
  /** The host this icon is on: a decker's current host, or the host a frame was uploaded to. */
  orthoHostId() {
    return this.type === 'agent' ? (this.system.activeHostId ?? '') : (this.system.orthodoxRunState?.currentHostId ?? '');
  }
  /** A persona attribute: the deck's Bod/Evasion/Masking/Sensor, or the frame core's (MTX 88). */
  orthoPersonaAttr(attr) {
    return this.type === 'agent' ? (this.system.orthoPersona?.[attr] ?? 0) : (this.system.orthodoxDeck?.[attr] ?? 0);
  }
  /** Boxes filled on the icon's 10-box Condition Monitor. */
  orthoCMValue() {
    return this.type === 'agent' ? (this.system.woundValue ?? 0) : (this.system.orthodoxMatrixCM?.value ?? 0);
  }
  /** Hacking Pool left: agents have one equal to the core rating, frames none (MTX 89). */
  orthoHackPoolAvail() {
    if (this.type === 'agent') {
      if (!ORTHO_FRAME_KINDS[this.system.frameKind ?? 'smart']?.hackPool) return 0;   // agents and daemons (MTX 89, 145)
      return Math.max(0, (this.system.rating ?? 0) - (this.system.hackingPoolSpent ?? 0));
    }
    return this.system.derived?.availableOrthodoxHackingPool ?? 0;
  }
  /**
   * The IC program an IC icon is using now: the IC itself, or the program its construct has
   * picked. A construct attacks and resists with the host's Security Value, and the program's
   * rating sets only its effects (MTX 91–92).
   */
  orthoICActive() {
    const sys = this.system;
    if ((sys.orthodoxIcType ?? '') !== 'IC Construct') return { type: sys.orthodoxIcType ?? '', rating: sys.rating ?? 1, construct: false };
    const c = this.getFlag('The2ndChumming3e', 'orthoConstruct') ?? {};
    const progs = (c.programs ?? []).filter(p => p?.name);
    const p = progs[c.active ?? 0] ?? progs[0];
    return { type: p?.name ?? '', rating: parseInt(p?.rating) || (sys.rating ?? 1), construct: true, programs: progs };
  }

  /** The MPCP rating: a frame's core rating stands in for it (MTX 88). Frames have no Hardening. */
  orthoMpcp()      { return this.type === 'agent' ? (this.system.rating ?? 0) : (this.system.orthodoxDeck?.mccp ?? 0); }
  orthoHardening() { return this.type === 'agent' ? 0 : (this.system.orthodoxDeck?.hardening ?? 0); }

  /**
   * Sleaze rating for the Detection Factor: the Sleaze box on the Matrix tab, or a loaded Sleaze
   * program's rating, whichever is higher (SR3 p.207, 221).
   */
  orthoSleaze() {
    const prog = this.orthoLoadedPrograms().filter(p => /^sleaze/i.test(p.name))
      .reduce((m, p) => Math.max(m, this.orthoProgRating(p)), 0);
    return Math.max(this.system.orthodoxDeck?.sleazeRating ?? 0, prog);
  }

  /** Detection Factor = ⌈(Masking + Sleaze) ÷ 2⌉, or ½ Masking with no Sleaze (SR3 p.207). */
  orthoDetectionFactor() {
    const m = this.orthoPersonaAttr('masking'), s = this.orthoSleaze();
    const df = s > 0 ? Math.ceil((m + s) / 2) : Math.ceil(m / 2);
    // Otaku +1, and +1 more with the Ghosting echo (MTX 137, 145).
    const ot = this.orthoOtaku?.();
    const otaku = ot ? 1 + (ot.echoes.ghosting ? 1 : 0) : 0;
    // Each suppressed IC costs 1 point while the decker stays on the host (SR3 p.212).
    return Math.max(0, df + otaku - this.orthoSuppressed().length);
  }

  /**
   * The decker's interface (Matrix, MTX 18–21): hot or cold ASIST, pure DNI and an ICCM filter.
   * Without a choice it's hot ASIST, which is what the core rules assume.
   */
  orthoInterface() {
    // An otaku's living persona counts as a hot ASIST, with no DNI bonus of its own; the
    // Neurofilter echo works as an ICCM filter (MTX 138, 145).
    const ot = this.orthoOtaku?.();
    if (ot) return { asist: 'hot', dni: false, iccm: !!ot.echoes.neurofilter, otaku: true };
    const f = this.getFlag('The2ndChumming3e', 'orthoInterface') ?? {};
    return { asist: f.asist === 'cold' ? 'cold' : 'hot', dni: !!f.dni, iccm: !!f.iccm };
  }

  /**
   * Matrix Reaction and Initiative (SR3 p.223; MTX 18): base Reaction (pure DNI: Intelligence),
   * + Response Increase × 2 and +1D6 per point with hot ASIST, and hot ASIST + pure DNI adds +2
   * Reaction and +1D6. A cold ASIST gets no Response Increase. Physical enhancements don't apply.
   */
  orthoMatrixInit() {
    const sys  = this.system;
    // Otaku: Matrix Reaction = Intelligence (+ Improved Reaction), 4D6 Initiative (5D6 with
    // Overclock); no cyberware, bioware, hot-ASIST or DNI bonuses (MTX 137–138, 145).
    if (this.orthoOtaku?.()) {
      const lp = this.orthoLivingPersona();
      return { src: lp.reaction, srcName: 'Living persona Reaction', resp: 0, dni: 0, otaku: true,
               reaction: lp.reaction, dice: lp.initDice };
    }
    const ui_  = this.orthoInterface();
    const hot  = ui_.asist === 'hot';
    const src  = ui_.dni ? (sys.attributes?.intelligence?.value ?? 0) : (sys.attributes?.reaction?.base ?? 0);
    const resp = hot ? (sys.orthodoxDeck?.responseIncrease ?? 0) : 0;
    const dni  = hot && ui_.dni ? 1 : 0;
    return { src, srcName: ui_.dni ? 'INT' : 'REA base', resp, dni,
             reaction: src + resp * 2 + dni * 2, dice: 1 + resp + dni };
  }

  /**
   * Comprehension Test for a smart frame or agent given an order (MTX 91): Pilot rating against a
   * TN the GM sets for the order's complexity. The controller may add up to Pilot dice from his
   * Computer (Programming) skill; agents may add Hacking Pool. 1 success = it understands; more =
   * more leeway in how it reads the order. Dumb frames have no Pilot: they're only triggered.
   */
  async rollOrthodoxComprehension() {
    const sys   = this.system;
    if (this.type !== 'agent') return;
    if ((sys.frameKind ?? 'smart') === 'dumb') return void ui.notifications.warn('Dumb frames have no Pilot rating: their utilities are triggered, not ordered (MTX 91).');
    const pilot = Math.max(0, sys.pilot ?? 0);
    const hp    = this.orthoHackPoolAvail();
    const ctrl  = game.actors.get(sys.operatorActorId ?? '');
    const comp  = ctrl?.items?.find(i => i.type === 'skill' && /^computer/i.test(i.name));
    const compR = comp ? (comp.system.rating ?? 0) : 0;
    let res = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Comprehension Test` },
      content: `<div style="padding:8px 0;display:flex;flex-direction:column;gap:8px">
        <p style="margin:0;font-size:12px">Pilot ${pilot} against a TN for the order's complexity (Difficulty Number Table; MTX 91).</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>TN: <input type="number" id="cmp-tn" value="4" min="2" max="20" style="width:50px"></label>
          <label data-tooltip="The controller's Computer (Programming) dice, no more than the Pilot rating">Controller's help (0–${pilot}):
            <input type="number" id="cmp-help" value="0" min="0" max="${pilot}" style="width:50px"></label>
          ${hp ? `<label>Hacking Pool (0–${hp}): <input type="number" id="cmp-hp" value="0" min="0" max="${hp}" style="width:50px"></label>` : ''}
        </div>
        ${ctrl ? `<p style="margin:0;font-size:11px;color:var(--sr-muted)">Controller: ${ctrl.name}${comp ? ` (Computer ${compR})` : ''}.</p>` : ''}
      </div>`,
      buttons: [
        { label: 'Roll', action: 'ok', default: true, callback: (_e, _b, d) => {
          const q = id => parseInt(d.element.querySelector(id)?.value) || 0;
          res = { tn: Math.max(2, q('#cmp-tn') || 4), help: Math.max(0, q('#cmp-help')), hp: Math.max(0, q('#cmp-hp')) };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!res) return;
    if (res.help > pilot) { ui.notifications.warn(`The controller can add no more than the Pilot rating, ${pilot} dice (MTX 91).`); res.help = pilot; }
    if (res.hp > hp) { ui.notifications.warn(`${this.name} has only ${hp} Hacking Pool dice left.`); res.hp = hp; }
    if (res.hp > 0) await this.update({ 'system.hackingPoolSpent': (sys.hackingPoolSpent ?? 0) + res.hp });
    const dice = pilot + res.help + res.hp;
    const r = await SR3EActor.rollInteractive(this, dice, res.tn, `${this.name}: Comprehension Test`);
    const n = r.successes;
    const verdict = n <= 0 ? ['var(--sr-red)', '✗ It doesn\'t understand the order.']
      : n === 1 ? ['var(--sr-green)', '✓ It understands, and follows the order to the letter.']
      : ['var(--sr-green)', `✓ It understands, with ${n} successes of leeway in how it reads the order.`];
    await ChatMessage.create({
      speaker: { alias: this.name },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">🧠 ${this.name}: Comprehension Test</div>
        <div class="sr-miji-result-grid"><div>Pilot ${pilot}${res.help ? ` + ${res.help} controller` : ''}${res.hp ? ` + ${res.hp} Hacking Pool` : ''} vs TN ${res.tn}: ${n} success${n !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div></div>
        <div class="sr-staging-result" style="color:${verdict[0]}">${verdict[1]} (MTX 91)</div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
    return n;
  }

  // ── Worms (Shadowrun Matrix p.92–94) ────────────────────────────────────────
  static _orthoD6() { return Math.ceil(CONFIG.Dice.randomUniform() * 6) || 6; }

  /** Worms in this cyberterminal's MPCP: [{ type, rating, drain }]. */
  orthoWorms() { return this.getFlag('The2ndChumming3e', 'orthoWorms') ?? []; }

  /** Deathworms make every persona test harder: + rating ÷ 2, rounded down (MTX 93). */
  orthoWormTN() { return this.type === 'agent' ? 0 : orthoDeathwormMod(this.orthoWorms()); }

  async _orthoSetWorms(list) {
    await this.unsetFlag('The2ndChumming3e', 'orthoWorms');
    if (list.length) await this.setFlag('The2ndChumming3e', 'orthoWorms', list);
  }

  static _wormCard(title, body) {
    return ChatMessage.create({
      speaker: { alias: 'Matrix' },
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">🪱 ${title}</div>${body}</div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /**
   * A worm tries to infect this cyberterminal (MTX 92): a test of the worm's rating against the
   * MPCP, which must score more successes than the deck's Hardening. A spawnworm then rolls its
   * rating against the MPCP for how fast it drains (MTX 93); a ringworm against the icon rating for
   * how much it changes the icon (MTX 94).
   */
  async rollOrthodoxWormInfection() {
    if (this.orthoOtaku?.()) {
      await ChatMessage.create({ speaker: ChatMessage.getSpeaker({ actor: this }),
        content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">🪱 Worm — ${this.name}</div>
          <div class="sr-staging-result">Worms can't infiltrate a living persona: no effect on otaku (MTX 138).</div></div>` });
      return null;
    }
    const types = Object.keys(ORTHO_WORMS);
    let res = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Worm infection` },
      content: `<div style="padding:8px 0;display:flex;flex-direction:column;gap:8px">
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>Worm: <select id="worm-type">${types.map(t => `<option value="${t}">${t}</option>`).join('')}</select></label>
          <label>Rating: <input type="number" id="worm-rating" value="5" min="1" max="20" style="width:50px"></label>
        </div>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">Accessing a worm-laced file, program or subsystem: the worm's rating against
          TN = MPCP ${this.orthoMpcp()}, and it needs more successes than the Hardening (${this.orthoHardening()}) (MTX 92).</p>
      </div>`,
      buttons: [
        { label: 'Roll', action: 'ok', default: true, callback: (_e, _b, d) => {
          res = { type: d.element.querySelector('#worm-type')?.value, rating: Math.max(1, parseInt(d.element.querySelector('#worm-rating')?.value) || 1) };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!res?.type) return;
    const mpcp = Math.max(2, this.orthoMpcp()), hard = this.orthoHardening();
    const r = await SR3EActor.rollInteractive(this, res.rating, mpcp, `${res.type}-${res.rating}: infection`);
    const infected = r.successes >= 1 && r.successes > hard;
    let extra = '', drain = 0;
    if (infected && res.type === 'Spawnworm') {
      const d = await SR3EActor.rollInteractive(this, res.rating, mpcp, `${res.type}-${res.rating}: drain`);
      drain = d.successes;
      extra = `<div style="font-size:12px">Drain test (rating vs MPCP): ${drain} success${drain !== 1 ? 'es' : ''} ${SR3EActor._orthoDiceHtml(d)} →
        the highest-rated running utility loses <strong>${drain}</strong> point${drain !== 1 ? 's' : ''} now and at the end of every Combat Turn (MTX 93).</div>`;
    } else if (infected && res.type === 'Ringworm') {
      const d = await SR3EActor.rollInteractive(this, res.rating, mpcp, `${res.type}-${res.rating}: icon`);
      extra = `<div style="font-size:12px">Against the icon rating: ${d.successes} success${d.successes !== 1 ? 'es' : ''} ${SR3EActor._orthoDiceHtml(d)}
        ${d.successes ? '— the icon is altered as programmed; the successes set how much (MTX 94).' : '— the icon is unchanged.'}</div>`;
    }
    if (infected) await this._orthoSetWorms([...this.orthoWorms(), { type: res.type, rating: res.rating, drain }]);
    if (infected && res.type === 'Spawnworm' && drain > 0) await this._orthoSpawnDrain(drain, `${res.type}-${res.rating}`);
    await SR3EActor._wormCard(`${res.type}-${res.rating} vs ${this.name}`, `
      <div class="sr-miji-result-grid"><div>${res.rating} dice vs TN ${mpcp} (MPCP): ${r.successes} success${r.successes !== 1 ? 'es' : ''}${hard ? `, needs more than Hardening ${hard}` : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div></div>
      <div class="sr-staging-result" style="color:${infected ? 'var(--sr-red)' : 'var(--sr-green)'}">${infected ? `✗ Infected: ${ORTHO_WORMS[res.type].effect}` : '✓ The worm fails to get into the MPCP (MTX 92).'}</div>
      ${extra}`);
    return infected;
  }

  /** A spawnworm lowers the highest-rated running utility; at 0 the running copy crashes (MTX 93–94). */
  async _orthoSpawnDrain(points, wormName) {
    const progs = this.items.filter(i => i.type === 'program' && !i.getFlag('The2ndChumming3e', 'stored') && (i.system.rating ?? 0) > 0);
    if (!progs.length) return void ui.notifications.info(`${wormName}: no running utility left to drain.`);
    const top  = progs.reduce((m, i) => ((i.system.rating ?? 0) > (m.system.rating ?? 0) ? i : m));
    const cur  = top.system.rating ?? 0;
    const orig = top.getFlag('The2ndChumming3e', 'spawnOrig') ?? cur;
    const next = cur - points;
    if (next <= 0) {
      // The running copy crashes; the copy in storage is untouched and has to be loaded again.
      await top.update({ 'system.rating': orig, 'flags.The2ndChumming3e.stored': true, 'flags.The2ndChumming3e.-=spawnOrig': null });
      await SR3EActor._wormCard(`${wormName}: ${top.name} crashes`, `<div class="sr-staging-result" style="color:var(--sr-red)">${top.name} is drained to 0 and crashes out of active memory;
        reloading it from storage brings back rating ${orig}. The worm moves on to the next highest-rated utility (MTX 93–94).</div>`);
    } else {
      await top.update({ 'system.rating': next, 'flags.The2ndChumming3e.spawnOrig': orig });
      ui.notifications.info(`${wormName}: ${top.name} ${cur} → ${next}.`);
    }
  }

  /**
   * One worm's effect, or getting rid of it: crashworm against a utility being run (MTX 93),
   * dataworm's logon roll (MTX 93), spawnworm's end-of-turn drain (MTX 93), tapeworm against a
   * finished download (MTX 94); disinfect = Computer against MPCP + worm rating − Disinfect
   * utility (MTX 92).
   */
  async rollOrthodoxWormEffect(idx, kind) {
    const worms = this.orthoWorms();
    const w = worms[idx];
    if (!w) return;
    const name = `${w.type}-${w.rating}`;
    const mpcp = Math.max(2, this.orthoMpcp());
    const line = (r, dice, tn, what) => `<div class="sr-miji-result-grid"><div>${dice} dice vs TN ${tn}${what ? ` (${what})` : ''}: ${r.successes} success${r.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div></div>`;
    if (kind === 'crash') {
      const utils = this.orthoLoadedPrograms();
      if (!utils.length) return void ui.notifications.warn('No utility is running.');
      let pick = null;
      await foundry.applications.api.DialogV2.wait({
        window: { title: `${name}: utility run` },
        content: `<div style="padding:8px 0;display:flex;gap:10px;flex-wrap:wrap">
          <label>Utility: <select id="cw-util">${utils.map(u => `<option value="${u.id}">${u.name} (${u.system.rating ?? 0})</option>`).join('')}</select></label>
          <label>Crashguard: <input type="number" id="cw-guard" value="0" min="0" max="20" style="width:50px"></label></div>`,
        buttons: [
          { label: 'Roll', action: 'ok', default: true, callback: (_e, _b, d) => {
            pick = { id: d.element.querySelector('#cw-util')?.value, guard: Math.max(0, parseInt(d.element.querySelector('#cw-guard')?.value) || 0) };
          } },
          { label: 'Cancel', action: 'cancel' },
        ],
      });
      if (!pick) return;
      const u  = utils.find(x => x.id === pick.id);
      const tn = Math.max(2, (u?.system?.rating ?? 0) + pick.guard);
      const r  = await SR3EActor.rollInteractive(this, w.rating, tn, `${name}: ${u?.name}`);
      return SR3EActor._wormCard(`${name} vs ${u?.name}`, line(r, w.rating, tn, `${u?.name}${pick.guard ? ` + crashguard ${pick.guard}` : ''}`)
        + `<div class="sr-staging-result" style="color:${r.successes ? 'var(--sr-red)' : 'var(--sr-green)'}">${r.successes ? `✗ ${u?.name} suffers errors: roll on the Glitch Table (MTX 82).` : '✓ The utility runs clean.'}</div>`);
    }
    if (kind === 'tape') {
      const r = await SR3EActor.rollInteractive(this, w.rating, mpcp, `${name}: download`);
      return SR3EActor._wormCard(`${name}: download finished`, line(r, w.rating, mpcp, 'MPCP')
        + `<div class="sr-staging-result" style="color:${r.successes ? 'var(--sr-red)' : 'var(--sr-green)'}">${r.successes ? '✗ The file is corrupted beyond recovery (MTX 94).' : '✓ The download is intact.'}</div>`);
    }
    if (kind === 'data') return this.orthoDatawormLogon([idx]);
    if (kind === 'spawn') return this._orthoSpawnDrain(w.drain ?? 0, name);
    if (kind === 'disinfect') {
      const comp = this.items.find(i => i.type === 'skill' && /^computer/i.test(i.name) && isActiveSkillItem(i));
      const dis  = this.orthoLoadedPrograms().filter(p => /^disinfect/i.test(p.name)).reduce((m, p) => Math.max(m, p.system.rating ?? 0), 0);
      const tn   = Math.max(2, this.orthoMpcp() + w.rating - dis);
      const dice = comp?.system?.rating ?? 0;
      const r    = await SR3EActor.rollInteractive(this, dice, tn, `${this.name}: disinfect ${name}`);
      if (r.successes > 0) await this._orthoSetWorms(worms.filter((_, i) => i !== idx));
      return SR3EActor._wormCard(`${this.name} disinfects ${name}`, line(r, dice, tn, `MPCP ${this.orthoMpcp()} + ${w.rating}${dis ? ` − Disinfect ${dis}` : ''}`)
        + `<div class="sr-staging-result" style="color:${r.successes ? 'var(--sr-green)' : 'var(--sr-red)'}">${r.successes ? '✓ The worm is removed (MTX 92).' : '✗ The worm is still there.'}</div>`);
    }
  }

  /**
   * Dataworms on a grid logon (MTX 93): 1D6 each; on a 1 the worm sends a report, and the user
   * rolls persona Sensor against 4 + worm rating to notice it. A noticed report is an icon with
   * rating + 3D6 Initiative and Evasion = worm rating, always illegitimate, that tries to evade him.
   */
  async orthoDatawormLogon(only = null) {
    const worms = this.orthoWorms();
    for (const [i, w] of worms.entries()) {
      if (w.type !== 'Dataworm' || (only && !only.includes(i))) continue;
      const roll = SR3EActor._orthoD6();
      const name = `${w.type}-${w.rating}`;
      if (roll !== 1) {
        await ChatMessage.create({ speaker: { alias: 'Matrix' }, whisper: ChatMessage.getWhisperRecipients('GM').map(u => u.id),
          content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">🪱 ${name} in ${this.name}'s deck</div>
            <div style="font-size:12px">Logon roll ${roll}: no report this time (a 1 sends one, MTX 93).</div></div>` });
        continue;
      }
      const sensor = this.orthoPersonaAttr('sensor');
      const tn = 4 + w.rating;
      const r  = await SR3EActor.rollInteractive(this, sensor, tn, `${this.name}: Sensor vs ${name} report`);
      await SR3EActor._wormCard(`${name}: report sent from ${this.name}'s deck`, `
        <div style="font-size:12px">Logon roll 1: the dataworm sends its log (MTX 93).</div>
        <div class="sr-miji-result-grid"><div>Sensor ${sensor} vs TN ${tn}: ${r.successes} success${r.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div></div>
        <div class="sr-staging-result" style="color:${r.successes ? 'var(--sr-amber)' : 'var(--sr-red)'}">${r.successes
          ? `${this.name} spots the report: an icon with ${w.rating} + 3D6 Initiative and Evasion ${w.rating}, illegitimate, with no attacks. It evades detection; if it has evaded him at the end of any Combat Turn, it escapes.`
          : 'The report goes out unnoticed.'}</div>`);
    }
  }

  /** Hacking Pool dice on one test can't exceed its base skill or attribute dice (MTX 26). */
  static _orthoPoolCap(hp, base, what) {
    if (hp > base) ui.notifications.warn(`Hacking Pool ${hp} is more than the ${base} ${what} dice: no more than the base dice may be added to one test (MTX 26).`);
  }

  /**
   * Add to the decker's security tally and tell the GM about every trigger step it reaches
   * on the current host (SR3 p.210–211: all steps reached at once go off together).
   */
  async orthoAddTally(n, reason = '') {
    // A frame or agent builds up its own security tally (MTX 90).
    const frame = this.type === 'agent';
    const old  = frame ? (this.system.securityTally ?? 0) : (this.system.orthodoxRunState?.securityTally ?? 0);
    // A traced intruder's tally rises 1 extra point with every increase (MTX 106).
    const tracedHere = n > 0 && this.getFlag('The2ndChumming3e', 'traced') === this.orthoHostId();
    if (tracedHere) { n += 1; reason = `${reason}${reason ? ' ' : ''}(+1: traced, MTX 106)`; }
    const next = old + Math.max(0, n);
    if (next === old) return old;
    await this.update({ [frame ? 'system.securityTally' : 'system.orthodoxRunState.securityTally']: next });
    const host = game.actors.get(this.orthoHostId());
    const hit  = (host?.system?.triggerSteps ?? [])
      .filter(t => (t.tally ?? 0) > old && (t.tally ?? 0) <= next)
      .sort((a, b) => (a.tally ?? 0) - (b.tally ?? 0));
    if (hit.length) {
      await ChatMessage.create({
        speaker: { alias: host.name },
        whisper: ChatMessage.getWhisperRecipients('GM').map(u => u.id),
        content: `<div class="sr-roll-card sr-miji-card">
          <div class="sr-roll-header">🚨 ${this.name}: trigger step${hit.length > 1 ? 's' : ''} reached on ${host.name}</div>
          <div style="font-size:12px">Security tally ${old} → ${next}${reason ? ` (${reason})` : ''}.</div>
          <ul style="margin:4px 0 0 16px;font-size:12px">${hit.map(t => `<li><strong>${t.tally}</strong>: ${t.event || '<em>no event set</em>'}</li>`).join('')}</ul>
          <div style="font-size:11px;color:var(--sr-muted)">Every step reached goes off at once (SR3 p.211).</div>
        </div>`,
      });
    }
    return next;
  }

  /** IC the decker is suppressing on the current host: [{ id, name, rating }] (SR3 p.212). */
  orthoSuppressed() {
    return this.getFlag('The2ndChumming3e', 'suppressedIC') ?? [];
  }

  /**
   * The crash card's choice (SR3 p.212): suppress the IC (Detection Factor −1 while on the
   * host) or let it crash (security tally + its rating).
   */
  static async handleICSuppress(btn) {
    const c = JSON.parse(btn.dataset.payload);
    const decker = game.actors.get(c.deckerActorId);
    if (!decker) return;
    btn.closest('.sr-soak-action')?.querySelectorAll('button').forEach(b => { b.disabled = true; });
    if (btn.dataset.mode === 'suppress') {
      const list = [...decker.orthoSuppressed(), { id: c.icActorId, name: c.icName, rating: c.rating }];
      await decker.setFlag('The2ndChumming3e', 'suppressedIC', list);
      ui.notifications.info(`${decker.name} suppresses ${c.icName}: Detection Factor now ${decker.orthoDetectionFactor()}.`);
    } else {
      const tally = await decker.orthoAddTally(c.rating ?? 0, `${c.icName} crashed`);
      ui.notifications.info(`${c.icName} crashes: ${decker.name}'s security tally +${c.rating} → ${tally}.`);
    }
  }

  /**
   * Combat maneuvers (SR3 p.224–225): an Opposed Test, the maneuvering icon's Evasion against
   * the opposing icon's Sensor; IC use the host's Security Value for either. Each side's TN is
   * the other side's rating: the maneuverer's TN = opposing Sensor − Cloak, the opposer's TN =
   * maneuverer's Evasion − Lock-On. Hacking Pool may be added. A tie or worse fails.
   */
  async rollOrthodoxManeuver() {
    const sys  = this.system;
    const host = game.actors.get(sys.orthodoxRunState?.currentHostId ?? '');
    if (!host) return void ui.notifications.warn('Log on to a host first.');
    const sv    = host.system.orthodoxSecurityValue ?? 0;
    const deck  = sys.orthodoxDeck ?? {};
    const prog  = re => this.orthoLoadedPrograms().filter(i => re.test(i.name))
      .reduce((m, i) => Math.max(m, this.orthoProgRating(i)), 0);
    const cloak = prog(/^cloak/i), lockOn = prog(/^lock-?on/i);
    // Persona damage and deathworms raise the persona's TNs (SR3 p.125, 226; MTX 93).
    const cmMod = SR3EActor.orthoCMMod(sys.orthodoxMatrixCM?.value ?? 0) + this.orthoWormTN();
    const hpAvail = sys.derived?.availableOrthodoxHackingPool ?? 0;
    const ics  = SR3EActor.orthoRunningIC(host);
    const icOpts = ics.map(a => `<option value="${a.id}">${a.name}</option>`).join('');

    let res = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Combat Maneuver` },
      content: `<div style="padding:8px 0;display:flex;flex-direction:column;gap:8px">
        <label>Maneuver:
          <select id="mv-type" style="margin-left:4px">
            <option value="evade">Evade detection</option>
            <option value="parry">Parry attack</option>
            <option value="position">Position attack</option>
          </select></label>
        <label>Against:
          <select id="mv-opp" style="margin-left:4px">${icOpts}<option value="">Another icon (enter its rating)</option></select></label>
        <label>Who maneuvers:
          <select id="mv-who" style="margin-left:4px">
            <option value="decker">${this.name}</option>
            <option value="opp">The opposing icon</option>
          </select></label>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>Other icon's Sensor / Evasion (if not IC):
            <input type="number" id="mv-other" value="${sv}" min="0" style="width:50px"></label>
          <label>Hacking Pool (available ${hpAvail}):
            <input type="number" id="mv-hp" value="0" min="0" max="${hpAvail}" style="width:50px"></label>
        </div>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">Evasion ${deck.evasion ?? 0} · Sensor ${deck.sensor ?? 0} ·
          Cloak ${cloak} · Lock-On ${lockOn}${cmMod ? ` · damage/worms +${cmMod} TN` : ''}. IC use the host's Security Value (${sv}).
          A tie or worse fails (SR3 p.224).</p>
      </div>`,
      buttons: [
        { label: 'Roll', action: 'ok', default: true, callback: (_e, _b, dlg) => {
          const q = x => dlg.element.querySelector(x);
          res = { type: q('#mv-type').value, oppId: q('#mv-opp').value, who: q('#mv-who').value,
                  other: Math.max(0, parseInt(q('#mv-other').value) || 0), hp: Math.max(0, parseInt(q('#mv-hp').value) || 0) };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!res) return;
    const opp   = res.oppId ? game.actors.get(res.oppId) : null;
    const oppName = opp?.name ?? 'Opposing icon';
    const oppR  = opp ? sv : res.other;           // IC: Security Value for Evasion and Sensor
    const hp    = Math.min(res.hp, hpAvail);
    SR3EActor._orthoPoolCap(hp, res.who === 'decker' ? (deck.evasion ?? 0) : (deck.sensor ?? 0), res.who === 'decker' ? 'Evasion' : 'Sensor');
    if (hp > 0) await this.update({ 'system.hackingPoolSpent': (sys.hackingPoolSpent ?? 0) + hp });

    const dMan  = res.who === 'decker';
    const dDice = (dMan ? (deck.evasion ?? 0) : (deck.sensor ?? 0)) + hp;
    const dTN   = Math.max(2, (dMan ? oppR - cloak : oppR - lockOn) + cmMod);
    const oDice = oppR;
    const oTN   = Math.max(2, dMan ? (deck.evasion ?? 0) : (deck.sensor ?? 0));
    const dRes  = await SR3EActor._resolveOrthoRoll(this, dDice, dTN, `${this.name}: ${dMan ? 'Evasion' : 'Sensor'}`);
    const oRes  = await SR3EActor._resolveOrthoRoll(opp ?? this, oDice, oTN, `${oppName}: ${dMan ? 'Sensor' : 'Evasion'}`);
    const manHits = dMan ? dRes.successes : oRes.successes;
    const oppHits = dMan ? oRes.successes : dRes.successes;
    const manName = dMan ? this.name : oppName, opName = dMan ? oppName : this.name;
    const net = manHits - oppHits;
    const label = { evade: 'Evade detection', parry: 'Parry attack', position: 'Position attack' }[res.type];
    let effect;
    if (net > 0) {
      effect = {
        evade: manName === this.name
          ? `${this.name} evades ${oppName}${opp ? `: it re-detects him after ${net} Combat Turn${net !== 1 ? 's' : ''}, 1 turn sooner per point added to his security tally` : ''} (SR3 p.225).`
          : `${oppName} evades ${this.name}: he needs a Locate IC (or Locate Decker) operation to find it again (SR3 p.225).`,
        parry: `Attacks against ${manName} are +${net} TN until ${opName}'s next attack (SR3 p.225).`,
        position: `${manName}'s next attack: −${net} TN or +${net} Power (SR3 p.225).`,
      }[res.type];
    } else if (res.type === 'position' && net < 0) {
      effect = `The maneuver backfires: ${opName}'s next attack gets −${-net} TN or +${-net} Power (SR3 p.225).`;
    } else {
      effect = `The maneuver fails (${manHits} vs ${oppHits}).`;
    }
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">🌀 ${label}: ${manName} vs ${opName}</div>
        <div class="sr-miji-result-grid">
          <div><strong>${this.name}</strong> (${dMan ? 'Evasion' : 'Sensor'}${hp ? ` + ${hp} HP` : ''}): ${dDice} dice vs TN ${dTN}: ${dRes.successes}<br>${SR3EActor._orthoDiceHtml(dRes)}</div>
          <div><strong>${oppName}</strong> (${opp ? 'Security Value' : dMan ? 'Sensor' : 'Evasion'}): ${oDice} dice vs TN ${oTN}: ${oRes.successes}<br>${SR3EActor._orthoDiceHtml(oRes)}</div>
        </div>
        <div class="sr-staging-result" style="color:${net > 0 ? 'var(--sr-green)' : 'var(--sr-muted)'}">${effect}</div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  // ── Programming (MTX 76–81) ────────────────────────────────────────────────

  /** Computer (Programming) dice: Computer plus a Programming specialisation's extra dice. */
  orthoProgrammingDice() {
    const comp = this.items.find(i => isActiveSkillItem(i) && /^computer/i.test(i.name));
    if (!comp) return { dice: 0, label: 'no Computer skill' };
    const spec = SR3EItem.matchSpec(comp, 'programming');
    const dice = (comp.system.rating ?? 0) + (spec ? spec.level : 0);
    return { dice, label: spec ? `Computer (${spec.name}) ${dice}` : `Computer ${dice}` };
  }

  /** Program presets: the character's own programs (to upgrade), then the Orthodox program compendium. */
  async _orthoProgramPresets() {
    const own = this.items.filter(i => i.type === 'program')
      .map(i => ({ name: i.name, mult: i.system.multiplier ?? 1, rating: i.system.rating ?? 0, own: true }));
    let pack = [];
    try {
      const idx = await game.packs.get('The2ndChumming3e.sr3e-odm-programs')?.getIndex({ fields: ['system.multiplier'] });
      pack = (idx ? [...idx] : []).map(e => ({ name: e.name, mult: e.system?.multiplier ?? 1, rating: 0 }))
        .sort((a, b) => a.name.localeCompare(b.name));
    } catch (_e) { /* no compendium */ }
    return [...own, ...pack];
  }

  static _orthoPresetOpts(presets) {
    const esc = t => String(t).replace(/"/g, '&quot;');
    return `<option value="" data-name="" data-mult="1" data-rating="0">Other (enter below)</option>` +
      presets.map(p => `<option data-name="${esc(p.name)}" data-mult="${p.mult}" data-rating="${p.rating}">${p.own ? `Upgrade: ${p.name} (Rating ${p.rating})` : p.name} ×${p.mult}</option>`).join('');
  }

  /**
   * Program plan (MTX 78–79): a Program Design Knowledge skill against TN 4 + the Program Planning
   * Table. Each success is −1 TN on the Programming Test. Remembered on the character for that test.
   */
  async rollOrthodoxProgramPlan() {
    const presets = await this._orthoProgramPresets();
    const design  = this.items.filter(i => i.type === 'skill' && /design/i.test(i.name))
      .sort((a, b) => (b.system.rating ?? 0) - (a.system.rating ?? 0))[0];
    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      if (!html.querySelector?.('#ppl-preview')) return;
      Hooks.off('renderDialogV2', hookId);
      const q = x => html.querySelector(x);
      const upd = () => {
        const r = parseInt(q('#ppl-rating').value) || 1, o = parseInt(q('#ppl-opts').value) || 0, m = parseFloat(q('#ppl-mult').value) || 1;
        const pl = orthoProgramPlan({ rating: r, options: o, mult: m, size: orthoProgramSize(r + (parseInt(q('#ppl-inc').value) || 0), m) });
        q('#ppl-tn').value = pl.tn;
        q('#ppl-preview').textContent = `Takes ${pl.hours} hours; the plan uses ${pl.mp} Mp.`;
      };
      q('#ppl-preset').addEventListener('change', () => {
        const o = q('#ppl-preset').selectedOptions[0];
        if (o.dataset.name) { q('#ppl-name').value = o.dataset.name; q('#ppl-mult').value = o.dataset.mult; }
        upd();
      });
      html.querySelectorAll('#ppl-rating,#ppl-opts,#ppl-mult,#ppl-inc').forEach(e => e.addEventListener('input', upd));
      upd();
    });
    let v = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Program Plan` },
      content: `<div style="display:flex;flex-direction:column;gap:6px;padding:6px 0">
        <label>Program: <select id="ppl-preset">${SR3EActor._orthoPresetOpts(presets)}</select></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Name <input id="ppl-name" type="text" value="" style="width:120px"></label>
          <label>Multiplier <input id="ppl-mult" type="number" value="1" min="1" style="width:50px"></label>
          <label>Rating <input id="ppl-rating" type="number" value="4" min="1" style="width:50px"></label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Options <input id="ppl-opts" type="number" value="0" min="0" style="width:50px"></label>
          <label>Rating change from options <input id="ppl-inc" type="number" value="0" style="width:50px"></label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Design skill dice <input id="ppl-dice" type="number" value="${design?.system?.rating ?? 0}" min="0" style="width:50px"></label>
          <label>TN <input id="ppl-tn" type="number" value="4" min="2" style="width:50px"></label>
        </div>
        <p id="ppl-preview" style="margin:0;font-size:11px"></p>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">${design ? `Using ${design.name}. ` : 'No Program Design Knowledge skill found (e.g. Combat Utility Design): enter its dice. '}
          TN 4: rating 1–4 −1, 5–9 +0, 10+ +1, +1 per option. Each success is −1 TN on the Programming Test (MTX 78–79).</p>
      </div>`,
      buttons: [
        { label: 'Roll', action: 'ok', default: true, callback: (_e, _b, dlg) => {
          const q = x => dlg.element.querySelector(x);
          v = { name: q('#ppl-name').value.trim() || 'Program', mult: parseFloat(q('#ppl-mult').value) || 1,
                rating: parseInt(q('#ppl-rating').value) || 1, opts: parseInt(q('#ppl-opts').value) || 0,
                inc: parseInt(q('#ppl-inc').value) || 0,
                dice: Math.max(0, parseInt(q('#ppl-dice').value) || 0), tn: Math.max(2, parseInt(q('#ppl-tn').value) || 4) };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    Hooks.off('renderDialogV2', hookId);
    if (!v) return;
    if (!v.dice) game.sr3e.SR3EItem.ruleWarn('A program plan needs a Program Design Knowledge skill (MTX 78).');
    const pl  = orthoProgramPlan({ rating: v.rating, options: v.opts, mult: v.mult, size: orthoProgramSize(v.rating + v.inc, v.mult) });
    const res = await SR3EActor.rollInteractive(this, v.dice, v.tn, `${this.name}: program plan`);
    await this.setFlag('The2ndChumming3e', 'orthoProgramPlan', { name: v.name, rating: v.rating, successes: res.successes });
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">📝 Program plan — ${v.name}-${v.rating}</div>
        <div class="sr-miji-result-grid"><div>${v.dice} dice vs TN ${v.tn}: <strong>${res.successes} success${res.successes !== 1 ? 'es' : ''}</strong><br>${SR3EActor._orthoDiceHtml(res)}</div></div>
        <div class="sr-staging-result">${res.successes ? `−${res.successes} TN on the Programming Test` : 'No successes: the plan gives no TN bonus'}</div>
        <div style="font-size:11px;color:var(--sr-muted);text-align:center">Takes ${pl.hours} hours; the plan uses ${pl.mp} Mp (MTX 78).</div></div>`,
    });
    return res.successes;
  }

  /**
   * Computer (Programming) Test (MTX 79–81): TN = the unmodified rating with the Programming
   * Modifiers Table; complementary dice from a suite (its rating) or a mainframe environment (its
   * Security Value), never more than the Computer (Programming) skill; Task Pool allowed, Hacking
   * Pool not. Successes divide the base time; a failure is found out after base ÷ 2D6 days.
   */
  async rollOrthodoxProgramming() {
    const presets = await this._orthoProgramPresets();
    const own     = this.orthoProgrammingDice();
    const plan    = this.getFlag('The2ndChumming3e', 'orthoProgramPlan');
    const codes   = ['Blue', 'Green', 'Orange', 'Red'].map(c => `<option>${c}</option>`).join('');
    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      if (!html.querySelector?.('#prg-preview')) return;
      Hooks.off('renderDialogV2', hookId);
      const q = x => html.querySelector(x);
      const num = (x, d = 0) => { const n = parseFloat(q(x).value); return Number.isFinite(n) ? n : d; };
      const upd = () => {
        const r = num('#prg-rating', 1), m = num('#prg-mult', 1), d = r + num('#prg-inc');
        const size = orthoProgramSize(d, m), cur = num('#prg-cur');
        const base = orthoUpgradeBase(size, cur ? orthoProgramSize(cur, m) : 0);
        const pv = q('#prg-plan').value.trim();
        q('#prg-tn').value = orthoProgrammingTN({ rating: r, plan: pv === '' ? null : parseInt(pv) || 0,
          doubleMem: q('#prg-dbl').checked, mainframe: q('#prg-main').value });
        q('#prg-preview').textContent = `Design size ${size} Mp → base time ${base} days${cur ? ' (upgrade)' : ''}.`;
      };
      q('#prg-preset').addEventListener('change', () => {
        const o = q('#prg-preset').selectedOptions[0];
        if (o.dataset.name) {
          q('#prg-name').value = o.dataset.name; q('#prg-mult').value = o.dataset.mult;
          q('#prg-cur').value = o.dataset.rating; if (+o.dataset.rating) q('#prg-rating').value = +o.dataset.rating + 1;
          if (plan?.name === o.dataset.name) q('#prg-plan').value = plan.successes;
        }
        upd();
      });
      html.querySelectorAll('input,select').forEach(e => e.addEventListener('input', upd));
      html.querySelectorAll('input[type=checkbox],select').forEach(e => e.addEventListener('change', upd));
      upd();
    });
    let v = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Programming` },
      content: `<div style="display:flex;flex-direction:column;gap:6px;padding:6px 0">
        <label>Program: <select id="prg-preset">${SR3EActor._orthoPresetOpts(presets)}</select></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Name <input id="prg-name" type="text" value="${(plan?.name ?? '').replace(/"/g, '&quot;')}" style="width:120px"></label>
          <label>Multiplier <input id="prg-mult" type="number" value="1" min="1" style="width:50px"></label>
          <label>Rating <input id="prg-rating" type="number" value="${plan?.rating ?? 4}" min="1" style="width:50px"></label>
          <label>Rating change from options <input id="prg-inc" type="number" value="0" style="width:50px"></label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Upgrading from design rating <input id="prg-cur" type="number" value="0" min="0" style="width:50px"></label>
          <label><input id="prg-persona" type="checkbox"> Persona program</label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Plan successes <input id="prg-plan" type="text" value="${plan ? plan.successes : ''}" placeholder="no plan" style="width:60px"></label>
          <label><input id="prg-dbl" type="checkbox"> Double the memory</label>
          <label>Suite rating <input id="prg-suite" type="number" value="0" min="0" style="width:50px"></label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Mainframe <select id="prg-main"><option value="">none</option>${codes}</select></label>
          <label>its Security Value <input id="prg-sv" type="number" value="0" min="0" style="width:50px"></label>
          <label>Task Pool <input id="prg-task" type="number" value="0" min="0" style="width:50px"></label>
        </div>
        <label>Team: the others' Computer (Programming) <input id="prg-team" type="text" placeholder="e.g. 5, 2, 7" style="width:120px"></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <label>TN <input id="prg-tn" type="number" value="4" min="2" style="width:50px"></label>
          <label><input id="prg-secret" type="checkbox" checked> Result to the GM only</label>
        </div>
        <p id="prg-preview" style="margin:0;font-size:11px"></p>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">${own.label}. TN = the unmodified rating: −1 per plan success, +2 with no plan,
          −2 for double the memory, mainframe −1/−2/−3/−4 (Blue–Red, and counts as double memory). Base time = design size in days;
          an upgrade takes the difference, at least 25% (MTX 78–81).</p>
      </div>`,
      buttons: [
        { label: 'Roll', action: 'ok', default: true, callback: (_e, _b, dlg) => {
          const q = x => dlg.element.querySelector(x);
          const n = (x, d = 0) => { const k = parseFloat(q(x).value); return Number.isFinite(k) ? k : d; };
          const pv = q('#prg-plan').value.trim();
          v = { name: q('#prg-name').value.trim() || 'Program', mult: n('#prg-mult', 1), rating: Math.max(1, n('#prg-rating', 1)),
                inc: n('#prg-inc'), cur: n('#prg-cur'), persona: q('#prg-persona').checked,
                plan: pv === '' ? null : parseInt(pv) || 0, suite: n('#prg-suite'), main: q('#prg-main').value, sv: n('#prg-sv'),
                task: n('#prg-task'), team: q('#prg-team').value.split(/[,\s]+/).map(Number).filter(x => x > 0),
                tn: Math.max(2, n('#prg-tn', 2)), secret: q('#prg-secret').checked };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    Hooks.off('renderDialogV2', hookId);
    if (!v) return;

    const warn  = t => game.sr3e.SR3EItem.ruleWarn(t);
    const mine  = own.dice + v.task;                     // Task Pool is added to the skill (MTX 79–80)
    const team  = v.team.length ? orthoProgrammingTeam([mine, ...v.team]) : null;
    const top   = team ? team.maxRating : own.dice;
    const cap   = v.persona ? Math.floor(top * 1.5) : top;
    if (v.rating > cap) warn(`Rating ${v.rating} is over ${v.persona ? '1.5 × ' : ''}the Computer (Programming) skill (${cap}) (MTX 76${team ? ', 80' : ''}).`);
    if (team && v.team.length + 1 > team.maxMembers) warn(`A team can have at most ${team.maxMembers} members, half the highest skill (MTX 80).`);
    if (v.main && v.sv > own.dice * 2) warn(`A mainframe environment can't be rated over twice the Computer (Programming) skill (${own.dice * 2}) (MTX 79).`);
    const skillDice = team ? team.dice : mine;
    const compRaw   = v.main ? v.sv : v.suite;
    const comp      = Math.min(compRaw, team ? team.dice : own.dice);
    if (compRaw > comp) warn(`Complementary dice are capped at the Computer (Programming) skill: ${comp} (MTX 78).`);

    const design = v.rating + v.inc;
    const size   = orthoProgramSize(design, v.mult);
    const base   = orthoUpgradeBase(size, v.cur ? orthoProgramSize(v.cur, v.mult) : 0);
    const res    = await SR3EActor.rollInteractive(this, skillDice + comp, v.tn, `${this.name}: programming ${v.name}`);
    const out    = orthoProgrammingResult({ base, successes: res.successes, members: team ? v.team.length + 1 : 1,
      flaw2d6: SR3EActor._orthoD6() + SR3EActor._orthoD6() });
    const result = out.ok
      ? `<div class="sr-staging-result" style="color:var(--sr-green)">✓ Done in <strong>${out.days} day${out.days !== 1 ? 's' : ''}</strong> (${out.days * 8} hours of work: ${base} ÷ ${res.successes})</div>
         ${team ? `<div style="font-size:11px;text-align:center">Each of the ${v.team.length + 1} team members works at least ${out.perMember} days (MTX 80).</div>` : ''}
         <div style="font-size:11px;color:var(--sr-muted);text-align:center">The result is source code: object code copies are cooked from it (MTX 55, 81).</div>`
      : `<div class="sr-staging-result" style="color:var(--sr-red)">✗ No successes: after <strong>${out.flawDays} day${out.flawDays !== 1 ? 's' : ''}</strong> (${base} ÷ 2D6) the programmer realizes the design is flawed and must start again (MTX 79).</div>`;
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      whisper: v.secret ? ChatMessage.getWhisperRecipients('GM').map(u => u.id) : [],
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">⌨ Programming — ${v.name}-${v.rating}${v.cur ? ` (upgrade from ${v.cur})` : ''}</div>
        <div style="font-size:11px;color:var(--sr-muted);text-align:center">Design rating ${design}, ×${v.mult}: ${size} Mp, base time ${base} days.
          ${team ? `Team of ${v.team.length + 1}: average ${team.dice} dice.` : own.label}${v.task ? ` + ${v.task} Task Pool` : ''}${comp ? ` + ${comp} complementary` : ''} vs TN ${v.tn}.</div>
        <div class="sr-miji-result-grid"><div>${res.successes} success${res.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(res)}</div></div>
        ${result}</div>`,
    });
    if (plan && plan.name === v.name) await this.unsetFlag('The2ndChumming3e', 'orthoProgramPlan');
    return out;
  }

  /**
   * Matrix data search (MTX 129–131): Computer (Search Operations) vs the Search Test Table TN.
   * No Hacking Pool. Each success past the first buys more information or divides the base time.
   * Offered in both Matrix rulesets (Matrix Defragged mentions Matrix legwork but gives no rules).
   */
  async rollMatrixSearch() {
    const ortho = game.settings.get('The2ndChumming3e', 'matrixRuleset') === 'orthodox';
    const sys   = this.system;
    const comp  = this.items.find(i => isActiveSkillItem(i) && /^computer/i.test(i.name));
    const spec  = comp ? SR3EItem.matchSpec(comp, 'search') : null;
    const ett   = this.items.find(i => isActiveSkillItem(i) && /^etiquette/i.test(i.name));
    const ettM  = ett ? (ett.system.rating ?? 0) + (SR3EItem.matchSpec(ett, 'matrix')?.level ?? 0) : 0;
    const iface = ortho ? this.orthoInterface() : null;
    const init  = ortho ? this.orthoMatrixInit() : null;
    const browse = ortho ? Math.max(0, ...this.orthoLoadedPrograms().filter(p => /^browse/i.test(p.name)).map(p => this.orthoProgRating(p))) : 0;
    const tortoise = !ortho && sys.matrixUserMode === 'TRM';
    const intl  = sys.attributes?.intelligence?.value ?? 0;
    const types = Object.entries(MATRIX_SEARCH_TYPES).map(([k, t]) => `<option value="${k}"${k === 'standard' ? ' selected' : ''}>${t.label} (TN ${t.tn}, ${t.timeLabel})</option>`).join('');
    const dbs   = MATRIX_SAMPLE_DATABASES.map(d => `<option value="${d.mod}">${d.name} (${d.mod >= 0 ? '+' : ''}${d.mod})</option>`).join('');
    const chk   = (id, on, label) => `<label><input id="${id}" type="checkbox"${on ? ' checked' : ''}> ${label}</label>`;
    const read  = root => {
      const q = x => root.querySelector(x);
      const n = (x, d = 0) => { const k = parseInt(q(x).value); return Number.isFinite(k) ? k : d; };
      return { topic: q('#msr-topic').value.trim(), type: q('#msr-type').value, area: q('#msr-area').value,
        knowledge: q('#msr-know').value, lowProfile: q('#msr-low').checked, extraSearches: n('#msr-extra'),
        computer: q('#msr-comp').value, coldAsist: q('#msr-cold').checked, init4d6: q('#msr-init').checked,
        dbMod: n('#msr-dbmod'), browse6: q('#msr-browse').checked, contact: q('#msr-contact').checked,
        etiquette5: q('#msr-ett').checked, grids: Math.max(1, n('#msr-grids', 1)), assist: q('#msr-assist').value,
        assistBrowse6: q('#msr-abrowse').checked, assistCore6: q('#msr-acore').checked, other: n('#msr-other'),
        tn: Math.max(2, n('#msr-tn', 2)) };
    };
    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      if (!html.querySelector?.('#msr-tn')) return;
      Hooks.off('renderDialogV2', hookId);
      const q = x => html.querySelector(x);
      const upd = () => {
        const v = read(html);
        const specific = v.area === 'specific';
        q('#msr-specific').style.display = specific ? '' : 'none';
        q('#msr-general').style.display  = specific ? 'none' : '';
        q('#msr-tn').value = matrixSearchTN(v).tn;
      };
      q('#msr-db').addEventListener('change', () => { if (q('#msr-db').value !== '') q('#msr-dbmod').value = q('#msr-db').value; upd(); });
      html.querySelectorAll('input,select').forEach(e => { if (e.id !== 'msr-tn') { e.addEventListener('input', upd); e.addEventListener('change', upd); } });
      q('#msr-topic').addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
      upd();
    });
    let v = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Data Search` },
      content: `<div style="display:flex;flex-direction:column;gap:6px;padding:6px 0">
        <label>Looking for <input id="msr-topic" type="text" placeholder="e.g. Mr. Johnson's real name" style="width:220px"></label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Type <select id="msr-type">${types}</select></label>
          <label>Area <select id="msr-area"><option value="general">General Matrix search</option><option value="specific">Specific database / archive</option></select></label>
        </div>
        <div id="msr-specific" style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Database <select id="msr-db"><option value="">Other</option>${dbs}</select></label>
          <label>Search modifier <input id="msr-dbmod" type="number" value="0" style="width:50px"></label>
          ${chk('msr-browse', browse >= 6, 'Browse utility 6+')}
        </div>
        <div id="msr-general" style="display:flex;gap:8px;flex-wrap:wrap">
          ${chk('msr-contact', false, 'Has a database / data haven contact')}
          ${chk('msr-ett', ettM >= 5, 'Etiquette (Matrix) 5+')}
          <label>Grids <input id="msr-grids" type="number" value="1" min="1" style="width:45px"></label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Knowledge skill <select id="msr-know"><option value="">none / under 3</option><option value="3-5">3–5</option><option value="6+">6+</option></select></label>
          ${chk('msr-low', false, 'Low profile')}
          <label>Other searches running <input id="msr-extra" type="number" value="0" min="0" style="width:45px"></label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Computer <select id="msr-comp">
            <option value="deck">Cyberdeck</option>
            <option value="terminal">Cyberterminal, Response Increase ≤ 1 (time ×2)</option>
            <option value="tortoise"${tortoise ? ' selected' : ''}>Tortoise (terminal) mode (+2, time ×3)</option></select></label>
          ${chk('msr-cold', iface?.asist === 'cold', 'Cold ASIST')}
          ${chk('msr-init', (init?.dice ?? 0) >= 4, 'Matrix Initiative +4D6 or more')}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label>Assistant <select id="msr-assist"><option value="">none</option><option value="dumb">Dumb frame</option><option value="smart">Smart frame</option><option value="agent">Agent</option></select></label>
          ${chk('msr-abrowse', false, 'its browse 6+')}
          ${chk('msr-acore', false, 'its core 6+ (smart/agent)')}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <label>Other modifier <input id="msr-other" type="number" value="0" style="width:50px"></label>
          <label>TN <input id="msr-tn" type="number" value="5" min="2" style="width:50px"></label>
        </div>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">${comp ? `${comp.name}${spec ? ` (${spec.name})` : ''} ${(comp.system.rating ?? 0) + (spec?.level ?? 0)} dice` : 'No Computer skill: you will be asked how to default'}. No Hacking Pool.
          Simple: public records, addresses, schedules. Standard: personal details, credit, permits, corporate profiles.
          Detailed: full dossiers, medical records, private blueprints, internal reports (MTX 129–131).</p>
      </div>`,
      buttons: [
        { label: 'Search', action: 'ok', default: true, callback: (_e, _b, dlg) => { v = read(dlg.element); } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    Hooks.off('renderDialogV2', hookId);
    if (!v) return null;

    const warn = t => game.sr3e.SR3EItem.ruleWarn(t);
    if (v.extraSearches + 1 > matrixSearchMax(intl)) warn(`At most ${matrixSearchMax(intl)} searches at once: half Intelligence, rounded up (MTX 130).`);
    let dice, tn = v.tn, diceLabel;
    if (comp) {
      dice = (comp.system.rating ?? 0) + (spec?.level ?? 0);
      diceLabel = `${comp.name}${spec ? ` (${spec.name})` : ''} ${dice}`;
    } else {
      const def = await SR3EItem.promptDefaultChoice(this, {
        linkedAttr: 'intelligence', baseTN: tn, skillName: 'Computer',
        title: `Defaulting — ${this.name}`,
        message: `${this.name} has no <strong>Computer</strong> skill — choose how to default:`,
      });
      if (!def) return null;
      dice = def.pool; tn += def.tnMod; diceLabel = def.label;
    }
    const t     = MATRIX_SEARCH_TYPES[v.type];
    const faces = Array.from({ length: v.type === 'standard' ? 2 : 1 }, () => SR3EActor._orthoD6());
    const hours = matrixSearchHours(v.type, faces, v.computer);
    const res   = await SR3EActor.rollInteractive(this, dice, tn, `${this.name}: data search`);
    const fmt   = h => h >= 24 ? `${Math.round((h / 24) * 10) / 10} days (${h} h)` : `${h} hour${h !== 1 ? 's' : ''}`;
    const splits = matrixSearchSplits(res.successes, hours);
    const areaTxt = v.area === 'specific' ? 'specific database' : 'general Matrix search';
    const result = splits.length
      ? `<table style="width:100%;font-size:11px;border-collapse:collapse;margin-top:4px">
          <tr><th style="text-align:left">Successes for info</th><th style="text-align:left">Time</th></tr>
          ${splits.map(s => `<tr><td>${s.info}: ${s.result}</td><td>${fmt(s.hours)}${s.divide ? ` (÷ ${s.divide})` : ''}</td></tr>`).join('')}
        </table>
        <div style="font-size:11px;color:var(--sr-muted);text-align:center">Each success past the first buys more information or divides the time (MTX 130).</div>
        ${v.area === 'general' && t.cost ? `<div style="font-size:11px;text-align:center">Cost: ${t.cost}¥ an hour (GM may adjust).</div>` : ''}`
      : `<div class="sr-staging-result" style="color:var(--sr-red)">✗ Nothing found after ${fmt(hours)}.</div>`;
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">🔎 Data search — ${t.label}, ${areaTxt}</div>
        ${v.topic ? `<div style="font-size:12px;text-align:center">“${v.topic.replace(/</g, '&lt;')}”</div>` : ''}
        <div style="font-size:11px;color:var(--sr-muted);text-align:center">${diceLabel} vs TN ${tn}. Base time ${t.timeLabel} = ${fmt(hours)}${v.computer !== 'deck' ? ` (×${v.computer === 'tortoise' ? 3 : 2})` : ''}.</div>
        <div class="sr-miji-result-grid"><div>${res.successes} success${res.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(res)}</div></div>
        ${result}</div>`,
    });
    // Wrong Party Test (MTX 130): the GM rolls it in secret.
    await ChatMessage.create({
      speaker: { alias: 'Data search' },
      whisper: ChatMessage.getWhisperRecipients('GM').map(u => u.id),
      content: `<div class="sr-roll-card"><div class="sr-roll-header">👂 Wrong Party Test — ${this.name}</div>
        <div class="sr-staging-result">Roll ${v.area === 'specific' ? '1D6' : '3D6'} vs TN ${v.lowProfile ? 10 : 6}${v.lowProfile ? ' (low profile)' : ''}
          to see whether word of the search gets around (MTX 130; The Walls Have Ears, SR Companion p.63).</div></div>`,
    });
    return { successes: res.successes, tn, hours, splits };
  }

  /**
   * Medic utility (SR3 p.222): a Success Test of (rating) dice against TN 4 / 5 / 6 for a
   * Light / Moderate / Serious damaged icon; each success clears 1 box, and the program loses
   * 1 rating point per use whatever the result.
   */
  async rollOrthodoxMedic() {
    const medic = this.orthoLoadedPrograms().filter(i => /^medic/i.test(i.name))
      .sort((a, b) => this.orthoProgRating(b) - this.orthoProgRating(a))[0];
    if (!medic) return void ui.notifications.warn('Load a Medic utility first (SR3 p.222).');
    const boxes  = this.system.orthodoxMatrixCM?.value ?? 0;
    if (boxes <= 0) return void ui.notifications.info('The icon has no damage to repair.');
    if (boxes >= 10) return void ui.notifications.warn('The icon has crashed: Medic can\'t repair it.');
    const rating = this.orthoProgRating(medic);
    if ((medic.system.rating ?? 0) <= 0) return void ui.notifications.warn(`${medic.name} is down to rating 0: load a fresh copy (Swap Memory).`);
    const level  = boxes >= 6 ? 'Serious' : boxes >= 3 ? 'Moderate' : 'Light';
    const tn     = { Light: 4, Moderate: 5, Serious: 6 }[level] + this.orthoWormTN();
    const r      = await SR3EActor._resolveOrthoRoll(this, rating, tn, `${this.name}: Medic`);
    const fixed  = Math.min(boxes, r.successes);
    await this.update({ 'system.orthodoxMatrixCM.value': boxes - fixed });
    await medic.update({ 'system.rating': (medic.system.rating ?? 0) - 1 });
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">🩹 ${medic.name}: repairing ${this.name}'s icon</div>
        <div class="sr-miji-result-grid"><div>${rating} dice vs TN ${tn} (${level} damage): ${r.successes} success${r.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div></div>
        <div class="sr-staging-result">Matrix Condition Monitor ${boxes} → ${boxes - fixed}. ${medic.name} loses 1 rating point (${rating} → ${rating - 1});
          a fresh copy restores it (Swap Memory, SR3 p.222).</div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /**
   * Jacking out of an Ultraviolet host (MTX 49): Willpower (Security Value + 4) Test, −2 TN with
   * ICCM. Success jacks the decker out with a (Security Value + 4)D Stun dumpshock (ICCM: Power −2,
   * level S); failure leaves him in.
   */
  async rollOrthodoxUVJackOut() {
    const host = game.actors.get(this.system.orthodoxRunState?.currentHostId ?? '');
    if (!host?.getFlag('The2ndChumming3e', 'orthoUV')) return void ui.notifications.warn('Only an Ultraviolet host needs a jack-out test (MTX 49).');
    const sv    = host.system.orthodoxSecurityValue ?? 0;
    const iccm  = !!this.orthoInterface?.().iccm;
    const wil   = this.system.attributes?.willpower?.value ?? 0;
    const tn    = Math.max(2, sv + 4 - (iccm ? 2 : 0));
    const r     = await SR3EActor._resolveOrthoRoll(this, wil, tn, `${this.name}: jack out of ${host.name}`);
    const out   = r.successes > 0;
    const power = sv + 4 - (iccm ? 2 : 0);
    const level = iccm ? 'S' : 'D';
    await ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: this }),
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">⏏ ${this.name}: jacking out of ${host.name} (UV)</div>
        <div class="sr-miji-result-grid"><div>Willpower ${wil} vs TN ${tn}${iccm ? ' (ICCM −2)' : ''}: ${r.successes} success${r.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div></div>
        <div class="sr-staging-result">${out ? `Out — and a ${power}${level} Stun dumpshock follows (MTX 49).` : 'Still trapped in the host: try again next action (MTX 49).'}</div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
    if (!out) return;
    await this.update({ 'system.orthodoxRunState.currentHostId': '', 'system.orthodoxRunState.securityTally': 0 });
    await this.unsetFlag('The2ndChumming3e', 'suppressedIC');
    await SR3EActor._postDumpshockCard(this, { power, level, orthodox: true, header: '⚡ UV dumpshock', sourceActorId: host.id,
      lead: `<div style="font-size:11px;color:var(--sr-muted)">Jacking out of an Ultraviolet host: (Security Value + 4)D Stun${iccm ? ', ICCM: Power −2 and Serious' : ''} (MTX 49).</div>` });
  }

  /** Release one suppressed IC: Detection Factor +1, security tally + its rating (SR3 p.212). */
  async orthoReleaseSuppressed(icId) {
    const list = this.orthoSuppressed();
    const ic   = list.find(x => x.id === icId);
    if (!ic) return;
    await this.setFlag('The2ndChumming3e', 'suppressedIC', list.filter(x => x !== ic));
    const tally = await this.orthoAddTally(ic.rating ?? 0, `${ic.name} released`);
    ui.notifications.info(`${this.name} releases ${ic.name}: security tally +${ic.rating} → ${tally}.`);
  }

  /** A full Rule-of-Six roll; the player explodes any 6s by hand (SR3EActor.rollInteractive). */
  static async _resolveOrthoRoll(actor, pool, tn, label = '') {
    const r = await SR3EActor.rollInteractive(actor, pool, tn, label);
    return { successes: r.successes, dice: r.dice };
  }

  // ── Orthodox System Test ────────────────────────────────────────────────────

  async rollOrthodoxSystemTest() {
    const sys  = this.system;
    const run  = sys.orthodoxRunState ?? {};
    const deck = sys.orthodoxDeck    ?? {};
    const d    = sys.derived         ?? {};

    const hostId = run.currentHostId ?? '';
    const host   = hostId ? game.actors.get(hostId) : null;
    if (!host) {
      ui.notifications.warn('Not logged on to a host. Use the Matrix tab to set a host first.');
      return;
    }

    const subs = host.system.orthodoxSubsystems ?? {};
    const secVal = host.system.orthodoxSecurityValue ?? 0;
    if (!secVal) ui.notifications.warn('Host has no Security Value set — counter-roll will use 0 dice.');

    // Computer skill
    const compSkill     = this.items.find(i => isActiveSkillItem(i) && /computer|decking/i.test(i.name));
    const compRating    = compSkill?.system?.rating ?? 0;
    const compLabel     = compSkill?.name ?? 'Computer (none)';
    // Hacking Pool = ⌊(INT + MPCP) ÷ 3⌋ (SR3 p.207), usable on System Tests (p.209).
    const hackPool      = d.availableOrthodoxHackingPool ?? 0;
    const detectFactor  = this.orthoDetectionFactor();
    // Persona damage raises every Matrix test's TN (SR3 p.125, 226); so do deathworms (MTX 93).
    const cmMod         = SR3EActor.orthoCMMod(sys.orthodoxMatrixCM?.value) + this.orthoWormTN();

    // The host's alert status: passive or active raises every Subsystem Rating by 2 (SR3 p.211).
    const alertMod   = SR3EActor.orthoAlertMod(host);

    // Otaku: the channel for the subsystem lowers the TN by its rating, like an operational
    // utility; technoshamans get 1 more off (MTX 137, 139).
    const otaku = this.orthoOtaku?.();
    const chanMod = sub => {
      if (!otaku) return 0;
      const r = this.orthoChannel(sub);
      return r > 0 ? r + (otaku.path === 'technoshaman' ? 1 : 0) : 0;
    };
    const subsOpts = [
      ['access',  'Access',  subs.access  ?? 0],
      ['control', 'Control', subs.control ?? 0],
      ['index',   'Index',   subs.index   ?? 0],
      ['files',   'Files',   subs.files   ?? 0],
      ['slave',   'Slave',   subs.slave   ?? 0],
    ].map(([v, l, r]) => `<option value="${v}" data-rating="${r}" data-chan="${chanMod(v)}">${l} (Rating ${r}${alertMod ? ` +${alertMod} alert` : ''}${cmMod ? ` +${cmMod} damage` : ''})</option>`).join('');
    const chanNote = otaku
      ? `<p style="margin:0;font-size:11px;color:var(--sr-muted)">Otaku: the utility modifier is the subsystem's channel${otaku.path === 'technoshaman' ? ' + 1 (technoshaman)' : ''}. Channels are immune to tar IC (MTX 137–139).</p>`
      : '';
    let ostHook = null;
    if (otaku) ostHook = Hooks.on('renderDialogV2', (_app, html) => {
      const sel = html.querySelector?.('#ost-sub');
      if (!sel) return;
      Hooks.off('renderDialogV2', ostHook);
      const util = html.querySelector('#ost-util');
      sel.addEventListener('change', () => { util.value = sel.options[sel.selectedIndex]?.dataset.chan ?? 0; });
    });

    let confirmed = false, subsystem = 'access', opName = 'System Test', deckerDice = compRating, deckerTN = 0, utilMod = 0, hpAlloc = 0;

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: System Test` },
      content: `<div style="padding:8px 0;display:flex;flex-direction:column;gap:8px">
        <p style="margin:0;font-size:12px;color:var(--color-text-dark-secondary)">
          Host: <strong>${host.name}</strong> (Sec. Value ${secVal}) &nbsp;|&nbsp;
          Computer: <strong>${compRating}</strong> &nbsp;|&nbsp;
          Hacking Pool: <strong>${hackPool}</strong> &nbsp;|&nbsp;
          Detect. Factor: <strong>${detectFactor}</strong>
        </p>
        <label>Subsystem:
          <select id="ost-sub" style="width:100%;margin-top:2px">${subsOpts}</select>
        </label>
        <label>Operation name:
          <input type="text" id="ost-op" value="System Test" style="width:100%;margin-top:2px">
        </label>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>Utility TN modifier (−):
            <input type="number" id="ost-util" value="${chanMod('access')}" min="0" max="20" style="width:55px;margin-left:4px">
          </label>
          <label>Hacking Pool (0–${hackPool}):
            <input type="number" id="ost-hp" value="0" min="0" max="${hackPool}" style="width:55px;margin-left:4px">
          </label>
        </div>
        ${chanNote}
      </div>`,
      buttons: [
        {
          label: 'Roll', action: 'ok', default: true,
          callback: (_e, _b, dlg) => {
            confirmed  = true;
            const sel  = dlg.element.querySelector('#ost-sub');
            subsystem  = sel?.value ?? 'access';
            const subR = parseInt(sel?.options[sel.selectedIndex]?.dataset.rating ?? 0);
            opName     = dlg.element.querySelector('#ost-op')?.value?.trim() || 'System Test';
            utilMod    = Math.max(0, parseInt(dlg.element.querySelector('#ost-util')?.value) || 0);
            hpAlloc    = Math.min(hackPool, Math.max(0, parseInt(dlg.element.querySelector('#ost-hp')?.value) || 0));
            deckerDice = compRating + hpAlloc;
            deckerTN   = Math.max(2, subR + alertMod + cmMod - utilMod);
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (ostHook) Hooks.off('renderDialogV2', ostHook);
    if (!confirmed) return;

    SR3EActor._orthoPoolCap(hpAlloc, compRating, 'Computer');
    if (hpAlloc > 0) await this.update({ 'system.hackingPoolSpent': (sys.hackingPoolSpent ?? 0) + hpAlloc });

    const ctx = {
      deckerActorId: this.id,
      hostActorId:   hostId,
      deckerName:    this.name,
      hostName:      host.name,
      opName,
      subsystem,
      deckerDice:    Math.max(1, deckerDice),
      deckerTN,
      hostDice:      Math.max(1, secVal),
      hostTN:        Math.max(2, detectFactor),
      compLabel,
      secVal,
    };
    const payload = JSON.stringify(ctx).replace(/'/g, '&#39;');
    const _corner = (name, skill, dice, tn, tnLabel, dcls, tcls) => `
      <div class="sr-miji-corner">
        <div class="sr-miji-name">${name}</div>
        <div class="sr-miji-skill">${skill}</div>
        <div class="sr-melee-field-row"><span>Dice:</span>
          <input type="number" class="${dcls}" value="${dice}" min="1" max="40" style="width:44px"/></div>
        <div class="sr-melee-field-row"><span>${tnLabel}:</span>
          <input type="number" class="${tcls}" value="${tn}" min="2" max="30" style="width:40px"/></div>
      </div>`;

    await ChatMessage.create({
      speaker: { alias: 'System Test' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">💻 ${opName} — ${this.name} on ${host.name}</div>
        <div style="font-size:11px;color:var(--sr-muted);text-align:center;margin-bottom:4px">
          Subsystem: <strong>${subsystem.toUpperCase()}</strong>
          ${hpAlloc > 0 ? ` &nbsp;|&nbsp; HP spent: ${hpAlloc}` : ''}
        </div>
        <div class="sr-melee-boxing">
          ${_corner(this.name, compLabel, ctx.deckerDice, ctx.deckerTN,
                    'TN (subsys.)', 'sr-ost-decker-dice', 'sr-ost-decker-tn')}
          <div class="sr-melee-vs">VS</div>
          ${_corner(host.name, `Sec.Value ${secVal} dice`, ctx.hostDice, ctx.hostTN,
                    'TN (Det.Factor)', 'sr-ost-host-dice', 'sr-ost-host-tn')}
        </div>
        <div class="sr-soak-action">
          <button class="sr-ost-roll-btn" data-payload='${payload}'>💻 Roll System Test</button>
        </div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async handleOrthodoxSystemTestRoll(btn) {
    const ctx  = JSON.parse(btn.dataset.payload);
    const card = btn.closest('.sr-miji-card');
    btn.disabled = true; btn.textContent = '⏳ Rolling…';

    const deckerDice = Math.max(1, parseInt(card?.querySelector('.sr-ost-decker-dice')?.value) || ctx.deckerDice);
    const hostDice   = Math.max(1, parseInt(card?.querySelector('.sr-ost-host-dice')?.value)   || ctx.hostDice);
    const deckerTN   = Math.max(2, parseInt(card?.querySelector('.sr-ost-decker-tn')?.value)   || ctx.deckerTN);
    const hostTN     = Math.max(2, parseInt(card?.querySelector('.sr-ost-host-tn')?.value)      || ctx.hostTN);

    const deckerActor = game.actors.get(ctx.deckerActorId);
    const hostActor   = game.actors.get(ctx.hostActorId);
    if (!deckerActor || !hostActor) { ui.notifications.warn('Orthodox System Test: missing actor.'); return; }

    const dRes = await SR3EActor._resolveOrthoRoll(deckerActor, deckerDice, deckerTN, `${deckerActor?.name ?? 'Decker'} (System Test)`);
    const hRes = await SR3EActor._resolveOrthoRoll(hostActor,   hostDice,   hostTN,   `${hostActor?.name ?? 'Host'} (System Test)`);

    const dHits = dRes.successes, hHits = hRes.successes;
    const won   = dHits >= hHits;

    // Probe IC: a Probe Test of its rating against the Detection Factor on every System Test;
    // its successes add to the tally too (SR3 p.228).
    // Scout IC probes the same way until an alert (or an attack) turns it proactive (MTX 104).
    const noAlert = SR3EActor.orthoAlert(hostActor) === 'none';
    // A construct probes when it's using a probe program (MTX 92).
    const probes = SR3EActor.orthoRunningIC(hostActor).filter(ic => {
      const a = ic.orthoICActive?.() ?? { type: ic.system.orthodoxIcType };
      const n = orthoICType(a.type)?.name ?? a.type ?? '';
      return /^probe/i.test(n) || (noAlert && /^scout/i.test(n));
    });
    const probeRes = [];
    for (const p of probes) {
      const pr = p.orthoICActive?.().rating ?? p.system.rating ?? 0;
      const r = await SR3EActor._resolveOrthoRoll(p, pr, hostTN, `${p.name}: Probe Test`);
      probeRes.push({ name: p.name, rating: pr, r });
    }
    const probeHits = probeRes.reduce((n, p) => n + p.r.successes, 0);
    const tallyAdd  = hHits + probeHits;
    if (tallyAdd > 0) await deckerActor.orthoAddTally(tallyAdd, ctx.opName);

    const _dice = r => SR3EActor._orthoDiceHtml(r);

    const result = won
      ? `<div class="sr-staging-result" style="color:var(--sr-green)">✓ Success — ${ctx.deckerName} wins by ${dHits - hHits} (${dHits} vs ${hHits})</div>`
      : `<div class="sr-staging-result" style="color:var(--sr-red)">✗ Failure — host wins by ${hHits - dHits} (${dHits} vs ${hHits})</div>`;
    const probeHtml = probeRes.map(p => `<div style="font-size:11px">${p.name} (Probe ${p.rating} vs TN ${hostTN}): ${p.r.successes} success${p.r.successes !== 1 ? 'es' : ''} ${_dice(p.r)}</div>`).join('');
    const tallyNote = tallyAdd > 0
      ? `${probeHtml}<div style="font-size:11px;color:var(--sr-amber);margin-top:4px">⚠ Security Tally +${tallyAdd}${probeHits ? ` (host ${hHits}, probe ${probeHits})` : ''} → now ${(deckerActor.system.orthodoxRunState?.securityTally ?? 0)}</div>`
      : `${probeHtml}<div style="font-size:11px;color:var(--sr-muted);margin-top:4px">Security Tally unchanged.</div>`;

    await ChatMessage.create({
      speaker: { alias: 'System Test' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">💻 ${ctx.opName} — Result</div>
        <div class="sr-miji-result-grid">
          <div><strong>${ctx.deckerName}</strong>: ${dHits} hit${dHits !== 1 ? 's' : ''}<br>${_dice(dRes)}</div>
          <div><strong>${ctx.hostName}</strong>: ${hHits} hit${hHits !== 1 ? 's' : ''}<br>${_dice(hRes)}</div>
        </div>
        ${result}
        ${tallyNote}
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  // ── Orthodox Cybercombat ────────────────────────────────────────────────────

  /** Boxes a Damage Level fills on the standard Condition Monitor (SR3 p.125); icons use one track (p.226). */
  static _orthoBoxes = { L: 1, M: 3, S: 6, D: 10 };

  /**
   * An offensive utility's Damage Level, read from its name: "Attack-S", "Attack (Serious)".
   * The attack utility is programmed to Light, Moderate, Serious or Deadly (SR3 p.221).
   */
  static _orthoUtilityLevel(name) {
    const s = name ?? '';
    const code = /[-\s(]([LMSD])\)?\s*$/i.exec(s);
    if (code) return code[1].toUpperCase();
    const word = /(light|moderate|medium|serious|deadly)/i.exec(s);
    if (word) return { light: 'L', moderate: 'M', medium: 'M', serious: 'S', deadly: 'D' }[word[1].toLowerCase()];
    return 'M';
  }

  /**
   * Resolves a cybercombat hit (SR3 p.226). No successes on the Attack Test = a miss (standard
   * rules, p.112). Otherwise compare Attack and Damage Resistance successes: every 2 net for the
   * attacker stage the level up, every 2 net for the defender stage it down; a tie or a 1-success
   * difference leaves it unchanged. Staged below Light = no damage (staged is null).
   */
  static _orthoResolveHit(power, level, aHits, rHits) {
    if (aHits <= 0) return { miss: true, staged: null, net: 0 };
    const net    = aHits - rHits;
    const staged = game.sr3e.SR3EItem.netStage({ power, level, isStun: false }, net);
    return { miss: false, staged, net };
  }

  /** "Attack-S 4" style corner for the Orthodox boxing cards: dice + TN, both editable. */
  static _orthoCorner(name, skill, dice, tn, tnLabel, dcls, tcls) {
    return `
      <div class="sr-miji-corner">
        <div class="sr-miji-name">${name}</div>
        <div class="sr-miji-skill">${skill}</div>
        <div class="sr-melee-field-row"><span>Dice:</span>
          <input type="number" class="${dcls}" value="${dice}" min="0" max="40" style="width:44px"/></div>
        <div class="sr-melee-field-row"><span>${tnLabel}:</span>
          <input type="number" class="${tcls}" value="${tn}" min="2" max="30" style="width:40px"/></div>
      </div>`;
  }

  static _orthoDiceHtml(r) {
    if (r.dice?.[0]?.physical) return `<span class="sr-phys-summary">📋 ${r.successes} success${r.successes === 1 ? '' : 'es'} entered</span>`;
    return r.dice.map(d => `<span class="chase-die${d.success ? ' chase-die-best' : ''}">${d.total}</span>`).join('');
  }

  async rollOrthodoxCybercombat() {
    const sys  = this.system;
    const frame = this.type === 'agent';

    const hostId = this.orthoHostId();
    const host   = hostId ? game.actors.get(hostId) : null;
    if (!host) {
      ui.notifications.warn(frame ? `${this.name} isn't running on a host: set its host on its sheet.`
                                  : 'Not logged on to a host. Use the Matrix tab to set a host first.');
      return;
    }

    const secCode  = host.system.orthodoxSecurityCode ?? 'Green';
    const secVal   = host.system.orthodoxSecurityValue ?? 0;
    // Hacking Pool may augment the attack (SR3 p.226); Orthodox pool = ⌊(INT + MPCP) ÷ 3⌋ (p.207).
    // Agents have a Hacking Pool equal to their core rating; frames have none (MTX 89).
    const hackPool = this.orthoHackPoolAvail();

    // IC running on this host (host sheet's Active IC, or deployed to it).
    const icTargets = SR3EActor.orthoRunningIC(host);
    if (!icTargets.length) {
      ui.notifications.warn(`No IC is running on ${host.name}. Add it on the host sheet's IC tab.`);
      return;
    }
    // IC options that make the IC harder to hit (MTX 86): shield +2, shift +2, party cluster +programs.
    const icTNMod = a => { const o = SR3EActor.orthoICOptions(a); return (o.shield ? 2 : 0) + (o.shift ? 2 : 0) + (o.party > 1 ? o.party : 0); };
    const icOpts = icTargets.map(a => {
      const icType = a.system.orthodoxIcType ?? a.system.icType ?? 'IC';
      const ot = SR3EActor.orthoICOptionsText(SR3EActor.orthoICOptions(a));
      const cons = icType === 'IC Construct' ? ` using ${a.orthoICActive().type || 'nothing'}` : '';
      return `<option value="${a.id}" data-tnmod="${icTNMod(a)}" data-opts="${ot.replace(/"/g, '&quot;')}">${a.name} [${icType}${cons}, Rating ${a.system.rating ?? 0}]${ot ? ` (${ot})` : ''}</option>`;
    }).join('');

    // Offensive utilities the decker carries: attack programs first (SR3 p.221).
    const utils = this.orthoLoadedPrograms().filter(i =>
      (i.system.category ?? '') === 'attack' || /^attack/i.test(i.name));
    const utilOpts = utils.map(u => {
      const r = this.orthoProgRating(u);   // a cyberadept's complex forms +1 (MTX 137)
      const lvl = SR3EActor._orthoUtilityLevel(u.name);
      return `<option value="${u.id}" data-name="${u.name.replace(/"/g, '&quot;')}" data-rating="${r}" data-level="${lvl}">${u.name} (Rating ${r})</option>`;
    }).join('') + `<option value="" data-name="Attack" data-rating="1" data-level="M">Other (enter below)</option>`;
    const first = utils[0];
    const r0    = first ? this.orthoProgRating(first) : 1;
    const lvl0  = first ? SR3EActor._orthoUtilityLevel(first.name) : 'M';

    // Any icon logged on with a valid passcode is Legitimate, so a host's own IC is
    // Legitimate; deckers without one are Intruding (SR3 p.224).
    // Persona damage raises the attack TN (SR3 p.125, 226).
    const cmMod  = SR3EActor.orthoCMMod(this.orthoCMValue()) + this.orthoWormTN();
    const tnBase = status => (SR3EActor._orthoCCTN[status]?.[secCode] ?? 4) + cmMod;
    const tnFor  = (status, mod = icTNMod(icTargets[0])) => tnBase(status) + mod;
    const lvlSel = l => ['L', 'M', 'S', 'D'].map(x =>
      `<option value="${x}" ${x === l ? 'selected' : ''}>${{ L: 'Light', M: 'Moderate', S: 'Serious', D: 'Deadly' }[x]}</option>`).join('');

    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      if (!html.querySelector?.('#occ-utilsel')) return;
      Hooks.off('renderDialogV2', hookId);
      const q = s => html.querySelector(s);
      q('#occ-utilsel').addEventListener('change', () => {
        const o = q('#occ-utilsel').selectedOptions[0];
        if (!o) return;
        q('#occ-util').value  = o.dataset.name ?? 'Attack';
        q('#occ-dice').value  = o.dataset.rating ?? 1;
        q('#occ-pwr').value   = o.dataset.rating ?? 1;
        q('#occ-level').value = o.dataset.level ?? 'M';
      });
      q('#occ-dice').addEventListener('input', () => { q('#occ-pwr').value = q('#occ-dice').value; });
      const retarget = () => {
        const o = q('#occ-target').selectedOptions[0];
        q('#occ-tn').value = tnFor(q('#occ-status').value, parseInt(o?.dataset.tnmod) || 0);
        q('#occ-icopts').textContent = o?.dataset.opts ? `IC options: ${o.dataset.opts} (MTX 85–86).` : '';
      };
      q('#occ-status').addEventListener('change', retarget);
      q('#occ-target').addEventListener('change', retarget);
      retarget();
    });

    let confirmed = false, targetId = null, atkName = 'Attack', atkDice = r0, atkTN = tnFor('legitimate'),
        hpAlloc = 0, atkPower = r0, atkLevel = lvl0, status = 'legitimate';

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Cybercombat Attack` },
      content: `<div style="padding:8px 0;display:flex;flex-direction:column;gap:8px">
        <p style="margin:0;font-size:12px;color:var(--color-text-dark-secondary)">
          Host: <strong>${host.name}</strong> (${secCode}, Security Value ${secVal}) &nbsp;|&nbsp;
          Hacking Pool available: <strong>${hackPool}</strong>
        </p>
        <label>Target IC:
          <select id="occ-target" style="width:100%;margin-top:2px">${icOpts}</select>
        </label>
        <label>Offensive utility:
          <select id="occ-utilsel" style="width:100%;margin-top:2px">${utilOpts}</select>
        </label>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>Name:
            <input type="text" id="occ-util" value="${(first?.name ?? 'Attack').replace(/"/g, '&quot;')}" style="width:110px;margin-left:4px">
          </label>
          <label>Rating (dice):
            <input type="number" id="occ-dice" value="${r0}" min="1" max="30" style="width:50px;margin-left:4px">
          </label>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>Power:
            <input type="number" id="occ-pwr" value="${r0}" min="1" max="30" style="width:50px;margin-left:4px">
          </label>
          <label>Damage Level:
            <select id="occ-level" style="margin-left:4px">${lvlSel(lvl0)}</select>
          </label>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>Target is:
            <select id="occ-status" style="margin-left:4px">
              <option value="legitimate" selected>Legitimate (host IC)</option>
              <option value="intruding">Intruding</option>
            </select>
          </label>
          <label>TN:
            <input type="number" id="occ-tn" value="${tnFor('legitimate')}" min="2" max="12" style="width:50px;margin-left:4px">
          </label>
          <label>Hacking Pool (0–${hackPool}):
            <input type="number" id="occ-hp" value="0" min="0" max="${hackPool}" style="width:50px;margin-left:4px">
          </label>
        </div>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">
          Roll the utility's rating; Power = its rating, Damage Level = the utility's (SR3 p.221, 226).
          The TN comes from the Cybercombat Target Numbers Table (p.224)${cmMod ? `, +${cmMod} for persona damage (p.125) or deathworms (MTX 93)` : ''}. The IC resists with
          the host's Security Value (${secVal}) against the Power. Shield and shift add +2 each and a party
          cluster adds its size to the TN; armor lowers the Power by 2. A penetration utility ignores shield,
          a chaser ignores shift, an area utility ignores the party cluster (MTX 86): edit the TN to suit.
          Slow is an Opposed Test instead: the IC rolls the Security Value against the Slow rating and
          loses 1 action for every 2 net successes; reactive IC are immune (SR3 p.222).
          ${frame ? `${sys.frameKind === 'dumb' ? 'Triggering a dumb frame\'s utility is a Simple Action for its controller (MTX 91). ' : ''}The controller may run the utility with his own Computer skill and Hacking Pool instead (MTX 90).` : ''}
        </p>
        <p id="occ-icopts" style="margin:0;font-size:11px;color:var(--sr-amber)"></p>
      </div>`,
      buttons: [
        {
          label: 'Attack', action: 'ok', default: true,
          callback: (_e, _b, dlg) => {
            const q = s => dlg.element.querySelector(s);
            confirmed = true;
            targetId  = q('#occ-target')?.value;
            atkName   = q('#occ-util')?.value?.trim() || 'Attack';
            atkDice   = Math.max(1, parseInt(q('#occ-dice')?.value) || 1);
            atkPower  = Math.max(1, parseInt(q('#occ-pwr')?.value)  || atkDice);
            atkLevel  = q('#occ-level')?.value || 'M';
            status    = q('#occ-status')?.value || 'legitimate';
            atkTN     = Math.max(2, parseInt(q('#occ-tn')?.value)   || tnFor(status));
            hpAlloc   = Math.min(hackPool, Math.max(0, parseInt(q('#occ-hp')?.value) || 0));
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    Hooks.off('renderDialogV2', hookId);
    if (!confirmed || !targetId) return;

    SR3EActor._orthoPoolCap(hpAlloc, atkDice, 'utility');
    if (hpAlloc > 0) await this.update({ 'system.hackingPoolSpent': (sys.hackingPoolSpent ?? 0) + hpAlloc });
    const totalAtkDice = atkDice + hpAlloc;

    const icActor = game.actors.get(targetId);
    if (!icActor) return;
    const icType = icActor.system.orthodoxIcType ?? icActor.system.icType ?? 'IC';
    // IC Damage Resistance: host's Security Value dice vs TN = Power (SR3 p.212, 226). Expert defense
    // adds dice and expert offense takes them away; armor lowers the Power by 2 (MTX 85–86).
    const icO      = SR3EActor.orthoICOptions(icActor);
    const soakPool = Math.max(0, secVal + icO.expertDefense - icO.expertOffense);
    // Slow (SR3 p.222): the decker's Attack Test against the IC's Security Value, rolled against
    // the Slow rating as the IC resists any utility's Power. It does no damage, so armor doesn't apply.
    const isSlow   = /^slow\b/i.test(atkName);
    const soakTN   = isSlow ? Math.max(2, atkPower) : Math.max(2, atkPower - (icO.armor ? 2 : 0));
    const lvlName  = { L: 'Light', M: 'Moderate', S: 'Serious', D: 'Deadly' }[atkLevel];
    if (isSlow && icActor.system.orthodoxProactive === false)
      game.sr3e.SR3EItem.ruleWarn(`Reactive IC is not vulnerable to the slow utility: ${icActor.name} is reactive (SR3 p.222).`);
    const slowNote = isSlow && /^trace/i.test(icType)
      ? 'Trace IC is only vulnerable to slow during its hunting cycle (MTX 75).' : '';

    const ctx = {
      deckerActorId: this.id,
      icActorId:     targetId,
      hostActorId:   hostId,
      deckerName:    this.name,
      icName:        icActor.name,
      icType,
      atkName,
      atkDice:       totalAtkDice,
      atkTN,
      atkPower,
      atkLevel,
      soakPool,
      soakTN,
      secCode,
      slow:          isSlow,
      icRating:      icActor.system.rating ?? 0,
    };
    const payload = JSON.stringify(ctx).replace(/'/g, '&#39;');

    if (isSlow) {
      await ChatMessage.create({
        speaker: { alias: 'Cybercombat' },
        content: `<div class="sr-roll-card sr-miji-card">
          <div class="sr-roll-header">🐌 ${this.name} runs ${atkName} on ${icActor.name} [${icType}]</div>
          <div style="font-size:11px;color:var(--sr-muted);text-align:center;margin-bottom:4px">
            ${host.name} (${secCode}) &nbsp;|&nbsp; Opposed Test: Slow ${atkPower} against Security Value ${secVal} (SR3 p.222)
            ${hpAlloc > 0 ? ` &nbsp;|&nbsp; Hacking Pool spent: ${hpAlloc}` : ''}
          </div>
          ${slowNote ? `<div style="font-size:11px;color:var(--sr-amber);text-align:center">${slowNote}</div>` : ''}
          <div class="sr-melee-boxing">
            ${SR3EActor._orthoCorner(this.name, `${atkName} ${atkDice}${hpAlloc > 0 ? ` + ${hpAlloc} HP` : ''}`,
                      totalAtkDice, atkTN, `TN (${status === 'legitimate' ? 'Legitimate' : 'Intruding'})`, 'sr-occ-atk-dice', 'sr-occ-atk-tn')}
            <div class="sr-melee-vs">VS</div>
            ${SR3EActor._orthoCorner(icActor.name, `Security Value ${secVal}${icO.expertDefense ? ` + ${icO.expertDefense} expert defense` : ''}${icO.expertOffense ? ` − ${icO.expertOffense} expert offense` : ''}`,
                      soakPool, soakTN, 'TN (Slow rating)', 'sr-occ-soak-dice', 'sr-occ-soak-tn')}
          </div>
          <div class="sr-soak-action">
            <button class="sr-occ-roll-btn" data-payload='${payload}'>🐌 Roll Slow</button>
          </div>
        </div>`,
        style: CONST.CHAT_MESSAGE_STYLES.ROLL,
      });
      return;
    }

    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">⚔ ${this.name} attacks ${icActor.name} [${icType}]</div>
        <div style="font-size:11px;color:var(--sr-muted);text-align:center;margin-bottom:4px">
          ${host.name} (${secCode}) &nbsp;|&nbsp; ${atkName}: <strong>${atkPower}${atkLevel}</strong> (${lvlName})
          ${hpAlloc > 0 ? ` &nbsp;|&nbsp; Hacking Pool spent: ${hpAlloc}` : ''}
        </div>
        <div class="sr-melee-boxing">
          ${SR3EActor._orthoCorner(this.name, `${atkName} ${atkDice}${hpAlloc > 0 ? ` + ${hpAlloc} HP` : ''}`,
                    totalAtkDice, atkTN, `TN (${status === 'legitimate' ? 'Legitimate' : 'Intruding'})`, 'sr-occ-atk-dice', 'sr-occ-atk-tn')}
          <div class="sr-melee-vs">VS</div>
          ${SR3EActor._orthoCorner(icActor.name, `${icType === 'IC Construct' ? `Construct (may add Hacking Pool ${orthoConstructCheck({ code: secCode }).hackPool}, MTX 91). ` : ''}Resists with Security Value ${secVal}${icO.expertDefense ? ` + ${icO.expertDefense} expert defense` : ''}${icO.expertOffense ? ` − ${icO.expertOffense} expert offense` : ''}`,
                    soakPool, soakTN, `TN (Power${icO.armor ? ' − 2 armor' : ''})`, 'sr-occ-soak-dice', 'sr-occ-soak-tn')}
        </div>
        <div class="sr-soak-action">
          <button class="sr-occ-roll-btn" data-payload='${payload}'>⚔ Roll Cybercombat</button>
        </div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  // ── Orthodox IC Attack (IC → Decker) ───────────────────────────────────────

  async rollOrthodoxICAttack() {
    const sys  = this.system;
    const host = sys.activeHostId ? game.actors.get(sys.activeHostId) : null;
    if (!host) return void ui.notifications.warn('No host linked — open the IC sheet and use Set Host.');

    const code   = host.system.orthodoxSecurityCode ?? 'Green';
    const secVal = host.system.orthodoxSecurityValue ?? 0;
    // A construct uses one of its IC programs: that program's rating sets the effect (MTX 92).
    const act    = this.orthoICActive();
    const rating = act.rating;
    const cHP    = act.construct ? orthoConstructCheck({ code }).hackPool : 0;
    // IC Power = its rating; Damage Level from the IC Damage Table by Security Code (SR3 p.224, 226).
    const lvlCode = (SR3EActor._orthoICDmgLevel[code] ?? 'Moderate')[0];
    // A damaged IC's attacks are harder too (standard Condition Monitor, SR3 p.125, 226).
    const icCMMod = SR3EActor.orthoCMMod(sys.woundValue);
    // IC options (MTX 85–86): party IC is +1 TN per other program in its cluster; expert offense adds
    // attack dice and expert defense removes them; cascading adds what it has built up so far.
    const icO     = SR3EActor.orthoICOptions(this);
    const casc    = this.getFlag('The2ndChumming3e', 'orthoCascade') ?? { sv: 0, rating: 0 };
    const partyMod = icO.party > 1 ? icO.party - 1 : 0;
    const tnFor   = status => (SR3EActor._orthoCCTN[status]?.[code] ?? 5) + icCMMod + partyMod;

    if (!secVal) return void ui.notifications.warn('Host Security Value is 0 — set it on the host sheet first.');
    const atkDice0 = Math.max(1, secVal + (icO.cascading ? casc.sv ?? 0 : 0) + icO.expertOffense - icO.expertDefense);
    const rating0  = rating + (icO.cascading ? casc.rating ?? 0 : 0);
    const optLine  = SR3EActor.orthoICOptionsText(icO);

    const icDef   = orthoICType(act.type);
    const icType  = icDef?.name ?? act.type ?? 'IC';
    const grade   = icDef?.grade ?? 'White';
    // Cripplers and rippers attack one persona rating instead (SR3 p.227, 229).
    const cripples = icDef?.cripples ?? null;
    const isRipper = !!cripples && /ripper/i.test(icType);
    const attrName = { bod: 'Bod', evasion: 'Evasion', sensor: 'Sensor', masking: 'Masking' }[cripples];
    // Scout IC's probing attacks do no damage: each success adds a die to the next proactive IC
    // attack on the intruder (MTX 104). Trace IC's hunt cycle: the intruder resists with Evasion
    // against the trace rating, and 1 net success locks on (MTX 105–106).
    const isScout   = /^scout/i.test(icType);
    const isTrace   = /^trace/i.test(icType);
    const proactive = sys.orthodoxProactive ?? true;
    const typeNote = isScout
      ? `<p style="margin:0;font-size:11px;color:var(--sr-muted)">Scout IC's attack does no damage: each success adds 1 die to the
          next attack on this decker by any other proactive IC, building up to the scout's rating (MTX 104).</p>`
      : isTrace
      ? `<p style="margin:0;font-size:11px;color:var(--sr-muted)">Trace IC hunts: +1 TN for each successful Redirect Datatrail. The
          decker resists with Evasion against the trace rating; 1 net success locks on and starts the location cycle (MTX 105–106).</p>`
      : cripples
      ? `<p style="margin:0;font-size:11px;color:var(--sr-muted)">${icType} attacks the icon's <strong>${attrName}</strong>: the decker
          resists with ${attrName} against TN = IC rating; every 2 net IC successes lower it by 1${isRipper ? '. At 0 the ripper attacks the MPCP' : ' (never below 1)'}.
          No Armor or Hardening (SR3 p.227${isRipper ? ', 229' : ''}).</p>`
      : !icDef?.damage
      ? `<p style="margin:0;font-size:11px;color:var(--sr-amber)">⚠ ${icType} IC doesn't do standard icon damage: its own effect is in its description (SR3 p.227–230${icDef?.src ? `, ${icDef.src}` : ''}). This card resolves a killer-style attack only.</p>`
      : '';
    // Black IC hits the decker too (SR3 p.230): lethal = Physical, resisted with Body;
    // non-lethal = Stun ("Mental"), resisted with Willpower. Hacking Pool can't be used.
    const isBlack   = grade === 'Black' && !!icDef?.damage;
    // Cerebropathic (MTX 107) and psychotropic (MTX 108) black IC work as non-lethal black IC;
    // their extra effects (Stress Points, the psychological Willpower Test) are left to the GM.
    const nonLethal = isBlack && /non-?lethal|cerebropathic|psychotropic/i.test(icType);

    // Deckers logged on to this host come first; any live character can be picked.
    const live = game.actors.filter(a =>
      (a.type === 'character' || a.type === 'npc') && (game.sr3e?.isLiveActor?.(a) ?? !a.getFlag('The2ndChumming3e', 'isTemplate')));
    // Frames and agents running on this host are icons too: IC go after whichever one set them
    // off (MTX 90).
    const frames = game.actors.filter(a => a.type === 'agent' && (a.system.activeHostId ?? '') === host.id
      && (game.sr3e?.isLiveActor?.(a) ?? !a.getFlag('The2ndChumming3e', 'isTemplate')));
    if (!live.length && !frames.length) return void ui.notifications.warn('No valid decker targets in world.');
    const onHost  = a => (a.system.orthodoxRunState?.currentHostId ?? '') === host.id;
    const deckers = [...live.filter(onHost), ...frames, ...live.filter(a => !onHost(a))];

    const deckerOpts = deckers.map(a => {
      const isF   = a.type === 'agent';
      const bod   = a.orthoPersonaAttr('bod');
      const hp    = a.orthoHackPoolAvail();
      const armorP = (a.orthoLoadedPrograms?.() ?? []).find(i => /^armor/i.test(i.name));
      const armor = armorP ? a.orthoProgRating(armorP) : 0;
      const hard  = a.orthoHardening();
      // Cold ASIST: lethal black IC counts as non-lethal (MTX 18). A frame has no meatbody.
      const nl    = nonLethal || (isBlack && a.orthoInterface?.().asist === 'cold');
      const meat  = isF ? 0 : nl ? (a.system.attributes?.willpower?.value ?? 0) : (a.system.attributes?.body?.value ?? 0);
      const down  = isBlack && !isF && a.orthoCMValue() >= 10 ? 1 : 0;
      const cAttr = cripples ? a.orthoPersonaAttr(cripples) : isTrace ? a.orthoPersonaAttr('evasion') : bod;
      // Scout dice built up on this decker, and the −1 TN once a trace has located him (MTX 104, 106).
      const scoutD = !isScout && proactive ? Math.max(0, parseInt(a.getFlag?.('The2ndChumming3e', 'scoutDice')) || 0) : 0;
      const traced = proactive && a.getFlag?.('The2ndChumming3e', 'traced') === host.id ? 1 : 0;
      return `<option value="${a.id}" data-bod="${cAttr}" data-hp="${hp}" data-armor="${armor}" data-hard="${hard}" data-meat="${meat}" data-nl="${nl ? 1 : 0}" data-down="${down}" data-scout="${scoutD}" data-traced="${traced}">${a.name}${isF ? ` (frame on ${host.name})` : onHost(a) ? ` (on ${host.name})` : ''}${down ? ' — icon down' : ''}${scoutD ? ` — scout +${scoutD}` : ''}${traced ? ' — traced' : ''}</option>`;
    }).join('');

    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      if (!html.querySelector?.('#icia-target')) return;
      Hooks.off('renderDialogV2', hookId);
      const q = s => html.querySelector(s);
      const sync = () => {
        const o = q('#icia-target').selectedOptions[0];
        if (!o) return;
        q('#icia-bod').value         = o.dataset.bod ?? 0;
        q('#icia-armor').value       = cripples || isTrace || isScout ? 0 : (o.dataset.armor ?? 0);
        q('#icia-hp-max').textContent = o.dataset.hp ?? 0;
        q('#icia-def-hp').max        = o.dataset.hp ?? 0;
        if (q('#icia-hard')) q('#icia-hard').value = o.dataset.hard ?? 0;
        if (q('#icia-meat')) q('#icia-meat').value = o.dataset.meat ?? 0;
        if (q('#icia-meat-lbl')) q('#icia-meat-lbl').textContent = o.dataset.nl === '1' ? 'Willpower' : 'Body';
        // Black IC with the icon down is +2 rating against the decker (SR3 p.230).
        const down = o.dataset.down === '1';
        q('#icia-pwr').value = rating0 + (down ? 2 : 0);
        if (q('#icia-down')) q('#icia-down').style.display = down ? '' : 'none';
        recompute();
      };
      const recompute = () => {
        const o = q('#icia-target').selectedOptions[0];
        q('#icia-atk-dice').value = atkDice0 + (parseInt(o?.dataset.scout) || 0);
        q('#icia-atk-tn').value   = Math.max(2, tnFor(q('#icia-status').value) - (o?.dataset.traced === '1' ? 1 : 0)
          + (isTrace ? (parseInt(q('#icia-redirect')?.value) || 0) : 0));
      };
      q('#icia-target').addEventListener('change', sync);
      q('#icia-status').addEventListener('change', recompute);
      q('#icia-redirect')?.addEventListener('input', recompute);
      sync();
    });

    let jackMod = 0;
    let confirmed = false, targetId = null, bod = 0, armor = 0, defHp = 0, hardening = 0, meatDice = 0,
        atkDice = atkDice0, atkTN = tnFor('intruding'), power = rating0, level = lvlCode;
    const lvlSel = ['L', 'M', 'S', 'D'].map(x =>
      `<option value="${x}" ${x === lvlCode ? 'selected' : ''}>${{ L: 'Light', M: 'Moderate', S: 'Serious', D: 'Deadly' }[x]}</option>`).join('');

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: Attack Decker` },
      content: `<div style="padding:8px 0;display:flex;flex-direction:column;gap:8px">
        <p style="margin:0;font-size:12px;color:var(--color-text-dark-secondary)">
          Host: <strong>${host.name}</strong> (${code}, Security Value ${secVal})
        </p>
        <label>Target decker:
          <select id="icia-target" style="width:100%;margin-top:2px">${deckerOpts}</select>
        </label>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>Attack dice (Security Value):
            <input type="number" id="icia-atk-dice" value="${atkDice0}" min="1" max="30" style="width:50px;margin-left:4px">
          </label>
          <label>Decker is:
            <select id="icia-status" style="margin-left:4px">
              <option value="intruding" selected>Intruding</option>
              <option value="legitimate">Legitimate (valid passcode)</option>
            </select>
          </label>
          <label>TN:
            <input type="number" id="icia-atk-tn" value="${tnFor('intruding')}" min="2" max="12" style="width:50px;margin-left:4px">
          </label>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label>Power (IC rating):
            <input type="number" id="icia-pwr" value="${rating0}" min="1" max="30" style="width:50px;margin-left:4px">
          </label>
          <label>Damage Level:
            <select id="icia-level" style="margin-left:4px">${lvlSel}</select>
          </label>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <label>${cripples ? `Persona ${attrName}` : isTrace ? 'Persona Evasion' : 'Persona Bod'}:
            <input type="number" id="icia-bod" value="0" min="0" max="30" style="width:50px;margin-left:4px">
          </label>
          <label>Armor utility:
            <input type="number" id="icia-armor" value="0" min="0" max="30" style="width:50px;margin-left:4px">
          </label>
          <label>Hacking Pool (available <span id="icia-hp-max">0</span>):
            <input type="number" id="icia-def-hp" value="0" min="0" style="width:50px;margin-left:4px">
          </label>
        </div>
        ${isBlack ? `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;border-top:1px solid var(--sr-border);padding-top:6px">
          <span style="font-size:12px"><strong>${nonLethal ? 'Non-lethal' : 'Lethal'} black IC</strong> also hits the decker:</span>
          <label><span id="icia-meat-lbl">${nonLethal ? 'Willpower' : 'Body'}</span>:
            <input type="number" id="icia-meat" value="0" min="0" max="30" style="width:50px;margin-left:4px">
          </label>
          <label>Hardening:
            <input type="number" id="icia-hard" value="0" min="0" max="30" style="width:50px;margin-left:4px">
          </label>
        </div>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">
          Two Resistance Tests (SR3 p.230): the icon with Bod (Armor applies) and the decker with
          ${nonLethal ? 'Willpower against Stun damage' : 'Body against Physical damage'}. Hardening lowers the Power of both
          (p.206). No Hacking Pool for the decker's test; Karma Pool may be used.
        </p>
        <p id="icia-down" style="display:none;margin:0;font-size:11px;color:var(--sr-red)">
          ✗ This decker's icon is down: the IC holds the connection at +2 rating, and only the decker
          resists (SR3 p.230).
        </p>` : ''}
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">
          The IC attacks with the host's Security Value against the Cybercombat Target Numbers Table
          (SR3 p.212, 224). ${cripples ? '' : `The decker resists with the persona's Bod against TN = Power − Armor
          (p.226); `}Hacking Pool may be added (p.207).
        </p>
        ${isTrace ? `<div style="display:flex;gap:10px;flex-wrap:wrap">
          <label data-tooltip="+1 TN to the trace's attack for each successful Redirect Datatrail operation (MTX 105)">Redirect Datatrails:
            <input type="number" id="icia-redirect" value="0" min="0" max="10" style="width:42px;margin-left:4px"></label>
          <label data-tooltip="The decker's jackpoint Trace Modifier (MTX 32)">Jackpoint trace modifier:
            <input type="number" id="icia-jack" value="0" min="-10" max="10" style="width:42px;margin-left:4px"></label>
        </div>` : ''}
        ${typeNote}
        ${act.construct ? `<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
          <label>Construct Hacking Pool (0–${cHP}):
            <input type="number" id="icia-chp" value="0" min="0" max="${cHP}" style="width:50px;margin-left:4px"></label>
        </div>
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">${this.name} is a construct using its ${icType}-${rating}: the program's rating sets its
          effect; it attacks with the Security Value. A construct can attack any icon with a security tally, several in one
          Combat Phase; a construct with probe IC probes one intruder at a time (MTX 92).</p>` : ''}
        ${optLine ? `<p style="margin:0;font-size:11px;color:var(--sr-amber)">IC options: ${optLine} (MTX 85–86).
          ${icO.expertOffense || icO.expertDefense ? 'Expert options change the attack dice. ' : ''}${partyMod ? `Party cluster: +${partyMod} TN. ` : ''}${icO.cascading && (casc.sv || casc.rating) ? `Cascading so far: Security Value +${casc.sv ?? 0}, rating +${casc.rating ?? 0}.` : ''}</p>` : ''}
      </div>`,
      buttons: [
        {
          label: 'Post Card', action: 'ok', default: true,
          callback: (_e, _b, dlg) => {
            const q = s => dlg.element.querySelector(s);
            confirmed = true;
            targetId  = q('#icia-target')?.value;
            atkDice   = Math.max(1, parseInt(q('#icia-atk-dice')?.value) || atkDice0);
            atkTN     = Math.max(2, parseInt(q('#icia-atk-tn')?.value)   || tnFor('intruding'));
            power     = Math.max(1, parseInt(q('#icia-pwr')?.value)      || rating0);
            level     = q('#icia-level')?.value || lvlCode;
            bod       = Math.max(0, parseInt(q('#icia-bod')?.value)      || 0);
            armor     = Math.max(0, parseInt(q('#icia-armor')?.value)    || 0);
            defHp     = Math.max(0, parseInt(q('#icia-def-hp')?.value)   || 0);
            hardening = Math.max(0, parseInt(q('#icia-hard')?.value)     || 0);
            meatDice  = Math.max(0, parseInt(q('#icia-meat')?.value)     || 0);
            jackMod   = parseInt(q('#icia-jack')?.value) || 0;
            atkDice  += Math.min(cHP, Math.max(0, parseInt(q('#icia-chp')?.value) || 0));
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    Hooks.off('renderDialogV2', hookId);
    if (!confirmed || !targetId) return;

    const deckerActor = game.actors.get(targetId);
    if (!deckerActor) return;

    // Hacking Pool on the defence (SR3 p.207): capped at what's left, spent now.
    const hpAvail = deckerActor.orthoHackPoolAvail();
    if (defHp > hpAvail) {
      ui.notifications.warn(`${deckerActor.name} has only ${hpAvail} Hacking Pool dice left.`);
      defHp = hpAvail;
    }
    SR3EActor._orthoPoolCap(defHp, bod, 'persona');
    if (defHp > 0) {
      await deckerActor.update({ 'system.hackingPoolSpent': (deckerActor.system.hackingPoolSpent ?? 0) + defHp });
    }

    // A frame or agent has no meatbody: black IC only damages its icon (SR3 p.230; MTX 88).
    const tFrame   = deckerActor.type === 'agent';
    const iconDown = isBlack && !tFrame && deckerActor.orthoCMValue() >= 10;
    const dIface   = deckerActor.orthoInterface?.() ?? { asist: 'hot', iccm: false };
    const nlFor    = nonLethal || (isBlack && dIface.asist === 'cold');
    // ICCM filter (MTX 21): resist with Body and with Willpower and keep the better result.
    const iccm     = isBlack && dIface.iccm;
    const altDice  = nlFor ? (deckerActor.system.attributes?.body?.value ?? 0) : (deckerActor.system.attributes?.willpower?.value ?? 0);
    const resDice = iconDown || isScout ? 0 : bod + defHp;
    // Hardening lowers the Power of black IC damage to the icon and to the decker (SR3 p.206).
    const hardMod = isBlack ? hardening : 0;
    // Deathworms make the icon's Resistance Tests harder too (MTX 93).
    const wormTN  = deckerActor.orthoWormTN?.() ?? 0;
    const resTN   = (cripples || isTrace ? Math.max(2, rating) : Math.max(2, power - armor - hardMod)) + wormTN;
    // Scout dice on this decker are used up by this proactive IC's attack (MTX 104).
    const scoutUsed = !isScout && proactive ? Math.max(0, parseInt(deckerActor.getFlag('The2ndChumming3e', 'scoutDice')) || 0) : 0;
    if (scoutUsed && deckerActor.isOwner) await deckerActor.unsetFlag('The2ndChumming3e', 'scoutDice');
    const camoP = (deckerActor.orthoLoadedPrograms?.() ?? []).find(i => /^camo/i.test(i.name));
    const camo = camoP ? deckerActor.orthoProgRating(camoP) : 0;
    const meatTN  = Math.max(2, power - hardMod);
    const lvlName = { L: 'Light', M: 'Moderate', S: 'Serious', D: 'Deadly' }[level];

    const ctx = {
      icActorId:     this.id,
      deckerActorId: targetId,
      hostActorId:   host.id,
      icName:        this.name,
      icType,
      grade,
      deckerName:    deckerActor.name,
      secCode:       code,
      power,
      level,
      armor,
      atkDice,
      atkTN,
      resDice,
      resTN,
      frame:     tFrame,
      black:     isBlack && !tFrame ? { nonLethal: nlFor, cold: dIface.asist === 'cold' && !nonLethal, meatDice, meatTN, hardening, rating, iconDown, iccm, altDice } : null,
      cripple:   cripples ? { attr: cripples, attrName, ripper: isRipper, rating } : null,
      cascade:   icO.cascading ? { code, secVal, rating } : null,
      icRating:  rating,
      scout:     isScout ? { rating } : null,
      trace:     isTrace ? { rating, jack: jackMod, camo } : null,
    };
    const payload = JSON.stringify(ctx).replace(/'/g, '&#39;');

    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">⚔ ${this.name} [${icType}] attacks ${deckerActor.name}</div>
        <div style="font-size:11px;color:var(--sr-muted);text-align:center;margin-bottom:4px">
          ${host.name} (${code}) &nbsp;|&nbsp; ${cripples ? `Attacks: <strong>${attrName}</strong>` : `Damage: <strong>${power}${level}</strong> (${lvlName})`}
          ${armor > 0 ? ` &nbsp;|&nbsp; Armor ${armor}` : ''}
          ${defHp > 0 ? ` &nbsp;|&nbsp; Hacking Pool spent: ${defHp}` : ''}
          ${scoutUsed ? ` &nbsp;|&nbsp; Scout IC: +${scoutUsed} dice (MTX 104)` : ''}
        </div>
        <div class="sr-melee-boxing">
          ${SR3EActor._orthoCorner(this.name, `Security Value ${atkDice}`,
                    atkDice, atkTN, 'TN', 'sr-icia-atk-dice', 'sr-icia-atk-tn')}
          <div class="sr-melee-vs">VS</div>
          ${SR3EActor._orthoCorner(deckerActor.name, isScout ? 'No resistance (scout)' : `Resists: ${cripples ? attrName : isTrace ? 'Evasion' : 'Bod'} ${bod}${defHp > 0 ? ` + ${defHp} HP` : ''}`,
                    resDice, resTN, cripples || isTrace ? 'TN (IC rating)' : `TN (Power${armor > 0 ? ' − Armor' : ''}${hardMod > 0 ? ' − Hardening' : ''})`, 'sr-icia-def-dice', 'sr-icia-def-tn')}
        </div>
        ${isBlack && !tFrame ? `<div style="font-size:11px;text-align:center;margin:4px 0">
          ${deckerActor.name}'s meatbody resists ${nlFor ? 'Stun' : 'Physical'} damage:
          <input type="number" class="sr-icia-meat-dice" value="${meatDice}" min="0" style="width:40px"> dice
          (${nlFor ? 'Willpower' : 'Body'}${iccm ? `; ICCM: also ${altDice} ${nlFor ? 'Body' : 'Willpower'} dice, best result counts` : ''}) vs TN
          <input type="number" class="sr-icia-meat-tn" value="${meatTN}" min="2" style="width:40px">
          (Power${hardMod > 0 ? ' − Hardening' : ''}, SR3 p.230)
          ${dIface.asist === 'cold' && !nonLethal ? '<br>Cold ASIST: the lethal black IC does Stun instead (MTX 18).' : ''}
        </div>` : ''}
        <div class="sr-soak-action">
          <button class="sr-icia-roll-btn" data-payload='${payload}'>⚔ Roll IC Attack</button>
        </div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async handleOrthodoxICAttackRoll(btn) {
    const ctx  = JSON.parse(btn.dataset.payload);
    const card = btn.closest('.sr-miji-card');
    btn.disabled = true; btn.textContent = '⏳ Rolling…';

    const num = (sel, fb) => { const v = parseInt(card?.querySelector(sel)?.value); return Number.isFinite(v) ? v : fb; };
    const atkDice = Math.max(1, num('.sr-icia-atk-dice', ctx.atkDice));
    const resDice = Math.max(0, num('.sr-icia-def-dice', ctx.resDice));
    const atkTN   = Math.max(2, num('.sr-icia-atk-tn',  ctx.atkTN));
    const resTN   = Math.max(2, num('.sr-icia-def-tn',  ctx.resTN));

    const icActor     = game.actors.get(ctx.icActorId);
    const deckerActor = game.actors.get(ctx.deckerActorId);
    if (!icActor || !deckerActor) { ui.notifications.warn('Orthodox IC Attack: missing actor.'); return; }

    const aRes = await SR3EActor._resolveOrthoRoll(icActor, atkDice, atkTN, `${icActor.name}: Attack Test`);
    const aHits = aRes.successes;
    // A miss needs no Damage Resistance Test.
    const rRes = aHits > 0 && resDice > 0
      ? await SR3EActor._resolveOrthoRoll(deckerActor, resDice, resTN, `${deckerActor.name}: Damage Resistance`)
      : { successes: 0, dice: [] };
    const rHits = rRes.successes;

    const hit = SR3EActor._orthoResolveHit(ctx.power, ctx.level, aHits, rHits);

    // Black IC: the decker's own Resistance Test, with the same attack successes (SR3 p.230).
    let blackHtml = '', mRes = null;
    if (ctx.black && aHits > 0) {
      const b = ctx.black;
      const mDice = Math.max(0, num('.sr-icia-meat-dice', b.meatDice));
      const mTN   = Math.max(2, num('.sr-icia-meat-tn',  b.meatTN));
      mRes = mDice > 0
        ? await SR3EActor._resolveOrthoRoll(deckerActor, mDice, mTN, `${deckerActor.name}: ${b.nonLethal ? 'Willpower' : 'Body'} vs black IC`)
        : { successes: 0, dice: [] };
      if (b.iccm && (b.altDice ?? 0) > 0) {
        const alt = await SR3EActor._resolveOrthoRoll(deckerActor, b.altDice, mTN, `${deckerActor.name}: ${b.nonLethal ? 'Body' : 'Willpower'} vs black IC (ICCM)`);
        if (alt.successes > mRes.successes) mRes = alt;
      }
      const mHit  = SR3EActor._orthoResolveHit(ctx.power, ctx.level, aHits, mRes.successes);
      const track = b.nonLethal ? 'stun' : 'physical';
      const jack  = `<div style="font-size:11px;color:var(--sr-amber);margin-top:4px">⚠ The black IC has hit: jacking out now takes a Complex Action and a
        Willpower (${b.rating}) Test${b.iccm ? ' (−2 TN with the ICCM filter, MTX 21)' : ''}, and the IC gets one more attack before the link drops (SR3 p.230).
        If the icon is crashed, the IC is +2 rating against the decker.</div>`;
      if (!mHit.staged) {
        blackHtml = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ ${ctx.deckerName}'s ${b.nonLethal ? 'mind' : 'body'} resists the biofeedback (${aHits} vs ${mRes.successes})</div>${jack}`;
      } else {
        const code  = `${mHit.staged.power}${mHit.staged.level}`;
        const mBox  = SR3EActor._orthoBoxes[mHit.staged.level] ?? 3;
        const assign = JSON.stringify({ actorId: ctx.deckerActorId, boxes: mBox, track,
          blackFinal: { icActorId: ctx.icActorId, icName: ctx.icName, rating: b.rating, nonLethal: b.nonLethal } }).replace(/'/g, '&#39;');
        blackHtml = `<div class="sr-staging-result" style="color:var(--sr-red)">
            ✗ Biofeedback: ${aHits} vs ${mRes.successes} → <strong>${code}</strong> ${b.nonLethal ? 'Stun' : 'Physical'}
            (${mBox} box${mBox !== 1 ? 'es' : ''}) on ${ctx.deckerName}
          </div>
          <div class="sr-soak-action">
            <button class="sr-assign-damage-btn" data-payload='${assign}'>
              🩸 Assign ${mBox} ${b.nonLethal ? 'Stun' : 'Physical'} box${mBox !== 1 ? 'es' : ''} to ${ctx.deckerName}
            </button>
          </div>${jack}`;
      }
    }
    let outcome;
    if (ctx.scout) {
      const cur  = Math.max(0, parseInt(deckerActor.getFlag('The2ndChumming3e', 'scoutDice')) || 0);
      const next = Math.min(ctx.scout.rating, cur + aHits);
      if (next !== cur && deckerActor.isOwner) await deckerActor.setFlag('The2ndChumming3e', 'scoutDice', next);
      outcome = aHits
        ? `<div class="sr-staging-result" style="color:var(--sr-amber)">🔎 ${ctx.icName} probes ${ctx.deckerName}: the next proactive IC attack on him gets
            +${next} dice (${aHits} success${aHits !== 1 ? 'es' : ''}, most +${ctx.scout.rating}; MTX 104)</div>`
        : `<div class="sr-staging-result" style="color:var(--sr-green)">✓ The scout's probe finds nothing</div>`;
    } else if (ctx.trace) {
      const net = aHits - rHits;
      if (!aHits || net < 1) {
        outcome = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ ${ctx.deckerName} evades the trace (${aHits} vs ${rHits}, MTX 105)</div>`;
      } else {
        const base  = 10 + (ctx.trace.jack ?? 0) + (ctx.trace.camo ?? 0);
        const turns = Math.max(0, Math.floor(base / net));
        const pay   = JSON.stringify({ deckerActorId: ctx.deckerActorId, hostActorId: ctx.hostActorId, icName: ctx.icName }).replace(/'/g, '&#39;');
        outcome = `<div class="sr-staging-result" style="color:var(--sr-red)">✗ Trace locked on (${aHits} vs ${rHits}): the location cycle takes
            <strong>${turns} full Combat Turn${turns !== 1 ? 's' : ''}</strong> (10${ctx.trace.jack ? ` ${ctx.trace.jack > 0 ? '+' : '−'} ${Math.abs(ctx.trace.jack)} jackpoint` : ''}${ctx.trace.camo ? ` + ${ctx.trace.camo} camo` : ''} = ${base}, ÷ ${net} net, MTX 106)</div>
          <div style="font-size:11px;color:var(--sr-muted);text-align:center">The IC drops out of sight and turns reactive. Crash it or relocate the trace before then.</div>
          ${ctx.frame ? `<div style="font-size:11px;color:var(--sr-amber);text-align:center">${ctx.deckerName} carries its user's datatrail: the trace locates the user's jackpoint, even if he has logged off (MTX 90).</div>` : ''}
          <div class="sr-soak-action"><button class="sr-trace-done-btn" data-payload='${pay}'>📍 Trace completes</button></div>`;
      }
    } else if (ctx.cripple) {
      // Success Contest: every 2 net IC successes lower the persona rating by 1 (SR3 p.227).
      const cr   = ctx.cripple;
      const net  = aHits - rHits;
      const pts  = net > 0 ? Math.floor(net / 2) : 0;
      if (!pts) {
        outcome = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ No effect (${aHits} vs ${rHits}: the IC needs 2 net successes per point)</div>`;
      } else {
        const pay = JSON.stringify({ deckerActorId: ctx.deckerActorId, icActorId: ctx.icActorId, icName: ctx.icName,
          attr: cr.attr, attrName: cr.attrName, points: pts, ripper: cr.ripper, rating: cr.rating }).replace(/'/g, '&#39;');
        outcome = `<div class="sr-staging-result" style="color:var(--sr-red)">✗ ${aHits} vs ${rHits}: ${ctx.deckerName}'s ${cr.attrName} −${pts}</div>
          <div class="sr-soak-action"><button class="sr-cripple-btn" data-payload='${pay}'>💻 Lower ${ctx.deckerName}'s ${cr.attrName} by ${pts}</button></div>`;
      }
    } else if (ctx.black?.iconDown && !hit.miss) {
      outcome = `<div class="sr-staging-result" style="color:var(--sr-muted)">${ctx.deckerName}'s icon is already down: only the decker resists (SR3 p.230).</div>`;
    } else if (hit.miss) {
      outcome = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ No successes: the attack misses (SR3 p.226)</div>`;
    } else if (!hit.staged) {
      outcome = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ ${ctx.deckerName} resists all the damage (${aHits} vs ${rHits}: staged below Light)</div>`;
    } else {
      const finalCode = `${hit.staged.power}${hit.staged.level}`;
      const boxes     = SR3EActor._orthoBoxes[hit.staged.level] ?? 3;
      const steps     = hit.staged.staged ?? 0;
      const stageNote = steps > 0 ? `staged up ${steps}` : steps < 0 ? `staged down ${-steps}` : 'not staged';
      const assignCtx = JSON.stringify({
        deckerActorId: ctx.deckerActorId,
        deckerName:    ctx.deckerName,
        hostActorId:   ctx.hostActorId,
        dmgCode:       finalCode,
        boxes,
        icName:        ctx.icName,
        grade:         ctx.grade ?? 'White',
        icActorId:     ctx.icActorId,
        icType:        ctx.icType,
        icRating:      ctx.icRating ?? ctx.power,
      }).replace(/'/g, '&#39;');
      outcome = `<div class="sr-staging-result" style="color:var(--sr-red)">
        ✗ Hit: ${aHits} vs ${rHits}, ${stageNote} → <strong>${finalCode}</strong>
        (${boxes} box${boxes !== 1 ? 'es' : ''}) on ${ctx.deckerName}'s persona
      </div>
      <div class="sr-soak-action">
        <button class="sr-icia-assign-btn" data-payload='${assignCtx}'>
          💻 Assign ${boxes} box${boxes !== 1 ? 'es' : ''} to ${ctx.deckerName}'s Matrix Condition Monitor
        </button>
      </div>`;
    }

    // Cascading IC (MTX 85–86): a miss raises the Security Value for its next attacks by 1; a hit that
    // does nothing raises its rating by 1. Both are cumulative, up to the Cascading IC Table's limit.
    let cascHtml = '';
    if (ctx.cascade) {
      const icA  = game.actors.get(ctx.icActorId);
      const cur  = icA?.getFlag('The2ndChumming3e', 'orthoCascade') ?? { sv: 0, rating: 0 };
      const noEffect = ctx.cripple ? (aHits - rHits) < 2 : ctx.trace ? (aHits - rHits) < 1 : !hit.staged;
      const key  = hit.miss ? 'sv' : (noEffect && !ctx.scout) ? 'rating' : null;
      if (key) {
        const max  = SR3EActor.orthoCascadeMax(ctx.cascade.code, key === 'sv' ? ctx.cascade.secVal : ctx.cascade.rating);
        const now  = cur[key] ?? 0;
        const name = key === 'sv' ? 'Security Value' : 'rating';
        if (now >= max) {
          cascHtml = `<div style="font-size:11px;color:var(--sr-muted);text-align:center">Cascading: its ${name} is already at the most it can rise (+${max}, MTX 86).</div>`;
        } else {
          if (icA?.isOwner) await icA.setFlag('The2ndChumming3e', 'orthoCascade', { ...cur, [key]: now + 1 });
          cascHtml = `<div style="font-size:11px;color:var(--sr-amber);text-align:center">↗ Cascading: ${ctx.icName}'s ${name} is +${now + 1} for its next attacks (most +${max}, MTX 86).</div>`;
        }
      }
    }

    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">⚔ IC Attack Result — ${ctx.icName} vs ${ctx.deckerName}</div>
        <div class="sr-miji-result-grid">
          <div><strong>${ctx.icName}</strong> (attack): ${aHits} hit${aHits !== 1 ? 's' : ''}<br>${SR3EActor._orthoDiceHtml(aRes)}</div>
          <div><strong>${ctx.deckerName}</strong> (resist): ${hit.miss ? '—' : `${rHits} hit${rHits !== 1 ? 's' : ''}`}<br>${SR3EActor._orthoDiceHtml(rRes)}</div>
          ${mRes ? `<div><strong>${ctx.deckerName}</strong> (${ctx.black.nonLethal ? 'Willpower' : 'Body'}): ${mRes.successes} hit${mRes.successes !== 1 ? 's' : ''}<br>${SR3EActor._orthoDiceHtml(mRes)}</div>` : ''}
        </div>
        ${outcome}
        ${blackHtml}
        ${cascHtml}
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /**
   * Reactive IC effects that aren't cybercombat attacks, from the IC sheet:
   * tar baby / tar pit against a utility (SR3 p.228–229, MTX 109), scramble IC after a failed
   * decryption (SR3 p.228), data bomb / Pavlov IC going off (MTX 103–104).
   */
  async rollOrthodoxICEffect() {
    const sys    = this.system;
    const host   = sys.activeHostId ? game.actors.get(sys.activeHostId) : null;
    const act    = this.orthoICActive();
    const type   = orthoICType(act.type)?.name ?? act.type ?? '';
    const rating = act.rating;
    const kind   = /^tar/i.test(type) ? 'tar' : /^scramble/i.test(type) ? 'scramble' : /data bomb|pavlov/i.test(type) ? 'bomb' : null;
    if (!kind) return void ui.notifications.warn(`${type || 'This IC'} has no special effect to roll here.`);
    const live = game.actors.filter(a => a.type === 'character' && (game.sr3e?.isLiveActor?.(a) ?? true));
    const onHost = a => host && (a.system.orthodoxRunState?.currentHostId ?? '') === host.id;
    const deckers = [...live.filter(onHost), ...live.filter(a => !onHost(a))];
    if (!deckers.length) return void ui.notifications.warn('No decker to target.');
    const dOpts = deckers.map(a => `<option value="${a.id}">${a.name}${onHost(a) ? ` (on ${host.name})` : ''}</option>`).join('');
    const uOpts = deckers.flatMap(a => a.orthoLoadedPrograms().map(i =>
      `<option value="${i.id}" data-decker="${a.id}" data-rating="${i.system.rating ?? 0}">${i.name} (${i.system.rating ?? 0})</option>`)).join('');
    const pavlov = /pavlov/i.test(type);
    const hint = {
      tar: `${type}: an Opposed Test when the decker uses a utility of the type it guards. The tar rolls ${rating} dice against the
        utility's rating; the utility rolls its rating against ${rating}. If the tar wins, it crashes itself and the utility${/pit/i.test(type) ? ', then a Tar Pit Test against MPCP + Hardening corrupts every copy on any success' : ''} (SR3 p.228–229).`,
      scramble: `Scramble IC after a failed decryption: ${rating} dice against the decker's Computer skill. Any success destroys the data (SR3 p.228).`,
      bomb: `${pavlov ? 'Pavlov' : 'Data bomb'} IC goes off when the file or device is accessed (or the bomb is attacked): ${rating}${pavlov ? 'M' : 'D'} damage,
        resisted with persona Bod against Power − Armor. ${pavlov ? `It stays armed; the access test also needs more than ${Math.floor(rating / 2)} successes.` : 'The bomb crashes, so its rating goes on the tally unless suppressed.'} (MTX 104)`,
    }[kind];

    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      if (!html.querySelector?.('#oice-decker')) return;
      Hooks.off('renderDialogV2', hookId);
      const sel = html.querySelector('#oice-decker'), util = html.querySelector('#oice-util');
      const filter = () => {
        if (!util) return;
        let first = null;
        util.querySelectorAll('option').forEach(o => { const ok = o.dataset.decker === sel.value; o.hidden = !ok; if (ok && !first) first = o; });
        util.value = first?.value ?? '';
      };
      sel.addEventListener('change', filter);
      filter();
    });
    let picked = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${this.name}: ${type}` },
      content: `<div style="padding:8px 0;display:flex;flex-direction:column;gap:8px">
        <label>Decker: <select id="oice-decker" style="width:100%">${dOpts}</select></label>
        ${kind === 'tar' ? `<label>Utility used: <select id="oice-util" style="width:100%">${uOpts}</select></label>` : ''}
        ${kind === 'bomb' ? `<label>Armor utility: <input type="number" id="oice-armor" value="0" min="0" style="width:50px"></label>` : ''}
        <p style="margin:0;font-size:11px;color:var(--sr-muted)">${hint}</p>
      </div>`,
      buttons: [
        { label: 'Roll', action: 'ok', default: true, callback: (_e, _b, d) => {
          const q = x => d.element.querySelector(x);
          picked = { deckerId: q('#oice-decker')?.value, utilId: q('#oice-util')?.value, armor: parseInt(q('#oice-armor')?.value) || 0 };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    Hooks.off('renderDialogV2', hookId);
    const decker = picked && game.actors.get(picked.deckerId);
    if (!decker) return;
    const card = (title, body) => ChatMessage.create({ speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card"><div class="sr-roll-header">${title}</div>${body}</div>` });
    const diceLine = (who, r, tn) => `<div><strong>${who}</strong> (TN ${tn}): ${r.successes} success${r.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div>`;

    if (kind === 'tar') {
      const item = decker.items.get(picked.utilId);
      if (!item) return void ui.notifications.warn('Pick a utility the decker has loaded.');
      const uR   = item.system.rating ?? 0;
      const tRes = await SR3EActor._resolveOrthoRoll(this, rating, Math.max(2, uR), `${this.name}: Tar Test`);
      const uRes = await SR3EActor._resolveOrthoRoll(decker, uR, Math.max(2, rating), `${item.name}: Utility Test`);
      let body = `<div class="sr-miji-result-grid">${diceLine(this.name, tRes, Math.max(2, uR))}${diceLine(item.name, uRes, Math.max(2, rating))}</div>`;
      if (tRes.successes > uRes.successes) {
        let corrupt = false, pitLine = '';
        if (/pit/i.test(type)) {
          const mpcp = decker.system.orthodoxDeck?.mccp ?? 0, hard = decker.system.orthodoxDeck?.hardening ?? 0;
          const pRes = await SR3EActor._resolveOrthoRoll(this, rating, Math.max(2, mpcp + hard), `${this.name}: Tar Pit Test`);
          corrupt = pRes.successes > 0;
          pitLine = `<div class="sr-miji-result-grid">${diceLine('Tar Pit Test', pRes, Math.max(2, mpcp + hard))}</div>
            <div class="sr-staging-result" style="color:${corrupt ? 'var(--sr-red)' : 'var(--sr-green)'}">${corrupt
              ? `Viral code corrupts every copy of ${item.name} on the deck: it's gone until reloaded from outside the deck after jacking out (SR3 p.229).`
              : 'The viral code is defeated: reload the utility with a Swap Memory operation.'}</div>`;
        }
        const pay = JSON.stringify({ deckerActorId: decker.id, itemId: item.id, icActorId: this.id, corrupt }).replace(/'/g, '&#39;');
        body += `<div class="sr-staging-result" style="color:var(--sr-red)">✗ ${this.name} crashes ${item.name} and itself (no tally for this crash, SR3 p.228)</div>
          ${pitLine}
          <div class="sr-soak-action"><button class="sr-tar-crash-btn" data-payload='${pay}'>🕸 Unload ${item.name} and crash ${this.name}</button></div>`;
      } else {
        body += `<div class="sr-staging-result" style="color:var(--sr-green)">✓ ${item.name} holds. The GM makes a secret Sensor Test to see if ${decker.name} notices the tar (SR3 p.228).</div>`;
      }
      return void card(`🕸 ${this.name} [${type}] vs ${item.name}`, body);
    }

    if (kind === 'scramble') {
      const comp = decker.items.find(i => isActiveSkillItem(i) && /computer/i.test(i.name))?.system?.rating ?? 0;
      const r = await SR3EActor._resolveOrthoRoll(this, rating, Math.max(2, comp), `${this.name}: Scramble Test`);
      return void card(`🔐 ${this.name}: Scramble Test`, `<div class="sr-miji-result-grid">${diceLine(this.name, r, Math.max(2, comp))}</div>
        <div class="sr-staging-result" style="color:${r.successes ? 'var(--sr-red)' : 'var(--sr-green)'}">${r.successes
          ? 'The scramble IC destroys the data it guards (SR3 p.228).'
          : `${decker.name} suppresses the destruct code: the data survives (SR3 p.228).`}</div>`);
    }

    // Data bomb / Pavlov: unstaged damage, resisted with persona Bod against Power − Armor (MTX 104).
    const L     = ['L', 'M', 'S', 'D'];
    const base  = pavlov ? 1 : 3;
    const bod   = decker.system.orthodoxDeck?.bod ?? 0;
    const rTN   = Math.max(2, rating - picked.armor);
    const r     = await SR3EActor._resolveOrthoRoll(decker, bod, rTN, `${decker.name}: Damage Resistance`);
    const idx   = base - Math.floor(r.successes / 2);
    let body = `<div class="sr-miji-result-grid">${diceLine(`${decker.name} (Bod)`, r, rTN)}</div>`;
    if (idx < 0) {
      body += `<div class="sr-staging-result" style="color:var(--sr-green)">✓ ${decker.name} resists all of the ${rating}${L[base]}</div>`;
    } else {
      const boxes = SR3EActor._orthoBoxes[L[idx]] ?? 3;
      const pay = JSON.stringify({ deckerActorId: decker.id, deckerName: decker.name, hostActorId: host?.id ?? '', dmgCode: `${rating}${L[idx]}`,
        boxes, icName: this.name, grade: 'White', icActorId: this.id, icType: type, icRating: rating }).replace(/'/g, '&#39;');
      body += `<div class="sr-staging-result" style="color:var(--sr-red)">✗ ${rating}${L[base]} staged to <strong>${rating}${L[idx]}</strong> (${boxes} box${boxes !== 1 ? 'es' : ''})</div>
        <div class="sr-soak-action"><button class="sr-icia-assign-btn" data-payload='${pay}'>💻 Assign ${boxes} box${boxes !== 1 ? 'es' : ''} to ${decker.name}'s Matrix Condition Monitor</button></div>`;
    }
    if (!pavlov) {
      if (this.isOwner) await this.update({ 'system.woundValue': 10 });
      const choice = JSON.stringify({ deckerActorId: decker.id, icActorId: this.id, icName: this.name, rating }).replace(/'/g, '&#39;');
      body += `<div style="font-size:11px;color:var(--sr-muted);text-align:center">The explosion crashes the bomb. ${decker.name} chooses now (SR3 p.212, MTX 104):</div>
        <div class="sr-soak-action" style="display:flex;gap:6px">
          <button class="sr-ic-suppress-btn" data-mode="suppress" data-payload='${choice}'>🤫 Suppress it (Detection Factor −1)</button>
          <button class="sr-ic-suppress-btn" data-mode="crash" data-payload='${choice}'>📢 Let it crash (security tally +${rating})</button>
        </div>`;
    } else {
      body += `<div style="font-size:11px;color:var(--sr-muted);text-align:center">Pavlov IC stays armed and goes off again on the next access (MTX 104).</div>`;
    }
    return void card(`💣 ${this.name} goes off on ${decker.name}`, body);
  }

  static async handleTarCrash(btn) {
    const c = JSON.parse(btn.dataset.payload);
    btn.disabled = true;
    const decker = game.actors.get(c.deckerActorId);
    const item   = decker?.items.get(c.itemId);
    if (item) await item.setFlag('The2ndChumming3e', 'stored', true);
    const ic = game.actors.get(c.icActorId);
    if (ic?.isOwner) await ic.update({ 'system.woundValue': 10 });
    ui.notifications.info(`${item?.name ?? 'The utility'} is unloaded${c.corrupt ? ' and corrupted for this run' : ''}; ${ic?.name ?? 'the tar'} has crashed.`);
  }

  /** Sparky IC crashing a persona (SR3 p.229): a Sparky Test hurts the MPCP and jolts the decker. */
  static async _postSparky(decker, ctx) {
    const mpcp = decker.system.orthodoxDeck?.mccp ?? 0;
    const hard = decker.system.orthodoxDeck?.hardening ?? 0;
    const pay  = JSON.stringify({ deckerActorId: decker.id, icActorId: ctx.icActorId, icName: ctx.icName, rating: ctx.icRating ?? 0 }).replace(/'/g, '&#39;');
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">⚡ ${ctx.icName} overloads ${decker.name}'s deck</div>
        <div class="sr-staging-result">Sparky Test: ${ctx.icRating} dice vs TN ${Math.max(2, mpcp + 2 + hard)} (MPCP ${mpcp} + 2${hard ? ` + Hardening ${hard}` : ''}).
          Every 2 successes take 1 point off the MPCP and stage the decker's (${ctx.icRating})M damage up one level (SR3 p.229).</div>
        <div class="sr-soak-action"><button class="sr-sparky-btn" data-payload='${pay}'>⚡ Roll the Sparky Test</button></div>
      </div>`,
    });
  }

  static async handleSparky(btn) {
    const c = JSON.parse(btn.dataset.payload);
    btn.disabled = true;
    const decker = game.actors.get(c.deckerActorId);
    const ic     = game.actors.get(c.icActorId) ?? decker;
    if (!decker) return;
    const mpcp = decker.system.orthodoxDeck?.mccp ?? 0;
    const hard = decker.system.orthodoxDeck?.hardening ?? 0;
    const sRes = await SR3EActor._resolveOrthoRoll(ic, c.rating, Math.max(2, mpcp + 2 + hard), `${c.icName}: Sparky Test`);
    const two  = Math.floor(sRes.successes / 2);
    if (two > 0) await decker.update({ 'system.orthodoxDeck.mccp': Math.max(0, mpcp - two) });
    // (Rating)M, staged up by the Sparky Test; resisted with Body (an ICCM filter adds a Willpower
    // test, best counts: MTX 109); Hardening lowers the Power.
    const L   = ['L', 'M', 'S', 'D'];
    const up  = Math.min(3, 1 + two);
    const rTN = Math.max(2, c.rating - hard);
    let res   = await SR3EActor._resolveOrthoRoll(decker, decker.system.attributes?.body?.value ?? 0, rTN, `${decker.name}: Body vs sparky`);
    let resWith = 'Body';
    if (decker.orthoInterface?.().iccm) {
      const alt = await SR3EActor._resolveOrthoRoll(decker, decker.system.attributes?.willpower?.value ?? 0, rTN, `${decker.name}: Willpower vs sparky (ICCM)`);
      if (alt.successes > res.successes) { res = alt; resWith = 'Willpower (ICCM)'; }
    }
    const idx = up - Math.floor(res.successes / 2);
    let dmg;
    if (idx < 0) {
      dmg = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ ${decker.name} shrugs off the jolt</div>`;
    } else {
      const lvl = L[idx], boxes = SR3EActor._orthoBoxes[lvl] ?? 3;
      // Sparky is "technically considered non-lethal" (SR3 p.229), so the jolt is Stun.
      const pay = JSON.stringify({ actorId: decker.id, boxes, track: 'stun' }).replace(/'/g, '&#39;');
      dmg = `<div class="sr-staging-result" style="color:var(--sr-red)">✗ ${decker.name} takes <strong>${c.rating}${lvl} Stun</strong> (${boxes} box${boxes !== 1 ? 'es' : ''})</div>
        <div class="sr-soak-action"><button class="sr-assign-damage-btn" data-payload='${pay}'>💫 Assign Stun</button></div>`;
    }
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">⚡ Sparky Test — ${c.icName} vs ${decker.name}</div>
        <div class="sr-miji-result-grid">
          <div><strong>Sparky</strong>: ${sRes.successes} success${sRes.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(sRes)}</div>
          <div><strong>${resWith}</strong> (TN ${rTN}): ${res.successes}<br>${SR3EActor._orthoDiceHtml(res)}</div>
        </div>
        <div class="sr-staging-result">${two ? `MPCP ${mpcp} → ${Math.max(0, mpcp - two)}` : 'MPCP unharmed'}; damage ${c.rating}M → ${c.rating}${L[up]} before resistance (SR3 p.229)</div>
        ${dmg}
      </div>`,
    });
  }

  /** A trace IC finishes its location cycle (MTX 106). */
  static async handleTraceDone(btn) {
    const c = JSON.parse(btn.dataset.payload);
    btn.disabled = true;
    const decker = game.actors.get(c.deckerActorId);
    if (!decker) return;
    if (decker.isOwner) await decker.setFlag('The2ndChumming3e', 'traced', c.hostActorId ?? '');
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">📍 ${c.icName} has traced ${decker.name}</div>
        <div class="sr-staging-result" style="color:var(--sr-red)">The jackpoint's location is logged and physical security is told (MTX 106).</div>
        <div style="font-size:11px">On this system from now on: proactive IC attacks on ${decker.name} are −1 TN, and every rise in
          the security tally is 1 point bigger.</div>
      </div>`,
    });
  }

  static async handleOrthodoxICAssign(btn) {
    const ctx         = JSON.parse(btn.dataset.payload);
    btn.disabled      = true;
    const deckerActor = game.actors.get(ctx.deckerActorId);
    if (!deckerActor) { ui.notifications.warn('Target decker not found.'); return; }

    // A frame or agent: one 10-box Condition Monitor; full = it crashes. No dumpshock, no
    // simsense overload: there's no one jacked into it (SR3 p.226; MTX 88).
    if (deckerActor.type === 'agent') {
      const fCur = deckerActor.system.woundValue ?? 0;
      const fNew = Math.min(10, fCur + (ctx.boxes ?? 0));
      await deckerActor.update({ 'system.woundValue': fNew });
      if (fNew >= 10 && fCur < 10) {
        await ChatMessage.create({
          speaker: { alias: 'Cybercombat' },
          content: `<div class="sr-roll-card sr-miji-card">
            <div class="sr-roll-header">💥 ${ctx.deckerName} crashes</div>
            <div class="sr-staging-result">All 10 boxes of its Condition Monitor are filled (SR3 p.226).</div>
          </div>`,
        });
      } else if (fNew > fCur) {
        ui.notifications.info(`${ctx.deckerName}: Condition Monitor ${fCur} → ${fNew}/10 (${ctx.dmgCode})`);
      }
      return;
    }

    const cur    = deckerActor.system.orthodoxMatrixCM?.value ?? 0;
    const newVal = Math.min(10, cur + ctx.boxes);
    await deckerActor.update({ 'system.orthodoxMatrixCM.value': newVal });

    // Gray IC goes straight for an otaku's living persona: the same boxes go on his Stun
    // Condition Monitor, Stun past the track overflowing into Physical (MTX 138; SR3 p.126).
    if (ctx.grade === 'Gray' && (ctx.boxes ?? 0) > 0 && deckerActor.orthoOtaku?.()) {
      const st = deckerActor.system.wounds?.stun ?? {}, ph = deckerActor.system.wounds?.physical ?? {};
      const sMax = st.max ?? 10, sCur = st.value ?? 0;
      const over = Math.max(0, sCur + ctx.boxes - sMax);
      const upd  = { 'system.wounds.stun.value': Math.min(sMax, sCur + ctx.boxes) };
      if (over) upd['system.wounds.physical.value'] = Math.min(ph.max ?? 10, (ph.value ?? 0) + over);
      await deckerActor.update(upd);
      await ChatMessage.create({
        speaker: { alias: 'Cybercombat' },
        content: `<div class="sr-roll-card sr-miji-card">
          <div class="sr-roll-header">🧠 ${ctx.deckerName}: living persona hit</div>
          <div class="sr-staging-result">Gray IC damage reaches the otaku himself: ${ctx.boxes} box${ctx.boxes === 1 ? '' : 'es'} of Stun
          (Stun ${sCur} → ${Math.min(sMax, sCur + ctx.boxes)}${over ? `, ${over} overflowing into Physical` : ''}; MTX 138).</div>
        </div>`,
      });
    }

    if (newVal >= 10 && cur < 10 && ctx.grade === 'Black') {
      // Black IC keeps the connection open when it kills the icon (SR3 p.230): no dumpshock.
      await ChatMessage.create({
        speaker: { alias: 'Cybercombat' },
        content: `<div class="sr-roll-card sr-miji-card">
          <div class="sr-roll-header">☠ ${ctx.deckerName}'s icon is down</div>
          <div class="sr-staging-result" style="color:var(--sr-red)">${ctx.icName} holds the connection: the decker can't fight back,
          and the IC is +2 rating against him until he jacks out or dies (SR3 p.230).</div>
        </div>`,
      });
      return;
    }
    if (newVal >= 10 && cur < 10) {
      // Cyberdeck just crashed — trigger dumpshock
      const host      = ctx.hostActorId ? game.actors.get(ctx.hostActorId) : null;
      const secVal    = host?.system?.orthodoxSecurityValue ?? 6;
      await SR3EActor._postDumpshockCard(deckerActor, {
        power:         secVal,
        level:         SR3EActor._orthodoxDumpLevel(host?.system?.orthodoxSecurityCode),
        orthodox:      true,
        header:        '⚡ Cyberdeck Crashed',
        sourceActorId: host?.id ?? null,
        lead:          `<div class="sr-staging-result">Matrix CM full: ${ctx.deckerName} is forcibly disconnected.</div>`,
      });
      // Blaster IC that dumps a decker attacks the MPCP; sparky IC also jolts the decker (SR3 p.229).
      if (/^blaster/i.test(ctx.icType ?? '')) {
        await SR3EActor._postMpcpAttack(deckerActor, { icActorId: ctx.icActorId, icName: ctx.icName, dice: ctx.icRating ?? 0,
          why: `${ctx.icName} dumped ${ctx.deckerName}: blaster IC attacks the MPCP with`, ref: 'p.229' });
      } else if (/^sparky/i.test(ctx.icType ?? '')) {
        await SR3EActor._postSparky(deckerActor, ctx);
      }
    } else if (newVal > cur) {
      ui.notifications.info(`${ctx.deckerName}: Matrix CM ${cur} → ${newVal}/10 (${ctx.dmgCode})`);
    }
    await SR3EActor._postSimsenseOverload(deckerActor, ctx);
  }

  /**
   * Black IC's final shot (SR3 p.230): when it kills the decker (lethal) or knocks him out
   * (non-lethal), it attacks the MPCP as blaster IC at double its rating: a test of 2 × rating
   * dice against TN = MPCP + Hardening (blaster, p.229); every 2 successes cost 1 MPCP point.
   * An MPCP brought to 0 also loses everything downloaded this run.
   */
  /**
   * Crippler/ripper damage (SR3 p.227, 229): lower one persona rating. A crippler stops at 1;
   * a ripper that brings it to 0 then attacks the MPCP (rating dice vs MPCP + Hardening).
   */
  static async handleCripple(btn) {
    const c = JSON.parse(btn.dataset.payload);
    btn.disabled = true;
    const decker = game.actors.get(c.deckerActorId);
    if (!decker) return;
    const cur  = decker.orthoPersonaAttr(c.attr);
    const next = Math.max(c.ripper ? 0 : 1, cur - c.points);
    await decker.update({ [decker.type === 'agent' ? `system.orthoPersona.${c.attr}` : `system.orthodoxDeck.${c.attr}`]: next });
    ui.notifications.info(`${decker.name}: ${c.attrName} ${cur} → ${next} (${c.icName}).`);
    if (decker.orthoOtaku?.() && cur > next) {
      // Living persona damage heals like bioware stress; a crashed attribute also costs its Mental
      // attribute(s) 1 point until it's back to half (MTX 138).
      const mental = { bod: 'Willpower', evasion: 'Intelligence', masking: 'Willpower and Charisma', sensor: 'Intelligence' }[c.attr];
      const orig = decker.orthoLivingPersona()[c.attr] ?? cur;
      await ChatMessage.create({
        speaker: { alias: 'Cybercombat' },
        content: `<div class="sr-roll-card sr-miji-card">
          <div class="sr-roll-header">🧠 ${decker.name}: living persona damaged</div>
          <div class="sr-staging-result">${c.attrName} stays at ${next} until healed: each point heals as 1 Stress Point of bioware stress (MTX 138).
          ${next === 0 && mental ? `<br>Crashed: ${mental} −1 until ${c.attrName} is back to ${Math.ceil(orig / 2)} (MTX 138).` : ''}</div>
        </div>`,
      });
    }
    if (c.ripper && next === 0 && cur > 0) {
      await SR3EActor._postMpcpAttack(decker, { icActorId: c.icActorId, icName: c.icName, dice: c.rating ?? 0,
        why: `${c.attrName} is down to 0: the ripper attacks the MPCP with its rating, ${c.rating ?? 0} dice (SR3 p.229).`,
        ref: 'p.229' });
    }
  }

  /** A blaster-style MPCP attack: dice vs TN = MPCP + Hardening, −1 MPCP per 2 successes (SR3 p.229). */
  static async _postMpcpAttack(decker, { icActorId, icName, dice, why, ref }) {
    const mpcp = decker.orthoMpcp();
    const hard = decker.orthoHardening();
    const tn   = Math.max(2, mpcp + hard);
    const payload = JSON.stringify({ deckerActorId: decker.id, icActorId, icName, dice, tn }).replace(/'/g, '&#39;');
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">☠ ${icName}: attack on ${decker.name}'s MPCP</div>
        <div class="sr-staging-result">${why} ${dice} dice vs TN ${tn} (MPCP ${mpcp}${hard ? ` + Hardening ${hard}` : ''}), SR3 ${ref}.</div>
        <div class="sr-soak-action"><button class="sr-black-final-btn" data-payload='${payload}'>🎲 Roll the MPCP attack</button></div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async _postBlackFinalShot(decker, b) {
    const mpcp = decker.system.orthodoxDeck?.mccp ?? 0;
    const hard = decker.system.orthodoxDeck?.hardening ?? 0;
    const tn   = Math.max(2, mpcp + hard);
    const payload = JSON.stringify({ deckerActorId: decker.id, icActorId: b.icActorId, icName: b.icName,
      dice: 2 * (b.rating ?? 0), tn, black: true }).replace(/'/g, '&#39;');
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">☠ ${b.icName}: last shot at ${decker.name}'s MPCP</div>
        <div class="sr-staging-result">${decker.name} is ${b.nonLethal ? 'unconscious' : 'dead'}: before the link drops the IC attacks
          the MPCP as blaster IC at double its rating: ${2 * (b.rating ?? 0)} dice vs TN ${tn}
          (MPCP ${mpcp}${hard ? ` + Hardening ${hard}` : ''}), SR3 p.229–230.</div>
        <div class="sr-soak-action"><button class="sr-black-final-btn" data-payload='${payload}'>🎲 Roll the MPCP attack</button></div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async handleBlackFinalShot(btn) {
    const c = JSON.parse(btn.dataset.payload);
    btn.disabled = true;
    const decker = game.actors.get(c.deckerActorId);
    const ic     = game.actors.get(c.icActorId) ?? decker;
    if (!decker) return;
    const r    = await SR3EActor._resolveOrthoRoll(ic, c.dice, c.tn, `${c.icName}: MPCP attack`);
    const lost = Math.floor(r.successes / 2);
    const cur  = decker.orthoMpcp();
    const next = Math.max(0, cur - lost);
    // A frame's core rating stands in for the MPCP (MTX 88); at 0 the frame crashes.
    if (lost > 0) {
      if (decker.type === 'agent') await decker.update(next > 0 ? { 'system.rating': next } : { 'system.woundValue': 10 });
      else await decker.update({ 'system.orthodoxDeck.mccp': next });
    }
    const wiped = c.black && lost > 0 && next === 0;
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">☠ ${c.icName}: MPCP attack result</div>
        <div class="sr-miji-result-grid"><div>${c.dice} dice vs TN ${c.tn}: ${r.successes} success${r.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div></div>
        <div class="sr-staging-result" style="color:${lost ? 'var(--sr-red)' : 'var(--sr-green)'}">
          ${lost ? `MPCP ${cur} → ${next} (−1 per 2 successes).` : 'The MPCP survives.'}
          ${wiped ? '<br>The MPCP is destroyed: everything downloaded this run is deleted, including from connected storage (SR3 p.230).' : ''}
        </div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /** Simsense Overload target numbers by the icon's Damage Level (SR3 p.226). */
  static _orthoOverloadTN = { L: 2, M: 3, S: 5 };

  /**
   * Simsense overload (SR3 p.226–227): when white or gray IC damages a decker's icon, the decker
   * makes a Willpower Test against a TN set by the damage taken; a failure is a Light Stun wound
   * (1 box). Deadly damage crashes the icon instead; black IC damage is no side effect. Hacking
   * Pool can't be used (p.207).
   */
  static async _postSimsenseOverload(deckerActor, ctx) {
    const level = String(ctx.dmgCode ?? '').slice(-1).toUpperCase();
    const tn    = SR3EActor._orthoOverloadTN[level];
    if (!tn || (ctx.grade ?? 'White') === 'Black') return;
    const payload = JSON.stringify({ deckerActorId: deckerActor.id, deckerName: deckerActor.name, tn, level })
      .replace(/'/g, '&#39;');
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">🧠 Simsense overload — ${deckerActor.name}</div>
        <div style="font-size:12px;padding:2px 0 6px">
          ${ctx.icName ?? 'The IC'} did ${{ L: 'Light', M: 'Moderate', S: 'Serious' }[level]} damage to the icon:
          Willpower Test against TN ${tn}. No successes = a Light Stun wound (SR3 p.226–227).
        </div>
        <div class="sr-soak-action">
          <button class="sr-overload-btn" data-payload='${payload}'>🧠 Roll Willpower (TN ${tn})</button>
        </div>
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async handleSimsenseOverload(btn) {
    const ctx    = JSON.parse(btn.dataset.payload);
    btn.disabled = true;
    const decker = game.actors.get(ctx.deckerActorId);
    if (!decker) { ui.notifications.warn('Decker not found.'); return; }
    const wil = decker.system.attributes?.willpower?.value ?? 0;
    const r   = await SR3EActor.rollInteractive(decker, wil, ctx.tn, `${decker.name}: Willpower (simsense overload)`);
    const failed = r.successes <= 0;
    const assign = JSON.stringify({ actorId: decker.id, boxes: 1, track: 'stun', label: 'Light Stun (simsense overload)' })
      .replace(/'/g, '&#39;');
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">🧠 Simsense overload — ${decker.name}</div>
        <div class="sr-miji-result-grid"><div>Willpower ${wil} vs TN ${ctx.tn}: ${r.successes} success${r.successes !== 1 ? 'es' : ''}<br>${SR3EActor._orthoDiceHtml(r)}</div></div>
        ${failed
          ? `<div class="sr-staging-result" style="color:var(--sr-red)">✗ Failed: a Light Stun wound, 1 box (SR3 p.227)</div>
             <div class="sr-soak-action"><button class="sr-assign-damage-btn" data-payload='${assign}'>Assign 1 Stun box to ${decker.name}</button></div>`
          : `<div class="sr-staging-result" style="color:var(--sr-green)">✓ No overload</div>`}
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  static async handleOrthodoxCybercombatRoll(btn) {
    const ctx  = JSON.parse(btn.dataset.payload);
    const card = btn.closest('.sr-miji-card');
    btn.disabled = true; btn.textContent = '⏳ Rolling…';

    const num = (sel, fb) => { const v = parseInt(card?.querySelector(sel)?.value); return Number.isFinite(v) ? v : fb; };
    const atkDice  = Math.max(1, num('.sr-occ-atk-dice',  ctx.atkDice));
    const soakDice = Math.max(0, num('.sr-occ-soak-dice', ctx.soakPool));
    const atkTN    = Math.max(2, num('.sr-occ-atk-tn',    ctx.atkTN));
    const soakTN   = Math.max(2, num('.sr-occ-soak-tn',   ctx.soakTN));

    const deckerActor = game.actors.get(ctx.deckerActorId);
    const icActor     = game.actors.get(ctx.icActorId);
    if (!deckerActor || !icActor) { ui.notifications.warn('Orthodox Cybercombat: missing actor.'); return; }

    const aRes  = await SR3EActor._resolveOrthoRoll(deckerActor, atkDice, atkTN, `${deckerActor.name}: Attack Test`);
    const aHits = aRes.successes;
    // A miss needs no Damage Resistance Test.
    const sRes  = aHits > 0 && soakDice > 0
      ? await SR3EActor._resolveOrthoRoll(icActor, soakDice, soakTN, `${icActor.name}: Damage Resistance`)
      : { successes: 0, dice: [] };
    const sHits = sRes.successes;

    if (ctx.slow) return SR3EActor._postOrthoSlowResult(ctx, aRes, sRes);

    // Older cards carried the IC Damage Table level instead of the utility's level.
    const level = ctx.atkLevel ?? (ctx.dmgLevel ? ctx.dmgLevel[0] : 'M');
    const hit   = SR3EActor._orthoResolveHit(ctx.atkPower, level, aHits, sHits);
    let outcome;
    if (hit.miss) {
      outcome = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ No successes: the attack misses (SR3 p.226)</div>`;
    } else if (!hit.staged) {
      outcome = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ ${ctx.icName} resists all the damage (${aHits} vs ${sHits}: staged below Light)</div>`;
    } else {
      const finalCode = `${hit.staged.power}${hit.staged.level}`;
      const boxes     = SR3EActor._orthoBoxes[hit.staged.level] ?? 3;
      const steps     = hit.staged.staged ?? 0;
      const stageNote = steps > 0 ? `staged up ${steps}` : steps < 0 ? `staged down ${-steps}` : 'not staged';
      const assignCtx = JSON.stringify({
        icActorId:     ctx.icActorId,
        icName:        ctx.icName,
        deckerActorId: ctx.deckerActorId,
        dmgCode:       finalCode,
        boxes,
      }).replace(/'/g, '&#39;');
      outcome = `<div class="sr-staging-result" style="color:var(--sr-red)">
        ✗ Hit: ${aHits} vs ${sHits}, ${stageNote} → <strong>${finalCode}</strong>
        (${boxes} box${boxes !== 1 ? 'es' : ''}) on ${ctx.icName}
      </div>
      <div class="sr-soak-action">
        <button class="sr-occ-assign-btn" data-payload='${assignCtx}'>
          💻 Assign ${boxes} box${boxes !== 1 ? 'es' : ''} to ${ctx.icName}'s Condition Monitor
        </button>
      </div>`;
    }

    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">⚔ Cybercombat Result — ${ctx.deckerName} vs ${ctx.icName}</div>
        <div class="sr-miji-result-grid">
          <div><strong>${ctx.deckerName}</strong> (${ctx.atkName}): ${aHits} hit${aHits !== 1 ? 's' : ''}<br>${SR3EActor._orthoDiceHtml(aRes)}</div>
          <div><strong>${ctx.icName}</strong> (resist): ${hit.miss ? '—' : `${sHits} hit${sHits !== 1 ? 's' : ''}`}<br>${SR3EActor._orthoDiceHtml(sRes)}</div>
        </div>
        ${outcome}
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /**
   * Slow (SR3 p.222): more IC successes, or a net under 2, and nothing happens. Otherwise the IC
   * loses 1 action per 2 net successes; with none left this turn it hangs and can't raise the
   * tally. It resumes next Combat Turn unless suppressed, which costs 1 Detection Factor (p.212).
   */
  static async _postOrthoSlowResult(ctx, aRes, sRes) {
    const aHits = aRes.successes, sHits = sRes.successes;
    const lost  = Math.max(0, Math.floor((aHits - sHits) / 2));
    let outcome;
    if (!lost) {
      outcome = `<div class="sr-staging-result" style="color:var(--sr-green)">✓ ${aHits} vs ${sHits}: nothing happens to ${ctx.icName}</div>`;
    } else {
      const choice = JSON.stringify({ deckerActorId: ctx.deckerActorId, icActorId: ctx.icActorId,
        icName: ctx.icName, rating: ctx.icRating ?? 0 }).replace(/'/g, '&#39;');
      outcome = `<div class="sr-staging-result" style="color:var(--sr-red)">
          ✗ ${aHits} vs ${sHits}: ${ctx.icName} loses <strong>${lost} action${lost !== 1 ? 's' : ''}</strong> this turn</div>
        <div style="font-size:11px;color:var(--sr-muted);text-align:center">
          With no actions left this turn it hangs: it goes dead and can't raise the security tally. Unless it is
          suppressed by the next Combat Turn, roll its Initiative and it carries on where it left off (SR3 p.222).</div>
        <div class="sr-soak-action">
          <button class="sr-ic-suppress-btn" data-mode="suppress" data-payload='${choice}'>🤫 Suppress it (Detection Factor −1)</button>
        </div>`;
    }
    await ChatMessage.create({
      speaker: { alias: 'Cybercombat' },
      content: `<div class="sr-roll-card sr-miji-card">
        <div class="sr-roll-header">🐌 Slow Result — ${ctx.deckerName} vs ${ctx.icName}</div>
        <div class="sr-miji-result-grid">
          <div><strong>${ctx.deckerName}</strong> (${ctx.atkName}): ${aHits} hit${aHits !== 1 ? 's' : ''}<br>${SR3EActor._orthoDiceHtml(aRes)}</div>
          <div><strong>${ctx.icName}</strong> (Security Value): ${sHits} hit${sHits !== 1 ? 's' : ''}<br>${SR3EActor._orthoDiceHtml(sRes)}</div>
        </div>
        ${outcome}
      </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.ROLL,
    });
  }

  /**
   * Fills boxes on an IC's Condition Monitor: icons use the standard 10-box monitor, one
   * track, and an icon with all 10 boxes filled crashes (SR3 p.226).
   */
  static async handleOrthodoxICDamage(btn) {
    const ctx     = JSON.parse(btn.dataset.payload);
    btn.disabled  = true;
    const icActor = game.actors.get(ctx.icActorId);
    if (!icActor) { ui.notifications.warn('Target IC not found.'); return; }
    if (!icActor.isOwner) { ui.notifications.warn(`Only the GM can mark damage on ${icActor.name}.`); return; }

    const cur    = icActor.system.woundValue ?? 0;
    const newVal = Math.min(10, cur + (ctx.boxes ?? 0));
    await icActor.update({ 'system.woundValue': newVal });

    if (newVal >= 10 && cur < 10) {
      // Crashing IC adds its rating to the decker's security tally, unless he suppresses it,
      // which costs 1 Detection Factor while he stays on the host (SR3 p.212).
      const decker  = ctx.deckerActorId ? game.actors.get(ctx.deckerActorId) : null;
      const choice  = decker ? JSON.stringify({ deckerActorId: decker.id, icActorId: icActor.id, icName: ctx.icName,
        rating: icActor.system.rating ?? 0 }).replace(/'/g, '&#39;') : '';
      await ChatMessage.create({
        speaker: { alias: 'Cybercombat' },
        content: `<div class="sr-roll-card sr-miji-card">
          <div class="sr-roll-header">💥 ${ctx.icName} crashes</div>
          <div class="sr-staging-result">All 10 boxes of its Condition Monitor are filled (SR3 p.226).</div>
          ${SR3EActor.orthoICOptions(icActor).trap ? `<div class="sr-staging-result" style="color:var(--sr-red)">⚠ Trap: destroying it sets off <strong>${SR3EActor.orthoICOptions(icActor).trap}</strong>, which goes after ${decker?.name ?? 'the decker'} at once (MTX 86).</div>` : ''}
          ${decker ? `<div style="font-size:11px;color:var(--sr-muted);text-align:center">${decker.name} chooses now (SR3 p.212):</div>
          <div class="sr-soak-action" style="display:flex;gap:6px">
            <button class="sr-ic-suppress-btn" data-mode="suppress" data-payload='${choice}'>🤫 Suppress it (Detection Factor −1)</button>
            <button class="sr-ic-suppress-btn" data-mode="crash" data-payload='${choice}'>📢 Let it crash (security tally +${icActor.system.rating ?? 0})</button>
          </div>` : ''}
        </div>`,
      });
    } else if (newVal > cur) {
      ui.notifications.info(`${ctx.icName}: Condition Monitor ${cur} → ${newVal}/10 (${ctx.dmgCode})`);
    }
  }
}
