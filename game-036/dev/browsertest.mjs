// Plays the real page in Chromium: node game-036/dev/browsertest.mjs   (ONLY=desktop,phone,end,nostorage)
// Each scenario has its own browser context and they run side by side.
import { launch, openPage, goTo, pool } from './harness.mjs';
let n = 0, bad = 0; const only = process.env.ONLY?.split(',');
const check = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } };
const pos = (p) => p.evaluate(() => [...__debugCamera.pos]), dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const vis = (p, id) => p.evaluate((id) => !document.getElementById(id).classList.contains('hidden'), id);
const browser = await launch();
const runs = {
    async desktop() {
        const p = await openPage(browser, { seed: 'bt', width: 960, height: 540 });
        await goTo(p, { trail: 2, f: 0.3 }); const a = await pos(p); await p.keyboard.down('KeyW'); await p.waitForTimeout(1500); await p.keyboard.up('KeyW'); const b = await pos(p); check(dist(a, b) > 1.5, `W moved ${dist(a, b).toFixed(2)} m`);
        check(await p.evaluate(() => { const c = document.getElementById('game-canvas'); c.tabIndex = -1; c.focus(); return getComputedStyle(c).outlineStyle; }) === 'none', 'a focus ring frames the whole view');
        await p.keyboard.down('KeyW'); await p.waitForTimeout(200); await p.evaluate(() => window.dispatchEvent(new Event('blur'))); await p.waitForTimeout(700); const c = await pos(p); await p.waitForTimeout(500); check(dist(c, await pos(p)) < 0.05, 'still walking after the window lost focus'); await p.keyboard.up('KeyW');
        for (const [key, id] of [['KeyM', 'map-panel'], ['Tab', 'journal-panel']]) { await p.keyboard.press(key); await p.waitForTimeout(150); check(await vis(p, id), `${key} opens ${id}`); const x = await pos(p); await p.keyboard.down('KeyW'); await p.waitForTimeout(300); await p.keyboard.up('KeyW'); check(dist(x, await pos(p)) < 0.01, `walked behind ${id}`); await p.keyboard.press(key); await p.waitForTimeout(150); check(!await vis(p, id), `${key} closes ${id}`); }
        await p.keyboard.press('Escape'); await p.waitForTimeout(500); check(await vis(p, 'pause-panel'), 'Escape opens the menu'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(300); check(!await vis(p, 'pause-panel'), 'Escape closes the menu');
        await goTo(p, { bench: 0, hour: 16 }); await p.waitForTimeout(400); await p.keyboard.press('KeyE'); await p.waitForTimeout(6000); const h = await p.evaluate(() => __debugClock.hour); check(h > 16.25 && h < 17.5, `sitting passes time, gently (${h.toFixed(2)})`); await p.keyboard.press('KeyE'); await p.waitForTimeout(100); check(await p.evaluate(() => !__debugPlayer.bench), 'E stands up');
        const it = await p.evaluate(() => { const i = __debugItems.all[3]; __debugTeleport(i.pos[0], i.pos[2]); return i.name; }); await p.waitForTimeout(500); check((await p.textContent('#found-name')) === it, 'a find names itself');
        await goTo(p, { trail: 3 }); await p.evaluate(() => __debugSave.save()); const s = await pos(p), hour = await p.evaluate(() => __debugClock.hour); await p.reload(); await p.waitForFunction(() => !document.getElementById('start-btn').disabled); const r = await pos(p); check(dist(s, r) < 0.5, 'reload resumes in place'); check(Math.abs(await p.evaluate(() => __debugClock.hour) - hour) < 0.3, 'reload keeps the hour'); check(await p.evaluate(() => __debugItems.all[3].collected), 'reload keeps the pack'); check((await p.textContent('#start-btn')) === 'Keep walking', 'title offers to continue');
        return p;
    },
    async phone() {
        const p = await openPage(browser, { seed: 'bt', width: 844, height: 390, touch: true, start: false }); await p.tap('#start-btn'); await p.waitForTimeout(400); await goTo(p, { trail: 2, f: 0.3 });
        const cdp = await p.context().newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }); const a = await pos(p), y0 = await p.evaluate(() => __debugCamera.yaw);
        await T('touchStart', [{ x: 120, y: 280, id: 1 }]); await T('touchMove', [{ x: 120, y: 235, id: 1 }]); await p.waitForTimeout(1200); check(dist(a, await pos(p)) > 1.2, 'the stick walks'); await T('touchStart', [{ x: 120, y: 235, id: 1 }, { x: 600, y: 200, id: 2 }]); await T('touchMove', [{ x: 120, y: 235, id: 1 }, { x: 680, y: 200, id: 2 }]); await p.waitForTimeout(100); check(Math.abs(await p.evaluate(() => __debugCamera.yaw) - y0) > 0.2, 'the right thumb looks'); await T('touchEnd', []); await p.waitForTimeout(500); const b = await pos(p); await p.waitForTimeout(400); check(dist(b, await pos(p)) < 0.05, 'letting go stops');
        for (const [b2, id, c] of [['t-map', 'map-panel', 'map-close'], ['t-journal', 'journal-panel', 'journal-close'], ['t-pause', 'pause-panel', 'pause-resume']]) { await p.tap('#' + b2); await p.waitForTimeout(150); check(await vis(p, id), `${b2} opens`); const q = await p.locator('#' + c).boundingBox(); check(q && q.y >= 0 && q.y + q.height <= 390, `${c} is on screen`); await p.tap('#' + c); await p.waitForTimeout(150); check(!await vis(p, id), `${c} closes`); }
        return p;
    },
    async end() {
        const p = await openPage(browser, { seed: 'bt', width: 800, height: 450 });
        await p.evaluate(() => { for (const i of __debugItems.all) __debugItems._collect(i); }); for (const k of ['library', 'museum']) { await goTo(p, { at: k, lx: 0, lz: 1, in: 1 }); await p.waitForTimeout(300); }
        check(await p.evaluate(() => __debugState.isComplete), 'all home completes'); await goTo(p, { trail: 2, f: 0.3 }); const a = await pos(p); await p.keyboard.down('KeyW'); await p.waitForTimeout(1200); await p.keyboard.up('KeyW'); check(dist(a, await pos(p)) > 1, 'you can walk on afterwards'); await p.keyboard.press('KeyM'); await p.waitForTimeout(100); check(await vis(p, 'map-panel'), 'the map still opens');
        await p.evaluate(() => __debugSave.save()); await p.reload(); await p.waitForFunction(() => !document.getElementById('start-btn').disabled); await p.click('#start-btn'); await p.waitForTimeout(7500); check(!await p.evaluate(() => document.getElementById('found').classList.contains('on')), 'the ending does not replay on load'); return p;
    },
    async oldsave() {
        // A walk saved by v1.4.1: its position is now open sea, but its finds must survive.
        const p = await openPage(browser, { seed: 'bt', width: 480, height: 270, start: false, init: () => { if (!localStorage.getItem('__put')) { localStorage.setItem('__put', '1'); localStorage.setItem('island-walker-save-v1', JSON.stringify({ version: 1, savedAt: Date.now() - 864e5, seedString: 'bt', player: { pos: [290, 1.7, 10], yaw: 1, pitch: 0 }, progress: { collectedIds: ['book_0', 'book_1', 'artifact_2'], booksShelved: 1, artifactsDisplayed: 0, region: 'shore' }, inventory: { entries: [{ id: 'book_1', kind: 'book', name: "The Keeper's Log", region: 'shore', order: 2 }, { id: 'artifact_2', kind: 'artifact', name: 'Shattered Sundial', region: 'ruins', order: 3 }], log: [{ id: 'book_0', kind: 'book', name: 'Tidewrack Almanac', region: 'forest', order: 1 }, { id: 'book_1', kind: 'book', name: "The Keeper's Log", region: 'shore', order: 2 }, { id: 'artifact_2', kind: 'artifact', name: 'Shattered Sundial', region: 'ruins', order: 3 }], nextOrder: 4 }, quests: { completed: ['find-first-item'] }, collections: { shelvedBooks: 1, displayedArtifacts: 0 }, map: { size: 71, cells: [5041], spotted: [], regions: [] } })); } } });
        const s = await p.evaluate(() => ({ h: __debugWorld.h(__debugCamera.pos[0], __debugCamera.pos[2]), carried: __debugInventory.count, shelved: __debugCollections.shelvedBooks.length, got: __debugItems.all.filter((i) => i.collected).length })); check(s.h > 1, `an old save starts on dry land (${s.h.toFixed(1)})`); check(s.carried === 2 && s.shelved === 1 && s.got === 3, `an old save keeps its finds (${JSON.stringify(s)})`); check((await p.textContent('#start-btn')) === 'Keep walking', 'an old save is recognised');
        await p.click('#start-btn'); await p.waitForTimeout(400); const a = await pos(p); await p.keyboard.down('KeyW'); await p.waitForTimeout(1500); await p.keyboard.up('KeyW'); check(dist(a, await pos(p)) > 0.8, 'an old save can walk on'); return p;
    },
    async nostorage() {
        const p = await openPage(browser, { seed: 'bt', width: 640, height: 360, start: false, init: () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); Object.defineProperty(window, 'Worker', { value: undefined }); } });
        check(await p.evaluate(() => __debugRenderer.stats.workers) === 0, 'falls back to one thread'); await p.click('#start-btn'); await p.waitForTimeout(500); await goTo(p, { trail: 2, f: 0.3 }); const a = await pos(p); await p.keyboard.down('KeyW'); await p.waitForTimeout(1500); await p.keyboard.up('KeyW'); check(dist(a, await pos(p)) > 1, 'walks without storage or workers'); return p;
    },
};
await pool(Object.entries(runs).filter(([k]) => !only || only.includes(k)).map(([k, f]) => async () => { try { const p = await f(); check(!p.errors.length, `${k}: console errors ${p.errors.slice(0, 3)}`); console.log('done', k); } catch (e) { check(false, `${k} threw: ${e.message.split('\n')[0]}`); } }), 2);
await browser.close(); console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
