// A player who presses anything: does the game ever leave it with nothing to press?
// Presses random enabled buttons, plays the bot's move now and then so that whole lives go by, mashes keys, changes the window, and reloads
// in the middle of whatever is happening. Reports a soft lock when nothing can be pressed (or nothing changes) for a long while.
//   node game-193/dev/monkey.mjs        SEEDS=6 SECONDS=50 START=late|early|both
import { createRequire } from 'module';
const { chromium } = createRequire('/opt/node22/lib/node_modules/')('playwright');
const BASE = process.env.BASE ?? 'http://127.0.0.1:8193', N = +(process.env.SEEDS || 4), SECONDS = +(process.env.SECONDS || 50), START = process.env.START || 'both', FROM = +(process.env.FROM || 1);
const b = await chromium.launch({ args: ['--no-sandbox', '--mute-audio'] }), SIZES = [[1280, 760], [390, 844], [844, 390], [360, 640]]; let fails = 0;

/** Runs in the page: presses things for ms, returns how it went. */
async function monkey({ seed, ms, late }) {
    const iv = window.__iv; let a = seed * 7919 + (window.__turn = (window.__turn || 0) + 1) * 31 + (Date.now() % 1e5); const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }, pick = (l) => l[Math.floor(rnd() * l.length)], sleep = (t) => new Promise((r) => setTimeout(r, t));
    const seen = {}, NO = /^(quit|giveup|wipe|delete|restart|new$|begin|cloud|title)/, top = () => iv.sheets.at(-1), way = () => { const J = iv.G?.J; if (iv.mode !== 'road' || top() || !J) return true; const l = [...document.querySelectorAll('#road .stop.open, #road .field > .btn')]; return l.some((e) => { const q = e.getBoundingClientRect(), t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return t && (t === e || e.contains(t)); }); }, ui = (x) => { const e = document.createElement('button'); e.dataset.ui = x; document.body.append(e); e.click(); e.remove(); };
    const press = () => {
        const root = top()?.veil || document.querySelector('#cine:not([hidden])') || document.querySelector('.view:not([hidden])');
        return [...root.querySelectorAll('button:not(:disabled), .unit.hit')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && !NO.test(e.dataset.ui || ''); });
    };
    // what moves the tale on, as opposed to menus, tabs and pages of information
    const INFO = /^(menu|speed|auto|rule|flowhelp|tab|self|friends|beasts|beast|pack|settings|how|note|mark|station|tipok|x$|who|strokes)/, sig = () => { const G = iv.G; return [iv.mode, G.stats.journeys, G.stats.battles, G.B?.round, G.B?.units.map((u) => u.hp + (u.acted ? 'a' : '')).join(), G.B?.phase, G.J?.at?.y, G.J?.pick, G.J?.event, !!G.J?.shop, !!G.J?.rest, !!G.J?.fate, G.J?.quest?.step, G.camp?.scene?.who, iv.camp.page, G.hero.level, iv.show.next ? document.querySelector('#show')?.textContent.length : 0, top()?.id === 'talk' ? top().veil.textContent.length : 0].join('|'); };
    let last = sig(), moved = performance.now(), dead = 0, lost = 0, t0 = performance.now(), n = 0;
    while (performance.now() - t0 < ms) {
        await sleep(12); const G = iv.G; if (!G) { document.querySelector('#btn-continue')?.click(); await sleep(100); continue; }
        const key = iv.mode + (top() ? ':' + top().id : ''); seen[key] = (seen[key] || 0) + 1;
        if (late && iv.mode === 'battle' && iv.bui.ready() && rnd() < 0.25) for (const u of G.B.units) if (u.side === 'e' && u.alive) u.hp = Math.min(u.hp, 2);          // late runs are for seeing the ends of things
        const l = press(), r = rnd(); n++;
        if (iv.mode === 'battle' && !top() && iv.bui.ready() && r < 0.62) iv.do(iv.battleMove(G, { skill: 0.9, mercy: 0.5, rng: rnd }));
        else if (late && iv.mode === 'home' && !top() && r < 0.3) { if (r < 0.06 && G.ending) ui(r < 0.02 ? 'newscroll' : r < 0.045 ? 'propose:' + pick(['mei', 'oye', 'idris']) : 'endless'); else iv.do({ t: 'setout', region: r < 0.2 ? 7 : 1 + Math.floor(rnd() * 6), road: 'far' }); }
        else if (['home', 'road', 'camp'].includes(iv.mode) && (!top() || top().modal && top().id !== 'talk') && r < 0.35) { try { const m = iv.lifeMove(G, { skill: 0.9, mercy: 0.5, rng: rnd, love: null, marks: null }); if (m) iv.do(m); } catch { /* it had no idea either */ } }
        else if (r > 0.97) document.dispatchEvent(new KeyboardEvent('keydown', { key: pick(['Escape', 'Enter', '1', '2', '3', 'e', 't', 'a', 'ArrowRight', 'ArrowUp']), bubbles: true }));
        else if (l.length) { const go = l.filter((e) => !INFO.test(e.dataset.ui || '')), e = go.length && rnd() < 0.7 ? pick(go) : pick(l); e.click(); if (rnd() < 0.05) e.click(); }
        const s = sig(); if (s !== last) { last = s; moved = performance.now(); } dead = l.length || iv.mode === 'battle' && iv.stage.busy ? 0 : dead + 1;
        if (way()) lost = 0; else if (++lost > 40) return { stuck: 'on the road with no way on that can be touched', key, seen, n, state: JSON.stringify({ ...G.J, path: undefined }).slice(0, 600) };
        if (performance.now() - moved > 14000) return { stuck: 'nothing has changed for 14 s', key, sig: s, buttons: l.map((e) => e.dataset.ui || e.dataset.do || e.className).slice(0, 14), seen, n, state: JSON.stringify({ J: G.J && { ...G.J, path: undefined }, B: G.B && { phase: G.B.phase, kind: G.B.kind, qi: G.B.qi, busy: iv.stage.busy, ended: iv.ended, u: G.B.units.map((u) => [u.uid, u.ref, u.hp, u.acted]) }, party: G.party, res: G.res }).slice(0, 900) };
    }
    return { seen, n, journeys: iv.G?.stats.journeys, battles: iv.G?.stats.battles, scroll: iv.G?.scroll };
}
await Promise.all(Array.from({ length: N }, async (_, k) => {
    const seed = FROM + k, late = START === 'late' || (START === 'both' && k % 2 === 1), [w, h] = SIZES[k % 4], ctx = await b.newContext({ viewport: { width: w, height: h } }), p = await ctx.newPage(), errs = new Set(), seen = {}; p.setDefaultTimeout(20000);
    p.on('pageerror', (e) => errs.add(e.message + ' ' + (e.stack || '').split('\n')[1]?.trim())); p.on('dialog', (d) => d.dismiss()); const url = `${BASE}/game-193/index.html?debug=1&fast=12`;
    await p.goto(url); await p.waitForFunction(() => window.__iv); let out = null, reloads = 0;
    await p.evaluate(({ seed, late }) => { const G = __iv.start(seed * 17, { diff: ['story', 'balanced', 'strict'][seed % 3] }); if (!late) { G.flags.prologue = false; G.flags.tut1 = false; } else { G.hero.level = 38; G.hero.realm = 7; for (const c in G.comp) { G.comp[c].joined = true; G.comp[c].bond = 44; } G.party = ['mei', 'oye']; for (let r = 1; r < 7; r++) G.regions[r] = { done: 1, near: true, echo: 0 }; for (const s in __iv.STATIONS) G.stations[s] = { lvl: 6, perks: [], helper: null }; for (const m in G.res) G.res[m] = 3000; if (seed % 4 > 1) { G.ending = 'middle'; for (const c in G.comp) { G.comp[c].bond = 60; G.comp[c].ch = 5; } } } __iv.closeAll(); __iv.set.seenCine = true; __iv.mode = ''; __iv.go(); __iv.save(); }, { seed, late });
    const end = Date.now() + SECONDS * 1000;
    while (Date.now() < end) {
        out = await p.evaluate(monkey, { seed, ms: 3500 + (seed * 997 + reloads * 613) % 4000, late }).catch((e) => ({ stuck: 'the page went away: ' + e.message.slice(0, 200), seen: {} }));
        for (const x in out.seen) seen[x] = (seen[x] || 0) + out.seen[x]; if (out.stuck) break;
        if (reloads % 2) { const s = SIZES[(k + reloads) % 4]; await p.setViewportSize({ width: s[0], height: s[1] }); }
        reloads++; await p.reload(); await p.waitForFunction(() => window.__iv); const back = await p.evaluate(() => { const c = document.querySelector('#btn-continue'); c?.click(); return !!c; }); if (!back) { out.stuck = 'no Continue after a reload'; break; }
    }
    if (out.stuck) { fails++; await p.screenshot({ path: new URL(`./shots/monkey-${seed}.png`, import.meta.url).pathname }); }
    if (errs.size) fails++;
    console.log(`${out.stuck ? 'STUCK' : errs.size ? 'ERROR' : 'ok   '} seed ${seed} ${late ? 'late ' : 'early'} reloads ${reloads}, journeys ${out.journeys}, battles ${out.battles}, scroll ${out.scroll}\n      ${Object.entries(seen).map(([a, v]) => a + ' ' + v).join(', ')}`); if (out.stuck) console.log('     ', JSON.stringify(out, null, 0).slice(0, 1800)); for (const e of errs) console.log('      error:', e); await ctx.close();
}));
await b.close(); console.log(fails ? `\n${fails} runs went wrong` : '\nno soft locks'); process.exit(fails ? 1 : 0);
