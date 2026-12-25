# Changelog

Page references are book pages: **CR** Core Rules, **CC** Cannon Companion, **MD** Matrix Defragged,
**R3** Rigger 3 Revised, **MTX** Shadowrun Matrix (the Matrix sourcebook). Where a book says something can't be done, the system **warns with the page
reference** instead of blocking.

Changes are numbered within each version, so they can be referred to as e.g. "0.5.0 #14".

## [0.5.1] — 2026-12-25 — Physical dice everywhere

Needs a **full Foundry restart** (new client setting, version bump).

### Added
1. **Physical dice setting** (Configure Settings → System → Physical dice): a per-player setting.
   With it on, every roll that player makes asks for the successes they rolled at the table instead
   of rolling. Other players are unaffected.
2. **Shift-click reaches every roll.** The Shift-click that starts an action now carries through
   all of its rolls, however many steps in. Before, only the older character rolls supported it:
   - **Newly covered:** the 💥 dice-window flows (MIJI and the other electronic-warfare tests,
     wards, the Chase Scene's Open Test, the IC's defence against a Defragged program), all of the
     Orthodox Matrix (System Tests, cybercombat, maneuvers, Medic, IC effects, worms, the Fading,
     programming, Comprehension, UV jack-out, black IC and simsense overload), data searches, and
     Matrix Defragged cybercombat.
   - **Clicks inside dialogs** and on the map (aiming a grenade) keep the action's choice; the next
     click that starts something sets it again.
3. **Rule of One with physical dice:** the result dialog has an "Every die showed 1" box (CR 38),
   so the Rule of One, its +2 drain TN (CR 182) and the Karma "avoid the disaster" option work with
   real dice too.
4. **Open Tests with physical dice** ask for the highest die total (CR 40), so car chases work with
   real dice.

### Changed
5. **Typed-in results** show as "📋 N successes entered" on MIJI, ward and Orthodox Matrix cards,
   instead of made-up dice faces.
6. The Physical Dice dialog caps successes at the dice in the pool.

### Documentation
7. **README** rewritten for 0.5.0, with a Physical dice section.
8. **MIT License** added (`LICENSE`).
9. `TESTING.md` section 30 and browser tests `specs/physical.mjs` (6 tests).

## [0.5.0] — 2026-12-22 — Rules-accuracy pass

Needs a **full Foundry restart** (version
bump, new world setting, data-model change, new compendiums). **Back up your worlds first:** some
changes convert world data the first time the GM logs in (see Breaking).

