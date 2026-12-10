// The fight. A pure, seeded simulation of a tag-team match: newMatch(opts), step(G, [in0, in1]),
// serialize/deserialize. Everything the view, the audio and the UI need to know is pushed to G.events.
//
// Rules in brief:
//  - Each side has a team of 1–3 fighters. The point fighter fights; the rest wait on the bench, where
//    they recover red health. T tags the next teammate in (they drop in with a diving kick); ↓T calls
//    the next teammate in for one assist move. T after a move connects is a tag cancel (1 bar); T during
//    a super brings the partner in with their own super (another bar).
//  - Buttons: L light, H heavy, S special, T tag. S+H is the super (1 bar), ↓S+H the ultimate (3 bars).
//    Presses are buffered for BUFFER frames, and a move that connects can be cancelled L → H → S → super.
//  - A side loses when every fighter on its team is knocked out, or has less health left when time runs out.
//
// Inputs are { x, y, L, H, S, T }: x and y in −1..1 (y down is positive), the buttons true on the
// frame they were pressed. The sim never reads the DOM, the clock, storage or Math.random.

import { makeRng } from '../rng.js';
import { STAGE_HALF, MAX_GAP, BODY_H, ROUND_TIME, METER_MAX, TAG_CD, ASSIST_CD, BUFFER, DMG } from '../config.js';
import { buildKit } from './moves.js';

const kits = {};
export const kitOf = (key) => kits[key] || (kits[key] = buildKit(key));

/** The move a fighter is in, looked up by id so G stays plain JSON. */
export function moveOf(f) {
    if (!f.mid) return null;
    const k = kitOf(f.key);
    return k.normals[f.mid] || k.sp[f.mid] || k[f.mid] || null;
}
const total = (m) => m.startup + m.active + m.recovery - 1;

// ---------------------------------------------------------------------------- setup
function makeFighter(key, side, i) {
    const K = kitOf(key);
    return {
        id: side * 3 + i, key, side, i,
        maxHp: K.stats.hp, hp: K.stats.hp, rec: K.stats.hp,
        x: 0, y: 0, vx: 0, vy: 0, face: side ? -1 : 1,
        st: 'idle', t: 0, mid: null, stun: 0, crouch: false, guard: false,
        field: i === 0 ? 'point' : 'bench', dead: false,
        inv: 0, kd: 0, jug: 0, noJug: false, combo: 0, comboDmg: 0, contact: false, chain: 0,
        hitIdx: {}, airJ: 0, airSp: 0, airN: 0, buff: 0, armorHits: 0, lag: 0, jdir: 0,
        grab: null, lock: null, held: -1, koT: 0, idleT: 0,
    };
}

function makeTeam(side, keys, ctrl) {
    return {
        side, keys: keys.slice(), f: keys.map((k, i) => makeFighter(k, side, i)), point: 0,
        meter: 0, tagCd: 0, assistCd: 0, wins: 0, ctrl: ctrl || 'human',
        hist: [], buf: [], held: { x: 0, y: 0 }, prevX: 0, lastTap: 0, lastTapF: -99, dashReq: null, dashReqF: 0,
        swapT: 0, prevUp: false, show: { hits: 0, dmg: 0, t: 0 },
    };
}

/**
 * opts: { seed, teams: [[keys], [keys]], stage, rounds (wins needed), timer (s, 0 = none),
 *         training: { dummy, meter, safe } | null, ctrl: ['human'|'cpu', …], meter: [start, start] }
 */
export function newMatch(o = {}) {
    const seed = (o.seed ?? 1) >>> 0;
    const size = Math.max(o.teams[0].length, o.teams[1].length);
    const G = {
        v: 1, seed, rs: seed, frame: 0, tick: 0, phase: 'intro', pt: 0, round: 1,
        rounds: o.rounds ?? (size === 1 ? 2 : 1), timeLimit: o.timer ?? ROUND_TIME, timer: 0,
        stage: o.stage || 'neon', training: o.training || null, boss: o.boss || 0,
        teams: [makeTeam(0, o.teams[0], o.ctrl?.[0]), makeTeam(1, o.teams[1], o.ctrl?.[1])],
        shots: [], nextShot: 1, hitstop: 0, freeze: 0, freezeBy: -1, slow: 0,
        events: [], winner: -2, draws: 0,
    };
    if (o.meter) { G.teams[0].meter = o.meter[0] || 0; G.teams[1].meter = o.meter[1] || 0; }
    placeRound(G);
    return G;
}

function placeRound(G) {
    G.phase = 'intro'; G.pt = 0; G.timer = G.timeLimit * 60; G.shots = [];
    G.hitstop = G.freeze = G.slow = 0;
    for (const T of G.teams) {
        T.tagCd = 0; T.assistCd = 0; T.buf = []; T.swapT = 0; T.dashReq = null;
        // the first fighter still standing takes point
        const first = T.f.findIndex((f) => !f.dead);
        T.point = Math.max(0, first);
        for (const f of T.f) {
            Object.assign(f, {
                x: T.side ? 210 : -210, y: 0, vx: 0, vy: 0, face: T.side ? -1 : 1, st: 'idle', t: 0, mid: null,
                stun: 0, crouch: false, guard: false, inv: 0, kd: 0, jug: 0, noJug: false, combo: 0, comboDmg: 0,
                contact: false, chain: 0, hitIdx: {}, airJ: 0, airSp: 0, airN: 0, buff: 0, armorHits: 0, lag: 0,
                grab: null, lock: null, held: -1, koT: 0,
                field: f.dead ? 'ko' : (f.i === T.point ? 'point' : 'bench'),
            });
        }
    }
}

/** A fresh round: everyone back on their feet. */
function resetHealth(G) {
    for (const T of G.teams) for (const f of T.f) { f.hp = f.rec = f.maxHp; f.dead = false; }
}

export const pointOf = (T) => T.f[T.point];
const living = (T) => T.f.filter((f) => !f.dead);
const onField = (f) => f.field === 'point' || f.field === 'assist';
const other = (side) => 1 - side;
const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const clampX = (f) => { const lim = STAGE_HALF - kitOf(f.key).stats.w / 2; f.x = Math.max(-lim, Math.min(lim, f.x)); };
const atWall = (f) => Math.abs(f.x) >= STAGE_HALF - kitOf(f.key).stats.w / 2 - 2;

// ---------------------------------------------------------------------------- input
/** Two taps of a direction up to this many frames apart (0.3 s) make a dash (forward) or a backdash (back). */
const DASH_TAP = 18;

/** Numpad direction relative to facing: 6 forward, 4 back, 8 up, 2 down. */
function numpad(x, y, face) {
    const fx = x * face;
    const col = fx > 0.4 ? 1 : fx < -0.4 ? -1 : 0;
    const row = y < -0.5 ? 1 : y > 0.5 ? -1 : 0;
    return 5 + col + row * 3;
}

