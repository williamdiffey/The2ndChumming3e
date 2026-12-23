import { isActiveSkillItem } from '../config.js';
/**
 * SR3ESpiritSummoning
 *
 * Handles the full conjuring flow:
 *   1. openSummonDialog(conjurerActor, spiritTypeKey?)
 *      → choose spirit type, force, services → roll Conjuring vs TN=Force (Rule of Six)
 *   2. On final wave: "Confirm Summoning" button (creates spirit actor) + Resist Drain button
 *   3. confirmSummoning(payload)  — static, called from chat button handler in sr3e.js
 *
 * Dismiss a spirit manually:
 *   SR3ESpiritSummoning.dismissSpirit(spiritActor)
 */

// ---------------------------------------------------------------------------
// Spirit definitions
// ---------------------------------------------------------------------------

// SR3 spirit tables (SR3 pp.266–268, book pages). C, I, W = Force; Essence = (F)A;
// Magic = Force. `init` = the PHYSICAL Initiative bonus (Force + init + 1D6);
// astral Initiative is always Force + 20 + 1D6.
const ROW = (b, q, s, r, init) => (F) => ({
  body: Math.max(1, F + b), quickness: Math.max(1, F + q), strength: Math.max(1, F + s),
  charisma: F, intelligence: F, willpower: F, essence: F, magic: F,
  reaction: Math.max(1, F + r),
  initiative: F + init,            // physical: + 1D6
  astralInitiative: F + 20,        // astral:   + 1D6
});

// One entry per stat block. `move` = the (xN) after Quickness: movement multiplier.
// `attack(F)` = the physical attack from the "Attacks:" line, or null ("As Powers").
const ATK = (mod, level, opts = {}) => (F) => ({ power: Math.max(1, F + mod), level, ...opts });
const CLASSES = {
  earth:  { stats: ROW(+4, -2, +4, -2, 8),  move: 2, attack: ATK(+4, 'S', { reach: 1 }) },   // Earth elemental
  fire:   { stats: ROW(+1, +2, -2, +1, 11), move: 3, attack: ATK(-2, 'M') },                 // Fire elemental
  water:  { stats: ROW(+2,  0,  0, +1, 11), move: 2, attack: ATK( 0, 'S', { stun: true }) }, // Water elemental
  air:    { stats: ROW(-2, +3, -3, +2, 12), move: 4, attack: null },                         // Air elemental: "As Powers"
  man:    { stats: ROW(+1, +2, -2, +1, 11), move: 3, attack: ATK(-2, 'M') },                 // Spirits of Man
  land:   { stats: ROW(+4, -2, +4, -2, 8),  move: 2, attack: ATK(+4, 'S') },                 // Spirits of the Land
  sky:    { stats: ROW(-2, +3, -3, +2, 12), move: 4, attack: ATK(-3, 'M', { stun: true }) }, // Spirits of the Sky
  waters: { stats: ROW(+2,  0,  0, -1, 9),  move: 2, attack: ATK( 0, 'S', { stun: true }) }, // Spirits of the Waters
};

// Innate Spell power (SR3 p.264): cast as if Sorcery and Force = Essence; no Drain
// unless sustained. Both book innate spells are elemental manipulations.
const INNATE = {
  Flamethrower:    { category: 'Manipulation', type: 'Physical', range: 'LOS', target: '4', elemental: true, damage: 'M', bookPage: 'SR3 p.197' },
  'Lightning Bolt': { category: 'Manipulation', type: 'Physical', range: 'LOS', target: '4', elemental: true, damage: 'M', bookPage: 'SR3 p.197' },
};

