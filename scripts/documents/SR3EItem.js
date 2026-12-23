import { isActiveSkillItem, isMartialArtSkill, isVCRItem, vcrItemRating } from '../config.js';
export class SR3EItem extends Item {

  /**
   * Foundry v13/v14: DocumentStatsField._shimData() installs a deprecated getter on
   * source.flags.exportSource before migrateData runs. When _addDataFieldMigration
   * then calls hasProperty(source, "flags.exportSource"), that getter fires and logs
   * a compatibility warning — even for fresh documents that never had exportSource data.
   * We pre-empt this by removing the shim getter (or migrating real data) ourselves
   * on the raw source object before super can trigger it.
   * @override
   */
  static migrateData(source) {
    if ( source.flags ) {
      const desc = Object.getOwnPropertyDescriptor(source.flags, "exportSource");
      if ( desc?.get ) {
        // Shim getter installed by _shimData — remove it so hasProperty returns false cleanly.
        delete source.flags.exportSource;
      } else if ( desc?.value !== undefined ) {
        // Real pre-v13 data: migrate to _stats ourselves on the plain object.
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

  /** @override */
  prepareData() {
    super.prepareData();
    
    if (this.type === 'skill') {
      this._prepareSkill();
    }
  }

  /**
   * Prepare skill data
   * @private
   */
  _prepareSkill() {
    const s = this.system;
    const actor = this.actor;
    
    if (!actor) return;
    
    const attrKey   = s.linkedAttribute || 'quickness';
    const isLan     = attrKey === 'lan';
    const attrValue = isLan ? 0 : (actor.system.attributes?.[attrKey]?.value ?? 0);

    // Specialisation rating = base + level (first listed spec drives the display pool).
    const firstSpec = SR3EItem.skillSpecs(this)[0] ?? null;
    let basePool = s.rating || 0;
    if (firstSpec && basePool > 0) basePool += firstSpec.level;

    s.dicePool        = basePool;
    s.canDefault      = !isLan && s.skillType !== 'language';
    // SR3: defaulting to an attribute uses the FULL attribute (TN +4, no pool dice).
    s.defaultingPool  = s.canDefault ? Math.max(1, attrValue) : 0;
    s.skillRating     = s.rating || 0;
    s.attributeValue  = attrValue;
    s.specializationBonus = (firstSpec && s.rating > 0) ? firstSpec.level : 0;
  }

  /**
   * Roll a skill test
   */
  async rollSkill(tn = 4, options = {}) {
    const actor = this.actor;
    if (!actor) {
      ui.notifications.warn('This skill is not owned by an actor.');
      return null;
    }
    
    const s = this.system;
    const isDefaulting = !s.rating || s.rating === 0;

    if (isDefaulting && !s.canDefault) {
      ui.notifications.warn(`${this.name} cannot be defaulted.`);
      return null;
    }

    let pool;
    let label   = `${this.name}`;
    let defTnMod = 0;

    if (isDefaulting) {
      // SR3 Default Table — let the user choose specialization / skill / attribute.
      const def = await SR3EItem.promptDefaultChoice(actor, {
        linkedAttr:   s.linkedAttribute,
        message:      `No <strong>${this.name}</strong> skill — choose how to default:`,
        baseTN:       tn,
        skillName:    this.name,
        vehicleSkill: /vehicle/i.test(s.category ?? ''),
      });
      if (!def) return null;   // cancelled
      pool     = def.pool;
      defTnMod = def.tnMod;
      label   += ` — ${def.label}`;
    } else if (options.pool != null) {
      pool   = Math.max(1, options.pool);
      label += ` (Rating ${s.skillRating} = ${pool} dice)`;
    } else {
      pool   = Math.max(1, s.skillRating ?? 0);
      label += ` (Rating ${s.skillRating} = ${pool} dice)`;
    }

    if (pool < 1) {
      ui.notifications.warn(`No dice pool available for ${this.name}`);
      return null;
    }

    // TN modifier from defaulting is baked in here.
    return actor.rollPool(pool, tn + defTnMod, label, { ...options });
  }

  /**
 * Roll a weapon attack with specialization bonus
 */
/**
   * Parse a damage code string (e.g. "9M", "12S Stun", "6L") into its components.
   * Returns { power, level, isStun } or null if unparseable.
   */
  /**
   * Melee attack — opposed test flow.
   * Attacker clicks weapon → selects target → boxing card → both roll → compare → soak.
   */
  async rollMelee() {
    if (!this.actor) { ui.notifications.warn('No actor for this weapon.'); return null; }
    return SR3EItem.rollMeleeAttack(this.actor, this);
  }

  /**
   * Synthetic "Unarmed Combat" attacker weapon (bare fists): (STR)M Stun, reach 0, UNA.
   * Not a real inventory item — used to launch an unarmed attack from the sheet or canvas.
   */
  static _unarmedWeapon() {
    return {
      id:       'unarmed',
      name:     'Unarmed Combat',
      type:     'melee',
      _unarmed: true,
      system:   { damage: '(STR)M Stun', reach: 0, category: 'UNA' },
    };
  }

  /**
   * Melee opposed-test flow for an attacker actor + attacker weapon (a real melee Item OR a
   * synthetic object like _unarmedWeapon). Select target → adjacency warn → boxing card.
   */
  static async rollMeleeAttack(actor, atkWeapon) {
    if (!actor || !atkWeapon) return null;

    // Parse attacker damage code (resolve STR against attacker)
    const rawDamage  = atkWeapon.system?.damage || '';
    const damageBase = SR3EItem.parseDamageCode(rawDamage, actor);
    if (!damageBase) {
      ui.notifications.warn(`${atkWeapon.name} has no damage code set (e.g. 6M or (STR+2)M).`);
      return null;
    }

    // Select target
    const targetActor = await SR3EItem._promptTarget(actor);
    if (!targetActor) return null;

    // Melee reaches adjacent squares only — warn (don't block) if the target is further.
    // Reach affects TN (below), not range.
    const atkTok = actor.getActiveTokens?.()[0] ?? null;
    const tgtTok = targetActor.getActiveTokens?.()[0] ?? null;
    if (atkTok && tgtTok && !SR3EItem._tokensAdjacent(atkTok, tgtTok)) {
      const dM = SR3EItem._measureDistance(atkTok, tgtTok);
      ui.notifications.warn(`${targetActor.name} is ${dM != null ? `${Math.round(dM)}m away` : 'not adjacent'} — out of reach for a melee attack.`);
    }

    // Get defender's equipped melee weapon, fall back to unarmed, then bare hands
    const defWeapon = SR3EItem._getEquippedMelee(targetActor);

    // Build rich pool info for both sides
    const atkInfo  = SR3EItem._buildMeleePoolInfo(actor, atkWeapon);
    const defInfo  = SR3EItem._buildMeleePoolInfo(targetActor, defWeapon);
    const atkReach = atkWeapon.system?.reach ?? 0;
    const defReach = defWeapon?.system?.reach ?? 0;

    // SR3 Default Table — either side may lack the skill. Prompt each defaulter
    // (attacker first, then defender) and patch their pool info / TN modifier.
    const _applyMeleeDefault = async (info, dActor, who) => {
      if (!info.isDefault) return true;
      const def = await SR3EItem.promptDefaultChoice(dActor, {
        linkedAttr: 'strength',
        title:      `Defaulting — ${dActor.name} (${who})`,
        message:    `${dActor.name} has no ${info.skillName} skill — choose how to default:`,
        skillName:  info.skillName,
      });
      if (!def) return false;   // cancelled → abort the whole attack
      info.skillDice    = def.pool;
      info.skillName    = def.label;
      info.defaultTnMod = def.tnMod;
      info.availPool    = def.allowPool ? (dActor.system.derived?.availableCombatPool ?? 0) : 0;
      info.poolCap      = def.allowPool ? (def.poolCap ?? 0) : 0;   // ½ default skill (SR3 p.85)
      return true;
    };
    if (!await _applyMeleeDefault(atkInfo, actor, 'attacker'))       return null;
    if (!await _applyMeleeDefault(defInfo, targetActor, 'defender')) return null;

    // Called shot (SR3 p.114) — attacker only; +4 TN to stage damage up one level or aim
    // at a sub-component. Take-aim folds in as −1 TN each. Cancelling aborts the attack.
    const calledShot = await SR3EItem._promptCalledShot(actor);
    if (!calledShot) return null;

    // Reach (SR3 p.123): ONE modifier equal to the difference. The longer-reach side picks
    // either −diff to its own TN or +diff to the opponent's. Default: own TN (editable on
    // the card). Trolls have a natural Reach of 1, cumulative with weapon Reach.
    const trollReach = a => /troll/i.test(a?.system?.metatype ?? '') ? 1 : 0;
    const aReach = atkReach + trollReach(actor);
    const dReach = defReach + trollReach(targetActor);
    const diff   = aReach - dReach;
    atkInfo.reachMod = diff > 0 ? -diff : 0;
    defInfo.reachMod = diff < 0 ?  diff : 0;
    const longer = diff > 0 ? actor.name : targetActor.name;
    const reachNote = diff !== 0
      ? `Reach: ${longer} is ${Math.abs(diff)} longer, applied as −${Math.abs(diff)} to their own TN. They may instead put +${Math.abs(diff)} on the opponent's TN; edit the TNs to do that (SR3 p.123).`
      : '';
    // Wound + sustained-spell modifiers (SR3 p.126, p.178) — shown together as "wounds".
    atkInfo.woundTN = -(actor.system.woundMod ?? 0) + game.sr3e.SR3EActor.sustainMod(actor);
    defInfo.woundTN = -(targetActor.system.woundMod ?? 0) + game.sr3e.SR3EActor.sustainMod(targetActor);

    await game.sr3e.SR3EActor.postMeleeCard({
      attackerActorId:  actor.id,
      defenderActorId:  targetActor.id,
      atkWeaponId:      atkWeapon.id,
      defWeaponId:      defWeapon?.id ?? null,
      atkWeaponName:    atkWeapon.name,
      defWeaponName:    defWeapon?.name ?? 'Bare Hands',
      atkRawDamage:     rawDamage,
      atkDamageBase:    damageBase,
      defRawDamage:     defWeapon?.system?.damage ?? '',
      defDamageBase:    defWeapon ? SR3EItem.parseDamageCode(defWeapon.system?.damage ?? '', targetActor) : null,
      atkReach:         aReach,
      defReach:         dReach,
      reachNote,
      // Defaulting adds the chosen TN modifier (+2 skill / +3 spec / +4 attribute);
      // a called shot adds +4 (less take-aim) to the attacker's TN only.
      // Wound modifiers apply to both sides' melee tests (SR3 p.123/126).
      atkTN:            Math.max(2, 4 + atkInfo.reachMod + atkInfo.woundTN + (atkInfo.defaultTnMod ?? 0) + (calledShot.tnMod ?? 0)),
      defTN:            Math.max(2, 4 + defInfo.reachMod + defInfo.woundTN + (defInfo.defaultTnMod ?? 0)),
      calledShot:       calledShot.calledShot,
      calledShotTarget: calledShot.calledShotTarget,
      atkInfo,
      defInfo,
    });
  }

  /**
   * Get the equipped melee weapon for an actor, or fall back to unarmed/bare hands.
   * Returns an item-like object or null for bare hands.
   */
  static _getEquippedMelee(actor) {
    const equippedId = actor.system.equippedMelee;
    if (equippedId) {
      const item = actor.items.get(equippedId);
      if (item) return item;
    }
    // Fall back to first unarmed/cyber item
    const unarmed = actor.items.find(i =>
      i.type === 'melee' &&
      ['CYB', 'UNA'].includes(i.system.category ?? '')
    );
    if (unarmed) return unarmed;
    // Bare hands — synthesise a minimal object
    const str = actor.system.attributes?.strength?.value ?? 2;
    return {
      id:     null,
      name:   'Bare Hands',
      type:   'melee',
      system: {
        damage:   `${str}M Stun`,
        reach:    0,
        category: 'UNA',
      },
    };
  }

  /**
   * Build a melee dice pool for an actor using their weapon.
   * Uses skill rating if available, otherwise defaults to full Strength (+4 TN, no pool).
   */
  static _buildMeleePoolInfo(actor, weapon) {
    // Spirits make physical attacks with their Reaction, not a skill (SR3 pp.264–265:
    // Materialization, and the Statistics Key "R: Used for physical attacks"). Combat Pool
    // works as for characters (SR3 p.266), capped at the dice rolled (p.43).
    // Dragons and other critters (flag `critter`) use the same Statistics Key (SR3 p.265).
    const isSpirit = actor?.getFlag?.('The2ndChumming3e', 'isSpirit');
    if (isSpirit || actor?.getFlag?.('The2ndChumming3e', 'critter')) {
      const rea = Math.max(1, actor.system.attributes?.reaction?.value ?? actor.system.attributes?.reaction?.base ?? 1);
      return {
        skillName: `Reaction (${isSpirit ? 'spirit' : 'critter'}, SR3 p.265)`, skillRating: rea, specName: '', specBonus: 0,
        skillDice: rea, availPool: actor.system.derived?.availableCombatPool ?? 0, poolCap: rea, isDefault: false,
      };
    }
    const map       = SR3EItem.WEAPON_SKILL_MAP;
    const code      = weapon?.system?.category ?? '';
    const skillName = map[code]?.skill ?? (
      ['CYB','UNA'].includes(code) ? 'Unarmed Combat' : 'Armed Combat'
    );
    // Unarmed: Unarmed Combat and Martial Arts (MA:) skills are interchangeable —
    // use whichever has the highest rating; default to the attribute only if neither exists.
    const isUnarmedContext = ['CYB', 'UNA'].includes(code) || skillName === 'Unarmed Combat';
    let skill;
    if (isUnarmedContext) {
      const candidates = actor.items.filter(i =>
        isActiveSkillItem(i) && (i.name === skillName || i.name.includes(skillName) || isMartialArtSkill(i))
      );
      skill = candidates.length
        ? candidates.reduce((best, s) => (s.system.rating ?? 0) > (best.system.rating ?? 0) ? s : best)
        : null;
    } else {
      skill = actor.items.find(i =>
        isActiveSkillItem(i) && (i.name === skillName || i.name.includes(skillName))
      );
    }

    const str       = actor.system.attributes?.strength?.value ?? 1;
    const isDefault = !skill;
    // Defaulting to Strength uses the FULL attribute (SR3); +4 TN and no combat pool.
    const basePool  = isDefault ? Math.max(1, str) : (skill.system.skillRating ?? skill.system.rating ?? 0);
    const sp        = skill ? SR3EItem.matchSpec(skill, weapon?.name) : null;
    const specBonus = sp?.level ?? 0;
    const specName  = sp?.name ?? '';
    const skillDice  = Math.max(1, basePool + specBonus);
    const availPool  = isDefault ? 0 : (actor.system.derived?.availableCombatPool ?? 0);
    // Combat Pool cap on an offensive test = skill rating used (SR3 p.43).
    const poolCap    = isDefault ? 0 : skillDice;
    // Display the actual martial-art skill name when one was used instead of "Unarmed Combat".
    const displayName = (skill && skill.name !== skillName && isMartialArtSkill(skill)) ? skill.name : skillName;
    return { skillName: displayName, skillRating: basePool, specName, specBonus, skillDice, availPool, poolCap, isDefault };
  }

  /**
   * SR3 Default Table — interactive defaulting prompt (SR3 pp.84–85).
   * Shown whenever an actor lacks the appropriate skill for a test. The user
   * chooses to default to:
   *   - a Specialization  (+3 TN, roll the specialization's FULL rating;
   *                        pool dice capped at ½ the related base skill)
   *   - a related Skill   (+2 TN, roll the skill's FULL rating; pool dice capped at ½ it)
   *   - an Attribute      (+4 TN, full LINKED attribute, NO extra pool dice)
   *   - VCR → Reaction    (+2 TN, vehicle skills only, needs a vehicle control rig — SR3 p.301)
   * "½" rounds down and only limits extra pool dice. Every skill/attribute is listed
   * (the GM judges relevance — minimal guardrails); rule breaches are shown as warnings.
   *
   * @param {Actor}  actor
   * @param {object} opts   { message, linkedAttr, title, baseTN, skillName, vehicleSkill }
   * @returns {Promise<null|{mode,pool,tnMod,allowPool,poolCap,label}>}  null if cancelled.
   *   poolCap = the RAW maximum number of pool dice (0 when no pool is allowed).
   */
  /** The actor's Vehicle Control Rig rating (the active VCR item, else any VCR cyberware), 0 if none. */
  static _vcrRating(actor) {
    const items = actor?.items;
    if (!items) return 0;
    const vcr = items.get(actor.system?.activeVCRItemId ?? '') ?? items.find(isVCRItem);
    return vcr ? vcrItemRating(vcr) : 0;
  }

  static async promptDefaultChoice(actor, opts = {}) {
    const half   = r => Math.floor((r ?? 0) / 2);
    const skills = actor.items
      .filter(i => isActiveSkillItem(i)
        && (i.system.rating ?? 0) > 0)
      .sort((a, b) => a.name.localeCompare(b.name));

    const skillOpts = skills.map(s => {
      const r = s.system.rating ?? 0;
      return `<option value="${s.id}" data-dice="${r}" data-cap="${half(r)}">${s.name} ${r} → ${r} dice (pool ≤ ${half(r)})</option>`;
    }).join('');
    // One option per specialization (rating = base + level).
    const specOpts = skills.flatMap(s => SR3EItem.skillSpecs(s).map((sp, i) => {
      const r = s.system.rating ?? 0;
      const sr = r + sp.level;
      return `<option value="${s.id}|${i}" data-dice="${sr}" data-cap="${half(r)}">${s.name} (${sp.name}) ${sr} → ${sr} dice (pool ≤ ${half(r)})</option>`;
    })).join('');

    const linked = opts.linkedAttr ?? '';
    const ATTRS = ['body', 'quickness', 'strength', 'charisma', 'intelligence', 'willpower', 'reaction'];
    const attrOpts = ATTRS.map(k => {
      const v   = actor.system.attributes?.[k]?.value ?? actor.system.attributes?.[k]?.base ?? 0;
      const sel = k === linked ? ' selected' : '';
      const lbl = k.charAt(0).toUpperCase() + k.slice(1);
      return `<option value="${k}" data-dice="${Math.max(1, v)}"${sel}>${lbl} ${v} → ${Math.max(1, v)} dice${k === linked ? ' (linked)' : ''}</option>`;
    }).join('');

    // VCR riggers may default a Vehicle Skill to Reaction at +2 instead of +4 (SR3 p.301).
    const vcrRating = SR3EItem._vcrRating(actor);
    const vcrOk     = !!opts.vehicleSkill && vcrRating > 0;
    const reaVal    = actor.system.attributes?.reaction?.value ?? actor.system.attributes?.reaction?.base ?? 0;

    // Static rule warnings (shown, never blocking).
    const staticWarn = [];
    if ((opts.baseTN ?? 0) >= 8) {
      staticWarn.push(`The target number is ${opts.baseTN} before the default modifier. You can't default on a test with a TN of 8 or more (SR3 p.85).`);
    }
    if (/sorcery|conjuring|aura\s*reading/i.test(opts.skillName ?? '')) {
      staticWarn.push(`${opts.skillName} has "Default: None". It can't be defaulted (SR3 p.87).`);
    }
    const WARN_S = 'background:var(--sr-amber-bg,#3a2e10);border:1px solid var(--sr-amber,#c8a040);border-radius:4px;padding:4px 6px;margin-bottom:6px;font-size:11px;color:var(--sr-amber,#c8a040)';

    let hookId = Hooks.on('renderDialogV2', (app, html) => {
      if (!html.querySelector?.('#def-mode')) return;   // not our dialog
      Hooks.off('renderDialogV2', hookId);
      const modeSel  = html.querySelector('#def-mode');
      const rowSpec  = html.querySelector('#def-row-spec');
      const rowSkill = html.querySelector('#def-row-skill');
      const rowAttr  = html.querySelector('#def-row-attr');
      const diceEl   = html.querySelector('#def-dice');
      const tnEl     = html.querySelector('#def-tn');
      const poolEl   = html.querySelector('#def-pool');
      const warnEl   = html.querySelector('#def-attr-warn');

      const refresh = () => {
        const mode = modeSel.value;
        rowSpec.style.display  = mode === 'specialization' ? 'block' : 'none';
        rowSkill.style.display = mode === 'skill'          ? 'block' : 'none';
        rowAttr.style.display  = mode === 'attribute'      ? 'block' : 'none';
        let sel = null, tnMod, cap = 0;
        if (mode === 'specialization') { sel = html.querySelector('#def-spec');  tnMod = 3; }
        else if (mode === 'skill')     { sel = html.querySelector('#def-skill'); tnMod = 2; }
        else if (mode === 'vcr')       { tnMod = 2; }
        else                           { sel = html.querySelector('#def-attr');  tnMod = 4; }
        const opt = sel?.options[sel.selectedIndex];
        diceEl.textContent = mode === 'vcr' ? String(Math.max(1, reaVal)) : (opt ? (opt.dataset.dice ?? '0') : '0');
        if (opt?.dataset.cap != null) cap = parseInt(opt.dataset.cap) || 0;
        tnEl.textContent   = `+${tnMod}`;
        poolEl.textContent = (mode === 'specialization' || mode === 'skill') ? `up to ${cap}` : 'not allowed';
        const attrKey = html.querySelector('#def-attr')?.value;
        const showWarn = mode === 'attribute' && linked && attrKey !== linked;
        if (warnEl) warnEl.style.display = showWarn ? 'block' : 'none';
      };
      modeSel.addEventListener('change', refresh);
      html.querySelectorAll('#def-spec,#def-skill,#def-attr').forEach(s => s.addEventListener('change', refresh));
      refresh();
    });

    const linkedLbl = linked ? linked.charAt(0).toUpperCase() + linked.slice(1) : '';
    let result = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: opts.title ?? `Defaulting — ${actor.name}` },
      content: `
        <div style="padding:6px 0;font-size:13px;">
          ${staticWarn.map(w => `<div style="${WARN_S}">⚠ ${w}</div>`).join('')}
          <p style="margin:0 0 8px;">${opts.message ?? 'No appropriate skill detected — choose how to default:'}</p>
          <label style="display:block;margin-bottom:8px;">Default to:
            <select id="def-mode" style="width:100%;margin-top:3px;">
              <option value="specialization"${specOpts ? '' : ' disabled'}>Specialization (+3 TN, full spec rating)</option>
              <option value="skill"${skillOpts ? '' : ' disabled'}>Skill (+2 TN, full skill rating)</option>
              ${vcrOk ? `<option value="vcr">Reaction via VCR ${vcrRating} (+2 TN, no pool dice) — SR3 p.301</option>` : ''}
              <option value="attribute" selected>Attribute (+4 TN, no pool dice)</option>
            </select>
          </label>
          <label id="def-row-spec" style="display:none;margin-bottom:8px;">Specialization:
            <select id="def-spec" style="width:100%;margin-top:3px;">${specOpts || '<option disabled>— none —</option>'}</select>
          </label>
          <label id="def-row-skill" style="display:none;margin-bottom:8px;">Related skill:
            <select id="def-skill" style="width:100%;margin-top:3px;">${skillOpts || '<option disabled>— none —</option>'}</select>
          </label>
          <label id="def-row-attr" style="display:block;margin-bottom:8px;">Attribute:
            <select id="def-attr" style="width:100%;margin-top:3px;">${attrOpts}</select>
            <div id="def-attr-warn" style="${WARN_S};display:none;margin-top:4px;">⚠ You can only default to the skill's linked Attribute${linkedLbl ? ` (${linkedLbl})` : ''} (SR3 p.85).</div>
          </label>
          <div style="background:var(--sr-surface,#1c2030);border:1px solid var(--sr-border,#3a3f55);border-radius:6px;padding:6px;font-size:12px;">
            Dice pool: <strong id="def-dice">?</strong> &nbsp;·&nbsp; TN modifier: <strong id="def-tn">+4</strong> &nbsp;·&nbsp; Extra pool dice: <strong id="def-pool">not allowed</strong>
          </div>
        </div>`,
      buttons: [
        {
          label: 'Confirm', action: 'confirm', default: true,
          callback: (_e, _b, dlg) => {
            const el   = dlg.element;
            const mode = el.querySelector('#def-mode')?.value ?? 'attribute';
            if (mode === 'specialization') {
              const sel = el.querySelector('#def-spec');
              const opt = sel?.options[sel.selectedIndex];
              const [sid, si] = (opt?.value ?? '').split('|');
              const sk  = sid ? actor.items.get(sid) : null;
              const sp  = sk ? SR3EItem.skillSpecs(sk)[parseInt(si) || 0] : null;
              const dice = parseInt(opt?.dataset.dice) || 0;
              result = { mode, pool: dice, tnMod: 3, allowPool: true, poolCap: parseInt(opt?.dataset.cap) || 0,
                         label: sk ? `Defaulting → ${sk.name} (${sp?.name ?? 'spec'}) ${dice}, TN +3` : 'Defaulting → specialization, TN +3' };
            } else if (mode === 'skill') {
              const sel = el.querySelector('#def-skill');
              const opt = sel?.options[sel.selectedIndex];
              const sk  = opt ? actor.items.get(opt.value) : null;
              result = { mode, pool: parseInt(opt?.dataset.dice) || 0, tnMod: 2, allowPool: true, poolCap: parseInt(opt?.dataset.cap) || 0,
                         label: sk ? `Defaulting → ${sk.name} ${sk.system.rating}, TN +2` : 'Defaulting → skill, TN +2' };
            } else if (mode === 'vcr') {
              result = { mode, pool: Math.max(1, reaVal), tnMod: 2, allowPool: false, poolCap: 0,
                         label: `Defaulting → Reaction ${reaVal} via VCR, TN +2 (no pool)` };
            } else {
              const sel = el.querySelector('#def-attr');
              const opt = sel?.options[sel.selectedIndex];
              const key = opt?.value ?? (linked || 'body');
              const lbl = key.charAt(0).toUpperCase() + key.slice(1);
              const off = linked && key !== linked ? ' ⚠ not the linked Attribute' : '';
              result = { mode: 'attribute', pool: parseInt(opt?.dataset.dice) || 1, tnMod: 4, allowPool: false, poolCap: 0,
                         label: `Defaulting → ${lbl} ${opt?.dataset.dice ?? ''}, TN +4 (no pool)${off}` };
            }
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    Hooks.off('renderDialogV2', hookId);
    return result;
  }

  /**
   * A skill's specialisations as [{ name, level }], where the specialisation's
   * rating = base rating + level. Falls back to the legacy single `specialisation`
   * string (treated as +2, the historical behaviour).
   */
  static skillSpecs(skill) {
    const s = skill?.system ?? {};
    const list = (s.specialisations ?? []).filter(sp => (sp?.name ?? '').trim() !== '');
    if (list.length) return list.map(sp => ({ name: sp.name, level: Math.max(1, sp.level ?? 1) }));
    if ((s.specialisation ?? '').trim()) return [{ name: s.specialisation, level: 2 }];
    return [];
  }

  /**
   * Find the specialisation of `skill` whose name matches `text` (case-insensitive,
   * either direction of substring). Returns { name, level } or null.
   */
  static matchSpec(skill, text) {
    const t = (text ?? '').toLowerCase().trim();
    if (!t) return null;
    return SR3EItem.skillSpecs(skill).find(sp => {
      const n = sp.name.toLowerCase();
      return t === n || t.includes(n) || n.includes(t);
    }) ?? null;
  }

  /**
   * Hard-rule warning helper: posts a UI warning carrying a page reference.
   * Used wherever the book says "can't" but the system lets the GM proceed.
   */
  static ruleWarn(text) {
    ui.notifications.warn(`⚠ ${text}`);
  }

    static _buildMeleePool(actor, weapon) {
    if (!weapon) return Math.max(1, (actor.system.attributes?.strength?.value ?? 1));

    // Determine skill from weapon category
    const map = SR3EItem.WEAPON_SKILL_MAP;
    const code = weapon.system?.category ?? '';
    const skillName = map[code]?.skill ?? (
      ['CYB','UNA'].includes(code) ? 'Unarmed Combat' : 'Armed Combat'
    );

    const skill = actor.items.find(i =>
      isActiveSkillItem(i) &&
      (i.name === skillName || i.name.includes(skillName))
    );

    let pool = skill ? (skill.system.skillRating ?? 0) : Math.max(1, (actor.system.attributes?.strength?.value ?? 1));

    // Specialisation bonus
    if (skill?.system?.specialisation &&
        weapon.name?.toLowerCase().includes(skill.system.specialisation.toLowerCase())) {
      pool += 2;
    }

    return Math.max(1, pool);
  }

  /**
   * Parse a damage code string into { power, level, isStun }.
   * Supports plain codes ("9M"), STR expressions ("(STR+3)M", "STR-1S", "(STR)L"),
   * and Stun suffix ("6M Stun").
   * Pass `actor` to resolve STR references; without it, STR expressions return null.
   */
  static parseDamageCode(code, actor = null) {
    if (!code) return null;
    const isStun = /stun/i.test(code);
    const s = code.trim().replace(/\s*(stun)?\s*$/i, '').trim();

    // Fast path: plain numeric code like "9M"
    const plain = s.match(/^(\d+)\s*([LMSDlmsd])$/i);
    if (plain) {
      return { power: parseInt(plain[1]), level: plain[2].toUpperCase(), isStun };
    }

    // STR expression: optional parens/brackets wrapping a math expression that may include STR
    // Accepts: (STR+3)M  STR-1S  (STR)L  (STR*2)M  [STR+2]M
    const exprMatch = s.match(/^[\[(]?(.*?)[\])]?\s*([LMSDlmsd])$/i);
    if (exprMatch && /STR/i.test(exprMatch[1])) {
      if (!actor) return null;
      const str    = actor.system.attributes?.strength?.value ?? 0;
      const expr   = exprMatch[1].replace(/STR/gi, String(str))
                                  .replace(/[^0-9+\-*/().]/g, '');
      if (!/^[\d\s+\-*/().]+$/.test(expr)) return null;
      let power;
      try { power = Math.floor(new Function(`"use strict"; return (${expr})`)()) }
      catch { return null; }
      if (!isFinite(power)) return null;
      return { power: Math.max(0, power), level: exprMatch[2].toUpperCase(), isStun };
    }

    return null;
  }

  /**
   * Stage damage upward by the given number of net successes.
   * Rules: every 2 successes = +1 stage (L→M→S→D).
   * Once at D, every 2 remaining successes = +1 power.
   * Returns { power, level, isStun, staged } where staged = number of stage steps taken.
   */
  static stageDamage(base, netSuccesses) {
    const STAGES = ['L', 'M', 'S', 'D'];
    let { power, level, isStun } = base;
    let idx     = STAGES.indexOf(level);
    let remaining = netSuccesses;
    let staged    = 0;

    while (remaining >= 2) {
      remaining -= 2;
      if (idx < STAGES.length - 1) {
        idx++;
        staged++;
      } else {
        // Already at D — each pair of remaining successes adds 1 to power
        power++;
      }
    }

    return { power, level: STAGES[idx], isStun, staged };
  }

  /**
   * Stage base damage by a SIGNED net-success count (SR3 p.110):
   *   net > 0 → stage up one level per 2 (past Deadly: +1 Power per 2);
   *   net < 0 → stage down one level per 2; below Light = no damage (returns null);
   *   net = 0 → base damage (a tie goes to the attacker).
   */
  static netStage(base, net) {
    if (net >= 0) return SR3EItem.stageDamage(base, net);
    const STAGES = ['L', 'M', 'S', 'D'];
    const idx = STAGES.indexOf(base.level) - Math.floor(-net / 2);
    if (idx < 0) return null;
    return { power: base.power, level: STAGES[idx], isStun: base.isStun, staged: idx - STAGES.indexOf(base.level) };
  }

  async rollWeapon(options = {}) {
  if (this.type === 'vehicleweapon') return this.rollVehicleWeapon(options);

  const actor = this.actor;
  if (!actor) {
    ui.notifications.warn('No actor for this weapon.');
    return null;
  }

  // Out-of-ammo guard (only when tracking) — empty weapons are inoperable.
  if (game.settings.get('The2ndChumming3e', 'trackAmmo')) {
    if (this.type === 'firearm' && (this.system.loadedRounds ?? 0) <= 0) {
      ui.notifications.warn(`${this.name} is empty — reload before firing.`);
      return null;
    }
    if (this._usesNockedAmmo() && (this.system.loadedRounds ?? 0) <= 0) {
      const noun = this._weaponLoadMechanism() === 'bolt' ? 'bolt' : 'arrow';
      ui.notifications.warn(`${this.name} has no ${noun} nocked — reload before firing.`);
      return null;
    }
    if (this._isConsumable() && (this.system.quantity ?? 0) <= 0) {
      ui.notifications.warn(`No ${this.name} left to throw.`);
      return null;
    }
  }

  const isAoE = this.system.isAoE ?? false;
  let rawDamage = this.system.damage || '';

  if (isAoE) {
    // ── AoE path (thrown / launched) ──────────────────────────────────────────
    // 1) Nominate the blast point with a template. 2) Roll to throw. 3) In resolution,
    //    scatter relocates the blast, re-detects who's caught (incl. the thrower!),
    //    optionally runs Chunky Salsa, then posts soak cards. See SR3EActor._postWaveCard.
    if (!canvas?.ready) {
      ui.notifications.warn('AoE attacks need a scene — place the attacker and targets on a map.');
      return null;
    }
    const power  = SR3EItem.parseDamageCode(rawDamage, actor)?.power ?? 5;
    const placed = await SR3EItem._placeBlastTemplate(actor, power);
    if (!placed) return null; // cancelled placement

    const aToken        = actor.getActiveTokens?.()[0] ?? null;
    const throwerCenter = aToken ? { x: aToken.center.x, y: aToken.center.y } : null;
    let throwDistance = null;
    if (throwerCenter) {
      try { throwDistance = canvas.grid.measurePath([throwerCenter, placed.center])?.distance ?? null; }
      catch { throwDistance = null; }
    }

    // Step 2: throwing skill (or the SR3 Default dialog), so the options dialog can offer
    // Combat Pool and Karma dice with the right maximums.
    const sk = await this._resolveAttackSkill(actor, 4);
    if (!sk) return null;

    // Step 3: Roll options (TN auto range mod by grenade type, damage code, type, chunky, pools)
    const weaponOpts = await SR3EItem._promptWeaponRollOptionsAoE(rawDamage, actor, { throwDistance, skill: sk });
    if (!weaponOpts) return null;

    const tn                 = weaponOpts.tn;    // includes any defaulting modifier
    const effectiveRawDamage = weaponOpts.damageCode;
    const damageBase         = SR3EItem.parseDamageCode(effectiveRawDamage, actor);
    if (!damageBase) {
      ui.notifications.warn(`${this.name} has no damage code set. Edit the item to add one (e.g. 9M, 8M Stun).`);
      return null;
    }

    let pool  = sk.pool;
    let label = `${this.name} [${effectiveRawDamage}] — Throw${sk.labelSuffix}`;
    if (weaponOpts.combatDice > 0) {
      const spent = await actor.spendCombatPool(weaponOpts.combatDice);
      pool  += spent;
      label += ` + ${spent} Combat Pool`;
    }
    pool = Math.max(1, pool);
    options.karmaDice = weaponOpts.karmaDice;   // spent in rollPool (SR3 p.246)
    options.karmaCap  = sk.pool;

    options.weaponItemId     = this.id;
    options.actorId          = actor.id;
    options.rawDamage        = effectiveRawDamage;
    options.damageBase       = damageBase;
    options.isWeaponRoll     = true;
    options.isMelee          = false;
    options.isAoE            = true;
    options.aoeCenter        = placed.center;          // nominated epicentre (canvas pixels)
    options.aoeRadius        = placed.radius;          // blast radius (metres)
    options.aoeThrowerCenter = throwerCenter;          // for relative scatter direction
    options.aoeChunky        = weaponOpts.useSalsaGUI; // resolve confined space after scatter
    options.grenadeType      = weaponOpts.grenadeType ?? 'standard';
    options.blastFalloff     = weaponOpts.blastFalloff ?? 1;   // Power lost per metre
    // Wound modifiers apply to grenade throws like any ranged attack (SR3 p.118) —
    // the AoE TN doesn't include them, so let rollPool add them.

    await this._consumeThrown();
    return actor.rollPool(pool, tn, label, options);
  }

  // ── Single-target path ─────────────────────────────────────────────────────
  // --- Step 1: Select target (prefer a single canvas target so range can be measured) ---
  let targetActor, targetToken = null;
  const _acq = SR3EItem._acquireCanvasTarget();
  if (_acq) {
    targetActor = _acq.actor;
    targetToken = _acq.token;
  } else {
    targetActor = await SR3EItem._promptTarget(actor);
    if (!targetActor) return null;
    targetToken = targetActor.getActiveTokens?.()[0] ?? null;
  }
  if (game.sr3e.SR3ESurprise?.isSurprisedBy(actor.id, targetActor.id)) {
    SR3EItem.ruleWarn(`${actor.name} was surprised by ${targetActor.name} and can't act against them this action (SR3 p.109).`);
  }

  // --- Step 1.5: Loaded ammo (firearms only) ---
  // Ammo is loaded into the weapon via the Reload button; firing uses whatever is loaded.
  let ammoType = 'regular';
  if (this.type === 'firearm') {
    const SR3E   = game.sr3e.SR3E;
    ammoType     = this.system.loadedAmmoType ?? 'regular';
    // Apply attack-time type rules (power modifier + stun flag) to the raw damage code.
    // Armour-interacting types (APDS/Flechette) and Anti-Vehicle resolve later.
    const rules  = SR3E.ammoTypes[ammoType] ?? {};
    const parsed = SR3EItem.parseDamageCode(rawDamage, actor);
    if (parsed && ((rules.powerMod ?? 0) !== 0 || rules.isStun)) {
      const newPower = parsed.power + (rules.powerMod ?? 0);
      const stun     = parsed.isStun || !!rules.isStun;
      rawDamage = `${newPower}${parsed.level}${stun ? ' Stun' : ''}`;
    }
  }

  // --- Step 2: Fire mode selection (firearms only) ---
  let fireModeResult = null;
  let fireModeRounds = 0;
  if (this.type === 'firearm') {
    const availableModes = this._getAvailableModes();
    if (availableModes.length > 0) {
      // SS-only weapons: skip the dialog — no recoil, no damage mods
      const HEAVY_CATS = new Set(['LMG', 'MMG', 'HMG', 'MinG']);
      const isHeavy   = HEAVY_CATS.has(this.system.category ?? '');
      const isShotgun = (this.system.category ?? '') === 'ShtG';
      if (availableModes.length === 1 && availableModes[0] === 'SS') {
        fireModeResult = { mode: 'SS', rounds: 0, roundsWasted: 0, recoilTN: 0, additionalTNPenalty: 0 };
      } else {
        fireModeResult = await SR3EItem._promptFireMode(availableModes, actor, this, isHeavy, isShotgun);
        if (!fireModeResult) return null;
      }

      // SS warning — single-shot weapons cannot fire twice in a combat phase
      if (fireModeResult.mode === 'SS' && (actor.system.roundsFiredThisPhase ?? 0) >= 1) {
        ui.notifications.warn('SS weapons cannot fire twice in a combat phase.');
      }
      // FA-only ammo (Tracer) warning
      const ammoRules = game.sr3e.SR3E.ammoTypes[ammoType] ?? {};
      if (ammoRules.faOnly && fireModeResult.mode !== 'FA') {
        ui.notifications.warn(`${ammoRules.label} ammo can only be used in Full Auto.`);
      }
      fireModeRounds = fireModeResult.rounds + (fireModeResult.roundsWasted ?? 0);

      // Apply mode damage modifiers to rawDamage
      const parsed = SR3EItem.parseDamageCode(rawDamage, actor);
      if (parsed) {
        const STAGES  = ['L','M','S','D'];
        let   power   = parsed.power;
        let   lvlIdx  = STAGES.indexOf(parsed.level ?? 'M');
        if (lvlIdx < 0) lvlIdx = 1;

        // Short burst (SR3 p.115): a burst one round short because the clip ran low →
        // Power +2, no Damage Level increase, +2 recoil (instead of +3). One round = single shot.
        const loadedNow = this.system.loadedRounds ?? 0;
        const tracking  = this.type === 'firearm' && game.settings.get('The2ndChumming3e', 'trackAmmo');
        if (fireModeResult.mode === 'BF' && tracking && loadedNow === 2) {
          power  += 2;
          fireModeResult.recoilTN = Math.max(0, (fireModeResult.recoilTN ?? 0) - 1);
          fireModeResult.rounds   = 2;
          ui.notifications.info(`${this.name}: only 2 rounds left — short burst (Power +2, no level increase, +2 recoil) (SR3 p.115).`);
        } else if (fireModeResult.mode === 'BF' && tracking && loadedNow === 1) {
          fireModeResult.mode     = 'SS';
          fireModeResult.rounds   = 1;
          fireModeResult.recoilTN = 0;
          ui.notifications.info(`${this.name}: only 1 round left — resolved as a single shot (SR3 p.115).`);
        } else if (fireModeResult.mode === 'BF') {
          power  += 3;
          lvlIdx  = Math.min(3, lvlIdx + 1);
        } else if (fireModeResult.mode === 'FA') {
          const rds      = fireModeResult.rounds;
          const stagesUp = Math.floor(rds / 3);
          // Tracer: the every-third tracer rounds raise the Damage Level but do NOT
          // add to Power (e.g. SMG 5M firing 10 rounds → 12D, not 15D).
          power  += ammoRules.tracer ? (rds - Math.floor(rds / 3)) : rds;
          lvlIdx  = Math.min(3, lvlIdx + stagesUp);
        }

        rawDamage = `${power}${STAGES[lvlIdx]}${parsed.isStun ? ' Stun' : ''}`;
      }
      fireModeRounds = fireModeResult.rounds + (fireModeResult.roundsWasted ?? 0);   // after short-burst adjust
    }
  }

  // Range — auto-measured from tokens when available (firearms, bows/crossbows, thrown).
  // Passed to the roll dialog as an editable dropdown so the GM can override the band.
  let rangeInfo = null;
  if (['firearm', 'projectile', 'thrown'].includes(this.type)) {
    const bands  = this._getRangeBands(actor);
    const aToken = actor.getActiveTokens?.()[0] ?? null;
    const metres = SR3EItem._measureDistance(aToken, targetToken);
    if (bands && metres != null) {
      const band = SR3EItem._rangeBandForDistance(bands, metres);
      rangeInfo = { bandIdx: band.idx, distance: metres, beyond: band.beyond };
      if (band.beyond) ui.notifications.warn(`${targetActor.name} is beyond ${this.name}'s extreme range.`);
    }
  }

  // --- Step 3: Roll options dialog (TN + damage code + range + vehicle modifier + pools) ---
  const recoilTNMod  = fireModeResult?.recoilTN ?? 0;
  const woundPenalty = -(actor.system.woundMod ?? 0);
  let   extraTNMod   = recoilTNMod + (fireModeResult?.additionalTNPenalty ?? 0) + woundPenalty;

  // Attacker's skill dice (or the SR3 Default dialog) first, so the options dialog can offer
  // Combat Pool and Karma dice with the right maximums. Defaulting's TN modifier goes into the
  // dialog's TN.
  const _estTN = 4 + extraTNMod + (rangeInfo ? ((game.sr3e.SR3E.rangeTN ?? [0, 1, 2, 5])[rangeInfo.bandIdx] ?? 0) : 0);
  const sk = await this._resolveAttackSkill(actor, _estTN);
  if (!sk) return null;
  extraTNMod += sk.defTnMod;
  const tnBreakdownParts = [];
  if (sk.defTnMod)                           tnBreakdownParts.push(`Defaulting +${sk.defTnMod}`);
  if (recoilTNMod)                           tnBreakdownParts.push(`Recoil +${recoilTNMod}`);
  if (fireModeResult?.additionalTNPenalty)   tnBreakdownParts.push(`Multi-target +${fireModeResult.additionalTNPenalty}`);
  if (woundPenalty > 0)                      tnBreakdownParts.push(`Wound +${woundPenalty}`);
  // Tracer TN bonus is conditional (beyond Short range, non-smartgun) so it is shown
  // as a note for the GM to apply manually rather than baked into the TN.
  const tracerRules = game.sr3e.SR3E.ammoTypes[ammoType] ?? {};
  if (tracerRules.tracer && fireModeResult?.mode === 'FA') {
    const tracerTN = Math.floor(fireModeResult.rounds / 3);
    if (tracerTN > 0) tnBreakdownParts.push(`Tracer −${tracerTN} (beyond Short, non-smartgun — apply manually)`);
  }
  // Called shots are forbidden in Full Auto (SR3 p.114); allowed for every other mode and
  // for melee/thrown/projectile single-target attacks.
  const calledShotAllowed = !(this.type === 'firearm' && fireModeResult?.mode === 'FA');
  const weaponOpts = await SR3EItem._promptWeaponRollOptions(targetActor, rawDamage, actor, extraTNMod,
    tnBreakdownParts.length ? tnBreakdownParts.join(' | ') : null, rangeInfo, calledShotAllowed, sk);
  if (!weaponOpts) return null;

  // Anti-Vehicle ammo bypasses the vehicle Power/2 reduction (same effect as the AV-munition checkbox)
  if (ammoType === 'antiVehicle') weaponOpts.avMunition = true;

  const tn = weaponOpts.tn;   // includes any defaulting modifier

  // Resolve final damage (vehicle modifier unless AV munition)
  let effectiveRawDamage = weaponOpts.damageCode;
  let damageBase = SR3EItem.parseDamageCode(effectiveRawDamage, actor);
  if (!damageBase) {
    ui.notifications.warn(`${this.name} has no damage code set. Edit the item to add one (e.g. 9M, (STR+2)M, 6S Stun).`);
  }
  if (targetActor.type === 'vehicle' && !weaponOpts.avMunition && damageBase) {
    // SR3 p.149: Power halved (round down) and Damage Level −1. Light weapons can't
    // affect a vehicle without special ammunition.
    if (damageBase.level === 'L') {
      SR3EItem.ruleWarn(`${this.name} does Light damage and can't affect a vehicle without special ammunition (SR3 p.149). The roll continues; the GM decides the outcome.`);
    }
    const levelDown = { D: 'S', S: 'M', M: 'L', L: 'L' };
    const newPower  = Math.floor(damageBase.power / 2);
    const newLevel  = levelDown[damageBase.level] ?? damageBase.level;
    damageBase = { ...damageBase, power: newPower, level: newLevel };
    effectiveRawDamage = `${newPower}${newLevel}${damageBase.isStun ? ' Stun' : ''}`;
  }

  // Dodge is no longer declared up front: SR3 p.109 — the target decides whether to
  // dodge (and with how many Combat Pool dice) AFTER seeing the attacker's successes.
  // See SR3EActor.handleDefendClick (the "Dodge / Resist" button on the attack card).

  // --- Step 4: Attacker pool = skill dice (resolved above) + the Combat Pool dice from the dialog ---
  let labelBase = `${this.name}`;
  if (damageBase) labelBase += ` [${effectiveRawDamage}]`;
  labelBase += ` vs ${targetActor.name}`;
  let pool  = sk.pool;
  let label = labelBase + sk.labelSuffix;
  if (weaponOpts.combatDice > 0) {
    const spent = await actor.spendCombatPool(weaponOpts.combatDice);
    pool  += spent;
    label += ` + ${spent} Combat Pool`;
  }
  options.karmaDice = weaponOpts.karmaDice;   // spent in rollPool (SR3 p.246)
  options.karmaCap  = sk.pool;

  // Note the called shot on the card label (the +4 TN is already baked into tn; a
  // stage-up has already been applied to effectiveRawDamage).
  if (weaponOpts.calledShot === 'stage') {
    label += ' — 🎯 Called Shot (damage staged up)';
  } else if (weaponOpts.calledShot === 'subtarget') {
    label += ` — 🎯 Called Shot${weaponOpts.calledShotTarget ? `: ${weaponOpts.calledShotTarget}` : ''}`;
  }

  pool  = Math.max(1, pool);

  // Store full context — including committed dodge dice
  options.weaponItemId       = this.id;
  options.actorId            = actor.id;
  options.targetActorId      = targetActor.id;
  options.rawDamage          = effectiveRawDamage;
  options.damageBase         = damageBase;
  options.isWeaponRoll       = true;
  options.isMelee            = ['melee'].includes(this.type);
  options.committedDodgeDice = 0;
  options.skipWoundMod       = true;
  options.ammoType           = ammoType;   // carried to the soak card for APDS/Flechette/Gel/AV
  // Rounds in a BF/FA burst — each full 3 add +1 to the target's Dodge TN (SR3 p.113).
  options.fireRounds         = ['BF', 'FA'].includes(fireModeResult?.mode) ? (fireModeResult?.rounds ?? 0) : 0;

  // Commit recoil — update rounds fired counter before the roll
  if (fireModeRounds > 0) {
    const currentRounds = actor.system.roundsFiredThisPhase ?? 0;
    await actor.update({ 'system.roundsFiredThisPhase': currentRounds + fireModeRounds });
  }

  // Decrement the weapon's loaded magazine when tracking is enabled. Bullets fired =
  // max(1, mode rounds) plus walking-fire waste. Warns (never blocks) when the mag runs dry.
  if (this.type === 'firearm' && game.settings.get('The2ndChumming3e', 'trackAmmo')) {
    const bulletsFired = Math.max(1, fireModeResult?.rounds ?? 1) + (fireModeResult?.roundsWasted ?? 0);
    const loaded       = this.system.loadedRounds ?? 0;
    if (loaded <= 0) {
      ui.notifications.warn(`${this.name} has no rounds loaded — firing anyway. Reload from the weapons tab.`);
    } else {
      const newLoaded = Math.max(0, loaded - bulletsFired);
      await this.update({ 'system.loadedRounds': newLoaded });
      if (newLoaded === 0)          ui.notifications.warn(`${this.name} is now empty — reload.`);
      else if (loaded < bulletsFired) ui.notifications.warn(`${this.name} ran dry mid-burst (${loaded} were loaded).`);
    }
  }

  // Bows/crossbows spend their single nocked arrow/bolt; must re-nock before firing again.
  if (this._usesNockedAmmo() && game.settings.get('The2ndChumming3e', 'trackAmmo')) {
    const loaded = this.system.loadedRounds ?? 0;
    if (loaded > 0) {
      await this.update({ 'system.loadedRounds': loaded - 1 });
      const noun = this._weaponLoadMechanism() === 'bolt' ? 'bolt' : 'arrow';
      ui.notifications.info(`${this.name} loosed — no ${noun} nocked. Reload to nock another.`);
    }
  }

  await this._consumeThrown();
  return actor.rollPool(pool, tn, label, options);
}

  /**
   * Vehicle / drone weapon attack flow.
   *
   * Pool:
   *   VCR / RCR mode (driverActorId set): pilot actor's Gunnery skill + wound mod
   *   Autonomous (no driverActorId):      vehicle's Pilot rating
   *
   * TN: target Sig + range modifier (editable)
   * Fire Control: bonus dice added to pool (vehicle mod)
   */
  async rollVehicleWeapon(options = {}) {
    const actor = this.actor;
    if (!actor) { ui.notifications.warn('No actor for this weapon.'); return null; }

    const rawDamage = this.system.damage || '';

    // Step 1: Target
    const targetActor = await SR3EItem._promptTarget(actor);
    if (!targetActor) return null;

    // Step 2: Resolve attacker pool
    const driverActId = actor.system.driverActorId?.trim() ?? '';
    const controlMode = actor.system.controlMode ?? '';
    const vcrMode     = controlMode === 'vcr';
    let   pilotActor  = driverActId ? game.actors.get(driverActId) : null;
    let   pool          = 0;
    let   poolLabel     = '';
    let   pilotWoundMod = 0;
    let   gunneryDefaulting   = false;
    let   gunneryDefTnMod     = 0;
    let   gunneryDefAllowPool = false;
    let   gunneryPoolCap      = null;   // null = skill rating (set below)

    let vcrLevel = 0;
    if (pilotActor) {
      const modeLabel  = vcrMode ? 'VCR' : 'RCD';
      const gunnery    = pilotActor.items.find(i => isActiveSkillItem(i) && /gunnery/i.test(i.name));
      if (gunnery) {
        const base = gunnery.system.skillRating ?? gunnery.system.rating ?? 0;
        const sp   = SR3EItem.matchSpec(gunnery, this.name) ?? SR3EItem.matchSpec(gunnery, this.system.weaponType ?? '');
        pool      = base + (sp?.level ?? 0);
        poolLabel = sp
          ? `${pilotActor.name} (${modeLabel}): Gunnery ${base} (${pool}) — ${sp.name}`
          : `${pilotActor.name} (${modeLabel}): Gunnery ${base}`;
      } else {
        // SR3 Default Table — let the user choose specialization / skill / attribute for the pilot.
        const def = await SR3EItem.promptDefaultChoice(pilotActor, {
          linkedAttr: 'intelligence',
          message:    `${pilotActor.name} has no <strong>Gunnery</strong> skill — choose how to default:`,
          skillName:  'Gunnery',
        });
        if (!def) return null;   // cancelled
        pool                = def.pool;
        poolLabel           = `${pilotActor.name} (${modeLabel}): ${def.label}`;
        gunneryDefaulting   = true;
        gunneryDefTnMod     = def.tnMod;
        gunneryDefAllowPool = def.allowPool;
        gunneryPoolCap      = def.poolCap ?? 0;
      }
      const stunVal = pilotActor.system.wounds?.stun?.value     ?? 0;
      const physVal = pilotActor.system.wounds?.physical?.value ?? 0;
      // Pilot wounds are a TN modifier (like any test), not a dice penalty (SR3 p.126).
      pilotWoundMod = game.sr3e.SR3EActor._trackMod(stunVal) + game.sr3e.SR3EActor._trackMod(physVal);
      if (gunneryPoolCap == null) gunneryPoolCap = pool;   // Combat Pool cap = skill dice (SR3 p.43)

      if (vcrMode) {
        const activeVCRId = pilotActor.system.activeVCRItemId ?? '';
        const vcrItem = activeVCRId
          ? pilotActor.items.get(activeVCRId)
          : pilotActor.items.find(isVCRItem);
        if (vcrItem) vcrLevel = vcrItemRating(vcrItem);
      }
    } else {
      const pilotRating = actor.system.attributes?.pilot?.base ?? 0;
      pool      = pilotRating;
      poolLabel = `Autonomous: Pilot ${pilotRating}`;
    }

    // Gunnery uses the gunner's COMBAT Pool (SR3 p.152) — Control Pool is for control tests
    // only (SR3 p.44). Autonomous drones (Pilot Rating) have no pool. No pool dice when
    // defaulting to an attribute.
    let combatPoolMax = 0;
    if (pilotActor && (!gunneryDefaulting || gunneryDefAllowPool)) {
      combatPoolMax = pilotActor.system.derived?.availableCombatPool ?? 0;
    }

    // Step 3: Roll options dialog
    const baseSig  = targetActor.type === 'vehicle'
      ? (targetActor.system.attributes?.sig?.base ?? 4)
      : 4;
    const weaponOpts = await SR3EItem._promptVehicleWeaponRollOptions(
      this, targetActor, pool, poolLabel, baseSig, rawDamage,
      { woundTN: pilotWoundMod, combatPoolMax, poolCap: gunneryPoolCap ?? 0 }
    );
    if (!weaponOpts) return null;

    let combatDice = weaponOpts.combatPool;
    if (combatDice > 0 && pilotActor) {
      if (gunneryPoolCap != null && combatDice > gunneryPoolCap) {
        SR3EItem.ruleWarn(`${pilotActor.name} adds ${combatDice} Combat Pool dice; the rules maximum is ${gunneryPoolCap} (SR3 p.43/85).`);
      }
      combatDice = await pilotActor.spendCombatPool(combatDice);
    }
    const finalPool = Math.max(1, pool + weaponOpts.sensorDice + combatDice);
    const tn        = weaponOpts.tn + gunneryDefTnMod;   // bake defaulting TN modifier
    const cpNote    = (weaponOpts.sensorDice ? ` + Sensor ${weaponOpts.sensorDice}` : '') + (combatDice > 0 ? ` + CP${combatDice}` : '');
    const label     = `🚗 ${this.name} [${weaponOpts.damageCode}] vs ${targetActor.name} — ${poolLabel}${cpNote} (${weaponOpts.modeLabel})`;

    // Step 4: Vehicle damage modifier (unless AV munition)
    let effectiveRawDamage = weaponOpts.damageCode;
    let damageBase = SR3EItem.parseDamageCode(effectiveRawDamage, actor);
    if (!damageBase) {
      ui.notifications.warn(`${this.name} has no damage code set.`);
    }
    if (targetActor.type === 'vehicle' && !weaponOpts.avMunition && damageBase) {
      if (damageBase.level === 'L') {
        SR3EItem.ruleWarn(`${this.name} does Light damage and can't affect a vehicle without special ammunition (SR3 p.149).`);
      }
      const levelDown = { D: 'S', S: 'M', M: 'L', L: 'L' };
      const newPower  = Math.floor(damageBase.power / 2);   // round down (SR3 p.149)
      const newLevel  = levelDown[damageBase.level] ?? damageBase.level;
      damageBase = { ...damageBase, power: newPower, level: newLevel };
      effectiveRawDamage = `${newPower}${newLevel}${damageBase.isStun ? ' Stun' : ''}`;
    }

    options.weaponItemId       = this.id;
    options.actorId            = actor.id;
    options.targetActorId      = targetActor.id;
    options.rawDamage          = effectiveRawDamage;
    options.damageBase         = damageBase;
    options.isWeaponRoll       = true;
    options.isMelee            = false;
    options.committedDodgeDice = 0;

    return actor.rollPool(finalPool, tn, label, options);
  }

  /**
   * Roll options dialog for vehicle weapon attacks.
   */
  static async _promptVehicleWeaponRollOptions(weapon, targetActor, pool, poolLabel, baseSig, rawDamage, opts = {}) {
    const { woundTN = 0, combatPoolMax = 0, poolCap = 0 } = opts;
    const isVehicleTarget = targetActor.type === 'vehicle';
    const sensorRating    = weapon.actor?.system.attributes?.sensor?.base ?? 0;
    const sensorDice      = Math.floor(sensorRating / 2);
    const rangeTN         = game.sr3e.SR3E.rangeTN ?? [0, 1, 2, 5];

    // Signal-degradation modifiers on the firing vehicle's network: manual gunnery suffers the
    // Simsense penalty, indirect fire the System penalty (R3 p.145).
    const SR3EActor = game.sr3e.SR3EActor;
    const simMod = SR3EActor._signalTierMod(weapon.actor?.system?.signalMonitor?.simsense ?? 0);
    const sysMod = SR3EActor._signalTierMod(weapon.actor?.system?.signalMonitor?.system ?? 0);
    const shotOpts = [
      ['direct',   0,      'Direct fire (no network mod)'],
      ['manual',   simMod, `Manual gunnery (Simsense +${simMod})`],
      ['indirect', sysMod, `Indirect fire (System +${sysMod})`],
    ];

    // Two SR3 gunnery modes (SR3 pp.151–152):
    //   Sensor-enhanced: TN = target Signature (+ table mods); dice + ⌊Sensor ÷ 2⌋; needs a lock.
    //   Manual:          normal ranged combat — TN 4 + range band (+ Manual Gunnery table mods).
    const computeTN = el => {
      const mode = el.querySelector('#vw-mode')?.value ?? 'sensor';
      const base = mode === 'sensor'
        ? (parseInt(el.querySelector('#vw-sig')?.value) || baseSig)
        : 4 + (parseInt(el.querySelector('#vw-range')?.value) || 0);
      const shot = parseInt(el.querySelector('#vw-shottype')?.selectedOptions?.[0]?.dataset.mod) || 0;
      const mods = parseInt(el.querySelector('#vw-mods')?.value) || 0;
      return Math.max(2, base + shot + mods + woundTN);
    };

    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      const el = html?.querySelector ? html : html?.[0];
      if (!el?.querySelector?.('#vw-mode')) return;
      Hooks.off('renderDialogV2', hookId);
      const out = el.querySelector('#vw-tn-out');
      const dOut = el.querySelector('#vw-dice-out');
      const refresh = () => {
        const sensor = el.querySelector('#vw-mode').value === 'sensor';
        el.querySelector('#vw-row-sig').style.display   = sensor ? '' : 'none';
        el.querySelector('#vw-row-range').style.display = sensor ? 'none' : '';
        if (out)  out.textContent  = computeTN(el);
        if (dOut) dOut.textContent = pool + (sensor ? sensorDice : 0);
      };
      el.querySelectorAll('select, input').forEach(n => { n.addEventListener('change', refresh); n.addEventListener('input', refresh); });
      refresh();
    });

    let result = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${weapon.name} — Attack Options` },
      content: `
        <style>
          .vw-info { background:var(--sr-surface);border:1px solid var(--sr-border);border-radius:var(--r);padding:8px;font-size:12px;margin-bottom:10px; }
          .vw-info-row { display:flex;justify-content:space-between;margin:2px 0;color:var(--sr-muted); }
          .vw-info-row span:last-child { color:var(--sr-text);font-weight:bold; }
          .vw-grid { display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;font-size:12px; }
          .vw-full { grid-column:1/-1; }
          label.vw-field { display:flex;flex-direction:column;gap:3px;color:var(--sr-muted); }
          label.vw-field select, label.vw-field input {
            background:var(--sr-surface);color:var(--sr-text);border:1px solid var(--sr-accent);
            border-radius:var(--r);padding:2px 5px;width:100%;box-sizing:border-box;
          }
        </style>
        <div class="vw-info">
          <div class="vw-info-row"><span>Pool</span><span>${poolLabel}</span></div>
          <div class="vw-info-row"><span>Sensor</span><span>${sensorRating} (+${sensorDice} dice when sensor-enhanced)</span></div>
          <div class="vw-info-row"><span>Target</span><span>${targetActor.name}${isVehicleTarget ? ` (Sig ${baseSig})` : ''}</span></div>
          ${woundTN ? `<div class="vw-info-row"><span style="color:var(--sr-amber)">Gunner wounds</span><span style="color:var(--sr-amber)">+${woundTN} TN</span></div>` : ''}
        </div>
        <div class="vw-grid">
          <label class="vw-field vw-full">Gunnery mode
            <select id="vw-mode">
              <option value="sensor">Sensor-enhanced: TN = Signature, +½ Sensor dice, needs a sensor lock (SR3 p.152)</option>
              <option value="manual">Manual: normal ranged combat range TNs (SR3 p.151)</option>
            </select>
          </label>
          <label class="vw-field" id="vw-row-sig">Target Signature
            <input type="number" id="vw-sig" value="${baseSig}" min="2" max="30"/>
          </label>
          <label class="vw-field" id="vw-row-range" style="display:none">Range
            <select id="vw-range">
              <option value="${rangeTN[0]}">Short (TN 4)</option>
              <option value="${rangeTN[1]}">Medium (TN 5)</option>
              <option value="${rangeTN[2]}">Long (TN 6)</option>
              <option value="${rangeTN[3]}">Extreme (TN 9)</option>
            </select>
          </label>
          <label class="vw-field">Other TN modifiers (gunnery tables)
            <input type="number" id="vw-mods" value="0"/>
          </label>
          ${(simMod || sysMod) ? `
          <label class="vw-field vw-full" title="Network degradation modifies gunnery through the drone">Shot type (signal degradation)
            <select id="vw-shottype">
              ${shotOpts.map(([k, m, lbl]) => `<option value="${k}" data-mod="${m}">${lbl}</option>`).join('')}
            </select>
          </label>` : ''}
          <label class="vw-field">Combat Pool dice (available ${combatPoolMax}, max ${poolCap}, SR3 p.43)
            <input type="number" id="vw-cp" value="0" min="0" max="${combatPoolMax}" ${combatPoolMax > 0 ? '' : 'disabled style="opacity:0.4"'}/>
          </label>
          <label class="vw-field">Damage Code
            <input type="text" id="vw-damage" value="${rawDamage}"/>
          </label>
          ${isVehicleTarget ? `
            <div class="vw-full" style="padding:6px 8px;background:var(--sr-surface);border:1px solid var(--sr-accent);border-radius:var(--r);font-size:11px">
              <div style="color:var(--sr-accent);margin-bottom:4px">⚠ Vehicle target: Power halved (round down) and Damage Level −1. Light weapons have no effect (SR3 p.149).</div>
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
                <input type="checkbox" id="vw-av"/>
                AV munition <span style="color:var(--sr-muted)">(no halving or level drop; armour is halved instead)</span>
              </label>
            </div>
          ` : ''}
          <div class="vw-full" style="font-size:12px;color:var(--sr-muted)">Final TN <strong id="vw-tn-out" style="color:var(--sr-text)">?</strong> · Dice <strong id="vw-dice-out" style="color:var(--sr-text)">?</strong> + Combat Pool</div>
        </div>
      `,
      buttons: [
        {
          label: 'Roll',
          action: 'roll',
          default: true,
          callback: (_e, _b, dialog) => {
            const el     = dialog.element;
            const sensor = (el.querySelector('#vw-mode')?.value ?? 'sensor') === 'sensor';
            result = {
              tn:          computeTN(el),
              sensorDice:  sensor ? sensorDice : 0,
              modeLabel:   sensor ? 'sensor-enhanced' : 'manual',
              combatPool:  Math.max(0, parseInt(el.querySelector('#vw-cp')?.value) || 0),
              damageCode:  el.querySelector('#vw-damage')?.value.trim() || rawDamage,
              avMunition:  el.querySelector('#vw-av')?.checked ?? false,
            };
          }
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (hookId) Hooks.off('renderDialogV2', hookId);
    return result;
  }

  /**
   * True for weapons consumed on use (thrown weapons / grenades). Bows are reusable.
   */
  _isConsumable() {
    if (this.type === 'thrown') return true;
    if (this.type === 'projectile') {
      return game.sr3e.SR3E.thrownCategories.includes(this.system.category ?? '');
    }
    return false;
  }

  /**
   * True for bows/crossbows that nock a single arrow/bolt from the ammo stockpile
   * (capacity 1, deplete like firearm magazines). Slings are excluded by config.
   */
  _usesNockedAmmo() {
    return this.type === 'projectile'
      && !!game.sr3e.SR3E.nockedAmmoByCategory?.[this.system.category ?? ''];
  }

  /**
   * The loading mechanism this weapon feeds from — firearms parse it from their ammo-capacity
   * string ("15(c)" → 'c'); nocked bows/crossbows map their category → 'arrow' / 'bolt'.
   */
  _weaponLoadMechanism() {
    if (this.type === 'firearm') return SR3EItem._parseLoadMechanism(this.system.ammunition ?? '');
    if (this.type === 'projectile') return game.sr3e.SR3E.nockedAmmoByCategory?.[this.system.category ?? ''] ?? '';
    return '';
  }

  /**
   * Magazine size — firearms parse it from the ammo-capacity string; nocked bows/crossbows
   * hold exactly one round.
   */
  _weaponMagazineSize() {
    if (this.type === 'firearm') return SR3EItem._parseMagazineSize(this.system.ammunition ?? '');
    if (this._usesNockedAmmo()) return 1;
    return 0;
  }

  /**
   * Decrement a thrown weapon's quantity by one when ammo tracking is on.
   */
  async _consumeThrown() {
    if (!this._isConsumable()) return;
    if (!game.settings.get('The2ndChumming3e', 'trackAmmo')) return;
    const qty = this.system.quantity ?? 0;
    if (qty <= 0) return; // guarded earlier, but be safe
    const newQty = qty - 1;
    await this.update({ 'system.quantity': newQty });
    if (newQty === 0) ui.notifications.warn(`That was your last ${this.name}.`);
  }

  /**
   * Parse a weapon's loading mechanism from its ammo-capacity string.
   * e.g. "15(c)" → 'c', "5 (cy)" → 'cy', "40(sb)" → 'sb', "(Internal)" → 'internal'.
   * Matches the longest code first so "cy"/"sb" win over "c"/"s". Returns '' if none found.
   */
  static _parseLoadMechanism(ammoCapacityStr) {
    const m = String(ammoCapacityStr ?? '').match(/\(([^)]+)\)/);
    if (!m) return '';
    const code = m[1].trim().toLowerCase();
    const keys = Object.keys(game.sr3e.SR3E.ammoLoadMechanisms);
    // exact match first, then longest-prefix
    if (keys.includes(code)) return code;
    const sorted = keys.slice().sort((a, b) => b.length - a.length);
    return sorted.find(k => code.startsWith(k)) ?? '';
  }

  /**
   * Parse a weapon's magazine size (the number) from its ammo-capacity string.
   * e.g. "15(c)" → 15, "5 (cy)" → 5, "(Internal)" → 0. Returns 0 if no number.
   */
  static _parseMagazineSize(ammoCapacityStr) {
    const m = String(ammoCapacityStr ?? '').match(/(\d+)/);
    return m ? parseInt(m[1]) : 0;
  }

  /**
   * This weapon's range bands [shortMax, mediumMax, longMax, extremeMax] in metres.
   * Priority: weapon rangeOverride ("5/15/30/50") → fixed category table (firearms,
   * SR3E.weaponRanges) → Strength-scaled table (bows/thrown, SR3E.weaponRangeMultipliers
   * × the attacker's Strength). Returns null if none apply.
   */
  _getRangeBands(actor = this.actor) {
    const override = (this.system.rangeOverride ?? '').trim();
    if (override) {
      const parts = override.split(/[\/,\s]+/).map(Number).filter(n => !isNaN(n));
      if (parts.length === 4) return parts;
    }
    const cat = this.system.category ?? '';
    const fixed = game.sr3e.SR3E.weaponRanges?.[cat];
    if (fixed) return fixed;
    const mult = game.sr3e.SR3E.weaponRangeMultipliers?.[cat];
    if (mult) {
      const str = Math.max(1, actor?.system?.attributes?.strength?.value
                            ?? actor?.system?.attributes?.strength?.base ?? 1);
      return mult.map(m => m * str);
    }
    return null;
  }

  /**
   * Classify a distance (metres) into a range band. Returns
   * { idx, label, tnMod, beyond } — beyond=true means past Extreme (out of range).
   */
  static _rangeBandForDistance(bands, metres) {
    const labels = ['Short', 'Medium', 'Long', 'Extreme'];
    const tn     = game.sr3e.SR3E.rangeTN ?? [0, 1, 2, 3];
    for (let i = 0; i < 4; i++) {
      if (metres <= bands[i]) return { idx: i, label: labels[i], tnMod: tn[i] ?? 0, beyond: false };
    }
    return { idx: 3, label: 'Beyond Extreme', tnMod: tn[3] ?? 3, beyond: true };
  }

  /**
   * Grid distance (scene units, assumed metres) between two tokens, or null if it
   * can't be measured (missing token, different scenes, no canvas).
   */
  static _measureDistance(aToken, tToken) {
    if (!aToken || !tToken || !canvas?.ready) return null;
    const aScene = aToken.scene?.id ?? aToken.document?.parent?.id;
    const tScene = tToken.scene?.id ?? tToken.document?.parent?.id;
    if (aScene && tScene && aScene !== tScene) return null;
    const a = aToken.center ?? aToken.object?.center;
    const t = tToken.center ?? tToken.object?.center;
    if (!a || !t) return null;
    try {
      const path = canvas.grid.measurePath([a, t]);
      return path?.distance ?? null;
    } catch {
      return null;
    }
  }

  /**
   * True when two tokens occupy the same or an adjacent square (the 8 surrounding squares) —
   * "adjacent squares only" for melee, independent of the scene's diagonal rule. Returns true
   * when adjacency can't be determined (no canvas/tokens) so callers never warn spuriously.
   */
  static _tokensAdjacent(aToken, tToken) {
    if (!aToken || !tToken || !canvas?.ready) return true;
    const a = aToken.center ?? aToken.object?.center;
    const t = tToken.center ?? tToken.object?.center;
    if (!a || !t) return true;
    try {
      const ao = canvas.grid.getOffset(a);
      const to = canvas.grid.getOffset(t);
      return Math.abs(ao.i - to.i) <= 1 && Math.abs(ao.j - to.j) <= 1;
    } catch {
      const dM = SR3EItem._measureDistance(aToken, tToken);
      const gridM = canvas.dimensions?.distance ?? 1;
      return dM == null || dM <= gridM * 1.5;
    }
  }

  /**
   * Resolve the attack target. Prefers a single canvas target (the "T" tool) so its
   * token can be measured; returns { actor, token } or null to fall back to the dialog.
   */
  static _acquireCanvasTarget() {
    const targets = Array.from(game.user?.targets ?? []);
    if (targets.length === 1 && targets[0]?.actor) {
      return { actor: targets[0].actor, token: targets[0] };
    }
    return null;
  }

  /**
   * Reload this firearm from the actor's ammo stockpile.
   * Magazine size comes from the gun's ammo-capacity string; compatible stock is
   * filtered by loading mechanism. Full-swap: any rounds left in the old mag are
   * discarded. When ammo tracking is off, only the loaded type is set (no stock math).
   */
  async reload() {
    if (this.type !== 'firearm' && !this._usesNockedAmmo()) return;
    const actor = this.actor;
    if (!actor) return;
    const SR3E    = game.sr3e.SR3E;
    const trackOn = game.settings.get('The2ndChumming3e', 'trackAmmo');
    const gunMech = this._weaponLoadMechanism();
    const magSize = this._weaponMagazineSize();

    if (trackOn && magSize <= 0) {
      ui.notifications.warn(`${this.name} has no magazine size — set its ammo capacity (e.g. 15(c)) on the item.`);
      return;
    }

    let stock = actor.items.filter(i =>
      i.type === 'ammunition' && (!gunMech || (i.system.loadMechanism ?? 'c') === gunMech));
    if (trackOn) stock = stock.filter(i => (i.system.rounds ?? 0) > 0);
    if (stock.length === 0) {
      ui.notifications.warn(`No compatible ammo in stock for ${this.name}.`);
      return;
    }

    const chosenId = await SR3EItem._promptReloadChoice(stock, this, magSize, trackOn);
    if (!chosenId) return;
    const ammo = actor.items.get(chosenId);
    if (!ammo) return;
    const type      = ammo.system.ammoType ?? 'regular';
    const typeLabel = SR3E.ammoTypes[type]?.label ?? 'Regular';

    if (trackOn) {
      const avail  = ammo.system.rounds ?? 0;
      const loaded = Math.min(magSize, avail);
      await ammo.update({ 'system.rounds': Math.max(0, avail - loaded) });
      await this.update({ 'system.loadedAmmoType': type, 'system.loadedRounds': loaded });
      ui.notifications.info(`${this.name} loaded: ${loaded} × ${typeLabel}${loaded < magSize ? ` (stock ran short of ${magSize})` : ''}.`);
    } else {
      await this.update({ 'system.loadedAmmoType': type, 'system.loadedRounds': magSize });
      ui.notifications.info(`${this.name} loaded with ${typeLabel}.`);
    }
  }

  /**
   * Reload dialog — pick which compatible stockpile to load. Returns ammo item id or null.
   */
  static async _promptReloadChoice(stock, weapon, magSize, trackOn) {
    const SR3E      = game.sr3e.SR3E;
    const mech      = weapon._weaponLoadMechanism();
    const mechLabel = mech ? (SR3E.ammoLoadMechanisms[mech] ?? mech) : '';
    const opts = stock.map((a, i) => {
      const typeLabel = SR3E.ammoTypes[a.system.ammoType ?? 'regular']?.label ?? 'Regular';
      const stockTxt  = trackOn ? ` — ${a.system.rounds ?? 0} in stock` : '';
      return `<option value="${a.id}" ${i === 0 ? 'selected' : ''}>${a.name} (${typeLabel})${stockTxt}</option>`;
    }).join('');

    let result = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${weapon.name} — Reload` },
      content: `
        <div style="padding:8px 0">
          <p style="margin:0 0 8px;font-size:12px;color:var(--sr-muted)">
            Choose ammo to load${mechLabel ? ` (only <strong>${mechLabel}</strong>-fed ammo shown)` : ''}.${trackOn ? ` Loads up to <strong>${magSize}</strong> rounds; any in the current magazine are discarded.` : ''}
          </p>
          <select id="reload-select" style="width:100%">${opts}</select>
        </div>`,
      buttons: [
        {
          label: 'Reload',
          action: 'reload',
          default: true,
          callback: (_e, _b, dialog) => {
            result = dialog.element.querySelector('#reload-select')?.value ?? null;
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    return result;
  }

  /**
   * Nominate a circular blast point on the canvas. Draws a plain PIXI circle that follows
   * the cursor — no MeasuredTemplate document OR placeable (both are deprecated in Foundry
   * v14, merged into Region) — so nothing here emits a compatibility warning. Left-click
   * detonates, right-click / Esc cancels. Returns { center, radius } (scene coords) or null.
   */
  static async _placeBlastTemplate(actor, radius) {
    if (!canvas?.ready) return null;
    const aToken = actor.getActiveTokens?.()[0] ?? null;
    const origin = aToken
      ? { x: aToken.center.x, y: aToken.center.y }
      : { x: canvas.dimensions.width / 2, y: canvas.dimensions.height / 2 };

    const pxPerM   = canvas.dimensions.size / canvas.dimensions.distance;
    const radiusPx = Math.max(1, radius * pxPerM);

    // The layer holding our graphics shares the scene coordinate system, so positions read
    // back directly as scene coords (what aoeCenter / token.center expect).
    const layer = canvas.interface ?? canvas.primary ?? canvas.stage;
    const g     = new PIXI.Graphics();
    layer.addChild(g);

    const draw = (x, y) => {
      g.clear();
      g.beginFill(0xcc3300, 0.20);
      g.lineStyle(2, 0xcc3300, 0.9);
      g.drawCircle(x, y, radiusPx);
      g.endFill();
    };
    const snap = (x, y) => {
      try {
        const p = canvas.grid.getSnappedPoint({ x, y }, { mode: CONST.GRID_SNAPPING_MODES.CENTER });
        return { x: p.x, y: p.y };
      } catch { return { x, y }; }
    };

    let cx = origin.x, cy = origin.y;
    draw(cx, cy);

    ui.notifications.info(`Aim the ${radius}m blast — left-click to detonate, right-click or Esc to cancel.`);

    return await new Promise(resolve => {
      const cleanup = () => {
        canvas.stage.off('pointermove', onMove);
        canvas.stage.off('pointerdown', onDown);
        window.removeEventListener('keydown', onKey, true);
        canvas.app?.view?.removeEventListener?.('contextmenu', onContext, true);
        try { g.destroy(); } catch { /* ignore */ }
      };
      const onMove = (event) => {
        try {
          const local = layer.toLocal(event.global);
          const s = snap(local.x, local.y);
          cx = s.x; cy = s.y;
          draw(cx, cy);
        } catch { /* ignore */ }
      };
      const onDown = (event) => {
        const btn = event.button ?? event.data?.button ?? 0;
        if (btn !== 0) return;          // let right-click reach the contextmenu handler
        cleanup();
        resolve({ center: { x: cx, y: cy }, radius });
      };
      const onContext = (event) => { event.preventDefault(); cleanup(); resolve(null); };
      const onKey = (event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cleanup(); resolve(null); } };

      canvas.stage.on('pointermove', onMove);
      canvas.stage.on('pointerdown', onDown);
      window.addEventListener('keydown', onKey, true);
      canvas.app?.view?.addEventListener?.('contextmenu', onContext, true);
    });
  }

  /**
   * Roll options for a thrown / launched AoE weapon: TN (auto range mod by grenade type),
   * damage code, grenade type, and a Confined Space (Chunky Salsa) tickbox. Targets and
   * scatter are resolved AFTER the throw roll. opts.throwDistance = thrower→nominated metres.
   * Returns { tn, damageCode, grenadeType, useSalsaGUI, blastFalloff, combatDice, karmaDice } or null.
   */
  static async _promptWeaponRollOptionsAoE(rawDamage, actor, opts = {}) {
    const SR3E       = game.sr3e.SR3E;
    const sk         = opts.skill ?? {};
    const defMod     = sk.defTnMod ?? 0;         // defaulting TN modifier, folded into the TN
    const poolInfo   = { allowPool: sk.allowPool, poolCap: sk.poolCap, capWhy: sk.capWhy, karmaCap: sk.pool };
    const throwDist  = opts.throwDistance ?? null;
    const str        = Math.max(1, actor?.system?.attributes?.strength?.value
                              ?? actor?.system?.attributes?.strength?.base ?? 1);
    const rangeTNarr = SR3E.grenadeRangeTN ?? [0, 1, 4, 5];   // TN 4/5/8/9 (SR3 p.119)
    const gTypes     = SR3E.grenadeTypes ?? {};

    // Range band for a grenade type at the throw distance → { label, tnMod, beyond } or null.
    function bandFor(type) {
      if (throwDist == null) return null;
      const cfg = gTypes[type]; if (!cfg) return null;
      const bands = cfg.rangeFixed ?? (cfg.rangeMult ? cfg.rangeMult.map(m => m * str) : null);
      if (!bands) return null;
      const labels = ['Short', 'Medium', 'Long', 'Extreme'];
      for (let i = 0; i < 4; i++) if (throwDist <= bands[i]) return { label: labels[i], tnMod: rangeTNarr[i] ?? 0, beyond: false };
      return { label: 'Beyond Extreme', tnMod: rangeTNarr[3] ?? 5, beyond: true };
    }

    const typeOpts  = Object.entries(gTypes).map(([k, v], i) =>
      `<option value="${k}" ${i === 0 ? 'selected' : ''}>${v.label}</option>`).join('');
    const initType  = Object.keys(gTypes)[0] ?? 'standard';
    const defaultTN = 4 + defMod + (bandFor(initType)?.tnMod ?? 0);

    const AOE_TITLE = 'AoE Weapon Roll Options';
    let aoeHookId;
    aoeHookId = Hooks.on('renderDialogV2', (app, html) => {
      if (app.options?.window?.title !== AOE_TITLE) return;
      Hooks.off('renderDialogV2', aoeHookId);
      const el = html?.querySelector ? html : (html?.[0] ?? null);
      if (!el) return;
      const sel  = el.querySelector('#sr-grenade-type');
      const tnIn = el.querySelector('#sr-tn');
      const note = el.querySelector('#sr-range-note');
      const recompute = () => {
        const b = bandFor(sel?.value);
        if (b && tnIn) tnIn.value = 4 + defMod + b.tnMod;
        if (note) note.textContent = b
          ? `Range: ${b.label} (${Math.round(throwDist)}m) → TN ${4 + defMod + b.tnMod}${defMod ? ` (incl. defaulting +${defMod})` : ''}${b.beyond ? ' — beyond Extreme' : ''}`
          : (defMod ? `TN includes defaulting +${defMod}` : '');
      };
      sel?.addEventListener('change', recompute);
      recompute();
    });

    const poolHook = SR3EItem._wirePoolRows(actor);
    let result = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: AOE_TITLE },
      content: `
        <div style="padding:8px 0">
          <div style="margin-bottom:10px"><label>Grenade Type:
            <select id="sr-grenade-type" style="margin-left:8px">${typeOpts}</select></label>
            <div id="sr-range-note" style="font-size:11px;color:var(--sr-amber);margin-top:4px"></div>
          </div>
          <div style="margin-bottom:10px"><label>Target Number (TN):
            <input type="number" id="sr-tn" value="${defaultTN}" min="2" max="30" style="width:60px;margin-left:8px"/></label></div>
          <div style="margin-bottom:10px"><label>Blast:
            <select id="sr-blast" style="margin-left:8px">${Object.entries(SR3E.grenadeBlast ?? {}).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
            <div style="font-size:11px;color:var(--sr-muted);margin-top:2px">SR3 p.119. Wound modifiers are added when you roll. AP grenades use the flechette rules (p.116).</div></div>
          <div style="margin-bottom:10px"><label>Damage Code:
            <input type="text" id="sr-damage" value="${rawDamage}" style="width:80px;margin-left:8px"/></label></div>
          ${SR3EItem._poolRowsHtml(actor, poolInfo)}
          <div style="margin-bottom:8px;padding:6px 8px;background:var(--sr-surface);border:1px solid var(--sr-border);border-radius:var(--r)">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:bold">
              <input type="checkbox" id="salsa-toggle"/> 💥 Confined Space (Chunky Salsa)?
            </label>
            <div style="font-size:11px;color:var(--sr-muted);margin-top:4px">Resolved after the throw &amp; scatter, in the Chunky Salsa tool, on whoever is actually caught in the blast.</div>
          </div>
          <div style="color:var(--sr-muted);font-size:11px">Targets &amp; scatter are determined after you roll to throw. No dodge — those caught soak.</div>
        </div>
      `,
      buttons: [
        {
          label: 'Roll to Throw',
          action: 'roll',
          default: true,
          callback: (_e, _b, dialog) => {
            const el = dialog.element;
            const pools = SR3EItem._readPoolRows(el, actor, poolInfo);
            result = {
              tn:          Math.max(2, parseInt(el.querySelector('#sr-tn')?.value) || 4),
              damageCode:  el.querySelector('#sr-damage')?.value.trim() || rawDamage,
              grenadeType: el.querySelector('#sr-grenade-type')?.value ?? initType,
              useSalsaGUI: el.querySelector('#salsa-toggle')?.checked ?? false,
              blastFalloff: SR3E.grenadeBlast?.[el.querySelector('#sr-blast')?.value]?.perMetre ?? 1,
              combatDice:  pools.combatDice,
              karmaDice:   pools.karmaDice,
            };
          }
        },
        { label: 'Cancel', action: 'cancel' }
      ]
    });
    if (aoeHookId) Hooks.off('renderDialogV2', aoeHookId);
    if (poolHook) Hooks.off('renderDialogV2', poolHook);
    return result;
  }

  static async _promptWeaponRollOptions(targetActor, rawDamage, actor, totalTNMod = 0, modBreakdown = null, rangeInfo = null, calledShotAllowed = true, skill = null) {
    const isVehicle  = targetActor.type === 'vehicle';
    const poolInfo   = skill
      ? { allowPool: skill.allowPool, poolCap: skill.poolCap, capWhy: skill.capWhy, karmaCap: skill.pool }
      : { allowPool: true };
    const rangeTNarr = game.sr3e.SR3E.rangeTN ?? [0, 1, 2, 5];
    const rangeLabels = ['Short', 'Medium', 'Long', 'Extreme'];

    // Base TN excludes range; range is added from the (editable) dropdown below.
    const baseTN     = 4 + totalTNMod;
    const initBand   = rangeInfo?.bandIdx ?? -1;
    const initRangeTN = initBand >= 0 ? (rangeTNarr[initBand] ?? 0) : 0;
    const defaultTN  = baseTN + initRangeTN;

    const modNote   = (totalTNMod !== 0 || modBreakdown)
      ? `<div style="font-size:11px;color:var(--sr-amber);margin-top:4px">⚡ TN modifiers: ${modBreakdown ?? (totalTNMod > 0 ? `+${totalTNMod}` : totalTNMod)} (pre-applied)</div>`
      : '';

    // Range dropdown — pre-set to the measured band, but the GM can override it (the TN
    // recomputes live). Shows the measured distance for context.
    const rangeRow = rangeInfo ? `
      <div style="margin-bottom:10px">
        <label>Range:
          <select id="sr-range" data-base="${baseTN}" style="margin-left:8px">
            ${rangeLabels.map((l, i) => `<option value="${i}" ${i === initBand ? 'selected' : ''}>${l} (TN ${baseTN + (rangeTNarr[i] ?? 0)})</option>`).join('')}
          </select>
        </label>
        <span style="font-size:11px;color:var(--sr-muted);margin-left:8px">measured ${Math.round(rangeInfo.distance)}m${rangeInfo.beyond ? ' — beyond Extreme' : ''}</span>
      </div>` : '';

    // Called Shot (SR3 p.114) — declared before the roll. +4 TN for either staging the
    // base damage up one level OR aiming at a specific sub-component (vehicle-sized+).
    // Take Aim folds in as −1 TN per Simple Action. Not offered for Full-Auto (the caller
    // passes calledShotAllowed=false) or AoE (separate dialog entirely).
    const calledRow = calledShotAllowed ? `
      <div style="margin-bottom:10px;padding:8px;background:var(--sr-surface);border:1px solid var(--sr-border);border-radius:var(--r)">
        <label>🎯 Called Shot:
          <select id="sr-called" style="margin-left:8px">
            <option value="none" selected>None</option>
            <option value="stage">Stage up damage (+4 TN)</option>
            <option value="subtarget">Specific sub-target (+4 TN)</option>
          </select>
        </label>
        <div id="sr-subtarget-row" style="margin-top:6px;display:none">
          <label>Component:
            <input type="text" id="sr-subtarget" placeholder="e.g. tires, window, fuel tank" style="width:170px;margin-left:8px"/>
          </label>
          <div style="font-size:10px;color:var(--sr-muted);margin-top:2px">Vehicle-sized or larger targets only — usually needs Moderate+ damage to destroy.</div>
        </div>
        <div style="margin-top:6px">
          <label>Take Aim (−1 TN each):
            <input type="number" id="sr-aim" value="0" min="0" max="6" style="width:50px;margin-left:8px"/>
          </label>
          <span style="font-size:10px;color:var(--sr-muted);margin-left:6px">1 Simple Action per point.</span>
        </div>
      </div>` : '';

    // Live TN recompute when range / called shot / take-aim changes (DialogV2.wait does not
    // call `render`). The TN field stays authoritative; these controls fold into it.
    let hookId = null;
    if (rangeInfo || calledShotAllowed) {
      hookId = Hooks.on('renderDialogV2', (_app, html) => {
        const el = html?.querySelector ? html : html?.[0];
        if (!el?.querySelector?.('#sr-damage')) return; // not our dialog
        Hooks.off('renderDialogV2', hookId);
        const tnInput   = el.querySelector('#sr-tn');
        const sel       = el.querySelector('#sr-range');
        const calledSel = el.querySelector('#sr-called');
        const aimInput  = el.querySelector('#sr-aim');
        const subRow    = el.querySelector('#sr-subtarget-row');
        const recompute = () => {
          const rangeTN = sel ? (rangeTNarr[parseInt(sel.value)] ?? 0) : initRangeTN;
          const called  = (calledSel && calledSel.value !== 'none') ? 4 : 0;
          const aim     = Math.max(0, parseInt(aimInput?.value) || 0);
          if (tnInput) tnInput.value = Math.max(2, baseTN + rangeTN + called - aim);
        };
        sel?.addEventListener('change', recompute);
        aimInput?.addEventListener('input', recompute);
        calledSel?.addEventListener('change', () => {
          if (subRow) subRow.style.display = calledSel.value === 'subtarget' ? '' : 'none';
          recompute();
        });
      });
    }

    const poolHook = SR3EItem._wirePoolRows(actor);
    let result = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'Weapon Roll Options' },
      content: `
        <div style="padding:8px 0">
          ${rangeRow}
          <div style="margin-bottom:10px">
            <label>Target Number (TN):
              <input type="number" id="sr-tn" value="${defaultTN}" min="2" max="30" style="width:60px;margin-left:8px"/>
            </label>
            ${modNote}
          </div>
          <div style="margin-bottom:10px">
            <label>Damage Code:
              <input type="text" id="sr-damage" value="${rawDamage}" style="width:80px;margin-left:8px"/>
            </label>
          </div>
          ${calledRow}
          ${isVehicle ? `
            <div style="margin-bottom:10px;padding:8px;background:var(--sr-surface);border:1px solid var(--sr-accent);border-radius:var(--r)">
              <div style="color:var(--sr-accent);font-size:11px">⚠ Vehicle target: Power ÷2 (round down), Stage −1 will be applied (SR3 p.149) <span style="color:var(--sr-muted)">(load Anti-Vehicle ammo to bypass)</span></div>
            </div>
          ` : ''}
          ${SR3EItem._poolRowsHtml(actor, poolInfo)}
          <div style="color:var(--sr-muted);font-size:11px">Rule of Six (exploding 6s) always active</div>
        </div>
      `,
      buttons: [
        {
          label: 'Roll',
          action: 'roll',
          default: true,
          callback: (_e, _b, dialog) => {
            const html = dialog.element;
            const tn = Math.max(2, parseInt(html.querySelector('#sr-tn')?.value) || 4);
            let damageCode = html.querySelector('#sr-damage')?.value.trim() || rawDamage;
            const pools      = SR3EItem._readPoolRows(html, actor, poolInfo);
            // Called shot: the TN penalty is already folded into #sr-tn above; here we
            // apply the "stage up one level" damage option and capture the sub-target.
            const calledShot       = html.querySelector('#sr-called')?.value ?? 'none';
            const calledShotTarget = (html.querySelector('#sr-subtarget')?.value || '').trim();
            if (calledShot === 'stage') {
              const p = SR3EItem.parseDamageCode(damageCode, actor);
              if (p) {
                const S = ['L', 'M', 'S', 'D'];
                let i = S.indexOf(p.level);
                i = i < 0 ? 1 : Math.min(3, i + 1);
                damageCode = `${p.power}${S[i]}${p.isStun ? ' Stun' : ''}`;
              }
            }
            // avMunition is now driven by Anti-Vehicle ammo type, not a manual checkbox
            result = { tn, damageCode, avMunition: false, calledShot, calledShotTarget, combatDice: pools.combatDice, karmaDice: pools.karmaDice };
          }
        },
        { label: 'Cancel', action: 'cancel' }
      ]
    });
    if (hookId) Hooks.off('renderDialogV2', hookId); // safety if the dialog never matched
    if (poolHook) Hooks.off('renderDialogV2', poolHook);
    return result;
  }

  /**
   * Standalone Called Shot prompt (SR3 p.114) for flows that don't use the ranged
   * roll-options dialog — i.e. melee. Returns { calledShot, calledShotTarget, tnMod }
   * where tnMod = +4 (if a called shot is chosen) − take-aim points, or null if cancelled.
   */
  static async _promptCalledShot(actor) {
    let hookId = Hooks.on('renderDialogV2', (_app, html) => {
      const el = html?.querySelector ? html : html?.[0];
      if (!el?.querySelector?.('#sr-called-cs')) return; // not our dialog
      Hooks.off('renderDialogV2', hookId);
      const calledSel = el.querySelector('#sr-called-cs');
      const subRow    = el.querySelector('#sr-subtarget-row-cs');
      calledSel?.addEventListener('change', () => {
        if (subRow) subRow.style.display = calledSel.value === 'subtarget' ? '' : 'none';
      });
    });

    let result = { calledShot: 'none', calledShotTarget: '', tnMod: 0 };
    let cancelled = true;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'Called Shot (optional)' },
      content: `
        <div style="padding:8px 0">
          <div style="margin-bottom:8px">
            <label>🎯 Called Shot:
              <select id="sr-called-cs" style="margin-left:8px">
                <option value="none" selected>None</option>
                <option value="stage">Stage up damage (+4 TN)</option>
                <option value="subtarget">Specific sub-target (+4 TN)</option>
              </select>
            </label>
          </div>
          <div id="sr-subtarget-row-cs" style="margin-bottom:8px;display:none">
            <label>Component:
              <input type="text" id="sr-subtarget-cs" placeholder="e.g. tires, window, fuel tank" style="width:170px;margin-left:8px"/>
            </label>
            <div style="font-size:10px;color:var(--sr-muted);margin-top:2px">Vehicle-sized or larger targets only.</div>
          </div>
          <div>
            <label>Take Aim (−1 TN each):
              <input type="number" id="sr-aim-cs" value="0" min="0" max="6" style="width:50px;margin-left:8px"/>
            </label>
          </div>
          <div style="color:var(--sr-muted);font-size:11px;margin-top:8px">The +4 TN is added to your attack TN on the boxing card.</div>
        </div>
      `,
      buttons: [
        {
          label: 'Confirm', action: 'confirm', default: true,
          callback: (_e, _b, dialog) => {
            cancelled = false;
            const html = dialog.element;
            const calledShot       = html.querySelector('#sr-called-cs')?.value ?? 'none';
            const calledShotTarget = (html.querySelector('#sr-subtarget-cs')?.value || '').trim();
            const aim = Math.max(0, parseInt(html.querySelector('#sr-aim-cs')?.value) || 0);
            const tnMod = (calledShot !== 'none' ? 4 : 0) - aim;
            result = { calledShot, calledShotTarget, tnMod };
          }
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (hookId) Hooks.off('renderDialogV2', hookId);
    if (cancelled) return null;
    return result;
  }

  /**
   * Ask the defender to commit dodge dice before the attack is rolled.
   * Returns number of dice committed (0 = no dodge), or null if cancelled.
   */
  static async _promptDodgeDeclaration(defender, attackerName, weaponName) {
    if (defender.type === 'vehicle') return 0;  // vehicles cannot dodge

    // Full Defense: skip the dialog and auto-commit the reserved pool
    if ((defender.system.fullDefense ?? false) && (defender.system.fullDefensePool ?? 0) > 0) {
      const fd = defender.system.fullDefensePool;
      await ChatMessage.create({
        speaker: ChatMessage.getSpeaker({ actor: defender }),
        content: `<div class="sr-roll-card"><div class="sr-roll-header">🛡 ${defender.name} — Full Defense (${fd} dice auto-committed)</div></div>`,
        style: CONST.CHAT_MESSAGE_STYLES.OTHER,
      });
      // Clear full defense after first use
      await defender.update({ 'system.fullDefense': false, 'system.fullDefensePool': 0 });
      return fd;
    }

    const availPool  = defender.system.derived?.availableCombatPool ?? 0;
    const fdNote     = (defender.system.fullDefense ?? false)
      ? '<p style="color:var(--sr-amber);font-size:11px;margin-top:8px">Full Defense active — pool already committed</p>'
      : '';

    let dodgeDice = 0;
    let cancelled = true;

    await foundry.applications.api.DialogV2.wait({
      window: { title: `${defender.name} — Declare Response` },
      content: `
        <p style="margin-bottom:8px">
          <strong>${defender.name}</strong>, ${attackerName} is attacking you
          with <strong>${weaponName}</strong>.
          Do you want to try and dodge this attack?
        </p>
        <p style="margin-bottom:12px;font-size:11px;color:var(--sr-muted)">
          Your available Combat Pool: <strong>${availPool}</strong> dice
        </p>
        <div style="display:flex;flex-direction:column;gap:10px">
          <label style="display:flex;align-items:center;gap:8px">
            <input type="radio" name="dodge-choice" value="none" checked/>
            ❌ No dodge — save pool for soak
          </label>
          <label style="display:flex;align-items:center;gap:8px">
            <input type="radio" name="dodge-choice" value="dodge"/>
            🎯 Dodge with
            <input type="number" id="dodge-dice" min="1" max="${availPool}"
                   value="${Math.min(1, availPool)}" style="width:55px"
                   ${availPool === 0 ? 'disabled' : ''}/>
            dice
          </label>
        </div>
        ${availPool === 0
          ? '<p style="color:var(--sr-red);font-size:11px;margin-top:8px">No Combat Pool remaining — cannot dodge</p>'
          : ''}
        ${fdNote}
      `,
      buttons: [
        {
          label: 'Confirm',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dialog) => {
            cancelled = false;
            const choice = dialog.element.querySelector('input[name="dodge-choice"]:checked')?.value;
            if (choice === 'dodge') {
              dodgeDice = Math.min(
                parseInt(dialog.element.querySelector('#dodge-dice')?.value) || 0,
                availPool
              );
            }
          }
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });

    if (cancelled) return null;
    return dodgeDice;
  }

  /**
   * Prompt the attacker to select a target from all non-vehicle actors.
   * Returns the selected Actor or null if cancelled.
   */
  static async _promptTarget(attacker) {
    const _typeBadge = a => {
      if (a.type === 'vehicle') return `<span style="font-size:10px;color:var(--sr-accent)"> [Vehicle]</span>`;
      if (a.getFlag?.('The2ndChumming3e', 'isSpirit')) return `<span style="font-size:10px;color:#c070f5"> [Spirit]</span>`;
      // Everyone is a character now: a character no player owns is an NPC.
      if (a.type === 'npc' || !a.hasPlayerOwner) return `<span style="font-size:10px;color:var(--sr-amber)"> [NPC]</span>`;
      return '';
    };
    const all = game.actors.contents.filter(a =>
      a.id !== attacker.id && game.sr3e.isLiveActor(a)
    );
    // Prefer actors with a token on the current scene; fall back to the full
    // world list when nothing is on canvas (theatre-of-the-mind).
    const onCanvas   = canvas?.ready ? all.filter(a => a.getActiveTokens().length > 0) : [];
    const candidates = onCanvas.length ? onCanvas : all;

    if (!candidates.length) {
      ui.notifications.warn('No valid targets found.');
      return null;
    }

    const choices = candidates.map((a, i) => `
      <label class="sr-target-row">
        <input type="radio" name="target-actor" value="${a.id}" ${i === 0 ? 'checked' : ''}
               style="width:13px;height:13px;margin:0;accent-color:var(--sr-accent);flex-shrink:0;appearance:auto;-webkit-appearance:radio"/>
        <span>${a.name}${_typeBadge(a)}</span>
      </label>`).join('');

    let targetId = candidates[0].id;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${attacker.name} — Select Target` },
      content: `<div class="sr-target-list">${choices}</div>`,
      buttons: [
        {
          label: 'Confirm',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dialog) => {
            const checked = dialog.element.querySelector('input[name="target-actor"]:checked');
            targetId = checked?.value ?? null;
          }
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });

    if (!targetId) return null;
    return game.actors.get(targetId) ?? null;
  }
  /**
 * Mapping from weapon category to skill
 * Based on the codes from the firearms JSON
 */
static get WEAPON_SKILL_MAP() {
  return {
    // Pistols -> Pistols skill
    'HOPist': { skill: 'Pistols', attribute: 'quickness' },
    'LPist':  { skill: 'Pistols', attribute: 'quickness' },
    'MPist':  { skill: 'Pistols', attribute: 'quickness' },
    'HPist':  { skill: 'Pistols', attribute: 'quickness' },
    'VHP':    { skill: 'Pistols', attribute: 'quickness' },
    
    // Machine Pistols -> Submachine Guns skill
    'MaPist': { skill: 'Submachine Guns', attribute: 'quickness' },

    // SMGs -> Submachine Guns skill
    'SMG':    { skill: 'Submachine Guns', attribute: 'quickness' },

    // Carbines/Assault Rifles -> Assault Rifles skill
    'Carb':   { skill: 'Assault Rifles', attribute: 'quickness' },
    'AsRf':   { skill: 'Assault Rifles', attribute: 'quickness' },
    'LCarb':  { skill: 'Assault Rifles', attribute: 'quickness' },

    // Sport/Sniper Rifles -> Rifles skill
    'SptR':   { skill: 'Rifles', attribute: 'quickness' },
    'Snip':   { skill: 'Rifles', attribute: 'quickness' },

    // Machine Guns -> Heavy Weapons skill
    'LMG':    { skill: 'Heavy Weapons', attribute: 'strength' },
    'MMG':    { skill: 'Heavy Weapons', attribute: 'strength' },
    'HMG':    { skill: 'Heavy Weapons', attribute: 'strength' },
    'MinG':   { skill: 'Heavy Weapons', attribute: 'strength' },

    // Shotguns -> Shotguns skill
    'ShtG':   { skill: 'Shotguns', attribute: 'quickness' },

    // Special Weapons
    'Tasr':   { skill: 'Pistols',        attribute: 'quickness' },
    'GrLn':   { skill: 'Launch Weapons', attribute: 'intelligence' },
    'MisLn':  { skill: 'Gunnery',        attribute: 'intelligence' },
    'ACan':   { skill: 'Gunnery',        attribute: 'intelligence' },
    'Las':    { skill: 'Laser Weapons',  attribute: 'quickness' },
    'Net':    { skill: 'Spray Weapons',  attribute: 'strength' },
    'NtGn':   { skill: 'Spray Weapons',  attribute: 'strength' },
    'Flthr':  { skill: 'Spray Weapons',  attribute: 'strength' },
    'MulWea': { skill: 'Pistols',        attribute: 'quickness' },

    // Muscle-powered projectile weapons -> Projectile Weapons (SR3 p.86)
    'Bow': { skill: 'Projectile Weapons',   attribute: 'strength' },
    'LCB': { skill: 'Projectile Weapons',   attribute: 'strength' },
    'MCB': { skill: 'Projectile Weapons',   attribute: 'strength' },
    'HCB': { skill: 'Projectile Weapons',   attribute: 'strength' },
    'SL':  { skill: 'Projectile Weapons',   attribute: 'strength' },

    // Anything thrown by the user, grenades included -> Throwing Weapons (SR3 p.86)
    'TK':   { skill: 'Throwing Weapons',    attribute: 'strength' },
    'SH':   { skill: 'Throwing Weapons',    attribute: 'strength' },
    'Imp':  { skill: 'Throwing Weapons',    attribute: 'strength' },
    'Ctrp': { skill: 'Throwing Weapons',    attribute: 'strength' },
    'GR':   { skill: 'Throwing Weapons',    attribute: 'strength' },
    'BOL':  { skill: 'Throwing Weapons',    attribute: 'strength' },
    'THR':  { skill: 'Throwing Weapons',    attribute: 'strength' },

    // Melee Weapons - Armed Combat
    'EDG': { skill: 'Edged Weapons',        attribute: 'strength' },
    'CLB': { skill: 'Clubs',               attribute: 'strength' },
    'POL': { skill: 'Pole Arms',           attribute: 'strength' },
    'WHP': { skill: 'Whips',              attribute: 'quickness' },

    // Melee Weapons - Unarmed Combat
    'CYB': { skill: 'Cyber Implant Combat', attribute: 'strength' },
    'UNA': { skill: 'Unarmed Combat',       attribute: 'strength' },
  };
}

/**
 * Extract weapon code from item
 * @private
 */
_getWeaponCode() {
  // If the item has a stored category (from import), use it
  if (this.system.category) {
    return this.system.category;
  }
  
  // Otherwise try to parse from name (for legacy items)
  const match = this.name.match(/\(([^)]+)\)/);
  return match ? match[1] : null;
}

/**
 * Determine which skill governs a weapon
 * @private
 */
_getWeaponSkill() {
  const code = this._getWeaponCode();
  
  if (code && SR3EItem.WEAPON_SKILL_MAP[code]) {
    return SR3EItem.WEAPON_SKILL_MAP[code].skill;
  }
  
  // Fallback based on item type (SR3 p.86)
  if (this.type === 'firearm') return 'Firearms';
  if (this.type === 'melee') return 'Armed Combat';
  if (this.type === 'thrown') return 'Throwing Weapons';
  if (this.type === 'projectile') return 'Projectile Weapons';
  
  return 'Firearms';
}

/**
 * Get default attribute for weapon when defaulting
 * @private
 */
_getDefaultAttribute() {
  const code = this._getWeaponCode();

  if (code && SR3EItem.WEAPON_SKILL_MAP[code]) {
    return SR3EItem.WEAPON_SKILL_MAP[code].attribute;
  }

  // Fallbacks
  if (this.type === 'firearm') return 'quickness';
  if (this.type === 'melee') return 'strength';
  if (this.type === 'thrown' || this.type === 'projectile') return 'strength';

  return 'quickness';
}

/**
 * Parse the weapon's mode string into an array of available mode codes.
 * e.g. "SA/BF/FA" → ['SA','BF','FA'], "FA" → ['FA']
 */
_getAvailableModes() {
  const raw = (this.system.mode ?? '').toUpperCase();
  return raw.split('/').map(m => m.trim()).filter(m => ['SS','SA','BF','FA'].includes(m));
}

/**
 * Fire mode selection dialog. Returns { mode, rounds, additionalTNPenalty, roundsWasted } or null.
 */
static async _promptFireMode(availableModes, actor, weapon, isHeavy = false, isShotgun = false) {
  const weaponName   = weapon.name;
  const actorComp    = actor.system.recoilCompensation ?? 0;
  const weaponComp   = weapon.system.recoilMod ?? 0;
  const roundsBefore = actor.system.roundsFiredThisPhase ?? 0;

  // Heavy weapons always double uncompensated recoil; shotguns double it in
  // Burst-Fire mode only (SR3 p.111) — so the multiplier is per-mode.
  const multForMode = mode => (isHeavy || (isShotgun && mode === 'BF')) ? 2 : 1;

  // Recoil TN for a given mode, reduced by total compensation, × heavy/shotgun-BF multiplier.
  //  BF: cumulative AND counts its own 3 rounds — +3 first burst, +6 second, +9 third…
  //  SS/SA: cumulative on the rounds already fired this phase (this shot's rounds
  //         are added afterwards, so they penalise the NEXT shot, not this one).
  //  FA: counts its OWN rounds too — "a seven-round burst receives +7" (SR3 p.111/115).
  function recoilForMode(mode, rounds, totalComp, faRounds = 3) {
    if (mode === 'BF') return Math.max(0, (rounds + 3) - totalComp) * multForMode(mode);
    if (mode === 'FA') return Math.max(0, (rounds + faRounds) - totalComp) * multForMode(mode);
    return Math.max(0, rounds - totalComp) * multForMode(mode);
  }

  // Stage-up helper
  function stageUp(level, times) {
    const S = ['L','M','S','D'];
    return S[Math.min(3, S.indexOf(level) + times)] ?? 'D';
  }

  // Build mode option rows (radio buttons with damage preview)
  const modeInfo = {
    SS: { label: 'SS — Single Shot',      rounds: 0, powerMod: 0, stageMod: 0, note: 'Standard single-shot, no recoil accumulation.' },
    SA: { label: 'SA — Semi-Auto',        rounds: 1, powerMod: 0, stageMod: 0, note: 'Second shot this phase: cumulative +1 recoil.' },
    BF: { label: 'BF — Burst Fire',       rounds: 3, powerMod: 3, stageMod: 1, note: 'Power +3, damage level +1. Recoil stacks: +3 first burst, +6 second…' },
    FA: { label: 'FA — Full Auto',        rounds: 3, powerMod: 0, stageMod: 0, note: 'Power +rounds, level +1/3 rounds (3–10 rounds, Complex Action). Recoil counts this burst\'s own rounds (SR3 p.115).' },
  };

  const totalComp = actorComp + weaponComp;
  const modeRows = availableModes.map((m, i) => {
    const info    = modeInfo[m] ?? { label: m, rounds: 1, powerMod: 0, stageMod: 0, note: '' };
    const isFirst = i === 0;
    const roundsPreview  = m === 'FA' ? '(see below)' : m === 'SS' ? '1 (no recoil)' : info.rounds;
    const recoilDisplay  = recoilForMode(m, roundsBefore, totalComp);
    const recoilPreview  = m === 'FA'
      ? `+${recoilDisplay} recoil + multi-target (see below)`
      : `+${recoilDisplay}`;
    return `
      <label style="display:flex;align-items:flex-start;gap:8px;margin-bottom:6px;cursor:pointer">
        <input type="radio" name="sr-fire-mode" value="${m}" ${isFirst ? 'checked' : ''} style="margin-top:2px"/>
        <span>
          <strong style="color:var(--sr-accent)">${info.label}</strong>
          <span style="font-size:11px;color:var(--sr-muted);margin-left:4px">— ${info.note}</span>
          <br><span style="font-size:11px">Rounds: <strong>${roundsPreview}</strong> &nbsp;|&nbsp; TN penalty this shot: <strong class="sr-recoil-preview" data-mode="${m}" style="color:var(--sr-amber)">${recoilPreview}</strong></span>
        </span>
      </label>`;
  }).join('');

  const isFAAvailable = availableModes.includes('FA');
  const secondSANote  = (availableModes.includes('SA') && roundsBefore >= 1)
    ? `<p style="color:var(--sr-amber);font-size:11px;margin:4px 0">⚠ You have already fired this phase (${roundsBefore} rounds) — any further shots incur cumulative recoil.</p>`
    : '';

  const faInitialDisplay = availableModes[0] === 'FA' ? 'block' : 'none';
  const faSection = isFAAvailable ? `
    <div id="fa-section" style="margin-top:8px;padding:8px;background:var(--sr-surface);border:1px solid var(--sr-border);border-radius:var(--r);display:${faInitialDisplay};">
      <label style="display:block;margin-bottom:6px"><strong>Rounds to fire (FA):</strong>
        <input type="number" id="fa-rounds" value="3" min="3" max="10" style="width:55px;margin-left:6px"/>
        <span style="font-size:11px;color:var(--sr-muted)">(3–10, Complex Action)</span>
      </label>
      <div style="font-size:11px;color:var(--sr-muted);margin-bottom:6px">Walking fire: 1 wasted round per metre between targets (smartguns: 0)</div>
      <label style="display:block;margin-bottom:4px">Which target in this phase?
        <select id="fa-target-num" style="margin-left:6px">
          <option value="1">1st (no penalty)</option>
          <option value="2">2nd (+2 TN)</option>
          <option value="3">3rd (+4 TN)</option>
          <option value="4">4th (+6 TN)</option>
          <option value="5">5th+ (+8 TN)</option>
        </select>
      </label>
      <label style="display:block">Metres to previous target (wasted rounds):
        <input type="number" id="fa-metres" value="0" min="0" max="30" style="width:55px;margin-left:6px"/>
      </label>
    </div>` : '';

  const recoilState = `
    <div style="margin-top:10px;padding:6px 8px;background:#0a0a0a;border:1px solid var(--sr-border);border-radius:var(--r);font-size:11px;display:flex;align-items:center;gap:6px;flex-wrap:wrap">
      <strong>Recoil comp:</strong>
      <span title="Cyberware, bioware, shock pads etc. (from the actor)">Cyber/Body
        <input type="number" id="sr-actor-comp" value="${actorComp}" min="0" max="20" style="width:42px"/></span>
      <span>+</span>
      <span title="Gas vents, bipods etc. mounted on this weapon">Weapon
        <input type="number" id="sr-weapon-comp" value="${weaponComp}" min="0" max="20" style="width:42px"/></span>
      <span>= <strong id="sr-total-comp">${totalComp}</strong></span>
      <span>&nbsp;|&nbsp; Rounds fired this phase: <strong id="sr-rounds-fired">${roundsBefore}</strong></span>
      ${isHeavy ? '<span style="color:var(--sr-amber)">&nbsp;|&nbsp; ⚠ Heavy weapon: 2× uncompensated recoil</span>' : ''}
      ${isShotgun ? '<span style="color:var(--sr-amber)">&nbsp;|&nbsp; ⚠ Shotgun: 2× uncompensated recoil in Burst Fire</span>' : ''}
      <button id="sr-reset-recoil" type="button" style="margin-left:auto;padding:1px 7px;font-size:10px;cursor:pointer;background:var(--sr-surface);border:1px solid var(--sr-border);border-radius:var(--r);color:var(--sr-muted)">↺ Reset</button>
    </div>`;

  const fireModeTitle = `${weaponName} — Fire Mode`;
  let fireModeHookId;
  fireModeHookId = Hooks.on('renderDialogV2', (app, html) => {
    if (app.options?.window?.title !== fireModeTitle) return;
    Hooks.off('renderDialogV2', fireModeHookId);
    const el = html?.querySelector ? html : (html?.[0] ?? null);
    if (!el) return;
    el.addEventListener('change', event => {
      if (event.target.name !== 'sr-fire-mode') return;
      const faEl = el.querySelector('#fa-section');
      if (faEl) faEl.style.display = event.target.value === 'FA' ? 'block' : 'none';
    });

    // Recompute the per-mode recoil previews from the current comp inputs and rounds count
    const refreshPreviews = () => {
      const aComp = Math.max(0, parseInt(el.querySelector('#sr-actor-comp')?.value)  || 0);
      const wComp = Math.max(0, parseInt(el.querySelector('#sr-weapon-comp')?.value) || 0);
      const total = aComp + wComp;
      const rounds = parseInt(el.querySelector('#sr-rounds-fired')?.textContent) || 0;
      const totalEl = el.querySelector('#sr-total-comp');
      if (totalEl) totalEl.textContent = String(total);
      el.querySelectorAll('.sr-recoil-preview').forEach(span => {
        const m = span.dataset.mode;
        const r = recoilForMode(m, rounds, total, Math.min(10, Math.max(3, parseInt(el.querySelector('#fa-rounds')?.value) || 3)));
        span.textContent = m === 'FA' ? `+${r} recoil + multi-target (see below)` : `+${r}`;
      });
    };
    el.querySelector('#sr-actor-comp')?.addEventListener('input', refreshPreviews);
    el.querySelector('#sr-weapon-comp')?.addEventListener('input', refreshPreviews);

    el.querySelector('#sr-reset-recoil')?.addEventListener('click', async () => {
      await actor.update({ 'system.roundsFiredThisPhase': 0 });
      el.querySelector('#sr-rounds-fired').textContent = '0';
      refreshPreviews();
    });
  });

  let result = null;
  await foundry.applications.api.DialogV2.wait({
    window: { title: fireModeTitle },
    content: `
      <div style="padding:8px 0">
        ${secondSANote}
        <p style="margin:0 0 8px;font-size:12px;color:var(--sr-muted)">Select firing mode:</p>
        ${modeRows}
        ${faSection}
        ${recoilState}
      </div>`,
    buttons: [
      {
        label: 'Confirm Mode',
        action: 'confirm',
        default: true,
        callback: async (_e, _b, dialog) => {
          const el     = dialog.element;
          const mode   = el.querySelector('input[name="sr-fire-mode"]:checked')?.value ?? availableModes[0];
          let   rounds = modeInfo[mode]?.rounds ?? 1;
          let   additionalTNPenalty = 0;
          let   roundsWasted = 0;

          if (mode === 'FA') {
            rounds = Math.min(10, Math.max(3, parseInt(el.querySelector('#fa-rounds')?.value) || 3));
            const targetNum = parseInt(el.querySelector('#fa-target-num')?.value) || 1;
            const metres    = Math.max(0, parseInt(el.querySelector('#fa-metres')?.value) || 0);
            if (targetNum > 1) additionalTNPenalty = (targetNum - 1) * 2;
            if (metres > 0)    roundsWasted = metres;
          }

          // Read (possibly edited) compensation values and persist them so they stick for next time.
          const aComp = Math.max(0, parseInt(el.querySelector('#sr-actor-comp')?.value)  || 0);
          const wComp = Math.max(0, parseInt(el.querySelector('#sr-weapon-comp')?.value) || 0);
          if (aComp !== actorComp)  await actor.update({ 'system.recoilCompensation': aComp });
          if (wComp !== weaponComp) await weapon.update({ 'system.recoilMod': wComp });

          // Recoil per mode (see recoilForMode): BF stacks +3/+6/+9…; SS/SA/FA use the
          // rounds fired before this shot. This shot's rounds are committed after the roll.
          const recoilTN = recoilForMode(mode, roundsBefore, aComp + wComp, rounds);
          result = { mode, rounds, roundsWasted, recoilTN, additionalTNPenalty };
        },
      },
      { label: 'Cancel', action: 'cancel' },
    ],
  });

  return result;
}

  // ---------------------------------------------------------------------------
  // SPELLCASTING
  // ---------------------------------------------------------------------------

  /**
   * Parse a drain code into { tn, level }. Two components (SR3):
   *   • Drain Power (→ resist TN) = ⌊Force/2⌋ + the **modifier outside the brackets** (default 0;
   *     the ½F base is implicit and not written in the code).
   *   • Drain Level = the nominated Damage Level + the **modifier inside the brackets**
   *     (the inside may be written "+1" or "DL+1" / "Damage Level +1" — both mean +1 stage).
   * Examples (cast at Serious, Force 6): "(DL+1)" / "(+1)" → TN 3, level Deadly;
   *   "+1" → TN 4, level Serious; "+1(+1)" → TN 4, level Deadly.
   * Legacy fallback: if the code contains an explicit "F" formula (e.g. "(F/2+1)S"), that
   *   formula IS the TN and the level is the nominated level (or a bare letter for non-damaging
   *   spells). `damageLevel` is the cast's level (null for non-damaging spells). TN min 2.
   */
  static parseDrainFormula(drainStr, force, damageLevel = null) {
    if (!drainStr) return null;
    const STAGES = ['L', 'M', 'S', 'D'];
    const F      = Number(force) || 0;
    const halfF  = Math.floor(F / 2);

    // Normalise: uppercase, strip spaces, brackets→parens, "DAMAGE LEVEL" → "DL".
    const s = String(drainStr).toUpperCase()
      .replace(/\s/g, '')
      .replace(/\[/g, '(').replace(/\]/g, ')')
      .replace(/DAMAGELEVEL/g, 'DL');

    const shiftLevel = (mod) => {
      let idx = STAGES.indexOf(damageLevel ?? 'S');
      if (idx < 0) idx = 2;
      return STAGES[Math.max(0, Math.min(3, idx + (mod || 0)))];
    };

    // --- Legacy: an explicit F-formula is the drain Power itself. ---
    if (/F/.test(s)) {
      let level;
      const dl = s.match(/DL([+-]\d+)?/);
      if (dl)               level = shiftLevel(dl[1] ? parseInt(dl[1]) : 0);
      else if (damageLevel) level = damageLevel;
      else { const m = s.match(/[LMSD]/); level = m ? m[0] : 'S'; }
      const expr = s.replace(/DL([+-]\d+)?/, '').replace(/F/g, String(F))
        .replace(/[LMSD]/g, '').replace(/[()]/g, '');
      let tn = halfF;
      if (/\d/.test(expr) && /^[\d+\-*/.]+$/.test(expr)) {
        try { tn = Math.floor(new Function(`"use strict"; return (${expr})`)()); } catch { tn = halfF; }
      }
      if (!isFinite(tn)) tn = halfF;
      return { tn: Math.max(2, tn), level };
    }

    // --- Modifier model: Power mod is OUTSIDE brackets, Level mod is INSIDE brackets. ---
    const inside    = (s.match(/\(([^)]*)\)/) || ['', ''])[1];
    const outside   = s.replace(/\([^)]*\)/g, '');
    const powerMod  = parseInt((outside.match(/[+-]?\d+/) || ['0'])[0]) || 0;

    // A bare level letter inside brackets (e.g. "(M)", "(L)") is a fixed drain level used
    // by non-combat spells — not a modifier relative to the nominated damage level.
    if (/^[LMSD]$/.test(inside)) {
      return { tn: Math.max(2, halfF + powerMod), level: inside };
    }

    const levelMod  = parseInt((inside.replace(/DL/g, '').match(/[+-]?\d+/) || ['0'])[0]) || 0;
    return { tn: Math.max(2, halfF + powerMod), level: shiftLevel(levelMod) };
  }

  /**
   * Extract the damage level letter from a spell's damage field.
   * Accepts "S", "FORCE S", "9M", etc. — always returns L/M/S/D.
   */
  static _parseSpellDamageLevel(damageStr) {
    if (!damageStr) return 'M';
    const match = damageStr.trim().match(/([LMSDlmsd])/i);
    return match ? match[1].toUpperCase() : 'M';
  }

  /**
   * Resolve a spell's cast TN + resist attribute from its Target code (the cast TN AND the
   * attribute the target resists with). Any parenthetical suffix — (R)/(T)/(RC)/(V)/(DT) — is
   * descriptive only and stripped before parsing, so codes like "W(R)", "B(T)", "4(V)" never
   * misfire. Base codes:
   *   W → Willpower, B → Body, I → Intelligence, Q → Quickness (TN = that target attribute)
   *   F → Force (TN = the spell's Force; resist defaults to Willpower)
   *   a number → fixed TN (resist defaults to Willpower)
   *   anything else (incl. OR / blank) → Mana→Willpower, Physical→Body fallback.
   */
  static _parseSpellTarget(spellTarget, targetActor, force, spellType) {
    // Strip the parenthetical suffix and whitespace → bare base code.
    const base = String(spellTarget ?? '').toUpperCase().replace(/\([^)]*\)/g, '').trim();

    const ATTRS = {
      W: ['willpower',    'Willpower'],
      B: ['body',         'Body'],
      I: ['intelligence', 'Intelligence'],
      Q: ['quickness',    'Quickness'],
    };
    if (ATTRS[base]) {
      const [attr, name] = ATTRS[base];
      const val = targetActor?.system.attributes?.[attr]?.value
               ?? targetActor?.system.attributes?.[attr]?.base ?? 3;
      return { tn: Math.max(2, val), resistAttr: attr, resistName: name, attrLabel: name };
    }
    if (base === 'F') {
      // Force is the cast TN, not a target attribute; resist defaults to Willpower.
      return { tn: Math.max(2, force ?? 1), resistAttr: 'willpower', resistName: 'Willpower', attrLabel: 'Force' };
    }
    const numeric = parseInt(base);
    if (!isNaN(numeric) && base !== '') {
      return { tn: Math.max(2, numeric), resistAttr: 'willpower', resistName: 'Willpower', attrLabel: `Fixed ${numeric}` };
    }
    // Fallback (empty / OR / unrecognised): Mana → Willpower, Physical → Body.
    const isMana = spellType !== 'Physical';
    const attr   = isMana ? 'willpower' : 'body';
    const name   = isMana ? 'Willpower' : 'Body';
    const val    = targetActor?.system.attributes?.[attr]?.value
                ?? targetActor?.system.attributes?.[attr]?.base ?? 3;
    return { tn: Math.max(2, val), resistAttr: attr, resistName: name, attrLabel: name };
  }

  /**
   * Multi-select target dialog for spellcasting.
   * Shows each candidate's relevant TN (Essence or Body).
   * Returns array of Actor objects, or null if cancelled / nothing selected.
   */
  static async _promptTargetsMulti(attacker, spellType, spellTarget, force) {
    const all = game.actors.contents
      .filter(a => a.id !== attacker.id && a.type !== 'vehicle' && game.sr3e.isLiveActor(a));
    // Prefer actors with a token on the current scene; fall back to the full
    // world list when nothing is on canvas (theatre-of-the-mind).
    const onCanvas   = canvas?.ready ? all.filter(a => a.getActiveTokens().length > 0) : [];
    const candidates = onCanvas.length ? onCanvas : all;
    if (candidates.length === 0) {
      ui.notifications.warn('No valid targets found.');
      return null;
    }

    const choices = candidates.map(a => {
      const parsed = SR3EItem._parseSpellTarget(spellTarget, a, force, spellType);
      return `
        <label class="sr-target-row">
          <input type="checkbox" name="target-actor" value="${a.id}"
                 style="width:13px;height:13px;margin:0;accent-color:var(--sr-accent);flex-shrink:0;appearance:auto;-webkit-appearance:checkbox"/>
          <span>${a.name} <span style="font-size:11px;color:var(--sr-muted)">(${parsed.attrLabel} → TN ${parsed.tn})</span></span>
        </label>`;
    }).join('');

    let targetIds = [];
    let cancelled = true;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${attacker.name} — Select Target(s)` },
      content: `<div class="sr-target-list">${choices}</div>`,
      buttons: [
        {
          label: 'Cast',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dialog) => {
            cancelled = false;
            dialog.element.querySelectorAll('input[name="target-actor"]:checked')
              .forEach(cb => targetIds.push(cb.value));
          }
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });

    if (cancelled || targetIds.length === 0) return null;
    return targetIds.map(id => game.actors.get(id)).filter(Boolean);
  }

  /**
   * Prompt the caster to allocate Spell Pool dice.
   */
  /** Elemental manipulation spell? Explicit flag, else a name heuristic (Manipulation category). */
  static isElementalSpell(spell) {
    const s = spell?.system ?? {};
    if (s.elemental) return true;
    if ((s.category ?? '') !== 'Manipulation') return false;
    return /flame|fire|acid|lightning|elemental|steam|toxic|smoke|sand|ice|nova|napalm|clout|thunder|water ?(bolt|ball|blast)/i.test(spell?.name ?? '');
  }

  static async _promptMagicPool(actor, maxDice, cap = null) {
    if (maxDice <= 0) return 0;
    let result = 0;
    const capLine = cap != null
      ? `<p style="font-size:11px;color:var(--sr-amber)">Rules maximum: <strong>${cap}</strong>. You can't add more Spell Pool dice than Sorcery dice (SR3 p.182). Going over it gives a warning.</p>` : '';
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${actor.name} — Spell Pool` },
      content: `
        <p><strong>${actor.name}</strong>, how many Spell Pool dice to add?</p>
        <p style="font-size:11px;color:var(--sr-muted)">Available: <strong>${maxDice}</strong> (0 = none)</p>
        ${capLine}
        <input type="number" id="magic-dice" min="0" max="${maxDice}" value="0" style="width:80px"/>
      `,
      buttons: [
        {
          label: 'Confirm',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dialog) => {
            result = Math.min(
              parseInt(dialog.element.querySelector('#magic-dice')?.value) || 0,
              maxDice
            );
            if (cap != null && result > cap) SR3EItem.ruleWarn(`${actor.name} is adding ${result} Spell Pool dice, more than their ${cap} Sorcery dice (SR3 p.182).`);
          }
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    return result;
  }

  /**
   * Full spellcasting flow.
   *
   * 1. Choose Force
   * 2. Select targets
   * 3. Allocate Spell Pool
   * 4. Roll Sorcery + Spell Pool dice vs target Essence/Body
   * 5. On hit: each target gets a Resist Spell button (Willpower/Body, TN = Force)
   * 6. Drain button always posted for the caster
   */
  async rollSpell(options = {}) {
    const actor = this.actor;
    if (!actor) { ui.notifications.warn('No actor for this spell.'); return null; }

    const magicBase = actor.system.attributes?.magic?.base ?? 0;
    if (magicBase <= 0) {
      ui.notifications.warn(`${actor.name} is not Awakened (Magic attribute is 0).`);
      return null;
    }

    // Innate Spell power (spirits, SR3 p.264): cast as if Sorcery and Force both equal
    // Essence; no Spell Pool, and no Drain unless sustained (GM applies (Essence)S then).
    const innate        = !!this.getFlag?.('The2ndChumming3e', 'innate');
    const innateEssence = Math.max(1, actor.system.attributes?.essence?.value ?? actor.system.attributes?.essence?.base ?? 1);

    // Find Sorcery skill
    const sorcerySkill       = actor.items.find(i => isActiveSkillItem(i) && /sorcery/i.test(i.name));
    const sorceryRating      = innate ? innateEssence : (sorcerySkill?.system?.rating ?? 0);
    const sorcerySpec        = innate ? '' : (sorcerySkill?.system?.specialisation ?? '');
    const hasSpellcastingSpec = /spellcasting/i.test(sorcerySpec);

    // Area spells are encoded by an "(A)" suffix on the Range code (e.g. "LOS (A)").
    const isAoE     = /\(A\)/i.test(this.system.range ?? '');
    const magicAttr = actor.system.attributes?.magic?.value ?? magicBase;

    // Combat spells let the caster pick the Damage Level at cast time — it sets both the
    // target's damage and (per SR3) the caster's Drain level. Non-combat spells skip it.
    // (Spells have no fixed damage code; "Combat" category = damaging.)
    const isElemental  = SR3EItem.isElementalSpell(this);
    const isCombat     = (this.system.category ?? '') === 'Combat' || isElemental;   // both pick a Damage Level
    const defaultLevel = SR3EItem._parseSpellDamageLevel(this.system.damage);
    const LEVEL_NAMES  = { L: 'Light', M: 'Moderate', S: 'Serious', D: 'Deadly' };

    // Step 1: Choose Force (+ Damage Level, + area radius for AoE spells)
    let force        = null;
    let damageLevel  = defaultLevel;
    let aoeRadius    = Math.max(1, magicAttr);
    let castCancelled = true;
    await foundry.applications.api.DialogV2.wait({
      window: { title: `${actor.name} — Cast ${this.name}` },
      content: `
        <p>Cast <strong>${this.name}</strong> at what Force?</p>
        ${innate ? `<p style="font-size:11px;color:var(--sr-accent)">Innate Spell: Sorcery and Force are both Essence ${innateEssence}. No Spell Pool, and no Drain unless the spirit sustains it, then Drain is (Essence)S (SR3 p.264).</p>` : ''}
        <div style="font-size:12px;margin-bottom:8px;${innate ? 'display:none' : ''}">
          Sorcery dice:
          <strong>${hasSpellcastingSpec
            ? `${sorceryRating} <span style="color:var(--sr-accent)">(${sorceryRating + 2})</span> — Spellcasting spec`
            : (sorceryRating || '(none)')
          }</strong>
          <div style="color:var(--sr-muted);margin-top:4px">
            Force &gt; Magic ${magicAttr} → Drain is
            <strong style="color:var(--sr-red)">Physical</strong>
            instead of Stun
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          Force: <input type="number" id="spell-force" min="1" max="99"
                 value="${Math.max(1, sorceryRating)}" style="width:60px" ${innate ? 'readonly' : ''}/>
        </div>
        ${isCombat ? `
        <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
          Damage level:
          <select id="spell-damage" style="width:110px">
            ${['L', 'M', 'S', 'D'].map(l => `<option value="${l}" ${l === defaultLevel ? 'selected' : ''}>${LEVEL_NAMES[l]} (${l})</option>`).join('')}
          </select>
          <span style="font-size:11px;color:var(--sr-muted)">target damage &amp; drain level</span>
        </div>` : ''}
        ${isAoE ? `
        <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
          Area radius (m): <input type="number" id="spell-radius" min="1" max="99"
                 value="${aoeRadius}" style="width:60px"/>
          <span style="font-size:11px;color:var(--sr-muted)">default = Magic ${magicAttr}</span>
        </div>` : ''}
      `,
      buttons: [
        {
          label: 'Next',
          action: 'confirm',
          default: true,
          callback: (_e, _b, dialog) => {
            castCancelled = false;
            force = innate ? innateEssence : Math.max(1, parseInt(dialog.element.querySelector('#spell-force')?.value) || 1);
            if (isCombat) damageLevel = dialog.element.querySelector('#spell-damage')?.value || defaultLevel;
            if (isAoE) aoeRadius = Math.max(1, parseInt(dialog.element.querySelector('#spell-radius')?.value) || aoeRadius);
          }
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (castCancelled || force === null) return null;

    // SR3 RAW: Drain is Physical when the spell's Force exceeds the caster's Magic attribute,
    // and ALWAYS Physical when the caster is astrally projecting (SR3 p.182).
    const projecting      = (actor.system.astralMode ?? '') === 'astral';
    const drainIsPhysical = !innate && (force > magicAttr || projecting);
    if (projecting && !innate) ui.notifications.info(`${actor.name} is astrally projecting, so Drain is Physical (SR3 p.182).`);

    // Step 2: Select target(s)
    const spellType   = this.system.type ?? 'Mana';
    const spellTarget = this.system.target ?? '';

    let targetActors;
    let committedDodgeDice = 0;
    let aoeRegionId = null, aoeMarkerId = null, aoeCenter = null;

    if (isAoE) {
      // Nominate the area on the canvas, then auto-detect every live actor inside the radius
      // (no scatter, no falloff — each target resists at full Force). Off-canvas → manual list.
      if (canvas?.ready) {
        const placed = await SR3EItem._placeBlastTemplate(actor, aoeRadius);
        if (!placed) return null;   // cancelled placement
        aoeCenter = placed.center;
        targetActors = SR3EItem._actorsInRadius(aoeCenter, aoeRadius, actor);
        const marker = await game.sr3e.SR3EActor._drawBlastArea(aoeCenter, aoeRadius, { name: `${this.name} (area)`, color: '#8030c0' });
        aoeRegionId = marker.regionId;
        aoeMarkerId = marker.markerId;
        if (targetActors.length === 0) {
          ui.notifications.info(`${this.name}: no targets in the ${aoeRadius}m area — casting anyway (drain still applies).`);
        }
      } else {
        // No scene — fall back to the manual checkbox list.
        targetActors = await SR3EItem._promptTargetsMulti(actor, spellType, spellTarget, force);
        if (!targetActors || targetActors.length === 0) return null;
      }
    } else {
      const targetActor = await SR3EItem._promptTarget(actor);
      if (!targetActor) return null;
      targetActors = [targetActor];
      // No dodge: combat spells are resisted (Willpower/Body vs Force), not dodged.
    }

    // Step 3: Spell Pool allocation — compute from raw fields, not derived cache
    const sAttr     = actor.system.attributes ?? {};
    const specBonus   = hasSpellcastingSpec ? 2 : 0;
    const sorceryDice = Math.max(0, sorceryRating + specBonus);

    const magicBase2 = sAttr.magic?.base ?? 0;
    const intVal     = sAttr.intelligence?.base ?? 0;
    const wilVal     = sAttr.willpower?.base    ?? 0;
    const spBase2    = Math.max(0, Math.floor((intVal + wilVal + magicBase2) / 3));
    const spTotal2   = spBase2 + (actor.system.spellPoolMod ?? 0);
    const availMagic = Math.max(0, spTotal2 - (actor.system.spellPoolSpent ?? 0));

    let magicDice = 0;
    if (availMagic > 0 && !innate) {
      magicDice = await SR3EItem._promptMagicPool(actor, availMagic, sorceryDice);
      if (magicDice > 0) await actor.spendSpellPool(magicDice);
    }

    const pool = Math.max(1, sorceryDice + magicDice);
    const spellPoolForDrain = Math.max(0, spTotal2 - (actor.system.spellPoolSpent ?? 0));

    // Step 4: SR3 combat spell = opposed test.
    //   Cast:   Sorcery vs TN = the spell's Target attribute on the target (W→Willpower,
    //           B→Body, F→Force, or a fixed number). For AoE the primary target sets the TN.
    //   Resist: target rolls that SAME attribute vs TN = Force (handled at resist time).
    //   Net successes (caster − resister) stage the base damage. No soak.
    const primaryTarget  = targetActors[0] ?? null;
    const parsedPrimary  = primaryTarget
      ? SR3EItem._parseSpellTarget(spellTarget, primaryTarget, force, spellType)
      : null;
    // Elemental manipulations: base TN 4 regardless of range (SR3 p.183).
    const tn             = isElemental ? 4 : (parsedPrimary ? parsedPrimary.tn : Math.max(2, force));
    // Human-readable source of the cast TN, shown on the result card.
    let tnSource;
    if (isElemental) tnSource = 'elemental manipulation, base 4 (SR3 p.183)';
    else if (!parsedPrimary || parsedPrimary.attrLabel === 'Force') tnSource = `Force ${force}`;
    else if (parsedPrimary.attrLabel.startsWith('Fixed'))      tnSource = 'fixed';
    else tnSource = `${primaryTarget.name}'s ${parsedPrimary.attrLabel}`;

    // Build damage context — power = Force, level chosen at cast (drives target damage AND drain level).
    // Damage track follows the spell Type: Mana → Stun, Physical → Physical.
    const level      = damageLevel;
    const isStun     = isElemental ? false : spellType !== 'Physical';
    const damageBase = { power: force, level, isStun };
    const rawDamage  = `${force}${level}`;
    const drainStr   = this.system.drain ?? '';

    const targetNames  = targetActors.length ? targetActors.map(t => t.name).join(', ')
                       : (isAoE ? `area (${aoeRadius}m)` : '—');
    const sorceryLabel = innate ? `Innate, Essence ${sorceryRating}`
      : hasSpellcastingSpec
      ? `Sorcery ${sorceryRating} (${sorceryRating + 2}) — Spellcasting`
      : `Sorcery ${sorceryRating}`;
    const label        = `🔮 ${this.name} [F${force}] ${sorceryLabel} → ${targetNames}`;

    const spellContext = {
      attackerActorId:   actor.id,
      targetActorIds:    targetActors.map(t => t.id),
      spellId:           this.id,
      spellName:         this.name,
      force,
      spellType,
      spellTarget,
      isAoE,
      aoeRegionId,
      aoeMarkerId,
      tnSource,
      rawDamage,
      damageBase,
      drainStr,
      // SR3: failed-drain damage uses the nominated Damage Level (combat spells only).
      drainLevel:        isCombat ? damageLevel : null,
      sorceryRating,
      drainIsPhysical,
      spellPoolForDrain,
      committedDodgeDice,
      elemental:         isElemental,
      noDrain:           innate,   // Innate Spell: no Drain unless sustained (SR3 p.264)
    };

    return actor.rollPool(pool, tn, label, {
      isSpellRoll:        true,
      spellContext,
      rawDamage,
      damageBase,
      attackerActorId:    actor.id,
      targetActorId:      primaryTarget?.id ?? actor.id,
      committedDodgeDice,
      physicalDice:       options.physicalDice ?? false,
    });
  }

  /**
   * Live actors (excluding the caster and vehicles) whose token centre is within `radiusM`
   * metres of an area-spell's centre. Returns the actor list (deduped).
   */
  static _actorsInRadius(center, radiusM, caster) {
    const seen = new Set();
    const out  = [];
    for (const tok of (canvas?.tokens?.placeables ?? [])) {
      const a = tok.actor;
      if (!a || a.type === 'vehicle' || a.id === caster.id) continue;
      if (!game.sr3e.isLiveActor(a)) continue;
      if (seen.has(a.id)) continue;
      let dM; try { dM = canvas.grid.measurePath([center, tok.center])?.distance ?? Infinity; }
      catch { dM = Infinity; }
      if (dM <= radiusM) { seen.add(a.id); out.push(a); }
    }
    return out;
  }

  /**
   * Prompt for combat pool allocation
   * @private
   */
  /**
   * Build the attacker's dice pool for a weapon attack: weapon skill (+ matching
   * specialisation rating), or the SR3 Default dialog when the skill is missing,
   * then the Combat Pool allocation.
   * Combat Pool cap: skill rating on offensive tests (SR3 p.43), or ½ the default
   * skill when defaulting (SR3 p.85); none when defaulting to an attribute.
   * Over-cap allocations are allowed with a warning (minimal guardrails).
   * @returns {Promise<null|{pool,label,defTnMod}>}  null if the default dialog was cancelled.
   */
  /**
   * The attacker's skill dice for this weapon: skill (+ matching specialisation), or the SR3
   * Default dialog. Runs BEFORE the roll-options dialog so that dialog can offer Combat Pool and
   * Karma dice with the right caps. Returns null if defaulting was cancelled.
   * → { pool, labelSuffix, defTnMod, allowPool, poolCap, capWhy }
   */
  async _resolveAttackSkill(actor, baseTN = 4) {
    const skillName = this._getWeaponSkill();
    const skill = actor.items.find(i =>
      isActiveSkillItem(i) && (i.system.rating ?? 0) > 0 &&
      (i.name === skillName || i.name.includes(skillName))
    );
    if (skill) {
      const base = skill.system.rating ?? 0;
      const sp   = SR3EItem.matchSpec(skill, this.name);
      const pool = base + (sp?.level ?? 0);
      return {
        pool,
        labelSuffix: sp ? ` (${skill.name} ${base} (${pool}) — ${sp.name})` : ` (${skill.name} ${base})`,
        defTnMod: 0, allowPool: true, poolCap: pool, capWhy: `skill rating ${pool} (SR3 p.43)`,
      };
    }
    const def = await SR3EItem.promptDefaultChoice(actor, {
      linkedAttr: this._getDefaultAttribute(),
      message:    `No <strong>${skillName}</strong> skill — choose how to default:`,
      baseTN,
      skillName,
    });
    if (!def) return null;
    return {
      pool: def.pool, labelSuffix: ` — ${def.label}`, defTnMod: def.tnMod,
      allowPool: def.allowPool, poolCap: def.poolCap ?? 0, capWhy: `½ the default skill = ${def.poolCap ?? 0} (SR3 p.85)`,
    };
  }

  /* ── Shared pool rows for roll dialogs: Combat Pool dice + extra Karma Pool dice ─────── */

  /**
   * info = { allowPool, poolCap, capWhy, karmaCap, noCombat }. Combat Pool is offered when
   * allowPool and dice are available; Karma when the actor has Karma Pool left.
   */
  static _poolRowsHtml(actor, info = {}) {
    const combatAvail = info.noCombat ? 0 : (actor?.system?.derived?.availableCombatPool ?? 0);
    const karmaAvail  = actor?.availableKarma ?? 0;
    const showCombat  = !!info.allowPool && combatAvail > 0;
    const rows = [];
    if (showCombat) {
      rows.push(`
        <div style="margin-bottom:6px">
          <label>⚔ Combat Pool dice:
            <input type="number" id="sr-combat-dice" value="0" min="0" max="${combatAvail}" style="width:50px;margin-left:8px"/>
          </label>
          <div style="font-size:11px;color:var(--sr-muted);margin-top:2px">${combatAvail} available · rules maximum ${info.poolCap ?? combatAvail} (${info.capWhy ?? 'skill rating, SR3 p.43'}). Going over warns.</div>
        </div>`);
    } else if (!info.noCombat && info.allowPool === false && combatAvail > 0) {
      rows.push(`<div style="font-size:11px;color:var(--sr-amber);margin-bottom:6px">⚔ No Combat Pool when defaulting to an attribute (SR3 p.85).</div>`);
    }
    if (karmaAvail > 0) {
      rows.push(`
        <div>
          <label>🍀 Extra Karma dice:
            <input type="number" id="sr-karma-dice" value="0" min="0" max="${info.karmaCap ?? 30}" data-avail="${karmaAvail}" data-cap="${info.karmaCap ?? ''}" style="width:50px;margin-left:8px"/>
          </label>
          <div id="sr-karma-cost" style="font-size:11px;color:var(--sr-muted);margin-top:2px">1 Karma for the first die, 2 more for the second, and so on · ${karmaAvail} Karma Pool left${info.karmaCap != null ? ` · max ${info.karmaCap} dice` : ''} (SR3 p.246).</div>
        </div>`);
    }
    if (!rows.length) return '';
    return `<div class="sr-pool-rows" style="margin-bottom:10px;padding:8px;background:var(--sr-surface);border:1px solid var(--sr-border);border-radius:var(--r)">${rows.join('')}</div>`;
  }

  /**
   * Live Karma-cost readout for _poolRowsHtml. Returns the hook id, or null when the actor has
   * no Karma left (no field to wire). The hook removes itself once the dialog renders.
   */
  static _wirePoolRows(actor) {
    if (!((actor?.availableKarma ?? 0) > 0)) return null;
    const id = Hooks.on('renderDialogV2', (_app, html) => {
      const el = html?.querySelector ? html : html?.[0];
      const input = el?.querySelector?.('#sr-karma-dice');
      if (!input) return;
      Hooks.off('renderDialogV2', id);
      const out   = el.querySelector('#sr-karma-cost');
      const avail = parseInt(input.dataset.avail) || 0;
      const cap   = input.dataset.cap === '' ? null : parseInt(input.dataset.cap);
      const base  = out?.textContent ?? '';
      input.addEventListener('input', () => {
        const n = Math.max(0, parseInt(input.value) || 0);
        if (!out) return;
        if (!n) { out.textContent = base; out.style.color = 'var(--sr-muted)'; return; }
        const cost = n * (n + 1) / 2;
        const probs = [];
        if (cost > avail)            probs.push(`only ${avail} left`);
        if (cap != null && n > cap)  probs.push(`max ${cap} dice`);
        out.textContent  = `${n} ${n === 1 ? 'die' : 'dice'} cost ${cost} Karma${probs.length ? ` ⚠ ${probs.join(', ')}` : ''} (SR3 p.246).`;
        out.style.color  = probs.length ? 'var(--sr-amber)' : 'var(--sr-green)';
      });
    });
    return id;
  }

  /** Read _poolRowsHtml inputs. Warns (never blocks) past the Combat Pool maximum. */
  static _readPoolRows(el, actor, info = {}) {
    const combatAvail = actor?.system?.derived?.availableCombatPool ?? 0;
    let combatDice = Math.min(Math.max(0, parseInt(el.querySelector('#sr-combat-dice')?.value) || 0), combatAvail);
    if (combatDice > 0 && info.poolCap != null && combatDice > info.poolCap) {
      SR3EItem.ruleWarn(`${actor?.name ?? 'Attacker'} is adding ${combatDice} Combat Pool dice; the rules maximum is ${info.poolCap} (${info.capWhy ?? 'SR3 p.43'}).`);
    }
    const karmaDice = Math.max(0, parseInt(el.querySelector('#sr-karma-dice')?.value) || 0);
    return { combatDice, karmaDice };
  }

}
