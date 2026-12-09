// The CPU fighter. It reads G and returns the same input a player sends ({ x, y, L, H, S, T }), so it
// plays by the rules a person does: it buffers presses, cancels on contact and spends meter.
// Level 1 is sleepy (slow to react, rarely blocks), level 8 blocks most things and punishes whiffs.
// After each attack it takes a breather in neutral (shorter at higher levels): it spaces itself and
// blocks, but starts nothing, so a player gets turns of their own.
// Pure: its randomness comes from its own seeded generator.

import { makeRng } from '../rng.js';
import { kitOf, moveOf, pointOf } from './match.js';

const RANGE = { shoto: 230, rushdown: 120, zoner: 400, grappler: 110, heavy: 170, speedster: 140, summoner: 380, beast: 130, boss: 300 };

export function makeBot(lvl = 4, seed = 7, mode = 'cpu') {
    return { lvl: Math.max(1, Math.min(8, lvl)), rng: makeRng(seed), mode, plan: [], wait: 0, hold: { x: 0, y: 0 }, t: 0, lastHp: 0, rest: 0, drift: 0, atk: false };
}

/** Seconds of thought, in frames: how long the bot keeps its last decision before looking again. */
const reactOf = (lvl) => Math.round(24 - lvl * 2.4);
/** The breather after an attack, in frames: about 0.7 s at level 1 down to 0.2 s at level 8, give or take. */
const restOf = (lvl, r) => Math.round((48 - lvl * 4.6) * (0.6 + 0.8 * r()));

