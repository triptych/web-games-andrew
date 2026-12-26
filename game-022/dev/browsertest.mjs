/**
 * browsertest.mjs — Depths Unknown in real Chromium.
 *
 * Desktop (1280×760) and a touch-only phone (390×844):
 * Play a first trip using keyboard or touch, buy a drill upgrade, and reload
 * at base and on an active trip to check fog persistence. Then exercise the
 * Singing Vein ending and reset. Desktop also checks old, invalid, and
 * unavailable storage.
 * Fails on any console error, page error or failed request.
 *
 *   python3 -m http.server 8000                 # from the REPO ROOT
 *   node game-022/dev/browsertest.mjs
 *
 * Env: BASE (default http://127.0.0.1:8000), OUT (screenshots, default dev/shots), PW_CHROMIUM_PATH.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE ?? 'http://127.0.0.1:8000';
const OUT = process.env.OUT ?? path.join(HERE, 'shots');
fs.mkdirSync(OUT, { recursive: true });
const URL = `${BASE}/game-022/index.html?debug=1`;

let failures = 0, passes = 0;
const errors = [];
function check(cond, msg) {
    if (cond) passes++;
    else { failures++; console.log(`  FAIL ${msg}`); }
}
function monitor(page, name) {
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`${name} pageerror: ${e.message}`));
    page.on('requestfailed', (r) => errors.push(`${name} requestfailed: ${r.url()}`));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});

const active = (page, key) => page.evaluate((k) => window.__du.game.scene.isActive(window.__du.SCENE[k]), key);
const paused = (page, key) => page.evaluate((k) => window.__du.game.scene.isPaused(window.__du.SCENE[k]), key);
const waitFor = (page, fn, arg, timeout = 8000) => page.waitForFunction(fn, arg, { timeout }).then(() => true, () => false);
const onTitle = (page) => waitFor(page, () => window.__du && window.__du.game.scene.isActive('SplashScene'));

/** Wait until a button is interactive (scene clocks run slow under software WebGL). */
const ready = (page, sceneKey, label) => waitFor(page, ([k, text]) => {
    const scene = window.__du.game.scene.getScene(window.__du.SCENE[k]);
    return scene.children.list.some((o) => o.text === text && o.alpha > 0.8 && o.input?.enabled);
}, [sceneKey, label], 20000);

/** Click or tap a Phaser text object by its label, mapping game → screen coordinates. */
async function press(page, sceneKey, label, touch) {
    const pt = await textPoint(page, sceneKey, label);
    if (!pt) return false;
    if (touch) await page.touchscreen.tap(pt.x, pt.y);
    else await page.mouse.click(pt.x, pt.y);
    return true;
}

function textPoint(page, sceneKey, label) {
    return page.evaluate(([k, text]) => {
        const scene = window.__du.game.scene.getScene(window.__du.SCENE[k]);
        const obj = scene.children.list.find((o) => o.text === text);
        if (!obj) return null;
        const c = window.__du.game.canvas.getBoundingClientRect();
        const s = c.width / window.__du.game.config.width;
        return {
            x: c.left + (obj.x + (0.5 - obj.originX) * obj.width) * s,
            y: c.top + (obj.y + (0.5 - obj.originY) * obj.height) * s,
        };
    }, [sceneKey, label]);
}

async function hold(page, touch, key, label, until, arg, timeout) {
    if (!touch) {
        await page.keyboard.down(key);
        try {
            return await waitFor(page, until, arg, timeout);
        } finally {
            await page.keyboard.up(key);
        }
    }
    const pt = await textPoint(page, 'UI', label);
    const cdp = await page.context().newCDPSession(page);
    try {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
        return await waitFor(page, until, arg, timeout);
    } finally {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
    }
}

/** Put ore in the hold and arrive at base, as the winch would. */
async function arriveWith(page, blockName) {
    await page.evaluate(async (name) => {
        const { BLOCK, ORE_DEFS } = await import('/game-022/js/data/ores.js');
        const { GameState, game, SCENE } = window.__du;
        GameState.addToCargoHold(BLOCK[name], ORE_DEFS[BLOCK[name]]);
        game.scene.getScene(SCENE.GAME)._onAtBase();
    }, blockName);
}