function readInput(G, T, inp) {
    inp = inp || {};
    const P = pointOf(T);
    T.held = { x: inp.x || 0, y: inp.y || 0 };
    const d = numpad(T.held.x, T.held.y, P.face);
    T.hist.push(d);
    if (T.hist.length > 30) T.hist.shift();
    // presses are stamped with the sim tick, which stands still in hitstop and super freeze: a press
    // made during a hit's freeze waits for the fighter instead of expiring
    for (const b of ['L', 'H', 'S', 'T']) if (inp[b]) T.buf.push({ b, d, f: G.tick });
    T.buf = T.buf.filter((e) => G.tick - e.f <= BUFFER);
    // double tap → dash. A tap is the stick leaving neutral to a side.
    const x = Math.abs(T.held.x) > 0.5 ? sgn(T.held.x) : 0;
    if (x && x !== T.prevX) {
        if (x === T.lastTap && G.frame - T.lastTapF <= DASH_TAP) { T.dashReq = x * P.face > 0 ? 'f' : 'b'; T.dashReqF = G.frame; T.lastTap = 0; }
        else { T.lastTap = x; T.lastTapF = G.frame; }
    }
    T.prevX = x;
    if (T.dashReq && G.frame - T.dashReqF > 8) T.dashReq = null;   // waits a moment for a fighter still landing
}

/** Did the stick go through seq (numpad digits) in the last `within` frames, ending near now? */
function motion(T, seq, within = 16) {
    const h = T.hist, n = h.length;
    let k = seq.length - 1;
    for (let i = n - 1; i >= Math.max(0, n - within) && k >= 0; i--) {
        if (h[i] === seq[k]) k--;
        else if (k === seq.length - 1 && n - 1 - i > 5) return false;   // the last step must be recent
    }
    return k < 0;
}

// ---------------------------------------------------------------------------- the frame
export function step(G, inputs = []) {
    G.frame++;
    for (const T of G.teams) readInput(G, T, inputs[T.side]);
    if (G.freeze > 0) { G.freeze--; return; }
    if (G.hitstop > 0) { G.hitstop--; return; }
    if (G.slow > 0) { G.slow--; if (G.slow % 3) return; }
    const rng = makeRng(0); rng.setState(G.rs);
    G.tick++;
    G.pt++;
    phaseTick(G);
    if (G.phase === 'fight') for (const T of G.teams) control(G, T, rng);
    else for (const T of G.teams) idleControl(G, T);
    for (const T of G.teams) for (const f of T.f) if (f.field !== 'bench' && f.field !== 'out' && !(f.field === 'ko' && f.koT > 90)) tick(G, T, f, rng);
    for (const T of G.teams) for (const f of T.f) if (onField(f) && f.st === 'attack') attackHits(G, T, f);
    tickShots(G);
    bodies(G);
    for (const T of G.teams) upkeep(G, T);
    G.rs = rng.state();
}

function phaseTick(G) {
    if (G.phase === 'intro') {
        if (G.pt === 1) G.events.push({ type: 'round', n: G.round, final: G.teams.every((T) => T.wins === G.rounds - 1) && G.round > 1 });
        if (G.pt === 80) { G.phase = 'fight'; G.pt = 0; G.events.push({ type: 'fight' }); }
    } else if (G.phase === 'fight') {
        if (G.timeLimit && !G.training) {
            G.timer--;
            if (G.timer <= 0) { G.events.push({ type: 'timeup' }); endRound(G, byHealth(G), true); }
        }
    } else if (G.phase === 'roundEnd' && G.pt === 170) {
        const champ = G.teams.find((T) => T.wins >= G.rounds);
        if (champ || G.round >= 9) {
            const both = G.teams.every((T) => T.wins >= G.rounds);
            G.winner = both || !champ ? -1 : champ.side;
            G.phase = 'end'; G.pt = 0;
            G.events.push({ type: 'matchEnd', winner: G.winner });
        } else {
            G.round++;
            resetHealth(G);
            placeRound(G);
        }
    }
}

function byHealth(G) {
    const pct = G.teams.map((T) => T.f.reduce((s, f) => s + Math.max(0, f.hp), 0) / T.f.reduce((s, f) => s + f.maxHp, 0));
    return Math.abs(pct[0] - pct[1]) < 1e-6 ? -1 : pct[0] > pct[1] ? 0 : 1;
}

function endRound(G, winner, timeup = false) {
    if (G.phase !== 'fight') return;
    G.phase = 'roundEnd'; G.pt = 0;
    if (winner >= 0) G.teams[winner].wins++;
    else { for (const T of G.teams) T.wins++; G.draws++; }
    const W = winner >= 0 ? G.teams[winner] : null;
    const perfect = !!W && W.f.every((f) => f.hp >= f.maxHp);
    G.events.push({ type: 'roundWin', side: winner, perfect, timeup, draw: winner < 0 });
    if (W) { const P = pointOf(W); if (!P.dead && P.y === 0 && ['idle', 'land'].includes(P.st)) { P.st = 'win'; P.t = 0; P.mid = null; } }
}

// ---------------------------------------------------------------------------- control
/** What the fighter may do now: 'free' on the ground, 'air' in a jump, 'cancel' out of a move that connected, or null. */
function canAct(f) {
    if (f.field !== 'point' || f.dead) return null;
    if (f.st === 'idle') return 'free';
    if (f.st === 'air') return 'air';
    if (f.st === 'dash' && f.t >= 5) return 'free';
    if (f.st === 'land' && f.t >= f.lag) return 'free';
    if (f.st === 'attack') {
        const m = moveOf(f);
        // a move that connected cancels into a stronger one; any special cancels into a super
        if (m && f.t >= m.startup && f.t <= total(m) && m.rank < 4 && !m.assist && (f.contact || m.rank === 3)) return 'cancel';
    }
    return null;
}

function idleControl(G, T) {
    const P = pointOf(T);
    if (P.st === 'idle' && P.y === 0) { P.vx = 0; P.crouch = false; }
    T.buf = [];
}

function control(G, T, rng) {
    const P = pointOf(T), O = pointOf(G.teams[other(T.side)]);
    if (P.dead) return;
    let act = canAct(P);
    // a defender who can act again has dropped out of the combo
    if (act && P.combo > 0) endCombo(G, T, P);
    // tag and assist
    const tb = T.buf.find((e) => e.b === 'T');
    if (tb) {
        const down = tb.d <= 3;
        let ok = false;
        if (down) ok = callAssist(G, T, P);
        else if (act === 'free' || act === 'air') ok = tagOut(G, T, false);
        else if (P.st === 'attack' && P.contact && T.meter >= 100) ok = tagOut(G, T, true);
        if (ok) { T.buf = T.buf.filter((e) => e !== tb); if (!down) return; act = canAct(P); }
    }
    if (P.st === 'attack' && P.fresh && P.t <= 2 && P.y === 0 && T.buf.length && together(G, T, P)) return;
    if (act && tryAttack(G, T, P, O, act)) return;
    if (act === 'free') moveGround(G, T, P, O);
    else if (act === 'air') {
        const up = T.held.y < -0.5;
        if (up && !T.prevUp && P.airJ < kitOf(P.key).stats.air && P.vy < 8) {
            P.airJ++; P.vy = kitOf(P.key).stats.jump * 0.85; P.vx = sgn(T.held.x) * kitOf(P.key).stats.walk * 1.2;
            G.events.push({ type: 'jump', fid: P.id, side: T.side, double: true });
        }
    }
    T.prevUp = T.held.y < -0.5;
    P.guard = false;
    if (P.st === 'idle' || P.st === 'land') P.guard = T.held.x * sgn(P.x - O.x) > 0.3 && threatened(G, P);
}

