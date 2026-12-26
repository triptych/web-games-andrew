/**
 * browsertest.mjs: the real game in real Chromium. Needs a static server at the repo root on port 8193.
 *   node game-193/dev/browsertest.mjs            ONLY=desktop,story,phone1,phone2,nostorage   (they run side by side)
 * desktop: title, back link, New Game, the opening film skipped with a real key, the prologue fought with real keys, home, build,
 *   set out, a battle by mouse, the menu, leave, Continue. story: campfire, a chapter, realm, ending, wedding, endless.
 * phones: touch only, both ways up: taps through the same start, a stroke by tap, sizes and overflow. nostorage: plays with storage throwing.
 */
import { chromium } from 'playwright';
import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, 'shots'), BASE = process.env.BASE ?? 'http://127.0.0.1:8193', ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
fs.mkdirSync(OUT, { recursive: true }); let fails = 0, n = 0;
const b = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
async function open(tag, w, h, { touch = false, nostorage = false } = {}) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch }), p = await ctx.newPage(), T = { tag, p, ctx, errors: [] };
    if (nostorage) await ctx.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }));
    p.on('console', (m) => { if (m.type() === 'error') T.errors.push('console: ' + m.text()); }); p.on('pageerror', (e) => T.errors.push('pageerror: ' + e.message)); p.on('requestfailed', (r) => { if (!/favicon|\.webm|\.mp4|\.mp3|supabase/.test(r.url())) T.errors.push('failed: ' + r.url()); });
    await p.goto(`${BASE}/game-193/index.html?debug=1&fast=5`); await p.waitForFunction(() => window.__iv, null, { timeout: 30000 });
    T.ok = (c, m) => { n++; if (!c) fails++; console.log(`  ${c ? 'ok  ' : 'FAIL'} [${tag}] ${m}`); return c; };
    T.Q = (f, a) => p.evaluate(f, a);
    T.until = (f, m, a = null, t = 9000) => p.waitForFunction(f, a, { timeout: t, polling: 80 }).then(() => T.ok(true, m), () => T.ok(false, m));
    T.tap = async (sel) => { const e = p.locator(sel).first(); await e.waitFor({ state: 'visible', timeout: 7000 }); await e.evaluate((x) => { for (let q = x; q; q = q.parentElement) q.getAnimations?.().forEach((a) => { if (a.effect?.getComputedTiming().iterations === 1) a.finish(); }); x.scrollIntoView({ block: 'center', inline: 'center' }); }); const r = await e.boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; const top = await p.evaluate(([x, y, s]) => { const t = document.elementFromPoint(x, y), w = document.querySelector(s); return !!t && (w === t || w.contains(t)); }, [x, y, sel]); if (!top) T.ok(false, `${sel} is not covered by something else`); if (touch) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
    T.shot = (s) => p.screenshot({ path: path.join(OUT, `bt-${tag}-${s}.png`) });
    T.done = async () => { T.ok(!T.errors.length, 'no console errors, page errors or failed requests'); T.errors.slice(0, 6).forEach((e) => console.log('      ', e)); await ctx.close(); };
    return T;
}
const ready = () => __iv.mode === 'battle' && __iv.bui.ready() && !document.querySelector('#sheets .veil');
/** Fight with the interface itself until the battle is over. press(card, target) does the pressing. */
async function fight(T, press) { for (let i = 0; i < 80; i++) { const st = await T.p.waitForFunction(() => (!__iv.G?.B ? 'over' : __iv.mode === 'battle' && __iv.bui.ready() ? 'turn' : false), null, { timeout: 25000, polling: 60 }).then((h) => h.jsonValue()); if (st === 'over') return true; await press(i); } return false; }
const fits = (T) => T.Q(() => ({ x: document.documentElement.scrollWidth <= innerWidth + 1 && document.body.scrollWidth <= innerWidth + 1, hand: (() => { const h = document.querySelector('#hand'); if (!h || h.closest('[hidden]')) return true; const r = h.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1; })() }));
const small = (T, sel) => T.Q((s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent !== null || e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 18) || e.getAttribute('aria-label'), Math.round(r.width), Math.round(r.height)]; }).filter((r) => r[1] < 43.5 || r[2] < 43.5), sel);

