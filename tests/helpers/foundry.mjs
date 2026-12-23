/**
 * Minimal stand-ins for the Foundry globals the system's modules touch when they load or when
 * their pure rules functions run. Import this BEFORE any system module (use `loadSystem()`).
 *
 * Nothing here talks to a real Foundry: chat messages, dialogs and notifications are recorded
 * in the exported arrays so a test can read what the player would have seen.
 */

export const notes   = { warn: [], info: [], error: [] };
export const dialogs = [];   // every DialogV2.wait() config, in order
export const chat    = [];   // every ChatMessage.create() payload, in order

/** A list that also answers Foundry's Collection lookups (get / contents). */
export class List extends Array {
  get(id) { return this.find(x => x?.id === id); }
  get contents() { return [...this]; }
}

class Doc {
  constructor(data = {}) {
    Object.assign(this, data);
    this.flags ??= {};
  }
  getFlag(scope, key) { return this.flags?.[scope]?.[key]; }
}

globalThis.Item   = class Item extends Doc {};
globalThis.Actor  = class Actor extends Doc {};
globalThis.Combat = class Combat extends Doc {};

const settings = new Map([
  ['trackAmmo', false],
  ['matrixRuleset', 'defragged'],
  ['initiativeMode', 'sr3'],
]);

globalThis.foundry = {
  applications: {
    api: {
      ApplicationV2: class {},
      HandlebarsApplicationMixin: c => c,
      DialogV2: {
        // Records the dialog; a test can set `dialogAnswer` to press a button.
        async wait(cfg) {
          dialogs.push(cfg);
          return dialogAnswer ? dialogAnswer(cfg) : null;
        },
        async confirm() { return true; },
        async prompt() { return null; },
      },
    },
    sheets: { ActorSheetV2: class {}, ItemSheetV2: class {} },
    ux: { TextEditor: { enrichHTML: async s => s } },
  },
  utils: {
    deepClone: o => structuredClone(o),
    mergeObject: (a, b) => Object.assign(a, b),
    randomID: () => Math.random().toString(36).slice(2, 18),
  },
};

let dialogAnswer = null;
/** Make the next dialogs answer with `fn(cfg)`; pass null to go back to "closed". */
export function answerDialogs(fn) { dialogAnswer = fn; }

globalThis.game = {
  settings: {
    get: (_ns, key) => settings.get(key),
    set: async (_ns, key, value) => settings.set(key, value),
    register() {},
  },
  actors: new List(),
  user:   { id: 'gm', isGM: true, targets: new Set() },
  users:  { activeGM: { isSelf: true } },
  i18n:   { localize: s => s, format: s => s },
};

globalThis.Hooks = { on() { return 0; }, once() { return 0; }, off() {}, call() {}, callAll() {} };
globalThis.ui = {
  notifications: {
    warn:  m => notes.warn.push(m),
    info:  m => notes.info.push(m),
    error: m => notes.error.push(m),
  },
};
globalThis.CONFIG = { statusEffects: [] };
globalThis.CONST  = { CHAT_MESSAGE_STYLES: { OTHER: 0 } };
globalThis.ChatMessage = {
  create: async data => { chat.push(data); return data; },
  getSpeaker: () => ({}),
};

/** Clear everything recorded so far. */
export function resetRecords() {
  notes.warn.length = notes.info.length = notes.error.length = 0;
  dialogs.length = 0;
  chat.length = 0;
  dialogAnswer = null;
  game.actors.length = 0;
}

/** Change a world setting for the rest of the test file. */
export function setSetting(key, value) { settings.set(key, value); }

/**
 * Load the system modules with the globals in place, and register them on game.sr3e the way
 * sr3e.js does. Returns the loaded modules.
 */
export async function loadSystem() {
  const config  = await import('../../scripts/config.js');
  const { SR3EItem }  = await import('../../scripts/documents/SR3EItem.js');
  const { SR3EActor } = await import('../../scripts/documents/SR3EActor.js');
  const { SR3ECombat } = await import('../../scripts/documents/SR3ECombat.js');
  const spirits = await import('../../scripts/documents/SR3ESpiritSummoning.js');
  const { SR3EActorSheet } = await import('../../scripts/sheets/SR3EActorSheet.js');
  game.sr3e = { SR3E: config.SR3E, SR3EItem, SR3EActor, SR3ECombat, isLiveActor: () => true };
  return { config, SR3E: config.SR3E, SR3EItem, SR3EActor, SR3ECombat, spirits, SR3EActorSheet };
}

/**
 * Run `fn` with Math.random rigged so the dice show `faces` in order (1–6 each).
 * Throws if the code rolls more dice than were supplied, so a test can't pass by accident.
 */
export function withDice(faces, fn) {
  const queue = [...faces];
  const real  = Math.random;
  Math.random = () => {
    if (!queue.length) throw new Error('Test rolled more dice than it supplied');
    return (queue.shift() - 0.5) / 6;
  };
  try { return fn(); }
  finally { Math.random = real; }
}

let _id = 0;
/** A skill item. `category` decides Active vs Knowledge, as in the system. */
export function skill(name, rating, { category = 'Combat skills', specs = [], skillType } = {}) {
  return new Item({
    id: `skill${++_id}`, type: 'skill', name,
    system: { rating, category, skillType, specialisations: specs },
  });
}

/** An item of any type: item('armor', 'Armor Jacket', { ballistic: 5, impact: 3 }). */
export function item(type, name, system = {}, extra = {}) {
  return new Item({ id: `item${++_id}`, type, name, system, ...extra });
}

/**
 * A character (or npc) built through the real SR3EActor class and prepared with the real
 * prepareDerivedData(). Attributes are given as plain numbers: { body: 5, quickness: 4, … }.
 */
export function makeActor(SR3EActor, { type = 'character', attrs = {}, system = {}, items = [], flags = {}, name = 'Test Runner' } = {}) {
  const attributes = {};
  for (const k of ['body', 'quickness', 'strength', 'charisma', 'intelligence', 'willpower', 'essence', 'magic']) {
    const v = attrs[k] ?? (k === 'essence' ? 6 : k === 'magic' ? 0 : 3);
    attributes[k] = { base: v, value: v };
  }
  attributes.reaction = { reactionBonus: 0, diceBonus: 0, override: false, ...(attrs.reaction ?? {}) };
  const actor = new SR3EActor({
    id: `actor${++_id}`, name, type, flags,
    items: List.from(items),
    system: {
      attributes,
      wounds: { stun: { value: 0, max: 10 }, physical: { value: 0, max: 10 }, overflow: { value: 0 } },
      ...system,
    },
  });
  actor.prepareDerivedData();
  game.actors.push(actor);
  return actor;
}
