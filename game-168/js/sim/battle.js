// Broadside Bay — one battle: waves of foes sail and march down the lanes toward the hoard, crew shoot them.
// Pure: no DOM, no clock, no Math.random. Everything the view shows arrives as an event in G.events.

import { BATTLE, LEVEL, RUN, DIFF } from '../config.js';
import { ENEMIES, BOSS_BY_ACT } from './data/enemies.js';
import { PERKS, PERK_IDS } from './data/items.js';
import { gridFor, along, placeable, findPath } from './grid.js';
import { crewStats, xpNeed } from './stats.js';

const SPEED = { ball: 9, big: 7, shot: 15, harpoon: 10, bottle: 8 };
const MORTAR_FLIGHT = 0.9;
const AURA_R = 1.6;
const BLAST_TRIGGER = 1.2;           // crew can never stand on a lane, so "next to" is about one tile

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const emit = (G, e) => G.events.push(e);
export const crewById = (G, id) => G.roster.find((c) => c.id === id);
const has = (G, t) => G.trinkets.includes(t);

// ------------------------------------------------------------------ setup

/** Difficulty step of the voyage: 0 at the first battle, 14 at the last boss. */
export const depth = (G) => (G.act - 1) * RUN.steps + G.step;

function foePool(act, d) {
    return Object.keys(ENEMIES).filter((id) => {
        const E = ENEMIES[id];
        return !E.boss && !E.elite && E.cost > 0 && E.act <= act && (E.from || 0) <= d;
    });
}

/**
 * The waves of a battle, rolled from the voyage's seed: lists of { id, at, lane } (at: seconds into the wave).
 * Each foe goes to the lane carrying the least so far (by cost), and is picked to suit that lane, so no lane gets
 * a whole wave: a wave the crew can cover lane by lane can be beaten without losing any of the hoard.
 */
export function makeWaves(G, kind, lanes = [{ kind: 'sea' }, { kind: 'land' }]) {
    const rng = G.rng;
    const d = depth(G);
    const pool = foePool(G.act, d);
    const n = kind === 'battle' ? BATTLE.waves : BATTLE.waves + 1;
    const waves = [];
    for (let w = 0; w < n; w++) {
        let budget = DIFF.budget(d, w) * (kind === 'elite' ? 1.2 : 1);
        const list = [];
        const load = lanes.map(() => 0);
        const laneFor = (id) => {
            let best = -1;
            lanes.forEach((l, i) => { if (l.kind === ENEMIES[id].move && (best < 0 || load[i] < load[best])) best = i; });
            if (best >= 0) load[best] += ENEMIES[id].cost;
            return best;
        };
        const lanesOf = {};
        if (kind === 'elite' && w === n - 1) {
            const el = G.act === 1 ? ['brig_e'] : G.act === 2 ? ['captain_e', 'brig_e'] : ['brig_e', 'captain_e'];
            for (const id of el) if (lanes.some((l) => l.kind === ENEMIES[id].move)) { list.push(id); lanesOf[list.length - 1] = laneFor(id); budget -= ENEMIES[id].cost; }
        }
        if (kind === 'boss' && w === n - 1) { list.push(BOSS_BY_ACT[G.act]); budget *= 0.45; }
        let guard = 0;
        while (budget > 3.5 && list.length < DIFF.maxFoes && guard++ < 300) {
            // the lightest lane chooses: only foes that can sail or walk it (any foe, if none of those fit)
            let li = 0;
            load.forEach((v, i) => { if (v < load[li]) li = i; });
            let fit = pool.filter((id) => ENEMIES[id].cost <= budget && ENEMIES[id].move === lanes[li].kind);
            if (!fit.length) fit = pool.filter((id) => ENEMIES[id].cost <= budget && lanes.some((l) => l.kind === ENEMIES[id].move));
            if (!fit.length) break;
            // cheap foes come in bunches: weight by 1 / sqrt(cost), so a wave is mostly small fry with a few brutes
            let tot = 0;
            for (const id of fit) tot += 1 / Math.sqrt(ENEMIES[id].cost);
            let r = rng() * tot, pick = fit[0];
            for (const id of fit) { r -= 1 / Math.sqrt(ENEMIES[id].cost); if (r <= 0) { pick = id; break; } }
            list.push(pick);
            lanesOf[list.length - 1] = laneFor(pick);
            budget -= ENEMIES[pick].cost;
        }
        // the brutes lead (they're slow), then the rest, shuffled
        const tagged = list.map((id, i) => ({ id, lane: lanesOf[i] ?? -1 }));
        const big = tagged.filter((f) => ENEMIES[f.id].elite || ENEMIES[f.id].boss);
        const rest = tagged.filter((f) => !(ENEMIES[f.id].elite || ENEMIES[f.id].boss));
        for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
        let at = 0;
        const gap = BATTLE.spacing * DIFF.spacingAt(d) * Math.min(1, 28 / Math.max(1, list.length));   // a big wave comes in thicker
        waves.push(big.concat(rest).map(({ id, lane }) => {
            const s = { id, at: Math.round(at * 100) / 100 };
            if (lane >= 0 && !ENEMIES[id].boss) s.lane = lane;      // a boss takes the main channel
            at += gap * (0.6 + rng() * 0.8);
            return s;
        }));
    }
    return waves;
}