/** Is a hit about to land on f? An attack still coming out close by, or a shot closing in. Holding back
 *  then stands f in guard; otherwise holding back walks away (and still blocks whatever does arrive). */
function threatened(G, f) {
    const E = G.teams[other(f.side)];
    for (const e of E.f) {
        if (!onField(e) || e.st !== 'attack') continue;
        const m = moveOf(e);
        if (m && e.t <= m.startup + m.active && Math.abs(e.x - f.x) < (m.beam ? 700 : 240)) return true;
    }
    for (const s of G.shots) if (s.side !== f.side && Math.abs(s.x - f.x) < 190 && (s.vx || 0) * (f.x - s.x) >= 0) return true;
    return false;
}

function moveGround(G, T, P, O) {
    const K = kitOf(P.key).stats;
    const fx = T.held.x * P.face, y = T.held.y;
    if (P.st === 'dash' && P.t < 14) return;   // a dash runs its course unless an attack cancels it
    if (T.dashReq) {
        const fwd = T.dashReq === 'f';
        T.dashReq = null;
        setState(P, fwd ? 'dash' : 'backdash');
        P.vx = (fwd ? K.dash * 1.8 : -K.dash * 2.0) * P.face;
        if (!fwd) P.inv = 7;
        G.events.push({ type: 'dash', fid: P.id, side: T.side, back: !fwd });
        return;
    }
    if (y < -0.5) { setState(P, 'pre'); P.jdir = fx > 0.3 ? 1 : fx < -0.3 ? -1 : 0; P.vx = 0; return; }
    if (P.st !== 'idle') setState(P, 'idle');
    P.crouch = y > 0.5;
    if (P.crouch) { P.vx = 0; return; }
    if (fx > 0.3) P.vx = K.walk * P.face;
    else if (fx < -0.3) P.vx = threatened(G, P) ? 0 : -K.back * P.face;
    else P.vx = 0;
}

function setState(f, st) {
    f.st = st; f.t = 0;
    // leaving a move drops whatever it was holding (upkeep then frees the one held)
    if (st !== 'attack') { f.mid = null; f.grab = null; f.lock = null; }
}

/** A thrown or held fighter whose holder no longer holds them (hit, tagged out, KO'd) is let go. */
function freeIfDropped(G, f) {
    if (f.st !== 'thrown' && f.st !== 'held') return;
    const h = G.teams[other(f.side)].f.find((x) => x.id === f.held);
    const g = h && h.st === 'attack' ? (f.st === 'thrown' ? h.grab : h.lock) : null;
    if (g && g.d === f.id) return;
    f.held = -1; f.vx = 0; f.vy = 0;
    if (f.y > 0) setState(f, 'hurtAir'); else setState(f, 'idle');
}

/** Pick a move from the buffered presses and start it, if this state allows it. */
function tryAttack(G, T, P, O, act) {
    if (!T.buf.length) return false;
    const K = kitOf(P.key);
    const air = act === 'air' || (act === 'cancel' && P.y > 0);
    const newest = T.buf[T.buf.length - 1];
    if (newest.b === 'T') return false;
    const has = (b) => T.buf.find((e) => e.b === b && Math.abs(e.f - newest.f) <= 3);
    let mv = null;
    const d = newest.d;
    const down = d <= 3;
    // S+H: super, or the ultimate with ↓ and three bars
    if ((newest.b === 'S' || newest.b === 'H') && has('S') && has('H') && !air) {
        if (down && T.meter >= K.ult.meter) mv = 'ult';
        else if (T.meter >= K.sup.meter) mv = 'sup';
    }
    // L+H together: a throw (it whiffs if nobody is in reach), back + L+H throws them behind
    if (!mv && act === 'free' && !air && (newest.b === 'L' || newest.b === 'H') && has('L') && has('H')) mv = 'throw';
    if (!mv) {
        if (newest.b === 'S') {
            if (air) mv = P.airSp < 1 ? 'A' : null;
            else if (motion(T, [6, 2, 3])) mv = 'U';
            else if (motion(T, [2, 1, 4])) mv = 'D';
            else if (motion(T, [2, 3, 6])) mv = 'F';
            else if (down) mv = 'D';
            else if (d === 6 || d === 9) mv = 'F';
            else if (d === 4 || d === 7) mv = 'U';
            else mv = 'N';
        } else if (newest.b === 'H') {
            if (air) mv = 'jH';
            else if (down) mv = 'H2';
            else if ((d === 6 || d === 4) && throwable(P, O, K.normals.throw.range)) mv = 'throw';
            else mv = 'H5';
        } else if (newest.b === 'L') {
            mv = air ? 'jL' : down ? 'L2' : 'L5';
        }
    }
    if (!mv) return false;
    const m = K.normals[mv] || K.sp[mv] || K[mv];
    if (act === 'cancel') {
        const cur = moveOf(P);
        const chainL = cur.rank === 1 && m.rank === 1 && P.chain < 2 && !m.air === !cur.air;
        if (!(m.rank > cur.rank || chainL)) return false;
        if (cur.air !== m.air && m.rank < 3) return false;   // no ground normal from an air move and back
        P.chain = chainL ? P.chain + 1 : 0;
    } else P.chain = 0;
    if (air && m.air === false && m.rank < 4) return false;
    if (!air && m.air && mv !== 'A') return false;
    if (mv === 'jL' || mv === 'jH') { if (P.airN >= 2) return false; P.airN++; }
    T.buf = [];
    startMove(G, T, P, mv, back(d, mv));
    P.fresh = act !== 'cancel';
    return true;
}

/** Two buttons pressed a frame or two apart count as pressed together, as on a keyboard they usually are:
 *  a light or heavy normal that has just started becomes a throw when the other one follows (L+H), and a
 *  special or heavy becomes the super (S+H, ↓ for the ultimate) when there is meter for it. */
function together(G, T, P) {
    const K = kitOf(P.key), first = { L5: 'L', L2: 'L', H5: 'H', H2: 'H', N: 'S', F: 'S', D: 'S', U: 'S' }[P.mid];
    if (!first) return false;
    const got = (b) => T.buf.find((e) => e.b === b);
    let mv = null, e = null;
    if ((first === 'L' && (e = got('H'))) || (first === 'H' && (e = got('L')))) mv = 'throw';
    else if ((first === 'S' && (e = got('H'))) || (first === 'H' && (e = got('S')))) {
        if (e.d <= 3 && T.meter >= K.ult.meter) mv = 'ult';
        else if (T.meter >= K.sup.meter) mv = 'sup';
    }
    if (!mv) return false;
    T.buf = [];
    startMove(G, T, P, mv, back(e.d, mv));
    P.fresh = false;
    return true;
}
const back = (d, mv) => mv === 'throw' && (d === 4 || d === 7);

function throwable(P, O, range) {
    if (!O || O.dead || O.y > 0 || O.inv > 0) return false;
    if (!['idle', 'land', 'dash', 'attack', 'backdash'].includes(O.st)) return false;
    return Math.abs(O.x - P.x) <= range + 30;
}

