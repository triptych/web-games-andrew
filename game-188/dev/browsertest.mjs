/**
 * browsertest.mjs — Butterbog in real Chromium.
 *   python3 -m http.server 8188          # from the REPO ROOT
 *   node game-188/dev/browsertest.mjs    ONLY=desktop,village,phone,wide,nostorage   (they run side by side)
 * desktop: title → New Game → story → a stump and a defender by click → claim → bell by key → raid won → quit → continue.
 * village: a grown save: build, welcome, idea, decoration, pies aimed by click, boss beaten and moved in, time away, ending.
 * phone, wide: touch only at 390×844 and 844×390: first defender and raid by taps, everything fits, controls ≥ 44 px.
 * nostorage: localStorage throws and the game still plays. Fails on any console error, page error or failed request.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = process.env.BASE ?? 'http://127.0.0.1:8188', ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots'); fs.mkdirSync(OUT, { recursive: true });
let fails = 0;
const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

async function open(name, w, h, { touch = false, nostorage = false, fast = 8 } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    if (nostorage) await ctx.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }));
    const p = await ctx.newPage(), log = [];
    p.setDefaultTimeout(12000);
    p.on('console', (m) => { if (m.type() === 'error') log.push('console: ' + m.text() + ' ' + m.location().url); });
    p.on('pageerror', (e) => log.push('pageerror: ' + e.message));
    p.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText)) log.push('failed: ' + r.url()); });
    p.on('response', (r) => { if (r.status() >= 400) log.push(r.status() + ' ' + r.url()); });
    await p.goto(`${BASE}/game-188/index.html?debug=1&fast=${fast}`);
    await p.waitForFunction(() => window.__bb?.mode === 'title');
    const T = {
        p, check: (c, m) => { if (!c) fails++; console.log(`${c ? '  ok  ' : '  FAIL'} [${name}] ${m}`); },
        hit: (sel) => (touch ? p.tap(sel) : p.click(sel)),
        at: async (x, y) => { const c = await p.evaluate(([a, b]) => __bb.view.toClient(a, b), [x, y]); await (touch ? p.touchscreen.tap(c.x, c.y) : p.mouse.click(c.x, c.y)); },
        pad: async (i) => { const q = await p.evaluate(async (n) => { const { MAPS } = await import('./js/sim/maps.js'); return MAPS[Math.floor(__bb.G.cleared / 8) % 4].pads[n]; }, i); await T.at(q[0], q[1] - 10); },
        talk: async () => { for (let i = 0; i < 8 && await p.isVisible('#talk'); i++) { await T.hit('#talk-next'); await p.waitForTimeout(80); } },
        done: async () => { T.check(!log.length, 'no errors' + (log.length ? ': ' + log.slice(0, 4).join(' | ') : '')); await p.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); await ctx.close(); },
    };
    return T;
}
async function firstRaid(T, bell) {
    const { p, check } = T;
    await T.hit('#title [data-act=new]'); await p.waitForSelector('#talk:not([hidden])');
    check((await p.textContent('#talk-text')).length > 20, 'Granny tells the story'); await T.talk();
    await T.pad(4); await p.waitForSelector('[data-k=shop-turnip]'); await T.hit('[data-k=shop-turnip]');
    await p.waitForFunction(() => __bb.G.towers.length === 1); check(true, 'a stump, then a card: the first defender stands there');
    await T.hit('.goal.done'); await p.waitForFunction(() => __bb.G.goal === 1); check(true, 'the goal pays');
    await T.hit('[data-k=clear]'); await T.hit('[data-k=shop-turnip]'); await T.pad(2);
    await p.waitForFunction(() => __bb.G.towers.length === 2); check(true, 'a card, then a stump: the second');
    await T.hit('[data-k=clear]'); await bell(); await p.waitForFunction(() => __bb.G.R); check(true, 'the bell starts the raid');
    await p.waitForFunction(() => __bb.G.cleared === 1, null, { timeout: 60000 }); check(true, 'the first raid is seen off');
}
const PARTS = {
    async desktop() {
        const T = await open('desktop', 1280, 720), { p, check } = T;
        const top = await p.evaluate(() => { const r = document.getElementById('back-link').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.id; });
        check(top === 'back-link', 'the ← Games link is on top');
        await firstRaid(T, () => p.keyboard.press('Space'));
        check(await p.evaluate(() => __bb.audio.on && !!__bb.audio.tune), 'music is playing');
        check(await p.evaluate(() => Object.keys(__bb.audio.buf).some((k) => k.startsWith('voice/') && __bb.audio.buf[k]?.duration > 0.4)), 'voice recordings decode');
        await p.keyboard.press('2'); await p.waitForTimeout(250); check(await p.evaluate(() => __bb.ui.sel.scene === 'village'), 'key 2 shows the village');
        await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250); check(await p.evaluate(() => __bb.ui.sel.scene === 'road' && (__bb.ui.sel.pad !== null || __bb.ui.sel.tower)), 'arrows choose a stump');
        await p.keyboard.press('Escape'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); await p.waitForSelector('#pause:not([hidden])');
        const t = await p.evaluate(() => __bb.G.t); await p.waitForTimeout(400); check(t === await p.evaluate(() => __bb.G.t), 'pausing stops time');
        await T.hit('#pause [data-act=book]'); check(await p.locator('.who-row').count() === 20, 'who is who opens'); await T.hit('#book [data-close]');
        await T.hit('#pause [data-act=quit]'); await p.waitForSelector('#btn-continue:not([hidden])'); await T.hit('#btn-continue');
        check(await p.evaluate(() => __bb.G.cleared === 1 && __bb.G.towers.length === 2), 'quit and continue: the village is as it was');
        await T.done();
    },
    async village() {
        const T = await open('village', 1366, 768), { p, check } = T;
        await p.mouse.click(640, 700); await p.evaluate(() => { __bb.skip(7); for (const r in __bb.G.res) __bb.G.res[r] += 3000; for (const b of ['burrow', 'workshop']) __bb.G.b[b] = Math.max(2, __bb.G.b[b]); });
        await p.click('[data-tab=village]'); const s = await p.evaluate(async () => (await import('./js/view/view.js')).SPOTS.hearth); await T.at(s[0], s[1] - 60);
        check(await p.evaluate(() => __bb.ui.sel.b === 'hearth'), 'tapping the hearth finds its card');
        const h = await p.evaluate(() => __bb.G.b.hearth); await p.click('[data-k=b-hearth]'); check(await p.evaluate(() => __bb.G.b.hearth) === h + 1, 'the hearth grows');
        await p.evaluate(() => { __bb.G.b.burrow += 2; }); await p.click('[data-tab=gate]'); const n = await p.evaluate(() => __bb.G.gob.length); await p.click('[data-act=recruit] >> nth=0'); check(await p.evaluate(() => __bb.G.gob.length) === n + 1, 'a goblin is welcomed');
        await p.click('[data-tab=ideas]'); await p.click('[data-k=i-turnips]'); check(await p.evaluate(() => __bb.G.ideas.turnips >= 1), 'a Big Idea is had');
        await p.click('[data-tab=cosy]'); const d = await p.evaluate(() => __bb.G.decos.length); await p.click('[data-act=deco] >> nth=0'); check(await p.evaluate(() => __bb.G.decos.length) === d + 1, 'a decoration goes up');
        await p.click('[data-tab=road]'); await p.evaluate(() => { for (const t of __bb.G.towers) t.lvl = 5; }); await p.click('[data-k=bell]'); await p.waitForFunction(() => __bb.G.R?.foes.length > 2);
        await p.click('[data-k=ab-pie]'); const pies = await p.evaluate(() => __bb.G.stats.used.pie); await T.at(500, 250); await p.waitForFunction((k) => __bb.G.stats.used.pie === k + 1, pies); check(true, 'pies are thrown where the road is tapped');
        await p.waitForFunction(() => __bb.G.cleared === 8, null, { timeout: 60000 }); check(await p.evaluate(() => __bb.seen.boss >= 1), 'the boss came');
        await p.waitForSelector('#talk:not([hidden])'); check(/adequate/.test(await p.textContent('#talk-text')), 'Lady Glimmerhoof asks to stay'); await T.talk();
        await p.waitForSelector('#banner:not([hidden])'); check(/Summer/.test(await p.textContent('#banner')), 'summer comes in'); 
        await p.evaluate(() => { __bb.save(); const k = 'butterbog.v1', o = JSON.parse(localStorage.getItem(k)); o.savedAt -= 7200e3; o.data.res.wood = 5; window.__old = JSON.stringify(o); });
        await p.keyboard.press('p'); await p.click('#pause [data-act=quit]'); await p.evaluate(() => localStorage.setItem('butterbog.v1', window.__old)); await p.click('#btn-continue');
        await p.waitForSelector('#away:not([hidden])'); check(/2 h/.test(await p.textContent('#away-got')) && await p.locator('.got').count() > 0, 'two hours away: Granny has a list'); await p.click('#away [data-close]');
        await p.evaluate(() => { __bb.G.cleared = 32; __bb.G.R = null; __bb.G.events.push({ type: 'ending' }); }); await p.waitForSelector('#talk:not([hidden])'); await T.talk(); await p.waitForSelector('#ending:not([hidden])'); await p.waitForTimeout(500); check(true, 'the ending plays'); await T.done();
    },
    async phone(name = 'phone', w = 390, h = 844) {
        const T = await open(name, w, h, { touch: true }), { p, check } = T;
        await firstRaid(T, () => T.hit('[data-k=bell]'));
        const fit = async (what) => {
            await p.waitForTimeout(250);
            const r = await p.evaluate(() => {
                const bad = [], W = innerWidth, H = innerHeight, side = document.getElementById('body').getBoundingClientRect(), c = document.getElementById('view').getBoundingClientRect();
                for (const b of document.querySelectorAll('button')) { const q = b.getBoundingClientRect(); if (!q.width || b.closest('[inert]')) continue; if (q.width < 43.5 || q.height < 43.5) bad.push(`small ${b.textContent.trim().slice(0, 20)} ${Math.round(q.width)}x${Math.round(q.height)}`); if (q.right > W + 1 || q.left < -1) bad.push('off ' + b.textContent.trim().slice(0, 20)); }
                for (const e of document.querySelectorAll('#res .chip')) if (e.getBoundingClientRect().right > W + 1) bad.push('chip off');
                if (side.bottom > H + 1 || c.right > W + 1 || document.body.scrollWidth > W || document.getElementById('body').scrollWidth > side.width + 1) bad.push('overflow'); return bad;
            }); check(!r.length, `${what}: everything fits, every control is at least 44 px ${r.slice(0, 4).join('; ')}`);
        };
        await fit('road');
        await p.evaluate(() => { __bb.skip(26); __bb.ui.queue.length = 0; for (const r in __bb.G.res) __bb.G.res[r] = Math.max(__bb.G.res[r], 1234); });
        for (const t of ['village', 'gate', 'ideas', 'cosy', 'road']) { await T.hit(`[data-tab=${t}]`); await fit(t); }
        await T.pad(3); await fit('a defender'); await T.hit('[data-k=clear]'); await T.hit('[data-k=bell]'); await p.waitForFunction(() => __bb.G.R?.foes.length > 1); await fit('a raid');
        await T.hit('[data-k=ab-lull]'); await p.waitForFunction(() => __bb.seen.ability); check(true, 'Big Lullaby by tap');
        await T.hit('#btn-pause'); await fit('pause'); await T.hit('#pause [data-act=settings]'); await fit('settings'); await T.hit('#settings [data-close]'); await T.hit('#pause [data-act=howto]'); await fit('how to play'); await T.done();
    },
    wide() { return PARTS.phone('wide', 844, 390); },
    async nostorage() { const T = await open('nostorage', 1024, 768, { nostorage: true }); await firstRaid(T, () => T.p.keyboard.press('Space')); await T.done(); },
};
await Promise.all(Object.keys(PARTS).filter((k) => !ONLY.length || ONLY.includes(k)).map((k) => PARTS[k]().catch((e) => { fails++; console.log(`  FAIL [${k}] ${e.message.split('\n').slice(0, 3).join(' ')}`); })));
await browser.close(); console.log(fails ? `\n${fails} FAILED` : '\nall good'); process.exit(fails ? 1 : 0);
