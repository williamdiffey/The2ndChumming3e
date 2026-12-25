/**
 * Layer 2 harness: runs the real system in a real Foundry, driven through Chromium.
 *
 * Each run copies this system (not your worlds) into a temporary data folder, creates an empty
 * world "sr3e-e2e" with a password-free Gamemaster, starts Foundry from the installed app on a
 * spare port and logs in with Playwright. Nothing in your real Foundry data is read or changed,
 * except your licence file, which is copied so the server will start.
 *
 * Needs Playwright's browser once: `npx playwright-core install chromium-headless-shell`.
 *
 * Environment:
 *   FOUNDRY_APP   path to Foundry's resources/app folder (default: the macOS app)
 *   SR3E_E2E_URL  use an already-running test server instead of starting one
 *   SR3E_HEADED=1 show the browser window
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const SYSTEM_DIR  = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FOUNDRY_APP = process.env.FOUNDRY_APP ?? '/Applications/Foundry Virtual Tabletop.app/Contents/Resources/app';
const USER_DATA   = path.join(os.homedir(), 'Library/Application Support/FoundryVTT');
const DATA_DIR    = path.join(os.tmpdir(), 'sr3e-e2e');
const PORT        = 30013;
const SCREENS     = path.join(SYSTEM_DIR, 'tests/e2e/screenshots');

/** Console errors that are known and unrelated to the system under test. */
const IGNORED_CONSOLE = [
  /Failed to load resource/,                 // 404s are reported separately by url
  /showNewWorldTour/,                        // Foundry's own tour pans the (disabled) canvas
  /reading 'cycleTokens'/,                   // Foundry's Actor._onUpdate on a player client, when
                                             // ownership changes and the canvas is disabled
];

let server = null;
let browser = null;
let shared = null;
let currentTest = 'login';
/** Label errors with the test that was running (call from a beforeEach). */
export function setCurrentTest(name) { currentTest = name; }