function startMove(G, T, P, mid, backThrow = false) {
    const K = kitOf(P.key);
    const m = K.normals[mid] || K.sp[mid] || K[mid];
    P.st = 'attack'; P.t = 0; P.mid = mid; P.contact = false; P.hitIdx = {}; P.armorHits = 0; P.crouch = mid === 'L2' || mid === 'H2';
    P.backThrow = backThrow;
    if (P.y === 0 && !m.vx) P.vx = 0;
    if (m.air && P.y > 0 && mid === 'A') P.airSp++;
    if (m.rank >= 4) {
        T.meter -= m.meter;
        G.freeze = m.ult ? 72 : 44; G.freezeBy = T.side;
        P.inv = Math.max(P.inv, (m.inv?.[1] || 0) + 1);
        G.events.push({ type: 'super', side: T.side, fid: P.id, key: P.key, name: m.name, ult: !!m.ult, el: K.el });
    } else if (m.rank === 3) {
        G.events.push({ type: 'special', side: T.side, fid: P.id, kind: m.kind, el: K.el, name: m.name });
    }
}

// ---------------------------------------------------------------------------- tag and assist
function nextBench(T) {
    for (let k = 1; k < T.f.length; k++) {
        const f = T.f[(T.point + k) % T.f.length];
        if (!f.dead && f.field === 'bench') return f;
    }
    return null;
}

function tagOut(G, T, cancel) {
    if (T.tagCd > 0) return false;
    const out = pointOf(T), inc = nextBench(T);
    if (!inc) return false;
    const wasSuper = cancel && moveOf(out)?.rank >= 4;
    if (cancel) T.meter -= 100;
    const dhc = wasSuper && T.meter >= kitOf(inc.key).sup.meter;
    out.field = 'exit'; setState(out, 'exit'); out.vx = -out.face * 10; out.vy = 14; out.y = Math.max(out.y, 1); out.inv = 99;
    out.lock = null; out.grab = null;
    if (out.combo) endCombo(G, T, out);
    T.point = inc.i;
    inc.field = 'point'; inc.face = out.face; inc.hitIdx = {}; inc.combo = 0; inc.jug = 0; inc.noJug = false; inc.airJ = 0; inc.airSp = 0; inc.airN = 0;
    inc.x = out.x - out.face * 30; clampX(inc);
    if (dhc) {
        inc.y = 0; inc.vy = 0; inc.vx = 0;
        startMove(G, T, inc, 'sup');
    } else {
        inc.y = 300; inc.vy = 0; inc.vx = 0;
        startMove(G, T, inc, 'tagin');
        inc.inv = 6;
    }
    T.tagCd = TAG_CD;
    T.buf = [];
    G.events.push({ type: 'tag', side: T.side, out: out.id, inc: inc.id, cancel, dhc });
    return true;
}

function callAssist(G, T, P) {
    if (T.assistCd > 0) return false;
    if (['hitstun', 'blockstun', 'hurtAir', 'knock', 'thrown', 'held', 'getup', 'exit'].includes(P.st)) return false;
    const a = nextBench(T);
    if (!a) return false;
    a.field = 'assist'; a.face = P.face; a.hitIdx = {}; a.combo = 0;
    a.x = P.x - P.face * 75; a.y = 0; a.vx = 0; a.vy = 0; clampX(a);
    startMove(G, T, a, 'assist');
    a.inv = 3;
    T.assistCd = ASSIST_CD;
    G.events.push({ type: 'assist', side: T.side, fid: a.id });
    return true;
}

// ---------------------------------------------------------------------------- one fighter's frame
function tick(G, T, f, rng) {
    const K = kitOf(f.key).stats;
    f.t++;
    if (f.inv > 0) f.inv--;
    if (f.buff > 0) f.buff--;
    const grounded = () => f.y <= 0;
    const fall = (g = K.grav) => { f.vy -= g; f.y += f.vy; f.x += f.vx; };
    switch (f.st) {
        case 'idle': case 'win':
            f.x += f.vx; f.airJ = 0; f.airSp = 0; f.airN = 0;
            if (f.field === 'point' && G.phase !== 'fight') f.vx = 0;
            break;
        case 'pre':
            if (f.t >= 2) {   // two frames of crouch before the take-off
                f.st = 'air'; f.t = 0; f.vy = K.jump; f.vx = f.jdir * K.walk * 1.15 * f.face; f.y = 0.1;
                f.airJ = 0; f.airSp = 0; f.airN = 0;
                G.events.push({ type: 'jump', fid: f.id, side: f.side });
            }
            break;
        case 'air':
            fall();
            if (grounded()) land(G, f, 3);
            break;
        case 'land':
            f.vx = 0;
            if (f.t >= f.lag) setState(f, 'idle');
            break;
        case 'dash':
            f.x += f.vx; f.vx *= 0.9;
            if (f.t >= 16) { setState(f, 'idle'); f.vx = 0; }
            break;
        case 'backdash':
            f.x += f.vx; f.vx *= 0.88; if (f.t < 8) f.y = Math.sin(f.t / 8 * Math.PI) * 18; else f.y = 0;
            if (f.t >= 18) { setState(f, 'idle'); f.vx = 0; f.y = 0; }
            break;
        case 'attack': runMove(G, T, f, rng); break;
        case 'hitstun': case 'blockstun':
            f.x += f.vx; f.vx *= 0.82;
            if (f.y > 0) { fall(); if (grounded()) { f.y = 0; f.vy = 0; } }
            if (f.t >= f.stun) setState(f, f.y > 0 ? 'air' : 'idle');
            break;
        case 'hurtAir':
            fall(K.grav * 0.85);
            if (f.y <= 0) {
                f.y = 0; f.vy = 0;
                if (f.kd || f.dead) { setState(f, 'knock'); f.vx *= 0.3; G.events.push({ type: 'kd', fid: f.id, x: f.x }); }
                else land(G, f, 6);
                f.jug = 0; f.noJug = false;
            }
            break;
        case 'knock':
            f.x += f.vx; f.vx *= 0.8;
            if (f.dead) { f.st = 'ko'; f.t = 0; break; }
            if (f.t >= (f.kd >= 2 ? 50 : 34)) { setState(f, 'getup'); f.inv = 20; f.kd = 0; }
            break;
        case 'getup':
            if (f.t >= 18) setState(f, 'idle');
            break;
        case 'thrown': case 'held':
            break;  // the thrower places them
        case 'exit':
            f.x += f.vx; f.y += f.vy; f.vy -= 0.6;
            if (f.t >= 34) { f.field = f.dead ? 'ko' : 'bench'; setState(f, 'idle'); f.y = 0; f.vx = f.vy = 0; f.inv = 0; }
            break;
        case 'enter':
            fall();
            if (grounded()) { land(G, f, 8); f.inv = 20; }
            break;
        case 'ko':
            f.koT++;
            f.x += f.vx; f.vx *= 0.8;
            break;
    }
    if (f.st !== 'exit') clampX(f);
    // the assist leaves when its move or its hitstun is over
    if (f.field === 'assist' && (f.st === 'idle' || f.st === 'land' && f.t >= 4) && !f.dead) {
        f.field = 'exit'; setState(f, 'exit'); f.vx = -f.face * 10; f.vy = 12; f.y = Math.max(1, f.y); f.inv = 99;
    }
}

function land(G, f, lag) {
    f.y = 0; f.vy = 0; f.vx = 0;
    setState(f, 'land'); f.lag = lag;
    f.airJ = 0; f.airSp = 0; f.airN = 0;
    G.events.push({ type: 'land', fid: f.id, side: f.side });
}

