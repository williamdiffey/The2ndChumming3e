# SR3E Rules-Accuracy Test Plan

Work through each test and tick it off. Every test gives **Setup → In → Out**: if the chat card or
sheet doesn't show the **Out**, note what it showed instead. Page numbers are SR3 core book pages
unless marked MD (Matrix Defragged).

The previous test guide is in git (commit `a83d972`) if you need it.

## Level 1: automated rules checks (`npm test`)

Run `npm test` in the system folder. **72 tests, all passing** (last run 2026-12-23). They load the
real system code without Foundry and check the numbers against the books.

**🤖 in the plan below** = the maths for that test is already checked automatically. You only need to
confirm the card, dialog or sheet **shows** it and the buttons work; you don't need to set up
several cases to check the arithmetic. A test with no 🤖 still needs the full check.

| File (`tests/rules/`) | Tests | What it checks |
|---|---|---|
| `dice.test.mjs` | 6 | Rule of Six: successes, explosions below the TN, stopping at the TN, 20,000 random rolls (CR 38) |
| `damage.test.mjs` | 5 | Damage codes incl. Strength codes, staging up, past Deadly adds Power, net staging down, Stun stays Stun (CR 110–123) |
| `magic.test.mjs` | 16 | Drain TN and level codes, spell Target TNs and resistance attribute, elemental spells, Conjuring Drain levels, elemental attributes and powers, Magic loss from Essence, a spirit's Essence = Force (CR 160–196, 264–267) |
| `character.test.mjs` | 18 | Reaction, Initiative, Combat/Spell/Astral/Hacking/Karma pools, wound modifiers, armour encumbrance, sustaining +2, Karma dice costs, skill and spec costs, racial limits (CR 43–44, 126, 178, 245–246, 285; MD 11) |
| `combat.test.mjs` | 22 | Range table and range TNs, grenade TNs, magazines, recoil for every fire mode, initiative tie order, melee skill choice, Martial Arts vs Knowledge, spirits roll Reaction, Combat Pool cap, Default dialog options and warnings incl. VCR, bows/crossbows → Projectile Weapons and thrown weapons → Throwing Weapons, knockdown triggers (CR 84–124, 265, 301) |
| `skills-matrix-rigging.test.mjs` | 5 | Active vs Knowledge skills, Orthodox dumpshock level, Signal Monitor tiers, Control Pool (CR 63, 227; R3 145; CC 88) |

Also checked with no manual test: drain codes, spell Target codes, Conjuring Drain levels, the
weapon range table, Magic loss from Essence.

## Level 2: automated browser tests (`npm run test:e2e`)

Run `npm run test:e2e` in the system folder (about 2 minutes). It starts your installed Foundry in
the background with a **throwaway copy** of the system and a fresh test world (your own worlds,
compendiums and settings are never touched), then clicks through the flows in a hidden browser with
rigged dice and reads the chat cards. **139 tests, all passing** (last run 2026-12-23), covering **140 entries** in the plan below (the canvas run adds 3 more), plus two
checks that no red console errors appear when the world loads or during the whole run.

Grenades and the Token HUD need the game map, which the main run switches off for speed. Run
`npm run test:e2e:canvas` for those (about 30 seconds more); entries it covers say *(canvas run)*.

**🌐 in the plan below** = that test is clicked through in real Foundry by `npm run test:e2e`. You only
need to look at it once for layout and readability; the numbers, buttons and card flow are checked.

| File (`tests/e2e/specs/`) | Tests | What it covers |
|---|---|---|
| `ranged.mjs` | 13 | Combat Pool in the roll dialog, Defend/dodge, soak TN and armour switch, net staging 5j–5o, Assign Damage + Knockdown card |
| `melee.mjs` | 8 | Reach, ties to the attacker, 0–0, 💥 explosions before the result, pool cap warning, Karma re-roll on the result card, Karma dice on the boxing card, a Karma re-roll that needs 💥 (9d4) |
| `karma.mjs` | 11 | Extra Karma dice, re-roll costs 1 then 2, buying successes burns Karma, Karma locks after Dodge / Resist, avoiding a Rule of One, 💥 after a re-roll, physical-dice re-rolls, cancelling, 🍀 on cybercombat and contested results |
| `magic.mjs` | 13 | Manabolt cast TN, Spell Resistance, Drain, Spell Pool cap, Rule of One drain, projecting drain, Flamethrower soak, Conjuring cap, Fire Elemental stats/attack/powers/image, spirit Immunity to Normal Weapons, spirit Notes stat block, innate spells (Flamethrower, Lightning Bolt), Wind Spirit has no weapon |
| `vehicles.mjs` | 5 | Driving Test pool and TN (12a–12d), gunnery sensor/manual TNs and dice, wounds, Combat Pool cap, MIJI 💥 window (23a) |
| `matrix.mjs` | 6 | Cybercombat tie to the defender, dumpshock VR-Cold / VR-Hot / Tortoise / AR, typed Power, Convergence |
| `gmtools.mjs` | 8 | All nine Rollable Tables tools open; Surprise Test TNs, complete surprise, ties, physical dice, the warnings on attack, dodge and melee (and none against others), 🧹 Clear; Chase Open Test |
| `compendiums.mjs` | 2 | Every compendium opens with valid IDs and loads an entry; startup macros are real scripts |
| `basics.mjs` | 13 | Rule of One banner, sustaining vs Spell Resistance, defaulting to skill/attribute/VCR Reaction, grenade Combat Pool, Defend ✕, Stun overflow, overflow vs Body, troll reach, VCR and AR initiative, area-spell target list |
| `ammo.mjs` | 10 | APDS, flechette, gel (and its Knockdown TN), explosive misfire, short burst, vehicle Power halving and the Light warning, AV ammo, vehicle dodge |
| `knockdown.mjs` | 9 | Knockdown TN and successes needed for each level, prone/stagger/standing, Deadly, melee Strength TN, defender wins, no card for vehicles |
| `fulldefense.mjs` | 7 | Full Defense checkbox and sheet toggle, no Combat Pool, block, Defend button, dodge then two-step staging, clean miss |
| `sheets.mjs` | 13 | Karma advancement costs and warnings (attributes, troll limits, specs), item-sheet spec levels, Martial Arts styles (custom names, maneuvers, Strength, used for unarmed), MA Knowledge (never in combat), Karma dice on skill/attribute rolls, Karma ↺, NPC Karma Pool |
| `tooltips.mjs` | 9 | Page references on sheets, vehicle sheet, GM tools, chat cards (log and pop-up), Matrix tab, combat-tracker Action Tracker; no repeats after re-renders; the Rules Reference window opens from the sheet menu, searches and shows the Driving Test table |
| `ramming.mjs` | 4 | Ramming Power and the rammer's reduction, vehicle soak with Crash Test note, occupants at the level the vehicle took, seat belt and impact armour, full soak spares occupants; sustaining adds nothing to collision resistance but +2 to Drain |
| `explosions.mjs` | 4 | The 💥 window: no window without 6s, ✕ still rolls, EW tests use it; the Surprise Test explodes silently |
| `canvas.mjs` | 3 | *(canvas run)* A real click on the map to aim a grenade: blast falloff offensive/defensive, Impact armour on the blast soak, wound modifier on the throw TN; the Token HUD 🎯 tooltip |
| `players.mjs` | 2 | A second browser logged in as a player: the player and the GM each roll their side's 💥 and the result posts once, whoever finishes last; a player can't spend another character's Karma |

First-time setup (once): `npm install`, then `npx playwright-core install chromium-headless-shell`.
Foundry must not already be running on port 30013.

---

## 0. Before you start

- [o] **Full Foundry restart** (not F5). New data fields (`sustainedSpells`, spell `elemental`, no cap on spec level) need it.
- [o] Open the browser console (F12) and keep it visible. Note any red errors next to the test that caused them.
- [o] Turn on **Track Ammo** in system settings (needed for the short-burst test).

**Test actors** (make these once; the tests refer to them by name):

