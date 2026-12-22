# Changelog

Page references are book pages: **CR** Core Rules, **CC** Cannon Companion, **MD** Matrix Defragged,
**R3** Rigger 3 Revised. Where a book says something can't be done, the system now **warns with the
page reference** instead of blocking.

## 2026-12-22 — Rules-accuracy pass (branch `rules-accuracy-fixes`)

**Not yet tested in Foundry.** Work through `TESTING.md`. Needs a **full Foundry restart** (new world
setting, data-model change).

**Breaking:** existing skills in the **Martial Arts** category become Active combat skills. Move any
that were meant as knowledge to the new **Martial Arts Knowledge** category.

### New features
- **Rules Reference window:** the `rules-reference/` web page opens inside Foundry from the
  character/NPC sheet header menu ("SR3 Rules Reference").
- **Page-reference tooltips:** hovering a sheet button, chat-card button, GM tool, Token HUD button or
  Action Tracker button shows its book page (e.g. "📖 CR 109"), added to any existing hover text.
  Matrix buttons follow the Matrix ruleset setting (MD or CR pages).
- **Knockdown (CR 124):** after combat damage is assigned, a Body Test card posts. TN = ⌊Power ÷ 2⌋
  (ranged), the striker's Strength (melee) or full Power (gel). Needs L 2 / M 3 / S 4 successes;
  Deadly always falls. 0 successes = prone (status icon), fewer = staggers 1 m.
- **Full Defense (CR 123–124), melee:** a checkbox on the melee card (pre-ticked from the sheet toggle).
  The defender rolls without Combat Pool and can't deal damage; if not blocked, they dodge with Combat
  Pool, then the damage is staged up by (net − dodge) and down by soak successes as separate steps.
  The sheet toggle no longer needs Combat Pool.
- **Surprise Test (CR 108–109):** GM tool on the Rollable Tables tab. Reaction vs TN 4 (−2 ambushers),
  sides A/B, physical dice option. The card shows who can act against whom and who is completely
  surprised. Attacks, melee and the Defend dialog warn when a surprised character acts against, or
  uses Combat Pool against, whoever surprised them. Clears on the card's 🧹 button, a new test, or a
  new combat round.
- **Martial arts (CC pp.88, 90):** two categories. **Martial Arts** is an Active combat skill
  (Strength, Combat Pool, maneuvers as specialisations). **Martial Arts Knowledge** is a knowledge
  skill and can never be rolled in combat. Both list the book styles and accept custom style names.

### Fixed: martial arts knowledge used in combat
Every skill lookup that rolls a skill (combat, magic, Matrix, vehicles, defaulting) now checks the
skill's **category** for Active vs Knowledge. Previously any skill named `MA:…`, including knowledge
skills, could be used for unarmed combat, and a knowledge skill matching an Active skill's name (e.g.
"Computer Theory") could be picked up by name.

### Rules corrections
**Dice**
- Rule of One (CR 38) replaces SR4-style glitches: only when every die shows 1.
- Each sustained spell adds +2 TN to all tests, including Drain, but not Damage Resistance (CR 178).

**Defaulting (CR 84–87)**
- Rolls the **full** rating of the skill or specialisation defaulted to; ½ that rating caps pool dice.
- Attribute defaulting uses the linked Attribute (+4); others are listed with a warning.
- VCR riggers can default Vehicle Skills to Reaction at +2 (CR 301).
- Warnings for base TN 8+ and skills with no default.

**Ranged combat (CR 109–117)**
- The defender chooses to dodge **after** the attack roll (🛡 Defend button).
- Dodge TN 4 + wounds + sustaining + ⌊rounds ÷ 3⌋ for bursts/autofire.
- Net staging: attack − dodge − soak successes in one comparison.
- Combat Pool dice capped at the skill dice (CR 43).
- Flechette, Gel, APDS and Anti-Vehicle ammo rules; short bursts; full-auto recoil.
- Vehicle Power halving rounds down (CR 149).
- Armour encumbrance reduces Combat Pool (CR 285).
- Stun overflows into Physical; death when overflow exceeds Body (CR 126).

**Melee and initiative**
- Reach difference applied as one modifier (CR 122). Ties go to the attacker (CR 123).
- Initiative ties: base Initiative → Reaction → 1D6 roll-off (CR 101).

**Grenades (CR 118)**
- Range TNs 4/5/8/9 by grenade type; offensive −1/m and defensive −2/m falloff; wound modifiers apply
  to the throw.

**Magic**
- Elemental manipulations are ranged attacks: TN 4, dodgeable, half impact armour (CR 196).
- Spell Pool capped at Sorcery; Sorcery Rule of One adds +2 drain TN (CR 182).
- Astrally projecting casters take Physical drain.
- Conjuring Force above 2 × Magic warns (CR 188).
- Spirit stats from the CR 264–268 tables; Immunity to Normal Weapons (2 × Force).

**Vehicles**
- VCR initiative uses unmodified Reaction (CR 301); Driving Test VCR modifier (CR 134, 324).
- Gunnery: sensor-enhanced (Signature TN, + ½ Sensor dice) or manual (TN 4 + range); gunner uses
  Combat Pool; wounds raise the TN (CR 151–152).
- Ramming: the rammer's Power drops by its Body × successes; occupants resist only if their vehicle
  took damage, with seat belt and impact armour options (CR 143, 147).

**Matrix**
- Defragged Hacking Pool = Intelligence + ⌊MPCP ÷ 3⌋ (MD 11).
- Cybercombat ties go to the defender (MD 26).
- Dumpshock: Defragged Serious, Power = System Rating, Tortoise/AR immune (MD 27); Orthodox level by
  Security Code (CR 227). Armour never applies; the typed Power now overrides the host dropdown.

**Karma (CR 244–245)**
- Costs round down.
- Attributes cost 3 × new rating above the racial limit; warning past the Attribute Maximum.
- Warnings for more specialisations than the linked Attribute, or a specialisation over 2 × base.

### Bug fixes
- Explosion waves lost card context on later waves.
- Spirits summoned mid-combat had their initiative flags in the wrong scope, and a wrong token image path.
- Driving Test modifiers didn't update the pool/TN live.
- Soak card armour-type dropdown didn't recompute the TN.
- Ramming passenger resist button stayed disabled if its dialog was cancelled.

### Documentation and tooling
- `CLAUDE.md` updated for every change, with a note not to revert the book-checked rules.
- `TESTING.md` replaced with a new test plan (21 sections).
- Rules summary: Driving Test VCR row corrected.
- Book text extracted to `rules pdfs/text/` (read with `pg.py`).
