/**
 * browsertest.mjs: the real game in real Chromium, driven by real keys, clicks and touches.
 *
 * desktop (1280x760): the title and the back link, Enrol by typing, Space and Enter through the story, answers by
 *   digit, Escape menus, the log, skip; a seat, each mini-game by keyboard and by mouse, an evening of each kind, the
 *   market, Settings (Escape with a slider focused), Save & Quit then Continue, slots, the exam to an ending and album.
 * phones (touch only, real CDP touches) at 390x844 and 844x390: the menus, the story, a panel, all four mini-games.
 * dialogs: every sheet at 390x664, 844x390 and 1280x640 with 2000 px of filler keeps its buttons on screen.
 * sound: the recordings load and play, a line is spoken and stopped, Auto waits for the voice, the music loops.
 * nosound: every recording blocked; the code-made sound takes over.
 * nostorage: localStorage throws; the game boots, plays, and says it could not save.
 * Every section fails on any console error, page error or failed request. The sections run side by side, three at a time.
 *
 *   python3 -m http.server 8198          # from the repo root
 *   node game-198/dev/browsertest.mjs    ONLY=desktop,games,exam,phone-portrait,phone-landscape,dialogs,sound,nosound,nostorage   BASE=...
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots'), BASE = process.env.BASE ?? 'http://127.0.0.1:8198';
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
let failed = 0;

class T {
    constructor(name) { this.name = name; this.out = []; this.fails = 0; this.errors = []; }
    async open(viewport, { touch = false, nostorage = false, q = '' } = {}) {
        this.ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
        if (nostorage) await this.ctx.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }));
        const p = this.p = await this.ctx.newPage();
        p.on('console', (m) => { if (m.type() === 'error' && !(this.quiet && /ERR_FAILED/.test(m.text()))) this.errors.push('console: ' + m.text()); });
        p.on('pageerror', (e) => this.errors.push('pageerror: ' + e.message));
        p.on('requestfailed', (r) => { if (r.failure()?.errorText !== 'net::ERR_ABORTED' && !this.quiet) this.errors.push(`failed: ${r.url()} ${r.failure()?.errorText}`); });
        p.on('response', (r) => { if (r.status() >= 400) this.errors.push(`${r.status()} ${r.url()}`); });
        await p.goto(`${BASE}/game-198/index.html?debug=1${q}`);
        await p.waitForFunction(() => window.__ns?.mode === 'title');
        return p;
    }
    ok(c, m) { if (!c) this.fails++; this.out.push(`  ${c ? 'ok' : 'FAIL'} ${m}`); return c; }
    q(fn, a) { return this.p.evaluate(fn, a); }
    until(fn, m, a = null, timeout = 12000) { return this.p.waitForFunction(fn, a, { timeout, polling: 30 }).then(() => this.ok(true, m), () => this.ok(false, m)); }
    at(sel) { return this.q((s) => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); return { x, y, w: r.width, h: r.height, hit: !!t && (t === e || e.contains(t)) }; }, sel); }
    async click(sel) { const r = await this.at(sel); if (!r?.hit) { this.ok(false, `${sel} can be clicked`); return; } await this.p.mouse.click(r.x, r.y); }
    async tap(sel) { const r = await this.at(sel); if (!r?.hit) { this.ok(false, `${sel} can be tapped`); return; } await this.p.touchscreen.tap(r.x, r.y); }
    shot(n) { return this.p.screenshot({ path: path.join(OUT, `bt-${this.name}-${n}.png`) }); }
    /** Go on with real presses until the scene is over. */
    async readOn(press, max = 120) { for (let i = 0; i < max; i++) { const s = await this.q(() => (__ns.G.scene ? (__ns.G.scene.cur?.choice ? 'choice' : 'line') : null)); if (!s) return true; await press(s); await this.p.waitForTimeout(12); } return !(await this.q(() => !!__ns.G.scene)); }
    async done() { this.ok(!this.errors.length, 'no console errors, page errors or failed requests'); this.out.push(...this.errors.slice(0, 6).map((e) => '     ' + e)); await this.ctx.close(); }
}
/** Where a mini-game's parts are, in page pixels. */
const spot = (t, fn, a) => t.q(([f, a]) => { const m = __ns.mini, r = m.c.getBoundingClientRect(), [x, y] = new Function('m', 'a', 'return ' + f)(m, a); return { x: r.x + x, y: r.y + y }; }, [fn, a]);
const begin = (t, skill) => t.q((s) => { __ns.start(5); __ns.until((g) => g.week === 1 && !g.scene && g.phase === 'evening'); __ns.send({ t: 'study', skill: s }); }, skill);
const over = (t, what) => t.until(() => __ns.G.result, `${what} finishes`, null, 60000);