function runMove(G, T, f, rng) {
    const m = moveOf(f);
    const K = kitOf(f.key).stats;
    if (!m) { setState(f, 'idle'); return; }
    // a lock super holds its target and lands a string of hits
    if (f.lock) { runLock(G, T, f); return; }
    if (f.grab) { runGrab(G, T, f); return; }
    const t = f.t;
    if (m.vx) for (const [fr, v] of m.vx) if (t === fr) f.vx = v * f.face;
    if (m.vy) for (const [fr, v] of m.vy) if (t === fr) { f.vy = v; f.y = Math.max(f.y, 0.1); }
    const endAct = m.startup + m.active - 1;
    const steady = (m.bounce || m.kind === 'stomp' || f.mid === 'tagin') && t >= m.startup;   // a dive keeps its speed
    if (f.y > 0 || f.vy > 0) {
        if (!steady) f.vy -= K.grav * (m.rise ? 1.1 : 1);
        f.y += f.vy; f.x += f.vx;
        if (f.y <= 0) {
            f.y = 0; f.vy = 0;
            if (m.air || m.land || f.mid === 'tagin') {
                const lag = m.air && m.rank < 3 && f.mid !== 'tagin' ? 3 : Math.max(6, m.recovery);
                if (m.kind === 'slam' || m.kind === 'stomp') G.events.push({ type: 'quake', x: f.x, side: f.side });
                land(G, f, f.mid === 'tagin' ? 6 : lag);
                if (f.field === 'assist') { f.field = 'exit'; setState(f, 'exit'); f.vx = -f.face * 10; f.vy = 12; f.y = 1; f.inv = 99; }
                return;
            }
        }
    } else {
        f.x += f.vx;
        if (t > endAct) f.vx *= 0.8;
    }
    if (t === 1 && m.rank <= 2 && m.guard !== 'throw') G.events.push({ type: 'swing', fid: f.id, side: f.side, heavy: m.rank === 2 });
    if (t === m.startup) {
        if (m.proj) spawnProj(G, T, f, m);
        if (m.spawn) spawnThing(G, T, f, m, rng);
        if (m.warp) warp(G, T, f);
        if (m.buff) { f.buff = 300; T.meter = Math.min(METER_MAX, T.meter + 40); G.events.push({ type: 'power', fid: f.id, side: f.side }); }
        if (m.quake) G.events.push({ type: 'quake', x: f.x, side: f.side });
        if (m.guard === 'throw') tryGrab(G, T, f, m);
    }
    // a move that ends on landing (a rising uppercut, a dive) lasts until it lands
    if (t >= total(m) && !(f.y > 0 && (m.land || f.mid === 'tagin'))) setState(f, f.y > 0 ? 'air' : 'idle');
}

// ---------------------------------------------------------------------------- spawns
function shot(G, o) { const s = { id: G.nextShot++, t: 0, delay: 0, hitIdx: {}, hits: 1, every: 0, grav: 0, life: 120, hs: 16, bs: 11, push: 5, launch: 0, kd: 0, chip: 0.1, rank: 3, ...o }; G.shots.push(s); return s; }

function spawnProj(G, T, f, m) {
    const pow = power(f);
    for (const p of m.proj) {
        shot(G, {
            ...p, kind: 'proj', side: f.side, owner: f.id, el: kitOf(f.key).el, x: f.x + p.x * f.face, y: f.y + p.y,
            vx: p.vx * f.face, dmg: Math.round(p.dmg * pow), rank: m.rank, assist: m.assist ? 1 : 0,
        });
    }
    G.events.push({ type: 'proj', fid: f.id, side: f.side, el: kitOf(f.key).el, kind: m.kind });
}

function spawnThing(G, T, f, m, rng) {
    const O = pointOf(G.teams[other(f.side)]);
    const el = kitOf(f.key).el, pow = power(f);
    const base = { side: f.side, owner: f.id, el, rank: m.rank, assist: m.assist ? 1 : 0 };
    if (m.spawn === 'pillar') {
        let x = O.x;
        const lim = 440;
        if ((x - f.x) * f.face < 60) x = f.x + f.face * 60;
        if ((x - f.x) * f.face > lim) x = f.x + f.face * lim;
        shot(G, { ...base, kind: 'pillar', x, y: 0, w: 90, h: 270, delay: 16, life: 10, dmg: Math.round(90 * pow), launch: 16, kd: 1, stillBox: 1, chip: 0.12 });
    } else if (m.spawn === 'pillars') {
        for (let k = -2; k <= 2; k++) {
            shot(G, { ...base, kind: 'pillar', x: Math.max(-STAGE_HALF, Math.min(STAGE_HALF, O.x + k * 170)), y: 0, w: 100, h: 320, delay: 6 + Math.abs(k) * 8, life: 14,
                dmg: Math.round((m.ult ? 120 : 70) * pow), hits: 2, every: 6, launch: 17, kd: 2, stillBox: 1, chip: 0.2, rank: 4, big: 1 });
        }
    } else if (m.spawn === 'trap') {
        G.shots = G.shots.filter((s) => !(s.kind === 'trap' && s.owner === f.id));
        shot(G, { ...base, kind: 'trap', x: f.x + f.face * 190, y: 0, w: 70, h: 44, arm: 24, life: 420, dmg: Math.round(80 * pow), launch: 14, kd: 1, stillBox: 1 });
    } else if (m.spawn === 'barrage') {
        const n = m.ult ? 22 : 14;
        for (let i = 0; i < n; i++) {
            shot(G, { ...base, kind: 'rain', x: O.x + ((i % 7) - 3) * 62 + (rng() - 0.5) * 30, y: 560 + (i % 3) * 40, vx: 0, vy: -14, w: 44, h: 44,
                delay: i * 4, life: 80, dmg: Math.round(24 * pow), hs: 18, bs: 9, push: 2, kd: i === n - 1 ? 2 : 0, launch: i === n - 1 ? 12 : 0, chip: 0.2, rank: 4, small: 1 });
        }
    }
    G.events.push({ type: 'proj', fid: f.id, side: f.side, el, kind: m.spawn });
}

function warp(G, T, f) {
    const O = pointOf(G.teams[other(f.side)]);
    const from = f.x;
    f.x = O.x + sgn(O.x - f.x || f.face) * 95;
    clampX(f);
    if (Math.abs(f.x - O.x) < 40) f.x = O.x - sgn(O.x - from || f.face) * 95;
    clampX(f);
    f.face = sgn(O.x - f.x) || f.face;
    G.events.push({ type: 'warp', fid: f.id, side: f.side, from, to: f.x });
}

const power = (f) => kitOf(f.key).stats.pow * (f.buff > 0 ? 1.25 : 1);

// ---------------------------------------------------------------------------- hits
function hurtbox(f) {
    const K = kitOf(f.key).stats;
    const m = f.st === 'attack' ? moveOf(f) : null;
    let w = K.w, h = BODY_H * (f.key === 'untitled2' ? 1.25 : 1);
    if (f.crouch || (m && m.low)) h *= 0.65;
    if (m && (m.slideBody)) h = 60;
    if (m && m.ball && f.t >= m.startup) h = 110;
    if (f.st === 'hurtAir') h = 150;
    if (f.st === 'knock' || f.st === 'ko') { w = 180; h = 40; }
    return [f.x - w / 2, f.y, f.x + w / 2, f.y + h];
}

