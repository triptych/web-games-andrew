/**
 * browsertest.mjs — the real game in real Chromium.
 *
 * desktop (1280×760): boot to the title with no errors, the ← Games link on top → New Probe → waves arrive and the
 *   probe kills them (nanites rise) → a real click on an enemy zaps it → real key 1 casts Orbital Strike → a panel
 *   button bought with a real click raises the level → tabs switch with clicks and keys → Escape pauses (the sim
 *   stops), Escape closes Settings even with a slider focused, Resume → a boss falls and is assimilated (a Units card
 *   appears, deploy toggles) → the takeover and the launch dialog → Save & Quit → Continue restores, and a save with
 *   an old timestamp pays time away → sprites, icons and backdrop loaded → music plays and sound reaches the meter →
 *   the canvas is not blank. No sideways scroll; the canvas fills the window.
 * phones (touch only, real CDP touches) at 390×844 and 844×390: taps through the menus, a tap zaps, the ability
 *   buttons work by finger, the panel tabs and buy buttons work by finger, every control ≥ 44 px and on screen and
 *   not covered, no sideways scroll, the canvas matches the visible viewport, the arena sits clear of the panel.
 * nostorage: localStorage throws; the game still boots and plays.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8153          # from the REPO ROOT
 *   node game-153/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8153), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8153';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false, keep = false } = {}) {
    if (browser && !keep) await browser.close();
    browser = await chromium.launch({
        executablePath: process.env.PW_CHROMIUM_PATH || undefined,
        args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else if (!sessionStorage.getItem('booted')) { try { localStorage.clear(); } catch { /* */ } sessionStorage.setItem('booted', '1'); }
    }, nostorage);
    const page = await ctx.newPage();
    // real web fonts by default: the pixel font is far wider than the fallback, and a stub hid a cut-off logo (v1.2.0)
    if (process.env.NOFONTS) await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-153/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__sf && __sf.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const center = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