| Name | Setup |
|------|-------|
| **Shooter** | Human. QUI 5, INT 5, WIL 4 (Combat Pool 7). Pistols 4 with spec "Ares Predator" level 1. Firearm *Ares Predator*, 9M, SA, Heavy Pistol, 15(c), loaded. No SMG skill. An SMG item. |[o]
| **Target** | Human. Body 4, QUI 4. Armour *Vest* 5/3 equipped. No Athletics. | [0]
| **Mage** | Human. INT 5, WIL 5, Magic 4, CHA 4. Sorcery 4, Conjuring 4. Spells: *Manabolt* (combat, Mana, target W, drain (DL)) and *Flamethrower* (combat, Physical, LOS, **Elemental** ticked, drain (DL+1)). |
| **Rigger** | Human. QUI 4, INT 6 (Reaction base 5). VCR rating 1 (cyberware). Car 4, Gunnery 4. Combat Pool 7. |[]
| **Car** | Vehicle, Handling 4, Autonav 2, Body 3, Armor 3, Sensor 3, Sig 5. Driver = Rigger. A vehicle weapon 9M. |[]

---

## 1. Rule of One (SR3 p.38)

- [0] 🌐 **1a.** Roll a 1-die attribute test until the die shows 1. **Out:** red banner "⚠ RULE OF ONE — every die rolled a 1 (SR3 p.38)".
- [0] 🌐 **1b.** Roll 2 dice; get one 1 and one other number. **Out:** no warning of any kind (the old "glitch" is gone).
- [ ] 🌐 **1c.** Roll 6 dice and get four 1s. **Out:** no warning (more than half 1s is no longer special).

## 2. Sustained spells (+2 TN each, SR3 p.178)

- [ ] 🤖 **2a.** Mage → Magic tab → **Spells Sustained = 1**. Roll any skill at TN 4. **Out:** the roll uses TN 6. *(L1: sustaining +2 per spell.)*
- [ ] 🤖 **2b.** Set it to 2. **Out:** TN 8. *(L1: sustaining +2 per spell.)*
- [ ] 🌐 **2c.** With 1 sustained, have Target cast at the Mage so the Mage makes a Spell Resistance test. **Out:** no +2 on the resistance roll.
- [ ] **2d.** Set it back to 0.

## 3. Defaulting (SR3 pp.84–87)

- [ ] 🤖 **3a.** Shooter fires the **SMG** (no SMG skill). **Out:** the Default dialog lists: *(L1: the dialog lists full skill/spec dice and the ½-skill pool cap.)*
  - Pistols: **4 dice, +2 TN, pool max 2**
  - Pistols (Ares Predator): **5 dice, +3 TN, pool max 2**
  - Quickness (linked attribute): +4 TN, no pool
  - every other attribute, each with a ⚠ "not the linked attribute (SR3 p.85)" note
- [ ] 🌐 **3b.** Pick Pistols. **Out:** the Weapon Roll Options dialog opens next; its TN includes the +2 (modifier note says "Defaulting +2") and the Combat Pool box says max 2. **In:** Combat Pool 3. **Out:** a warning toast that the maximum is 2 (SR3 p.85); the roll still goes ahead with 4 + 3 = 7 dice.
- [ ] 🌐 **3c.** Pick Quickness. **Out:** the dialog shows "No Combat Pool when defaulting to an attribute"; 5 dice, TN includes +4.
- [ ] 🤖 **3d.** Fire the SMG at Extreme range with enough modifiers that the base TN is 8+. **Out:** the Default dialog shows the "TN 8 or more: no defaulting (SR3 p.85)" warning but still lets you continue. *(L1: the TN 8+ warning text.)*
- [ ] 🌐 **3e.** Delete the Rigger's **Car** skill, then open the Car's **Driving Test**. **Out:** the Default dialog has a **"Reaction (VCR) +2 TN"** option (SR3 p.301).

## 4. Combat Pool cap and armour encumbrance

