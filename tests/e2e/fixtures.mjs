// The standard test actors from TESTING.md, created fresh in the test world.
import { createActor } from './harness.mjs';

const attrs = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { base: v }]));

/** Human. QUI 5, INT 5, WIL 4 (Combat Pool 7). Pistols 4 (Ares Predator +1). Ares Predator 9M SA. */
export async function makeShooter(page, { karma = 0, extraItems = [] } = {}) {
  return createActor(page, {
    name: 'Shooter', type: 'character',
    system: {
      attributes: attrs({ body: 4, quickness: 5, strength: 3, charisma: 3, intelligence: 5, willpower: 4 }),
      karmaPool: karma,
    },
    items: [
      { name: 'Pistols', type: 'skill', system: { rating: 4, category: 'Combat skills', linkedAttribute: 'quickness', specialisations: [{ name: 'Ares Predator', level: 1 }] } },
      { name: 'Ares Predator', type: 'firearm', system: { damage: '9M', category: 'HPist', mode: 'SA', ammunition: '15(c)', loadedRounds: 15, loadedAmmoType: 'regular' } },
      ...extraItems,
    ],
  });
}

/** Human. Body 4, QUI 4. Vest 5/3 equipped. */
export async function makeTarget(page, { name = 'Target', karma = 0, extra = {}, unarmed = 0 } = {}) {
  const id = await createActor(page, {
    name, type: 'character',
    system: { attributes: attrs({ body: 4, quickness: 4, strength: 3, charisma: 3, intelligence: 3, willpower: 3 }), karmaPool: karma, ...extra },
    items: [
      { name: 'Vest', type: 'armor', system: { ballistic: 5, impact: 3 } },
      ...(unarmed ? [{ name: 'Unarmed Combat', type: 'skill', system: { rating: unarmed, category: 'Combat skills', linkedAttribute: 'strength' } }] : []),
    ],
  });
  await page.evaluate(i => { const a = game.actors.get(i); return a.update({ 'system.equippedArmor': a.items.getName('Vest').id }); }, id);
  return id;
}

/** Human mage. INT 5, WIL 5, Magic 4, CHA 4. Sorcery 4, Conjuring 4. Manabolt and Flamethrower. */
export async function makeMage(page) {
  return createActor(page, {
    name: 'Mage', type: 'character',
    system: {
      attributes: attrs({ body: 3, quickness: 3, strength: 3, charisma: 4, intelligence: 5, willpower: 5, magic: 4 }),
      magicType: 'Full Magician',
    },
    items: [
      { name: 'Sorcery', type: 'skill', system: { rating: 4, category: 'Magical skills', linkedAttribute: 'willpower' } },
      { name: 'Conjuring', type: 'skill', system: { rating: 6, category: 'Magical skills', linkedAttribute: 'charisma' } },
      { name: 'Manabolt', type: 'spell', system: { category: 'Combat', type: 'Mana', target: 'W', range: 'LOS', duration: 'Instant', drain: '(DL)' } },
      { name: 'Flamethrower', type: 'spell', system: { category: 'Manipulation', type: 'Physical', target: '4', range: 'LOS', duration: 'Instant', drain: '(DL+1)', elemental: true } },
    ],
  });
}

/** Human with a club (reach 1) and Clubs 4. */
export async function makeBrawler(page, { name = 'Brawler', karma = 0 } = {}) {
  const id = await createActor(page, {
    name, type: 'character',
    system: { attributes: attrs({ body: 4, quickness: 4, strength: 5, charisma: 3, intelligence: 4, willpower: 4 }), karmaPool: karma },
    items: [
      { name: 'Clubs', type: 'skill', system: { rating: 4, category: 'Combat skills', linkedAttribute: 'strength' } },
      { name: 'Club', type: 'melee', system: { damage: '(STR+1)M', category: 'CLB', reach: 1 } },
    ],
  });
  await page.evaluate(i => { const a = game.actors.get(i); return a.update({ 'system.equippedMelee': a.items.getName('Club').id }); }, id);
  return id;
}

/** Human rigger. QUI 4, INT 6, WIL 4 (Reaction base 5, Combat Pool 7). VCR 1. Car 4, Gunnery 4. */
export async function makeRigger(page, { name = 'Rigger' } = {}) {
  return createActor(page, {
    name, type: 'character',
    system: { attributes: attrs({ body: 4, quickness: 4, strength: 3, charisma: 3, intelligence: 6, willpower: 4 }) },
    items: [
      { name: 'Car', type: 'skill', system: { rating: 4, category: 'Vehicle skills', linkedAttribute: 'reaction' } },
      { name: 'Gunnery', type: 'skill', system: { rating: 4, category: 'Combat skills', linkedAttribute: 'intelligence' } },
      { name: 'Vehicle Control Rig', type: 'cyberware', system: { rating: 1, essenceCost: 2 } },
    ],
  });
}

/** Car: Handling 4, Autonav 2, Body 3, Armor 3, Sensor 3, Sig 5, a 9M vehicle weapon. Driver = `driverId`. */
export async function makeCar(page, { name = 'Car', driverId = '', sig = 5 } = {}) {
  return createActor(page, {
    name, type: 'vehicle',
    system: {
      vehicleType: 'car', driverActorId: driverId,
      attributes: attrs({ handling: 4, autonav: 2, body: 3, armor: 3, sensor: 3, sig, pilot: 3, speed: 0 }),
    },
    items: [{ name: 'Car Gun', type: 'vehicleweapon', system: { damage: '9M' } }],
  });
}

/** Defragged host, System Rating `system` (Green, threshold 2). */
export async function makeHost(page, { name = 'Host', system = 6 } = {}) {
  return createActor(page, { name, type: 'host', system: { systemRating: system } });
}

/** Decker on `hostId` in `mode`. INT 6. Cybercombat `cc` (0 = none), Body 4. */
export async function makeDecker(page, { name = 'Decker', hostId = '', mode = 'VR-Cold', cc = 4 } = {}) {
  return createActor(page, {
    name, type: 'character',
    system: {
      attributes: attrs({ body: 4, quickness: 4, strength: 3, charisma: 3, intelligence: 6, willpower: 4 }),
      activeHostId: hostId, matrixUserMode: mode,
    },
    items: cc ? [{ name: 'Cybercombat', type: 'skill', system: { rating: cc, category: 'Technical skills', linkedAttribute: 'intelligence' } }] : [],
  });
}