function hitbox(f, m) {
    const b = m.box;
    return f.face > 0 ? [f.x + b[0], f.y + b[1], f.x + b[2], f.y + b[3]] : [f.x - b[2], f.y + b[1], f.x - b[0], f.y + b[3]];
}
const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/** Can this target be hit right now (by a move that can or can't hit a body on the floor)? */
function hittable(d, otg = false) {
    if (!onField(d) || d.inv > 0 || d.field === 'exit') return false;
    if (d.st === 'exit' || d.st === 'enter' || d.st === 'ko' || d.st === 'getup') return false;
    if (d.st === 'knock') return otg && d.t < 12 && !d.dead;
    if (d.noJug) return false;
    if (d.st === 'thrown' || d.st === 'held') return false;
    return true;
}

function attackHits(G, T, a) {
    const m = moveOf(a);
    if (!m || !m.box || a.lock || a.grab || m.guard === 'throw' || m.counterMove) return;
    const from = Math.max(m.startup, m.activeFrom || 0), to = m.startup + m.active - 1;
    if (a.t < from || a.t > to) return;
    const idx = m.hits > 1 ? Math.floor((a.t - m.startup) / m.every) : 0;
    if (idx >= m.hits) return;
    const hb = hitbox(a, m);
    // a beam burns away the projectiles in its path
    if (m.beam) for (const s of G.shots) if (s.side !== a.side && s.kind !== 'trap' && s.kind !== 'pillar' && overlap(hb, shotBox(s)) && (!s.big || m.beam > 1)) { s.dead = true; G.events.push({ type: 'clash', x: s.x, y: s.y }); }
    for (const d of G.teams[other(a.side)].f) {
        if (!hittable(d, m.otg)) continue;
        if (a.hitIdx[d.id] !== undefined && a.hitIdx[d.id] >= idx) continue;
        if (!overlap(hb, hurtbox(d))) continue;
        a.hitIdx[d.id] = idx;
        const last = idx === m.hits - 1;
        const hx = (Math.max(hb[0], d.x - 30) + Math.min(hb[2], d.x + 30)) / 2;
        const hy = Math.min(hb[3], d.y + 170) - 30;
        resolve(G, T, a, m, d, { last, idx, x: hx, y: Math.max(20, hy), dir: sgn(d.x - a.x) || a.face });
    }
}

function shotBox(s) { return s.stillBox ? [s.x - s.w / 2, s.y, s.x + s.w / 2, s.y + s.h] : [s.x - s.w / 2, s.y - s.h / 2, s.x + s.w / 2, s.y + s.h / 2]; }

/** Can d block this, holding away from where the hit comes from? */
function blocks(G, d, m, dir) {
    if (m.guard === 'throw' || m.lock) return false;
    if (d.field !== 'point') return false;
    if (!['idle', 'land', 'blockstun', 'air', 'dash', 'backdash'].includes(d.st)) return false;
    if (d.st === 'dash' && d.t < 10) return false;
    const T = G.teams[d.side];
    if (T.held.x * dir < 0.3) return false;       // not holding back
    const crouching = T.held.y > 0.5 && d.y === 0;
    if (m.guard === 'low' && !crouching && d.y === 0) return false;
    if (m.guard === 'high' && crouching) return false;
    return true;
}

function resolve(G, T, a, m, d, h) {
    const D = G.teams[d.side];
    const dir = h.dir;
    // counter stance: the hit is turned back on the attacker
    const dm = d.st === 'attack' ? moveOf(d) : null;
    if (dm && dm.counterMove && d.t >= dm.startup && d.t < dm.startup + dm.active && !h.proj) {
        d.t = dm.startup + dm.active; d.inv = 10;
        G.events.push({ type: 'counter', side: d.side, fid: d.id, x: d.x, y: 120 });
        const back = sgn(a.x - d.x) || d.face;
        d.face = back;
        if (hittable(a)) resolve(G, D, d, dm, a, { last: true, idx: 0, x: (a.x + d.x) / 2, y: 120, dir: back });
        return;
    }
    // armour soaks one hit
    if (dm && dm.armor && d.t >= dm.armor[0] && d.t <= dm.armor[1] && d.armorHits < 1 && m.rank < 4) {
        d.armorHits++;
        const dmg = Math.round(m.dmg * power(a) * 0.5);
        d.hp = Math.max(1, d.hp - dmg);
        G.hitstop = Math.max(G.hitstop, m.stop);
        a.contact = true;
        G.events.push({ type: 'armor', fid: d.id, x: h.x, y: h.y, side: a.side });
        return;
    }
    if (blocks(G, d, m, dir)) {
        setState(d, 'blockstun'); d.stun = m.bs; d.vx = dir * m.push * 0.8;
        const chip = m.rank >= 3 ? Math.round(m.dmg * power(a) * (h.chip ?? m.chip ?? 0.1)) : 0;
        if (chip) d.hp = m.rank >= 4 ? d.hp - chip : Math.max(1, d.hp - chip);
        if (!h.proj && atWall(d)) a.vx -= dir * m.push * 0.5;
        T.meter = Math.min(METER_MAX, T.meter + m.dmg * 0.12);
        D.meter = Math.min(METER_MAX, D.meter + m.dmg * 0.1);
        G.hitstop = Math.max(G.hitstop, Math.round(m.stop * 0.7));
        if (!h.proj) a.contact = true;
        G.events.push({ type: 'block', side: a.side, fid: d.id, x: h.x, y: h.y, rank: m.rank });
        if (d.hp <= 0) ko(G, a, d, dir);
        return;
    }
    // a clean hit
    const scale = Math.max(m.rank >= 4 ? 0.45 : 0.3, 1 - 0.08 * d.combo);
    const asst = h.assist || m.assist ? 0.8 : 1;
    const caught = d.field === 'assist' ? 1.3 : 1;
    const dmg = Math.max(1, Math.round((h.dmg ?? m.dmg) * DMG * (h.proj ? 1 : power(a)) * kitOf(d.key).stats.def * scale * asst * caught));
    const prevBar = Math.floor(T.meter / 100);
    d.hp -= dmg;
    d.rec = Math.max(d.hp, d.rec - dmg * 0.5);
    if (guarded(G, d)) d.hp = Math.max(1, d.hp);
    d.combo++; d.comboDmg += dmg;
    T.show = { hits: d.combo, dmg: d.comboDmg, t: G.frame };
    T.meter = Math.min(METER_MAX, T.meter + dmg * 0.5);
    D.meter = Math.min(METER_MAX, D.meter + dmg * 0.3);
    if (Math.floor(T.meter / 100) > prevBar) G.events.push({ type: 'bar', side: T.side, bars: Math.floor(T.meter / 100) });
    if (!h.proj) a.contact = true;
    G.hitstop = Math.max(G.hitstop, h.last || m.hits === 1 ? m.stop : Math.round(m.stop * 0.6));
    const decay = 1 - Math.min(0.45, d.combo * 0.03);
    const hs = Math.round((h.hs ?? m.hs) * decay);
    const launch = (h.last && m.lastLaunch) ? m.lastLaunch : (h.launch ?? m.launch);
    const kd = (h.last && m.lastLaunch) ? Math.max(1, m.kd) : (h.kd ?? m.kd);
    const push = (h.last && m.lastPush) ? m.lastPush : (h.push ?? m.push);
    d.lock = null; d.grab = null; d.mid = null;
    if (d.y > 0 || launch > 0 || d.st === 'hurtAir' || d.st === 'knock' || kd) {
        if (d.st === 'hurtAir') { d.jug += m.juggle ?? 1; if (d.jug > 9) d.noJug = true; }
        setState(d, 'hurtAir');
        d.vy = launch || (d.y > 0 ? 7 : 6);
        d.y = Math.max(d.y, 1);
        d.vx = dir * (push * 0.45 + 1.5);
        d.kd = Math.max(d.kd, kd || (launch >= 10 ? 1 : 0));
    } else {
        setState(d, 'hitstun'); d.stun = hs; d.vx = dir * push;
    }
    if (!h.proj && atWall(d) && d.y === 0) a.vx -= dir * push * 0.6;
    G.events.push({ type: 'hit', side: a.side, fid: d.id, by: a.id, x: h.x, y: h.y, dmg, rank: m.rank, el: kitOf(a.key).el, combo: d.combo, heavy: m.rank >= 2 && (h.last || m.hits === 1), proj: !!h.proj });
    if (m.lock && !h.proj && !d.dead && d.hp > 0) startLock(G, a, d, m);
    if (d.hp <= 0) ko(G, a, d, dir);
}