// If the test process dies, don't leave Foundry running.
process.on('exit', () => {
  try { if (server?.exitCode === null) server.kill('SIGTERM'); } catch {}
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(130));

function copySystem() {
  fs.rmSync(DATA_DIR, { recursive: true, force: true });
  const sysDest = path.join(DATA_DIR, 'Data/systems/The2ndChumming3e');
  fs.mkdirSync(sysDest, { recursive: true });
  fs.mkdirSync(path.join(DATA_DIR, 'Config'), { recursive: true });
  fs.copyFileSync(path.join(USER_DATA, 'Config/license.json'), path.join(DATA_DIR, 'Config/license.json'));
  const skip = new Set(['node_modules', 'rules pdfs', 'tests', 'rawdata']);
  for (const entry of fs.readdirSync(SYSTEM_DIR)) {
    if (skip.has(entry) || entry.startsWith('.')) continue;
    fs.cpSync(path.join(SYSTEM_DIR, entry), path.join(sysDest, entry), { recursive: true });
  }
  const sys = JSON.parse(fs.readFileSync(path.join(SYSTEM_DIR, 'system.json'), 'utf8'));
  const worldDir = path.join(DATA_DIR, 'Data/worlds/sr3e-e2e');
  fs.mkdirSync(worldDir, { recursive: true });
  // The world must name the running Foundry version or Foundry refuses to auto-launch it.
  const core = JSON.parse(fs.readFileSync(path.join(FOUNDRY_APP, 'package.json'), 'utf8')).version;
  fs.writeFileSync(path.join(worldDir, 'world.json'), JSON.stringify({
    id: 'sr3e-e2e', title: 'SR3E automated tests', system: sys.id, version: '1.0.0',
    compatibility: { minimum: core.split('.')[0], verified: core }, coreVersion: core, systemVersion: sys.version,
  }, null, 2));
}

async function startServer() {
  try {
    await fetch(`http://localhost:${PORT}/`);
    throw new Error(`Port ${PORT} is already in use: is an earlier test server still running?`);
  } catch (err) { if (err.message.startsWith('Port')) throw err; }
  copySystem();
  const log = fs.openSync(path.join(DATA_DIR, 'server.log'), 'w');
  server = spawn(process.execPath, [
    'main.mjs', `--dataPath=${DATA_DIR}`, `--port=${PORT}`, '--noupnp', '--noupdate', '--world=sr3e-e2e',
  ], { cwd: FOUNDRY_APP, stdio: ['ignore', log, log] });
  const started = Date.now();
  while (Date.now() - started < 90_000) {
    const text = fs.readFileSync(path.join(DATA_DIR, 'server.log'), 'utf8');
    if (text.includes('Server started and listening')) {
      // Joining straight away fails while Foundry is still working out its network addresses.
      await new Promise(r => setTimeout(r, 4000));
      return `http://localhost:${PORT}`;
    }
    if (server.exitCode !== null) throw new Error(`Foundry exited early:\n${text.slice(-2000)}`);
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('Foundry did not start within 90 s');
}

/** Code installed in the page once the game is ready: dice rigging and small helpers. */
function installPageHelpers() {
  const T = window.__t = { dice: [], rolled: 0 };
  // Rig the system's dice: while T.dice has faces, each d6 the system rolls takes the next one.
  const wrap = (obj, name) => {
    const orig = obj[name];
    obj[name] = function (...args) {
      const real = Math.random;
      Math.random = () => {
        if (!T.dice.length) return real();
        T.rolled++;
        return (T.dice.shift() - 0.5) / 6;
      };
      try { return orig.apply(this, args); } finally { Math.random = real; }
    };
  };
  const A = game.sr3e.SR3EActor;
  wrap(A.prototype, '_rollWave');
  if (A.prototype._freshKarmaDie) wrap(A.prototype, '_freshKarmaDie');
  // The Surprise Test draws its own d6s from CONFIG.Dice.randomUniform.
  const Sp = game.sr3e.SR3ESurprise;
  if (Sp?._d6) {
    const orig = Sp._d6.bind(Sp);
    Sp._d6 = () => { if (!T.dice.length) return orig(); T.rolled++; return T.dice.shift(); };
  }
  // Orthodox one-off d6s (a dataworm's logon roll) come from SR3EActor._orthoD6.
  if (A._orthoD6) {
    const origD6 = A._orthoD6.bind(A);
    A._orthoD6 = () => { if (!T.dice.length) return origD6(); T.rolled++; return T.dice.shift(); };
  }
  T.rig = faces => { T.dice.push(...faces); };
  // Record notifications (warnings carry the rule page references).
  T.notes = [];
  for (const kind of ['warn', 'info', 'error']) {
    const orig = ui.notifications[kind].bind(ui.notifications);
    ui.notifications[kind] = (msg, ...rest) => { T.notes.push({ kind, msg: String(msg) }); return orig(msg, ...rest); };
  }
  T.left = () => T.dice.length;
  T.lastMessage = () => {
    const m = game.messages.contents.at(-1);
    return m ? { id: m.id, content: m.content, flags: m.flags } : null;
  };
  T.messageCount = () => game.messages.size;
  T.text = html => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };
}

/**
 * Start (or reuse) the server and a GM browser page. Returns { page, url, errors, screenshot }.
 * `errors` collects page console errors and failed requests not on the ignore list.
 */
export function openGM() {
  shared ??= launch();
  return shared;
}

async function launch() {
  const url = process.env.SR3E_E2E_URL ?? await startServer();
  // Playwright's own Chromium (`npx playwright-core install chromium-headless-shell`). The
  // installed Google Chrome quits after ~30 s (its updater), so it can't be used here.
  browser = await chromium.launch({ headless: !process.env.SR3E_HEADED });
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  // No game canvas: these tests drive sheets, dialogs and chat, and software-rendering the
  // canvas in a headless browser makes everything crawl. (Foundry's "Disable Game Canvas".)
  if (!process.env.SR3E_CANVAS) await page.addInitScript(() => localStorage.setItem('core.noCanvas', 'true'));
  const errors = [];
  watchErrors(page, errors, '');
  page.on('crash', () => console.error('SR3E e2e: the browser page crashed'));
  page.on('close', () => process.env.SR3E_DEBUG && console.error('SR3E e2e: page closed'));
  browser.on('disconnected', () => process.env.SR3E_DEBUG && console.error('SR3E e2e: browser disconnected'));
  if (process.env.SR3E_DEBUG) page.on('console', m => console.error('PAGE', m.type(), m.text().slice(0, 200)));
  // Foundry can fail the first join while it is still working out its network addresses, so
  // retry the join a few times.
  await join(page, url, os => os.find(o => /gamemaster/i.test(o.textContent))?.value);
  errors.length = 0;   // errors from failed join attempts don't count
  await page.evaluate(installPageHelpers);
  // Close the startup notifications and any sheet that auto-opened.
  await page.evaluate(() => { for (const app of foundry.applications.instances.values()) if (app.id !== 'sidebar') app.options?.classes?.includes('sheet') && app.close(); });
  fs.mkdirSync(SCREENS, { recursive: true });
  const screenshot = name => page.screenshot({ path: path.join(SCREENS, `${name}.png`) });
  return { page, url, errors, screenshot };
}

/** Record console errors, page errors and 404s of `page` in `errors`. */
function watchErrors(page, errors, label) {
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (!IGNORED_CONSOLE.some(re => re.test(text))) errors.push(`${label}${text.slice(0, 500)}`);
  });
  page.on('pageerror', e => {
    const text = `${label}[${currentTest}] pageerror: ${e.message} @ ${(e.stack ?? '').split('\n').slice(1, 4).map(l => l.trim()).join(' < ')}`;
    if (!IGNORED_CONSOLE.some(re => re.test(text))) errors.push(text);
  });
  page.on('response', r => {
    if (r.status() === 404) errors.push(`${label}404 ${r.url()}`);
  });
}

