// The silver ball. It races up the plunger lane, rides the arch, drops through a rollover lane and ploughs down the board,
// then it is yours to flip: into tokens, gadgets, two orbits, two slingshots and the toy. Pure, fixed step, in board units.
import { BALL, FLIP, TOY, DRAIN, SCORE, SHOTS, loadX, TRAIT } from '../config.js';
import { rule, MACHINES } from './machines.js';
import { note, deliver, matches, fall, W, H, N, cx, ry, around, emit, add, boost, calls, gadget, strike, wave, feed, open } from './board.js';

export const pivot = (s) => ({ x: W / 2 + s * FLIP.dx, y: H + FLIP.y });
/** The slopes that feed the flippers: [x0, y0, x1, y1]. */
export const SLOPES = [[0, H + 1.25, W / 2 - FLIP.dx, H + FLIP.y - 0.08], [W, H + 1.25, W / 2 + FLIP.dx, H + FLIP.y - 0.08]];
/** Slingshots: three corners each, the first edge is the one that kicks. */
const SLINGS = [-1, 1].map((s) => [[0.86, 0.08], [1.4, 0.84], [0.86, 0.7]].map(([x, y]) => [s < 0 ? x : W - x, H + y]));
/** The lower playfield differs: 'flip3' has a third flipper for the right slingshot, 'post' a post between the flippers, 'bridge' one wide centre ramp, 'captive' a caged ball. */
export const slings = (G) => (rule(G).low === 'flip3' ? [SLINGS[0]] : SLINGS);
export const third = (G) => (rule(G).low === 'flip3' ? { x: W - 0.2, y: H + 0.5, len: 1.4 } : null);
export const POST = { x: W / 2, y: H + 2.92, r: 0.13 }, CAPTIVE = { x: W / 2, y: H + 0.42, r: 0.27 };
/** Ramp mouths under the last row: [x, shot]. A hard shot into one climbs the wire over to the other side. */
/** The other six: a hole or a bumper in the middle or at the side, an orbit up the outside lanes, a post that comes and goes. x, y from the last row down. */
export const HOLE = { pond: { x: 0.5, y: 0.62, r: 0.34 }, crater: { x: W / 2, y: 0.5, r: 0.36 }, well: { x: W / 2, y: 0.5, r: 0.36 } };
export const hole = (G) => { const h = HOLE[rule(G).low]; return h ? { x: h.x, y: H + h.y, r: h.r } : null; };
export const TOAST = { x: W / 2, y: H + 0.55, r: 0.4 };
export const ghostPost = (t) => t % 5 < 2.8;
export const ramps = (G) => (rule(G).low === 'bridge' ? [[W / 2, 'C']] : [[1.95, 'L'], [W - 1.95, 'R']]);
export const shotsOf = (G) => (rule(G).low === 'bridge' ? ['C', 'T'] : rule(G).low === 'orbit' ? ['L', 'R', 'O'] : ['L', 'R', 'T']);
export const RAMP = { w: 0.46, y0: H - 0.1, y1: H + 0.45, v: 4 };
/** The flippers tire in a long run: a little shorter every second, so every run ends by itself. */
export const flipLen = (R) => FLIP.len * (1 - Math.max(0, Math.min(0.34, (R.t - (R.end ?? BALL.tired)) * 0.03)));
export const entryX = (power) => W - 0.6 - power * (W - 1.2);
export const toyAt = (G) => { const t = rule(G).toyAt; return t ? { x: t[0], y: t[1], r: TOY.r } : TOY; };
/** Where the moving mirrorball is, t seconds into a run. */
export const discoAt = (t) => ({ x: W / 2 + Math.sin(t * 1.25) * 2.3, y: H - 0.05 + Math.sin(t * 2.1) * 0.12, r: 0.38 });

