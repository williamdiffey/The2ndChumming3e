// Shared multi-step flows for the browser specs: ranged attack → Defend → soak → assign, and melee.
import * as H from './harness.mjs';

/** A chat card's input value. */
export const cardInput = (page, msg, cls) =>
  page.locator(`#chat [data-message-id="${msg.id}"] ${cls}`).first().inputValue();

/**
 * `shooterId` fires `weapon` at `targetId`. `mode` picks a fire mode; `tn` / `combatDice` fill the
 * roll dialog. Returns the attack card.
 */
export async function fire(page, shooterId, targetId, { weapon = 'Ares Predator', faces, mode = null, tn = null, combatDice = 0 } = {}) {
  await H.rig(page, faces);
  const before = await H.messageCount(page);
  await H.start(page, (id, w) => game.actors.get(id).items.getName(w).rollWeapon(), shooterId, weapon);
  const sel = await H.dialog(page, 'Select Target');
  await sel.locator(`input[name="target-actor"][value="${targetId}"]`).check();
  await H.press(sel, 'Confirm');
  const fm = await H.dialog(page, 'Fire Mode');
  if (mode) await fm.locator(`input[name="sr-fire-mode"][value="${mode}"]`).check();
  await H.press(fm, 'Confirm Mode');
  const opts = await H.dialog(page, 'Weapon Roll Options');
  if (tn !== null) await opts.locator('#sr-tn').fill(String(tn));
  if (combatDice) await opts.locator('#sr-combat-dice').fill(String(combatDice));
  await H.press(opts, 'Roll');
  return H.nextMessage(page, before);
}

/** Click Defend on a card; dodge with `dice` (0 = no dodge). Returns the next card. */
export async function defend(page, msg, { dice = 0, faces = [] } = {}) {
  const before = await H.messageCount(page);
  await H.clickInMessage(page, msg.id, '.sr-defend-btn');
  const dlg = await H.dialog(page, 'Dodge');
  if (dice) {
    await dlg.locator('#dg-dice').fill(String(dice));
    await H.rig(page, faces);
    await H.press(dlg, 'Dodge');
  } else {
    await H.press(dlg, 'No dodge');
  }
  return H.nextMessage(page, before);
}

/** From a card with a soak button (or the soak card itself), roll the soak. Returns { soakCard, result }. */
export async function soak(page, msg, { faces, combatDice = 0 } = {}) {
  let card = msg;
  if (!/sr-soak-roll-btn/.test(card.html)) {
    const before = await H.messageCount(page);
    await H.clickInMessage(page, card.id, '.sr-soak-btn');
    card = await H.nextMessage(page, before);
  }
  if (combatDice) await page.locator(`#chat [data-message-id="${card.id}"] .sr-soak-cpool`).first().fill(String(combatDice));
  await H.rig(page, faces);
  const before = await H.messageCount(page);
  await H.clickInMessage(page, card.id, '.sr-soak-roll-btn');
  return { soakCard: card, result: await H.nextMessage(page, before) };
}

/** Click Assign Damage on a card. Returns the next card (e.g. Knockdown), or null if none posts. */
export async function assign(page, msg) {
  const before = await H.messageCount(page);
  await H.clickInMessage(page, msg.id, '.sr-assign-damage-btn');
  try { return await H.nextMessage(page, before, { timeout: 3_000 }); } catch { return null; }
}

/** `atkId` attacks `defId` in melee with its equipped weapon (or unarmed). Returns the boxing card. */
export async function startMelee(page, atkId, defId) {
  const before = await H.messageCount(page);
  await H.start(page, id => {
    const a = game.actors.get(id);
    const w = a.items.get(a.system.equippedMelee ?? '');
    return w ? w.rollMelee() : game.sr3e.SR3EItem.rollMeleeAttack(a, game.sr3e.SR3EItem._unarmedWeapon());
  }, atkId);
  const sel = await H.dialog(page, 'Select Target');
  await sel.locator(`input[name="target-actor"][value="${defId}"]`).check();
  await H.press(sel, 'Confirm');
  await H.press(await H.dialog(page, 'Called Shot'), 'Confirm');
  return H.waitForMessage(page, /sr-melee-roll-btn/, { after: before });
}

/** Roll a boxing card (attacker's dice first, then the defender's). Returns the result card. */
export async function rollMelee(page, card, faces) {
  await H.rig(page, faces);
  const before = await H.messageCount(page);
  await H.clickInMessage(page, card.id, '.sr-melee-roll-btn');
  return H.waitForMessage(page, /Result/, { after: before });   // case-sensitive: not 'sr-roll-result'
}
