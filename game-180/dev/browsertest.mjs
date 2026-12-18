/**
 * browsertest.mjs: plays the built game (game-180/index.html) in Chromium the way a person would.
 *
 *   node game-180/dev/build.mjs && node game-180/dev/browsertest.mjs
 *
 * Runs:
 *   desktop   1280×760 mouse + keyboard: title → creator → day card → village → map → forest → walk →
 *             bag/codex/settings sheets (Escape on a focused slider, Space on a focused button, the pinned
 *             foot) → dungeon → battle → save, reload, Continue → a short autoplay. Also checks that the
 *             ElevenLabs art decodes at full size and the music really plays.
 *   phone     390×844 touch only: the d-pad shows before the first tap, nothing covers its buttons, a tap
 *             walks; the view fits on screen.
 *   phone-l   844×390 the same in landscape.
 *   nostorage localStorage throws on every call: the game still starts and plays.
 *
 * Env: BASE (default http://127.0.0.1:8180, serve the repo root with python3 -m http.server 8180),
 * ONLY=desktop|phone|phone-l|nostorage, HEADED=1, PW_CHROMIUM_PATH.
 */
import { chromium } from 'playwright';

const BASE = process.env.BASE ?? 'http://127.0.0.1:8180';
const URL = `${BASE}/game-180/index.html?debug=1`;
const ONLY = process.env.ONLY;
let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log('  ✗', msg); } };

const browser = await chromium.launch({
    headless: !process.env.HEADED, executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});

async function open(opts = {}, init) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 }, ...opts });
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    await page.goto(URL);
    await page.waitForFunction(() => window.__hb, null, { timeout: 60000 });
    return { ctx, page, errors };
}
const until = (page, fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
const mode = (page) => page.evaluate(() => window.__hb.G?.mode);
const visible = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);

/** The page's ids are unique (a repeated id once made a dialog's button press the wrong thing). */
async function uniqueIds(page) {
    const dups = await page.evaluate(() => { const seen = {}; for (const e of document.querySelectorAll('[id]')) seen[e.id] = (seen[e.id] || 0) + 1; return Object.keys(seen).filter((k) => seen[k] > 1); });
    ok(dups.length === 0, 'duplicate ids: ' + dups.join(', '));
}

/** title → New Game → creator → Begin → the day card goes → the village. */
async function newGame(page, tap = false) {
    const press = async (sel) => (tap ? page.tap(sel) : page.click(sel));
    ok(await visible(page, '#title'), 'title screen shows');
    await press('#title [data-act="new"]');
    ok(await until(page, () => !document.getElementById('creator').hidden), 'creator opens');
    const before = await page.evaluate(() => document.getElementById('cr-name').value);
    await press('#cr-random');
    await page.fill('#cr-name', 'Tess');
    ok(await page.evaluate(() => document.querySelectorAll('#cr-opts .opt, .creator-opts .opt').length) >= 8, 'creator has at least 8 options');
    await press('#cr-ok');
    ok(await until(page, () => window.__hb.G && window.__hb.G.mode === 'village'), 'village after Begin');
    ok(await page.evaluate(() => window.__hb.G.player.name) === 'Tess', `name kept (was ${before})`);
    if (await visible(page, '#daycard')) await press('#daycard');
    ok(await until(page, () => document.getElementById('daycard').hidden), 'day card closes');
}