function ko(G, a, d, dir) {
    if (guarded(G, d)) { d.hp = 1; return; }
    d.hp = 0; d.rec = 0; d.dead = true;
    setState(d, 'hurtAir'); d.vy = 14; d.y = Math.max(1, d.y); d.vx = dir * 6; d.kd = 2; d.lock = null;
    const D = G.teams[d.side];
    const last = living(D).length === 0;
    G.slow = last ? 100 : 40;
    G.events.push({ type: 'ko', side: d.side, fid: d.id, last, x: d.x });
    if (d.field === 'assist') d.field = 'ko';
}

// ---------------------------------------------------------------------------- throws and locks
function tryGrab(G, T, f, m) {
    const D = G.teams[other(f.side)], d = pointOf(D);
    if (!throwable(f, d, m.range)) {
        G.events.push({ type: 'swing', fid: f.id, side: f.side, heavy: true, whiff: true });
        return;
    }
    if (d.st === 'attack' && moveOf(d)?.guard === 'throw' && d.t <= moveOf(d).startup) return;
    setState(d, 'thrown'); d.vx = 0; d.held = f.id;
    f.grab = { d: d.id, t: 0, back: !!f.backThrow, tech: m.id === 'throw' };
    f.contact = true;
    if (m.lock) { f.grab = null; startLock(G, f, d, m); }
    G.events.push({ type: 'grab', side: f.side, fid: f.id });
}

function runGrab(G, T, f) {
    const g = f.grab, d = G.teams[other(f.side)].f.find((x) => x.id === g.d);
    const m = moveOf(f);
    g.t++;
    if (!d || d.st !== 'thrown') { f.grab = null; return; }
    d.x = f.x + f.face * 62; d.y = 30; d.face = -f.face;
    // a throw can be broken by pressing L or H in its first frames
    const D = G.teams[d.side];
    if (g.tech && g.t <= 8 && D.buf.some((e) => e.b === 'L' || e.b === 'H')) {
        D.buf = [];
        f.grab = null;
        setState(f, 'hitstun'); f.stun = 14; f.vx = -f.face * 8;
        setState(d, 'hitstun'); d.stun = 14; d.vx = f.face * 8; d.y = 0; d.held = -1;
        f.mid = null;
        G.events.push({ type: 'tech', x: (f.x + d.x) / 2, y: 130 });
        return;
    }
    if (g.t >= 18) {
        f.grab = null;
        d.held = -1;
        const dir = g.back ? -f.face : f.face;
        if (g.back) { f.face = -f.face; d.x = f.x - f.face * 62; }
        d.st = 'idle';
        G.events.push({ type: 'throw', side: f.side, fid: f.id });
        resolve(G, T, f, { ...m, launch: 10, kd: 2, push: 9, stop: 10, hits: 1 }, d, { last: true, idx: 0, x: d.x, y: 110, dir });
        f.t = m.startup + m.active;
    }
}

function startLock(G, a, d, m) {
    a.lock = { d: d.id, n: 0, t: 0 };
    setState(d, 'held'); d.vx = d.vy = 0; d.held = a.id;
    a.vx = 0;
}

function runLock(G, T, a) {
    const L = a.lock, m = moveOf(a), D = G.teams[other(a.side)];
    const d = D.f.find((x) => x.id === L.d);
    if (!d || d.st !== 'held') { a.lock = null; a.t = m.startup + m.active; return; }
    L.t++;
    a.y = Math.max(0, a.y - 6);
    d.x = a.x + a.face * 70; d.y = Math.min(40, d.y + 4); d.face = -a.face;
    clampX(d);
    if (L.t % m.lock.every === 0) {
        L.n++;
        const fin = L.n > m.lock.hits;
        const hit = { ...m, dmg: fin ? m.lock.fin : m.lock.dmg, launch: fin ? 15 : 0, kd: fin ? 2 : 0, push: fin ? 9 : 0, stop: fin ? 16 : 4, hits: 1, lock: null };
        const dir = a.face;
        if (!fin) {
            // inner hits: damage and spark, the target stays held
            const scale = Math.max(0.5, 1 - 0.04 * d.combo);
            const dmg = Math.max(1, Math.round(hit.dmg * DMG * power(a) * kitOf(d.key).stats.def * scale));
            d.hp -= dmg; d.rec = Math.max(d.hp, d.rec - dmg * 0.5); d.combo++; d.comboDmg += dmg;
            if (guarded(G, d)) d.hp = Math.max(1, d.hp);
            T.show = { hits: d.combo, dmg: d.comboDmg, t: G.frame };
            G.hitstop = Math.max(G.hitstop, 3);
            G.events.push({ type: 'hit', side: a.side, fid: d.id, by: a.id, x: d.x - dir * 20, y: 90 + (L.n % 3) * 30, dmg, rank: 3, el: kitOf(a.key).el, combo: d.combo, heavy: false, lock: true });
            if (d.hp <= 0) { a.lock = null; d.held = -1; d.st = 'idle'; ko(G, a, d, dir); a.t = m.startup + m.active; }
        } else {
            a.lock = null; d.held = -1; d.st = 'idle';
            resolve(G, T, a, hit, d, { last: true, idx: 0, x: d.x, y: 120, dir });
            G.events.push({ type: 'finish', side: a.side, fid: a.id, x: d.x });
            a.t = m.startup + m.active;
        }
    }
}

