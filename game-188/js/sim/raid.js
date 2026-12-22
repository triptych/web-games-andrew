// The road: raids, raiders, defenders and what they throw. Pure.
// Nobody is hurt in Butterbog. A raider's "hp" is how grumpy they are; at zero they go home happy.

import { PER_SEASON } from '../config.js';
import { hash3 } from '../rng.js';
import { FOES, TOWERS, BOSSES, ABILITIES, UPGRADES, LVL_DMG, LVL_RANGE, MASTER_DMG, MAX_LVL, PRACTICE, SEASONS } from './data.js';
import { MAPS, posAt, road } from './maps.js';
import { idea, isFriend, gain } from './village.js';

export const seasonOf = (n) => Math.floor(n / PER_SEASON) % SEASONS.length;
export const yearOf = (n) => Math.floor(n / (PER_SEASON * SEASONS.length)) + 1;
/** The grumpiness of a plain gnome in raid n (0-based). */
export const baseHp = (n) => 30 * Math.pow(1.17, n) * (1 + 0.035 * n);
export const payOf = (n) => 3 * Math.pow(1.105, n);

// ------------------------------------------------------------------ what comes down the road
const POOLS = [
    ['gnome', 'pixie', 'slime', 'hedge'],
    ['farmhand', 'squire', 'bard', 'taxman'],
    ['scarecrow', 'cat', 'ghost', 'troll'],
    ['imp', 'dwarf', 'wizard', 'yeti'],
];
/** The raid as a list of waves, each a list of { kind, n, gap }. The same n always gives the same raid. */
export function raidDef(n) {
    const s = seasonOf(n), i = n % PER_SEASON, y = yearOf(n) - 1;
    const pool = POOLS[s], old = POOLS[(s + 3) % 4];
    const boss = i === PER_SEASON - 1;
    const waves = [];
    const count = Math.min(6, 2 + Math.floor((i + 1) / 2) + (s > 0 ? 1 : 0));
    for (let w = 0; w < count; w++) {
        const r = (k) => hash3(n, w, k);
        const groups = [];
        // a new kind joins the pool on raids 1, 2 (or 3), 4 and 6 of the season
        const known = pool.slice(0, i < 1 ? 1 : i < 2 ? 2 : i < 4 ? 3 : 4);
        const main = i > 0 && w === 0 ? known[known.length - 1] : known[Math.floor(r(1) * known.length)];
        const heavy = FOES[main].hp >= 3, few = FOES[main].few;
        const size = Math.round((4 + i * 0.7 + w * 0.9 + s * 0.8 + y * 2) * (heavy ? 0.35 : few ? 0.5 : 1));
        groups.push({ kind: main, n: Math.max(heavy ? 1 : 3, size), gap: heavy ? 2.2 : FOES[main].speed > 90 ? 0.75 : 1 });
        if (w > 0 || n > 0) {
            const side = r(2) < 0.35 && (s > 0 || y > 0) ? old[Math.floor(r(3) * 3)] : known[Math.floor(r(4) * known.length)];
            const h2 = FOES[side].hp >= 3 || FOES[side].few;
            groups.push({ kind: side, n: Math.max(1, Math.round((2 + i * 0.4 + w * 0.5) * (h2 ? 0.3 : 1))), gap: 1.1 });
        }
        waves.push(groups);
    }
    if (boss) waves.push([{ kind: BOSSES[s], n: 1, gap: 1 }, { kind: pool[0], n: 5 + s + y * 2, gap: 1.6 }]);
    return waves;
}
export function raidPreview(n) {
    const c = {};
    for (const w of raidDef(n)) for (const g of w) c[g.kind] = (c[g.kind] || 0) + g.n;
    return c;
}

export const maxHearts = (G) => 8 + 2 * G.b.hearth + idea(G, 'door') + (isFriend(G, 'knight') ? 4 : 0);

export function startRaid(G, n) {
    G.R = { n, season: seasonOf(n), rematch: n < G.cleared, hearts: maxHearts(G), max: maxHearts(G), t: 0, wave: -1, next: 1.5, queue: [], waves: raidDef(n), foes: [], shots: [], purse: 0, home: 0, rally: 0, id: 1 };
    G.events.push({ type: 'raidstart', n, boss: n % PER_SEASON === PER_SEASON - 1 });
}

