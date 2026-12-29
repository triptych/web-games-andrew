import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { chromium, devices } from 'playwright';
import { createState, findHint, resolveMove } from '../../js/sim.js';
import { levelById } from '../../js/levels.js';
import { build } from './build.mjs';

const host = 'http://gemcore.test';
const now = 1798500000000;
const random = 0.23;
const types = { '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.html': 'text/html' };
const sdkMock = `(${function () {
  const listeners = new Map();
  const on = (event, fn) => listeners.set(event, fn);
  const emit = (event, value) => listeners.get(event)?.(value);
  const qa = window.qa = {
    messages: [], placements: [], percentages: [], initialized: false,
    initialize: null, audio: (value) => emit('audio', value), pause: (value) => emit('pause', value),
    ad: (value) => { bridge.advertisement.interstitialState = value; emit('ad', value); },
  };
  window.bridge = {
    initialize: async () => {
      await new Promise((resolve) => { qa.initialize = resolve; });
      qa.initialized = true;
    },
    setGameLoadingProgress: (value) => qa.percentages.push(value),
    EVENT_NAME: { PAUSE_STATE_CHANGED: 'pause', AUDIO_STATE_CHANGED: 'audio', INTERSTITIAL_STATE_CHANGED: 'ad' },
    device: { type: navigator.maxTouchPoints ? 'mobile' : 'desktop' },
    platform: {
      language: 'es', isAudioEnabled: false, isPaused: false, on,
      async sendMessage(id) { qa.messages.push(id); },
      async sendCustomMessage(id) { qa.messages.push(id); },
    },
    storage: {
      async get(keys, tryParse) { return window.bridgeSave('get', keys, tryParse); },
      async set(keys, values) { return window.bridgeSave('set', keys, values); },
      async delete(keys) { return window.bridgeSave('delete', keys); },
    },
    advertisement: {
      isInterstitialSupported: true, interstitialState: null, on,
      showInterstitial(placement) { qa.placements.push(placement); qa.ad('loading'); },
    },
  };
}.toString()})()`;

