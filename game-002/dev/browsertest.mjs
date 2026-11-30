// Gemcore in a real browser. Serves the repo from disk through Playwright's request routing (no server process),
// plays the game the way a person would (clicks, swipes, taps) and takes screenshots.
//
//   node game-002/dev/browsertest.mjs                  run everything (desktop and a touch-only phone)
//   SHOTS=/some/dir node game-002/dev/browsertest.mjs  where the screenshots go (default game-002/dev/shots)
//   VIEWS=phone node ...                               one view only
//
// Needs `playwright` (global is fine: link it with `mkdir -p dev/node_modules && ln -s "$(npm root -g)/playwright" dev/node_modules/playwright`).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const require = createRequire(import.meta.url);
let chromium, devices;
try { ({ chromium, devices } = require('playwright')); } catch { ({ chromium, devices } = require(path.join(root, 'dev', 'node_modules', 'playwright'))); }

const SHOTS = process.env.SHOTS || path.join(here, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const HOST = 'http://gemcore.test';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml' };

let failures = 0;
const fail = (m) => { failures++; console.error('FAIL', m); };
const ok = (m) => console.log('ok  ', m);

async function newPage(browser, view, opts = {}) {
  const ctx = await browser.newContext(view === 'phone'
    ? { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }
    : { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await ctx.route(`${HOST}/**`, (route) => {
    const u = new URL(route.request().url());
    let p = path.join(root, decodeURIComponent(u.pathname));
    if (p.endsWith(path.sep)) p += 'index.html';
    if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return route.fulfill({ status: 404, body: 'not found' });
    route.fulfill({ status: 200, contentType: TYPES[path.extname(p)] || 'application/octet-stream', body: fs.readFileSync(p) });
  });
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  if (opts.noStorage) await ctx.addInitScript(() => { const boom = () => { throw new DOMException('blocked', 'SecurityError'); }; Object.defineProperty(window, 'localStorage', { get: boom }); });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(HOST)) errors.push(`${r.status()} ${r.url()}`); });
  return { ctx, page, errors };
}

const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name + '.png') });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The board's pixel position of a cell, in the page. */
async function cellPoint(page, x, y) {
  return page.evaluate(([x, y]) => { const r = document.querySelector('#board').getBoundingClientRect(); return { x: r.left + (x + 0.5) * r.width / 8, y: r.top + (y + 0.5) * r.height / 8 }; }, [x, y]);
}
async function waitIdle(page, timeout = 15000) {
  await page.waitForFunction(() => { const c = window.__gemcore?.cur; return c && (c.st.status !== 'play' || document.querySelector('#board') && !document.querySelector('.overlay') && true); }, null, { timeout });
  await sleep(120);
}
/** Swap the hinted pair with a real pointer swipe (mouse) or touch drag. */
async function playHint(page, touch) {
  const h = await page.evaluate(() => { const g = window.__gemcore; return g.cur ? g.findHint ? null : null : null; });
  void h;
  const pair = await page.evaluate(async () => {
    const m = await import('/game-002/js/sim.js');
    const c = window.__gemcore.cur;
    const hint = m.findHint(c.st, Math.random);
    return hint ? { a: hint.a, b: hint.b } : null;
  });
  if (!pair) return false;
  const a = await cellPoint(page, pair.a.x, pair.a.y), b = await cellPoint(page, pair.b.x, pair.b.y);
  if (touch) {
    // a one-finger swipe through the page's pointer events
    await page.evaluate(async ([a, b]) => {
      const el = document.querySelector('#board');
      const ev = (type, p) => el.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true }));
      ev('pointerdown', a);
      for (let i = 1; i <= 4; i++) { ev('pointermove', { x: a.x + (b.x - a.x) * i / 4, y: a.y + (b.y - a.y) * i / 4 }); await new Promise((r) => setTimeout(r, 16)); }
      ev('pointerup', b);
    }, [a, b]);
  } else {
    await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 3 }); await page.mouse.move(b.x, b.y, { steps: 3 }); await page.mouse.up();
  }
  return true;
}
async function movesLeft(page) { return page.evaluate(() => window.__gemcore.cur.st.moves); }
async function waitMoveDone(page, before) {
  // the controller says it is idle again (or the level is over) and the move was counted
  await page.waitForFunction((b) => { const g = window.__gemcore; return g.cur && (g.cur.st.moves < b || g.cur.st.status !== 'play') && (!g.busy || g.cur.st.status !== 'play'); }, before, { timeout: 30000 }).catch(() => {});
  await sleep(250);
}