export function botInput(G, side, B) {
    B.t++;
    const T = G.teams[side], E = G.teams[1 - side];
    const P = pointOf(T), O = pointOf(E);
    const out = { x: 0, y: 0, L: false, H: false, S: false, T: false };
    if (!P || P.dead || G.phase !== 'fight') { B.plan = []; return out; }
    const face = P.face;
    // the training dummy
    if (B.mode !== 'cpu') return dummy(G, B, P, O, E, out);
    // a plan in progress: a string of presses timed to land in the cancel windows
    if (B.plan.length) {
        const s = B.plan[0];
        out.x = (s.f || 0) * face; out.y = s.y || 0;
        if (s.n === s.n0) { if (s.b) for (const b of s.b) out[b] = true; }
        const last = --s.n <= 0;
        if (last) B.plan.shift();
        // the hit had time to land: drop the rest of a combo that whiffed (better bots confirm)
        if (last && s.check && !P.contact && B.lvl >= 3) B.plan = [];
        if (!B.plan.length && B.atk) breather(B);
        return out;
    }
    const r = B.rng;
    const K = kitOf(P.key);
    const dx = O.x - P.x, dist = Math.abs(dx);
    const toward = Math.sign(dx) || face;
    const lvl = B.lvl;
    const free = ['idle', 'land', 'dash'].includes(P.st) || (P.st === 'air');
    // defence first: block what is coming, low or high
    const threat = incoming(G, P, E);
    if (threat && free && P.y === 0 && r() < 0.15 + lvl * 0.1) {
        B.hold = { x: -toward, y: threat === 'low' ? 1 : 0 };
        B.wait = 6;
    }
    if (B.wait > 0) { B.wait--; out.x = B.hold.x; out.y = B.hold.y; return out; }
    B.hold = { x: 0, y: 0 };
    if (!free) return out;
    if (B.rest > 0) { B.rest--; out.x = B.drift * toward; return out; }
    const m = O.st === 'attack' ? moveOf(O) : null;
    const pref = RANGE[K.arch] || 200;
    const meter = T.meter;
    // anti-air a jump-in
    if (O.y > 40 && O.vy < 4 && dist < 230 && P.y === 0 && r() < 0.1 + lvl * 0.09) {
        if (K.sp.U.kind === 'uprising' || K.sp.U.kind === 'antiair_shot' || K.sp.U.kind === 'spinkick') return plan(B, [{ f: -1, b: ['S'], n: 2 }]);
        return plan(B, [{ y: 0, b: ['H'], n: 2 }]);
    }
    // punish a whiffed move in its recovery: with a super when it reaches, else a combo
    const whiff = m && O.t > m.startup + m.active && !O.contact;
    if (whiff && meter >= 100 && lvl >= 3 && dist < reachOf(K.sup) && r() < 0.1 + lvl * 0.05) return superPlan(B, meter, lvl);
    if (whiff && dist < 190 && r() < lvl * 0.1) return combo(B, K, meter, lvl);
    // a full bar stock is wasted meter: look for a chance to spend it
    if (meter >= 300 && dist < reachOf(K.sup) && P.y === 0 && O.st !== 'block' && r() < 0.012 * lvl) return superPlan(B, meter, lvl);
    // tag out when hurting and a teammate is fresher
    const bench = T.f.filter((f) => !f.dead && f.field === 'bench');
    if (bench.length && T.tagCd === 0 && P.hp < P.maxHp * 0.3 && bench.some((f) => f.hp > P.hp * 1.6) && r() < 0.03 * lvl) return plan(B, [{ b: ['T'], n: 2 }]);
    // call an assist to cover an approach or a projectile
    if (bench.length && T.assistCd === 0 && dist > 160 && dist < 520 && r() < 0.01 * lvl) return plan(B, [{ y: 1, b: ['T'], n: 2 }, { f: 1, n: 10 }]);
    // up close: throw, pressure, or a combo starter
    if (dist < 140 && P.y === 0) {
        const roll = r();
        if (O.y === 0 && ['idle', 'land'].includes(O.st) && roll < 0.18) {
            if (K.sp.N.kind === 'cmdgrab' && r() < 0.6) return plan(B, [{ b: ['S'], n: 2 }]);
            return plan(B, [{ f: 1, b: ['H'], n: 2 }]);
        }
        if (roll < 0.36 + lvl * 0.04) return combo(B, K, meter, lvl);
        if (roll < 0.8 && K.sp.D.kind === 'overhead') return plan(B, [{ y: 1, b: ['S'], n: 2 }]);
        return plan(B, [{ f: -1, n: 8 + Math.round(r() * 10) }]);
    }
    // mid range: zoners shoot, others close in
    if (dist > pref + 70) {
        const zoning = pref > 300;
        if (zoning && r() < 0.05 + lvl * 0.03) return special(B, K, 'N');
        if (r() < 0.04) return plan(B, [{ f: 1, y: -1, n: 4 }, { f: 1, n: 14 }, { b: ['H'], n: 2 }, { n: 10 }]);
        if (r() < 0.05) return plan(B, [{ f: 1, n: 2 }, { n: 2 }, { f: 1, n: 2 }, { f: 1, n: 10 }]);
        if (!zoning && r() < 0.03 + lvl * 0.01) {
            const pick = ['F', 'N'].find((s) => ['fireball', 'orb', 'multishot', 'pillar', 'beam', 'lob'].includes(K.sp[s].kind));
            if (pick) return special(B, K, pick);
        }
        // lower levels stop and look now and then instead of walking straight in
        if (r() < 0.32 - lvl * 0.03) return plan(B, [{ n: 10 + Math.round(r() * 14) }]);
        return plan(B, [{ f: 1, n: 8 + Math.round(r() * 12) }]);
    }
    if (dist < pref - 80) {
        if (pref > 300 && r() < 0.3) return plan(B, [{ f: -1, n: 2 }, { n: 2 }, { f: -1, n: 6 }]);
        if (pref > 300 && r() < 0.4 && K.sp.D.kind === 'trap') return special(B, K, 'D');
        return plan(B, [{ f: -1, n: 10 }]);
    }
    // at their range: poke, shoot, or wait
    const roll = r(), sp = 0.08 + lvl * 0.015, poke = sp + 0.1 + lvl * 0.01;
    if (roll < sp) return special(B, K, pref > 300 ? (r() < 0.6 ? 'N' : 'F') : 'F');
    if (roll < poke) return plan(B, [{ y: 1, b: ['H'], n: 2 }, { n: 12 }]);
    if (roll < poke + 0.08 && meter >= 200 && pref > 300) return plan(B, [{ b: ['S', 'H'], n: 2 }]);
    if (roll < poke + 0.14) return plan(B, [{ f: 1, y: -1, n: 4 }, { f: 1, n: 16 }, { b: ['H'], n: 2 }, { n: 12 }]);
    return plan(B, [{ f: r() < 0.5 ? 1 : 0, n: reactOf(lvl) }]);
}