// ---------------------------------------------------------------------------------------- desktop
if (!ONLY || ONLY === 'desktop') {
    console.log('desktop');
    const { ctx, page, errors } = await open();
    await uniqueIds(page);

    // the ElevenLabs art: every picture decodes at its full original size (nothing downsampled)
    const art = await page.evaluate(async () => {
        const M = window.__hb.MEDIA, out = {};
        for (const k of Object.keys(M).filter((k) => /^data:image\//.test(M[k]))) {
            const im = new Image(); im.src = M[k];
            try { await im.decode(); out[k] = [im.naturalWidth, im.naturalHeight]; } catch { out[k] = null; }
        }
        return out;
    });
    const arts = Object.entries(art);
    ok(arts.length >= 10, `at least 10 pictures embedded (${arts.length})`);
    for (const [k, v] of arts) {
        ok(!!v, `${k} decodes`);
        if (v && k.startsWith('por-')) ok(v[0] === 1024 && v[1] === 1024, `${k} is 1024×1024 (${v})`);
        if (v && (k.startsWith('title') || k.startsWith('worldmap'))) ok(v[0] === 1376 && v[1] === 768, `${k} is 1376×768 (${v})`);
    }
    const ir = await page.evaluate(() => getComputedStyle(document.getElementById('titleimg')).imageRendering);
    ok(ir === 'pixelated' || ir === 'crisp-edges', `title art scales with nearest-neighbour (${ir})`);

    await newGame(page);
    await uniqueIds(page);
    // sound: the first gesture made the context; the music element plays and the recordings decode
    ok(await until(page, () => window.__hb.Sound.ctx && window.__hb.Sound.ctx.state === 'running'), 'audio context running');
    ok(await until(page, () => window.__hb.Sound.playing(), null, 10000), 'village music is playing');
    ok(await until(page, () => Object.keys(window.__hb.Sound.buffers).length >= 13, null, 15000), 'recorded sound effects decoded');

    // village: requests in the panel, Space sets out
    ok(await page.locator('#panel [data-act="req"]').count() >= 1, 'at least one request card');

    // market: tapping an item to sell asks first; Keep it keeps it; a double-tap can't sell; Sell sells one
    await page.evaluate(() => { const H = window.__hb; H.G.inv.sunberry = (H.G.inv.sunberry || 0) + 2; H.UI.openSheet('market', { tab: 'sell' }); });
    const inv = () => page.evaluate(() => ({ n: window.__hb.G.inv.sunberry || 0, a: window.__hb.G.acorns }));
    const s0 = await inv();
    await page.click('#sheet [data-sa="sell"][data-id="sunberry"]');
    ok(await visible(page, '#sheet .sell-confirm'), 'tapping an item to sell asks first');
    ok((await inv()).n === s0.n, 'nothing is sold by the first tap');
    ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.sa === 'sellNo'), '"Keep it" has the focus');
    await page.keyboard.press('Enter');
    ok(await until(page, () => !document.querySelector('#sheet .sell-confirm')), 'Enter on Keep it goes back to the list');
    ok((await inv()).n === s0.n, 'Keep it keeps the item');
    await page.click('#sheet [data-sa="sell"][data-id="sunberry"]');
    await page.evaluate(() => document.querySelector('#sheet [data-sa="sellYes"]').click());
    ok((await inv()).n === s0.n, 'a Sell tap right after opening the question is ignored (double-tap)');
    await page.waitForTimeout(450);
    await page.click('#sheet [data-sa="sellYes"]');
    const s1 = await inv();
    ok(s1.n === s0.n - 1 && s1.a > s0.a, `Sell sells exactly one (${s0.n} → ${s1.n}, acorns ${s0.a} → ${s1.a})`);
    ok(!(await page.evaluate(() => !!document.querySelector('#sheet .sell-confirm'))), 'back to the list after selling');
    await page.keyboard.press('Escape');
    ok(await until(page, () => document.getElementById('sheet').hidden), 'Escape closes the market');
    // cottage: a chest at home apart from the bag. Store one, store all, take back, put away all finds
    await page.evaluate(() => { const H = window.__hb; H.G.inv.twig = 4; H.G.inv.amber = 2; H.UI.render(); });
    await page.click('#panel [data-act="cottage"]');
    ok(await until(page, () => window.__hb.UI.sheet === 'cottage'), 'the Cottage button opens the cottage');
    const bag = (id) => page.evaluate((i) => ({ bag: window.__hb.G.inv[i] || 0, home: window.__hb.G.home.store[i] || 0 }), id);
    await page.click('#sheet [data-sa="cpick"][data-side="bag"][data-id="twig"]');
    ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.sa === 'cstash'), 'picking a bag item focuses "Store 1"');
    await page.keyboard.press('Enter');
    let t = await bag('twig');
    ok(t.bag === 3 && t.home === 1, `Store 1 moves one twig to the chest (${t.bag} in the bag, ${t.home} at home)`);
    await page.click('#sheet [data-sa="cstash"][data-n="3"]');
    t = await bag('twig');
    ok(t.bag === 0 && t.home === 4, 'Store all moves the rest');
    await page.click('#sheet [data-sa="cfetch"][data-n="1"]');
    t = await bag('twig');
    ok(t.bag === 1 && t.home === 3, 'once the bag has none the selection follows the twig to the chest, and Take 1 packs one again');
    await page.click('#sheet [data-sa="stashAll"]');
    const all = await page.evaluate(() => ({ twig: window.__hb.G.inv.twig || 0, amber: window.__hb.G.inv.amber || 0, treat: Object.keys(window.__hb.G.inv).some((id) => window.__hb.ITEMS[id].cat === 'treat'), worn: !!window.__hb.G.inv[window.__hb.G.equip.weapon] }));
    ok(!all.twig && !all.amber && all.treat && all.worn, 'Put away all finds stores materials and treasures, and keeps treats and worn gear');
    // a request counts what is in the chest, and can be given from it
    const rq = await page.evaluate(() => { const G = window.__hb.G, r = G.requests[0]; G.home.store[r.item] = r.n; delete G.inv[r.item]; window.__hb.UI.render(); return r.id; });
    ok(await page.evaluate(() => document.querySelector('#panel [data-act="req"] .have').textContent.includes('Ready')), 'a request card counts the chest');
    await page.keyboard.press('Escape');
    await page.evaluate((id) => window.__hb.UI.openRequest(id), rq);
    await page.click('#sheet [data-sa="give"]');
    ok(await page.evaluate((id) => !window.__hb.G.requests.some((r) => r.id === id), rq), 'a request is given straight from the chest');
    await page.keyboard.press('Escape');
    ok(await until(page, () => document.getElementById('sheet').hidden), 'the sheet closes');
    // the cottage on the village picture opens it too, and so does H
    const hp = await page.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(), V = window.__hb.View, M = V.MY_HOUSE; return { x: r.left + ((M.x + M.w / 2) / V.W) * r.width, y: r.top + ((M.y + M.h / 2) / V.H) * r.height }; });
    await page.mouse.click(hp.x, hp.y);
    ok(await until(page, () => window.__hb.UI.sheet === 'cottage'), 'clicking your cottage in the village opens it');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('KeyH');
    ok(await until(page, () => window.__hb.UI.sheet === 'cottage'), 'H opens the cottage');
    await page.keyboard.press('Escape');
    ok(await until(page, () => document.getElementById('sheet').hidden), 'Escape closes the cottage');

    // letters: the creator's sweetheart field names her
    const loveName = await page.evaluate(() => ({ field: document.getElementById('cr-love').value, G: window.__hb.G.love.name }));
    ok(loveName.G && loveName.G === loveName.field.trim(), `the creator's sweetheart field names her (${loveName.G})`);
    // pack a parcel in the Post tab: pick a gift, pick a letter, Seal & send asks first, Send it sends
    await page.evaluate(() => { const G = window.__hb.G; G.inv.moonbloom = 1; G.inv.berry_jam = 1; G.acorns = Math.max(G.acorns, 60); window.__hb.UI.render(); });
    await page.click('#panel [data-act="cottage"]');
    await page.click('[data-tab="post"]');
    ok(await visible(page, '#sheet .love-card'), 'the Post tab shows her card');
    await page.click('#sheet [data-sa="pack"][data-id="moonbloom"]');
    ok(await page.locator('#sheet .parcel [data-sa="unpack"]').count() === 1, 'a picked gift goes into the parcel');
    ok(await page.evaluate(() => window.__hb.G.inv.moonbloom === 1), 'packing takes nothing yet');
    await page.click('#sheet [data-sa="letter"][data-id="news"]');
    ok(await page.evaluate(() => document.querySelector('#sheet [data-sa="letter"][data-id="news"]').getAttribute('aria-pressed') === 'true'), 'picking a letter marks it');
    ok(await page.evaluate(() => document.querySelector('#sheet [data-sa="letter"][data-id="poem"]').disabled), 'a poem needs a quill');
    const ac0 = await page.evaluate(() => window.__hb.G.acorns);
    await page.click('#sheet [data-sa="sendAsk"]');
    ok(await visible(page, '#sheet .sell-confirm'), 'Seal & send asks first');
    ok(await page.evaluate(() => document.activeElement && document.activeElement.dataset.sa === 'sendNo'), '"Keep packing" has the focus');
    ok(await page.evaluate(() => !window.__hb.G.love.parcel), 'nothing is sent by the first tap');
    await page.evaluate(() => document.querySelector('#sheet [data-sa="sendYes"]').click());
    ok(await page.evaluate(() => !window.__hb.G.love.parcel), 'a Send tap right after opening the question is ignored (double-tap)');
    await page.waitForTimeout(450);
    await page.click('#sheet [data-sa="sendYes"]');
    const sent = await page.evaluate(() => ({ p: window.__hb.G.love.parcel, m: window.__hb.G.inv.moonbloom || 0, a: window.__hb.G.acorns }));
    ok(sent.p && sent.p.items.join() === 'moonbloom' && sent.p.letter === 'news' && sent.m === 0 && sent.a === ac0 - 5, 'Send it posts the parcel and the postage');
    ok(await visible(page, '#sheet .status'), 'the Post tab says the parcel is on its way');
    await page.keyboard.press('Escape');
    ok(await until(page, () => document.getElementById('sheet').hidden), 'Escape closes the post');
    // next morning her postcard is in the mailbox: the flag is up and clicking the mailbox opens it
    await page.evaluate(() => { window.__hb.act({ t: 'sleep' }); });
    if (await visible(page, '#daycard')) await page.click('#daycard');
    ok(await page.evaluate(() => window.__hb.Sim.unread(window.__hb.G) === 1), 'a postcard came in the morning');
    ok(await visible(page, '#panel [data-act="mail"]'), 'the panel shows the letter');
    const mb = await page.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(), V = window.__hb.View, M = V.MAILBOX; return { x: r.left + ((M.x + M.w / 2) / V.W) * r.width, y: r.top + ((M.y + M.h / 2) / V.H) * r.height }; });
    await page.mouse.click(mb.x, mb.y);
    ok(await until(page, () => window.__hb.UI.sheet === 'letter'), 'clicking the mailbox opens the letter');
    ok(await page.locator('#sheet .letter p').count() >= 3 && await visible(page, '#sheet .postcard canvas'), 'the letter shows a postcard and her words');
    ok(await page.evaluate(() => window.__hb.Sim.unread(window.__hb.G) === 0 && window.__hb.G.love.mail[0].read), 'opening it marks it read');
    const encl = await page.evaluate(() => { const m = window.__hb.G.love.mail[0]; return Object.keys(m.encl).every((id) => (window.__hb.G.inv[id] || 0) + (window.__hb.G.home.store[id] || 0) > 0) && !Object.keys(m.items).length; });
    ok(encl, 'what she tucked inside is in the bag');
    await page.keyboard.press('Escape');
    // two legs later her reply comes; the panel card opens it
    await page.evaluate(() => { for (let i = 0; i < 3; i++) window.__hb.act({ t: 'sleep' }); });
    if (await visible(page, '#daycard')) await page.click('#daycard');
    ok(await page.evaluate(() => window.__hb.G.love.mail.some((m) => m.kind === 'reply' && !m.read)), 'her reply comes after the parcel reaches her');
    await page.click('#panel [data-act="mail"]');
    ok(await until(page, () => window.__hb.UI.sheet === 'letter'), 'the panel letter card opens it');
    ok(await page.evaluate(() => document.querySelector('#sheet .letter').textContent.includes('Moonbloom')), 'her reply mentions the gift');
    await page.click('#sheet [data-sa="toPost"]');
    ok(await until(page, () => window.__hb.UI.sheet === 'cottage') && await page.locator('#sheet .mrow').count() === 2, 'All letters lists both letters');
    // the workshop makes a Feather Quill from a feather and a twig; then a poem can be written
    await page.evaluate(() => { const G = window.__hb.G; G.inv.ibis_feather = (G.inv.ibis_feather || 0) + 1; G.inv.twig = (G.inv.twig || 0) + 1; delete G.inv.feather_quill; });
    await page.click('[data-tab="workshop"]');
    ok(await page.locator('#sheet .recipe').count() >= 7, 'the workshop lists its recipes');
    await page.click('#sheet [data-sa="make"][data-id="feather_quill"]');
    ok(await page.evaluate(() => window.__hb.G.inv.feather_quill === 1), 'Make makes a Feather Quill');
    await page.click('[data-tab="post"]');
    ok(await page.evaluate(() => !document.querySelector('#sheet [data-sa="letter"][data-id="poem"]').disabled), 'with a quill a poem can be written');
    await page.keyboard.press('Escape');
    ok(await until(page, () => document.getElementById('sheet').hidden), 'Escape closes the cottage again');

    await page.locator('#view').hover();
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Space');
    ok(await until(page, () => window.__hb.G.mode === 'map'), 'Space sets out to the map');
    ok(await visible(page, '#mapimg'), 'world map art shows');
    await page.click('.pin[data-zone="forest"]');
    ok(await until(page, () => window.__hb.G.mode === 'outdoor'), 'the forest pin opens the forest');

    // walk with the keys: each press is one step, none lost
    const p0 = await page.evaluate(() => ({ x: window.__hb.G.zone.x, y: window.__hb.G.zone.y }));
    await page.keyboard.press('ArrowUp');
    ok(await until(page, (p) => window.__hb.G.zone && (window.__hb.G.zone.x !== p.x || window.__hb.G.zone.y !== p.y || window.__hb.seen.bump), p0), 'ArrowUp walks (or bumps)');

    // sheets: B opens the bag, Escape closes it
    await page.keyboard.press('KeyB');
    ok(await until(page, () => !document.getElementById('sheet').hidden), 'B opens the bag');
    await page.keyboard.press('Escape');
    ok(await until(page, () => document.getElementById('sheet').hidden), 'Escape closes the bag');

    // settings: Escape still closes with a slider focused
    await page.evaluate(() => window.__hb.UI.openSheet('settings'));
    await page.focus('#s-music');
    await page.keyboard.press('Escape');
    ok(await until(page, () => document.getElementById('sheet').hidden), 'Escape closes Settings from a focused slider');

    // Space presses a focused button (preventDefault must not eat its click)
    await page.evaluate(() => window.__hb.UI.openSheet('help'));
    await page.focus('#sheet-x');
    await page.keyboard.press('Space');
    ok(await until(page, () => document.getElementById('sheet').hidden), 'Space presses the focused close button');

    // the codex is long: its foot stays pinned to the bottom edge while the body scrolls
    await page.evaluate(() => window.__hb.UI.openSheet('codex'));
    const pin = await page.evaluate(async () => {
        const s = document.querySelector('#sheet .sheet');
        s.scrollTop = 200; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const foot = s.querySelector(':scope > .sheet-foot'), head = s.querySelector(':scope > .sheet-head');
        const sr = s.getBoundingClientRect();
        return { scrolls: s.scrollHeight > s.clientHeight + 20, foot: foot && Math.abs(foot.getBoundingClientRect().bottom - sr.bottom), head: head && Math.abs(head.getBoundingClientRect().top - sr.top) };
    });
    ok(pin.scrolls, 'codex scrolls');
    ok(pin.foot !== null && pin.foot <= 4, `codex foot pinned to the bottom (${pin.foot})`);
    ok(pin.head !== null && pin.head <= 4, `codex head pinned to the top (${pin.head})`);
    ok(await page.evaluate(() => document.querySelectorAll('#sheet .sil, #sheet canvas').length) >= 40, 'codex draws 40+ entries');
    await page.keyboard.press('Escape');

    // dungeon: open it, step with W, the minimap records it
    await page.evaluate(() => { const H = window.__hb, G = H.G; G.mode = 'map'; G.zone = null; if (!G.unlocked.includes('dungeon')) G.unlocked.push('dungeon'); H.UI.render(); });
    await page.evaluate(() => window.__hb.act({ t: 'travel', zone: 'dungeon', floor: 1 }));
    ok(await mode(page) === 'dungeon', 'the dungeon opens');
    // W steps forward; where a wall is in the way, D turns. Every press is one move, none lost.
    const pos = () => page.evaluate(() => { const D = window.__hb.G.dun; return D ? D.x + ',' + D.y : ''; });
    const start = await pos();
    let moved = false;
    for (let i = 0; i < 8 && !moved && (await mode(page)) === 'dungeon'; i++) {
        const d0 = await page.evaluate(() => window.__hb.G.dun.dir);
        await page.keyboard.press('KeyW');
        moved = await until(page, (s) => { const D = window.__hb.G.dun; return D && D.x + ',' + D.y !== s; }, start, 600);
        if (!moved) { await page.keyboard.press('KeyD'); ok(await until(page, (d) => window.__hb.G.dun.dir !== d, d0, 1500), 'D turns'); }
    }
    ok(moved || (await mode(page)) === 'battle', 'W steps forward in the dungeon');
    await page.keyboard.press('KeyM');
    ok(await until(page, () => !document.getElementById('sheet').hidden || window.__hb.G.mode === 'battle'), 'M opens the floor map');
    await page.keyboard.press('Escape');

    // a battle, won with Bonk via the number key
    await page.evaluate(() => { const H = window.__hb, G = H.G; if (G.mode !== 'battle') { G.battle = null; } });
    const fought = await page.evaluate(() => {
        const H = window.__hb, G = H.G, b = H.Sim.makeBot();
        for (let i = 0; i < 400 && G.mode !== 'battle'; i++) { if (G.mode !== 'dungeon') break; H.act(H.Sim.botCmd(G, b)); }
        return G.mode;
    });
    if (fought === 'battle') {
        await page.waitForTimeout(400);
        for (let i = 0; i < 30 && (await mode(page)) === 'battle'; i++) {
            const over = await page.evaluate(() => window.__hb.G.battle && window.__hb.G.battle.over);
            await page.keyboard.press(over ? 'Space' : 'Digit1');
            await page.waitForTimeout(250);
        }
        ok((await mode(page)) !== 'battle', 'Bonk with 1 ends the battle');
    } else ok(true, 'no battle met (' + fought + ')');

    // save, reload, Continue
    const day = await page.evaluate(() => window.__hb.G.day);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await page.reload();
    await page.waitForFunction(() => window.__hb);
    ok(await visible(page, '#btn-continue'), 'Continue shows after a reload');
    await page.click('#btn-continue');
    ok(await until(page, () => window.__hb.G), 'Continue loads the save');
    ok(await page.evaluate(() => window.__hb.G.day) === day, 'the same day comes back');
    ok(await page.evaluate(() => window.__hb.G.player.name) === 'Tess', 'the same player comes back');

    // autoplay a little
    await page.evaluate(() => { window.__hb.UI.closeSheet(); window.__hb.auto(true); });
    ok(await until(page, (d) => window.__hb.G.day >= d + 1, day, 60000), 'autoplay reaches the next day');
    await page.evaluate(() => window.__hb.auto(false));
    await uniqueIds(page);

    ok(errors.length === 0, 'no errors: ' + errors.join(' | '));
    await ctx.close();
}

