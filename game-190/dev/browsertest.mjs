/**
 * browsertest.mjs: plays Starfallow in Chromium through its real controls.
 *   node game-190/dev/browsertest.mjs                      all parts, side by side
 *   ONLY=desktop,phone,wide,small,nostorage,pages node game-190/dev/browsertest.mjs
 */
import { launch, openPage, OUT, HERE } from './harness.mjs';
import path from 'node:path';
const ONLY = process.env.ONLY?.split(','); let bad = 0, good = 0;
const b = await launch();
const kit = (name, p) => ({
    ok: (c, m) => { if (c) good++; else { bad++; console.log(`  ✗ ${name}: ${m}`); } },
    g: (f, a) => p.evaluate(f, a), until: (f, a, ms = 25000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false), shot: (n) => p.screenshot({ path: path.join(OUT, `t-${name}-${n}.png`) }),
});
/** Through a story with the button a player has. */
async function story(p, tap) { for (let q = 0; q < 260; q++) { const s = await p.evaluate(() => { const G = __sf.G; return !G.scene ? 0 : document.querySelector('#vn-choices button') ? 2 : 1; }); if (!s) return true; const el = p.locator(s === 2 ? '#vn-choices button >> nth=0' : '#vn-next'); await (tap ? el.tap() : el.click()).catch(() => { }); await p.waitForTimeout(40); } return false; }
/** Everything on screen fits, and every button is big enough for a finger. */
const fits = (p, sel) => p.evaluate((s) => { const out = [], W = innerWidth, H = innerHeight, root = document.querySelector(s); if (!root) return ['missing ' + s]; for (const e of root.querySelectorAll('button, .chip, h2, p')) { if (e.offsetParent === null || e.closest('#bar')) continue; const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > W + 1)) out.push(`off the side: ${e.textContent.slice(0, 20)}`); if (e.tagName === 'BUTTON' && (r.width < 43 || r.height < 43)) out.push(`small ${r.width | 0}x${r.height | 0}: ${e.textContent.slice(0, 20) || e.id}`); } const foot = root.querySelector('.sheet-foot'); if (foot && foot.offsetParent) { const r = foot.getBoundingClientRect(); if (r.bottom > H + 1 || r.top < 0) out.push('the foot is off screen'); } return out; }, sel);