async function run(view) {
  const browser = await chromium.launch();
  const touch = view === 'phone';
  console.log(`\n=== ${view} ===`);
  let { ctx, page, errors } = await newPage(browser, view);

  // ---- title
  await page.goto(`${HOST}/game-002/index.html`, { waitUntil: 'networkidle' });
  await sleep(500);
  await shot(page, `${view}-1-title`);
  (await page.locator('#btn-play').isVisible()) ? ok('title shows Play') : fail('no Play button');
  const back = await page.evaluate(() => { const a = document.querySelector('#back-link'); const r = a.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.right <= innerWidth; });
  back ? ok('Games link on screen') : fail('Games link off screen');

  // ---- the gift calendar greets a first visit
  await sleep(900);
  (await page.locator('.modal').count()) ? ok('gift calendar offered on the first visit') : fail('no gift modal');
  await shot(page, `${view}-2-gifts`);
  await page.locator('#q-gift').click();
  await sleep(300);
  await page.keyboard.press('Escape');

  // ---- play level 1
  await page.locator('#btn-play').click();
  await page.waitForSelector('#m-play');
  await sleep(500);
  await shot(page, `${view}-3-intro`);
  await page.locator('#m-play').click();
  await page.waitForSelector('#game:not([hidden])');
  await sleep(1600);
  await shot(page, `${view}-4-board`);
  const w0 = await page.evaluate(() => { const r = document.querySelector('#board').getBoundingClientRect(); return { w: r.width, h: r.height, sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight }; });
  (Math.abs(w0.w - w0.h) < 2) ? ok(`board square ${Math.round(w0.w)}px`) : fail(`board not square ${w0.w}x${w0.h}`);
  (w0.sw <= w0.iw + 1) ? ok('no sideways scroll') : fail(`page scrolls sideways (${w0.sw} > ${w0.iw})`);
  (w0.sh <= w0.ih + 1) ? ok('the game screen fits the window, no scrolling') : fail(`the game screen scrolls (${w0.sh} > ${w0.ih})`);

  let moves = await movesLeft(page);
  for (let i = 0; i < 6; i++) {
    const before = await movesLeft(page);
    if (!(await playHint(page, touch))) break;
    await waitMoveDone(page, before);
    if (i === 1) await shot(page, `${view}-5-mid`);
  }
  const after = await movesLeft(page);
  (after < moves) ? ok(`played moves (${moves} -> ${after})`) : fail('no move was made');
  const score = await page.evaluate(() => window.__gemcore.cur.st.score);
  (score > 0) ? ok(`score ${score}`) : fail('score stayed 0');
  const hudScore = await page.locator('#score').textContent();
  (hudScore.replace(/\D/g, '') !== '0') ? ok(`HUD score ${hudScore}`) : fail('HUD score not updated');

  // ---- hover juice (desktop) and a hammer
  if (!touch) {
    const p = await cellPoint(page, 3, 3);
    await page.mouse.move(p.x, p.y);
    await sleep(250);
    await shot(page, `${view}-6-hover`);
    const cur = await page.evaluate(() => getComputedStyle(document.querySelector('#board')).cursor);
    (cur === 'pointer') ? ok('cursor is a pointer over a gem') : fail(`cursor over a gem is ${cur}`);
  }
  await page.locator('.booster[data-b="hammer"]').click();
  const armed = await page.evaluate(() => document.querySelector('.booster.armed')?.dataset.b);
  (armed === 'hammer') ? ok('hammer arms') : fail('hammer did not arm');
  const hp = await cellPoint(page, 4, 4);
  const g4 = await page.evaluate(() => window.__gemcore.sv.boosters.hammer);
  if (touch) await page.touchscreen.tap(hp.x, hp.y); else await page.mouse.click(hp.x, hp.y);
  await sleep(2200);
  const g5 = await page.evaluate(() => window.__gemcore.sv.boosters.hammer);
  (g5 === g4 - 1) ? ok('hammer used and counted') : fail(`hammer count ${g4} -> ${g5}`);
  await shot(page, `${view}-7-after-hammer`);

  // ---- pause, quests, shop, settings
  await page.locator('#btn-pause').click();
  await sleep(300);
  await shot(page, `${view}-8-pause`);
  await page.locator('#p-quests').click();
  await sleep(300);
  await shot(page, `${view}-9-quests`);
  const claimable = await page.locator('.quest').count();
  (claimable === 3) ? ok('three daily quests') : fail(`daily quests: ${claimable}`);
  await page.locator('[data-tab="weekly"]').click();
  (await page.locator('.quest').count() === 3) ? ok('three weekly quests') : fail('weekly quests');
  await shot(page, `${view}-10-weekly`);
  await page.keyboard.press('Escape'); await sleep(200);
  (await page.locator('#p-resume').count()) ? ok('closing quests returns to pause') : fail('did not return to pause');
  await page.locator('#p-shop').click(); await sleep(200);
  await shot(page, `${view}-11-shop`);
  await page.keyboard.press('Escape'); await sleep(200);
  await page.locator('#p-settings').click(); await sleep(200);
  await shot(page, `${view}-12-settings`);
  await page.keyboard.press('Escape'); await sleep(200);
  await page.locator('#p-resume').click(); await sleep(200);

  // ---- play on until the level ends
  let guard = 0;
  while (guard++ < 60) {
    const s = await page.evaluate(() => window.__gemcore.cur?.st.status);
    if (s !== 'play') break;
    const before = await movesLeft(page);
    if (!(await playHint(page, touch))) break;
    await waitMoveDone(page, before);
  }
  await page.waitForSelector('.modal .big-stars, .modal h2', { timeout: 20000 }).catch(() => {});
  await sleep(2400);
  await shot(page, `${view}-13-result`);
  const result = await page.locator('.modal h2').first().textContent().catch(() => '');
  (/complete|moves/i.test(result)) ? ok(`level ended: "${result}"`) : fail(`no result screen (${result})`);

  // ---- the map
  const mapBtn = page.locator('#r-map');
  if (await mapBtn.count()) await mapBtn.click();
  await page.waitForSelector('#map:not([hidden])');
  await sleep(500);
  await shot(page, `${view}-14-map`);
  const nodes = await page.locator('.level-node').count();
  (nodes === 6) ? ok('six levels in a world') : fail(`level nodes: ${nodes}`);
  await page.locator('[data-w="2"]').click(); await sleep(300);
  await shot(page, `${view}-15-map-world3`);

  const real = errors.filter((e) => !/Failed to load resource.*(googleapis|gstatic)/.test(e));
  real.length ? real.forEach((e) => fail(e)) : ok('no console or network errors');
  await ctx.close();

  // ---- obstacle levels, rendered
  for (const [lvl, name] of [[4, 'ice'], [13, 'crates'], [24, 'boss']]) {
    const t = await newPage(browser, view);
    await t.page.goto(`${HOST}/game-002/index.html?level=${lvl}`, { waitUntil: 'networkidle' });
    await sleep(1800);
    await shot(t.page, `${view}-level-${lvl}-${name}`);
    t.errors.length ? t.errors.forEach((e) => fail(`level ${lvl}: ${e}`)) : ok(`level ${lvl} renders`);
    await t.ctx.close();
  }

  // ---- phone sizes: everything fits without scrolling, and the board gets the room. Level 1 is score-only (no goal
  // row); level 4 has a goal row. In portrait the board should be nearly the screen's width (v3.0.1 fitted the
  // board but left it ~70% wide; a player said it was "very small"); held sideways it should be nearly the height.
  if (touch) {
    const sizes = [[412, 744, 1, 0.88], [412, 744, 4, 0.88], [360, 640, 4, 0.85], [390, 844, 24, 0.88], [844, 390, 4, 0], [740, 360, 24, 0]];
    for (const [w, h, lvl, minShare] of sizes) {
      const sp = await newPage(browser, view);
      await sp.page.setViewportSize({ width: w, height: h });
      await sp.page.goto(`${HOST}/game-002/index.html?level=${lvl}`, { waitUntil: 'networkidle' });
      await sleep(1200);
      const fit = await sp.page.evaluate(() => {
        const r = (s) => document.querySelector(s).getBoundingClientRect();
        const back = r('#back-link'), title = r('.top-title'), board = r('#board');
        return { boosters: r('#boosters').bottom, board: { w: board.width, h: board.height, top: board.top }, ih: innerHeight, iw: innerWidth, sh: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, backOverlap: back.right > title.left && back.bottom > title.top && back.top < title.bottom };
      });
      const tag = `${w}x${h} level ${lvl}`;
      (fit.boosters <= fit.ih + 1 && fit.sh <= fit.ih + 1 && fit.sw <= fit.iw + 1) ? ok(`${tag}: board and boosters fit (${Math.round(fit.boosters)}px of ${fit.ih})`) : fail(`${tag}: spills past the screen (boosters end ${Math.round(fit.boosters)}, page ${fit.sw}x${fit.sh}, screen ${fit.iw}x${fit.ih})`);
      const portrait = h > w;
      const share = portrait ? fit.board.w / fit.iw : fit.board.h / fit.ih;
      const want = portrait ? minShare : 0.72;
      (share >= want) ? ok(`${tag}: board ${Math.round(fit.board.w)}px, ${Math.round(share * 100)}% of the screen's ${portrait ? 'width' : 'height'}`) : fail(`${tag}: board only ${Math.round(fit.board.w)}px, ${Math.round(share * 100)}% of the screen's ${portrait ? 'width' : 'height'} (want ${Math.round(want * 100)}%)`);
      fit.backOverlap ? fail(`${tag}: ← Games overlaps the level title`) : ok(`${tag}: ← Games clear of the title`);
      // the layout must not move when Jewel's speech bubble changes length (v3.0.5: it used to jump a whole row)
      const boxes = await sp.page.evaluate(async () => {
        const out = [];
        for (const m of ['Hi!', 'Psst… try swapping these two!', 'Match FOUR to forge a line blaster. Match it (or swap it) to zap a whole row or column! And then some more words to make it long.']) {
          document.querySelector('#jewel-bubble').textContent = m;
          await new Promise((r) => requestAnimationFrame(() => r()));
          const b = document.querySelector('#board').getBoundingClientRect();
          out.push(`${Math.round(b.top)}/${Math.round(b.width)}`);
        }
        return out;
      });
      (new Set(boxes).size === 1) ? ok(`${tag}: board stays put when Jewel talks`) : fail(`${tag}: board moves with Jewel's bubble (top/size ${boxes.join(', ')})`);
      if (lvl === 4 || !portrait) await shot(sp.page, `${view}-fit-${w}x${h}-level-${lvl}`);
      await sp.ctx.close();
    }
  }

  // ---- storage blocked: still boots and plays
  const nb = await newPage(browser, view, { noStorage: true });
  await nb.page.goto(`${HOST}/game-002/index.html?level=1`, { waitUntil: 'networkidle' });
  await sleep(1500);
  const before = await movesLeft(nb.page);
  await playHint(nb.page, touch);
  await waitMoveDone(nb.page, before);
  ((await movesLeft(nb.page)) < before) ? ok('plays with storage blocked') : fail('no move with storage blocked');
  nb.errors.length ? nb.errors.forEach((e) => fail(`no-storage: ${e}`)) : ok('no errors with storage blocked');
  await nb.ctx.close();

  // ---- quests roll over on a new day and week
  const q1 = await newPage(browser, view);
  await q1.page.goto(`${HOST}/game-002/index.html?date=2026-12-02`, { waitUntil: 'networkidle' });
  const day1 = await q1.page.evaluate(() => JSON.stringify(window.__gemcore.sv.quests.daily.map((q) => q.text)));
  const wk1 = await q1.page.evaluate(() => window.__gemcore.sv.quests.weekKey);
  await q1.page.evaluate(() => window.__gemcore.Save.flush());
  await q1.page.goto(`${HOST}/game-002/index.html?date=2026-12-03`, { waitUntil: 'networkidle' });
  const day2 = await q1.page.evaluate(() => JSON.stringify(window.__gemcore.sv.quests.daily.map((q) => q.text)));
  const wk2 = await q1.page.evaluate(() => window.__gemcore.sv.quests.weekKey);
  (day1 !== day2) ? ok('daily quests change with the day') : fail('daily quests did not change');
  (wk1 === wk2) ? ok('weekly quests stay put within a week') : fail(`week changed ${wk1} -> ${wk2}`);
  await q1.page.goto(`${HOST}/game-002/index.html?date=2026-12-08`, { waitUntil: 'networkidle' });
  const wk3 = await q1.page.evaluate(() => window.__gemcore.sv.quests.weekKey);
  (wk3 !== wk2) ? ok(`weekly quests roll over on Monday (${wk2} -> ${wk3})`) : fail('weekly quests did not roll over');
  await q1.ctx.close();

  await browser.close();
}

const views = (process.env.VIEWS || 'desktop,phone').split(',');
for (const v of views) await run(v);
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
