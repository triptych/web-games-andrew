/**
 * browsertest.mjs — EMBERSPIRE in real Chromium.
 *
 * desktop (1280x760): title with no errors and the ← Games link on top → New Game → the intro story → town and the
 *   daily bonus → the Tavern opens and Escape closes it → the Gate → floor 1 → real keys: 1 attacks (Enter picks a
 *   target) → A turns on auto battle → victory, the 10 s auto-climb countdown climbs to floor 2 by itself, Wait
 *   stops it, and there's no countdown into a mini boss → home in the evening → an evening at the Tavern →
 *   rest → the Forge upgrades a weapon, the Market sells a potion → Save & Quit → Continue restores the game.
 * phones (touch only, real taps) at 390x844 and 844x390: taps through the title and the story, the town fits,
 *   controls ≥ 44 px and on screen, the Gate, a battle command by tap, a target tapped on the canvas, no sideways
 *   scroll.
 * nostorage: localStorage throws; the game still boots and fights.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8126          # from the REPO ROOT
 *   node game-126/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8126), ONLY=desktop,phones,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8126';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({
        executablePath: process.env.PW_CHROMIUM_PATH || undefined,
        args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
    });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: touch, isMobile: touch });
    await ctx.addInitScript((ns) => {
        if (ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else try { if (!sessionStorage.getItem('bt-fresh')) { localStorage.clear(); sessionStorage.setItem('bt-fresh', '1'); } } catch { /* */ }   // a fresh save per run, kept across reloads
        window.confirm = () => true;
    }, nostorage);
    const page = await ctx.newPage();
    await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-126/index.html?debug=1&fast=4`);
    await page.waitForFunction(() => window.__es && __es.mode === 'title', null, { timeout: 60000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 30000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 100 }).then(() => check(true, msg), () => check(false, msg));
const click = (page, sel) => Q(page, (s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel);
const visible = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && !e.closest('[hidden]') && e.getClientRects().length > 0; })()`;
const backLinkOk = (page) => Q(page, () => {
    const a = document.getElementById('back-link');
    if (!a || a.getAttribute('href') !== '../index.html') return false;
    const r = a.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 0 && r.top >= 0 && (top === a || a.contains(top));
});
const noHScroll = (page) => Q(page, () => document.documentElement.scrollWidth <= innerWidth + 1);
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
const inputReady = `(() => { const B = __es.G?.battle; return B && B.phase === 'input' && !__es.busy; })()`;

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280x760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '← Games link is on top and points at ../index.html');
    check(await Q(page, () => document.getElementById('btn-continue').hidden), 'no Continue without a save');
    await shot(page, 'desktop-title');
    await click(page, '#title-menu [data-act="new"]');
    // v1.0.7: New Game asks for a difficulty first; Back returns to the title, Enter takes the focused Standard
    await until(page, visible('#popup [data-k="diff-story"]'), 'New Game asks how hard the tower should be');
    check(await Q(page, () => ['story', 'standard', 'hard'].every((d) => document.querySelector(`#popup [data-k="diff-${d}"]`)) && document.activeElement?.dataset.k === 'diff-standard'), 'Story, Standard and Hard, with Standard focused');
    await shot(page, 'desktop-difficulty');
    await click(page, '#popup [data-k="diff-back"]');
    await until(page, () => document.getElementById('popup').hidden && __es.mode === 'title' && !__es.G, 'Back returns to the title without starting a game');
    await click(page, '#title-menu [data-act="new"]');
    await until(page, visible('#popup [data-k="diff-standard"]'), 'and New Game asks again');
    await page.keyboard.press('Enter');
    await until(page, visible('#scene .dlg'), 'Enter on Standard opens the intro story');
    check(await Q(page, () => __es.G.difficulty === 'standard'), 'on Standard');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Enter');
    await until(page, () => __es.mode === 'town' && !__es.ui.stack.includes('scene'), 'Enter pages through the story into town');
    await until(page, visible('#popup .sheet'), 'the daily bonus greets you');
    check(await Q(page, () => __es.G.daily.streak === 1 && __es.G.gold > 150), 'and pays out');
    await page.keyboard.press('Enter');
    await until(page, () => document.getElementById('popup').hidden, 'Enter closes it');
    await shot(page, 'desktop-town');
    await until(page, () => Object.keys(__es.audio.buffers).length >= 48, 'all 14 ElevenLabs effects and 34 voice lines decode');
    await until(page, () => { const t = __es.audio.tracks.town; return t && !t.paused && t.currentTime > 0.5; }, 'the ElevenLabs town theme is playing', 20000);

    await click(page, '#town [data-place="tavern"]');
    await until(page, visible('#place .npc'), 'the Tavern opens with Old Bram');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('place').hidden && __es.ui.place === null, 'Escape leaves the building');

    // town greetings: by themselves for the first 3 visits, then only on the speaker by the portrait; saved
    await Q(page, () => {
        window.__spoke = [];
        const say = __es.audio.say.bind(__es.audio);
        __es.audio.say = (name, o = {}) => { const r = say(name, o); if (r) window.__spoke.push(name + (o.force ? ':tap' : '')); return r; };
    });
    for (let i = 0; i < 5; i++) {
        await Q(page, () => { __es.audio.lastVoice = -1e9; });   // let each visit speak (no one else is talking)
        await click(page, '#town [data-place="tavern"]');
        await until(page, visible('#place .npc'), `visit ${i + 2} to the Tavern`);
        await click(page, '#place [data-k="back"]');
        await until(page, () => document.getElementById('place').hidden, `and back out (${i + 2})`);
    }
    const plays = await Q(page, () => ({ spoke: window.__spoke.filter((x) => x === 'bram').length, count: __es.ui.settings.greetPlays.bram, saved: JSON.parse(localStorage.getItem('emberspire.v1.settings')).greetPlays.bram }));
    check(plays.count === 3 && plays.saved === 3, `Bram's greeting plays by itself 3 times in all and the count is saved (${JSON.stringify(plays)})`);
    check(plays.spoke <= 3 && plays.spoke >= 2, `and no more than that after the first visit (${plays.spoke} of 5 more visits spoke)`);
    await click(page, '#town [data-place="tavern"]');
    await until(page, visible('#place .npc [data-k="speak"]'), 'a speaker sits by Bram\'s portrait');
    const sz = await Q(page, () => { const r = document.querySelector('#place [data-k="speak"]').getBoundingClientRect(); return r.width >= 36 && r.height >= 36; });
    check(sz, 'and is big enough to tap');
    await click(page, '#place [data-k="speak"]');
    await until(page, () => window.__spoke.includes('bram:tap'), 'tapping it plays the greeting again');
    // v1.0.6: tapping again while he is still talking does nothing (it used to stack a new copy per tap)
    for (let i = 0; i < 6; i++) await page.click('#place [data-k="speak"]', { delay: 20 });
    const taps = await Q(page, () => ({ n: window.__spoke.filter((x) => x === 'bram:tap').length, busy: document.querySelector('#place [data-k="speak"]').classList.contains('playing') }));
    check(taps.n === 1, `six quick taps while Bram is talking add no more voices (${taps.n} in all)`);
    check(taps.busy, 'and the speaker shows that he is talking');
    await until(page, () => !document.querySelector('#place [data-k="speak"]').classList.contains('playing'), 'once he finishes the speaker is ready again', 15000);
    await page.click('#place [data-k="speak"]');
    check(await Q(page, () => window.__spoke.filter((x) => x === 'bram:tap').length === 2), 'and a tap plays him again');
    await shot(page, 'desktop-greeting-speaker');
    await click(page, '#place [data-k="back"]');
    await until(page, () => document.getElementById('place').hidden, 'back to town');
    await Q(page, () => { const sel = document.getElementById('set-greet'); sel.value = 'tap'; sel.dispatchEvent(new Event('change')); __es.audio.lastVoice = -1e9; window.__spoke = []; });
    await click(page, '#town [data-place="forge"]');
    await until(page, visible('#place .npc'), 'with "Only when I tap", the Forge opens');
    check(await Q(page, () => window.__spoke.length === 0 && JSON.parse(localStorage.getItem('emberspire.v1.settings')).greet === 'tap'), 'Hilde stays quiet and the choice is saved');
    await click(page, '#place [data-k="back"]');
    await until(page, () => document.getElementById('place').hidden, 'and back to town');
    await Q(page, () => { const sel = document.getElementById('set-greet'); sel.value = 'few'; sel.dispatchEvent(new Event('change')); });

    await click(page, '#town [data-place="gate"]');
    await until(page, visible('#place [data-k="floor-1"]'), 'the Gate offers floor 1');
    await click(page, '#place [data-k="floor-1"]');
    await until(page, () => __es.mode === 'tower' && __es.G.battle?.floor === 1, 'Climb starts the battle on floor 1');
    check(await Q(page, () => { const c = document.getElementById('stage').getBoundingClientRect(); return c.width > 600 && c.height > 300; }), 'the battle canvas is a good size');
    await until(page, () => { const t = __es.audio.tracks.battle; return t && !t.paused; }, 'the battle theme takes over', 20000);
    await until(page, inputReady, 'the party gets a turn', 60000);
    await shot(page, 'desktop-battle');
    const acts0 = await Q(page, () => __es.G.counters.skills + __es.G.battle.actions);
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(150);
    if (await Q(page, () => __es.ui.bmenu === 'target')) await page.keyboard.press('Enter');
    await until(page, (a) => __es.G.battle.actions > a || __es.G.battle.phase !== 'input', 'pressing 1 attacks (Enter picks the target)', 30000, acts0);
    // v1.0.4: the panel re-renders whenever a turn starts or an animation ends, many times a second at 3x. A click
    // whose press and release straddle one of those re-renders used to be lost (Auto, Climb and the speed seemed dead).
    const pressAcrossRender = async (sel) => {
        const b = await page.locator(sel).boundingBox();
        await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
        await page.mouse.down();
        await Q(page, () => { __es.ui.renderBattle(__es.G, __es.stage); });
        await page.mouse.up();
        await page.waitForTimeout(60);
    };
    const toggles = () => Q(page, () => ({ auto: __es.G.auto, label: document.querySelector('#cmds [data-k="auto"]').textContent, speed: __es.ui.settings.speed, sp: document.querySelector('#cmds [data-k="speed"]').textContent }));
    await pressAcrossRender('#cmds [data-k="auto"]');
    let tg = await toggles();
    check(tg.auto === true && tg.label === 'Auto ON', `a click on Auto lands even when a new turn redraws the panel mid-click (${JSON.stringify(tg)})`);
    await pressAcrossRender('#cmds [data-k="auto"]');
    tg = await toggles();
    check(tg.auto === false && tg.label === 'Auto off', `and so does turning it off again, with the label to match (${JSON.stringify(tg)})`);
    const seen = [];
    for (let i = 0; i < 3; i++) { await pressAcrossRender('#cmds [data-k="speed"]'); seen.push((await toggles()).sp); }
    check(seen.join(' ') === '2x 3x 1x', `the speed button goes 1x → 2x → 3x → back to 1x across redraws (${seen.join(' ')})`);
    await page.keyboard.press('KeyA');
    await until(page, () => __es.G.auto === true, 'A turns on auto battle');
    await until(page, () => ['won', 'lost'].includes(__es.G.battle?.phase) && !__es.busy, 'the battle plays out', 90000);
    await until(page, visible('#victory .sheet'), 'the result screen opens');
    await shot(page, 'desktop-victory');
    const won = await Q(page, () => __es.G.battle.phase === 'won');
    check(won, 'the starting party wins floor 1');
    if (won) {
        // auto battle is on and floor 2 is an ordinary floor: the button counts down from 10 and climbs by itself
        await until(page, () => /\(\d+\)$/.test(document.querySelector('#victory [data-k="next"]')?.textContent || ''), 'with auto battle on, Climb to floor 2 counts down');
        check(await Q(page, () => /\((10|9|8)\)$/.test(document.querySelector('#victory [data-k="next"]').textContent)), 'the countdown starts at 10 seconds');
        await until(page, () => __es.G.battle?.floor === 2 && document.getElementById('victory').hidden, 'at zero it climbs to floor 2 by itself', 30000);
        // Wait stops the countdown
        await Q(page, () => __es.resolve());
        await until(page, visible('#victory [data-k="wait"]'), 'the next victory counts down again, with a Wait button');
        await click(page, '#victory [data-k="wait"]');
        await page.waitForTimeout(3500);   // 3.5 s at fast=4 is 14 s of countdown time: it would have climbed by now
        check(await Q(page, () => __es.G.battle.floor === 2 && !document.getElementById('victory').hidden && !/\(\d+\)$/.test(document.querySelector('#victory [data-k="next"]').textContent)), 'Wait stops it: still on floor 2, no countdown');
        await shot(page, 'desktop-victory-wait');
        // no countdown into a mini boss: win floor 4 and the climb to floor 5 waits for you
        await Q(page, () => { __es.fight(4); __es.G.battle.units.filter((u) => u.side === 'e').forEach((u) => { u.hp = 1; }); __es.resolve(); });
        await until(page, () => __es.G.battle.floor === 4 && __es.G.battle.phase === 'won' && !document.getElementById('victory').hidden, 'floor 4 won (the mini boss is next)');
        await page.waitForTimeout(3500);
        check(await Q(page, () => __es.G.battle.floor === 4 && !/\(\d+\)$/.test(document.querySelector('#victory [data-k="next"]').textContent) && /mini boss waits/.test(document.getElementById('victory').textContent)), 'no countdown into a mini boss, and it says why');
        await shot(page, 'desktop-victory-miniboss');
        check(await Q(page, () => /Stop before bosses/.test(document.getElementById('victory').textContent)), 'it points to the Stop before bosses setting');
        // v1.1.0: Settings › Stop before bosses › Never lets the countdown climb into the mini boss
        check(await Q(page, () => !document.getElementById('row-bossstop').hidden && document.getElementById('set-bossstop').value === 'always'), 'Settings shows Stop before bosses, Always by default');
        await Q(page, () => { const sel = document.getElementById('set-bossstop'); sel.value = 'never'; sel.dispatchEvent(new Event('change')); });
        check(await Q(page, () => __es.G.flags.bossStop === 'never' && JSON.parse(localStorage.getItem('emberspire.v1')).data.flags.bossStop === 'never'), 'changing it changes the game, and it is saved');
        await Q(page, () => { __es.fight(4); __es.G.battle.units.filter((u) => u.side === 'e').forEach((u) => { u.hp = 1; }); __es.resolve(); });
        await until(page, () => __es.G.battle.floor === 4 && __es.G.battle.phase === 'won' && !document.getElementById('victory').hidden, 'floor 4 won again');
        check(await Q(page, () => /\(\d+\)$/.test(document.querySelector('#victory [data-k="next"]').textContent) && !/mini boss waits/.test(document.getElementById('victory').textContent)), 'with Never, the countdown runs into the mini boss');
        await click(page, '#victory [data-k="wait"]');
        await Q(page, () => { const sel = document.getElementById('set-bossstop'); sel.value = 'always'; sel.dispatchEvent(new Event('change')); });
        await until(page, visible('#victory [data-k="home"]'), 'after the fight, the way home');
        await click(page, '#victory [data-k="home"]');
        await until(page, () => __es.mode === 'town' && __es.G.phase === 'evening', 'home again, and it is evening');
    }
    // an evening with Mira
    await click(page, '#town [data-place="tavern"]');
    await until(page, visible('#place [data-k="eve-mira"]'), 'the Tavern offers an evening with Mira');
    await click(page, '#place [data-k="eve-mira"]');
    await until(page, visible('#scene .dlg'), 'the evening scene plays');
    await shot(page, 'desktop-evening');
    await page.keyboard.press('Enter');
    await until(page, () => __es.G.eveningDone && !__es.G.scene, 'Goodnight ends the evening');
    await until(page, visible('#place [data-k="rest"]'), 'rest is offered');
    await click(page, '#place [data-k="rest"]');
    await until(page, () => __es.G.day === 2 && __es.G.phase === 'day', 'resting starts day 2');
    // forge and market by click
    await Q(page, () => { __es.ui.closePlace(__es.G); __es.give(1e5); });
    await click(page, '#town [data-place="forge"]');
    const uid = await Q(page, () => __es.G.heroes.arin.eq.weapon);
    await until(page, visible(`#place [data-k="up-${uid}"]`), 'the Forge lists Arin\'s sword');
    await click(page, `#place [data-k="up-${uid}"]`);
    await until(page, (u) => __es.G.gear[u].plus === 1, 'and upgrades it', 10000, uid);
    await shot(page, 'desktop-forge');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('place').hidden, 'Escape leaves the Forge');
    await click(page, '#town [data-place="market"]');
    const pots = await Q(page, () => __es.G.inv.potion);
    await until(page, visible('#place [data-k="b1-potion"]'), 'the Market sells potions');
    await click(page, '#place [data-k="b1-potion"]');
    await until(page, (p) => __es.G.inv.potion === p + 1, 'buying one', 10000, pots);
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('place').hidden, 'Escape leaves the Market');
    // v1.0.5: Equip best and the auto-equip option on the party screen
    const newSword = await Q(page, () => { const g = __es.G; const uid = 'g' + g.nextUid++; g.gear[uid] = { uid, type: 'sword', lvl: 20, rar: 2, plus: 0, aff: [], u: null, isNew: true }; return uid; });
    await click(page, '#town [data-place="party"]');
    await until(page, visible('#place [data-k="equip-best"]'), 'the party screen has an Equip best button');
    await page.click('#place [data-k="equip-best"]');
    await until(page, (u) => __es.G.heroes.arin.eq.weapon === u && /changed hands/.test(document.getElementById('toasts').textContent), 'Equip best puts the new sword on Arin and says so', 10000, newSword);
    await page.click('#place [data-k="auto-equip"]');
    await until(page, () => __es.G.flags.autoEquip === true && /ON/.test(document.querySelector('#place [data-k="auto-equip"]').textContent), 'the auto-equip option turns on');
    await shot(page, 'desktop-equip-best');
    await page.keyboard.press('Escape');
    await until(page, () => document.getElementById('place').hidden, 'Escape leaves the party screen');
    // save & quit, continue
    const best = await Q(page, () => __es.G.best);
    await click(page, '#btn-menu');
    await until(page, visible('#settings .sheet'), 'the menu opens settings');
    check(await Q(page, () => !document.getElementById('row-diff').hidden && document.getElementById('set-diff').value === 'standard'), 'Settings shows the game\'s difficulty');
    await Q(page, () => { const sel = document.getElementById('set-diff'); sel.value = 'hard'; sel.dispatchEvent(new Event('change')); });
    check(await Q(page, () => __es.G.difficulty === 'hard' && JSON.parse(localStorage.getItem('emberspire.v1')).data.difficulty === 'hard'), 'changing it there changes the game, and it is saved');
    await Q(page, () => { const sel = document.getElementById('set-diff'); sel.value = 'standard'; sel.dispatchEvent(new Event('change')); });
    await click(page, '#set-title');
    await until(page, () => __es.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit returns to the title with Continue');
    await click(page, '#title-menu [data-act="continue"]');
    await until(page, (b) => __es.mode === 'town' && __es.G.best === b && __es.G.day === 2, 'Continue restores the game', 30000, best);
    check(await noHScroll(page), 'no sideways scroll');
    // v1.0.5: reloading mid-battle came back into the fight with the title music still playing
    for (const [floor, theme] of [[3, 'battle'], [10, 'boss']]) {
        await Q(page, (f) => { __es.G.auto = false; __es.G.autoClimb = false; __es.fight(f); __es.save(); }, floor);   // auto off, so a new floor's music can't stand in for the fix
        await page.reload();
        await page.waitForFunction(() => window.__es && __es.mode === 'title', null, { timeout: 60000 });
        await page.click('#title-menu [data-act="continue"]');   // a real click: it is also what unlocks audio
        await until(page, (f) => __es.mode === 'tower' && __es.G.battle?.floor === f, `reloading mid-battle on floor ${floor} and pressing Continue returns to the fight`, 30000, floor);
        await until(page, (t) => { const el = __es.audio.tracks[t]; return __es.audio.current === t && el && !el.paused; }, `and the ${theme} theme plays, not the title music`, 8000, theme);
    }
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}x${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tapSel = async (sel) => {
        const r = await Q(page, (s) => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }, sel);
        if (!r) return false;
        await page.touchscreen.tap(r.x, r.y);
        return true;
    };
    check(await backLinkOk(page), '← Games link is on top');
    await tapSel('#title-menu [data-act="new"]');
    await until(page, visible('#popup [data-k="diff-story"]'), 'a tap on New Game asks for a difficulty');
    check(await noHScroll(page), 'the difficulty choice fits the screen');
    await tapSel('#popup [data-k="diff-story"]');
    await until(page, visible('#scene .dlg'), 'a tap on Story opens the story');
    check(await Q(page, () => __es.G.difficulty === 'story'), 'on Story');
    for (let i = 0; i < 4; i++) { await tapSel('#scene .choices .btn'); await page.waitForTimeout(150); }
    await until(page, () => __es.mode === 'town' && !__es.ui.stack.includes('scene'), 'taps page through the story');
    await until(page, visible('#popup .btn'), 'the daily bonus');
    await tapSel('#popup .btn');
    await until(page, () => document.getElementById('popup').hidden, 'a tap closes it');
    check(await noHScroll(page), 'the town has no sideways scroll');
    const small = await Q(page, () => [...document.querySelectorAll('#town button, #topbar button')].filter((b) => b.getClientRects().length).map((b) => { const r = b.getBoundingClientRect(); return { ok: r.width >= 44 && r.height >= 36 && r.left >= -1 && r.right <= innerWidth + 1, t: b.textContent.slice(0, 20) }; }).filter((x) => !x.ok));
    check(small.length === 0, `town buttons are finger-sized and on screen ${small.length ? JSON.stringify(small) : ''}`);
    await shot(page, `phone-${w}x${h}-town`);
    // v1.0.8: on a phone, a row's buttons took the width and squeezed its description to a word per line
    const squeezed = await Q(page, () => {
        const G = __es.G, ui = __es.ui, out = [];
        G.gold += 1e5; G.inv.ore += 50; G.inv.shard += 9; G.inv.core += 9;
        const tabsOf = { forge: ['worn', 'bag'], market: ['goods', 'gear', 'special', 'sell'], tavern: ['hire'], guild: [null], temple: [null], party: [null], treasury: [null] };
        for (const [place, tabs] of Object.entries(tabsOf)) {
            for (const tab of tabs) {
                if (tab) ui.tab[place] = tab;
                ui.openPlace(G, place);
                for (const it of document.querySelectorAll('#place .item')) {
                    const g = it.querySelector('.grow');
                    if (!g || !it.querySelector('.acts button')) continue;
                    const gw = g.getBoundingClientRect().width;
                    if (gw < Math.min(200, it.getBoundingClientRect().width * 0.6)) out.push(`${place}${tab ? '/' + tab : ''}: ${Math.round(gw)}px for "${g.textContent.slice(0, 24)}"`);
                }
                ui.closePlace(G);
            }
        }
        return out;
    });
    check(squeezed.length === 0, `no shop, forge or menu row squeezes its description on a ${w}px screen ${squeezed.length ? JSON.stringify(squeezed.slice(0, 4)) + ` (${squeezed.length} rows)` : ''}`);
    await tapSel('#town [data-place="gate"]');
    await until(page, visible('#place [data-k="floor-1"]'), 'a tap opens the Gate');
    await tapSel('#place [data-k="floor-1"]');
    await until(page, () => __es.mode === 'tower', 'a tap on Climb starts the battle');
    await until(page, inputReady, 'the party gets a turn', 60000);
    const cmdSizes = await Q(page, () => [...document.querySelectorAll('#cmds button')].map((b) => { const r = b.getBoundingClientRect(); return r.height >= 40 && r.top >= 0 && r.bottom <= innerHeight + 1; }));
    check(cmdSizes.length >= 5 && cmdSizes.every(Boolean), 'battle commands are finger-sized and on screen');
    const actions = await Q(page, () => __es.G.battle.actions);
    await tapSel('#cmds [data-k="c-1"]');
    await page.waitForTimeout(200);
    if (await Q(page, () => __es.ui.bmenu === 'target')) {
        // tap the first target on the canvas itself
        const pt = await Q(page, () => {
            const uid = __es.ui.pending.pool[0];
            const u = __es.stage.units.get(uid);
            const c = document.getElementById('stage').getBoundingClientRect();
            const [, hh] = __es.stage.sizeOf(u);
            return { x: c.left + u.x / 640 * c.width, y: c.top + (u.y - hh / 2) / 360 * c.height };
        });
        await page.touchscreen.tap(pt.x, pt.y);
    }
    await until(page, (a) => __es.G.battle.actions > a || __es.G.battle.phase !== 'input', 'a tapped Attack (and a tapped target) acts', 30000, actions);
    check(await noHScroll(page), 'the battle has no sideways scroll');
    await shot(page, `phone-${w}x${h}-battle`);
    reportErrors(`phone ${w}x${h}`);
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await Q(page, () => __es.start(7));
    await until(page, () => __es.mode === 'town', 'boots into town with localStorage throwing');
    await Q(page, () => { document.querySelector('#popup .btn')?.click(); __es.send({ t: 'enter', floor: 1 }); });
    await until(page, () => __es.mode === 'tower', 'and climbs');
    check(await Q(page, () => __es.save() === false), 'saving fails quietly');
    reportErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844); await phone(844, 390); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
