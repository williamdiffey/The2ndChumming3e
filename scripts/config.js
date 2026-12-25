/**
 * SR3E system configuration constants.
 *
 * SR3ESkills is sourced from ActiveSkills.json (rawdata/).
 * Structure: { "Category Name": [ { name, linkedAttribute, specializations[] } ] }
 *
 * Attribute codes from the source data:
 *   STR → strength, QCK → quickness, INT → intelligence,
 *   WIL → willpower, CHA → charisma, BOD → body, REA → reaction
 *
 * Specializations ending in "->" are open-ended (free-text entry in the sheet).
 * Knowledge skills (KNO attribute) use linkedAttribute: "intelligence" by convention.
 */

export const SR3ESkills = {

  "Combat skills": [
    { name: "Unarmed Combat",       linkedAttribute: "strength",      specializations: ["Subduing Combat", "Martial Arts Technique", "Fists", "Head", "Kicks"] },
    { name: "Cyber Implant Combat", linkedAttribute: "strength",      specializations: ["implant->"] },
    { name: "Clubs",                linkedAttribute: "strength",      specializations: ["weapon->"] },
    { name: "Whips",                linkedAttribute: "quickness",     specializations: ["weapon->"] },
    { name: "Edged Weapons",        linkedAttribute: "strength",      specializations: ["weapon->"] },
    { name: "Pole Arms",            linkedAttribute: "strength",      specializations: ["weapon->"] },
    { name: "Throwing Weapons",     linkedAttribute: "strength",      specializations: ["Darts", "Grenades", "Shuriken", "Knives"] },
    { name: "Projectile Weapons",   linkedAttribute: "strength",      specializations: ["Bows", "Crossbows"] },
    { name: "Pistols",              linkedAttribute: "quickness",     specializations: ["weapon->"] },
    { name: "Rifles",               linkedAttribute: "quickness",     specializations: ["weapon->"] },
    { name: "Shotguns",             linkedAttribute: "quickness",     specializations: ["weapon->"] },
    { name: "Spray Weapons",        linkedAttribute: "strength",      specializations: ["weapon->"] },
    { name: "Submachine Guns",      linkedAttribute: "quickness",     specializations: ["weapon->"] },
    { name: "Assault Rifles",       linkedAttribute: "quickness",     specializations: ["weapon->"] },
    { name: "Heavy Weapons",        linkedAttribute: "strength",      specializations: ["weapon->"] },
    { name: "Laser Weapons",        linkedAttribute: "quickness",     specializations: ["weapon->"] },
    { name: "Launch Weapons",       linkedAttribute: "intelligence",  specializations: ["weapon->"] },
    { name: "Gunnery",              linkedAttribute: "intelligence",  specializations: ["weapon->"] },
    { name: "Underwater Combat",    linkedAttribute: "strength",      specializations: ["Unarmed Attack", "Armed Attack"] },
  ],

  // Martial arts styles are COMBAT Active skills linked to Strength, used with Combat Pool
  // (Cannon Companion p.88); maneuvers are taken as their specialisations (CC p.90). Players may
  // create their own styles (CC p.88), so the skill name is free text with these as suggestions.
  "Martial Arts": [
    { name: "MA:Aikido",        linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Disorient", "MN:Evasion", "MN:Focus Will", "MN:Ground Fighting", "MN:Herding", "MN:Sweep", "MN:Throw", "MN:Whirling"] },
    { name: "MA:Arnis De Mano", linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Focus Strength", "MN:Ground Fighting", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Sweep", "MN:Throw", "MN:Zoning"] },
    { name: "MA:Boxing",        linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Disorient", "MN:Evasion", "MN:Full Offense", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Vicious Blow", "MN:Zoning"] },
    { name: "MA:Brawling",      linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Disorient", "MN:Evasion", "MN:Full Offense", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Vicious Blow", "MN:Zoning"] },
    { name: "MA:Capoeira",      linkedAttribute: "strength", specializations: ["MN:Disorient", "MN:Evasion", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Sweep", "MN:Whirling"] },
    { name: "MA:Carromeleg",    linkedAttribute: "strength", specializations: ["MN:Disorient", "MN:Evasion", "MN:Ground Fighting", "MN:Focus Will", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Sweep", "MN:Whirling"] },
    { name: "MA:Escrima",       linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Focus Strength", "MN:Ground Fighting", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Sweep", "MN:Throw", "MN:Zoning"] },
    { name: "MA:Hapkido",       linkedAttribute: "strength", specializations: ["MN:Focus Strength", "MN:Full Offense", "MN:Herding", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Sweep", "MN:Throw", "MN:Whirling"] },
    { name: "MA:Hwarang-do",    linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Focus Strength", "MN:Full Offense", "MN:Ground Fighting", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Vicious Blow", "MN:Whirling"] },
    { name: "MA:Juijitsu",      linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Disorient", "MN:Evasion", "MN:Focus Will", "MN:Ground Fighting", "MN:Herding", "MN:Sweep", "MN:Whirling"] },
    { name: "MA:Jujitsu",       linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Focus Strength", "MN:Full Offense", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Kip Up", "MN:Sweep", "MN:Zoning"] },
    { name: "MA:Kali",          linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Focus Strength", "MN:Ground Fighting", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Sweep", "MN:Throw", "MN:Zoning"] },
    { name: "MA:Karate",        linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Focus Strength", "MN:Focus Will", "MN:Full Offense", "MN:Kick Attack", "MN:Vicious Blow", "MN:Sweep", "MN:Throw", "MN:Whirling"] },
    { name: "MA:Kenpo",         linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Focus Strength", "MN:Focus Will", "MN:Full Offense", "MN:Kick Attack", "MN:Vicious Blow", "MN:Sweep", "MN:Throw", "MN:Whirling"] },
    { name: "MA:Kick Boxing",   linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Focus Strength", "MN:Full Offense", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Kip Up", "MN:Sweep", "MN:Zoning"] },
    { name: "MA:Kickboxing",    linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Focus Strength", "MN:Full Offense", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Kip Up", "MN:Sweep", "MN:Zoning"] },
    { name: "MA:Kung Fu",       linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Focus Strength", "MN:Full Offense", "MN:Ground Fighting", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Vicious Blow", "MN:Whirling"] },
    { name: "MA:Muay Thai",     linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Focus Strength", "MN:Full Offense", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Kip Up", "MN:Sweep", "MN:Zoning"] },
    { name: "MA:Ninjutsu",      linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Close Combat", "MN:Disorient", "MN:Evasion", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Sweep", "MN:Zoning"] },
    { name: "MA:Pentjak-Silat", linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Close Combat", "MN:Evasion", "MN:Focus Will", "MN:Ground Fighting", "MN:Vicious Blow", "MN:Multi-Strike", "MN:Sweep", "MN:Whirling"] },
    { name: "MA:Pitfighting",   linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Disorient", "MN:Evasion", "MN:Full Offense", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Vicious Blow", "MN:Zoning"] },
    { name: "MA:Sambo",         linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Disorient", "MN:Evasion", "MN:Focus Will", "MN:Ground Fighting", "MN:Herding", "MN:Sweep", "MN:Whirling"] },
    { name: "MA:Savate",        linkedAttribute: "strength", specializations: ["MN:Close Combat", "MN:Focus Strength", "MN:Full Offense", "MN:Ground Fighting", "MN:Herding", "MN:Kick Attack", "MN:Kip Up", "MN:Sweep", "MN:Zoning"] },
    { name: "MA:Tae Kwon Do",   linkedAttribute: "strength", specializations: ["MN:Focus Strength", "MN:Full Offense", "MN:Herding", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Sweep", "MN:Throw", "MN:Whirling"] },
    { name: "MA:Tai Chi Ch'uan",linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Evasion", "MN:Focus Strength", "MN:Focus Will", "MN:Herding", "MN:Kip Up", "MN:Sweep", "MN:Throw", "MN:Whirling"] },
    { name: "MA:Tai Chi Wu",    linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Evasion", "MN:Focus Strength", "MN:Focus Will", "MN:Herding", "MN:Kip Up", "MN:Sweep", "MN:Throw", "MN:Whirling"] },
    { name: "MA:Tai Chi Chen",  linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Evasion", "MN:Focus Strength", "MN:Focus Will", "MN:Herding", "MN:Kip Up", "MN:Sweep", "MN:Throw", "MN:Whirling"] },
    { name: "MA:Wildcat",       linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Close Combat", "MN:Full Offense", "MN:Ground Fighting", "MN:Kick Attack", "MN:Multi-Strike", "MN:Sweep", "MN:Vicious Blow", "MN:Zoning"] },
    { name: "MA:Wushu",         linkedAttribute: "strength", specializations: ["MN:Blind Fighting", "MN:Focus Strength", "MN:Full Offense", "MN:Ground Fighting", "MN:Kick Attack", "MN:Kip Up", "MN:Multi-Strike", "MN:Vicious Blow", "MN:Whirling"] },
  ],

  "Magical skills": [
    { name: "Aura Reading", linkedAttribute: "intelligence", specializations: ["Auras", "Signatures", "Sorcery", "Conjuring"] },
    { name: "Sorcery",      linkedAttribute: "willpower",    specializations: ["Spellcasting", "Spell Defense", "Dispelling", "Astral Combat", "Ritual Sorcery", "Spell Category->"] },
    { name: "Centering",    linkedAttribute: "willpower",    specializations: [] },
    { name: "Conjuring",    linkedAttribute: "willpower",    specializations: ["Summoning", "Banishing", "Controlling"] },
    { name: "Divining",     linkedAttribute: "willpower",    specializations: [] },
    { name: "Enchanting",   linkedAttribute: "willpower",    specializations: ["Alchemy", "Artificing"] },
  ],

  "Physical skills": [
    { name: "Athletics",  linkedAttribute: "body",      specializations: ["Climbing", "Jumping", "Lifting", "Running", "Swimming", "Escape Artist", "specific sport->"] },
    { name: "Diving",     linkedAttribute: "body",      specializations: ["Deep-water Diving", "Mixed-gas Diving"] },
    { name: "Parachuting",linkedAttribute: "body",      specializations: ["Standard Jump", "HALO Jump", "Low-Altitude Jump"] },
    { name: "Stealth",    linkedAttribute: "quickness", specializations: ["Alertness", "Hiding", "Sneaking", "Theft"] },
  ],

  "Social skills": [
    { name: "Acting",        linkedAttribute: "charisma",      specializations: ["Improvisation", "Method Acting"] },
    { name: "Artisan",       linkedAttribute: "intelligence",  specializations: ["Cinematography", "Drawing", "Painting", "Photography", "Sculpture"] },
    { name: "Etiquette",     linkedAttribute: "charisma",      specializations: ["Corporate", "Magical", "Matrix", "Media", "Street", "Tribal", "Specialized Group->"] },
    { name: "Hypnotism",     linkedAttribute: "willpower",     specializations: ["Subject Control", "Memory Regression", "Personality Modification"] },
    { name: "Instruction",   linkedAttribute: "charisma",      specializations: ["specific subject->"] },
    { name: "Interrogation", linkedAttribute: "charisma",      specializations: ["Verbal", "Lie Detector", "Voice Stress Analysis", "Torture", "Drug Aided"] },
    { name: "Intimidation",  linkedAttribute: "charisma",      specializations: ["Physical", "Mental"] },
    { name: "Leadership",    linkedAttribute: "charisma",      specializations: ["Political", "Military", "Commercial", "Strategy", "Tactics", "Morale"] },
    { name: "Legerdemain",   linkedAttribute: "quickness",     specializations: ["Sleight of Hand", "Light Fingers", "Card Tricks"] },
    { name: "Negotiation",   linkedAttribute: "charisma",      specializations: ["Bargain", "Bribe", "Con", "Fast talk"] },
    { name: "Performance",   linkedAttribute: "charisma",      specializations: ["Acting", "Dancing", "Reporting", "Singing"] },
  ],

  "Survival skills": [
    { name: "Riding",              linkedAttribute: "reaction",  specializations: ["Animal->"] },
    { name: "Wilderness Survival", linkedAttribute: "willpower", specializations: ["Forest", "Mountain", "Desert", "Jungle", "Polar"] },
  ],

  "Technical skills": [
    { name: "Biotech",           linkedAttribute: "intelligence", specializations: ["Cybermancy", "Cybertechnology Implantation", "Extended Care", "First Aid", "Magical Health", "Organ Culture & Growth", "Surgery", "Transplant Surgery"] },
    { name: "Computer",          linkedAttribute: "intelligence", specializations: ["Hardware", "Decking", "Programming", "Cybernetics", "Search Operations"] },
    { name: "Demolitions",       linkedAttribute: "intelligence", specializations: ["Commercial Explosives", "Plastic Explosives", "Improvised Explosives"] },
    { name: "Disguise",          linkedAttribute: "intelligence", specializations: ["Cosmetic", "Theatrical", "Trideo"] },
    { name: "Electronics",       linkedAttribute: "intelligence", specializations: ["Control Systems", "Electronic Warfare", "Maglocks", "Linking between devices", "Diagnostics", "Cybertechnology", "Security Systems"] },
    { name: "Forgery",           linkedAttribute: "intelligence", specializations: ["File Editing", "Image Manipulation", "Audio Manipulation", "Physical Forgery"] },
    { name: "Lock Picking",      linkedAttribute: "quickness",   specializations: ["Cam", "Dimple-Cylinder", "Pin Tumbler", "Safecracking", "Wafer", "Water"] },
    { name: "Small Unit Tactics",linkedAttribute: "intelligence", specializations: ["BattleTac Systems", "Vehicle Tactics", "Matrix Tactics"] },
  ],

  "Vehicle skills": [
    { name: "Bike",                    linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Car",                     linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Fixed-Wing Aircraft",     linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Hovercraft",              linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "LTA Aircraft",            linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Mechanical Arm Operation",linkedAttribute: "reaction", specializations: ["specific->"] },
    { name: "Motorboat",               linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Rotor Aircraft",          linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Sailboat",                linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Semiballistic",           linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Ship",                    linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Submarine",               linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Suborbital",              linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Tracks",                  linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Vector Thrust Aircraft",  linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
    { name: "Walkers",                 linkedAttribute: "reaction", specializations: ["Remote Operations", "specific->"] },
  ],

  "Matrix skills": [
    { name: "Computer",     linkedAttribute: "intelligence", specializations: ["Cybernetics", "Decking", "Hardware", "Search Operations"] },
    { name: "Cybercombat",  linkedAttribute: "intelligence", specializations: ["Agent", "Persona", "Device"] },
    { name: "Hacking",      linkedAttribute: "intelligence", specializations: ["Data Store", "Slave Node", "CPU", "SPU", "SAN", "Device"] },
    { name: "Programming",  linkedAttribute: "intelligence", specializations: ["Bogart", "HoloLISP", "InterMod", "MATCom", "Oblong"] },
  ],

  // Otaku channels (Shadowrun Matrix p.136–139): Active skills linked to Willpower, never defaulted.
  "Otaku channels": [
    { name: "Access",  linkedAttribute: "willpower", specializations: [] },
    { name: "Control", linkedAttribute: "willpower", specializations: [] },
    { name: "Index",   linkedAttribute: "willpower", specializations: [] },
    { name: "Files",   linkedAttribute: "willpower", specializations: [] },
    { name: "Slave",   linkedAttribute: "willpower", specializations: [] },
  ],

  "Build/Repair skills": [
    { name: "Armor B/R",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Assault Rifles B/R",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Clubs Weapons B/R",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Computer B/R",             linkedAttribute: "intelligence", specializations: ["Cybernetics B/R"] },
    { name: "Cyber Implant Weapons B/R",linkedAttribute: "intelligence", specializations: [] },
    { name: "Diving B/R",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Edged Weapons B/R",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Electronics B/R",          linkedAttribute: "intelligence", specializations: ["Cybertechnology B/R", "Security Systems B/R"] },
    { name: "Gunnery B/R",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Heavy Weapons B/R",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Laser Weapons B/R",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Launch Weapons B/R",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Pistols B/R",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Pole Arms/Staffs B/R",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Projectile Weapons B/R",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Rifles B/R",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Shotguns B/R",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Spray Weapons B/R",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Submachine Guns B/R",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Throwing Weapons B/R",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Whips B/R",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Bike B/R",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Car B/R",                  linkedAttribute: "intelligence", specializations: [] },
    { name: "Fixed Wing Aircraft B/R",  linkedAttribute: "intelligence", specializations: [] },
    { name: "Hovercraft B/R",           linkedAttribute: "intelligence", specializations: [] },
    { name: "LTA Aircraft B/R",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Motorboat B/R",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Rotor Aircraft B/R",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Sailboat B/R",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Ship B/R",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Submarine B/R",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Vector Thrust Aircraft B/R",linkedAttribute: "intelligence", specializations: [] },
    { name: "Handyman",                 linkedAttribute: "reaction",     specializations: ["Carpentry", "Plumbing", "Mechanisms"] },
  ],

  "Street knowledge": [
    { name: "Arms Dealers",                  linkedAttribute: "intelligence", specializations: [] },
    { name: "BTL Production",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Criminal Organizations",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Current Affairs",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Fences",                        linkedAttribute: "intelligence", specializations: [] },
    { name: "Fringe Cults",                  linkedAttribute: "intelligence", specializations: [] },
    { name: "Gang Identification",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Gang Turf",                     linkedAttribute: "intelligence", specializations: [] },
    { name: "Local Neighborhood",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Lone Star Tactics",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Mafia Politics",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Mafia Controlled Establishments", linkedAttribute: "intelligence", specializations: [] },
    { name: "NAN Border Patrol Tactics",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Police Procedures",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Prison Operations",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Prostitution Rackets",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Safehouse Locations",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Scrounging",                    linkedAttribute: "intelligence", specializations: [] },
    { name: "Seattle Junkyards",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Seattle Ork Underground",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Security Companies",            linkedAttribute: "intelligence", specializations: ["company->"] },
    { name: "Security Procedures",           linkedAttribute: "intelligence", specializations: ["Government", "Military", "company->"] },
    { name: "Shadowrunner Haunts",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Smuggler Havens",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Smuggling Routes",              linkedAttribute: "intelligence", specializations: [] },
    { name: "SWAT Team Tactics",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Triad Society",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Underworld Politics",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Yakuza Politics",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Yakuza Territory",              linkedAttribute: "intelligence", specializations: [] },
  ],

  "Academic skills": [
    { name: "Accounting",            linkedAttribute: "intelligence", specializations: ["Embezzling", "Fraud Control", "Cost-Cutting"] },
    { name: "Anthropology",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Archeology",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Architecture",          linkedAttribute: "intelligence", specializations: ["Office", "Mall", "Residential", "Ork", "Human", "Dwarven", "Specified->"] },
    { name: "Art",                   linkedAttribute: "intelligence", specializations: [] },
    { name: "Biology",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Body Armor Fabrication",linkedAttribute: "intelligence", specializations: [] },
    { name: "Botany",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Chemistry",             linkedAttribute: "intelligence", specializations: ["Specialty->"] },
    { name: "Civil Engineering",     linkedAttribute: "intelligence", specializations: ["Tunneling", "Commercial Construction", "Home Construction", "Industrial Construction", "Excavation"] },
    { name: "Cybertechnology",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Economics",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Electronic Intelligence", linkedAttribute: "intelligence", specializations: ["Audio", "Image/Video", "Matrix Surveillance", "Tracking"] },
    { name: "Engineering",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Forensic Medicine",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Forensics",             linkedAttribute: "intelligence", specializations: ["Forensic Medicine", "Ballistics", "Scene of Crime", "Forensic Magic"] },
    { name: "Geology",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Gunsmithing",           linkedAttribute: "intelligence", specializations: [] },
    { name: "History",               linkedAttribute: "intelligence", specializations: ["American", "European", "Japanese", "Religious", "Roman", "Specified->"] },
    { name: "Journalism",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Judicial Procedures",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Law",                   linkedAttribute: "intelligence", specializations: ["Corporate Law", "Criminal Law", "Environmental Law", "Jurisdiction->", "Historical Period->"] },
    { name: "Linguistics",           linkedAttribute: "intelligence", specializations: ["Algonkian", "Armenian", "Athabascan", "Baltic", "Basque", "Celtic", "Creole", "Dravidian", "Egyptian", "Eskimo", "Esperanto", "Finnic", "Germanic", "Greek", "Hamitic", "Indic", "Indo-Iranian", "Iroquoian", "Italic", "Interlingua", "Japanese and Korean", "Khoisan", "Malayo-Polynesian", "Mayan", "Mon-Khmer", "Mongolian", "Muskogean", "Niger-Kordofanian", "Nilotic", "Oto-Manguan", "Papuan Family", "Romance", "Salish", "Semitic", "Sino-Tibetan", "Siouan", "Slavic", "South American Indian", "Sperethiel", "Tlinglit", "Tsimshian", "Tungus", "Turkic", "Ugrian", "Uto-Aztecan", "Zuni", "Specified->"] },
    { name: "Literature",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Mechanical Traps",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Medicine",              linkedAttribute: "intelligence", specializations: ["Traumatology", "Pathology", "Toxicology", "Specialty->"] },
    { name: "Metallurgy",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Military Theory",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Music",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Mythos & Folklore",     linkedAttribute: "intelligence", specializations: ["Period/region/culture->"] },
    { name: "Parabotany",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Parazoology",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Pharmacology",          linkedAttribute: "intelligence", specializations: ["Medicinal Drugs", "Illegal Narcotics", "Improvised Manufacture"] },
    { name: "Philosophy",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Physics",               linkedAttribute: "intelligence", specializations: ["Specialty->"] },
    { name: "Politics",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Political Science",     linkedAttribute: "intelligence", specializations: ["Specified->"] },
    { name: "Psychology",            linkedAttribute: "intelligence", specializations: ["Applied Psychology", "Clinical Psychology", "Group Psychology"] },
    { name: "Security Devices",      linkedAttribute: "intelligence", specializations: ["Detection Measures", "Weapons Emplacements"] },
    { name: "Security Design",       linkedAttribute: "intelligence", specializations: ["Closed Circuit Simsense", "Matrix", "Magical", "Physical", "Corporate", "Military", "Private Home"] },
    { name: "Security Systems",      linkedAttribute: "intelligence", specializations: ["Sensor Nets", "Two-stage Defenses", "Passive Systems", "Active Systems", "Weapons Systems", "Vehicle Security"] },
    { name: "Spell Design",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Stockbroking",          linkedAttribute: "intelligence", specializations: ["Stock Type->", "Market->"] },
    { name: "Structural Engineering",linkedAttribute: "intelligence", specializations: ["Specified->"] },
    { name: "Vehicle Security",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Zoology",               linkedAttribute: "intelligence", specializations: [] },
  ],

  "System familiarity": [
    { name: "Automated Factory Familiarity",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Cellular Network Familiarity",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Chat Room Familiarity",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Chokepoint Familiarity",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Communication Satellite Familiarity", linkedAttribute: "intelligence", specializations: [] },
    { name: "Data Archive Familiarity",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Game Host Familiarity",               linkedAttribute: "intelligence", specializations: [] },
    { name: "LTG Familiarity",                     linkedAttribute: "intelligence", specializations: [] },
    { name: "Matrix Bank Familiarity",             linkedAttribute: "intelligence", specializations: [] },
    { name: "RTG Familiarity",                     linkedAttribute: "intelligence", specializations: [] },
    { name: "Security Network Familiarity",        linkedAttribute: "intelligence", specializations: [] },
  ],

  "Program design": [
    { name: "Application Design",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Black IC Design",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Cyberterminal Code Design",  linkedAttribute: "intelligence", specializations: [] },
    { name: "Defensive Utility Design",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Frame Core Design",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Grey IC Design",             linkedAttribute: "intelligence", specializations: [] },
    { name: "IC Construct Design",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Offensive Utility Design",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Operational Utility Design", linkedAttribute: "intelligence", specializations: [] },
    { name: "Otaku: Info Sortilege",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Programming Suite Design",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Special Utility Design",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Trace IC Design",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Trace Utility Design",       linkedAttribute: "intelligence", specializations: [] },
    { name: "White IC Design",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Worm Design",                linkedAttribute: "intelligence", specializations: [] },
  ],

  "6th World knowledge": [
    { name: "Artificial Intelligence",    linkedAttribute: "intelligence", specializations: [] },
    { name: "Atlantis Research",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Chat Rooms",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Corporate Finance",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Corporate Hosts",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Corporate Politics",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Corporate Procedures",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Corporate Security",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Cybertechnology",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Cyberterminal Design",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Data Brokerage",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Databases",                  linkedAttribute: "intelligence", specializations: [] },
    { name: "Data Havens",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Deckmeisters",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Dowsing",                    linkedAttribute: "intelligence", specializations: ["Compass", "Pendulum", "L-rod", "Y-rod", "Bobber"] },
    { name: "Dragons",                    linkedAttribute: "intelligence", specializations: [] },
    { name: "Elven Society",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Entertainment Politics",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Humanis Policlub",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Iconography",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Insect Spirits",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Jackpoint Locations",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Legendary Deckers",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Magic",                      linkedAttribute: "intelligence", specializations: [] },
    { name: "Matrix Gangs",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Matrix Security Procedures", linkedAttribute: "intelligence", specializations: [] },
    { name: "Matrix Topography",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Megacorporate Operations",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Megacorporate Policies",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Megacorporate Politics",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Megacorporate Research",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Megacorporate Security",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Metahuman Politics",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Metahumanity",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Miltech Manufacturers",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Otaku",                      linkedAttribute: "intelligence", specializations: [] },
    { name: "Parabotany",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Paranormal Animals",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Satellite Networks",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Seattle LTG",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Tribal Politics",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Virtual Meeting Spots",      linkedAttribute: "intelligence", specializations: [] },
  ],

  "Survival knowledge": [
    { name: "Navigation", linkedAttribute: "intelligence", specializations: ["Land", "Sea", "Flight"] },
  ],

  "Background knowledge": [
    { name: "Assault Rifles",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Blowgun",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Bracer",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Clubs (background)",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Cyber Implant Combat", linkedAttribute: "intelligence", specializations: [] },
    { name: "Edged Weapons",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Eye Gun",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Gunnery",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Gun Cane",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Gyrojet Pistol",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Heavy Weapons",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Laser Weapons",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Launch Weapons",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Oral Gun",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Oral Strike",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Pistols",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Pole Arms & Staffs",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Projectile Weapons",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Rifles",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Shotguns",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Spray Weapons",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Submachine Guns",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Throwing Weapons",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Unarmed Combat",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Underwater Combat",    linkedAttribute: "intelligence", specializations: [] },
    { name: "Whips",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Aura Reading",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Centering",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Conjuring",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Divining",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Sorcery (background)", linkedAttribute: "intelligence", specializations: [] },
    { name: "Magic Background",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Talismongering",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Athletics",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Diving",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Parachuting",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Stealth",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Acting",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Artisan",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Etiquette",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Hypnotism",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Instruction",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Interrogation",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Intimidation",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Leadership",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Leadership-Tactics",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Legerdemain",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Negotiation",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Performance",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Riding",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Wilderness Survival",  linkedAttribute: "intelligence", specializations: [] },
    { name: "Biotech",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Computer",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Demolitions",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Disguise",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Electronics",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Forgery",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Handyman",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Lock Picking",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Small Unit Tactics",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Bike",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Car",                  linkedAttribute: "intelligence", specializations: [] },
    { name: "Fixed Wing",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Hovercraft",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Lighter Than Air",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Motorboat",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Rotor Aircraft",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Sailboat",             linkedAttribute: "intelligence", specializations: [] },
    { name: "Ship",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Submarines",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Vectored Thrust Aircraft", linkedAttribute: "intelligence", specializations: [] },
  ],

  // Knowledge of martial arts (history, styles, lineages). A KNOWLEDGE skill: it can never be
  // rolled as a combat skill. Same style names as the combat list (filled in below), or custom.
  "Martial Arts Knowledge": [],

  "Interests": [
    { name: "20th Century Comic Books",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Astrology",                     linkedAttribute: "intelligence", specializations: ["Chinese", "Mayan", "Native American", "Vedic", "Western"] },
    { name: "Bushido Philosophy",            linkedAttribute: "intelligence", specializations: [] },
    { name: "Champagne",                     linkedAttribute: "intelligence", specializations: [] },
    { name: "Classical Music",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Combat Biking",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Conspiracy Theories",           linkedAttribute: "intelligence", specializations: ["Corporate", "Government", "Policlub", "Magical", "Region->", "Group->"] },
    { name: "Cooking",                       linkedAttribute: "intelligence", specializations: [] },
    { name: "Cuisine",                       linkedAttribute: "intelligence", specializations: [] },
    { name: "Desert Wars",                   linkedAttribute: "intelligence", specializations: [] },
    { name: "Elven Wines",                   linkedAttribute: "intelligence", specializations: [] },
    { name: "Fashion",                       linkedAttribute: "intelligence", specializations: [] },
    { name: "Flatvid Movies",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Folklore and Mythology",        linkedAttribute: "intelligence", specializations: ["Historical Period->", "Region->"] },
    { name: "Gambling Card Games",           linkedAttribute: "intelligence", specializations: [] },
    { name: "Investing",                     linkedAttribute: "intelligence", specializations: [] },
    { name: "Japanese Culture",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Japanese Society",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Legendary Martial Artists",     linkedAttribute: "intelligence", specializations: [] },
    { name: "Meditation",                    linkedAttribute: "intelligence", specializations: [] },
    { name: "Occult Knowledge",              linkedAttribute: "intelligence", specializations: [] },
    { name: "Opera",                         linkedAttribute: "intelligence", specializations: [] },
    { name: "Pirate Trid Broadcasters",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Poetry",                        linkedAttribute: "intelligence", specializations: [] },
    { name: "Popular Culture",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Pornography",                   linkedAttribute: "intelligence", specializations: [] },
    { name: "Roleplaying Games of 20th Cen.",linkedAttribute: "intelligence", specializations: [] },
    { name: "Sci-Fi Simchips",               linkedAttribute: "intelligence", specializations: [] },
    { name: "Seattle High Society",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Sim Starlets",                  linkedAttribute: "intelligence", specializations: [] },
    { name: "Tir Tairngire Politics",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Tourist Trivia",                linkedAttribute: "intelligence", specializations: [] },
    { name: "Troll Thrash Metal Bands",      linkedAttribute: "intelligence", specializations: [] },
    { name: "Urban Brawl",                   linkedAttribute: "intelligence", specializations: [] },
    { name: "Weightlifting",                 linkedAttribute: "intelligence", specializations: [] },
    { name: "Woodworking",                   linkedAttribute: "intelligence", specializations: [] },
  ],

  "Area knowledge": [
    { name: "Auburn",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Bellevue",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Council Island",  linkedAttribute: "intelligence", specializations: [] },
    { name: "Downtown Seattle",linkedAttribute: "intelligence", specializations: [] },
    { name: "Everett",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Ft. Lewis",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Greater Seattle", linkedAttribute: "intelligence", specializations: [] },
    { name: "Puyallup",        linkedAttribute: "intelligence", specializations: [] },
    { name: "Redmond",         linkedAttribute: "intelligence", specializations: [] },
    { name: "Renton",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Salish-Shidhe",   linkedAttribute: "intelligence", specializations: [] },
    { name: "Seattle Matrix",  linkedAttribute: "intelligence", specializations: [] },
    { name: "Seattle Sewers",  linkedAttribute: "intelligence", specializations: [] },
    { name: "Snohomish",       linkedAttribute: "intelligence", specializations: [] },
    { name: "Tacoma",          linkedAttribute: "intelligence", specializations: [] },
    { name: "Tir Tairngire",   linkedAttribute: "intelligence", specializations: [] },
  ],

  "Language": [
    { name: "English",    linkedAttribute: "lan", specializations: ["Cityspeak", "Deckerese", "Netspeak", "Trog", "Military Jargon", "Scientific Jargon"] },
    { name: "Arabic",     linkedAttribute: "lan", specializations: [] },
    { name: "Cantonese",  linkedAttribute: "lan", specializations: [] },
    { name: "Chinese",    linkedAttribute: "lan", specializations: [] },
    { name: "Danish",     linkedAttribute: "lan", specializations: [] },
    { name: "Dutch",      linkedAttribute: "lan", specializations: [] },
    { name: "Filipino",   linkedAttribute: "lan", specializations: [] },
    { name: "Finnish",    linkedAttribute: "lan", specializations: [] },
    { name: "French",     linkedAttribute: "lan", specializations: [] },
    { name: "German",     linkedAttribute: "lan", specializations: [] },
    { name: "Greek",      linkedAttribute: "lan", specializations: [] },
    { name: "Hebrew",     linkedAttribute: "lan", specializations: [] },
    { name: "Hindi",      linkedAttribute: "lan", specializations: [] },
    { name: "Italian",    linkedAttribute: "lan", specializations: [] },
    { name: "Japanese",   linkedAttribute: "lan", specializations: [] },
    { name: "Korean",     linkedAttribute: "lan", specializations: [] },
    { name: "Latin",      linkedAttribute: "lan", specializations: [] },
    { name: "Mandarin",   linkedAttribute: "lan", specializations: [] },
    { name: "Norwegian",  linkedAttribute: "lan", specializations: [] },
    { name: "Or'zet",     linkedAttribute: "lan", specializations: [] },
    { name: "Polish",     linkedAttribute: "lan", specializations: [] },
    { name: "Portuguese", linkedAttribute: "lan", specializations: [] },
    { name: "Russian",    linkedAttribute: "lan", specializations: [] },
    { name: "Salish",     linkedAttribute: "lan", specializations: [] },
    { name: "Sign Language", linkedAttribute: "lan", specializations: [] },
    { name: "Spanish",    linkedAttribute: "lan", specializations: [] },
    { name: "Sperethiel", linkedAttribute: "lan", specializations: [] },
    { name: "Swedish",    linkedAttribute: "lan", specializations: [] },
    { name: "Swahili",    linkedAttribute: "lan", specializations: [] },
    { name: "Thai",       linkedAttribute: "lan", specializations: [] },
    { name: "Turkish",    linkedAttribute: "lan", specializations: [] },
    { name: "Ukrainian",  linkedAttribute: "lan", specializations: [] },
    { name: "Urdu",       linkedAttribute: "lan", specializations: [] },
    { name: "Vietnamese", linkedAttribute: "lan", specializations: [] },
    { name: "Welsh",      linkedAttribute: "lan", specializations: [] },
    { name: "Yoruba",     linkedAttribute: "lan", specializations: [] },
    { name: "Zulu",       linkedAttribute: "lan", specializations: [] },
  ],

};

SR3ESkills["Martial Arts Knowledge"] = SR3ESkills["Martial Arts"].map(sk => ({
  name: sk.name, linkedAttribute: "intelligence", specializations: [],
}));

// ---------------------------------------------------------------------------
// Skill category classification
// ---------------------------------------------------------------------------

export const ACTIVE_SKILL_CATEGORIES = new Set([
  'Combat skills', 'Martial Arts', 'Build/Repair skills', 'Magical skills', 'Physical skills',
  'Social skills', 'Technical skills', 'Vehicle skills', 'Otaku channels',
]);

/** Active categories whose skill name is free text (custom martial arts styles, CC p.88). */
export const FREEFORM_ACTIVE_CATEGORIES = new Set(['Martial Arts']);

export const KNOWLEDGE_SKILL_CATEGORIES = new Set([
  'Martial Arts Knowledge', 'Matrix skills', 'Survival skills', 'Otaku skills',
  'Street knowledge', 'Academic skills', 'System familiarity', 'Program design',
  '6th World knowledge', 'Interests', 'Area knowledge', 'Background',
]);

/** Derive 'active' | 'knowledge' | 'language' from a category name. */
export function skillTypeForCategory(category) {
  if (category === 'Language') return 'language';
  if (ACTIVE_SKILL_CATEGORIES.has(category)) return 'active';
  return 'knowledge';
}

/**
 * True for a skill item that may be ROLLED as an Active skill (combat, magic, vehicle, etc.).
 * Knowledge and Language skills never qualify, even if their name matches (e.g. a Martial Arts
 * Knowledge skill named "MA:Karate", or a knowledge skill "Computer Theory"). The category is
 * authoritative; the stored skillType is only the fallback for uncategorised skills.
 */
/**
 * A Vehicle Control Rig cyberware item. Matches "VCR", "Vehicle Control Rig" and the
 * compendium's "Vehicle Ctrl Rig [3]".
 */
export const VCR_NAME = /\bvcr\b|vehicle\s*c(?:on)?tr(?:o)?l\s*rig/i;
export function isVCRItem(item) {
  return item?.type === 'cyberware' && VCR_NAME.test(item.name ?? '');
}
/** A VCR item's level (SR3 p.301): its rating, else the number in its name ("[3]"), else 1. */
export function vcrItemRating(item) {
  if (!item) return 0;
  const r = Number(item.system?.rating) || 0;
  if (r > 0) return r;
  const m = String(item.name ?? '').match(/\[(\d+)\]|\b(\d+)\s*$/);
  return m ? Number(m[1] ?? m[2]) : 1;
}

export function isActiveSkillItem(item) {
  if (item?.type !== 'skill') return false;
  const cat = item.system?.category ?? '';
  if (cat) return skillTypeForCategory(cat) === 'active';
  return (item.system?.skillType ?? 'active') === 'active';
}

/** An Active martial-arts style skill (category Martial Arts, or a legacy "MA:" name). */
export function isMartialArtSkill(item) {
  if (!isActiveSkillItem(item)) return false;
  return (item.system?.category ?? '') === 'Martial Arts' || /^MA:/i.test(item.name ?? '');
}

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

/** All category names, in definition order. */
export function getSkillCategories() {
  return Object.keys(SR3ESkills);
}

/** Skill names within a category. */
export function getSkillsForCategory(category) {
  return (SR3ESkills[category] ?? []).map(s => s.name);
}

/** Linked attribute for a specific skill within a category. */
export function getLinkedAttributeForSkill(category, skillName) {
  return SR3ESkills[category]?.find(s => s.name === skillName)?.linkedAttribute ?? 'quickness';
}

/**
 * Linked attribute for a category (used when category is selected but no skill yet).
 * Returns the attribute of the first skill in the category as a sensible default.
 */
export function getLinkedAttributeForCategory(category) {
  if (category === 'Language') return 'lan';
  return SR3ESkills[category]?.[0]?.linkedAttribute ?? 'quickness';
}

/** Display name for a skill (just the skill name — categories are groupings only). */
export function getFullSkillName(_category, skillName) {
  return skillName || _category;
}

/** Specializations for a specific skill. */
export function getSpecializationsForSkill(category, skillName) {
  return SR3ESkills[category]?.find(s => s.name === skillName)?.specializations ?? [];
}

// ---------------------------------------------------------------------------
// Main SR3E config export
// ---------------------------------------------------------------------------

/**
 * Orthodox IC types and their grade. Core rulebook (SR3 pp.227–230): cripplers (acid, binder,
 * jammer, marker), killer, probe, scramble, tar baby (white); blaster, rippers (acid-rip,
 * bind-rip, jam-rip, mark-rip), sparky, tar pit (gray); lethal and non-lethal black IC.
 * Shadowrun Matrix (MTX 103–108): data bomb, pavlov, scout (white), trace (white/gray hybrid),
 * cerebropathic and psychotropic black IC. `damage`: fights like killer IC (standard icon damage).
 */
export const ORTHO_IC_TYPES = [
  { name: 'Crippler (Acid)',    grade: 'White', cripples: 'bod' },
  { name: 'Crippler (Binder)',  grade: 'White', cripples: 'evasion' },
  { name: 'Crippler (Jammer)',  grade: 'White', cripples: 'sensor' },
  { name: 'Crippler (Marker)',  grade: 'White', cripples: 'masking' },
  { name: 'Killer',             grade: 'White', damage: true },
  { name: 'Probe',              grade: 'White' },
  { name: 'Scramble',           grade: 'White' },
  { name: 'Tar Baby',           grade: 'White' },
  { name: 'Data Bomb',          grade: 'White', src: 'MTX 103' },
  { name: 'Pavlov',             grade: 'White', src: 'MTX 104' },
  { name: 'Scout',              grade: 'White', src: 'MTX 104' },
  { name: 'Trace',              grade: 'Gray',  src: 'MTX 105' },
  { name: 'Blaster',            grade: 'Gray',  damage: true },
  { name: 'Ripper (Acid-Rip)',  grade: 'Gray', cripples: 'bod' },
  { name: 'Ripper (Bind-Rip)',  grade: 'Gray', cripples: 'evasion' },
  { name: 'Ripper (Jam-Rip)',   grade: 'Gray', cripples: 'sensor' },
  { name: 'Ripper (Mark-Rip)',  grade: 'Gray', cripples: 'masking' },
  { name: 'Sparky',             grade: 'Gray',  damage: true },
  { name: 'Tar Pit',            grade: 'Gray' },
  { name: 'Lethal Black IC',    grade: 'Black', damage: true },
  { name: 'Non-Lethal Black IC', grade: 'Black', damage: true },
  { name: 'Cerebropathic Black IC', grade: 'Black', damage: true, src: 'MTX 107' },
  { name: 'Psychotropic Black IC',  grade: 'Black', damage: true, src: 'MTX 108' },
  // An IC construct carries IC programs and uses one at a time (MTX 91–92).
  { name: 'IC Construct',       grade: 'Construct', construct: true, src: 'MTX 91' },
];

/**
 * Trigger Step Table (SR3 p.211): each step is the previous one + ⌈1D6 ÷ 2⌉ + a modifier by
 * Security Code (Blue +4, Green +3, Orange +2, Red +1).
 */
export const ORTHO_TRIGGER_MOD = { Blue: 4, Green: 3, Orange: 2, Red: 1 };
export function orthoTriggerSteps(code, count = 8, d6 = () => 1 + Math.floor(Math.random() * 6)) {
  const mod = ORTHO_TRIGGER_MOD[code] ?? 3;
  const out = [];
  let t = 0;
  for (let i = 0; i < count; i++) { t += Math.ceil(d6() / 2) + mod; out.push(t); }
  return out;
}

/** IC Rating Table (MTX 116): a 2D6 roll read in the column for the system's Security Value. */
export function orthoICRating(sv, roll) {
  const col = sv <= 4 ? 0 : sv <= 7 ? 1 : sv <= 10 ? 2 : 3;
  const row = roll <= 5 ? 0 : roll <= 8 ? 1 : roll <= 11 ? 2 : 3;
  return [[4, 5, 6, 8], [5, 7, 8, 10], [6, 9, 10, 11], [7, 10, 12, 12]][row][col];
}

/**
 * Random security sheaf (MTX 113–116, from the Random Security Sheaf Generation Table).
 * Each step's tally comes from the Trigger Step Table (as SR3 p.211). Its event: roll 1D6 plus the
 * number of steps already passed at the current alert level and read the Alert Table column for
 * that level. An alert result raises the alert; on Orange and Red systems an IC program is also
 * rolled at that step (on the new column), on Blue and Green it is not. Shutdown ends the sheaf.
 * IC: type from its IC table, rating from the IC Rating Table (2D6 by Security Value), options
 * from the Reactive or Proactive IC Options Table; constructs per Creating Constructs (MTX 113).
 * `d6` is injectable for tests. Returns [{ tally, event }].
 */
export function orthoGenerateSheaf({ code = 'Green', sv = 4, count = 8, d6 = () => 1 + Math.floor(Math.random() * 6) } = {}) {
  const twoD6 = () => d6() + d6();
  const half  = () => Math.ceil(d6() / 2);
  const rating = () => orthoICRating(sv, twoD6());
  const attr = () => { const r = d6(); return r <= 2 ? 0 : r === 3 ? 1 : r <= 5 ? 2 : 3; };
  const CRIP = ['Crippler (Acid)', 'Crippler (Binder)', 'Crippler (Marker)', 'Crippler (Jammer)'];
  const RIP  = ['Ripper (Acid-Rip)', 'Ripper (Bind-Rip)', 'Ripper (Mark-Rip)', 'Ripper (Jam-Rip)'];
  const ALERT = {
    none:    r => r <= 3 ? 'reactiveWhite' : r <= 5 ? 'proactiveWhite' : r <= 7 ? 'reactiveGray' : 'passive',
    passive: r => r <= 3 ? 'proactiveWhite' : r <= 5 ? 'reactiveGray' : r <= 7 ? 'proactiveGray' : 'active',
    active:  r => r <= 3 ? 'proactiveGray' : r <= 5 ? 'proactiveWhite' : r <= 7 ? 'black' : 'shutdown',
  };
  const isIC = k => !['passive', 'active', 'shutdown'].includes(k);
  const dataBomb = () => (d6() <= 4 ? 'Data Bomb' : 'Pavlov Data Bomb');
  const blackType = () => {
    const r = twoD6();
    if (r <= 4) { const p = d6(); return `Psychotropic Black IC (${p <= 2 ? 'cyberphobia' : p === 3 ? 'frenzy' : p === 4 ? 'judas' : 'positive conditioning'})`; }
    return r <= 7 ? 'Lethal Black IC' : r <= 10 ? 'Non-lethal Black IC' : r === 11 ? 'Cerebropathic Black IC' : 'Construct';
  };
  // Trap IC Table; a construct can't be the trap program, so that result is rolled again.
  const trap = () => {
    const r = twoD6();
    let t = r === 2 ? dataBomb() : r <= 5 ? 'Blaster' : r <= 8 ? 'Killer' : r <= 11 ? 'Sparky' : blackType();
    while (t === 'Construct') t = blackType();
    return `${t}-${rating()}`;
  };
  // IC type by kind; null = construct.
  const icType = kind => {
    if (kind === 'reactiveWhite') { const r = d6(); return { name: r <= 2 ? 'Probe' : r <= 5 ? 'Trace' : 'Tar Baby', reactive: true }; }
    if (kind === 'reactiveGray') {
      const r = d6();
      if (r <= 2) return { name: 'Tar Pit', reactive: true };
      if (r <= 5) return { name: ['Trace', 'Probe', 'Scout'][r - 3], reactive: true, trap: true };
      return null;
    }
    if (kind === 'proactiveWhite') { const r = twoD6(); return r <= 5 ? { name: CRIP[attr()] } : r <= 8 ? { name: 'Killer' } : r <= 11 ? { name: 'Scout' } : null; }
    if (kind === 'proactiveGray')  { const r = twoD6(); return r <= 5 ? { name: RIP[attr()] }  : r <= 8 ? { name: 'Blaster' } : r <= 11 ? { name: 'Sparky' } : null; }
    const b = blackType();
    return b === 'Construct' ? null : { name: b };
  };
  const proactiveOptions = (level, first = true) => {
    const r = twoD6();
    if (r <= 3) return [{ party: true }];
    if (r === 4)  return [`expert offense +${half()}`];
    if (r === 5)  return ['shifting'];
    if (r === 6)  return ['cascading'];
    if (r === 7)  return [];
    if (r === 8)  return ['armor'];
    if (r === 9)  return ['shielding'];
    if (r === 10) return [`expert defense +${half()}`];
    if (r === 11) return [{ trap: true }];
    return first ? [...proactiveOptions(level, false), ...proactiveOptions(level, false)] : [];   // roll twice; ignore a 12 on the rerolls
  };
  const reactiveOptions = () => {
    const r = twoD6();
    return r <= 4 ? ['shield'] : r === 5 || r === 9 ? ['armor'] : r <= 7 ? [] : r === 8 ? [{ trap: true }] : ['shift'];
  };
  // One IC program (or a construct) of a kind, with its options. `passed` feeds party-cluster rolls.
  const program = (kind, level, passed, opts = {}) => {
    const t = icType(kind);
    if (!t) return construct(level, passed);
    let out = `${t.name}-${rating()}`;
    const opt = opts.noOptions ? [] : t.trap ? [{ trap: true }] : t.reactive ? reactiveOptions() : proactiveOptions(level);
    const words = [];
    let extra = '';
    for (const o of opt) {
      if (typeof o === 'string') words.push(o);
      else if (o.trap) out += ` with trap ${trap()}`;
      else if (o.party) { words.push('party cluster'); extra = ` + ${icFromAlert(level, passed, { noOptions: true })} (party cluster)`; }
    }
    if (opts.party) words.push('party cluster');
    return out + (words.length ? ` (${[...new Set(words)].join(', ')})` : '') + extra;
  };
  // Roll the Alert Table until it gives IC (used inside constructs and party clusters).
  const icFromAlert = (level, passed, opts = {}) => {
    let k;
    do { k = ALERT[level](d6() + passed); } while (!isIC(k));
    return program(k, level, passed, opts);
  };
  const construct = (level, passed) => {
    const core = rating(), payload = core * 2;
    const parts = [];
    const one = () => {
      let k, t;
      do { do { k = ALERT[level](d6() + passed); } while (!isIC(k)); t = icType(k); } while (!t);   // no construct inside a construct
      parts.push({ name: t.name, r: rating() });
    };
    one(); one();
    while (parts.reduce((a, p) => a + p.r, 0) < payload) one();
    let over = parts.reduce((a, p) => a + p.r, 0) - payload;
    while (over > 0) {   // reduce a random program until the payload fits
      const can = parts.filter(p => p.r > 1);
      if (!can.length) break;
      const p = can[Math.floor((d6() - 1) * can.length / 6)];
      const cut = Math.min(over, p.r - 1);
      p.r -= cut; over -= cut;
    }
    const words = proactiveOptions(level).filter(o => typeof o === 'string');
    return `Construct-${core} (${parts.map(p => `${p.name}-${p.r}`).join(', ')})${words.length ? ` [${words.join(', ')}]` : ''}`;
  };

  const tallies = orthoTriggerSteps(code, count, d6);
  const steps = [];
  let level = 'none', passed = 0;
  for (const tally of tallies) {
    const k = ALERT[level](d6() + passed);
    if (k === 'shutdown') { steps.push({ tally, event: 'Shutdown (MTX 112)' }); break; }
    if (!isIC(k)) {
      level = k; passed = 0;
      const name = k === 'passive' ? 'Passive alert' : 'Active alert';
      const ic = (code === 'Orange' || code === 'Red') ? `; ${program(ALERT[level](d6()), level, 0)}` : '';
      steps.push({ tally, event: name + ic });
      continue;
    }
    steps.push({ tally, event: program(k, level, passed) });
    passed++;
  }
  return steps;
}

/**
 * Random paydata (MTX 50). Paydata Points Table: Blue 1D6 − 1 points of 2D6 × 20 Mp, Green
 * 2D6 − 2 of 2D6 × 15, Orange 2D6 of 2D6 × 10, Red 2D6 + 2 of 2D6 × 5. Each file's defense comes
 * from the Paydata File Defenses Table (1D6; a data bomb is Pavlov on 5–6 of a further 1D6, a worm
 * is rolled on the Worm Table, MTX 116). The book prints no Blue result for a 4: it's read as no
 * defense. The book gives no rating for these defenses: IC take the IC Rating Table (MTX 116) and
 * worms 1D6 + 3, as on the Nasty Surprises Table.
 */
export const ORTHO_PAYDATA = {
  Blue:   { points: d6 => d6() - 1,         mult: 20, def: [0, 0, 0, 0, 'S', 'S'] },
  Green:  { points: d6 => d6() + d6() - 2,  mult: 15, def: [0, 0, 'S', 'S', 'B', 'B'] },
  Orange: { points: d6 => d6() + d6(),      mult: 10, def: [0, 'S', 'S', 'B', 'B', 'W'] },
  Red:    { points: d6 => d6() + d6() + 2,  mult: 5,  def: ['S', 'S', 'B', 'B', 'W', 'W'] },
};
/**
 * Host Rating Table (SR3 p.205): Security Value and subsystem ratings by Intrusion Difficulty.
 * The security code is the GM's choice, from how sensitive the host's data is (p.205). Each
 * subsystem is rolled on its own. 1D3 = ⌈1D6 ÷ 2⌉.
 */
export const ORTHO_HOST_RATINGS = {
  Easy:    { sv: d => d(3) + 3,        sub: d => d(3) + 7 },
  Average: { sv: d => d(3) + 6,        sub: d => d(3) + d(3) + 9 },
  Hard:    { sv: d => d(3) + d(3) + 6, sub: d => d(6) + 12 },
};
export const ORTHO_SUBSYSTEMS = ['access', 'control', 'index', 'files', 'slave'];

export function orthoHostRatings({ difficulty = 'Average', d6 = () => 1 + Math.floor(Math.random() * 6) } = {}) {
  const t = ORTHO_HOST_RATINGS[difficulty] ?? ORTHO_HOST_RATINGS.Average;
  const d = n => n === 3 ? Math.ceil(d6() / 2) : d6();
  return { sv: t.sv(d), subsystems: Object.fromEntries(ORTHO_SUBSYSTEMS.map(k => [k, t.sub(d)])) };
}

/**
 * Host shutdown (MTX 112): the sequence lasts the total of ⌈Security Value ÷ 2⌉ D6 Combat Turns;
 * the final warning sounds when 1D6 + 2 turns remain.
 */
export function orthoShutdown({ sv = 4, d6 = () => 1 + Math.floor(Math.random() * 6) } = {}) {
  let turns = 0;
  for (let i = 0; i < Math.ceil(Math.max(0, sv) / 2); i++) turns += d6();
  return { turns, warning: d6() + 2 };
}

/**
 * Programming (MTX 76–81). Size = rating² × multiplier (a rating below 1 counts as 1); the
 * design size uses the rating after options and sets the base time, 1 day per Mp.
 */
export function orthoProgramSize(rating, mult) {
  const r = Math.max(1, rating || 0);
  return r * r * Math.max(0, mult || 0);
}

/** Program plan (MTX 78–79): TN 4 + Program Planning Table; hours = (rating + options) × multiplier; Mp = size ÷ 10. */
export function orthoProgramPlan({ rating = 1, options = 0, mult = 1, size = null } = {}) {
  const rMod = rating <= 4 ? -1 : rating <= 9 ? 0 : 1;
  const sz = size ?? orthoProgramSize(rating, mult);
  return { tn: Math.max(2, 4 + rMod + options), hours: (rating + options) * mult, mp: Math.floor(sz / 10) };
}

/**
 * Computer (Programming) Test (MTX 79). TN = the unmodified rating; −1 per plan success, +2 with
 * no plan, −2 with double the memory (mainframes always count), mainframe −1/−2/−3/−4 by code.
 */
export const ORTHO_MAINFRAME_TN = { Blue: -1, Green: -2, Orange: -3, Red: -4 };
export function orthoProgrammingTN({ rating = 1, plan = null, doubleMem = false, mainframe = '' } = {}) {
  let tn = rating;
  if (plan === null || plan === undefined) tn += 2; else tn -= plan;
  if (doubleMem || mainframe) tn -= 2;
  tn += ORTHO_MAINFRAME_TN[mainframe] ?? 0;
  return Math.max(2, tn);
}

/** Upgrading (MTX 81): new base − current base, never under 25% of the new program's base time. */
export function orthoUpgradeBase(newSize, curSize = 0) {
  if (!curSize) return newSize;
  return Math.max(newSize - curSize, Math.ceil(newSize / 4));
}

/**
 * Programming result (MTX 79–80). Successes divide the base time (days of 8 hours). A team rolls
 * its average skill and each member works at least period ÷ (members + 1) days. A failure is
 * found out after base ÷ 2D6 days.
 */
export function orthoProgrammingResult({ base, successes, members = 1, flaw2d6 = 7 } = {}) {
  if (successes > 0) {
    const days = Math.ceil(base / successes);
    return { ok: true, days, perMember: members > 1 ? Math.ceil(days / (members + 1)) : days };
  }
  return { ok: false, flawDays: Math.ceil(base / Math.max(2, flaw2d6)) };
}

/** Programming teams (MTX 80): up to ⌊highest skill ÷ 2⌋ members, ratings up to the highest skill. */
export function orthoProgrammingTeam(skills = []) {
  const top = Math.max(0, ...skills);
  return { dice: skills.length ? Math.floor(skills.reduce((a, b) => a + b, 0) / skills.length) : 0,
    maxMembers: Math.floor(top / 2), maxRating: top };
}

export function orthoPaydata({ code = 'Green', sv = 4, d6 = () => 1 + Math.floor(Math.random() * 6) } = {}) {
  const t = ORTHO_PAYDATA[code] ?? ORTHO_PAYDATA.Green;
  const points = Math.max(0, t.points(d6));
  const icRating = () => orthoICRating(sv, d6() + d6());
  const files = [];
  for (let i = 0; i < points; i++) {
    const size = (d6() + d6()) * t.mult;
    const k = t.def[d6() - 1];
    let defense = 'No defense';
    if (k === 'S') defense = `Scramble IC-${icRating()}`;
    else if (k === 'B') defense = `${d6() <= 4 ? 'Data Bomb' : 'Pavlov'}-${icRating()}`;
    else if (k === 'W') {
      const w = d6() + d6();
      defense = `${w <= 3 ? 'Crashworm' : w <= 5 ? 'Deathworm' : w <= 8 ? 'Dataworm' : w <= 10 ? 'Tapeworm' : 'Ringworm'}-${d6() + 3}`;
    }
    files.push({ size, defense });
  }
  return { points, files };
}

/** Nasty Surprises Table (MTX 116): roll 2D6 for an esoteric security feature. */
export function orthoNastySurprise(d6 = () => 1 + Math.floor(Math.random() * 6)) {
  const r = d6() + d6();
  if (r === 6) return `${d6() <= 4 ? 'Data Bomb' : 'Pavlov Data Bomb'} guarding a ${d6() <= 4 ? 'file' : 'slave device'} (MTX 103–104)`;
  if (r === 7) { const g = d6(); return `Scramble IC guarding the ${g <= 2 ? 'Access' : g <= 4 ? 'Files' : 'Slave'} subsystem (SR3 p.228)`; }
  if (r === 9) {
    const w = d6() + d6();
    const type = w <= 3 ? 'Crashworm' : w <= 5 ? 'Deathworm' : w <= 8 ? 'Dataworm' : w <= 10 ? 'Tapeworm' : 'Ringworm';
    return `${type}-${d6() + 3} (MTX 92)`;
  }
  return { 2: 'Semi-autonomous knowbot (MTX 147)', 3: 'Teleporting SAN (MTX 120)', 4: 'Vanishing SAN (MTX 120)',
           5: 'Bouncer host (MTX 118)', 8: 'Security decker(s) (MTX 113–114)', 10: 'Chokepoint (MTX 118)',
           11: 'Trap door (MTX 120)', 12: 'Virtual host (MTX 121)' }[r];
}

/** An Orthodox IC type's entry; older names ('Marker', 'Crippler', 'Ripper') map to the list. */
export function orthoICType(name) {
  const n = name ?? '';
  const legacy = { Marker: 'Crippler (Marker)', Crippler: 'Crippler (Acid)', Ripper: 'Ripper (Acid-Rip)' };
  return ORTHO_IC_TYPES.find(t => t.name === (legacy[n] ?? n)) ?? null;
}

export const SR3E = {
  metatypes: [
    { value: 'human', label: 'Human' },
    { value: 'elf',   label: 'Elf'   },
    { value: 'dwarf', label: 'Dwarf' },
    { value: 'ork',   label: 'Ork'   },
    { value: 'troll', label: 'Troll' },
    { value: 'other', label: 'Other' },
  ],

  attributes: [
    'body', 'quickness', 'strength', 'charisma', 'intelligence', 'willpower', 'reaction',
  ],

  fireModes:      ['SS', 'SA', 'BF', 'FA'],

  // ── Electronic Warfare (Flux / Footprint / ECM / ECCM / MIJI) — R3 p.36-40,137-138,144-145 ──
  electronicWarfare: {
    // Signal-monitor channels (10 boxes each).
    channels: [
      { key: 'command',  label: 'Command',  appliesTo: 'Drone Comprehension & IVIS Tests',
        fullEffect: 'Drones execute last order / hold, act in self-defence only.' },
      { key: 'simsense', label: 'Simsense', appliesTo: 'Perception & manual Gunnery through the drone; if VCR-jacked, the rigger\'s Initiative + ALL target numbers (applied automatically)',
        fullEffect: 'Rigger jacked into a drone suffers Dumpshock.' },
      { key: 'system',   label: 'System',   appliesTo: 'Indirect-fire Gunnery through the network; cancels Smartlink bonus at Moderate+',
        fullEffect: 'Loser dumped; winner takes control of the entire network.' },
    ],
    // Degradation tiers by boxes filled → TN modifier.
    degradationTiers: [
      { min: 1,  max: 3,  mod: 1, label: 'Light'    },
      { min: 4,  max: 6,  mod: 2, label: 'Moderate' },
      { min: 7,  max: 9,  mod: 3, label: 'Serious'  },
      { min: 10, max: 10, mod: null, label: 'Channel Lost' },
    ],
    // MIJI operations: which channels each can target, and which intruder stat sets the
    // defender's TN ('ecm' for Jamming, 'protocolModule' otherwise).
    operations: {
      meaconing:    { label: 'Meaconing',    channels: ['command'],                       tnStat: 'protocolModule', desc: 'False signals fed to drones (acts like Confusion).' },
      intrusion:    { label: 'Intrusion',    channels: ['system'],                        tnStat: 'protocolModule', desc: 'Attempt to hijack the entire network.' },
      jamming:      { label: 'Jamming',      channels: ['command', 'simsense', 'system'], tnStat: 'ecm',            desc: 'Floods one channel with noise.' },
      interference: { label: 'Interference', channels: ['system'],                        tnStat: 'protocolModule', desc: 'Override battle — loser dumped, winner takes control.' },
    },
    infiltrationTurns: 10,   // base time for an infiltration attempt (combat turns)
    // Flux Rating → broadcast range in metres (R3 p.137). 10+ uses (2×Flux)+10 km.
    fluxRange: [250, 1000, 2000, 4000, 6000, 9000, 12000, 16000, 20000, 25000],
  },

  // Projectile-weapon categories. Bows/crossbows are reusable; thrown categories are
  // consumed on use (quantity tracking). Used by SR3EItem._isConsumable.
  bowCategories:    ['Bow', 'LCB', 'MCB', 'HCB', 'SL'],
  thrownCategories: ['TK', 'SH', 'Imp', 'Ctrp', 'GR', 'BOL', 'THR', 'other'],

  // Bows/crossbows that draw from an arrow/bolt ammo stockpile (capacity = 1 nocked round,
  // depletes when Track Ammunition is on). Maps the weapon category → required ammo loading
  // mechanism ('arrow' / 'bolt'). Slings (SL) are intentionally omitted (never deplete).
  // Used by SR3EItem._usesNockedAmmo / _weaponLoadMechanism.
  nockedAmmoByCategory: { Bow: 'arrow', LCB: 'bolt', MCB: 'bolt', HCB: 'bolt' },

  // Firearm range bands by weapon category, in METRES: [shortMax, mediumMax, longMax, extremeMax].
  // A distance ≤ shortMax is Short, ≤ mediumMax is Medium, etc.; beyond extremeMax is out of range.
  // Values are from the SR3 core Ranges table. A weapon can override its bands with a
  // "rangeOverride" string like "5/15/30/50". Categories not in the book (medium/very-heavy/
  // machine pistol, carbines, laser, minigun) are approximated from the nearest listed weapon.
  weaponRanges: {
    HOPist: [5, 15, 30, 50],       // Hold-out Pistol
    LPist:  [5, 15, 30, 50],       // Light Pistol
    MPist:  [5, 15, 30, 50],       // Medium Pistol (≈ light, not in book)
    MaPist: [5, 15, 30, 50],       // Machine Pistol (≈ light, not in book)
    HPist:  [5, 20, 40, 60],       // Heavy Pistol
    VHP:    [5, 20, 40, 60],       // Very Heavy Pistol (≈ heavy, not in book)
    Tasr:   [5, 10, 12, 15],       // Taser
    SMG:    [10, 40, 80, 150],     // SMG
    ShtG:   [10, 20, 50, 100],     // Shotgun
    LCarb:  [50, 150, 350, 550],   // Light Carbine (≈ assault rifle, not in book)
    Carb:   [50, 150, 350, 550],   // Carbine (≈ assault rifle, not in book)
    AsRf:   [50, 150, 350, 550],   // Assault Rifle
    SptR:   [100, 250, 500, 750],  // Sporting Rifle
    Snip:   [150, 300, 700, 1000], // Sniper Rifle
    LMG:    [75, 200, 400, 800],   // Light Machine Gun
    MMG:    [80, 250, 750, 1200],  // Medium Machine Gun
    HMG:    [80, 250, 800, 1500],  // Heavy Machine Gun
    MinG:   [100, 300, 900, 2400], // Minigun (≈ assault cannon, not in book)
    GrLn:   [50, 100, 150, 300],   // Grenade Launcher
    MisLn:  [150, 450, 1200, 3000],// Missile Launcher
    Las:    [50, 150, 350, 550],   // Laser (≈ assault rifle, not in book)
    other:  [10, 50, 150, 300],
  },
  // TN modifier per band relative to base TN 4 — book TNs are Short 4 / Medium 5 / Long 6 / Extreme 9.
  rangeTN: [0, 1, 2, 5], // Short, Medium, Long, Extreme

  // Grenade types (Grenade Range/Scatter tables). scatterDice = Nd6 scatter; scatterReduction =
  // metres removed per net hit; range bands [S,M,L,E] are STR multipliers, or fixed metres for the
  // launcher. Damage code/level come from the weapon item; falloff is −1 power per metre.
  // Grenade range TN modifiers (SR3 p.119 Grenade Range Table): TN 4 / 5 / 8 / 9.
  grenadeRangeTN: [0, 1, 4, 5],
  // Blast falloff (SR3 p.119 Grenade Damage Table): Power −1 per metre (offensive)
  // or −1 per half metre (defensive). Value = Power lost per metre.
  grenadeBlast: {
    offensive: { label: 'Offensive (−1 Power/m)',      perMetre: 1 },
    defensive: { label: 'Defensive (−1 Power/½ m)',    perMetre: 2 },
  },
  grenadeTypes: {
    standard:    { label: 'Standard',          scatterDice: 1, scatterReduction: 2, rangeMult:  [3, 5, 10, 20] },
    aerodynamic: { label: 'Aerodynamic',       scatterDice: 2, scatterReduction: 4, rangeMult:  [3, 5, 20, 30] },
    launcher:    { label: 'Grenade Launcher',  scatterDice: 3, scatterReduction: 4, rangeFixed: [50, 100, 150, 300] },
  },

  // Strength-scaled ranges for bows, crossbows and thrown weapons (Impact Projectiles table).
  // Each band max = Strength × multiplier: [shortMult, mediumMult, longMult, extremeMult].
  // Same range-TN bands apply (Short +0 / Medium +1 / Long +2 / Extreme +5).
  // Bow/crossbows and thrown knife/shuriken are from the book; others are approximations.
  weaponRangeMultipliers: {
    Bow:  [1, 10, 30, 60],   // Bow
    LCB:  [2, 8, 20, 40],    // Light Crossbow
    MCB:  [3, 12, 30, 50],   // Medium Crossbow
    HCB:  [5, 15, 40, 60],   // Heavy Crossbow
    TK:   [1, 2, 3, 5],      // Thrown Knife
    SH:   [1, 2, 5, 7],      // Shuriken
    SL:   [1, 2, 3, 5],      // Sling (not in book — ≈ thrown knife)
    GR:   [1, 2, 3, 5],      // Thrown grenade (STR-based; AoE grenades use the AoE flow)
    BOL:  [1, 2, 3, 5],      // Bolas (not in book — ≈ thrown knife)
    Ctrp: [1, 1, 1, 1],      // Caltrop (dropped, not really thrown)
    Imp:  [1, 2, 3, 5],      // Improvised thrown (not in book)
    other:[1, 2, 3, 5],
  },

  // Ammo loading mechanisms — key matches the parenthetical code in a weapon's
  // ammunition-capacity string (e.g. "15(c)" → clip). Used to filter which ammo
  // a given gun can chamber. Order longest-code-first matters for parsing ("cy"/"sb"
  // before "c"/"s") — see SR3EItem._parseLoadMechanism.
  ammoLoadMechanisms: {
    c:        'Clip',
    m:        'Magazine',
    cy:       'Cylinder',
    b:        'Belt',
    d:        'Drum',
    sb:       'Single-Shot / Break',
    internal: 'Internal',
    arrow:    'Arrow',   // bows (nocked one at a time)
    bolt:     'Bolt',    // crossbows (nocked one at a time)
  },

  // Ammo types. Rules live here in code, not as per-item data fields. Each entry:
  //   powerMod    — flat power change applied at the attack roll (Explosive/EX/Gel)
  //   isStun      — damage goes to the Stun track (Gel)
  //   armorEffect — resolved on the soak card against the known target armour:
  //                   'apds'        halve target ballistic (round down)
  //                   'flechette'   unarmoured → level +1; armoured → effective armour ×2
  //                   'antiVehicle' vs vehicles: no Power/2, armour halved (SR3 p.149);
  //                                 vs everything else: acts as APDS (Cannon Companion p.36)
  //   impactArmor — resisted with Impact rather than Ballistic armour (Gel, SR3 p.116)
  //   misfire     — all 1s on the attack = the round explodes in the weapon (SR3 p.116)
  //   faOnly      — only legal in Full Auto (Tracer)
  //   tracer      — FA damage: tracer rounds add to Damage Level but NOT to Power;
  //                 non-smartgun TN −1 per 3 rounds at ranges beyond Short
  ammoTypes: {
    regular:     { label: 'Regular' },
    explosive:   { label: 'Explosive',    powerMod: 1, misfire: true },
    exExplosive: { label: 'EX Explosive', powerMod: 2, misfire: true },
    gel:         { label: 'Gel',          powerMod: -2, isStun: true, impactArmor: true },   // SR3 p.116: Impact armour applies
    apds:        { label: 'APDS',         armorEffect: 'apds' },
    flechette:   { label: 'Flechette',    armorEffect: 'flechette' },
    tracer:      { label: 'Tracer',       faOnly: true, tracer: true },
    antiVehicle: { label: 'Anti-Vehicle', armorEffect: 'antiVehicle' },
  },
  spellCategories: ['Combat', 'Detection', 'Health', 'Illusion', 'Manipulation'],
  spellTypes:      ['Physical', 'Mana'],
  spellRanges:     ['Touch', 'LOS', 'LOS (A)', 'Touch (A)'],  // "(A)" suffix = area effect
  spellDurations:  ['Instant', 'Sustained', 'Permanent'],
  cyberwareGrades: ['Standard', 'Alpha', 'Beta', 'Delta', 'Used'],

  programTypes:      ['Program', 'Protocol'],
  programCategories: ['Defensive', 'Combat', 'Operational', 'Offensive'],

  matrixUserModes: [
    {
      name: 'Terminal',
      abbreviation: 'TRM',
      initiative: 'default',
      responseBenefit: false,
      hackingPool: true,
      biofeedbackImmune: true,
      tnModifier: '+2 to all Matrix tests',
      description: 'Classic computer terminal or device interface.'
    },
    {
      name: 'Augmented Reality',
      abbreviation: 'AR',
      initiative: 'default',
      responseBenefit: false,
      hackingPool: true,
      biofeedbackImmune: true,
      tnModifier: null,
      description: 'Holographic overlay on real world. Icons appear as AROs.'
    },
    {
      name: 'Virtual Reality Cold Sim',
      abbreviation: 'VR-Cold',
      initiative: 'default',
      responseBenefit: false,
      hackingPool: true,
      biofeedbackImmune: false,
      biofeedbackType: 'Stun',
      tnModifier: null,
      description: 'Full immersion via standard datajack or trodes. Body falls unconscious.'
    },
    {
      name: 'Virtual Reality Hot Sim',
      abbreviation: 'VR-Hot',
      initiative: 'matrix',
      responseBenefit: true,
      hackingPool: true,
      biofeedbackImmune: false,
      biofeedbackType: 'Physical',
      tnModifier: null,
      description: 'Full immersion with heightened reflexes. Disables Matrix guardrails. Body falls unconscious.'
    },
  ],

  // ── Magic identity ──────────────────────────────────────────────────────────
  magicTraditions: ['Shamanic', 'Hermetic', 'Somatic'],

  // astral: 'projection' = project + perceive, 'perception' = perceive only, '' = none
  magicTypes: [
    { name: 'Full Magician', traditions: ['Shamanic', 'Hermetic'], astral: 'projection' },
    { name: 'Conjurer',      traditions: ['Shamanic', 'Hermetic'], astral: 'perception' },
    { name: 'Sorcerer',      traditions: ['Shamanic', 'Hermetic'], astral: 'perception' },
    { name: 'Elementalist',  traditions: ['Hermetic'],             astral: 'perception' },
    { name: 'Shamanist',     traditions: ['Shamanic'],             astral: 'perception' },
    { name: 'Adept',         traditions: ['Somatic'],              astral: 'perception' },
  ],

  // Full TOTEMS list (core + expanded/MITS), sorted alphabetically
  magicTotems: [
    'Adversary', 'Bacchus', 'Badger', 'Bat', 'Bear', 'Boar', 'Buffalo', 'Bull',
    'Cat', 'Cheetah', 'Cobra', 'Coyote', 'Crab', 'Creator', 'Crocodile',
    'Dark King', 'Dog', 'Dolphin', 'Dove', 'Dragonslayer',
    'Eagle', 'Elk',
    'Fenrir', 'Fire-Bringer', 'Fish', 'Fox',
    'Gargoyle', 'Gator', 'Gecko', 'Goose', 'Great Mother', 'Griffin',
    'Horse', 'Horned Man', 'Hyena',
    'Jackal', 'Jaguar',
    'Leopard', 'Leviathan', 'Lion', 'Lizard', 'Lover',
    'Monkey', 'Moon', 'Moon Maiden', 'Mountain', 'Mouse',
    'Oak', 'Otter', 'Owl',
    'Parrot', 'Pegasus', 'Phoenix', 'Plumed Serpent', 'Polecat', 'Prairie Dog', 'Puma', 'Python',
    'Raccoon', 'Rat', 'Raven',
    'Scorpion', 'Sea', 'Sea King', 'Seductress', 'Shark', 'Siren', 'Sky Father', 'Snake', 'Spider', 'Stag', 'Stream', 'Sun',
    'Thunderbird', 'Trickster', 'Turtle',
    'Unicorn',
    'Whale', 'Wild Huntsman', 'Wind', 'Wise Warrior', 'Wolf', 'Wyrm',
  ],

  // Voodoo loa (kept separate for flavour, combined under one dropdown with optgroup)
  magicLoa: [
    'Agwe', 'Azaca', 'Damballah', 'Erzulie', 'Ghede', 'Legba', 'Obatala', 'Ogoun', 'Shango',
  ],

  magicElements: ['Earth', 'Air', 'Fire', 'Water'],

  // Full reference data keyed by name for the magic-tab notes card
  magicTotemData: {
    'Adversary':     { environment: 'Everywhere', advantages: '+2 dice for combat and manipulation spells', disadvantages: 'If wounded, Adversary shamans go berserk in the same way as Bear shamans. Adversary shamans must succeed in a Willpower (8) Test to be friendly and civil to authority figures.' },
    'Bacchus':       { environment: 'Anywhere on land', advantages: '+2 dice for illusion spells, +2 dice for spirits of man', disadvantages: 'A Bacchus shaman must succeed in a Willpower (6) Test to continue on a course of action if something more interesting, prettier or more relaxing presents itself. Additionally, Bacchus shamans are easily distracted; apply a -1 Perception die modifier whenever a Bacchus shaman is in the presence of music, art, motion or great beauty.' },
    'Badger':        { environment: 'Forest', advantages: '+2 dice for combat spells, +2 dice for forest spirits', disadvantages: 'Badger shamans may go berserk in combat, the same as Bear shamans.' },
    'Bat':           { environment: 'Anywhere', advantages: '+2 dice for detection and manipulation spells, +1 die for spirits of the sky', disadvantages: '+2 to all magical target numbers when in direct sunlight.' },
    'Bear':          { environment: 'Forest', advantages: '+2 dice for health spells, +2 dice for forest spirits', disadvantages: 'Bear shamans can go berserk when wounded. Whenever a Bear shaman takes physical damage in combat, the player makes a Willpower (4) Test. The shaman goes berserk for 3 turns, minus 1 turn per success. Three or more successes avert the berserk rage entirely.' },
    'Boar':          { environment: 'Forest', advantages: '+2 dice for combat spells, +1 service from any spirit summoned for combat purposes', disadvantages: '-1 die for illusion spells. Boar shamans must make a Willpower (6) Test to withdraw from conflict.' },
    'Buffalo':       { environment: 'Plains', advantages: '+2 dice for health spells, +2 dice for prairie spirits', disadvantages: '-1 die for illusion spells.' },
    'Bull':          { environment: 'Forest, mountains or plains', advantages: '+2 dice for health spells, +1 die for combat and detection spells', disadvantages: 'A Bull shaman must have a minimum Charisma of 4.' },
    'Cat':           { environment: 'Urban', advantages: '+2 dice for illusion spells, +2 dice for city spirits', disadvantages: '+1 to all Mental target numbers if dirty or unkempt. An unwounded Cat shaman must make a Willpower (6) Test when casting a damaging spell.' },
    'Cheetah':       { environment: 'Savannah', advantages: '+2 dice for combat spells, +2 dice for savannah (prairie) spirits', disadvantages: '-1 die for health spells. Cheetah shamans must have a minimum Reaction of 4.' },
    'Cobra':         { environment: 'Jungle', advantages: '+2 dice to combat and illusion spells, +1 die for jungle (forest) spirits', disadvantages: 'If surprised, a Cobra shaman adds a +1 modifier to all target numbers for the remainder of that combat.' },
    'Coyote':        { environment: 'Anywhere on land', advantages: 'None', disadvantages: 'None' },
    'Crab':          { environment: 'On or by the sea', advantages: '+2 dice for sea spirits, +1 die for all Damage Resistance Tests (including Drain Tests)', disadvantages: '-1 die for illusion spells. A Crab shaman must make a Willpower (6) Test to change his mind.' },
    'Creator':       { environment: 'Urban or forest', advantages: '+2 dice for enchanting, +1 die for hearth and city spirits', disadvantages: '-1 die for combat spells. When confronted with something unusual or unique, a Creator shaman must make a Willpower (4) Test to avoid using astral perception to examine the new find for 3 turns.' },
    'Crocodile':     { environment: 'On or by the sea', advantages: '+2 dice for combat spells, +1 die for illusion spells, +2 dice for sea spirits', disadvantages: 'Crocodile shamans may go berserk in the same way as Shark shamans.' },
    'Dark King':     { environment: 'Natural caves', advantages: '+2 dice for health spells, +2 dice for spirits of man', disadvantages: 'Followers of the Dark King are physically weak. They must sacrifice 1 point from a starting physical Attribute.' },
    'Dog':           { environment: 'Urban', advantages: '+2 dice for detection spells, +2 dice for field and hearth spirits', disadvantages: 'A Dog shaman must make a Willpower (6) Test to change a declared course of action.' },
    'Dolphin':       { environment: 'On or by the sea', advantages: '+2 dice for detection spells, +2 dice for sea spirits', disadvantages: '-1 die for combat spells.' },
    'Dove':          { environment: 'Forests and Savannah', advantages: '+2 dice for health spells, +1 die for detection spells, +1 die for spirits of the sky', disadvantages: 'Dove shamans cannot cast combat spells. They must make a successful Willpower (6) Test to purposely inflict physical damage on a metahuman.' },
    'Dragonslayer':  { environment: 'Anywhere on land', advantages: '+3 dice for combat spells, +1 die for hearth spirits', disadvantages: '-1 die for illusion and detection spells.' },
    'Eagle':         { environment: 'Mountains', advantages: '+2 dice for detection spells, +2 dice for all spirits of the sky', disadvantages: 'Double the Essence loss caused by adding cyberware.' },
    'Elk':           { environment: 'Plains, forests and tundra', advantages: '+1 die for health spells, +1 die for spell defense, +2 dice for spirits of the land', disadvantages: '-2 dice for combat spells.' },
    'Fenrir':        { environment: 'Forests', advantages: '+3 dice for combat spells, +1 die for forest spirits', disadvantages: 'Fenrir shamans must make a Willpower (8) Test to back down or flee from any confrontation. If wounded, a Fenrir shaman goes berserk in the same manner as a Bear shaman.' },
    'Fire-Bringer':  { environment: 'Urban', advantages: '+2 dice for detection and manipulation spells, +2 dice for spirits of man', disadvantages: '-1 die for illusion spells.' },
    'Fish':          { environment: 'On or near water', advantages: '+2 dice for detection spells, +2 dice for one spirit of the waters (shaman\'s choice)', disadvantages: '-1 die for combat spells.' },
    'Fox':           { environment: 'Anywhere on land', advantages: '+2 dice for illusion spells, +2 dice for any one spirit of the land or spirit of man (shaman\'s choice)', disadvantages: '-1 die for combat spells. A Fox shaman must make a Willpower (6) Test to spare a fallen enemy.' },
    'Gargoyle':      { environment: 'Urban', advantages: '+1 die for detection and illusion spells, +2 dice for city spirits', disadvantages: '-1 die for spirits of the waters. Gargoyle shamans must live in a skyscraper or castlelike structure.' },
    'Gator':         { environment: 'Swamp, river or urban', advantages: '+2 dice for combat and detection spells. As a wilderness totem +2 dice for swamp, lake or river spirits. As an urban totem, +2 dice for city spirits.', disadvantages: '-1 die for illusion spells. It takes a Willpower (6) Test for a Gator shaman to break off a fight, chase or other direct action.' },
    'Gecko':         { environment: 'Anywhere', advantages: '+2 dice for illusion or manipulation spells (shaman\'s choice), +1 die for resisting any type of poison', disadvantages: '-1 die for combat spells.' },
    'Goose':         { environment: 'Anywhere near water', advantages: '+2 dice for detection spells, +1 die for combat spells, +2 dice for a single spirit of the land, sky or waters (shaman\'s choice)', disadvantages: 'Away from their home city or region, Goose shamans suffer +2 to all magical target numbers. Takes a full moon (28 days) to acclimate to a new home.' },
    'Great Mother':  { environment: 'Anywhere', advantages: '+2 dice for health spells, +2 dice for field and forest spirits and all spirits of the waters', disadvantages: '-2 dice when in the presence of corruption.' },
    'Griffin':       { environment: 'Mountains', advantages: '+2 dice for combat spells, +2 dice for spirits of the sky', disadvantages: 'Any time a Griffin shaman is insulted or offended, unless he succeeds in a Willpower (6) Test, the shaman will fly into a frenzy and attack the target.' },
    'Horse':         { environment: 'Prairie', advantages: '+2 dice for health spells, +2 dice for prairie spirits', disadvantages: '-1 die when resisting combat or illusion spells (shaman must choose at character creation).' },
    'Horned Man':    { environment: 'Anywhere on land', advantages: '+2 dice for combat spells, +2 dice for all spirits of the land', disadvantages: 'Shamans of the Horned Man must make a Willpower (6) Test to refuse a fight or physical contest.' },
    'Hyena':         { environment: 'Savannah', advantages: '+2 dice for combat spells, +2 dice for Banishing any spirits', disadvantages: '-1 die for health spells. Must make a Willpower (6) Test to perform an action with no benefit to herself.' },
    'Jackal':        { environment: 'Savannah', advantages: '+2 dice for detection and illusion spells, +2 dice for savannah (prairie) spirits', disadvantages: '-1 die for all combat spells.' },
    'Jaguar':        { environment: 'Jungle', advantages: '+2 dice for detection spells, +2 dice for forest spirits', disadvantages: '-1 die for health spells.' },
    'Leopard':       { environment: 'Forest and savannah', advantages: '+2 dice for combat and health spells, +2 dice for all nature spirits at night', disadvantages: '-1 die for resisting illusion spells.' },
    'Leviathan':     { environment: 'On or near the sea', advantages: '+1 die for health and manipulation spells, +2 dice for sea spirits', disadvantages: '-1 die for illusion spells.' },
    'Lion':          { environment: 'Prairie', advantages: '+2 dice for combat spells, +2 dice for prairie spirits', disadvantages: '-1 die for health spells.' },
    'Lizard':        { environment: 'Desert, forest or mountains', advantages: '+2 dice for health spells, +2 dice for desert, forest or mountain spirits (shaman\'s choice)', disadvantages: '+2 to all target numbers while in tight quarters. When trapped in a confined place, a Lizard shaman must make a Willpower (6) Test or fly into a berserk panic for 3 turns minus 1 per success.' },
    'Lover':         { environment: 'Urban', advantages: '+2 dice for illusion and control manipulation spells, +2 dice for spirits of the waters', disadvantages: 'Followers must have a minimum Charisma of 6.' },
    'Monkey':        { environment: 'Forest', advantages: '+2 dice for manipulation spells, +2 dice for spirits of man', disadvantages: '-1 die for combat spells.' },
    'Moon':          { environment: 'Wild places far from civilization, or the hidden corners of the city', advantages: '+2 dice for illusion and transformation manipulation spells, +1 die for detection spells, +1 die for spirits of the waters', disadvantages: '-1 die for combat spells. Moon shamans must make a Willpower (6) Test in order to engage in direct confrontation.' },
    'Moon Maiden':   { environment: 'Anywhere', advantages: 'None', disadvantages: 'None' },
    'Mountain':      { environment: 'Mountain', advantages: '+2 dice for manipulation spells, +2 dice for mountain spirits', disadvantages: '-1 die for illusion spells. A Mountain shaman must make a Willpower (6) Test to change a course of action once it is chosen.' },
    'Mouse':         { environment: 'Urban or fields', advantages: '+2 dice for detection and health spells, +2 dice for hearth and field spirits', disadvantages: '-2 dice for combat spells.' },
    'Oak':           { environment: 'Forest', advantages: '+2 dice for health spells, +2 dice for forest spirits, +2 dice for hearth spirits in any structure built mostly of oak', disadvantages: 'An Oak shaman must have a minimum Strength and Body of 4.' },
    'Otter':         { environment: 'On or near water', advantages: '+2 dice for illusion spells, +2 dice for river or sea spirits (shaman\'s choice)', disadvantages: '-1 die for combat spells.' },
    'Owl':           { environment: 'Anywhere', advantages: '+2 dice for any Sorcery or Conjuring at night', disadvantages: '+2 to all magical target numbers during the daytime.' },
    'Parrot':        { environment: 'Jungle', advantages: '+2 dice to illusion spells, +2 dice to jungle (forest) spirits', disadvantages: 'Apply a +1 modifier to all magical target numbers when a Parrot shaman\'s magical actions are not witnessed by someone who can be impressed by them.' },
    'Pegasus':       { environment: 'Rural area under the open sky', advantages: '+2 dice to detection and health spells, +2 dice for spirits of the sky', disadvantages: 'Pegasus shamans cannot bear captivity. If they voluntarily enter a building they must make a Willpower (6) Test to remain inside, with cumulative +1 penalties per failed test up to +8 (then death frenzy).' },
    'Phoenix':       { environment: 'Desert and fields', advantages: '+1 die for health and illusion spells, +2 dice for spirits of the flames. Can survive physical overflow damage of Body x 2 (reduced by 1 each time).', disadvantages: 'Cannot summon spirits of man. Must have minimum Charisma of 4. Must know a performance skill.' },
    'Plumed Serpent':{ environment: 'Anywhere in Aztlan', advantages: '+2 dice for detection spells, +2 dice for spirits of the sky', disadvantages: '+2 to all magical target numbers outside the territorial borders of Aztlan.' },
    'Polecat':       { environment: 'Anywhere on land', advantages: '+1 die for combat spells (+1 more at night), +2 dice for spirits of the land', disadvantages: '-1 die for health spells. In combat, a Polecat shaman must make a Willpower (6) Test to break off attack on an opponent.' },
    'Prairie Dog':   { environment: 'Anywhere on land', advantages: '+2 dice for detection spells, +1 die for illusion spells, +2 dice for spirits of the land', disadvantages: '-2 dice for combat spells. Prairie Dog shamans must have a minimum Charisma of 4.' },
    'Puma':          { environment: 'Any isolated wilderness location except the desert', advantages: '+2 dice for illusion spells, +2 dice for mountain spirits', disadvantages: '+2 to all magical target numbers when in direct sunlight or in crowds.' },
    'Python':        { environment: 'Jungle', advantages: '+2 dice for health and control manipulation spells, +2 dice for jungle (forest) spirits', disadvantages: 'A Python shaman must make a successful Willpower (6) Test to break off combat or any other sustained activity.' },
    'Raccoon':       { environment: 'Anywhere but the desert', advantages: '+2 dice for manipulation spells, +2 dice for city spirits', disadvantages: '-1 die for combat spells.' },
    'Rat':           { environment: 'Urban', advantages: '+2 dice for detection and illusion spells, +2 dice for city spirits', disadvantages: '-1 die for combat spells.' },
    'Raven':         { environment: 'Anywhere under the open sky', advantages: '+2 dice for manipulation spells, +2 dice for sky spirits', disadvantages: '+1 to all magical target numbers while not under the open sky.' },
    'Scorpion':      { environment: 'Desert', advantages: '+2 dice for combat and illusion spells. Scorpion venom never does more than Light damage to a Scorpion shaman.', disadvantages: '+2 to all magical target numbers during the day, -1 die for all Conjuring Tests. +1 to all magical target numbers for each day outside the desert, max +6.' },
    'Sea':           { environment: 'On or near the sea', advantages: '+2 dice for health and transformation manipulation spells, +2 dice for sea spirits and ship (hearth) spirits', disadvantages: 'A Sea shaman must receive suitable payment for all services. Very proud — must make a Willpower (6) Test to avoid answering any slight or insult in kind.' },
    'Sea King':      { environment: 'Anywhere near the sea', advantages: '+2 dice for manipulation spells, +2 dice for sea spirits', disadvantages: '-1 die for combat spells. Sea King shamans suffer from the Sea Legs Flaw without compensating Edges.' },
    'Seductress':    { environment: 'Urban', advantages: '+2 dice for illusion and control manipulation spells, +2 dice for spirits of man', disadvantages: 'Must have minimum Charisma of 6. Must make a Willpower (6) Test to avoid indulging when a vice or corruption is available.' },
    'Shark':         { environment: 'On or by the sea', advantages: '+2 dice for combat and detection spells, +2 dice for sea spirits', disadvantages: 'Shark shamans go berserk in combat when wounded or when they kill an opponent, similar to Bear shamans.' },
    'Siren':         { environment: 'Sea', advantages: '+2 dice for illusion and control manipulation spells, +2 dice for sea spirits', disadvantages: 'Must have minimum Charisma of 6. Receive a +1 spellcasting modifier when attacked by more than one foe.' },
    'Sky Father':    { environment: 'Anywhere under the open sky', advantages: '+2 dice for detection and manipulation spells, +2 dice for storm spirits', disadvantages: '+2 to all target numbers if the shaman is entrapped or bound in any way.' },
    'Snake':         { environment: 'Anywhere on land', advantages: '+2 dice for detection, health and illusion spells. As a wilderness totem, +2 dice for a spirit of the land. As an urban totem, +2 dice for a spirit of man (shaman\'s choice).', disadvantages: '-1 die for all spells cast during combat.' },
    'Spider':        { environment: 'The quiet, dark places into which others seldom look', advantages: '+2 dice for illusion spells, +1 die for all nature spirits', disadvantages: '+2 to all magical target numbers in the open. +1 to all target numbers if Spider shaman does not have sufficient time to plan.' },
    'Stag':          { environment: 'Forest', advantages: '+2 dice for health and illusion spells, +2 dice for forest spirits', disadvantages: '-1 die for manipulation spells.' },
    'Stream':        { environment: 'Near the shores of a river or stream', advantages: '+2 dice for health spells, +2 dice for river spirits', disadvantages: '-1 die for combat spells.' },
    'Sun':           { environment: 'Anywhere under the open sky', advantages: '+2 dice for combat, detection and health spells. +2 dice for any spirit while in direct sunlight.', disadvantages: '+2 to all Conjuring target numbers at night. A Sun shaman must have a minimum Charisma of 4.' },
    'Thunderbird':   { environment: 'Under the open sky', advantages: '+2 dice for combat and detection spells, +2 dice for storm spirits', disadvantages: '-1 die for all magical tests while not under open sky. Thunderbird shamans are very moody and subject to bouts of savage fury like Shark shamans.' },
    'Trickster':     { environment: 'Anywhere', advantages: 'None', disadvantages: 'None' },
    'Turtle':        { environment: 'On or near water', advantages: '+2 dice for illusion spells, +2 dice for one spirit of the waters (shaman\'s choice)', disadvantages: '-2 dice for combat spells.' },
    'Unicorn':       { environment: 'Forest', advantages: '+2 dice for health and illusion spells, +2 dice for spirits of the land. Gains Aura Reading Skill for free at ½ starting Intelligence.', disadvantages: 'Double all Essence losses from cyberware.' },
    'Whale':         { environment: 'On or near the sea', advantages: '+2 dice for combat spells, +2 dice for sea spirits', disadvantages: '-1 die for illusion spells.' },
    'Wild Huntsman': { environment: 'Forest, mountains or plains', advantages: '+2 dice for detection and illusion spells, +2 dice for storm spirits', disadvantages: 'Wild Huntsman shamans can go berserk in combat in the same way as Bear shamans.' },
    'Wind':          { environment: 'Anywhere under the open sky', advantages: '+2 dice for detection spells, +2 dice for spirits of the sky', disadvantages: '+2 to all magical target numbers while not under the open sky.' },
    'Wise Warrior':  { environment: 'Urban', advantages: '+2 dice for combat and detection spells, +2 dice for resisting all damaging spells', disadvantages: '-1 die for illusion spells.' },
    'Wolf':          { environment: 'Forest, prairie or mountains', advantages: '+2 dice for combat and detection spells, +2 dice for forest, prairie or mountain spirits (shaman\'s choice)', disadvantages: 'Wolf shamans can go berserk in combat, similar to Bear shamans.' },
    'Wyrm':          { environment: 'Mountains', advantages: '+2 dice for health and manipulation spells, +2 dice for mountain spirits', disadvantages: 'Wyrm shamans must make a Willpower (6) Test to quit a task. They must also sleep an average of seventy hours a week.' },
  },

  magicLoaData: {
    'Agwe':     { environment: 'Anywhere', advantages: '+2 dice for illusion spells', disadvantages: '-1 die for combat spells.' },
    'Azaca':    { environment: 'Anywhere', advantages: '+2 dice for health spells', disadvantages: 'A houngan of Azaca must make a Willpower (6) Test to avoid taking impulsive actions.' },
    'Damballah':{ environment: 'Anywhere', advantages: '+2 dice for detection and manipulation spells', disadvantages: 'A houngan of Damballah must make a successful Willpower (6) Test to reveal a particularly good piece of information.' },
    'Erzulie':  { environment: 'Anywhere', advantages: '+2 dice for illusion and control manipulation spells', disadvantages: 'A houngan of Erzulie must maintain at least a Middle Lifestyle. They suffer +1 to all magical target numbers while unkempt or less than stylish.' },
    'Ghede':    { environment: 'Anywhere', advantages: '+2 dice for health and manipulation spells', disadvantages: 'A houngan of Ghede must make a Willpower (6) Test to avoid playing a trick in an inappropriate situation.' },
    'Legba':    { environment: 'Anywhere', advantages: '+2 dice for detection and manipulation spells', disadvantages: '-1 die for combat spells. Houngans of Legba must have a minimum Charisma of 4.' },
    'Obatala':  { environment: 'Anywhere', advantages: '+2 dice for detection, health and control manipulation spells', disadvantages: 'Houngans of Obatala cannot cast combat spells. They suffer +2 to all magical target numbers when not wearing at least one article of white clothing.' },
    'Ogoun':    { environment: 'Anywhere', advantages: '+2 dice for combat spells', disadvantages: '-1 die for illusion spells. Houngans of Ogoun must make a Willpower (6) Test to back down from any insult to their honor or prowess.' },
    'Shango':   { environment: 'Anywhere', advantages: '+3 dice for Fire and Lightning elemental manipulation spells', disadvantages: 'Houngans of Shango may go berserk in combat, in the same way as Bear shamans.' },
  },

  magicElementData: {
    'Earth': { environment: 'Anywhere', advantages: '+2 dice for manipulation spells and earth elementals', disadvantages: '-1 die for detection spells and air elementals.' },
    'Air':   { environment: 'Anywhere', advantages: '+2 dice for detection spells and air elementals', disadvantages: '-1 die for manipulation spells and earth elementals.' },
    'Fire':  { environment: 'Anywhere', advantages: '+2 dice for combat spells and fire elementals', disadvantages: '-1 die for illusion spells and water elementals.' },
    'Water': { environment: 'Anywhere', advantages: '+2 dice for illusion spells and water elementals', disadvantages: '-1 die for combat spells and fire elementals.' },
  },

  skills:                    SR3ESkills,
  getSkillCategories,
  getSkillsForCategory,
  getLinkedAttributeForSkill,
  getLinkedAttributeForCategory,
  getFullSkillName,
  getSpecializationsForSkill,
  skillTypeForCategory,

  // ── Programming Agents ──────────────────────────────────────────────────────
  agentSkillCategories: [
    'Biotech',
    'Build/Repair',
    'Electronics',
    'Etiquette',
    'Gunnery',
    'Hacking',
    'Instruction',
    'Knowledge',
    'Language',
    'Negotiation',
    'Pilot [Vehicle]',
  ],

  agentUtilities: [
    { name: 'Analyze',                                  multiplier: 3  },
    { name: 'Armor',                                    multiplier: 3  },
    { name: 'Attack: Light (Overload)',                 multiplier: 2  },
    { name: 'Attack: Moderate (Overload)',              multiplier: 3  },
    { name: 'Attack: Severe (Overload)',                multiplier: 4  },
    { name: 'Attack: Deadly (Overload)',                multiplier: 5  },
    { name: 'Attack: Nosebleed — Light (Biofeedback)',  multiplier: 5  },
    { name: 'Attack: Blackout — Moderate (Biofeedback)',multiplier: 10 },
    { name: 'Attack: Killjoy — Severe (Biofeedback)',   multiplier: 15 },
    { name: 'Attack: Black Hammer — Deadly (Biofeedback)', multiplier: 20 },
    { name: 'Decrypt',                                  multiplier: 4  },
    { name: 'Encrypt',                                  multiplier: 3  },
    { name: 'Exploit',                                  multiplier: 5  },
    { name: 'Jamboree',                                 multiplier: 1  },
    { name: 'Kill Switch',                              multiplier: 5  },
    { name: 'Lock-On',                                  multiplier: 6  },
    { name: 'Medic',                                    multiplier: 4  },
    { name: 'Saboteur',                                 multiplier: 4  },
    { name: 'Shield',                                   multiplier: 3  },
    { name: 'Signal Booster',                           multiplier: 1  },
    { name: 'Sleaze',                                   multiplier: 4  },
    { name: 'Slow',                                     multiplier: 4  },
    { name: 'Smoke Screen',                             multiplier: 4  },
    { name: 'Snoop',                                    multiplier: 3  },
  ],

  agentSpecialAbilities: [
    { name: 'Authenticate',             multiplier: 3 },
    { name: 'Corrupt and Burn',         multiplier: 5 },
    { name: 'Corruption',               multiplier: 3 },
    { name: 'Erosion: Flux Rating',     multiplier: 3 },
    { name: 'Erosion: MPCP',            multiplier: 5 },
    { name: 'Guardian',                 multiplier: 1 },
    { name: 'Infiltration: Memory Lock',multiplier: 5 },
    { name: 'Infiltration: Report',     multiplier: 3 },
    { name: 'Instance',                 multiplier: 2 },
    { name: 'Respawn',                  multiplier: 8 },
  ],
};

/**
 * Frames and agents (Shadowrun Matrix p.88–90). Per kind: size multiplier, Persona Points and Frame
 * Points per point of core rating, the most a programmer's Computer (Programming) skill allows for
 * the core, and the most Initiative dice in total.
 */
export const ORTHO_FRAME_KINDS = {
  dumb:  { label: 'Dumb frame',  mult: 3,  personaPer: 1, framePer: 2, coreCap: s => s * 2,              maxDice: 0, pilot: false, hackPool: false },
  smart: { label: 'Smart frame', mult: 6,  personaPer: 1, framePer: 4, coreCap: s => Math.floor(s * 1.5), maxDice: 4, pilot: true,  hackPool: false },
  agent: { label: 'Agent',       mult: 10, personaPer: 2, framePer: 6, coreCap: s => s,                  maxDice: 5, pilot: true,  hackPool: true },
  // Otaku sprites (MTX 141–142) and daemons (Daemon Summoning echo, MTX 145): persona points also
  // buy the five channels, no channel above the otaku's own, and they carry complex forms.
  sprite: { label: 'Sprite', mult: 5,  personaPer: 3, framePer: 4, coreCap: s => s, maxDice: 4, pilot: true, hackPool: false, otaku: true },
  daemon: { label: 'Daemon', mult: 10, personaPer: 5, framePer: 6, coreCap: s => s, maxDice: 5, pilot: true, hackPool: true,  otaku: true },
};

/** The five otaku channels, one per subsystem (MTX 136, 139). */
export const ORTHO_CHANNELS = ['access', 'control', 'index', 'files', 'slave'];

/**
 * Check a frame or agent's design against Designing Frames and Agents (MTX 89–90) and work out what
 * it runs with. Returns the point budgets, Reaction (= core rating; dumb frames use their
 * controller's), Initiative dice (1 + extra), Hacking Pool (agents only, = core rating), the frame
 * core's size (core² × multiplier, Program Size Table MTX 78), the Utility Payload used, the
 * Programming Test to load the utilities (TN = average rating rounded up, base time average² × 2
 * days, MTX 90) and a list of warnings. Nothing here blocks: the GM decides.
 */
export function orthoFrameCheck({ kind = 'smart', core = 1, persona = {}, pilot = 0, extraInitDice = 0,
                                   payload = 0, designerSkill = 0, utilities = [],
                                   channels = {}, otakuChannels = null } = {}) {
  const k = ORTHO_FRAME_KINDS[kind] ?? ORTHO_FRAME_KINDS.smart;
  const w = [];
  const attrs = ['bod', 'evasion', 'masking', 'sensor'].map(a => [a, Math.max(0, parseInt(persona[a]) || 0)]);
  const chans = k.otaku ? ORTHO_CHANNELS.map(c => [c, Math.max(0, parseInt(channels[c]) || 0)]) : [];
  const personaPts  = core * k.personaPer;
  const personaUsed = attrs.reduce((s, [, v]) => s + v, 0) + chans.reduce((s, [, v]) => s + v, 0);
  const framePts    = core * k.framePer;
  const frameUsed   = (k.pilot ? pilot * 2 : 0) + (k.maxDice ? extraInitDice * 3 : 0) + payload;
  const initDice    = k.maxDice ? 1 + extraInitDice : 0;
  const ratings     = utilities.map(u => Math.max(0, parseInt(u.rating) || 0));
  const payloadUsed = ratings.reduce((s, r) => s + r, 0);
  const avg         = ratings.length ? Math.ceil(payloadUsed / ratings.length) : 0;

  if (designerSkill > 0 && core > k.coreCap(designerSkill))
    w.push(`Core rating ${core} is over the ${k.coreCap(designerSkill)} a Computer (Programming) ${designerSkill} allows for a ${k.label.toLowerCase()} (MTX 89).`);
  if (personaUsed > personaPts) w.push(k.otaku
    ? `Persona attributes and channels total ${personaUsed}: only ${personaPts} Persona Points (MTX ${kind === 'daemon' ? 145 : 141}).`
    : `Persona attributes total ${personaUsed}: only ${personaPts} Persona Points (MTX 89).`);
  if (otakuChannels) for (const [c, v] of chans) {
    const own = Math.max(0, parseInt(otakuChannels[c]) || 0);
    if (v > own) w.push(`${c[0].toUpperCase()}${c.slice(1)} channel ${v} is over the otaku's own ${own} (MTX 141).`);
  }
  for (const [a, v] of attrs) if (v > core) w.push(`${a[0].toUpperCase()}${a.slice(1)} ${v} is over the core rating ${core} (MTX 89).`);
  if (frameUsed > framePts) w.push(`Frame Points spent ${frameUsed}: only ${framePts} (MTX 89–90).`);
  if (!k.pilot && pilot > 0) w.push('Dumb frames have no Pilot rating (MTX 88, 90).');
  if (k.pilot && pilot < 1) w.push('Smart frames and agents need a Pilot rating of at least 1 (MTX 90).');
  if (k.pilot && pilot > core) w.push(`Pilot ${pilot} is over the core rating ${core} (MTX 90).`);
  if (k.pilot && designerSkill > 0 && pilot > designerSkill) w.push(`Pilot ${pilot} is over the programmer's Computer (Programming) ${designerSkill} (MTX 90).`);
  if (!k.maxDice && extraInitDice > 0) w.push('Dumb frames use their controller\'s Initiative: no extra dice (MTX 88).');
  if (k.maxDice && initDice > k.maxDice) w.push(`${initDice}D6 Initiative is over the ${k.maxDice}D6 ${{ agent: 'an agent', sprite: 'a sprite', daemon: 'a daemon' }[kind] ?? 'a smart frame'} may have (MTX ${{ sprite: 141, daemon: 145 }[kind] ?? 90}).`);
  if (k.otaku) {
    if (payloadUsed > payload) w.push(`Complex forms total rating ${payloadUsed}: complex-form payload is ${payload} (MTX 141).`);
  } else {
    if (payloadUsed > payload) w.push(`Utilities total rating ${payloadUsed}: Utility Payload is ${payload} (MTX 88).`);
    if (ratings.some(r => r > core)) w.push(`No utility may be rated higher than the core rating ${core} (MTX 88).`);
  }

  return {
    kind, label: k.label, personaPts, personaUsed, framePts, frameUsed,
    reaction: k.maxDice ? core : null, initDice, hackPool: k.hackPool ? core : 0,
    size: core * core * k.mult, mult: k.mult, payloadUsed,
    loadTN: avg, loadDays: avg * avg * 2, warnings: w,
  };
}

/**
 * IC constructs (Shadowrun Matrix p.91–92): the core follows the frame-core rules except that its
 * rating may not exceed the host's Security Value, its size multiplier is 3, its IC Payload is
 * core × 2 (the IC programs' ratings added up), and its Hacking Pool is set by the security code
 * (Blue 0, Green 1, Orange 2, Red 3). The programs it carries can't have options of their own, and
 * a construct can't carry another construct.
 */
export function orthoConstructCheck({ core = 1, sv = 0, code = 'Green', programs = [] } = {}) {
  const list    = programs.filter(p => p?.name);
  const payload = core * 2;
  const used    = list.reduce((n, p) => n + Math.max(0, parseInt(p.rating) || 0), 0);
  const w = [];
  if (sv > 0 && core > sv) w.push(`Core rating ${core} is over the host's Security Value ${sv} (MTX 91).`);
  if (used > payload) w.push(`IC programs total rating ${used}: IC Payload is ${payload} (core × 2, MTX 91).`);
  if (list.some(p => /construct/i.test(p.name))) w.push('A construct carries IC programs, not other constructs (MTX 91).');
  if (!list.length) w.push('No IC programs loaded (MTX 91).');
  return { payload, used, hackPool: { Blue: 0, Green: 1, Orange: 2, Red: 3 }[code] ?? 0,
           size: core * core * 3, warnings: w };
}

/**
 * Worms (Shadowrun Matrix p.92–94): reactive viruses that infect a cyberterminal's MPCP. Size
 * multipliers and what each does once it's in.
 */
export const ORTHO_WORMS = {
  Crashworm: { mult: 2, effect: 'Each time a utility runs: worm rating against the utility\'s rating (+ its crashguard); a success sends the utility to the Glitch Table (MTX 82, 93).' },
  Dataworm:  { mult: 3, effect: 'Logs everything the persona does. On each grid logon, 1D6: on a 1 it sends a report, and the user gets a Sensor (4 + worm rating) Test to notice it (MTX 93).' },
  Deathworm: { mult: 2, effect: 'Every test the persona makes, attacks and resistance included, is + rating ÷ 2 (round down) TN (MTX 93).' },
  Spawnworm: { mult: 2, effect: 'Drains the highest-rated running utility by its net successes at the end of every Combat Turn until it crashes, then the next (MTX 93–94).' },
  Ringworm:  { mult: 2, effect: 'Alters the icon\'s look; its successes against the icon rating set how much (MTX 94).' },
  Tapeworm:  { mult: 2, effect: 'Each finished download: worm rating against the MPCP; a success corrupts the file (MTX 94).' },
};

/** Target-number modifier from deathworms: rating ÷ 2, rounded down, for each (MTX 93). */
export function orthoDeathwormMod(worms = []) {
  return worms.filter(w => w?.type === 'Deathworm').reduce((n, w) => n + Math.floor((parseInt(w.rating) || 0) / 2), 0);
}

/**
 * Otaku echoes (Echoes Table, MTX 145): incremental echoes can be taken again and again, static ones
 * once (Resonance Link may be taken more than once, one companion each time).
 */
export const ORTHO_ECHOES = {
  incremental: [
    { key: 'io',        label: 'Improved I/O Speed', note: '+100 Mp, up to Intelligence × 200 Mp' },
    { key: 'hardening', label: 'Improved Hardening', note: '+1, up to Willpower' },
    { key: 'mpcp',      label: 'Improved MPCP',      note: '+1, up to Intelligence × 2' },
    { key: 'bod',       label: 'Improved Persona: Bod',     note: '+1, up to MPCP × 1.5' },
    { key: 'evasion',   label: 'Improved Persona: Evasion', note: '+1, up to MPCP × 1.5' },
    { key: 'masking',   label: 'Improved Persona: Masking', note: '+1, up to MPCP × 1.5' },
    { key: 'sensor',    label: 'Improved Persona: Sensor',  note: '+1, up to MPCP × 1.5' },
    { key: 'reaction',  label: 'Improved Reaction',  note: '+1 Matrix Reaction, up to MPCP × 1.5' },
  ],
  static: [
    { key: 'daemon',     label: 'Daemon Summoning', note: 'create daemons (MTX 145)' },
    { key: 'ghosting',   label: 'Ghosting',         note: 'Detection Factor +1' },
    { key: 'sortilage',  label: 'Info Sortilage',   note: 'needs the Info Sortilage skill' },
    { key: 'neurofilter', label: 'Neurofilter',     note: 'works as an ICCM filter' },
    { key: 'overclock',  label: 'Overclock',        note: '+1D6 Matrix Initiative (5D6)' },
    { key: 'link',       label: 'Resonance Link',   note: 'one companion each time', count: true },
    { key: 'switch',     label: 'Switch',           note: 'reallocate persona attributes' },
    { key: 'traceroute', label: 'Traceroute',       note: 'MPCP (8) Test to find a person' },
  ],
};

/**
 * The otaku's living persona (Living Persona Table, MTX 137) with the incremental echoes added
 * (MTX 144–145): MPCP ⌈(INT + WIL + CHA) ÷ 3⌉, Bod = WIL, Evasion = INT, Masking ⌈(WIL + CHA) ÷ 2⌉,
 * Sensor = INT, Matrix Reaction = INT, 4D6 Initiative (5D6 with Overclock), Hardening ⌈WIL ÷ 2⌉,
 * I/O Speed = INT × 100 Mp. An echo can't take a rating past its limit: the excess is lost and
 * listed in the warnings.
 */
export function orthoLivingPersona({ int = 0, wil = 0, cha = 0, echoes = {} } = {}) {
  const e = k => Math.max(0, parseInt(echoes?.[k]) || 0);
  const w = [];
  const capped = (label, base, add, cap) => {
    const want = base + add;
    const lim  = Math.max(base, cap);
    if (want > lim) w.push(`${label} ${want} is over its limit ${lim}: the extra echo does nothing (MTX 144–145).`);
    return Math.min(want, lim);
  };
  const mpcp = capped('MPCP', Math.ceil((int + wil + cha) / 3), e('mpcp'), int * 2);
  const pcap = Math.floor(mpcp * 1.5);
  return {
    mpcp,
    bod:       capped('Bod',     wil,                       e('bod'),     pcap),
    evasion:   capped('Evasion', int,                       e('evasion'), pcap),
    masking:   capped('Masking', Math.ceil((wil + cha) / 2), e('masking'), pcap),
    sensor:    capped('Sensor',  int,                       e('sensor'),  pcap),
    reaction:  capped('Matrix Reaction', int,               e('reaction'), pcap),
    hardening: capped('Hardening', Math.ceil(wil / 2),      e('hardening'), wil),
    ioSpeed:   capped('I/O Speed', int * 100,               e('io') * 100, int * 200),
    initDice:  echoes?.overclock ? 5 : 4,
    warnings:  w,
  };
}

/** Karma for a submersion dive to the given grade: grade × 2 + 10 (MTX 143). */
export function orthoSubmersionCost(grade) { return Math.max(1, parseInt(grade) || 1) * 2 + 10; }

/** The annual Fading Test from age 21 (MTX 146): grade + 1 dice against 5 + 1 per year past 21. */
export function orthoFadingTest(grade, age) {
  return { dice: Math.max(0, parseInt(grade) || 0) + 1, tn: 5 + Math.max(0, (parseInt(age) || 0) - 21) };
}

/* ------------------------------------------------------------------ */
/*  Matrix data searches (MTX 129–131) — Search Test Table, MTX 131.  */
/*  Book rules from the Matrix sourcebook; offered in both rulesets.  */
/* ------------------------------------------------------------------ */

/** Search types: base TN, base time (hours, from the dice rolled) and hourly cost. */
export const MATRIX_SEARCH_TYPES = {
  simple:   { label: 'Simple',   tn: 4, time: 'd1h',  timeLabel: '1D6 hours',    cost: 0 },
  standard: { label: 'Standard', tn: 5, time: 'd2h',  timeLabel: '2D6 hours',    cost: 10 },
  detailed: { label: 'Detailed', tn: 8, time: 'd1/2', timeLabel: '1D6 ÷ 2 days', cost: 25 },
};

/** The Sample Databases (MTX 131–132) and their search modifiers. */
export const MATRIX_SAMPLE_DATABASES = [
  { name: 'Federal Election Commission',         mod: -1 },
  { name: 'Department of Motor Vehicles (state)', mod: 1 },
  { name: 'Department of Corrections (county)',   mod: 3 },
  { name: 'Building Permits (city)',              mod: 0 },
  { name: 'Intel-XS (consumer records)',          mod: -1 },
  { name: 'NewsNet Morgue (media)',               mod: 2 },
  { name: 'Lone Star Criminal Archives',          mod: 1 },
  { name: 'Memory Well (Matrix records)',         mod: 2 },
  { name: 'Dun & Bradstreet\'s Index (business)', mod: 0 },
  { name: 'Nanonet Journal Archives (science)',   mod: -1 },
  { name: 'Business Thaumaturgy Datanet',         mod: 1 },
];

/** Search Results (MTX 131), by the successes kept for information. */
export const MATRIX_SEARCH_RESULTS = [
  '',
  'General info: not quite what was wanted, but a lead for another search',
  'The basic data wanted',
  'More details, perhaps including a new lead',
  'The full details, plus another lead or two',
  'All the juicy bits wanted, plus some that weren\'t expected',
];

/**
 * Search Test target number (MTX 131). `o` = { type, knowledge (0 | '3-5' | '6+'), lowProfile,
 * extraSearches, computer ('deck' | 'terminal' | 'tortoise'), coldAsist, init4d6, area
 * ('specific' | 'general'), dbMod, browse6, contact, etiquette5, grids, assist ('' | 'dumb' |
 * 'smart' | 'agent'), assistBrowse6, assistCore6, other }. Returns { tn, mods: [[label, n]] }.
 */
export function matrixSearchTN(o = {}) {
  const t = MATRIX_SEARCH_TYPES[o.type] ?? MATRIX_SEARCH_TYPES.simple;
  const mods = [];
  const add = (label, n) => { if (n) mods.push([label, n]); };
  add('Knowledge skill 3–5', o.knowledge === '3-5' ? -1 : 0);
  add('Knowledge skill 6+',  o.knowledge === '6+' ? -2 : 0);
  add('Low profile',          o.lowProfile ? 2 : 0);
  add('Simultaneous searches', Math.max(0, o.extraSearches ?? 0));
  add('Tortoise (terminal) mode', o.computer === 'tortoise' ? 2 : 0);
  add('Cold ASIST',           o.coldAsist ? 1 : 0);
  add('Matrix Initiative +4D6 or more', o.init4d6 ? -1 : 0);
  if (o.area === 'specific') {
    add('Database search modifier', o.dbMod ?? 0);
    add('Browse utility 6+', o.browse6 ? -1 : 0);
  } else {
    add('Database / data haven contact', o.contact ? -2 : 0);
    add('Etiquette (Matrix) 5+', o.etiquette5 ? -1 : 0);
    add('More than one grid', Math.max(0, (o.grids ?? 1) - 1));
  }
  add('Dumb frame', o.assist === 'dumb' ? -1 : 0);
  add('Smart frame', o.assist === 'smart' ? -2 : 0);
  add('Agent', o.assist === 'agent' ? -3 : 0);
  if (o.assist) {
    add('Assistant\'s browse 6+', o.assistBrowse6 ? -1 : 0);
    add('Assistant\'s core 6+', (o.assistCore6 && o.assist !== 'dumb') ? -1 : 0);
  }
  add('Other', o.other ?? 0);
  const tn = Math.max(2, t.tn + mods.reduce((s, [, n]) => s + n, 0));
  return { tn, mods };
}

/**
 * Search base time in hours (MTX 130–131): `dice` are the d6 faces rolled for the type
 * (1 for simple and detailed, 2 for standard). A cyberterminal with Response Increase 1 or
 * less doubles it; tortoise mode triples it.
 */
export function matrixSearchHours(type, dice, computer = 'deck') {
  const sum = dice.reduce((s, d) => s + d, 0);
  const base = type === 'detailed' ? sum * 12 : sum;   // 1D6 ÷ 2 days = 1D6 × 12 hours
  return base * ({ deck: 1, terminal: 2, tortoise: 3 }[computer] ?? 1);
}

/**
 * Ways to spend a Search Test's successes (MTX 130): each success past the first goes either to
 * information or to dividing the time. Returns [{ result, info, divide, hours }] for every split.
 */
export function matrixSearchSplits(successes, hours) {
  if (successes < 1) return [];
  const out = [];
  for (let k = 0; k < successes; k++) {
    const info = successes - k;
    out.push({ info, divide: k, hours: k ? Math.round((hours / k) * 10) / 10 : hours,
      result: MATRIX_SEARCH_RESULTS[Math.min(5, info)] });
  }
  return out;
}

/** Most searches at once: half Intelligence, rounded up (MTX 130). */
export function matrixSearchMax(int) { return Math.ceil((int ?? 0) / 2); }
