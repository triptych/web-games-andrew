/**
 * browsertest.mjs: the real page in real Chromium.
 *
 *   python3 -m http.server 8201            (repo root)
 *   node game-201/dev/browsertest.mjs      ONLY=film,desktop,loop,phones,story,auto,nostorage   VERBOSE=1
 *
 * film       the opening: once, for a new player, with sound and captions, on three screens; Skip, the menu, a broken film, no H.264
 * desktop    by mouse and keys: title, one button to play, battle, Encore by portrait and by number key, speed, pause,
 *            results, a draft, booths, an upgrade, the carnival, a caught star, walking the midway, next day, reload, reset
 * loop       the bot plays a whole campaign's screens: the Gala, every land, every girl on the midway; no errors anywhere
 * phones     touch only (real CDP touches) at 390x844, 390x664 and 844x390: sizes, taps, a drag, pinned sheet heads
 * story      people talk, the act at a booth, a guest's wish, on three screens
 * auto       Story Mode: started from the title, plays whole days with nobody touching it, lets go when somebody does, on three screens
 * nostorage  localStorage throws; the game still plays
 * The parts run side by side. Any console error, page error or failed request fails a part. Pictures: dev/shots/bt-*.png
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots');
fs.mkdirSync(OUT, { recursive: true });
const FILM = path.join(path.dirname(fileURLToPath(import.meta.url)), '../trailer/trailer.mp4');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8201', ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0, checks = 0;

async function open(w, h, { touch = false, blocked = false, fast = 4, film = '', story = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    if (blocked) await ctx.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }));
    if (film === 'none') await ctx.addInitScript(() => { HTMLMediaElement.prototype.canPlayType = () => ''; });
    const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.errors = [];
    p.on('console', (m) => { if (m.type() === 'error') p.errors.push(m.text()); });
    p.on('pageerror', (e) => p.errors.push(e.message));
    p.on('requestfailed', (r) => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') p.errors.push('failed ' + r.url()); });
    // python's http.server has no byte ranges, and a film cannot seek without them (GitHub Pages has them)
    if (film) await p.route(/trailer\/trailer(-small)?\.mp4/, (r) => {
        if (film === 'broken') return r.fulfill({ status: 200, contentType: 'video/mp4', body: 'not a film' });
        const all = fs.readFileSync(r.request().url().includes('small') ? FILM.replace('.mp4', '-small.mp4') : FILM), m = /bytes=(\d+)-(\d*)/.exec(r.request().headers().range || ''), from = m ? +m[1] : 0, to = m && m[2] ? +m[2] : all.length - 1;
        return r.fulfill({ status: m ? 206 : 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes', ...(m ? { 'Content-Range': `bytes ${from}-${to}/${all.length}` } : {}) }, body: all.subarray(from, to + 1) });
    });
    await p.goto(`${BASE}/game-201/index.html?debug=1&fast=${fast}${film ? '&film=1' : ''}${story ? '&story=1' : ''}`);
    await p.waitForFunction(() => window.__tm && !document.getElementById('btn-gates').disabled);
    return p;
}
const suite = (name) => ({
    ok(c, m) { checks++; if (!c) { fails++; console.log(`FAIL ${name}: ${m}`); } else if (process.env.VERBOSE) console.log(`  ok ${name}: ${m}`); return c; },
    async until(p, fn, m, arg) { return this.ok(await p.waitForFunction(fn, arg, { timeout: 25000, polling: 60 }).then(() => true, () => false), m); },
    clean(p) { this.ok(!p.errors.length, 'no errors ' + [...new Set(p.errors)].slice(0, 4).join(' | ')); },
    async shot(p, n) { await p.screenshot({ path: path.join(OUT, `bt-${n}.png`) }); },
});
const ev = (p, fn, arg) => p.evaluate(fn, arg);
/** Is this control on top where you would press it, and big enough for a finger? */
const reach = (p, sel) => ev(p, (s) => [...document.querySelectorAll(s)].filter((e) => e.offsetWidth).map((e) => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { s: e.id || e.textContent.trim().slice(0, 18), ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && (t === e || e.contains(t)) }; }).filter((q) => !q.ok).map((q) => q.s), sel);

