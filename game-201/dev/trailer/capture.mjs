/**
 * capture.mjs: real play for the trailer, one picture a frame: the game's own loop is stopped and the sim and the
 * effects are stepped by hand, so any machine gives smooth film.
 *   python3 -m http.server 8201 (repo root), then: node game-201/dev/trailer/capture.mjs      ONLY=jackpot
 * Writes raw/play-<name>.mp4 (1280x720, 24 fps).
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const RAW = path.join(path.dirname(fileURLToPath(import.meta.url)), 'raw'), FPS = 24, only = (process.env.ONLY || '').split(',').filter(Boolean);
const fight = (stage, squad, cast, at) => `__tm.start(${stage}); __tm.everyone(3, ${8 + stage}); G().stage = ${stage}; G().best = ${stage - 1}; G().squad = ${JSON.stringify(squad)}; __tm.act({ t: 'fight' }); __tm.until((g) => g.battle.wave === g.battle.list.length - 1 && g.battle.mode === 'fight' && g.battle.t > ${at}); G().battle.units.forEach((u) => { if (!u.side) { u.hp = u.max; u.mana = Math.min(u.mana, 60); } else if (u.boss) { u.hp = u.max * .8; u.sp = .6; u.brk = 26; } else u.hp = Math.max(u.hp, u.max * .7); }); cast = ${JSON.stringify(cast)};`;
// name, setup, seconds. `cast` = [[second, girl]…] Encores
const CLIPS = [
    ['battle', fight(5, ['bella', 'mimi', 'sylvie', 'luna'], [[.25, 'mimi'], [1.5, 'sylvie']], 14), 3],
    ['jackpot', fight(15, ['bella', 'pip', 'roxy', 'choco'], [[.1, 'pip'], [1.1, 'choco']], 30), 3],
    ['night', `__tm.start(12); __tm.everyone(3, 12); G().phase = 'night'; for (const k in G().booths) G().booths[k] = 4; __tm.act({ t: 'auto' }); __tm.act({ t: 'open' }); V().night.x = V().night.tx = 760; __tm.ff(12); pan = 150;`, 4],
];
await Promise.all(CLIPS.filter((c) => !only.length || only.includes(c[0])).map(async ([name, setup, len]) => {
    const dir = path.join(RAW, `f-${name}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await p.goto(`${process.env.BASE ?? 'http://127.0.0.1:8201'}/game-201/index.html?debug=1`); await p.waitForFunction(() => window.__tm && !document.getElementById('btn-gates').disabled);
    await p.evaluate(async (setup) => {
        window.requestAnimationFrame = () => 0; await new Promise((r) => setTimeout(r, 200)); await document.fonts.load('700 30px Fredoka');
        window.G = () => __tm.G; window.V = () => __tm.view; window.cast = []; window.pan = 0; let clock = 0;
        (0, eval)(setup);
        __tm.ui.measure = () => {}; V().top = 0; V().bottom = 0; V().wipe = 1; V().fade = 0; V().last = V().last || 'x'; V().battle.snap = true;
        window.film = (dt) => {
            for (const c of window.cast) if (!c[2] && clock >= c[0]) { c[2] = 1; const u = G().battle?.units.find((q) => q.kind === c[1]); if (u) { u.mana = 100; __tm.act({ t: 'encore', girl: c[1] }); } }
            const v = V(), hold = v.fx.stop > 0; if (hold) v.fx.stop -= dt; else __tm.ff(dt - 1e-6);
            if (window.pan) v.night.pan(window.pan * dt);
            clock += dt; if (hold) v.fx.step(0); v.fx.step = ((f) => f)(v.fx.step); const real = v.fx.step; v.fx.step = () => {}; if (hold) { /* the picture holds on a hard hit */ } v.frame(G(), 'play', dt, clock + 3); v.fx.step = real;
            return v.canvas.toDataURL('image/jpeg', .94);
        };
        for (let i = 0; i < 12; i++) film(1 / 48); V().fade = 0; V().wipe = 1;
        clock = 0; for (const c of window.cast) c.length = 2;
    }, setup);
    for (let i = 0; i < len * FPS; i++) fs.writeFileSync(path.join(dir, `${String(i).padStart(3, '0')}.jpg`), Buffer.from((await p.evaluate((dt) => film(dt), 1 / FPS)).split(',')[1], 'base64'));
    await b.close();
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', path.join(dir, '%03d.jpg'), '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', path.join(RAW, `play-${name}.mp4`)]);
    console.log(name);
}));