export function newBattle(G, node) {
    const grid = gridFor(node.map);
    return {
        map: node.map, kind: node.type, t: 0,
        waves: makeWaves(G, node.type, grid.lanes), wave: 0, spawnQ: [], waveT: 0,
        timer: null,                       // seconds until the next wave sails in on its own; null = waiting for the captain
        foes: [], units: [], shots: [], nid: 1,
        done: false, won: false, kills: 0, leaks: 0, gold: 0,
        laneKinds: grid.lanes.map((l) => l.kind),
    };
}

// ------------------------------------------------------------------ commands (called through act() in game.js)

export function occupied(B, x, y, except) {
    return B.units.some((u) => u.uid !== except && u.tx === x && u.ty === y);
}

export function placeCrew(G, uid, x, y) {
    const B = G.battle;
    const c = crewById(G, uid);
    if (!c) return 'no such crew';
    if (B.units.some((u) => u.uid === uid)) return 'already on the field';
    const st = crewStats(G, c);
    if (!placeable(gridFor(B.map), st.kind, x, y)) return st.kind === 'ship' ? 'ships need open water off the lanes' : 'land crew need open sand off the lanes';
    if (occupied(B, x, y)) return 'someone is already there';
    B.units.push({ uid, x: x + 0.5, y: y + 0.5, tx: x, ty: y, path: [], hp: st.hp, cd: 0.3, charm: 0, stun: 0, ko: false, koT: 0, face: 1 });
    emit(G, { type: 'place', uid, x: x + 0.5, y: y + 0.5, kind: st.kind });
    return null;
}

export function moveCrew(G, uid, x, y) {
    const B = G.battle;
    const u = B.units.find((v) => v.uid === uid);
    if (!u) return 'not on the field';
    if (u.ko) return 'knocked out';
    const st = crewStats(G, crewById(G, uid));
    const grid = gridFor(B.map);
    if (!placeable(grid, st.kind, x, y)) return st.kind === 'ship' ? 'ships need open water off the lanes' : 'land crew need open sand off the lanes';
    if (occupied(B, x, y, uid)) return 'someone is already there';
    // start from the tile the unit is standing on now (it may be mid-move)
    const sx = Math.floor(u.x), sy = Math.floor(u.y);
    const path = findPath(grid, st.kind, sx, sy, x, y);
    if (!path.length && !(sx === x && sy === y)) return 'no way through';
    u.path = path.map(([px, py]) => [px + 0.5, py + 0.5]);
    if (sx === x && sy === y) u.path = [[x + 0.5, y + 0.5]];
    u.tx = x; u.ty = y;
    emit(G, { type: 'move', uid, x: x + 0.5, y: y + 0.5, kind: st.kind, roll: crewStats(G, crewById(G, uid)).kind === 'land' });
    return null;
}

