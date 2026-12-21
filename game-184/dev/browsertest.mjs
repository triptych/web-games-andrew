import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { findValidMove } from '../js/sim/board.js';
import { SAVE_KEY } from '../js/config.js';

const { chromium } = createRequire(new URL('../../dev/smoketest.mjs', import.meta.url))('playwright');
const url = `${process.env.BASE ?? 'http://127.0.0.1:8184'}/game-184/`;
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH });

async function open(options, noStorage = false) {
  const page = await browser.newPage({ reducedMotion: 'reduce', ...options });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  if (noStorage) await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
  });
  await page.goto(url);
  await page.locator('.gem-cell').last().waitFor();
  return { page, errors };
}

const readBoard = page => page.locator('.gem-cell').evaluateAll(cells => Array.from({ length: 7 }, (_, row) =>
  cells.slice(row * 7, row * 7 + 7).map(cell => cell.getAttribute('aria-label').split(' ')[0])));
const cell = (page, r, c) => page.locator(`.gem-cell[data-r="${r}"][data-c="${c}"]`);

try {
  const { page, errors } = await open({ viewport: { width: 1280, height: 800 } });
  assert.equal(await page.locator('#back-link').getAttribute('href'), '../index.html');
  const ids = await page.locator('[id]').evaluateAll(elements => elements.map(element => element.id));
  assert.equal(new Set(ids).size, ids.length, 'repeated rune and monster SVGs have distinct gradient IDs');
  const { r1, c1, r2, c2 } = findValidMove(await readBoard(page));
  await cell(page, 0, 0).focus();
  for (let i = 0; i < r1; i++) await page.keyboard.press('ArrowDown');
  for (let i = 0; i < c1; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  assert.equal(await cell(page, r1, c1).getAttribute('aria-pressed'), 'true');
  await page.keyboard.press(r2 > r1 ? 'ArrowDown' : 'ArrowRight');
  await page.keyboard.press('Enter');
  await page.locator('.gem-cell.matched').first().waitFor();
  assert.equal(await cell(page, r2, c2).evaluate(button => document.activeElement === button), true);

  // Drag to slide: press a rune and pull it half a cell toward its neighbour.
  await page.locator('#gemGrid[aria-busy="false"]').waitFor();
  const before = await readBoard(page);
  const drag = findValidMove(before);
  const box = await cell(page, drag.r1, drag.c1).boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let step = 1; step <= 5; step++) {
    await page.mouse.move(x + (drag.c2 - drag.c1) * box.width * 0.12 * step, y + (drag.r2 - drag.r1) * box.height * 0.12 * step);
  }
  await page.mouse.up();
  await page.locator('.gem-cell.matched').first().waitFor();
  await page.locator('#gemGrid[aria-busy="false"]').waitFor();
  assert.notDeepEqual(await readBoard(page), before, 'a drag swaps the runes');
  assert.equal(await page.locator('.gem-cell.selected').count(), 0, 'a drag does not leave a rune selected');

  await page.locator('[data-tab="upgrades"]').click();
  await page.locator('.btn-buy').first().click();
  assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).upgrades.atk, SAVE_KEY), 1);
  await page.reload();
  await page.locator('[data-tab="upgrades"]').click();
  assert.match(await page.locator('.upgrade-card h4').first().innerText(), /Lv\.1/);
  page.once('dialog', dialog => dialog.dismiss());
  await page.locator('#btnReset').click();
  assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).upgrades.atk, SAVE_KEY), 1);
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#btnReset').click();
  assert.equal(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).upgrades.atk, SAVE_KEY), 0);
  assert.deepEqual(errors, []);
  await page.close();

  for (const viewport of [{ width: 390, height: 664 }, { width: 844, height: 390 }]) {
    const { page: phone, errors: phoneErrors } = await open({ viewport, hasTouch: true, isMobile: true });
    const move = findValidMove(await readBoard(phone));
    const first = cell(phone, move.r1, move.c1);
    await first.scrollIntoViewIfNeeded();
    const size = await first.boundingBox();
    assert.ok(size.width >= 44 && size.height >= 44, `touch rune is ${size.width} × ${size.height}`);
    await first.tap();
    assert.equal(await first.getAttribute('aria-pressed'), 'true');
    await cell(phone, move.r2, move.c2).tap();
    await phone.locator('.gem-cell.matched').first().waitFor();
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(phoneErrors, []);
    await phone.close();
  }

  const { page: blocked, errors: blockedErrors } = await open({}, true);
  await blocked.locator('#save-status').waitFor();
  await blocked.locator('#btnAutoMatch').click();
  assert.equal(await blocked.locator('#btnAutoMatch').getAttribute('aria-pressed'), 'true');
  blocked.once('dialog', dialog => dialog.accept());
  await blocked.locator('#btnReset').click();
  assert.equal(await blocked.locator('#btnAutoMatch').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(blockedErrors, []);
  console.log('Desktop keyboard and drag, touch in both orientations, saves, reset and blocked storage passed.');
} finally {
  await browser.close();
}
