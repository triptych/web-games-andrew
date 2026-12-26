// A player that looks one turn ahead. It tries commands on copies, runs the other side's turn, and keeps what scores best.
// The tests, the balance table and WARD's advice all use it. `skill` below 1 makes it miss options and never plan pairs.

import { LINKS, SHAFTS, hops } from './data/ship.js';
import { KINDS, UPGRADES } from './data/rules.js';
import { clone, flood, threatsIn, has, visible } from './core.js';
import { legal, apply, act, offered } from './game.js';
import { endTurn } from './turn.js';
import { makeRng } from '../../../lib/core/rng.js';

const WORTH = { stow: 24, skit: 16, shade: 22, drool: 22, ram: 26, queen: 40 };

/** How good things stand after the other side has moved. Higher is better. */
export function score(G) {
    if (G.phase === 'dead') return -10000;
    let s = G.vit * 120 + G.cat.lives * 14 + Math.min(G.power - G.maxPower, 2) * 1.2;
    if (G.over) return s + 400;
    if (G.cat.state === 'lost') { s -= 30; s -= hops(G.cat.room, 'med') * 6; for (const l of LINKS[G.cat.room]) if (G.doors[l.e.id]?.shut) s -= 2; }
    for (const t of G.th) {
        const f = flood(G, t.room, t), far = f.dist.med ?? 14, turns = Math.ceil(far / t.acts) + t.stun + (t.lureT > 0 ? t.lureT : 0);
        s -= WORTH[t.kind] + t.hp * 3.2 + 90 / (1 + turns * turns * 0.5) * KINDS[t.kind].bite;
        s += Math.min(turns, 14) * 1.5;
    }
    for (const id in G.doors) if (G.doors[id].hp <= 0) s -= 1.5;
    for (const id in G.rooms) if (G.rooms[id].off) s -= 1;
    if (G.rooms.hydro.vine) s += 4;
    for (const r in G.ammo) s += G.ammo[r] * 0.8;
    s += G.carts * 12;
    return s;
}
const after = (G, seq) => {
    const H = clone(G);
    for (const c of seq) { if (!legal(H).some((l) => JSON.stringify(l) === JSON.stringify(c))) return -Infinity; apply(H, c); if (H.over) return score(H) + 20; }
    endTurn(H);
    return score(H);
};
/** Pairs worth trying together, since the first half alone looks useless. */
function pairs(G, L) {
    const out = [];
    const sys = (s) => L.filter((c) => c.t === 'sys' && c.s === s);
    for (const w of sys('water')) for (const s of ['arc', 'cryo']) if (threatsIn(G, w.room).length) for (const x of sys(s)) if (x.room === w.room) out.push([w, x]);
    for (const a of sys('airlock')) {
        for (const l of L) if (l.t === 'lure' && l.room === a.room) out.push([l, a]);
        for (const l of L) if (l.t === 'grav' && l.to === a.room) out.push([l, a]);
        if (threatsIn(G, a.room).length) { const d = LINKS[a.room].filter((l) => l.e.kind !== 'grille' && !G.doors[l.e.id]?.shut).map((l) => ({ t: 'door', e: l.e.id })); if (d.length) out.push([...d, a]); }
    }
    if (G.cat.state === 'home' && G.cat.paws > 1) for (const m of L) if (m.t === 'cat') {
        if (G.cat.trust >= 2 && G.rooms[m.room].crates) { for (const l of LINKS[m.room]) if (l.e.kind === 'door' && G.th.some((t) => hops(t.room, m.room) <= 2)) out.push([m, { t: 'push', to: l.to }]); if (Object.values(SHAFTS).some((s) => s.rooms.includes(m.room))) out.push([m, { t: 'drop' }]); }
        if (G.cat.trust >= 4) out.push([m, { t: 'hiss' }]);
    }
    return out;
}

/** The best next thing to do: { c: command, seq, gain }. `end` when nothing helps. */
export function think(G, { skill = 1, rng = null } = {}) {
    const L = legal(G), base = after(G, []);
    let best = { c: { t: 'end' }, seq: [], gain: 0 }, bs = base + 0.6;
    const seqs = L.filter((c) => c.t !== 'end').map((c) => [c]);
    if (skill >= 0.8) seqs.push(...pairs(G, L));
    for (const q of seqs) {
        if (rng && skill < 1 && rng() > skill) continue;
        const s = after(G, q);
        if (s > bs) { bs = s; best = { c: q[0], seq: q, gain: s - base }; }
    }
    return best;
}

const BUY = ['doors', 'tap', 'collar', 'boiler', 'cart', 'drip', 'battery', 'coils', 'ammo', 'seals', 'pumps', 'voice'];
/** Spend the day the way a sensible player would. */
export function botDay(G) {
    if (G.cat.state === 'home') act(G, { t: 'care', k: G.vit < G.vitMax ? 'rest' : 'play' });
    for (const id of BUY) if (!has(G, id) && offered(G, id)) { if (G.scrap >= UPGRADES[id].cost) act(G, { t: 'buy', id }); else if (id === 'tap') break; }
    act(G, { t: 'begin' });
}
/** Play whole turns until the night is over. */
export function botNight(G, { skill = 1, seed = 1, onAct = null, maxTurns = 60 } = {}) {
    const rng = makeRng(seed, { hashSeed: true });
    let queue = [], n = 0, guard = 0;
    while (G.phase === 'night' && n < maxTurns && guard++ < 2000) {
        let c = queue.shift();
        if (!c || !legal(G).some((l) => JSON.stringify(l) === JSON.stringify(c))) { const b = think(G, { skill, rng }); c = b.c; queue = b.seq.slice(1); }
        if (c.t === 'end') n++;
        const r = act(G, c); onAct?.(G, c);
        if (!r.ok) throw new Error('bot tried ' + JSON.stringify(c) + ': ' + r.why);
    }
    return G;
}
export { visible };
