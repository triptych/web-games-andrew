// A player for the tests, the balance table, hints and the attract mode. It uses the same commands a person does. Pure.
import { CHARGE, FLIP } from '../config.js';
import { rule } from './machines.js';
import { jump, W, H, N, ix, cx, ry, around, matches, moves, gadget, isGad } from './board.js';
import { aimFor } from './game.js';
import { heading, bearing, pivot, entryX } from './ball.js';

/** How good is a swap? Tokens cleared, specials made, goals moved. */
function rate(G, { a, b }) {
    const A = G.cells[a], B = G.cells[b], goals = rule(G).missions[G.mi]?.goals.filter((g, i) => G.prog[i] < g.n) || [], wants = (k, c) => goals.some((g) => g.k === k && (c === undefined || g.c === c));
    if (jump(G, a, b) !== b) return 26; if (A.sp && B.sp) return A.sp === 'silver' || B.sp === 'silver' ? 40 : wants('pair') ? 38 : 24; if (A.sp === 'silver' || B.sp === 'silver') return 16;
    G.cells[a] = B; G.cells[b] = A; let s = 0;
    for (const g of matches(G)) {
        const long = Math.max(g.h, g.v); s += g.cells.length + (long >= 5 ? 14 : g.h >= 3 && g.v >= 3 ? 9 : long === 4 ? 6 : 0) + (wants('color', g.c) ? 5 : 0) + (g.c === rule(G).feed ? (wants('toy') ? 5 : 1.5) : 0); if (long > 3 && wants('special')) s += 6;
        for (const i of g.cells) {
            if (G.lamps[i] === 0) s += wants('lamps') ? 5 : 1; if (G.letters.some((l) => l.i === i && !l.on)) s += wants('letters') ? 9 : 2; if (G.cells[i].ice) s += wants('ice') ? 5 : 1; if (G.cells[i].sp) s += 7;
            for (const j of around(i)) { if (G.cells[j]?.k === 'boo') s += wants('boo') ? 3 : 0.5; }
        }
        const near = new Set(g.cells.flatMap((i) => around(i)).filter((j) => isGad(G.map[j])));
        for (const j of near) { const k = G.map[j], q = gadget(G, j); s += k === 'B' ? (wants('bumper') ? 6 : 2) : k === 'H' ? (wants('saucer') ? 8 : 2) : k === 'M' ? (wants('magnet') && q.n < 4 ? 7 : 1) : (k === 'D' || k === 'E') && !q.n ? (wants('bank') ? 8 : 2) : 0; }
        if (rule(G).eggs) for (const i of g.cells) for (let r = ry(i); r >= 0; r--) if (G.cells[ix(cx(i), r)]?.k === 'egg') s += wants('egg') ? 4 : 1;
    }
    G.cells[a] = A; G.cells[b] = B; return s + (rule(G).up ? -ry(a) : ry(a)) * 0.08;
}
export function best(G) { let m = null, bs = -1; for (const x of moves(G)) { const s = rate(G, x); if (s > bs) { bs = s; m = x; } } return m; }

/** The next command, or null when there is nothing to do. */
export function think(G, skill = 1, rnd = Math.sin) {
    const roll = Math.abs(rnd(G.turns * 12.9898 + G.score * 0.001 + G.nid)) % 1;
    if (G.charge >= CHARGE.full && (G.swaps <= 0 || G.charge >= CHARGE.max * (skill < 0.8 ? 1 : 0.75))) { let p = 0.5, d = 9; for (let k = 0; k <= 40; k++) { const e = Math.abs(entryX(k / 40) - G.skill - 0.5); if (e < d) { d = e; p = k / 40; } } return { t: 'plunge', power: roll < skill ? p : roll }; }
    if (G.encore && G.phase === 'idle') return { t: 'lastcall' };
    if (G.toy.ready && G.phase === 'idle') return { t: 'show', i: roll < skill ? aimFor(G) : -1 };
    if (roll < skill) {
        for (const g of G.gads) if (g.k === 'M' && g.n >= 4 && !g.cd) return { t: 'magnet', i: g.i };
        const want = rule(G).missions[G.mi]?.goals.some((g, i) => g.k === 'turn' && G.prog[i] < g.n); for (let n = 0; n < G.tables.length; n++) if (!G.tables[n].cd && (want || turnPays(G, n))) return { t: 'turn', n };
    }
    const L = moves(G); if (!L.length || G.swaps <= 0) return null;
    const m = roll < skill ? best(G) : L[Math.floor(roll * 997) % L.length]; return { t: 'swap', ...m };
}
export function turnPays(G, n) { const T = G.tables[n], I = [ix(T.c, T.r), ix(T.c + 1, T.r), ix(T.c + 1, T.r + 1), ix(T.c, T.r + 1)], S = I.map((i) => G.cells[i]); if (S.some((t) => !t)) return false; I.forEach((i, k) => { G.cells[i] = S[(k + 3) % 4]; }); const y = matches(G).length > 0; I.forEach((i, k) => { G.cells[i] = S[k]; }); return y; }

/** When to flip: a ball is over that flipper and coming down. slack > 0 is a worse player; aim waits for the spot that sends it to a lit ramp. */
export function flips(G, slack = 0, aim = false) {
    const o = { l: false, r: false, nudge: 0 }; if (G.phase !== 'ball') return o;
    for (const b of G.balls) for (const [s, k] of [['l', -1], ['r', 1]]) { const p = pivot(k), u = (p.x - b.x) * k / FLIP.len; if (u > 0.3 && u < 1.12 && !b.ride && b.vy > -1 && b.y > p.y - 0.35 + slack && b.y < p.y + 0.9) { if (aim) { const v = Math.max(0, Math.min(1, (u - 0.3) / 0.62)), miss = (c, x) => Math.abs(heading(G, b, k, x) - bearing(G, b, k, c)), L = [...G.run.lit], n = (G.run.cleans || 0) % L.length, order = [...L.slice(n), ...L.slice(0, n)], T = order.find((c) => { for (let x = v; x <= 1; x += 0.05) if (miss(c, x) < 0.09) return true; return false; }) ?? L[0], off = (x) => miss(T, x), now = off(v); let better = false; for (let x = v + 0.03; x <= 1; x += 0.04) if (off(x) < Math.min(0.09, now - 0.02)) better = true; if (better && now > 0.05 && b.vx * -k > 0.2) continue; } o[s] = true; } }
    return o;
}
/** Would this many cells still be reachable? Used by the tests. */
export const count = (G, f) => { let n = 0; for (let i = 0; i < N; i++) if (f(G.cells[i], i)) n++; return n; };
export { W, H };
