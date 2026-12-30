/**
 * dragonflytest.mjs — the dragonfly companion (companion.js, dragonfly.js,
 * dragonfly-ui.js, dragonfly-talk.js), in Node and in real Chromium.
 *
 * Node: the talk module on its own: news from js/updates.json (new since your
 * last visit, the newest game, updates), greetings that count visits, names
 * cleaned, every place's words, looks and unlocks.
 *
 * Browser, fresh storage: it waits on the lamp at the end of the dock, flies
 * over when you arrive and opens the meeting; you name it and it joins (HUD
 * portrait, name). It finds the Hub and a genre path with you and says so; it
 * flies ahead to a landmark; it counts a statue you stand at; the Travel tab
 * lists only where you have been and flies you back to the dock, to a game's
 * statue, into the Hut and down to the Violet Line, and it follows you into
 * each of those scenes. Snacks, a trick, a new look and a rename; Catch me!
 * by clicking it; the panel by K. Reload as a returning visitor 2 hours later:
 * the visit is counted, it greets you by number and its hunger has grown.
 * "Not now" sends it back to the lamp. Sent from the Pocket Garden
 * (index.html?go=place:tree): it flies you there once you are on the island,
 * and a snack given there in another tab reaches it at once. On the title
 * screen, while the island loads, a dragonfly in your dragonfly's colours
 * loops the card, in front of it and behind it, trailing sparkles.
 * It flies you into every hidden place, one straight after another, and out of each;
 * a second flight begun during the first is refused. Its hints begin with what there
 * is to do where you stand and count what the places have saved; the totals it quotes
 * are checked against the places' own lists. A miss in Catch me! doesn't walk you off.
 * Esc closes its panel and nothing else, K does nothing under the library. A damaged
 * memory is mended, and what another tab did (or a page kept by the Back button) is
 * merged, not undone. It points out the fox when it comes by.
 * ?dragonfly=0 builds nothing. A phone
 * (touch only): the HUD button is at least 44 px and clear of the top bar,
 * and the panel fits the screen. No console errors throughout.
 *
 *   python3 -m http.server 8077            # from the REPO ROOT
 *   node garden/dev/dragonflytest.mjs
 *
 * Env: BASE, THREE_PKG, PW_CHROMIUM_PATH (see browsertest.mjs), SHOTS=1 for screenshots.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as T from '../js/dragonfly-talk.js';
import games from '../../js/gamedata.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = process.env.THREE_PKG ?? path.join(HERE, 'package');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8077';
const OUT = path.join(HERE, 'shots');
const SHOTS = !!process.env.SHOTS;
if (SHOTS) fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const check = (cond, msg) => {
    if (!cond) throw new Error('FAILED: ' + msg + (errors.length ? '\n  ' + errors.slice(0, 5).join('\n  ') : ''));
    console.log('  ok  ' + msg);
};

// ------------------------------------------------------------------ node: the words
console.log('talk');
{
    const upd = JSON.parse(fs.readFileSync(path.join(HERE, '../../js/updates.json'), 'utf8')).games;
    const ids = Object.keys(upd).filter((id) => games.some((g) => g.id === id));
    const last = Math.max(...ids.map((id) => Date.parse(upd[id].added)));
    const now = last + 3 * 36e5;
    const news = T.buildNews(games, upd, now, last - 1);
    check(news[0].kind === 'since' && /new game/.test(news[0].text), `news starts with what is new since your last visit: "${news[0].text}"`);
    const newest = news.find((n) => n.kind === 'newest');
    check(newest && newest.game && newest.text.includes(newest.game.title) && /3 hours ago/.test(newest.text), `the newest game is named, with when: "${newest?.text}"`);
    check(news.some((n) => n.kind === 'update'), 'recent updates are in the news');
    check(news.at(-1).kind === 'count' && news.at(-1).text.includes(String(games.length)), 'and the count of games');
    const noUpd = T.buildNews(games, null, now);
    check(noUpd.length === 2 && noUpd[0].game.id === [...games].sort((a, b) => b.id.localeCompare(a.id, undefined, { numeric: true }))[0].id, 'without updates.json it still knows the newest game (by id)');
    const g = T.greeting('Pip', { visits: 7, prevSeen: now - 3 * 864e5 }, now, { night: 0.9 });
    check(/7th visit/.test(g) && /3 days ago/.test(g) && /lamps are lit/.test(g), `the greeting counts visits and days: "${g}"`);
    check(/ages/.test(T.greeting('Pip', { visits: 2, prevSeen: now - 60 * 864e5 }, now)), 'a long absence is noticed');
    check(T.cleanName('  <Glim\u0007mer>   the  Bold and Very Shiny ') === 'Glimmer the Bold a', 'names lose markup and control characters, and are cut to 18');
    check(T.cleanName('   ') === '', 'a blank name is empty');
    check(T.PLACES.every((p) => p.about && p.name && p.icon && (p.zone || p.landmark || p.room)), 'every place has its words and a way to find it');
    check(T.PLACES.filter((p) => p.id !== 'dock').every((p) => p.hint), 'every place but the dock has a hint');
    check(new Set(T.PLACES.map((p) => p.id)).size === T.PLACES.length, 'place ids are unique');
    check(T.placeForRoom('mine').id === 'cove' && T.placeForZone('ship').id === 'wharf' && T.placeForZone('The Great Tree').id === 'tree', 'rooms, areas and landmarks map to places');
    const mem = { games: {}, places: {}, visits: 1 };
    check(T.ACCESSORIES.filter((a) => a.unlock && a.unlock(mem)).length === 0, 'the special accessories start locked');
    check(T.ACCESSORIES.find((a) => a.id === 'lantern').unlock({ ...mem, visits: 3 }), 'the lantern unlocks on the third visit');
    const d = T.decay(0.8, 0.9, 6);
    check(d.full === 0 && d.joy > 0.5, 'six hours away empties its tummy, and it is still fond of you');
    // the totals its hints quote are the places' own (their modules need a browser, so their lists are counted from the source)
    const src = (f) => fs.readFileSync(path.join(HERE, '../js', f), 'utf8');
    const list = (f, start, item) => { const t = src(f), i = t.indexOf(start); if (i < 0) throw new Error(`${start} is not in ${f}`); return (t.slice(i, t.indexOf('\n];', i)).match(item) || []).length; };
    const id = /\bid: '/g;
    check(T.TOTALS.fish === list('fish.js', 'export const SPECIES', id) && T.TOTALS.stars === list('scope.js', 'const KINDS', id) && T.TOTALS.fortunes === list('arcade-fortune.js', 'export const FORTUNES', /^    ['"`]/gm)
        && T.TOTALS.seaKinds === list('sea-life.js', 'export const SEA_LIFE', id) && T.TOTALS.seaFinds === list('sea-wonders.js', 'export const WONDERS', id) && src('ship-voyage.js').includes(`HOLD = ${T.TOTALS.chests};`), 'the totals its hints quote match the pier, the telescope, the arcade, the sea and the galleon');
    check(T.PLACES.every((p) => p.area !== 'hidden' || T.PLACE_BY_ID[p.via]?.area === 'island'), 'every hidden place knows which door on the island leads to it');
    const everywhere = Object.fromEntries(T.PLACES.map((p) => [p.id, 1]));
    const saves = { fishLog: { a: 1, b: 1 }, gearfallCogs: ['house', 'crater'], shipHaul: 40, carousel: { ridden: ['dragon'], brass: 3 }, seaLog: { x: 2 }, rocketLog: { kinds: ['ice'] } };
    const prog = Object.fromEntries(T.progress(everywhere, (k) => saves[k] ?? null, 100).map((x) => [x.thing.id, x]));
    check(prog.fish.n === 2 && prog.cogs.n === 2 && prog.cogs.of === 4 && prog.chests.done && prog.brass.done && prog.worlds.n === 1 && !prog.giant.done, 'it reads how far you have got from the places’ own saves');
    check(Object.values(prog).every((x) => { const t = x.thing.todo(x.n, x.of, (k) => saves[k] ?? null); return t.length > 20 && !/undefined|null|NaN/.test(t); }) && T.progress(everywhere, () => 'junk', 100).every((x) => x.n === null || Number.isFinite(x.n)), 'every thing to do has its hint, and a damaged save does no harm');
    check(T.progress({ dock: 1 }, () => null, 100).length === 0, 'and nothing is given away about places you have not found');
    check(T.moodOf(0.1, 0.9).word === 'Hungry' && T.moodOf(0.6, 0.9).word === 'Overjoyed', 'moods');
}

// ------------------------------------------------------------------ the browser
const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});

async function open({ viewport = { width: 960, height: 600 }, touch = false, url = '', storage = null } = {}) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((seed) => {
        try {
            if (sessionStorage.getItem('df-seeded')) return;
            sessionStorage.setItem('df-seeded', '1');
            localStorage.clear();
            if (seed) for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
        } catch {
            /* ignore */
        }
    }, storage);
    if (fs.existsSync(PKG)) {
        await ctx.route('https://unpkg.com/**', (route) => {
            const rel = new URL(route.request().url()).pathname.replace(/^\/three@0\.165\.0\//, '');
            const file = path.join(PKG, rel);
            if (!fs.existsSync(file)) return route.abort();
            route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(file) });
        });
    }
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    const page = await ctx.newPage();
    page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()));
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message + '\n' + e.stack));
    await page.goto(`${BASE}/index.html?debug&enter&bigdt&pr=0.4&t=0.4&w=clear${/fox=/.test(url) ? '' : '&fox=0'}${url}`);
    const G = (expr) => page.evaluate(`(() => { const g = window.__garden, c = g?.companion; return ${expr}; })()`);
    const until = (expr, timeout = 300000) => page.waitForFunction(`(() => { const g = window.__garden, c = g?.companion; return ${expr}; })()`, null, { timeout, polling: 100 }).catch(async (e) => {
        const st = await page.evaluate(() => { const c = window.__garden?.companion; return c && JSON.stringify({ mode: c.mode, active: c.active, activeFor: c.activeFor, met: c.met, here: c.here }); }).catch(() => '');
        throw new Error(`timed out waiting for ${expr} (${st})` + (errors.length ? '\n  ' + errors.slice(0, 5).join('\n  ') : ''), { cause: e });
    });
    const frames = (n) => page.evaluate((n) => new Promise((res) => { let k = 0; const f = () => (++k >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
    const shot = async (name) => {
        if (!SHOTS) return;
        await frames(3);
        await page.screenshot({ path: path.join(OUT, `dragonfly-${name}.png`), timeout: 180000 });
    };
    await until('g?.entered', 900000);
    // hold the clock still: with ?bigdt a day goes by in minutes
    await G('g.sky.paused = true');
    // DOM buttons are pressed from inside the page: under software GL a frame can take long enough for
    // Playwright's own click to time out waiting on it (the 3D dragonfly gets real mouse clicks)
    page.btn = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
    page.setVal = (sel, v) => page.evaluate(([s, v]) => (document.querySelector(s).value = v), [sel, v]);
    return { ctx, page, G, until, frames, shot };
}

try {
    // -------------------------------------------------------------- the title screen
    // (three.js is held back so the title stays up: the dragonfly flies from the first frame, before main.js)
    console.log('title');
    {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
        await ctx.route('https://unpkg.com/**', () => {});
        await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
        await ctx.addInitScript(() => localStorage.setItem('garden.companion', JSON.stringify({ met: true, look: { body: 'ruby', wings: 'amber' } })));
        const page = await ctx.newPage();
        const titleErrors = [];
        page.on('pageerror', (e) => titleErrors.push(e.message));
        // (the module waiting on three.js holds up the load event, so don't wait for it)
        await page.goto(`${BASE}/index.html`, { waitUntil: 'commit' });
        await page.waitForSelector('.tdf', { state: 'attached', timeout: 30000 });
        const seen = await page.evaluate(() => new Promise((res) => {
            const out = { layers: new Set(), xs: [], sparks: 0, colour: '' };
            const t0 = performance.now();
            const card = document.querySelector('.title-card').getBoundingClientRect();
            const step = () => {
                const d = document.querySelector('.tdf');
                if (d && +d.style.opacity > 0.5) {
                    out.layers.add(d.parentElement.classList.contains('tdf-front') ? 'front' : 'back');
                    const m = /translate\(([-\d.]+)px/.exec(d.style.transform);
                    if (m) out.xs.push(+m[1]);
                    out.colour = d.style.getPropertyValue('--tdf-a');
                }
                out.sparks = Math.max(out.sparks, document.querySelectorAll('.tdf-spark').length);
                if (performance.now() - t0 < 9000) requestAnimationFrame(step);
                else res({ layers: [...out.layers], minX: Math.min(...out.xs), maxX: Math.max(...out.xs), sparks: out.sparks, colour: out.colour, card: { l: card.left, r: card.right } });
            };
            requestAnimationFrame(step);
        }));
        check(seen.layers.includes('front') && seen.layers.includes('back'), `while the island loads, a dragonfly loops the title card, in front of it and behind it (${seen.layers.join(', ')})`);
        check(seen.minX < seen.card.l + 10 && seen.maxX > seen.card.r - 10, `out past its left edge and round past its right (x ${Math.round(seen.minX)}–${Math.round(seen.maxX)}, card ${Math.round(seen.card.l)}–${Math.round(seen.card.r)})`);
        check(seen.sparks > 8, `trailing sparkles (${seen.sparks} at once)`);
        check(seen.colour === '#ff4d63', 'in the colours of your own dragonfly');
        check(titleErrors.length === 0, 'no errors from it');
        await ctx.close();
    }

    // -------------------------------------------------------------- first meeting
    console.log('meeting');
    let { ctx, page, G, until, frames, shot } = await open();
    check(await G("c.mode === 'perch' || c.mode === 'approach' || c.mode === 'meeting'"), 'a dragonfly is on the dock when you arrive');
    const perch = await G('({ x: c.perch.x, y: c.perch.y, z: c.perch.z, dock: g.layout.dock.end, deck: g.layout.dock.y })');
    check(Math.abs(perch.z - (perch.dock - 0.6)) < 0.5 && perch.y > perch.deck + 2.5, `it perches on the lamp at the end of the dock (y ${perch.y.toFixed(2)})`);
    check(await G('document.getElementById("df-hud").hidden'), 'no companion HUD before you have met');
    await until("c.mode === 'meeting' && !document.getElementById('df-meet').hidden", 120000);
    check(await G('c.df.pos.distanceTo(g.camera.position) < 2.5'), 'it flies over to you and the meeting opens');
    check(await G("/Hello/.test(document.getElementById('df-meet-text').textContent) && document.querySelectorAll('#df-meet-ideas .chip').length === 4"), 'it introduces itself and offers four name ideas');
    await shot('1-meeting');
    // "Not now" first: back to the lamp
    await page.btn('#df-meet-later');
    check(await G("c.mode === 'return' && document.getElementById('df-meet').hidden && !c.met"), '"Not now" sends it back to the lamp');
    await until("c.mode === 'perch'", 60000);
    check(true, 'and it settles on the lamp');
    // clicking it brings it back
    await frames(4);
    const sp = await G('(() => { const s = c.df.screen(g.camera, innerWidth, innerHeight); return s && { x: s.x, y: s.y }; })()');
    if (sp) {
        await page.mouse.click(sp.x, sp.y);
    } else {
        // the lamp is behind you: turn round to face it
        await G("(() => { const p = g.controls.pos; g.controls.yaw = Math.atan2(-(c.perch.x - p.x), -(c.perch.z - p.z)); g.controls.pitch = 0.5; })()");
        await frames(4);
        const s2 = await G('(() => { const s = c.df.screen(g.camera, innerWidth, innerHeight); return s && { x: s.x, y: s.y }; })()');
        check(!!s2, 'the dragonfly on its lamp is on screen');
        await page.mouse.click(s2.x, s2.y);
    }
    await until("c.mode === 'meeting'", 60000);
    check(true, 'clicking it on its lamp brings it back to meet you');
    await page.setVal('#df-meet-name', 'Glimmer');
    await page.btn('#df-meet-go');
    check(await G("c.met && c.name === 'Glimmer' && c.mode === 'follow'"), 'naming it: it joins you');
    await until("!document.getElementById('df-hud').hidden", 10000);
    check(await G("document.getElementById('df-name').textContent === 'Glimmer' && c.log.some((l) => /Glimmer! What a lovely name/.test(l.text))"), 'its portrait and name are in the corner, and it says hello');
    check(await G("JSON.parse(localStorage.getItem('garden.companion')).name === 'Glimmer' && !!JSON.parse(localStorage.getItem('garden.companion')).places.dock"), 'it remembers its name, and the dock');
    await shot('2-joined');

    // -------------------------------------------------------------- following and finding
    console.log('finding');
    await G('g.controls.teleport(0, 11, 0)');
    await until("!!c.mem.places.hub", 30000);
    check(await G("c.df.group.parent === g.scene && c.df.pos.distanceTo(g.camera.position) < 4"), 'it keeps up with you (to the Hub) and finds it');
    // a genre path
    const path0 = await G('(() => { const sp = g.layout.spokes[0]; const { x, z } = sp.pts[Math.floor(sp.pts.length / 2)]; return { x, z, id: sp.genre.id, name: sp.genre.name }; })()');
    await G(`(c.view.hush(), g.controls.teleport(${path0.x}, ${path0.z}, 0))`);
    await until(`!!c.mem.places['path:${path0.id}']`, 30000);
    await until(`c.log.some((l) => l.text.includes(${JSON.stringify(path0.name)}))`, 30000);
    check(true, `it tells you about ${path0.name}`);
    // the eighth find is a path as often as not: the flower crown must be announced all the same
    await G(`(() => { const P = c.mem.places; c.kept = { ...P }; for (const k of Object.keys(P)) delete P[k]; for (let i = 0; i < 7; i++) P['path:x' + i] = 1; c.earned.delete('crown'); c.view.hush(); c.queue.length = 0; })()`);
    await until("c.log.some((l) => /flower crown/.test(l.text) && l.actions.some((a) => a.label === 'Put it on'))", 60000);
    check(true, 'the eighth find earns the flower crown, path or place, and it offers to put it on');
    await G(`(() => { c.mem.places = c.kept; c.view.hush(); c.queue.length = 0; })()`);
    // a statue
    const st = await G('(() => { const s = g.statues[3]; return { x: s.pathX + (s.x - s.pathX) * 0.45, z: s.pathZ + (s.z - s.pathZ) * 0.45, id: s.game.id }; })()');
    await G(`g.controls.teleport(${st.x}, ${st.z}, 0)`);
    await until(`c.mem.games['${st.id}'] >= 1`, 30000);
    check(true, 'standing at a statue counts a visit to its game');
    // a landmark ahead: it flies over to it
    const lm = await G(`(() => { const L = g.world.landmarks.find((l) => l.name === 'The Moon Fountain'); return { x: L.x, z: L.z }; })()`);
    await G(`(() => { c.lastScout = -1e9; c.mode = 'follow'; c.df.trick = null; const p = g.controls; const dx = ${lm.x}, dz = ${lm.z}; const d = Math.hypot(dx, dz); p.teleport(dx * (1 - 24 / d), dz * (1 - 24 / d), Math.atan2(dx, dz) + Math.PI); })()`);
    await until("c.mode === 'scout' || !!c.mem.places.fountain", 30000);
    check(await G('!!c.mem.places.fountain'), 'coming toward the Moon Fountain, it flies ahead to show you');
    await frames(6);
    check(await G(`Math.hypot(c.df.pos.x - ${lm.x}, c.df.pos.z - ${lm.z}) < Math.hypot(g.controls.pos.x - ${lm.x}, g.controls.pos.z - ${lm.z})`), 'and it is out ahead of you, nearer the fountain');
    await shot('3-scout');
    await until("c.mode === 'follow'", 30000);

    // -------------------------------------------------------------- the panel and travel
    console.log('travel');
    await G('c.view.hush()');
    await page.keyboard.press('k');
    check(await G("c.view.panelOpen && c.view.tab === 'talk'"), 'K opens its panel');
    await page.btn('[data-talk="news"]');
    check(await G("c.log.length >= 2 && document.querySelectorAll('#df-log .df-line').length >= 2"), 'asking for news answers in the panel');
    await page.btn('[data-talk="hint"]');
    check(await G("c.log.at(-1).text.length > 20"), 'and it gives a hint');
    check(await G("(() => { const p = document.getElementById('df-panel').getBoundingClientRect(); return [...document.querySelectorAll('.df-asks .chip, .df-tab')].every((b) => { const r = b.getBoundingClientRect(); return r.bottom <= p.bottom && r.right <= p.right; }); })()"), 'with every tab and question still in view');
    await page.btn('[data-tab="travel"]');
    const listed = await G("[...document.querySelectorAll('[data-go]')].map((b) => b.dataset.go)");
    check(listed.includes('place:dock') && listed.includes('place:hub') && listed.includes(`game:${st.id}`) && !listed.includes('place:hut'), `Travel lists only where you have been (${listed.length} places)`);
    await shot('4-travel');
    await page.btn('[data-go="place:dock"]');
    await until("Math.hypot(g.controls.pos.x - g.layout.spawn.x, g.controls.pos.z - g.layout.spawn.z) < 0.5", 20000);
    check(await G('!c.view.panelOpen'), 'it flies you back to the dock');
    await frames(10);
    // beside you, or already off showing you something new near the dock
    check(await G("c.df.pos.distanceTo(g.camera.position) < (c.mode === 'scout' ? 40 : 4)"), 'and comes with you');
    await until('c.info.canTravel', 30000);
    await G('c.travel("game:" + ' + JSON.stringify(st.id) + ')');
    await until(`Math.hypot(g.controls.pos.x - ${st.x}, g.controls.pos.z - ${st.z}) < 8`, 20000);
    check(true, 'and to the statue of a game you visited');
    // into the Hut once, then back by dragonfly
    await G('g.throughDoor(true, "hut")');
    await until("g.roomKind === 'hut'", 60000);
    await until('!!c.mem.places.hut', 20000);
    await frames(6);
    check(await G('c.df.group.parent === g.hut.scene && c.df.group.visible'), 'it follows you into the Hut, and finds it');
    await shot('5-hut');
    await until('c.info.canTravel', 30000);
    await G('c.travel("place:hub")');
    await until('!g.below && Math.hypot(g.controls.pos.x, g.controls.pos.z) < 14', 20000);
    check(await G('c.df.group.parent === g.scene'), 'from the Hut it flies you to the Hub, and is back outside with you');
    await until('c.info.canTravel', 30000);
    await G('c.travel("place:hut")');
    await until("g.roomKind === 'hut'", 30000);
    check(true, 'and back into the Hut');
    // the Violet Line from wherever you are, once found
    await until('c.info.canTravel', 30000);   // the Hut's door has finished fading
    await G('g.startSubway()');
    await until("g.roomKind === 'subway'", 120000);
    await until('!!c.mem.places.subway', 20000);
    check(await G('c.df.group.parent === g.subway.scene'), 'it rides the Violet Line with you');
    await until('c.info.canTravel', 30000);
    await G('c.travel("place:hub")');
    await until('!g.below', 20000);
    await until('c.info.canTravel', 30000);
    await G('c.travel("place:subway")');
    await until("g.roomKind === 'subway'", 30000);
    check(true, 'and it can fly you straight down to the underground railway');
    await until('c.info.canTravel', 30000);
    await G('c.travel("place:dock")');
    await until('!g.below', 20000);

    // every hidden place, one straight after another, then home from the last
    await until('c.info.canTravel', 30000);
    await G(`(() => { c.mem.chat = 'hush'; for (const id of ${JSON.stringify(T.PLACES.map((p) => p.id))}) c.mem.places[id] ??= 1; })()`);
    for (const p of T.PLACES.filter((x) => x.room)) {
        await G(`c.travel("place:${p.id}")`);
        await until(`${p.room === 'cove' ? "g.place === 'cove'" : `g.roomKind === '${p.room}'`} && c.info.canTravel && c.here === '${p.id}'`, 90000);
        if (!(await G('c.df.group.parent === c.info.scene && c.df.group.visible && c.df.pos.distanceTo(g.camera.position) < 16'))) check(false, `it is with you in ${p.name}`);
    }
    check(true, 'it flies you into every hidden place, one after another, and is with you in each');
    check(await G('c.travel("place:ring") && !c.travel("place:hut") && !g.companionTravel({ place: { room: "hut" } })'), 'a second flight begun during the first is refused');
    await until("g.place === 'garden' && !g.below && c.here === 'ring'", 30000);
    check(true, 'and it flies you home, to the Ring Walk');

    // -------------------------------------------------------------- hints
    console.log('hints');
    await page.evaluate(() => localStorage.setItem('garden.fishLog', JSON.stringify({ cod: { n: 1 }, eel: { n: 2 } })));
    await until('c.info.canTravel', 30000);
    await G('c.travel("place:pier")');
    await until("c.here === 'pier'", 30000);
    check(await G('(c.talk("hint"), /2 of 9 kinds of fish/.test(c.log.at(-1).text) && !c.log.at(-1).actions.length)'), 'on the pier, its hint is about the fish, and how many you have caught');
    check(await G('(() => { const seen = new Set(); for (let i = 0; i < 14; i++) { c.talk("hint"); seen.add(c.log.at(-1).text); } return seen.size; })()') === 14, 'and fourteen more hints are all different');
    check(await G(`(() => { delete c.mem.places.city; for (let i = 0; i < 40; i++) { const [t, a] = c._answer('hint'); if (/trap door/.test(t)) return a[0]?.label; } })()`) === 'Lead the way', 'for a hidden place not found yet it offers to lead you to the door');
    await G('c.view.openPanel("memories")');
    check(await G("/Kinds of fish\\s*2 of 9/.test(document.getElementById('df-body').textContent)"), 'Memories shows what there is still to finish');
    // Esc closes the panel only; K waits its turn under the library
    await page.evaluate(() => { window.__esc = 0; addEventListener('keydown', (e) => e.key === 'Escape' && window.__esc++); });
    await page.keyboard.press('Escape');
    check(await G('!c.view.panelOpen && window.__esc === 0'), 'Esc closes its panel, and nothing else hears it');
    await G('g.ui.show("library")');
    await until('c.info.blocked', 20000);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('k');
    check(await G('!c.view.panelOpen'), 'K does nothing while the library is open');
    await G('g.ui.closeAll()');
    await until('!c.info.blocked', 20000);
    // another tab
    await page.evaluate(() => {
        const v = JSON.parse(localStorage.getItem('garden.companion'));
        v.places = { 'path:elsewhere': 5 };
        v.games = { 'game-001': 9 };
        dispatchEvent(new StorageEvent('storage', { key: 'garden.companion', newValue: JSON.stringify(v) }));
    });
    check(await G("c.mem.places['path:elsewhere'] === 5 && c.mem.games['game-001'] >= 9 && !!c.mem.places.dock"), 'what you found in another tab is added to what you found here');
    await page.evaluate(() => {
        const v = JSON.parse(localStorage.getItem('garden.companion'));
        localStorage.setItem('garden.companion', JSON.stringify({ ...v, full: 0.77, fed: { ...v.fed, dew: 31 } }));
        dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    check(await G("Math.abs(c.mem.full - 0.77) < 0.02 && c.mem.fed.dew === 31 && JSON.parse(localStorage.getItem('garden.companion')).fed.dew === 31"), 'back by the Back button from the Pocket Garden, its snack there is kept');
    await until('c.info.canTravel', 30000);
    await G("(delete c.mem.places['path:elsewhere'], c.mem.chat = 'chatty', c.travel('place:dock'))");
    await until("c.here === 'dock' && c.info.canTravel", 30000);

    // -------------------------------------------------------------- care, looks, play
    console.log('care');
    await G(`(c.mem.full = 0.3, c.view.openPanel("care"))`);
    await page.btn('[data-snack="honey"]');
    check(await G('c.mem.full > 0.45 && c.mem.fed.honey === 1 && c.df.wiggle > 0'), 'a honey bead: fuller, and a happy wiggle');
    await G('c.view.hush()');
    await page.btn('[data-play="loop"]');
    check(await G("c.df.trick?.kind === 'loop'"), 'loop the loop');
    await until('!c.df.trick', 20000);
    await G('c.view.openPanel("look")');
    await page.btn('[data-body="ruby"]');
    await page.btn('[data-wings="rainbow"]');
    await page.btn('[data-acc="tophat"]');
    check(await G("c.mem.look.body === 'ruby' && c.mem.look.wings === 'rainbow' && c.mem.look.acc === 'tophat' && c.df.accId === 'tophat' && c.df.wingMats[0].uniforms.uIri.value === 1"), 'a ruby body, rainbow wings and a top hat');
    check(await G("document.querySelector('#df-face .df-svg').dataset.acc === 'tophat' && document.getElementById('df-hud').style.getPropertyValue('--df-a') === '#ff4d63'"), 'and its portrait matches');
    check(await G('document.querySelector(\'[data-acc="crown"]\').disabled === Object.keys(c.mem.places).length < 8 && document.querySelector(\'[data-acc="lantern"]\').disabled'), 'the flower crown is earned by finding eight places, the lantern is still locked');
    await G('c.view.openPanel("care")');
    await page.setVal('#df-rename', 'Sir Glimmer');
    await page.btn('[data-rename]');
    check(await G("c.name === 'Sir Glimmer' && document.getElementById('df-name').textContent === 'Sir Glimmer'"), 'renamed');
    await shot('6-care');
    // Catch me!
    await page.btn('[data-play="catch"]');
    check(await G("c.mode === 'catch' && !c.view.panelOpen"), 'Catch me! starts');
    await G('c.catch.t = 1e4');   // plenty of time, whatever the frame rate
    // a miss: well away from it, on the open ground
    await frames(2);
    const spot = await G('(() => { const s = c.df.screen(g.camera, innerWidth, innerHeight); return { x: s && s.x < innerWidth / 2 ? innerWidth * 0.85 : innerWidth * 0.15, y: innerHeight * 0.6 }; })()');
    await page.mouse.click(spot.x, spot.y);
    await frames(2);
    check(await G("c.catch.miss === 1 && !g.controls.route && !g.ui.cardGame"), 'a miss is only a miss: it does not walk you off or open a card');
    let caught = 0;
    for (let i = 0; i < 40 && caught < 2; i++) {
        await frames(2);
        const s = await G('(() => { const s = c.df.screen(g.camera, innerWidth, innerHeight); return s && { x: s.x, y: s.y }; })()');
        if (!s) continue;
        await page.mouse.click(s.x, s.y);
        caught = await G('c.catch?.caught ?? 0');
    }
    check(caught >= 2, `clicking it catches it (${caught})`);
    await G('c.catch.t = 0');
    await until("c.mode === 'follow'", 10000);
    check(await G('c.mem.catchBest >= 2 && /caught me/i.test(document.getElementById("df-say").textContent)'), 'the score is kept');
    check(errors.length === 0, 'no errors so far');
    await ctx.close();

    // -------------------------------------------------------------- a returning visitor
    console.log('returning');
    const saved = { 'garden.companion': JSON.stringify({ v: 1, met: true, name: 'Pip', visits: 4, firstVisit: Date.now() - 9 * 864e5, lastSeen: Date.now() - 2 * 36e5, prevSeen: Date.now() - 3 * 864e5, metAt: Date.now() - 9 * 864e5, full: 0.9, joy: 0.8, moodAt: Date.now() - 2 * 36e5, places: { dock: 1, hub: 1 }, games: {}, fed: {}, look: { body: 'violet', wings: 'starry', acc: 'lantern' } }) };
    ({ ctx, page, G, until, frames, shot } = await open({ storage: saved }));
    check(await G('c.mem.visits === 5'), 'a visit after two hours away is counted (the fifth)');
    check(await G('c.mem.full < 0.65 && c.mem.full > 0.5'), 'and it has got hungrier while you were away');
    await until("c.mode === 'follow' && c.greeted", 60000);
    check(await G("c.log.some((l) => /5th visit/.test(l.text)) && !document.getElementById('df-hud').hidden"), 'it meets you on the dock and greets you by visit number');
    check(await G("c.df.accId === 'lantern' && c.mem.look.body === 'violet'"), 'in the look you left it in (the lantern is unlocked)');
    await shot('7-greeting');
    check(errors.length === 0, 'no errors as a returning visitor');
    await ctx.close();

    // -------------------------------------------------------------- sent from the Pocket Garden
    console.log('pocket garden');
    const pocket = JSON.parse(saved['garden.companion']);
    pocket.places.tree = Date.now() - 864e5;
    ({ ctx, page, G, until, frames, shot } = await open({ storage: { 'garden.companion': JSON.stringify(pocket) }, url: '&go=place%3Atree' }));
    check(await G('!/[?&]go=/.test(location.search)'), '?go comes off the address, so a reload stays put');
    await until("/Pocket Garden/.test(document.getElementById('df-say').textContent)", 60000);
    await until("(() => { const lm = g.world.landmarks.find((l) => l.name === 'The Great Tree'); return Math.hypot(g.controls.pos.x - lm.x, g.controls.pos.z - lm.z) < 14; })()", 60000);
    check(await G("c.mode === 'follow' && c.greeted"), 'index.html?go=place:tree (the Pocket Garden\u2019s Places): it flies you to the Great Tree once you are on the island');
    // a snack given in the Pocket Garden in another tab
    await page.evaluate(() => {
        const v = JSON.parse(localStorage.getItem('garden.companion'));
        v.full = 0.97;
        v.fed = { honey: 7 };
        dispatchEvent(new StorageEvent('storage', { key: 'garden.companion', newValue: JSON.stringify(v) }));
    });
    check(await G('c.mem.full > 0.96 && c.mem.fed.honey === 7'), 'a snack given in the Pocket Garden in another tab reaches it on the island at once');
    await shot('9-pocket-garden');
    check(errors.length === 0, 'no errors when sent from the Pocket Garden');
    await ctx.close();

    // -------------------------------------------------------------- a damaged memory, and the fox
    console.log('mended, and the fox');
    ({ ctx, page, G, until, frames, shot } = await open({ storage: { 'garden.companion': '{"met":true,"name":"Pip","full":null,"joy":"x","places":[],"fed":null,"look":{"body":"nope"},"visits":null,"lastSeen":1}' }, url: '&fox=1' }));
    check(await G('c.met && c.mem.full >= 0 && c.mem.joy >= 0 && c.mem.visits === 1 && !Array.isArray(c.mem.places) && !!c.df.bodyMat && !/NaN/.test(document.getElementById("df-panel-mood").textContent)'), 'a damaged memory is mended');
    await until("c.mode === 'follow' && c.greeted", 60000);
    await G('(g.controls.teleport(0, 30, 0), g.fox.wait = 0.3, c.view.hush())');
    await until("c.log.some((l) => /fox/i.test(l.text)) && c.mem.foxes === 1", 120000);
    check(true, 'when the fox comes by, the dragonfly points it out');
    await until("g.fox.state === 'gone'", 120000);
    await until("c.log.filter((l) => /Springwood|Great Tree/.test(l.text)).length >= 1 && c.foxSeen === 'gone'", 60000);
    check(true, 'and says where it went');
    check(errors.length === 0, 'no errors with a damaged memory or the fox');
    await ctx.close();

    // -------------------------------------------------------------- left out
    ({ ctx, page, G } = await open({ url: '&dragonfly=0' }));
    check(await G('!c && !g.scene.getObjectByName("dragonfly") && document.getElementById("df-hud").hidden'), '?dragonfly=0 builds nothing');
    await ctx.close();

    // -------------------------------------------------------------- a phone
    console.log('phone');
    ({ ctx, page, G, until, frames, shot } = await open({ viewport: { width: 390, height: 844 }, touch: true, storage: saved }));
    await until("!document.getElementById('df-hud').hidden", 60000);
    const box = await page.locator('#df-face').boundingBox();
    const bar = await page.locator('#hud').boundingBox();
    check(box.width >= 44 && box.height >= 44, `the portrait button is ${box.width}px`);
    check(box.y > bar.y + bar.height && box.x + box.width <= 390, 'it sits in the lower corner, clear of the top bar');
    await page.locator('#df-face').tap({ timeout: 180000 });
    check(await G('c.view.panelOpen'), 'tapping it opens the panel');
    const pb = await page.locator('#df-panel').boundingBox();
    check(pb.x >= 0 && pb.x + pb.width <= 390 && pb.y >= 0 && pb.y + pb.height <= 844, 'the panel fits the phone');
    check(await G("(() => { const b = document.getElementById('df-tabs').getBoundingClientRect(); return [...document.querySelectorAll('.df-tab')].every((t) => { const r = t.getBoundingClientRect(); return r.left >= b.left && r.right <= b.right + 1 && r.height >= 44; }); })()"), 'all five tabs are in view');
    for (const tab of ['travel', 'care', 'look', 'memories']) await page.btn(`[data-tab="${tab}"]`);
    check(await G("c.view.tab === 'memories' && /visits/.test(document.getElementById('df-body').textContent)"), 'every tab opens; Memories counts your visits');
    await shot('8-phone');
    await G("(c.view.closePanel(), c.view.hush(), g.ui.hint('A long hint from the garden that takes up three or four lines at the foot of a phone, beside the portrait, and must stay readable', 60000), c.say('And something the dragonfly says at the same time.', [], { ms: 0 }))");
    await frames(3);
    check(await G("document.getElementById('df-bubble').getBoundingClientRect().bottom <= document.getElementById('hint').getBoundingClientRect().top"), 'its bubble keeps clear of the garden’s hints');
    check(errors.length === 0, 'no errors on a phone');
    await ctx.close();
    console.log('\nall dragonfly checks passed');
} finally {
    await browser.close();
}