/** Start the next wave now. Called early between waves, it pays a bonus for the time saved. */
export function callWave(G) {
    const B = G.battle;
    if (B.done) return 'the battle is over';
    if (B.spawnQ.length || (B.wave > 0 && B.foes.length && B.timer === null)) return 'a wave is still coming';
    if (B.wave >= B.waves.length) return 'no more waves';
    if (B.timer !== null && B.timer > 0) {
        const bonus = Math.round(B.timer * BATTLE.earlyGold);
        if (bonus > 0) { G.gold += bonus; B.gold += bonus; emit(G, { type: 'early', gold: bonus }); }
    }
    startWave(G);
    return null;
}

function startWave(G) {
    const B = G.battle;
    const w = B.waves[B.wave];
    B.wave++;
    B.waveT = 0;
    B.timer = null;
    B.spawnQ = w.map((s) => ({ ...s }));
    for (const u of B.units) if (u.ko) revive(G, u);
    emit(G, { type: 'wave', n: B.wave, of: B.waves.length, boss: w.some((s) => ENEMIES[s.id].boss) });
}

function revive(G, u) {
    const st = crewStats(G, crewById(G, u.uid));
    u.ko = false; u.koT = 0; u.hp = Math.round(st.hp * BATTLE.reviveAt);
    emit(G, { type: 'revive', uid: u.uid, x: u.x, y: u.y });
}

// ------------------------------------------------------------------ foes

function spawnFoe(G, id, laneIdx, d = 0) {
    const B = G.battle;
    const E = ENEMIES[id];
    const grid = gridFor(B.map);
    if (laneIdx == null) {
        const opts = grid.lanes.map((l, i) => i).filter((i) => grid.lanes[i].kind === E.move);
        // a boss takes the first lane of its kind (the main channel); the rest spread at random
        laneIdx = E.boss ? opts[0] : opts[Math.floor(G.rng() * opts.length)];
    }
    // the deeper the voyage, the tougher the same foe
    const hp = Math.round(E.hp * (E.boss ? DIFF.bossHp(depth(G)) : 1 + DIFF.hpPerStep * depth(G)));
    const f = {
        fid: B.nid++, id, lane: laneIdx, d, off: E.boss ? 0 : (G.rng() - 0.5) * 0.36,
        hp, hpMax: hp, slow: 0, slowT: 0, burn: 0, burnT: 0, burnBy: 0, cds: {}, down: 0, revived: false, x: 0, y: 0, face: -1,
    };
    for (const k of ['attack', 'charm', 'summon', 'broadside', 'slam']) if (E[k]) f.cds[k] = E[k].every * (0.4 + G.rng() * 0.6);
    posFoe(B, f);
    B.foes.push(f);
    emit(G, { type: 'spawn', fid: f.fid, id, x: f.x, y: f.y, boss: !!E.boss, elite: !!E.elite });
    return f;
}

function posFoe(B, f) {
    const lane = gridFor(B.map).lanes[f.lane];
    const p = along(lane, f.d);
    f.x = p.x - p.dy * f.off;
    f.y = p.y + p.dx * f.off;
    if (p.dx) f.face = Math.sign(p.dx);
}

const targetable = (f) => f.down <= 0 && !f.phased;

function nearestUnit(B, x, y, range, test) {
    let best = null, bd = range;
    for (const u of B.units) {
        if (u.ko || !test(u)) continue;
        const d = Math.hypot(u.x - x, u.y - y);
        if (d <= bd) { bd = d; best = u; }
    }
    return best;
}

function hurtUnit(G, u, dmg) {
    if (u.ko) return;
    u.hp -= dmg;
    if (u.hp <= 0) {
        u.hp = 0; u.ko = true; u.koT = BATTLE.reviveAfter; u.path = []; u.charm = 0; u.stun = 0;
        u.x = u.tx + 0.5; u.y = u.ty + 0.5;
        emit(G, { type: 'ko', uid: u.uid, x: u.x, y: u.y });
    }
}

