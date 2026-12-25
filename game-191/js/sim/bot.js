// An auto-player that drives the same inputs as a person. It clears decks for the tests, plays runs for the balance
// table, and shops. `skill` (0..1) is how well it aims and dodges.

import { isBossDeck } from '../config.js';
import { ENEMIES } from './data/enemies.js';
import { ITEMS } from './data/items.js';
import { UPGRADE_IDS, UPGRADES } from './data/upgrades.js';
import { navGrid } from './gen.js';
import { los, passDoor, SOLID } from './nav.js';
import { angDiff, gunStats, curGun } from './state.js';
import { usable, doorPos } from './world.js';
import { act, supplies } from './shop.js';
import { storyQuests } from './quests.js';
import { shockOn } from './game.js';

export const makeBot = ({ skill = 0.7, thorough = 0.6 } = {}) => ({ skill, thorough, path: null, goal: null, re: 0, stuck: 0, px: 0, py: 0, side: 1, react: 0, skip: {} });

export function route(G, tx, ty) {
    const L = G.L, W = L.W; if (!G._nav) G._nav = navGrid(L);
    const shut = new Set();
    for (const o of L.objs) if (!o.dead && SOLID[o.k] && !['crate', 'barrel', 'tank'].includes(o.k) && !(o.k === 'chest' && o.used)) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!dx || !dy) shut.add(((o.y | 0) + dy) * W + (o.x | 0) + dx);
    const ok = (i) => { if (!G._nav[i] || shut.has(i)) return false; const d = L.doorAt[i]; if (d < 0) return true; const q = L.doors[d]; return passDoor(q) || (q.lock >= 1 && q.lock <= 4 && G.R.keys?.[q.lock] && !q.seal); };
    const from = new Int32Array(L.tile.length).fill(-1), q = [];
    const m = G.m, near = (x, y) => { let b = -1, bd = 9; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const i = ((y | 0) + dy) * W + (x | 0) + dx, d = Math.hypot((x | 0) + dx + 0.5 - x, (y | 0) + dy + 0.5 - y); if (G._nav[i] && ok(i) && d < bd) { bd = d; b = i; } } return b; };
    const s = near(m.x, m.y); if (s < 0) return null; from[s] = s; q.push(s);
    let end = -1;
    for (let h = 0; h < q.length; h++) {
        const c = q[h], x = c % W + 0.5, y = ((c / W) | 0) + 0.5;
        if (Math.hypot(x - tx, y - ty) < 2.05) { end = c; break; }
        for (const n of [c + 1, c - 1, c + W, c - W]) if (from[n] < 0 && ok(n)) { from[n] = c; q.push(n); }
    }
    if (end < 0) return null;
    const p = []; for (let c = end; c !== s; c = from[c]) p.push([c % W + 0.5, ((c / W) | 0) + 0.5]);
    return { p: p.reverse(), n: p.length };
}
export function goals(G, bot) {
    const L = G.L, out = [], hurt = G.m.hull / G.S.hull;
    const add = (o, w, id) => { if (!bot.skip[id]) out.push({ x: o.x, y: o.y, w, id, o }); };
    // with a cell in her arms there is one place to go; and no cell is picked up until the way there is open
    const haul = L.objective.kind === 'haul', sock = haul && L.objs.find((o) => o.k === 'socket');
    if (G.m.carry && sock) { add(sock, 0, sock.id); for (const d of G.drops) if (d.k === 'hull' && hurt < 0.8 && Math.hypot(d.x - G.m.x, d.y - G.m.y) < 7) add(d, -20, 'd' + d.i); return out; }
    const open = haul && !sock.used && G.seen[L.exit] && !!route(G, sock.x, sock.y); bot.open = open;
    for (const o of L.objs) {
        if (o.dead || o.used || !G.seen[o.room]) continue;
        if (o.k === 'socket') continue;
        if (o.k === 'beacon' && o.on) { add(o, -20, o.id); continue; }
        if (o.k === 'key') add(o, 4, o.id);
        else if (o.k === 'fuel') add(o, open ? 6 : 300, o.id);      // not before the way to the lift is known
        else if (o.job) add(o, 6, o.id);
        else if (o.k === 'med' && hurt < 0.6) add(o, 2, o.id);
        else if (o.k === 'gun' && G.R.guns.length < 2) add(o, 5, o.id);
        else if ((o.k === 'chest' && !(o.bait && hurt < 0.5)) && !G.ambush) add(o, 10, o.id);
        else if (['locker', 'footlocker', 'log'].includes(o.k)) add(o, 9, o.id);
        else if (o.k === 'crate' && bot.thorough > 0.5) add(o, 14, o.id);
        else if (o.k === 'lift' && G.live) add(o, G.L.rooms.some((r) => !G.seen[r.id]) && bot.thorough > 0.5 && hurt > 0.5 ? 60 : 1, o.id);
    }
    for (const f of G.foes) if (f.alpha) add(f, 6, 'f' + f.id); else if (f.k === 'nest' || f.warden || (G.bossFoe === f.id)) if (G.seen[f.room]) add(f, f.job ? 7 : 12, 'f' + f.id);
    for (const d of G.drops) if (['item', 'key', 'core', 'hull', 'power'].includes(d.k) && !(d.k === 'item' && G.R.hold.length >= G.S.hold) && !(d.k === 'hull' && hurt > 0.97)) add(d, 1, 'd' + d.i);
    for (const d of L.doors) if (!(G.seen[d.a] && G.seen[d.b]) && (d.lock === 0 || G.R.keys?.[d.lock])) { const c = doorPos(d); if (G.seen[d.a] || G.seen[d.b]) add(c, G.live && bot.thorough < 0.5 ? 80 : 11, 'D' + d.id); }
    if (haul && out.length && out.every((g) => g.o?.k === 'fuel')) bot.open = true;      // nothing else left to do: take it and look
    return out;
}
export function botInput(G, bot, dt = 1 / 60) {
    const m = G.m, inp = { x: 0, y: 0, aim: null, aimD: 9, fire: false, rocket: false, dash: false, use: false, useHeld: false };
    if (G.phase !== 'deck') return inp;
    // who to shoot
    let foe = null, fd = 1e9, close = 0;
    const w = gunStats(G, curGun(G)), reach = Math.min(w.range, 15) + 0.5;
    for (const f of G.foes) {
        if (f.dead || f.spawnT > 0) continue; const d = Math.hypot(f.x - m.x, f.y - m.y) - f.r;
        if (d < 5 && f.st !== 'sleep') close++;
        if (d > 15 || (f.k === 'choir' && !f.lit) || (f.k === 'stalker' && !(f.vis > 0) && d > 5) || !los(G, m.x, m.y, f.x, f.y)) continue;
        const s = d * (f.k === 'weaver' ? 0.4 : f.k === 'nest' ? 1.4 : ENEMIES[f.k].boss ? 1.2 : 1) * (f.st === 'sleep' ? 2 : 1); if (s < fd) { fd = s; foe = f; }
    }
    let vx = 0, vy = 0;
    if (foe) {
        const d = Math.hypot(foe.x - m.x, foe.y - m.y), lead = Math.min(0.5, d / (w.speed || 60)) * bot.skill, err = (1 - bot.skill) * 0.3;
        if (bot.tid !== foe.id) { bot.tid = foe.id; bot.react = (1 - bot.skill) * 0.55; } bot.react -= dt;
        inp.aim = Math.atan2(foe.y + foe.vy * lead - m.y, foe.x + foe.vx * lead - m.x) + Math.sin(G.t * 3.1 + foe.id) * err; inp.aimD = d;
        inp.fire = bot.react <= 0 && d < reach + foe.r && Math.abs(angDiff(m.aim, inp.aim)) < 0.3;
        const crowd = G.foes.filter((f) => !f.dead && f.st !== 'sleep' && Math.hypot(f.x - foe.x, f.y - foe.y) < 3).length;
        inp.rocket = inp.fire && m.rkT <= 0 && m.rk > 0 && d > 3 && (crowd >= 4 || (ENEMIES[foe.k].boss && m.rk > 0) || (foe.hp > 120 && m.rk > 2) || foe.k === 'nest');
        const want = foe.st === 'sleep' ? Math.min(reach - 1, 10) : Math.min(reach - 1.2, ENEMIES[foe.k].boss ? 7.5 : 6.5), a = Math.atan2(m.y - foe.y, m.x - foe.x);
        const push = d < want ? 1 : -0.7; vx += Math.cos(a) * push + Math.cos(a + 1.57 * bot.side) * 0.8; vy += Math.sin(a) * push + Math.sin(a + 1.57 * bot.side) * 0.8;
        if ((bot.turn = (bot.turn || 0) - dt) <= 0) { bot.turn = 1.2 + (G.t * 7 % 1); bot.side = -bot.side; }
        if (R2(G) && G.R.guns.length > 1) act(G, { t: 'swap' });
    }
    // danger
    let duck = false;
    const flee = (x, y, k) => { const a = Math.atan2(m.y - y, m.x - x); vx += Math.cos(a) * k; vy += Math.sin(a) * k; };
    if (bot.skill > 0.2) {
        for (const z of G.zones) if (z.foe) { const d = Math.hypot(z.x - m.x, z.y - m.y); if (z.k === 'ring') { if (d - z.r > 0 && d - z.r < 1.5) duck = true; } else if (d < z.r + 1.2) { flee(z.x, z.y, 3 * bot.skill); if (z.k === 'warn' && z.T - z.t < 0.25) duck = true; } }
        for (const b of G.bolts) { const dx = m.x - b.x, dy = m.y - b.y, d = Math.hypot(dx, dy); if (d < 5) { const t = (dx * b.vx + dy * b.vy) / (b.vx * b.vx + b.vy * b.vy); if (t > 0 && t < 0.7) { const mx = dx - b.vx * t, my = dy - b.vy * t, md = Math.hypot(mx, my) || 0.1; if (md < 1.4) { vx += mx / md * 1.8 * bot.skill; vy += my / md * 1.8 * bot.skill; if (d < 2) duck = true; } } } }
        for (const f of G.foes) if ((f.st === 'charge' || f.st === 'charging' || f.st === 'wind' || f.st === 'bite') && !f.dead) { const d = Math.hypot(f.x - m.x, f.y - m.y) - f.r; const big = f.k === 'brute' || ENEMIES[f.k].boss; if (d < (big ? 7 : 1.7)) { const a = Math.atan2(m.y - f.y, m.x - f.x); if (big) { vx += Math.cos(a + 1.5) * 2.4; vy += Math.sin(a + 1.5) * 2.4; if (d < 3.4 && f.st !== 'wind') duck = true; } else duck = duck || (f.t > 0.12 && d < 1.2); } else if (f.k === 'bloater' && d < 4) { flee(f.x, f.y, 2.5); duck = d < 2; } }
        if (close >= 5) duck = true;
        if (duck && m.dashCd <= 0 && m.bat > (m.carry ? 28 : 14) && ((G.t * 60 | 0) * 7919 % 97) / 97 < bot.skill * 0.5) inp.dash = true;
    }
    // where to go
    if ((bot.re -= dt) <= 0 || !bot.goal) {
        bot.re = 0.7; let best = null, bs = 1e9; bot.cand = 0;
        const gs = goals(G, bot).map((g) => ({ g, e: Math.hypot(g.x - m.x, g.y - m.y) + g.w * 3 })).sort((a, b) => a.e - b.e);
        for (const { g, e } of gs) { if (e >= bs || bot.cand > (best ? 10 : 60)) break; bot.cand++; const r = route(G, g.x, g.y); if (!r) continue; const s = r.n + g.w * 3; if (s < bs) { bs = s; best = { ...g, path: r.p }; } }
        if (!best && Object.keys(bot.skip).length) bot.skip = {};
        bot.goal = best;
    }
    // twenty-five quiet seconds on one thing that is not the job: leave it
    if (bot.goal && !foe && bot.goal.id === bot.same) { if ((bot.on = (bot.on || 0) + dt) > 25 && !bot.goal.o?.job && bot.goal.o?.k !== 'lift') { bot.skip[bot.goal.id] = 1; bot.goal = null; bot.on = 0; } } else if (bot.goal?.id !== bot.same) { bot.same = bot.goal?.id; bot.on = 0; }
    const g = bot.goal, near = m.near && G.L.objs.find((o) => o.id === m.near);
    if (near && usable(G, near) && !(near.k === 'fuel' && !bot.open) && (near.job || ['chest', 'med', 'log', 'gun', 'lift'].includes(near.k)) && !(near.k === 'med' && m.hull > G.S.hull * 0.7) && !(near.k === 'gun' && G.R.guns.length > 1) && !(near.k === 'chest' && near.bait && (foe || G.ambush)) && !bot.skip[near.id]) { if (!(near.k === 'lift' && g && g.o !== near)) { inp.use = true; inp.useHeld = true; if (!foe || fd > 4) { vx *= 0.15; vy *= 0.15; if (!foe && near.k !== 'lift') return inp; } } }
    if (g && (!foe || foe.st === 'sleep' ? true : G.ambush ? false : fd > 9) ) {
        while (g.path.length > 1 && Math.hypot(g.path[0][0] - m.x, g.path[0][1] - m.y) < 0.8) g.path.shift();
        const p = g.path[0] || [g.x, g.y], k = foe ? 0.7 : 3, dx = (g.path.length > 1 ? p[0] : g.x) - m.x, dy = (g.path.length > 1 ? p[1] : g.y) - m.y, l = Math.hypot(dx, dy) || 1;
        if (!(foe && ENEMIES[foe.k].boss)) { vx += dx / l * k; vy += dy / l * k; }
        if (g.o?.k === 'crate' && l < 6 && !foe && los(G, m.x, m.y, g.x, g.y) === true) { inp.aim = Math.atan2(g.y - m.y, g.x - m.x); inp.aimD = l; inp.fire = Math.abs(angDiff(m.aim, inp.aim)) < 0.12; }
    }
    // held up by something solid? shoot it, sidestep, forget it
    if (Math.hypot(m.x - bot.px, m.y - bot.py) < 0.35) bot.stuck += dt; else { bot.stuck = 0; bot.px = m.x; bot.py = m.y; }
    if (bot.stuck > 0.8 && !m.hold) { if (!foe) { const a = Math.atan2(vy, vx); inp.aim = a + Math.sin(G.t * 5) * 0.7; inp.aimD = 2; inp.fire = true; } const a = G.t * 2.3; vx += Math.cos(a) * 2; vy += Math.sin(a) * 2; if (bot.stuck > 1.6) inp.dash = true; if (bot.stuck > 4 && g) { bot.skip[g.id] = 1; bot.goal = null; bot.stuck = 0; } }
    const h = G.L.haz[(m.y | 0) * G.L.W + (m.x | 0)]; if (h === 2 && shockOn(G)) inp.dash = inp.dash || m.bat > 40;
    const l = Math.hypot(vx, vy); if (l > 0.05) { inp.x = vx / Math.max(1, l); inp.y = vy / Math.max(1, l); }
    // the hold
    if ((bot.hold = (bot.hold || 0) - dt) <= 0) { bot.hold = 0.4; useStuff(G, foe, close); }
    return inp;
}
const R2 = (G) => { const g = curGun(G), o = G.R.guns[1 - G.R.gi]; if (!o) return false; const dry = (q) => { const w = gunStats(G, q); return w.use === 'ammo' ? G.m.ammo < w.cost * 2 : G.m.bat < 25; }; return dry(g) && !dry(o); };
function useStuff(G, foe, close) {
    const m = G.m, S = G.S, at = (id) => G.R.hold.indexOf(id), use = (id) => { const i = at(id); return i >= 0 && act(G, { t: 'use', i }).ok; };
    if (m.hull < S.hull * 0.5 && (use('foam') || use('ration'))) return;
    if (m.ammo < 60 && use('drum')) return; if (m.bat < 20 && use('cell')) return; if (m.rk < 1 && use('rack')) return;
    if (at('jelly') >= 0 && m.hull < S.hull * 0.7) { use('jelly'); return; }
    if (at('plush') >= 0) { use('plush'); return; }
    if (foe && (close >= 4 || G.bossId)) { for (const id of ['sentry', 'coil', 'cryo', 'projector', 'decoy', 'egg', 'watch', 'gland', 'claw', 'mine', 'reactor']) if (use(id)) return; }
}

