import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '../../dev/node_modules/playwright/index.mjs';

const url = process.env.WAYFARER_URL ?? 'http://127.0.0.1:18529/game-029/';
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });

try {
    for (const mobile of [false, true]) {
        const page = await browser.newPage({
            viewport: mobile ? { width: 320, height: 640 } : { width: 800, height: 550 },
            isMobile: mobile, hasTouch: mobile, ignoreHTTPSErrors: true,
        });
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.addInitScript(() => {
            let seed = 9029;
            Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
            // Normal 30 fps pacing keeps software WebGL manageable under a virtual clock.
            requestAnimationFrame = (callback) => setTimeout(() => callback(performance.now()), 32);
        });
        const clockStart = new Date('2026-01-01T00:00:00Z').getTime();
        await page.clock.install({ time: clockStart });
        await page.clock.pauseAt(clockStart + 1000);
        await page.goto(url);
        await page.locator('canvas').waitFor({ state: 'attached', timeout: 30000 });
        const read = () => page.evaluate(async () => {
            const { state } = await import('./js/state.js');
            const { getPlayerX, getPlayerZ } = await import('./js/player.js');
            const { scene } = await import('./js/scene.js');
            const warning = scene.children.find((obj) => obj.isGroup && obj.visible &&
                obj.children.some((child) => child.geometry?.type === 'RingGeometry'));
            const sword = scene.children.find((obj) => obj.isGroup &&
                obj.children.some((child) => child.geometry?.type === 'CapsuleGeometry'))?.children.find((child) => child.isGroup);
            return {
                hp: state.hp, maxHp: state.maxHp, coins: state.coins, distance: state.distance,
                x: getPlayerX(), z: getPlayerZ(), gear: { ...state.equipped },
                cue: warning?.children[0].material.color.getHex(), warningZ: warning?.position.z,
                swinging: !!sword?.visible,
            };
        });
        // Chromium CDP touch points are real browser touches, including multi-touch/cancellation.
        const cdp = mobile ? await page.context().newCDPSession(page) : null;
        const held = new Map();
        const bindings = { left: 'ArrowLeft', back: 's', swing: 'Space' };
        const touchPoints = () => [...held.values()];
        const touch = (type, points = touchPoints()) =>
            cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
        const down = async (action) => {
            if (!mobile) return page.keyboard.down(bindings[action]);
            const box = await page.locator(`[data-action="${action}"]`).boundingBox();
            assert.ok(box, `${action} should be available`);
            held.set(action, { id: Object.keys(bindings).indexOf(action) + 1, x: box.x + box.width / 2, y: box.y + box.height / 2 });
            await touch('touchStart');
        };
        const up = async (action) => {
            if (!mobile) return page.keyboard.up(bindings[action]);
            held.delete(action);
            await touch(held.size ? 'touchMove' : 'touchEnd');
        };
        const choose = (selector) => mobile
            ? page.locator(selector).tap({ force: true })
            : page.locator(selector).click({ force: true });
        const tick = (ms) => page.clock.runFor(ms);
        const visible = (selector) => page.locator(selector).isVisible();
        const waitFor = async (predicate, message, maxSteps = 30, interval = 150) => {
            for (let i = 0; i < maxSteps; i++) {
                if (await predicate()) return;
                await tick(interval);
            }
            assert.fail(message);
        };
        const assertFits = async () => {
            const { x, y, width, height } = await page.getByRole('dialog').boundingBox();
            const viewport = page.viewportSize();
            assert.ok(x >= 0 && x + width <= viewport.width && y >= 0 && y + height <= viewport.height);
        };
        const capture = async (name) => {
            if (!process.env.WAYFARER_SCREENSHOTS) return;
            const session = cdp ?? await page.context().newCDPSession(page);
            const { data } = await session.send('Page.captureScreenshot', { format: 'png' });
            await writeFile(join(process.env.WAYFARER_SCREENSHOTS, `${mobile ? 'touch' : 'desktop'}-${name}.png`), Buffer.from(data, 'base64'));
            if (!cdp) await session.detach();
        };
        const AMBER = 0xffc04f, RED = 0xff5448;
        if (mobile) await choose('#start');
        else await page.keyboard.press('Enter');
        assert.equal(await visible('#touch-controls'), mobile);

        await down('left');
        await tick(100);
        if (mobile) {
            await touch('touchCancel', []);
            held.clear();
        } else await up('left');
        const steered = await read();
        assert.ok(steered.x > 0);
        await tick(100);
        assert.equal((await read()).x, steered.x, 'cancel/release stops steering');

        await waitFor(async () => (await read()).cue === AMBER, 'first windup never started');
        const warning = await read();
        assert.ok(warning.distance >= 4 && warning.distance < 5);
        assert.equal(warning.hp, warning.maxHp, 'windup cannot deal immediate damage');
        await capture('windup');
        if (mobile) await choose('#pause');
        else await page.keyboard.press('p');
        await tick(1000);
        assert.deepEqual(await read(), warning, 'pause freezes both damage and the telegraph');
        if (mobile) await choose('#resume');
        else await page.keyboard.press('p');

        await down('back');
        if (mobile) {
            await down('swing');
            await tick(180);
            assert.ok((await read()).swinging, 'Swing did not fire while holding Back');
            await tick(160);
        } else await tick(340);
        if (mobile) await touch('touchCancel', []);
        else await up('back');
        held.clear();
        const dodged = await read();
        assert.ok(dodged.z < warning.z - 1.5, `in-combat back input was not applied (${warning.z} → ${dodged.z})`);
        assert.equal(dodged.warningZ, warning.warningZ, 'the warning followed the player');
        await waitFor(async () => (await read()).cue === RED, 'first impact never rendered', 30, 50);
        assert.equal((await read()).hp, warning.hp, 'stepping out of the ring must avoid damage');
        await waitFor(async () => (await read()).hp < warning.hp, 'staying in the next ring should take damage', 45);

        const loot = '[aria-labelledby="loot-title"]';
        const shop = '[aria-labelledby="shop-title"]';
        await down('swing');
        await waitFor(() => visible(loot), 'first fight did not award gear');
        await up('swing');
        await assertFits();
        const firstLoot = await read();
        await tick(500);
        assert.deepEqual(await read(), firstLoot, 'loot choice must halt combat');
        await choose(mobile ? '#btn-sell' : '#btn-equip');
        const picked = await read();
        if (mobile) assert.ok(picked.coins > firstLoot.coins && !picked.gear.weapon && !picked.gear.armor);
        else assert.ok((picked.gear.weapon || picked.gear.armor) && picked.coins === firstLoot.coins);
        console.log(`${mobile ? 'Touch' : 'Desktop'}: first fight, dodge, ${mobile ? 'sell' : 'equip'} (${picked.hp}/${picked.maxHp} HP, ${picked.coins} coins)`);

        for (let i = 0; i < 100 && !await visible(shop); i++) {
            if (await visible(loot)) {
                await choose('#btn-sell');
            } else if (await visible('#combat-indicator')) {
                await down('swing');
                await tick(2500);
                await up('swing');
            } else {
                assert.ok(!await visible('#restart'), 'died before reaching town');
                await tick(1500);
            }
        }
        assert.ok(await visible(shop), 'did not reach the first town');
        await assertFits();
        await capture('town');
        let before = await read();
        assert.equal(Math.floor(before.distance), 240);
        if (!mobile && before.coins < 10) {
            assert.ok(await page.locator('#btn-buy-potion').isDisabled(), 'town must reject unaffordable purchases');
            await choose(`#btn-sell-${before.gear.weapon ? 'weapon' : 'armor'}`);
            const sold = await read();
            assert.ok(sold.coins > before.coins && !sold.gear.armor && !sold.gear.weapon);
            before = sold;
        }
        assert.ok(await page.locator('#btn-buy-potion').isEnabled(), `potion unavailable: ${JSON.stringify(before)}`);
        await choose('#btn-buy-potion');
        const after = await read();
        assert.equal(after.coins, before.coins - 10);
        assert.equal(after.hp, Math.min(before.hp + 20, before.maxHp));
        if (after.hp === after.maxHp) assert.ok(await page.locator('#btn-buy-potion').isDisabled());
        await choose('#btn-leave');
        await tick(300);
        assert.ok((await read()).distance > after.distance);
        if (mobile) {
            await choose('#pause');
            await choose('#restart');
            await page.locator('#start').waitFor();
            assert.equal((await read()).distance, 0);
        }
        assert.deepEqual(errors, []);
        console.log(`${mobile ? 'Touch' : 'Desktop'}: town purchase restored ${after.hp - before.hp} HP, spent ${before.coins - after.coins} coins`);
        await page.close();
    }
} finally {
    await browser.close();
}
