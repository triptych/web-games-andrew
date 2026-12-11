/**
 * browsertest.mjs — the real game in real Chromium.
 *
 * assets (Node, no browser): every @bg, @cg, floor backdrop, portrait look, slide painting, music track, effect and
 *   recorded line the scripts name has its file, in every size the stage can ask for.
 * desktop (1280×760): the title and the ← Games link → New Game → a typed name → real keys advance the prologue
 *   (the name is in the text) and pick a choice → the tower → a click on a contraption → its intro → real mouse
 *   clicks on the board (at the cells the Hint button shows) solve it → the spellbook lists it → Escape menu →
 *   Save & Quit → Continue restores it → the bot plays to the end and the ending screen shows.
 * phones (touch only, real touches): 390×844 at 3× pixel density and 844×390: taps through the title, the name,
 *   the dialogue and a choice; the tower's controls are ≥ 44 px and on screen; no sideways scroll; a tapped
 *   contraption is solved by tapping the board; at 3× the backdrop is the 3840 painting and the board's
 *   backing store is 3× its CSS size (crisp); a portrait on stage is at least 800 px wide.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8170          # from the REPO ROOT
 *   node game-170/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8170), ONLY=assets,desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES, CHATS, DREAMS } from '../js/sim/data/story.js';
import { FLOORS } from '../js/sim/data/world.js';
import { LEVELS } from '../js/sim/data/levels.js';
import { NIGHTS_A } from '../js/sim/data/nights-a.js';
import { NIGHTS_B } from '../js/sim/data/nights-b.js';
import { parseLine } from '../js/sim/scene.js';
import { WIDE, POR, LOOKS } from '../js/view/stage.js';
import { MUSIC, SFX } from '../js/audio.js';
import { voiceKey } from '../js/voice-key.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.join(HERE, '..');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8170';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };

// ======================================================================
function assets() {
    console.log('\n== assets');
    const lines = [];
    const walk = (v) => {
        if (typeof v === 'string') lines.push(v);
        else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === 'object') { if (v.choice) return; Object.values(v).forEach(walk); }
    };
    walk([SCENES, CHATS, DREAMS, NIGHTS_A, NIGHTS_B]);
    const bgs = new Set(['title', 'hearth', 'dawn', ...Object.values(FLOORS).map((f) => f.bg)]);
    const cgs = new Set();
    const looks = new Set();
    let voiced = 0;
    const missing = [];
    for (const s of lines) {
        if (typeof s !== 'string' || !/^(@|\w+(\.\w+)?\*?: )/.test(s)) continue;
        const L = parseLine(s);
        if (L.kind === 'dir' && L.cmd === 'bg') bgs.add(L.arg);
        if (L.kind === 'dir' && L.cmd === 'cg' && L.arg) cgs.add(L.arg);
        if (L.kind === 'dir' && L.cmd === 'show') { const [id, e] = L.arg.split(' ')[0].split('.'); looks.add(`${id}.${e || 'neutral'}`); }
        if (L.kind === 'say' && L.who !== 'n' && L.who !== 'you') looks.add(`${L.who}.${L.expr}`);
        if (L.kind === 'say' && L.voiced) {
            voiced++;
            const f = `audio/voice/${voiceKey(L.who, L.text)}.mp3`;
            if (!fs.existsSync(path.join(GAME, f))) missing.push(f);
        }
    }
    for (const id of bgs) for (const w of WIDE) if (!fs.existsSync(path.join(GAME, `art/bg/${id}-${w}.webp`))) missing.push(`art/bg/${id}-${w}.webp`);
    for (const id of cgs) for (const w of WIDE) if (!fs.existsSync(path.join(GAME, `art/cg/${id}-${w}.webp`))) missing.push(`art/cg/${id}-${w}.webp`);
    for (const [who, list] of Object.entries(LOOKS)) for (const e of list) for (const w of POR) {
        const f = `art/por/${who}${e === 'neutral' ? '' : '-' + e}-${w}.webp`;
        if (!fs.existsSync(path.join(GAME, f))) missing.push(f);
    }
    const unknown = [...looks].filter((l) => !LOOKS[l.split('.')[0]]);
    for (const d of Object.values(LEVELS)) if (d.kind === 'slide' && !fs.existsSync(path.join(GAME, `art/slide/${d.art}.webp`))) missing.push(`art/slide/${d.art}.webp`);
    for (const m of MUSIC) if (!fs.existsSync(path.join(GAME, `audio/music/${m}.mp3`))) missing.push(`audio/music/${m}.mp3`);
    for (const s of SFX) if (!fs.existsSync(path.join(GAME, `audio/sfx/${s}.mp3`))) missing.push(`audio/sfx/${s}.mp3`);
    check(voiced >= 40, `${voiced} recorded lines found in the scripts`);
    check(!unknown.length, `every speaker on stage has a portrait (${looks.size} looks asked for)` + (unknown.length ? ': ' + unknown.join(' ') : ''));
    check(!missing.length, `every picture, track, effect and voice clip exists (${bgs.size} backdrops, ${cgs.size} CGs)`);
    for (const m of missing.slice(0, 10)) console.log('    missing', m);
}

// ======================================================================
async function open(viewport, { touch = false, nostorage = false, dpr = 1 } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { localStorage.clear(); } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => {
        const u = r.url();
        // a voice or music element that is switched off mid-load reports ERR_ABORTED; that is not a missing file
        if (u.includes('favicon') || (/\/audio\//.test(u) && /ABORTED/.test(r.failure()?.errorText || ''))) return;
        errors.push(`requestfailed: ${u} ${r.failure()?.errorText}`);
    });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-170/index.html?debug=1&fast=8`);
    await page.waitForFunction(() => window.__ta && __ta.mode === 'title', null, { timeout: 60000 });
    return page;
}

const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const backLinkOk = (page) => Q(page, () => {
    const a = document.getElementById('back-link');
    if (!a || a.getAttribute('href') !== '../index.html') return false;
    const r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 0 && r.top >= 0 && (top === a || a.contains(top));
});
const noHScroll = (page) => Q(page, () => document.documentElement.scrollWidth <= innerWidth + 1);
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };

/** Where on the page the board's current hint is: a cell, a lever half, a flask or a wheel half. */
const hintPoint = (page) => Q(page, () => {
    const B = __ta.board, h = B.hint, G = __ta.G, L = B.layout;
    if (!h || !L) return null;
    const r = document.getElementById('board').getBoundingClientRect();
    const c = h.c;
    let x, y;
    if (c.dir) {
        const d = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0], z: [0, 0] }[c.dir];
        x = L.ox + (G.pz.st.px + 0.5 + d[0]) * L.s; y = L.oy + (G.pz.st.py + 0.5 + d[1]) * L.s;
    } else if (c.i !== undefined) { const n = G.pz.st.n; x = L.ox + ((c.i % n) + 0.5) * L.s; y = L.oy + (((c.i / n) | 0) + 0.5) * L.s; }
    else if (c.b !== undefined && L.levers) { const b = L.levers[c.b]; x = b.x + b.w * (c.d > 0 ? 0.85 : 0.15); y = b.y + b.h / 2; }
    else if (c.a !== undefined) return { pour: [c.a, c.b], flasks: L.flasks.map((f) => r.left + f.x), y: r.top + L.base - 10 };
    else if (c.w !== undefined && L.wheels) { const w = L.wheels[c.w]; x = w.x + w.w / 2; y = w.y + w.h * (c.d > 0 ? 0.15 : 0.85); }
    else { x = L.ox + (c.x + 0.5) * L.s; y = L.oy + (c.y + 0.5) * L.s; }
    return { x: r.left + x, y: r.top + y };
});