// ---------------------------------------------------------------------------------------- phones
for (const [name, w, h] of [['phone', 390, 844], ['phone-l', 844, 390]]) {
    if (ONLY && ONLY !== name) continue;
    console.log(name);
    const { ctx, page, errors } = await open({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    await newGame(page, true);
    const fit = await page.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(); return { b: r.bottom, r: r.right, l: r.left, ih: innerHeight, iw: innerWidth }; });
    ok(fit.b <= fit.ih && fit.r <= fit.iw && fit.l >= 0, `view fits the screen (${JSON.stringify(fit)})`);
    // every visible button in the panel is finger-sized
    const small = await page.evaluate(() => [...document.querySelectorAll('#panel button, #topbar button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 40).map((b) => b.textContent.trim().slice(0, 20)));
    ok(small.length === 0, 'buttons under 40 px: ' + small.join(', '));

    await page.tap('#panel [data-act="setOut"]');
    ok(await until(page, () => window.__hb.G.mode === 'map'), 'tap Set out');
    await page.tap('.pin[data-zone="forest"]');
    ok(await until(page, () => window.__hb.G.mode === 'outdoor'), 'tap the forest pin');
    ok(await visible(page, '#dpad'), 'd-pad shows on a touch device before any tap on it');
    // nothing covers the d-pad's buttons
    const covered = await page.evaluate(() => [...document.querySelectorAll('#dpad .dbtn')].filter((b) => !b.hidden).filter((b) => {
        const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !(e === b || b.contains(e));
    }).map((b) => b.dataset.k));
    ok(covered.length === 0, 'covered d-pad buttons: ' + covered.join(','));
    const s0 = await page.evaluate(() => (window.__hb.seen.step || 0) + (window.__hb.seen.bump || 0));
    for (const k of ['up', 'left', 'right', 'up']) { await page.tap(`#dpad [data-k="${k}"]`); await page.waitForTimeout(220); }
    ok(await until(page, (s) => (window.__hb.seen.step || 0) + (window.__hb.seen.bump || 0) > s, s0), 'tapping the d-pad walks');
    // the dungeon's extra buttons and the stairs button
    await page.evaluate(() => { const H = window.__hb, G = H.G; G.mode = 'map'; G.zone = null; if (!G.unlocked.includes('dungeon')) G.unlocked.push('dungeon'); H.act({ t: 'travel', zone: 'dungeon', floor: 1 }); });
    ok(await visible(page, '#dpad [data-k="sl"]'), 'dungeon d-pad has sidestep');
    ok(await visible(page, '#abtn'), 'the stairs button shows on the way up');
    const fx0 = await page.evaluate(() => window.__hb.G.dun.dir);
    await page.tap('#dpad [data-k="right"]');
    ok(await until(page, (d) => window.__hb.G.dun.dir !== d, fx0), 'tap right turns');
    // a sheet with 2000 px of filler: the head (with ✕) and the foot (Close) stay pinned, clear of the ← Games link
    if (name === 'phone') await page.setViewportSize({ width: 390, height: 664 });
    await page.evaluate(() => window.__hb.UI.openSheet('help'));
    const pinned = await page.evaluate(async () => {
        const s = document.querySelector('#sheet .sheet'), foot = s.querySelector(':scope > .sheet-foot');
        const filler = document.createElement('div'); filler.style.height = '2000px';
        foot.before(filler);
        const out = [];
        for (const top of [0, 1e6]) {
            s.scrollTop = top;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const sr = s.getBoundingClientRect(), fr = foot.getBoundingClientRect(), hr = s.querySelector(':scope > .sheet-head').getBoundingClientRect();
            const back = document.getElementById('back-link').getBoundingClientRect();
            out.push({ foot: Math.round(sr.bottom - fr.bottom), head: Math.round(hr.top - sr.top), inView: fr.bottom <= innerHeight && sr.top >= 0, clear: sr.top >= back.bottom - 1 || sr.left >= back.right });
        }
        filler.remove();
        return out;
    });
    for (const p of pinned) {
        ok(Math.abs(p.foot) <= 4 && Math.abs(p.head) <= 4 && p.inView, `sheet head and foot pinned (${JSON.stringify(p)})`);
        ok(p.clear, 'sheet clears the ← Games link');
    }
    await page.evaluate(() => window.__hb.UI.closeSheet());
    // lib/a11y.js names each screen's heading <screen id>-title: nothing else may use that id
    const clash = await page.evaluate(() => [...document.querySelectorAll('#title, #creator, #sheet, #daycard')].map((s) => s.id + '-title').filter((id) => document.querySelectorAll('#' + id).length > 1));
    ok(clash.length === 0, 'ids clash with a11y headings: ' + clash.join(', '));
    ok(errors.length === 0, 'no errors: ' + errors.join(' | '));
    await ctx.close();
}

// ---------------------------------------------------------------------------------------- blocked storage
if (!ONLY || ONLY === 'nostorage') {
    console.log('nostorage');
    const { ctx, page, errors } = await open({}, () => {
        const boom = () => { throw new DOMException('blocked', 'SecurityError'); };
        Object.defineProperty(window, 'localStorage', { get: boom, configurable: true });
    });
    await newGame(page);
    await page.evaluate(() => { window.__hb.act({ t: 'setOut' }); window.__hb.act({ t: 'travel', zone: 'forest' }); });
    ok(await mode(page) === 'outdoor', 'plays with storage blocked');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    ok(errors.length === 0, 'no errors: ' + errors.join(' | '));
    await ctx.close();
}

await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
