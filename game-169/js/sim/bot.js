// An auto-player. It plays through the same input the player uses, so the tests, the balance table
// and the title screen's attract demo all exercise the real rules. Pure, like the rest of js/sim.
//
// Each decision it tries a ring of moves (and standing still), runs every enemy bullet, laser and
// body forward a few tenths of a second along a straight line, and scores where the ship would be:
// danger first, then lining up under a target, drifting home to the lower field and grabbing items.
// `skill` (0..1) sets how far ahead it looks, how often it decides, how much it trembles and whether
// it panics into a bomb. 1 is a strong player; 0.5 a middling one; 0.2 a beginner.

import { PLAYER, NOVA } from '../config.js';
import { makeRng } from '../rng.js';
import { W, H, clamp } from './util.js';
import { boss } from './game.js';

const DIRS = [[0, 0]];
for (let i = 0; i < 16; i++) DIRS.push([Math.cos((i / 16) * Math.PI * 2), Math.sin((i / 16) * Math.PI * 2)]);
for (let i = 0; i < 8; i++) DIRS.push([Math.cos((i / 8 + 1 / 16) * Math.PI * 2) * 0.45, Math.sin((i / 8 + 1 / 16) * Math.PI * 2) * 0.45]);

export function makeBot({ skill = 1, seed = 7 } = {}) {
    return { skill, rng: makeRng(seed), every: Math.round(2 + (1 - skill) * 12), n: 0, last: { x: 0, y: 0 }, bombCd: 0 };
}

function danger(G, x, y, t, margin, blind) {
    let d = 0;
    for (const b of G.ebullets) {
        if (b.delay > t || b.t < blind) continue;            // a bullet this new hasn't been noticed yet
        const bx = b.x + b.vx * t, by = b.y + b.vy * t;
        const r = b.r + PLAYER.r + margin;
        const dd = (bx - x) ** 2 + (by - y) ** 2;
        if (dd < r * r) d += 1;
        else if (dd < (r * 2.2) ** 2) d += 0.08;
    }
    for (const l of G.lasers) {
        const live = l.t + t >= l.warn - 0.05 && l.t + t < l.warn + l.on;
        const soon = l.t + t >= l.warn - 0.5;
        if ((live || soon) && Math.abs(x - (l.x + (l.t + t > l.warn ? l.vx * t : 0))) < l.w / 2 + PLAYER.r + margin + 6 && y > (l.y0 || 0)) d += live ? 3 : 0.6;
    }
    for (const e of G.enemies) {
        if (e.dead) continue;
        const ex = e.x + e.vx * t, ey = e.y + (e.hy || 0) + e.vy * t;
        const r = (e.kind === 'boss' ? e.r * 0.9 : e.r) + PLAYER.bodyR + margin;
        if ((ex - x) ** 2 + (ey - y) ** 2 < r * r) d += 2;
    }
    return d;
}

function target(G) {
    const b = boss(G);
    if (b && b.armed) return b;
    let best = null, bs = -Infinity;
    for (const e of G.enemies) {
        if (e.dead || e.y < 0 || e.y > H * 0.75) continue;
        const s = -Math.abs(e.x - G.player.x) * 0.6 + e.y * 0.3 + (e.kind === 'mine' ? -60 : 0);
        if (s > bs) { bs = s; best = e; }
    }
    return best;
}

export function botInput(G, bot) {
    const p = G.player, sk = bot.skill;
    const out = { x: 0, y: 0, dx: 0, dy: 0, bomb: false, nova: false };
    if (!p.alive || G.over) return out;
    bot.bombCd = Math.max(0, bot.bombCd - 1 / 120);
    if (G.nova >= NOVA.max && G.novaT <= 0 && (boss(G) || G.enemies.length > 3)) out.nova = true;
    if (bot.n++ % bot.every) return { ...out, x: bot.last.x, y: bot.last.y };

    const look = 0.26, margin = 5, blind = (1 - sk) * 0.5;
    const tg = target(G);
    const homeY = tg && tg.kind === 'boss' ? 540 : 520;
    let best = DIRS[0], bestS = Infinity, nowDanger = 0;
    // a beginner sees fewer ways out: the eight main directions at full tilt, or standing still
    for (const [dx, dy] of sk < 0.5 ? DIRS.slice(0, 17).filter((_, i) => i % 2 === 0 || i === 0) : DIRS) {
        let s = 0;
        for (const f of [0.35, 0.7, 1]) {
            const t = look * f;
            const x = clamp(p.x + dx * PLAYER.speed * t, PLAYER.margin, W - PLAYER.margin);
            const y = clamp(p.y + dy * PLAYER.speed * t, PLAYER.minY, H - PLAYER.margin - 10);
            const dg = danger(G, x, y, t, margin, blind);
            s += dg * (1.6 - f) * 100;
            if (dx === 0 && dy === 0 && f === 0.35) nowDanger = dg;
        }
        const x = clamp(p.x + dx * PLAYER.speed * look, PLAYER.margin, W - PLAYER.margin);
        const y = clamp(p.y + dy * PLAYER.speed * look, PLAYER.minY, H - PLAYER.margin - 10);
        if (tg) s += Math.min(60, Math.abs(x - tg.x)) * 0.35;
        s += Math.abs(y - homeY) * 0.05;
        // don't hug the walls: it leaves no room to dodge
        s += Math.max(0, 40 - Math.min(x, W - x)) * 0.3 + Math.max(0, y - 560) * 0.6;
        for (const it of G.items) { const d = Math.hypot(it.x - x, it.y - y); if (d < 140 && it.y < H - 30) s -= (140 - d) * 0.06; }
        // commit: dithering between two escapes is how you fly into both
        if (dx === bot.last.x && dy === bot.last.y) s -= 12;
        s += bot.rng() * (1 - sk) * 25;
        if (s < bestS) { bestS = s; best = [dx, dy]; }
    }
    // a bot with nerve keeps a bomb for when it's cornered
    if (nowDanger >= 1 && bestS > 90 && G.bombs > 0 && G.bombT <= 0 && bot.bombCd <= 0 && bot.rng() < 0.2 + sk * 0.6) {
        out.bomb = true;
        bot.bombCd = 1.5;
    }
    bot.last = { x: best[0], y: best[1] };
    return { ...out, x: best[0], y: best[1] };
}