for (const [name, opts] of [
    ['desktop', { viewport: { width: 1280, height: 760 } }],
    ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
]) {
    console.log(name);
    const touch = name === 'phone';
    const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    monitor(page, name);
    await page.goto(URL);
    await onTitle(page);

    await ready(page, 'SPLASH', '[ BEGIN MISSION ]');
    check(await press(page, 'SPLASH', '[ BEGIN MISSION ]', touch), `${name}: BEGIN MISSION button`);
    check(await waitFor(page, () => window.__du.game.scene.isActive('GameScene')), `${name}: the mission starts`);
    if (!await waitFor(page, () => window.__du.GameState.playerRow === 5)) {
        throw new Error(`${name}: the drill did not fall to the bottom of the entry shaft`);
    }

    // Actual first haul: follow a short shaft to an ore in the generated world, then winch home.
    const target = await page.evaluate(async () => {
        const { WORLD_COLS } = await import('/game-022/js/config.js');
        const { ORE_DEFS } = await import('/game-022/js/data/ores.js');
        const { generateWorld } = await import('/game-022/js/systems/WorldGen.js');
        const { GameState, game } = window.__du;
        const world = game.registry.get('world');
        const seededWorld = generateWorld(GameState.worldSeed);
        const start = GameState.playerCol;
        const options = [];
        for (let col = start - 3; col <= start + 3; col++) {
            for (let row = 6; row <= 30; row++) {
                const ore = ORE_DEFS[world[row * WORLD_COLS + col]];
                if (ore?.value > 0) options.push({ col, cost: row + Math.abs(col - start) * 2 });
            }
        }
        options.sort((a, b) => a.cost - b.cost);
        return { start, col: options[0]?.col ?? start, credits: GameState.credits, seedMatches: world.every((tile, i) => tile === seededWorld[i]) };
    });
    check(target.seedMatches, `${name}: the new mine matches its saved seed`);
    if (target.col !== target.start) {
        const left = target.col < target.start;
        if (!await hold(page, touch, left ? 'ArrowLeft' : 'ArrowRight', left ? '◄' : '►',
            (col) => window.__du.GameState.playerCol === col, target.col)) {
            throw new Error(`${name}: direction control did not reach the ore column`);
        }
    }
    if (!await hold(page, touch, 'ArrowDown', '▼', () => {
        const state = window.__du.GameState;
        return state.playerRow > 1 && state.cargo.slots.length > 0;
    }, null, 25000)) throw new Error(`${name}: down control did not drill and collect ore`);
    const haul = await page.evaluate(() => {
        const state = window.__du.GameState;
        return { col: state.playerCol, row: state.playerRow, value: state.cargo.slots.reduce((sum, s) => sum + s.value * s.qty, 0) };
    });
    if (!await hold(page, touch, 'ArrowUp', '▲', () => window.__du.game.scene.isActive('BaseScene'), null, 25000)) {
        throw new Error(`${name}: winch control did not return to base`);
    }
    check(!(await active(page, 'ENDING')), `${name}: ordinary ore does not play the ending`);
    const home = await page.evaluate(() => {
        const { GameState: state } = window.__du;
        return { cargo: state.cargo.slots.length, credits: state.credits, fuel: state.fuel.current, fuelMax: state.fuel.max };
    });
    check(home.cargo === 0 && home.credits >= target.credits + haul.value, `${name}: the first haul sells on arrival`);
    check(home.fuel > 0 && home.fuel < home.fuelMax, `${name}: drilling and winching burn fuel, with enough left to return`);
    console.log(`  first trip: ${haul.row * 16}m, +${home.credits - target.credits} cr, ${home.fuel.toFixed(1)}/${home.fuelMax} fuel left`);
    await press(page, 'BASE', 'UPGRADES', touch);
    check(await ready(page, 'BASE', 'Hardened Bit'), `${name}: first drill upgrade is affordable`);
    await press(page, 'BASE', 'Hardened Bit', touch);
    check(await waitFor(page, () => window.__du.GameState.derived.drillPower === 2), `${name}: first drill upgrade applies`);

    const checkpoint = await page.evaluate(() => JSON.parse(localStorage.getItem('depths_unknown_save')));
    const fogBefore = await page.evaluate(async ({ row, col }) => {
        const { WORLD_COLS } = await import('/game-022/js/config.js');
        const { GameState } = window.__du;
        const probe = row * WORLD_COLS + col;
        return { probe, seen: GameState.exploredTiles[probe], count: GameState.exploredTiles.reduce((sum, tile) => sum + tile, 0) };
    }, haul);
    check(fogBefore.seen === 1 && fogBefore.count > 1, `${name}: drilling reveals the shaft`);
    check(typeof checkpoint.exploredTiles === 'string' && checkpoint.exploredTiles.length <= 8100,
        `${name}: fog is stored as a bounded bitset`);
    await page.reload();
    await onTitle(page);
    check(await page.evaluate(({ seed, credits, probe, count }) => {
        const { GameState } = window.__du;
        const tiles = GameState.exploredTiles;
        return GameState.worldSeed === seed && GameState.credits === credits && GameState.upgrades.drill === 1 &&
            tiles[probe] === 1 && tiles.reduce((sum, tile) => sum + tile, 0) === count && tiles[tiles.length - 1] === 0;
    }, { seed: checkpoint.worldSeed, credits: checkpoint.credits, ...fogBefore }), `${name}: reload restores explored and hidden tiles with the same progression`);
    await press(page, 'SPLASH', '[ CONTINUE ]', touch);
    await waitFor(page, () => window.__du.GameState.playerRow === 5);

    const scanProbe = await page.evaluate(async () => {
        const { WORLD_COLS } = await import('/game-022/js/config.js');
        const state = window.__du.GameState;
        state.consumables.seismic = 2;
        return (state.playerRow + 20) * WORLD_COLS + state.playerCol + 19;
    });
    check(await page.evaluate((i) => window.__du.GameState.exploredTiles[i] === 0, scanProbe), `${name}: planned scan target starts hidden`);
    if (touch) await press(page, 'UI', 'USE', true);
    else await page.keyboard.press('Space');
    check(await waitFor(page, (i) => window.__du.GameState.exploredTiles[i] === 1, scanProbe), `${name}: seismic scan adds fog discoveries`);
    check(await page.evaluate(() => window.__du.GameState.consumables.seismic === 1), `${name}: one press uses one scan`);
    await page.reload();
    await onTitle(page);
    check(await page.evaluate(({ scanProbe, row, fuel }) => {
        const state = window.__du.GameState;
        return state.exploredTiles[scanProbe] === 1 && state.playerRow === row && state.fuel.current === fuel;
    }, { scanProbe, row: checkpoint.playerRow, fuel: checkpoint.fuel.current }), `${name}: mid-trip reload keeps new fog but not the underground position or fuel`);
    await press(page, 'SPLASH', '[ CONTINUE ]', touch);
    await waitFor(page, () => window.__du.game.scene.isActive('GameScene'));

    // The Singing Vein
    await arriveWith(page, 'SINGING_VEIN');
    check(await waitFor(page, () => window.__du.game.scene.isActive('EndingScene')), `${name}: the Singing Vein plays the ending`);
    check(await paused(page, 'BASE'), `${name}: the base waits, paused, underneath`);
    check(await page.evaluate(() => window.__du.GameState.stats.missionComplete), `${name}: mission recorded`);
    check(await page.evaluate(() => JSON.parse(localStorage.getItem('depths_unknown_save')).stats.missionComplete), `${name}: and saved`);
    await press(page, 'ENDING', '[ KEEP MINING ]', touch);
    await sleep(200);
    check(await active(page, 'ENDING'), `${name}: buttons ignore taps until the epilogue has played`);
    check(await ready(page, 'ENDING', '[ KEEP MINING ]'), `${name}: the ending's buttons become active`);
    await page.screenshot({ path: path.join(OUT, `${name}-ending.png`) });
    check(await press(page, 'ENDING', '[ KEEP MINING ]', touch), `${name}: KEEP MINING button`);
    check(await waitFor(page, () => !window.__du.game.scene.isActive('EndingScene') && window.__du.game.scene.isActive('BaseScene') && !window.__du.game.scene.isPaused('BaseScene')), `${name}: KEEP MINING returns to the base`);
    await press(page, 'BASE', '[ DEPLOY ]', touch);
    check(await waitFor(page, () => !window.__du.game.scene.isPaused('GameScene')), `${name}: and on into the mine`);

    // A second vein is just ore
    await arriveWith(page, 'SINGING_VEIN');
    await waitFor(page, () => window.__du.game.scene.isActive('BaseScene'));
    await sleep(300);
    check(!(await active(page, 'ENDING')), `${name}: a second vein does not replay the ending`);

    // Title after a reload
    await page.reload();
    await onTitle(page);
    await sleep(300);
    const shown = await page.evaluate(() => window.__du.game.scene.getScene('SplashScene').children.list.some((o) => typeof o.text === 'string' && o.text.includes('MISSION COMPLETE')));
    check(shown, `${name}: the title shows MISSION COMPLETE`);
    await page.screenshot({ path: path.join(OUT, `${name}-title-after.png`) });

    // NEW GAME from the ending
    await page.evaluate(() => { window.__du.GameState.stats.missionComplete = false; window.__du.GameState.save(); });
    await ready(page, 'SPLASH', '[ CONTINUE ]');
    await press(page, 'SPLASH', '[ CONTINUE ]', touch);
    await waitFor(page, () => window.__du.game.scene.isActive('GameScene'));
    await sleep(300);
    await arriveWith(page, 'SINGING_VEIN');
    await waitFor(page, () => window.__du.game.scene.isActive('EndingScene'));
    check(await ready(page, 'ENDING', '[ NEW GAME ]'), `${name}: the NEW GAME button becomes active`);
    const seed = await page.evaluate(() => window.__du.GameState.worldSeed);
    check(await press(page, 'ENDING', '[ NEW GAME ]', touch), `${name}: NEW GAME button`);
    check(await waitFor(page, () => ['EndingScene', 'BaseScene', 'UIScene'].every((k) => !window.__du.game.scene.isActive(k))), `${name}: NEW GAME closes the old scenes`);
    check(await page.evaluate((s) => !window.__du.GameState.stats.missionComplete && window.__du.GameState.worldSeed !== s, seed), `${name}: NEW GAME starts a fresh world`);
    check(await waitFor(page, () => window.__du.game.scene.isActive('SplashScene')), `${name}: and returns to the title once the world is generated`);
    check(await page.evaluate(() => {
        const { GameState: state } = window.__du;
        const saved = JSON.parse(localStorage.getItem('depths_unknown_save'));
        return saved.exploredTiles === null && !state.exploredTiles.some(Boolean);
    }), `${name}: NEW GAME clears fog in memory and storage`);
    await ctx.close();
}

