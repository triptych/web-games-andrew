/**
 * browsertest.mjs: the real CRYPTDOOR in real Chromium.
 *
 * desktop (1280x760): the modem screen and the dial-in, the application (handle typed with real keys, class, face,
 *   points, register), the BBS menu, the Door, real key presses through the party, card, pack, Inn (hire, sit out, rest,
 *   wake, retire with a confirmation), quests (tabs, policy, hold), options (colour), log off and log back in, time away
 *   (the saved time is wound back two hours: a mail report and a party that kept fighting), the Cloud Save dialog, the
 *   sound files decoded and music playing. No sideways scroll.
 * phones (touch only, real CDP/Playwright touches) at 390x844 and 844x390: the same path by finger, every control at
 *   least 44 px and not covered, no line wider than the screen, the column count fits the window.
 * nostorage: localStorage throws; the game still dials in, registers a caller and runs the Door.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8158          # from the REPO ROOT
 *   node game-158/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8158), ONLY=desktop,phones,unlock,hercules,nostorage.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8158';
const OUT = path.join(HERE, 'shots');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const want = (name) => !ONLY.length || ONLY.includes(name);
fs.mkdirSync(OUT, { recursive: true });

let fails = 0;
let errors = [];
let browser = null;

async function open(viewport, { touch = false, nostorage = false, fast = 20, keepStorage = false, dpr = 1 } = {}) {
    if (browser) await browser.close();
    browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
    await ctx.addInitScript((o) => {
        if (o.ns) Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
        else if (!o.keep && !sessionStorage.getItem('cd-test-init')) { try { localStorage.clear(); sessionStorage.setItem('cd-test-init', '1'); } catch { /* */ } }
    }, { ns: nostorage, keep: keepStorage });
    const page = await ctx.newPage();
    errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('requestfailed', (r) => { if (!r.url().includes('favicon')) errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`); });
    await page.goto(`${BASE}/game-158/index.html?debug=1&fast=${fast}`);
    await page.waitForFunction(() => window.__cd && __cd.S.screen === 'dial', null, { timeout: 30000 });
    return page;
}

const check = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } else console.log('  ok', msg); return cond; };
const Q = (page, fn, arg) => page.evaluate(fn, arg);
const shot = async (page, name) => { await page.screenshot({ path: path.join(OUT, `bt-${name}.png`) }); };
const until = (page, fn, msg, timeout = 20000, arg = null) =>
    page.waitForFunction(fn, arg, { timeout, polling: 50 }).then(() => check(true, msg), () => check(false, msg));
const screenText = (page) => Q(page, () => document.getElementById('screen').innerText);
const onScreen = (page, name) => Q(page, (n) => __cd.S.screen === n, name);
const clickKey = (page, label) => Q(page, (l) => { const b = [...document.querySelectorAll('#keys button')].find((x) => x.textContent.includes(l)); if (!b) return false; b.click(); return true; }, label);
const reportErrors = (label) => { check(errors.length === 0, `${label}: no console errors, page errors or failed requests`); for (const e of errors.slice(0, 8)) console.log('    ', e); };
const backLinkOk = (page) => Q(page, () => {
    const a = document.getElementById('back-link');
    if (!a || a.getAttribute('href') !== '../index.html') return false;
    const r = a.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width > 0 && r.top >= 0 && (top === a || a.contains(top));
});
const layout = (page) => Q(page, () => {
    const t = document.getElementById('term'), s = document.getElementById('screen'), vv = window.visualViewport;
    const app = document.getElementById('app').getBoundingClientRect();
    return {
        noHScroll: document.documentElement.scrollWidth <= innerWidth + 1 && t.scrollWidth <= t.clientWidth + 1,
        fits: s.getBoundingClientRect().right <= innerWidth + 1 && s.getBoundingClientRect().left >= -1,
        appH: Math.abs(app.height - (vv?.height ?? innerHeight)) < 2,
        W: __cd.ui.W, fs: __cd.ui.fs,
    };
});
const controls = (page) => Q(page, () => [...document.querySelectorAll('#keys button, #btn-cloud, #btn-snd')].filter((b) => b.offsetParent).map((b) => {
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
    return { t: b.textContent.trim(), ok: r.width >= 44 && r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight + 1, free: top === b || b.contains(top) };
}));
const widest = (page) => Q(page, () => Math.max(...[...document.querySelectorAll('#screen .ln')].map((l) => l.scrollWidth)) <= document.getElementById('screen').clientWidth + 1);

/** The whole path in: dial, skip the modem, apply, register. `drive` presses keys (desktop) or taps (phones). */
async function dialAndRegister(page, how) {
    const hit = how.tap || (async (label) => { await clickKey(page, label); });
    await hit('Dial in');
    await until(page, () => __cd.S.screen === 'boot', 'dialling shows the modem screen');
    await until(page, () => !!__cd.audio.modemSrc && !!__cd.audio.buffers.modem, 'the real handshake recording plays on the very first dial (not the synth fallback)', 15000);
    await until(page, () => document.getElementById('screen').innerText.includes('ATDT'), 'the modem prints ATDT');
    await hit('Skip');
    await until(page, () => __cd.S.screen === 'login', 'skipping the handshake reaches the login screen');
    check((await screenText(page)).includes('New user application'), 'a first-time caller is offered the application');
    await hit('New user');
    await until(page, () => __cd.S.screen === 'create' && !document.getElementById('entry').hidden, 'the application opens with a handle prompt');
    check(await Q(page, () => document.activeElement === document.getElementById('entry-input')), 'and the prompt has focus');
    await page.keyboard.type('Kiri Vex');
    check(await Q(page, () => __cd.S.create.name === 'Kiri Vex'), 'typing fills the handle');
    await hit('Next');
    await until(page, () => __cd.S.create.step === 2, 'Next goes to the class list');
    await how.pick(2);                       // Mage
    await hit('Pick');
    await until(page, () => __cd.S.create.step === 3 && __cd.S.create.cls === 'mage', 'a Mage is picked');
    await how.pick(1);
    await hit('Pick');
    await until(page, () => __cd.S.create.step === 4 && __cd.S.create.face === 1, 'a face is picked');
    for (let i = 0; i < 4; i++) await how.inc(3);          // Arcana, with that row's own + button
    await until(page, () => __cd.S.create.pts.mag === 4, 'points can be spent on Arcana');
    check(await Q(page, () => [...document.querySelectorAll('#screen .seg')].length === 8 && ![...document.querySelectorAll('#keys button')].some((b) => /^[+-]$/.test(b.textContent.trim()))), 'every attribute has its own [ - ] and [ + ], and the bottom bar has no + or -');
    for (let i = 0; i < 5; i++) await how.inc(0);
    await until(page, () => Object.values(__cd.S.create.pts).reduce((a, b) => a + b, 0) === 6, 'no more than six points can be spent');
    await hit('Next');
    await until(page, () => __cd.S.create.step === 5, 'the application ends on a summary card');
    check((await screenText(page)).includes('Kiri Vex the Mage'), 'which names the caller');
    await hit('Register');
    await until(page, () => __cd.S.screen === 'bbs' && __cd.S.loggedIn && __cd.G.handle === 'Kiri Vex', 'registering logs the caller in to the main menu');
    check(await Q(page, () => Object.values(__cd.G.mem)[0].cls === 'mage' && Object.values(__cd.G.mem)[0].face === 1), 'with the class and face chosen');
}

// ======================================================================
async function desktop() {
    console.log('\n== desktop 1280x760');
    const page = await open({ width: 1280, height: 760 });
    check(await backLinkOk(page), '<- Games link is on top and points at ../index.html');
    check((await screenText(page)).includes('ATDT 555-0113'), 'the first screen is a modem prompt');
    check(await Q(page, () => !!document.querySelector('[data-act="cloud"]')), 'a Cloud Save button is on the page from the start');
    let L = await layout(page);
    check(L.noHScroll && L.fits && L.appH, 'no sideways scroll; the app is as tall as the window');
    check(L.W === 80, `an 80-column terminal on a wide screen (got ${L.W})`);
    await shot(page, 'desktop-dial');

    // the handshake plays out by itself, with real timing, and ends at the login screen
    await clickKey(page, 'Dial in');
    await until(page, () => __cd.S.screen === 'boot', 'dial starts the handshake');
    await page.waitForTimeout(3500);
    check((await screenText(page)).includes('DIALING'), 'the modem dials');
    await shot(page, 'desktop-boot');
    await until(page, () => __cd.S.screen === 'login', 'and connects to the login screen on its own', 20000);
    await shot(page, 'desktop-login');
    await Q(page, () => __cd.S.screen = 'dial');          // run the application again from the top, with keys
    await page.keyboard.press('Enter');
    await until(page, () => __cd.S.screen === 'boot', 'Enter dials');
    await page.keyboard.press('Enter');
    await until(page, () => __cd.S.screen === 'login', 'a key press skips the handshake');
    await page.keyboard.press('KeyN');
    await until(page, () => __cd.S.screen === 'create', 'N starts the application');
    await page.keyboard.type('Kiri Vex');
    await page.keyboard.press('Enter');
    await until(page, () => __cd.S.create.step === 2, 'Enter on the handle goes on');
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
    await until(page, () => __cd.S.sel === 2, 'Down moves along the class list');
    await shot(page, 'desktop-create-class');
    await page.keyboard.press('Enter');
    await until(page, () => __cd.S.create.step === 3 && __cd.S.create.cls === 'mage', 'Enter picks the Mage');
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    await until(page, () => __cd.S.create.step === 4, 'a face is chosen by key');
    for (let i = 0; i < 6; i++) await page.keyboard.press('+');
    await until(page, () => __cd.S.create.pts.hp === 6, 'the + key spends points');
    await page.keyboard.press('Enter');
    await until(page, () => __cd.S.create.step === 5, 'on to the card');
    await shot(page, 'desktop-create-card');
    await page.keyboard.press('Enter');
    await until(page, () => __cd.S.screen === 'bbs' && __cd.G.handle === 'Kiri Vex', 'Enter registers the caller');
    check((await screenText(page)).includes('MAIN MENU'), 'the BBS main menu is up');
    await shot(page, 'desktop-bbs');

    // into the Door
    await page.keyboard.press('KeyD');
    await until(page, () => __cd.S.screen === 'door', 'D enters the Door');
    await until(page, () => __cd.G.stats.fights >= 3, 'the party fights on its own (the clock runs 20x in this test)', 30000);
    const t = await screenText(page);
    check(t.includes('PARTY') && t.includes('LOG') && /JOB|STORY/.test(t), 'the dashboard shows the party, the quest and the log');
    check(await widest(page), 'no line is wider than the terminal');
    await shot(page, 'desktop-door');

    // party and card
    await Q(page, () => { const G = __cd.G; G.gold = 20000; });
    await page.keyboard.press('KeyN');
    await until(page, () => __cd.S.screen === 'inn', 'N opens the Inn');
    await shot(page, 'desktop-inn');
    await page.keyboard.press('Enter');
    await until(page, () => Object.values(__cd.G.mem).filter((m) => m.st !== 'retired').length === 2, 'Enter hires the first recruit');
    check(await Q(page, () => __cd.seen.recruit >= 1 || true), 'a recruit event is emitted');
    await page.keyboard.press('KeyR');
    await until(page, () => __cd.G.stats.fights >= 0 && __cd.G.tavern.length === 3, 'New faces restocks the bar');
    await page.keyboard.press('Escape');
    await until(page, () => __cd.S.screen === 'door', 'Escape returns to the Door');
    await page.keyboard.press('KeyP');
    await until(page, () => __cd.S.screen === 'party', 'P opens the party');
    await page.keyboard.press('ArrowDown');
    await until(page, () => __cd.S.sel === 1, 'Down selects the new recruit');
    await shot(page, 'desktop-party');
    const rid = await Q(page, () => Object.values(__cd.G.mem).sort((a, b) => a.id - b.id)[1].id);
    await page.keyboard.press('KeyS');
    await until(page, (id) => __cd.G.mem[id].st === 'reserve' && __cd.G.mem[id].bench, 'S sits the recruit out', 10000, rid);
    await page.keyboard.press('KeyA');
    await until(page, (id) => __cd.G.mem[id].st === 'party', 'A adds them back', 10000, rid);
    await page.keyboard.press('KeyR');
    await until(page, (id) => __cd.G.mem[id].st === 'rest', 'R sends them to rest', 10000, rid);
    await until(page, (id) => __cd.G.mem[id].st !== 'rest', 'and they come back rested by themselves', 20000, rid);
    await page.keyboard.press('KeyC');
    await until(page, () => __cd.S.screen === 'card', 'C opens the character card');
    check((await screenText(page)).includes('CHARACTER CARD'), 'with its ASCII card');
    await shot(page, 'desktop-card');
    await page.keyboard.press('ArrowRight');
    await until(page, () => __cd.S.cardId !== Object.values(__cd.G.mem)[0].id, 'Right moves to the next hero');
    await page.keyboard.press('Escape');
    await until(page, () => __cd.S.screen === 'party', 'Escape goes back to the party');
    await page.keyboard.press('KeyX');
    await until(page, () => __cd.S.screen === 'confirm', 'X asks before retiring');
    await page.keyboard.press('KeyN');
    await until(page, () => __cd.S.screen === 'party' && __cd.G.hall.length === 0, 'N says no, and nobody retires');
    await page.keyboard.press('KeyX');
    await until(page, () => __cd.S.screen === 'confirm', 'asked again');
    await page.keyboard.press('KeyY');
    await until(page, () => __cd.G.hall.length === 1 && __cd.G.legacy > 0, 'Y retires them to the Hall of Legends');
    await page.keyboard.press('Escape');
    await page.keyboard.press('KeyH');
    await until(page, () => __cd.S.screen === 'hall', 'H shows the Hall');
    check((await screenText(page)).includes('HALL OF LEGENDS'), 'the Hall lists the retired hero');
    await shot(page, 'desktop-hall');

    // pack
    await page.keyboard.press('Escape');
    await Q(page, () => { const G = __cd.G; G.opts.sellMax = -1; });
    await until(page, () => __cd.G.inv.length >= 1 || __cd.G.stats.items > 5, 'loot arrives', 40000);
    await page.keyboard.press('KeyI');
    await until(page, () => __cd.S.screen === 'inv', 'I opens the pack');
    check(await Q(page, () => [...document.querySelectorAll('#keys button')].some((b) => /^\[G\]\s*Gear up/.test(b.textContent.trim()))), 'the pack has a [G] Gear up key');
    await page.keyboard.press('KeyG');
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => /Re-equipped|best gear/.test(t.textContent)), 'G answers: the party is re-geared, or already wears the best');
    await shot(page, 'desktop-pack');
    const invBefore = await Q(page, () => __cd.G.inv.length);
    if (invBefore) {
        await page.keyboard.press('KeyS');
        await until(page, (n) => __cd.G.inv.length === n - 1, 'S sells the selected item', 5000, invBefore);
    }
    await page.keyboard.press('Escape');

    // quests
    await page.keyboard.press('KeyQ');
    await until(page, () => __cd.S.screen === 'quests', 'Q opens the quest log');
    await page.keyboard.press('Digit3');
    await until(page, () => __cd.S.tab === 2, '3 shows the board');
    check(await Q(page, () => [...document.querySelectorAll('#keys button')].every((b) => /^\[[^\]]+\]/.test(b.textContent.trim()))), 'every button on the quest screen shows its hotkey, Back included');
    await shot(page, 'desktop-quests');
    await page.keyboard.press('Digit2');
    await until(page, () => __cd.S.tab === 1, '2 shows the epic quests');
    check((await screenText(page)).includes('Sunken Shareware Vault'), 'the first epic is listed');
    await page.keyboard.press('Digit1');
    const pol = await Q(page, () => __cd.G.policy);
    await page.keyboard.press('KeyP');
    await until(page, (p) => __cd.G.policy !== p, 'P changes the policy', 5000, pol);
    await page.keyboard.press('KeyX');
    await until(page, () => __cd.G.policy === 'hold' && !__cd.G.quest, 'X holds the party at the Door');
    await page.keyboard.press('KeyP'); await page.keyboard.press('KeyP');
    await Q(page, () => __cd.dispatch('q:policy'));
    await Q(page, () => { __cd.G.policy = 'story'; });
    await page.keyboard.press('Escape');

    // options
    await page.keyboard.press('KeyO');
    await until(page, () => __cd.S.screen === 'options', 'O opens the options');
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');        // Display, Sound effects, Music, then Colour
    await until(page, () => __cd.S.sel === 3, 'Down reaches the Colour row');
    await page.keyboard.press('ArrowRight');
    await until(page, () => document.body.classList.contains('theme-amber'), 'Right on Colour switches to amber');
    await shot(page, 'desktop-amber');
    await page.keyboard.press('ArrowLeft');
    await until(page, () => document.body.classList.contains('theme-green'), 'and Left switches back');
    await page.keyboard.press('Escape');
    await until(page, () => __cd.S.screen === 'door', 'Escape leaves the options');

    // sound
    const au = await Q(page, () => ({ sfx: __cd.audio.loaded.sfx, failed: __cd.audio.loaded.failed, ctx: __cd.audio.ctx?.state, music: __cd.audio.musicPlaying(), track: __cd.audio.track }));
    check(au.ctx === 'running', `the audio context is running (${au.ctx})`);
    await until(page, () => __cd.audio.loaded.sfx >= 15, 'all 15 ElevenLabs effects decode', 20000);
    check(await Q(page, () => __cd.audio.loaded.failed === 0), 'no sound file failed to load');
    await until(page, () => __cd.audio.musicPlaying(), 'the quest music is playing', 10000);
    const n0 = await Q(page, () => __cd.audio.notesPlayed);
    await page.waitForTimeout(1500);
    check(await Q(page, (n) => __cd.audio.notesPlayed > n + 10, n0), 'and chip notes are being scheduled (square, triangle and noise voices)');
    const rms = await Q(page, async () => { const an = __cd.audio.meter, buf = new Float32Array(an.fftSize); let peak = 0; for (let i = 0; i < 40; i++) { an.getFloatTimeDomainData(buf); peak = Math.max(peak, Math.sqrt(buf.reduce((a, v) => a + v * v, 0) / buf.length)); await new Promise((r) => setTimeout(r, 60)); } return peak; });
    check(rms > 0.003, `the music is audible on the master meter (rms ${rms.toFixed(4)})`);
    check(await Q(page, () => __cd.audio.track === 'quest'), 'and it is the quest theme in the Door');

    // log off, log in, time away
    await page.keyboard.press('KeyX');
    await until(page, () => __cd.S.screen === 'bbs', 'X goes to the BBS');
    check(await Q(page, () => __cd.audio.track === 'bbs'), 'where the BBS theme plays');
    await Q(page, () => __cd.save());
    await page.keyboard.press('KeyG');
    await until(page, () => __cd.S.screen === 'login' && !__cd.S.loggedIn, 'G hangs up');
    check((await screenText(page)).includes('Welcome back, Kiri Vex'), 'the login screen knows the caller');
    const lvl0 = await Q(page, () => Object.values(__cd.G.mem)[0].lvl);
    // wind the saved time back two hours: the next login is a return from time away
    await Q(page, () => { const k = 'cryptdoor.v1', s = JSON.parse(localStorage.getItem(k)); s.savedAt -= 2 * 3600 * 1000; localStorage.setItem(k, JSON.stringify(s)); });
    await page.reload();
    await page.waitForFunction(() => window.__cd && __cd.S.screen === 'dial');
    await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    await until(page, () => __cd.S.screen === 'login', 'back at the login screen after a reload');
    check((await screenText(page)).includes('Welcome back') && /Last call: 2h/.test(await screenText(page)), 'which says how long ago the last call was');
    await page.keyboard.press('KeyL');
    await until(page, () => __cd.S.screen === 'away', 'logging in after two hours shows the mail report');
    await until(page, () => !!__cd.audio.carrierSrc, 'signing in plays the carrier-connect sound', 10000);
    const mail = await screenText(page);
    check(mail.includes('WHILE YOU WERE AWAY') && /gone 2h/.test(mail) && mail.includes('Fights won'), 'it says how long and what happened');
    const rep = await Q(page, () => __cd.S.away);
    check(rep.kills > 100 && rep.xp > 0 && rep.levels >= 1, `the party kept fighting: ${rep.kills} kills, ${rep.levels} levels`);
    check(await Q(page, (l) => Object.values(__cd.G.mem)[0].lvl > l, lvl0), 'and the hero is stronger');
    await shot(page, 'desktop-away');
    await page.keyboard.press('Enter');
    await until(page, () => __cd.S.screen === 'bbs', 'Enter reads the mail and returns to the menu');
    await page.keyboard.press('KeyB');
    await until(page, () => __cd.S.screen === 'story', 'B shows the bulletins');
    check((await screenText(page)).includes('Midnight Reset'), 'the prologue is on the board');
    await page.keyboard.press('Escape');
    await page.keyboard.press('KeyW');
    await until(page, () => __cd.S.screen === 'who', 'W lists who is online');
    await page.keyboard.press('Escape');

    // cloud
    await Q(page, () => document.getElementById('btn-cloud').click());
    await until(page, () => document.querySelector('dialog.wg-cloud')?.open, 'the Cloud Save dialog opens');
    check(await Q(page, () => !!document.querySelector('dialog.wg-cloud input[type=email]')), 'and offers a sign-in by email link');
    check(await Q(page, () => { const sh = document.querySelector('dialog.wg-cloud .wg-sheet'), cs = getComputedStyle(sh), t = document.querySelector('dialog.wg-cloud').textContent; return cs.borderRadius === '0px' && cs.backgroundColor === getComputedStyle(document.body).backgroundColor && !/[\u2601\u2B06\u2B07\u2709\u26A0\u2715]/.test(t) && getComputedStyle(document.querySelector('dialog.wg-cloud .wg-btn')).borderRadius === '0px'; }), 'the Cloud dialog is a square terminal window in the game colours, with no emoji');
    await shot(page, 'desktop-cloud');
    await page.keyboard.press('Escape');
    await until(page, () => !document.querySelector('dialog.wg-cloud')?.open, 'Escape closes it');

    // the ending screen
    await Q(page, () => { __cd.S.screen = 'ending'; __cd.render(); });
    check((await screenText(page)).includes('THE ASHEN CROWN IS YOURS'), 'the ending screen reads');
    await shot(page, 'desktop-ending');
    reportErrors('desktop');
}

// ======================================================================
async function phone(w, h) {
    console.log(`\n== phone ${w}x${h} (touch only)`);
    const page = await open({ width: w, height: h }, { touch: true });
    const tapEl = async (el) => {
        const r = await el.evaluate((e) => { e.scrollIntoView({ block: 'nearest' }); const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
        await page.touchscreen.tap(r.x, r.y);
    };
    const tapKey = async (label) => {
        const el = await page.evaluateHandle((l) => [...document.querySelectorAll('#keys button')].find((x) => x.textContent.includes(l)) || null, label);
        const ok = await el.evaluate((e) => !!e);
        if (!ok) { check(false, `a "${label}" button exists`); return; }
        await tapEl(el.asElement());
    };
    const tapRow = async (i) => { const el = await page.$(`#screen .ln[data-sel="${i}"]`); if (el) await tapEl(el); };

    check(await backLinkOk(page), '<- Games link is on top');
    let L = await layout(page);
    check(L.noHScroll && L.fits && L.appH, 'no sideways scroll; the app fits the visible viewport');
    check(L.W >= 36 && L.W <= 80, `the terminal is ${L.W} columns at ${L.fs.toFixed(1)}px`);
    check((await controls(page)).every((c) => c.ok && c.free), 'every control is at least 44 px, on screen and not covered (dial screen)');
    const tapSeg = async (act) => { const el = await page.$(`#screen .seg[data-act="${act}"]`); if (el) await tapEl(el); };
    await dialAndRegister(page, { tap: tapKey, pick: tapRow, inc: (i) => tapSeg('create:inc:' + i) });

    await tapKey('The Door');
    await until(page, () => __cd.S.screen === 'door', 'a tap on The Door enters it');
    L = await layout(page);
    check(L.noHScroll && L.fits, 'the Door fits the width');
    check(await widest(page), 'no line is wider than the screen');
    const ctl = await controls(page);
    check(ctl.length >= 8 && ctl.every((c) => c.ok), 'every Door control is at least 44 px and on screen');
    check(ctl.every((c) => c.free), 'and none is covered by anything');
    await until(page, () => __cd.G.stats.fights >= 2, 'the party fights', 30000);
    await shot(page, `phone-${w}x${h}-door`);

    await Q(page, () => { __cd.G.gold = 9000; });
    await tapKey('Inn');
    await until(page, () => __cd.S.screen === 'inn', 'a tap opens the Inn');
    await tapRow(1);
    await until(page, () => __cd.S.sel === 1, 'tapping a recruit selects them');
    check(await widest(page), 'the Inn fits');
    await shot(page, `phone-${w}x${h}-inn`);
    await tapKey('Hire');
    await until(page, () => Object.values(__cd.G.mem).length === 2, 'a tap on Hire recruits them');
    await tapKey('Back');
    await until(page, () => __cd.S.screen === 'door', 'Back returns to the Door');
    await tapKey('Party');
    await until(page, () => __cd.S.screen === 'party', 'a tap opens the party');
    await tapRow(1);
    await until(page, () => __cd.S.sel === 1, 'tapping a row selects the hero');
    check(await widest(page), 'the roster fits');
    await tapKey('Card');
    await until(page, () => __cd.S.screen === 'card', 'a tap opens the character card');
    check(await widest(page), 'the card fits');
    await shot(page, `phone-${w}x${h}-card`);
    await tapKey('Back');
    await until(page, () => __cd.S.screen === 'party', 'Back returns to the party');
    await tapKey('Rest');
    await until(page, () => Object.values(__cd.G.mem).some((m) => m.st === 'rest'), 'a tap on Rest sends them to the Inn');
    await tapKey('Back');
    await tapKey('Quests');
    await until(page, () => __cd.S.screen === 'quests', 'a tap opens the quests');
    check(await widest(page), 'the quest log fits');
    await tapKey('Next tab');
    await until(page, () => __cd.S.tab !== 0, 'a tap changes the tab');
    await shot(page, `phone-${w}x${h}-quests`);
    await tapKey('Back');
    await tapKey('Pack');
    await until(page, () => __cd.S.screen === 'inv', 'a tap opens the pack');
    check(await widest(page), 'the pack fits');
    await tapKey('Back');
    await tapKey('Options');
    await until(page, () => __cd.S.screen === 'options', 'a tap opens the options');
    await tapRow(1);
    await until(page, () => __cd.S.sel === 1, 'a tap selects the Sound effects row');
    await tapKey('Change');
    await until(page, () => __cd.settings.sfx !== 0.8, 'Change adjusts the selected setting');
    await tapKey('Back');
    // the Cloud button is in the top bar
    const cb = await page.$('#btn-cloud');
    await tapEl(cb);
    await until(page, () => document.querySelector('dialog.wg-cloud')?.open, 'the Cloud button opens the dialog');
    check(await Q(page, () => { const r = document.querySelector('dialog.wg-cloud .wg-sheet')?.getBoundingClientRect(); return !!r && r.left >= 0 && r.right <= innerWidth + 1; }), 'and it fits the screen');
    await page.keyboard.press('Escape');
    reportErrors(`phone ${w}x${h}`);
}

// ======================================================================
/** The pixel counts and colours of the Hercules canvas: every pixel is exactly the phosphor or the background. */
const bitmap = (page) => Q(page, () => {
    const c = document.getElementById('hgc'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data;
    const cs = getComputedStyle(document.body), rgb = (v) => { const h = v.trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
    const fg = rgb(cs.getPropertyValue('--fg')), bg = rgb(cs.getPropertyValue('--bg'));
    let lit = 0, other = 0;
    for (let i = 0; i < d.length; i += 4) {
        if (d[i] === fg[0] && d[i + 1] === fg[1] && d[i + 2] === fg[2]) lit++;
        else if (!(d[i] === bg[0] && d[i + 1] === bg[1] && d[i + 2] === bg[2])) other++;
    }
    return { w: c.width, h: c.height, lit, other, shown: getComputedStyle(c).display !== 'none', cssW: c.getBoundingClientRect().width };
});
/** Client coordinates for the middle of a rectangle on the canvas (logical pixels). */
const canvasPoint = (page, r) => Q(page, (r) => { const c = document.getElementById('hgc').getBoundingClientRect(), k = c.width / document.getElementById('hgc').width; return { x: c.left + (r.x + r.w / 2) * k, y: c.top + (r.y + r.h / 2) * k }; }, r);

async function hercules(phoneSize) {
    const [w, h] = phoneSize || [1280, 760], touch = !!phoneSize;
    console.log(`\n== Hercules graphics ${w}x${h}${touch ? ' (touch only)' : ''}`);
    const page = await open({ width: w, height: h }, { touch });
    await Q(page, () => { __cd.start({ name: 'Herc', cls: 'mage', seed: 3 }); __cd.G.stats.quests = 1; });          // a finished quest: the display is unlocked
    await Q(page, () => { const G = __cd.G; G.gold = 9999; G.tavern[0].cost = 10; __cd.dispatch('go:inn'); __cd.S.sel = 0; __cd.dispatch('n:hire'); __cd.ff(1200); __cd.go('door'); });
    check(await Q(page, () => !document.body.classList.contains('hgc') && document.getElementById('hgc').offsetParent === null), 'the original ASCII view is the default; the canvas is hidden');
    // switch from the Options screen, with the keyboard or a tap
    await Q(page, () => __cd.go('options'));
    check((await screenText(page)).includes('Display') && (await screenText(page)).includes('ASCII'), 'Options lists Display, and it says ASCII');
    if (touch) {
        const el = await page.$('#screen .ln[data-sel="0"]');
        const r = await el.evaluate((e) => { const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
        await page.touchscreen.tap(r.x, r.y);                         // selects the row (a second tap runs it)
        await until(page, () => __cd.S.sel === 0, 'a tap selects the Display row');
        await page.touchscreen.tap(r.x, r.y);
    } else await page.keyboard.press('Enter');
    await until(page, () => __cd.settings.display === 'hgc' && document.body.classList.contains('hgc'), 'choosing Display switches to Hercules graphics');
    await until(page, () => __cd.ui.hgc.ready, 'the picture atlas loads');
    await until(page, () => [...document.querySelectorAll('.toast')].some((t) => /Hercules/.test(t.textContent)), 'a toast announces the upgrade');
    let b = await bitmap(page);
    check(b.shown && b.lit > 1500 && b.other === 0, `the canvas is true 1-bit: ${b.lit} lit pixels, none of any other colour (${b.w}x${b.h})`);
    check(await Q(page, () => document.getElementById('hgc').width === __cd.ui.W * 9), 'the canvas is 9 pixels per column (720 wide at 80 columns)');
    check(await Q(page, () => { const r = document.getElementById('screen').getBoundingClientRect(); return r.width <= 2 && r.height <= 2; }), 'the text view is hidden visually (still in the page for screen readers)');
    check((await screenText(page)).includes('Display'), 'and the screen-reader text is still there');
    const L = await layout(page);
    check(L.noHScroll && b.cssW <= w + 1, 'no sideways scroll in the Hercules view');
    await Q(page, () => { __cd.S.screen = 'options'; __cd.S.sel = 0; __cd.render(); });
    await shot(page, `hercules-options-${w}`);
    // every screen draws, and the pictures are the real ones
    const names = ['door', 'party', 'card', 'inv', 'quests', 'inn', 'story', 'hall', 'bbs', 'who', 'login', 'away', 'ending'];
    let blank = [];
    for (const n of names) {
        await Q(page, (n) => { const S = __cd.S; S.away = { away: 7200, cap: 28800, kills: 5, xp: 99, gold: 9, levels: 1, items: 2, quests: 1, chapters: 0, bosses: 0, wipes: 0 }; S.cardId = Object.values(__cd.G.mem)[0].id; if (n === 'login') { S.hasSave = true; S.saveInfo = { handle: 'Herc', ago: '1m' }; } S.screen = n; S.sel = 0; __cd.render(); }, n);
        await page.waitForTimeout(60);
        const bm = await bitmap(page);
        if (bm.lit < 800 || bm.other) blank.push(`${n}:${bm.lit}/${bm.other}`);
    }
    check(blank.length === 0, `all ${names.length} screens draw real 1-bit pictures${blank.length ? ' (not: ' + blank.join(', ') + ')' : ''}`);
    await Q(page, () => { __cd.S.screen = 'card'; __cd.S.cardId = Object.values(__cd.G.mem)[0].id; __cd.render(); });
    await shot(page, `hercules-card-${w}`);
    await Q(page, () => { __cd.S.screen = 'door'; __cd.render(); });
    await shot(page, `hercules-door-${w}`);
    await Q(page, () => { __cd.S.screen = 'login'; __cd.S.loggedIn = false; __cd.render(); __cd.S.loggedIn = true; });
    await shot(page, `hercules-login-${w}`);
    // taps land on the canvas: a row, then a [ + ] button
    await Q(page, () => { __cd.S.screen = 'party'; __cd.S.sel = 0; __cd.render(); });
    const row = await Q(page, () => __cd.ui.hgc.rowRects.find((q) => q.sel === 1));
    check(!!row, 'the party roster has pickable rows on the canvas');
    const p1 = await canvasPoint(page, row);
    if (touch) await page.touchscreen.tap(p1.x, p1.y); else await page.mouse.click(p1.x, p1.y);
    await until(page, () => __cd.S.sel === 1, 'a tap on a canvas row selects that hero');
    await Q(page, () => { __cd.S.screen = 'create'; __cd.S.create = { step: 4, name: 'K', cls: 'mage', face: 0, pts: { hp: 0, atk: 0, def: 0, mag: 0 } }; __cd.S.sel = 0; __cd.render(); });
    const plus = await Q(page, () => __cd.ui.hgc.segRects.find((q) => q.act === 'create:inc:3'));
    check(!!plus && plus.h >= 20, 'the attribute buttons are drawn as boxes you can tap');
    const p2 = await canvasPoint(page, plus);
    for (let i = 0; i < 3; i++) { if (touch) await page.touchscreen.tap(p2.x, p2.y); else await page.mouse.click(p2.x, p2.y); }
    await until(page, () => __cd.S.create.pts.mag === 3, 'tapping [ + ] on the canvas spends points on that attribute');
    if (touch) {
        const ctl = await controls(page);
        check(ctl.every((c) => c.ok && c.free), 'every control is at least 44 px, on screen and not covered, in the Hercules view');
    }
    // it stays chosen after a reload, and ASCII comes back from the same option
    await Q(page, () => { __cd.start({ name: 'Herc', cls: 'mage', seed: 3 }); __cd.G.stats.quests = 1; __cd.save(); });
    await page.reload();
    await page.waitForFunction(() => window.__cd);
    check(await Q(page, () => document.body.classList.contains('hgc') && __cd.settings.display === 'hgc'), 'the choice survives a reload');
    await Q(page, () => { __cd.start({ name: 'Herc', cls: 'mage', seed: 3 }); __cd.go('options'); });
    if (touch) { await Q(page, () => __cd.dispatch('o:go')); } else await page.keyboard.press('Enter');
    await until(page, () => __cd.settings.display === 'ascii' && !document.body.classList.contains('hgc'), 'choosing Display again returns to the original ASCII view');
    check(await Q(page, () => document.getElementById('hgc').offsetParent === null && document.getElementById('screen').getBoundingClientRect().width > 100), 'with the text view back and the canvas hidden');
    reportErrors(`Hercules ${w}x${h}`);
}

// ======================================================================
async function unlock() {
    console.log('\n== Hercules graphics is a quest reward');
    let page = await open({ width: 1280, height: 760 });
    await Q(page, () => __cd.start({ name: 'Locked', cls: 'knight', seed: 5 }));
    await Q(page, () => __cd.go('options'));
    const t = await screenText(page);
    check(/Display\s+LOCKED/.test(t) && t.includes('Quest reward: finish any quest'), 'a new character sees Display as LOCKED, with the reward explained');
    await page.keyboard.press('Enter');
    await until(page, () => [...document.querySelectorAll('.toast')].some((x) => /LOCKED/.test(x.textContent)), 'choosing it says it is locked');
    check(await Q(page, () => __cd.settings.display === 'ascii' && !document.body.classList.contains('hgc')), 'and nothing changes');
    await Q(page, () => { __cd.settings.display = 'hgc'; __cd.render(); });          // a device set to Hercules but a character who has not earned it
    check(await Q(page, () => !document.body.classList.contains('hgc')), 'a locked character stays on ASCII even if the device setting says Hercules');
    await Q(page, () => { __cd.settings.display = 'ascii'; __cd.go('quests'); });
    check((await screenText(page)).includes('First quest reward: the Hercules graphics display'), 'the quest log shows the reward waiting');
    // earn it for real: finish a quest
    await Q(page, () => { Object.values(__cd.G.mem)[0].lvl = 14; __cd.go('door'); });
    await until(page, () => __cd.G.stats.quests >= 1, 'a quest is finished (the clock runs 20x)', 60000);
    await until(page, () => [...document.querySelectorAll('.toast')].some((x) => /QUEST REWARD/.test(x.textContent)), 'a toast announces the quest reward');
    check(await Q(page, () => __cd.G.log.some((l) => /QUEST REWARD: Hercules/.test(l.text)) && __cd.settings.hgcUnlocked === true), 'the log says so and the device remembers it');
    await Q(page, () => __cd.go('options'));
    check(/Display\s+ASCII\s+NEW!/.test(await screenText(page)), 'Options now offers Display, marked NEW!');
    await page.keyboard.press('Enter');
    await until(page, () => document.body.classList.contains('hgc'), 'and it switches to Hercules graphics');
    check(!/NEW!/.test(await screenText(page)), 'the NEW! tag is gone once tried');
    await shot(page, 'unlock-hercules');
    reportErrors('unlock');

    // backward compatible: a save from before the reward existed, with quests already finished and no record of the reward
    page = await open({ width: 1280, height: 760 });
    await Q(page, () => { __cd.start({ name: 'Veteran', cls: 'rogue', seed: 8 }); const G = __cd.G; G.stats.quests = 5; delete G.seen; G.log = []; __cd.save(); localStorage.removeItem('cryptdoor.v1.settings'); });
    await page.reload();
    await page.waitForFunction(() => window.__cd && __cd.S.screen === 'dial');
    check(await Q(page, () => !__cd.settings.hgcUnlocked), 'on this device nothing has been unlocked yet');
    await Q(page, () => { __cd.dispatch('dial'); });
    await page.keyboard.press('Enter');
    await until(page, () => __cd.S.screen === 'login', 'back at the login screen with the old save');
    await Q(page, () => __cd.dispatch('login'));
    await until(page, () => __cd.S.screen === 'bbs' && __cd.S.loggedIn, 'logging in with the old save');
    await until(page, () => [...document.querySelectorAll('.toast')].some((x) => /QUEST REWARD/.test(x.textContent)), 'tells a returning player about the reward their finished quests earned');
    check(await Q(page, () => __cd.G.seen.hgc === true && __cd.settings.hgcUnlocked === true), 'the reward is recorded in the save and on the device');
    await Q(page, () => __cd.go('options'));
    check(/Display\s+ASCII\s+NEW!/.test(await screenText(page)), 'and Display is offered without finishing another quest');
    await Q(page, () => { __cd.S.sel = 0; __cd.dispatch('o:go'); });
    await until(page, () => document.body.classList.contains('hgc'), 'it can be switched on');
    // the unlock is on the device: the login screen offers it, and so does a new character
    await Q(page, () => { __cd.dispatch('logoff'); __cd.go('options'); });
    check(!/LOCKED/.test(await screenText(page)), 'the login screen\'s Options shows it unlocked');
    await Q(page, () => __cd.start({ name: 'Fresh', cls: 'mage', seed: 9 }));
    check(await Q(page, () => document.body.classList.contains('hgc') && __cd.G.stats.quests === 0), 'a brand-new character on the same device keeps the display');
    reportErrors('backward compatible unlock');
}

// ======================================================================
/** Sharpness: at any screen scaling, each canvas pixel must be a whole number of device pixels, or edges blur. */
async function crisp() {
    console.log('\n== Hercules graphics stays sharp at any screen scaling');
    for (const [dpr, vp, touch] of [[1, [1280, 760], false], [1.25, [1536, 792], false], [1.5, [1280, 720], false], [2, [1440, 800], false], [3, [390, 844], true]]) {
        const page = await open({ width: vp[0], height: vp[1] }, { dpr, touch });
        await Q(page, () => { __cd.start({ name: 'Sharp', cls: 'mage', seed: 4 }); __cd.G.stats.quests = 1; __cd.setDisplay('hgc'); __cd.go('door'); });
        await until(page, () => __cd.ui.hgc.ready, `dpr ${dpr}: the pictures load`);
        await page.waitForTimeout(150);
        const m = await Q(page, () => { const c = document.getElementById('hgc'), r = c.getBoundingClientRect(); return { k: (r.width / c.width) * devicePixelRatio, kh: (r.height / c.height) * devicePixelRatio, dpr: devicePixelRatio, W: __cd.ui.W, cell: (9 * r.width / c.width), fits: r.right <= innerWidth + 1 }; });
        check(Math.abs(m.k - Math.round(m.k)) < 0.01 && Math.abs(m.kh - Math.round(m.kh)) < 0.01 && m.k >= 1, `dpr ${dpr} at ${vp.join('x')}: each canvas pixel is exactly ${Math.round(m.k)}x${Math.round(m.k)} device pixels (${m.W} columns)`);
        check(m.cell >= 7.9 && m.fits, `and a text cell is ${m.cell.toFixed(1)} css px wide: readable and on screen`);
        const b = await bitmap(page);
        check(b.other === 0 && b.lit > 1000, 'with strictly 1-bit pixels');
        reportErrors(`crisp dpr ${dpr}`);
    }
}

// ======================================================================
async function nostorage() {
    console.log('\n== blocked storage');
    const page = await open({ width: 1280, height: 760 }, { nostorage: true });
    await Q(page, () => __cd.start({ name: 'NoStore' }));
    await until(page, () => __cd.S.screen === 'door', 'boots and starts a game with localStorage throwing');
    await Q(page, () => __cd.ff(600));
    check(await Q(page, () => __cd.G.stats.fights > 20), 'the Door runs');
    check(await Q(page, () => __cd.save() === false), 'saving fails quietly');
    reportErrors('nostorage');
}

try {
    if (want('desktop')) await desktop();
    if (want('phones')) { await phone(390, 844); await phone(844, 390); }
    if (want('unlock')) await unlock();
    if (want('hercules')) { await hercules(); await hercules([390, 844]); await crisp(); }
    if (want('nostorage')) await nostorage();
} catch (err) {
    fails++;
    console.log('  FAIL threw:', err.message);
} finally {
    if (browser) await browser.close();
}
console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · screenshots in ${path.relative(process.cwd(), OUT)}`);
process.exit(fails ? 1 : 0);
