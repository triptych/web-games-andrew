// The silver ball: a circle in the board's own units, bouncing off tokens, gadgets, the toy and two flippers. Pure, fixed step.
import { BALL, FLIP, TOY, DRAIN, SCORE } from '../config.js';
import { W, H, N, cx, ry, emit, add, boost, calls, gadget, strike, wave, feed } from './board.js';

export const pivot = (s) => ({ x: W / 2 + s * FLIP.dx, y: H + FLIP.y });
/** The slopes that feed the flippers: [x0, y0, x1, y1]. */
export const SLOPES = [[0, H + 0.6, W / 2 - FLIP.dx, H + FLIP.y - 0.08], [W, H + 0.6, W / 2 + FLIP.dx, H + FLIP.y - 0.08]];
export const entryX = (power) => W - 0.6 - power * (W - 1.2);

export function launch(G, power, n, free = false) {
    G.phase = 'ball'; G.flip = { l: FLIP.rest, r: FLIP.rest, vl: 0, vr: 0 }; G.run = { t: 0, hits: 0, saved: 0, nudges: 0, dead: false, free, bid: 1, kicks: 0 }; G.combo = 0; G.called = 0; G.chain = 1; G.balls = [];
    const x = entryX(power), skill = Math.abs(x - (G.skill + 0.5)) < 0.5;
    for (let k = 0; k < n; k++) G.balls.push(mk(G, n === 1 ? x : Math.max(0.5, Math.min(W - 0.5, x + (k - (n - 1) / 2) * 1.6)), k * 0.35));
    emit(G, 'launch', { power, x, n, skill, lane: G.skill });
    if (skill && n < 3) { const pts = add(G, SCORE.skill * G.pfx); emit(G, 'skill', { pts, lane: G.skill }); boost(G, 1, 4); }
}
const mk = (G, x, wait) => ({ id: G.run.bid++, x, y: BALL.top + 0.3, vx: (G.rng() - 0.5) * 2, vy: 1.5, wait, in: -1 });

/** Push a ball out of a circle. Returns the speed it came in at, or -1 for a miss. */
function bump(b, x, y, r, e, kick = 0) {
    const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1e-6, R = r + BALL.r; if (d >= R) return -1;
    const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny; b.x = x + nx * R; b.y = y + ny * R;
    if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; } if (kick) { const o = b.vx * nx + b.vy * ny; if (o < kick) { b.vx += (kick - o) * nx; b.vy += (kick - o) * ny; } }
    return Math.max(0, -v);
}
function seg(b, x0, y0, x1, y1, r, e, wx = 0, wy = 0, w = 0) {
    const ax = x1 - x0, ay = y1 - y0, t = Math.max(0, Math.min(1, ((b.x - x0) * ax + (b.y - y0) * ay) / (ax * ax + ay * ay))), px = x0 + ax * t, py = y0 + ay * t, dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy) || 1e-6, R = r + BALL.r;
    if (d >= R) return false; const nx = dx / d, ny = dy / d, sx = -w * (py - wy), sy = w * (px - wx), v = (b.vx - sx) * nx + (b.vy - sy) * ny; b.x = px + nx * R; b.y = py + ny * R;
    if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; } return true;
}

