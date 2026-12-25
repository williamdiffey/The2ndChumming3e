# The 2nd Chumming — Shadowrun 3rd Edition for Foundry VTT

An unofficial **Foundry VTT v14** system for **Shadowrun, Third Edition**, built to the books.

Every rule it runs has been checked against the rulebooks, and every button shows the page it comes from. It handles the arithmetic: target numbers, dice pools, staging, drain, recoil, range, initiative passes. You and your players still make every call that matters, with a full [rules reference](#the-rules-reference) one click away.

---

## Installation

1. In Foundry, go to **Game Systems → Install System**.
2. Paste this into **Manifest URL**:
   ```
   https://raw.githubusercontent.com/williamdiffey/The2ndChumming3e/main/system.json
   ```
3. Create a world and choose **The 2nd Chumming** as its system.

**Upgrading from 0.4.x?** Back up your worlds first. Version 0.5.0 converts some world data the first time the GM logs in. See the [changelog](CHANGELOG.md) for details.

---

## The idea

- **It shows its working.** Every roll card says which skill, attribute, pool and modifiers went into it, and why. If you're learning SR3 or brushing up, you can see the rules at work. You'll still need to know the basics.
- **It nudges, it doesn't decide.** The system announces damage; click a button to allocate it or not. Where the book says something can't be done, you get a warning with the page number, not a locked button.
- **Everything is editable.** Every TN, pool and damage code can be changed before you roll. Houserules and odd situations never mean fighting the system.
- **The dice stay exciting.** Sixes explode when *you* click the 💥 button, wave by wave. Fifteen successes in one silent click is no fun.
- **Real dice welcome.** Roll at the table and type in your successes. See [Physical dice](#physical-dice).

---

## The Rules Reference

A complete SR3 reference built into the system. Open it with the **📖 button** in any character sheet's title bar, and it sits in its own window beside the game. One search box finds rules, gear, spells and book pages at once.

- **43 rules summaries** in plain language, each with its book pages:
  - dice and tests;
  - character creation, Karma and skills;
  - combat: ranged, melee, ammunition, grenades, damage and armour;
  - magic: traditions, spellcasting, conjuring, foci and initiation;
  - rigging, drones and ECM;
  - both Matrix rulesets, with 20 sections for the Orthodox Matrix alone;
  - running the shadows: perception and security, money and lifestyle, contacts and legwork, and planning a run.
- **Lookup tables** you can filter and search, about 1,800 entries in all:
  - weapons and ammunition, armour, gear, cyberware and bioware, spells, adept powers, totems, vehicles and drones;
  - for the Matrix: prompts, utilities, IC agents, cyberdecks and regional grids.
- **Tools:**
  - a GM screen with the most-used tables on one page;
  - an initiative tracker;
  - a host builder and a deck builder;
  - a character planner for priorities, attributes, pools and budget;
  - a book page finder covering nearly 3,000 topics across seven books.

### Page references everywhere

Hover over any button, on sheets, chat cards, GM tools or the combat tracker, to see the book page its rule comes from, e.g. "📖 CR 109".

- **CR:** Core Rules
- **CC:** Cannon Companion
- **MD:** Matrix Defragged
- **MTX:** Matrix
- **R3:** Rigger 3

---

## Physical dice

Real dice are more fun, and the system is happy to let you use them.

- **Shift-click** any roll button and the system asks how many successes you rolled, instead of rolling for you. It keeps asking for the rest of that action, so a Shift-clicked attack, spell or Matrix test never slips back to digital dice halfway through.
- **Turn on Physical dice** (Configure Settings → System) and every roll you make asks for your result. The setting is just for you: each player chooses their own, so one player can roll real dice while the rest of the table rolls on screen.
- **Rule of One:** if every die came up 1, tick the box and the card treats it as the disaster it is (CR 38).
- **Open Tests** (car chases) ask for your highest die, explosions added.
- **Initiative** asks for your total.

---

## What it does

### Dice and pools
- **Rule of Six** with player-clicked explosions, and the **Rule of One** exactly as written (CR 38).
- **Defaulting** (CR 84–87): when a character lacks the skill, a dialog lays out the SR3 Default Table: specialisation, skill, attribute, or Reaction via VCR. It warns where defaulting isn't allowed.
- **Combat, Spell, Hacking, Control and Astral Pools** are worked out for you, including armour encumbrance. Pool dice are capped at the skill rating, and going over warns.
- **Karma Pool** (CR 246): buy extra dice, re-roll failures at the right rising cost, avoid a Rule of One, or burn Karma for successes. Spending locks once the roll's result has been acted on.
- **Opposed tests**: melee, astral combat, cybercombat and contested rolls. Each side explodes its own sixes, then the result posts once.

### Combat
- **Ranged combat**: the full attack chain.
  - The attack gets fire mode, recoil, range (measured from tokens on the map), called shots and Combat Pool.
  - The defender decides whether to dodge *after* seeing the attack roll.
  - Then the soak, armour (APDS, flechette, gel, explosive, AV) and net staging, all per the book.
- **Ammunition**: magazines, reloads from your stockpile, nocked arrows and bolts, and thrown weapons used up. Turn tracking on in the settings.
- **Melee**: boxing-card opposed tests with reach, ties to the attacker, called shots, and **Full Defense** (CR 123–124).
- **Grenades**: aim on the map, the grenade scatters, and blast falloff is worked out for everyone caught, the thrower included. There's also a Chunky Salsa calculator for confined spaces.
- **Knockdown** (CR 124) and **Surprise** (CR 108–109). Surprise remembers who surprised whom and warns when someone acts against them.
- **Martial arts** (CC 88–90): custom styles, with maneuvers as specialisations. (knowledge bug fixed)
- **Initiative**: SR3 passes or SR2 flat queue (your choice in settings), the full SR3 tie-break order, and an Action Tracker for the GM.
- **Fast attacks**: the 🎯 Token HUD button fires any ready weapon or combat spell without opening the sheet. You can also drag weapons to the hotbar.

### Magic
- **Spellcasting**: the cast TN comes from the spell's target attribute. Area spells pick up everyone in the radius on the map.
- **Spell resistance and Counterspelling**, plus **drain** worked out from the spell's code and the Force and Damage Level you choose.
- **Elemental manipulations** are resolved as ranged attacks (CR 196).
- **Conjuring** (CR 184–188): services from successes, and drain from the Force-vs-Charisma table.
  - The spirit is built from the book's tables, with its powers, weaknesses, attack, innate spell and Immunity to Normal Weapons.
- **Astral states**: physical, dual-natured or projecting. Initiative and status icons follow.
- **Wards**, assensing, astral combat, weapon foci, sustained spells (+2 TN each), and Magic loss from Essence (CR 160).

### Riggers and vehicles
- **Vehicle actors**: VCR, remote and autopilot control, each with its own initiative and modifiers.
- **Driving Tests, ramming, vehicle gunnery** (sensor-enhanced or manual) and drone Comprehension Tests.
- **Chase Scene**: works distances and closing speeds out from km/h, with a quarry and pursuers.
- **Electronic warfare** (R3): Flux, footprint, ECM/ECCM, MIJI contests, signal infiltration and degradation, and IVIS.

### The Matrix: two rulesets
Pick one in the world settings.

- **Matrix Defragged** (default): Hacking Pool, security tiers, Overwatch and Convergence, node-by-node hacking, cybercombat, IC and agents.
- **Orthodox SR3**, from the core rulebook's Matrix chapter and the *Matrix* sourcebook:
  - The decker: System Tests, security tallies and trigger steps, cybercombat and maneuvers, hot and cold ASIST.
  - IC: white, gray and black IC with all their effects; IC options, constructs and cascading IC; frames, agents and worms.
  - Hosts: UV hosts, random security sheaves, a host builder, shutdowns and paydata.
  - Otaku: the living persona, complex forms, sprites and the Fading.
  - Programming.
- **Both rulesets** get Matrix data searches (MTX 129–131) and dumpshock.

### Characters and the GM
- **Every person is a character**: PCs, contacts, NPCs, spirits, even dragons. NPCs get the full sheet.
- **Karma advancement calculator** (CR 244–245), with racial limits and specialisation rules.
- **Carry weight** and **storage**: keep gear you're not carrying at home, and it's always clear who has what on them.
- **Token wound bars**, automatic unconscious and dead markers, and status icons that follow the character's state.
- **GM tools** on the Rollable Tables tab: Chase Scene, Driving Test, Surprise Test, Session Rewards, Chunky Salsa, Barrier Damage, Falling Damage, Escape Artist and Threat Clocks.
- **Null Sheen importer**: bring in characters built at [nullsheen.com](https://nullsheen.com), with their skills, gear, augmentations, spells, adept powers and contacts. Their vehicles and drones come in as vehicle actors of their own. Use the *Import Nullsheen 3e Character json* macro in **Compendiums → Tools → Macros**.

---

## Compendiums

| Folder | What's in it |
|---|---|
| **Characters** | **Core Rules Characters**: the 16 archetypes, 6 sample contacts and 3 dragons. **Mr. Johnson's Contacts**: 62 contacts with their gear and 15 vehicles. **Matrix Contacts**: 8 contacts that work in either Matrix ruleset. |
| **Weapons & Gear** | Firearms, melee weapons, projectile and thrown weapons, armour, vehicle weapons, drugs and toxins, medical equipment and services |
| **Augmentations** | Cyberware, bioware, adept powers |
| **Magic** | Spells |
| **Vehicles & Drones** | Vehicles, drones, vehicle mods |
| **Matrix** (Defragged) | Cyberdecks, programs, IC, agents, hosts |
| **Matrix — Orthodox SR3** | Cyberdecks, programs, IC, and 99 grids from the core rulebook and *Matrix* |
| **Reference** | Skills |
| **Tools** | Macros, including the Null Sheen importer |

The sheet's **+ Add** buttons search these compendiums for you, so you can pick an item and drop it straight onto a character.

---

## Settings

- **Matrix Ruleset**: Matrix Defragged or Orthodox SR3. Changing it needs a full Foundry restart.
- **Initiative Mode**: SR3 passes or SR2 flat queue.
- **Track Ammunition**: magazines, stockpiles and thrown weapons are counted and used up.

---

## Still Outstanding

- Racial reach for anything but trolls.
- Dermal armour against flechette rounds (noted on the card, not applied).
- Initiation, foci beyond weapon foci, and the rest of *Magic in the Shadows*.
- From *Matrix*: cyberdeck construction, program options and bugs, and host and decker tricks.

Ideas and bug reports are welcome on the [issue tracker](https://github.com/williamdiffey/The2ndChumming3e/issues). Please include the book page if it's a rules issue.

---

## For developers

- Written for Foundry v14 with ApplicationV2 and TypeDataModels. There are no Handlebars templates and no jQuery; all markup is built in JavaScript.
- **[CLAUDE.md](CLAUDE.md)** is the developer guide: architecture, Foundry API patterns, and every rule with its page reference.
- **Tests:**
  - `npm test` runs 91 rules tests in about a second, with no install needed. Each test is named after the book page it checks.
  - `npm run test:e2e` drives a headless copy of your installed Foundry through 185 browser tests with rigged dice, without touching your own worlds. The first time, run `npx playwright-core install chromium-headless-shell`.
- **[TESTING.md](TESTING.md)** is the manual checklist. 🤖 and 🌐 mark the checks the two test suites already cover.
- **Compendium sources:**
  - Most compendiums are built by the populate macros in `scripts/macros/`.
  - The character compendiums are generated by the scripts in `tools/`; see CLAUDE.md.
  - Rebuild a compendium rather than editing it by hand.

---

## Legal

**Shadowrun** is a registered trademark of The Topps Company, Inc. The Shadowrun rules, setting and terminology belong to The Topps Company, Inc. and its licensees, currently Catalyst Game Labs. This is an unofficial fan project for personal use. It isn't affiliated with, endorsed by or connected to The Topps Company, Catalyst Game Labs or any official Shadowrun rights holder, and no infringement is intended. You'll need the rulebooks to play; the page references point you to them.

**The Matrix Defragged** is a Shadowrun 3rd Edition Matrix supplement, available at [DriveThruRPG](https://www.drivethrurpg.com/en/product/481686/the-matrix-defragged). The Defragged Matrix rules here are based on it, and all rights to it belong to its author(s) and publisher.

The original code, design and implementation of this system are released under the [MIT License](LICENSE). It doesn't cover the Shadowrun material above, which isn't ours to license.