const realClick = async (page, sel) => { const c = await center(page, sel); if (!c) return false; await page.mouse.click(c.x, c.y); return true; };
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
    return {
        noHScroll: document.documentElement.scrollWidth <= innerWidth + 1,
        canvas: Math.abs(c.width - (vv?.width ?? innerWidth)) < 2 && Math.abs(c.height - (vv?.height ?? innerHeight)) < 2 && c.left === 0 && c.top === 0,
    };
});
/** Read the canvas back: is it more than one flat colour? */
const notBlank = (page) => Q(page, () => {
    const c = document.getElementById('view');
    const g = c.getContext('2d');
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4 * 997) seen.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | (d[i + 2] >> 4));
    return seen.size;
});
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
/** An enemy's place on screen. */
const enemyOnScreen = (page) => Q(page, () => {
    const e = __sf.G.enemies.find((x) => !x.dead && Math.hypot(x.x, x.y) < 12);
    if (!e) return null;
    const r = document.getElementById('view').getBoundingClientRect();
    const p = __sf.view.toScreen(e.x, e.y);
    return { x: r.left + p.x, y: r.top + p.y - 4, uid: e.uid, hp: e.hp };
});

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => !document.getElementById('title').hidden && document.getElementById('btn-continue').hidden), 'title screen up, no Continue without a save');
    const L = await layout(page);
    check(L.noHScroll && L.canvas, 'no sideways scroll; the canvas fills the window');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const fit = await Q(page, () => {
        const logo = document.querySelector('#title .logo');
        const sheets = ['title', 'howto', 'settings', 'pause', 'away', 'launch', 'confirm'].map((id) => {
            const el = document.getElementById(id), sh = el.querySelector('.sheet'), was = el.hidden;
            el.hidden = false;
            const over = sh.scrollWidth > sh.clientWidth + 1;
            el.hidden = was;
            return over ? id : null;
        }).filter(Boolean);
        return { logo: logo.scrollWidth <= logo.clientWidth + 1, sheets, font: getComputedStyle(logo).fontFamily };
    });
    check(fit.logo, `the whole SPIKEFALL logo fits its dialog once the web font loads (${fit.font.split(',')[0]})`);
    check(!fit.sheets.length, `no dialog scrolls sideways${fit.sheets.length ? ' (' + fit.sheets.join(', ') + ')' : ''}`);
    await shot(page, 'desktop-title');

    await realClick(page, '#btn-new');
    await until(page, () => __sf.mode === 'play' && document.getElementById('title').hidden, 'a real click on New Probe starts play');
    await until(page, () => __sf.G.life.kills >= 3 && __sf.G.nanites > 0, 'waves arrive and the probe shoots them down on its own', 60000);
    await until(page, () => [...document.querySelectorAll('#intel .intel')].some((c) => /NEW CREATURE/.test(c.textContent) && /♥/.test(c.textContent) && /⚔/.test(c.textContent)), 'the first creature is announced with its health and damage');
    await until(page, () => __sf.view.sprites.ready && __sf.view.sprites.has('probe') && __sf.view.sprites.icons, 'the sprite atlas and icons loaded');

    // a real click on an enemy zaps it
    let hitOk = false;
    for (let i = 0; i < 40 && !hitOk; i++) {
        const e = await enemyOnScreen(page);
        if (e) {
            const taps = await Q(page, () => __sf.seen.tap || 0);
            await page.mouse.click(e.x, e.y);
            hitOk = await page.waitForFunction((n) => (__sf.seen.tap || 0) > n, taps, { timeout: 3000 }).then(() => true, () => false);
        } else await page.waitForTimeout(250);
    }
    check(hitOk, 'a real click on a creature zaps it');

    // key 1 casts Orbital Strike once there is a crowd
    await Q(page, () => { for (let i = 0; i < 8; i++) { const g = __sf.G; g.enemies.push({ ...g.enemies[0] || {}, uid: 9000 + i, kind: 'pebblemite', x: 6 + i * 0.1, y: 1, hp: 1e9, maxHp: 1e9, dead: 0, boss: 0, size: 0.55, spd: 0, dps: 0, armor: 0, shield: 0, stun: 0, slow: 0, corrode: 0, flash: 0, cd: 0, face: 1, reward: 1, xp: 1, regen: 0, ranged: 0, flier: 0, hack: 0, heal: 0, split: 0, small: 0, hackT: 9 }); } });
    await page.keyboard.press('Digit1');
    await until(page, () => (__sf.seen.cast || 0) >= 1 && __sf.G.ab.orbital > 0, 'key 1 casts Orbital Strike');
    await Q(page, () => { __sf.G.enemies = __sf.G.enemies.filter((e) => e.uid < 9000); });

    // buy with a real click
    await Q(page, () => { __sf.G.nanites = 1e4; });
    await page.waitForTimeout(400);
    check(await Q(page, () => /Tap or click anywhere/.test(document.querySelector('#panel-body .tapinfo')?.textContent || '')), 'the Core tab opens with the Tapping section');
    const lv0 = await Q(page, () => __sf.G.up.t_power | 0);
    await realClick(page, '#panel-body .card[data-up="t_power"] .buy');
    await until(page, (l) => (__sf.G.up.t_power | 0) > l, 'a real click buys Harvest Pulse (a tap upgrade)', 10000, lv0);
    const lv1 = await Q(page, () => __sf.G.up.u_dmg | 0);
    await realClick(page, '#panel-body .card[data-up="u_dmg"] .buy');
    await until(page, (l) => (__sf.G.up.u_dmg | 0) > l, 'and Spike Caliber (a core upgrade)', 10000, lv1);

    // every click on the field pays, even on empty ground, and fast clicks build a combo
    const box = await Q(page, () => { const a = __sf.ui.area; return { x: a.x + a.w * 0.15, y: a.y + a.h * 0.85 }; });
    const nan0 = await Q(page, () => { __sf.G.nanites = 0; return __sf.G.life.clicks; });
    for (let i = 0; i < 12; i++) { await page.mouse.click(box.x + i, box.y); await page.waitForTimeout(40); }
    await until(page, (c) => __sf.G.life.clicks >= c + 8 && __sf.G.nanites > 0, 'real clicks on empty ground harvest nanites', 10000, nan0);
    check(await Q(page, () => __sf.G.life.maxCombo >= 6), 'and fast clicks build a combo');
    check(await Q(page, () => __sf.view.fx.some((f) => f.k === 'zap') || (__sf.seen.click || 0) > 0), 'each click fires a bolt from the probe');

    // the probe flashes when hit, a red haze closes in when it is low, and going down plays out before the rewind
    await Q(page, () => { const g = __sf.G; g.up.u_regen = 0; g._dirty = true; g.probe.hp = __sf.G._s.maxHp * 0.08; });
    await until(page, () => __sf.view.haze > 0.4, 'low integrity: the red haze closes in');
    await Q(page, () => { const g = __sf.G; g.probe.hp = -1e300; });
    await until(page, () => __sf.G.broken > 0, 'zero integrity: the probe breaks and the world freezes');
    const frozenWave = await Q(page, () => __sf.G.wave);
    await shot(page, 'desktop-broken');
    check(await Q(page, (w) => __sf.G.broken > 0 && __sf.G.wave === w, frozenWave), 'no instant jump: the broken probe is shown first');
    await until(page, (w) => __sf.G.broken <= 0 && __sf.G.wave === Math.max(1, w - 3) && (__sf.seen.down || 0) >= 1, 'then the time rewind takes it back three waves', 30000, frozenWave);
    await until(page, (w) => !document.getElementById('wall').hidden && document.getElementById('wall').textContent.includes(String(w)), 'the HUD marks the wall to push past', 10000, frozenWave);
    await Q(page, () => { const g = __sf.G; g.up.u_regen = 1; g._dirty = true; });

    // tabs by click and by key
    await realClick(page, '.tab[data-tab="skills"]');
    await until(page, () => document.querySelector('.tab[data-tab="skills"]').getAttribute('aria-selected') === 'true' && document.querySelector('#panel-body .branches'), 'the Skills tab opens by click');
    await Q(page, () => { __sf.G.sp = 5; });
    await page.waitForTimeout(400);
    await realClick(page, '#panel-body .card .buy');
    await until(page, () => (__sf.G.skills.k_dmg | 0) >= 1, 'a skill is learned by click');
    // tooltips: a mouse hover explains a chip; a button you cannot afford says what it waits for
    await page.mouse.move(5, 5);
    const nan = await center(page, '#res .chip.nan');
    await page.mouse.move(nan.x, nan.y);
    await until(page, () => document.getElementById('tip').classList.contains('on') && /Nanites/.test(document.getElementById('tip').textContent), 'hovering the nanite chip shows its tooltip');
    await Q(page, () => { __sf.G.sp = 0; });
    await page.waitForTimeout(400);
    check(await Q(page, () => { const b = [...document.querySelectorAll('#panel-body .card .buy')].find((x) => x.getAttribute('aria-disabled') === 'true'); return !!b && /skill point|first/.test(b.dataset.tip || ''); }), 'an unavailable skill button says why in its tooltip');
    // the drone cap line: its Swarm Doctrine link opens Skills › Command and highlights the card
    await realClick(page, '.tab[data-tab="units"]');
    await until(page, () => !!document.querySelector('#panel-body .capline'), 'the Units tab shows how to raise the drone cap');
    check(await Q(page, () => /Swarm Templates/.test(document.querySelector('#panel-body .capline').textContent) && /wave 50/.test(document.querySelectorAll('#panel-body .capline .linkbtn')[1].dataset.tip)), 'before any launch, Swarm Templates explains where cores come from');
    await realClick(page, '#panel-body .capline .linkbtn');
    await until(page, () => document.querySelector('.tab[data-tab="skills"]').getAttribute('aria-selected') === 'true'
        && document.querySelector('#panel-body .branches button[aria-pressed="true"]')?.textContent.includes('Command')
        && document.querySelector('#panel-body .card[data-id="m_swarm"]')?.classList.contains('flash'), 'the Swarm Doctrine link opens Skills › Command with that card highlighted');
    await page.mouse.move(5, 5);
    check(await Q(page, () => [...document.querySelectorAll('#pause-menu [data-act="cloud"], #title-menu [data-act="cloud"]')].length === 2), 'a Cloud Save button on the title and in the pause menu');
    await realClick(page, '.tab[data-tab="awards"]');
    await until(page, () => document.querySelectorAll('#panel-body .card.ach').length >= 60 && /Achievements/.test(document.querySelector('#panel-body .ph')?.textContent || ''), 'the Awards tab lists the achievements with progress');
    await Q(page, () => { __sf.G.life.clicks = Math.max(__sf.G.life.clicks, 49); });
    for (let i = 0; i < 3; i++) { await page.mouse.click(box.x + 20 + i, box.y); await page.waitForTimeout(80); }
    await until(page, () => !!__sf.G.protocols.clicks0 && [...document.querySelectorAll('.toast')].some((t) => /Achievement unlocked: Tapper I/.test(t.textContent)), 'the 50th click earns Tapper I, with a toast');
    await until(page, () => [...document.querySelectorAll('#panel-body .card.ach.on .name')].some((n) => /✓ Tapper I(?![IV])/.test(n.textContent)), 'and its card shows as earned');
    await page.keyboard.press('KeyQ');
    await page.keyboard.press('KeyU');
    await until(page, () => document.querySelector('.tab[data-tab="awards"]').getAttribute('aria-selected') === 'true', 'key U opens Awards');
    await page.keyboard.press('KeyR');
    await until(page, () => document.querySelector('.tab[data-tab="lab"]').getAttribute('aria-selected') === 'true', 'key R opens the Lab');
    await page.keyboard.press('KeyQ');

    // pause and settings
    await page.keyboard.press('Escape');
    await until(page, () => !document.getElementById('pause').hidden, 'Escape pauses');
    const t0 = await Q(page, () => __sf.G.t);
    await page.waitForTimeout(500);
    check(await Q(page, (t) => __sf.G.t === t, t0), 'the sim stops while paused');
    await realClick(page, '#pause-menu [data-act="settings"]');
    await until(page, () => !document.getElementById('settings').hidden, 'Settings opens over the pause screen');
    check(await Q(page, () => +getComputedStyle(document.getElementById('settings')).zIndex > +getComputedStyle(document.getElementById('pause')).zIndex), 'and stacks on top of it');
    await Q(page, () => document.getElementById('set-music').focus());
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('settings').hidden && !document.getElementById('pause').hidden, 'Escape closes Settings even with a slider focused');
    await realClick(page, '#pause-menu [data-act="resume"]');
    await until(page, (t) => document.getElementById('pause').hidden && __sf.G.t > t, 'Resume: the sim runs again', 30000, t0);

    // a boss falls and is assimilated
    // a sturdy probe, so the boss can't send it down (which would clear the field) before the test is done
    await Q(page, () => { const g = __sf.G; g.up.u_hp = 200; g.up.u_dmg = 120; g._dirty = true; g.probe.hp = 1e300; g.wave = 10; g.enemies = []; g.queue = []; g.phase = 'break'; g.phaseT = 0.01; });
    await until(page, () => __sf.G.enemies.some((e) => e.boss), 'wave 10 brings a boss');
    await until(page, () => [...document.querySelectorAll('#intel .intel.boss')].some((c) => /BOSS INCOMING/.test(c.textContent)), 'and its intel card');
    await shot(page, 'desktop-boss');
    await Q(page, () => { const b = __sf.G.enemies.find((e) => e.boss); b.hp = 1; b.x = 3; b.y = 0; });
    await until(page, () => !!__sf.G.defenders.oldcrag && (__sf.seen.assimilate || 0) >= 1, 'beating it assimilates Old Crag');
    await realClick(page, '.tab[data-tab="units"]');
    await until(page, () => [...document.querySelectorAll('#panel-body .card .name')].some((n) => n.textContent.includes('Old Crag')), 'Old Crag appears on the Units tab');
    await until(page, () => __sf.G.units.some((u) => u.kind === 'def' && u.ref === 'oldcrag'), 'and stands on the field');

    // takeover and launch
    await Q(page, () => { const g = __sf.G; g.wave = 50; g.enemies = []; g.queue = []; g.phase = 'break'; g.phaseT = 0.01; g.probe.hp = 1e300; });
    await until(page, () => __sf.G.enemies.some((e) => e.boss === 2), 'wave 50 brings the Warden', 30000);
    await Q(page, () => { const b = __sf.G.enemies.find((e) => e.boss === 2); b.hp = 1; b.x = 3; b.y = 0; });
    await until(page, () => __sf.G.taken, 'beating the Warden takes the planet');
    await realClick(page, '.tab[data-tab="planet"]');
    await page.waitForTimeout(400);
    await realClick(page, '#panel-body .btn.primary');
    await until(page, () => !document.getElementById('launch').hidden, 'the Launch button asks first');
    await realClick(page, '#launch-go');
    await until(page, () => __sf.G.planet === 1 && __sf.G.cores > 0 && !!__sf.G.defenders.oldcrag, 'launch: Verdance, cores, and Old Crag comes along');
    await shot(page, 'desktop-verdance');

    // save, quit, continue, time away
    await Q(page, () => document.querySelector('#btn-pause').click());
    await until(page, () => !document.getElementById('pause').hidden, 'the ❚❚ button pauses');
    await realClick(page, '#pause-menu [data-act="quit"]');
    await until(page, () => __sf.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await Q(page, () => { const k = 'spikefall.v1'; const s = JSON.parse(localStorage.getItem(k)); s.savedAt -= 3600 * 1000; s.data.rate.n = 50; localStorage.setItem(k, JSON.stringify(s)); });
    const n0 = await Q(page, () => JSON.parse(localStorage.getItem('spikefall.v1')).data.nanites);
    await realClick(page, '#btn-continue');
    await until(page, () => __sf.mode === 'play' && __sf.G.planet === 1, 'Continue restores the saved game');
    await until(page, () => !document.getElementById('away').hidden, 'an hour away shows "While you were away"');
    check(await Q(page, (n) => __sf.G.nanites > n + 50 * 3000 * 0.5 * 0.9, n0), 'and pays nanites for it');
    await shot(page, 'desktop-away');
    await realClick(page, '#away-ok');
    await until(page, () => document.getElementById('away').hidden, 'the away sheet closes');

    // sound and picture
    await until(page, () => __sf.audio.ok, 'the audio context runs after a gesture');
    await until(page, () => __sf.audio.playing(), 'the planet theme is playing', 20000);
    await until(page, () => Object.keys(__sf.audio.buffers).length >= 37 && __sf.audio.buffers['sfx-rewind'] && __sf.audio.buffers['vo-rewind'], 'every effect and voice line decoded, the rewind ones included', 20000);
    let peak = 0;
    for (let i = 0; i < 30 && peak < 0.01; i++) { peak = await Q(page, () => __sf.audio.level()); await page.waitForTimeout(100); }
    check(peak > 0.01, `sound reaches the master bus (peak ${peak.toFixed(3)})`);
    check(await Q(page, () => !!__sf.view.sprites.bg.verdance), 'the Verdance backdrop loaded');
    const colours = await notBlank(page);
    check(colours > 40, `the canvas shows a picture (${colours} colours sampled)`);
    await shot(page, 'desktop-play');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tap = async (sel) => { const c = await center(page, sel); if (!c) return false; await page.touchscreen.tap(c.x, c.y); return true; };
    check(await backLinkOk(page), '← Games link is on top');
    await tap('#btn-new');
    await until(page, () => __sf.mode === 'play', 'a tap on New Probe starts play');
    await Q(page, () => __sf.ff(120));
    const L = await layout(page);
    check(L.noHScroll, 'no sideways scroll');
    check(L.canvas, 'the canvas matches the visible viewport');

    const area = await Q(page, () => __sf.ui.area);
    const panel = await Q(page, () => document.getElementById('panel').getBoundingClientRect().toJSON());
    check(area.w > 150 && area.h > 150 && (area.x + area.w <= panel.left + 1 || area.y + area.h <= panel.top + 1), `the arena (${Math.round(area.w)}×${Math.round(area.h)}) sits clear of the panel`);

    // controls: size, on screen, not covered
    const ctl = await Q(page, () => ['#btn-pause', '.ab', '.tab[data-tab="core"]', '.tab[data-tab="planet"]', '#panel-body .buy'].map((s) => {
        const el = document.querySelector(s);
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { s, ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, free: el === top || el.contains(top) };
    }));
    for (const c of ctl) { check(c.ok, `${c.s} is at least 44 px and on screen`); check(c.free, `${c.s} is not covered`); }

    // a finger zaps a creature
    let hitOk = false;
    for (let i = 0; i < 40 && !hitOk; i++) {
        const e = await enemyOnScreen(page);
        if (e && e.y > 0 && e.y < h) {
            const taps = await Q(page, () => __sf.seen.tap || 0);
            await page.touchscreen.tap(e.x, e.y);
            hitOk = await page.waitForFunction((n) => (__sf.seen.tap || 0) > n, taps, { timeout: 3000 }).then(() => true, () => false);
        } else await page.waitForTimeout(250);
    }
    check(hitOk, 'a tap on a creature zaps it');

    // ability by finger, tab and buy by finger
    await Q(page, () => { __sf.G.ab.overdrive = 0; __sf.G.skills.a_overdrive = 1; __sf.G._dirty = true; });
    await page.waitForTimeout(300);
    await tap('.ab[aria-label="Overdrive"]');
    await until(page, () => __sf.G.buffs.overdrive > 0, 'a tap on Overdrive casts it');
    // a long-press explains a tab instead of opening it
    {
        const c = await center(page, '.tab[data-tab="lab"]');
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: c.x, y: c.y }] });
        await page.waitForTimeout(700);
        const shown = await Q(page, () => document.getElementById('tip').classList.contains('on') && /Lab/.test(document.getElementById('tip').textContent));
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(300);
        check(shown, 'a long-press on a tab shows its tooltip');
        check(await Q(page, () => document.querySelector('.tab[data-tab="lab"]').getAttribute('aria-selected') !== 'true'), 'and does not open the tab');
    }
    await tap('.tab[data-tab="units"]');
    await until(page, () => document.querySelector('.tab[data-tab="units"]').getAttribute('aria-selected') === 'true', 'a tap on Units switches tab');
    await Q(page, () => { __sf.G.nanites = 1e6; });
    await page.waitForTimeout(400);
    const n0 = await Q(page, () => __sf.G.drones.spark?.n | 0);
    await tap('#panel-body .card .buy');
    await until(page, (n) => (__sf.G.drones.spark?.n | 0) > n, 'a tap builds a Spark Drone', 10000, n0);
    await shot(page, `phone-${w}x${h}`);

    await tap('#btn-pause');
    await until(page, () => !document.getElementById('pause').hidden, 'tapping ❚❚ pauses');
    await page.waitForTimeout(300);
    check(await Q(page, () => !document.getElementById('pause').hidden), 'the pause screen stays open after the finger lifts');
    await tap('#pause-menu [data-act="resume"]');
    await until(page, () => document.getElementById('pause').hidden, 'a tap on Resume closes it');
    reportErrors(`phone ${w}×${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await realClick(page, '#btn-new');
    await until(page, () => __sf.mode === 'play', 'boots and starts a game with localStorage throwing');
    await Q(page, () => __sf.ff(30));
    check(await Q(page, () => __sf.save() === false), 'saving fails quietly');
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