console.log('save compatibility');
const ctx = await browser.newContext({ serviceWorkers: 'block' });
const page = await ctx.newPage();
monitor(page, 'save compatibility');
await page.goto(URL);
await onTitle(page);
const key = 'depths_unknown_save';
const legacy = { worldSeed: 773, credits: 1234, stats: { totalRuns: 2, maxDepth: 192 } };
for (const [name, fog] of [
    ['legacy null', null],
    ['legacy omitted', undefined],
    ['wrong dimensions', `v1:400x120:${'A'.repeat(8000)}`],
    ['corrupt base64', `v1:120x400:*${'A'.repeat(7999)}`],
    ['oversized', `v1:120x400:${'A'.repeat(8004)}`],
]) {
    legacy.worldSeed++;
    await page.evaluate(({ key, legacy, fog }) => localStorage.setItem(key, JSON.stringify({ ...legacy, exploredTiles: fog })), { key, legacy, fog });
    await page.reload();
    await onTitle(page);
    check(await page.evaluate((legacy) => {
        const { GameState: state } = window.__du;
        return state.credits === legacy.credits && state.worldSeed === legacy.worldSeed &&
            state.stats.maxDepth === legacy.stats.maxDepth && !state.exploredTiles.some(Boolean);
    }, legacy), `${name} fog defaults to blank without resetting progress`);
}
await page.addInitScript((key) => {
    for (const method of ['getItem', 'setItem']) {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (name, ...args) {
            if (name === key) throw new DOMException('Save storage disabled', 'SecurityError');
            return original.call(this, name, ...args);
        };
    }
}, key);
await page.reload();
await onTitle(page);
await press(page, 'SPLASH', '[ BEGIN MISSION ]', false);
check(await waitFor(page, () => window.__du.GameState.playerRow === 5), 'game starts when reads and writes fail');
check(await hold(page, false, 'ArrowDown', '▼', () => window.__du.GameState.playerRow >= 7), 'drilling works without storage');
check(await hold(page, false, 'ArrowUp', '▲', () => window.__du.game.scene.isActive('BaseScene')), 'returning to base works without storage');
check(await page.evaluate(() => window.__du.GameState.exploredTiles.some(Boolean)), 'fog still works in memory without storage');
await ctx.close();

await browser.close();
for (const e of [...new Set(errors)]) { failures++; console.log(`  FAIL ${e}`); }
console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