function stepFoes(G, dt) {
    const B = G.battle;
    const grid = gridFor(B.map);
    const kindOf = (u) => crewStats(G, crewById(G, u.uid)).kind;
    const fmul = 1 + DIFF.dmgPerStep * depth(G);
    for (let i = B.foes.length - 1; i >= 0; i--) {
        const f = B.foes[i];
        const E = ENEMIES[f.id];
        if (f.down > 0) {          // a skeleton pulling itself back together
            f.down -= dt;
            if (f.down <= 0) { f.hp = f.hpMax; emit(G, { type: 'rise', fid: f.fid, x: f.x, y: f.y }); }
            continue;
        }
        if (f.burnT > 0) {
            f.burnT -= dt;
            damageFoe(G, f, f.burn * dt, { by: f.burnBy, quiet: true });
            if (f.hp <= 0) continue;
        }
        if (f.slowT > 0) { f.slowT -= dt; if (f.slowT <= 0) f.slow = 0; }
        f.phased = !!(E.phase && (B.t + f.fid * 0.37) % E.phase.every < E.phase.dur);
        // speed: slows, a rallying captain nearby, the Jolly Roger trinket
        let sp = E.speed * (1 - f.slow) * (has(G, 'flag') ? 0.9 : 1);
        if (B.foes.some((o) => o !== f && o.down <= 0 && ENEMIES[o.id].rally && dist(o, f) <= ENEMIES[o.id].rally.r)) sp *= 1 + ENEMIES.captain_e.rally.speed;
        f.d += sp * dt;
        posFoe(B, f);
        const lane = grid.lanes[f.lane];
        if (f.d >= lane.len) {
            G.hoard = Math.max(0, G.hoard - E.leak);
            B.leaks += E.leak;
            emit(G, { type: 'leak', fid: f.fid, id: f.id, n: E.leak, x: f.x, y: f.y, boss: !!E.boss });
            if (E.boss) { f.d = 0; posFoe(B, f); emit(G, { type: 'regroup', fid: f.fid, x: f.x, y: f.y }); }
            else B.foes.splice(i, 1);
            continue;
        }
        // ---- specials
        for (const k in f.cds) f.cds[k] -= dt;
        if (E.blast) {
            const u = nearestUnit(B, f.x, f.y, BLAST_TRIGGER, () => true);
            if (u) {
                for (const v of B.units) if (!v.ko && Math.hypot(v.x - f.x, v.y - f.y) <= E.blast.r) hurtUnit(G, v, E.blast.dmg * fmul);
                B.foes.splice(i, 1);
                emit(G, { type: 'blast', fid: f.fid, x: f.x, y: f.y, r: E.blast.r });
                continue;
            }
        }
        if (E.attack && f.cds.attack <= 0) {
            const want = E.attack.target;
            const u = nearestUnit(B, f.x, f.y, E.attack.range, (v) => want === 'any' || kindOf(v) === want);
            if (u) {
                f.cds.attack = E.attack.every;
                hurtUnit(G, u, E.attack.dmg * fmul);
                emit(G, { type: 'foeHit', fid: f.fid, id: f.id, x: f.x, y: f.y, tx: u.x, ty: u.y, dmg: Math.round(E.attack.dmg * fmul) });
            } else f.cds.attack = 0.2;
        }
        if (E.charm && f.cds.charm <= 0) {
            const u = nearestUnit(B, f.x, f.y, E.charm.range, (v) => v.charm <= 0 && !charmProof(G, B, v));
            if (u) {
                f.cds.charm = E.charm.every;
                u.charm = E.charm.dur;
                emit(G, { type: 'charm', fid: f.fid, x: f.x, y: f.y, tx: u.x, ty: u.y, uid: u.uid });
            } else f.cds.charm = 0.3;
        }
        if (E.heal) {
            for (const o of B.foes) if (o !== f && o.down <= 0 && dist(o, f) <= E.heal.r) o.hp = Math.min(o.hpMax, o.hp + E.heal.hps * dt);
        }
        if (E.broadside && f.cds.broadside <= 0) {
            f.cds.broadside = E.broadside.every;
            const near = B.units.filter((u) => !u.ko && dist(u, f) <= E.broadside.range).sort((a, b) => dist(a, f) - dist(b, f)).slice(0, E.broadside.n);
            for (const u of near) { hurtUnit(G, u, E.broadside.dmg * fmul); emit(G, { type: 'foeHit', fid: f.fid, id: f.id, x: f.x, y: f.y, tx: u.x, ty: u.y, dmg: Math.round(E.broadside.dmg * fmul), big: true }); }
            if (near.length) emit(G, { type: 'broadside', fid: f.fid, x: f.x, y: f.y });
        }
        if (E.slam && f.cds.slam <= 0) {
            const u = nearestUnit(B, f.x, f.y, E.slam.range, () => true);
            if (u) {
                f.cds.slam = E.slam.every;
                hurtUnit(G, u, E.slam.dmg * fmul);
                if (!crewById(G, u.uid).perks.stalwart) u.stun = E.slam.stun;
                emit(G, { type: 'slam', fid: f.fid, x: f.x, y: f.y, tx: u.x, ty: u.y, uid: u.uid });
            } else f.cds.slam = 0.3;
        }
        if (E.summon && f.cds.summon <= 0) {
            f.cds.summon = E.summon.every;
            const S = ENEMIES[E.summon.id];
            const lanes = grid.lanes.map((l, j) => j).filter((j) => grid.lanes[j].kind === S.move);
            for (let k = 0; k < E.summon.n; k++) {
                const li = lanes.includes(f.lane) ? f.lane : lanes[0];
                spawnFoe(G, E.summon.id, li, Math.max(0, f.d - 0.4 - k * 0.5));
            }
            emit(G, { type: 'summon', fid: f.fid, id: E.summon.id, x: f.x, y: f.y });
        }
    }
}