/** Plastics that reach the top row are raised: the ball runs under them, or it would lie on top of them for seconds. */
const raised = new Map(); export function under(map) { if (raised.has(map)) return raised.get(map); const S = new Set(), Q = []; for (let c = 0; c < W; c++) if (map[c] === '#') { S.add(c); Q.push(c); } while (Q.length) { const i = Q.pop(); for (const j of around(i)) if (map[j] === '#' && !S.has(j)) { S.add(j); Q.push(j); } } raised.set(map, S); return S; }
/** Plastics in the bottom corners get one straight slope towards the middle, so nothing can lie on them. Returns [cells, slopes]. */
const corners = new Map(); function chutes(map) {
    if (corners.has(map)) return corners.get(map); const up = under(map), cells = new Set(), slopes = [];
    for (const s of [0, 1]) { const at = (c, r) => (s ? W - 1 - c : c) + r * W; if (map[at(0, H - 1)] !== '#' || up.has(at(0, H - 1))) continue; let top = H - 1, wide = 0; while (map[at(0, top - 1)] === '#') top--; for (let r = top; r < H; r++) { let c = 0; while (map[at(c, r)] === '#') cells.add(at(c++, r)); wide = Math.max(wide, c); } const m = (x) => (s ? W - x : x); slopes.push([m(0), top - 0.25, m(wide), H + 0.05]); }
    const o = [cells, slopes]; corners.set(map, o); return o;
}
const arch = (from, to) => { const o = []; for (let k = 0; k <= 10; k++) { const u = k / 10; o.push([from + (to - from) * u, -1.05 - 0.72 * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2) + Math.max(0, u - 0.8) * 1.6]); } return o; };
export const bridgeUp = (s) => { const m = (x) => W / 2 + s * x; return [[W / 2, H - 0.2], [W / 2, H - 1.5], [m(0.9), H - 2.4], [m(2.6), H - 3.2], [m(3.55), H / 2 - 0.4], [m(3.52), -0.6]]; };
/** On four machines the ramps cross over and come out on the other side. */
export const crossed = (G) => ['tea', 'moon', 'lucky', 'koi'].includes(G.m);
export const railUp = (s, over = false) => { if (over) { const m = (x) => (s < 0 ? x : W - x); return [[m(1.95), H - 0.2], [m(2.3), H - 1.0], [m(4.4), H - 1.9], [m(6.4), H - 2.6], [m(7.12), H / 2], [m(7.05), -0.6]]; } const m = (x) => (s < 0 ? x : W - x); return [[m(1.95), H - 0.2], [m(1.7), H - 1.1], [m(0.7), H - 1.9], [m(0.05), H - 2.7], [m(-0.12), H / 2], [m(-0.05), -0.6]]; };
/** Every other ramp shot comes straight back down the side to a flipper, so one good shot can follow another. */
export const inlane = (s) => { const m = (x) => (s < 0 ? x : W - x); return [[m(0.0), H - 1.7], [m(0.16), H - 0.5], [m(0.4), H + 0.5]]; };
export const laneUp = [[W + 0.52, H + 1.4], [W + 0.52, -0.7]];
function ride(b, pts, speed, end) { let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); b.ride = { pts, len, d: 0, v: speed, end }; }
function along(r) { let d = r.d; for (let i = 1; i < r.pts.length; i++) { const [a, b] = r.pts[i - 1], [c, e] = r.pts[i], L = Math.hypot(c - a, e - b); if (d <= L || i === r.pts.length - 1) { const k = Math.min(1, d / L); return [a + (c - a) * k, b + (e - b) * k]; } d -= L; } return r.pts[0]; }

/** What the ball can do for the mission, and which part of the table does it. */
const BALLWORK = { orbit: 'O', bridge: 'C', hole: 'hole', toast: 'toast', cups: 'cups', shots: 'lit', jackpot: 'lit', ball: '', bumper: '' };
export function errand(G) { const M = rule(G).missions[G.mi]; if (!M) return null; for (const [i, g] of M.goals.entries()) if (g.k in BALLWORK && G.prog[i] < g.n) return { g, have: G.prog[i], at: BALLWORK[g.k] }; return null; }
/** Which shots are lit at the start: all of them but one. */
const two = (G) => { const A = shotsOf(G), out = A.length > 2 ? G.rng.int(0, 2) : -1; return A.filter((k, i) => i !== out).join(''); };
/** A clean flip that nearly had a lit shot gets it: the last few degrees are on the house. */
function guide(G, b, q, a) { const R = G.run; let best = null, d = 0.15; for (const c of R.party > 0 ? shotsOf(G) : R.lit) { const m = Math.abs(bearing(G, b, q, c) - a); if (m < d) { d = m; best = c; } } return best ? a + (bearing(G, b, q, best) - a) * 0.75 : a; }
const trait = (G) => TRAIT[G.skin] || {};
export function launch(G, power, n, free = false) {
    G.phase = 'ball'; G.flip = { l: FLIP.rest, r: FLIP.rest, vl: 0, vr: 0, hl: 0, hr: 0 }; G.run = { t: 0, hits: 0, shots: 0, x: loadX(G.peak), quick: 0, quickT: 0, cage: 0, lit: G.encore || trait(G).lit ? shotsOf(G).join('') : two(G), end: BALL.tired + (rule(G).tire || 0) + (trait(G).tired || 0), zone: 0, free0: 0, drop: 0, fresh: 0, party: 0, saves: n, nudges: 0, dead: false, tired: false, free, bid: 1, kicks: 0, lanes: 0, toy: 0, cup: 0, low: 0 }; G.combo = 0; G.called = 0; G.chain = 1; G.balls = [];
    const x = entryX(power), skill = Math.abs(x - (G.skill + 0.5)) < 0.5 ? G.skill : -1;
    for (let k = 0; k < n; k++) G.balls.push(plunged(G, n === 1 ? x : Math.max(0.5, Math.min(W - 0.5, x + (k - (n - 1) / 2) * 1.6)), k * 0.45, n < 3 && k === 0 ? skill : -1));
    // one token up the board is marked for a few seconds: steer into it and it counts as a lit shot
    { const L = []; for (let i = W * 2; i < N - W; i++) if (G.cells[i] && !G.cells[i].k && Math.abs(cx(i) + 0.5 - x) < 2.6 && Math.abs(cx(i) + 0.5 - x) > 0.8) L.push(i); G.run.mark = L.length ? G.rng.pick(L) : -1; G.run.markT = 7; }
    emit(G, 'launch', { power, x, n, lane: G.skill, lit: G.run.lit, load: G.run.x }); if (!free) G.peak = 0;
}
const mk = (G, x, y) => ({ id: G.run.bid++, x, y, vx: 0, vy: 0, r: BALL.r, wait: 0, in: -1, hot: 0, hold: 0, skill: -1 });
function plunged(G, x, wait, skill) { const b = mk(G, laneUp[0][0], laneUp[0][1]); b.wait = wait; b.skill = skill; ride(b, [...laneUp, ...arch(W + 0.4, x)], 21, [(G.rng() - 0.5) * 1.2 - 0.6, 4]); return b; }
/** One more ball in play, from the plunger. */
function another(G, why) { if (G.balls.length >= 4) return; G.balls.push(plunged(G, 0.8 + G.rng() * (W - 1.6), 0.15, -1)); emit(G, 'addball', { why, n: G.balls.length }); }

