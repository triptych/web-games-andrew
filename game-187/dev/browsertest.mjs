/**
 * browsertest.mjs — Aetherial Genesis in real Chromium.
 *
 * desktop (1280x760): the title with no errors and the ← Games link on top → New World → the intro narration (Enter)
 *   → genesis: a real click paints a tile, a tap on a feature tool and the map places it, Inspire and Next through the
 *   three steps → night: a real click catches a mote for double, N skips to morning → the ElevenLabs clips decode and
 *   the music plays → a recruit by click, his voice line as a dialogue → a raid by real keys (1 attacks, Enter picks a
 *   target, 5 calls Divine Intervention) to the result and Continue → Save & Quit → Continue restores the morning →
 *   the bot plays the whole game to the victory screen.
 * phones (touch only, real taps) at 390x844 and 844x390: taps through the title and the narration, paints by tap,
 *   catches a mote by tap, the panel and the canvas fit, every control is at least 44 px, a battle command by tap and
 *   a target tapped on the canvas, no sideways scroll.
 * nostorage: localStorage throws; the game still boots and plays to the first fight.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8187          # from the REPO ROOT
 *   node game-187/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8187), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8187';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({
        executablePath: process.env.PW_CHROMIUM_PATH || undefined,
        args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { if (!sessionStorage.getItem('bt-fresh')) { localStorage.clear(); sessionStorage.setItem('bt-fresh', '1'); } } catch { /* */ }
        window.confirm = () => true;
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-187/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__ag && __ag.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e || e.disabled) return false; e.click(); return true; }, sel);
const visible = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && !e.closest('[hidden]') && e.getClientRects().length > 0; })()`;
const backLinkOk = (page) => Q(page, () => {
    const a = document.getElementById('back-link');
    if (!a || a.getAttribute('href') !== '../index.html') return false;
    const r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 0 && r.top >= 0 && (top === a || a.contains(top));
});
const noHScroll = (page) => Q(page, () => document.documentElement.scrollWidth <= innerWidth + 1);
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
/** Client px of a map tile's centre. */
const tileAt = (page, x, y) => Q(page, ([x, y]) => { const r = document.getElementById('view').getBoundingClientRect(); const p = __ag.view.map.toScreen(x + 0.5, y + 0.5); return { x: r.left + p.x, y: r.top + p.y }; }, [x, y]);
/** Client px of the newest mote. */
const moteAt = (page) => Q(page, () => {
    const m = __ag.G.motes.filter((x) => x.age > 0.2).at(-1);
    if (!m) return null;
    const r = document.getElementById('view').getBoundingClientRect(); const p = __ag.view.map.toScreen(m.x, m.y);
    return { x: r.left + p.x, y: r.top + p.y, id: m.id };
});
/** Client px of a foe's chest in a fight. */
const foeAt = (page, i) => Q(page, (i) => { const r = document.getElementById('view').getBoundingClientRect(); const F = __ag.view.fight; const a = F.aim('e', i); return { x: r.left + a.x * F.s, y: r.top + a.y * F.s }; }, i);
/** An empty plains tile, for painting. */
const anyTile = (page, biome) => Q(page, (b) => { const T = __ag.G.map.tiles; for (let i = 0; i < T.length; i++) if (T[i] === b && !__ag.G.map.feat[i] && !(i % 16 === __ag.SHRINE.x && Math.floor(i / 16) === __ag.SHRINE.y)) return { x: i % 16, y: Math.floor(i / 16) }; return null; }, biome);
const dialogsAway = async (page, key = 'Enter') => {
    for (let n = 0; n < 12 && await Q(page, () => __ag.ui.dialogOpen()); n++) { await page.keyboard.press(key); await page.waitForTimeout(60); }
};
const tapDialogsAway = async (page) => {
    for (let n = 0; n < 12 && await Q(page, () => __ag.ui.dialogOpen()); n++) {
        const r = await Q(page, () => { const b = document.getElementById('dialog').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
        await page.touchscreen.tap(r.x, r.y);
        await page.waitForTimeout(60);
    }
};
const smallControls = (page) => Q(page, () => {
    const bad = [];
    for (const b of document.querySelectorAll('#panel button, #hud button, .screen:not([hidden]) button')) {
        if (b.closest('[hidden]') || !b.getClientRects().length) continue;
        const r = b.getBoundingClientRect();
        if (r.height < 43.5 || r.width < 43.5) bad.push(`${b.textContent.trim().slice(0, 20)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return bad;
});
const fits = (page) => Q(page, () => {
    const inV = (el) => { const r = el.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; };
    return inV(document.getElementById('view')) && inV(document.getElementById('panel'));
});

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280x760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    await shot(page, 'desktop-title');
    await page.click('#title-menu [data-act="new"]');   // a real gesture: it starts the audio
    await until(page, () => __ag.mode === 'play' && __ag.G.phase === 'genesis', 'New World starts genesis');
    await until(page, visible('#dialog'), 'the narrator speaks the intro');
    await until(page, () => Object.keys(__ag.audio.buffers).length >= 57, 'all 24 ElevenLabs effects and 33 voice lines decode', 30000);
    await dialogsAway(page);
    check(!(await Q(page, () => __ag.ui.dialogOpen())), 'Enter closes the narration');

    // genesis: paint by a real click, the threshold, the step buttons
    check(await Q(page, () => document.querySelector('[data-a="next"]').disabled), 'Next is locked before the threshold');
    const t0 = await tileAt(page, 2, 2);
    await page.mouse.click(t0.x, t0.y);
    check(await Q(page, () => __ag.G.map.tiles[2 * 16 + 2] === 2), 'a click paints plains');
    await page.click('[data-a="tool"][data-id="forest"]');
    const a = await tileAt(page, 3, 3), b = await tileAt(page, 6, 3);
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 8 }); await page.mouse.up();
    check(await Q(page, () => [3, 4, 5, 6].every((x) => __ag.G.map.tiles[3 * 16 + x] === 3)), 'a drag paints a row of forest');
    await shot(page, 'desktop-genesis');
    await page.click('[data-a="inspire"]');
    await until(page, () => !document.querySelector('[data-a="next"]').disabled, 'Inspire fills the void and opens step 2');
    await page.click('[data-a="next"]');
    await until(page, () => __ag.G.gstep === 2, 'step 2: flora and fauna');
    await page.click('[data-a="tool"][data-id="tree"]');
    const pl = await anyTile(page, 2);
    const tp = await tileAt(page, pl.x, pl.y);
    await page.mouse.click(tp.x, tp.y);
    check(await Q(page, ([x, y]) => __ag.G.map.feat[y * 16 + x] === 'tree', [pl.x, pl.y]), 'a click plants an ancient tree');
    await page.click('[data-a="inspire"]');
    await page.click('[data-a="next"]');
    await until(page, () => __ag.G.gstep === 3, 'step 3: the first mortals');
    await dialogsAway(page);
    await page.click('[data-a="inspire"]');
    await until(page, () => __ag.G.villages.length === 2, 'Inspire places two villages');
    await page.click('[data-a="next"]');
    await until(page, () => __ag.G.phase === 'night', 'the first night falls');
    await dialogsAway(page);

    // night: catch a mote by a real click
    await until(page, () => __ag.G.motes.some((m) => m.age > 0.2), 'motes rise from the villages');
    const clicked0 = await Q(page, () => __ag.G.stats.clicked);
    for (let k = 0; k < 6 && (await Q(page, () => __ag.G.stats.clicked)) === clicked0; k++) {
        const m = await moteAt(page);
        if (m) await page.mouse.click(m.x, m.y);
        await page.waitForTimeout(80);
    }
    check(await Q(page, (c) => __ag.G.stats.clicked > c, clicked0), 'a click catches a mote');
    await shot(page, 'desktop-night');
    await page.keyboard.press('KeyN');
    await until(page, () => __ag.G.phase === 'morning', 'N skips to the morning');
    await until(page, () => { const t = __ag.audio.tracks.morning; return t && !t.paused && t.currentTime > 0.3; }, 'the ElevenLabs morning theme is playing', 20000);
    await dialogsAway(page);

    // morning: recruit by click
    await page.click('[data-a="grant"]:has-text("Recruit")');
    await until(page, () => __ag.G.party.length === 1, 'Brannoc joins');
    await until(page, () => __ag.ui.dlg?.key === 'warrior-join', 'and speaks his line');
    await shot(page, 'desktop-morning');
    await dialogsAway(page);

    // a raid fought with real keys
    await Q(page, () => { __ag.G.faith = 200; __ag.fight(['shade_wolf', 'shade_wolf'], 'plains', 'raid'); });
    await until(page, () => __ag.G.phase === 'battle' && !__ag.busy && __ag.G.battle.await !== null, 'the fight waits for a command');
    await page.keyboard.press('Digit1');
    await until(page, visible('[data-a="target"]'), '1 asks for a target');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    if (!await until(page, () => __ag.busy || __ag.G.battle.result, 'Enter on a target attacks')) {
        console.log(await Q(page, () => JSON.stringify({ menu: __ag.ui.bm.menu, aw: __ag.G.battle.await, focus: document.activeElement?.dataset?.k })));
    }
    await until(page, () => (!__ag.busy && __ag.G.battle.await !== null) || __ag.G.battle.result, 'the next hero waits');
    await shot(page, 'desktop-battle');
    const f0 = await Q(page, () => __ag.G.faith);
    if (!(await Q(page, () => __ag.G.battle.result))) {
        await page.keyboard.press('Digit5');
        await until(page, (f) => __ag.G.faith < f || __ag.G.battle.result, '5 calls Divine Intervention', 10000, f0);
    }
    for (let n = 0; n < 60 && !(await Q(page, () => __ag.G.battle?.result && !__ag.busy)); n++) {
        if (await Q(page, () => !__ag.busy && __ag.G.battle.await !== null)) { await page.keyboard.press('Digit4'); }
        await page.waitForTimeout(150);
    }
    await until(page, visible('[data-a="continue"]'), 'the result window opens');
    await shot(page, 'desktop-result');
    await page.click('[data-a="continue"]');
    await until(page, () => __ag.G.phase === 'morning' && __ag.view.scene === 'map', 'Continue returns to the morning map');

    // save and continue
    const day = await Q(page, () => __ag.G.day);
    await page.click('#btn-menu');
    await until(page, visible('#pause'), 'the menu opens');
    await page.click('#pause-menu [data-act="quit"]');
    await until(page, () => __ag.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit shows Continue');
    await page.click('#btn-continue');
    await until(page, (d) => __ag.mode === 'play' && __ag.G.phase === 'morning' && __ag.G.day === d && __ag.G.party.length === 1, 'Continue restores the morning', 10000, day);

    // the whole game by the bot
    await Q(page, () => __ag.autoplay(true));
    for (let n = 0; n < 400 && !(await Q(page, () => __ag.G.result)); n++) await Q(page, () => __ag.ff(20));
    check(await Q(page, () => __ag.G.result === 'victory'), 'the bot wins the whole game');
    await until(page, visible('#won'), 'the victory screen opens', 30000);
    check(await Q(page, () => document.querySelectorAll('#won-stats > div').length === 8), 'with the world\'s story in numbers');
    await shot(page, 'desktop-victory');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}x${h} (touch)`);
    const page = await open({ width: w, height: h }, { touch: true });
    check(await backLinkOk(page), '← Games link is on top');
    const tapSel = async (sel) => { const r = await Q(page, (s) => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel); if (r) await page.touchscreen.tap(r.x, r.y); return !!r; };
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __ag.mode === 'play', 'a tap starts a new world');
    await tapDialogsAway(page);
    check(!(await Q(page, () => __ag.ui.dialogOpen())), 'taps page through the narration');
    check(await fits(page), 'the map and the panel fit the screen');
    const t0 = await tileAt(page, 8, 4);
    await page.touchscreen.tap(t0.x, t0.y);
    check(await Q(page, () => __ag.G.map.tiles[4 * 16 + 8] === 2), 'a tap paints plains');
    check((await smallControls(page)).length === 0, `every control is at least 44 px ${(await smallControls(page)).join(', ')}`);
    await shot(page, `phone-${w}-genesis`);
    for (let s = 0; s < 3; s++) {
        await tapSel('[data-a="inspire"]');
        await page.waitForTimeout(100);
        await tapSel('[data-a="next"]');
        await page.waitForTimeout(150);
        await tapDialogsAway(page);
    }
    await until(page, () => __ag.G.phase === 'night', 'taps through creation to the night');
    await until(page, () => __ag.G.motes.some((m) => m.age > 0.2), 'motes rise');
    const c0 = await Q(page, () => __ag.G.stats.clicked);
    for (let k = 0; k < 8 && (await Q(page, () => __ag.G.stats.clicked)) === c0; k++) {
        const m = await moteAt(page);
        if (m) await page.touchscreen.tap(m.x, m.y);
        await page.waitForTimeout(80);
    }
    check(await Q(page, (c) => __ag.G.stats.clicked > c, c0), 'a tap catches a mote');
    await shot(page, `phone-${w}-night`);
    await tapSel('[data-a="dawn"]');
    await until(page, () => __ag.G.phase === 'morning', 'Skip to Morning by tap');
    await tapDialogsAway(page);
    check((await smallControls(page)).length === 0, `morning controls are at least 44 px ${(await smallControls(page)).join(', ')}`);
    await shot(page, `phone-${w}-morning`);
    await Q(page, () => { __ag.G.faith = 200; __ag.fight(['shade_wolf', 'chaos_imp'], 'plains', 'raid'); });
    await until(page, () => __ag.G.phase === 'battle' && !__ag.busy && __ag.G.battle.await !== null, 'a fight waits for a command');
    check(await fits(page), 'the battle and its commands fit');
    await tapSel('[data-c="attack"]');
    await until(page, visible('[data-a="target"]'), 'Attack by tap asks for a target');
    const fp = await foeAt(page, 1);
    const hp1 = await Q(page, () => __ag.G.battle.foes[1].hp);
    await page.touchscreen.tap(fp.x, fp.y);
    await until(page, (h) => __ag.G.battle.foes[1].hp < h || __ag.G.battle.result, 'a foe tapped on the field is struck', 10000, hp1);
    await shot(page, `phone-${w}-battle`);
    check(await noHScroll(page), 'no sideways scroll');
    reportErrors(`phone ${w}x${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== nostorage');
    const page = await open({ width: 1024, height: 700 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __ag.mode === 'play', 'starts with storage blocked');
    await Q(page, () => { __ag.autoplay(true); });
    for (let n = 0; n < 40 && !(await Q(page, () => __ag.seen.battle)); n++) await Q(page, () => __ag.ff(10));
    check(await Q(page, () => __ag.seen.dawn > 0 && __ag.seen.battle > 0), 'plays through nights, mornings and a fight');
    reportErrors('nostorage');
}

if (want('desktop')) await desktop();
if (want('phones')) { await phone(390, 844); await phone(844, 390); }
if (want('nostorage')) await nostorage();
if (browser) await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nall browser checks passed');
process.exit(fails ? 1 : 0);