/** Solve the open contraption by pressing Hint and pressing where it points, with the mouse or a finger. */
async function solveByHand(page, tap) {
    for (let k = 0; k < 120; k++) {
        if (await Q(page, () => __ta.G.mode !== 'puzzle')) return true;
        await Q(page, () => document.getElementById('pz-hint').click());
        await page.waitForTimeout(60);
        const p = await hintPoint(page);
        if (!p) return false;
        if (p.pour) { await tap(p.flasks[p.pour[0]], p.y); await tap(p.flasks[p.pour[1]], p.y); }
        else await tap(p.x, p.y);
        await page.waitForTimeout(40);
    }
    return Q(page, () => __ta.G.mode !== 'puzzle');
}

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => !document.getElementById('title').hidden), 'title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    check(await noHScroll(page), 'no sideways scroll');
    await until(page, () => [...document.querySelectorAll('#bg img.on')].some((i) => i.complete && i.naturalWidth >= 1280), 'the title painting is up');
    await shot(page, 'desktop-title');

    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => !document.getElementById('name').hidden, 'New Game asks for a name');
    await page.fill('#name-input', 'Morgan');
    await page.press('#name-input', 'Enter');
    await until(page, () => __ta.mode === 'scene' && !document.getElementById('vn').hidden, 'Enter wakes the apprentice into the prologue');
    let sawName = false;
    for (let i = 0; i < 40 && !(await Q(page, () => __ta.ui.line?.choice)); i++) {
        await page.keyboard.press('Space');
        await page.waitForTimeout(30);
        await page.keyboard.press('Space');
        // the backlog holds every line shown, so a fast typewriter can't hide the one with the name
        sawName ||= await Q(page, () => document.getElementById('vn-text').textContent.includes('Morgan')
            || __ta.ui.log.some((l) => l.text.includes('Morgan')));
    }
    check(sawName, 'the typed name appears in the dialogue');
    check(await Q(page, () => document.querySelectorAll('#vn-choices .choice').length === 2), 'the first choice shows two options');
    await shot(page, 'desktop-choice');
    await page.keyboard.press('Digit1');
    await until(page, () => __ta.seen.choose >= 1, 'the 1 key picks the first option');
    for (let i = 0; i < 40 && (await Q(page, () => __ta.mode === 'scene')); i++) { await page.keyboard.press('Space'); await page.waitForTimeout(25); }
    await until(page, () => __ta.mode === 'tower' && !document.getElementById('tower').hidden, 'the prologue ends in the tower');
    check(await Q(page, () => document.querySelectorAll('#nodes .node').length === 5), 'five contraptions on the floor');
    await shot(page, 'desktop-tower');

    await click(page, '#nodes .node.open');
    await until(page, () => __ta.mode === 'scene' && !document.getElementById('puzzle').hidden, 'a contraption opens with its intro over the board');
    for (let i = 0; i < 10 && (await Q(page, () => __ta.mode === 'scene')); i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(25); }
    await until(page, () => __ta.mode === 'puzzle', 'the intro gives way to the board');
    const ratio = await Q(page, () => { const c = document.getElementById('board'); return c.width / c.getBoundingClientRect().width; });
    check(Math.abs(ratio - 1) < 0.02, 'the board is drawn at device resolution');
    const ok = await solveByHand(page, (x, y) => page.mouse.click(x, y));
    check(ok && (await Q(page, () => __ta.G.solved.length === 1)), 'mouse clicks on the board solve it');
    for (let i = 0; i < 20 && (await Q(page, () => __ta.mode === 'scene')); i++) { await page.keyboard.press('Space'); await page.waitForTimeout(25); }
    await until(page, () => __ta.mode === 'tower', 'back in the tower after the outro');

    await page.keyboard.press('KeyB');
    await until(page, () => !document.getElementById('book').hidden && document.querySelectorAll('#book-body .spell').length === 1, 'B opens the spellbook with one spell in it');
    check(await Q(page, () => !document.querySelector('#book-body .spell').disabled), 'it can be replayed from the tower');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('book').hidden, 'Escape closes the spellbook');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape opens the menu');
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __ta.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, () => __ta.mode === 'tower' && __ta.G.solved.length === 1 && __ta.G.name === 'Morgan', 'Continue restores the saved game');

    await Q(page, () => __ta.run(40000));
    await until(page, () => __ta.G.over && !document.getElementById('end').hidden, 'the bot plays to the end and the ending screen shows', 60000);
    check(await Q(page, () => __ta.G.solved.length === 50), 'all fifty contraptions solved');
    await shot(page, 'desktop-end');
    await click(page, '#end-back');
    await until(page, () => __ta.mode === 'title' && document.getElementById('btn-continue').hidden, 'back to the title, and a finished game leaves no Continue');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h, dpr) {
    console.log(`\n== phone ${w}×${h} at ${dpr}× (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true, dpr });
    const tap = (x, y) => page.touchscreen.tap(x, y);
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); e?.scrollIntoView({ block: 'center' }); const b = e?.getBoundingClientRect(); return b && b.width && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await tap(r.x, r.y);
        return true;
    };

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => !document.getElementById('name').hidden, 'a tap on New Game asks for a name');
    await page.waitForTimeout(150);
    check(await Q(page, () => !document.getElementById('name').hidden), 'the name sheet stays open after the finger lifts');
    await tapSel('#name-go');
    await until(page, () => __ta.mode === 'scene', 'a tap on Wake up starts the prologue');
    for (let i = 0; i < 60 && (await Q(page, () => __ta.mode === 'scene')); i++) {
        if (await Q(page, () => !!__ta.ui.line?.choice)) await tapSel('#vn-choices .choice');
        else await tapSel('#vn-box');
        await page.waitForTimeout(25);
    }
    await until(page, () => __ta.mode === 'tower', 'taps carry the dialogue (and a choice) through to the tower');
    check(await noHScroll(page), 'no sideways scroll');
    const sizes = await Q(page, () => ['#btn-book', '#btn-menu', '#btn-up', '#btn-down', '#stairs-label', '#nodes .node'].map((s) => {
        const r = document.querySelector(s).getBoundingClientRect();
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 };
    }));
    for (const z of sizes) check(z.ok, `${z.s} is at least 44 px and on screen`);
    await shot(page, `phone-${w}x${h}-tower`);

    if (dpr >= 3) {
        await until(page, () => [...document.querySelectorAll('#bg img.on')].some((i) => /-3840\.webp$/.test(i.src) && i.complete), 'at 3× the backdrop is the 3840-wide painting');
    }
    await tapSel('#nodes .node.open');
    await until(page, () => __ta.mode === 'scene', 'a tap opens a contraption');
    for (let i = 0; i < 10 && (await Q(page, () => __ta.mode === 'scene')); i++) { await tapSel('#vn-box'); await page.waitForTimeout(25); }
    await until(page, () => __ta.mode === 'puzzle', 'taps carry its intro through to the board');
    const ratio = await Q(page, () => { const c = document.getElementById('board'); return c.width / c.getBoundingClientRect().width; });
    check(Math.abs(ratio - dpr) < 0.05, `the board's backing store is ${dpr}× its size (crisp)`);
    const tools = await Q(page, () => [...document.querySelectorAll('#pz-tools .btn')].every((b) => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.bottom <= innerHeight + 0.5 && r.right <= innerWidth + 0.5; }));
    check(tools, 'Undo, Reset, Hint and Leave are at least 44 px and on screen');
    await shot(page, `phone-${w}x${h}-board`);
    const ok = await solveByHand(page, tap);
    check(ok, 'taps on the board solve it');

    // someone on stage: the bot plays on until a guardian speaks
    await Q(page, () => { for (let i = 0; i < 4000; i++) { const G = __ta.G; if (G.mode === 'scene' && G.stage.actors.length && !G.scene.id.startsWith('pz:')) break; __ta.run(1); } });
    await until(page, () => [...document.querySelectorAll('.actor')].some((i) => i.complete && i.naturalWidth >= (devicePixelRatio >= 2 ? 800 : 480)), 'a portrait is on stage, sharp enough for this screen');
    await page.waitForTimeout(500);
    await shot(page, `phone-${w}x${h}-portrait`);
    check(await noHScroll(page), 'still no sideways scroll');
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await click(page, '#name-go');
    await until(page, () => __ta.mode === 'scene', 'boots and starts a game with localStorage throwing');
    await Q(page, () => __ta.run(300));
    check(await Q(page, () => __ta.G.solved.length > 3), 'and plays on');
    reportErrors('nostorage');
}

try {
    if (want('assets')) assets();
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844, 3); await phone(844, 390, 1); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