const tests = {
    async desktop() {
        const T = await open('desktop', 1280, 760), { p, Q } = T;
        T.ok(await Q(() => { const a = document.getElementById('back-link'), r = a.getBoundingClientRect(), t = document.elementFromPoint(r.left + 9, r.top + 9); return a.getAttribute('href') === '../index.html' && a === t; }), 'the Games link is on top');
        T.ok(await Q(() => !document.querySelector('#btn-continue')), 'no Continue without a save'); await T.shot('title');
        await p.keyboard.press('Enter'); await T.until(() => document.querySelector('[data-id="new"]'), 'Enter on the focused New Game opens the new scroll');
        await p.fill('#heroname', 'Tam'); await p.keyboard.press('Escape'); await T.until(() => !document.querySelector('.veil'), 'Escape closes it even from the name field'); await T.tap('#btn-new'); await p.fill('#heroname', 'Tam'); await T.tap('[data-k="d-story"]'); T.ok(await Q(() => document.querySelector('#heroname').value === 'Tam'), 'choosing how it is told keeps the name'); await T.tap('[data-k="begin"]');
        await T.until(() => __iv.cine.on && document.querySelector('#cine .cap').textContent.length > 20, 'the opening film plays with its words'); await T.until(() => { const c = document.querySelector('#cine canvas'); if (!c?.width) return false; const d = c.getContext('2d').getImageData(c.width / 2 - 60, c.height / 2 - 60, 120, 120).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]); } return hi - lo > 25; }, 'and there is a picture in it'); await T.shot('cine');
        await T.until(() => __iv.cine.i >= 1, 'it moves on to the next shot by itself'); await p.keyboard.press('Escape'); await T.until(() => !__iv.cine.on && document.querySelector('[data-id="talk"]'), 'Escape skips it, and Grandmother Shou is waiting');
        for (let i = 0; i < 5; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(90); }
        await T.until(ready, 'Enter pages her talk into the first battle'); T.ok(await Q(() => __iv.G.name === 'Tam' && __iv.G.diff === 'story' && __iv.G.B.kind === 'prologue'), 'with the name and telling you chose'); await T.shot('prologue');
        await T.until(() => !document.querySelector('#wings').hidden && document.querySelectorAll('.card.teach').length === 1 && document.querySelectorAll('.card:not(:disabled)').length === 1, 'Shou speaks from the wings and points at one card');
        const hp = await Q(() => __iv.G.B.units.at(-1).hp); await p.keyboard.press('2'); T.ok(await Q(() => !__iv.bui.sel), 'the others wait'); await p.keyboard.press('1'); T.ok(await Q(() => __iv.bui.sel === 'basic' && !!document.querySelector('.pv')), 'key 1 chooses it and shows what it would do'); await p.keyboard.press('Enter'); await T.until((h) => __iv.G.B.units.at(-1).hp < h, 'Enter does it', hp);
        T.ok(await fight(T, async (i) => { if (i === 1) await T.shot('lesson'); const k = await Q(() => [...document.querySelectorAll('#hand .card')].findIndex((c) => c.classList.contains('teach')) + 1); if (k) { await p.keyboard.press(String(k)); await p.keyboard.press('Enter'); } await p.waitForTimeout(30); }), 'the whole lesson can be played with the keyboard'); T.ok(await Q(() => __iv.seen.character === 1 && __iv.seen.collapse === 1 && __iv.seen.spill === 1 && __iv.seen.release === 1), 'it bowed, it Collapsed, a Great Character was written, and the kappa was let go');
        await T.until(() => __iv.mode === 'home' && document.querySelector('[data-id="talk"]'), 'home, and more talk'); for (let i = 0; i < 3; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(90); } await T.until(() => !document.querySelector('.veil'), 'which ends'); await T.shot('home');
        await T.tap('[data-ui="station:shrine"]'); await T.tap('[data-k="build"]'); await T.until(() => __iv.G.stations.shrine?.lvl === 1, 'the Shrine is built by mouse'); await p.keyboard.press('Escape');
        await Q(() => { __iv.G.res.karma = 500; __iv.go(); }); await T.tap('[data-k="self"]'); await T.tap('[data-k="rise"]'); await T.until(() => __iv.G.hero.level === 2, 'a level is cultivated'); for (const t of ['arts', 'strokes', 'path']) { await T.tap(`[data-k="tab-${t}"]`); T.ok(await Q(() => document.querySelector('.sheet .body').textContent.length > 120), `the ${t} tab has something to say`); } await p.keyboard.press('Escape');
        for (const s of ['friends', 'beasts', 'pack']) { await T.tap(`[data-k="${s}"]`); await T.until(() => document.querySelector('.sheet .body')?.textContent.length > 40, s + ' opens'); await p.keyboard.press('Escape'); }
        await T.tap('[data-k="map"]'); await T.tap('[data-k="go"]'); await T.until(() => __iv.mode === 'road' && document.querySelector('[data-id="pick"]'), 'set out, with a mark to choose'); await T.tap('.pick .btn'); await T.until(() => !document.querySelector('.veil'), 'and the road ahead'); await T.shot('road'); await T.tap('.stop.open'); await T.until(ready, 'the first stop is a battle');
        await T.tap('.card[data-ui="card:crescent"]'); await T.tap('.unit.foe.hit'); await T.until(() => __iv.G.B?.units[0].acted || !__iv.G.B, 'a card and then a foe, by mouse, makes the stroke');
        await p.keyboard.press('Escape'); await T.until(() => document.querySelector('[data-id="menu"]'), 'Escape is the menu'); const r = await Q(() => __iv.G.B?.round); await p.waitForTimeout(300); T.ok(await Q((r) => __iv.G.B?.round === r, r), 'and nothing moves behind it');
        await T.tap('#sheets [data-ui="settings"]'); await p.focus('[data-set="music"]'); await p.keyboard.press('Escape'); await T.until(() => !document.querySelector('[data-id="settings"]'), 'Escape leaves Settings with a slider focused');
        await T.tap('[data-ui="quit"]'); await T.until(() => __iv.mode === 'title' && document.querySelector('#btn-continue'), 'leaving offers Continue'); await T.tap('#btn-continue'); await T.until(() => __iv.mode === 'battle' && __iv.G.name === 'Tam', 'which goes back into the same battle');
        await p.keyboard.press('a'); T.ok(await Q(() => !__iv.bui.auto), 'nobody plays by themselves on a new road'); await Q(() => { __iv.G.regions[1] = { near: true, done: 0, echo: 0 }; __iv.bui.refresh(); });
        T.ok(await fight(T, async () => { await p.keyboard.press('a'); await p.waitForFunction(() => !__iv.G.B, null, { timeout: 25000 }).catch(() => {}); }), 'Let them play finishes it'); await T.until(() => document.querySelector('[data-id="pick"]'), 'three brushmarks'); await p.waitForTimeout(200); await T.shot('pick'); await T.tap('.pick .btn'); await T.until(() => __iv.G.J.marks.length === 2 && !document.querySelector('.veil'), 'one is taken');
        T.ok((await fits(T)).x, 'nothing scrolls sideways'); await T.done();
    },
    async story() {
        const T = await open('story', 1180, 720), { p, Q } = T;
        await Q(() => { const G = __iv.start(5); G.comp.oye.joined = true; G.comp.oye.bond = 1; G.regions[1] = { done: 1, near: true, echo: 0 }; __iv.do({ t: 'setout', region: 1 }); G.J.pick = null; G.J.path = [[{ k: 'boss', seed: 1, to: [] }]]; __iv.do({ t: 'go', i: 0 }); G.B.units.at(-1).hp = 5; G.hero.el = 'metal'; });
        await T.until(ready, 'the Nian takes the stage'); await p.keyboard.press('1'); await p.keyboard.press('Enter'); await T.until(() => document.querySelector('[data-id="fate"]'), 'it kneels, and you may choose'); await T.shot('fate'); await T.tap('[data-k="f2"]'); await T.until(() => document.querySelector('[data-id="talk"]'), 'letting it go has words'); await p.keyboard.press('Enter');
        await T.until(() => __iv.mode === 'camp', 'then the campfire'); await T.until(() => !document.querySelector('.veil'), 'with nothing in the way'); await T.tap('[data-k="sit-mei"]'); await T.until(() => /satchel/.test(document.querySelector('#camp').textContent), 'Mei begins her story'); for (let i = 0; i < 2; i++) await T.tap('[data-ui="camppage"]'); await T.shot('camp'); await T.tap('[data-k="a0"]'); await T.until(() => __iv.G.comp.mei.ch === 1 && /Ginger soup/.test(document.querySelector('#camp').textContent), 'and answers you'); await T.tap('[data-k="more"]'); await T.tap('[data-k="sit-oye"]'); await T.until(() => __iv.G.camp.sat.length === 2 && !document.querySelector('[data-k="more"]'), 'there is time for a second friend, and no more'); await T.tap('[data-k="go"]'); await T.until(() => __iv.mode === 'home', 'home in the morning');
        await Q(() => { const G = __iv.G; __iv.closeAll(); G.flags.after1 = false; G.hero.level = 5; G.res.karma = 1e5; __iv.go(); __iv.do({ t: 'trial' }); G.B.units.at(-1).hp = 1; }); await T.until(ready, 'a tribulation'); await p.keyboard.press('1'); await p.keyboard.press('Enter'); await T.until(() => document.querySelector('[data-id="insight"]'), 'opens a realm and an insight'); await T.shot('insight'); await T.tap('[data-k="i1a"]'); await T.until(() => __iv.G.hero.insights[0] === 'i1a', 'which is kept');
        await Q(() => { const G = __iv.G; __iv.closeAll(); for (let r = 1; r < 7; r++) G.regions[r] = { done: 1, near: true, echo: 0 }; for (const c in G.comp) { G.comp[c].joined = true; } G.comp.oye.bond = 44; G.comp.oye.ch = 5; G.comp.oye.heard = [0, 0, 0, 0, 0]; G.hero.level = 40; G.hero.compassionAll = 60; G.hero.resolveAll = 40; G.spirits = { kappa: 1, kasa: 1, nian: 1 }; __iv.do({ t: 'setout', region: 7 }); G.J.pick = null; G.J.path = [[{ k: 'boss', seed: 1, to: [] }]]; __iv.do({ t: 'go', i: 0 }); G.B.units.at(-1).hp = 1; });
        await T.until(ready, 'the Hooded Blank'); await p.keyboard.press('1'); await p.keyboard.press('Enter'); await T.until(() => __iv.G.B?.units.some((u) => u.ref === 'void2') && document.querySelector('[data-id="talk"]'), 'takes off its hood'); for (let i = 0; i < 3; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(90); } await Q(() => { __iv.G.B.units.at(-1).hp = 1; }); await T.until(ready, 'the last battle'); await T.shot('void'); await p.keyboard.press('1'); await p.keyboard.press('Enter'); await T.until(() => document.querySelector('[data-k="e-healer"]:not(:disabled)'), 'one stroke left'); await T.tap('[data-k="e-healer"]'); await T.until(() => __iv.mode === 'show', 'the ending'); await p.waitForTimeout(250); await T.shot('ending'); for (let i = 0; i < 3; i++) { await T.tap('[data-ui="shownext"]'); await p.waitForTimeout(80); } await T.until(() => __iv.mode === 'camp', 'and one more campfire'); await Q(() => { __iv.do({ t: 'sit', id: 'mei' }); if (__iv.G.camp.scene.ch !== undefined) __iv.do({ t: 'answer', i: 0 }); __iv.do({ t: 'breakcamp' }); });
        await T.until(() => __iv.mode === 'home', 'home'); await Q(() => { __iv.closeAll(); for (let i = 1; i < 7; i++) __iv.G.flags['after' + i] = __iv.G.flags['near' + i] = false; __iv.go(); }); await T.tap('[data-k="friends"]'); await T.tap('[data-k="we-oye"]'); await T.tap('[data-ui="talknext"]'); await T.tap('[data-ui="talknext"]'); await T.tap('[data-ui="wedyes:oye"]'); await T.until(() => __iv.mode === 'show' && __iv.G.wed === 'oye', 'Oye says yes'); await T.tap('[data-ui="shownext"]'); await p.waitForTimeout(300); await T.shot('wedding'); T.ok(await Q(() => /slowly\. With you/.test(document.querySelector('#show').textContent)), 'with his vow'); for (let i = 0; i < 3; i++) await T.tap('[data-ui="shownext"]'); await T.until(() => __iv.mode === 'home', 'home, together');
        await T.tap('[data-k="map"]'); await T.tap('[data-k="endless"]'); await T.until(() => __iv.G.B && __iv.G.J.region === 0, 'the Endless Scroll begins'); await T.done();
    },
    /** Everything Shou says, and three foes that all want something, at the widths phones come in. */
    async strips() {
        for (const [w, h] of [[360, 640], [360, 740], [360, 800], [375, 667], [390, 844], [412, 915], [844, 390], [1280, 760]]) {
            const T = await open(`${w}x${h}`, w, h, { touch: true }), { p, Q } = T;
            await Q(() => { __iv.start(3); __iv.G.flags = {}; __iv.do({ t: 'prologue' }); }); await T.until(ready, 'the lesson');
            const cut = await Q(async () => {
                const S = await import('/game-193/js/sim/data/story.js'), b = __iv.bui, out = [];
                const see = (n) => { const e = document.querySelector('#wings p'), r = e.getBoundingClientRect(), q = document.querySelector('#wings').getBoundingClientRect(); if (e.scrollHeight > e.clientHeight + 1 || r.bottom > q.bottom + 1 || r.top < q.top - 1) out.push(`${n} ${e.scrollHeight}>${e.clientHeight}`); };
                for (const [i, l] of S.LESSON.entries()) { __iv.G.B.lesson = i; b.tip = l.text; b.wings(); see('step ' + (i + 1)); }
                __iv.G.B.lesson = null; for (const k in S.TIPS) { b.tip = S.TIPS[k]; b.wings(); see(k); }
                b.tip = null; return out;
            });
            T.ok(!cut.length, 'nothing Shou says is cut off ' + JSON.stringify(cut));
            for (const list of [['jiangshi', 'banshee', 'gargoyle'], ['kasa', 'domovoi', 'wisp'], ['camazotz', 'dullahan', 'strix']]) {
                await Q(async (list) => {
                    const G = __iv.start(3), B = await import('/game-193/js/sim/battle.js'); G.hero.level = 30; for (const c in G.comp) G.comp[c].joined = true; G.party = ['mei', 'killa'];
                    G.flags.tips = Object.fromEntries(['two', 'overcome', 'gather', 'listen', 'tea', 'kill', 'qi', 'flow3'].map((k) => [k, 1]));
                    B.startBattle(G, { kind: 'fight', list, lvl: 30, bg: '6' }); for (const u of G.B.units) if (u.side === 'e') u.hp = Math.round(u.maxhp * 0.2); __iv.flush();
                }, list); await T.until(ready, list.join(', '));
                const got = await Q(() => {
                    __iv.bui.refresh(); const R = (e) => e.getBoundingClientRect(), st = R(document.querySelector('#stage')), tags = [...document.querySelectorAll('#units .foe .intent')].map(R), out = [];
                    tags.forEach((a, i) => { if (a.left < st.left - 1 || a.right > st.right + 1 || a.top < st.top - 1 || a.bottom > st.bottom) out.push('off ' + i); tags.slice(i + 1).forEach((b, j) => { if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${i} over ${i + 1 + j}`); }); });
                    for (const e of document.querySelectorAll('#units .foe .plate')) if (R(e).bottom > st.bottom + 1) out.push('plate cut');
                    return { out, n: tags.length };
                });
                T.ok(got.n === 3 && !got.out.length, 'three foes, every tag and plate clear ' + JSON.stringify(got)); if (list[0] === 'jiangshi' && w < 1000) { await T.shot('three'); const last = await Q(() => { const u = __iv.G.B.units.at(-1), r = document.querySelector(`#units [data-uid="${u.uid}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.6 }; }); await p.touchscreen.tap(last.x, last.y); await T.until(() => document.querySelector('#wings p').textContent.includes(__iv.G.B.units.at(-1).name), 'a finger on a creature tells you what it wants'); await p.touchscreen.tap(last.x, last.y); await T.until(() => document.querySelector('.veil'), 'and a second touch opens its page'); await p.keyboard.press('Escape'); await T.until(() => !document.querySelector('.veil'), 'which closes'); }
            }
            // everybody Burning and Weak and shielded, in ordinary line-ups and beside the figures that stand lowest
            for (const [i, list] of [['jiangshi', 'banshee', 'gargoyle'], ['kappa'], ['void2'], ['orochi'], ['leshy', 'cusith', 'cusith'], ['fenrir']].entries()) {
                await Q(async (list) => {
                    const G = __iv.start(3), B = await import('/game-193/js/sim/battle.js'); G.hero.level = 30; for (const c in G.comp) G.comp[c].joined = true; G.party = ['mei', 'killa'];
                    G.flags.tips = Object.fromEntries(['two', 'overcome', 'gather', 'listen', 'tea', 'kill', 'qi', 'flow3'].map((k) => [k, 1])); G.flags.void2 = true;
                    B.startBattle(G, { kind: 'fight', list, lvl: 30, bg: '6' }); for (const u of G.B.units) { u.st.burn = { n: 3, v: 20 }; u.st.weak = { n: 2, v: 0 }; u.shield = 124; } __iv.flush();
                }, list); await T.until(ready, 'afflicted: ' + list.join(', '));
                const got = await Q(() => {
                    __iv.stage.sync(); __iv.bui.refresh(); const R = (e) => e.getBoundingClientRect(), st = R(document.querySelector('#stage')), out = [], over = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, us = [...document.querySelectorAll('#units .unit')].filter((u) => !u.hidden);
                    for (const u of us) {
                        const id = u.dataset.uid, pl = R(u.querySelector('.plate')), ms = [...u.querySelectorAll('.sts span')], b = u.querySelector('.plate b'); if (ms.length !== 3) out.push(`${id} shows ${ms.length}`);
                        for (const e of [u.querySelector('.plate'), ...ms]) { const q = R(e); if (q.width < 8 || q.left < st.left - 1 || q.right > st.right + 1 || q.top < st.top || q.bottom > st.bottom + 1) out.push(`${id} cut: ${e.className}`); }
                        for (const o of us) if (o !== u) { const op = R(o.querySelector('.plate')); if (over(pl, op)) out.push(`${id} plate over ${o.dataset.uid}`); for (const e of ms) if (over(R(e), op)) out.push(`${id} ${e.className} under ${o.dataset.uid}`); }
                        if (/^(The|A)$/.test(b.textContent.trim())) out.push(id + ' has half a name'); if (b.textContent.includes('Void') && b.scrollWidth > b.clientWidth + 1) out.push('the Void is cut short');
                    }
                    const tags = [...document.querySelectorAll('#units .foe .intent')]; for (const t of tags) { for (const m of document.querySelectorAll('#units .sts span')) if (over(R(t), R(m))) out.push('a tag over a seal'); for (const o of tags) if (o !== t && over(R(t), R(o))) out.push('tag over tag'); if (R(t).top < st.top) out.push('tag off the top'); }
                    return [...new Set(out)];
                });
                T.ok(!got.length, 'every seal, Shield and plate is whole ' + JSON.stringify(got)); await T.shot('ail' + i);
            }
            await Q(() => __iv.bui.info('p0')); await T.until(() => /Burn/.test(document.querySelector('.sheet').textContent) && /Shield/.test(document.querySelector('.sheet').textContent), 'and a friend\'s page lists them'); await p.keyboard.press('Escape');
            await T.done();
        }
    },
    /** Freed creatures walk about at home: always in front of the buildings, and they stop where nothing is. */
    async village() {
        await Promise.all([[1920, 989], [1280, 760], [844, 390], [390, 844]].map(async ([w, h]) => {
            const T = await open(`village ${w}x${h}`, w, h), { p, Q } = T;
            await Q(() => { const G = __iv.start(3), F = ['jackalope', 'domovoi', 'cusith', 'kelpie', 'griffin', 'strix', 'yeti']; for (const f of F) G.spirits[f] = 1; for (const s of ['shrine', 'garden', 'forge', 'mill', 'scribe', 'wood', 'dojo', 'grove']) G.stations[s] = { lvl: 7, perks: [], helper: null }; G.flags.met = true; __iv.closeAll(); __iv.go(); __iv.closeAll(); });
            await p.waitForFunction(() => [...document.querySelectorAll('#home .paint img')].every((i) => i.complete && i.naturalWidth), null, { timeout: 15000 }); await p.waitForTimeout(300);
            for (let turn = 0; turn < 4; turn++) {
                const got = await Q(() => { const zs = [...document.querySelectorAll('#home .plot')].map((e) => +getComputedStyle(e.querySelector('img')).zIndex), out = [...document.querySelectorAll('#home .wander')].map((e) => { const t = __iv.home.walk[e.dataset.w]; return { f: e.dataset.w, front: +getComputedStyle(e).zIndex > Math.max(...zs), part: __iv.home.crowd(e, t[0], t[1]) / (e.offsetWidth * e.offsetHeight) }; }); return { n: out.length, behind: out.filter((o) => !o.front).map((o) => o.f), on: out.filter((o) => o.part > 0.02).map((o) => `${o.f} ${o.part.toFixed(2)}`) }; });
                T.ok(got.n === 7 && !got.behind.length, 'seven creatures, none behind a building ' + got.behind); const lost = got.on.filter((x) => +x.split(' ')[1] > (w > 1000 ? 0.02 : 0.35)); T.ok(!lost.length, (w > 1000 ? 'all on open ground ' : 'nobody far over a building ') + lost.join(', ')); await Q(() => { for (let i = 0; i < 6; i++) __iv.home.stroll(); });
            }
            const hid = await Q(() => [...document.querySelectorAll('#home .plot .nm')].filter((n) => { const q = n.getBoundingClientRect(); return [0.12, 0.5, 0.88].some((k) => { const x = q.left + q.width * k, y = q.top + q.height / 2; return x > 0 && x < innerWidth && document.elementFromPoint(x, y) !== n; }); }).map((n) => n.textContent));
            T.ok(!hid.length, 'every sign can be read ' + hid.join(', ')); await p.waitForTimeout(5200); await T.shot('home'); await T.done();
        }));
    },
    /** A voice starts with its own line and stops when the line goes; a Great Character's name stands clear of the footlights. */
    async voices() {
        const T = await open('voices', 1280, 760), { p, Q } = T, now = () => Q(() => __iv.audio.speaking || ''); await p.mouse.click(640, 5); await Q(() => __iv.audio.init());
        const line = (t) => p.waitForFunction((t) => (__iv.audio.speaking || '') === t, t, { timeout: 5000 }).then(() => true, () => false);
        await Q(() => { const G = __iv.start(3); G.flags.prologue = true; G.flags.tut1 = false; G.flags.bowed = true; G.flags.kappa = 'freed'; __iv.closeAll(); __iv.mode = ''; __iv.go(); __iv.refresh(); }); const has = await Q(() => document.querySelector('[data-id="talk"]')?.textContent.includes('art') || false);
        if (T.ok(has, 'Shou speaks after the first battle')) {
            await p.waitForTimeout(500); T.ok(await now() === '', 'Mei is not heard over her'); await T.tap('[data-ui="talknext"]'); T.ok(await line('mei-join'), 'Mei is heard on her own line'); await T.tap('[data-ui="talknext"]'); await p.waitForTimeout(300); T.ok(await now() === '', 'and falls silent when it is Shou\'s turn'); await T.tap('[data-ui="talknext"]');
        }
        await Q(() => { __iv.closeAll(); __iv.home.told = null; __iv.home.map(); }); T.ok(await line('region-1'), 'a new land is read aloud where its words are'); await Q(() => { __iv.do({ t: 'setout', region: 1 }); }); await p.waitForTimeout(900); T.ok(await now() === '', 'and not over the next sheet'); await Q(() => { const G = __iv.start(3); G.flags.prologue = true; });
        await Q(() => { __iv.audio.say('region-1', { force: true }); __iv.audio.hush(); }); await p.waitForTimeout(700); T.ok(await now() === '', 'a recording that arrives after the page was turned is not played');
        await Q(() => { const G = __iv.G; __iv.closeAll(); G.camp = { region: 1, road: 'near', won: true, got: {}, joined: [], sat: ['oye'], scene: { who: 'oye', ch: 4 } }; for (const c in G.comp) G.comp[c].joined = true; __iv.refresh(); }); await T.until(() => __iv.mode === 'camp' && document.querySelector('[data-ui="camppage"]'), 'a story at the fire'); await p.waitForTimeout(300);
        T.ok(await now() === '', 'its first page is quiet'); await T.tap('[data-ui="camppage"]'); T.ok(await line('oye-c5'), 'the spoken line is on the second'); await T.tap('[data-ui="camppage"]'); await p.waitForTimeout(250); T.ok(await now() === '', 'and stops with it');
        await Q(() => __iv.show.wedding('mei', () => {})); T.ok(await line('wedding'), 'the wedding is announced'); await Q(() => __iv.show.next()); T.ok(await line('mei-vow'), 'her vow'); await Q(() => __iv.show.next()); await p.waitForTimeout(250); T.ok(await now() === '', 'and yours in silence');
        const low = await Q(() => { const st = __iv.stage, c = document.createElement('canvas').getContext('2d'), out = []; for (const [W, H] of [[1920, 750], [1280, 520], [844, 235], [390, 315], [360, 215], [2560, 1100]]) { const s = Object.assign(Object.create(Object.getPrototypeOf(st)), st, { W, H, gl: null }); s.hB = Math.round(Math.min(W / 8.1, H * 0.17)); s.hL = Math.round(Math.min(W / 13, H * 0.1)); s.floor = H - Math.max(s.hL * 0.92 + H * 0.045, W < 560 ? 65 : H < 300 ? 47 : 60); s.glyph(c, { el: 'fire', seed: 1 }, 0.5); if (s.gl.foot > s.floor || s.gl.head < s.hB) out.push(`${W}x${H}`); } return out; });
        T.ok(!low.length, 'a Great Character and its name fit between the beam and the boards ' + low); await T.done();
    },
    /** Reload in the middle of things: you are back in the same place, with something to press, and no scene is lost. */
    async reloads() {
        await Promise.all([[390, 844], [1280, 760]].map(async ([w, h]) => {
            const T = await open(`reloads ${w}`, w, h), { p, Q } = T, again = async () => { await Q(() => __iv.save()); await p.reload(); await p.waitForFunction(() => window.__iv); await T.tap('#btn-continue'); };
            await Q(() => { __iv.start(3); __iv.G.flags = {}; __iv.do({ t: 'prologue' }); }); await T.until(ready, 'the lesson'); await Q(() => { __iv.do({ t: 'act', u: 'p1', s: 'basic', to: 'e0' }); }); await again(); await T.until(ready, 'a battle goes on after a reload'); T.ok(await Q(() => document.querySelectorAll('#hand .card').length > 3 && !!document.querySelector('#units .foe .plate')), 'with its cards and its puppets');
            await Q(() => { for (const u of __iv.G.B.units) if (u.side === 'e') u.hp = 1; __iv.G.B.lesson = null; __iv.do({ t: 'act', u: 'p0', s: 'basic', to: 'e0' }); }); await again(); await T.until(() => __iv.mode === 'home' && !__iv.G.B, 'a battle already won goes home by itself');
            await Q(() => { const G = __iv.start(3); for (const c in G.comp) { G.comp[c].joined = true; G.comp[c].bond = 60; G.comp[c].ch = 5; } G.ending = 'middle'; __iv.do({ t: 'wed', id: 'mei' }); }); await T.until(() => __iv.mode === 'show', 'a wedding'); await Q(() => __iv.show.next()); await again(); await T.until(() => __iv.mode === 'show' && document.querySelector('#show button'), 'is still on after a reload');
            for (let i = 0; i < 4; i++) await Q(() => __iv.show.next?.()); await T.until(() => __iv.mode === 'home', 'and leads home');
            await Q(() => { __iv.start(3); __iv.G.flags = {}; __iv.do({ t: 'prologue' }); }); await T.until(() => document.querySelector('#wings p')?.textContent.length > 40, 'the lesson speaks'); await Q(() => { __iv.save(); __iv.title(); }); await T.tap('#btn-continue'); await T.until(ready, 'the lesson goes on'); await T.until(() => document.querySelector('#wings p')?.textContent.length > 40 && document.querySelector('.card.teach'), 'and speaks again after leaving for the title');
            await Q(() => { for (const u of __iv.G.B.units) if (u.side === 'e') u.hp = 1; __iv.G.B.lesson = null; __iv.do({ t: 'act', u: 'p0', s: 'basic', to: 'e0' }); }); await p.waitForFunction(() => __iv.ended, null, { timeout: 9000 }); await Q(() => { __iv.save(); __iv.title(); }); await p.waitForTimeout(500); await T.tap('#btn-continue'); await T.until(() => __iv.mode === 'home', 'leaving as the curtain falls does no harm');
            await Q(() => { const G = __iv.start(3); G.ending = 'middle'; __iv.do({ t: 'setout', region: 0 }); G.B = null; G.J.pick = null; __iv.closeAll(); __iv.mode = ''; __iv.go(); }); await T.tap('#road [data-ui="giveupyes"]'); await T.until(() => !__iv.G.J, 'an empty road has a way home'); await again(); await T.until(() => __iv.mode && __iv.mode !== 'show' && __iv.mode !== 'title', 'once only');
            await Q(() => { const G = __iv.start(3); G.ending = 'middle'; G.flags.show = ['ending', 'middle']; }); await again(); await T.until(() => __iv.mode === 'show' && document.querySelector('#show button'), 'an ending is still on after a reload'); for (let i = 0; i < 6; i++) await Q(() => __iv.show.next?.()); await T.until(() => __iv.mode === 'home' && !__iv.G.flags.show, 'and leads home'); await T.done();
        }));
    },
    /** The road on every screen: with every rule, nine marks, a full party and a task to claim, the way on can always be touched. */
    async roads() {
        await Promise.all([[390, 844], [360, 640], [375, 667], [844, 390], [1280, 760], [1920, 989]].map(async ([w, h]) => {
            const T = await open(`road ${w}x${h}`, w, h, { touch: w < 900 }), { Q } = T, bad = await Q(async () => {
                const out = [], sleep = (t) => new Promise((r) => setTimeout(r, t)), { MARKS } = await import('/game-193/js/sim/data/marks.js');
                for (const echo of [0, 2, 4, 6]) for (const region of [1, 4]) for (const seed of [3, 8]) {
                    const G = __iv.start(seed); G.name = 'Wwwwwwwwwwwwww'; for (const c in G.comp) G.comp[c].joined = true; G.party = ['sunniva', 'killa']; G.regions[region] = { done: 9, near: true, echo: 6 }; G.stats.battles = 1; if (region > 1) for (let q = 1; q < region; q++) G.regions[q] = { done: 1, near: true, echo: 0 }; __iv.do({ t: 'setout', region, echo }); if (!G.J) { out.push('did not set out'); continue; } G.J.pick = null; G.J.marks = Object.keys(MARKS).slice(0, 9); __iv.closeAll(); __iv.go();
                    for (let y = 0; y < G.J.path.length; y++) {
                        if (y) { G.J.at = { y: y - 1, i: 0 }; G.J.chosen = Array(y).fill(0); __iv.closeAll(); __iv.go(); } const way = [...document.querySelectorAll('#road .stop.open')]; if (!way.length) out.push(`echo ${echo} row ${y}: no way on`);
                        for (const e of way) { const q = e.getBoundingClientRect(), pts = [[0.5, 0.5], [0.5, 0.12], [0.5, 0.88], [0.12, 0.5], [0.88, 0.5]]; if (pts.some(([a, b]) => { const t = document.elementFromPoint(q.left + q.width * a, q.top + q.height * b); return !t || t.closest('.stop') !== e; })) out.push(`echo ${echo} land ${region} row ${y}: covered`); if (q.width < 44) out.push('small'); }
                    }
                    await sleep(5);
                }
                if (document.documentElement.scrollWidth > innerWidth + 1) out.push('sideways'); return [...new Set(out)];
            }); T.ok(!bad.length, 'every way on can be touched, at every echo ' + bad.slice(0, 6).join('; ')); await T.shot('road'); await T.done();
        }));
    },
    phone1: () => phone('phone1', 390, 844), phone2: () => phone('phone2', 844, 390),
    async nostorage() { const T = await open('nostorage', 1000, 700, { nostorage: true }); await T.Q(() => { __iv.start(2); __iv.do({ t: 'setout', region: 1 }); __iv.G.J.pick = null; __iv.do({ t: 'go', i: 0 }); }); await T.until(ready, 'plays with storage blocked'); T.ok(await T.Q(() => __iv.slot.save(__iv.G) === false), 'saving fails quietly'); await T.done(); },
};
async function phone(tag, w, h) {
    const T = await open(tag, w, h, { touch: true }), { p, Q } = T; T.ok(!(await small(T, '#title button')).length, 'title buttons are finger-sized'); await T.shot('title');
    await T.tap('#btn-new'); await T.tap('[data-k="begin"]'); await T.until(() => __iv.cine.on, 'the film'); await p.waitForTimeout(700); await T.shot('cine'); await T.tap('[data-ui="cineskip"]'); await T.until(() => document.querySelector('[data-id="talk"]'), 'skipped by a tap'); await p.waitForTimeout(200); await T.shot('talk'); await T.tap('[data-ui="talkskip"]'); await T.until(ready, 'the first battle'); await p.waitForTimeout(150); await T.shot('battle');
    const f = await fits(T); T.ok(f.x && f.hand, 'the battle fits the screen'); let s = await small(T, '#hand button, #stagebar button'); T.ok(!s.length, 'every battle control is at least 44 px ' + JSON.stringify(s)); T.ok(await Q(() => { const v = visualViewport, r = document.getElementById('battle').getBoundingClientRect(); return Math.abs(r.width - v.width) < 2 && Math.abs(r.height - v.height) < 2; }), 'and matches the visible viewport');
    await T.tap('.card.teach'); await T.tap('.unit.foe'); await T.until(() => __iv.G.B.lesson === 1, 'a stroke by two taps'); await T.until(ready, 'the next step'); await p.waitForTimeout(400); await T.shot('lesson'); await T.tap('[data-ui="unlesson"]'); T.ok(await Q(() => __iv.G.B.lesson === null && !__iv.bui.tip && !document.querySelector('[data-ui="unlesson"]')), 'and the lesson can be waved away'); T.ok(await fight(T, async () => { await T.tap('.card[data-ui="card:basic"]'); await T.tap('[data-k="confirm"]').catch(() => {}); await p.waitForTimeout(60); }), 'the battle can be finished by touch');
    await T.until(() => __iv.mode === 'home' && document.querySelector('[data-id="talk"]'), 'home'); await T.tap('[data-ui="talkskip"]'); await T.until(() => !document.querySelector('.veil'), 'quiet'); await p.waitForTimeout(200); await T.shot('home'); s = await small(T, '#home button'); T.ok(!s.length, 'home controls are at least 44 px ' + JSON.stringify(s)); await T.tap('[data-ui="station:garden"]'); await T.tap('[data-k="build"]'); await T.until(() => __iv.G.stations.garden, 'the Garden is built by touch'); await T.tap('[data-k="x"]');
    await T.tap('[data-k="map"]'); await p.waitForTimeout(200); await T.shot('map'); await T.tap('[data-k="go"]'); await T.until(() => __iv.mode === 'road' && document.querySelector('[data-id="pick"]'), 'the road, and a mark'); await p.waitForTimeout(200); await T.shot('pick'); await T.tap('.pick .btn'); await T.until(() => !document.querySelector('.veil'), 'chosen'); await p.waitForTimeout(150); await T.shot('road'); await T.tap('.stop.open'); await T.until(() => __iv.mode === 'battle', 'a stop by touch'); T.ok((await fits(T)).x, 'nothing scrolls sideways');
    await Q(() => { __iv.G.comp.mei.bond = 4; __iv.G.B = null; __iv.G.J = null; __iv.G.camp = { region: 1, won: true, joined: [], got: { karma: 40 }, talked: null }; __iv.go(); __iv.do({ t: 'sit', id: 'mei' }); }); await p.waitForTimeout(250); await T.shot('camp'); T.ok(await Q(() => { const r = document.querySelector('#camp .btn.red').getBoundingClientRect(); return r.bottom <= innerHeight && r.height >= 44; }), 'the way on is on screen at the campfire'); await T.done();
}
const names = Object.keys(tests).filter((t) => !ONLY.length || ONLY.includes(t));
await Promise.all(names.map((t) => tests[t]().catch((e) => { fails++; console.log(`  FAIL [${t}] threw: ${e.message.split('\n').slice(0, 3).join(' ')}`); })));
await b.close(); console.log(`\n${fails ? fails + ' FAILED' : 'all passed'} (${n} checks)`); process.exit(fails ? 1 : 0);
