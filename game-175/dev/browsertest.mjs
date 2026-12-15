/**
 * browsertest.mjs — MIDWAY MORTIS in real Chromium.
 *
 * desktop (1280×760): boots to the title with no errors, the ← Games link on top, the fonts, every sound effect
 *   loads → New Game plays Madame Zola's intro (Space moves it on, she speaks, Skip ends it) → the first show,
 *   with the HUD and the show music → the arrow keys walk the lantern, Space dodges → the machine drops creeps
 *   onto the tray and they sprout legs → Escape pauses and the game stops → Settings opens on top of Pause and
 *   Escape closes it from a slider → Space presses the focused Resume → Save & Quit → Continue restores the show →
 *   a cleared show opens Madame Zola's shop, a node click selects and a second click learns → Next show → losing
 *   the lantern shows the dead sheet, "Light it again" replays the show → the Ringmaster's show → he falls, the
 *   ending story over its picture, the ending sheet, no save left behind → back to the title.
 * phones (touch only, real touches) at 390×844 and 844×390: How to Play keeps Got it on screen however long it
 *   is, a tap starts the game, the whole field is on screen, DODGE and ❚❚ are ≥ 44 px, on screen and uncovered, a
 *   thumb on the stick walks the lantern, DODGE dodges, ❚❚ pauses and stays paused after the finger lifts, the
 *   skill tree's charms are ≥ 44 px and its Next show button is on screen.
 * nostorage: localStorage throws; the game still boots, plays and can't save.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8175          # from the REPO ROOT
 *   node game-175/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8175), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8175';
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
        else try { localStorage.clear(); } catch { /* */ }
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => {
        // music <audio> elements cancel their range requests when a track changes; that is not a failure
        if (r.url().includes('favicon') || (r.url().includes('/audio/music/') && /ABORTED/.test(r.failure()?.errorText || ''))) return;
        errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
    });
    page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
    await page.goto(`${BASE}/game-175/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__mm && __mm.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const shown = (page, id) => Q(page, (i) => !document.getElementById(i).hidden, id);
const backLinkOk = (page) => Q(page, () => {
    const a = document.getElementById('back-link');
    if (!a || a.getAttribute('href') !== '../index.html') return false;
    const r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 0 && r.top >= 0 && (top === a || a.contains(top));
});
const layout = (page) => Q(page, () => {
    const vv = window.visualViewport;
    const c = document.getElementById('view').getBoundingClientRect();
    const v = __mm.view;
    return {
        noHScroll: document.documentElement.scrollWidth <= innerWidth + 1,
        canvas: Math.abs(c.width - (vv?.width ?? innerWidth)) < 2 && Math.abs(c.height - (vv?.height ?? innerHeight)) < 2 && c.left === 0 && c.top === 0,
        field: v.ox >= -0.5 && v.oy >= -0.5 && v.ox + 20 * v.s <= c.width + 0.5 && v.oy + 32 * v.s <= c.height + 0.5,
        scale: v.s,
    };
});
const pos = (page) => Q(page, () => ({ x: __mm.G.player.x, y: __mm.G.player.y }));
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
/** Keep the lantern out of harm's way while a test looks at something else. */
const safe = (page) => Q(page, () => { const p = __mm.G.player; p.inv = 99; p.hp = Math.max(p.hp, 50); });
const sized = (page, sels) => Q(page, (list) => list.map((s) => {
    const b = document.querySelector(s), r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return {
        s, big: r.width >= 44 && r.height >= 44,
        on: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
        top: hit === b || b.contains(hit),
    };
}), sels);

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await shown(page, 'title'), 'the title screen is up');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    check(await Q(page, async () => { await document.fonts.ready; return document.fonts.check('32px Creepster') && document.fonts.check('16px Fredoka'); }), 'the carnival fonts load');
    const L = await layout(page);
    check(L.noHScroll && L.canvas && L.field, 'no sideways scroll; the canvas fills the window and the whole field is on it');
    await shot(page, 'desktop-title');

    // a real mouse click: only a trusted gesture unlocks the sound
    const btn = await Q(page, () => { const r = document.querySelector('#title-menu [data-act="new"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await page.mouse.click(btn.x, btn.y);
    await until(page, () => __mm.mode === 'play' && __mm.ui.top() === 'story', 'New Game opens the intro story');
    await until(page, () => __mm.audio.ctx && __mm.audio.ctx.state === 'running', 'the click unlocked the sound');
    await until(page, () => __mm.audio.loaded >= 21 && __mm.audio.failed === 0, 'every sound effect loads');
    await until(page, () => Object.keys(__mm.audio.played).some((k) => k.startsWith('vo:z_')), 'Madame Zola speaks');
    await until(page, () => __mm.audio.musicPlaying(), 'music plays', 15000);
    const i0 = await Q(page, () => __mm.ui.storyQ.i);
    await page.keyboard.press('Space');
    await until(page, (i) => __mm.ui.storyQ && __mm.ui.storyQ.i > i, 'Space moves the story on', 10000, i0);
    await shot(page, 'desktop-intro');
    await click(page, '#story-skip');
    await until(page, () => __mm.G.phase === 'wave' && !__mm.ui.anyScreen() && !document.getElementById('hud').hidden, 'Skip starts the first show with the HUD up');
    await until(page, () => __mm.audio.music.name === 'wave', 'to the show music');

    await safe(page);
    const a = await pos(page);
    await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(400); await page.keyboard.up('ArrowLeft');
    const b = await pos(page);
    check(b.x < a.x - 1, `the arrow keys walk the lantern (${a.x.toFixed(1)} → ${b.x.toFixed(1)})`);
    const d0 = await Q(page, () => __mm.seen.dash || 0);
    await page.keyboard.down('ArrowRight'); await page.keyboard.press('Space'); await page.waitForTimeout(100); await page.keyboard.up('ArrowRight');
    await until(page, (n) => (__mm.seen.dash || 0) > n, 'Space dodges', 5000, d0);
    await until(page, () => (__mm.seen.drop || 0) >= 1 && (__mm.seen.sprout || 0) >= 1, 'the machine drops creeps and they sprout legs', 40000);
    await until(page, () => (__mm.seen.shoot || 0) > 5 && (__mm.seen.kill || 0) >= 1, 'the popgun fires on its own and pops creeps', 40000);
    await shot(page, 'desktop-play');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __mm.G.waveT);
    await page.waitForTimeout(400);
    check(await Q(page, (t) => __mm.G.waveT === t, t0), 'the game stops while paused');
    await click(page, '#pause-menu [data-act="settings"]');
    await until(page, () => { const b = document.querySelector('#settings [data-close]'); const r = b.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b; }, 'Settings opened from Pause sits on top of it');
    await Q(page, () => document.getElementById('set-music').focus());
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape closes Settings with a slider focused, back to Pause');
    const dashes = await Q(page, () => __mm.seen.dash || 0);
    await Q(page, () => document.querySelector('#pause-menu [data-act="resume"]').focus());
    await page.keyboard.press('Space');
    await until(page, (t) => document.getElementById('pause').hidden && __mm.G.waveT > t, 'Space on the focused Resume carries on', 10000, t0);
    check(await Q(page, (n) => (__mm.seen.dash || 0) === n, dashes), 'and the Space that pressed it did not dodge');

    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses again');
    const st = await Q(page, () => ({ wave: __mm.G.wave, kills: __mm.G.kills }));
    await click(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __mm.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await until(page, () => __mm.audio.music.name === 'title', 'the title music comes back');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (s) => __mm.mode === 'play' && __mm.G.phase === 'wave' && !__mm.ui.anyScreen() && __mm.G.wave === s.wave && __mm.G.kills >= s.kills, 'Continue restores the show, with no story replayed', 30000, st);

    // clear the show: the shop
    await Q(page, () => { __mm.G.player.inv = 1e9; __mm.G.tickets = 200; __mm.ff(200); });
    await until(page, () => __mm.ui.top() === 'shop', 'a cleared show opens Madame Zola\'s shop', 30000);
    await until(page, () => __mm.audio.music.name === 'shop', 'to the shop music');
    const sel = await Q(page, () => __mm.ui.sel);
    check(!!sel, `the shop starts on a charm you can afford (${sel})`);
    const learned = await Q(page, () => {
        const id = 'belly';
        const b = __mm.ui.nodes[id];
        const n = __mm.G.owned.length;
        b.click();                          // select
        const s1 = __mm.ui.sel === id && __mm.G.owned.length === n;
        b.click();                          // learn
        return s1 && __mm.G.owned.includes(id);
    });
    check(learned, 'a click on a charm selects it, a second click learns it');
    await shot(page, 'desktop-shop');
    await click(page, '#shop-go');
    await until(page, () => __mm.G.phase === 'wave' && __mm.G.wave === 1 && !__mm.ui.anyScreen(), 'Next show starts show 2');

    // lose the lantern
    await Q(page, () => { const p = __mm.G.player; p.inv = 0; p.revives = 0; p.hp = 1; __mm.G.ebul.push({ kind: 'orb', x: p.x, y: p.y, vx: 0, vy: 0, r: 2, dmg: 50, life: 5 }); });
    await until(page, () => __mm.G.phase === 'dead', 'a hit with the lantern low puts it out', 10000);
    await until(page, () => __mm.ui.top() === 'dead', 'then the dead sheet', 15000);
    await shot(page, 'desktop-dead');
    await click(page, '#dead-retry');
    await until(page, () => __mm.G.phase === 'wave' && __mm.G.wave === 1 && __mm.G.retries === 1 && !__mm.ui.anyScreen(), '"Light it again" replays the show', 10000);

    // the Ringmaster
    await Q(page, () => { __mm.show(9, ['quick', 'belly'], 4); __mm.G.player.inv = 1e9; });
    await until(page, () => __mm.audio.music.name === 'boss', 'the last show plays the boss music', 15000);
    await until(page, () => !!__mm.G.boss, 'Ringmaster Bleak climbs out of his machine', 30000);
    await until(page, () => !document.getElementById('hud-boss').hidden, 'with his health bar', 10000);
    await page.waitForTimeout(800);
    await shot(page, 'desktop-bleak');
    // the bot walks into range; it stops before the ending story, which it would skip
    await Q(page, () => { const B = __mm.G.boss; B.hp = 1; __mm.G.player.inv = 1e9; __mm.autoplay(true); });
    await until(page, () => (__mm.seen.bossdie || 0) >= 1, 'he falls', 30000);
    await Q(page, () => __mm.autoplay(false));
    await until(page, () => __mm.G.phase === 'won', 'the souls are free', 30000);
    await until(page, () => __mm.ui.top() === 'story' && __mm.audio.music.name === 'ending', 'the ending story plays to the ending music', 30000);
    await shot(page, 'desktop-ending-story');
    await click(page, '#story-skip');
    await until(page, () => __mm.ui.top() === 'ending', 'then the ending sheet', 10000);
    check(await Q(page, () => /Creeps popped/.test(document.getElementById('end-text').textContent)), 'with the night\'s stats');
    check(await Q(page, () => !__mm.hasSave()), 'a won game leaves no save to continue');
    await shot(page, 'desktop-ending');
    await click(page, '#end-done');
    await until(page, () => __mm.mode === 'title' && document.getElementById('btn-continue').hidden, 'back to the title, with no Continue', 10000);
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const tapSel = async (s) => {
        const r = await Q(page, (q) => { const e = document.querySelector(q); const b = e?.getBoundingClientRect(); return b && b.width && { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, s);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };

    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="howto"]');
    await until(page, () => !document.getElementById('howto').hidden, 'How to Play opens');
    const footOk = await Q(page, () => {
        const sheet = document.querySelector('#howto .sheet'), b = document.querySelector('#howto [data-close]');
        const vis = () => { const r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.bottom <= innerHeight && r.top >= 0 && (hit === b || b.contains(hit)); };
        const a = vis();
        const filler = document.createElement('div'); filler.style.height = '2000px'; sheet.insertBefore(filler, sheet.querySelector('.sheet-foot'));
        const c = vis(); sheet.scrollTop = 1e6; const d = vis();
        filler.remove();
        return a && c && d;
    });
    check(footOk, 'its Got it button stays on screen and on top, however long the sheet');
    await tapSel('#howto [data-close]');
    await until(page, () => document.getElementById('howto').hidden, 'Got it closes it');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, () => __mm.ui.top() === 'story', 'a tap on New Game starts the intro');
    const i0 = await Q(page, () => __mm.ui.storyQ.i);
    await tapSel('#story-next');
    await until(page, (i) => __mm.ui.storyQ && __mm.ui.storyQ.i > i, 'a tap on Next moves the story on', 10000, i0);
    await shot(page, `phone-${w}x${h}-story`);
    await tapSel('#story-skip');
    await until(page, () => __mm.G.phase === 'wave' && !__mm.ui.anyScreen() && !document.getElementById('touch').hidden, 'Skip starts play with the touch deck up');
    await page.waitForTimeout(300);

    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');
    check(L.field, `the whole field is on screen (scale ${L.scale.toFixed(1)})`);
    for (const z of await sized(page, ['#btn-a', '#btn-pause'])) {
        check(z.big && z.on, `${z.s} is at least 44 px and on screen`);
        check(z.top, `nothing covers ${z.s}`);
    }

    await safe(page);
    const s0 = await pos(page);
    const zone = await Q(page, () => { const r = document.getElementById('stick-zone').getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.height * 0.6 }; });
    await touch('touchStart', zone.x, zone.y);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', zone.x - i * 10, zone.y - i * 6); await page.waitForTimeout(16); }
    await page.waitForTimeout(400);
    await touch('touchEnd');
    const s1 = await pos(page);
    check(s1.x < s0.x - 1 && s1.y < s0.y - 0.3, `a thumb on the stick walks the lantern up and left (${(s1.x - s0.x).toFixed(1)}, ${(s1.y - s0.y).toFixed(1)})`);
    const d0 = await Q(page, () => __mm.seen.dash || 0);
    await tapSel('#btn-a');
    await until(page, (n) => (__mm.seen.dash || 0) > n, 'a tap on DODGE dodges', 5000, d0);
    await until(page, () => (__mm.seen.sprout || 0) >= 1, 'creeps sprout legs and come', 40000);
    await shot(page, `phone-${w}x${h}`);

    await tapSel('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');
    await tapSel('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes it');

    // the shop on a phone
    await Q(page, () => { __mm.G.tickets = 60; __mm.ff(200); });
    await until(page, () => __mm.ui.top() === 'shop', 'a cleared show opens the shop', 30000);
    await page.waitForTimeout(300);
    const nodes = await Q(page, () => Object.values(__mm.ui.nodes).every((b) => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }));
    check(nodes, 'every charm in the tree is at least 44 px');
    const [go] = await sized(page, ['#shop-go']);
    check(go.big && go.on && go.top, 'Next show is on screen, on top and finger-sized');
    await shot(page, `phone-${w}x${h}-shop`);
    const learnedBy = await Q(page, () => __mm.ui.sel);
    await tapSel(`#tree .node.sel`);
    await until(page, (id) => __mm.G.owned.includes(id), `tapping the selected charm learns it (${learnedBy})`, 5000, learnedBy);
    await tapSel('#shop-go');
    await until(page, () => __mm.G.phase === 'wave' && __mm.G.wave === 1 && !__mm.ui.anyScreen(), 'a tap on Next show starts show 2', 10000);
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await click(page, '#title-menu [data-act="new"]');
    await until(page, () => __mm.mode === 'play' && __mm.ui.top() === 'story', 'the game starts');
    await click(page, '#story-skip');
    await until(page, () => __mm.G.phase === 'wave', 'the first show begins');
    await Q(page, () => { __mm.G.player.inv = 1e9; __mm.ff(30); });
    check(await Q(page, () => __mm.G.kills > 0), 'and plays');
    check(await Q(page, () => __mm.save() === false), 'saving fails quietly');
    reportErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844); await phone(844, 390); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
