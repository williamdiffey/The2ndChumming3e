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
