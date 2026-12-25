/**
 * SR3ESurprise — Surprise Test GM tool (SR3 p.109).
 *
 * Every participant rolls Reaction vs TN 4 (−2 for ambushers lying in wait with a delayed
 * action; other GM modifiers allowed). Each character's successes are compared with each
 * opponent's individually:
 *   - more successes than an opponent      → can act against that opponent;
 *   - the same or fewer                     → can't act against, impede or react to them, and
 *                                             can't use Combat Pool to defend against them;
 *   - fewer than EVERY opponent             → completely surprised: no actions at all,
 *                                             including Free Actions.
 *
 * The result is stored in the hidden world setting `surpriseState` (written by the GM, read by
 * every client) so the Defend dialog and melee card can warn when a surprised defender adds
 * Combat Pool against the opponent who surprised them. It clears with the card's Clear button,
 * a new Surprise Test, or a new combat round.
 * Like the rest of the system, nothing is blocked: the GM decides.
 */
export class SR3ESurprise {

  static SETTING = 'surpriseState';

  static registerSettings() {
    game.settings.register('The2ndChumming3e', SR3ESurprise.SETTING, {
      scope: 'world', config: false, type: Object, default: { pairs: [] },
    });
  }

  /** True when `defenderId` rolled the same or fewer successes than `attackerId`. */
  static isSurprisedBy(defenderId, attackerId) {
    try {
      const st = game.settings.get('The2ndChumming3e', SR3ESurprise.SETTING);
      return (st?.pairs ?? []).includes(`${defenderId}|${attackerId}`);
    } catch { return false; }
  }

  static async clear() {
    if (!game.user.isGM) return;
    await game.settings.set('The2ndChumming3e', SR3ESurprise.SETTING, { pairs: [] });
  }

  static _d6() {
    return Math.ceil(CONFIG.Dice.randomUniform() * 6) || 6;
  }

  /** Roll `pool` dice vs `tn` with the Rule of Six resolved silently. */
  static _successes(pool, tn) {
    let hits = 0, ones = 0;
    for (let i = 0; i < pool; i++) {
      let roll  = SR3ESurprise._d6();
      let total = roll;
      if (roll === 1) ones++;
      while (roll === 6 && total < tn) { roll = SR3ESurprise._d6(); total += roll; }
      if (total >= tn) hits++;
    }
    return { hits, ruleOfOne: pool > 0 && ones === pool };
  }

  static _candidates() {
    const live = a => (a.type === 'character' || a.type === 'npc') && game.sr3e.isLiveActor(a);
    const fromCombat = game.combat?.combatants?.map(c => c.actor).filter(a => a && live(a)) ?? [];
    const fromScene  = canvas?.scene ? (canvas.tokens?.placeables ?? []).map(t => t.actor).filter(a => a && live(a)) : [];
    const pool = fromCombat.length ? fromCombat : fromScene.length ? fromScene : game.actors.filter(live);
    return [...new Map(pool.map(a => [a.id, a])).values()];
  }