export function spawn(G, kind, d = 0, over = {}) {
    const R = G.R, F = FOES[kind];
    const hp = baseHp(R.n) * F.hp;
    const f = { id: R.id++, kind, d, hp, max: hp, x: 0, y: 0, lane: (hash3(R.n, R.id, 7) - 0.5) * 44, slow: 0, slowT: 0, nap: 0, sting: 0, stingT: 0, fresh: 0, mark: 0, shield: 0, cd: 4, dash: 0, rose: false, ...over };
    place(R, f);
    R.foes.push(f);
    G.events.push({ type: 'spawn', kind, foe: f.id });
    if (F.boss) G.events.push({ type: 'boss', kind });
    return f;
}
function place(R, f) {
    const p = posAt(R.season, f.d);
    f.x = p.x; f.y = p.y + f.lane * 0.6;
}

// ------------------------------------------------------------------ defenders
export function upgradeCost(t) {
    if (t.lvl >= MAX_LVL) return null;
    if (t.lvl >= 4) return { shiny: Math.round(TOWERS[t.kind].cost * 11 * Math.pow(1.5, t.lvl - 3)), trinket: 8 + 6 * (t.lvl - 3), pie: 4 + 3 * (t.lvl - 3) };
    const u = UPGRADES[t.lvl - 1];
    const c = { shiny: Math.round(TOWERS[t.kind].cost * u.shiny), trinket: u.trinket };
    if (u.pie) c.pie = u.pie;
    return c;
}
/** Everything a defender does right now, with levels, masteries, ideas, friends and drummers counted. */
export function towerStats(G, t) {
    const T = TOWERS[t.kind], L = Math.min(t.lvl, 3) - 1, m = t.mastery;
    const s = { dmg: T.dmg * Math.pow(LVL_DMG, L), rate: T.rate * Math.pow(1.06, L), range: T.range * Math.pow(LVL_RANGE, L), splash: T.splash || 0, slow: T.slow || 0, slowT: T.slowT || 0,
        sting: (T.sting || 0) * Math.pow(LVL_DMG, L), stingT: T.stingT || 0, nap: T.nap ? T.nap * (1 + 0.2 * L) : 0, chain: T.chain || 0, push: T.push ? T.push * (1 + 0.15 * L) : 0,
        shots: 1, crit: 0, stun: 0, mark: 0, buffD: T.buffD ? T.buffD + 0.06 * L : 0, buffR: T.buffR ? T.buffR + 0.04 * L : 0, naps: 1, trueHit: false };
    if (t.lvl >= 4) { const k = MASTER_DMG * Math.pow(PRACTICE, t.lvl - 4); s.dmg *= k; s.sting *= k; }
    if (m === 'gold') s.crit = 0.25;
    else if (m === 'twin') s.shots = 2;
    else if (m === 'quick') { s.slow = 0.65; s.slowT = 2.8; }
    else if (m === 'volcano') { s.splash = 150; s.dmg *= 2; }
    else if (m === 'queen') s.sting *= 2;
    else if (m === 'swarm') s.shots = 3;
    else if (m === 'berry') s.splash *= 1.6;
    else if (m === 'crust') s.stun = 0.8;
    else if (m === 'deep') { s.naps = 2; s.nap *= 1.4; }
    else if (m === 'catchy') s.mark = 0.25;
    else if (m === 'storm') s.chain = 6;
    else if (m === 'thunder') { s.dmg *= 2.2; s.trueHit = true; }
    else if (m === 'bull') s.push *= 2;
    else if (m === 'rain') s.shots = 3;
    else if (m === 'war') s.buffD = 0.4;
    else if (m === 'jolly') s.buffR = 0.3;
    let dm = (1 + 0.06 * idea(G, 'turnips')) * (1 + 0.03 * G.gob.filter((g) => g.trait === 'brave').length);
    let rm = 1 + 0.04 * idea(G, 'hands');
    if (T.hit !== 'splat' && isFriend(G, 'witch')) dm *= 1.2;
    s.range *= 1 + 0.03 * idea(G, 'ears');
    if (t.kind !== 'drum') {
        let bd = 0, br = 0;
        const p = padOf(G, t);
        for (const o of G.towers) {
            if (o.kind !== 'drum' || o.nap > 0) continue;
            const os = towerStats(G, o), q = padOf(G, o);
            if (Math.hypot(p[0] - q[0], p[1] - q[1]) <= os.range) { bd = Math.max(bd, os.buffD); br = Math.max(br, os.buffR); }
        }
        dm *= 1 + bd; rm *= 1 + br;
    }
    s.dmg *= dm; s.sting *= dm; s.rate *= rm;
    if (G.R?.rally > 0) s.rate *= 1.6;
    return s;
}
export const padOf = (G, t) => MAPS[seasonOf(G.cleared)].pads[t.pad];
export const canHit = (T, f) => (T.air || !FOES[f.kind].fly);