// ---------------------------------------------------------------------------- projectiles and the like
function tickShots(G) {
    for (const s of G.shots) {
        if (s.dead) continue;
        if (s.delay > 0) { s.delay--; continue; }
        s.t++;
        s.life--;
        if (s.life <= 0) { s.dead = true; continue; }
        if (!s.stillBox) {
            s.vy -= s.grav; s.x += s.vx; s.y += s.vy;
            if (s.y < 10 && s.vy < 0) { s.dead = true; G.events.push({ type: 'pop', x: s.x, y: 12, el: s.el }); continue; }
            if (Math.abs(s.x) > STAGE_HALF + 120) { s.dead = true; continue; }
        }
        if (s.kind === 'trap') {
            if (s.t < s.arm) continue;
            if (!s.live) {
                const E = G.teams[other(s.side)];
                const near = E.f.some((f) => onField(f) && Math.abs(f.x - s.x) < 70 && f.y < 90 && hittable(f));
                if (!near) continue;
                s.live = 1; s.h = 200; s.w = 110; s.life = 8;
                G.events.push({ type: 'trap', x: s.x, el: s.el });
            }
        }
        if (s.kind === 'pillar' && s.t === 1) G.events.push({ type: 'pillar', x: s.x, el: s.el, big: !!s.big });
        const idx = s.hits > 1 && s.every ? Math.floor((s.t - 1) / s.every) : 0;
        if (idx >= s.hits) continue;
        const box = shotBox(s);
        for (const d of G.teams[other(s.side)].f) {
            if (!hittable(d)) continue;
            if (s.hitIdx[d.id] !== undefined && s.hitIdx[d.id] >= idx) continue;
            if (!overlap(box, hurtbox(d))) continue;
            s.hitIdx[d.id] = idx;
            const owner = G.teams[s.side].f[s.owner % 3];
            const m = { rank: s.rank, dmg: s.dmg, hs: s.hs, bs: s.bs, push: s.push, launch: s.launch, kd: s.kd, stop: s.rank >= 4 ? 5 : 8, hits: s.hits, guard: 'mid', chip: s.chip, juggle: 1, assist: s.assist };
            resolve(G, G.teams[s.side], owner, m, d, { proj: true, last: idx === s.hits - 1, idx, x: s.x, y: Math.max(30, s.y), dir: sgn(s.vx) || sgn(d.x - s.x) || 1 });
            if (!s.stillBox && idx === s.hits - 1) s.dead = true;
        }
    }
    // projectiles from opposite sides cancel each other out, hit for hit
    const live = G.shots.filter((s) => !s.dead && s.delay <= 0 && (s.kind === 'proj' || s.kind === 'rain'));
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        if (a.side === b.side || a.dead || b.dead || !overlap(shotBox(a), shotBox(b))) continue;
        const ha = a.hits, hb = b.hits;
        a.hits -= hb; b.hits -= ha;
        if (a.hits <= 0) a.dead = true;
        if (b.hits <= 0) b.dead = true;
        G.events.push({ type: 'clash', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
    G.shots = G.shots.filter((s) => !s.dead);
}

// ---------------------------------------------------------------------------- bodies, walls, facing
function bodies(G) {
    const A = pointOf(G.teams[0]), B = pointOf(G.teams[1]);
    const solid = (f) => onField(f) && !['exit', 'thrown', 'held', 'knock', 'ko', 'enter'].includes(f.st) && !f.dead;
    if (solid(A) && solid(B) && Math.abs(A.y - B.y) < 150) {
        const wa = kitOf(A.key).stats.w, wb = kitOf(B.key).stats.w;
        const min = (wa + wb) / 2 - 6;
        const dx = B.x - A.x;
        if (Math.abs(dx) < min) {
            const s = dx === 0 ? A.face : sgn(dx);
            const push = (min - Math.abs(dx)) / 2;
            A.x -= s * push; B.x += s * push;
            clampX(A); clampX(B);
            if (Math.abs(B.x - A.x) < min) { if (atWall(A)) B.x = A.x + s * min; else A.x = B.x - s * min; }
        }
    }
    // the camera can't stretch past one screen
    if (!A.dead && !B.dead && onField(A) && onField(B) && Math.abs(B.x - A.x) > MAX_GAP) {
        const mid = (A.x + B.x) / 2;
        A.x = mid - sgn(B.x - A.x) * MAX_GAP / 2; B.x = mid + sgn(B.x - A.x || 1) * MAX_GAP / 2;
        clampX(A); clampX(B);
    }
    // face the other point fighter whenever free to turn
    for (const [f, o] of [[A, B], [B, A]]) {
        if (!onField(f) || f.field === 'assist') continue;
        if (['idle', 'land', 'pre', 'blockstun', 'getup', 'hitstun'].includes(f.st) && f.y === 0 && Math.abs(o.x - f.x) > 4) f.face = sgn(o.x - f.x);
    }
}

/** In training the dummy can't be knocked out; with training.safe (the tutorial) neither can the player. */
function guarded(G, d) { return !!G.training && (G.training.dummySide === d.side || !!G.training.safe); }

function endCombo(G, T, d) {
    if (d.combo >= 2) G.events.push({ type: 'comboEnd', side: other(d.side), hits: d.combo, dmg: d.comboDmg });
    d.combo = 0; d.comboDmg = 0; d.jug = 0; d.noJug = false;
}

function upkeep(G, T) {
    if (T.tagCd > 0) T.tagCd--;
    if (T.assistCd > 0) T.assistCd--;
    for (const f of T.f) {
        freeIfDropped(G, f);
        if (f.field === 'bench' && !f.dead && f.hp < f.rec) f.hp = Math.min(f.rec, f.hp + 0.3);
        if (f.field !== 'point' && f.combo) endCombo(G, T, f);
    }
    if (G.training) {
        const tr = G.training;
        if (tr.meter === 'inf') T.meter = METER_MAX;
        const P = pointOf(T);
        if ((tr.dummySide === T.side || tr.safe) && P.combo === 0 && P.st === 'idle' && P.hp < P.maxHp) { P.idleT = (P.idleT || 0) + 1; if (P.idleT > 50) { P.hp = P.rec = P.maxHp; P.idleT = 0; } }
    }
    const P = pointOf(T);
    // a fallen point fighter is replaced by the next teammate standing
    if (P.dead && G.phase === 'fight') {
        T.swapT++;
        const next = living(T).find((f) => f.field === 'bench');
        if (!living(T).length) {
            if (T.swapT >= 50) {
                const O = G.teams[other(T.side)];
                endRound(G, living(O).length ? O.side : -1);
            }
        } else if (next && T.swapT >= 60) {
            T.swapT = 0;
            P.field = 'ko';
            T.point = next.i;
            const O = pointOf(G.teams[other(T.side)]);
            next.field = 'point';
            next.x = O.x + (P.x >= O.x ? 1 : -1) * 240; clampX(next);
            next.y = 320; next.vy = 0; next.vx = 0; next.face = sgn(O.x - next.x) || P.face;
            setState(next, 'enter'); next.inv = 40; next.combo = 0;
            T.tagCd = 30;
            T.buf = [];
            G.events.push({ type: 'enter', side: T.side, fid: next.id });
        }
    }
}

// ---------------------------------------------------------------------------- save and load
export function serialize(G) { return JSON.parse(JSON.stringify({ ...G, events: [] })); }
export function deserialize(d) {
    if (!d || d.v !== 1 || !Array.isArray(d.teams)) throw new Error('bad match data');
    for (const T of d.teams) for (const f of T.f) kitOf(f.key);
    return { ...d, events: [] };
}

/** Totals for the HUD: a team's remaining health as a fraction of its whole. */
export function teamHealth(T) {
    return T.f.reduce((s, f) => s + Math.max(0, f.hp), 0) / T.f.reduce((s, f) => s + f.maxHp, 0);
}