// Powers, weaknesses and innate spells exactly as printed (SR3 pp.266–268).
// Every spirit here has Materialization, which brings Immunity to Normal Weapons
// (2 × Essence, SR3 p.264): it's added from that power, not listed separately.
const S = (label, category, cls, powers, extra = {}) => ({ label, category, cls, stats: CLASSES[cls].stats, powers, ...extra });
export const SPIRIT_TYPES = {
  // ---- Elementals (SR3 p.266) ---------------------------------------------
  air_elemental:   S('Air Elemental',   'elemental', 'air',
    ['Engulf', 'Materialization', 'Movement', 'Noxious Breath', 'Psychokinesis'],
    { weaknesses: ['Can be confined by airtight seals', 'Vulnerability (Earth)'] }),
  earth_elemental: S('Earth Elemental', 'elemental', 'earth',
    ['Engulf', 'Materialization', 'Movement'],
    { weaknesses: ['Vulnerability (Air)'] }),
  fire_elemental:  S('Fire Elemental',  'elemental', 'fire',
    ['Engulf', 'Flame Aura', 'Guard', 'Materialization', 'Innate Spell (Flamethrower)'],
    { weaknesses: ['Vulnerability (Water)'], innate: 'Flamethrower' }),
  water_elemental: S('Water Elemental', 'elemental', 'water',
    ['Engulf', 'Materialization', 'Movement'],
    { weaknesses: ['Vulnerability (Fire)'] }),

  // ---- Nature Spirits (SR3 pp.267–268) -----------------------------------
  city_spirit:     S('City Spirit',     'nature', 'man',  ['Accident', 'Concealment', 'Confusion', 'Fear', 'Guard', 'Materialization', 'Search'], { domain: 'Urban' }),
  field_spirit:    S('Field Spirit',    'nature', 'man',  ['Accident', 'Concealment', 'Guard', 'Materialization', 'Search'], { domain: 'Fields' }),
  hearth_spirit:   S('Hearth Spirit',   'nature', 'man',  ['Accident', 'Concealment', 'Confusion', 'Guard', 'Materialization', 'Search'], { domain: 'Hearth' }),
  desert_spirit:   S('Desert Spirit',   'nature', 'land', ['Concealment', 'Guard', 'Materialization', 'Movement', 'Search'], { domain: 'Desert' }),
  forest_spirit:   S('Forest Spirit',   'nature', 'land', ['Accident', 'Concealment', 'Confusion', 'Fear', 'Guard', 'Materialization'], { domain: 'Forest' }),
  mountain_spirit: S('Mountain Spirit', 'nature', 'land', ['Accident', 'Concealment', 'Guard', 'Materialization', 'Movement', 'Search'], { domain: 'Mountain' }),
  prairie_spirit:  S('Prairie Spirit',  'nature', 'land', ['Accident', 'Concealment', 'Guard', 'Materialization', 'Movement', 'Search'], { domain: 'Prairie' }),
  mist_spirit:     S('Mist Spirit',     'nature', 'sky',  ['Accident', 'Concealment', 'Confusion', 'Guard', 'Materialization', 'Movement'], { domain: 'Sky' }),
  storm_spirit:    S('Storm Spirit',    'nature', 'sky',  ['Concealment', 'Confusion', 'Fear', 'Materialization', 'Innate Spell (Lightning Bolt)'], { domain: 'Sky', innate: 'Lightning Bolt' }),
  // Wind spirits may only attack with powers, not physically (SR3 p.267).
  wind_spirit:     S('Wind Spirit',     'nature', 'sky',  ['Accident', 'Confusion', 'Guard', 'Materialization', 'Movement', 'Search'], { domain: 'Sky', noPhysicalAttack: true }),
  lake_spirit:     S('Lake Spirit',     'nature', 'waters', ['Accident', 'Engulf', 'Fear', 'Guard', 'Materialization', 'Movement', 'Search'], { domain: 'Waters' }),
  river_spirit:    S('River Spirit',    'nature', 'waters', ['Accident', 'Concealment', 'Engulf', 'Fear', 'Guard', 'Materialization', 'Movement', 'Search'], { domain: 'Waters' }),
  sea_spirit:      S('Sea Spirit',      'nature', 'waters', ['Accident', 'Concealment', 'Confusion', 'Engulf', 'Fear', 'Guard', 'Materialization', 'Movement', 'Search'], { domain: 'Waters' }),
  swamp_spirit:    S('Swamp Spirit',    'nature', 'waters', ['Accident', 'Binding', 'Concealment', 'Confusion', 'Engulf', 'Fear', 'Guard', 'Materialization', 'Movement', 'Search'], { domain: 'Waters' }),
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export class SR3ESpiritSummoning {

  /**
   * Open the summoning dialog for a given conjurer.
   * @param {Actor}  conjurer
   * @param {string} [defaultSpiritType]  Pre-select this spirit type key.
   */
  static async openSummonDialog(conjurer, defaultSpiritType = 'earth_elemental') {
    const magicBase      = conjurer.system?.attributes?.magic?.base ?? 0;
    const charisma       = conjurer.system?.attributes?.charisma?.base ?? conjurer.system?.attributes?.charisma?.value ?? 1;
    const conjuringSkill = SR3ESpiritSummoning._getConjuringRating(conjurer);
    const maxHold        = Math.max(0, conjuringSkill - 1);   // keep ≥1 die for the Conjuring Test
    const drainName      = { L: 'Light', M: 'Moderate', S: 'Serious', D: 'Deadly' };

    const elementalOptions = Object.entries(SPIRIT_TYPES)
      .filter(([, v]) => v.category === 'elemental')
      .map(([k, v]) => `<option value="${k}" ${k === defaultSpiritType ? 'selected' : ''}>${v.label}</option>`)
      .join('');

    const natureOptions = Object.entries(SPIRIT_TYPES)
      .filter(([, v]) => v.category === 'nature')
      .map(([k, v]) => `<option value="${k}" ${k === defaultSpiritType ? 'selected' : ''}>${v.label} — ${v.domain}</option>`)
      .join('');

    const holdBackField = maxHold > 0
      ? `<div style="display:grid; grid-template-columns:130px 70px 1fr; align-items:center; gap:6px;">
           <label style="font-weight:bold;">Hold back dice</label>
           <input id="sr3e-summon-holdback" type="number" min="0" max="${maxHold}" value="0" />
           <span style="color:var(--color-text-dark-secondary,#888); font-size:0.85em;">saved for the Drain Resist (max ${maxHold})</span>
         </div>`
      : '';

    const content = `
      <div style="display:flex; flex-direction:column; gap:10px; padding:6px 2px;">
        <div style="display:grid; grid-template-columns:130px 1fr; align-items:center; gap:6px;">
          <label style="font-weight:bold;">Spirit Type</label>
          <select id="sr3e-spirit-type">
            <optgroup label="── Elementals ──">${elementalOptions}</optgroup>
            <optgroup label="── Nature Spirits ──">${natureOptions}</optgroup>
          </select>
        </div>
        <div style="display:grid; grid-template-columns:130px 70px 1fr; align-items:center; gap:6px;">
          <label style="font-weight:bold;">Force</label>
          <input id="sr3e-spirit-force" type="number" min="1" max="12" value="4" />
          <span style="color:var(--color-text-dark-secondary,#888); font-size:0.85em;">
            Conjuring skill: <b>${conjuringSkill}</b>
          </span>
        </div>
        ${holdBackField}
        <hr style="margin:2px 0;" />
        <div style="font-size:0.9em; color:var(--color-text-dark-secondary,#888);">
          Each success = one service the spirit owes (Conjuring Test vs TN = Force).
        </div>
        <div style="display:flex; justify-content:space-between; font-size:0.9em;">
          <span>Conjuring: <b>${conjuringSkill}</b> dice <span id="sr3e-conj-pool"></span> vs TN = Force</span>
          <span id="sr3e-drain-preview" style="color:#b44; font-weight:bold;">Drain: —</span>
        </div>
        <div id="sr3e-phys-warn" style="color:var(--sr-red,#c44); font-size:0.85em; display:none;">
          ⚠ Force &gt; Magic (${magicBase}) — Drain will be Physical!
        </div>
        <div style="font-size:0.8em; color:var(--color-text-dark-secondary,#888);">
          GM: totem modifiers &amp; spirit foci dice may be added to either test.
        </div>
      </div>
    `;

    let confirmed = false;
    let result    = {};

    await foundry.applications.api.DialogV2.wait({
      window: { title: `Summon Spirit — ${conjurer.name}` },
      content,
      render: (event, dialog) => {
        const el       = dialog.element;
        const forceIn  = el.querySelector('#sr3e-spirit-force');
        const holdIn   = el.querySelector('#sr3e-summon-holdback');
        const drainLbl = el.querySelector('#sr3e-drain-preview');
        const physWarn = el.querySelector('#sr3e-phys-warn');
        const poolSpan = el.querySelector('#sr3e-conj-pool');
        const refresh  = () => {
          const f      = parseInt(forceIn.value) || 0;
          const held   = Math.min(maxHold, Math.max(0, parseInt(holdIn?.value) || 0));
          const lvl    = SR3ESpiritSummoning._conjuringDrainLevel(f, charisma);
          const isPhys = f > magicBase;
          drainLbl.textContent = `Drain: ${drainName[lvl]} ${isPhys ? 'Physical' : 'Stun'} (TN ${Math.max(2, f)})`;
          if (physWarn) physWarn.style.display = isPhys ? '' : 'none';
          if (poolSpan) poolSpan.textContent = held > 0 ? `(− ${held} held = ${Math.max(1, conjuringSkill - held)})` : '';
        };
        forceIn.addEventListener('input', refresh);
        holdIn?.addEventListener('input', refresh);
        refresh();
      },
      buttons: [
        {
          label:   'Summon',
          icon:    '<i class="fas fa-hat-wizard"></i>',
          action:  'confirm',
          default: true,
          callback: (_e, _b, dialog) => {
            const el = dialog.element;
            confirmed       = true;
            result.typeKey  = el.querySelector('#sr3e-spirit-type').value;
            result.force    = Math.max(1, parseInt(el.querySelector('#sr3e-spirit-force').value) || 1);
            result.heldBack = Math.min(maxHold, Math.max(0, parseInt(el.querySelector('#sr3e-summon-holdback')?.value ?? '0') || 0));
          },
        },
        { label: 'Cancel', action: 'cancel' },
      ],
    });

    if (!confirmed) return;

    const spiritDef = SPIRIT_TYPES[result.typeKey];
    if (!spiritDef) { ui.notifications.error(`Unknown spirit type: ${result.typeKey}`); return; }

    const { force, heldBack, typeKey } = result;

    // SR3 p.188: a magician can't conjure a spirit with a Force higher than twice their Magic.
    if (force > 2 * magicBase) {
      game.sr3e.SR3EItem.ruleWarn(`${conjurer.name} is conjuring at Force ${force}, but the limit is 2 × Magic = ${2 * magicBase} (SR3 p.188).`);
    }

    // Conjuring Test dice = Conjuring skill minus dice held back for the Drain Resistance.
    const pool = Math.max(0, conjuringSkill - heldBack);
    if (pool < 1) { ui.notifications.warn(`${conjurer.name}: no Conjuring dice left to roll — hold back fewer.`); return; }

    const drainIsPhysical = force > magicBase;
    const drainLevel      = SR3ESpiritSummoning._conjuringDrainLevel(force, charisma);

    await conjurer.rollPool(
      pool,
      force,
      `🌀 ${conjurer.name} — Conjure ${spiritDef.label} [F${force}]`,
      {
        isConjuringRoll:  true,
        conjuringContext: {
          conjurerActorId: conjurer.id,
          spiritTypeKey:   typeKey,
          spiritLabel:     spiritDef.label,
          force,
          drainIsPhysical,
          drainLevel,        // from the Force-vs-Charisma table
          heldBack,          // added to Charisma on the Drain Resistance Test
        },
      }
    );
  }

  // ---------------------------------------------------------------------------
  // Called from chat button: create the spirit actor in the world.
  // payload: { conjurerActorId, spiritTypeKey, force, services }
  // ---------------------------------------------------------------------------
  static async confirmSummoning(payload) {
    const { conjurerActorId, spiritTypeKey, force, services } = payload;
    const conjurer  = game.actors.get(conjurerActorId);
    const spiritDef = SPIRIT_TYPES[spiritTypeKey];
    if (!spiritDef) { ui.notifications.error(`Unknown spirit type: ${spiritTypeKey}`); return; }

    const spiritActor = await SR3ESpiritSummoning._createSpiritActor(conjurer, spiritDef, force, services);

    // Only join a fight that's already running — never start/activate combat from a summon.
    if (game.combat?.started) {
      await SR3ESpiritSummoning._addSpiritToCombat(spiritActor, force, spiritDef);
    }

    ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor: conjurer }),
      content: `
        ✅ <b>${conjurer?.name ?? 'Conjurer'}</b> successfully summoned a <b>${spiritDef.label}</b> (Force ${force}). It is bound for <b>${services} service${services !== 1 ? 's' : ''}</b>.<br>
        <i>Powers: ${spiritDef.powers.join(', ')}.</i>${spiritDef.weaknesses?.length ? `<br><i>Weaknesses: ${spiritDef.weaknesses.join('; ')}.</i>` : ''}
      `,
    });
  }

  /** Stat block written into a new spirit's Notes (SR3 pp.263–268). */
  static _spiritNotes(spiritDef, force, stats, attack) {
    const move = CLASSES[spiritDef.cls]?.move ?? 1;
    let atk;
    if (spiritDef.noPhysicalAttack) atk = 'Only with powers, not physically (SR3 p.267).';
    else if (!attack)                atk = 'As Powers.';
    else atk = `${attack.power}${attack.level}${attack.stun ? ' Stun' : ''}${attack.reach ? `, +${attack.reach} Reach` : ''}`
             + (spiritDef.powers.includes('Flame Aura') ? ' (+2 Power with Flame Aura active)' : '');
    const lines = [
      `<p><strong>${spiritDef.label}, Force ${force}</strong>${spiritDef.domain ? ` · Domain: ${spiritDef.domain}` : ''}</p>`,
      `<p><strong>Attacks:</strong> ${atk}${attack ? ' Rolled with Reaction (SR3 p.265).' : ''}</p>`,
      `<p><strong>Powers:</strong> ${spiritDef.powers.join(', ')}</p>`,
    ];
    if (spiritDef.weaknesses?.length) lines.push(`<p><strong>Weaknesses:</strong> ${spiritDef.weaknesses.join('; ')}</p>`);
    lines.push(`<p><strong>Movement:</strong> walk ${stats.quickness} m, run ${stats.quickness * move} m per Combat Turn (Running Modifier ×${move}, SR3 p.108).</p>`);
    if (spiritDef.powers.includes('Engulf')) {
      lines.push(`<p><strong>Engulf:</strong> a melee attack rolled with Quickness instead of Reaction; the target must counterattack to avoid it. Escape: Strength vs the spirit's Force, Opposed (SR3 p.263).</p>`);
    }
    if (spiritDef.powers.includes('Materialization')) {
      lines.push(`<p><strong>Immunity to Normal Weapons</strong> (from Materialization): Armor ${stats.essence * 2}; attacks with Power ${stats.essence * 2} or less have no effect. Doesn't stop combat spells or weapon foci (SR3 p.264).</p>`);
    }
    if (spiritDef.innate) {
      lines.push(`<p><strong>Innate Spell (${spiritDef.innate}):</strong> cast from the Magic tab. Sorcery and Force = Essence ${stats.essence}; no Drain unless sustained, then Drain (Essence)S (SR3 p.264).</p>`);
    }
    lines.push(`<p><strong>Astral Combat Pool:</strong> Force × 1.5 = ${Math.floor(force * 1.5)} (SR3 p.266).</p>`);
    return lines.join('\n');
  }

  // ---------------------------------------------------------------------------
  // Create a temporary world Actor for the spirit.
  // ---------------------------------------------------------------------------
  static async _createSpiritActor(conjurer, spiritDef, force, services) {
    const stats = spiritDef.stats(force);

    const spirit = await Actor.create({
      name:   `${spiritDef.label} F${force} [${conjurer?.name ?? '?'}]`,
      type:   'character',
      img:    'icons/svg/aura.svg',
      system: {
        attributes: {
          body:         { value: stats.body,         base: stats.body },
          quickness:    { value: stats.quickness,    base: stats.quickness },
          strength:     { value: stats.strength,     base: stats.strength },
          charisma:     { value: stats.charisma,     base: stats.charisma },
          intelligence: { value: stats.intelligence, base: stats.intelligence },
          willpower:    { value: stats.willpower,    base: stats.willpower },
          essence:      { value: stats.essence,      base: stats.essence },
          magic:        { value: stats.magic,        base: stats.magic },
          reaction:     { value: stats.reaction,     base: stats.reaction },
        },
      },
      flags: {
        The2ndChumming3e: {
          isSpirit:       true,
          spiritType:     spiritDef.category === 'elemental' ? 'elemental' : 'nature',
          spiritTypeKey:  Object.keys(SPIRIT_TYPES).find(k => SPIRIT_TYPES[k] === spiritDef),
          spiritLabel:    spiritDef.label,
          spiritCategory: spiritDef.category,
          force,
          services,
          conjurerId:     conjurer?.id ?? null,
          powers:         spiritDef.powers,
          weaknesses:     spiritDef.weaknesses ?? [],
          movement:       CLASSES[spiritDef.cls]?.move ?? 1,
          initPhysical:   stats.initiative,        // Force + n (+1D6)
          initAstral:     stats.astralInitiative,  // Force + 20 (+1D6)
          // Materialization brings Immunity to Normal Weapons: Armor 2 × Essence (SR3 p.264).
          armorNormal:    spiritDef.powers.includes('Materialization') ? stats.essence * 2 : 0,
        },
      },
    });

    // Give the spirit its book attack and innate spell as real items, so they work
    // through the normal melee and spellcasting flows, and a stat block in its Notes.
    const items  = [];
    const attack = spiritDef.noPhysicalAttack ? null : CLASSES[spiritDef.cls]?.attack?.(force);
    if (attack) {
      const flameAura = spiritDef.powers.includes('Flame Aura');
      items.push({
        name: `${spiritDef.label} attack`,
        type: 'melee',
        system: {
          category: 'UNA',
          reach:    attack.reach ?? 0,
          damage:   `${attack.power}${attack.level}${attack.stun ? ' Stun' : ''}`,
          notes:    `Book attack, SR3 pp.266–268.${flameAura ? ' Flame Aura adds +2 Power while it is active (SR3 p.263).' : ''}`,
        },
      });
    }
    if (spiritDef.innate && INNATE[spiritDef.innate]) {
      items.push({
        name: `${spiritDef.innate} (innate)`,
        type: 'spell',
        system: { ...INNATE[spiritDef.innate], duration: 'Instant', drain: '' },
        flags: { The2ndChumming3e: { innate: true } },
      });
    }
    let created = [];
    if (items.length) {
      try { created = await spirit.createEmbeddedDocuments('Item', items); }
      catch (err) { console.error('SR3E | Could not give the spirit its attack/innate spell:', err); }
    }
    const atkItem = created.find(i => i.type === 'melee');
    await spirit.update({
      'system.equippedMelee': atkItem?.id ?? '',
      'system.notes': SR3ESpiritSummoning._spiritNotes(spiritDef, force, stats, attack),
    });

    ui.notifications.info(`${spirit.name} created with ${services} service(s).`);
    return spirit;
  }

  // ---------------------------------------------------------------------------
  // Add the spirit to active combat.
  // ---------------------------------------------------------------------------
  static async _addSpiritToCombat(spiritActor, force, spiritDef) {
    const combat = game.combat;
    if (!combat?.started) return;   // don't create/activate combat from a summon

    await combat.createEmbeddedDocuments('Combatant', [{ actorId: spiritActor.id, hidden: false }]);

    const initRoll  = await new Roll('1d6').evaluate();
    const baseInit  = spiritDef.stats(force).initiative;
    const initScore = baseInit + initRoll.total;

    const combatant = combat.combatants.find(c => c.actorId === spiritActor.id);
    if (!combatant) return;

    await combatant.update({
      initiative: initScore,
      flags: {
        The2ndChumming3e: {
          baseInitiative:    initScore,
          currentInitiative: initScore,
          passesRemaining:   Math.floor(initScore / 10) + 1,
          passNumber:        1,
          isSpirit:          true,
        },
      },
    });

    ui.notifications.info(`${spiritActor.name} enters combat (Initiative: ${initScore}).`);
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /** SR3 Conjuring Drain Level from Force vs the conjurer's Charisma:
   *  F ≤ ½C → Light, ≤ C → Moderate, ≤ 1.5C → Serious, else Deadly. */
  static _conjuringDrainLevel(force, charisma) {
    const C = Math.max(1, charisma);
    if (force <= Math.floor(C / 2))   return 'L';
    if (force <= C)                   return 'M';
    if (force <= Math.floor(C * 1.5)) return 'S';
    return 'D';
  }

  static _getConjuringRating(actor) {
    // Look for a skill item named "Conjuring" (case-insensitive)
    const skillItem = actor.items?.find(
      i => isActiveSkillItem(i) && i.name.toLowerCase() === 'conjuring'
    );
    if (skillItem) return skillItem.system?.rating ?? 0;
    // Fallback: legacy flat field
    return actor.system?.skills?.conjuring?.value ?? actor.system?.conjuring ?? 0;
  }

  // ---------------------------------------------------------------------------
  // Spend one service. Auto-dismisses at 0.
  // ---------------------------------------------------------------------------
  static async spendService(spiritActor) {
    const current = spiritActor.flags?.The2ndChumming3e?.services ?? 0;
    if (current <= 0) {
      ui.notifications.warn(`${spiritActor.name} has no services remaining.`);
      await SR3ESpiritSummoning.dismissSpirit(spiritActor);
      return;
    }
    const remaining = current - 1;
    await spiritActor.setFlag('The2ndChumming3e', 'services', remaining);
    ChatMessage.create({
      content: `<b>${spiritActor.name}</b> performs a service. <b>${remaining}</b> service(s) remaining.`,
    });
    if (remaining === 0) {
      ui.notifications.info(`${spiritActor.name} has fulfilled all services and departs.`);
      await SR3ESpiritSummoning.dismissSpirit(spiritActor);
    }
  }

  // ---------------------------------------------------------------------------
  // Dismiss / banish: remove from combat then delete.
  // ---------------------------------------------------------------------------
  static async dismissSpirit(spiritActor) {
    if (game.combat) {
      const combatant = game.combat.combatants.find(c => c.actorId === spiritActor.id);
      if (combatant) await game.combat.deleteEmbeddedDocuments('Combatant', [combatant.id]);
    }
    await spiritActor.delete();
    ui.notifications.info(`${spiritActor.name} has departed.`);
  }
}