/** Done attacking: stand, step back or edge in for a moment before starting anything else. */
function breather(B) {
    const r = B.rng;
    B.atk = false;
    B.rest = restOf(B.lvl, r);
    const d = r();
    B.drift = d < 0.4 ? 0 : d < 0.75 ? -1 : 1;
}

/** How far a super reaches, roughly, from its kind. */
function reachOf(sup) {
    return { super_beam: 880, super_barrage: 640, super_pillar: 560, super_rush: 330, super_grab: 135 }[sup.kind] || 200;
}
/** A super, or with three bars and a good enough player, the ultimate (↓S+H). */
function superPlan(B, meter, lvl) {
    const ult = meter >= 300 && lvl >= 4 && B.rng() < 0.6;
    return plan(B, [{ ...(ult ? { y: 1 } : {}), b: ['S', 'H'], n: 2 }, { n: 20 }]);
}

function plan(B, steps) {
    B.plan = steps.map((s) => ({ ...s, n0: s.n }));
    B.atk = steps.some((s) => s.b && s.b.some((b) => b !== 'T'));
    return { x: 0, y: 0, L: false, H: false, S: false, T: false };   // the plan starts next frame
}

const SLOT_DIR = { N: {}, F: { f: 1 }, D: { y: 1 }, U: { f: -1 } };
function special(B, K, slot) { return plan(B, [{ ...SLOT_DIR[slot], b: ['S'], n: 2 }, { n: 14 }]); }

/** The fighter's signature combo, timed into the cancel windows. Better bots confirm before going on. */
function combo(B, K, meter, lvl) {
    const steps = [];
    const sig = K.combo;
    const len = lvl <= 2 ? 2 : lvl <= 4 ? 3 : sig.length;
    for (let i = 0; i < Math.min(len, sig.length); i++) {
        const id = sig[i];
        if (id === 'sup' && (meter < 100 || lvl < 5)) break;   // below hard, combos end before the super
        const s = id === 'L2' ? { y: 1, b: ['L'] } : id === 'L5' ? { b: ['L'] } : id === 'H5' ? { b: ['H'] } : id === 'H2' ? { y: 1, b: ['H'] }
            : id === 'sup' ? (meter >= 300 && lvl >= 6 ? { y: 1, b: ['S', 'H'] } : { b: ['S', 'H'] }) : { ...SLOT_DIR[id], b: ['S'] };
        // wait for this hit to land before the next press (L presses chain faster)
        const m = K.normals[id] || K.sp[id] || K[id];
        steps.push({ ...s, n: 2 });
        steps.push({ ...(s.y ? { y: s.y } : {}), n: Math.max(4, m.startup + 1), check: i > 0 });
    }
    return plan(B, steps);
}

/** What is about to hit P: 'low', 'mid', or null. */
function incoming(G, P, E) {
    for (const f of E.f) {
        if (f.field !== 'point' && f.field !== 'assist') continue;
        if (f.st !== 'attack') continue;
        const m = moveOf(f);
        if (!m) continue;
        if (Math.abs(f.x - P.x) > (m.beam ? 600 : 260)) continue;
        if (f.t > m.startup + m.active) continue;
        return m.guard === 'low' ? 'low' : 'mid';
    }
    for (const s of G.shots) if (s.side !== P.side && Math.abs(s.x - P.x) < 260 && Math.sign(P.x - s.x) === Math.sign(s.vx || P.x - s.x)) return 'mid';
    return null;
}

function dummy(G, B, P, O, E, out) {
    const toward = Math.sign(O.x - P.x) || P.face;
    if (B.mode === 'crouch') out.y = 1;
    else if (B.mode === 'jump') { if (P.st === 'idle') out.y = -1; }
    else if (B.mode === 'block') {
        out.x = -toward;
        const t = incoming(G, P, E);
        out.y = t === 'low' ? 1 : 0;
    }
    else if (B.mode === 'poke' || B.mode === 'low') {
        // the tutorial's sparring partner: walks in and swings now and then, high (heavy) or low (crouching light)
        if (B.wait > 0) B.wait--;
        const dist = Math.abs(O.x - P.x);
        if (P.st !== 'idle' && P.st !== 'land') return out;
        if (dist > (B.mode === 'low' ? 95 : 140)) out.x = toward;   // close enough for the swing to reach
        else if (B.wait === 0) {
            if (B.mode === 'low') { out.y = 1; out.L = true; } else out.H = true;
            B.wait = 75;
        }
    }
    return out;
}