// ------------------------------------------------------------------ hits
export function hurt(G, f, n, hit, opt = {}) {
    if (f.hp <= 0) return;
    const F = FOES[f.kind];
    if (hit === 'splat' && !opt.trueHit) n *= 1 - (F.armour || 0);
    if (hit === 'magic' && !opt.trueHit) n *= 1 - (F.ward || 0);
    if (f.mark > 0) n *= 1.25;
    if (f.shield > 0) { const a = Math.min(f.shield, n); f.shield -= a; n -= a; }
    f.hp -= n;
    if (!opt.quiet) G.events.push({ type: 'hit', foe: f.id, x: f.x, y: f.y, n: Math.round(n), hit, crit: !!opt.crit });
    if (f.hp <= 0) goHome(G, f);
}
function goHome(G, f) {
    const R = G.R, F = FOES[f.kind];
    if (F.rise && !f.rose) {
        f.rose = true; f.hp = f.max * 0.5; f.nap = Math.max(f.nap, 1.2);
        G.events.push({ type: 'rise', x: f.x, y: f.y, foe: f.id });
        return;
    }
    f.gone = true;
    R.home++;
    G.stats.home++;
    const pay = payOf(R.n) * F.pay * (1 + 0.1 * idea(G, 'pockets')) * (R.rematch ? 0.4 : 1);
    R.purse += pay;
    gain(G, 'shiny', pay);
    G.events.push({ type: 'happy', kind: f.kind, foe: f.id, x: f.x, y: f.y, pay: Math.max(1, Math.round(pay)) });
    if (F.split) for (let i = 0; i < F.split; i++) spawn(G, 'slimelet', Math.max(0, f.d - 14 + i * 28));
}
const resist = (f) => FOES[f.kind].tough || 1;
function slowDown(f, k, t) { k *= resist(f); if (k >= f.slow || f.slowT <= 0) { f.slow = k; } f.slowT = Math.max(f.slowT, t); }
/** A nap from a harp or a stun. Whoever has just woken up can't be sent off again for a while, so nobody sleeps for ever. */
function doze(f, t) {
    if (f.fresh > 0) return false;
    f.nap = Math.max(f.nap, t * resist(f));
    f.fresh = f.nap + 3;
    return true;
}
function napFor(G, f, t) { if (doze(f, t)) G.events.push({ type: 'nap', foe: f.id, x: f.x, y: f.y }); }

function pickTargets(G, t, s, count) {
    const T = TOWERS[t.kind], [x, y] = padOf(G, t);
    const near = G.R.foes.filter((f) => f.hp > 0 && f.d > 20 && canHit(T, f) && Math.hypot(f.x - x, f.y - y) <= s.range);
    const by = t.mode === 'last' ? (f) => f.d : t.mode === 'strong' ? (f) => -f.hp : (f) => -f.d;
    // bees spread their stings about; the harp looks for someone still awake
    const again = t.kind === 'bees' ? (f) => (f.stingT > 1 ? 1e6 : 0) : t.kind === 'harp' ? (f) => (f.fresh > 0 ? 1e6 : 0) : () => 0;
    return near.sort((a, b) => again(a) + by(a) - again(b) - by(b)).slice(0, count);
}

function act(G, t, s) {
    const T = TOWERS[t.kind], [x, y] = padOf(G, t), R = G.R;
    if (t.kind === 'harp') {
        const got = pickTargets(G, t, s, s.naps);
        if (!got.length) return false;
        for (const f of got) { hurt(G, f, s.dmg, 'magic'); if (f.hp > 0) napFor(G, f, s.nap); }
    } else if (t.kind === 'zap') {
        let f = pickTargets(G, t, s, 1)[0];
        if (!f) return false;
        const hitList = [], pts = [[x, y - 60]];
        let n = s.dmg;
        while (f && hitList.length < s.chain) {
            hitList.push(f.id); pts.push([f.x, f.y - 30]);
            const from = f;
            hurt(G, f, n, 'magic', { trueHit: s.trueHit });
            n *= 0.75;
            f = R.foes.filter((o) => o.hp > 0 && !hitList.includes(o.id) && Math.hypot(o.x - from.x, o.y - from.y) < 170).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
        }
        G.events.push({ type: 'zap', pts });
    } else {
        const got = pickTargets(G, t, s, s.shots);
        if (!got.length) return false;
        for (let i = 0; i < s.shots; i++) {
            const f = got[i % got.length];
            if (i >= got.length && t.mastery !== 'rain') break;
            const crit = s.crit > 0 && G.rng() < s.crit;
            R.shots.push({ kind: t.kind, x, y: y - 70, sx: x, sy: y - 70, foe: f.id, tx: f.x, ty: f.y, p: 0, T: Math.max(0.18, Math.hypot(f.x - x, f.y - y) / (t.kind === 'pie' ? 480 : t.kind === 'frog' ? 520 : 640)) + i * 0.1, crit,
                dmg: s.dmg * (crit ? 3 : 1), splash: s.splash, slow: s.slow, slowT: s.slowT, sting: s.sting, stingT: s.stingT, stun: s.stun, push: s.push });
        }
    }
    G.events.push({ type: 'throw', kind: t.kind, tower: t.id });
    return true;
}