- [ ] 🌐 **4a.** Shooter fires the Predator. **Out:** Combat Pool is a box in the **Weapon Roll Options** dialog (no separate pop-up afterwards). **In:** Combat Pool 5. **Out:** a warning that the maximum is 4 (Pistols, SR3 p.43); 4 + 5 = 9 dice rolled; Combat Pool drops by 5.
- [ ] 🌐 **4a2.** Throw a grenade. **Out:** the Combat Pool box is in the AoE Weapon Roll Options dialog too.
- [ ] 🤖 **4b.** Give Target armour 7/3. **Out:** Combat Pool tooltip shows −1 armour encumbrance ((7 − 4) ÷ 2 = 1); **Quickness stays 4**. *(L1: encumbrance maths.)*
- [ ] 🤖 **4c.** Armour 8/3. **Out:** −2. Armour 4/3: no penalty. Put the 5/3 vest back afterwards. *(L1: encumbrance maths.)*
- [ ] 🤖 **4d.** Give Target 3 boxes of Stun. **Out:** Combat Pool doesn't change (wounds don't reduce pools). *(L1: wounds don't change Combat Pool.)*

## 5. Ranged attack → Defend → Soak (SR3 pp.109–112)

Shooter fires the Predator (9M) at Target. Use physical dice (shift-click) where you need exact numbers.

- [ ] 🌐 **5a.** The attack card no longer asks the defender about dodging **before** the roll. **Out:** after the attack roll, the card shows the base damage **9M** and a **🛡 Defend** button.
- [ ] 🌐 **5b.** Attack 0 hits. **Out:** "miss"; no Defend button.
- [ ] 🌐 **5c.** Click Defend. **Out:** the dialog offers dodge dice from Combat Pool with **TN 4**. Give Target 3 Stun boxes (Moderate, +2): **TN 6**.
- [ ] 🌐 **5d.** Close the Defend dialog with ✕. **Out:** the Defend button is clickable again.
- [ ] 🌐 **5e.** **Attack 3 hits, dodge 4 hits.** **Out:** clean miss.
- [ ] 🌐 **5f.** **Attack 3 hits, dodge 3 hits.** **Out:** NOT a miss (dodge must exceed). The soak card posts.
- [ ] 🌐 **5g.** Choose "No dodge". **Out:** the soak card posts straight away.
- [ ] 🌐 **5h.** Soak card: Body 4, **TN = 9 − 5 ballistic = 4**. Switch to Impact. **Out:** TN becomes 6. Switch back.
- [ ] 🌐 **5i.** Soak card has a Combat Pool box. **In:** 2. **Out:** 4 + 2 = 6 dice rolled; Target's Combat Pool drops by 2.

🤖 **Net staging** (net = attack hits − dodge hits − soak hits; 2 net = 1 stage): *(L1: every row's staging maths is checked; just confirm the card shows it.)*

| # | Attack | Dodge | Soak | Out |
|---|--------|-------|------|-----|
| - [ ] 🌐 5j | 4 | 0 | 0 | **9D** |
| - [ ] 🌐 5k | 4 | 1 | 1 | net 2 → **9S** |
| - [ ] 🌐 5l | 3 | 0 | 2 | net 1 → **9M** |
| - [ ] 🌐 5m | 2 | 0 | 4 | net −2 → **9L** |
| - [ ] 🌐 5n | 2 | 0 | 6 | net −4 → **no damage** |
| - [ ] 🌐 5o | 8 | 0 | 0 | net 8 → **11D** (M→S→D uses 4; the other 4 add 2 Power, CR 123) |

## 6. Damage tracks

- [ ] 🌐 **6a.** Target Stun 9/10. Assign a Moderate Stun wound (3 boxes). **Out:** Stun 10/10 and **Physical +2** (overflow).
- [ ] 🌐 **6b.** Target Physical full, overflow 4 (Body 4). **Out:** not marked dead. Overflow 5 → **dead** overlay (overflow > Body, SR3 p.126).

## 7. Ammunition and fire modes

- [ ] 🌐 **7a. APDS** loaded, vs Target 5/3. **Out:** soak TN uses ballistic **2** (half, rounded down) with a note.
- [ ] 🌐 **7b. Flechette** vs a target with no armour. **Out:** level +1 (9M → 9S) with a dermal-armour note. Vs 5/3: armour = max(5, 2 × 3) = **6**.
- [ ] 🌐 **7c. Gel** loaded. **Out:** Power −2 (7M), Stun, and the soak card defaults to **Impact** armour.
- [ ] 🌐 **7d. Explosive** rounds and a Rule of One on the attack. **Out:** a misfire note (SR3 p.116).
- [ ] 🌐 **7e. Short burst:** a BF weapon with only **2 rounds** loaded, fire BF. **Out:** Power +2, level unchanged, short-burst note (SR3 p.115). With 1 round it fires as SS.
- [ ] 🤖 **7f. FA recoil:** FA 6 rounds with 0 compensation. **Out:** the recoil preview counts the burst's own rounds. *(L1: recoil counts the burst's own rounds.)*
- [ ] 🌐 **7g. Vehicle target:** Predator (9M) at the Car. **Out:** Power **4** (9 ÷ 2 rounded down), level **L**, armour 3. A 6L weapon at the Car shows a "Light damage has no effect" warning (SR3 p.149).
- [ ] 🌐 **7h. AV** ammo at the Car. **Out:** no halving; armour 3 → **1**. AV vs Target acts as APDS.
- [ ] 🌐 **7i. Defending vehicle:** click Defend on the Car. **Out:** TN = Handling (4), dice from Control Pool. If the Rigger is jacked in (VCR mode), a "jacked-in riggers can't dodge (SR3 p.149)" warning shows.

## 8. Grenades (SR3 p.118)

- [ ] 🤖 **8a.** Throw a grenade: range TNs by band are **4 / 5 / 8 / 9**. *(L1: grenade TNs.)*
- [ ] 🌐 **8b.** *(canvas run)* Thrower with 3 Stun boxes. **Out:** the throw TN includes +2 for wounds (Moderate).
- [ ] 🌐 **8c.** *(canvas run)* 10S **offensive** grenade, a token 3 m from where it lands. **Out:** Power **7**. Same with **Defensive**: Power **4**.
- [ ] 🌐 **8d.** *(canvas run)* Soak cards for the blast default to **Impact** armour.

## 9. Melee (SR3 pp.122–123)

- [ ] 🌐 **9a.** Shooter (Club, reach 1) vs Target (unarmed, reach 0). **Out:** attacker TN **3**, defender TN 4, with a reach note.
- [ ] 🌐 **9b.** Make Target a troll (metatype "Troll"), both unarmed. **Out:** Target gets the −1 reach.
- [ ] 🌐 **9c.** Ties: **2 vs 2** hits. **Out:** the **attacker** wins and deals the base damage.
- [ ] 🌐 **9d.** **0 vs 0**. **Out:** nobody hits.
- [ ] 🌐 **9d2.** Rule of Six in melee: set the attacker's TN to **8** and roll until a 6 comes up. **Out:** the attacker's card has a **💥 Roll explosions** button and a "⏳ result appears when both sides are finished" note; **no result card yet**. Click it. **Out:** once both sides are finished, the result card posts **once**, counting the exploded die as a success if its total reached 8.
- [ ] 🌐 **9d3.** As a player, roll the explosions for your side while the GM rolls the other side's. **Out:** the result card appears once, after the last side finishes, whichever side that is. Repeat the 💥 check for astral combat, cybercombat and a contested roll.
- [ ] 🌐 **9d4.** On a melee result card, use 🍀 Karma to re-roll failures until a re-rolled die shows a 6 below the TN. **Out:** that side's card posts again with a 💥 button; the new result card appears after you roll it.
- [ ] 🤖 🌐 **9e.** Combat Pool above the skill rating on either side. **Out:** a warning; the roll still happens. *(L1: the pool cap.)*

## 10. Initiative

- [ ] 🤖 **10a. Ties:** two NPCs with the same total. **Out:** higher base Initiative goes first; then higher Reaction; if still tied, the order stays the same for the whole round. *(L1: tie order.)*
- [ ] 🌐 **10b. VCR:** Rigger jumped into the Car with VCR 1. **Out:** base **5 + 2 = 7** + **2d6** (wounds subtract).
- [ ] 🌐 **10c. AR / VR-Cold:** give the Shooter Wired Reflexes 1 and set AR mode. **Out:** the normal meat initiative with the wired-reflex die (MD p.10).
- [ ] 🤖 **10d. Spirit:** add a summoned Fire Elemental Force 4 to combat. **Out:** **15 + 1d6**. Projecting astral: **24 + 1d6**. *(L1: spirit initiative.)*

## 11. Magic

- [ ] 🌐 **11a. Spell Pool cap:** give the Mage Spell Pool mod +2 (6 available), then cast with 5 Spell Pool dice (Sorcery 4). **Out:** a warning that the maximum is 4 (SR3 p.182).
- [ ] 🌐 **11b. Sorcery Rule of One:** Mage with Sorcery 1 casts until the die shows 1. **Out:** the drain card has **+2 TN** and says why.
- [ ] 🌐 **11c. Projecting drain:** Mage set to Astral, casts at Force ≤ Magic. **Out:** **Physical** drain.
- [ ] 🤖 🌐 **11d. Elemental:** Mage casts Flamethrower Force 4, Moderate, at Target. **Out:** *(L1: Flamethrower is recognised as elemental.)*
  - cast TN **4** (not Target's Body), staging note shown
  - a **Defend** button on the result card (no Resist Spell, no Spell Defense)
  - soak: Target's impact armour counts at half: 3 → **1**, so soak TN = 4 − 1 = **3**
  - damage is Physical
- [ ] 🌐 **11e.** Flamethrower as an area spell (AoE). **Out:** Defend goes straight to soak (no dodge).
- [ ] 🌐 **11f. Conjuring cap:** Mage (Magic 4) summons a Force 9 spirit. **Out:** a warning that Force > 2 × Magic (SR3 p.188).
- [ ] 🤖 **11f2. Magic and Essence:** Mage (Magic 4) gets a 0.2 Essence datajack. **Out:** Magic **3**, and the Cyber tab shows, under Cyberware, "⚠ Essence loss costs 1 Magic — Magic 3 (base 4, SR3 p.160)". Set base Magic to 6 (an initiate) with Essence 5.8: Magic **5**, not capped at Essence. Remove the datajack afterwards. *(L1: the Magic maths.)*
- [ ] 🤖 🌐 **11g. Spirit stats:** summon a Fire Elemental Force 4. **Out:** Body 5, Quickness 6, Strength 2, CHA/INT/WIL 4, Reaction 5. Its image shows (no broken icon). *(L1: spirit attributes.)*
- [ ] 🌐 **11h. Spirit armour:** shoot it with the Predator (9M). **Out:** soak card shows Immunity to Normal Weapons, Armor **8**, TN **2** (minimum).

## 12. Vehicles

**Driving Test** (Car, Rigger: Car 4, Autonav 2, Handling 4, Control Pool 5 + 2 = 7):

| # | Using VCR | In combat | Out: Pool | Out: TN |
|---|-----------|-----------|-----------|---------|
| - [ ] 🌐 12a | no | no | 4 + 2 autonav = **6** | **4** |
| - [ ] 🌐 12b | yes | no | 4 + 2 + 4 control = **10** | 4 − 1 = **3** |
| - [ ] 🌐 12c | yes | yes (+2) | 4 + 4 = **8** | 4 + 2 − 2 = **4** |

- [ ] 🌐 **12d.** Changing either dropdown updates Pool and TN live.

**Gunnery** (Rigger fires the Car's 9M weapon at another vehicle with Sig 5):

- [ ] 🌐 **12e. Sensor-enhanced:** **Out:** TN **5**, dice 4 + ⌊3 ÷ 2⌋ = **5** + Combat Pool.
- [ ] 🌐 **12f. Manual**, Long range. **Out:** TN **6**, dice 4.
- [ ] 🌐 **12g.** Rigger has 3 Stun boxes. **Out:** TN +2 (Moderate; dice unchanged).
- [ ] 🌐 **12h.** Combat Pool 5. **Out:** a warning that the maximum is 4; the Rigger's Combat Pool drops by 5.

**Ramming** (Chase Scene: rammer at 152 m/turn, target at 300 m/turn, rammer Body 3):

- [ ] 🌐 **12i.** Rammer gets **5 successes**. **Out:** collision **15S**. Rammer resists **2S** (15 − 3 × 5, minimum 2); target resists **15S**.
- [ ] 🌐 **12j.** Target vehicle stages to Moderate. **Out:** a Crash Test note for it, and driver/passenger buttons at **15M**.
- [ ] 🌐 **12k.** A passenger with a seat belt and impact armour 3. **Out:** rolls against **12L**.
- [ ] 🌐 **12l.** A vehicle soaks all damage. **Out:** "no damage, so driver and passengers take none"; no occupant buttons.

## 13. Matrix

- [ ] 🤖 **13a. Hacking Pool (Defragged):** INT 6, cyberdeck MPCP 8. **Out:** **8** (6 + ⌊8 ÷ 3⌋); tooltip cites MD p.11. *(L1: Hacking Pool formula.)*
- [ ] 🌐 **13b. Cybercombat tie:** 2 vs 2 hits. **Out:** the **defender** wins (MD p.26).
- [ ] 🌐 **13c. Dumpshock (Defragged), VR-Cold:** GM trigger, host System 6. **Out:** **6S Stun**, +2 TN for 10 minutes note; soak card says armour doesn't apply (TN 6).
- [ ] 🌐 **13d.** Same in VR-Hot. **Out:** **6S Physical**.
- [ ] 🌐 **13e.** Same in TRM or AR. **Out:** an "immune" card, no soak button.
- [ ] 🌐 **13f.** Pick a host, then type a different Power. **Out:** the typed value is used. Picking a host again refills the fields.
- [ ] 🌐 **13g. Convergence:** fill a host's Overwatch to 10. **Out:** GOD message plus a dumpshock card at **System S**.
- [ ] 🌐 **13h. Data search (MTX 129–131):** Matrix tab → **🔎 Data search** in TRM mode: Tortoise is preselected, Standard = TN 7 (5 + 2); Simple + Cyberdeck = TN 4; low profile +2. A Simple search with 3 successes lists the ways to split them (3: more details at the full time … 1: general info, time ÷ 2). The GM gets a whispered **Wrong Party Test** (3D6 vs TN 6 for a general search, 1D6 for a specific database, TN 10 if low profile).
- [ ] 🤖 **13h. Orthodox** ruleset (needs a restart): crash a deck against an **Orange-8** host. **Out:** **8S Stun**. *(L1: Orange = Serious.)*

## 14. Karma (SR3 pp.244–245)

- [ ] 🌐 **14a.** Human Strength 6 → 7. **Out:** cost **21** (3 × 7, above racial limit 6).
- [ ] 🌐 **14b.** Human Strength 9 → 10. **Out:** ⚠ "over Attribute Maximum 9"; buying it shows a warning.
- [ ] 🌐 **14c.** Troll Body 10 → 11: **22**; 11 → 12: **36**. *(L1 checks the racial limits only, not the attribute cost.)*
- [ ] 🤖 **14d.** Pistols 2 → 3 with QUI 4: **4** (4.5 rounded down). Pistols 4 → 5 with QUI 4: **10**. *(L1: skill cost multipliers.)*
- [ ] 🤖 **14e.** New spec on Stealth 5 with QUI 6: **3** (6 × 0.5). Raising it from 6 to 7: **7**. *(L1: spec costs (the book example).)*
- [ ] 🌐 **14f.** Add a spec when the skill already has as many as its linked attribute. **Out:** ⚠ row; buying it warns.
- [ ] 🌐 **14g.** Raise a spec above 2 × base (base 3 → spec 7). **Out:** ⚠ row; buying it warns.
- [ ] 🌐 **14h.** Item sheet: the spec level dropdown goes past Lv2; levels over the maximum show ⚠.

## 15. Rules Reference window

- [ ] 🌐 **15a.** Character sheet title bar → the **📖** button next to ✕ (also in the ⋮ menu as **SR3 Rules Reference**). **Out:** the reference opens inside Foundry, search works, and clicking any section link in the left menu or on a page shows that section (no white screen).
- [ ] 🌐 **15b.** Rigging → Driving Test table. **Out:** "Jacked-in rigger (VCR): −VCR rating; −(VCR × 2) in combat".

## 16. Martial arts: Active vs Knowledge (CC pp.88, 90)

Set-up: a character with Unarmed Combat 2.

- [ ] 🌐 **16a.** Add a skill, category **Martial Arts**, style **Karate**, rating 5. **Out:** the item sheet labels it "Style" with the combat-skill note; linked attribute is Strength.
- [ ] 🤖 **16b.** Make an unarmed attack. **Out:** the boxing card uses **Karate (5)**, not Unarmed Combat (2). *(L1: Karate is picked over Unarmed Combat.)*
- [ ] 🤖 **16c.** Change the Karate skill's category to **Martial Arts Knowledge**. Attack unarmed again. **Out:** the card uses Unarmed Combat (2). The knowledge skill is never offered. *(L1: MA Knowledge isn't used.)*
- [ ] 🤖 **16d.** Delete Unarmed Combat, keep only the MA Knowledge skill, attack unarmed. **Out:** the Default dialog opens; the MA Knowledge skill is **not** listed as an option. *(L1: MA Knowledge isn't offered in the Default dialog.)*
- [ ] 🌐 **16e.** Add a Martial Arts skill with a custom style name (type "Drunken Troll Fist"). **Out:** the name saves, the item's name updates, and it's used in combat like 16b.
- [ ] 🌐 **16f.** Add a Martial Arts Knowledge skill with a custom name. **Out:** the name saves; the skill appears with knowledge skills on the sheet.
- [ ] 🌐 **16g.** Add a maneuver specialisation (e.g. `MN: Kick`) to the Martial Arts skill. **Out:** it saves as a specialisation.
- [ ] 🌐 **16h.** Karma calculator: raise the Martial Arts skill and the MA Knowledge skill by 1. **Out:** the Martial Arts skill costs as an Active skill; the knowledge skill costs as a Knowledge skill.
- [ ] 🤖 **16i.** Regression: create a **Knowledge** skill named "Computer Theory" and an Active **Computer** skill rated lower. Do a Matrix action. **Out:** the Active Computer skill is used. *(L1: Knowledge skills aren't rolled as Active.)*

## 17. Knockdown (CR 124)

- [ ] 🌐 **17a.** Ranged hit, 8M after staging, assign it to a character. **Out:** a Knockdown card posts: Body vs TN 4 (⌊8÷2⌋), needs 3 successes.
- [ ] 🌐 **17b.** Roll it with 0 successes. **Out:** "knocked down", the prone status icon appears on the token.
- [ ] 🌐 **17c.** Roll it with 1–2 successes. **Out:** "staggers 1 m (+2 TN if blocked)", no prone status.
- [ ] 🌐 **17d.** Roll it with 3+ successes. **Out:** stays standing.
- [ ] 🌐 **17e.** Assign a Light hit. **Out:** needs 2 successes. Serious needs 4.
- [ ] 🌐 **17f.** Assign a Deadly hit. **Out:** no roll; the card says the target falls, prone status applied.
- [ ] 🌐 **17g.** Melee hit where the attacker (Strength 6) wins. **Out:** Knockdown TN = 6 (the striker's Strength), not Power ÷ 2.
- [ ] 🌐 **17h.** Melee where the **defender** wins and deals damage. **Out:** TN = the defender's Strength.
- [ ] 🌐 **17i.** Gel round hit, Power 6. **Out:** TN = 6 (full Power).
- [ ] 🤖 **17j.** Dumpshock, falling damage, a ramming collision and drain. **Out:** none of these post a Knockdown card. *(L1: no knockdown without an attacker or for dumpshock.)*
- [ ] 🌐 **17k.** Assign damage to a vehicle. **Out:** no Knockdown card.

## 18. Full Defense (CR 123–124) — melee

- [ ] 🌐 **18a.** Start a melee attack. **Out:** the boxing card has a defender **Full Defense** checkbox, unticked.
- [ ] 🌐 **18b.** Toggle Full Defense on the defender's sheet first, then start a melee attack. **Out:** the checkbox is pre-ticked. (The toggle no longer needs Combat Pool to switch on.)
- [ ] 🌐 **18c.** Tick Full Defense and give the defender Combat Pool dice. Roll. **Out:** a warning; the defender's pool dice are zeroed and not spent.
- [ ] 🌐 **18d.** Full Defense, defender rolls more successes than the attacker. **Out:** "Blocked"; no damage either way.
- [ ] 🌐 **18e.** Full Defense, attacker wins with 3 net successes. **Out:** a 🛡 Defend button; the defender never deals damage, even with high successes.
- [ ] 🌐 **18f.** Click Defend, dodge with Combat Pool, get 1 success. **Out:** TN 4 (+ wounds/sustaining). Soak card damage is staged **up** by 2 (3 net − 1 dodge), then **down** by soak successes ÷ 2 as a separate step.
- [ ] 🌐 **18g.** Dodge with 4 successes against 3 net. **Out:** clean miss.

## 19. Surprise (CR 108–109)

Set-up: two PCs (side A) and two NPCs (side B) in a combat or on the scene.

- [ ] 🌐 **19a.** Rollable Tables tab → **⚡ Surprise Test** (GM only). **Out:** a dialog listing combatants (or scene tokens) with include, side, ambusher and TN modifier columns. Player-owned actors default to side A.
- [ ] 🌐 **19b.** Tick "ambusher" on the NPCs and roll. **Out:** NPC TN 2, PC TN 4 (+ wounds and sustaining). The card shows, per character, who they can act against and who surprised them.
- [ ] 🌐 **19c.** Make one PC roll lower than **every** NPC. **Out:** that PC is marked **completely surprised**.
- [ ] 🌐 **19d.** Physical dice option: tick it and roll. **Out:** you're asked to type in each character's successes.
- [ ] 🌐 **19e.** As a **player** whose PC was surprised by NPC 1, fire at NPC 1. **Out:** a warning (CR 109); the attack still proceeds.
- [ ] 🌐 **19f.** NPC 1 attacks that PC; the PC clicks Defend and adds Combat Pool. **Out:** a warning that the PC can't use Combat Pool against the character who surprised them; the dodge still proceeds.
- [ ] 🌐 **19g.** Melee: the surprised PC attacks NPC 1, and separately defends with pool dice against NPC 1. **Out:** a warning each time.
- [ ] 🌐 **19h.** The same PC acts against NPC 2 (who did not surprise them). **Out:** no warning.
- [ ] 🌐 **19i.** Click the card's 🧹 button (GM). **Out:** the warnings stop. Run a new test; advance the combat round. **Out:** each clears the old pairs.

## 20. Page-reference tooltips

- [ ] 🌐 **20a.** Hover a skill roll on the character sheet. **Out:** the existing hover text plus "📖 CR 91 (defaulting CR 84)". Hover a weapon roll: "📖 CR 109". A spell cast: "📖 CR 181".
- [ ] 🌐 **20b.** Hover the wound boxes, initiative button, Full Defense toggle and Karma calculator. **Out:** each shows a 📖 reference.
- [ ] 🌐 **20c.** Vehicle sheet: Driving Test shows "📖 CR 134"; Drone Comprehension "📖 CR 157"; EW buttons show R3 references.
- [ ] 🌐 **20d.** Rollable Tables tab: hover each GM tool. **Out:** Chase CR 138–145, Chunky Salsa CR 119, Barrier CR 124–125, Escape Artist CR 87, Surprise CR 108–109, Session Rewards CR 242–244. Falling has **no** reference (no source page found).
- [ ] 🌐 **20e.** Chat cards: hover Defend, Knockdown, Resist Drain, Resist Spell, Melee Roll. **Out:** each shows a 📖 reference. Check both the pop-up notification and the chat log copy.
- [ ] 🌐 **20f.** *(Token HUD in the canvas run, Action Tracker in the main run)* Token HUD 🎯 button and the combat-tracker Action Tracker buttons. **Out:** each shows a 📖 reference.
- [ ] **20g.** *(🌐 covers the Matrix Defragged half; the Orthodox half needs a restart, so check it by hand.)* Matrix tab with **Matrix Defragged**: hover the Hacking Pool. **Out:** "MD 11". Switch the ruleset to **Orthodox** (full restart). **Out:** Matrix buttons show CR pages instead.
- [ ] 🌐 **20h.** Open and close sheets and dialogs several times. **Out:** the reference never repeats ("📖 CR 109 — 📖 CR 109").
- [ ] 🌐 **20i.** Hover anything that had no tooltip before, e.g. a dialog button. **Out:** no errors in the console (F12).

## 21. Sustaining vs Damage Resistance (CR 178)

- [ ] 🌐 **21a.** Character sustaining 1 spell is a passenger in a ramming collision. **Out:** the passenger's resistance roll has **no** +2 TN.
- [ ] 🌐 **21b.** The same character resists drain. **Out:** +2 TN (sustaining applies to Drain Resistance).

## 22. Karma Pool (CR 246)

Set-up: Shooter's Karma Pool set to **10** on the sheet (shows **10 / 10**). Target Karma Pool 5.

- [ ] 🤖 🌐 **22a.** Fire the Predator. **Out:** the dialog has **🍀 Extra Karma dice**, max 4 (the Pistols dice). Type 2. **Out:** the note turns green: "2 dice cost 3 Karma". Type 5: amber "⚠ max 4 dice". *(L1: Karma dice costs.)*
- [ ] 🌐 **22b.** Roll with 2 Karma dice. **Out:** the card label ends "+ 2 Karma dice", the card notes "🍀 Karma Pool: bought 2 extra dice (3 Karma)", and the sheet shows **7 / 10**.
- [ ] 🌐 **22c.** Skill roll and attribute roll from the sheet. **Out:** both dialogs have the Extra Karma dice box (no Combat Pool box); it works like 22b.
- [ ] 🌐 **22d.** A result card with some failed dice. **Out:** a **🍀 Karma Pool (7 left)** button. Click it, choose **Re-roll**. **Out:** costs 1; a new card posts with only the failed dice re-rolled (successes kept); the old card says "Replaced by a Karma Pool card below" and all its buttons (Defend etc.) are disabled.
- [ ] 🌐 **22d2.** Attack hits; the **target's player** clicks **Dodge / Resist** before the attacker spends Karma. **Out:** the attack card's 🍀 button greys out on **every** screen (hover: "Locked: the result has already been acted on"). Reload the page: still locked. The same happens on a soak card once Assign Damage is clicked, and on a melee result card once Resist Damage is clicked.
- [ ] 🌐 **22e.** Re-roll again on the new card. **Out:** the dialog says it costs **2** (re-roll no. 2). A third re-roll costs 3.
- [ ] 🌐 **22f.** **Buy successes**: burn 2. **Out:** the success count goes up by 2; the sheet's pool drops to 8 (burned), available drops by 2. Buying with 0 successes of your own: a warning, still allowed.
- [ ] 🌐 **22g.** Get a Rule of One (lower the pool to 1 die and roll until it shows 1). **Out:** the dialog offers **Avoid the disaster** for 1 Karma, and Re-roll shows a ⚠ that SR3 doesn't allow it. Avoid it. **Out:** the new card has no Rule of One banner and notes "Rule of One averted".
- [ ] 🌐 **22h.** Re-roll a die so that it shows a 6 below the TN. **Out:** the new card shows the 💥 explosion button; after the explosions the 🍀 button returns.
- [ ] 🌐 **22i.** Physical dice (Shift-click) roll, then Karma re-roll. **Out:** you're asked how many successes the re-rolled failures scored.
- [ ] 🌐 **22j.** Melee: the boxing card has a **🍀 Karma** box per side (only for sides with Karma left). **In:** attacker 2. **Out:** 2 extra dice, 3 Karma spent, noted on the result card.
- [ ] 🌐 **22k.** Melee result card: a 🍀 button per side. Defender re-rolls. **Out:** a new result card; the winner/damage is recomputed; the old result's Resist button is disabled.
- [ ] 🌐 **22l.** *(🌐 covers cybercombat and contested; astral combat uses the same code.)* Astral combat, cybercombat and a contested roll: each result card has the per-side 🍀 buttons and re-posting works.
- [ ] 🌐 **22m.** As a player, click the 🍀 button on **another** player's card. **Out:** "Only … owner or the GM can spend their Karma Pool"; the button stays usable for the owner.
- [ ] 🌐 **22n.** Cancel the Karma dialog. **Out:** nothing spent; the 🍀 button is clickable again.
- [ ] 🌐 **22o.** Sheet ↺ next to Karma Pool. **Out:** available goes back up to the pool (burned points stay gone).
- [ ] 🌐 **22p.** An NPC: set a Karma Pool on its sheet. **Out:** it saves (NPCs didn't have the field before) and the 🍀 button appears on its rolls.
- [ ] 🌐 **22q.** Hover the 🍀 buttons and the ↺. **Out:** "📖 CR 246".

## 23. Exploding dice in multi-pool rolls

Raise TNs above 6 (or roll until a 6 comes up) so explosions happen.

- [ ] 🌐 **23a.** MIJI attack with the defender's TN at 8. **Out:** when a 6 comes up, a **💥 Rule of Six** window opens for you, showing the dice, "Successes so far" and **Roll explosions (N dice)**. Each click rolls one wave; the window comes back while dice are still exploding. The MIJI result card posts only after the last wave, counting the exploded dice.
- [ ] 🌐 **23b.** Closing the window with ✕ still rolls the wave (a roll can't be taken back).
- [ ] 🌐 **23c.** *(🌐 covers Detect Infiltration, Reduce Footprint and IVIS; check the others by hand once.)* Same window for: Infiltration, Detect Infiltration, IVIS, ECCM repair, Reduce Footprint (vehicle EW tab); fooling a ward; Orthodox System Test, IC attack and cybercombat; a spirit resisting banishing; a Matrix Defragged program against IC.
- [ ] 🌐 **23d.** Chase Scene → roll Driver Points. **Out:** the window says **Open Test** and "Highest so far"; every 6 explodes. The Driver Points card shows the highest total.
- [ ] 🌐 **23e.** A roll with no 6s (or 6s that already meet the TN). **Out:** no window; the result posts straight away.
- [ ] 🌐 **23f.** The Surprise Test still rolls everyone without windows (by design).

## 24. Spirits (CR 263–268)

Summon each with a high Conjuring skill so it succeeds. Spirits summoned before this change keep their old setup: summon new ones.

- [ ] 🤖 🌐 **24a.** Summon a Force 5 **Fire Elemental**. **Out:** the chat card lists Powers: Engulf, Flame Aura, Guard, Materialization, Innate Spell (Flamethrower), and Weaknesses: Vulnerability (Water). Sheet: B6 Q7 S3 C/I/W/E/M 5, R6. *(L1: attributes and powers.)*
- [ ] 🌐 **24b.** Its Notes show the stat block: Attacks 3M (+2 Power with Flame Aura), walk 7 m / run 21 m, Immunity Armor 10, Astral Combat Pool 7.
- [ ] 🤖 **24c.** Its Weapons tab has **Fire Elemental attack** (3M), equipped. Attacking with it opens the normal melee card with no Default dialog: the spirit's side shows **Reaction (spirit, SR3 p.265)** with 6 dice and Combat Pool capped at 6. Same when a spirit is the defender. *(L1: spirits roll Reaction.)*
- [ ] 🌐 **24d.** Magic tab → cast **Flamethrower (innate)**. **Out:** the Force box is locked at 5 with a note; no Spell Pool prompt; it resolves as an elemental attack (TN 4, Defend button, half impact soak); the result card says no Drain instead of a Resist Drain button.
- [ ] 🤖 **24e.** Summon an **Earth Elemental**: attack (F+4)S with Reach 1; weakness Vulnerability (Air); no Concealment power. *(L1: no Concealment.)*
- [ ] 🤖 **24f.** Summon an **Air Elemental**: no attack weapon ("As Powers"); powers include Noxious Breath and Psychokinesis. *(L1: Air powers.)*
- [ ] 🌐 **24g.** Summon a **Storm Spirit**: Innate Spell (Lightning Bolt) castable the same way as 24d. A **Wind Spirit** gets no attack weapon.
- [ ] 🌐 **24h.** Hit a materialized spirit with a normal weapon: the soak card applies Armor 2 × Essence.


## 25. Mr. Johnson's Contacts (compendium)

The compendium was rebuilt from *Mr. Johnson's Little Black Book*. Do a full restart first.

- [ ] 🌐 **25a.** Open **Mr. Johnson's Contacts**: 62 contacts plus a **Contact Vehicles** folder with 15 vehicles.
- [ ] 🌐 **25b.** Drag **Corporate Security Guard** into the world. **Out:** B5 Q4 S4 I3 W3 C2, Essence 4.15, Initiative 3 + 2D6; Light security armor equipped; Browning loaded; Etiquette with a Corporate specialisation; Notes give the book page (LBB p.38).
- [ ] 🌐 **25c.** The imported guard does **not** appear in a target list until you press **Mark as Live** on its sheet.
- [ ] 🌐 **25d.** Fire the guard's pistol at someone: it rolls Pistols 4 with no Default dialog.
- [ ] 🌐 **25e.** Import **Security Rigger**: VCR rating 3 is recognised (vehicle initiative uses it).
- [ ] 🌐 **25f.** Import **Club Owner**: the link to the Eurocar Westwind 2000 in its Notes opens the vehicle.
- [ ] **25g.** Skim a few contacts against the book for stand-in items and notes that read oddly.

## 26. Core Rules Characters (compendium)

New compendium in a **Characters** folder. Do a full restart first.

- [ ] 🌐 **26a.** Open **Core Rules Characters**: folders Archetypes (16), Sample Contacts (6) and Dragons (3).
- [ ] 🌐 **26b.** Drag **Street Samurai** into the world. **Out:** B6 Q6 S7 C3 I6 W3, Essence 0.01, Initiative 11 + 3D6, 1,000,000¥; Notes give CR 75 and say the book lists no gear.
- [ ] 🌐 **26c.** Attack with the samurai's **Spurs (two)**: the melee card shows Cyber Implant Combat with 6 dice (no Default dialog).
- [ ] 🌐 **26d.** **Combat Mage**: 7 spells on the Magic tab, each with its Force in the name; casting Mana Bolt works like the compendium spell.
- [ ] 🌐 **26e.** **Western Dragon**: Initiative 7 + 2D6, Scales (Hardened Armor) worn, bite and claws 14D Reach 3; in melee it rolls **Reaction (critter)** with 7 dice.
- [ ] 🌐 **26f.** **Mr. Johnson**: Notes give Karma Pool 2 and Professional Rating 3; Etiquette has a Corporate specialisation.
- [ ] **26g.** Skim a few archetypes against the book (CR 65–80) for anything that reads oddly.

## 27. NPCs are characters

- [ ] 🌐 **27a.** Actors tab → **Create Actor**: the type list has no NPC.
- [ ] 🌐 **27b.** Open an older world that has NPC actors: after the GM logs in, a notice says they were converted, and each is now a character with its items, and its tokens still work.
- [ ] **27c.** **Session Rewards** (Rollable Tables tab): every character is listed, but only player-owned ones are ticked; summoned spirits aren't listed.
- [ ] **27d.** Attack something with no canvas target: in the target list, characters no player owns show **[NPC]**, spirits **[Spirit]**.

## 28. Orthodox Matrix (CR 207–226)

Switch **Configure Settings → Matrix Ruleset** to Orthodox and restart Foundry. Set up an Orange host
(Security Value 6, Access 5), a Killer IC rating 6 on its IC tab, and a decker with INT 6, MPCP 6,
persona Bod 4, Computer 5, and Attack-S 4 and Armor 2 programs, logged on to the host.

- [ ] 🌐 **28a.** System Test: the dialog shows **Hacking Pool: 4**; spending 2 makes the decker's dice 7, and the Matrix tab shows 2 / 4.
- [ ] 🌐 **28b.** Host at No Alert: System Test TN = Access 5. Passive or Active: TN 7.
- [ ] 🌐 **28c.** Decker's Matrix tab shows the host's alert; as GM, clicking **Active Alert** there changes the host sheet too. A player who doesn't own the host sees the buttons greyed out.
- [ ] 🌐 **28d.** Matrix tab Hacking Pool **↺** clears what was spent.
- [ ] 🌐 **28e.** With nothing on the host's IC tab, **Cybercombat** warns that no IC is running. Add the IC and press **Deploy**: Cybercombat now lists it (with or without a combat encounter).
- [ ] 🌐 **28f.** Cybercombat dialog picks **Attack-S**: dice 4, Power 4, level Serious, TN 5 (Legitimate, Orange); switching to Intruding makes it 4. The card says **4S (Serious)**.
- [ ] 🌐 **28g.** 2 attack hits vs 2 resistance hits: **not staged → 4S (6 boxes)**. **Assign** fills 6 boxes on the IC sheet's Condition Monitor.
- [ ] 🌐 **28h.** 1 vs 4: staged down to 4M; 1 vs 6: 4L; a Light attack 1 vs 3: no damage; 0 attack hits: a miss with no resistance roll.
- [ ] 🌐 **28i.** IC sheet **Attack**: TN 4 (Orange, Intruding), Serious, the decker's Bod 4 and Armor 2 filled in. The card's resistance TN is 4 (Power 6 − Armor 2). 3 IC hits vs 4: **not staged → 6S**; Assign fills 6 boxes on the decker's Matrix Condition Monitor.
- [ ] 🌐 **28j.** Hover the IC attack, IC assign and decker assign buttons: CR 222/226. In a Defragged game the cybercombat button still shows MD 26.
- [ ] 🌐 **28k.** Put 3 boxes on the decker's Matrix Condition Monitor: the System Test and attack TNs go up by 2.
- [ ] 🌐 **28l.** Set Active Memory 200 and Storage Memory 500, and click the house icon on Attack-S: active memory shows 12 Mp, storage 76 Mp, the row says "storage only", and Cybercombat no longer offers Attack-S.
- [ ] 🌐 **28m.** Add a Sleaze-6 program: the System Test card's host TN (Detection Factor) is 5.
- [ ] 🌐 **28n.** Response Increase 1: Matrix Init on the sheet shows base Reaction + 2, + 2d6 (wired reflexes don't count).
- [ ] 🌐 **28o.** IC sheet: the type list is grouped White / Gray / Black with the crippler and ripper kinds, tar pit and black IC. An old "Marker" IC shows as Crippler (Marker), and its attack dialog warns it doesn't do standard icon damage.
- [ ] 🌐 **28p.** After assigning killer IC damage, a **Simsense overload** card asks for Willpower (TN 5 for Serious); a failure offers 1 Stun box. Black IC damage brings no such card.
- [ ] 🌐 **28q.** Host sheet security codes are Blue, Green, Orange, Red; an old "Black" host shows a warning.
- [ ] 🌐 **28s.** Open the **ODM Programs** compendium: every entry ends with its book page (SR3 or MTX); Commlink is there; Erosion: Restrict attacks Evasion and Reveal attacks Masking; Armor, Medic, Shield and Evaluate are marked degradable.
- [ ] 🌐 **28t.** Set the IC to **Lethal Black IC** and give the deck Hardening 2: the Attack Decker dialog adds Body and Hardening; the card shows the icon TN (Power − Armor − Hardening) and the meatbody TN (Power − Hardening). The result posts a Physical assign button and the jack-out warning. **Non-Lethal Black IC** uses Willpower and Stun.
- [ ] 🌐 **28u.** With **Lethal Black IC**, fill the decker's Matrix Condition Monitor: no dumpshock; a card says the IC holds the connection. The next Attack Decker dialog shows Power = rating + 2 and "icon is down", and only the decker resists. When the wound kills him, a "last shot at the MPCP" card rolls 2 × rating dice vs MPCP + Hardening and lowers the MPCP by 1 per 2 successes.
- [ ] 🌐 **28v.** Crash an IC from the decker's cybercombat card: the crash card offers **Suppress** (Detection Factor −1, listed on the Matrix tab with a Release button) or **Let it crash** (security tally + the IC's rating). Releasing gives the point back and adds the rating to the tally. Logging off clears the list.
- [ ] 🌐 **28w.** Set the IC to **Crippler (Acid)**: the attack dialog shows Persona Bod and no Armor, the resistance TN is the IC's rating, and every 2 net successes lower Bod by 1 (never below 1). A **Ripper** can take it to 0 and then posts an MPCP attack card.
- [ ] 🌐 **28x.** Matrix tab → **🌀 Maneuver**: evade, parry or position against a running IC; Evasion vs the IC's Security Value, Cloak and Lock-On count, and the card states the effect (turns evaded, +TN, or −TN/+Power).
- [ ] 🌐 **28y.** Load a **Medic** utility and damage the icon: **🩹 Medic** rolls its rating vs TN 4/5/6 by damage level, clears a box per success and drops the program's rating by 1.
- [ ] 🌐 **28z.** Put a **Probe** IC on the host and give it trigger steps: each System Test also rolls the probe's rating vs the Detection Factor and adds its successes to the tally; when the tally reaches steps, the GM alone gets a card listing every step reached.
- [ ] 🌐 **28aa.** Host sheet → **🎲 Generate** fills 8 trigger steps (gaps 5–7 Blue, 4–6 Green, 3–5 Orange, 2–4 Red), each with an event in the book's style (e.g. "Killer-7 (cascading)", "Probe-5 with trap Blaster-6", "Passive alert; Sparky-9" on Orange/Red, "Construct-10 (…)") (MTX 113–116). **⟲ Reset** whispers the reset time (2D6 min Blue, 3D6 min otherwise, or 1D6 every 5/10/15 min after an alert). **😈 Surprise** whispers a Nasty Surprise with its page.
- [ ] 🌐 **28ab.** Matrix tab interface row: hot ASIST (INT 6, Response 1 → Matrix Reaction 7, 2D6, Hacking Pool 4); tick **Pure DNI** → 10 and 3D6; switch to **Cold** → 6 and 1D6, Hacking Pool 0. With Cold + **ICCM** against Lethal Black IC, the attack card says Willpower, Stun, "ICCM: also 4 Body dice", and the result notes −2 TN to jack out (MTX 18–21).
- [ ] 🌐 **28ai.** Orthodox Matrix tab → **🪱 Worm infection test**: Deathworm-6 against MPCP 6 needs more successes than Hardening; once in, it's listed with "+3 TN to persona tests" and a System Test's TN goes up by 3. With Hardening 2, 2 successes don't get in. A Spawnworm drains the highest-rated running utility by its drain successes (at 0 it crashes out of memory with its rating restored). Dataworm **🎲 Grid logon**: a 1 sends a report and rolls Sensor vs 4 + rating. **🧹 Disinfect**: Computer vs MPCP + worm rating − Disinfect utility; a success removes it (MTX 92–94).
- [ ] 🌐 **28aj.** Make a character an otaku (Orthodox Matrix tab → **Otaku**), technoshaman, INT 6 / WIL 4 / CHA 3: the box shows MPCP 5, Bod 4, Evasion 6, Masking 4, Sensor 6, Hardening 2, I/O 600, Reaction 6 + 4D6; **↻ Set** copies them into the fields. Give him an Access skill of 3 in the **Otaku channels** category: the System Test's utility modifier starts at 4 on Access and 0 on a subsystem without a channel. Detection Factor is +1; the ASIST/DNI row is replaced by a living-persona note. A worm test says "no effect"; a gray IC hit fills the Stun track too. Mark a program **CF**: it shows "(complex form, +1)" for a cyberadept and uses no memory. Age 21+: **🌗 Fading Test** rolls grade + 1 dice vs 5 + years over 21. Make a frame with kind **Sprite**, controlled by the otaku: its channels count against Persona Points and warn above his own (MTX 136–146).
- [ ] 🌐 **28ak.** Compendiums → **IC — Orthodox SR3**: 24 IC, one per type, each with a note giving grade, proactive/reactive, page and what it does; drag one into the world and its sheet shows that type. **Grids — Orthodox SR3**: 99 grids in 5 folders; *RTG: UCAS — Seattle* is Green-5/6/9/6/6/6, *RTG: Vatican City* Red-6/11/9/8/7/7; the core and Matrix copies of Pueblo differ (Orange-4 vs Orange-5) and each note says so (SR3 p.203; MTX 160–161).
- [ ] 🌐 **28al.** Give the decker a Slow program and pick it in **Cybercombat Attack**: the card is an Opposed Test, Slow dice against the host's Security Value, the IC's TN being the Slow rating. 2 net successes = 1 action lost, with a 🤫 Suppress button; less than 2 net = nothing happens. Against a reactive IC (e.g. Probe) a warning says it's immune (SR3 p.222).
- [ ] 🌐 **28am.** Orthodox host sheet → **🏗 Build**: choose Red and Hard → Security Value 8–12, each subsystem 13–18 (rolled separately), and a new sheaf if ticked; Average gives 7–9 and 11–15, Easy 4–6 and 8–10. **⏻ Shutdown** whispers the GM a sequence of ⌈SV ÷ 2⌉D6 Combat Turns with a final warning at 3–8 turns left (SR3 p.205, MTX 112).
- [ ] 🌐 **28an.** Orthodox Matrix tab → **📝 Program plan**: Attack-S, ×4, rating 6, 1 option → TN 5, "28 hours; 25 Mp"; the card gives −N TN. Then **⌨ Programming**: name and plan successes are filled in; with rating change +2 and double memory the TN drops to 2 and the base time is 256 days; successes divide it (e.g. 2 → 128 days). Picking one of the character's own programs fills in an upgrade (MTX 76–81).
- [ ] 🌐 **28ao.** Orthodox Matrix tab → **🔎 Data search** with a cold ASIST: Cold ASIST is ticked, Standard general = TN 6; Specific + Department of Motor Vehicles (+1) = TN 7, Detailed = TN 10. No successes → "Nothing found after N hours".
- [ ] 🌐 **28ah.** Orthodox IC sheet → type **IC Construct** (under Constructs), rating 6, on an Orange SV 6 host: add Probe-4 and Blaster-8. It shows IC Payload 12/12, Hacking Pool 2, Size 108 Mp, no warnings. With Blaster ticked as in use, its Attack Decker dialog says it's using Blaster-8, Power 8, and its Hacking Pool field adds to the attack dice. Tick Probe: a decker's System Test on the host now includes "Construct (Probe 4 …)" (MTX 91–92).
- [ ] 🌐 **28ag.** **Restart Foundry first** (new agent fields). In an Orthodox world, create an **Agent** actor: it opens the Frame / Agent sheet. Kind Agent, core 6, Programming 6, Bod 4 / Evasion 3 / Masking 3 / Sensor 2, Pilot 4, 1 extra die, payload 25, Attack-M 5 and Armor 3, on the host: it shows Reaction 6 · Initiative 6 + 2D6, Hacking Pool 6, 360 Mp, Frame Points 36/36 and no warnings; Pilot 7 warns. **⚔ Attack IC** rolls Attack-M 5 + Hacking Pool. The IC's Attack Decker dialog lists "Agent (frame on …)" with Bod 4, Armor 3; filling its monitor posts "Agent crashes", no dumpshock. **🧠 Comprehension Test**: Pilot + controller's help (up to Pilot) + Hacking Pool vs your TN. Set it to Dumb: no Comprehension or Initiative buttons (MTX 88–91).
- [ ] 🌐 **28af.** Host sheet → **UV**: the host turns Ultraviolet and lists its rules. **💾 Paydata** whispers the Paydata Points, file sizes and defenses. A decker with cold ASIST logging on to it gets a warning. His Matrix tab shows UV attributes (Body = Bod, Quickness = Evasion) and **⏏ Jack out**: Willpower vs Security Value + 4 (−2 with ICCM); success logs him off with a (SV + 4)D Stun dumpshock, (SV + 2)S with ICCM (MTX 48–50).
- [ ] 🌐 **28ae.** Set the IC to **Scout-4**: its attack does no damage and says the next proactive IC attack gets +3 dice (3 hits), and the next Killer attack shows them, then they're used up. **Trace-6**: the decker resists with Evasion, Redirects add +1 TN each, and a lock-on gives the location cycle in turns; **Trace complete** marks him traced (+1 extra tally, −1 TN for IC). A **Blaster** that crashes the deck attacks the MPCP; a **Sparky** that crashes it posts a Sparky Test (MPCP −1 per 2 successes) and (rating)M **Stun** damage with one Assign Stun button. IC sheet **✴** with **Tar Baby** unloads a utility; **Data Bomb-6** does 6D and offers Suppress / Let it crash (SR3 p.228–229, MTX 104–106).
- [ ] 🌐 **28ad.** IC sheet → **IC Options**: with armor, shield, expert defense 2 and a party cluster of 3, the decker's attack TN on Orange is 10 and the IC resists with 8 dice at Power − 2; the IC's own attack has 4 dice at TN 6. With **Cascading**, a missed IC attack says "Security Value is +1" and the next attack has 7 dice (Reset on the sheet clears it). With a **Trap** ("Blaster-6"), the crash card names it (MTX 85–86).
- [ ] 🌐 **28ac.** Cybercombat with Hacking Pool equal to the utility's rating: no warning. System Test with Computer 3 and 4 Hacking Pool dice: a warning citing MTX 26.
- [ ] **28r.** Look over the new dialogs, cards, the IC sheet's Condition Monitor and the memory lines for layout and readability.

## 29. Matrix Contacts (compendium, MTX 126–128)
Both Matrix rulesets: the compendium is in the **Characters** folder.

- [ ] 🌐 **29a.** In a Matrix Defragged world, open **Matrix Contacts**: Decker, Deckmeister, Info Broker, Otaku, Researcher, Security Sysop, Software Pirate, Telecommuting Wage Slave. Drag in **Info Broker**: Computer 4 with Search Operations +3, an Ares Predator II, Notes give Karma Pool 2 / Professional Rating 2 and Hacking Pool 4 (6). **Decker** reads B3 Q5 S3 I7 W5 C3, Essence 3.9, Initiative 6 + 1D6, Combat Pool 8; **Deckmeister** Essence 4.23 (cybereyes carry 0.5 Essence of options free); **Otaku** has the five channels and wears the lined coat; **Security Sysop**'s Small Unit Tactics is Active.
- [ ] 🌐 **29b.** In an Orthodox world the same compendium opens and the Decker still has Initiative 6 + 1D6.
- [ ] **29c.** Skim the contacts against the book for anything that reads oddly.

## 30. Physical dice (setting and Shift-click)
**Restart Foundry first** (new client setting).

- [ ] 🌐 **30a.** Configure Settings → System → tick **Physical dice**. Roll an attribute from the sheet: a "Physical Dice" dialog asks for successes; enter 3 and the card says "📋 3 successes entered". Another player's rolls are unaffected. Untick it afterwards.
- [ ] 🌐 **30b.** In the same dialog tick **Every die showed 1**: the card shows the Rule of One (CR 38). On a Sorcery Test the drain TN goes up by 2.
- [ ] 🌐 **30c.** With the setting on, a MIJI contest, a ward test or an Orthodox System Test asks for each side's successes, and no 💥 window opens.
- [ ] 🌐 **30d.** With the setting on, a Chase Scene Open Test asks for the highest die total.
- [ ] 🌐 **30e.** Setting off: **Shift-click** the 🔎 Data search button (or an Orthodox Matrix action), then confirm its dialog with a normal click: the roll still asks for successes. The next normal click on a roll button rolls on screen again.
- [ ] 🌐 **30f.** Matrix Defragged: **Shift-click** Roll on a cybercombat card: it asks the attacker's then the defender's successes, and the result card compares them.
- [ ] **30g.** Look over the Physical Dice dialogs and the "successes entered" cards for layout and readability.

