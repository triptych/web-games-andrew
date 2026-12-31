/**
 * session.mjs: a game that stays open between commands, for playing it by hand from a shell (or for a reviewing agent).
 *
 *   python3 -m http.server 8201                                  (repo root)
 *   node game-201/dev/session.mjs start desk 1280 720 &          a mouse-and-keyboard player; add `touch` for a phone
 *   node game-201/dev/session.mjs start phone 390 844 touch &    each session has its own name, browser and save
 *   node game-201/dev/session.mjs do desk "await tap('#btn-gates'); await wait(1500); await shot('first')"
 *   node game-201/dev/session.mjs stop desk
 *
 * In `do` you have: page, tap(selector) and tapAt(x, y) (a real click, or a real touch on a phone), key(name), drag(x1, y1, x2, y2),
 * wait(ms), shot(name), film(name, frames, everyMs) (a contact sheet's worth of pictures), text() (what is written on the screen)
 * and fps(ms). `return` prints a value. Pictures go to OUT (default dev/shots). No debug hooks: this is the game players get.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = process.env.OUT || path.join(HERE, 'shots'), [cmd, name, ...rest] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const file = path.join(OUT, `.session-${name}.json`);
if (cmd === 'start') {
    const [w = '1280', h = '720', touch = ''] = rest, port = 9300 + Math.floor(Math.random() * 600);
    const b = await chromium.launch({ args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${port}`] });
    const ctx = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!touch, isMobile: !!touch, deviceScaleFactor: touch ? 2 : 1 });
    const page = await ctx.newPage(), log = [];
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) log.push(m.text()); }); page.on('pageerror', (e) => log.push('PAGE ERROR ' + e.message));
    await page.goto(`${process.env.BASE ?? 'http://127.0.0.1:8201'}/game-201/index.html`);
    const cdp = await ctx.newCDPSession(page);
    const T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const wait = (ms) => page.waitForTimeout(ms), key = (k) => page.keyboard.press(k), shot = async (n) => { const f = path.join(OUT, n + '.png'); await page.screenshot({ path: f }); return f; };
    const tapAt = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    const tap = async (s) => { const l = page.locator(s).filter({ visible: true }).first(); await l.scrollIntoViewIfNeeded({ timeout: 4000 }); const r = await l.boundingBox(); await tapAt(r.x + r.width / 2, r.y + r.height / 2); };
    const drag = async (x1, y1, x2, y2) => { if (touch) { await T('touchStart', x1, y1); for (let i = 1; i <= 10; i++) { await T('touchMove', x1 + (x2 - x1) * i / 10, y1 + (y2 - y1) * i / 10); await wait(16); } await T('touchEnd'); } else { await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x2, y2, { steps: 10 }); await page.mouse.up(); } };
    const film = async (n, k = 8, ms = 120) => { for (let i = 0; i < k; i++) { await shot(`${n}-${String(i).padStart(2, '0')}`); await wait(ms); } }, text = () => page.evaluate(() => document.body.innerText);
    const fps = (ms = 2000) => page.evaluate((ms) => new Promise((d) => { let n = 0, worst = 0, t0 = performance.now(), l = t0; const f = (t) => { n++; worst = Math.max(worst, t - l); l = t; if (t - t0 < ms) requestAnimationFrame(f); else d({ fps: Math.round(n * 1000 / (t - t0)), worstFrameMs: Math.round(worst) }); }; requestAnimationFrame(f); }), ms);
    fs.writeFileSync(file, JSON.stringify({ pid: process.pid }));
    const inbox = file + '.in', outbox = file + '.out'; fs.rmSync(inbox, { force: true });
    console.log(`session ${name} is open`);
    for (;;) {
        await new Promise((r) => setTimeout(r, 60));
        if (!fs.existsSync(inbox)) continue;
        const code = fs.readFileSync(inbox, 'utf8'); fs.rmSync(inbox); let out;
        if (code === 'STOP') { fs.rmSync(file, { force: true }); await b.close(); process.exit(0); }
        try { const f = new (Object.getPrototypeOf(async () => {}).constructor)('page', 'tap', 'tapAt', 'key', 'drag', 'wait', 'shot', 'film', 'text', 'fps', code); out = await f(page, tap, tapAt, key, drag, wait, shot, film, text, fps); } catch (e) { out = 'ERROR ' + e.message; }
        fs.writeFileSync(outbox + '.tmp', (typeof out === 'string' ? out : JSON.stringify(out, null, 1) ?? 'ok') + (log.length ? '\nCONSOLE: ' + log.splice(0).join('\n') : '')); fs.renameSync(outbox + '.tmp', outbox);
    }
} else {
    if (!fs.existsSync(file)) { console.log(`no session called ${name}: start it first`); process.exit(1); }
    fs.rmSync(file + '.in.out', { force: true }); fs.rmSync(file + '.out', { force: true });
    fs.writeFileSync(file + '.tmp', cmd === 'stop' ? 'STOP' : rest.join(' ')); fs.renameSync(file + '.tmp', file + '.in');
    if (cmd !== 'stop') { for (let i = 0; i < 1500 && !fs.existsSync(file + '.out'); i++) await new Promise((r) => setTimeout(r, 60)); console.log(fs.existsSync(file + '.out') ? fs.readFileSync(file + '.out', 'utf8') : 'no answer in 90 s'); }
}
