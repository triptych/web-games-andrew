/**
 * browsertest.mjs: the real page in real Chromium.
 *   python3 -m http.server 8200          (repo root)
 *   node game-200/dev/browsertest.mjs    ONLY=data,desktop,keys,phones,nostorage runs some of it
 *
 * data       every clue can be reached, every spot is on the piece, texts and drawings are complete, three ways of
 *            playing twelve patrons keep the coins sane and reach the four endings
 * desktop    by mouse: title, tools, brush, catch, questions, blocked stamps, archive, save and reload, a night, Reset
 * keys       a whole patron with the keyboard alone, and Tab turning the piece without trapping focus
 * phones     touch only, 390x844, 390x664 and 844x390: layout, sizes, the drawer, a verdict
 * nostorage  localStorage throws; the game still plays
 * Every part fails on a console error, page error or failed request.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots');
fs.mkdirSync(OUT, { recursive: true });
const URL_ = `${process.env.BASE ?? 'http://127.0.0.1:8200'}/game-200/index.html?debug=1`;
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const browser = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let fails = 0, checks = 0;

async function open(w, h, { touch = false, blocked = false } = {}) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    if (blocked) await ctx.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }));
    ctx.setDefaultTimeout(8000); const page = await ctx.newPage(); page.errors = [];
    page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
    page.on('pageerror', (e) => page.errors.push(e.message)); page.on('requestfailed', (r) => page.errors.push('failed ' + r.url()));
    await page.goto(URL_); await page.waitForFunction(() => window.__poc);
    return page;
}
const suite = (name) => ({
    ok(c, m) { checks++; if (!c) { fails++; console.log(`FAIL ${name}: ${m}`); } else if (process.env.VERBOSE) console.log(`  ok ${name}: ${m}`); return c; },
    async until(p, fn, m, arg) { const good = await p.waitForFunction(fn, arg, { timeout: 8000 }).then(() => true, () => false); return this.ok(good, m); },
    clean(p) { this.ok(!p.errors.length, 'no console or page errors ' + p.errors.slice(0, 4).join(' | ')); },
});
const at = (p, x, y) => p.evaluate(([x, y]) => { const q = new DOMPoint(x, y).matrixTransform(document.querySelector('#desk').getScreenCTM()); return [q.x, q.y]; }, [x, y]);
/** Playwright waits for ever on aria-disabled buttons, and this one stays pressable on purpose. */
const stamp = (p) => p.click('#btn-stamp', { force: true });
const S = (p, fn) => p.evaluate(`(() => { const G = __poc.GameState, s = G.s, v = s.visit; return (${fn}); })()`);

