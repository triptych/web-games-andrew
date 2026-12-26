import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../../dev/smoketest.mjs', import.meta.url));
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = new URL('../../', import.meta.url);
const server = createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const file = new URL(`.${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`, root);
    const contentType = /\.js$/.test(pathname) ? 'text/javascript' :
        /\.webmanifest$/.test(pathname) ? 'application/manifest+json' : 'text/html';
    try {
        res.writeHead(200, { 'Content-Type': contentType }).end(await readFile(fileURLToPath(file)));
    } catch {
        res.writeHead(404).end();
    }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

let browser;
try {
    browser = await chromium.launch();
    const base = `http://127.0.0.1:${server.address().port}/game-019/`;
    for (const mobile of [false, true]) {
        const page = await browser.newPage({
            viewport: mobile ? { width: 360, height: 640 } : { width: 1120, height: 700 },
            isMobile: mobile,
            hasTouch: mobile,
            serviceWorkers: 'block',
        });
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.setDefaultTimeout(10000);
        await page.route('**/game-019/js/main.js', async route => {
            const response = await route.fetch();
            const body = (await response.text()).replace('new Phaser.Game(config);',
                'window.testGame = new Phaser.Game(config);');
            await route.fulfill({ response, body });
        });
        await page.clock.install();
        if (mobile) {
            // Short deterministic board: normal drops, collisions, scoring and transitions.
            await page.route('**/game-019/js/config.js', async route => {
                const response = await route.fetch();
                const body = (await response.text())
                    .replace(/BRICK_COLS\s*=\s*14/, 'BRICK_COLS = 2')
                    .replace(/BRICK_ROWS\s*=\s*8/, 'BRICK_ROWS = 1')
                    .replace(/POWERUP_CHANCE\s*=\s*0.18/, 'POWERUP_CHANCE = 1');
                await route.fulfill({ response, body });
            });
            await page.route('**/game-019/js/GameScene.js', async route => {
                const response = await route.fetch();
                const body = (await response.text())
                    .replace("['wide', 'slow', 'multiball', 'laser']", "['laser']")
                    .replace('PhaserMath.FloatBetween(-0.4, 0.4)', '0');
                await route.fulfill({ response, body });
            });
        }
        await page.goto(base);
        const canvas = page.locator('#board canvas');
        await canvas.waitFor();
        await page.waitForFunction(() => window.testGame.scene.isActive('SplashScene'));
        const read = () => page.evaluate(() => {
            const scene = window.testGame.scene.getScene('GameScene');
            const ball = scene._balls?.[0];
            return {
                paddle: scene._paddleX,
                launched: scene._ballLaunched,
                ball: ball ? { x: ball.x, y: ball.y } : null,
                lasers: scene._lasers?.length,
            };
        });
        const status = () => page.locator('#status').textContent();
        const action = page.locator('#action');
        const button = text => page.getByRole('button', { name: text, exact: true });
        const run = ms => mobile ? page.evaluate(ms => {
            // Advance Phaser at 60 Hz without rendering hundreds of intermediate frames.
            const game = window.testGame;
            const frame = 1000 / 60;
            for (let i = 0; i < Math.ceil(ms / frame); i++) {
                window.testTime = (window.testTime ?? performance.now()) + frame;
                (i + 1 < Math.ceil(ms / frame) ? game.headlessStep : game.step).call(game, window.testTime, frame);
            }
        }, ms) : page.clock.runFor(ms);
        const bounds = await canvas.boundingBox();
        const x = gameX => bounds.x + bounds.width * gameX / 1280;
        const y = bounds.y + bounds.height * 0.65;

        if (mobile) {
            const cdp = await page.context().newCDPSession(page);
            const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
            const paint = () => page.evaluate(() => new Promise(requestAnimationFrame));
            async function tap(name) {
                const { x, y, width, height } = await button(name).boundingBox();
                await send('touchStart', [{ x: x + width / 2, y: y + height / 2 }]);
                await paint();
                await send('touchEnd', []);
                await paint();
            }
            async function drag(from, to) {
                await send('touchStart', [{ x: x(from), y }]);
                await send('touchMove', [{ x: x(to), y }]);
                await paint();
                await send('touchEnd', []);
                await run(32);
                await paint();
            }
            assert.equal(Math.round(bounds.width / bounds.height * 100), 133);
            assert.ok((await button('Start').boundingBox()).height >= 44);
            await tap('Start');
            await button('Launch').waitFor();
            await page.evaluate(() => window.testGame.loop.sleep());
            await drag(420, 92);
            assert.ok(Math.abs((await read()).paddle - 92) < 2);
            assert.equal((await read()).launched, false);
            await tap('Launch');
            assert.equal((await read()).launched, true);
            await run(180);
            await tap('Pause');
            const pausedBall = (await read()).ball;
            await drag(100, 530);
            await run(360);
            assert.deepEqual((await read()).ball, pausedBall);
            assert.ok(Math.abs((await read()).paddle - 92) < 2);
            await tap('Mute');
            await tap('Unmute');
            await tap('Resume');
            await run(6380);
            await button('Fire laser').waitFor();
            assert.match(await status(), /Score (?:[1-9]\d+)/);
            await drag(92, 172);
            await tap('Fire laser');
            assert.ok((await read()).lasers > 0);
            await run(940);
            await button('Level clear').waitFor();
            const before = (await status()).replace('Level 1', 'Level 2');
            await tap('Pause');
            await run(1700);
            assert.match(await status(), /^Level 1/);
            await tap('Resume');
            await run(1600);
            assert.equal(await status(), before);
            assert.equal(await action.textContent(), 'Launch');
            await tap('Pause');
            await tap('Restart');
            await run(32);
            await button('Launch').waitFor();
            assert.equal(await status(), 'Level 1 · Score 0 · Lives 3');
            await tap('Pause');
            await tap('Menu');
            await run(32);
            await button('Start').waitFor();
            await tap('Start');
            await run(32);
            await button('Launch').waitFor();
            for (let lives = 2; lives >= 0; lives--) {
                await drag(420, 640);
                await tap('Launch');
                await drag(640, 1130);
                await run(5600);
                assert.match(await status(), new RegExp(`Lives ${lives}$`));
            }
            await tap('Restart');
            await run(32);
            assert.equal(await status(), 'Level 1 · Score 0 · Lives 3');
            console.log('Touch: portrait, start, drag/launch, laser drop/fire, pause through clear, level 2, menu and restart from pause/game over');
        } else {
            await page.keyboard.press('Enter');
            await button('Launch').waitFor();
            await page.mouse.move(x(430), y);
            assert.ok(Math.abs((await read()).paddle - 430) < 2);
            await page.keyboard.down('ArrowRight');
            await run(180);
            await page.keyboard.up('ArrowRight');
            assert.ok((await read()).paddle > 500);
            await page.keyboard.press('Space');
            assert.equal((await read()).launched, true);
            await page.keyboard.press('p');
            const paused = await read();
            await run(400);
            assert.deepEqual(await read(), paused);
            await page.keyboard.press('m');
            assert.equal(await button('Unmute').isVisible(), true);
            await page.keyboard.press('p');
            await run(180);
            assert.notDeepEqual((await read()).ball, paused.ball);
            // Laser collection is exercised on touch; use the active powerup to check desktop bindings.
            await page.evaluate(async () => {
                const { state } = await import('/game-019/js/state.js');
                state.activePowerups.laserPaddle = true;
            });
            await page.keyboard.press('z');
            assert.equal((await read()).lasers, 2);
            await run(280);
            const inFlight = (await read()).lasers;
            await page.mouse.click(x(260), y, { button: 'right' });
            assert.equal((await read()).lasers, inFlight + 2);
            await page.keyboard.press('r');
            await button('Launch').waitFor();
            await page.mouse.click(x(260), y);
            assert.equal((await read()).launched, true);
            assert.ok(Math.abs((await read()).ball.x - 260) < 5);
            await page.keyboard.press('Escape');
            await button('Start').waitFor();
            await page.mouse.click(x(600), y);
            await button('Launch').waitFor();
            assert.equal((await read()).launched, false);
            console.log('Desktop: keyboard/title, mouse aim and launch, arrow aim, Z and right-click laser, Space, P, M, R, Escape, mouse/title');
        }
        assert.deepEqual(errors, []);
        await page.close();
    }
} finally {
    await browser?.close();
    server.close();
}