const out = await mkdtemp(join(tmpdir(), 'gemcore-playgama-test-'));
let browser;
try {
  await build(out);
  browser = await chromium.launch();
  for (const phone of [false, true]) {
    const context = await browser.newContext({
      ...(phone ? devices['iPhone 13'] : { viewport: { width: 1280, height: 800 } }),
      reducedMotion: 'reduce',
    });
    const requests = [];
    const faults = [];
    let stored = null;
    let reads = 0;
    await context.exposeBinding('bridgeSave', (_, op, keys, value) => {
      assert.deepEqual(keys, ['gemcore.save.v2']);
      if (op === 'get') { assert.equal(value, false); reads++; return [stored]; }
      if (op === 'set') { [stored] = value; return; }
      assert.equal(op, 'delete');
      stored = null;
    });
    await context.addInitScript(({ now, random }) => {
      Date.now = () => now;
      Math.random = () => random;
      // Frame timestamps can precede effects created since that frame began.
      const requestFrame = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (cb) => requestFrame((time) => cb(time - 30));
      Object.defineProperty(window, 'localStorage', {
        get() { window.storageTouched = true; throw new Error('Direct localStorage access'); },
      });
      const createGain = AudioContext.prototype.createGain;
      AudioContext.prototype.createGain = function () {
        const gain = createGain.call(this);
        window.masterGain ??= gain.gain;
        return gain;
      };
    }, { now, random });
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      requests.push(url.href);
      if (url.origin !== host) { faults.push(`External runtime request: ${url.href}`); await route.abort(); return; }
      if (url.pathname === '/playgama-bridge.js') {
        await route.fulfill({ contentType: types['.js'], body: sdkMock });
        return;
      }
      const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
      try {
        await route.fulfill({ contentType: types[extname(file)] || 'application/octet-stream', body: await readFile(join(out, file)) });
      } catch (error) {
        faults.push(`${file}: ${error.message}`);
        await route.abort();
      }
    });
    const page = await context.newPage();
    page.on('pageerror', (error) => faults.push(error.message));
    const open = async () => {
      await page.goto(`${host}/?level=30`);
      await page.waitForFunction(() => window.qa?.initialize);
      assert.equal(await page.locator('#btn-play').count(), 0);
      assert.equal(await page.evaluate(() => window.qa.percentages.length), 0);
      await page.evaluate(() => window.qa.initialize());
      await page.waitForFunction(() => window.qa.messages.includes('game_ready'));
    };
    await open();
    assert.deepEqual(requests.slice(0, 3).map((url) => new URL(url).pathname), ['/', '/playgama-bridge.js', '/start.js']);
    assert.equal(await page.locator('#back-link').count(), 0);
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.deepEqual(await page.evaluate(() => window.qa.percentages), [0, 35, 65, 100]);
    await page.locator('#btn-play').click();
    await page.locator('#m-play').click();
    assert.match(await page.locator('#g-level').textContent(), /Level 1/);
    await page.waitForFunction(() => window.masterGain?.value === 0);
    await page.evaluate(() => window.qa.audio(true));
    await page.waitForFunction(() => window.masterGain?.value > 0.9);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#p-resume').count(), 0);

    const box = await page.locator('#board').boundingBox();
    const viewport = page.viewportSize();
    assert.ok(box.width > 0 && box.x >= 0 && box.y + box.height <= viewport.height);
    const state = createState(levelById(1), (now ^ 7919 ^ Math.floor(random * 1e9)) >>> 0);
    const tap = async ({ x, y }) => {
      const click = phone ? page.touchscreen.tap.bind(page.touchscreen) : page.mouse.click.bind(page.mouse);
      await click(box.x + (x + 0.5) * box.width / 8, box.y + (y + 0.5) * box.height / 8);
    };
    const { a, b } = findHint(state);
    await page.evaluate(() => window.qa.pause(true));
    await tap(a);
    await tap(b);
    assert.equal(await page.locator('#moves').textContent(), String(state.moves));
    assert.equal(await page.evaluate(() => window.masterGain.value), 0);
    await page.evaluate(() => window.qa.pause(false));

    while (state.status === 'play') {
      const { a, b } = findHint(state);
      assert.ok(resolveMove(state, a, b).valid);
      await tap(a);
      await tap(b);
      await page.waitForFunction((text) => document.querySelector('#sr-status').textContent.endsWith(text), `${state.moves} moves left.`);
    }
    assert.equal(state.status, 'won');
    await page.locator('#r-next').click();
    await page.waitForFunction(() => window.qa.placements.length === 1);
    assert.equal(await page.locator('#m-play').count(), 0);
    if (phone) {
      await page.evaluate(() => window.qa.ad('opened'));
      assert.equal(await page.locator('body').getAttribute('inert'), '');
      await page.evaluate(() => { window.qa.ad('closed'); });
    } else await page.evaluate(() => window.qa.ad('failed'));
    await page.locator('#m-play').click();
    assert.match(await page.locator('#g-level').textContent(), /Level 2/);
    assert.deepEqual(await page.evaluate(() => window.qa.placements), ['level_end']);
    assert.deepEqual(await page.evaluate(() => window.qa.messages), ['game_ready', 'gemcore_level_one_completed', 'gemcore_level_two_started']);
    await expectSaved();

    await open();
    assert.equal(reads, 2);
    await page.locator('#btn-play').click();
    await page.locator('#m-play').click();
    assert.match(await page.locator('#g-level').textContent(), /Level 2/);
    assert.equal(await page.evaluate(() => window.storageTouched), undefined);
    assert.deepEqual(faults, []);
    console.log(`Playgama ${phone ? 'touch' : 'desktop'}: first clear, ${phone ? 'opened/closed' : 'no-fill'} ad, and save reload passed`);
    await context.close();

    async function expectSaved() {
      for (let i = 0; i < 50 && !JSON.parse(stored)?.seen.playgamaLevelTwo; i++) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      const save = JSON.parse(stored);
      assert.ok(save.stars[1] > 0 && save.best[1] > 0 && save.seen.playgamaLevelTwo);
    }
  }
} finally {
  await browser?.close();
  await rm(out, { recursive: true, force: true });
}
