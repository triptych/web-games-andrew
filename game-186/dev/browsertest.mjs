/**
 * browsertest.mjs: the real page in real Chromium.
 *
 * desktop (1280×760): boot screen → title, the back link on top, How to Play, New Story by keyboard, typed commands,
 *   history, MORE, number keys, Settings (Escape with a slider focused), pause, Save and Quit → Continue, SAVE/RESTORE,
 *   a capture and the way back, and the whole story played through the page to THE END.
 * pictures: every scene the story shows is strictly one colour on black, isn't blank, and moves (or not, when calm).
 * phones (touch only, real taps) at 390×844 and 844×390: menus, chapter 1 played with taps alone, controls ≥ 44 px, on
 *   screen and not covered, no sideways scroll, room left to read, dialogs whose buttons never scroll away.
 * nostorage: localStorage throws; the game still boots, plays and says so when asked to save.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8186          # from the REPO ROOT
 *   node game-186/dev/browsertest.mjs    # ONLY=desktop,pictures,phones,nostorage   BASE=http://127.0.0.1:8186
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'shots'), BASE = process.env.BASE ?? 'http://127.0.0.1:8186';
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean), want = (n) => !ONLY.length || ONLY.includes(n);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
let fails = 0, passed = 0;
const ok = (c, name, extra = '') => { if (c) passed++; else { fails++; console.log('  FAIL', name, extra); } };

async function open(viewport, { touch = false, nostorage = false, q = '&fast=1', calm = false } = {}) {
    const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: calm ? 'reduce' : 'no-preference' });
    if (nostorage) await ctx.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
    const page = await ctx.newPage(); page.errs = [];
    page.on('console', (m) => { if (m.type() === 'error') page.errs.push(m.text()); }); page.on('pageerror', (e) => page.errs.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400) page.errs.push(`${r.status()} ${r.url()}`); });
    await page.goto(`${BASE}/game-186/index.html?debug=1${q}`);
    await page.waitForFunction(() => window.__wl);
    return page;
}
const mode = (p) => p.evaluate(() => __wl.mode), text = (p) => p.evaluate(() => document.getElementById('log').textContent);
const covered = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => { const r = e.getBoundingClientRect(); if (!r.width) return false; const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !(h && (e === h || e.contains(h))); }).map((e) => e.textContent.trim() || e.id), sel);
const shot = (p, n) => p.screenshot({ path: path.join(OUT, n + '.png') });

async function desktop() {
    let p = await open({ width: 1280, height: 760 }, { q: '' });
    ok(await mode(p) === 'boot', 'the machine boots first'); await p.waitForTimeout(700); await shot(p, 'boot');
    await p.keyboard.press('x'); ok(await mode(p) === 'title', 'any key skips the boot'); await p.waitForTimeout(900); await shot(p, 'title');
    ok(!(await covered(p, '#back-link')).length, 'the back link is on top'); ok((await p.getAttribute('#back-link', 'href')) === '../index.html', 'and goes home');
    await p.click('[data-act="howto"]'); ok(await p.isVisible('#howto'), 'How to Play opens'); await p.keyboard.press('Escape'); ok(!(await p.isVisible('#howto')), 'Escape closes it');
    await p.focus('#btn-new'); await p.keyboard.press('Space'); ok(await mode(p) === 'play', 'Space presses New Story');
    ok(!(await p.evaluate(() => __wl.ui.idle())), 'the text types itself out'); await p.keyboard.press('Space'); ok(await p.evaluate(() => __wl.ui.idle()), 'Space finishes it');
    ok(await p.evaluate(() => document.activeElement.id) === 'cmd', 'the prompt is ready to type in');
    ok(await p.isVisible('#more'), 'a long page waits behind MORE'); for (let i = 0; i < 9 && await p.isVisible('#more'); i++) await p.keyboard.press('Space'); ok(!(await p.isVisible('#more')), 'Space turns the pages');
    await p.keyboard.type('examine sign'); await p.keyboard.press('Enter'); ok((await text(p)).includes('examine sign'), 'typed commands are echoed');
    await p.keyboard.press('ArrowUp'); ok(await p.inputValue('#cmd') === 'examine sign', 'Up recalls'); await p.keyboard.press('ArrowDown'); ok(await p.inputValue('#cmd') === '', 'Down clears');
    await p.keyboard.type('xyzzy'); await p.keyboard.press('Enter'); ok((await text(p)).includes('means nothing to this machine'), 'nonsense gets an answer');
    // answers by number
    await p.evaluate(() => __wl.until((G) => G.mode?.type === 'talk')); const node = await p.evaluate(() => JSON.stringify(__wl.G.mode)); ok(await p.locator('.opt').count() > 1, 'answers are listed'); await p.waitForTimeout(500); await shot(p, 'talk');
    await p.keyboard.press('1'); ok(await p.evaluate(() => JSON.stringify(__wl.G.mode)) !== node, 'a number key answers at once');
    // pause and settings
    await p.evaluate(() => __wl.until((G) => G.ch === 2 && !G.mode && G.turns > 12)); await p.keyboard.press('Escape'); ok(await p.isVisible('#pause'), 'Escape pauses');
    await p.click('#pause [data-act="settings"]'); await p.focus('[data-set="sfx"]'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('Escape'); ok(!(await p.isVisible('#settings')) && await p.isVisible('#pause'), 'Escape leaves Settings from a slider');
    await p.click('#pause [data-act="settings"]'); await p.selectOption('[data-set="phosphor"]', 'amber'); await p.waitForTimeout(300); ok(await p.evaluate(() => { const c = document.getElementById('view'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2]) return d[i] === 255 && d[i + 1] === 182; }), 'amber turns the picture amber'); await shot(p, 'settings');
    await p.uncheck('[data-set="taps"]'); await p.click('#settings [data-close]'); await p.keyboard.press('Escape'); ok(await p.evaluate(() => document.activeElement.id) === 'cmd', 'closing the menu gives the prompt back'); ok(!(await p.isVisible('#quick')), 'tap buttons can be put away'); await p.waitForTimeout(300); await shot(p, 'typed-only');
    // save, quit, continue, reload
    const at = await p.evaluate(() => [__wl.G.room, __wl.G.score, __wl.G.turns]);
    await p.keyboard.press('Escape'); await p.click('#pause [data-act="quit"]'); ok(await mode(p) === 'title' && await p.isVisible('#btn-continue'), 'Save and Quit → Continue offered');
    await p.reload(); await p.waitForFunction(() => window.__wl); await p.keyboard.press('x'); ok(await p.evaluate(() => document.body.dataset.phosphor) === 'amber', 'settings survive a reload');
    await p.click('#btn-continue'); const now = await p.evaluate(() => [__wl.G.room, __wl.G.score, __wl.G.turns]); ok(now[0] === at[0] && now[1] === at[1], 'Continue is the same moment', JSON.stringify([at, now])); ok((await text(p)).length > 300, 'with its text');
    await p.evaluate(() => { __wl.run('save'); __wl.G.score = 499; __wl.run('look'); __wl.run('restore'); }); await p.waitForTimeout(100); ok(await p.evaluate(() => __wl.G.score) === at[1], 'SAVE and RESTORE');
    await p.evaluate(() => __wl.run('quit')); await p.waitForTimeout(100); ok(await mode(p) === 'title', 'QUIT leaves');
    await p.click('#btn-new'); ok(await p.isVisible('#sure'), 'a new story asks first'); await p.click('#sure [data-act="no"]'); ok(await mode(p) === 'title', 'and can be refused');
    await p.click('[data-act="cloud"]'); ok(await p.locator('.wg-cloud').first().isVisible(), 'Cloud Save opens');
    ok(!p.errs.length, 'no errors', p.errs.join(' | ')); await p.context().close();

    // caught, then the whole story through the page
    p = await open({ width: 1280, height: 760 });
    await p.evaluate(() => { __wl.until((G) => G.timer && !G.mode); for (let i = 0; i < 40 && __wl.G.mode?.type !== 'dead'; i++) __wl.run('wait'); });
    ok(await p.evaluate(() => __wl.G.mode?.type) === 'dead', 'waiting around gets you caught'); await p.waitForTimeout(900); await shot(p, 'caught');
    for (let i = 0; i < 6 && await p.isVisible('#more'); i++) await p.keyboard.press('Enter'); ok(await p.evaluate(() => __wl.G.mode?.type) === 'dead', 'Enter turns the pages before it goes back'); await p.keyboard.press('Enter'); ok(await p.evaluate(() => !__wl.G.mode || __wl.G.mode.type !== 'dead'), 'Enter goes back');
    const end = await p.evaluate(async () => { __wl.start(); let n = 0; const miss = [], names = new Set(); const orig = __wl.audio.play.bind(__wl.audio); __wl.audio.play = (id) => { if (!orig(id)) miss.push(id); }; while (!__wl.G.over && n < 900) { __wl.run(__wl.G.mode?.type === 'talk' ? '1' : __wl.next()[1]); names.add(document.getElementById('b-name').textContent); n++; if (n % 40 === 0) await new Promise(requestAnimationFrame); } return { n, over: __wl.G.over, score: __wl.G.score, miss, odd: [...names].filter((x) => !x || /=>|undefined|\[object/.test(x)), toasts: document.querySelectorAll('.toast').length, seen: __wl.seen }; });
    ok(end.over && end.score >= 500, 'the whole story plays through the page', JSON.stringify(end)); ok(!end.odd.length, 'every place has a name', end.odd.join()); ok(end.toasts <= 3, 'messages don’t pile up'); ok(!end.miss.length, 'every sound exists', end.miss.join());
    await p.waitForTimeout(400); await shot(p, 'ending'); await p.click('.opt'); ok(await p.isVisible('#over'), 'THE END shows the score'); await shot(p, 'over');
    await p.click('#over [data-act="title"]'); ok(await mode(p) === 'title' && !(await p.isVisible('#btn-continue')), 'back to a fresh title');
    ok(!p.errs.length, 'no errors', p.errs.join(' | ')); await p.context().close();
}

async function pictures() {
    const p = await open({ width: 1280, height: 760 });
    const r = await p.evaluate(async () => {
        const { S } = await import('./js/view/scenes.js'); const { playthrough } = await import('./js/sim/bot.js'); const { serialize, deserialize } = await import('./js/sim/game.js'); const { W, val } = await import('./js/sim/core.js');
        const { hasFace } = await import('./js/view/faces.js');
        const shown = new Map(), who = new Set(); const bad = [];
        playthrough({ onStep(G) { const id = val(W.rooms[G.room].pic, G); if (G.who) who.add(G.who); if (!S[id]) bad.push('no scene ' + id); else shown.set(id + G.ch, [id, deserialize(serialize(G))]); } });
        for (const w of who) if (!hasFace(w)) bad.push('no face ' + w);
        for (const id of ['title', 'dead']) shown.set(id, [id, shown.values().next().value[1]]);
        const v = __wl.view; v.reveal = v.h;
        for (const [id, G] of shown.values()) {
            v.t = 1; v.paint(G, id); const a = v.out.data.slice(); const colours = new Set(); for (let i = 0; i < a.length; i += 4) colours.add(a[i] * 65536 + a[i + 1] * 256 + a[i + 2]);
            const lit = v.lit(); if (colours.size !== 2) bad.push(`${id}: ${colours.size} colours`); if (lit < 0.03 || lit > 0.97) bad.push(`${id}: ${lit} lit`);
        }
        const never = Object.keys(S).filter((k) => ![...shown.values()].some((x) => x[0] === k));
        return { bad, n: shown.size, never };
    });
    ok(!r.bad.length, 'every picture is one colour on black and shows something', r.bad.join('; ')); ok(r.n > 45, 'many pictures', String(r.n)); console.log(`  ${r.n} pictures; not on the straight road: ${r.never.join(', ') || 'none'}`);
    const dots = await p.evaluate(() => { const c = document.getElementById('view'), r = c.getBoundingClientRect(); return [r.width / c.width, r.height / c.height]; }); ok(dots.every((d) => Math.abs(d - Math.round(d)) < 0.01), 'dots are whole pixels', String(dots));
    // flicker: how much of a still screen swings, frame to frame
    const swing = await p.evaluate(async () => { let worst = 0; const v = __wl.view; for (const id of ['title', 'dead', 'net', 'corridor', 'lab']) { const G = { f: {}, ch: 11, at: {} }; let prev; for (let k = 0; k < 16; k++) { v.t = 1 + k / 8; try { v.paint(G, id); } catch { break; } const l = v.lit(); if (prev != null) worst = Math.max(worst, Math.abs(l - prev)); prev = l; } } return worst; });
    ok(swing < 0.12, 'nothing flashes', String(swing)); ok(!p.errs.length, 'no errors', p.errs.join(' | ')); await p.context().close();
    const q = await open({ width: 1280, height: 760 }, { calm: true, q: '' }); ok(await mode(q) === 'title', 'reduced motion skips the boot'); await q.evaluate(() => __wl.start()); const f = () => q.evaluate(() => document.getElementById('view').toDataURL().length + '' + __wl.view.t); const a = await f(); await q.waitForTimeout(500); ok(a === await f(), 'and the picture holds still'); await q.context().close();
}

async function phones() {
    for (const [name, vp] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }], ['small', { width: 360, height: 640 }]]) {
        const p = await open(vp, { touch: true }); await p.waitForTimeout(300); await shot(p, `${name}-title`);
        ok(!(await covered(p, '#menu button')).length || name !== 'portrait', `${name}: menu buttons free`, String(await covered(p, '#menu button')));
        await p.tap('[data-act="howto"]');
        for (const sheet of ['howto', 'settings']) {
            if (sheet === 'settings') await p.tap('#menu [data-act="settings"]');
            await shot(p, `${name}-${sheet}`);
            await p.evaluate((s) => { const m = document.querySelector(`#${s} .mid`), d = document.createElement('div'); d.className = 'filler'; d.style.height = '2000px'; m.append(d); }, sheet);
            for (const top of [0, 1e6]) { const inside = await p.evaluate(([s, t]) => { document.querySelector(`#${s} .mid`).scrollTop = t; const r = document.querySelector(`#${s} [data-close]`).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height >= 44; }, [sheet, top]); ok(inside, `${name}: ${sheet} keeps its button on screen`); }
            await p.evaluate(() => document.querySelectorAll('.filler').forEach((e) => e.remove()));
            await p.tap(`#${sheet} [data-close]`); ok(!(await p.isVisible('#' + sheet)), `${name}: ${sheet} closes`);
        }
        await p.tap('#btn-new'); ok(await mode(p) === 'play', `${name}: New Story`); ok(await p.evaluate(() => document.activeElement.id) !== 'cmd', `${name}: no keyboard pops up`);
        // chapter 1 by touch alone, from the same steps the hints give
        const tapChip = async (label) => { const b = p.locator('#quick .chip, #opts .chip').filter({ hasText: new RegExp(`^(\\d|►)?${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).first(); if (!await b.count()) return false; await b.scrollIntoViewIfNeeded(); await b.tap(); return true; };
        let n = 0, lost = null;
        while (n++ < 90 && !lost && await p.evaluate(() => __wl.G.ch) === 1) {
            const s = await p.evaluate(() => { const G = __wl.G, s = __wl.suggest(); return { talk: !!s.opts, cmd: s.opts ? null : __wl.next()[1].toLowerCase(), things: s.things?.map((t) => t.name.toLowerCase()), exits: s.exits?.map((e) => e[0].toLowerCase()), flat: [...(s.acts ?? []), ...(s.more ?? [])] }; });
            if (s.talk) { await p.locator('.opt').first().tap(); continue; }
            if (s.flat.includes(s.cmd)) { await tapChip(s.cmd); continue; }
            const ids = await p.evaluate(async (c) => { const { parse } = await import('./js/sim/lex.js'); const { resolve } = await import('./js/sim/game.js'); const { W, exitsOf } = await import('./js/sim/core.js'); const x = parse(c), G = __wl.G, nm = (a) => { const id = a && resolve(G, a, x.verb); return id && W.things[id].names[0]; }; return { verb: x.verb, dir: x.dir && exitsOf(G)[x.dir]?.[1], raw: x.a, a: nm(x.a), b: nm(x.b) }; }, s.cmd);
            if (ids.dir) { if (!await tapChip(ids.dir)) lost = s.cmd; continue; }
            if (ids.verb === 'go' && !ids.a) { const e = s.exits.find((e) => e.includes(ids.raw) || ids.raw?.includes(e)) ?? s.exits[0]; if (!await tapChip(e)) lost = s.cmd; continue; }
            if (!ids.a) { lost = s.cmd; break; }
            const v = { x: 'examine', take: 'take', talk: 'talk to', read: 'examine' }[ids.verb] ?? 'use';
            if (!await tapChip(ids.a)) { lost = s.cmd; break; }
            if (ids.b) { if (!await tapChip('use on…') || !await tapChip(ids.b)) lost = s.cmd; } else if (!await tapChip(v) && !await tapChip('use')) lost = s.cmd;
        }
        ok(await p.evaluate(() => __wl.G.ch) === 2, `${name}: chapter 1 by touch alone`, `lost at ${lost} after ${n}`);
        await p.evaluate(() => __wl.until((G) => G.ch === 11 && G.timer && !G.mode)); await p.waitForTimeout(700); await shot(p, `${name}-play`);
        const s = await p.evaluate(() => { const all = [...document.querySelectorAll('button, input, a')].filter((e) => e.getClientRects().length && !e.closest('[hidden]')); const small = all.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map((e) => e.textContent || e.id); const out = ['#btn-menu', '#go', '#cmd', '#back-link'].filter((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || r.bottom > innerHeight + 0.5; }); return { small, out, wide: document.documentElement.scrollWidth > innerWidth, log: document.getElementById('log').clientHeight, name: document.getElementById('b-name').getBoundingClientRect().left >= document.getElementById('back-link').getBoundingClientRect().right }; });
        ok(!s.small.length, `${name}: controls are finger-sized`, s.small.join()); ok(!s.out.length, `${name}: controls on screen`, s.out.join()); ok(!s.wide, `${name}: no sideways scroll`); ok(s.log >= (name === 'small' ? 150 : 200), `${name}: room to read`, String(s.log)); ok(s.name, `${name}: the link covers nothing`);
        ok(!(await covered(p, '#btn-menu, #go, #back-link')).length, `${name}: nothing over the controls`);
        await p.evaluate(() => __wl.until((G) => G.ch === 7 && G.mode?.type === 'intent')).catch(() => {}); await p.evaluate(() => __wl.until((G) => G.ch === 8 && G.mode?.type === 'talk')); await p.waitForTimeout(600); await shot(p, `${name}-talk`); ok(await p.evaluate(() => document.getElementById('log').clientHeight) > 80, `${name}: the question stays readable above its answers`);
        await p.tap('#btn-menu'); await p.waitForTimeout(120); ok(await p.isVisible('#pause'), `${name}: the menu stays open`); await shot(p, `${name}-pause`);
        ok(!p.errs.length, `${name}: no errors`, p.errs.join(' | ')); await p.context().close();
    }
}

async function nostorage() {
    const p = await open({ width: 1280, height: 760 }, { nostorage: true }); await p.click('#btn-new'); await p.keyboard.type('look'); await p.keyboard.press('Enter'); await p.evaluate(() => __wl.run('save'));
    ok((await text(p)).includes('write-protected'), 'says it cannot save'); ok(await mode(p) === 'play', 'and plays on'); ok(!p.errs.length, 'no errors', p.errs.join(' | ')); await p.context().close();
}

const jobs = { desktop, pictures, phones, nostorage };
await Promise.all(Object.entries(jobs).filter(([n]) => want(n)).map(async ([n, f]) => { try { await f(); console.log('done', n); } catch (e) { fails++; console.log('  FAIL', n, 'threw', e.stack); } }));
await browser.close();
console.log(fails ? `${fails} FAILED, ${passed} passed` : `all ${passed} checks pass`);
process.exit(fails ? 1 : 0);
