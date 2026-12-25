/**
 * SR3EPageRefs — hover page references on the system's buttons.
 *
 * One table maps buttons (sheet actions, chat-card buttons, GM tools, Token HUD, combat
 * tracker) to the book page that covers that action. `applyPageRefs(root)` adds the reference
 * to the element's Foundry tooltip (`data-tooltip`), keeping any existing hover text in front
 * ("Roll initiative — 📖 CR 100"). It is idempotent, so it can run on every render.
 *
 * Book codes (book page numbers, not PDF pages):
 *   CR = Shadowrun Third Edition core rules   CC = Cannon Companion
 *   MD = Matrix Defragged                      R3 = Rigger 3 Revised
 *
 * Entries are checked in order and the first match wins, so put sheet-specific entries
 * (with `within`) before general ones. `ref` may be { defragged, orthodox } for Matrix
 * actions, picked by the matrixRuleset setting.
 */

const A = name => `[data-action="${name}"]`;

export const PAGE_REFS = [
  // ── Vehicle sheet (before the general actions with the same names) ──────────
  { sel: A('rollWeapon'),         within: '.sr3e.vehicle', ref: 'CR 151–152' },   // vehicle gunnery
  { sel: A('rollMelee'),          within: '.sr3e.vehicle', ref: 'CR 143' },       // ramming
  { sel: A('damageBox'),          within: '.sr3e.vehicle', ref: 'CR 145–147' },
  { sel: A('applyDamage'),        within: '.sr3e.vehicle', ref: 'CR 145–149' },
  { sel: A('healDamage'),         within: '.sr3e.vehicle', ref: 'CR 149' },       // repairing vehicles
  { sel: A('drivingTest'),        ref: 'CR 134' },
  { sel: A('droneComprehension'), ref: 'CR 157' },
  { sel: A('setVcrMode'),         ref: 'CR 301' },
  { sel: A('setRcdMode'),         ref: 'CR 154' },
  { sel: A('setAutoMode'),        ref: 'CR 133' },
  { sel: A('signalBox'),          ref: 'R3 144–145' },
  { sel: A('signalInfil'),        ref: 'R3 37' },
  { sel: A('signalDamage'),       ref: 'R3 145' },
  { sel: A('recalcFootprint'),    ref: 'R3 137–138' },
  { sel: A('mijiAttack'),         ref: 'R3 38–40' },
  { sel: A('infiltrate'),         ref: 'R3 37' },
  { sel: A('detectInfiltration'), ref: 'R3 37' },
  { sel: A('advanceInfiltration'),ref: 'R3 37' },
  { sel: A('eccmRepair'),         ref: 'R3 145' },
  { sel: A('reduceFootprint'),    ref: 'R3 138' },

  // ── Ward sheet ───────────────────────────────────────────────────────────────
  { sel: A('damageBox'),          within: '.sr3e.ward', ref: 'CR 174' },
  { sel: A('attackWard'),         ref: 'CR 174' },
  { sel: A('foolWard'),           ref: 'CR 174' },
  { sel: A('redrawBoundary'),     ref: 'CR 174' },
  { sel: A('dispelWard'),         ref: 'CR 184' },

  // ── IC / Agent sheets ────────────────────────────────────────────────────────
  { sel: A('rollInit'),           within: '.ic-orthodox', ref: 'CR 223' },   // IC Initiative Table
  { sel: A('icDamageBox'),        within: '.ic-orthodox', ref: 'CR 226' },
  { sel: A('setHost') + ', ' + A('clearHost') + ', ' + A('openHost'), within: '.ic-orthodox', ref: 'CR 212' },
  { sel: A('rollAttack'),         within: '.ic-orthodox', ref: 'CR 222' },
  { sel: A('toggleProactive'),    ref: 'CR 212' },
  { sel: A('rollInit'),           within: '.sr3e.agent', ref: 'MD 36' },
  { sel: A('rollInit'),           within: '.sr3e.ic',    ref: 'MD 24' },
  { sel: A('rollAttack'),         within: '.sr3e.ic, .sr3e.agent', ref: 'MD 26' },
  { sel: A('woundBox'),           within: '.sr3e.ic, .sr3e.agent', ref: 'MD 12' },

  // ── Host sheets ──────────────────────────────────────────────────────────────
  { sel: A('setAlertLevel'),      ref: 'CR 211' },
  { sel: A('setSecCode'),         ref: 'CR 205' },
  { sel: A('addIC'),              ref: 'CR 212' },
  { sel: A('removeIC'),           ref: 'CR 212' },
  { sel: A('deployIC'),           ref: 'CR 212' },
  { sel: A('addTriggerStep'),     ref: 'CR 210' },
  { sel: A('generateTriggers'),   ref: 'CR 211, MTX 113–116' },
  { sel: A('nastySurprise'),      ref: 'MTX 116' },
  { sel: A('hostReset'),          ref: 'CR 212' },
  { sel: A('removeTriggerStep'),  ref: 'CR 210' },
  { sel: A('overwatchBox'),       ref: 'MD 23' },
  { sel: A('alertInc'),           ref: 'MD 25' },
  { sel: A('alertDec'),           ref: 'MD 25' },
  { sel: A('initSheaf'),          ref: 'MD 23' },
  { sel: A('seedPrompts'),        ref: 'MD 16' },
  { sel: A('initTopology'),       ref: 'MD 7–8' },
  { sel: A('addNode'),            ref: 'MD 7–8' },
  { sel: A('addPathway'),         ref: 'MD 8' },
  { sel: A('togglePathwayBlock'), ref: 'MD 8' },
  { sel: A('addIOPort'),          ref: 'MD 7' },
  { sel: A('assignIC'),           ref: 'MD 24' },
  { sel: A('deployStepIC'),       ref: 'MD 24' },
  { sel: A('addStockedIC'),       ref: 'MD 24' },
  { sel: A('deployICToEncounter'),ref: 'MD 24' },
  { sel: A('toggleTriggered'),    ref: 'MD 23' },
  { sel: A('addMark'),            ref: 'MD 7' },
  { sel: A('removeMark'),         ref: 'MD 7' },
  { sel: A('addAgent'),           ref: 'MD 34–37' },

  // ── Character / NPC sheet ────────────────────────────────────────────────────
  { sel: A('rollAttr'),           ref: 'CR 38' },
  { sel: A('rollSkill'),          ref: 'CR 91 (defaulting CR 84)' },
  { sel: A('rollWeapon'),         ref: 'CR 109' },
  { sel: A('rollMelee'),          ref: 'CR 120' },
  { sel: A('rollUnarmed'),        ref: 'CR 120' },
  { sel: A('rollInitiative'),     ref: 'CR 100' },
  { sel: A('woundBox'),           ref: 'CR 125–126' },
  { sel: A('equipArmor'),         ref: 'CR 283, 285' },
  { sel: A('equipMelee'),         ref: 'CR 120' },
  { sel: A('applyDamage'),        ref: 'CR 125' },
  { sel: A('healDamage'),         ref: 'CR 126' },
  { sel: A('rollSpell'),          ref: 'CR 181' },
  { sel: A('dispelSpell'),        ref: 'CR 184' },
  { sel: A('summonSpirit'),       ref: 'CR 184' },
  { sel: A('banishSpirit'),       ref: 'CR 189' },
  { sel: A('resetAllPools'),      ref: 'CR 43' },
  { sel: A('refreshKarmaPool'),   ref: 'CR 246' },
  { sel: A('rollAstralCombat'),   ref: 'CR 174' },
  { sel: A('toggleFocus'),        ref: 'CR 189–190' },
  { sel: A('toggleFocusActive'),  ref: 'CR 190' },
  { sel: A('rollAssensing'),      ref: 'CR 171' },
  { sel: A('castWard'),           ref: 'CR 174' },
  { sel: A('setAstralMode'),      ref: 'CR 171–172' },
  { sel: A('rollContested'),      ref: 'CR 39' },
  { sel: A('rollResistDamage'),   ref: 'CR 113' },
  { sel: A('toggleFullDefense'),  ref: 'CR 123' },
  { sel: A('resetRecoil'),        ref: 'CR 110' },
  { sel: A('reloadWeapon'),       ref: 'CR 117' },
  { sel: A('clearVCR'),           ref: 'CR 301' },
  { sel: A('createLinkVehicle'),  ref: 'CR 130' },
  { sel: A('toggleVehicleMode'),  ref: 'CR 154, 301' },
  { sel: A('ivisTest'),           ref: 'R3 96' },
  { sel: A('ivisSpend'),          ref: 'R3 96' },
  { sel: A('ivisClear'),          ref: 'R3 96' },
  { sel: A('awardKarma'),         ref: 'CR 242–244' },
  { sel: A('spendKarmaCalculator'), ref: 'CR 244–245' },
  // Matrix (ruleset-dependent)
  { sel: A('setMatrixMode'),      ref: { defragged: 'MD 10', orthodox: 'CR 200' } },
  { sel: A('equipCyberdeck'),     ref: { defragged: 'MD 13', orthodox: 'CR 206' } },
  { sel: A('refreshHackingPool'), ref: { defragged: 'MD 11', orthodox: 'CR 207' } },
  { sel: A('rollDumpshock'),      ref: { defragged: 'MD 27', orthodox: 'CR 227' } },
  { sel: A('rollCybercombat'),    ref: 'MD 26' },
  { sel: A('rollHackingAction'),  ref: 'MD 23' },
  { sel: A('rollProgram'),        ref: 'MD 29' },
  { sel: A('useNodePrompt'),      ref: 'MD 16' },
  { sel: A('addMatrixMark'),      ref: 'MD 7' },
  { sel: A('removeMatrixMark'),   ref: 'MD 7' },
  { sel: A('ejectSlot'),          ref: 'MD 14' },
  { sel: A('toggleBurnSlot'),     ref: 'MD 14' },
  { sel: A('rollSlotProgram'),    ref: 'MD 29' },
  { sel: A('setOrthoAlertLevel'), ref: 'CR 211' },
  { sel: A('setOrthoHost'),       ref: 'CR 203' },
  { sel: A('clearOrthoHost'),     ref: 'CR 217' },   // Graceful Logoff
  { sel: A('rollOrthodoxSystemTest'),  ref: 'CR 209' },
  { sel: A('rollOrthodoxCybercombat'), ref: 'CR 222' },
  { sel: A('rollOrthodoxManeuver'), ref: 'CR 224–225' },
  { sel: A('rollOrthodoxMedic'),    ref: 'CR 222' },
  { sel: A('resetCascade'),         ref: 'MTX 86' },
  { sel: A('rollICEffect'),         ref: 'CR 228–229, MTX 104' },
  { sel: A('frameAttack'),          ref: 'CR 226, MTX 90' },
  { sel: A('frameComprehend'),      ref: 'MTX 91' },
  { sel: A('frameInit'),            ref: 'MTX 88' },
  { sel: A('frameCMBox'),           ref: 'CR 226' },
  { sel: A('frameAddUtil'),         ref: 'MTX 88, 90' },
  { sel: A('consAdd'),              ref: 'MTX 91' },
  { sel: A('orthoWormInfect'),      ref: 'MTX 92' },
  { sel: A('orthoWormEffect'),      ref: 'MTX 92–94' },
  { sel: A('orthoSetLivingPersona'), ref: 'MTX 137' },
  { sel: A('orthoFading'),          ref: 'MTX 146' },
  { sel: A('toggleComplexForm'),    ref: 'MTX 139' },
  { sel: A('toggleUV'),             ref: 'MTX 48–49' },
  { sel: A('rollPaydata'),          ref: 'MTX 50' },
  { sel: A('buildHost'),            ref: 'CR 205' },
  { sel: A('hostShutdown'),         ref: 'MTX 112' },
  { sel: A('orthoProgramPlan'),     ref: 'MTX 78' },
  { sel: A('orthoProgramming'),     ref: 'MTX 79' },
  { sel: A('matrixSearch'),         ref: 'MTX 130' },
  { sel: A('rollOrthodoxUVJackOut'), ref: 'MTX 49' },
  { sel: A('releaseSuppressed'),    ref: 'CR 212' },
  { sel: A('toggleOrthoMatrixCM'),     ref: 'CR 226' },
  { sel: A('addOrthodoxCyberdeck'),    ref: 'CR 206' },
  { sel: A('addOrthodoxProgram'),      ref: 'CR 220' },

  // ── Chat-card buttons ────────────────────────────────────────────────────────
  { sel: '.sr-explode-btn',              ref: 'CR 38' },
  { sel: '.sr-karma-btn',                ref: 'CR 246' },
  { sel: '.sr-opposed-karma-btn',        ref: 'CR 246' },
  { sel: '.sr-defend-btn',               ref: 'CR 113 (Full Defense CR 124)' },
  { sel: '.sr-dodge-roll-btn',           ref: 'CR 113' },
  { sel: '.sr-soak-btn, .sr-soak-roll-btn', ref: 'CR 113' },
  { sel: '.sr-assign-damage-btn',        ref: 'CR 125–126' },
  { sel: '.sr-knockdown-btn',            ref: 'CR 124' },
  { sel: '.sr-melee-roll-btn',           ref: 'CR 122–123' },
  { sel: '.sr-melee-def-fulldef',        ref: 'CR 123' },
  { sel: '.sr-drain-btn, .sr-drain-roll-btn', ref: 'CR 181–182 (conjuring CR 188)' },
  { sel: '.sr-spell-soak-btn, .sr-spell-resist-roll-btn', ref: 'CR 183' },
  { sel: '.sr-spell-defense-btn, .sr-spell-defense-proceed-btn, .sr-sd-declare-commit-btn, .sr-sd-declare-skip-btn', ref: 'CR 183' },
  { sel: '.sr-summon-confirm-btn',       ref: 'CR 184' },
  { sel: '.sr-astral-roll-btn, .sr-astral-soak-btn, .sr-astral-soak-roll-btn', ref: 'CR 174' },
  { sel: '.sr-aura-reading-btn',         ref: 'CR 171' },
  { sel: '.sr-contested-roll-btn',       ref: 'CR 39' },
  { sel: '.sr-cc-roll-btn',              ref: 'MD 26' },
  { sel: '.sr-icia-roll-btn',            ref: 'CR 222, 226' },
  { sel: '.sr-icia-assign-btn, .sr-occ-assign-btn', ref: 'CR 226' },
  { sel: '.sr-overload-btn',            ref: 'CR 226–227' },
  { sel: '.sr-black-final-btn',         ref: 'CR 229–230' },
  { sel: '.sr-cripple-btn',             ref: 'CR 227, 229' },
  { sel: '.sr-sparky-btn',              ref: 'CR 229' },
  { sel: '.sr-trace-done-btn',          ref: 'MTX 106' },
  { sel: '.sr-tar-crash-btn',           ref: 'CR 228–229' },
  { sel: '.sr-ic-suppress-btn',         ref: 'CR 212' },
  { sel: '.sr-matrix-decker-resist-btn, .sr-matrix-decker-resist-roll-btn, .sr-matrix-ic-resist-btn, .sr-matrix-ic-resist-roll-btn', ref: 'MD 26–27' },
  { sel: '.sheaf-activate-btn',          ref: 'MD 23' },
  { sel: '.sr-occ-roll-btn',             ref: 'CR 222' },
  { sel: '.sr-ost-roll-btn',             ref: 'CR 209' },
  { sel: '.sr-miji-roll-btn',            ref: 'R3 38–40' },
  { sel: '.sr-miji-degradation-btn',     ref: 'R3 145' },
  { sel: '.sr-ram-vehicle-soak-btn',     ref: 'CR 143, 147' },
  { sel: '.sr-ram-passenger-resist-btn', ref: 'CR 147' },
  { sel: '.sr3e-clear-blast-btn',        ref: 'CR 118' },
  { sel: '.sr3e-place-ward-btn, .sr3e-ward-resist-btn', ref: 'CR 174' },
  { sel: '.sr-surprise-clear-btn',       ref: 'CR 108–109' },

  // ── GM tools (Rollable Tables sidebar) ───────────────────────────────────────
  { sel: '.sr3e-chase-btn',    ref: 'CR 138–145' },
  { sel: '.sr3e-driving-btn',  ref: 'CR 134' },
  { sel: '.sr3e-reward-btn',   ref: 'CR 242–244' },
  { sel: '.sr3e-salsa-btn',    ref: 'CR 119' },
  { sel: '.sr3e-barrier-btn',  ref: 'CR 124–125' },
  { sel: '.sr3e-escape-btn',   ref: 'CR 87' },
  { sel: '.sr3e-surprise-btn', ref: 'CR 108–109' },

  // ── Token HUD / combat tracker ───────────────────────────────────────────────
  { sel: '.sr3e-attack-hud',   ref: 'CR 109 (melee CR 120)' },
  { sel: '.sr3e-ivis-hud',     ref: 'R3 96' },
  { sel: '.sr3e-vehicle-hud',  ref: 'CR 134, 157' },
  { sel: '.sr3e-action-tracker button', ref: 'CR 105–107' },
  { sel: '#combat [data-action="rollAll"], #combat [data-action="rollNPC"]', ref: 'CR 100–102' },
];