function land(G, h) {
    const R = G.R, T = TOWERS[h.kind];
    const one = (f, k = 1) => {
        if (h.push && f.hp > 0) {               // each knock moves the same raider less than the last
            f.d = Math.max(0, f.d - h.push * (FOES[f.kind].boss ? 0.2 : resist(f)) / (1 + 0.5 * (f.knocks || 0)));
            f.knocks = (f.knocks || 0) + 1;
        }
        if (h.slow) slowDown(f, h.slow, h.slowT);
        if (h.stun) doze(f, h.stun);
        if (h.sting) { f.sting = Math.max(f.stingT > 0 ? f.sting : 0, h.sting); f.stingT = h.stingT; }
        hurt(G, f, h.dmg * k, T.hit, { crit: h.crit });
    };
    if (h.splash) {
        for (const f of [...R.foes]) {
            const d = Math.hypot(f.x - h.tx, f.y - h.ty);
            if (f.hp > 0 && canHit(T, f) && d <= h.splash) one(f, d < h.splash * 0.5 ? 1 : 0.6);
        }
    } else {
        const f = R.foes.find((o) => o.id === h.foe);
        if (f && f.hp > 0) one(f);
    }
    G.events.push({ type: 'land', kind: h.kind, x: h.tx, y: h.ty, splash: h.splash, crit: h.crit });
}

// ------------------------------------------------------------------ abilities
export const barrage = (G) => 26 * Math.pow(1.42, G.b.bakery - 1) * (1 + 0.2 * idea(G, 'crust'));
export function useAbility(G, id, x, y) {
    const A = ABILITIES[id], R = G.R;
    G.cd[id] = A.cd;
    if (id === 'pie') {
        const n = barrage(G);
        for (const f of [...R.foes]) if (f.hp > 0 && Math.hypot(f.x - x, f.y - y) <= A.radius) hurt(G, f, n, 'sting');
    } else if (id === 'lull') {
        for (const f of R.foes) if (f.hp > 0) f.nap = Math.max(f.nap, 4 * resist(f));
    } else R.rally = 8;
    G.events.push({ type: 'ability', id, x, y });
}

