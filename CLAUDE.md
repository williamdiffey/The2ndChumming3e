# CLAUDE.md — Shadowrun 3rd Edition Foundry VTT System

This file gives Claude Code the context it needs to work on this project effectively.
Read it fully before touching any code.

---

## What this is

An unofficial Foundry VTT v13 system for **Shadowrun 3rd Edition**.
Built with **ApplicationV2** — zero Handlebars template files.
All sheet HTML is rendered directly from JavaScript using tagged template literals.

---

## Design ethos — read this first

- **Minimal guardrails.** The GM is trusted. Players are adults. The system presents the right information and dice but humans make all narrative decisions.
- **No automation of outcomes.** Damage is never applied automatically. The system announces what happened and the GM clicks wound boxes manually.
- **All stats are manually editable.** Edge cases, houserules, and situational modifiers should always be achievable without fighting the system.
- **No jQuery.** This is Foundry v13 — use native DOM throughout (`querySelector`, `addEventListener`, `querySelectorAll`). Never use `.find()`, `.val()`, `.on()`.
- **No Handlebars.** All markup lives in `_renderHTML()` as template literals.

---

## Foundry v13 API patterns — critical knowledge

### Dialogs
Always use `DialogV2`, never the old `Dialog`.
To wait for user input, use `DialogV2.wait()` not `.render(true)` (which doesn't block).

```js
let result = null;
await foundry.applications.api.DialogV2.wait({
  window: { title: 'My Dialog' },
  content: `<input type="number" id="my-input" value="4"/>`,
  buttons: [
    {
      label: 'Confirm',
      action: 'confirm',
      default: true,
      callback: (_e, _b, dialog) => {
        result = parseInt(dialog.element.querySelector('#my-input')?.value);
      }
    },
    { label: 'Cancel', action: 'cancel' },
  ],
});
```

### Interactive dialogs — live filtering and DOM wiring

**Prefer the `renderDialogV2` hook for wiring `DialogV2.wait()` dialogs.** (Older notes said
`wait()` never calls its `render` option; Foundry v13 appears to forward it, and the Chase Scene
dialogs still use `render:`, but this hasn't been confirmed in-game, so new code uses the hook.)
To wire up event listeners inside a `DialogV2` dialog (live filter inputs, row-click selection,
etc.), use the `renderDialogV2` Foundry hook. Guard with an element check so the hook only fires for your dialog,
then immediately remove it.

```js
let hookId = Hooks.on('renderDialogV2', (app, html) => {
  if (!html.querySelector?.('#my-filter')) return; // not our dialog
  Hooks.off('renderDialogV2', hookId);

  const filterInput = html.querySelector('#my-filter');
  const rows        = html.querySelectorAll('.my-row');

  // Live filter
  filterInput.addEventListener('input', () => {
    const q = filterInput.value.toLowerCase();
    rows.forEach(row => { row.style.display = row.dataset.name.includes(q) ? '' : 'none'; });
  });

  // Prevent Enter in filter triggering the default button
  filterInput.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });

  // Row selection — store chosen value; optionally auto-submit
  rows.forEach(row => {
    row.addEventListener('click', () => {
      rows.forEach(r => r.style.background = '');
      row.style.background = 'color-mix(in srgb,var(--sr-accent) 20%,transparent)';
      html.querySelector('#my-hidden').value = row.dataset.value;
    });
  });

  filterInput.focus();
});

await foundry.applications.api.DialogV2.wait({ ... });
```

Never use inline `oninput=` / `onclick=` attributes with `document.querySelector` — these
fail in the ApplicationV2 rendering context. Always wire through the hook's `html` reference.

### Compendium population — correct pattern

Do **not** use `Item.createDocuments(items, { pack: pack.collection })` — it imports 0 items.

Document `_id`s in a pack must be **16 letters/digits** (e.g. `sr3earmor0000042`): anything else
makes Foundry re-migrate the record on every launch and rewrite `packs/`. The `compendiums.mjs`
browser test checks every pack.

The correct pattern is: create a temporary world document → import into the pack → delete the temp.
Wrap in a macro script (see `scripts/macros/populate-*.js`):

```js
await pack.configure({ locked: false });
let created = 0;
for (const data of MY_DATA) {
  try {
    const tmp = await Item.create(data, { renderSheet: false });
    await pack.importDocument(tmp);
    await tmp.delete();
    created++;
  } catch (err) {
    console.error(`SR3E | Failed to create "${data.name}":`, err);
  }
}
await pack.configure({ locked: true });
ui.notifications.info(`SR3E: ${created} items added.`);
```

For Actor compendiums use `Actor.create(data, { renderSheet: false })` instead of `Item.create`.

### NPCs are characters — the `npc` type is retired
Every person (PCs, contacts, NPCs, spirits, dragons) is a `character` actor. The old `npc` type was
a cut-down copy with no worn armour, Reaction bonus or extra Initiative dice. It stays declared in
`system.json` with `CharacterData` as its model, so old NPCs (e.g. in a world's own compendiums)
still load, but `SR3EActor.createDialog` leaves it out of "Create Actor", and on startup the GM's
`_migrateNpcActors` (sr3e.js) recreates every world NPC as a character with the **same id** (Foundry
v14 refuses an in-place type change). **Never create `type: 'npc'`.** To tell PCs from NPCs use
`actor.hasPlayerOwner` (Session Rewards ticks only player-owned characters; the target picker
badges the rest "[NPC]"). Existing `a.type === 'character' || a.type === 'npc'` filters are harmless.

### Filtering actors for dialog dropdowns

Actors imported from compendiums are flagged as templates (`flags.The2ndChumming3e.isTemplate`)
so they don't pollute targeting and selection dialogs. **Always** apply this filter when
building an actor option list:

```js
const actorOpts = game.actors
  .filter(a => (a.type === 'character' || a.type === 'npc') && !a.getFlag('The2ndChumming3e', 'isTemplate'))
  .map(a => `<option value="${a.id}">${a.name}</option>`)
  .join('');
```

Add `|| a.type === 'vehicle'` if vehicles are also valid targets. The decisive check is
`game.sr3e.isLiveActor(a)` (sr3e.js): an actor with `_stats.compendiumSource` is live only once
it's marked `isTemplate: false` ("Mark as Live"); a fresh world actor is live unless marked `true`.
The `preCreateActor` hook stamps `isTemplate: false` on fresh world creates and must **skip
compendium creates**: Foundry v14 doesn't pass `options.pack` on a pack import, so it checks
`options.pack || document.pack`. Pack documents must carry **no** `isTemplate` flag.

### Mr. Johnson's Contacts — generated, don't hand-edit
`packs/sr3e-mr-johnsons-contacts` is built from *Mr. Johnson's Little Black Book*
(`rules pdfs/text/raw/ShadowrunMrJohnsonsLittleBlackBook.txt`, book page = PDF page − 1) by
`node tools/build-johnson-contacts.mjs`, which writes `scripts/macros/populate-mr-johnsons-contacts.js`.
Run that macro as GM (it offers "Delete & Rebuild"), then copy the pack folder back with an empty
`LOCK`. Fix data problems in the generator's alias/name tables, not in the macro. Stat blocks are
**B Q S I W C**; boosted values print as "6 (7)" and are entered boosted (unboosted in Notes).

### Core Rules Characters — generated, don't hand-edit
`packs/sr3e-core-characters` is built by `node tools/build-core-characters.mjs` (writes
`scripts/macros/populate-core-characters.js`; build and copy back the same way). The archetypes
(CR 65–80), sample contacts (CR 257–259) and dragons (CR 268) are **transcribed** in the generator
as data (the archetype pages are in columns that don't parse reliably). Both generators share
`tools/lib/chargen.mjs` (skill, cyberware, spell and adept-power matching); after changing it,
regenerate both macros and check the diff. Dragons are `character` actors with
`flags.The2ndChumming3e.critter` (rolls Reaction in melee, printed Essence).

### Matrix Contacts — generated, don't hand-edit
`packs/sr3e-matrix-contacts` (MTX 126–128, both Matrix rulesets, Characters folder) is built by
`node tools/build-matrix-contacts.mjs` (writes `scripts/macros/populate-matrix-contacts.js`; build and copy
back the same way). It also uses `tools/lib/chargen.mjs`, adding headware names to `CYBER_NAME` at run time.
Decks and Matrix pools stay in the Notes so neither ruleset's deck fields are set.

### VCR lookups
Always find a rigger's VCR with `isVCRItem(item)` / `vcrItemRating(item)` from `config.js`: the
compendium names it "Vehicle Ctrl Rig [N]" and may leave `rating` empty.

### ApplicationV2 sheet form handling — critical

Every sheet (ActorSheetV2, ItemSheetV2) **must** declare `tag: 'form'` in `DEFAULT_OPTIONS`
and configure `form.submitOnChange: true`. Without `tag: 'form'`, ApplicationV2 never
wires up its change-to-save pipeline, and form edits are silently lost.

```js
static DEFAULT_OPTIONS = {
  tag: 'form',
  form: {
    submitOnChange: true,
    closeOnSubmit:  false,
  },
  // ... classes, position, actions, etc.
};
```

When `tag: 'form'` is set, the **application element itself** is the `<form>`.
Do **not** wrap `_buildSheet` / `_build` content in a `<form>` tag — that creates illegal
nested forms and breaks the framework. Use `<div class="sr3e-inner">` instead.

`DocumentSheetV2` has a built-in submit handler that calls `document.update()`.
You do **not** need a custom `form.handler` for basic persistence.

`_activateListeners` does **not** exist in the Foundry v13 parent chain — do not call it.
Use `_onRender(context, options)` for any post-render DOM wiring (e.g. class-based
click/change listeners that can't use `data-action`). `_onRender` is called by the
framework after every render, so listeners re-attach automatically.

### Chat message hooks
Use `renderChatMessageHTML` not `renderChatMessage` (deprecated in v13).
The `html` argument is a native `HTMLElement`, not jQuery.

```js
Hooks.on('renderChatMessageHTML', (_message, html, _data) => {
  html.querySelectorAll('.my-btn').forEach(btn => {
    btn.addEventListener('click', async event => {
      event.preventDefault();
      event.stopPropagation();
      // handle click
    });
  });
});
```

### One-shot button guard — critical for all action buttons

`renderChatMessageHTML` fires for **both** the Foundry pop-up notification and the main
chat log when a message is created. Both DOM instances are live simultaneously, so a
user can click a button in the pop-up and then click the same button again in the chat log,
firing the action twice (double-soak, double-assign, etc.).

The fix is a module-scoped `Set` keyed by `messageId|class|index`. Every action button
must use `_checkBtn` at render time and `_claimBtn` inside the click handler.

```js
// sr3e.js — module scope
const _usedButtons = new Set();

function _checkBtn(btn, mid, cls, idx) {
  if (!_usedButtons.has(`${mid}|${cls}|${idx}`)) return true;
  btn.disabled = true;
  return false;
}

function _claimBtn(btn, mid, cls, idx) {
  const key = `${mid}|${cls}|${idx}`;
  if (_usedButtons.has(key)) { btn.disabled = true; return false; }
  _usedButtons.add(key);
  btn.disabled = true;
  return true;
}

// In the hook — capture message.id, not _message
Hooks.on('renderChatMessageHTML', (message, html, _data) => {
  const mid = message.id;

  html.querySelectorAll('.my-btn').forEach((btn, i) => {
    if (!_checkBtn(btn, mid, 'mybtn', i)) return;   // disable if already used
    btn.addEventListener('click', async event => {
      event.preventDefault();
      event.stopPropagation();
      if (!_claimBtn(btn, mid, 'mybtn', i)) return;  // bail if race-clicked
      // handle click
    });
  });
});
```

- `_checkBtn` at render time handles chat-log re-renders after a click in the pop-up.
- `_claimBtn` in the handler is the primary guard — JS is single-threaded so check+add
  is atomic; no race condition is possible.
- The `idx` parameter disambiguates when multiple buttons of the same class appear on
  one card (e.g. per-target soak buttons, per-passenger resist buttons).
- The Set is in-memory only and resets on page reload — that is intentional.

### Actor system data — most important gotcha

`prepareDerivedData` must always initialise fields in-place on `sys`, never via `??` fallback:

```js
// WRONG — creates a disconnected object, writes are lost
const attr = sys.attributes ?? {};

// CORRECT — always initialise in place so writes persist
if (!sys.attributes) sys.attributes = {};
const attr = sys.attributes;
```

If you read `this.system` from a button click handler and find attributes missing,
it means `prepareDerivedData` ran but `sys.attributes` was undefined so nothing was written.
Calling `this.prepareDerivedData()` before reading will fix this IF the initialisation is in-place.

### Cross-module references
`SR3EActor` imports `SR3EItem` and vice versa would create a circular dependency.
Break cycles by registering classes on `game.sr3e` in `sr3e.js` and referencing them at runtime:

```js
// sr3e.js
game.sr3e = { SR3E, SR3EActor, SR3EItem };

// SR3EItem.js — reference SR3EActor without importing it
await game.sr3e.SR3EActor.someStaticMethod(ctx);
```

### Data models — no template.json

`template.json` has been removed. Default values for all document types are defined as
`TypeDataModel` subclasses in `scripts/data/`. Do **not** recreate `template.json`.

Adding a new persisted field:
1. Add it to the appropriate model in `ActorDataModels.js` or `ItemDataModels.js`
2. If it's a new Actor/Item type, also declare it in `system.json` → `documentTypes`
3. Guard reads with `?? defaultValue` in `prepareDerivedData` for existing documents
4. **Requires a full Foundry restart** (not just F5) — data model changes are not hot-reloaded

```js
// Example field in a TypeDataModel
static defineSchema() {
  const { StringField, NumberField } = foundry.data.fields;
  return {
    myField: new StringField({ initial: '' }),
    myNumber: new NumberField({ integer: true, initial: 0, min: 0 }),
  };
}
```

---

## File structure

```
sr3e/
├── system.json                       ← Foundry manifest + documentTypes declaration
├── lang/en.json                      ← Localisation strings
├── styles/sr3e.css                   ← All styles, CSS custom properties
├── rawdata/                          ← Source JSON used to populate compendiums (not loaded by Foundry)
│   ├── ODM-Cyberdeck.json            ← Orthodox SR3 cyberdeck stats     ← USE for orthodox compendiums
│   ├── ODM-Programs.json             ← Orthodox SR3 program list         ← USE for orthodox compendiums
│   ├── ODM-ProgrammingRules.js       ← Orthodox SR3 rules reference      ← USE for orthodox compendiums
│   ├── MDF-cyberdecks.json           ← Matrix Defragged cyberdeck data   ← DO NOT touch for ODM work
│   ├── MDF-matrixprograms.json       ← Matrix Defragged program data     ← DO NOT touch for ODM work
│   ├── MDF-IC.json                   ← Matrix Defragged IC data          ← DO NOT touch for ODM work
│   ├── MDF-program-agents.json       ← Matrix Defragged agent data       ← DO NOT touch for ODM work
│   ├── MDF-program-agents-abilities.json ← MDF agent abilities          ← DO NOT touch for ODM work
│   ├── ActiveSkills.json             ← General skills compendium source
│   └── Armor.json                    ← General armor compendium source
└── scripts/
    ├── sr3e.js                       ← Entry point: registers models, classes, hooks, button handlers
    ├── config.js                     ← SR3E constants
    ├── SR3EVehicleChase.js           ← Chase scene logic
    ├── SR3EMIJI.js                   ← Electronic warfare MIJI contest + IVIS
    ├── SR3EClocks.js                 ← GM Threat Clocks (persisted shared state)
    ├── SR3ESurprise.js               ← Surprise Test GM tool (CR 108–109), shared state in a world setting
    ├── SR3EPageRefs.js               ← Page-reference tooltip table + render hooks (CR/CC/MD/R3)
    ├── SR3ERulesReference.js         ← In-Foundry window for the rules-reference/ web page (📖 in the actor sheet's title bar, added in `_renderFrame`)
    ├── data/
    │   ├── ActorDataModels.js        ← TypeDataModel subclasses: CharacterData, NpcData, VehicleData
    │   └── ItemDataModels.js         ← TypeDataModel subclasses: all item types
    ├── documents/
    │   ├── SR3EActor.js              ← Actor: derived data, all roll/combat methods
    │   ├── SR3EItem.js               ← Item: skill/weapon/melee roll methods
    │   ├── SR3ECombat.js             ← Combat: SR2/SR3 initiative, endCombat pool refresh
    │   ├── SR3ESpiritSummoning.js    ← Conjuring / summoning flow
    │   └── SR3EWard.js               ← Ward (astral barrier) document logic
    ├── sheets/
    │   ├── SR3EActorSheet.js         ← ApplicationV2 character/NPC actor sheet
    │   ├── SR3EItemSheet.js          ← ApplicationV2 item sheet
    │   ├── SR3EVehicleSheet.js       ← Vehicle sheet
    │   ├── SR3EHostSheet.js          ← Host sheet (Matrix Defragged ruleset)
    │   ├── SR3EHostSheetOrthodox.js  ← Host sheet (Orthodox SR3 ruleset)
    │   ├── SR3EICSheet.js            ← IC sheet (Matrix Defragged)
    │   ├── SR3EICSheetOrthodox.js    ← IC sheet (Orthodox SR3)
    │   ├── SR3EAgentSheet.js         ← Agent sheet (Matrix Defragged)
    │   └── SR3EWardSheet.js          ← Ward (astral barrier) sheet
    └── macros/
        ├── populate-odm-cyberdecks.js ← Populates sr3e-odm-cyberdecks pack (Orthodox SR3)
        ├── populate-odm-programs.js   ← Populates sr3e-odm-programs pack (Orthodox SR3)
        └── populate-drugs.js          ← Populates sr3e-drugs pack
```

### rawdata/ file naming convention

**ODM-\*** = **Orthodox Decking Matrix** (SR3 core book rules, Chapter 8).
These are the source files for the `sr3e-odm-cyberdecks` and `sr3e-odm-programs` compendium packs.
Use only ODM files when working on Orthodox SR3 Matrix features.

**MDF-\*** = **Matrix Defragged** (the alternative Matrix ruleset, a community supplement).
These are the source for `sr3e-cyberdecks`, `sr3e-programs`, `sr3e-ic`, and related packs.
**Do not touch MDF files when working on Orthodox SR3 Matrix features** — they are a completely
separate ruleset with different schemas and different game mechanics.

---

## SR3 rules implemented so far

> **Rules accuracy pass (branch `rules-accuracy-fixes`).** Everything below was checked against the
> rulebooks in `rules pdfs/` (text extracts in `rules pdfs/text/`, read with `pg.py`; Core Rules book
> page = PDF page − 2, Matrix Defragged offset 0). **Book page references are in code comments**: keep
> them when editing. Where the book says something *can't* be done, the system **warns with a page
> reference** (`SR3EItem.ruleWarn`) instead of blocking (minimal guardrails). Don't "fix" these rules
> back to older behaviour without checking the book.

### Dice rolling — Rule of Six
- All rolls are d6 success-counting (result ≥ TN = success)
- Any die showing 6 explodes. Each wave shows a single "💥 Roll explosions (N dice)" button that
  re-rolls **all** of that wave's exploding dice at once (not one click per die), adding to each
  die's running total; this repeats wave-by-wave until none are left
- A die stops exploding when its running total ≥ TN (success, no more rolling needed)
- **Rule of One** (SR3 p.38): only when **every** die in the original pool shows 1 (`ones === pool`).
  There is no SR4-style glitch / critical glitch. A Rule of One on Sorcery adds +2 to the drain TN
  (p.182); on an explosive-ammo attack it notes a misfire (p.116).
- **Sustained spells**: `system.sustainedSpells` (Magic-tab "Spells Sustained") adds +2 TN each to
  every `rollPool` (SR3 p.178), except Spell Resistance. Opt out with `options.skipSustainMod`.
- Initiative never explodes interactively — resolved silently as a sum
- **Physical dice** (players rolling real dice): `SR3EActor.physicalMode(flag)` decides every roll. It's
  true when the roll was Shift-clicked (`flag`), when the click that started the action was a
  Shift-click (`SR3EActor._physicalIntent`, set by a capture-phase click listener in sr3e.js; clicks
  in dialogs and on the map don't change it), or when the player's client setting `physicalDice` is on.
  `rollPool` and `rollInteractive` both honour it (`_promptPhysical` → `{ successes, allOnes }`;
  Open Tests ask for the highest total). New roll paths must go through one of those, or check
  `physicalMode` themselves.
- **Explosions are always rolled by the player** (the 💥 button) — the user wants that tension.
  Never resolve them silently in a player-facing roll.
- Flows that roll several pools behind one button (MIJI and the other EW tests, wards, Orthodox
  Matrix, a banished spirit's resistance, the IC's defence against a Defragged program, the Chase
  Open Test) use `await SR3EActor.rollInteractive(actor, pool, tn, label, { open })`: if any die
  must explode, a dice window opens for whoever pressed the button with a 💥 button per wave.
  Returns `{ successes, ones, dice }`. Only the Surprise Test (everyone at once) rolls silently.
- **Opposed tests** (melee, astral, cybercombat, contested): each side's card has its own 💥 button.
  The state carries `opposed: { kind, id, side, ctx }`; a side's **final** card stores its dice in
  `flags.The2ndChumming3e.opposed`, then `SR3EActor._maybeResolveOpposed` looks for the other
  side's final card and posts the result (`_OPPOSED[kind].post`). Only the client that created the
  later of the two cards posts, so the result appears once. A Karma re-roll on the result card
  that leaves 6s to explode posts that side's card again with `opposed.otherDice` set.

### Defaulting (SR3 Default Table) — interactive

When an actor lacks the skill for a test, an **interactive dialog** asks how to default
(`SR3EItem.promptDefaultChoice(actor, opts)` → `{ mode, pool, tnMod, allowPool, poolCap, label }`,
or `null` if cancelled). SR3 pp.84–87:

| Default to | TN modifier | Dice rolled | Extra pool dice |
|------------|-------------|-------------|-----------------|
| Specialization | **+3** | the spec's **full** rating | up to ½ the defaulted rating (round down) |
| Skill          | **+2** | the skill's **full** rating | up to ½ the defaulted rating (round down) |
| Attribute      | **+4** | the **linked** attribute | **not allowed** |
| Reaction via VCR (Vehicle Skills only) | **+2** | Reaction | — (SR3 p.301) |

- `poolCap` is the ½-rating cap; flows that offer a pool warn (not block) when it's exceeded.
- Every spec is listed separately (`SR3EItem.skillSpecs`). Attributes other than the linked one are
  listed with a warning (p.85). Warnings also show for base TN ≥ 8 (no defaulting, p.85) and for
  Sorcery/Conjuring/Aura Reading (no default, p.87). Pass `opts.baseTN`, `opts.skillName`,
  `opts.vehicleSkill` so these appear.
- A cancelled dialog **aborts** the whole action (returns `null`; callers bail).
- The TN modifier is **baked into the TN** at each call site (e.g. `tn + def.tnMod`).

**Wired in everywhere defaulting can occur:**
- Skill rolls (`SR3EItem.rollSkill`), weapon attacks (single + AoE throw + `rollVehicleWeapon`).
- **Melee** (`rollMeleeAttack`) and **astral** (`rollAstralCombat`): **both sides** are
  prompted (attacker first, then defender) — each defaulter patches its boxing-card `skillDice`
  / `skillName` / `defaultTnMod` / available pool.
- **Matrix**: cybercombat boxing (`_buildCCParticipant`, now async), `rollProgram`,
  `rollHackingAction`, `rollNodePrompt`.
- **GM tools**: Falling & Escape Artist (sr3e.js), Driving Test (`SR3EVehicleSheet.runDrivingTest`).
- **Chase Scene** is an **Open Test** (no TN) — the dialog still chooses the dice pool and the
  Attribute tier suppresses the Control Pool; the +2/+3 TN modifiers don't apply (GM raises the
  threshold by hand).

### Karma Pool (CR 246)
- `system.karmaPool` = the pool's size; `system.karmaPoolSpent` = used since the last refresh
  (both on characters and NPCs). Available = pool − spent (`actor.availableKarma`,
  `derived.availableKarmaPool`). `spendKarma(cost)` raises spent; `burnKarma(n)` lowers the pool for
  good; `refreshKarmaPool()` (sheet ↺ next to Karma Pool) sets spent to 0. All warn, never block.
- **Before the roll — extra dice**: `options.karmaDice` (+ `options.karmaCap`, default = the pool
  passed in) is spent centrally in `rollPool`: cost 1 + 2 + … + n (`SR3EActor.karmaTriangle`), max =
  the skill/attribute dice. The field is in the skill, attribute, weapon and grenade dialogs, and per
  side on the melee boxing card (spent in `handleMeleeRoll`).
- **After the roll — 🍀 button**: on every final `_postWaveCard` (character/npc with Karma left)
  `.sr-karma-btn` → `handleKarmaClick`: re-roll all failed dice (cost = re-rolls so far + 1),
  avoid a Rule of One (1, glitch → false), or buy successes (burned; `state.karmaSuccesses` is added
  to the success count). The card is re-posted with the new state; the old message gets the flag
  `superseded`, and a `renderChatMessageHTML` hook in sr3e.js disables its buttons (except 🧹 Clear).
  Side effects the old card already caused (Overwatch, statuses, blast markers) are not undone.
- **Opposed tests** (melee, astral, cybercombat, contested): the per-side wave cards get no Karma
  button; the result card has one per side (`.sr-opposed-karma-btn` → `handleOpposedKarmaClick`,
  `SR3EActor._OPPOSED` maps each kind to its result function). Re-rolled dice resolve the Rule of
  Six silently; bought successes are appended as synthetic dice (`karma: true`).
- `state.karmaLog` / `ctx.karmaLog` carry the "🍀 Karma Pool: …" note through re-posts.
- **Timing**: Karma can't be spent on a roll once its result has been acted on (e.g. an attack
  that was dodged or soaked). Using any follow-on button on a card (Defend, Resist, Assign… —
  anything but 💥/🍀/🧹) calls `_lockKarma(mid)` in sr3e.js: the card's 🍀 buttons are disabled on
  every client via the system socket (`{ type: 'karmaLock', mid }`), and the active GM sets the
  `karmaLocked` message flag so it survives reloads.

### Initiative
Two modes selectable in game settings:
- **SR3 mode**: Pass-based. Everyone acts once per pass in init order. Subtract 10 after each pass. Repeat until all initiatives ≤ 0.
- **SR2 mode**: Flat queue. All action slots pre-built (init, init-10, init-20...) merged and sorted descending. Walk queue top to bottom.
Both modes end combat when the round is complete and prompt GM to re-roll initiative.

**Ties** (SR3 p.101, `SR3ECombat.compareInit`): highest Initiative → highest **base** Initiative
(`flags.baseInitiative`) → highest Reaction (modified, then unmodified) → a 1D6 tie roll cached per
round (`_tieRolls`, cleared in `_newRoundSR3`). Used by `_sortCombatants`, both pass-queue sorts and
the SR2 slot sort.

**Shift-click** on any initiative roll button (actor sheet bolt or combat tracker d20) opens a
physical dice dialog — shows the formula, lets the user type in the result directly.

**Pre-start lock**: before the encounter begins (`!combat.started`), the per-combatant initiative
roll icons in the tracker are dimmed + `pointer-events:none` (and the shift handler bails) so
initiative is rolled only through the "Begin Encounter" dialog. Re-enabled once combat starts.

**Action Tracker** (GM-only, on the active combatant's card, `renderCombatTracker`): a "Complex"
(full-width) button advances the turn (`combat.nextTurn()`); the first "Simple" button toggles
Complex off (one simple action used, can toggle back); the second "Simple" advances the turn.
Per-turn state is in-memory (`_actionTracker` map), cleared on any `updateCombat` turn/round change.

### GM tools — Rollable Tables sidebar
Chase Scene, Driving Test, Session Rewards, Chunky Salsa, Barrier Damage, Falling Damage and
Escape Artist live on the **Rollable Tables** directory tab (`renderRollTableDirectory` hook), not
the combat tracker. Chase Scene and Driving Test are available to all; the rest are GM-only.
Driving Test (`SR3EVehicleSheet.promptVehicleDrivingTest` → `runDrivingTest`) prompts for a vehicle
+ driver since there's no sheet context.

**Chase quarry & auto-distance** (`SR3EVehicleChase.js`): each participant has a **Quarry** checkbox
next to its Distance box. Exactly one vehicle is the quarry (checking one clears the rest); its
distance is the reference (0) and its box fades. All other distances are **relative to the quarry**:
**positive = behind (pursuing), negative = ahead (blocking)**. Participant `speed` is stored in
metres/Combat-Turn (`km/h ÷ 1.2`), so on **`_nextTurn`** each pursuer's distance updates as
`newDist = oldDist − (pursuerSpeed − quarrySpeed)` (closing when faster, opening when slower) and the
turn chat card reports each pursuer's new "Xm behind/ahead (closing/opening)". No quarry set → the
card notes distances weren't auto-updated. State is in-memory (`isQuarry` on each participant).

**Driving Test (SR3 p.134) — `runDrivingTest`.** Base TN = vehicle **Handling**; modifiers are TN
dropdowns (unfamiliar +1, stress, size +2/+3, weather +2/+4, terrain −1/0/+1/+3, combat +2,
datajack −1, **VCR: −VCR rating out of combat, −2 × rating in combat**). Dice **pool** (auto,
editable): Vehicle Skill dice **+ Autonav (only out of combat)**; a **jacked-in rigger ("Using VCR")
adds Control Pool** (REA base + 2 × VCR, capped at the Vehicle Skill). Selecting *Action During
Combat* or *Using VCR* recomputes the pool and TN live (`renderDialogV2` hook on `#drv-pool`).

**Vehicle gunnery (SR3 pp.151–152) — `SR3EItem.rollVehicleWeapon`.** Gunnery skill (+ matched spec)
or the Default dialog; the gunner's **Combat Pool** (capped at Gunnery, spent) — not Control Pool.
Gunner wounds raise the TN. Two modes in the 🚗 dialog: **Sensor-enhanced** (TN = target Signature +
mods, + ⌊Sensor ÷ 2⌋ dice) or **Manual** (TN 4 + range band). Signal-degradation shot-type select is
kept. Autonomous drones roll Pilot Rating with no pool.

**Ramming (SR3 pp.143, 147) — `SR3EActor._buildRamDamageHtml`.** Power = speed difference ÷ 10
(round up); level from the Impact Damage Levels Table. The **rammer's Power** drops by its Body ×
Ramming successes (min 2); the target takes the full code. Both vehicles resist with Body + Control
Pool, no armour, no wound modifiers. A damaged vehicle gets a Crash Test note. **Occupants** resist
only if their vehicle took damage, at the vehicle's Power and the level it actually took
(`handleRamPassengerResist`: impact armour reduces Power, seat belt −1 level, + any Control Pool the
rigger used in the Crash Test; no Combat Pool).
No vehicle skill → the SR3 Default dialog. 1 success = manoeuvre succeeds (0 → GM Crash Test).

**Initiative formulas by mode:**
- Default (no Matrix mode): `Reaction + woundMod` base + `initiativeDice` d6 (wired reflexes apply)
- TRM / AR / VR-Cold: the normal physical (meat) initiative, **including** wired-reflex dice (Matrix Defragged p.10)
- VR-Hot: `(reaction.base + woundMod + Response×2)` base + `(1 + Response)d6` (wired reflexes excluded — uses `reaction.base`, not `reaction.value`; Response replaces cyber bonuses)
- Astral Projection: `Intelligence + 20` base + `1d6`
- Physical Plane / Dual Natured: use default formula

**Vehicle initiative (read from `system.vcrMode` and `system.controlledBy`):**
- VCR (jumped-in): Rigger's **unmodified** `Reaction + 2 × vcrLevel + woundMod` base + `(1 + vcrLevel)` d6 (SR3 p.301); TN −2 per VCR level on control tests
- **Spirits**: `flags.The2ndChumming3e.initPhysical` / `initAstral` (+1D6), set at summoning
- RCD (remote): Rigger's `Reaction + woundMod` base + `initiativeDice` d6 (no modifiers)
- Auto (no pilot or pilot not found): `Pilot rating` base + `2d6`
- VCR is exclusive: activating VCR sets all other linked vehicles to Auto (not locked — editable after)

### Astral state (Awakened characters)
Toggled on the Magic tab. Stored as `system.astralMode` (persisted):
- `''` — no state set (default)
- `'physical'` — explicitly Physical Plane (grey badge in combat tracker)
- `'dual'` — Dual Natured (amber "Dual Nat." badge)
- `'astral'` — Astral Projection (purple "Astral" badge); uses INT+20+1d6 initiative

Only one state active at a time; clicking the active button deactivates it.

### Ranged combat flow (SR3 pp.109–112)
1. Attacker clicks weapon on sheet → target (canvas target or dialog)
2. (Firearms) loaded ammo read from the weapon; Explosive/EX/Gel power/stun mods applied
3. (Firearms) fire-mode dialog (see **Firearms**)
4. Skill dice resolved first (`SR3EItem._resolveAttackSkill`: skill + spec, or the Default dialog),
   so the roll-options dialog knows the pool caps. Defaulting's TN modifier goes into the dialog's TN.
5. Roll-options dialog: TN, damage code, editable range dropdown, modifier breakdown, **Combat Pool
   dice** (capped at the skill dice, SR3 p.43; ½ rating when defaulting, p.85; over-cap warns) and
   **extra Karma dice** — both from the shared `SR3EItem._poolRowsHtml` / `_readPoolRows` /
   `_wirePoolRows` rows. There is no separate Combat Pool pop-up any more.
6. Attack rolls. 0 hits = miss. Otherwise the card shows the **base** damage (not pre-staged) and a
   **🛡 Defend** button (`.sr-defend-btn` → `SR3EActor.handleDefendClick`)
7. **Defend** (the defender, after the attack roll): dodge dice from Combat Pool, TN 4 + wounds +
   sustaining + ⌊rounds/3⌋ for bursts/autofire (p.112); vehicle targets use Handling + Control Pool.
   Jacked-in riggers get a warning that they can't dodge (p.149). Choosing "no dodge" goes straight
   to the soak card.
8. If dodge successes **exceed** the attack's, it's a clean miss. Otherwise the soak card posts
   carrying `attackSuccesses` + `dodgeSuccesses`
9. **Soak card** (`_postSoakCard`): Body + optional Combat Pool (Control Pool for vehicles) vs TN =
   Power − armour. Armour type follows `payload.armorType`, else impact for melee/gel, else ballistic;
   switching the dropdown recomputes the TN. Auto armour effects: APDS, Flechette, AV, spirit
   Immunity to Normal Weapons (2×Force), elemental half impact, `noArmor` (dumpshock)
10. **Net staging** (`SR3EItem.netStage`): net = attack hits − dodge hits − soak hits; every 2 net
   stage up, every 2 negative stage down, below Light = no damage. Vehicles at S/D get a Crash Test note
11. **Assign Damage**: Stun beyond the track overflows into Physical; Physical beyond the track goes
   to `wounds.overflow` (dead when overflow **> Body**)

Wound modifiers don't apply to Damage Resistance (SR3 p.126) or Spell Resistance (p.183).

### Firearms — fire modes, recoil & ammunition
**Fire modes** (`SR3EItem._promptFireMode`, weapon `mode` string e.g. "SA/BF/FA"):
- SS: single shot, no recoil accumulation. Warns if already fired this phase ("SS weapons cannot fire twice").
- SA: +1 round to the phase counter; cumulative recoil.
- BF: Power +3, level +1. **Recoil stacks +3/+6/+9** per burst (counts its own 3 rounds). With only 2 rounds loaded it's a **short burst** (Power +2, no level, SR3 p.115); 1 round = SS.
- FA: 3–10 rounds; Power +rounds, level +⌊rounds/3⌋; recoil counts its own rounds; multi-target & walking-fire options.
- **Vehicle targets**: Power halved **rounding down**, level −1 (SR3 p.149); AV ammo skips this.

**Recoil** = `max(0, roundsBeforeThisShot − totalComp) × heavyMult` (BF adds its own +3 first). `totalComp = actor.system.recoilCompensation + weapon.system.recoilMod`, both editable inline in the fire dialog and persisted on confirm. Heavy weapons (LMG/MMG/HMG/MinG) double uncompensated recoil; shotguns (ShtG) double it in **BF mode only** (SR3 p.111). Actor comp is edited on the **Cyber tab**; weapon comp ("Recoil Comp") on the firearm item. `roundsFiredThisPhase` resets each combat phase (`SR3EActor.resetRecoil`).

**Ammunition** — two-layer model (see also the ammo-architecture memory):
- *Stockpile*: ammo items are a reservoir (gear/ammo tabs show "Stock"). Fields: `ammoType`, `loadMechanism`, `rounds` (total owned). Rules live in `SR3E.ammoTypes` config, NOT on the item.
- *Magazine*: each firearm tracks `loadedAmmoType` + `loadedRounds`; magazine size is parsed from its capacity string (`15(c)` → 15). The weapons-tab ammo cell shows the capacity, a loaded badge, and a ↻ **Reload** button (`SR3EItem.reload`).
- *Reload*: prompts a compatible stockpile (matched by loading mechanism), full-swaps the magazine (leftovers discarded), and subtracts from the stockpile. When `trackAmmo` is off it only sets the loaded type (no stock math).
- *Firing* uses whatever is loaded; decrements `loadedRounds` when `trackAmmo` is on (warns, never blocks, when empty).
- *Type rules*: Explosive +1 / EX +2 power; Gel −2 power + Stun (attack time). APDS halves ballistic; Flechette unarmoured → level +1, armoured → effective armour ×2 (soak time, via `ammoType` carried into `_postSoakCard`). Anti-Vehicle sets `weaponOpts.avMunition` to bypass the vehicle Power/2. Tracer: FA-only, tracer rounds raise Level not Power, TN bonus shown as a manual note.
- *Loading mechanisms*: c/m/cy/b/d/sb/internal + arrow/bolt (`SR3E.ammoLoadMechanisms`); for firearms parsed from the gun's capacity string by `SR3EItem._parseLoadMechanism`.
- *Setting*: world setting `trackAmmo` (off by default) gates all counting/depletion.

**Bows & crossbows — nocked arrows/bolts** (`projectile` type, bow/crossbow categories per `SR3E.nockedAmmoByCategory`; `SR3EItem._usesNockedAmmo`): treated like firearms with a **magazine of 1**. Each draws from the same `ammunition` stockpile, matched by loading mechanism — **bows ↔ `arrow`, crossbows ↔ `bolt`** (the mechanism is inferred from the weapon category, not a capacity string; see `_weaponLoadMechanism` / `_weaponMagazineSize`). Reload nocks one round (subtracts 1 from stock); firing spends it (`loadedRounds` 1→0) so you must re-nock. The weapons-tab projectile section shows a **Nocked** column (Arrow/Bolt or empty) + ↻ Reload, only when `trackAmmo` is on. **Slings (SL) and any non-mapped category never deplete.** No special arrow/bolt types yet (always `regular`).

**Thrown weapons / grenades** (`thrown` type, and `projectile` type with a thrown category — `SR3EItem._isConsumable`): carry a `quantity` and are decremented 1 per use (`_consumeThrown`) when `trackAmmo` is on. The weapons-tab thrown section shows `×qty`.

**Empty = inoperable** (when `trackAmmo` is on): `rollWeapon` bails at the top if a firearm or nocked bow/crossbow has `loadedRounds ≤ 0`, or a consumable has `quantity ≤ 0`. The roll dice icon is rendered faded + struck-through (`_itemControls` `rollDisabled`, gated by `SR3EActorSheet._weaponOutOfAmmo` for firearms & bows / inline for thrown). The Reload button stays active so you can refill.

**Vehicle-mounted weapons** keep their own AV-munition checkbox in the `🚗` firing dialog — they do **not** use the clip/reload system (built for vehicle-vs-vehicle). Character firearm dialogs no longer have a manual AV checkbox (driven by Anti-Vehicle ammo type).

### Range (firearms, bows/crossbows, thrown)
Auto-measured from tokens when available, otherwise manual. Applies to `firearm`/`projectile`/`thrown` in the single-target `rollWeapon` path (AoE/grenades use the scatter flow instead).
- **Distance**: `SR3EItem._measureDistance(aToken, tToken)` via `canvas.grid.measurePath` (scene units assumed **metres**). Attacker token = `actor.getActiveTokens()[0]`. Target token = the single canvas target (`game.user.targets`) if present, else the chosen actor's first token. Target acquisition: `SR3EItem._acquireCanvasTarget()` (one canvas target → skips the actor dialog), else `_promptTarget`.
- **Bands**: `SR3EItem._getRangeBands(actor)` → weapon `rangeOverride` ("5/15/30/50") → fixed metre table `SR3E.weaponRanges[category]` (firearms) → Strength-scaled `SR3E.weaponRangeMultipliers[category]` × effective STR (bows/thrown).
- **Classify**: `SR3EItem._rangeBandForDistance(bands, metres)` → `{idx,label,tnMod,beyond}`. TN modifier from `SR3E.rangeTN` = `[0,1,2,5]` (Short 4 / Medium 5 / Long 6 / Extreme 9). Beyond Extreme warns but still allows.
- **Override at fire time**: range is NOT pre-baked into `extraTNMod`; it's passed to `_promptWeaponRollOptions` as `rangeInfo` and rendered as an editable **Range dropdown** (pre-set to the measured band, shows measured metres). Changing it recomputes the TN live via a `renderDialogV2` hook guarded by `#sr-range`. The TN field stays the authoritative value on confirm.

### Attacking from the canvas
Two entry points besides the sheet (both fire ready weapons via `_sr3eReadyWeapons`: firearms with ammo loaded when tracking, equipped melee, thrown w/ quantity, bows/crossbows with a nocked arrow/bolt when tracking, slings, **and combat/damaging spells — those with a damage code — for Awakened actors**):
- **Token HUD** (`renderTokenHUD` hook, sr3e.js): adds a 🎯 crosshair button on owned character/npc tokens → `_sr3eQuickAttack(actor)` opens a picker (or fires directly if only one ready) → `_sr3eFireWeapon` dispatches `rollMelee`/`rollWeapon`/`rollSpell`. Works for all players (system code, not a macro).
- **Hotbar drag** (`hotbarDrop` hook + draggable `.weapon-section .item-row` emitting `{type:'Item', uuid}`): creates a "Fire: \<weapon\>" **script macro**. ⚠ Script macros only run for users with script-macro permission (off for the base Player role) — the Token HUD path has no such restriction.

### Foundry integrations (tokens / statuses / enrichers)
- **Token wound bars**: `preCreateActor` (sr3e.js) defaults character/npc prototype tokens to `bar1=wounds.physical`, `bar2=wounds.stun` (fill as damage rises), `OWNER_HOVER`. Only affects newly-created actors. Wounds are `{value,max}` so Foundry treats them as trackable.
- **Status effects**: custom SR conditions appended to `CONFIG.statusEffects` (init): `sr3e-sustaining/-fulldefense/-dumpshock/-astral/-dual/-vr` + core (prone/unconscious/dead…). The `updateActor` hook (gated to `game.users.activeGM.isSelf`) auto-toggles `sr3e-astral`/`-dual` from `astralMode`, `sr3e-vr` from `matrixUserMode` (VR-Cold/Hot), `sr3e-fulldefense` from `fullDefense`, via `actor.toggleStatusEffect`.
- **Auto-defeated**: same `updateActor` hook — when a wound track is full → combatant `defeated=true` + `unconscious` overlay; physical full AND overflow > Body → `dead` overlay (SR3 p.126). Reversible on healing.
- **Text enrichers**: actor Biography/Notes render as read-only enriched HTML (`_bioField` + `_enrichBioFields` in `_onRender`, via `TextEditor.enrichHTML`) with an ✎ Edit toggle revealing the textarea; submit-on-change re-renders back to enriched. Chat-card content is auto-enriched by core. Item/actor edit fields stay plain textareas by design.
- **AoE / grenade flow (RAW scatter-first)**: requires a scene. `rollWeapon` AoE path:
  1. **Nominate** the blast point — `_placeBlastTemplate`: a plain **PIXI.Graphics circle** (added to `canvas.interface`) that follows the cursor — left-click detonates, right-click/Esc cancels, destroyed via PIXI. Records `aoeCenter` (scene coords) + the thrower token centre. *(Foundry v14 deprecated both the MeasuredTemplate **document** and **placeable** — merged into Region — so the aiming preview uses no MeasuredTemplate at all, avoiding every compatibility warning.)*
  2. **Roll options** — `_promptWeaponRollOptionsAoE(rawDamage, actor, {throwDistance})`: grenade type (Standard/Aero/Launcher), Blast (offensive/defensive), damage code, **auto range-TN** by type from `SR3E.grenadeRangeTN` = `[0,1,4,5]` (TN 4/5/8/9, SR3 p.118) (`SR3E.grenadeTypes[type].rangeMult × STR` or `rangeFixed`, recomputed on type change), and a Confined-Space tickbox. No targets chosen here.
  3. **Throw roll** (`rollPool`) carries `aoeCenter / aoeRadius / aoeThrowerCenter / grenadeType / aoeChunky` in the roll state.
  4. **Resolution** (`SR3EActor._postWaveCard`, the `state.isAoE && state.aoeCenter` branch — runs **before** the `successes===0` check, so a grenade always detonates): rolls scatter (`scatterDice` d6) − `successes × scatterReduction`; **relocates the epicentre** along the throw axis (dir 1 = overthrow, 4 = short); creates a result template at the landing spot; **re-detects every token in range — including the thrower**; draws a landing marker as a **Region document** (circle shape, `visibility: ALWAYS` — synced & visible to **all players**, deleted warning-free since Region isn't deprecated). If the thrower lacks Region-create permission it falls back to a **local PIXI circle** (tracked in `game.sr3e._blastMarkers`). The chat 🧹 Clear button removes whichever was made (`data-region-id` → region `delete()`; `data-marker-id` → PIXI `destroy()`). Per-target power = base − distance × falloff (**offensive** −1/m, **defensive** −2/m, the Blast select; or the **Chunky Salsa GUI** `game.sr3e.openChunkySalsa({...returnOnly})` when confined). Posts a soak card per caught token (impact armour). Wound modifiers apply to the throw. Damage is base power − distance, never success-staged (successes only tighten scatter).
- `_openChunkySalsaCalculator(opts)` posts soak cards itself when called with no `returnOnly` (the Rollable Tables button); returns per-target codes when `returnOnly:true`.
- *(The dead remnants of the pre-scatter rework — `_promptTargetsAoE`, `_tokensInBlast`, the `aoeTargetIds`-gated branch in `_postWaveCard` and its `aoeTargetIds`/`chunkySalsa` payload plumbing, and `rollPool`'s inert `options.defaulting` +4 — have been removed.)*
- **Shared blast-area marker**: `SR3EActor._drawBlastArea(center, radiusM, {name,color})` → `{regionId, markerId}` (Region with `visibility: ALWAYS`, local PIXI fallback) and `SR3EActor._clearBlastButton({regionId,markerId})` build the marker + chat 🧹 Clear button. Used by both grenade resolution and **spell AoE** (purple). Spell AoE has **no scatter/falloff** — `SR3EItem._actorsInRadius(center, radiusM, caster)` auto-detects targets at cast time; each resists at full Force.

### Melee combat flow (SR3 pp.122–123)
1. Attacker clicks melee weapon (or Unarmed) → target. Non-adjacent tokens warn but proceed
2. Defender auto-uses equipped melee weapon, then unarmed/cyber, then bare hands (STR M)
3. **Reach**: one modifier = the difference in reach (trolls +1 via `system.metatype`), applied by
   default as −N to the **longer-reach side's** TN (`reachNote` on the card; the GM can move it to +N
   on the other side by editing the TN)
4. TN = 4 + reach modifier + wounds + sustaining (+ defaulting, + called shot)
5. Combat Pool on each side is capped at that side's skill dice (p.43); over-cap warns
6. Compare: 0–0 = nobody hits. Otherwise **ties go to the attacker** (p.123); net 0 = base damage
7. Winner's damage stages up by net successes → loser gets Resist Damage
### Skills: Active vs Knowledge — `isActiveSkillItem` (config.js)
**Every skill lookup that rolls a skill** (combat, magic, Matrix, vehicles, defaulting) filters with
`isActiveSkillItem(item)`: the **category** decides (`skillTypeForCategory`), the stored `skillType`
is only the fallback for uncategorised skills. Knowledge/Language skills are never rolled as Active
skills even when their names match (e.g. a "Computer Theory" knowledge skill vs `/computer/`).
- **Martial Arts** (category of `MA:` styles) is an **Active Combat** category: linked to Strength,
  uses Combat Pool (CC p.88); maneuvers (`MN:`) are its specialisations (CC p.90). The style name is
  **free text** (custom styles, CC p.88; `FREEFORM_ACTIVE_CATEGORIES`) with the book styles as suggestions.
- **Martial Arts Knowledge** is a separate **knowledge** category (same style names, filled in from the
  Martial Arts list, or custom). It can never be used in combat.
- Karma costs use the same classification (`SR3EActorSheet._isActiveSkill` → `skillTypeForCategory`).
- Free-text skill names (knowledge topics, custom styles) also set the item's `name` (`.skill-freeform-name`).

### Knockdown (CR 124)
After damage from a ranged or melee hit is **assigned**, `handleAssignDamage` posts a Knockdown card
(`_postKnockdownPrompt`) when the assign payload carries `knockdown` (`_knockdownCtx`: only for
combat strikes — not dumpshock, falling, collisions or drain). Body Test vs ⌊Power ÷ 2⌋ (ranged), the
striker's Strength (melee; `strikerActorId` = whoever won the exchange), or full Power (gel). Needs
L 2 / M 3 / S 4 successes; Deadly always falls. 0 = prone (status toggled), fewer = staggers 1 m
(+2 TN if blocked). `.sr-knockdown-btn` → `handleKnockdownClick` → `rollPool` with `isKnockdownRoll`.

### Full Defense (CR 123–124) — melee only
The boxing card has a defender **Full Defense** checkbox (pre-ticked when the actor's
`system.fullDefense` is set via the sheet toggle). Ticked: the defender's skill test takes **no
Combat Pool** (warned and zeroed) and the defender **never deals damage**. More defender successes =
blocked. Otherwise the result card posts a 🛡 Defend button (`fullDefense: true`, attacker's net
successes, base damage): dodge with Combat Pool at TN 4 (+ melee mods; clean miss if dodge > net),
then the soak card stages **up by (net − dodge)** and **down by resistance ÷ 2** as two separate steps.

### Surprise (CR 108–109) — `SR3ESurprise.js`
GM tool on the Rollable Tables tab. Participants (combatants → scene tokens → actors), sides A/B,
ambusher (−2 TN) and a TN modifier per row. Reaction vs TN 4 (+ wounds + sustaining), Rule of Six
resolved silently (or physical dice). The card shows, per character, who they can act against,
who surprised them, and **completely surprised** (every opponent rolled more). Pairs are stored in
the hidden world setting `surpriseState` (GM writes, all clients read): the Defend dialog, the melee
roll and `rollWeapon` **warn** (never block) when a surprised character acts against, or uses Combat
Pool against, the opponent who surprised them. Cleared by the card's 🧹 button, a new test, or a new
combat round.

### Page-reference tooltips — `SR3EPageRefs.js`
`PAGE_REFS` maps buttons (by `data-action`, chat-button class, GM tool, HUD and tracker classes) to a
book page; `applyPageRefs(root)` appends "📖 CR 109" to the element's `data-tooltip` (keeping any
existing hover text, removing the native `title`). Hooks: `renderApplicationV2` (sheets, dialogs,
sidebar, HUD), plus `renderRollTableDirectory` / `renderTokenHUD` / `renderCombatTracker` /
`renderChatMessageHTML`, registered **last** in `sr3e.js`. First match wins, so sheet-scoped entries
(`within`) come first; Matrix entries can be `{ defragged, orthodox }`. **When you add a button, add
its page here.** Codes: CR (core), CC (Cannon Companion), MD (Matrix Defragged), R3 (Rigger 3 Revised);
book pages, not PDF pages.

### Called shots (SR3 p.114)
Available on **all single-target weapons except AoE/grenades** — firearms (any mode **except Full
Auto**), bows/crossbows, thrown, and melee. Declared before the roll; **+4 TN**, with two
mutually-exclusive options. **Take Aim** folds in as **−1 TN per point** (1 Simple Action each).
- **Stage up damage**: base Damage Level +1 (L→M→S→D, cap D), resolved normally otherwise.
- **Specific sub-target**: a named component on a vehicle-sized+ target (tires, window, fuel tank…);
  normal damage rules, GM adjudicates destruction (usually Moderate+).
- **Ranged**: built into `_promptWeaponRollOptions` (the `#sr-called` select + `#sr-aim` + sub-target
  field). The +4/−aim is **folded live into the TN field** (same `renderDialogV2` hook as the range
  dropdown, now guarded on `#sr-damage`); stage-up rewrites the returned `damageCode` **before** any
  vehicle Power/2. The caller (`rollWeapon`) passes `calledShotAllowed = mode !== 'FA'` and appends a
  🎯 note to the card label.
- **Melee**: a standalone `SR3EItem._promptCalledShot(actor)` dialog (attacker only) runs after
  defaulting; its `tnMod` is baked into `atkTN`, and `calledShot`/`calledShotTarget` ride in the
  boxing-card ctx. `handleMeleeRoll` adds the extra stage **only when the attacker wins**
  (`winnerIsAtk && ctx.calledShot==='stage'`); the card header shows the declaration.
- **Not wired**: vehicle-mounted weapons (`rollVehicleWeapon` uses its own 🚗 dialog) and spells.

### Damage staging
Power (number) + Level (L/M/S/D) + optional Stun flag
- Each 2 net successes = +1 stage (L→M→S→D)
- Once at D, each additional 2 successes = +1 power
- Stun damage goes to stun track; physical to physical track
- GM applies manually

### Combat pool
- Derived: ⌊(QUI + INT + WIL) / 2⌋ + `combatPoolMod` − armour encumbrance (wounds do **not** reduce it)
- **Armour encumbrance** (SR3 p.285): for every 2 full points the higher of Ballistic/Impact exceeds
  Quickness, −1 Combat Pool die. Quickness itself is not reduced
- Dice added to any one test are capped at that test's skill dice (p.43)
- Tracked via `combatPoolSpent` on actor system
- Available = derived − spent
- Spent when allocated to attack, dodge, or melee
- Refreshed at end of combat (GM prompted: "Refresh all combat pools?")

### Spell pool (Awakened characters only)
- Derived: ⌊(INT + WIL + MAG) / 3⌋ (effective Magic; SR3 RAW Spell Pool)
- Tracked via `spellPoolSpent` on actor system (manual adjustment via `spellPoolMod`)
- Available = derived − spent
- Spent when allocated to spellcasting
- Null / hidden for non-Awakened actors (Magic attribute = 0)

### Spellcasting flow
1. Caster clicks "Cast" on a spell row (magic tab)
2. Choose Force dialog — note shown if Force > Magic (drain becomes Physical). For damaging spells (item `damage` non-empty) it also has a **Damage Level** dropdown (L/M/S/D, default = the spell item's level); the chosen level drives **both** the target's base damage **and** the caster's drain level. **AoE spells** (Range code contains `(A)`, e.g. `LOS (A)` — there is no separate AoE flag) also show an **Area radius (m)** input (default = caster's **Magic** attribute, editable).
3. Targeting (**no dodge** — combat spells are resisted, not dodged):
   - **Single**: target dialog only.
   - **AoE** (`SR3EItem._placeBlastTemplate` cursor aim → `_actorsInRadius`): nominate the area centre on the canvas; **every live actor (not the caster, not vehicles) inside the radius is auto-detected** as a target — no manual checkbox list, **no scatter, no falloff**. A purple **Region** area marker is drawn for all players (`SR3EActor._drawBlastArea`, local PIXI fallback) with a 🧹 Clear button on the result card. Off-canvas → falls back to the manual checkbox dialog (`_promptTargetsMulti`). Empty area → casts anyway (drain still applies).
4. Allocate Spell Pool dice dialog (if any available)
5. **Casting = SR3 opposed test.** Caster rolls Sorcery + Spell Pool vs **TN = the spell's Target attribute** on the target — `SR3EItem._parseSpellTarget` (the single parser for both cast TN and resist): `W`→Willpower, `B`→Body, `I`→Intelligence, `Q`→Quickness, `F`→Force (the TN, not a target attribute), a number→fixed TN, blank/`OR`/unknown→Mana=Willpower/Physical=Body. **Any `(R)/(T)/(RC)/(V)/(DT)` suffix is stripped and ignored** (so `W(R)`, `4(V)` parse cleanly). For AoE the **primary** target sets the cast TN. Rule of Six throughout.
6. On the caster's final wave (allDone):
   - 0 successes: spell fails (targets auto-resist), no effect — drain still posted.
   - 1+ successes: damage is **not** pre-staged; each target gets a **"Resist Spell"** button carrying the caster's successes + base damage (`SR3EActor._spellResistButton`). Caster always gets a **"Resist Drain"** button. The card shows the **cast TN's source** (`spellContext.tnSource`, e.g. "Dave Decker's Willpower") and the **staging the cast hits produce** (base → staged, before the target's resistance reduces it).
   - If anyone has a Spell Defense pool, a **Counterspelling** card posts first and reduces the caster's successes (`_postSpellResistOrDoneCard` → same Resist Spell buttons).
7. **Resist Spell** (`_postSpellSoakCard` → `handleSpellResistRoll`): target rolls the **spell's Target attribute** — the *same* `SR3EItem._parseSpellTarget` is reused so the resist attribute always matches the cast — **attribute only, no pool** — vs **TN = Force** (interactive). **Net = caster successes − resister successes** (`isSpellResist` branch in `_postWaveCard`): ≤ 0 → no effect; otherwise `stageDamage(base, net)` → **Assign Damage** button. **There is no separate soak** — the resistance test *is* the defence.
8. Drain resist: Willpower dice, two components (`SR3EItem.parseDrainFormula(drainStr, force, damageLevel)`):
   - **Power → TN** = ⌊Force/2⌋ + the **modifier outside the brackets** (the ½F base is implicit, not written; default +0).
   - **Level** = the nominated Damage Level + the **modifier inside the brackets** (`(+1)` or `(DL+1)`/`(Damage Level +1)` both = +1 stage; `(DL)`/`()` = +0; `(DL-1)` = −1).
   - e.g. **Manaball `(DL+1)`** at Force 6 / Serious → TN ⌊6/2⌋=3, level Serious+1 = **Deadly** → "3D".
   - *Legacy:* a code with an explicit `F` formula (e.g. `(F/2+1)S`) uses that as the TN; level = nominated level (or a bare letter for non-damaging spells). Stage down by Willpower successes.
   - Remaining drain = **Stun if Force ≤ Magic, Physical if Force > Magic** (SR3 RAW — the caster's Magic attribute, not Sorcery). **Astrally projecting** casters always take Physical drain.
   - Drain TN also gets +2 after a Sorcery Rule of One (`drainTNMod`, p.182) and the sustaining modifier.
9. Spell Pool dice per cast are capped at Sorcery (p.182); over-cap warns.
10. **Elemental manipulations** (spell `elemental` checkbox, or Manipulation + a known elemental name;
   `SR3EItem.isElementalSpell`): a **ranged attack** (SR3 p.196) at TN 4 using the Damage Level
   dropdown, Power = Force, Physical. Each target gets a 🛡 Defend button (dodge allowed except for
   AoE), then a soak with **half impact armour** (`halfImpact`). No Spell Resistance or Spell Defense.
- Sheet displays as "available / total"

### Conjuring / Summoning flow (`SR3ESpiritSummoning.js`)
Wired in (Magic tab → summon). SR3 RAW:
1. **Summon dialog** (`openSummonDialog`): pick spirit type + Force + **Hold back dice** (0…Conjuring−1, saved for the Drain Resist). Live preview shows the drain level (Force-vs-Charisma table) and Stun/Physical. Reminder that totem/foci dice may be added.
2. **Conjuring Test** (`rollPool`, `isConjuringRoll`): pool = **Conjuring skill − held-back**, TN = **Force**. **Each success = one service** (straight success test — no spirit resistance). 0 successes → no spirit (Drain still applies).
3. **Drain** (always, even on failure): **Level from the Force-vs-Charisma table** (`SR3ESpiritSummoning._conjuringDrainLevel`: F≤½C Light, ≤C Moderate, ≤1.5C Serious, else Deadly — computed at cast), **TN = Force**, resisted with **Charisma + held-back dice** (`_postDrainCard` with `resistAttr:'charisma'`, `bonusDice`). Physical if Force > Magic, else Stun.
- Force above 2 × Magic warns (SR3 p.188).
- **Spirit stats** come from the SR3 pp.266–268 tables in `SR3ESpiritSummoning.js`: `CLASSES` holds
  one entry per stat block (`ROW(b,q,s,r,init)` attributes, `move` = running modifier, `attack(F)`),
  `SPIRIT_TYPES` holds each type's **powers / weaknesses exactly as printed**, `innate` spell and
  `noPhysicalAttack` (wind spirits). Immunity to Normal Weapons comes from **Materialization**
  (`flags.The2ndChumming3e.armorNormal` = 2 × Essence, applied on the soak card; SR3 p.264).
- On summoning, `_createSpiritActor` gives the spirit its **book attack** as a melee item (equipped),
  its **innate spell** as a spell item flagged `innate` (`rollSpell`: Sorcery and Force = Essence, no
  Spell Pool, `spellContext.noDrain` → no Drain button; SR3 p.264), and writes `_spiritNotes` into
  `system.notes`. Spirits roll **Reaction** for physical attacks (SR3 p.265, Statistics Key;
  `_buildMeleePoolInfo` checks the `isSpirit` flag), with Combat Pool capped at Reaction.
4. **Result** (`confirmSummoning`): "Confirm Summoning" button creates the spirit actor bound for *successes* services and adds it to the tracker **only if a combat is already running** (`game.combat?.started`) — summoning never starts/activates combat.

---

## Actor data model

### Key system fields (character/npc)
```
system.attributes.body.base / .value
system.attributes.quickness.base / .value
system.attributes.strength.base / .value
system.attributes.intelligence.base / .value
system.attributes.willpower.base / .value
system.attributes.reaction.value / .reactionBonus / .diceBonus / .override
system.attributes.essence.value
system.attributes.magic.base / .value
system.wounds.stun.value / .max
system.wounds.physical.value / .max
system.woundMod                    ← derived, written by prepareDerivedData
system.derived.combatPool          ← derived
system.derived.availableCombatPool ← derived (combatPool − combatPoolSpent)
system.derived.spellPool           ← derived ⌊(INT+WIL+MAG)/3⌋, null if not Awakened
system.derived.availableSpellPool  ← derived (spellPool − spellPoolSpent), null if not Awakened
system.derived.initiative          ← derived (reaction + woundMod)
system.derived.initiativeDice      ← derived
system.combatPoolSpent             ← persisted, tracks pool usage mid-combat
system.spellPoolSpent              ← persisted, tracks spell pool usage mid-combat
system.equippedArmor               ← item ID string
system.equippedMelee               ← item ID string
system.karmaPool                   ← persisted, Karma Pool size (burning lowers it)
system.karmaPoolSpent              ← persisted, Karma used since the last refresh
system.astralMode                  ← persisted: '' | 'physical' | 'dual' | 'astral'
system.matrixUserMode              ← persisted: '' | 'TRM' | 'AR' | 'VR-Cold' | 'VR-Hot'
system.recoilCompensation          ← persisted, cyber/body recoil comp (edited on Cyber tab)
system.roundsFiredThisPhase        ← persisted, recoil accumulator; reset each phase
system.sustainedSpells             ← persisted, +2 TN per spell on all tests (SR3 p.178)
system.wounds.overflow.value       ← persisted, Physical damage beyond the track (dead when > Body)
```

### Item types and key fields
- `firearm`: `damage` (string e.g. "9M"), `category` (weapon code), `mode` (e.g. "SA/BF/FA"), `ammunition` (capacity string e.g. "15(c)"), `recoilMod` (weapon-mounted comp), `rangeOverride` ("S/M/L/E" metres, e.g. "5/15/30/50"), `loadedAmmoType` / `loadedRounds` (current magazine)
- `melee`: `damage` (string e.g. "9M"), `reach` (number), `category` (weapon code)
- `projectile` / `thrown`: `damage`, `category`, `quantity` (thrown weapons consume `quantity`; bows/crossbows instead nock a single arrow/bolt via `loadedAmmoType`/`loadedRounds` — see Bows & crossbows above). `projectile`/`thrown` use Strength-scaled range bands.
- `ammunition`: `ammoType` (key into `SR3E.ammoTypes`), `loadMechanism` (c/m/cy/b/d/sb/internal + arrow/bolt), `rounds` (stockpile total) + descriptive fields. NO power/armour data fields — rules are in config
- `armor`: `ballistic` (number), `impact` (number)
- `skill`: `rating`, `linkedAttribute`, `specialisation`
- `spell`: `type` ("Mana"/"Physical" — sets **only the damage track**: Mana → Stun, Physical → Physical; it does **not** set the resist attribute), `target` (sets the **resist attribute *and* the cast TN** — `W/B/I/Q/F`/number, suffixes stripped — `SR3EItem._parseSpellTarget`), `category` (**Combat = damaging**: shows the cast Damage-Level dropdown), `drain` (drain-Power/TN formula e.g. "(F/2)" or "(DL+1)" — level = nominated Damage Level ± a `DL` token), `range` (Touch/LOS; an **`(A)` suffix = area effect**, no separate flag), `duration`. **No damage code** — spell power = Force and the level is chosen at cast (the `damage` field is hidden/legacy; only `drain` is required for a complete spell).
- `drug`: reference-only item type (no roll/mechanic automation — the system has no drug rules yet). `category` (Pharmaceutical Compounds / Depressants / Designer Drugs / Hallucinogens / Magical Compounds / Narcotics / Stimulants), `addiction` (e.g. "2M", "4M+3P", "5M/5P" — M=Mental, P=Physical, all free text), `tolerance`, `effect`, `speed` (onset time), `vector` (delivery method), `availability`, `cost`, `streetIndex`, `bookPage`, `notes`. Populated via `scripts/macros/populate-drugs.js` into the `sr3e-drugs` compendium pack.

### Weapon category codes → skills
```
HOPist/LPist/MPist/HPist/VHP → Pistols
MaPist/SMG → SMG
Carb/AsRf/SptR/Snip/LCarb → Rifles
LMG/MMG/HMG/MinG → LMG
ShtG → Shotguns
GrLn → Grenade Launchers
EDG → Edged Weapons
CLB → Clubs
POL → Pole Arms/Staff
WHP → Whips/Flails
CYB/UNA → Unarmed Combat
Bow/LCB/MCB/HCB/SL → Projectile Weapons (CR 86)
TK/SH/Imp/Ctrp/GR/BOL/THR → Throwing Weapons (CR 86; grenades included)
```

---

## Key methods reference

### SR3EActor
- `rollPool(pool, tn, label, options)` — entry point for all skill/attribute rolls
- `_rollWave(count, tn, isFirstWave, prevDice, explodeIdx)` — rolls one wave of dice
- `_postWaveCard(state)` — posts a chat card for a wave result
- `handleExplosionClick(payloadJson)` — static, handles explosion button clicks
- `spendCombatPool(amount)` — spends from available pool, returns actual spent
- `refreshCombatPool()` — resets combatPoolSpent to 0
- `_postSoakCard(payload)` — posts editable soak card for this actor
- `postSoakCard(actorId, payload)` — static wrapper, safe actor lookup
- `handleSoakRollClick(btn)` — static, handles soak roll button
- `postMeleeCard(ctx)` — static, posts boxing card
- `handleMeleeRoll(btn)` — static, rolls both sides and posts result
- `handleDefendClick(payload, physicalDice)` — static, the post-attack Defend dialog (dodge dice + TN, or no dodge → soak)
- `_rollDodge(targetActor, dodgeDice, dodgeContext)` — static, fires dodge roll (TN from `dodgeContext.dodgeTN`)
- `rollInitiative(options)` — rolls initiative; `options.physicalDice` skips virtual roll and prompts for manual entry

### SR3EItem
- `rollWeapon(tn, options)` — ranged attack flow (reads loaded ammo, fire mode, recoil; decrements magazine)
- `rollMelee()` — instance: melee attack flow → calls `rollMeleeAttack(this.actor, this)`
- `rollMeleeAttack(actor, atkWeapon)` — static: shared melee flow for a real Item OR a synthetic weapon (adjacency warn → boxing card)
- `_unarmedWeapon()` — static: synthetic "Unarmed Combat" attacker weapon ((STR)M Stun, reach 0, UNA). Built-in, not a real item; triggered from the Cyber & Unarmed sheet row (`rollUnarmed` action → `_onRollUnarmed`) and the canvas picker (`_sr3eReadyWeapons` appends it; `_sr3eFireWeapon` routes `_unarmed` items to `rollMeleeAttack`)
- `_buildMeleePoolInfo(actor, weapon)` — static: builds the boxing-card pool info. **Unarmed skill choice:** Unarmed Combat and **Active** martial-arts skills (`isMartialArtSkill`: category *Martial Arts* or a legacy `MA:` name) are interchangeable — use the **highest-rated**; *Martial Arts Knowledge* skills never count; default (interactive) only if none exist. The chosen skill's name is shown on the card.
- `promptDefaultChoice(actor, opts)` — static async: the **SR3 Default Table** dialog (specialization +3 / skill +2 / attribute +4). Returns `{ mode, pool, tnMod, allowPool, label }` or `null` (cancelled). `opts = { message, linkedAttr, title }`. See the **Defaulting** section.
- `_tokensAdjacent(aToken, tToken)` — static: true when tokens are in the same/adjacent square (melee range warn)
- `reload()` — firearm **or** nocked bow/crossbow: prompt a compatible stockpile, swap the magazine (capacity 1 for bows), subtract from stock
- `_usesNockedAmmo()` / `_weaponLoadMechanism()` / `_weaponMagazineSize()` — bow/crossbow nocked-ammo helpers (category → arrow/bolt, capacity 1); the latter two also cover firearms
- `_promptFireMode(availableModes, actor, weapon, isHeavy)` — static, fire-mode + editable recoil-comp dialog
- `_parseLoadMechanism(capacityStr)` — static, "15(c)" → 'c'
- `_parseMagazineSize(capacityStr)` — static, "15(c)" → 15
- `_promptReloadChoice(stock, weapon, magSize, trackOn)` — static, reload selection dialog
- `_getRangeBands(actor)` — range bands: override → fixed (firearms) → STR-scaled (bows/thrown)
- `_rangeBandForDistance(bands, metres)` / `_measureDistance(aToken, tToken)` / `_acquireCanvasTarget()` — static, range classification + token distance + canvas target
- `parseDamageCode(code)` — static, returns `{ power, level, isStun }`
- `stageDamage(base, netSuccesses)` — static, returns staged `{ power, level, isStun }`
- `_getEquippedMelee(actor)` — static, finds equipped/fallback melee weapon
- `_promptTarget(attacker)` — static, shows target selection dialog
- *(`_promptDodgeDeclaration` is no longer used by `rollWeapon`: the defender decides after the attack roll via `SR3EActor.handleDefendClick`)*

### SR3ECombat
- `_nextTurnSR3()` — SR3 pass-based initiative advancement
- `_nextTurnSR2()` — SR2 flat queue advancement
- `endCombat()` — override, prompts pool refresh before ending

---

## CSS custom properties
```css
--sr-bg, --sr-surface, --sr-card   ← background layers
--sr-border, --sr-border-hi        ← borders
--sr-text, --sr-muted, --sr-dim    ← text colours
--sr-accent                        ← blue, primary interactive colour
--sr-gold                          ← #c8a040, used for karma/explosion/soak
--sr-green, --sr-green-bg          ← success/dodge success
--sr-red, --sr-red-bg              ← failure/damage/melee
--sr-amber, --sr-amber-bg          ← warnings/defaulting
--r, --r-lg                        ← border radius tokens
```

---

## Two-track Matrix system

The system supports two mutually-exclusive Matrix rulesets, toggled via the **`matrixRuleset`** world
setting (Configure Settings → System → Matrix Ruleset). **Changing this requires a full Foundry
restart** (`requiresReload: true`). A red warning is injected into the settings UI by the
`renderSettingsConfig` hook.

| Setting value | Ruleset | Sheet classes registered |
|---------------|---------|--------------------------|
| `'defragged'` (default) | **Matrix Defragged v2** | `SR3EHostSheet`, `SR3EICSheet` |
| `'orthodox'`  | **Orthodox SR3** (core book Ch. 8) | `SR3EHostSheetOrthodox`, `SR3EICSheetOrthodox` |

The character sheet (`SR3EActorSheet`) renders its Matrix tab differently depending on the setting:
- **Defragged** — Hacking Pool (INT+MPCP/3 from equipped cyberdeck item), node tracking, Overwatch.
- **Orthodox** — `system.orthodoxDeck.*` fields (MPCP, Active Memory, Hardening, Response, etc.),
  Loaded Programs list (program items with memory tracking), **Matrix Condition Monitor** (10-box
  track), Cyberdeck picker (from `sr3e-odm-cyberdecks`), Program picker (from `sr3e-odm-programs`).
  Hacking Pool = `⌊(INT + MPCP) / 3⌋` via `system.orthodoxDeck.mpcp`.

**Key data model fields for Orthodox SR3 (on `CharacterData` / `NpcData`):**
- `system.orthodoxDeck.{ mpcp, activeMemory, storageMemory, hardening, responseIncrease, ioPeed }` — persisted
- `system.orthodoxRunState.{ hostId, hostName, securityCode, securityValue, securityTally, personaBod, personaEvasion, personaMasking, personaSensor }` — current run state
- `system.orthodoxMatrixCM.value` — Matrix Condition Monitor boxes (0–10); crash at 10 → dumpshock

**Orthodox cybercombat (SR3EActor.js, book-checked; don't revert):**
- Hacking Pool: Orthodox code reads `derived.availableOrthodoxHackingPool` (never `availableHackingPool`,
  the Defragged pool). Both pools share the `hackingPoolSpent` counter; a world uses one ruleset.
- Alert status lives on the **host** (`orthodoxAlertLevel`: none | passive | active; 'shutdown' reads
  as active). `SR3EActor.orthoAlert(host)` / `orthoAlertMod(host)`: passive and active both +2 (CR 211).
  `orthodoxRunState.alertLevel` on the decker is no longer used.
- Running IC = host's `orthodoxActiveIC` list ∪ IC with `deployed` + `activeHostId` (`orthoRunningIC`).
- Decker attack: utility rating = dice and Power, level from the utility name (`_orthoUtilityLevel`),
  IC are Legitimate (CR 224). IC attack: Security Value dice vs the Intruding column; the decker
  resists with persona Bod (+ Hacking Pool) vs Power − Armor. No opposed defence roll (CR 226).
- `_orthoResolveHit`: 0 attack hits = miss; otherwise `SR3EItem.netStage` on attack − resistance
  hits (tie = base damage). Boxes L1 M3 S6 D10 (`_orthoBoxes`); IC use `woundValue` (10-box
  monitor in Orthodox), deckers `orthodoxMatrixCM`.
- Condition Monitor modifier `orthoCMMod(boxes)`: 1/3/6 boxes = +1/+2/+3 TN (CR 125), on Matrix
  tests but not Damage Resistance. `orthoLoadedPrograms()` = programs without the `stored` flag;
  `orthoSleaze()` / `orthoDetectionFactor()` use loaded Sleaze programs too.
- IC types and grades: `ORTHO_IC_TYPES` / `orthoICType()` in config.js (core + MTX). Simsense
  overload (`_postSimsenseOverload`) follows persona damage from white or gray IC.
- Black IC (CR 230): the IC attack card carries `ctx.black`; the roll handler also rolls the
  decker's Body (lethal, Physical) or Willpower (non-lethal, Stun) at Power − Hardening and posts a
  normal `.sr-assign-damage-btn`. Hardening also lowers the icon's resistance TN (CR 206). That
  payload carries `blackFinal`: `handleAssignDamage` posts `_postBlackFinalShot` (MPCP attack,
  `.sr-black-final-btn`) once the decker is dead (lethal) or out (non-lethal). A black IC icon crash
  in `handleOrthodoxICAssign` posts "icon is down" instead of dumpshock; the next attack is +2 Power.
- Suppressed IC live in the decker's flag `suppressedIC` ([{id,name,rating}]); `orthoDetectionFactor()`
  subtracts one per entry (CR 212). Cripplers/rippers use `cripples` in `ORTHO_IC_TYPES`
  (`handleCripple`, `_postMpcpAttack`). Actions `rollOrthodoxManeuver` (CR 224–225) and
  `rollOrthodoxMedic` (CR 222) are on the actor.
- Tally changes go through `actor.orthoAddTally(n, reason)`, which whispers the GM every host
  trigger step reached (CR 211). Probe IC rolls in `handleOrthodoxSystemTestRoll` (CR 228).
  `orthoTriggerSteps(code, n, d6)` in config.js rolls a sheaf (CR 211).
- MTX interface: the decker's flag `orthoInterface` {asist 'hot'|'cold', dni, iccm} (sheet row,
  `actor.orthoInterface()`). `actor.orthoMatrixInit()` gives Matrix Reaction and dice for the sheet
  and `rollInitiative`. Cold ASIST zeroes `orthodoxHackingPool` in prepareDerivedData.
  `SR3EActor._orthoPoolCap(hp, base, what)` warns past the base dice (MTX 26).
- Random sheaves: `orthoGenerateSheaf({code, sv, count, d6})`, `orthoICRating(sv, roll)` and
  `orthoNastySurprise(d6)` in config.js (MTX 113–116). The book's tables are images in the PDF:
  typed copies are in `rules pdfs/text/typed/` (git-ignored). Render a PDF page to check a
  table: `pdftoppm -f N -l N -r 80 -png "rules pdfs/Shadowrun Matrix.pdf" out` (PDF page = MTX + 1).
- IC options (MTX 85–86) are the IC's flag `orthoICOptions` {armor, shield, shift, cascading,
  expertOffense, expertDefense, party, trap} (`SR3EActor.orthoICOptions(ic)`), set on the IC
  sheet. Cascading build-up is the flag `orthoCascade` {sv, rating}, capped by
  `orthoCascadeMax(code, original)`. `setFlag` merges objects: unset first to replace one.
- IC effects (MTX 103–106, SR3 p.228–229): the decker's flags `scoutDice` (built by scout IC, used
  by the next proactive IC attack) and `traced` (host id; `orthoAddTally` adds 1 more, IC attacks
  −1 TN). Blaster/sparky dumps are in `handleOrthodoxICAssign` (`_postMpcpAttack`, `_postSparky` →
  `handleSparky`). `rollOrthodoxICEffect()` (IC sheet ✴) runs tar baby/pit (`handleTarCrash`
  marks the utility `stored`), scramble, data bomb and Pavlov. Trace finish: `handleTraceDone`.
- UV hosts (MTX 48–49): the host's flag `orthoUV`; `SR3EHostSheetOrthodox.uvPanel(sys)` lists the
  rules, `actor.rollOrthodoxUVJackOut()` is the jack-out test. Paydata (MTX 50):
  `orthoPaydata({code, sv, d6})` in config.js; the book prints no Blue 4 (read as no defense).
- Frames and agents (MTX 88–91): the `agent` actor gets `SR3EAgentSheetOrthodox` in Orthodox worlds
  (fields `frameKind`, `orthoPersona`, `pilot`, `extraInitDice`, `utilityPayload`, `designerSkill`,
  `orthoUtilities`, `hackingPoolSpent`, `securityTally`; `rating` = core). `orthoFrameCheck()` in
  config.js checks a design. Orthodox code reads icons through `orthoHostId()`, `orthoPersonaAttr()`,
  `orthoCMValue()`, `orthoHackPoolAvail()`, `orthoMpcp()`, `orthoHardening()` so a frame can attack
  (`rollOrthodoxCybercombat`) and be attacked by IC like a decker; `rollOrthodoxComprehension()`.
- IC constructs (MTX 91–92): IC type `IC Construct`; its programs are the IC's flag `orthoConstruct`
  {programs: [{name, rating}], active}. `ic.orthoICActive()` gives the program in use (type, rating),
  used by the IC attack, ✴ effects and Probe Tests. `orthoConstructCheck()` in config.js.
- Worms (MTX 92–94): the decker's flag `orthoWorms` [{type, rating, drain}]; `ORTHO_WORMS` and
  `orthoDeathwormMod()` in config.js. `rollOrthodoxWormInfection()`, `rollOrthodoxWormEffect(idx, kind)`
  (crash/data/spawn/tape/disinfect), `orthoDatawormLogon()`; `orthoWormTN()` is added to the decker's
  System Test, attack, maneuver, Medic and icon-resistance TNs. One-off d6s use `SR3EActor._orthoD6`
  (rigged by the e2e harness).
- Otaku (MTX 133–146): the character's flag `orthoOtaku` {on, path, grade, age, echoes}
  (`actor.orthoOtaku()`, null if not one). `orthoLivingPersona()` (config.js and actor) gives the Living
  Persona Table + echoes; `orthoSetLivingPersona()` writes it into `orthodoxDeck` (kept editable, so
  ripper damage stays). Channels are Active skills in the **Otaku channels** category
  (`orthoChannel(sub)`), used to prefill the System Test's utility modifier. Complex forms are program
  items with the `complexForm` flag (no memory); read program ratings through `actor.orthoProgRating(p)`
  (cyberadept +1). `orthoInterface()` returns hot for otaku; `orthoMatrixInit()` INT + 4D6/5D6.
  Sprites and daemons are frame kinds (`ORTHO_FRAME_KINDS.sprite/daemon`, channels in the agent's flag
  `orthoChannels`). `rollOrthodoxFading()`; `orthoSubmersionCost()`, `orthoFadingTest()` in config.js.
- Orthodox IC and grid compendiums: `scripts/macros/populate-odm-ic.js` (one IC per `ORTHO_IC_TYPES`
  entry, ids `sr3eodmice000NNN`) and `populate-odm-hosts.js` (RTG System Ratings from SR3 p.203 and
  MTX 160–161, ids `sr3eodmhost000NN`, folders set after import). Rebuild in the test Foundry and copy
  `packs/sr3e-odm-ic` / `packs/sr3e-odm-hosts` back with an empty LOCK. Notes are plain text.
- Slow (SR3 p.222) rides on `rollOrthodoxCybercombat`: a utility named Slow sets `ctx.slow`; the IC
  rolls Security Value vs TN = Slow rating and `_postOrthoSlowResult` reports actions lost (net ÷ 2).
- Host builder: `orthoHostRatings({difficulty, d6})` (Host Rating Table, SR3 p.205) and
  `orthoShutdown({sv, d6})` (MTX 112) in config.js; host-sheet actions `buildHost` and `hostShutdown`.
- Programming (MTX 76–81): `orthoProgramSize/Plan/ProgrammingTN/UpgradeBase/ProgrammingResult/ProgrammingTeam`
  in config.js; `actor.rollOrthodoxProgramPlan()` (flag `orthoProgramPlan`) and `rollOrthodoxProgramming()`.
  The book's plan example (TN 3) disagrees with its table; the table is used.
- Data searches (MTX 129–131), **both rulesets**: `actor.rollMatrixSearch()` (🔎 on either Matrix tab);
  `MATRIX_SEARCH_TYPES`, `MATRIX_SAMPLE_DATABASES`, `matrixSearchTN/Hours/Splits/Max` in config.js. The table says
  terminal mode ×2 time, the text says tortoise ×3: both are offered (cyberterminal RI ≤ 1 ×2, tortoise ×3 +2 TN).
- Orthodox program compendium: `scripts/macros/populate-odm-programs.js` is the source (book text
  paraphrased with a page per entry, ids `sr3eodmprog000NN`); rebuild it in the test Foundry and copy
  `packs/sr3e-odm-programs` back with an empty LOCK.
- Browser tests: `tests/e2e/specs/orthodox.mjs` (runs last; switches the world to Orthodox with
  `H.setMatrixRuleset` and back).

**Compendiums (Orthodox only):**
- `sr3e-odm-cyberdecks` — populated from `rawdata/ODM-Cyberdeck.json` via `populate-odm-cyberdecks.js`
- `sr3e-odm-programs` — populated from `rawdata/ODM-Programs.json` via `populate-odm-programs.js`
- Program items store extra fields in `modules[0]` with `_odmType: 'orthodox'` (hardening, storageMemory, responseIncrease) since these don't map to the Defragged `CyberdeckData` schema.

---

## Matrix rules (Matrix Defragged v2)

### System Rating
- All Matrix-enabled devices have a System Rating (range 1–12, can exceed 12)
- Determines the **TN** for any action taken against a host or its assets
- Hosts: assigned by GM. Cyberdecks: equal to MPCP Rating. Other devices: Device Rating.

### Security Tiers
- All Matrix-enabled devices belong to a Security Tier
- Represented by a **colour** (flavour hint to deckers) and a **Security Threshold** (the actual firewall rating)
- Any hack attempt must generate successes **≥ Security Threshold**, or the action fails and the user's **Overwatch increases by 1**
- Cyberdecks determine their tier from their Firewall Rating

| Tier | Threshold | Colour | Description |
|------|-----------|--------|-------------|
| Ivory | 0 | Cream | No security. Toys and minor Matrix devices. |
| Blue | 1 | Blue | Low security. Public access: bus tickets, libraries. |
| Green | 2 | Green | Standard. Shops, petty outfits, public Matrix. |
| Orange | 3 | Orange | Challenging. Mid-size corps, corp offices. |
| Red | 4 | Red | Threatening. Classified info; agencies will kill to protect. |
| Black | 5 | Black | Dangerous. Top military/corporate/government SOTA. |
| Ultraviolet | 6 | Purple | Deadly. The Sixth World's greatest secrets. |

### Hacking Pool
- Formula: `Intelligence + ⌊MPCP / 3⌋` (MPCP = cyberdeck's MPCP Rating; MD p.11). Orthodox uses ⌊(INT + MPCP) ÷ 3⌋.
- Replaces the raw Intelligence roll — always pair with the appropriate skill

### User Modes and their effects
| Mode | Initiative | Biofeedback | Dumpshock |
|------|-----------|-------------|-----------|
| Tortoise (TRM) | Physical | Immune | — |
| AR | Physical | Immune | — |
| VR-Cold | Physical (MD p.10) | Stun overflow | Stun |
| VR-Hot | Matrix (Rating + Xd6) | Physical | Physical |

- Tortoise mode: +2 TN to all Matrix actions, immune to Biofeedback
- VR-Cold: overflow damage after stun track filled goes to physical; dumpshock = Stun
- VR-Hot: all damage physical; dumpshock = physical; uses Matrix initiative formula

**Dumpshock** (`SR3EActor._postDumpshockCard`, used by the GM trigger, Convergence and the Orthodox
deck crash). **Defragged (MD p.27)**: Serious, Power = System Rating, Tortoise/AR immune, VR-Cold
Stun / VR-Hot Physical, +2 TN for 10 minutes note. **Orthodox (SR3 p.227)**: Stun, Power = Security
Value, level from the Security Code (Blue L, Green M, Orange S, Red/Black D). Armour never applies
(`noArmor` soak payload). Neither book names the resisting attribute; Body is used.

### Hacking procedure (3 steps)
1. **Declare action** — attacker picks a node prompt (e.g. Duplicate/Download on DS)
2. **Check Security Threshold** — roll Hacking vs System Rating; need ≥ Security Threshold successes or: action fails + Overwatch +1
3. **Perform action** — if threshold met, action resolves (may require a second roll per the prompt's test field)

### Overwatch / Convergence
- Track: 10 boxes
- Each failed hack attempt (misses Security Threshold): Overwatch +1
- Box 10 = **Convergence**: Dumpshock attack (Power = System Rating) + GOD/corporate response + possible physical security

### Cybercombat procedure
1. **Attack** — attacker rolls Cybercombat + Hacking Pool dice vs base TN 4 (MD p.26)
2. **Defend** — defender rolls Cybercombat (or Firewall dice) vs base TN 4
3. **Compare** — net successes (attacker hits − defender hits). **Ties go to the defender** (MD p.26):
   the defender wins with net 0. A defender with no damage code, or 0–0, deals nothing
4. **Determine damage** — base = IC Rating + level (e.g. "6S"); stage up by net successes (every 2 net = +1 stage)
5. **Resist** — target rolls Body (physical) or System Rating (Matrix entity) vs Power; each 2 soak hits = stage down

### IC / Agent rules
- **Firewall** = host's Security Threshold (not a separate stat on the IC actor)
- IC initiative is tier-based (derived in `_prepareIC`):

| Tier | Initiative formula |
|------|--------------------|
| Ivory | Rating + 0d6 |
| Blue | Rating + 1d6 |
| Green | Rating + 2d6 |
| Orange | Rating + 3d6 |
| Red / Black / Ultraviolet | Rating + 4d6 |

- IC grading (White/Gray/Black) determines lethality; Black IC deal physical damage
- IC act on their own initiative in the Matrix combat tracker (type = `ic` actor)

### Official IC/Agent types (by grading)
- **White**: ARis, Authenticator, Looper, Mr. Medkit, Scrambler
- **Gray**: Blaster, Crippler, Dataworm, Gemini, Hydra, Sparky, Tar Baby, Tracker
- **Black**: Killer, Ripper

### Matrix Condition Monitor
- 10 boxes (same click-to-toggle pattern as physical/stun wound track)
- TN penalties at 3/6/8/10 boxes filled (+1/+2/+3/crash)
- Not yet implemented as a separate track on the host sheet

### Sys/Sec modifiers
| Condition | Modifier |
|-----------|---------|
| Hardlined (physical jackpoint) | −2 |
| Tortoise mode | +2 |
| Using comms only | +1 |

### Host sheet implementation notes (SR3EHostSheet.js)
- `securityTierName` change auto-fills both `securityTierColor` and `securityTierThreshold`
- Overwatch track (10 boxes, gradient green→amber→red→gold) increments on failed hacks
- Box 10 = Convergence (gold border)
- Default topology mirrors the canonical host system map: SAN (top) → SPU (centre) → SN (left) / DS (right) / CPU (bottom); I/O (upper-right) hangs off SAN
- Node shapes: SAN=rectangle, SPU=hexagon, DS=square, **SN=circle**, CPU=doubleHexagon, I/O=triangle

---

## Electronic Warfare — Flux / Footprint / ECM / ECCM / MIJI (R3 p.36-40, 137-138, 144-145)

A parallel-to-combat electronic-warfare layer for riggers. **Hybrid stat placement:**
- **Rigger (character/npc)** `system.ew`: `deckRating`, `fluxRating`, `protocolModule`. Edited on
  the **Matrix tab** ("Rigger — Electronic Warfare" block). Electronics(EW) skill (an Electronics
  specialisation) drives every roll.
- **Vehicle (network hub)** `system.ew`: `ecm`, `eccm`, `fluxRating`, `footprint`; plus
  `system.signalMonitor.{command,simsense,system}` (0-10 each) and `system.infiltration`
  (`intruderActorId`, `turnsRemaining`, `intrusionFactor`, per-channel `command/simsense/system`
  booleans). All on the vehicle sheet's **Electronic Warfare tab**.

**Complementary dice** = `min(Flux, skillRating)` extra pool dice (no special mechanic).
**Footprint** derived = `round((riggerDeckFlux + vehFlux + ECM) / 10)`; "↻ Recalc" writes it into
the editable field. Targeting the vehicle's Sig uses TN = Sig − Footprint.

**Signal Monitor** (`_signalChannel`/`_signalTier` on the vehicle sheet) is a 10-box track per
channel. Each row has an **Infil** toggle (`signalInfil` → flips `system.infiltration.<channel>`,
the same per-channel breach flag the infiltration roll/panel use) and **+1 / −1** degradation buttons
(`signalDamage`). **Until a channel is infiltrated its boxes and ±1 buttons are faded + locked**
(`.signal-faded`, plus a guard in `_onSignalBox`/`_onSignalDamage`); only Infil is clickable. MIJI
`applyDegradation` sets the breach flag true so a jammed channel never shows as locked. Degradation
tiers (`SR3E.electronicWarfare.degradationTiers`): 1-3 +1, 4-6 +2, 7-9 +3, 10 = channel lost.

**Degradation effects (R3 p.145) — how each tier modifier is applied:**
- **Simsense, VCR-jacked rigger = wound-equivalent (fully automatic).** `SR3EActor._jackedSignalMod`
  finds the drone the rigger is jumped into (`controlMode==='vcr'`, exclusive) and returns its
  Simsense tier as a +N TN penalty. It's folded into **every** `rollPool` (alongside `woundMod`, via
  a new `skipSignalMod` opt-out) and **subtracted from VCR initiative** in both `rollInitiative`
  sites (vehicle's own + the rigger's own). `_signalTierMod`/`_vehicleSimsenseMod` are the shared
  helpers. Simsense full (10) → `applyDegradation` posts a **Dumpshock** pointer for the jacked rigger.
- **Gunnery (vehicle weapons) — auto-prefilled, editable.** `_promptVehicleWeaponRollOptions` adds a
  "Shot type" select (Direct / Manual = Simsense / Indirect = System) that folds the firing vehicle's
  matching channel tier into the TN live (renderDialogV2 hook on `#vw-shottype`); only shown when a
  relevant channel is degraded.
- **Reference-only (no roll path / not modelled):** Command (Drone Comprehension, IVIS), Simsense
  Perception-through-drone, and System Smartlink-cancel. Surfaced via the vehicle EW tab's **Active
  Degradation Modifiers** readout (`_degradationReadout`, using each channel's `appliesTo`) and a
  reminder line on MIJI degradation cards — the GM applies them to those specific tests.

**MIJI** (`scripts/SR3EMIJI.js`, registered on `game.sr3e`): a **chat-card opposed contest**
cloned from the melee boxing card. `openAttackDialog(targetVehicle)` (vehicle EW tab → ⚡ MIJI
Attack) picks intruder vehicle + operation + channel; `SR3E.electronicWarfare.operations` maps each
operation to its allowed channels and the stat that sets the **defender TN** (`ecm` for Jamming,
`protocolModule` otherwise). Intruder TN = defender deck rating. Both sides get Flux complementary
dice. `postMIJICard` → `.sr-miji-roll-btn` → `handleMIJIRoll` resolves both rolls
(`_resolveRoll` loops `_rollWave` for full Rule-of-Six) → net successes; intruder win posts a
`.sr-miji-degradation-btn` → `applyDegradation` fills `signalMonitor[channel]`. Both buttons use the
`_checkBtn`/`_claimBtn` one-shot guards.

**Infiltration** (`openInfiltration`): EW + Flux comp vs TN 6 − (intruder Protocol − target Deck);
a second dialog lets the user freely allocate successes **three ways** (R3 p.37): channels breached
(1 each), **time reduction** (base 10 turns ÷ successes spent → `Math.ceil(10/time)`), and **Intrusion
Factor** — each its own input with a live spent/remaining counter (over-allocation is trimmed
Factor-then-Time on confirm; unspent successes are allowed). Writes `system.infiltration`
(turnsRemaining = the reduced time). `detectInfiltration` rolls the
defender's EW vs Intrusion Factor. The `updateCombat` round hook decrements every vehicle's
`turnsRemaining` (GM client); a manual −1 button is also on the tab.

**ECCM repair** (`openECCMRepair(vehicle, channel)`): ECCM + EW comp vs (attacker ECM/Protocol + 3);
each success removes one degradation box from that channel. **Reduce Footprint** (`reduceFootprint`):
EW vs (Footprint + 4); each success lowers vehicle Flux by 1, Footprint recomputes (retry +2 TN
applied manually). Vehicle-sheet actions: `signalBox/signalInfil/signalDamage/recalcFootprint/
mijiAttack/infiltrate/detectInfiltration/advanceInfiltration/eccmRepair/reduceFootprint`.

**Drone Comprehension Test** (SR3 p.157, `SR3EVehicleSheet.runDroneComprehension(vehicle)`): a
drone understanding a rigger's command. Simple fully-editable dialog — **Pilot Rating dice** (no
pool) vs a GM-set **TN** (default 4; complex orders 8+), with optional **secondary-drone +2** and
the vehicle's **Command-channel degradation** (auto-filled from `signalMonitor.command`, editable).
Rolls via `vehicle.rollPool` with a footer note (0 = no comprehension · 1 = literal · 2+ = leeway).
Not forced into any flow — accessed from the **📡 Drone Comprehension** button on the vehicle Stats
tab (next to Driving Test) and the **Vehicle Tools** Token-HUD button (see below).

**IVIS Test** (BattleTac, R3 p.96, `SR3EMIJI.openIVIS(rigger)`): a **rigger** test (not per-vehicle).
Setup dialog rolls **Small Unit Tactics (Vehicle Tactics)** vs **TN 5** (editable; +System-channel
degradation field). On success a second dialog splits the hits between **Comprehension bonus dice**
(announced — add them to the Drone Comprehension dialog's editable Pilot field) and the **IVIS
Pool**. The pool is a tracked resource on the rigger (`system.ew.ivisPool {value,max}`): shown in the
Matrix-tab EW block with **−1** (spend) and **Clear** (expire) buttons, **auto-refreshed to max each
Combat round** by the `updateCombat` hook. Launched from the **📶 IVIS Test** button in the rigger's
Matrix-tab EW block and a **tower-broadcast Token-HUD** button shown only on character tokens that
have a Small Unit Tactics / Vehicle Tactics skill. Sheet actions: `ivisTest/ivisSpend/ivisClear`.

**Vehicle Tools Token-HUD menu** (`_sr3eVehicleToolMenu` in sr3e.js): owned **vehicle** tokens get a
single satellite-dish HUD button that opens a picker of vehicle tools (currently Driving Test +
Drone Comprehension). Add new entries to the `_sr3eVehicleTools` array — they nest into the one
button so the HUD never sprawls. (`runDrivingTest` warns if the vehicle has no linked driver.)

---

### Karma advancement (SR3 pp.244–245) — `SR3EActorSheet._onSpendKarmaCalculator`
- Attributes: 2 × new rating up to the Racial Modified Limit (`RACIAL_LIMITS` by `system.metatype`),
  3 × above it; past the Attribute Maximum (limit × 1.5) is flagged and warned.
- Skills / specs: Skill Improvement Cost Table multiplier × new rating, **rounded down**.
- New spec bought at base + 1. Number of specs ≤ the linked Attribute; spec rating ≤ 2 × base
  (base 1 → 3). Both are warned, not blocked. Spec `level` (dice over base) has no schema max.

## Automated tests — `npm test`

`tests/rules/*.test.mjs` (Node's built-in test runner, no install) load the real system modules
with stand-ins for Foundry's globals (`tests/helpers/foundry.mjs`: `loadSystem`, `makeActor`,
`skill`, `item`, `withDice` to rig dice faces, and `dialogs` / `chat` / `notes` to read what a
player would have seen). Tests encode **the book**, not the current code: each title names its
page. When you change a rule, run `npm test`; when you add one, add a test with its page. A
failing test means the code and the book disagree: check the book before changing either.

**Browser tests — `npm run test:e2e`** (`tests/e2e/`). Starts the installed Foundry
(`/Applications/Foundry Virtual Tabletop.app`, override with `FOUNDRY_APP`) headless on port 30013
with a throwaway data folder in `os.tmpdir()/sr3e-e2e` (only the licence is copied from the user's
data; the system is copied without `node_modules`, `rules pdfs`, `tests`, `rawdata`), creates a fresh
`sr3e-e2e` world, and drives it with `playwright-core` + Playwright's `chromium-headless-shell`
(Google Chrome quits after ~30 s on this Mac, so don't switch to it). First time:
`npx playwright-core install chromium-headless-shell`.
- `harness.mjs`: `openGM`, `resetWorld`, `createActor`, `rig(page, faces)` (wraps `_rollWave` and
  `_freshKarmaDie`), `start` (run an action **without awaiting** it, since it blocks on dialogs),
  `dialog`/`press`, `messageCount`/`nextMessage`/`waitForMessage`, `clickInMessage` (dispatches the
  click; the sidebar is off-screen), `notes` (recorded notifications), `pressHandler`/`handlerDone`
  (call a chat-button handler with a payload), `actorData`, and `openPlayer(gmPage, name)` (a second
  browser logged in as a Player, for ownership and two-client tests). `flows.mjs` has shared steps
  (`fire`, `defend`, `soak`, `assign`, `startMelee`, `rollMelee`). The canvas is off
  (`core.noCanvas`); `SR3E_HEADED=1` shows the browser. Grenades and the Token HUD need the canvas:
  `npm run test:e2e:canvas` runs `specs/canvas.mjs` with `SR3E_CANVAS=1` (slower).
- `fixtures.mjs`: Shooter, Target, Mage, Brawler, Rigger + Car (vehicle with a 9M gun), Host, Decker.
  The Surprise Test draws its own d6s (`SR3ESurprise._d6`); the harness rigs those too. `specs/*.mjs`: one file per TESTING.md area,
  test titles start with the TESTING.md number. Every console error fails the run.
- A full run takes about 2 minutes, so run it in the background; `SR3E_SPECS=a,b` runs only those
  spec files. When you change a flow, run it; when you add a button or card, add a spec step and mark
  the TESTING.md entry 🌐.
- Foundry v14 serves `.html` files from a system folder as `text/plain`: never point an iframe at
  one (the Rules Reference window loads its page from a blob for this reason).

## What is NOT yet implemented
- Racial Reach for anything but trolls, dermal armour vs flechette (noted only)
- Falling damage has no book page reference (the rule isn't in the extracted books)
- Vehicle sheets
- Matrix/hacking combat rolls (host sheet is GM reference/tracking only for now)
- Magic combat (spellcasting rolls exist, combat application not wired)
- Pool refresh prompts for astral/hacking pools (only combat pool currently)

---

## Known issues / watch out for
- **`system.json` changes require a full Foundry restart** — a browser reload is not enough. JS/CSS changes hot-reload; manifest/data-model changes do not.
- `prepareDerivedData` must initialise missing fields in-place: `if (!sys.x) sys.x = {}` not `const x = sys.x ?? {}`
- TypeDataModel defaults only apply to **newly created** documents — always guard reads with `?? defaultValue` for existing actors
- Circular import between SR3EActor and SR3EItem is broken via `game.sr3e` registry
- `DialogV2.render(true)` does NOT await user input — always use `DialogV2.wait()`
- Chat button handlers must use `renderChatMessageHTML` hook (v13), not `renderChatMessage`
- Explosion button payloads must carry all context fields forward through every wave or final-wave logic loses context
- `renderCombatTracker` fires on every render — guard any DOM insertions with a class check to avoid duplicates (e.g. `if (!el.querySelector('.sr3e-chase-btn'))`)