### Breaking — read before upgrading
1. Existing skills in the **Martial Arts** category become Active combat skills. Move any that were
   meant as knowledge to the new **Martial Arts Knowledge** category (see #7).

Also breaking (the details are in each entry):
- **Base Magic:** if you lowered a character's base Magic by hand to allow for Essence loss, put it
  back to the unreduced value (#107).
- **NPCs:** the NPC actor type is gone; when the GM logs in, world NPCs are recreated as characters
  with the same ID, items, flags and token settings (#43).
- **Orthodox alerts:** the alert status belongs to the host, not the decker (#59).

### Added
2. **Rules Reference window:** the `rules-reference/` web page opens inside Foundry from the
   character sheet: the 📖 button in its title bar, or "SR3 Rules Reference" in its ⋮ menu. Links
   inside it switch sections in the window.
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
8. **Karma Pool (CR 246):**
   - Roll dialogs (skill, attribute, weapon, grenade) and the melee card have an **Extra Karma dice**
     box: 1 Karma for the first die, 2 more for the second, and so on, up to the skill or attribute
     dice. The cost shows live.
   - Every result card has a **🍀 Karma Pool** button (opposed tests: one per side on the result
     card): re-roll all failed dice (1, then 2 more, then 3 more…), avoid a Rule of One for 1, or buy
     successes by burning Karma. A new card replaces the old one, whose buttons are disabled.
   - Karma can only be spent before anyone acts on the result: once a follow-on button on the card
     is used (Dodge / Resist, Resist Damage, Assign Damage…), its 🍀 button is locked for everyone.
   - Spent Karma comes back when the pool is refreshed (↺ next to Karma Pool on the sheet); burned
     Karma lowers the pool for good. The sheet shows Karma Pool as available / pool.
   - NPCs now have a Karma Pool too.

### Changed — rules corrections

**Dice**

9. Rule of One (CR 38) replaces SR4-style glitches: only when every die shows 1.
10. Each sustained spell adds +2 TN to all tests, including Drain, but not Damage Resistance (CR 178).

**Defaulting (CR 84–87)**

11. Rolls the **full** rating of the skill or specialisation defaulted to; ½ that rating caps pool dice.
12. Attribute defaulting uses the linked Attribute (+4); others are listed with a warning.
13. VCR riggers can default Vehicle Skills to Reaction at +2 (CR 301).
14. Warnings for base TN 8+ and for skills with no default.

**Ranged combat (CR 109–126, 285)**

15. The defender chooses to dodge **after** the attack roll (🛡 Defend button).
16. Dodge TN 4 + wounds + sustaining + ⌊rounds ÷ 3⌋ for bursts/autofire.
17. Net staging: attack − dodge − soak successes in one comparison.
18. Combat Pool dice capped at the skill dice (CR 43).
19. Combat Pool dice for an attack are chosen in the Weapon Roll Options dialog, not a separate pop-up.
   The skill (or the Default dialog) is settled first, so the dialog knows the maximum.
20. Flechette, Gel, APDS and Anti-Vehicle ammo rules; short bursts; full-auto recoil.
21. Vehicle Power halving rounds down (CR 149).
22. Armour encumbrance reduces Combat Pool (CR 285).
23. Stun overflows into Physical; death when overflow exceeds Body (CR 126).

**Melee and initiative**

24. Reach difference applied as one modifier (CR 122). Ties go to the attacker (CR 123).
25. Initiative ties: base Initiative → Reaction → 1D6 roll-off (CR 101).

**Grenades (CR 118)**

26. Range TNs 4/5/8/9 by grenade type.
27. Offensive −1/m and defensive −2/m falloff.
28. Wound modifiers apply to the throw.

**Magic**

29. Elemental manipulations are ranged attacks: TN 4, dodgeable, half impact armour (CR 196).
30. Spell Pool capped at Sorcery; Sorcery Rule of One adds +2 drain TN (CR 182).
31. Astrally projecting casters take Physical drain.
32. Conjuring Force above 2 × Magic warns (CR 188).
33. Spirits match the CR 266–268 tables. Attributes and initiative per type; **powers and
    weaknesses exactly as printed** (e.g. Fire elementals gain Flame Aura, Guard and Innate Spell
    (Flamethrower); Air gains Noxious Breath and Psychokinesis; Storm spirits get Innate Spell
    (Lightning Bolt); invented Concealment/Alienation removed). A summoned spirit now gets its book
    attack as a melee weapon, rolled with Reaction (CR 265) (e.g. Earth (F+4)S, +1 Reach; wind spirits
    none), its innate spell as a
    castable spell (Sorcery and Force = Essence, no Spell Pool, no Drain, CR 264), and a stat block in
    its Notes (attacks, powers, weaknesses, walk/run rates, Immunity, Astral Combat Pool).
    Immunity to Normal Weapons comes from Materialization: Armor 2 × Essence (CR 264).

**Vehicles**

34. VCR initiative uses unmodified Reaction (CR 301); Driving Test VCR modifier (CR 134, 324).
35. Gunnery: sensor-enhanced (Signature TN, + ½ Sensor dice) or manual (TN 4 + range); the gunner uses
    Combat Pool; wounds raise the TN (CR 151–152).
36. Ramming: the rammer's Power drops by its Body × successes; occupants resist only if their vehicle
    took damage, with seat belt and impact armour options (CR 143, 147).

**Matrix**

37. Defragged Hacking Pool = Intelligence + ⌊MPCP ÷ 3⌋ (MD 11).
38. Cybercombat ties go to the defender (MD 26).
39. Dumpshock: Defragged Serious, Power = System Rating, Tortoise/AR immune (MD 27); Orthodox level by
    Security Code (CR 227). Armour never applies.

**Karma (CR 244–245)**

40. Costs round down.
41. Attributes cost 3 × new rating above the racial limit; warning past the Attribute Maximum.
42. Warnings for more specialisations than the linked Attribute, or a specialisation over 2 × base.

### Changed — NPCs are characters
43. **Breaking: the NPC actor type is gone.** "Create Actor" no longer offers NPC: make NPCs as
    characters. The NPC type was a cut-down character that couldn't wear armour or have a Reaction
    bonus or extra Initiative dice. When the GM logs in, any NPC actors in the world are turned into
    characters, keeping their ID, items, flags and token settings, so tokens and combats still find
    them. Summoned spirits are now characters too (so armour and every character field work for them).
44. **Telling PCs from NPCs:** Session Rewards lists every character but ticks only those a player
    owns (spirits are left out), and the target picker labels characters no player owns "[NPC]".

### Compendiums — Mr. Johnson's Contacts, rebuilt from the book
45. **All 62 contacts rebuilt from *Mr. Johnson's Little Black Book*** (pp.38–67) by a generator,
    `tools/build-johnson-contacts.mjs`, which writes `scripts/macros/populate-mr-johnsons-contacts.js`.
    Each contact's Notes give the book page.
46. **Attributes fixed:** the old build read the stat columns in the wrong order, so Intelligence,
    Willpower and Charisma were scrambled on every contact. Metatypes now match the book (e.g. the
    Metroplex Guardsman is a dwarf).
47. **Gear added:** every contact now carries the weapons, armour, cyberware, bioware, spells, adept
    powers and gear from their entry, taken from the system compendiums. Armour and a melee weapon
    are equipped, firearms are loaded with regular ammo, and there's a spare stock of two magazines.
    Where the book names something the compendiums don't have, the closest item stands in and the
    Notes say so (e.g. "Predator 2" → Ares Predator II). Anything with no close match is plain gear.
48. **Vehicles added:** 15 vehicles in a "Contact Vehicles" folder inside the compendium, each linked
    from its owner's Notes. Book vehicles that the vehicle compendium lacks use a stand-in (e.g. a
    Buick Park Avenue → Toyota Elite).
49. **Cyberware is pre-applied:** attributes are entered at their boosted values and Reaction and
    Initiative dice match the book's INIT line, with the unboosted values in the Notes. Essence
    matches the book's printed figure.
50. **Skills:** each skill sits in its proper Active or Knowledge category, with specialisations as
    proper specialisations. Book oddities (e.g. a specialisation no higher than its skill) are kept
    and noted.
51. **More implants matched:** a later pass recognises more implant names (display links, cyberears,
    commlinks and so on), so five contacts now carry the real compendium item instead of a plain one.
    Every contact's Essence is unchanged.

### Compendiums — Core Rules Characters (new)
52. **New "Core Rules Characters" compendium** built from *Shadowrun, Third Edition* by
    `tools/build-core-characters.mjs` (writes `scripts/macros/populate-core-characters.js`):
    - **16 archetypes** (CR 65–80): attributes, skills and specialisations, languages with their
      Read/Write ratings, cyberware with the book's Essence, spells, adept powers and starting
      nuyen. The book lists no gear for them, so they come with their nuyen to spend. Cyber-weapons
      (spurs, the ganger's hand blade) are real melee items that roll Cyber Implant Combat.
    - **6 sample contacts** (CR 257–259): Bartender, Fixer, Mechanic, Mr. Johnson, Talismonger and
      Technician, with Karma Pool and Professional Rating in their Notes.
    - **3 dragons** (CR 268): Eastern Dragon, Feathered Serpent and Western Dragon, with Hardened
      Armor worn, their bite and claws as a melee weapon, 2D6 Initiative, the dragon powers and the
      great-dragon modifiers in their Notes.
53. **Dragons attack with Reaction (CR 265):** like spirits, a character flagged as a critter rolls
    its Reaction for physical attacks, and its Essence isn't reduced by cyberware.
54. **Compendium sidebar:** a new "Characters" folder holds Core Rules Characters and Mr. Johnson's
    Contacts.

### Compendiums — Matrix Contacts (new, both Matrix rulesets)
55. **Matrix Contacts compendium (MTX 126–128):** the Matrix sourcebook's eight contacts (Decker,
    Deckmeister, Info Broker, Otaku, Researcher, Security Sysop, Software Pirate, Telecommuting Wage
    Slave) as characters in a new compendium in the Characters folder, so both Matrix rulesets can use
    them. Skills, cyberware, bioware and weapons come from the system's compendiums; Essence and
    Combat Pools match the book (cybereyes carry 0.5 Essence of options free, CR 61). Matrix
    Initiative, Hacking and Task Pools, decks and Karma Pool / Professional Rating are in the Notes.

### Matrix, both rulesets
56. **Matrix data searches (MTX 129–131):** a 🔎 Data search button on the Matrix tab, in both the
    Orthodox and the Matrix Defragged rulesets. Computer (Search Operations) vs the Search Test Table
    (Simple 4, Standard 5, Detailed 8) with all its modifiers, including the Sample Databases' search
    modifiers; no Hacking Pool. Base time 1D6 hours / 2D6 hours / 1D6 ÷ 2 days (×2 on a cyberterminal
    with Response Increase 1 or less, ×3 in tortoise mode). The card lists every way to split the
    successes between information and time; the GM gets a whispered Wrong Party Test note.

### Orthodox Matrix — core rulebook (CR 203–230)
57. **Hacking Pool works:** the System Test and the decker's attack read the Orthodox Hacking Pool,
    ⌊(INT + MPCP) ÷ 3⌋ (CR 207). Before, they read the Matrix Defragged pool, which is always 0 in
    an Orthodox game. The Matrix tab shows it as available / total with a ↺ refresh button, and the
    combat-tracker hover shows it for deckers logged on to a host.
58. **The decker's Cybercombat button finds IC:** IC listed on the host sheet's Active IC, or deployed
    from it, are targets. Deploy now marks the IC as running on that host, and works with no combat
    encounter (it just isn't added to the tracker). Removing an IC from the host stops it being a target.
59. **Alerts follow the book (CR 211–212):** a host has no alert (the normal status), passive or
    active. Both passive and active raise every Subsystem Rating by 2; before, active dropped the +2.
    "Shutdown" is gone (old hosts set to it read as active). **Breaking:** the alert belongs to the
    host: the decker's Matrix tab shows the host's status, and the GM can set it from either sheet.
60. **Decker attacks use the utility (CR 221, 224, 226):** pick an offensive utility from the decker's
    programs. Its rating is the dice and the Power, and its level (Attack-L/M/S/D) is the Damage
    Level. Before, Power was the MPCP and the level came from the IC Damage Table. IC count as
    Legitimate icons, so the TN comes from that column of the Cybercombat Target Numbers Table.
61. **Damage staging follows the book (CR 226):** a tie or a 1-success difference does the base
    damage; every 2 net successes for the defender stage it down; below Light is no damage; an attack
    with no successes misses. Before, the defender soaked everything on a tie, and net successes
    were halved twice (4 net staged up 1 instead of 2).
62. **IC attacks are resisted, not opposed (CR 212, 226):** the IC rolls the host's Security Value
    against the Cybercombat Target Numbers Table (Intruding unless the decker has a valid passcode);
    the decker resists with persona Bod (plus Hacking Pool) against Power − Armor utility. Before,
    the decker rolled a Cybercombat skill at the IC's TN.
63. **Damage to IC:** the decker's result card has an **Assign** button that fills the IC's 10-box
    Condition Monitor, now shown on the Orthodox IC sheet; 10 boxes posts "crashes" (CR 226). The IC
    sheet's resistance text now says TN = the attack's Power.
64. **Tooltips:** the IC attack and assign buttons show CR 222/226 instead of Matrix Defragged pages;
    the Defragged cybercombat button keeps MD 26. IC initiative now shows CR 223, Log Off CR 217.
65. **Condition Monitor penalties (CR 125, 226):** icons use the standard monitor, so 1 / 3 / 6 boxes
    give +1 / +2 / +3 TN (was 3 / 6 / 8). Persona damage now raises the decker's System Test and
    attack TNs, and an IC's damage raises its attack TN.
66. **Memory (CR 207):** active memory counts only loaded programs; the house icon puts a program in
    storage only. Storage memory (every program) is now tracked against the deck's Storage Memory.
    Only loaded utilities are offered for attacks or count as Armor.
67. **Detection Factor:** a loaded Sleaze program counts (the higher of it and the Sleaze box). The
    Sleaze tooltip no longer calls it a Deception program.
68. **Matrix Initiative display** uses base Reaction, as the roll already did (CR 223). Response
    Increase over 3 is flagged (CR 207).
69. **IC types (CR 227–230, MTX 103–108):** grouped by grade, with the four crippler and four ripper
    kinds, tar pit and lethal/non-lethal black IC, plus the Matrix sourcebook's data bomb, pavlov,
    scout, trace, cerebropathic and psychotropic IC. Old "Marker", "Crippler" and "Ripper" IC map to a
    book type. The IC attack card names the type and warns when it isn't a killer-style attack.
70. **Simsense overload (CR 226–227):** after white or gray IC damages a decker's icon (not Deadly),
    a card asks for a Willpower Test (TN 2 / 3 / 5 for Light / Moderate / Serious); a failure offers a
    Light Stun box.
71. **Security codes (CR 203):** the host sheet offers Blue, Green, Orange and Red only; a host set
    to the old "Black" shows a warning. Host sheet page labels corrected (CR 210–212).
72. **Orthodox program compendium (CR 220–222, MTX 70–75):** every description rewritten from the
    books, each ending with its page. Adds the missing core **Commlink** utility. Fixes Erosion:
    Restrict (attacks Evasion) and Reveal (attacks Masking), which were swapped, and corrects
    Lock-On, Shield, Swerve, Guardian, Validate, Steamroller, Hog and others that described rules the
    books don't have. Armor, Medic, Shield and Evaluate are marked degradable. Entries now have fixed
    IDs (`sr3eodmprog00000`…).
73. **Black IC (CR 206, 230; MTX 107–108):** a black IC hit now rolls the decker's own Resistance
    Test as well as the icon's: Body against Physical damage for lethal black IC, Willpower against
    Stun for non-lethal (cerebropathic and psychotropic count as non-lethal). Hardening lowers the
    Power of both tests; no Hacking Pool on the decker's. The result card has an Assign button for the
    decker's wound and a reminder that jacking out now needs a Willpower (rating) Test. When the icon
    dies, black IC holds the connection (no dumpshock) and is +2 rating against the decker. When it
    kills the decker (lethal) or knocks him out (non-lethal), it takes a last shot at the MPCP as
    blaster IC at double its rating (CR 229); an MPCP brought to 0 loses the run's downloads. The MTX
    variants' extra effects are left to the GM.
74. **Orthodox cyberdecks:** removed the six "Maxed-out deck" entries, which had no book source.
    The 12 remaining decks have fixed IDs (`sr3eodmdeck00000`…), and the Response Increase limit in
    their notes is capped at 3.
75. **Suppressing IC (CR 212):** when the decker crashes an IC, the card offers Suppress (Detection
    Factor −1 while on the host) or Let it crash (security tally + its rating). Suppressed IC are
    listed on the Matrix tab with a Release button, and the list clears on logging off.
76. **Cripplers and rippers (CR 227, 229):** their attacks are now resolved: the decker resists with
    the attacked persona rating against TN = IC rating (no Armor or Hardening), and every 2 net IC
    successes lower that rating by 1. Cripplers stop at 1; a ripper that reaches 0 attacks the MPCP.
77. **Combat maneuvers (CR 224–225):** a 🌀 Maneuver action on the Orthodox Matrix tab: evade
    detection, parry attack or position attack, by the decker or against him, with Cloak, Lock-On and
    Hacking Pool. The card states the effect; apply parry and position bonuses in the next attack's
    dialog.
78. **Medic utility (CR 222):** a 🩹 Medic action rolls the loaded Medic's rating against TN 4, 5 or 6
    by damage level, clears a box per success and lowers the program's rating by 1.
79. **Security sheaf (CR 210–212, 228):** the Orthodox host sheet can roll 8 trigger steps from the
    Trigger Step Table (🎲 Generate) and the host's reset time (⟲ Reset). Whenever a decker's tally
    rises, every trigger step it reaches is whispered to the GM with its events. Probe IC on the host
    now rolls its rating against the Detection Factor on every System Test, adding to the tally.
80. **Two new Orthodox compendiums.** *IC — Orthodox SR3* has one IC for every type (the core
    rulebook's white, gray and black IC and the Shadowrun Matrix additions, including the IC
    construct), each with its grade, proactive or reactive, page and a short description, at a
    placeholder rating of 6. *Grids — Orthodox SR3* has 99 grids as hosts with their System Ratings:
    the core rulebook's North American RTGs (CR 203) and the Shadowrun Matrix's world RTGs
    (MTX 160–161), in folders by region. Where the books disagree (Pueblo, Tsimshian, Virgin
    Islands) each copy keeps its own book's values and says what the other gives. The Orthodox IC
    sheet also gets a Notes box.
81. **Slow utility (CR 222).** Picking Slow in the decker's Cybercombat dialog posts an Opposed
    Test instead of an attack: the decker's usual Attack Test (the Slow rating plus any Hacking Pool,
    against the Cybercombat Target Numbers Table TN) against the IC's Security Value, rolled against the
    Slow rating the way IC resist any utility. Every 2 net successes cost the IC 1 action that turn; with
    none left it hangs. The result card offers to suppress it (1 Detection Factor). Reactive IC warn that
    they're immune; trace IC note they're only vulnerable while hunting (MTX 75).
82. **Host builder (CR 205).** A 🏗 Build button on the Orthodox host sheet: pick the security code
    and Intrusion Difficulty (Easy, Average, Hard) and it rolls the Security Value and each subsystem on
    the Host Rating Table, optionally with a security sheaf and paydata. Everything stays editable.

### Orthodox Matrix — Matrix sourcebook (MTX)
83. **Matrix interface (MTX 18–21, 26):** the Orthodox Matrix tab has an interface row: hot or cold
    ASIST, pure DNI and an ICCM filter. Cold ASIST gives no Hacking Pool and no Response Increase,
    and lethal black IC does Stun to that decker instead. Pure DNI uses Intelligence for Matrix
    Reaction and, with hot ASIST, adds +2 and +1D6. ICCM gives a second biofeedback test (Body or
    Willpower), the better counting, and −2 TN to jack out. Putting more Hacking Pool dice on a test
    than its base dice now warns.
84. **Random security sheaves (MTX 113–116):** 🎲 Generate on the Orthodox host sheet now fills
    in each trigger step's event as well as its tally: the Alert Table roll (1D6 plus the steps
    passed at the current alert level), the IC tables, the IC Rating Table by Security Value and
    the Reactive and Proactive IC Options Tables, with traps, party clusters and constructs. A new
    😈 Surprise button rolls the Nasty Surprises Table and whispers the result to the GM.
85. **IC options (MTX 85–86):** the Orthodox IC sheet has an IC Options section. Shield and shift
    add +2 each to the decker's TN to hit the IC, and a party cluster adds its size; party IC attack
    at +1 TN per other program in the cluster. Armor lowers the Power of attacks on the IC by 2.
    Expert offense and expert defense move dice between the IC's attack and its resistance. A
    cascading IC gets +1 Security Value after a miss, or +1 rating after a hit that does nothing,
    up to the Cascading IC Table's limit. Crashing an IC with a trap names the IC it sets off.
86. **IC effects (CR 228–229, MTX 103–106):** scout IC's attack does no damage; each success
    adds a die to the next proactive IC attack on that decker, up to the scout's rating. Trace IC is
    resisted with Evasion against its rating, gets +1 TN per Redirect Datatrail, and on a lock-on
    gives the location cycle in Combat Turns; once it finishes, the decker is traced (+1 tally per
    tally increase, −1 TN for proactive IC). Blaster IC that crashes a deck attacks the MPCP; sparky
    IC that crashes a deck makes a Sparky Test against the MPCP (−1 MPCP per 2 successes) and does
    (rating)M Stun damage to the decker (sparky is non-lethal). A ✴ button on the IC sheet runs tar baby and tar pit against a loaded utility, scramble
    against the decker's Computer skill, and detonates data bombs and Pavlov.
87. **Ultraviolet hosts and paydata (MTX 48–50):** a UV button on the Orthodox host sheet marks a
    host Ultraviolet and lists its rules. Logging on with a cold ASIST or in tortoise mode warns that
    the connection fails. A decker on a UV host sees his UV attributes (Body and Strength = Bod,
    Quickness = Evasion) and a ⏏ Jack out button: Willpower (Security Value + 4), −2 with ICCM, then
    a (Security Value + 4)D Stun dumpshock, or (Security Value + 2)S with ICCM. A 💾 Paydata button
    rolls the host's Paydata Points, each file's size and its defense, and whispers them to the GM.
88. **Frames and agents (MTX 88–91):** in an Orthodox world the Agent actor opens a new Frame /
    Agent sheet. Pick a dumb frame, smart frame or agent and design its core: rating, persona
    attributes, Pilot, extra Initiative dice and Utility Payload. The sheet works out the Persona and
    Frame Points, Reaction, Initiative, Hacking Pool (agents only) and the core's size, and warns when
    the design breaks a limit, including the programmer's Computer (Programming) caps. It lists the
    utilities it carries and the Programming Test to load them. Running on a host, it can ⚔ attack IC
    with its own utilities, roll a 🧠 Comprehension Test (Pilot + the controller's help + Hacking
    Pool) and roll Initiative; it has its own security tally and 10-box Condition Monitor. IC can
    attack it: it resists with its Bod and Armor utility, cripplers lower its attributes, and when its
    monitor fills it crashes, with no dumpshock. A trace on it notes that it follows its user's
    datatrail.
89. **IC constructs (MTX 91–92):** the Orthodox IC sheet has a new type, IC Construct. Load it with IC
    programs and tick the one it's using: the sheet shows the IC Payload (core × 2), its Hacking Pool
    (Blue 0, Green 1, Orange 2, Red 3) and size, and warns when the core is over the host's Security
    Value or the programs over the payload. It attacks and resists with the Security Value like any
    IC; the program in use sets the effect and its rating, and its Hacking Pool can be added to the
    attack. Using a probe program, it makes Probe Tests on System Tests. The IC options on the sheet
    apply to the whole construct.
90. **Worms (MTX 92–94):** the Orthodox Matrix tab has a 🪱 Worm infection test: the worm's rating
    against the MPCP, needing more successes than the deck's Hardening. Worms that get in are listed
    with what they do and the roll they call for: a crashworm against each utility run (Glitch Table
    on a success), a dataworm's 1D6 on each grid logon (a 1 sends a report, which the decker may
    spot with Sensor against 4 + rating), a spawnworm's drain on the highest-rated running utility
    at the end of each Combat Turn until it crashes, a tapeworm against each finished download, and a
    ringworm's change to the icon. Deathworms add half their rating to every persona test, attacks
    and resistance included. 🧹 Disinfect rolls Computer against MPCP + worm rating − Disinfect.
91. **Otaku (MTX 133–146):** the Orthodox Matrix tab has an Otaku box. Ticked, it sets the path
    (cyberadept or technoshaman), submersion grade, age and echoes, and shows the living persona
    worked out from the Living Persona Table and the echoes (each echo stops at its limit); ↻ Set
    copies it into the persona fields. Otaku count as a hot ASIST with Matrix Reaction = Intelligence
    and 4D6 Initiative (5D6 with Overclock), get Detection Factor +1 (+1 more with Ghosting), and the
    Neurofilter echo works as an ICCM filter. A new skill category, Otaku channels (Access, Control,
    Index, Files, Slave, linked to Willpower), fills the System Test's utility modifier with the
    subsystem's channel (+1 for technoshamans). Programs can be marked as complex forms: no memory,
    and a cyberadept's count 1 higher. Worms have no effect on otaku, gray IC damage also fills the
    Stun track, and ripper damage to the living persona notes how it heals and what a crash costs.
    The next submersion's Karma cost is shown, and a 🌗 Fading Test button appears from age 21.
92. **Sprites and daemons (MTX 141–142, 145):** two new frame kinds on the frame sheet. Their persona
    points also buy the five channels (none above the controlling otaku's), they carry complex forms,
    and they cost the otaku Good Karma equal to their core rating. Daemons get a Hacking Pool equal to
    their core rating and need the Daemon Summoning echo.
93. **Host shutdown (MTX 112).** A ⏻ Shutdown button rolls the shutdown sequence, ⌈Security Value ÷ 2⌉D6
    Combat Turns with the final warning at 1D6 + 2 turns left, and whispers it to the GM with the Sensor
    Tests and what happens at shutdown.
94. **Programming (MTX 76–81).** Two new buttons on the Orthodox Matrix tab. **📝 Program plan** rolls a
    Program Design Knowledge skill against TN 4 plus the Program Planning Table and remembers the
    successes. **⌨ Programming** writes or upgrades a program: TN = its unmodified rating with the
    Programming Modifiers Table (plan, no plan, double memory, mainframe by security code), complementary
    dice from a suite or a mainframe's Security Value (capped at the skill), Task Pool allowed. Successes
    divide the base time (design size in days); upgrades take the difference, at least 25%; teams roll
    their average skill; a failure is found out after base ÷ 2D6 days. The result can go to the GM only.

### Fixed
95. **Martial arts knowledge could be used in combat.** Every skill lookup that rolls a skill (combat,
    magic, Matrix, vehicles, defaulting) now checks the skill's **category** for Active vs Knowledge.
    Previously any skill named `MA:…`, including knowledge skills, counted for unarmed combat, and a
    knowledge skill matching an Active skill's name (e.g. "Computer Theory") could be picked up.
96. The **Use Karma Pool** checkbox in roll dialogs did nothing: no Karma was spent and the roll was
    unchanged. Replaced by #8.
97. **Opposed tests ignored the Rule of Six.** Melee, astral combat, cybercombat and contested rolls
    compared the dice before any 6s exploded, so at TN 7+ a 6 counted as a failure. Each side now
    rolls its own explosions with the 💥 button, and the result card posts once both sides are done.
98. **Other rolls exploded 6s automatically**: MIJI, Infiltration, Detect Infiltration, IVIS, ECCM
    repair, Reduce Footprint, fooling a ward, Orthodox System Tests and cybercombat, the IC's
    defence against a Matrix Defragged program (which didn't explode at all), a spirit resisting
    banishing, and the Chase Scene's Open Test. They now open a dice window with a 💥 Roll explosions
    button for whoever pressed the roll button.
99. Several chat buttons had no style and showed dark text on a dark background: Dodge / Resist,
    Knockdown Test, Clear surprise, Clear blast marker, MIJI, ward, Orthodox Matrix and IC buttons.
100. Explosion waves lost card context on later waves.
101. Spirits summoned mid-combat had their initiative flags in the wrong scope.
102. Summoned spirits had a wrong token image path.
103. Driving Test modifiers didn't update the pool and TN live.
104. The soak card's armour-type dropdown didn't recompute the TN.
105. The dumpshock card's typed Power was ignored in favour of the host dropdown.
106. The ramming passenger resist button stayed disabled if its dialog was cancelled.
107. **Magic loss from Essence (CR 160):** Magic now drops 1 point per full point of Essence lost, or
    fraction thereof, instead of being capped at the Essence rating. An initiate with Magic 8 at
    Essence 5.8 now has Magic 7 (was 5). The sheet's warning shows how much Magic Essence loss costs.
    **Breaking:** if you lowered a character's base Magic by hand to allow for Essence loss, put it
    back to the unreduced value.
108. **Compendium IDs:** 17 compendiums (armour, firearms, cyberware, vehicles, hosts, IC and more)
    had document IDs like `sr3e-armor-0000`, which Foundry rejects (an ID must be 16 letters and
    digits), plus a stray duplicate of the last entry saved under the ID `null`. Foundry re-migrated
    about 4,000 records on every launch and rewrote the `packs/` folder each time. Every record now
    has a valid, readable ID (`sr3earmor0000000`) and is saved in the current format, so a launch
    changes nothing. Items already imported into a world keep working.
109. **Startup macros:** the system no longer creates the two "Populate SR3E Sample Characters"
    macros, whose files were removed (the 404 page became the macro's script, with a misleading
    "macro added" message). Broken copies from earlier versions are deleted on the next GM login.
110. **Repository:** `node_modules/` was listed in `.gitignore` but 352 of its files were tracked; it
    is no longer in git.
111. **Defaulting to Reaction with a VCR (CR 301):** the Default dialog never offered "Reaction via
    VCR (+2)" for a Vehicle Skill, because it looked for a VCR rating the system never works out. It
    now reads the rigger's active VCR (or any cyberware named Vehicle Control Rig).
112. **Rules Reference window:** Foundry serves `.html` files from a system folder as plain text, so
    the window showed the reference page's source code instead of the page. The window now loads
    the page itself, so it displays and its search works.
113. **Spirit Essence (CR 264–267):** a summoned spirit's Essence was recalculated as 6 minus
    cyberware, so every innate spell cast at Force 6 whatever the spirit's Force, and spirits below
    Force 6 lost Magic for "missing" Essence. A spirit's Essence and Magic now stay at its Force.
114. **Bows, crossbows and thrown weapons (CR 86):** none of their categories were linked to a
    skill, so they all looked for a "Firearms" skill and asked even a character with the right skill
    to default. Bows, crossbows and slings now use Projectile Weapons; throwing knives, shuriken,
    grenades and anything else thrown use Throwing Weapons. Both default to Strength.
115. **Compendium actors arrived "live" (Foundry v14):** v14 no longer tells the create hook that a
    document is being written into a compendium, so the hook stamped `isTemplate: false` on every
    actor built into a pack. Imported contacts then showed up in target and selection lists straight
    away instead of waiting for "Mark as Live". The hook now also checks the document's own pack.
116. **VCRs named "Vehicle Ctrl Rig [N]" (CR 301):** the compendium's VCR cyberware wasn't
    recognised by name, and a VCR with no rating field counted as rating 0. VCR initiative, the
    Driving Test, vehicle gunnery and defaulting to Reaction now find it by either name and read the
    rating from the field or the "[N]" in the name.

### Documentation
117. `CLAUDE.md` updated for every change, with a note not to revert the book-checked rules.
118. `TESTING.md` replaced with a new test plan (29 sections).
119. Rules summary: Driving Test VCR row corrected.
120. Book text extracted to `rules pdfs/text/` (read with `pg.py`).

### Development
121. **Automated rules tests (`npm test`):** 91 Node tests in `tests/rules/` check the rules maths
    against the books without starting Foundry: Rule of Six, damage staging, drain, spell TNs,
    conjuring drain, spirit attributes and powers, derived pools, wound modifiers, armour
    encumbrance, Karma and skill costs, range bands, recoil, initiative ties, melee skill choice,
    defaulting options, knockdown, Matrix and rigging helpers, Orthodox Matrix tables and data searches. Each test names its book page.
122. **Automated browser tests (`npm run test:e2e`):** runs the installed Foundry in the background
    with a throwaway copy of the system and a fresh test world, and clicks through 194 of the `TESTING.md` checks with
    rigged dice: ranged attack → Defend → soak → assign, ammunition types, defaulting, Knockdown,
    Full Defense, melee, Karma Pool, spellcasting, drain, elemental manipulations, summoning and
    innate spells, the Driving Test, vehicle gunnery, ramming, MIJI and the other EW tests,
    cybercombat, dumpshock and Convergence, the Orthodox Matrix (in a world switched to Orthodox), every GM tool, the Surprise Test and its warnings, the
    Chase Open Test, Karma advancement, martial arts, page-reference tooltips, the Rules Reference
    window, every compendium, and a second browser logged in as a player. `npm run test:e2e:canvas`
    adds grenades and the Token HUD on a real canvas. Fails on any console error. `TESTING.md`
    marks the covered tests 🌐.