function _ruleset() {
  try { return game.settings.get('The2ndChumming3e', 'matrixRuleset') === 'orthodox' ? 'orthodox' : 'defragged'; }
  catch { return 'defragged'; }
}

/** Add page references to every matching element under `root` (an HTMLElement). */
export function applyPageRefs(root) {
  const el0 = root instanceof HTMLElement ? root : root?.[0];
  if (!el0?.querySelectorAll) return;
  const ruleset = _ruleset();
  for (const r of PAGE_REFS) {
    let nodes;
    try { nodes = el0.querySelectorAll(r.sel); } catch { continue; }
    for (const el of nodes) {
      if (el.dataset.srRef) continue;                       // already done (first match wins)
      if (r.within && !el.closest(r.within)) continue;
      const ref = typeof r.ref === 'object' ? r.ref[ruleset] : r.ref;
      if (!ref) continue;
      const base = el.dataset.tooltip || el.getAttribute('title') || '';
      el.dataset.tooltip = base ? `${base} — 📖 ${ref}` : `📖 ${ref}`;
      el.removeAttribute('title');                          // avoid a second, native tooltip
      el.dataset.srRef = ref;
    }
  }
}

/** Register the render hooks that apply page references everywhere. */
export function registerPageRefHooks() {
  const run = (_app, html) => applyPageRefs(html);
  Hooks.on('renderApplicationV2', run);            // all sheets, dialogs, sidebar tabs, HUD (v13)
  Hooks.on('renderRollTableDirectory', run);       // GM tools (belt and braces)
  Hooks.on('renderTokenHUD', run);
  Hooks.on('renderCombatTracker', run);
  Hooks.on('renderChatMessageHTML', (_m, html) => applyPageRefs(html));
}