/** Push a ball out of a circle. Returns the speed it came in at, or -1 for a miss. */
function bump(b, x, y, r, e, kick = 0) {
    const dx = b.x - x, dy = b.y - y, d = Math.hypot(dx, dy) || 1e-6, R = r + b.r; if (d >= R) return -1;
    const nx = dx / d, ny = dy / d, v = b.vx * nx + b.vy * ny; b.x = x + nx * R; b.y = y + ny * R;
    if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; } if (kick) { const o = b.vx * nx + b.vy * ny; if (o < kick) { b.vx += (kick - o) * nx; b.vy += (kick - o) * ny; } }
    return Math.max(0, -v);
}
/** The same for a capsule; w turns it about (wx, wy). Returns the speed into it, or -1. */
function seg(b, x0, y0, x1, y1, r, e, wx = 0, wy = 0, w = 0, kick = 0) {
    const ax = x1 - x0, ay = y1 - y0, t = Math.max(0, Math.min(1, ((b.x - x0) * ax + (b.y - y0) * ay) / (ax * ax + ay * ay))), px = x0 + ax * t, py = y0 + ay * t, dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy) || 1e-6, R = r + b.r;
    if (d >= R) return -1; const nx = dx / d, ny = dy / d, sx = -w * (py - wy), sy = w * (px - wx), v = (b.vx - sx) * nx + (b.vy - sy) * ny; b.x = px + nx * R; b.y = py + ny * R;
    if (v < 0) { b.vx -= (1 + e) * v * nx; b.vy -= (1 + e) * v * ny; } if (kick && v < -0.6) { const o = b.vx * nx + b.vy * ny; b.vx += Math.max(0, kick - o) * nx; b.vy += Math.max(0, kick - o) * ny; } return Math.max(0, -v);
}
/** What a run's points are multiplied by: the playfield, and the combo that loaded the ball. */
const px = (G) => G.pfx * G.run.x;
/** Lit shots are worth more on the later machines, where the flippers help less with the aim. */
const brave = (G) => 1 + 2.6 * (1 - help(G));
/** An aimed shot: left ramp, right ramp or the toy. The lit one builds towards a jackpot, and the count carries over from one run to the next. */
function shot(G, k) {
    const R = G.run, was = R.last, lit = R.party > 0 || R.lit.includes(k); if (!lit) { R.quick = 0; R.quickT = 0; add(G, SHOTS.dim * px(G)); emit(G, 'shot', { k, lit, n: G.shots }); return; }
    // the one just made goes out and the dark one comes on, so there is always more than one thing to aim at
    note(G, 'shots'); R.shots++; R.drop = R.drop || 0.35; // after the first Wizard of a game an insert takes two shots to fill, then three
    G.sub = (G.sub || 0) + 1; const step = 1 + Math.min(2, G.wizards || 0), filled = G.sub >= step; if (filled) { G.sub = 0; G.shots = G.shots % 9 + 1; } R.quick = R.quickT > 0 ? R.quick + 1 : 1; R.quickT = SHOTS.quick; const sweet = R.sweet > 0 ? 2 : 1, pts = add(G, SHOTS.value * brave(G) * (1.4 + G.shots / 3) * Math.min(4, R.quick) * sweet * (k !== R.last && R.last ? (R.party > 0 ? 2 : 1.75) : 1) * px(G)), J = filled ? SHOTS[G.shots] : null, all = shotsOf(G); if (R.party > 0 || G.encore) R.lit = all.join(''); else if (all.length > 2) R.lit = all.filter((x) => x !== k).join(''); emit(G, 'shot', { k, lit, n: G.shots, pts, next: R.lit, quick: R.quick, sweet }); R.sweet = 0; R.last = k; if (R.party > 0) R.partied = (R.partied || 0) + 1;
    if (J) { const p = add(G, SHOTS.jackpot * brave(G) * J[2] * sweet * (k !== was ? 1.5 : 1) * px(G)); emit(G, 'call', { name: J[0], say: J[1], tier: J[2], pts: p, combo: G.shots, run: true, shot: true }); note(G, 'jackpot'); if (G.shots === 9) { G.wizards = (G.wizards || 0) + 1; R.party = 15; R.lit = all.join(''); emit(G, 'party', {}); } }
}
function hitToy(G, b) {
    const R = G.run, m = rule(G), T = toyAt(G); if (!R.free) { G.toy.fed += 2; feed(G); } add(G, 10000 * px(G)); R.toy++; emit(G, 'toyhit', { x: b.x, y: b.y, n: R.toy }); if (R.zone) shot(G, 'T');
    let k = m.trick; if (k === 'wish') { k = G.rng.pick(['fire', 'flip', 'lowg']); if (k === 'lowg') R.low = 6; if (k === 'flip') R.toy = 2; emit(G, 'trick', { k: 'wish', got: k }); }
    if (k === 'fire') { b.hot = 5; emit(G, 'trick', { k }); } else if (k === 'flip' && R.toy % 2 === 0) { emit(G, 'trick', { k }); another(G, 'flip'); } else if (k === 'swallow') { b.hold = 0.85; b.x = T.x; b.y = T.y; b.vx = b.vy = 0; emit(G, 'trick', { k }); }
}
/**
 * A lit shot refills the board while the ball is out: everything drops, and whatever lines up goes off under the ball and counts in the run.
 * It never feeds the toy or the plunger (see wave), so a run can't pay for the next one.
 */
