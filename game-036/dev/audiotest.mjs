// How loud each place is: node game-036/dev/audiotest.mjs   (about 20 s)
// Reads the level after the limiter. Everywhere should sit between about -33 and -17 dBFS with no
// peak over 0.8, so nothing distorts and no place is a jolt after the last one.
import { launch, openPage, goTo, pool } from './harness.mjs';
const PLACES = { shore: { at: 'pier', lx: 6, lz: -2 }, trail: { trail: 2, f: 0.4 }, forest: { region: 'forest' }, fountain: { at: 'garden', lz: 4 }, peak: { at: 'stones', lz: 12 }, library: { at: 'library', lx: 0, lz: 1, in: 1 }, cave: { cave: 24 }, 'camp at night': { at: 'camp', lz: 4, hour: 22 }, 'walking a trail': { trail: 2, f: 0.2, walk: 1 }, 'running, sand': { at: 'pier', lx: 6, lz: -6, walk: 2 } };
const browser = await launch(), out = {}; let bad = 0; const names = Object.keys(PLACES);
await pool([0, 1].map((k) => async () => {
    const page = await openPage(browser, { width: 480, height: 270 });
    await page.evaluate(async () => { (await import('/game-036/js/game/settings.js')).settings.set('music', 0); });
    for (const n of names.filter((_, i) => i % 2 === k)) {
        const v = PLACES[n]; await goTo(page, v); await page.waitForTimeout(1500); if (v.walk) { await page.keyboard.down('KeyW'); if (v.walk > 1) await page.keyboard.down('ShiftLeft'); }
        let e = 0, peak = 0; for (let i = 0; i < 5; i++) { await page.waitForTimeout(450); const m = await page.evaluate(() => __debugMeter()); e += 10 ** (m.rms / 10); peak = Math.max(peak, m.peak); }
        await page.keyboard.up('KeyW'); await page.keyboard.up('ShiftLeft'); const rms = 10 * Math.log10(e / 5), ok = rms > -34 && rms < -16 && peak < 0.8; if (!ok) bad++; out[n] = { dBFS: +rms.toFixed(1), peak: +peak.toFixed(2), ok };
    }
}), 2);
console.table(out); await browser.close(); process.exit(bad ? 1 : 0);