const parts = {
    async film(t) {
        const size = fs.statSync(FILM).size, vtt = fs.readFileSync(FILM.replace('trailer.mp4', 'captions.vtt'), 'utf8');
        t.ok(size < 9.5e6, `the film is ${(size / 1e6).toFixed(1)} MB`); t.ok(vtt.match(/-->/g).length === 9, 'nine captions');
        await Promise.all([[1280, 720, false], [390, 844, true], [844, 390, true]].map(async ([w, h, touch]) => {
            const p = await open(w, h, { touch, film: 'real' }), at = `${w}x${h}: `, press = (sel) => (touch ? p.tap(sel) : p.click(sel));
            t.ok(await ev(p, () => !document.getElementById('film-video').src), at + 'nothing is downloaded before it is wanted');
            await press('#btn-gates'); await t.until(p, () => __tm.ui.top() === 'trailer' && document.getElementById('film-video').currentTime > .5, at + 'a new player sees the opening');
            t.ok(await ev(p, () => { const v = document.getElementById('film-video'); return !v.muted && v.volume > 0 && __tm.audio.musicVol === 0; }), at + 'with its sound on and the game quiet');
            await t.until(p, () => document.getElementById('film-cap').textContent.includes('sun goes down'), at + 'captions follow the voice');
            const bad = await ev(p, () => { const R = (q) => document.querySelector(q).getBoundingClientRect(), v = R('#film-video'), k = R('#trailer [data-close]'), s = R('#film-pause'), b = R('#back-link'), c = R('#film-cap'), out = [], hit = (a, z) => a.left < z.right && z.left < a.right && a.top < z.bottom && z.top < a.bottom; for (const [n, r] of [['film', v], ['Skip', k], ['Pause', s], ['caption', c]]) if (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(n + ' off screen'); if (hit(v, k) || hit(v, b) || hit(k, s)) out.push('overlap'); if (k.height < 44 || s.height < 44) out.push('small button'); if (Math.abs(v.width / v.height - 16 / 9) > .03) out.push('stretched'); return out; });
            t.ok(!bad.length, `${at}film, caption and buttons fit ${bad}`);
            await ev(p, () => new Promise((r) => { const v = document.getElementById('film-video'); v.pause(); v.onseeked = r; v.currentTime = 28.9; })); await t.until(p, () => /Twilight Midway/.test(document.getElementById('film-cap').textContent), at + 'the logo comes with its name'); await p.waitForTimeout(250); await t.shot(p, `film-${w}x${h}`);
            if (touch) await press('#trailer [data-close]');
            else { t.ok(await ev(p, () => document.getElementById('film-pause').textContent === 'Play'), 'paused, the button says Play'); await p.click('#film-pause'); await ev(p, () => { const v = document.getElementById('film-video'); v.currentTime = v.duration - .4; }); }
            await t.until(p, () => __tm.mode === 'play' && !__tm.ui.top() && __tm.G.day === 1 && __tm.audio.musicVol > 0 && !document.getElementById('film-video').src, at + (touch ? 'Skip' : 'the end') + ' leads into the game, with its sound back');
            if (!touch) {
                await p.click('#btn-menu'); await p.click('#btn-film'); await t.until(p, () => __tm.ui.top() === 'trailer' && document.getElementById('film-video').currentTime > .2, 'the menu has it for later');
                await p.keyboard.press('Escape'); await t.until(p, () => __tm.ui.top() === 'menu', 'Escape goes back to the menu'); await p.click('[data-act=quit]');
                await p.click('#btn-gates'); await t.until(p, () => __tm.mode === 'play' && !__tm.ui.top(), 'a returning player goes straight in');
                await p.click('#btn-menu'); await p.click('#menu [data-open=settings]'); await p.click('#set-reset'); await p.click('#reset-yes'); await t.until(p, () => __tm.mode === 'play' && !__tm.ui.top(), 'and so does somebody starting over');
            }
            t.clean(p);
        }));
        const b = await open(1000, 700, { film: 'broken', blocked: true }); await b.click('#btn-gates'); await t.until(b, () => __tm.mode === 'play' && !__tm.ui.top(), 'a film that will not play lets you straight in');
        const n = await open(1000, 700, { film: 'none' }); await n.click('#btn-gates'); await t.until(n, () => __tm.mode === 'play', 'a browser that cannot show it goes straight in'); t.ok(await ev(n, () => document.getElementById('btn-film').hidden), 'and is not offered it');
    },
    async desktop(t) {
        const p = await open(1280, 720);
        t.ok(await ev(p, () => { const a = document.getElementById('back-link'), r = a.getBoundingClientRect(); return a.getAttribute('href') === '../index.html' && document.elementFromPoint(r.left + 9, r.top + 9) === a; }), 'the way back to the games is on top');
        t.ok(await ev(p, () => [...document.querySelectorAll('#title button')].map((b) => b.id).join() === 'btn-gates,btn-story' && document.activeElement.id === 'btn-gates'), 'the title has the gates, ready to press, and Story Mode');
        await t.shot(p, 'title');
        await p.click('#btn-gates');
        await t.until(p, () => __tm.mode === 'play' && __tm.G.phase === 'day', 'Open the Gates starts at once');
        await p.click('[data-go=fight]');
        await t.until(p, () => __tm.G.phase === 'battle' && document.querySelectorAll('.face').length === 2, 'the battle starts, with a portrait each');
        await t.until(p, () => __tm.G.battle.mode === 'fight', 'the first wave arrives');
        await ev(p, () => { __tm.G.battle.units.forEach((u) => { if (u.side) { u.hp = u.max = 9e4; u.atk = 0; } }); __tm.G.battle.units[0].mana = 100; });
        await t.until(p, () => document.querySelector('.face').classList.contains('ready') || __tm.G.ults > 0, 'a full bar lights her portrait');
        await ev(p, () => { __tm.G.battle.units[0].mana = 100; });
        let n = await ev(p, () => __tm.G.encores); await p.mouse.click(...await ev(p, () => { const r = document.querySelector('.face').getBoundingClientRect(); return [r.left + 30, r.top + 30]; }));
        await t.until(p, (n) => __tm.G.encores === n + 1, 'a click on it is one Encore', n);
        await ev(p, () => { __tm.G.battle.units[1].mana = 100; __tm.G.battle.units[1].ready = -99; });
        await p.keyboard.press('2'); await t.until(p, (n) => __tm.G.encores === n + 2, 'and so is the 2 key', n);
        t.ok(await ev(p, () => !document.getElementById('combo').hidden && __tm.G.battle.combo.n === 2), 'two close together light the spotlight meter');
        await p.keyboard.press('z'); await t.until(p, () => __tm.G.auto && /Auto/.test(document.querySelector('[data-go=auto]').textContent), 'Z hands the Encores over'); await p.keyboard.press('z');
        await p.keyboard.press('x'); await t.until(p, () => __tm.settings.speed === 2 && /2x/.test(document.querySelector('[data-go=speed]').textContent), 'X doubles the speed');
        await t.shot(p, 'battle');
        await p.keyboard.press('Escape'); await t.until(p, () => !document.getElementById('menu').hidden, 'Escape opens the menu');
        const t0 = await ev(p, () => __tm.G.t); await p.waitForTimeout(300); t.ok(await ev(p, (t0) => __tm.G.t === t0, t0), 'which stops the battle');
        await p.click('[data-open=settings]'); await p.focus('#set-sfx'); await p.keyboard.press('Escape'); await t.until(p, () => document.getElementById('settings').hidden && !document.getElementById('menu').hidden, 'Escape leaves Settings even from a slider');
        await p.keyboard.press('Escape'); await t.until(p, (t0) => document.getElementById('menu').hidden && __tm.G.t > t0, 'and the battle goes on', t0);
        await ev(p, () => { __tm.save(); }); await p.reload(); await p.waitForFunction(() => window.__tm && !document.getElementById('btn-gates').disabled);
        t.ok(await ev(p, () => /Day 1/.test(document.getElementById('title-save').textContent)), 'after a reload the title knows the carnival');
        await p.keyboard.press('Enter'); await t.until(p, () => __tm.G?.phase === 'battle' && __tm.G.battle.units.some((u) => u.max === 9e4), 'and Enter goes back into the same battle');
        await ev(p, () => __tm.G.battle.units.forEach((u) => { if (u.side) u.hp = 1; }));
        for (let i = 0; i < 6; i++) { await ev(p, () => { if (__tm.G.battle) __tm.G.battle.units.forEach((u) => { if (u.side) u.hp = Math.min(u.hp, 1); }); }); await p.waitForTimeout(400); }
        await t.until(p, () => __tm.G.phase === 'result' && !document.getElementById('result').hidden, 'winning shows the loot'); await t.shot(p, 'result');
        await p.click('#btn-dusk'); await t.until(p, () => __tm.G.phase === 'night', 'then night falls');
        await p.click('[data-go=recruit]'); await p.click('[data-cmd*=star]'); await t.until(p, () => document.querySelectorAll('.card').length === 3, 'a Starlight draft deals three cards');
        await p.keyboard.press('Escape'); t.ok(await ev(p, () => !document.getElementById('recruit').hidden), 'the choice can\'t be skipped');
        await p.waitForTimeout(900); await t.shot(p, 'draft');
        const i = await ev(p, () => __tm.G.draft.cards.findIndex((g) => !__tm.G.girls[g])); await p.click(`.card:nth-child(${i + 1})`); await t.until(p, () => document.querySelector('.closeup') && __tm.G.draft, 'a card opens up close, and nothing is chosen yet'); await p.waitForTimeout(250); await t.shot(p, 'closeup'); await p.click('.closeup ~ .offer .primary');
        await t.until(p, () => Object.keys(__tm.G.girls).length === 3 && !__tm.G.draft && __tm.ui.top() === 'reveal' && document.querySelector('#reveal [data-close]'), 'she joins, in the spotlight'); await t.shot(p, 'reveal'); await p.click('#reveal [data-close]'); await p.keyboard.press('Escape');
        await p.click('[data-go=booths]'); await ev(p, () => { __tm.G.gold += 500; __tm.G.cloth += 9; }); await p.click('[data-cmd*=auto]');
        await t.until(p, () => __tm.G.assign.stage === 'bella' && __tm.G.assign.dart === 'sylvie', 'one button puts everyone in her own booth');
        await p.click('#bh-stage [data-cmd*=upgrade]'); await t.until(p, () => __tm.G.booths.stage === 2, 'a booth is upgraded');
        await p.click('#bh-ring [data-booth]'); await p.click('#bh-ring .picker .opt:nth-child(2)'); await t.until(p, () => __tm.G.assign.ring === 'sylvie' && !__tm.G.assign.dart, 'the picker moves a girl to another booth'); await t.shot(p, 'booths'); await p.click('[data-cmd*=auto]');
        t.ok(await ev(p, () => !!document.activeElement.closest('#booths')), 'the keyboard keeps its place when a sheet redraws');
        await p.keyboard.press('Escape'); await t.until(p, () => !__tm.ui.top(), 'sheets close');
        await ev(p, () => { __tm.settings.speed = 1; }); await p.keyboard.press('Enter'); await t.until(p, () => __tm.G.phase === 'open' && __tm.G.night.guests.length > 1, 'Enter opens the carnival and guests come');
        const x0 = await ev(p, () => __tm.view.night.x); await p.keyboard.down('ArrowRight'); await t.until(p, (x) => __tm.view.night.x > x + 60, 'the right arrow walks along the midway', x0); await p.keyboard.up('ArrowRight');
        await ev(p, () => { __tm.G.night.left = 0; __tm.G.night.act = null; });          // no act may walk off with the view meanwhile
        await p.mouse.move(700, 400); await p.mouse.down(); await p.mouse.move(900, 400, { steps: 5 }); await p.mouse.up(); await t.until(p, () => __tm.view.night.tx < 1700, 'and so does dragging');
        const got = await ev(p, () => { const G = __tm.G, v = __tm.view; v.night.x = v.night.tx = 1190; G.night.tips = [{ id: 999, x: 1190, h: 10, kind: 'tip', t: 60, sway: 0 }]; const { s, ground } = v.night.layout(v.box), r = v.canvas.getBoundingClientRect(), T = G.night.tips[0]; return [r.left + v.w / 2 + Math.sin(T.t * 2) * 16 * s, r.top + ground - 200 * s]; });
        await p.mouse.click(...got); await t.until(p, () => (__tm.seen.tip || 0) >= 1, 'a click on a floating star catches it'); await t.shot(p, 'carnival');
        await ev(p, () => __tm.ff(60)); await t.until(p, () => !document.getElementById('summary').hidden && __tm.G.opened, 'the night ends with the takings'); await t.shot(p, 'summary');
        await p.keyboard.press('Escape'); await p.click('[data-go=dawn]'); await t.until(p, () => __tm.G.day === 2 && __tm.G.phase === 'day', 'and a new day begins');
        await p.click('[data-go=roster]'); await p.click('.gc[data-sel=sylvie]'); await ev(p, () => { __tm.G.gold = 5000; __tm.ui.refresh(true); }); const lv = await ev(p, () => __tm.G.girls.sylvie.lv);
        await p.click('#roster .sheet-foot .primary'); await t.until(p, (l) => __tm.G.girls.sylvie.lv === l + 1, 'a rehearsal is a level', lv);
        await p.click('.slot[data-slot="0"]'); await p.click('.slot[data-slot="1"]'); await t.until(p, () => __tm.G.squad[1] === 'bella', 'two taps move a girl to another place');
        { const at = (s) => ev(p, (s) => { const e = document.querySelector(s); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, s); const a = await at('.slot[data-slot="1"]'), b = await at('.slot[data-slot="3"]'); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, a[1] + 14, { steps: 4 }); await p.mouse.move(...b, { steps: 4 }); await p.mouse.up(); await t.until(p, () => __tm.G.squad[3] === 'bella', 'and so does dragging her'); }
        await ev(p, () => { __tm.G.girls.sylvie.star = 2; __tm.G.props = { feather: null }; __tm.ui.sel = 'sylvie'; __tm.ui.refresh(true); }); await p.click('.tal .opt:nth-child(3)'); await t.until(p, () => __tm.G.girls.sylvie.tal?.[2] === 'spread', 'two stars bring a choice of acts'); await p.click('[data-wear=hat]'); await p.click('.prof .picker .opt'); await t.until(p, () => __tm.G.props.feather === 'sylvie', 'and a hat can be put on'); await t.shot(p, 'roster');
        await p.keyboard.press('Escape'); await p.click('.jobs'); await ev(p, () => { __tm.G.tickets = 99; __tm.ui.refresh(true); }); await p.click('.treat'); await t.until(p, () => Object.keys(__tm.G.treats).length === 1, 'the jobs button opens the Prize Counter, which sells a treat'); await p.click('#prizes [data-cmd*=buy]'); await t.until(p, () => Object.keys(__tm.G.props).length === 2, 'and a hat or a prop'); await p.keyboard.press('Escape');
        await p.click('#btn-menu'); await p.click('#menu [data-open=guide]'); await p.waitForTimeout(300); await t.shot(p, 'guide'); t.ok(await ev(p, () => document.querySelectorAll('.mon.no').length > 5 && document.querySelectorAll('.mon:not(.no)').length > 1), 'the guide shows the monsters met so far'); await p.keyboard.press('Escape');
        await p.click('#menu [data-open=settings]'); await p.click('#set-reset'); await p.click('#reset-yes'); await t.until(p, () => __tm.G.day === 1 && Object.keys(__tm.G.girls).length === 2 && !__tm.ui.top(), 'starting over needs a yes, and starts over');
        await p.click('#btn-menu'); await p.click('[data-act=quit]'); await t.until(p, () => __tm.mode === 'title' && !document.getElementById('title').hidden, 'Save & Quit goes back to the title');
        await t.until(p, () => __tm.audio.on?.track === 'title', 'the title has its music'); const m = await ev(p, async () => { const A = __tm.audio, out = {}; for (const k of ['day', 'battle', 'boss', 'carnival', 'gala']) { A.play(k); for (let i = 0; i < 60 && A.on?.track !== k; i++) await new Promise((r) => setTimeout(r, 50)); out[k] = A.on?.track === k && A.on.s.loop === (k !== 'gala') && A.on.s.buffer.duration > (A.on.s.loopEnd || 40); } for (const g of ['bella', 'sylvie', 'mimi', 'pip', 'luna', 'roxy', 'choco']) out[g] = (await A.get('v-' + g))?.duration > 7; return out; });
        t.ok(Object.values(m).every(Boolean), 'five more tracks and nine voices load and play ' + JSON.stringify(m));
        t.ok(await ev(p, () => __tm.audio.ctx && document.querySelectorAll('[id$="-title"]').length === new Set([...document.querySelectorAll('[id$="-title"]')].map((e) => e.id)).size), 'sound is on, and no id is used twice');
        t.clean(p);
    },
    async loop(t) {
        const p = await open(1100, 700, { fast: 1 });
        await p.click('#btn-gates');
        for (const [i, s] of [1, 6, 11, 16].entries()) {
            await ev(p, (s) => { __tm.start(s); __tm.everyone(3, 14 + s); const G = __tm.G; G.stage = s + 4; G.best = s + 3; G.squad = [['bella', 'mimi', 'sylvie', 'luna'], ['pip', 'bella', 'roxy', 'choco'], ['mimi', 'pip', 'luna', 'choco'], ['bella', 'mimi', 'roxy', 'luna']][(s - 1) / 5]; __tm.act({ t: 'fight' }); __tm.until((g) => !g.battle || (g.battle.wave === g.battle.list.length - 1 && g.battle.mode === 'fight' && g.battle.t > 6)); __tm.autoplay(true); }, s);
            await p.waitForTimeout(3500); await t.shot(p, 'boss-' + (i + 1));
            t.ok(await ev(p, () => __tm.G.phase !== 'day'), `land ${i + 1}: the boss fight plays`); await ev(p, () => __tm.autoplay(false));
        }
        await ev(p, () => { __tm.start(5); __tm.everyone(3, 12); const G = __tm.G; G.stage = 5; G.best = 4; G.squad = ['bella', 'mimi', 'sylvie', 'luna']; __tm.act({ t: 'fight' }); __tm.until((g) => g.battle.mode === 'enter'); });
        await t.until(p, () => !document.getElementById('enter').hidden && /King Jelly/.test(document.getElementById('enter').textContent), 'the boss has a name card'); await t.shot(p, 'enter');
        await p.click('#enter'); await t.until(p, () => document.getElementById('enter').hidden && !document.getElementById('boss').hidden && __tm.G.battle.mode === 'fight', 'a click sends it away, and his bar is up');
        const day = await ev(p, () => { __tm.start(77); return __tm.until((G) => G.gala && G.phase === 'result', 3e6); });
        await t.until(p, () => /Choose a relic first/.test(document.getElementById('btn-dusk')?.textContent), `the bot reaches the Grand Gala (day ${day})`); await t.shot(p, 'gala');
        t.ok(await p.evaluate(() => document.getElementById('relics').getBoundingClientRect().top < document.getElementById('btn-dusk').getBoundingClientRect().top - 60), 'the relics are in view, not under the foot'); await p.click('#btn-dusk'); t.ok(await p.evaluate(() => __tm.ui.top() === 'result'), 'the button waits for a choice'); await p.click('#result .opt[data-cmd*=relic]'); await t.until(p, () => __tm.G.relics.length === 1, 'the first relic is chosen'); t.ok(/Grand Gala/.test(await p.textContent('#btn-dusk')), 'and the button leads on'); await p.click('#btn-dusk'); await t.until(p, () => __tm.ui.top() === 'gala' && /Grand Gala/.test(document.getElementById('gala-in').textContent) && __tm.audio.track === 'gala', 'the curtain goes up'); await p.click('#gala-in'); await t.until(p, () => document.querySelector('.bow h3')?.textContent === 'Sylvie', 'a click goes on to the bows'); await t.shot(p, 'gala-bow'); t.ok(await ev(p, () => { const c = document.getElementById('gala-cast'), d = c.getContext('2d').getImageData(0, 500, c.width, 260).data; let n = 0; for (let i = 3; i < d.length; i += 400) if (d[i] > 200) n++; return n > 200 && __tm.ui.bowing === 'sylvie'; }), 'the troupe itself is on the stage'); await p.click('#gala-skip'); await t.until(p, () => !__tm.ui.top() && __tm.G.phase === 'night', 'and Skip ends it');
        await ev(p, () => { __tm.G.show = null; __tm.everyone(3, 20); for (const b in __tm.G.booths) __tm.G.booths[b] = 5; __tm.act({ t: 'auto' }); __tm.act({ t: 'open' }); __tm.ff(12); });
        for (const [k, x] of [['a', 500], ['b', 1300], ['c', 2300]]) { await ev(p, (x) => { __tm.view.night.tx = __tm.view.night.x = x; }, x); await p.waitForTimeout(500); await t.shot(p, 'grand-' + k); }
        await ev(p, () => { __tm.autoplay(true); __tm.ff(28); }); await t.until(p, () => __tm.G.phase === 'night' && __tm.G.opened || __tm.G.phase === 'day', 'a grand night plays out');
        t.clean(p);
    },
    async phones(t) {
        await Promise.all([[390, 844], [390, 664], [844, 390]].map(async ([w, h]) => {
            const p = await open(w, h, { touch: true }), at = `${w}x${h}: `, tap = async (sel) => { const r = await ev(p, (s) => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); let n = e; while (n) { n.getAnimations?.().forEach((a) => { try { a.finish(); } catch { /* endless */ } }); n = n.parentElement; } const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, sel); if (!r) throw new Error('nothing to tap: ' + sel); await p.touchscreen.tap(...r); };
            const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
            await t.shot(p, `phone-title-${w}x${h}`);
            await tap('#btn-gates'); await t.until(p, () => __tm.mode === 'play', at + 'a tap opens the gates');
            t.ok(await ev(p, () => document.documentElement.scrollWidth <= innerWidth + 1 && Math.abs(document.getElementById('view').getBoundingClientRect().height - visualViewport.height) < 2), at + 'nothing scrolls sideways, the canvas fits');
            const fit = async (where) => { const bad = await reach(p, '#bar .btn, #party .face, #btn-menu, #strip .chip:first-child'); t.ok(!bad.length, `${at}${where}: buttons are on screen, uncovered and finger-sized ${bad}`); };
            await fit('day');
            await ev(p, () => { __tm.everyone(1, 4); __tm.G.squad = ['bella', 'mimi', 'sylvie', 'luna']; __tm.G.gold = 2000; __tm.G.cloth = 30; __tm.G.star = 20; });
            await tap('[data-go=fight]'); await t.until(p, () => __tm.G.battle?.mode === 'fight', at + 'battle'); await fit('battle');
            await ev(p, () => { __tm.G.battle.units.forEach((u) => { if (u.side) { u.hp = u.max = 9e4; u.atk = 0; } }); const u = __tm.G.battle.units[3]; u.mana = 100; });
            await tap('.face:nth-child(4)'); await t.until(p, () => __tm.G.encores === 1, at + 'a tap on a portrait is exactly one Encore'); await t.shot(p, `phone-battle-${w}x${h}`);
            await ev(p, () => { const B = __tm.G.battle; B.units = B.units.filter((u) => !u.side); }); await t.until(p, () => __tm.G.battle?.mode === 'march', at + 'the squad walks on'); await ev(p, () => { __tm.G.battle.timer = 6; __tm.G.battle.units[0].mana = 100; });
            await tap('.face:nth-child(1)'); await t.until(p, () => document.querySelector('.face.wait') && __tm.G.battle.want.bella, at + 'an early tap is kept'); await ev(p, () => { __tm.G.battle.timer = .1; }); await t.until(p, () => __tm.G.encores === 2, at + 'and fires when the wave comes');
            await ev(p, () => { __tm.until((G) => G.phase === 'night'); __tm.G.draft = null; __tm.ui.closeAll(); __tm.ui.refresh(true); }); await fit('night');
            await tap('[data-go=booths]'); await t.until(p, () => !document.getElementById('booths').hidden, at + 'booths open'); await p.waitForTimeout(300);
            t.ok(await ev(p, () => !document.getElementById('booths').hidden), at + 'and stay open when the finger lifts');
            for (const id of ['booths', 'roster', 'guide', 'howto', 'settings']) {
                const bad = await ev(p, (id) => { const { ui } = __tm; ui.closeAll(); ui.open(id); const sh = document.querySelector(`#${id} .sheet`); sh.getAnimations().forEach((a) => a.finish()); const f = document.createElement('div'); f.style.height = '2000px'; const foot = sh.querySelector(':scope > .sheet-foot'); if (foot) foot.before(f); else sh.append(f); const seen = () => { const b = [...sh.querySelectorAll('[data-close]')].find((q) => q.offsetWidth), r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === b || b.contains(e); }; const a = seen(); sh.scrollTop = 1e6; const c = seen(); f.remove(); return !(a && c) || sh.scrollWidth > sh.clientWidth + 1; }, id);
                t.ok(!bad, `${at}${id}: the way out never scrolls away, and nothing sticks out`);
            }
            // upright: nobody who stands is out of the picture for more than a blink, wave after wave, bosses included
            { const wide = await ev(p, async () => { const T = __tm, G = T.G, keep = [G.phase, G.stage], out = []; T.ui.closeAll(); G.phase = 'day'; for (let s = 1; s <= 20; s++) { G.stage = s; T.ui.camp(G); for (const q of document.querySelectorAll('#camp .wv, #camp .w')) { const r = q.getBoundingClientRect(); if (r.left < 0 || r.right > innerWidth) { out.push(s); break; } } } [G.phase, G.stage] = keep; T.ui.refresh(true); return out.join(' '); }); t.ok(!wide, `${at}the list of waves fits the screen at every stage ${wide}`); }
            { const miss = await ev(p, async () => { const A = await import('./js/view/assets.js'), D = await import('./js/sim/data.js'); return D.GIRL_IDS.filter((g) => !A.img('por-' + g)); }); t.ok(!miss.length, `${at}every girl has a portrait for her Encore ${miss}`); }
            if (h > w) { const out = await ev(p, async () => { const T = __tm, G = T.G; T.ui.closeAll(); const keep = JSON.stringify([G.phase, G.stage, G.squad]); T.everyone(2, 22); let worst = 0, who = '', boss = 0, bossAt = '', run = 0; const all = []; for (const [stage, squad] of [[1, ['bella', null, 'sylvie', null]], ...[3, 4, 7, 9, 10, 11, 16, 17, 18, 20, 35].map((q) => [q, ['bella', 'pip', 'luna', 'sylvie']])]) { G.phase = 'day'; G.stage = stage; G.squad = [...squad]; T.act({ t: 'fight' }); const B = T.view.battle, off = {}; for (let i = 0; i < 900 && G.battle && !T.ui.top(); i++) { T.ff(1 / 30); const box = T.view.box; B.draw(T.view.ctx, G, 1 / 30, i / 30, box); for (const u of G.battle?.units || []) if (!u.side && u.slot >= 0 && u.hp > 0 && B.vis[u.id]) { const x = B.P(B.vis[u.id].x, .5, 0)[0]; off[u.kind] = x < 0 || x > box.W ? (off[u.kind] || 0) + 1 / 30 : 0; if (off[u.kind] > .25) all.push(`${u.kind}@${stage}`); if (off[u.kind] > worst) { worst = off[u.kind]; who = `${u.kind} in stage ${stage}`; } } const k = G.battle?.units.find((u) => u.boss && u.hp > 0 && u.tell > 0), bx = k && B.vis[k.id] ? B.P(B.vis[k.id].x, .5, 0)[0] : 1; run = bx < 0 || bx > box.W ? run + 1 / 30 : 0; if (run > boss) { boss = run; bossAt = 'stage ' + stage; } } G.battle = null; G.phase = 'day'; T.ui.closeAll(); } const [a, b, c] = JSON.parse(keep); G.phase = a; G.stage = b; G.squad = c; T.ui.refresh(true); return { worst: +worst.toFixed(2), who, boss: +boss.toFixed(2), bossAt, all: [...new Set(all)].join(' ') }; }); t.ok(out.boss <= .25, `${at}a boss is in the picture while he winds up (${out.boss} s, ${out.bossAt})`); t.ok(out.worst <= .25, `${at}the squad stays in the picture (${out.worst} s, ${out.who}; ${out.all})`); }
            await ev(p, () => { __tm.ui.closeAll(); __tm.ui.open('roster'); }); await p.waitForTimeout(250); await t.shot(p, `phone-roster-${w}x${h}`);
            await ev(p, () => { __tm.ui.closeAll(); __tm.act({ t: 'auto' }); __tm.act({ t: 'draft', star: true }); __tm.ui.open('recruit'); }); await p.waitForTimeout(700); await t.shot(p, `phone-draft-${w}x${h}`);
            await tap('.card'); await t.until(p, () => document.querySelector('.closeup'), at + 'a tap opens a card'); await p.waitForTimeout(250); await t.shot(p, `phone-closeup-${w}x${h}`); await tap('.offer .primary'); await t.until(p, () => !__tm.G.draft, at + 'and a second one picks it'); await t.until(p, () => document.querySelector('#reveal [data-close]'), at + 'she is shown to you'); await p.waitForTimeout(700); await t.shot(p, `phone-reveal-${w}x${h}`); { const bad = await reach(p, '#reveal [data-close]'); t.ok(!bad.length, at + 'and the button to go on is on screen'); } await ev(p, () => __tm.ui.closeAll());
            await tap('[data-go=open]'); await t.until(p, () => __tm.G.phase === 'open', at + 'the carnival opens'); await fit('carnival');
            const x0 = await ev(p, () => __tm.view.night.x), y = h * .5; await touch('touchStart', w * .8, y); for (let i = 1; i < 8; i++) await touch('touchMove', w * .8 - i * w * .08, y); await touch('touchEnd');
            await t.until(p, (x) => __tm.view.night.x > x + 60, at + 'a drag walks along the midway', x0); await ev(p, () => __tm.ff(6)); await t.shot(p, `phone-night-${w}x${h}`);
            t.clean(p);
        }));
    },
    async story(t) {
        await Promise.all([[1280, 720, false], [390, 844, true], [844, 390, true]].map(async ([w, h, touch]) => {
            const p = await open(w, h, { touch, story: true }), at = `${w}x${h}: `, press = (s) => (touch ? p.tap(s) : p.click(s));
            await press('#btn-gates'); await ev(p, () => { __tm.G.phase = 'night'; __tm.ui.refresh(true); });
            await t.until(p, () => __tm.ui.top() === 'scene' && __tm.G.seen.includes('d1'), at + 'the first evening, they talk'); await p.waitForTimeout(1500);
            const bad = await ev(p, () => { const R = (s) => document.querySelector(s).getBoundingClientRect(), f = R('#scene-face .mood'), b = R('#scene-box'), out = []; if (b.bottom > innerHeight + 1 || b.right > innerWidth + 1) out.push('box'); if (f.top < 0) out.push('face'); if (R('#scene-next').height < 44) out.push('button'); return out; }); t.ok(!bad.length, at + 'face, words and buttons fit ' + bad); await t.shot(p, `scene-${w}x${h}`);
            const l = await ev(p, () => __tm.ui.line); await press('#scene-next'); await p.waitForTimeout(80); if (await ev(p, (l) => __tm.ui.line === l, l)) await press('#scene-next'); await t.until(p, (l) => __tm.ui.line === l + 1, at + 'a press goes on', l);
            await press('#scene-skip'); await t.until(p, () => __tm.ui.top() !== 'scene', at + 'Skip ends it'); await p.waitForTimeout(900); t.ok(await ev(p, () => __tm.ui.scene === null || __tm.ui.scene.id !== 'd1'), at + 'and it does not come back'); await ev(p, () => __tm.ui.closeAll());
            // the night's own games
            await ev(p, () => { __tm.ui.stories = false; __tm.everyone(1, 5); __tm.G.show = 'kids'; __tm.act({ t: 'auto' }); __tm.act({ t: 'open' }); });
            await t.until(p, () => __tm.G.night?.act && !document.getElementById('act').hidden, at + 'the lights find a booth'); await p.waitForTimeout(350); { const b2 = await reach(p, '#act'); t.ok(!b2.length, at + 'the marker is on screen and big enough'); } await t.shot(p, `act-${w}x${h}`);
            for (let i = 0; i < 24 && !(await p.evaluate(() => __tm.seen.acted)); i++) { if (await p.isVisible('#act')) await press('#act').catch(() => {}); await p.waitForTimeout(120); } t.ok(await p.evaluate(() => __tm.seen.acted >= 1), at + 'a press plays it');
            await ev(p, () => { __tm.settings.speed = 1; const G = __tm.G, g = G.night.guests[0]; g.wish = 'stage'; g.x = 1190; g.y = .5; g.at = 'dart'; g.t = 30; g.go = null; g.emote = null; G.night.tips = []; G.night.guests = [g]; G.night.spawn = 99; G.night.acts = []; const v = __tm.view.night; v.x = v.tx = 1190; v.away = 9; }); await p.waitForTimeout(150);
            const xy = await ev(p, () => { const v = __tm.view, { s, ground } = v.night.layout(v.box), g = __tm.G.night.guests[0]; return [v.w / 2 + (g.x - v.night.x) * s, ground - 30 * s]; }); if (touch) await p.touchscreen.tap(...xy); else await p.mouse.click(...xy);
            await t.until(p, () => __tm.G.night.granted === 1, at + 'a press on a guest grants her wish'); t.clean(p);
        }));
    },
    async auto(t) {
        await Promise.all([[1280, 720, false], [390, 844, true], [844, 390, true]].map(async ([w, h, touch]) => {
            const p = await open(w, h, { touch, story: true, fast: 10 }), at = `${w}x${h}: `, press = (s) => (touch ? p.tap(s) : p.click(s));
            { const b = await reach(p, '#btn-gates, #btn-story'); t.ok(!b.length, at + 'both ways in are on the title ' + b); } await t.shot(p, `story-title-${w}x${h}`);
            await press('#btn-story'); await t.until(p, () => __tm.mode === 'play' && __tm.G.story && !document.getElementById('story-pill').hidden, at + 'Story Mode starts'); await p.waitForTimeout(300);
            for (const [phase, name] of [['battle', 'a battle'], ['night', 'an evening'], ['open', 'a carnival']]) { await t.until(p, (f) => __tm.G.phase === f && !__tm.ui.top(), `${at}${name} comes by itself`, phase); const bad = await reach(p, '#story-pill'); t.ok(!bad.length, `${at}in ${name} the way out is in reach (${bad} under ${await ev(p, () => { const r = document.getElementById("story-pill").getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return `${e?.id || e?.className} top ${__tm.ui.top()}`; })})`); const hit = await ev(p, () => { const a = document.getElementById('story-pill').getBoundingClientRect(); return [...document.querySelectorAll('#bar .btn, #party .face, #strip .chip, #hud-day, .coin, #btn-menu, #boss, #camp > *, #back-link')].filter((e) => { const r = e.getBoundingClientRect(); return e.offsetWidth && r.left < a.right - 1 && a.left < r.right - 1 && r.top < a.bottom - 1 && a.top < r.bottom - 1; }).map((e) => e.id || e.className); }); t.ok(!hit.length, `${at}and covers nothing (${hit})`); await t.shot(p, `story-${phase}-${w}x${h}`); }
            { await ev(p, () => { document.getElementById('boss').hidden = false; document.body.classList.add('fight'); }); const o = await ev(p, () => { const [a, b] = ['story-pill', 'boss'].map((i) => document.getElementById(i).getBoundingClientRect()); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }); t.ok(!o, at + 'nor a boss\'s bar'); }
            await t.until(p, () => __tm.G.day >= 2, at + 'and the next day, with nobody touching it');
            await press('#story-pill'); await t.until(p, () => __tm.director.paused, at + 'Take over stops it'); const was = await ev(p, () => __tm.G.day); await p.waitForTimeout(1500); t.ok(await ev(p, (d) => __tm.G.day === d, was), at + 'and it waits');
            await press('#story-pill'); await t.until(p, () => __tm.G.best >= 3, at + 'Resume, and it clears stage 3'); t.ok(await ev(p, () => __tm.G.seen.includes('d1') && Object.keys(__tm.G.girls).length > 2), at + 'telling its story and hiring on the way');
            await press('#story-pill'); await ev(p, () => { const { G, ui } = __tm; ui.closeAll(); G.draft = null; G.battle = null; G.phase = 'night'; G.opened = false; G.guest = 'boss-jelly'; G.job = null; ui.refresh(true); ui.open('star'); }); { await ev(p, () => document.querySelector('#star .sheet').getAnimations().forEach((q) => q.finish())); const b = await reach(p, '#star .opt, #star [data-close]'); t.ok(!b.length, `${at}a guest star can be given a job ${b}`); await press('#star .opt'); await t.until(p, () => __tm.G.job === 'greet', at + 'and takes it'); } await press('#star [data-close]'); await ev(p, () => { __tm.ui.closeAll(); document.getElementById('story-pill').click(); });
            await ev(p, () => { __tm.ui.closeAll(); __tm.G.phase = 'day'; __tm.G.draft = null; __tm.G.stage = 5; __tm.everyone(3, 40); __tm.act({ t: 'fight' }); __tm.until((g) => g.battle?.mode === 'enter'); __tm.act({ t: 'hurry' }); __tm.ui.refresh(true); __tm.ui.open('menu'); document.querySelector('[data-act=quit]').click(); }); await p.waitForTimeout(200);
            t.ok(await ev(p, () => !document.getElementById('order').textContent && ['boss', 'enter', 'combo', 'act', 'story-pill'].every((i) => document.getElementById(i).hidden) && !!document.getElementById('back-link').offsetWidth && /Continue the Story/.test(document.getElementById('btn-gates').textContent) && /myself/.test(document.getElementById('btn-story').textContent)), at + 'left in the middle of a battle, the title is clean and knows the save'); await press('#btn-gates'); await t.until(p, () => __tm.mode === 'play' && __tm.G.story, at + 'and goes on with the story');
            if (!touch) { await ev(p, () => { __tm.director.hands = 0; }); await p.mouse.click(640, 300); t.ok(await ev(p, () => __tm.director.hands > 0), 'a touch lends a hand'); await t.until(p, () => __tm.director.hands === 0, 'and it goes on after a while'); }
            t.clean(p);
        }));
    },
    async nostorage(t) {
        { const q = await (await browser.newContext({ serviceWorkers: 'block' })).newPage(); await q.route('**/audio/*.mp3', (r) => r.abort()); await q.goto(`${BASE}/game-201/index.html?debug=1`); await q.waitForFunction(() => window.__tm && !document.getElementById('btn-gates').disabled); await q.click('#btn-gates'); await q.waitForTimeout(600); t.ok(await ev(q, () => __tm.mode === 'play' && !__tm.audio.on && __tm.audio.failed('day') !== undefined && __tm.audio.buf['bgm-day'] == null), 'without its recordings the game plays on, with the synth'); await q.close(); }
        const p = await open(1100, 700, { blocked: true });
        await p.click('#btn-gates'); await p.click('[data-go=fight]'); await t.until(p, () => __tm.G.battle?.t > 2, 'it plays with storage blocked');
        t.ok(await ev(p, () => __tm.save() === false), 'and saving fails quietly'); t.clean(p);
    },
};
await Promise.all(Object.entries(parts).filter(([n]) => !ONLY.length || ONLY.includes(n)).map(async ([n, fn]) => { try { await fn(suite(n)); } catch (e) { fails++; console.log(`FAIL ${n} threw: ${e.message.split('\n').slice(0, 4).join(' ')} ${e.stack.match(/browsertest\.mjs:\d+/)?.[0] || ''}`); } }));
await browser.close();
console.log(`${fails ? fails + ' FAILED' : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
