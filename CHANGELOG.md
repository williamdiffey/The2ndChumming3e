# Changelog

Page references are book pages: **CR** Core Rules, **CC** Cannon Companion, **MD** Matrix Defragged,
**R3** Rigger 3 Revised. Where a book says something can't be done, the system **warns with the page
reference** instead of blocking.

Changes are numbered within each version, so they can be referred to as e.g. "0.5.0 #14".

## [0.5.0] — 2026-12-22 — Rules-accuracy pass

**Not yet tested in Foundry.** Work through `TESTING.md`. Needs a **full Foundry restart** (version
bump, new world setting, data-model change).

### Breaking
1. Existing skills in the **Martial Arts** category become Active combat skills. Move any that were
   meant as knowledge to the new **Martial Arts Knowledge** category (see #7).

### Added
2. **Rules Reference window:** the `rules-reference/` web page opens inside Foundry from the
   character/NPC sheet header menu ("SR3 Rules Reference").
3. **Page-reference tooltips:** hovering a sheet button, chat-card button, GM tool, Token HUD button or
   Action Tracker button shows its book page (e.g. "📖 CR 109"), added to any existing hover text.
   Matrix buttons follow the Matrix ruleset setting (MD or CR pages).
4. **Knockdown (CR 124):** after combat damage is assigned, a Body Test card posts. TN = ⌊Power ÷ 2⌋
   (ranged), the striker's Strength (melee) or full Power (gel). Needs L 2 / M 3 / S 4 successes;
   Deadly always falls. 0 successes = prone (status icon), fewer = staggers 1 m.
5. **Full Defense (CR 123–124), melee:** a checkbox on the melee card (pre-ticked from the sheet
   toggle). The defender rolls without Combat Pool and can't deal damage; if not blocked, they dodge
   with Combat Pool, then the damage is staged up by (net − dodge) and down by soak successes as
   separate steps. The sheet toggle no longer needs Combat Pool.
6. **Surprise Test (CR 108–109):** GM tool on the Rollable Tables tab. Reaction vs TN 4 (−2 ambushers),
   sides A/B, physical dice option. The card shows who can act against whom and who is completely
   surprised. Attacks, melee and the Defend dialog warn when a surprised character acts against, or
   uses Combat Pool against, whoever surprised them. Clears on the card's 🧹 button, a new test, or a
   new combat round.
7. **Martial arts (CC pp.88, 90):** two categories. **Martial Arts** is an Active combat skill
   (Strength, Combat Pool, maneuvers as specialisations). **Martial Arts Knowledge** is a knowledge
   skill and can never be rolled in combat. Both list the book styles and accept custom style names.

### Changed — rules corrections

**Dice**

8. Rule of One (CR 38) replaces SR4-style glitches: only when every die shows 1.
9. Each sustained spell adds +2 TN to all tests, including Drain, but not Damage Resistance (CR 178).

**Defaulting (CR 84–87)**

10. Rolls the **full** rating of the skill or specialisation defaulted to; ½ that rating caps pool dice.
11. Attribute defaulting uses the linked Attribute (+4); others are listed with a warning.
12. VCR riggers can default Vehicle Skills to Reaction at +2 (CR 301).
13. Warnings for base TN 8+ and for skills with no default.

**Ranged combat (CR 109–126, 285)**

14. The defender chooses to dodge **after** the attack roll (🛡 Defend button).
15. Dodge TN 4 + wounds + sustaining + ⌊rounds ÷ 3⌋ for bursts/autofire.
16. Net staging: attack − dodge − soak successes in one comparison.
17. Combat Pool dice capped at the skill dice (CR 43).
18. Flechette, Gel, APDS and Anti-Vehicle ammo rules; short bursts; full-auto recoil.
19. Vehicle Power halving rounds down (CR 149).
20. Armour encumbrance reduces Combat Pool (CR 285).
21. Stun overflows into Physical; death when overflow exceeds Body (CR 126).

**Melee and initiative**

22. Reach difference applied as one modifier (CR 122). Ties go to the attacker (CR 123).
23. Initiative ties: base Initiative → Reaction → 1D6 roll-off (CR 101).

**Grenades (CR 118)**

24. Range TNs 4/5/8/9 by grenade type.
25. Offensive −1/m and defensive −2/m falloff.
26. Wound modifiers apply to the throw.

**Magic**

27. Elemental manipulations are ranged attacks: TN 4, dodgeable, half impact armour (CR 196).
28. Spell Pool capped at Sorcery; Sorcery Rule of One adds +2 drain TN (CR 182).
29. Astrally projecting casters take Physical drain.
30. Conjuring Force above 2 × Magic warns (CR 188).
31. Spirit stats from the CR 264–268 tables; Immunity to Normal Weapons (2 × Force).

**Vehicles**

32. VCR initiative uses unmodified Reaction (CR 301); Driving Test VCR modifier (CR 134, 324).
33. Gunnery: sensor-enhanced (Signature TN, + ½ Sensor dice) or manual (TN 4 + range); the gunner uses
    Combat Pool; wounds raise the TN (CR 151–152).
34. Ramming: the rammer's Power drops by its Body × successes; occupants resist only if their vehicle
    took damage, with seat belt and impact armour options (CR 143, 147).

**Matrix**

35. Defragged Hacking Pool = Intelligence + ⌊MPCP ÷ 3⌋ (MD 11).
36. Cybercombat ties go to the defender (MD 26).
37. Dumpshock: Defragged Serious, Power = System Rating, Tortoise/AR immune (MD 27); Orthodox level by
    Security Code (CR 227). Armour never applies.

**Karma (CR 244–245)**

38. Costs round down.
39. Attributes cost 3 × new rating above the racial limit; warning past the Attribute Maximum.
40. Warnings for more specialisations than the linked Attribute, or a specialisation over 2 × base.

### Fixed
41. **Martial arts knowledge could be used in combat.** Every skill lookup that rolls a skill (combat,
    magic, Matrix, vehicles, defaulting) now checks the skill's **category** for Active vs Knowledge.
    Previously any skill named `MA:…`, including knowledge skills, counted for unarmed combat, and a
    knowledge skill matching an Active skill's name (e.g. "Computer Theory") could be picked up.
42. Explosion waves lost card context on later waves.
43. Spirits summoned mid-combat had their initiative flags in the wrong scope.
44. Summoned spirits had a wrong token image path.
45. Driving Test modifiers didn't update the pool and TN live.
46. The soak card's armour-type dropdown didn't recompute the TN.
47. The dumpshock card's typed Power was ignored in favour of the host dropdown.
48. The ramming passenger resist button stayed disabled if its dialog was cancelled.

### Documentation
49. `CLAUDE.md` updated for every change, with a note not to revert the book-checked rules.
50. `TESTING.md` replaced with a new test plan (21 sections).
51. Rules summary: Driving Test VCR row corrected.
52. Book text extracted to `rules pdfs/text/` (read with `pg.py`).
