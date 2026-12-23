/**
 * browsertest.mjs — SAGEBOUND in real Chromium, driven by real key presses and real touches.
 *
 * desktop (1280×760): the title boots with no errors and the ← Games link is on top → New Game by click →
 *   Enter reads the prologue (its voice lines load) → the creation sheet → Begin → the intro → Hearthmere.
 *   The first quest is announced and the menu opens at it; a held arrow key into a villager keeps their words up.
 *   Arrow keys walk the hero; Escape opens and closes the party menu; every Hearthmere counter opens and closes;
 *   a forced battle is won with Enter alone; Save & Quit → Continue restores the same game; 25 s of autoplay
 *   runs into the world and a dungeon. No sideways scroll.
 * phones (touch only, CDP touches) at 390×844 and 844×390: taps through the title and the story, the touch deck
 *   shows, the quest banner opens the quest page, the d-pad walks the hero, a held d-pad into a villager keeps
 *   their words up, a night at the inn and then the d-pad held out of the south gate (the 1.0.0 freeze), B opens the menu, every control is ≥ 44 px and on screen, the canvas sits
 *   inside the visible viewport, no sideways scroll. 1.1.0: a tap on the picture walks there and into a door or a
 *   villager, A uses what is beside the hero, the picture is taller than 16:9 when upright and never meets the window.
 *   1.2.0: a lone hero at the gate is offered the Guild, one tap hires the party, and the leader takes steps.
 * nostorage: localStorage throws; the game boots, plays and "saves" without an error.
 * Fails on any console error, page error or failed request (a missing voice line included).
 *
 *   python3 -m http.server 8162          # from the REPO ROOT
 *   node game-162/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8162), ONLY=desktop,phones,nostorage, SHOTS=1 to keep screenshots.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8162';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
const SHOTS = process.env.SHOTS === '1';
if (SHOTS) fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;
const vo = new Set();

async function open(viewport, { touch = false, nostorage = false } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: touch ? 3 : 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { localStorage.clear(); } catch { /* */ }
        window.confirm = () => true;
    }, nostorage);
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));
    page.on('response', (r) => {
        if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`);
        const m = /\/audio\/vo-([a-z0-9-]+)\.mp3/.exec(r.url());
        if (m && r.status() < 400) vo.add(m[1]);
    });
    await page.goto(`${BASE}/game-162/index.html?debug=1`);
    await page.waitForFunction(() => window.__sb && document.getElementById('title') && !document.getElementById('title').hidden, null, { timeout: 30000 });
    return page;
}

function check(cond, msg) {
    console.log(`${cond ? '  ok  ' : '  FAIL'} ${msg}`);
    if (!cond) fails++;
}
function noErrors(label) {
    check(errors.length === 0, `${label}: no errors${errors.length ? '\n        ' + errors.slice(0, 6).join('\n        ') : ''}`);
    errors = [];
}
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };
const mode = (page) => page.evaluate(() => __sb.mode);
const pos = (page) => page.evaluate(() => ({ ...__sb.G.pos }));
const sheetOpen = (page) => page.evaluate(() => __sb.ui.sheets.open);
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

/** Press until the story stops; `press` is a real key press or a tap on A. */
async function readStory(page, press, max = 60) {
    for (let i = 0; i < max && (await mode(page)) === 'scene'; i++) { await press(); await page.waitForTimeout(70); }
    return mode(page);
}

/** Try each direction with real input until the hero moves; returns true if any did. */
async function walk(page, step) {
    for (const d of ['down', 'up', 'left', 'right']) {
        const a = await pos(page);
        await step(d);
        await page.waitForTimeout(250);
        const b = await pos(page);
        if (a.x !== b.x || a.y !== b.y) return true;
    }
    return false;
}

// ------------------------------------------------------------------ desktop
async function desktop() {
    console.log('desktop 1280×760');
    const page = await open({ width: 1280, height: 760 });
    const top = await page.evaluate(() => {
        const r = document.getElementById('back-link').getBoundingClientRect();
        return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.id;
    });
    check(top === 'back-link', `← Games link is on top (${top})`);
    check(await page.evaluate(() => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    check(await page.evaluate(() => getComputedStyle(document.getElementById('touch')).display === 'none'), 'no touch deck on a desktop');
    await shot(page, 'dk-title');
    noErrors('title');

    await page.click('[data-act=new]');
    check((await mode(page)) === 'scene', 'New Game opens the prologue');
    const m1 = await readStory(page, () => page.keyboard.press('Enter'));
    check(m1 === 'create' || (await sheetOpen(page)), `Enter reads the prologue to the creation sheet (${m1})`);
    await page.waitForTimeout(400);
    check(vo.size > 0, `prologue voice lines load (${[...vo].join(' ')})`);
    await shot(page, 'dk-create');
    await page.locator('#sheet .sheet-foot button', { hasText: 'Begin the journey' }).click();
    const m2 = await readStory(page, () => page.keyboard.press('Enter'));
    check(m2 === 'town', `the intro ends in Hearthmere (${m2})`);
    const res = await page.evaluate(() => { const v = document.getElementById('view'); return { w: v.width, css: v.getBoundingClientRect().width, dpr: devicePixelRatio }; });
    check(Math.abs(res.w - Math.min(2560, res.css * res.dpr)) <= 2, `the canvas holds as many pixels as the screen shows (${res.w} for ${Math.round(res.css)} css px)`);
    await page.waitForTimeout(200);
    const qb = await page.evaluate(() => ({ shown: !document.getElementById('quest-banner').hidden, text: document.getElementById('quest-banner').textContent }));
    check(qb.shown && qb.text.includes('New quest') && qb.text.includes('The Green Sage'), `the first quest is announced (${qb.text})`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    const qtab = await page.evaluate(() => ({ on: document.querySelector('#sheet .tab.on')?.textContent, body: document.querySelector('#sheet .quest')?.textContent || '' }));
    check(qtab.on === 'Quest' && qtab.body.includes('The Green Sage') && qtab.body.includes('Guild'), `the menu opens at the current quest (${qtab.on})`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);

    // a held arrow key into a villager: the words stay up until a new press closes them
    const home = await pos(page);
    await page.evaluate(() => { __sb.G.pos = { x: 30, y: 23, face: 0 }; });
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(60);
    await page.keyboard.press('Enter');                                                                   // a mashed key
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(90); await page.keyboard.down('ArrowUp'); }   // and auto-repeat
    await page.keyboard.up('ArrowUp');
    await page.waitForTimeout(200);
    check((await mode(page)) === 'talk', `walking into a villager with a held key (and Enter mashed) keeps their words up (${await mode(page)})`);
    await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    check((await mode(page)) === 'town', 'a new Enter then closes them');
    await page.evaluate((p) => { __sb.G.pos = p; }, home);

    const moved = await walk(page, async (d) => {
        const key = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[d];
        await page.keyboard.down(key); await page.waitForTimeout(160); await page.keyboard.up(key);
    });
    check(moved, 'arrow keys walk the hero');
    await shot(page, 'dk-town');

    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    check(await sheetOpen(page), 'Escape opens the party menu');
    for (const tab of ['Items', 'Jobs', 'Chronicle', 'System', 'Party']) {
        const t = page.locator('#sheet .tab', { hasText: tab });
        if (await t.count()) { await t.first().click(); await page.waitForTimeout(80); }
    }
    await page.locator('#sheet .opt').first().click(); await page.waitForTimeout(120);
    for (const tab of ['Equip', 'Skills', 'Glyphs', 'Status']) {
        const t = page.locator('#sheet .tab', { hasText: tab });
        if (await t.count()) { await t.first().click(); await page.waitForTimeout(80); }
    }
    for (let i = 0; i < 4 && (await sheetOpen(page)); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120); }
    check(!(await sheetOpen(page)), 'Escape backs out of the menu');
    noErrors('menus');

    await page.evaluate(() => {
        const G = __sb.G; G.gold = 5000;
        __sb.act({ t: 'recruit', name: 'Bram', cls: 'knight', look: 'knight_m' });
        __sb.act({ t: 'recruit', name: 'Lia', cls: 'cleric', look: 'cleric_f' });
        Object.assign(G.inv, { iron_ore: 10, glyph_twin: 2, trout: 3, carrot: 2, ruby_chip: 1, echo_shard: 40 });
    });
    const stuck = [];
    for (const s of ['inn', 'guild', 'kitchen', 'workshop', 'smithy', 'arcanum', 'apothecary', 'trading', 'farm', 'docks']) {
        await page.evaluate((x) => { __sb.G.shop = x; }, s);
        await page.waitForTimeout(250);
        if (!(await sheetOpen(page))) stuck.push(`${s}:noopen`);
        await shot(page, `dk-shop-${s}`);
        for (let i = 0; i < 3 && (await sheetOpen(page)); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(120); }
        if (await page.evaluate(() => __sb.ui.sheets.open || !!__sb.G.shop)) stuck.push(s);
    }
    check(!stuck.length, `all ten Hearthmere counters open and close${stuck.length ? ' (' + stuck.join(' ') + ')' : ''}`);
    noErrors('shops');

    await page.evaluate(async () => {
        const { startBattle } = await import('./js/sim/battle.js');
        const G = __sb.G; G.loc = { at: 'world', node: 'thornwood' };
        __sb.act({ t: 'enter', d: 'forest', floor: 1 });
        while (__sb.mode === 'scene') __sb.act({ t: 'scene' });
        startBattle(G, [{ mid: 'dire_rat', lv: 1 }, { mid: 'dire_rat', lv: 1 }], { bg: 'bg-forest' });
        __sb.act({ t: 'noop' });
    });
    check((await mode(page)) === 'battle', 'a battle starts');
    await page.waitForTimeout(900);
    await shot(page, 'dk-battle');
    const seenAll = await page.evaluate(() => { const v = __sb.view, s = document.getElementById('stage').getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect(), k = s.width / 384; return { over: p.left < s.right - 1 && p.top < s.bottom - 1, feet: __sb.G.battle.units.every((u) => { const q = v.unitPos(u.key); return s.top + q.y * k <= innerHeight && q.y - q.h >= -2; }) }; });
    check(!seenAll.over && seenAll.feet, `the battle window covers no one: everyone in the fight is in sight (${JSON.stringify(seenAll)})`);
    // 1.0.9: the party keeps one size and place all fight, whether the window shows the commands or a move playing out
    const looks = new Set();
    const look = () => page.evaluate(() => { const B = __sb.G.battle; if (!B) return null; const u = B.units.find((q) => q.side === 'p'); const p = __sb.view.unitPos(u.key); return p && `${Math.round(p.x)},${Math.round(p.y)},${p.h}`; });
    for (let i = 0; i < 160 && (await mode(page)) === 'battle'; i++) {
        const l = await look(); if (l) looks.add(l);
        await page.keyboard.press('Enter'); await page.waitForTimeout(110);
    }
    check(looks.size === 1, `the party stays the same size and place through the fight, the window's height notwithstanding (${[...looks].join(' | ')})`);
    const after = await page.evaluate(() => ({ m: __sb.mode, bend: __sb.seen.bend || 0 }));
    check(after.m === 'dungeon' && after.bend > 0, `Enter alone wins the battle and returns to the dungeon (${after.m})`);
    // 1.0.4: a phone that reclaimed graphics memory left the cached tile canvases empty, and dungeons drew dark.
    // The tiles live in ordinary memory now, and coming back to the page paints them afresh.
    const tiles = await page.evaluate(async () => {
        const first = __sb.view.tileCache.values().next().value;
        const cpu = !!first && first.getContext('2d').getContextAttributes().willReadFrequently === true;
        document.dispatchEvent(new Event('visibilitychange'));
        const cleared = __sb.view.tileCache.size === 0;
        await new Promise((r) => setTimeout(r, 300));
        const cv = document.getElementById('view');
        const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        let lit = 0;
        for (let i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 90) lit++;
        return { cpu: !first || cpu, cleared, painted: !!__sb.view.ready('dun-forest'), lit: lit / (d.length / (4 * 97)) };
    });
    // 1.1.0: the floors are paintings now; only what is still drawn in code goes through the cache
    check(tiles.cpu, 'dungeon tiles drawn in code are kept in ordinary memory, not on the GPU');
    check(tiles.cleared && tiles.painted && tiles.lit > 0.05, `coming back to the page repaints the dungeon (${Math.round(tiles.lit * 100)}% lit)`);
    noErrors('battle');

    const before = await page.evaluate(() => ({ name: __sb.G.heroes[0].name, day: __sb.G.day, n: __sb.G.heroes.length }));
    await page.evaluate(() => __sb.ui.onQuit ? __sb.ui.onQuit() : __sb.title());
    await page.waitForTimeout(200);
    check(await page.evaluate(() => !document.getElementById('title').hidden && !document.getElementById('btn-continue').hidden), 'Save & Quit returns to a title with Continue');
    await page.click('[data-act=continue]');
    await page.waitForTimeout(300);
    const back = await page.evaluate(() => ({ name: __sb.G.heroes[0].name, day: __sb.G.day, n: __sb.G.heroes.length }));
    check(JSON.stringify(back) === JSON.stringify(before), `Continue restores the game (${JSON.stringify(back)})`);
    noErrors('save and load');

    await page.evaluate(() => { __sb.title(); __sb.start(7); __sb.autoplay(true, 30); });
    const places = new Set();
    for (let i = 0; i < 25; i++) {
        await page.waitForTimeout(1000);
        places.add(await page.evaluate(() => (__sb.G.dun ? 'dungeon' : __sb.G.loc.at)));
        if (errors.length) break;
    }
    check(places.has('dungeon') || places.has('world'), `autoplay leaves town (${[...places].join(' ')})`);
    check(await noHScroll(page), 'no sideways scroll');
    noErrors('autoplay');
}

// ------------------------------------------------------------------ phones
async function phone(w, h) {
    console.log(`phone ${w}×${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tap = async (sel) => {
        const el = page.locator(sel).first();
        await el.scrollIntoViewIfNeeded({ timeout: 5000 }).catch((e) => { throw new Error(`can't tap ${sel}: ${e.message.split('\n')[0]}`); });
        const b = await el.boundingBox();
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    };
    await tap('[data-act=new]');
    await page.waitForTimeout(150);
    check(await page.evaluate(() => !document.getElementById('touch').hidden), 'a tap shows the touch deck');
    // a phone on its side reads the story in a column beside the picture, without the touch deck: tap the words
    const advance = async () => { await page.waitForTimeout(60); await tap((await page.locator('#btn-a').isVisible()) ? '#btn-a' : '#panel .talk'); };
    const m1 = await readStory(page, advance);
    check(m1 === 'create' || (await sheetOpen(page)), `A taps through the prologue (${m1})`);
    await tap('#sheet .sheet-foot button');
    const m2 = await readStory(page, advance);
    check(m2 === 'town', `A taps through the intro (${m2})`);
    await page.waitForTimeout(200);
    await tap('#quest-banner');
    await page.waitForTimeout(200);
    check(await page.evaluate(() => __sb.ui.sheets.open && document.querySelector('#sheet .tab.on')?.textContent === 'Quest'), 'tapping the new-quest banner opens the quest page');
    await shot(page, `ph-${w}-quest`);
    await tap('#sheet .sheet-foot button'); await page.waitForTimeout(150);
    await shot(page, `ph-${w}-town`);

    const cdp = await page.context().newCDPSession(page);
    const moved = await walk(page, async (d) => {
        const b = await page.locator(`.dbtn[data-dir=${d}]`).boundingBox();
        const pt = [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt });
        await page.waitForTimeout(180);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    });
    check(moved, 'the d-pad walks the hero');

    // 1.1.0: tap the ground and the hero walks there; tap a villager and they talk; A opens what is beside the hero
    const spotOf = (x, y) => page.evaluate(([tx, ty]) => {
        const v = __sb.view, c = v.cam, r = document.getElementById('view').getBoundingClientRect(), k = r.width / 384;
        return [r.left + (tx * 16 + 8 - c.camX) * c.Z * k, r.top + (ty * 16 + 8 - c.camY) * c.Z * k];
    }, [x, y]);
    const settle = () => page.waitForFunction(() => !__sb.ui.auto, null, { timeout: 5000 }).catch(() => {});
    await page.evaluate(() => { __sb.G.pos = { x: 23, y: 19, face: 2 }; __sb.ui.hideBanner(); });
    await page.waitForTimeout(400);
    await page.touchscreen.tap(...await spotOf(25, 17));
    await page.waitForTimeout(120); await settle();
    const to = await pos(page);
    check(to.x === 25 && to.y === 17, `a tap on the ground walks the hero there (${to.x},${to.y})`);
    await page.evaluate(() => { __sb.G.pos = { x: 23, y: 16, face: 2 }; });
    await page.waitForTimeout(400);
    await page.touchscreen.tap(...await spotOf(21, 15));
    await page.waitForTimeout(120); await settle(); await page.waitForTimeout(400);
    check((await page.evaluate(() => __sb.G.talk?.id)) === 'maribel', 'a tap on a villager walks up and talks');
    await tap('#btn-a'); await page.waitForTimeout(150);
    await page.evaluate(() => { __sb.G.pos = { x: 15, y: 15, face: 0 }; });
    await page.waitForTimeout(600);
    await tap('#btn-a'); await page.waitForTimeout(250);
    check((await page.evaluate(() => __sb.G.shop)) === 'workshop', 'A opens the door the hero faces');
    await tap('#sheet .sheet-foot button'); await page.waitForTimeout(200);
    const pic = await page.evaluate(() => { const s = document.getElementById('stage').getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect(); return { up: document.body.classList.contains('portrait'), ratio: s.height / s.width, big: innerHeight >= 800, over: p.width > 0 && p.top < s.bottom - 1 }; });
    if (pic.up) check(!pic.over && (!pic.big || pic.ratio > 0.8), `upright, the village uses the height of the phone (${pic.ratio.toFixed(2)} as tall as wide)`);

    // a held d-pad into a villager: the finger lifting off must not close their words (the dock appears under it)
    const hold = async (d, ms) => {
        const b = await page.locator(`.dbtn[data-dir=${d}]`).boundingBox();
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
        await page.waitForTimeout(ms);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(300);
    };
    await page.evaluate(() => { __sb.G.pos = { x: 30, y: 23, face: 0 }; });
    await hold('up', 500);
    check((await mode(page)) === 'talk', `holding the d-pad into a villager keeps their words up (${await mode(page)})`);
    await tap('#btn-a'); await page.waitForTimeout(150);
    check((await mode(page)) === 'town', 'A closes them');

    // 1.2.0: a lone hero at the gate is offered the Guild, and one tap there fills the party
    const lone = await page.evaluate(() => { const G = __sb.G; G.heroes = G.heroes.slice(0, 1); G.party = G.party.slice(0, 1); G.recruits = 0; G.pos = { x: 23, y: 30, face: 2 }; return G.party.length; });
    await hold('down', 900);
    check(lone === 1 && (await mode(page)) === 'prompt', `the World Gate asks a lone hero before they set out (${await mode(page)})`);
    await page.locator('#panel .opt', { hasText: 'Go to the Guild' }).tap();
    await page.waitForTimeout(400);
    await page.locator('#sheet .opt.team').tap();
    await page.waitForTimeout(300);
    const team = await page.evaluate(() => ({ n: __sb.G.party.length, cls: new Set(__sb.G.heroes.map((x) => x.main)).size, names: new Set(__sb.G.heroes.map((x) => x.name)).size }));
    check(team.n === 4 && team.cls === 4 && team.names === 4, `one tap at the Guild hires a full party of different classes and names (${JSON.stringify(team)})`);
    await tap('#sheet .sheet-foot button'); await page.waitForTimeout(200);
    // the leader's walk: their sheet is loaded, and the stride changes as they go
    await page.evaluate(() => { __sb.G.pos = { x: 23, y: 20, face: 2 }; });
    await page.waitForTimeout(400);
    const steps = await page.evaluate(async () => {
        const v = __sb.view, real = v.walker.bind(v), seen = new Set();
        v.walker = (h, x, y, face, dist, moving, tall) => { seen.add(moving ? Math.floor(dist / 0.6) % 4 : 'still'); real(h, x, y, face, dist, moving, tall); };
        for (let i = 0; i < 4; i++) { __sb.act({ t: 'tmove', dx: 0, dy: 1 }); await new Promise((r) => setTimeout(r, 170)); }
        await new Promise((r) => setTimeout(r, 400));
        delete v.walker;
        return { seen: seen.size, still: seen.has('still'), sheets: Object.keys(v.img).filter((k) => k.startsWith('walk-') && v.img[k].naturalWidth > 0).length };
    });
    check(steps.seen >= 4 && steps.still && steps.sheets >= 1, `the hero takes steps while walking and stands when they stop (${JSON.stringify(steps)})`);

    // the reported freeze: rest at the inn, then hold the d-pad down out of the south gate
    await page.evaluate(() => { __sb.G.shop = 'inn'; });
    await page.waitForTimeout(250);
    await tap('#sheet .opt');
    await page.waitForTimeout(250);
    const day = await page.evaluate(() => __sb.G.day);
    await tap('#sheet .sheet-foot button'); await page.waitForTimeout(200);
    await page.evaluate(() => { __sb.G.pos = { x: 23, y: 27, face: 2 }; });
    await hold('down', 1600);
    const out = await page.evaluate(() => ({ m: __sb.mode, loc: __sb.G.loc }));
    check(day === 2 && out.m === 'world' && out.loc.node === 'hearthmere', `after a night at the inn the d-pad walks out of the gate onto the map, and lifting the finger goes nowhere (${out.m} ${out.loc.node})`);
    await tap('#panel .opt');
    await page.waitForTimeout(400);
    check((await mode(page)) === 'town', 'and the game still answers: back into Hearthmere');
    noErrors('the gate');

    const small = await page.evaluate(() => {
        const bad = [];
        for (const el of document.querySelectorAll('#touch button, #btn-menu, #back-link')) {
            const r = el.getBoundingClientRect();
            if (!r.width) continue;
            if (r.width < 44 || r.height < 44 || r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(`${el.id || el.dataset.dir} ${Math.round(r.width)}×${Math.round(r.height)} @${Math.round(r.left)},${Math.round(r.top)}`);
        }
        return bad;
    });
    check(!small.length, `controls are ≥ 44 px and on screen${small.length ? ' (' + small.join('; ') + ')' : ''}`);
    const dense = await page.evaluate(() => { const v = document.getElementById('view'); return v.width / v.getBoundingClientRect().width; });
    check(dense > 1.9, `a phone's canvas is drawn at its pixel density (${dense.toFixed(2)}×)`);
    const fit = await page.evaluate(() => {
        const r = document.getElementById('view').getBoundingClientRect();
        const vv = window.visualViewport;
        return r.left >= -1 && r.top >= -1 && r.right <= vv.width + 1 && r.bottom <= vv.height + 1;
    });
    check(fit, 'the canvas sits inside the visible viewport');

    // 1.0.3: on a tall screen the space under the picture shows the party while walking about; the deck stays at the bottom
    const field = await page.evaluate(() => {
        const panel = document.getElementById('panel'), touch = document.getElementById('touch');
        const pr = panel.getBoundingClientRect(), tr = touch.getBoundingClientRect();
        return {
            portrait: document.body.classList.contains('portrait'), shown: !panel.hidden,
            heroes: panel.querySelectorAll('.fhero').length, party: __sb.G.party.length,
            gap: Math.round(innerHeight - tr.bottom), overlap: !panel.hidden && pr.bottom > tr.top + 1,
        };
    });
    if (field.portrait) {
        check(field.shown && field.heroes === field.party && !field.overlap, `walking in Hearthmere, the space under the picture shows the party (${field.heroes}/${field.party} heroes)`);
        check(field.gap < 40, `the touch deck sits at the bottom of a tall screen (${field.gap} px above the edge)`);
        // 1.0.5: on a phone the window scrolled and cut off its menu buttons; they stay on screen and on top now,
        // with a full party of four
        await page.evaluate(() => { for (const [name, cls] of [['Gwyn', 'thief'], ['Bree', 'mage'], ['Odo', 'monk']]) __sb.act({ t: 'recruit', name, cls, look: `${cls}_m` }); });
        await page.waitForTimeout(300);
        const hidden = await page.evaluate(() => [...document.querySelectorAll('#panel .fmenu .opt')].filter((b) => {
            const r = b.getBoundingClientRect();
            return !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) || r.height < 44;
        }).map((b) => b.textContent));
        check(!hidden.length, `the party window's menu buttons are all on screen and ≥ 44 px${hidden.length ? ' (' + hidden.join(', ') + ')' : ''}`);
        await tap('#panel .fhero');
        await page.waitForTimeout(200);
        check(await page.evaluate(() => __sb.ui.sheets.open && !!document.querySelector('#sheet .hero-card')), "tapping a hero opens their page");
        // 1.0.6: equip best, from a hero's Equip page
        await page.evaluate(async () => { const core = await import('./js/sim/core.js'); core.addGear(__sb.G, 'sword4', 0); });
        await tap('#sheet .tab[data-k=tab-hero-eq]'); await page.waitForTimeout(150);
        const lead = await page.evaluate(() => __sb.G.heroes[0].eq.weapon);
        await tap('#sheet .bestbar .btn'); await page.waitForTimeout(150);
        const best = await page.evaluate(() => { const G = __sb.G; const g = G.gear.find((x) => x.uid === G.heroes[0].eq.weapon); return g?.id; });
        check(best === 'sword4' && lead !== null, `"Equip best" puts the better sword on the hero (${best})`);
        await tap('#sheet .sheet-foot button'); await page.waitForTimeout(150);
        for (let i = 0; i < 3 && (await sheetOpen(page)); i++) { await tap('#sheet .sheet-foot button'); await page.waitForTimeout(150); }
        await tap('#panel .fmenu .opt:nth-child(2)');
        await page.waitForTimeout(200);
        check(await page.evaluate(() => __sb.ui.sheets.open && document.querySelector('#sheet .tab.on')?.textContent === 'Items'), 'its Items button opens the Items page');
        for (let i = 0; i < 3 && (await sheetOpen(page)); i++) { await tap('#sheet .sheet-foot button'); await page.waitForTimeout(150); }
        check((await mode(page)) === 'town' && !(await sheetOpen(page)), 'and the menu closes back to the village');
        // 1.0.6: sell all junk at the smithy, in one tap
        await page.evaluate(async () => { const core = await import('./js/sim/core.js'); core.addItem(__sb.G, 'old_boot', 3); core.addGear(__sb.G, 'sword1', 0); __sb.G.shop = 'smithy'; });
        await page.waitForTimeout(250);
        await tap('#sheet .tab[data-k=tab-smith-hearthmere-sell]'); await page.waitForTimeout(150);
        const g0 = await page.evaluate(() => __sb.G.gold);
        await tap('#sheet .opt.junk'); await page.waitForTimeout(150);
        const sold = await page.evaluate(() => ({ boots: __sb.G.inv.old_boot || 0, gold: __sb.G.gold, off: document.querySelector('#sheet .opt.junk')?.disabled }));
        check(sold.boots === 0 && sold.gold > g0 && sold.off, `"Sell all junk" sells the boots and spare gear (+${sold.gold - g0} G)`);
        for (let i = 0; i < 3 && (await sheetOpen(page)); i++) { await tap('#sheet .sheet-foot button'); await page.waitForTimeout(150); }
        // 1.0.6: auto-battle can be stopped while the fight is playing (the button used to wait for a pause that never came)
        await page.evaluate(async () => {
            const { startBattle } = await import('./js/sim/battle.js');
            startBattle(__sb.G, [{ mid: 'dire_rat', lv: 3 }, { mid: 'dire_rat', lv: 3 }, { mid: 'mosslet', lv: 3 }], { bg: 'bg-forest' });
            __sb.act({ t: 'noop' });
        });
        await page.waitForTimeout(900);
        await tap('#panel .opt:has-text("Auto-battle")');
        await page.waitForFunction(() => __sb.view.busy(), null, { timeout: 5000 }).catch(() => {});
        const during = await page.evaluate(() => ({ busy: __sb.view.busy(), stop: !!document.querySelector('#panel .opt.stop') }));
        check(during.stop, `while auto-battle plays, its Stop button is on screen (${JSON.stringify(during)})`);
        await tap('#panel .opt.stop');
        await page.waitForFunction(() => __sb.G.battle?.phase === 'over' || (!__sb.view.busy() && !!document.querySelector('#panel .bcmd')), null, { timeout: 15000 }).catch(() => {});
        const back = await page.evaluate(() => ({ auto: __sb.ui.autoBattle, cmds: !!document.querySelector('#panel .bcmd'), ph: __sb.G.battle?.phase }));
        check(!back.auto && (back.cmds || back.ph === 'over'), `stopping it hands the next round back to the player (${JSON.stringify(back)})`);
        await page.evaluate(() => { __sb.ui.autoBattle = true; __sb.ui.sig = ''; });
        await page.waitForFunction(() => __sb.G.battle?.phase === 'over' && !__sb.view.busy(), null, { timeout: 30000 }).catch(() => {});
        await page.evaluate(() => __sb.ui.endBattle());
        check(!(await page.evaluate(() => __sb.ui.autoBattle)), 'auto-battle ends with its fight: the next one starts with the commands');
        // 1.0.7: the map is drawn closer on a phone, the camera follows the hero, and the zoom button cycles 1×, 1.5×, 2×
        await page.waitForFunction(() => __sb.mode === 'town', null, { timeout: 5000 }).catch(() => {});
        await page.evaluate(() => __sb.ui.hideBanner());
        await page.waitForTimeout(150);
        const z0 = await page.evaluate(() => ({ z: __sb.view.zoom, btn: !document.getElementById('btn-zoom').hidden }));
        check(z0.z === 1.5 && z0.btn, `a phone draws Hearthmere at 1.5× with a zoom button (${JSON.stringify(z0)})`);
        const zs = [];
        for (let i = 0; i < 3; i++) { await tap('#btn-zoom'); await page.waitForTimeout(80); zs.push(await page.evaluate(() => __sb.view.zoom)); }
        check(zs.join() === '2,1,1.5', `the zoom button cycles 2×, 1×, 1.5× (${zs.join()})`);
        const glide = await page.evaluate(async () => {
            const x0 = __sb.G.pos.x; __sb.act({ t: 'tmove', dx: x0 > 20 ? -1 : 1, dy: 0 });
            await new Promise((r) => setTimeout(r, 40)); const mid = __sb.view.fol?.x;
            await new Promise((r) => setTimeout(r, 400)); return { x0, x1: __sb.G.pos.x, mid, end: __sb.view.fol?.x };
        });
        check(glide.x1 !== glide.x0 && glide.mid !== glide.x0 && glide.mid !== glide.x1 && glide.end === glide.x1, `the hero glides a step instead of jumping (${JSON.stringify(glide)})`);
        // 1.0.7: the dungeon's automap, small in the corner or large over the picture
        await page.evaluate(() => {
            const G = __sb.G; G.loc = { at: 'world', node: 'thornwood' };
            __sb.act({ t: 'enter', d: 'forest', floor: 1 });
            while (__sb.mode === 'scene') __sb.act({ t: 'scene' });
            __sb.ui.hideBanner();
        });
        await page.waitForTimeout(250);
        await tap('#btn-map'); await page.waitForTimeout(150);
        const opened = await page.evaluate(() => __sb.view.bigMap && __sb.view.mapRect.w > 150);
        await page.waitForTimeout(400);
        await tap('#view'); await page.waitForTimeout(150);
        const closed = await page.evaluate(() => !__sb.view.bigMap);
        check(opened && closed, `in a dungeon the map button opens a large automap and a tap closes it (${opened} ${closed})`);
        await page.evaluate(() => { const G = __sb.G; G.dun = null; G.loc = { at: 'town', town: 'hearthmere', node: 'hearthmere' }; __sb.act({ t: 'noop' }); });
        // 1.0.8: a window of choices on a tall screen (a battle, the world map) gets the whole height: the deck steps aside
        await page.evaluate(async () => {
            const { startBattle } = await import('./js/sim/battle.js');
            startBattle(__sb.G, [{ mid: 'dire_rat', lv: 1 }], { bg: 'bg-forest' });
            __sb.act({ t: 'noop' });
        });
        await page.waitForFunction(() => !__sb.view.busy() && !!document.querySelector('#panel .bcmd'), null, { timeout: 8000 }).catch(() => {});
        const bfit = await page.evaluate(() => {
            const deck = [...document.querySelectorAll('#touch button')].some((b) => b.getBoundingClientRect().width > 0);
            const p = document.getElementById('panel'), opts = [...p.querySelectorAll('.bcmd .opt, .bauto .opt')];
            const last = opts.at(-1)?.getBoundingClientRect();
            return { deck, n: opts.length, lastBottom: Math.round(last?.bottom ?? 0), h: innerHeight, scrolls: p.scrollHeight > p.clientHeight + 1 };
        });
        check(!bfit.deck && bfit.n >= 7 && bfit.lastBottom <= bfit.h && !bfit.scrolls, `in a battle on a tall screen the deck steps aside and every command fits (${JSON.stringify(bfit)})`);
        await page.evaluate(() => { __sb.ui.autoBattle = true; __sb.ui.sig = ''; });
        await page.waitForFunction(() => __sb.G.battle?.phase === 'over' && !__sb.view.busy(), null, { timeout: 30000 }).catch(() => {});
        await page.evaluate(() => __sb.ui.endBattle());
        await page.waitForFunction(() => __sb.mode === 'town', null, { timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(150);
        check(await page.locator('#btn-a').isVisible(), 'and walking about brings the deck back');
    } else {
        check(!field.heroes, 'a wide screen keeps the picture clear: no party window over it');
        // 1.0.4: a phone on its side puts a window in a column beside the picture, not over it and under the touch deck
        await page.evaluate(() => { __sb.G.loc = { at: 'world', node: 'hearthmere' }; __sb.act({ t: 'noop' }); });
        await page.waitForTimeout(400);
        const sideBy = await page.evaluate(() => {
            const s = document.getElementById('stage').getBoundingClientRect(), p = document.getElementById('panel').getBoundingClientRect();
            const deck = [...document.querySelectorAll('#touch button')].some((b) => b.getBoundingClientRect().width > 0);
            // 1.0.8: the place name and the gold must not run into each other on the smaller picture
            const a = document.getElementById('hud-where').getBoundingClientRect(), g = document.getElementById('hud-gold').getBoundingClientRect();
            const clash = a.width > 0 && a.right > g.left && a.left < g.right && a.bottom > g.top && a.top < g.bottom;
            return { side: document.body.classList.contains('side'), deck, apart: p.left >= s.right - 1, inside: p.right <= innerWidth + 1 && p.bottom <= innerHeight + 1 && p.top >= -1, h: Math.round(p.height), clash };
        });
        check(sideBy.side && !sideBy.deck && sideBy.apart && sideBy.inside && !sideBy.clash, `on its side, the map's roads sit in a column beside the picture, on screen, with the deck put away (${JSON.stringify(sideBy)})`);
        await tap('#panel .opt');          // Enter Hearthmere, by a tap
        await page.waitForTimeout(400);
        check((await mode(page)) === 'town' && !(await page.evaluate(() => document.body.classList.contains('side'))) && (await page.locator('#btn-a').isVisible()), 'and walking in the village gives the whole picture and the deck back');
    }
    noErrors('the field window');

    await tap('#btn-b');
    await page.waitForTimeout(200);
    check(await sheetOpen(page), 'B opens the menu');
    await shot(page, `ph-${w}-menu`);
    // the dialog rule: with a very long list, scrolled to either end, Close and the tabs stay on screen and on top
    const pinned = await page.evaluate(() => {
        const sheet = document.querySelector('#sheet .sheet');
        const foot = sheet.querySelector('.sheet-foot');
        // the filler goes where a long list would: after the tabs, inside their own section
        sheet.querySelector('.tabs').parentElement.append(Object.assign(document.createElement('div'), { style: 'height:2000px' }));
        const bad = [];
        for (const y of [0, 1e6]) {
            sheet.scrollTop = y;
            const s = sheet.getBoundingClientRect();
            for (const el of [foot.querySelector('button'), sheet.querySelector('.tabs .tab')]) {
                if (!el) { bad.push('missing'); continue; }
                const r = el.getBoundingClientRect();
                const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                if (r.top < s.top - 1 || r.bottom > s.bottom + 1 || r.bottom > innerHeight || !el.contains(hit)) bad.push(`${el.textContent}@${y}`);
            }
        }
        return bad;
    });
    check(!pinned.length, `the menu's tabs and Close stay pinned over a long list${pinned.length ? ' (' + pinned.join(' ') + ')' : ''}`);
    await tap('#btn-b'); await page.waitForTimeout(150);
    // 1.0.8: every setting is a thumb-sized control (the sliders were 16 px tall)
    if (!(await sheetOpen(page))) await page.evaluate(() => __sb.ui.openMenu());
    await page.waitForTimeout(150);
    await tap('#sheet .tab:has-text("System")'); await page.waitForTimeout(150);
    await tap('#sheet .opt:has-text("Settings")'); await page.waitForTimeout(150);
    const sets = await page.evaluate(() => {
        const bad = [];
        const d = document.querySelector('#settings [data-close]').getBoundingClientRect();
        if (!document.querySelector('#settings').contains(document.elementFromPoint(d.left + d.width / 2, d.top + d.height / 2))) bad.push('Settings is under the menu');
        for (const el of document.querySelectorAll('#settings input, #settings select, #settings button')) {
            const r = el.getBoundingClientRect();
            if (r.width && (r.height < 44 || r.width < 44)) bad.push(`${el.id || el.textContent} ${Math.round(r.width)}×${Math.round(r.height)}`);
        }
        return bad;
    });
    check(!sets.length, `Settings opens over the menu, and its sliders, lists and buttons are ≥ 44 px${sets.length ? ' (' + sets.join('; ') + ')' : ''}`);
    await tap('#settings [data-close]'); await page.waitForTimeout(150);
    check(await page.evaluate(() => document.getElementById('settings').hidden && __sb.ui.sheets.open), 'and Done goes back to the menu');
    for (let i = 0; i < 3 && (await sheetOpen(page)); i++) { await tap('#sheet .sheet-foot button'); await page.waitForTimeout(150); }
    check(await noHScroll(page), 'no sideways scroll');
    noErrors(`phone ${w}×${h}`);
}

// ------------------------------------------------------------------ blocked storage
async function nostorage() {
    console.log('storage blocked');
    const page = await open({ width: 1024, height: 700 }, { nostorage: true });
    await page.click('[data-act=new]');
    await readStory(page, () => page.keyboard.press('Enter'));
    await page.locator('#sheet .sheet-foot button', { hasText: 'Begin the journey' }).click();
    const m = await readStory(page, () => page.keyboard.press('Enter'));
    check(m === 'town', `plays to Hearthmere with storage blocked (${m})`);
    const r = await page.evaluate(() => { __sb.G.shop = 'inn'; return __sb.act({ t: 'rest' }); });
    await page.waitForTimeout(200);
    check(typeof r === 'string', `resting at the inn (a save) is harmless (${r})`);
    noErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844); await phone(390, 664); await phone(844, 390); }
    if (want('nostorage')) await nostorage();
} catch (e) {
    console.log('  FAIL threw:', e.message);
    fails++;
} finally {
    if (browser) await browser.close();
}
console.log(fails ? `\n${fails} check(s) failed` : '\nall browser checks passed');
process.exit(fails ? 1 : 0);