function refill(G, dt) {
    const R = G.run; if (!R.drop || (R.drop -= dt) > 0) return; R.drop = 0;
    if (R.fresh < 0) { R.fresh = -R.fresh; fall(G); R.drop = 0.42; return; }
    if (R.fresh) { const g = matches(G); if (!g.length) { R.fresh = 0; return; } R.fresh++; G.chain = R.fresh; const n = g.reduce((a, x) => a + x.cells.length, 0); wave(G, g.flatMap((x) => x.cells.map((i) => [i, 0])), { groups: g, by: 'ball' }); R.hits += n; G.chain = 1; emit(G, 'cascade', { n: R.fresh - 1, cells: g[0].cells }); R.drop = 0.24; R.fresh = -R.fresh; return; }
    emit(G, 'refill', {}); fall(G); R.fresh = 1; R.drop = 0.5;
}
/** The ball goes through a token and takes it with it. */
function plough(G, b, i, nx) {
    const R = G.run, m = rule(G); R.hits++; if (i === R.mark && R.markT > 0) { R.mark = -1; emit(G, 'marked', { i }); shot(G, R.lit[0]); } add(G, SCORE.ball * (trait(G).token || 1) * (1 + Math.min(4, Math.floor(R.hits / 12))) * px(G)); if (b.power > 0) { b.pierce++; emit(G, 'pierce', { n: b.pierce, i }); if (b.pierce >= 9 && !(b.star > 0)) b.power = 0; } else { b.vx = b.vx * BALL.drag + nx * 0.45; b.vy *= BALL.drag; } if (m.trick === 'snowball') b.r = Math.min(0.31, b.r + 0.006);
    const seeds = [[i, 0]]; if (b.hot > 0) for (const j of around(i)) if (open(G, j) && G.cells[j] && G.cells[j].k !== 'egg') { seeds.push([j, 0.04]); R.hits++; if (j === R.mark && R.markT > 0) { R.mark = -1; emit(G, 'marked', { i: j }); shot(G, R.lit[0]); } } wave(G, seeds, { by: 'ball' });
}

/** How far a flipper helps with the aim: a lot on the first machines, less on the later ones, least in wizard mode. */
export const help = (G) => (G.mod === 'wizard' ? 0.45 : [1, 1, 1, 0.9, 0.85, 0.8, 0.75, 0.75, 0.75, 0.7][MACHINES.findIndex((m) => m.id === G.m)] ?? 1);
/** The angle from a ball to a shot, for a flipper on side q. */
export const bearing = (G, b, q, k) => { const T = toyAt(G), r = k === 'T' ? [T.x, T.y] : k === 'O' ? [q < 0 ? 0.4 : W - 0.4, H + 0.5] : [ramps(G).find((x) => x[1] === k)?.[0] ?? 3.5, H + 0.2]; return Math.atan2(-q * (r[0] - b.x), b.y - r[1]); };
/** Where each part of a flipper sends the ball, as angles from straight up towards the far side. u: 0 at the pivot, 1 at the tip. */
export function heading(G, b, q, u) {
    const to = (x, y) => Math.atan2(-q * (x - b.x), b.y - y), T = toyAt(G), R = ramps(G), own = q < 0 ? R[0] : R[R.length - 1], far = q < 0 ? R[R.length - 1] : R[0], t = to(T.x, T.y), side = q < 0 ? 0.4 : W - 0.4;
    const P = own === far ? [[0, -0.08], [0.32, t], [0.72, to(own[0], H + 0.2)], [1, 0.95]] : [[0, rule(G).low === 'orbit' ? to(side, H + 0.5) : to(own[0], H + 0.2) - 0.14], [rule(G).low === 'orbit' ? 0.12 : 0.01, rule(G).low === 'orbit' ? to(side, H + 0.5) : to(own[0], H + 0.2) - 0.14], [0.26, to(own[0], H + 0.2)], [0.5, t], [0.78, to(far[0], H + 0.2)], [1, to(far[0], H + 0.2) + 0.14]];
    for (let i = 1; i < P.length; i++) if (u <= P[i][0]) { const [u0, a0] = P[i - 1], [u1, a1] = P[i]; let k = (u - u0) / (u1 - u0); k = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2; const h = help(G); return (a0 + (a1 - a0) * k) * h + (-0.14 + u * 1.02) * (1 - h); } return P[P.length - 1][1];
}
/**
 * A flipper stroke that meets the ball. Where along the flipper it is caught sets the direction: near the pivot it goes straight up its own side,
 * at the tip right across. Flips that hit nothing heat the coil, and a hot coil is weak, so timing beats mashing.
 */
