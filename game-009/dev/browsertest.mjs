import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { newGame } from '../js/sim/game.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve('.');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    try { const data = await readFile(file); res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }); res.end(data); }
    catch (e) { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/game-009/index.html`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
try {
    for (const [name, options, blocked] of [
        ['desktop', { viewport: { width: 1280, height: 800 } }, false],
        ['phone portrait', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, false],
        ['phone landscape, blocked storage', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }, true],
    ]) {
        const ctx = await browser.newContext(options);
        if (blocked) await ctx.addInitScript(() => {
            Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } });
        });
        const page = await ctx.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('response', r => { if (r.url().startsWith(url.replace('/game-009/index.html', '')) && r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
        await page.goto(url);
        assert.equal(await page.locator('#version').textContent(), 'v2.1.0', `${name}: displayed game version`);
        await page.locator('#new').click();
        assert.equal(await page.locator('#scene h2').textContent(), 'The journey');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${name}: no sideways overflow`);
        await page.locator('#scene .actions button').first().click();
        assert.equal(await page.locator('#scene h2').textContent(), 'Battle');
        for (let i = 0; i < 40 && await page.locator('#scene h2').textContent() === 'Battle'; i++) {
            await page.getByRole('button', { name: 'Attack', exact: true }).click();
            await page.locator('#scene .actions button').first().click();
        }
        assert.equal(await page.locator('#scene h2').textContent(), 'Victory');
        if (!blocked) {
            await page.locator('#quit').click();
            await page.locator('#continue').click();
            assert.equal(await page.locator('#scene h2').textContent(), 'Victory');
        } else assert.match(await page.locator('#notice').textContent(), /save|storage/i);
        assert.deepEqual(errors, [], `${name}: browser errors`);
        await ctx.close();
        console.log(`${name}: journey, battle, ${blocked ? 'blocked storage' : 'save and continue'} passed`);
    }
    {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
        const page = await ctx.newPage();
        await page.goto(url);
        await page.locator('#new').click();
        await page.evaluate(() => {
            window.__sawDamage = false;
            new MutationObserver(() => { if (document.querySelector('.damage-float')) window.__sawDamage = true; })
                .observe(document.querySelector('#scene'), { childList: true, subtree: true });
        });
        await page.locator('#scene .actions button').first().click();
        await page.locator('#auto').click();
        assert.equal(await page.locator('#auto').getAttribute('aria-pressed'), 'true');
        await page.waitForFunction(() => document.querySelector('#scene h2')?.textContent === 'Victory', null, { timeout: 20000 });
        assert.equal(await page.evaluate(() => window.__sawDamage), true, 'auto battle shows combat feedback');
        await page.locator('#pause').click();
        await page.getByRole('dialog').getByRole('button', { name: 'Resume' }).click();
        await page.locator('#help').click();
        await page.getByRole('dialog').getByRole('button', { name: 'Got it' }).click();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'mobile UI has no sideways overflow');
        await ctx.close();
        console.log('mobile: auto battle, combat feedback, pause and help passed');
    }
    const old = newGame(12);
    const legacy = { score: 9, gold: 70, lives: 2, inventory: old.inventory, party: old.party, mapGraph: old.mapGraph, currentNodeId: 'start' };
    const ctx = await browser.newContext();
    await ctx.addInitScript(data => localStorage.setItem('emberCrown_save_v1', JSON.stringify(data)), legacy);
    const page = await ctx.newPage();
    await page.goto(url);
    await page.locator('#import').click();
    assert.match(await page.locator('#resources').textContent(), /Gold 70/);
    assert.equal(await page.evaluate(() => !!localStorage.getItem('emberCrown_save_v1') && !!localStorage.getItem('emberCrown_save_v2')), true);
    await ctx.close();
    console.log('Legacy import preserves original save');
} finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
}