// ------------------------------------------------------------------ one step of a raid. Returns 'won', 'lost' or null.
export function stepRaid(G, dt) {
    const R = G.R;
    R.t += dt;
    R.rally = Math.max(0, R.rally - dt);

    // waves: the next one comes when the road is clear, or after a while anyway
    if (R.queue.length) {
        for (const q of R.queue) {
            q.t -= dt;
            if (q.t <= 0 && q.n > 0) { spawn(G, q.kind); q.n--; q.t += q.gap; }
        }
        R.queue = R.queue.filter((q) => q.n > 0);
    } else if (R.wave < R.waves.length - 1) {
        R.next -= dt * (R.foes.length ? 1 : 4);
        if (R.next <= 0) {
            R.wave++;
            R.queue = R.waves[R.wave].map((g, i) => ({ ...g, t: i * 2.5 }));
            R.next = 14;
            G.events.push({ type: 'wave', w: R.wave + 1, of: R.waves.length });
        }
    }

    const { len } = road(R.season);
    // auras: bards hurry their friends along; harpists slow and (with a catchy tune) soften everyone who hears
    const bards = R.foes.filter((f) => FOES[f.kind].haste && f.nap <= 0);
    const harps = G.towers.filter((t) => t.kind === 'harp' && t.nap <= 0).map((t) => ({ p: padOf(G, t), s: towerStats(G, t) }));
    for (const f of [...R.foes]) {
        const F = FOES[f.kind];
        if (f.hp <= 0) continue;
        f.slowT -= dt; f.nap -= dt; f.fresh -= dt; f.mark = Math.max(0, (f.mark || 0) - dt);
        if (f.slowT <= 0) f.slow = 0;
        let v = F.speed * (1 - f.slow), au = 0;
        for (const h of harps) if (Math.hypot(h.p[0] - f.x, h.p[1] - f.y) <= h.s.range) { au = Math.max(au, h.s.slow * resist(f)); if (h.s.mark) f.mark = 0.2; }
        v *= 1 - au;
        if (bards.some((b) => b !== f && Math.hypot(b.x - f.x, b.y - f.y) < 170)) v *= 1.3;
        if (f.dash > 0) { f.dash -= dt; v *= 3; }
        if (f.nap <= 0) f.d += v * dt;
        place(R, f);
        if (f.stingT > 0) { f.stingT -= dt; hurt(G, f, f.sting * dt, 'sting', { quiet: true }); if (f.hp <= 0) continue; }
        if (F.regen && f.nap <= 0 && f.stingT <= 0) f.hp = Math.min(f.max, f.hp + f.max * F.regen * dt);
        if (f.nap <= 0) tricks(G, f, F, dt);
        if (f.d >= len - 90) {
            f.gone = true;
            const n = F.leak || 1;
            R.hearts = Math.max(0, R.hearts - n);
            if (F.thief) { const took = Math.round(G.res.shiny * 0.05); G.res.shiny -= took; G.events.push({ type: 'stole', n: took }); }
            G.events.push({ type: 'leak', kind: f.kind, n, hearts: R.hearts, x: f.x, y: f.y });
        }
    }
    R.foes = R.foes.filter((f) => !f.gone);

    for (const t of G.towers) {
        if (t.nap > 0) { t.nap -= dt; continue; }
        if (t.kind === 'drum') continue;
        t.cd -= dt;
        if (t.cd <= 0 && R.foes.length) {
            const s = towerStats(G, t);
            t.cd = act(G, t, s) ? 1 / s.rate : 0.1;
        }
    }
    for (const h of R.shots) {
        const f = R.foes.find((o) => o.id === h.foe);
        if (f && !h.splash) { h.tx = f.x; h.ty = f.y; }
        h.p += dt / h.T;
        h.x = h.sx + (h.tx - h.sx) * Math.min(1, h.p); h.y = h.sy + (h.ty - h.sy) * Math.min(1, h.p);
        if (h.p >= 1) land(G, h);
    }
    R.shots = R.shots.filter((h) => h.p < 1);

    if (R.hearts <= 0) return 'lost';
    if (R.wave === R.waves.length - 1 && !R.queue.length && !R.foes.length) return 'won';
    return null;
}

function tricks(G, f, F, dt) {
    const R = G.R;
    if (!(F.heal || F.bubble || F.charge || F.summon || F.yawn)) return;
    f.cd -= dt;
    if (f.cd > 0) return;
    if (F.heal) {
        f.cd = 4;
        for (const o of R.foes) if (o !== f && o.hp > 0 && Math.hypot(o.x - f.x, o.y - f.y) < 320) o.hp = Math.min(o.max, o.hp + o.max * 0.35);
        f.hp = Math.min(f.max, f.hp + f.max * F.heal * 0.3);
        G.events.push({ type: 'trick', trick: 'heal', x: f.x, y: f.y });
    } else if (F.bubble) {
        f.cd = 7;
        for (const o of R.foes) if (o.hp > 0 && !FOES[o.kind].bubble && Math.hypot(o.x - f.x, o.y - f.y) < 200) o.shield = Math.max(o.shield, baseHp(R.n) * 0.4);
        G.events.push({ type: 'trick', trick: 'bubble', x: f.x, y: f.y });
    } else if (F.charge) {
        f.cd = 9; f.dash = 1.3; f.slow = 0;
        G.events.push({ type: 'trick', trick: 'charge', x: f.x, y: f.y });
    } else if (F.summon) {
        f.cd = 8;
        for (let i = 0; i < 2; i++) spawn(G, F.summon, Math.max(0, f.d - 20 - i * 40));
        G.events.push({ type: 'trick', trick: 'summon', x: f.x, y: f.y });
    } else {
        f.cd = 11;
        const near = G.towers.filter((t) => { const p = padOf(G, t); return Math.hypot(p[0] - f.x, p[1] - f.y) < 330; });
        for (const t of near) t.nap = 3;
        G.events.push({ type: 'trick', trick: 'yawn', x: f.x, y: f.y, n: near.length });
    }
}