function charmProof(G, B, u) {
    if (has(G, 'earplugs') || crewById(G, u.uid).perks.stalwart) return true;
    return B.units.some((v) => !v.ko && v !== u && crewById(G, v.uid).type === 'bard' && dist(u, v) <= AURA_R)
        || crewById(G, u.uid).type === 'bard';
}

// ------------------------------------------------------------------ damage, experience, gold

export function addXp(G, c, n) {
    if (c.lv >= LEVEL.max) return;
    c.xp += n * (has(G, 'cutlass') ? 1.4 : 1);
    while (c.lv < LEVEL.max && c.xp >= xpNeed(c)) {
        c.xp -= xpNeed(c);
        const before = crewStats(G, c).hp;
        c.lv++;
        c.pend++;
        if (c.lv >= LEVEL.max) c.xp = 0;
        const u = G.battle?.units.find((v) => v.uid === c.id);
        if (u && !u.ko) u.hp += crewStats(G, c).hp - before;
        if (!c.offer) c.offer = rollOffer(G, c);
        emit(G, { type: 'levelup', uid: c.id, lv: c.lv, x: u ? u.x : 0, y: u ? u.y : 0 });
    }
}

/** Two perks this crew member can still take, picked from the voyage's seed. */
export function rollOffer(G, c) {
    const kind = crewStats(G, c).kind;
    const ok = PERK_IDS.filter((p) => (c.perks[p] || 0) < PERKS[p].stack
        && !(p === 'grape' && c.type === 'bard') && !(p === 'chain' && c.type === 'harpoon'));
    void kind;
    const out = [];
    while (out.length < 2 && ok.length) out.push(ok.splice(Math.floor(G.rng() * ok.length), 1)[0]);
    return out.length ? out : null;
}