function flipHit(G, b, p, q, L, s) {
    const F = G.flip, R = G.run, h = F['h' + s], clean = h < 0.35 && F['a' + s] > 0, u = Math.max(0, Math.min(1, ((p.x - b.x) * q / L - 0.3) / 0.62)), v = Math.hypot(b.vx, b.vy), a0 = heading(G, b, q, u) + (G.rng() - 0.5) * (0.06 + F['h' + s] * 0.9), a = clean ? guide(G, b, q, a0) : a0, pow = h > 0.55 ? 6.4 : Math.min(BALL.max, Math.max(v, 13.5)) * (1 - 0.35 * h); F['a' + s] = 0; if (clean) { add(G, 6000 * Math.min(5, 1 + (R.neat || 0)) * px(G)); R.neat = (R.neat || 0) + 1; b.power = 0.95; b.pierce = 0; R.sweet = 4; R.cleans = (R.cleans || 0) + 1; emit(G, 'clean', { s, x: b.x, y: b.y, n: R.cleans }); }
    // the toy is lit and the ball is headed for it: a power shot, straight up the table through everything in the way
    if (clean && !b.star && shotsOf(G).includes('T') && (R.party > 0 || R.lit.includes('T')) && Math.abs(a - Math.atan2(-q * (toyAt(G).x - b.x), b.y - toyAt(G).y)) < 0.13) { b.star = 1.3; b.home = 0.4; b.power = 1.3; emit(G, 'power', { x: b.x, y: b.y }); }
    if (clean) { const sp = Math.max(pow, 15); b.vx = -q * Math.sin(a) * sp; b.vy = -Math.cos(a) * sp; return; }
    b.vx = b.vx * 0.25 - q * Math.sin(a) * pow * 0.75; b.vy = b.vy * 0.25 - Math.cos(a) * pow * 0.75;
}
export function stepBall(G, inp, dt) {
    const R = G.run, F = G.flip, m = rule(G), T = toyAt(G); R.t += dt; R.low = Math.max(0, R.low - dt); R.cup = Math.max(0, R.cup - dt); R.quickT = Math.max(0, R.quickT - dt); R.markT = Math.max(0, R.markT - dt); if (R.mark >= 0 && R.markT > 0 && !R.drop && !G.cells[R.mark]) { const L = []; for (let i = W * 2; i < N - W; i++) if (G.cells[i] && !G.cells[i].k && Math.abs(cx(i) - cx(R.mark)) < 3) L.push(i); R.mark = L.length ? G.rng.pick(L) : -1; emit(G, 'mark', { i: R.mark }); } if (R.party > 0 && (R.party -= dt) <= 0) { R.party = 0; if (shotsOf(G).length > 2 && !G.encore) R.lit = two(G); emit(G, 'partyover', { lit: R.lit }); } R.sweet = Math.max(0, (R.sweet || 0) - dt); R.holeT = Math.max(0, (R.holeT || 0) - dt); refill(G, dt);
    if (inp.nudge && !R.dead) { R.nudges++; if (R.nudges > 3) { R.dead = true; G.pfx = 1; G.pfxT = 0; emit(G, 'tilt', { ball: true }); } else { for (const b of G.balls) if (!b.ride) { b.vx += inp.nudge * 3.2; b.vy -= 2.6; } emit(G, 'nudge', { d: inp.nudge, warn: R.nudges, ball: true }); } }
    for (const s of ['l', 'r']) { const h = F['h' + s], want = inp[s] && !R.dead ? FLIP.up + (FLIP.rest - FLIP.up) * 0.62 * h : FLIP.rest, o = F[s], k = FLIP.speed * (1 - 0.72 * h) * dt; F[s] = want < o ? Math.max(want, o - k) : Math.min(want, o + FLIP.speed * 0.5 * dt); F['h' + s] = Math.max(0, h - FLIP.cool * dt); if (F['a' + s] > 0 && (F['a' + s] -= dt) <= 0) { F['h' + s] = Math.min(1, F['h' + s] + FLIP.heat); R.neat = 0; R.sweet = 0; } F['v' + s] = (F[s] - o) / dt; if (inp[s] && !F['on' + s] && !R.dead) {
        // a press also turns the rollover lamps, and leans a ball that is up among the tokens that way
        R.lanes = s === 'l' ? (R.lanes >> 1) | ((R.lanes & 1) << (W - 1)) : ((R.lanes << 1) & ((1 << W) - 1)) | (R.lanes >> (W - 1)); const high = G.balls.length && G.balls.every((b) => b.y < H - 0.3 || b.wait > 0);
        if (high && R.steer <= 0) { R.steer = 0.3; for (const b of G.balls) if (!b.ride && !(b.hold > 0) && !(b.wait > 0)) b.vx += s === 'l' ? -2.6 : 2.6; emit(G, 'steer', { d: s === 'l' ? -1 : 1 }); }
        if (!high) F['a' + s] = 0.16; emit(G, 'flip', { s, hot: F['h' + s] > 0.6 });
    } F['on' + s] = !!inp[s]; }
    // a long run gets heavier, never dead: the flippers work to the end. Only a ball stuck for a minute is let fall through
    if (R.t > R.end && !R.tired) { R.tired = true; emit(G, 'tired', {}); } const heavy = 1 + Math.max(0, Math.min(1.6, (R.t - R.end) * 0.07)), g0 = BALL.g * heavy * (trait(G).g || 1), light = ((m.trick === 'lowg' || m.lowg) && R.t < 14) || R.low > 0, up = under(G.map), [corner, chute] = chutes(G.map), ghost = R.t > BALL.life; R.steer = Math.max(0, (R.steer || 0) - dt);
    for (let k = G.balls.length - 1; k >= 0; k--) {
        const b = G.balls[k]; if (b.wait > 0) { b.wait -= dt; continue; } b.hot = Math.max(0, b.hot - dt); if (b.free > 0) b.free -= dt;
        if (b.hold > 0 && b.sunk) { b.hold -= dt; if (b.hold <= 0) { b.sunk = false; const side = b.x < 1; b.vx = side ? 4.5 : (G.rng() - 0.5) * 7; b.vy = side ? -9 : -13.5; b.y -= 0.45; R.holeT = 1; emit(G, 'kick', { x: b.x, y: b.y }); } continue; }
        if (b.hold > 0) { b.hold -= dt; if (b.hold <= 0) { const a = -Math.PI / 2 + (G.rng() - 0.5) * 1.7; b.x = T.x + Math.cos(a) * (T.r + b.r + 0.06); b.y = T.y + Math.sin(a) * (T.r + b.r + 0.06); b.vx = Math.cos(a) * 11; b.vy = Math.sin(a) * 11; emit(G, 'spit', {}); } continue; }
        if (b.ride) { const r = b.ride; r.d += r.v * dt; r.v = Math.max(9, r.v - 9 * dt); [b.x, b.y] = along(r); if (r.d >= r.len) { [b.vx, b.vy] = r.end; b.ride = null; if (b.skill >= 0) { const pts = add(G, SCORE.skill * px(G)); emit(G, 'skill', { pts, lane: b.skill }); boost(G, 1, 4); b.skill = -1; } } continue; }
        const y0 = b.y, among = b.y > 0 && b.y < H; if (b.star > 0) { b.star -= dt; if ((b.home -= dt) > 0) { const dx = T.x - b.x, dy = T.y - b.y, d = Math.hypot(dx, dy) || 1; b.vx = dx / d * 15; b.vy = dy / d * 15; } } if (b.power > 0) { b.power -= dt; if (b.vy > -4) b.power = 0; } b.vy += (b.power > 0 ? 0 : 1) * g0 * (light && !(among && b.vy > 0) ? 0.55 : among ? 1.18 : 1) * dt; if (m.trick === 'current') for (const [r, d] of m.belts) if (Math.floor(b.y) === r) b.vx += d * 16 * dt;
        const sp = Math.hypot(b.vx, b.vy); if (sp > BALL.max) { b.vx *= BALL.max / sp; b.vy *= BALL.max / sp; } b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.8; } else if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * 0.8; } if (b.y < BALL.top + b.r) { b.y = BALL.top + b.r; b.vy = Math.abs(b.vy) * 0.6; }
        if (!ghost) {
            // a ball that dawdles up top is let past the toy
            b.top = b.y < 0.3 ? (b.top || 0) + dt : b.y > 2 ? 0 : b.top || 0; const late = b.top > 1.3; if (late && b.y < 0.3) { b.vy = Math.max(b.vy, 2.5); }
            // rollover lanes under the arch
            if ((y0 < -0.15) !== (b.y < -0.15)) { const c = Math.max(0, Math.min(W - 1, Math.floor(b.x))); if (!(R.lanes >> c & 1)) { R.lanes |= 1 << c; add(G, 3000 * px(G)); emit(G, 'lane', { c }); if (R.lanes === (1 << W) - 1) { R.lanes = 0; const pts = add(G, 80000 * px(G)); emit(G, 'lanes', { pts }); boost(G, 1, 4); } } }
            // ramps
            const M = b.vy < -RAMP.v && b.y > RAMP.y0 && b.y < RAMP.y1 && ramps(G).find(([x]) => Math.abs(b.x - x) < RAMP.w && !(b.star > 0));
            if (M) { const c = M[1] === 'C', s = c ? (R.shots % 2 ? 1 : -1) : M[1] === 'L' ? -1 : 1, ov = !c && crossed(G), e = ov ? -s : s, back = (R.loops = (R.loops || 0) + 1) % 2 === 1, to = e < 0 ? W - 1.3 : 1.3; if (back) { const h = inlane(e); ride(b, [[b.x, b.y], ...(c ? bridgeUp(s) : railUp(s, ov)).slice(0, 4), ...h], 13, [e < 0 ? 1.4 : -1.4, 2.4]); emit(G, 'ramp', { s, k: M[1], back }); shot(G, M[1]); if (c) note(G, 'bridge'); continue; }
                ride(b, [[b.x, b.y], ...(c ? bridgeUp(s) : railUp(s, ov)), ...arch(e < 0 ? 0.1 : W - 0.1, to)], 15, [e < 0 ? 1.2 : -1.2, 3]); emit(G, 'ramp', { s, k: M[1] }); shot(G, M[1]); if (c) note(G, 'bridge'); continue; }
            if (m.low === 'toaster' && bump(b, TOAST.x, TOAST.y, TOAST.r, 0.6, (R.toast || 0) < 14 ? 7 : 2) > 0.5) { R.toast = (R.toast || 0) + 1; note(G, 'toast'); const pts = add(G, 6000 * px(G)); emit(G, 'toast', { n: R.toast, pts }); if (R.toast % 8 === 0) shot(G, R.lit[0]); }
            if (m.low === 'orbit' && b.vy < -RAMP.v && b.y < H + 1.2 && b.y > H - 0.2 && (b.x < 1.05 || b.x > W - 1.05)) { const s = b.x < W / 2 ? -1 : 1, m2 = (x) => (s < 0 ? x : W - x); ride(b, [[b.x, b.y], [m2(0.02), H - 0.6], [m2(-0.12), H / 2], [m2(-0.05), -0.6], ...arch(m2(0.1), m2(W - 1.3))], 17, [s < 0 ? 1.2 : -1.2, 3]); emit(G, 'ramp', { s, k: 'O' }); shot(G, 'O'); note(G, 'orbit'); continue; }
            const Q = hole(G); if (Q && R.holeT <= 0 && Math.hypot(b.x - Q.x, b.y - Q.y) < Q.r && Math.hypot(b.vx, b.vy) < 15) { b.hold = 0.9; b.sunk = true; b.x = Q.x; b.y = Q.y; b.vx = b.vy = 0; R.sunk = (R.sunk || 0) + 1; note(G, 'hole'); const k = G.rng.pick(['cash', 'field', 'charge', 'shot']), pts = k === 'cash' ? add(G, 40000 * px(G)) : 0; emit(G, 'hole', { x: Q.x, y: Q.y, award: k, pts, n: R.sunk }); if (k === 'field') boost(G, 1, 4); else if (k === 'charge') { G.charge = Math.min(200, G.charge + 20); emit(G, 'pfx'); } else if (k === 'shot') shot(G, R.lit[0]); continue; }
            if (m.low === 'ghostpost' && ghostPost(R.t) && (R.post || 0) < 8 && bump(b, POST.x, POST.y, POST.r, 0.5, 4.6) > 0.5) { R.post = (R.post || 0) + 1; emit(G, 'post', { left: 8 - R.post }); }
            if (m.low === 'post' && (R.post || 0) < 3 && bump(b, POST.x, POST.y, POST.r, 0.5, 4.6) > 0.5) { R.post = (R.post || 0) + 1; emit(G, 'post', { left: 3 - R.post }); }
            if (m.low === 'captive' && bump(b, CAPTIVE.x, CAPTIVE.y, CAPTIVE.r, 0.55) > 1.5) { R.cage++; const pts = add(G, 15000 * px(G)); emit(G, 'captive', { n: R.cage, pts }); if (R.cage % 3 === 0) shot(G, R.lit[0]); }
            // over the toy there is only just room for a ball: there its head is narrower and it slides off to one side. One hit counts at a time
            b.toyT = Math.max(0, (b.toyT || 0) - dt); const over = b.y < T.y && !m.toyAt; if (over && Math.abs(b.x - T.x) < 0.5) b.vx += (b.x < T.x ? -1 : 1) * 30 * dt;
            if (!late && bump(b, T.x, T.y, over ? 0.42 : T.r, 0.5, over ? 1 : b.y < 0 ? 2.6 : 4.5) > 0.5 && b.toyT <= 0 && (b.toyT = 0.35)) { b.star = b.power = 0; hitToy(G, b); if (b.hold > 0) continue; }
            if (m.trick === 'disco') { const D = discoAt(R.t); if (bump(b, D.x, D.y, D.r, 0.6, 9) > 0.3) { add(G, 12000 * px(G)); G.bonus += 500; emit(G, 'disco', { x: D.x, y: D.y }); R.mirror = (R.mirror || 0) + 1; if (R.mirror % 3 === 0) shot(G, R.lit[0]); } }
            const c0 = Math.floor(b.x - 0.8), r0 = Math.floor(b.y - 0.8); let inside = -1;
            for (let r = r0; r <= r0 + 2; r++) for (let c = c0; c <= c0 + 2; c++) {
                if (c < 0 || c >= W || r < 0 || r >= H) continue; const i = r * W + c, x = c + 0.5, y = r + 0.5, ch = G.map[i];
                if (ch === '~') continue; if (b.star > 0 && ch !== '.') { if (ch !== '#' && b.in !== i && Math.hypot(b.x - x, b.y - y) < 0.6) { inside = i; strike(G, gadget(G, i), 'ball'); } else if (b.in === i) inside = i; continue; } if (ch === '#') { if (b.free > 0 || up.has(i) || corner.has(i)) continue; if (c === 0 || c === W - 1) { const o = c ? W : 0, q = c ? W - 0.9 : 0.9; seg(b, o, r - 0.25, q, y, 0.06, 0.4); seg(b, q, y, o, r + 1.25, 0.06, 0.4); } else bump(b, x, y, 0.5, 0.6); continue; }
                if (ch !== '.') {
                    const q = gadget(G, i);
                    if (ch === 'S') { if (Math.hypot(b.x - x, b.y - y) < 0.55) { inside = i; if (b.in !== i) strike(G, q, 'ball'); } continue; }
                    if (ch === 'H' && m.trick === 'cups') { if (R.cup <= 0 && Math.hypot(b.x - x, b.y - y) < 0.45) { const o = G.gads.find((z) => z.k === 'H' && z.i !== i), v = Math.max(6, Math.hypot(b.vx, b.vy)); strike(G, q, 'ball'); b.x = cx(o.i) + 0.5; b.y = ry(o.i) + 0.5; b.vx = (G.rng() - 0.5) * 5; b.vy = -v; R.cup = 0.5; note(G, 'cups'); emit(G, 'trick', { k: 'cups', from: i, to: o.i }); } continue; }
                    const v = bump(b, x, y, 0.42, 0.6, ch === 'B' && R.kicks < 40 ? 7.5 : ch === 'M' ? 5 : 0); if (v > 0.6) { R.kicks++; strike(G, q, 'ball'); } continue;
                }
                const t = G.cells[i]; if (!t) continue; const d = Math.hypot(b.x - x, b.y - y);
                if (t.k === 'egg') { if (b.free > 0 || b.star > 0) continue; if (bump(b, x, y, BALL.token, 0.4, 2) > 0.8 && m.trick === 'eggs') { const j = i + W; if (j < N && open(G, j) && G.cells[j]?.k !== 'egg') { if (G.cells[j]) wave(G, [[j, 0]], { by: 'ball' }); G.cells[j] = t; G.cells[i] = null; emit(G, 'eggdown', { id: t.id, i, j }); deliver(G); } } continue; }
                if (t.ice) { if (b.star > 0) { if (d < BALL.token + b.r - 0.06 && b.in !== i) wave(G, [[i, 0]], { by: 'ball' }); continue; } if (bump(b, x, y, BALL.token, 0.45, 1.5) > 0) wave(G, [[i, 0]], { by: 'ball' }); continue; }
                if (d < BALL.token + b.r - 0.06) plough(G, b, i, (b.x - x) / (d || 1));
            }
            b.in = inside; calls(G);
            if (!(b.free > 0)) for (const s of chute) seg(b, ...s, 0.06, 0.35);
            for (const s of SLOPES) seg(b, ...s, 0.06, 0.3);
            slings(G).forEach((P, n) => { for (let e = 0; e < 3; e++) { const [a, z] = [P[e], P[(e + 1) % 3]], v = seg(b, ...a, ...z, 0.05, 0.4, 0, 0, 0, e ? 0 : Math.max(2, 7 - (R.slung || 0) * 0.25)); if (!e && v > 0.6) { R.slung = (R.slung || 0) + 1; add(G, 800 * px(G)); emit(G, 'sling', { s: n }); } } });
            for (const [s, q] of [['l', -1], ['r', 1]]) { const p = pivot(q), a = F[s], L = flipLen(R), dx = -q * Math.cos(a) * L, dy = Math.sin(a) * L, v = seg(b, p.x, p.y, p.x + dx, p.y + dy, FLIP.r, 0.25, p.x, p.y, -q * F['v' + s]); if (v >= 0 && F['v' + s] < -1) flipHit(G, b, p, q, L, s); }
            const U = third(G); if (U) { const a = F.r, v = seg(b, U.x, U.y, U.x - Math.cos(a) * U.len, U.y + Math.sin(a) * U.len, FLIP.r, 0.25, U.x, U.y, -F.vr); if (v >= 0 && F.vr < -1) flipHit(G, b, U, 1, U.len, 'r'); }
            if (b.y > H + 1.1 && !R.zone) { R.zone = R.t; R.free0 = R.hits; emit(G, 'zone', {}); }
        }
        // and one that stays about the same spot is thrown off it
        if (!b.at || Math.hypot(b.x - b.at[0], b.y - b.at[1]) > 0.9 || b.y > H + 1.55) { b.at = [b.x, b.y]; b.stay = 0; } else if ((b.stay += dt) > 1.4) { b.at = null; b.free = 0.6; b.vx = (b.x < W / 2 ? 1 : -1) * (3 + G.rng() * 3); b.vy = b.y > H ? 1.5 : -6; if (b.y > H && b.x > 0.9 && b.x < W - 0.9) b.vy = -5; }
        // a ball that has all but stopped anywhere above the flippers gets a tap from under the glass
        b.slow = Math.hypot(b.vx, b.vy) < 1.1 && (b.y < H + 1.4 || !(inp.l || inp.r)) ? (b.slow || 0) + dt : 0; if (b.slow > 0.35) { b.slow = 0; b.taps = (b.taps || 0) + 1; if (b.taps > 2) { b.free = 1.2; b.taps = 0; } b.vx = (b.x < W / 2 ? 1 : -1) * (2 + G.rng() * 2); b.vy = -3; }
        if (b.y > H + DRAIN) {
            G.balls.splice(k, 1); if (R.saves > 0 && !R.dead && !R.tired && R.t - R.zone < BALL.save + (trait(G).save || 0)) { R.saves--; G.balls.push(plunged(G, 0.8 + G.rng() * (W - 1.6), 0.35, -1)); emit(G, 'saved', {}); } else emit(G, 'out', { x: b.x, left: G.balls.length });
        }
    }
}
/** Is a drained ball still coming back? */
export const saving = (G) => !!G.run && G.run.saves > 0 && !G.run.dead && !G.run.tired && (!G.run.zone || G.run.t - G.run.zone < BALL.save + (trait(G).save || 0));