  static async open() {
    const actors = SR3ESurprise._candidates();
    if (actors.length < 2) { ui.notifications.warn('Surprise Test: need at least two characters (combatants, scene tokens or actors).'); return; }

    const rows = actors.map(a => {
      const side = a.hasPlayerOwner ? 'A' : 'B';
      return `
        <tr class="sp-row" data-id="${a.id}">
          <td><input type="checkbox" class="sp-in" checked/></td>
          <td style="text-align:left">${a.name}</td>
          <td>${a.system.attributes?.reaction?.value ?? 0}</td>
          <td><select class="sp-side"><option value="A" ${side === 'A' ? 'selected' : ''}>A</option><option value="B" ${side === 'B' ? 'selected' : ''}>B</option></select></td>
          <td><input type="checkbox" class="sp-amb" title="Lying in wait with a delayed action: −2 TN (SR3 p.109)"/></td>
          <td><input type="number" class="sp-mod" value="0" style="width:44px"/></td>
        </tr>`;
    }).join('');

    let picked = null;
    await foundry.applications.api.DialogV2.wait({
      window: { title: 'Surprise Test (SR3 p.109)' },
      position: { width: 520 },
      content: `
        <p style="font-size:12px;margin:0 0 6px">Everyone rolls <strong>Reaction vs TN 4</strong>. Ambushers with a delayed action get −2. Use the modifier column for terrain, camouflage and so on. Wound and sustaining modifiers are added automatically.</p>
        <table style="width:100%;font-size:12px;text-align:center">
          <thead><tr><th>In</th><th style="text-align:left">Character</th><th>REA</th><th>Side</th><th>Ambusher</th><th>TN mod</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <label style="font-size:12px;display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="sp-physical"${game.sr3e.SR3EActor.physicalMode() ? ' checked' : ''}/> Physical dice (enter successes by hand)</label>`,
      buttons: [
        { label: 'Roll Surprise', action: 'roll', default: true, callback: (_e, _b, d) => {
          const el = d.element;
          picked = {
            physical: el.querySelector('#sp-physical')?.checked ?? false,
            rows: [...el.querySelectorAll('.sp-row')].filter(r => r.querySelector('.sp-in')?.checked).map(r => ({
              id:   r.dataset.id,
              side: r.querySelector('.sp-side')?.value ?? 'A',
              amb:  r.querySelector('.sp-amb')?.checked ?? false,
              mod:  parseInt(r.querySelector('.sp-mod')?.value) || 0,
            })),
          };
        } },
        { label: 'Cancel', action: 'cancel' },
      ],
    });
    if (!picked) return;
    const sides = new Set(picked.rows.map(r => r.side));
    if (picked.rows.length < 2 || sides.size < 2) { ui.notifications.warn('Surprise Test: put at least one character on each side.'); return; }

    const SR3EActor = game.sr3e.SR3EActor;
    const results = [];
    for (const r of picked.rows) {
      const a    = game.actors.get(r.id);
      if (!a) continue;
      const pool = Math.max(0, a.system.attributes?.reaction?.value ?? 0);
      const wm   = -(a.system.woundMod ?? 0);
      const tn   = Math.max(2, 4 - (r.amb ? 2 : 0) + r.mod + wm + SR3EActor.sustainMod(a));
      let hits, ruleOfOne = false;
      if (picked.physical) {
        hits = await SR3EActor._promptPhysicalSuccesses(pool, tn, `Surprise: ${a.name} (Reaction)`);
        if (hits === null) return;
      } else {
        ({ hits, ruleOfOne } = SR3ESurprise._successes(pool, tn));
      }
      results.push({ id: a.id, name: a.name, side: r.side, pool, tn, hits, amb: r.amb, ruleOfOne });
    }

    // Pairwise comparison.
    const surprisedBy = new Set();
    const lines = results.map(x => {
      const opps     = results.filter(o => o.side !== x.side);
      const canAct   = opps.filter(o => x.hits > o.hits);
      const blocked  = opps.filter(o => x.hits <= o.hits);
      blocked.forEach(o => surprisedBy.add(`${x.id}|${o.id}`));
      const complete = opps.length > 0 && opps.every(o => o.hits > x.hits);
      let verdict;
      if (complete)            verdict = `<span style="color:var(--sr-red)"><strong>Completely surprised</strong>: no actions at all, including Free Actions.</span>`;
      else if (!blocked.length) verdict = `<span style="color:var(--sr-green)">Can act against everyone.</span>`;
      else verdict = `Can act against: ${canAct.map(o => o.name).join(', ') || 'nobody'}. <span style="color:var(--sr-amber)">Surprised by: ${blocked.map(o => o.name).join(', ')}</span> (no actions against or reactions to them, no Combat Pool to defend against them).`;
      return `<tr>
        <td style="text-align:left">${x.name}${x.amb ? ' 🎯' : ''}</td><td>${x.side}</td>
        <td>${x.pool} vs ${x.tn}</td><td><strong>${x.hits}</strong>${x.ruleOfOne ? ' ⚠' : ''}</td>
        <td style="text-align:left;font-size:11px">${verdict}</td></tr>`;
    }).join('');
    await game.settings.set('The2ndChumming3e', SR3ESurprise.SETTING, { pairs: [...surprisedBy] });

    await ChatMessage.create({
      speaker: { alias: 'Surprise Test' },
      content: `
        <div class="sr-roll-card">
          <div class="sr-roll-header">⚡ Surprise Test (SR3 p.109)</div>
          <table style="width:100%;font-size:12px;text-align:center">
            <thead><tr><th style="text-align:left">Character</th><th>Side</th><th>Dice vs TN</th><th>Hits</th><th>Result</th></tr></thead>
            <tbody>${lines}</tbody>
          </table>
          <div class="sr-roll-meta" style="font-size:11px">🎯 = ambusher (−2 TN). Limits apply to each character's current action, or their next action if the current one isn't theirs. Resolve surprise before any actions in the Combat Phase. Characters can still do things not aimed at the opponent, such as dropping prone or readying (not firing) a weapon.</div>
          <div class="sr-soak-action"><button class="sr-surprise-clear-btn">🧹 Clear surprise</button></div>
        </div>`,
      style: CONST.CHAT_MESSAGE_STYLES.OTHER,
    });
  }
}