function damageFoe(G, f, raw, { by = 0, crit = false, quiet = false, st = null } = {}) {
    const B = G.battle;
    const E = ENEMIES[f.id];
    if (f.hp <= 0 || f.down > 0) return 0;
    let dmg = raw;
    if (st) {
        if (E.tags.includes('beast')) dmg *= st.beast;
        if (E.elite || E.boss) dmg *= st.elite;
    }
    if (!quiet) dmg = Math.max(1, dmg - (E.armor || 0));
    const dealt = Math.min(f.hp, dmg);
    f.hp -= dmg;
    const c = by ? crewById(G, by) : null;
    if (c) addXp(G, c, (dealt * DIFF.xpPerDmg) / (E.boss ? 1 : 1 + DIFF.hpPerStep * depth(G)));
    if (!quiet) emit(G, { type: 'hit', fid: f.fid, x: f.x, y: f.y, dmg: Math.round(dmg), crit, beast: st && st.beast > 1 && E.tags.includes('beast') });
    if (f.hp <= 0) killFoe(G, f, c, st);
    return dealt;
}

function killFoe(G, f, c, st) {
    const B = G.battle;
    const E = ENEMIES[f.id];
    if (E.revive && !f.revived && G.rng() < E.revive) {
        f.revived = true; f.down = 1.6; f.hp = 0; f.burnT = 0; f.slowT = 0; f.slow = 0;
        emit(G, { type: 'crumble', fid: f.fid, x: f.x, y: f.y });
        return;
    }
    const i = B.foes.indexOf(f);
    if (i >= 0) B.foes.splice(i, 1);
    let gold = E.gold * DIFF.goldMul + (st ? st.plunder : 0);
    if (has(G, 'compass')) gold *= 1.2;
    gold = Math.round(gold);
    G.gold += gold; B.gold += gold;
    B.kills++; G.stats.kills++;
    if (c) addXp(G, c, LEVEL.killXp);
    emit(G, { type: 'kill', fid: f.fid, id: f.id, x: f.x, y: f.y, gold, boss: !!E.boss, elite: !!E.elite, by: c ? c.id : 0 });
    if (E.splits) for (const s of [-0.35, 0.35]) {
        const j = spawnFoe(G, E.splits, f.lane, Math.max(0, f.d + s));
        j.off = f.off + s * 0.5;
    }
}

// ------------------------------------------------------------------ crew

function stepUnits(G, dt) {
    const B = G.battle;
    for (const u of B.units) {
        if (u.ko) {
            u.koT -= dt;
            if (u.koT <= 0) revive(G, u);
            continue;
        }
        const c = crewById(G, u.uid);
        const st = crewStats(G, c);
        if (u.charm > 0) u.charm -= dt;
        if (u.stun > 0) u.stun -= dt;
        if (u.path.length) {
            let step = st.move * dt;
            while (step > 0 && u.path.length) {
                const [nx, ny] = u.path[0];
                const dx = nx - u.x, dy = ny - u.y, l = Math.hypot(dx, dy);
                if (dx) u.face = Math.sign(dx);
                if (l <= step) { u.x = nx; u.y = ny; step -= l; u.path.shift(); } else { u.x += (dx / l) * step; u.y += (dy / l) * step; step = 0; }
            }
            if (!u.path.length) emit(G, { type: 'arrive', uid: u.uid, x: u.x, y: u.y });
            continue;                  // no shooting on the move
        }
        if (u.charm > 0 || u.stun > 0) continue;
        u.cd -= dt;
        if (u.cd > 0) continue;
        // targets: the foes furthest along their lane, in range (and beyond a mortar's minimum)
        const lanes = gridFor(B.map).lanes;
        const cands = B.foes.filter((f) => {
            if (!targetable(f) || f.hp <= 0) return false;
            const d = dist(u, f);
            return d <= st.range && d >= st.minRange;
        });
        if (!cands.length) { u.cd = 0.1; continue; }
        cands.sort((a, b) => b.d / lanes[b.lane].len - a.d / lanes[a.lane].len);
        const aura = B.units.some((v) => v !== u && !v.ko && crewById(G, v.uid).type === 'bard' && dist(u, v) <= AURA_R) ? 1.25 : 1;
        u.cd = 1 / (st.rate * aura);
        for (const f of cands.slice(0, st.targets)) {
            const crit = st.crit > 0 && G.rng() < st.crit;
            const shot = {
                sid: B.nid++, kind: st.proj, from: u.uid, tgt: f.fid, x: u.x, y: u.y, px: f.x, py: f.y,
                dmg: st.dmg * (crit ? 2 : 1), crit, splash: st.splash, t: 0,
            };
            if (st.proj === 'mortar') { shot.sx = u.x; shot.sy = u.y; shot.T = MORTAR_FLIGHT; }
            B.shots.push(shot);
            if (f.x !== u.x) u.face = Math.sign(f.x - u.x);
            emit(G, { type: 'shot', uid: u.uid, kind: st.proj, x: u.x, y: u.y, tx: f.x, ty: f.y, crit });
        }
    }
}