const parts = {
    async desktop() {
        const p = await openPage(b, { width: 1280, height: 720 }), { ok, g, until, shot } = kit('desktop', p);
        ok(await g(() => document.activeElement?.dataset.act === 'new'), 'New Colony has the focus'); await p.keyboard.press('Enter'); ok(await g(() => __sf.ui.top === 'newgame'), 'Enter opens it');
        await p.fill('#new-name', 'Jo<b>'); await p.click('#new-pron [data-v=she]'); await p.click('#new-look [data-k="2"]'); await p.click('#new-go'); ok(await until(() => __sf.mode === 'play' && __sf.G.scene?.id === 'intro'), 'the story starts'); ok(await g(() => __sf.G.name === 'Job' && __sf.G.pron === 'she' && __sf.G.look === 2), 'with your name, pronouns and look');
        await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(100); await p.keyboard.press('Space'); ok(await until(() => __sf.G.scene.i > 0), 'Space turns the page'); ok(await story(p), 'the intro ends');
        await p.waitForTimeout(400); const a = await g(() => [__sf.G.player.x, __sf.G.player.y]); await p.keyboard.down('KeyD'); await p.waitForTimeout(700); await p.keyboard.up('KeyD'); const c = await g(() => __sf.G.player.x); ok(c > a[0] + 0.8, 'D walks east');
        ok((await fits(p, '#hud')).length === 0, 'the HUD fits: ' + await fits(p, '#hud')); await shot('hud');
        for (const [k, page] of [['KeyB', 'bag'], ['KeyC', 'craft'], ['KeyP', 'people'], ['KeyM', 'colony'], ['KeyF', 'book']]) { await p.keyboard.press(k); ok(await until((q) => __sf.ui.page === q, page, 5000), `${k} opens ${page}`); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(60); ok(await g(() => !!document.activeElement.closest('#panel')), 'the arrows stay in the page'); await p.keyboard.press('Escape'); ok(await until(() => !__sf.ui.top, null, 5000), 'Escape closes it'); }
        // tap the Captain
        await g(() => { const G = __sf.G; G.player.x = G.people.ines.x + 1.5; G.player.y = G.people.ines.y + 1.4; G.player.route = null; }); await p.waitForTimeout(700); const at = await g(() => { const v = __sf.view, q = __sf.G.people.ines; q.wait = 9; return [v.X(q.x), v.Y(q.y - 0.5)]; }); await p.mouse.click(...at); ok(await until(() => __sf.G.scene?.id === 'meet_ines'), 'a click on the Captain says hello'); await p.waitForTimeout(700); await shot('ines'); ok(await story(p), 'and she finishes');
        ok(await until(() => __sf.G.goals.talk && __sf.G.inv.seed_hullwheat), 'she gives you seeds');
        // seeds by the number keys
        await p.waitForTimeout(400); await g(() => { const G = __sf.G; G.player.x = 30.5; G.player.y = 31.5; G.player.dir = 's'; for (let y = 29; y < 36; y++) for (let x = 26; x < 36; x++) { delete G.obj[y * 80 + x]; } for (const w in G.people) if (w !== 'ines') G.people[w].wait = 60; }); await p.keyboard.press('Digit3'); ok(await until(() => __sf.G.held.startsWith('seed_')), '3 takes the seeds'); await p.keyboard.down('KeyE'); await p.waitForTimeout(250); await p.keyboard.down('KeyA'); await p.waitForTimeout(1100); await p.keyboard.up('KeyA'); await p.keyboard.up('KeyE'); ok(await until(() => __sf.G.stats.planted >= 2), 'holding E while walking plants a row: ' + await g(() => __sf.G.stats.planted));
        // home, sleep, morning
        await g(() => { __sf.G.t = 21 * 60; __sf.ui.open('home'); }); await p.click('[data-act=sleep]'); ok(await until(() => __sf.ui.page === 'report'), 'a new day'); await p.waitForTimeout(600); await shot('morning'); await p.keyboard.press('Enter'); ok(await until(() => !__sf.G.report && !__sf.ui.top), 'and up'); if (await g(() => !!__sf.G.scene)) await story(p);
        // the shop, by mouse
        await g(() => { __sf.G.inv.milk = 4; __sf.ui.open('shop', { shop: 'buy' }); }); const cr = await g(() => __sf.G.credits); await p.click('.tab[data-id=sell]'); await p.click('[data-act=amt][data-n=all]'); await p.click('.deal[data-id=milk]'); ok(await g((q) => __sf.G.credits === q + 128 && !__sf.G.inv.milk, cr), 'sold all the milk'); await p.keyboard.press('Escape');
        // pause, settings, quit, continue
        await p.keyboard.press('Escape'); ok(await until(() => __sf.ui.top === 'pause'), 'Escape pauses'); await p.click('#pause [data-act=settings]'); await p.focus('#set-music'); await p.keyboard.press('Escape'); ok(await until(() => __sf.ui.top === 'pause'), 'Escape leaves settings, even from a slider'); const day = await g(() => __sf.G.stats.days); await p.click('#pause [data-act=quit]'); ok(await until(() => __sf.mode === 'title'), 'back to the title');
        await p.reload(); await p.waitForFunction(() => window.__sf?.mode === 'title'); ok(await p.isVisible('#btn-continue'), 'Continue is there'); await p.click('#btn-continue'); ok(await until((d) => __sf.mode === 'play' && __sf.G.stats.days === d && __sf.G.name === 'Job', day), 'and brings the colony back');
        ok(await g(async () => { __sf.audio.init(); const l = await Promise.all(['sfx/chop', 'music/day', 'voice/nao_h'].map((k) => __sf.audio.load(k))); return l.every((x) => x && x.duration > 0.1); }), 'the sounds decode'); ok(!p.errors.length, p.errors.join('; '));
    },
    async phone(size = { width: 390, height: 844 }, name = 'phone') {
        const p = await openPage(b, size, { touch: true }), { ok, g, until, shot } = kit(name, p);
        ok(!(await fits(p, '#title')).length, 'title fits: ' + await fits(p, '#title')); await p.tap('#title [data-act=new]'); await p.waitForTimeout(260); ok(!(await fits(p, '#newgame')).length, 'new game fits: ' + await fits(p, '#newgame')); await p.tap('#new-go'); await until(() => __sf.G.scene); await p.waitForTimeout(500); ok(!(await fits(p, '#vn')).length, 'the story fits: ' + await fits(p, '#vn')); await p.tap('#vn-skip'); ok(await story(p, true), 'the intro ends by touch');
        await p.waitForTimeout(400); ok(!(await fits(p, '#hud')).length, 'HUD fits: ' + await fits(p, '#hud')); await shot('hud');
        const over = await g(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), hit = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom, l = ['#back-link', '#clock', '#stats', '#goal', '#btn-pause', '#btn-act', '#bar', '#btn-menu'], o = []; l.forEach((x, i) => l.slice(i + 1).forEach((y) => { if (hit(r(x), r(y))) o.push(x + y); })); return o; }); ok(!over.length, 'nothing in the HUD overlaps: ' + over);
        // a tap walks there, to the spot under the finger
        const to = await g(() => { const G = __sf.G, v = __sf.view; const x = G.player.x + (v.w > 500 ? 2 : 1.6), y = G.player.y - 1; return { cx: v.X(x), cy: v.Y(y), x, y }; }); await p.touchscreen.tap(to.cx, to.cy); await p.waitForTimeout(1300); const at = await g(() => [__sf.G.player.x, __sf.G.player.y]); ok(Math.hypot(at[0] - to.x, at[1] - to.y) < 1.2 || await g(() => !!__sf.ui.top || !!__sf.G.scene), `a tap walks there: ${at} for ${to.x},${to.y}`); await g(() => __sf.ui.closeAll()); await story(p, true);
        // the floating stick
        const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }), s0 = await g(() => [__sf.G.player.x, __sf.G.player.y]); await touch('touchStart', 100, size.height * 0.45); for (let k = 1; k < 6; k++) await touch('touchMove', 100, size.height * 0.45 + k * 10); await p.waitForTimeout(700); ok(await g(() => !document.querySelector('#stick').hidden), 'a drag shows the stick'); await touch('touchEnd'); const s1 = await g(() => [__sf.G.player.x, __sf.G.player.y]); ok(s1[1] > s0[1] + 0.5 || Math.hypot(s1[0] - s0[0], s1[1] - s0[1]) > 0.3, 'and walks'); ok(!(await g(() => !document.querySelector('#stick').hidden)), 'letting go hides it');
        await p.addScriptTag({ path: path.join(HERE, 'state.js') }); await g(() => { demo(1, 11); __sf.ui.banners.length = 0; }); await p.waitForTimeout(300);
        await p.tap('#btn-menu'); for (const t of ['craft', 'people', 'colony', 'book', 'bag']) { await p.tap(`.tab[data-id=${t}]`); await p.waitForTimeout(60); const f = await fits(p, '#panel'); ok(!f.length, `${t} fits: ${f}`); } await p.tap('#panel .sheet-foot .primary'); ok(await until(() => !__sf.ui.top), 'Close closes');
        for (const t of ['shop', 'orders', 'cook', 'animals', 'home']) { await g((q) => __sf.ui.open(q), t); await p.waitForTimeout(260); const f = await fits(p, '#panel'); ok(!f.length, `${t} fits: ${f}`); } await g(() => __sf.ui.closeAll());
        await g(() => __sf.act({ type: 'talk', who: 'soren' })); await p.waitForTimeout(500); await p.tap('#vn-gift'); const f = await fits(p, '#panel'); ok(!f.length, `gifts fit: ${f}`); await p.tap('[data-act=give][data-id=pie]'); ok(await until(() => __sf.G.people.soren.gifted && __sf.G.scene), 'a present is given and answered'); ok(await story(p, true), 'he recovers');
        await p.waitForTimeout(350); await g(() => { const G = __sf.G; G.player.x = 34.5; G.player.y = 32.5; G.player.dir = 'w'; G.player.route = null; G.held = 'tool'; for (const w in G.people) { G.people[w].x = 41; G.people[w].wait = 30; } const s = G.soil[32 * 80 + 33]; s.d = 0; s.w = 0; }); await p.waitForTimeout(150); await p.tap('#btn-act'); ok(await until(() => __sf.G.soil[32 * 80 + 33].w === 1, null, 5000), 'the round button waters: ' + await g(() => document.querySelector('#btn-act').textContent));
        ok(!p.errors.length, p.errors.join('; '));
    },
    wide: () => parts.phone({ width: 844, height: 390 }, 'wide'),
    small: () => parts.phone({ width: 320, height: 568 }, 'small'),
    async nostorage() {
        const p = await openPage(b, { width: 1000, height: 640 }, { nostorage: true }), { ok, g, until } = kit('nostorage', p);
        await p.click('#title [data-act=new]'); await p.click('#new-go'); ok(await until(() => __sf.G.scene), 'plays with storage blocked'); await p.click('#vn-skip'); await story(p); await g(() => { __sf.ui.closeAll(); __sf.ff(60); }); ok(await g(() => !__sf.save()), 'and simply cannot save'); ok(!p.errors.length, p.errors.join('; '));
    },
    async pages() {
        // a bot plays two weeks behind the real view: nothing the sim does may trip the picture, the sound or the pages
        const p = await openPage(b, { width: 1100, height: 700 }), { ok, g, until, shot } = kit('pages', p); await g(() => { __sf.start(3); __sf.audio.init(); });
        for (let q = 0; q < 14; q++) { await g(() => { __sf.ff(170); __sf.ui.closeAll(); }); await p.waitForTimeout(120); } ok(await g(() => __sf.G.stats.days > 2), `days go by: ${await g(() => __sf.G.stats.days)}`); await shot('week');
        for (const s of [0, 1, 2, 3]) for (const wx of ['clear', 'rain']) { await g(([a, w]) => { const G = __sf.G; G.scene = null; G.report = null; G.season = a; G.weather = a === 3 && w === 'rain' ? 'snow' : w; G.t = w === 'rain' ? 1300 : 700; }, [s, wx]); await p.waitForTimeout(250); }
        const f0 = await g(() => __sf.frames); await p.waitForTimeout(2000); const fps = (await g(() => __sf.frames) - f0) / 2; console.log(`  about ${fps.toFixed(0)} frames a second here, at night in the snow`); ok(fps > 8, 'it runs'); ok(await until(() => __sf.view.pics > 5), 'pictures are drawn'); ok(!p.errors.length, p.errors.join('; '));
    },
};
await Promise.all(Object.entries(parts).filter(([n]) => !ONLY || ONLY.includes(n)).map(async ([n, f]) => { const t = Date.now(); try { await f(); console.log(`${n} done, ${((Date.now() - t) / 1000).toFixed(0)} s`); } catch (e) { bad++; console.log(`  ✗ ${n}: ${e.message.split('\n').slice(0, 3).join(' ')} ${e.stack.split('\n').find((l) => l.includes('browsertest')) || ''}`); } }));
await b.close(); console.log(bad ? `\n${bad} FAILED, ${good} passed` : `\nall ${good} checks passed`); process.exit(bad ? 1 : 0);