const parts = {
    async data(t) {
        const p = await open(1366, 768);
        const bad = await p.evaluate(() => {
            const { CURIOS_DATA: D, Renderer, GameState: G } = __poc, bad = [];
            if (D.length !== 12 || [1, 2, 3].some((n) => D.filter((c) => c.night === n).length !== 4)) bad.push('not four patrons a night');
            if (new Set(D.map((c) => c.id)).size !== 12) bad.push('ids repeat');
            for (const [i, c] of D.entries()) {
                G.s.index = i; G.arrive(); G.s.visit.opened = true;
                const reach = new Set(c.spots.flatMap((s) => Object.values(s.on)).filter((k) => c.clues[k]));
                for (const k of Object.keys(c.clues)) if (!reach.has(k)) bad.push(`${c.id}: clue ${k} has no spot`);
                if (reach.size < 4) bad.push(`${c.id}: fewer than four clues`);
                for (const s of c.spots) for (const [tool, r] of Object.entries(s.on)) if (!c.clues[r] && !/[ .]/.test(r)) bad.push(`${c.id}.${s.id}.${tool}: "${r}" is neither a clue nor a remark`);
                if (c.catch) { const s = c.spots.find((q) => q.id === c.catch.key); if (!s || s.view === 'open') bad.push(`${c.id}: catch key`); if (c.catch.tool !== 'any' && !s.on[c.catch.tool]) bad.push(`${c.id}: the catch gives no hint`); }
                if (c.patron.asks.length !== 3 || ['purchase', 'restore', 'report'].some((a) => !c.patron.react[a])) bad.push(`${c.id}: patron incomplete`);
                for (const v of ['front', 'base', 'open']) {
                    G.s.view = v; Renderer.curio();
                    if (/undefined|NaN/.test(document.querySelector('#desk').innerHTML)) bad.push(`${c.id}.${v}: broken drawing`);
                    const box = document.querySelector('#lay-base').getBBox();
                    for (const s of c.spots.filter((q) => q.view === v)) {
                        if (s.x < box.x || s.x > box.x + box.width || s.y < box.y || s.y > box.y + box.height) bad.push(`${c.id}.${s.id}: off the piece`);
                        if (s.dusty) { if (G.isClean(s)) bad.push(`${c.id}.${s.id}: dusty but clean at the start`); }
                    }
                    if (c.views[v].dust && Renderer.dustCells.size < 8) bad.push(`${c.id}.${v}: hardly any grime`);
                    for (const s of c.spots.filter((q) => q.view === v)) for (const o of c.spots.filter((q) => q.view === v && q !== s)) if (Math.hypot(s.x - o.x, s.y - o.y) < 16) bad.push(`${c.id}: ${s.id} sits on ${o.id}`);
                }
            }
            return bad;
        });
        t.ok(!bad.length, 'the twelve curios are complete ' + bad.join('; '));
        const art = await p.evaluate(async () => { const bad = []; for (const c of __poc.CURIOS_DATA) { const i = new Image(); i.src = __poc.PATRON_ART[c.id] || ''; await i.decode().catch(() => {}); if (i.naturalWidth !== 1080 || i.naturalHeight !== 390) bad.push(c.id); } return bad; });
        t.ok(!art.length, 'every patron is painted in three moods ' + art.join());
        const runs = await p.evaluate(() => {
            const { CURIOS_DATA: D, GameState: G } = __poc, out = {};
            const play = (full, pick, last) => {
                G.s = null; G.fresh(); let low = 999, phases = [];
                for (let i = 0; i < 12; i++) {
                    const c = G.curio; if (full) { for (const v of ['front', 'base', 'open']) for (let k = 0; k < 378; k++) G.s.visit.clean[v].push(k); [2, 0].forEach((q) => G.ask(q)); for (let z = 0; z < 2; z++) for (const s of c.spots) if (s.view !== 'open' || G.s.visit.opened) for (const tool of ['loupe', 'light', 'tap', 'brush']) { G.inspect(s, tool); G.open(); } }
                    const f = pick(c); if (i === 11 && last) f.action = last; if (f.action === 'purchase' && G.price(f.value) > G.s.coins) f.action = 'restore';
                    G.judge(f); low = Math.min(low, G.s.coins); phases.push(G.next()); if (G.s.phase === 'summary') G.next();
                }
                return { coins: G.s.coins, low, rep: G.s.rep, good: G.s.archive.filter((a) => a.good).length, threads: G.s.threads.length, missed: G.s.archive.reduce((a, b) => a + b.missed.length, 0), end: G.ending(), phases: phases.join() };
            };
            const best = (c) => ({ auth: c.truth.auth, value: c.truth.value, action: c.truth.best }), buy = () => ({ auth: 'authentic', value: 'high', action: 'purchase' });
            let r = 7; const rnd = (a) => a[(r = r * 16807 % 2147483647) % a.length];
            out.best = play(true, best); out.careless = play(false, best); out.keep = play(true, best, 'purchase'); out.turn = play(true, best, 'restore'); out.buyer = play(false, buy);
            out.random = play(false, () => ({ auth: rnd(['authentic', 'forgery', 'altered']), value: rnd(['low', 'medium', 'high']), action: rnd(['purchase', 'restore', 'report']) }));
            G.s = null; G.fresh(); return out;
        });
        console.table(runs);
        t.ok(runs.best.missed === 0 && runs.best.good === 12, 'careful play finds every clue');
        t.ok(runs.best.end === 'returned' && runs.careless.end === 'closed' && runs.keep.end === 'keeper' && runs.turn.end === 'turn', 'all four endings are reached');
        t.ok(Object.values(runs).every((r) => r.low >= 0), 'the till never goes below nothing');
        t.ok(runs.best.rep > 4.5 && runs.random.rep < 2.5, 'good judgement shows in the reputation');
        t.ok(runs.best.phases === 'patron,patron,patron,summary,patron,patron,patron,summary,patron,patron,patron,ending', 'three nights of four');
        t.clean(p);
    },

    async desktop(t) {
        const p = await open(1366, 768);
        t.ok(await p.evaluate(() => !__poc.AudioEngine.ctx && document.querySelector('#shop').inert), 'silent and shut behind the title');
        await p.click('#btn-title-help'); t.ok(await p.locator('#dlg-help').isVisible(), 'How to Play opens'); await p.keyboard.press('Escape');
        await p.click('#btn-enter'); await t.until(p, () => document.querySelector('#title').hidden, 'Enter opens the shop');
        t.ok(await p.evaluate(() => __poc.AudioEngine.ctx?.state === 'running'), 'and unlocks the sound');
        await p.click('#talk'); t.ok((await p.textContent('#talk')).includes('light in the window'), 'pressing the dialogue shows it all');
        // loupe by hovering
        await p.mouse.move(...await at(p, 212, 218)); await t.until(p, () => /colour changes/.test(document.querySelector('#note').textContent), 'the loupe reads a place it is held over');
        await p.click('[data-tool=light]'); await p.mouse.move(...await at(p, 212, 218)); await t.until(p, () => __poc.GameState.s.visit.found.includes('swirl'), 'the candle finds the swirls');
        t.ok(await p.evaluate(() => !document.querySelector('#lay-light').hasAttribute('hidden')), 'the cone of light is drawn');
        await p.keyboard.press('3'); await p.mouse.click(...await at(p, 210, 144)); t.ok(await S(p, "v.found.includes('chime')"), 'the fork rings the glass');
        await p.click('[data-view=base]'); await p.keyboard.press('1'); await p.mouse.click(...await at(p, 210, 184)); t.ok(/grime/.test(await p.textContent('#note')) && !(await S(p, "v.found.includes('mark')")), 'soot hides the mark from the loupe');
        await p.keyboard.press('4'); await p.mouse.move(...await at(p, 120, 110)); await p.mouse.down();
        for (let y = 70; y <= 310; y += 28) { await p.mouse.move(...await at(p, 80, y), { steps: 2 }); await p.mouse.move(...await at(p, 340, y), { steps: 8 }); }
        await p.mouse.up(); t.ok(await S(p, 'v.polished.base === 1'), 'rubbing all over polishes the base');
        await p.keyboard.press('1'); await p.mouse.click(...await at(p, 210, 184)); t.ok(await S(p, "v.found.includes('mark')"), 'now the loupe reads it');
        t.ok(await p.evaluate(() => typeof Storage.prototype.setItem === 'function'), 'the browser\'s own Storage is not hidden from other scripts');
        // questions
        t.ok(await p.evaluate(() => document.querySelector('#portrait').dataset.face === '1'), 'the portrait starts out calm');
        await p.click('[data-ask="0"]'); t.ok(await p.evaluate(() => { const e = document.querySelector('#portrait'); return e.dataset.face === '2' && /warming/.test(e.getAttribute('aria-label')) && e.querySelector('i').getBoundingClientRect().height > 80; }), 'and warms when you are polite');
        t.ok(await S(p, 'v.mood === 1 && s.lore.length === 1'), 'a question shifts the mood and gives lore');
        await p.click('[data-ask="2"]'); t.ok(await p.locator('#asks button').count() === 0, 'two questions and no more');
        // stamping needs all three
        await stamp(p); t.ok(await S(p, "s.phase === 'patron'") && /First choose/.test(await p.textContent('#toast')), 'an unfinished form says what is missing');
        await p.click('[data-val=authentic]'); await p.click('[data-val=high]'); await p.click('[data-val=purchase]');
        t.ok((await p.textContent('[data-val=purchase] small')) === 'you pay 43', 'kindness lowers the price');
        for (const m of ['materials', 'notices', 'marks']) { await p.click(`[data-tab=${m}]`); t.ok((await p.locator('#page .entry').count()) >= 3, `the ${m} page has entries`); }
        // save and come back
        const before = await S(p, 'JSON.stringify([v.found, v.form, s.coins, s.insight, v.clean.base.length])');
        await p.reload(); await p.waitForFunction(() => window.__poc); t.ok(await p.textContent('#btn-enter') === 'Return to the Parlor', 'a saved ledger is offered');
        await p.click('#btn-enter'); t.ok(before === await S(p, 'JSON.stringify([v.found, v.form, s.coins, s.insight, v.clean.base.length])'), 'and everything is where it was');
        await p.waitForTimeout(800); await stamp(p); await p.waitForTimeout(700);
        t.ok(await p.locator('#dlg-sheet').isVisible() && await p.locator('#seal svg').isVisible(), 'the seal comes down'); t.ok(/Clues found, 3 of 4/.test(await p.textContent('#dlg-sheet')) && /Candle cup/.test(await p.textContent('#dlg-sheet')), 'found and missed clues are listed');
        t.ok(await S(p, 's.coins === 77 && s.archive.length === 1'), 'coins paid, piece catalogued');
        await p.reload(); await p.waitForFunction(() => window.__poc); await p.click('#btn-enter'); t.ok(await p.locator('#dlg-sheet').isVisible() && await S(p, 's.archive.length === 1'), 'a reload on the verdict comes back to it, once');
        await p.click('#sheet-archive'); t.ok(await p.locator('#shelf .card:not(.empty)').count() === 1, 'the archive shows it'); await p.click('#dlg-archive [data-close]');
        await p.waitForTimeout(800); await p.click('#sheet-next'); await t.until(p, () => __poc.GameState.s.index === 1 && __poc.GameState.s.phase === 'patron', 'the next patron comes in');
        // the hidden drawer
        await p.click('[data-view=open]'); t.ok(await S(p, "s.view === 'front'") && /shut tight/.test(await p.textContent('#note')), 'Open explains why it will not');
        await p.keyboard.press('3'); await p.mouse.click(...await at(p, 190, 257)); await p.mouse.click(...await at(p, 271, 258)); t.ok(await S(p, "v.opened && s.view === 'open'"), 'sound the panel, press the cell, and the drawer slides out');
        await p.click('#btn-intuit'); t.ok(await S(p, 'v.hint !== null'), 'intuition points somewhere');
        // the rest of the night
        for (let i = 1; i < 4; i++) { await p.evaluate(() => { const c = __poc.GameState.curio.truth; for (const v of [c.auth, c.value, 'report']) document.querySelector(`[data-val=${v}]`).click(); }); await stamp(p); await p.click('#sheet-next'); await p.waitForFunction((n) => __poc.GameState.s.index > n || __poc.GameState.s.phase === 'summary', i); }
        t.ok(await S(p, "s.phase === 'summary'") && /The First Night/.test(await p.textContent('#dlg-sheet')), 'four patrons and the night is summed up'); await p.screenshot({ path: path.join(OUT, 'bt-summary.png') });
        await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); if (await p.locator('#dlg-sheet').isVisible()) await p.click('#sheet-next'); await t.until(p, () => __poc.GameState.s.index === 4, 'the second night opens');
        await p.click('#btn-mute'); t.ok(await p.evaluate(() => __poc.AudioEngine.muted), 'mute'); await p.click('#btn-save'); t.ok(/Saved/.test(await p.textContent('#toast')), 'save says so');
        // the last verdict, the ending, and round again
        await p.evaluate(() => { const G = __poc.GameState; G.s.index = 11; G.arrive(); __poc.Parlor.greet(); for (const v of ['authentic', 'high', 'report']) document.querySelector(`[data-val=${v}]`).click(); }); await stamp(p); await p.click('#sheet-next');
        await t.until(p, () => /The Case Is Closed/.test(document.querySelector('#dlg-sheet').textContent), 'the story ends'); await p.click('#sheet-next'); await t.until(p, () => { const s = __poc.GameState.s; return s.index === 0 && s.archive.length === 0 && s.endings.length === 1; }, 'and begins again, remembering the ending');
        await p.click('#btn-reset'); await p.click('#dlg-reset [data-close]'); await p.click('#btn-reset'); await p.click('#btn-reset-yes'); t.ok(await S(p, 's.index === 0 && s.coins === 120'), 'Reset gives a clean page');
        t.clean(p);
    },

    async keys(t) {
        const p = await open(1366, 768);
        await p.focus('#btn-enter'); await p.keyboard.press('Enter'); await t.until(p, () => document.activeElement?.id === 'desk', 'Enter starts, with the desk in focus');
        await p.keyboard.press('Tab'); t.ok(await S(p, "s.view === 'base'"), 'Tab turns the piece'); await p.keyboard.press('Tab'); t.ok(await S(p, "s.view === 'open'"), 'and again'); await p.keyboard.press('Tab');
        await p.keyboard.press('3'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); t.ok(await S(p, "s.tool === 'tap' && v.found.includes('chime')"), 'arrows and Enter use the tool');
        await p.keyboard.press('Tab'); await p.keyboard.press('4'); await p.keyboard.press('ArrowRight'); for (let i = 0; i < 4; i++) await p.keyboard.press('Enter'); await p.keyboard.press('1'); await p.keyboard.press('Enter'); t.ok(await S(p, "v.found.includes('mark')"), 'brush, then loupe, without a mouse');
        await p.keyboard.press('Escape'); t.ok(await p.evaluate(() => !!document.activeElement.closest('#asks')), 'Escape leaves the desk for the questions'); await p.keyboard.press('Enter'); t.ok(await S(p, 'v.asked.length === 1'), 'and Enter asks one');
        const seen = new Set(); for (let i = 0; i < 34; i++) { await p.keyboard.press('Tab'); seen.add(await p.evaluate(() => { const a = document.activeElement; if (a.id === 'desk') { a.blur(); document.querySelector('[data-view=front]').focus(); } return a.dataset.field || a.dataset.tab || a.id || a.dataset.tool; })); }
        t.ok(['auth', 'value', 'action', 'btn-stamp', 'marks'].every((k) => seen.has(k)), 'Tab reaches the ledger and the verdict: ' + [...seen].join(' '));
        await p.focus('[data-val=authentic]'); await p.keyboard.press('Space'); await p.focus('[data-val=high]'); await p.keyboard.press('Space'); await p.focus('[data-val=restore]'); await p.keyboard.press('Space'); await p.focus('#btn-stamp'); await p.keyboard.press('Enter'); t.ok(await S(p, "s.phase === 'verdict'"), 'stamped from the keyboard');
        await p.keyboard.press('Enter'); await t.until(p, () => __poc.GameState.s.index === 1, 'Enter goes on'); t.clean(p);
    },

    async phones(t) {
        await Promise.all([[390, 844], [390, 664], [844, 390]].map(async ([w, h]) => {
            const p = await open(w, h, { touch: true }), n = `${w}x${h} `; await p.tap('#btn-enter'); await p.waitForTimeout(800);
            t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n + 'no sideways scroll');
            const small = await p.evaluate(() => [...document.querySelectorAll('#bar button, #rail button, #asks button, #back-link, #stats span')].filter((b) => { const r = b.getBoundingClientRect(), min = b.closest('#stats') ? 4 : 43.5; return b.offsetParent !== null && (r.width < min || r.height < min || r.left < 0 || r.top < 0 || r.right > innerWidth + .5 || r.bottom > innerHeight + .5); }).map((b) => b.id || b.textContent));
            t.ok(!small.length, n + 'controls are finger-sized and on screen: ' + small.join());
            const covered = await p.evaluate(() => [...document.querySelectorAll('#bar button, #stats > span, #rail button, #asks button, #back-link')].filter((b) => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b.offsetParent !== null && !(e && (b === e || b.contains(e))); }).map((b) => b.id || b.textContent));
            t.ok(!covered.length, n + 'nothing covers a control: ' + covered.join());
            t.ok(await p.evaluate(() => document.querySelector('#desk').getBoundingClientRect().height > 150), n + 'the desk has room');
            await p.screenshot({ path: path.join(OUT, `bt-${w}x${h}.png`) });
            await p.tap('[data-tool=tap]'); await p.touchscreen.tap(...await at(p, 210, 144)); t.ok(await S(p, "v.found.includes('chime')"), n + 'a tap strikes the glass');
            await p.tap('[data-view=base]'); await p.tap('[data-tool=brush]');
            const cdp = await p.context().newCDPSession(p), send = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1], id: 1 }] : [] });
            await send('touchStart', await at(p, 160, 150)); for (const [x, y] of [[260, 150], [260, 175], [160, 175], [160, 200], [260, 200], [260, 225], [160, 225]]) await send('touchMove', await at(p, x, y)); await send('touchEnd');
            await p.tap('[data-tool=loupe]'); await p.touchscreen.tap(...await at(p, 210, 184)); t.ok(await S(p, "v.found.includes('mark')"), n + 'a finger brushes, then reads the mark');
            await p.tap('#drawer-btn'); await p.waitForTimeout(400); await p.screenshot({ path: path.join(OUT, `bt-${w}x${h}-ledger.png`) });
            for (const v of ['authentic', 'high', 'restore']) await p.tap(`[data-val=${v}]`);
            await p.tap('#btn-stamp'); await p.waitForTimeout(700); t.ok(await S(p, "s.phase === 'verdict'"), n + 'a verdict from the drawer');
            t.ok(await p.evaluate(() => { const b = document.querySelector('#sheet-next').getBoundingClientRect(); return b.bottom <= innerHeight && b.height >= 44; }), n + 'the way onward is on screen'); await p.screenshot({ path: path.join(OUT, `bt-${w}x${h}-verdict.png`) });
            await p.tap('#sheet-next'); await t.until(p, () => __poc.GameState.s.index === 1 && !document.querySelector('#right').classList.contains('open'), n + 'next patron, drawer shut'); t.clean(p);
        }));
    },

    async nostorage(t) {
        const p = await open(1366, 768, { blocked: true }); await p.click('#btn-enter'); await p.click('#btn-save'); t.ok(/will not let/.test(await p.textContent('#toast')), 'it says it cannot save');
        await p.waitForTimeout(800); for (const v of ['authentic', 'high', 'restore']) await p.click(`[data-val=${v}]`); await stamp(p); t.ok(await S(p, "s.phase === 'verdict'"), 'and plays on'); t.clean(p);
    },
};
await Promise.all(Object.entries(parts).filter(([k]) => !ONLY.length || ONLY.includes(k)).map(async ([k, f]) => { const t = suite(k); try { await f(t); } catch (e) { fails++; console.log(`FAIL ${k} threw: ${e.message.split('\n').slice(0, 4).join(' ')}`); } }));
await browser.close();
console.log(`${fails ? fails + ' FAILED' : 'all passed'} (${checks} checks)`);
process.exit(fails ? 1 : 0);