function stepShots(G, dt) {
    const B = G.battle;
    for (let i = B.shots.length - 1; i >= 0; i--) {
        const s = B.shots[i];
        s.t += dt;
        let arrived = false;
        if (s.kind === 'mortar') {
            const k = Math.min(1, s.t / s.T);
            s.x = s.sx + (s.px - s.sx) * k;
            s.y = s.sy + (s.py - s.sy) * k;
            s.z = Math.sin(k * Math.PI) * 2.2;
            arrived = k >= 1;
        } else {
            const f = B.foes.find((o) => o.fid === s.tgt);
            if (f && targetable(f)) { s.px = f.x; s.py = f.y; }
            const dx = s.px - s.x, dy = s.py - s.y, l = Math.hypot(dx, dy);
            const step = SPEED[s.kind] * dt;
            if (l <= step + 0.15) { s.x = s.px; s.y = s.py; arrived = true; } else { s.x += (dx / l) * step; s.y += (dy / l) * step; }
        }
        if (!arrived) continue;
        B.shots.splice(i, 1);
        impact(G, s);
    }
}

function impact(G, s) {
    const B = G.battle;
    const c = crewById(G, s.from);
    const st = c ? crewStats(G, c) : null;
    const hitOne = (f, dmg) => {
        damageFoe(G, f, dmg, { by: s.from, crit: s.crit, st });
        if (!st) return;
        if (st.slow) { f.slow = Math.max(f.slow, st.slow); f.slowT = 2; }
        if (st.burn) { f.burn = st.burn; f.burnT = 3; f.burnBy = s.from; }
    };
    if (s.splash) {
        const hit = B.foes.filter((f) => targetable(f) && Math.hypot(f.x - s.x, f.y - s.y) <= s.splash);
        emit(G, { type: 'boom', x: s.x, y: s.y, r: s.splash, crit: s.crit, kind: s.kind, n: hit.length, water: hit.length === 0 });
        for (const f of hit) hitOne(f, s.dmg);
        return;
    }
    const f = B.foes.find((o) => o.fid === s.tgt);
    if (f && targetable(f) && Math.hypot(f.x - s.x, f.y - s.y) < 0.6) hitOne(f, s.dmg);
    else emit(G, { type: 'miss', x: s.x, y: s.y, kind: s.kind });
}

// ------------------------------------------------------------------ the step

export function stepBattle(G, dt) {
    const B = G.battle;
    if (!B || B.done) return;
    B.t += dt;
    if (B.wave > 0) B.waveT += dt;
    while (B.spawnQ.length && B.spawnQ[0].at <= B.waveT) { const s = B.spawnQ.shift(); spawnFoe(G, s.id, s.lane); }
    if (B.timer !== null) {
        B.timer -= dt;
        if (B.timer <= 0) startWave(G);
    }
    stepFoes(G, dt);
    stepUnits(G, dt);
    stepShots(G, dt);
    if (G.hoard <= 0) {
        B.done = true; B.won = false;
        emit(G, { type: 'battleLost' });
        return;
    }
    if (B.wave > 0 && !B.spawnQ.length && !B.foes.length && B.timer === null) {
        if (B.wave >= B.waves.length) {
            B.done = true; B.won = true; B.shots.length = 0;
            emit(G, { type: 'battleWon', kind: B.kind, kills: B.kills, gold: B.gold });
        } else {
            B.timer = BATTLE.between;
            emit(G, { type: 'waveClear', n: B.wave, of: B.waves.length });
        }
    }
}