const SECTIONS = {
    async desktop(t) {
        const p = await t.open({ width: 1280, height: 760 });
        const back = await t.at('#back-link'); t.ok(back.hit && await t.q(() => document.getElementById('back-link').getAttribute('href') === '../index.html'), '← Games is on top and goes home');
        t.ok(await t.q(() => document.getElementById('btn-continue').hidden), 'no Continue without a save');
        await t.click('#title-menu [data-act="new"]'); await p.keyboard.type('Wren Ash'); await p.keyboard.press('Enter');
        await t.until(() => __ns.mode === 'game' && __ns.G.scene?.id === 'prologue' && __ns.G.name === 'Wren Ash', 'typing a name and Enter enrols you');
        await p.waitForTimeout(300); const pc = await t.q(() => __ns.G.scene.pc);
        await p.keyboard.press('Space'); await p.keyboard.press('Space');
        await t.until((n) => __ns.G.scene.pc > n, 'Space finishes a line, then goes on', pc);
        await t.click('#dlg-box'); await t.click('#dlg-box'); await t.until((n) => __ns.G.scene.pc > n + 1, 'so does a click', pc);
        await p.keyboard.press('Escape'); await t.until(() => __ns.ui.top() === 'menu', 'Escape opens the menu');
        await p.keyboard.press('Escape'); await t.until(() => !__ns.ui.anyScreen(), 'and closes it');
        await p.keyboard.press('KeyL'); await t.until(() => __ns.ui.top() === 'log' && document.querySelectorAll('#log-list p').length > 1, 'L opens the log'); await p.keyboard.press('Escape');
        await p.waitForTimeout(300);
        let digits = 0; t.ok(await t.readOn(async (s) => { if (s === 'choice') { digits++; await p.keyboard.press('Digit2'); } else await p.keyboard.press('Enter'); }), 'the prologue plays to its end'); t.ok(digits > 0, 'answers can be picked with a digit');
        await p.waitForTimeout(300); await p.keyboard.press('Tab');
        await t.until(() => !__ns.G.scene || __ns.G.scene.id !== 'wk1', 'Tab skips through a scene', null, 15000);
        await t.until(() => __ns.G.phase === 'seat' && !document.getElementById('panel').hidden, 'then the seats');
        await p.waitForTimeout(300); await t.click('#panel .girl:nth-child(2)'); await t.until(() => __ns.G.seat === 'isolde', 'a click picks a seat'); await p.waitForTimeout(300);
        await t.readOn(() => p.keyboard.press('Enter')); await t.until(() => __ns.G.phase === 'task', 'the practical is offered');
        await t.shot('task'); await p.waitForTimeout(300); await p.keyboard.press('Enter'); await t.until(() => __ns.G.mg?.game === 'runes', 'Enter begins it');
        // runes with the keyboard
        for (let g = 0; g < 3; g++) {
            await p.waitForFunction((g) => __ns.G.mg?.i === g && __ns.G.mg.phase === 'draw', g);
            for (const to of await t.q(() => __ns.G.mg.glyphs[__ns.G.mg.i])) {
                const [dx, dy] = await t.q((to) => { const n = __ns.G.mg.size, c = __ns.mini.cur; return [to % n - c % n, Math.floor(to / n) - Math.floor(c / n)]; }, to);
                for (let i = 0; i < Math.abs(dx); i++) await p.keyboard.press(dx > 0 ? 'ArrowRight' : 'ArrowLeft'); for (let i = 0; i < Math.abs(dy); i++) await p.keyboard.press(dy > 0 ? 'ArrowDown' : 'ArrowUp');
                await p.keyboard.press('Space');
            }
        }
        await over(t, 'a glyph drawn with arrows and Space'); t.ok(await t.q(() => __ns.G.result.score > 0.99), 'and every stroke counted');
        await p.waitForTimeout(300); await p.keyboard.press('Enter'); await t.until(() => __ns.G.phase === 'evening', 'Go on leads to the evening');
        // saving
        await p.waitForTimeout(100); const at = await t.q(() => JSON.stringify([__ns.G.week, __ns.G.coins, __ns.G.skill]));
        await p.keyboard.press('Escape'); await t.click('#menu-menu [data-act="settings"]'); await t.until(() => __ns.ui.top() === 'settings', 'Settings opens over the menu');
        await p.focus('#set-music'); await p.keyboard.press('Escape'); await t.until(() => __ns.ui.top() === 'menu', 'Escape closes it with a slider focused');
        await t.click('#menu-menu [data-act="save"]'); await t.click('#slots-list [data-i="1"]'); await t.until(() => !!localStorage.getItem('night-school-for-magic.v1.slot1'), 'saves to a slot');
        await t.click('#menu-menu [data-act="quit"]'); await t.until(() => __ns.mode === 'title' && !document.getElementById('btn-continue').hidden, 'Save & Quit goes to the title');
        await p.reload(); await p.waitForFunction(() => window.__ns?.mode === 'title'); await t.click('#btn-continue');
        await t.until((a) => __ns.mode === 'game' && JSON.stringify([__ns.G.week, __ns.G.coins, __ns.G.skill]) === a && __ns.G.phase === 'evening', 'Continue brings it back after a reload', at);
        // a save made at a choice comes back with the line that led to it, and a portrait that is really there
        await t.q(() => { __ns.start(2); __ns.until((g) => g.scene?.cur?.choice); __ns.save(); }); await p.reload(); await p.waitForFunction(() => window.__ns?.mode === 'title'); await t.click('#btn-continue');
        await t.until(() => /My sister's boy did pottery/.test(document.getElementById('dlg-text').textContent) && document.querySelectorAll('#dlg-choices .btn').length === 2, 'a save at a choice shows the line before it');
        await t.until(() => { const i = document.querySelector('.actor img'); return i?.complete && i.naturalWidth > 200; }, 'and who is speaking');
        await t.q(() => { __ns.start(2); __ns.until('evening'); });
        // an evening: the market, a present, a visit
        await p.waitForTimeout(300); await t.click('#panel [data-open="market"]'); await t.click('#market-body .ware:nth-child(1)'); await t.until(() => __ns.G.bag.saffron === 1, 'buys a present');
        await t.click('#market-body .gives .btn:nth-child(1)'); await t.until(() => __ns.G.known.mari.saffron === 'loved' && __ns.G.evening === 0, 'and gives it'); await t.click('#market [data-close]');
        await p.waitForTimeout(300); await t.click('#panel .girl.mini:nth-child(3)'); await t.until(() => __ns.G.scene?.id === 'hang:tam:1', 'goes to see somebody');
        await p.waitForTimeout(300); await t.readOn((s) => p.keyboard.press(s === 'choice' ? 'Digit1' : 'Enter')); await t.until(() => __ns.G.evening === 1, 'and the evening passes');
        await p.keyboard.press('KeyN'); await t.until(() => __ns.ui.top() === 'notes' && /Ask, pay, thank/.test(document.getElementById('notes-body').textContent), 'N opens the notebook, with the lecture in it'); await p.keyboard.press('Escape');
        t.ok(await t.q(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('app').getBoundingClientRect().height === innerHeight), 'the stage fills the window with no scroll');
        await t.until(() => __ns.audio.playing === 'night', 'music is playing');
    },
    async games(t) {
        const p = await t.open({ width: 1280, height: 760 });
        // the other three mini-games by keyboard and mouse
        await begin(t, 'brew'); await t.q(() => __ns.send({ t: 'start' }));
        for (let i = 0; i < 4; i++) {
            await p.waitForFunction((i) => __ns.G.mg?.i === i && __ns.G.mg.phase === 'pour', i);
            if (i % 2) { const m = await spot(t, '[m.w / 2, m.h / 2]'); await p.mouse.move(m.x, m.y); await p.mouse.down(); } else await p.keyboard.down('Space');
            await p.waitForFunction(() => __ns.G.mg.fill >= __ns.G.mg.pours[__ns.G.mg.i].target - 0.03, null, { polling: 'raf' });
            if (i % 2) await p.mouse.up(); else await p.keyboard.up('Space');
        }
        await over(t, 'pouring by Space and by mouse'); t.ok(await t.q(() => __ns.G.result.score > 0.6), 'and letting go near the line scores');
        await begin(t, 'charm'); await t.q(() => __ns.send({ t: 'start' }));
        // press the real key for each note as it lands
        await t.q(() => { window.__due = new Set(); }); const end = Date.now() + 45000;
        while (Date.now() < end) { const n = await t.q(() => { const m = __ns.G.mg; if (!m || m.done) return -9; const i = m.notes.findIndex((x, i) => !x.hit && !window.__due.has(i) && x.t - m.t < 0.05); if (i < 0) return -1; window.__due.add(i); return m.notes[i].lane; }); if (n === -9) break; if (n >= 0) await p.keyboard.press(['KeyD', 'KeyF', 'KeyJ', 'KeyK'][n]); else await p.waitForTimeout(8); }
        await over(t, 'a charm played on D F J K'); t.ok(await t.q(() => __ns.G.result.score > 0.5 && __ns.seen.note > 8), 'and the notes were caught');
        await begin(t, 'ward'); await t.q(() => __ns.send({ t: 'start' })); await t.until(() => __ns.mini.cs > 0 && __ns.mini.mg === __ns.G.mg, 'the ward is drawn');
        for (let i = 0; i < 16 && await t.q(() => !__ns.G.mg.done); i++) for (let k = 0; k < 4; k++) { if (!await t.q((i) => !__ns.G.mg.done && __ns.G.mg.cells[i] !== __ns.G.mg.solution[i], i)) break; const c = await spot(t, 'm.mid(a)', i); await p.mouse.click(c.x, c.y); }
        await over(t, 'a ward turned by clicking'); t.ok(await t.q(() => __ns.G.result.score > 0.7), 'with every candle lit'); await t.shot('result');
        await begin(t, 'ward'); await t.q(() => __ns.send({ t: 'start' })); await p.waitForTimeout(120); const m0 = await t.q(() => __ns.G.mg.t); await p.keyboard.press('Escape'); await p.waitForTimeout(100); const m1 = await t.q(() => __ns.G.mg.t); await p.waitForTimeout(300);
        t.ok(m1 >= m0 && await t.q((a) => __ns.G.mg.t === a, m1), 'the menu stops the clock'); await p.keyboard.press('Escape'); await t.click('#task-skip'); await t.until(() => __ns.G.result?.score === 0.6, 'a game can be read as a story');
    },
    async exam(t) {
        const p = await t.open({ width: 1280, height: 760 });
        // to the end, by hand from the theory paper
        await t.q(() => { __ns.start(8, 'Bo'); __ns.until('theory', { route: 'tam' }); }); await p.waitForTimeout(300);
        for (let i = 0; i < 5; i++) { const k = await t.q(() => __ns.G.exam.qs[__ns.G.exam.q].order.indexOf(0)); if (i % 2) await p.keyboard.press('Digit' + (k + 1)); else await t.click(`#panel .answers .btn:nth-child(${k + 1})`); await t.until((i) => __ns.G.exam.q === i + 1, `question ${i + 1} answered`, i); }
        t.ok(await t.q(() => __ns.G.exam.right === 5), 'all five right'); t.ok(await t.q(() => { __ns.until((g) => g.phase === 'task' && g.task.skill === 'charm', {}); return !!document.querySelector('.boon'); }), 'a close friend sends luck for her paper');
        await t.q(() => __ns.until('marks')); await t.shot('marks'); await t.q(() => __ns.until('choose')); await p.waitForTimeout(300);
        t.ok(await t.q(() => [...document.querySelectorAll('#panel .girl')].map((b) => b.disabled).join() === 'true,true,false,true'), 'only Tam is close enough to tell');
        await t.click('#panel .girl:nth-child(3)'); await p.waitForTimeout(300); t.ok(await t.readOn(() => p.keyboard.press('Enter')), 'she says yes'); await t.until(() => __ns.G.phase === 'job', 'then the envelope'); await p.waitForTimeout(300);
        await t.click('#panel .jobs .btn'); await t.until(() => __ns.G.over && document.querySelector('.p-end h2')?.textContent === 'Holding the Hat', 'and the ending'); await t.until(() => document.getElementById('cg').classList.contains('on') && /end-tam/.test(document.querySelector('#cg .pic').style.backgroundImage), 'over her painting'); await p.waitForTimeout(400); await t.shot('end');
        await p.waitForTimeout(300); await t.click('#panel [data-open="album"]'); await t.until(() => document.querySelectorAll('.album .got').length === 1, 'which is in the album'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); await t.click('#end-again'); await t.until(() => __ns.mode === 'title', 'and back to the title');
        t.ok(await t.q(() => document.getElementById('btn-continue').hidden), 'a finished term is not continued');
    },
    async 'phone-portrait'(t) { await phone(t, 390, 844); }, async 'phone-landscape'(t) { await phone(t, 844, 390); },
    async dialogs(t) {
        const p = await t.open({ width: 390, height: 664 }, { touch: true });
        await t.q(() => { __ns.start(3); __ns.until((g) => g.week === 5 && g.phase === 'evening'); __ns.ui.openMarket(__ns.G); __ns.ui.closeTop(); __ns.ui.openNotes(__ns.G); __ns.ui.closeTop(); });
        for (const [w, h] of [[390, 664], [844, 390], [1280, 640]]) {
            await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(80);
            const bad = await t.q(() => { const out = []; for (const id of ['newgame', 'howto', 'settings', 'slots', 'album', 'log', 'notes', 'market']) { __ns.ui.openScreen(id); const s = document.getElementById(id), b = s.querySelector('.body'), f = document.createElement('div'); f.style.height = '2000px'; b.appendChild(f); for (const top of [0, 1e6]) { b.scrollTop = top; const x = s.querySelector('[data-close]').getBoundingClientRect(), hit = document.elementFromPoint(x.x + x.width / 2, x.y + x.height / 2); if (!hit?.closest?.('[data-close]') || x.bottom > innerHeight || x.height < 44) out.push(id + (top ? ' scrolled' : '')); } if (s.querySelector('.sheet').scrollWidth > s.querySelector('.sheet').clientWidth) out.push(id + ' sideways'); f.remove(); __ns.ui.closeScreen(id); } return out; });
            t.ok(!bad.length, `${w}×${h}: every sheet keeps its way out on screen ${bad.join(', ')}`);
            const over = await t.q(() => { const c = document.querySelector('#panel .card').getBoundingClientRect(); return c.bottom <= innerHeight && c.top >= 40 && c.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }); t.ok(over, `${w}×${h}: the evening card fits`);
        }
    },
    async sound(t) {
        const p = await t.open({ width: 1280, height: 760 });
        await p.mouse.click(1000, 300); await t.until(() => __ns.audio.recorded && __ns.audio.playing === 'title', 'a first click starts the recorded title music, and every effect decodes');
        await t.q(() => { __ns.start(3); __ns.until((g) => g.scene?.id === 'wk1' && g.scene.cur?.who === 'mari'); }); await t.until(() => __ns.audio.speaking && __ns.audio.voice.currentTime > 0.1 && __ns.audio.key.startsWith('mari-'), 'Mari speaks her line');
        const said = await t.q(() => __ns.audio.played.voice); await p.waitForTimeout(300); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await t.until((n) => __ns.G.scene.cur.who !== 'mari' && !__ns.audio.key?.startsWith('mari-'), 'going on stops her', said);
        await t.q(() => { __ns.until((g) => g.scene?.cur?.who === 'n'); }); await t.until(() => !__ns.audio.speaking, 'the narration is not spoken');
        // auto waits for the voice, then goes on by itself
        await t.q(() => { __ns.start(3); __ns.until((g) => g.scene?.id === 'wk1' && g.scene.cur?.who === 'tam'); }); const pc = await t.q(() => __ns.G.scene.pc), t0 = Date.now(); await t.click('[data-vn="auto"]'); await t.until((n) => __ns.G.scene?.pc !== n, 'Auto goes on when she has finished', pc, 20000); t.ok(Date.now() - t0 > 2500, `and not before (${((Date.now() - t0) / 1000).toFixed(1)} s)`); await t.click('[data-vn="auto"]');
        // the loop, twice round: played fast, because the plain test server cannot seek
        for (const round of ['once', 'twice']) { const i = await t.q(() => { const T = __ns.audio.track; T.els[T.i].playbackRate = 12; return T.i; }); await t.until((i) => { const T = __ns.audio.track; return T.i !== i && !T.els[T.i].paused && T.els[T.i].currentTime > 0.3 && T.els[T.i].currentTime < 40; }, `the music comes round again (${round})`, i, 20000); }
        // the voice slider at nothing means nobody speaks
        await t.q(() => { const e = document.getElementById('set-voice'); e.value = 0; e.dispatchEvent(new Event('change')); __ns.start(4); __ns.until((g) => g.scene?.id === 'wk1' && g.scene.cur?.who === 'isolde'); }); t.ok(await t.q(() => !__ns.audio.speaking), 'voices can be turned off');
        // pouring is one sound held, and it ends with the pour
        await begin(t, 'brew'); await t.q(() => __ns.send({ t: 'start' })); await p.waitForTimeout(100); await p.keyboard.down('Space'); await t.until(() => !!__ns.audio.stream, 'pouring sounds while Space is held'); await p.keyboard.up('Space'); await t.until(() => !__ns.audio.stream, 'and stops');
    },
    async nosound(t) {
        // every recording blocked: the code-made music and effects take over
        t.quiet = true; const p = await t.open({ width: 1280, height: 760 }); await p.route('**/audio/**', (r) => r.abort());
        await p.mouse.click(1000, 300); await t.until(() => !!__ns.audio.synth?.piece && __ns.audio.playing === 'title', 'with no recordings the synth plays the title');
        await t.q(() => { __ns.start(3); __ns.until((g) => g.scene?.id === 'wk1' && g.scene.cur?.who === 'mari'); __ns.audio.sfx('win'); __ns.audio.sfx('note', { lane: 1, q: 2 }); }); await t.until(() => __ns.audio.synth.piece && __ns.audio.dead.has(__ns.audio.want) && __ns.audio.want !== 'title' && !__ns.audio.speaking, 'and the game goes on, unvoiced');
    },
    async nostorage(t) {
        const p = await t.open({ width: 1280, height: 760 }, { nostorage: true });
        await t.click('#title-menu [data-act="new"]'); await t.click('#ng-go'); await t.until(() => __ns.G?.scene?.id === 'prologue', 'enrols with storage blocked');
        t.ok(await t.q(() => { __ns.until('evening'); return __ns.save() === false && __ns.G.week === 1; }), 'plays, and saving fails quietly');
    },
};

async function phone(t, w, h) {
    const p = await t.open({ width: w, height: h }, { touch: true }), cdp = await t.ctx.newCDPSession(p);
    const touch = (type, x, y, id = 1) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id }] });
    await t.tap('#title-menu [data-act="new"]'); await t.tap('#ng-go'); await t.until(() => __ns.G?.scene?.id === 'prologue', 'taps enrol you'); await p.waitForTimeout(300);
    const pc = await t.q(() => __ns.G.scene.pc); await t.tap('#dlg-box'); await t.tap('#dlg-box'); await t.until((n) => __ns.G.scene.pc > n, 'taps read on', pc);
    await t.q(() => { __ns.until((g) => g.scene?.cur?.choice); }); await p.waitForTimeout(80); await t.shot('choice'); await t.tap('#dlg-choices .btn:last-child'); await t.until(() => !__ns.G.scene?.cur?.choice, 'a tap answers');
    // the longest lines still fit under the top of the screen
    const tall = await t.q(() => { let worst = 0; const e = document.getElementById('dlg-text'), keep = e.innerHTML; for (const s of ['x'.repeat(0) + 'She is crying and laughing and gold all down one side, and the birds go before it, just as she told you, and nobody says a word about it for quite some time. '.repeat(2)]) { e.innerHTML = s; worst = Math.max(worst, document.getElementById('dlg').getBoundingClientRect().height); } e.innerHTML = keep; return worst / innerHeight; }); t.ok(tall < 0.62, `the longest line leaves room for a face (${Math.round(tall * 100)}%)`);
    await t.tap('#btn-menu'); await t.until(() => __ns.ui.top() === 'menu', 'the menu button opens the menu'); await p.waitForTimeout(150); t.ok(await t.q(() => __ns.ui.top() === 'menu'), 'and it stays open when the finger lifts'); await t.tap('#menu-menu [data-act="resume"]');
    await t.q(() => __ns.until('seat')); await p.waitForTimeout(300); await t.tap('#panel .girl:nth-child(4)'); await t.until(() => __ns.G.seat === 'odette', 'a tap picks a seat');
    const small = await t.q(() => { __ns.until('evening'); return [...document.querySelectorAll('#panel button, #hud button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).map((b) => b.textContent.trim().slice(0, 20)); }); t.ok(!small.length, `every button is finger-sized ${small.join()}`); await t.shot('evening');
    t.ok(await t.q(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scroll');
    // runes: one long drag per glyph
    await begin(t, 'runes'); await p.waitForTimeout(300); await t.tap('#panel .foot .primary'); await t.until(() => __ns.G.mg?.game === 'runes', 'a tap begins the runes');
    for (let g = 0; g < 3; g++) { await p.waitForFunction((g) => __ns.G.mg?.i === g && __ns.G.mg.phase === 'draw', g); const path = await t.q(() => __ns.G.mg.glyphs[__ns.G.mg.i]); let prev = null; for (const d of path) { const s = await spot(t, 'm.dot(a)', d); if (!prev) await touch('touchStart', s.x, s.y); else for (let k = 1; k <= 4; k++) await touch('touchMove', prev.x + (s.x - prev.x) * k / 4, prev.y + (s.y - prev.y) * k / 4); prev = s; } await touch('touchEnd'); }
    await over(t, 'glyphs drawn with a finger'); t.ok(await t.q(() => __ns.G.result.score > 0.9), 'and read as drawn');
    await begin(t, 'brew'); await t.q(() => __ns.send({ t: 'start' })); await p.waitForTimeout(150); const b = await spot(t, '[m.w / 2, m.h / 2]');
    for (let i = 0; i < 4; i++) { await p.waitForFunction((i) => __ns.G.mg?.i === i && __ns.G.mg.phase === 'pour', i); await touch('touchStart', b.x, b.y); await p.waitForFunction(() => __ns.G.mg.fill >= __ns.G.mg.pours[__ns.G.mg.i].target - 0.03, null, { polling: 'raf' }); if (i === 1) await t.shot('brew'); await touch('touchEnd'); }
    await over(t, 'a held finger pours'); t.ok(await t.q(() => __ns.G.mg.marks.length === 4 && __ns.G.mg.marks[0] > 0.3), 'and lifting it stops');
    await begin(t, 'ward'); await t.q(() => __ns.send({ t: 'start' })); await p.waitForTimeout(150);
    for (let i = 0; i < 16 && await t.q(() => !__ns.G.mg.done); i++) for (let k = 0; k < 4; k++) { if (!await t.q((i) => !__ns.G.mg.done && __ns.G.mg.cells[i] !== __ns.G.mg.solution[i], i)) break; const c = await spot(t, 'm.mid(a)', i); await p.touchscreen.tap(c.x, c.y); }
    await over(t, 'tapped tiles turn'); t.ok(await t.q(() => __ns.G.mg.lit.length === __ns.G.mg.candles.length), 'the one you touched, every time');
    await begin(t, 'charm'); await t.q(() => __ns.send({ t: 'start' })); await p.waitForTimeout(150); const lanes = []; for (let l = 0; l < 4; l++) lanes.push(await spot(t, '[m.bx + (a + .5) * m.lw, m.lineY]', l));
    const n0 = await t.q(() => __ns.seen.pluck || 0); for (const l of lanes) await p.touchscreen.tap(l.x, l.y); await t.until((n) => (__ns.seen.pluck || 0) >= n + 4, 'each string answers a tap', n0); await t.shot('charm');
}

// the longest first, so that no lane is left with a long one at the end
const ORDER = ['games', 'phone-portrait', 'phone-landscape', 'desktop', 'sound'];
const jobs = Object.entries(SECTIONS).sort(([a], [b]) => (ORDER.indexOf(a) + 1 || 9) - (ORDER.indexOf(b) + 1 || 9)).filter(([n]) => !ONLY.length || ONLY.includes(n));
await Promise.all([0, 1, 2].map(async () => {
    while (jobs.length) {
        const [name, fn] = jobs.shift(), t = new T(name), t0 = Date.now();
        try { await fn(t); } catch (e) { t.ok(false, 'threw: ' + e.message.split('\n')[0]); }
        await t.done().catch(() => {}); failed += t.fails;
        console.log(`\n== ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s)\n${(process.env.VERBOSE ? t.out : t.out.filter((l) => !l.startsWith('  ok'))).join('\n') || `  ${t.out.length} checks ok`}`);
    }
}));
await browser.close();
console.log(`\n${failed ? failed + ' FAILED' : 'all passed'} · screenshots in game-198/dev/shots`);
process.exit(failed ? 1 : 0);
