// An auto-player. It plays through the same input the player uses, so the tests, the balance table and the
// title-screen demo all exercise the real rules. Pure, like the rest of js/sim.
//
// It kites: every creep, shot and boss attack pushes it away, loose tickets pull it in, and with nothing better to
// do it drifts toward a spot under the lip where its popgun can reach the creeps still on the tray.

import { FIELD, LIP, ARENA, FOES, BLEAK } from '../config.js';
import { makeRng } from '../rng.js';
import { SKILLS, canLearn } from './skills.js';

/** The order the bot learns skills in: cheap essentials first, then each branch's capstones. */
export const BOT_PLAN = ['quick', 'magnet', 'belly', 'double', 'golden', 'boots', 'pins', 'rings', 'cloud', 'heavy', 'striker',
    'lucky', 'morepins', 'second', 'breath', 'hide', 'sharp', 'sweet', 'gatling', 'bigtop', 'crystal'];

export function makeBot({ skill = 1, seed = 7 } = {}) {
    return { skill, rng: makeRng(seed), t: 0, think: 0, out: { x: 0, y: 0, a: false } };
}

export function botInput(G, bot, dt = 1 / 120) {
    bot.t += dt;
    bot.think -= dt;
    // a worse bot reacts later and wobbles more
    if (bot.think > 0) return { ...bot.out, a: false };
    bot.think = (1 - bot.skill) * 0.35;
    const p = G.player;
    let fx = 0, fy = 0;
    const push = (sx, sy, range, k) => {
        const dx = p.x - sx, dy = p.y - sy, d2 = dx * dx + dy * dy;
        if (d2 > range * range) return 0;
        const d = Math.sqrt(d2) || 0.01;
        const w = k / Math.max(0.35, d2);
        fx += (dx / d) * w; fy += (dy / d) * w;
        return d;
    };
    let close = Infinity;
    for (const f of G.foes) {
        const d = FOES[f.type];
        const r = f.r + 0.5;
        const k = d.boss ? 9 : f.st === 'dash' ? 6 : 1.6;
        const dist = push(f.x, f.y, 5.5 + r, k * (1 + r));
        if (dist) close = Math.min(close, dist - r);
        if (f.type === 'teddy' && f.st === 'wind') push(f.x, f.y, 4.6, 40);
        if (f.st === 'wind' && f.type === 'horse') {
            // step sideways off the line it is about to charge down
            const dx = p.x - f.x, dy = p.y - f.y, l = Math.hypot(dx, dy) || 1;
            fx += (-dy / l) * 3; fy += (dx / l) * 3;
        }
    }
    for (const b of G.ebul) {
        // only shots heading our way
        const dx = p.x - b.x, dy = p.y - b.y;
        if (dx * b.vx + dy * b.vy > 0) push(b.x, b.y, 3.2, 2.5);
    }
    const B = G.boss;
    if (B) {
        if (B.st !== 'enter') push(B.x, B.y, 6, 12);
        if (B.sweep && Math.abs(p.y - B.sweep.y) < 1.6) fy += (p.y >= B.sweep.y ? 1 : -1) * (p.y > FIELD.h - 3 ? -1 : 1) * 6;
        if (B.dive) push(B.x, B.y, 7, 30);
    }
    // walls
    fx += 1.5 / Math.max(0.3, p.x) ** 2 - 1.5 / Math.max(0.3, FIELD.w - p.x) ** 2;
    fy += 1.5 / Math.max(0.3, p.y - ARENA.top + 0.2) ** 2 - 1.5 / Math.max(0.3, FIELD.h - p.y) ** 2;

    const danger = Math.hypot(fx, fy);
    // tickets and prizes pull, more when it is calm
    let best = null, bd = Infinity;
    for (const it of G.items) {
        const d = (it.x - p.x) ** 2 + (it.y - p.y) ** 2;
        const w = it.kind === 'ticket' ? d : d * 0.4;
        if (w < bd) { bd = w; best = it; }
    }
    const calm = 1 / (1 + danger * 2);
    if (best) {
        const dx = best.x - p.x, dy = best.y - p.y, l = Math.hypot(dx, dy) || 1;
        const k = (G.player.hp < G.st.maxHp * 0.5 && best.kind === 'candy' ? 2.5 : 1) * calm * 1.4;
        fx += (dx / l) * k; fy += (dy / l) * k;
    } else {
        // home: under the lip, a little off centre, so the popgun reaches the tray
        const hx = FIELD.w / 2 + Math.sin(bot.t * 0.4) * 4;
        const hy = B ? BLEAK.y + 7 : LIP + 4.5;
        const dx = hx - p.x, dy = hy - p.y, l = Math.hypot(dx, dy);
        if (l > 0.5) { fx += (dx / l) * calm; fy += (dy / l) * calm; }
    }
    // wobble with less skill
    const n = (1 - bot.skill) * 1.2;
    fx += (bot.rng() - 0.5) * n; fy += (bot.rng() - 0.5) * n;

    const l = Math.hypot(fx, fy);
    const out = l > 0.05 ? { x: fx / l, y: fy / l } : { x: 0, y: 0 };
    let a = false;
    if (p.dashCd <= 0 && (close < 0.8 || (B && B.dive && Math.hypot(B.x - p.x, B.y - p.y) < 3)) && bot.rng() < bot.skill) a = true;
    bot.out = { ...out, a };
    return bot.out;
}

/** Spend tickets in the shop, in BOT_PLAN order. Returns the skills learned. */
export function botShop(G, learn) {
    const got = [];
    let again = true;
    while (again) {
        again = false;
        for (const id of BOT_PLAN) {
            if (canLearn(G.owned, Math.floor(G.tickets + 1e-6), id) === '') { learn(G, id); got.push(id); again = true; break; }
        }
    }
    return got;
}

export { SKILLS };