/** Log in on the join page as user id `pick` (or the id `pick(options)` returns); retries. */
async function join(page, url, pick) {
  for (let attempt = 1; ; attempt++) {
    try {
      await page.goto(`${url}/join`);
      await page.waitForSelector('select[name="userid"]', { timeout: 30_000 });
      const id = typeof pick === 'string' ? pick : await page.$$eval('select[name="userid"] option', pick);
      await page.selectOption('select[name="userid"]', id);
      await page.click('button[name="join"]');
      await page.waitForFunction(() => window.game?.ready && window.game.sr3e, null, { timeout: 20_000 });
      return;
    } catch (err) {
      if (attempt >= 4) throw err;
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

/**
 * A second browser, logged in as a Player user called `name` (created if needed). Errors on it
 * count like the GM's. Returns { page, userId }; close it with page.context().close().
 */
export async function openPlayer(gmPage, name = 'Player') {
  const { url, errors } = await openGM();
  const userId = await gmPage.evaluate(async n =>
    (game.users.getName(n) ?? await User.create({ name: n, role: CONST.USER_ROLES.PLAYER })).id, name);
  const ctx  = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();
  if (!process.env.SR3E_CANVAS) await page.addInitScript(() => localStorage.setItem('core.noCanvas', 'true'));
  const n0 = errors.length;
  watchErrors(page, errors, `[player ${name}] `);
  await join(page, url, userId);
  errors.splice(n0);   // errors from failed join attempts don't count
  await page.evaluate(installPageHelpers);
  return { page, userId };
}

export async function closeAll() {
  await browser?.close().catch(() => {});
  if (server && server.exitCode === null) {
    server.kill('SIGTERM');
    await new Promise(r => server.once('exit', r));
  }
  shared = null; browser = null; server = null;
}

/* ------------------------------------------------------------------ */
/*  Page helpers used by the specs                                     */
/* ------------------------------------------------------------------ */

/** Create a world actor from plain data (plus embedded items) and return its id. */
export async function createActor(page, data) {
  return page.evaluate(async d => {
    const actor = await Actor.create(d, { renderSheet: false });
    return actor.id;
  }, data);
}

/**
 * Switch the Matrix ruleset ('defragged' | 'orthodox') and reload the page, since the host and
 * IC sheets are chosen at startup. Re-installs the dice rig and notification recorder.
 */
export async function setMatrixRuleset(page, ruleset) {
  await page.evaluate(r => game.settings.set('The2ndChumming3e', 'matrixRuleset', r), ruleset);
  await page.reload();
  await page.waitForFunction(() => window.game?.ready && window.game.sr3e, null, { timeout: 30_000 });
  await page.evaluate(installPageHelpers);
  await page.evaluate(() => { window.__t.welcomed = true; });
  await page.evaluate(() => { for (const app of foundry.applications.instances.values()) if (app.id !== 'sidebar') app.options?.classes?.includes('sheet') && app.close(); });
}

/** Delete every actor, chat message and combat, so each spec starts clean. */
export async function resetWorld(page) {
  await page.evaluate(async () => {
    for (const app of [...foundry.applications.instances.values()]) {
      if (app instanceof foundry.applications.api.DialogV2 || app.document) await app.close();
    }
    await Actor.deleteDocuments(game.actors.map(a => a.id));
    // Foundry posts its welcome messages a moment after login; let them arrive before clearing.
    if (!window.__t.welcomed) { await new Promise(r => setTimeout(r, 1500)); window.__t.welcomed = true; }
    // Let any chat pop-up finish animating in first: Foundry throws if its card is deleted
    // mid-animation (a test that ends on one card while the next is still posting).
    for (let i = 0; i < 40; i++) {
      await new Promise(r => setTimeout(r, 50));
      const pop = document.querySelector('#chat-notifications');
      if (!pop?.querySelector('.spacer, .message[hidden]')) break;
    }
    await new Promise(r => setTimeout(r, 300));
    await ChatMessage.deleteDocuments(game.messages.map(m => m.id));
    await Combat.deleteDocuments(game.combats.map(c => c.id));
    window.__t.dice.length = 0;
    window.__t.notes.length = 0;
    game.sr3e.SR3EActor._physicalIntent = false;
  });
}

/** Rig the next d6 rolls the system makes. */
export async function rig(page, faces) {
  await page.evaluate(f => window.__t.rig(f), faces);
}

/** The open dialog whose window title matches `title`. Waits for it. */
export async function dialog(page, title, { timeout = 10_000 } = {}) {
  const loc = page.locator('.application.dialog').filter({
    has: page.locator('.window-title', { hasText: title }),
  }).last();
  await loc.waitFor({ state: 'visible', timeout });
  return loc;
}

/** Click a dialog footer button by its label. */
export async function press(dlg, label) {
  await dlg.locator('footer button, .form-footer button').filter({ hasText: label }).first().click();
}

/** Wait until there are more than `count` chat messages; return the newest one's text and id. */
export async function nextMessage(page, count, { timeout = 15_000 } = {}) {
  await page.waitForFunction(c => game.messages.size > c, count, { timeout });
  return page.evaluate(() => {
    const m = game.messages.contents.at(-1);
    return { id: m.id, text: window.__t.text(m.content), html: m.content, flags: m.flags };
  });
}

/** All chat messages since `count`, oldest first. */
export async function messagesSince(page, count) {
  return page.evaluate(c => game.messages.contents.slice(c).map(m =>
    ({ id: m.id, text: window.__t.text(m.content), html: m.content, flags: m.flags })), count);
}

export async function messageCount(page) {
  return page.evaluate(() => game.messages.size);
}

/** Click a button inside a chat message in the sidebar chat log. */
export async function clickInMessage(page, messageId, selector) {
  await page.evaluate(() => ui.sidebar?.changeTab?.('chat', 'primary'));
  // The chat log may be scrolled or collapsed in a headless window: send the click to the button.
  const btn = page.locator(`#chat [data-message-id="${messageId}"] ${selector}`).first();
  await btn.waitFor({ state: 'attached', timeout: 10_000 });
  await btn.dispatchEvent('click');
}

/** Open an actor's sheet and return a locator for it. */
export async function openSheet(page, actorId) {
  await page.evaluate(id => game.actors.get(id).sheet.render(true), actorId);
  const sheet = page.locator(`.application.sheet[id*="${actorId}"]`).first();
  await sheet.waitFor({ state: 'visible', timeout: 10_000 });
  return sheet;
}

/** Notifications shown since the last resetWorld()/clearNotes(): [{ kind, msg }]. */
export async function notes(page) {
  return page.evaluate(() => window.__t.notes.slice());
}
export async function clearNotes(page) {
  await page.evaluate(() => { window.__t.notes.length = 0; });
}

/** Faces for `n` dice where the first `hits` succeed (5s) and the rest fail (2s), for TNs 3–5. */
export function faces(n, hits) {
  return Array.from({ length: n }, (_, i) => (i < hits ? 5 : 2));
}

/** Start an action in the page without waiting for it (it will wait on dialogs). */
export async function start(page, fn, ...args) {
  // A scripted action starts without a click, so clear any Shift-click left from an earlier step.
  await page.evaluate(([src, a]) => {
    if (game.sr3e?.SR3EActor) game.sr3e.SR3EActor._physicalIntent = false;
    (0, eval)(`(${src})`)(...a);
  }, [fn.toString(), args]);
}

/** Wait for a chat message (newer than index `after`) whose HTML matches `re`; return it. */
export async function waitForMessage(page, re, { after = 0, timeout = 15_000 } = {}) {
  const handle = await page.waitForFunction(([src, flags, a]) => {
    const rx = new RegExp(src, flags);
    const m = game.messages.contents.slice(a).find(x => rx.test(x.content));
    return m ? { id: m.id, text: window.__t.text(m.content), html: m.content, flags: m.flags } : null;
  }, [re.source, re.flags, after], { timeout });
  return handle.jsonValue();
}

/**
 * Call a static chat-button handler (e.g. 'SR3EActor.handleAssignDamage') with a detached button
 * carrying `payload`, as if the button on a card had been clicked. Does not await the handler
 * (it may open a dialog); returns once it has started.
 */
export async function pressHandler(page, handler, payload) {
  await page.evaluate(([h, p]) => {
    const [cls, fn] = h.split('.');
    const btn = document.createElement('button');
    btn.dataset.payload = JSON.stringify(p);
    window.__t.handlerDone = false;
    Promise.resolve(game.sr3e[cls][fn](btn)).finally(() => { window.__t.handlerDone = true; });
  }, [handler, payload]);
}

/** Wait for the handler started by pressHandler to finish. */
export async function handlerDone(page, timeout = 10_000) {
  await page.waitForFunction(() => window.__t.handlerDone, null, { timeout });
}

/** An actor's data, read in the page. */
export async function actorData(page, id, fn) {
  return page.evaluate(([i, f]) => (new Function('a', `return (${f})(a)`))(game.actors.get(i)), [id, fn.toString()]);
}