/** Topside and in the lift: spend sensibly, then go. Returns false when there is nothing left to do. */
export function botShop(G, { up = true } = {}) {
    const R = G.R;
    if (R.owed) { act(G, { t: 'offer' }); const like = ['canopy', 'follow', 'plates', 'wildfire', 'crit', 'shatter', 'jumper', 'reactive', 'drone', 'uplink', 'leech', 'bomblets', 'ricochet', 'opener', 'volatile', 'demo', 'capac', 'frost']; const pick = like.find((k) => R.offers.includes(k)) || R.offers[0]; if (pick) act(G, { t: 'perk', id: pick }); else { R.owed = 0; } return; }
    if (G.phase !== 'topside') return;
    for (const s of storyQuests(G.P)) { if (s.p >= s.q.n) act(G, { t: 'claim', who: s.who }); else if (!s.on) act(G, { t: 'accept', who: s.who }); }
    for (let i = G.P.contracts.length - 1; i >= 0; i--) if (G.P.contracts[i].p >= G.P.contracts[i].n) act(G, { t: 'claim', i });
    while (G.P.contracts.length < 3 && G.P.offers.length) if (!act(G, { t: 'take', i: 0 }).ok) break;
    const keep = ['foam', 'plush', 'jelly', 'sentry', 'coil', 'projector', 'cryo', 'egg'];
    for (let i = R.hold.length - 1; i >= 0; i--) if (!keep.includes(R.hold[i]) || R.hold[i] === R.wanted) act(G, { t: 'sell', i });
    act(G, { t: 'supply', id: 'hull' }); act(G, { t: 'fill' });
    if (R.guns.length < 2) { const i = R.stock.guns.findIndex((q) => q.price < R.scrip * 0.7); if (i >= 0) act(G, { t: 'buygun', i }); }
    const g = R.guns.reduce((a, b, i) => (R.guns[a].dmg + R.guns[a].rate >= b.dmg + b.rate ? a : i), 0);
    for (let n = 0; n < 12; n++) if (!(act(G, { t: 'track', i: g, k: 'dmg' }).ok || act(G, { t: 'sig', i: g, s: R.guns[g].sig ? R.guns[g].sig : 1 + (R.seed & 1) }).ok || act(G, { t: 'track', i: g, k: 'rate' }).ok || act(G, { t: 'rtrack', k: 'payload' }).ok || act(G, { t: 'track', i: g, k: 'eff' }).ok || act(G, { t: 'bore', i: g }).ok)) break;
    if (R.scrip > R.stock.mod?.price * 1.5) act(G, { t: 'buymod' });
    const fi = R.stock.items.findIndex((q) => q.id === 'foam' && q.n > 0); if (fi >= 0) act(G, { t: 'buy', i: fi });
    if (up) { const order = ['hull', 'gunnery', 'shield', 'battery', 'ordnance', 'patch', 'drone', 'phoenix', 'drums', 'servos', 'hold', 'purse', 'foundry', 'insure', 'reroll', 'lift']; for (let n = 0; n < 20; n++) { const id = order.filter((k) => (G.P.up[k] || 0) < UPGRADES[k].max).sort((a, b) => UPGRADES[a].cost(G.P.up[a] || 0) - UPGRADES[b].cost(G.P.up[b] || 0))[0]; if (!id || !act(G, { t: 'upgrade', id }).ok) break; } }
}
export { ITEMS, UPGRADE_IDS, supplies, isBossDeck };