export function stepBall(G, inp, dt) {
    const R = G.run, F = G.flip; R.t += dt;
    if (inp.nudge && !R.dead) { R.nudges++; if (R.nudges > 3) { R.dead = true; G.pfx = 1; G.pfxT = 0; emit(G, 'tilt', { ball: true }); } else { for (const b of G.balls) { b.vx += inp.nudge * 3.2; b.vy -= 2.2; } emit(G, 'nudge', { d: inp.nudge, warn: R.nudges, ball: true }); } }
    for (const s of ['l', 'r']) { const want = inp[s] && !R.dead ? FLIP.up : FLIP.rest, o = F[s], k = FLIP.speed * dt; F[s] = want < o ? Math.max(want, o - k) : Math.min(want, o + k * 0.6); F['v' + s] = (F[s] - o) / dt; if (inp[s] && !F['on' + s] && !R.dead) emit(G, 'flip', { s }); F['on' + s] = !!inp[s]; }
    for (let k = G.balls.length - 1; k >= 0; k--) {
        const b = G.balls[k]; if (b.wait > 0) { b.wait -= dt; continue; }
        b.vy += BALL.g * dt; const sp = Math.hypot(b.vx, b.vy); if (sp > BALL.max) { b.vx *= BALL.max / sp; b.vy *= BALL.max / sp; }
        b.x += b.vx * dt; b.y += b.vy * dt; const ghost = R.t > BALL.life;
        if (b.x < BALL.r) { b.x = BALL.r; b.vx = Math.abs(b.vx) * 0.8; } else if (b.x > W - BALL.r) { b.x = W - BALL.r; b.vx = -Math.abs(b.vx) * 0.8; }
        if (b.y < BALL.top + BALL.r) { b.y = BALL.top + BALL.r; b.vy = Math.abs(b.vy) * 0.6; }
        if (!ghost) {
            if (b.y < 0.4 && bump(b, W / 2, TOY.y, TOY.r, 0.5, 4) > 0.5) { if (!R.free) G.toy.fed += 2; add(G, 10000 * G.pfx); emit(G, 'toyhit', { x: b.x, y: b.y }); feed(G); }
            const c0 = Math.floor(b.x - 0.7), r0 = Math.floor(b.y - 0.7); let inside = -1;
            for (let r = r0; r <= r0 + 2; r++) for (let c = c0; c <= c0 + 2; c++) {
                if (c < 0 || c >= W || r < 0 || r >= H) continue; const i = r * W + c, x = c + 0.5, y = r + 0.5, ch = G.map[i];
                if (ch === '#') { bump(b, x, y, 0.5, 0.6); continue; }
                if (ch !== '.') {
                    const g = gadget(G, i);
                    if (ch === 'S') { if (Math.hypot(b.x - x, b.y - y) < 0.55) { inside = i; if (b.in !== i) strike(G, g, 'ball'); } continue; }
                    const v = bump(b, x, y, 0.42, 0.6, ch === 'B' && R.kicks < 30 ? 6.5 : 0); if (v > 0.6) { R.kicks++; if (ch === 'B') G.combo++; strike(G, g, 'ball'); calls(G); } continue;
                }
                const t = G.cells[i]; if (!t) continue; const v = bump(b, x, y, BALL.token, 0.5, 1.6); if (v < 0 || t.k === 'egg') continue;
                R.hits++; G.combo++; add(G, SCORE.ball * (1 + Math.floor(R.hits / 8)) * G.pfx); wave(G, [[i, 0]], { by: 'ball' });
            }
            b.in = inside;
        }
        if (!ghost) for (const s of SLOPES) seg(b, ...s, 0.06, 0.35);
        if (!ghost) for (const [s, k] of [['l', -1], ['r', 1]]) { const p = pivot(k), a = F[s], dx = -k * Math.cos(a) * FLIP.len, dy = Math.sin(a) * FLIP.len; seg(b, p.x, p.y, p.x + dx, p.y + dy, FLIP.r, 0.25, p.x, p.y, -k * F['v' + s]); }
        if (Math.hypot(b.vx, b.vy) < 0.25) { b.vx += (G.rng() - 0.5) * 2; b.vy -= 1; }
        if (b.y > H + DRAIN) {
            G.balls.splice(k, 1);
            if (R.t < BALL.save + R.saved * 99 && !R.saved && !R.dead) { R.saved = 1; G.balls.push(mk(G, 0.6 + G.rng() * (W - 1.2), 0.5)); emit(G, 'saved', {}); } else emit(G, 'out', { x: b.x, left: G.balls.length });
        }
    }
}
export const cellsLeft = (G) => { let n = 0; for (let i = 0; i < N; i++) if (G.cells[i]) n++; return n; };
export { cx, ry };
