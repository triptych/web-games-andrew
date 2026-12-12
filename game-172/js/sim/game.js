// The simulation. Pure: no DOM, no rendering library, no Math.random, no clock.
// The view reads G and drains G.events; the tests and the bot drive step() and act() directly.
//
// step(G, inp, dt): inp = { a, aim } — a: a throw was asked for; aim: { x, z } in the tray, or null.
// act(G, cmd): every purchase and choice the player can make, one command at a time (returns true if it happened).

import { TRAY, PHYS, THROW, ROLL, DRAGON, OFFLINE, BASE_CAPACITY } from '../config.js';
import { makeRng } from '../rng.js';
import { SHAPES, DIE_ORDER } from './dice.js';
import { stepPhysics, wake, readDie, qrot } from './physics.js';
import { evaluate } from './score.js';
import {
    DICE, DICE_UNLOCK, MAX_LVL, dieCost, valCost, spdCost, luckCost, valMult, luckChance, speedFactor,
    SKIN, TRAY as TRAYS_BY_ID, TRAYS, enchantCost, MAX_ENCHANT, enchantK, GLOBAL, autoDelay, timeScaleOf,
    streakStep, streakCap, scalesFor, PRESTIGE, TROPHIES,
} from './data.js';

const HW = TRAY.w / 2, HD = TRAY.d / 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ------------------------------------------------------------------ new game
function freshRun(G) {
    G.gold = 0;
    G.lifetime = 0;
    G.owned = { d4: 0, d6: 1, d8: 0, d12: 0, d20: 0 };
    G.up = {};
    for (const t of DIE_ORDER) G.up[t] = { val: 0, spd: 0, luck: 0, skin: 'chrome' };
    G.glob = { auto: 0, cap: 0, quick: 0, combo: 0, streak: 0 };
    if (!(G.scales >= 15)) { G.trays = ['velvet']; G.ench = { velvet: 0 }; }
    if (!(G.scales >= 100)) G.skins = ['chrome'];
    G.tray = G.trays[G.trays.length - 1];
    if (G.scales >= 1) G.glob.auto = 1;
    if (G.scales >= 5) G.gold = 5000;
    G.streak = 0;
    G.dice = [];
    G.phase = 'idle';
    G.rollT = 0;
    G.autoT = 0;
    G.cool = 0;
    G.last = null;
    addBody(G, 'd6');
}

export function newGame(seed = 1) {
    const G = {
        v: 1,
        seed,
        rng: makeRng(seed * 2654435761),
        t: 0,
        scales: 0,
        prestiges: 0,
        total: 0,                // all-time gold
        rolls: 0,
        nextId: 1,
        trays: ['velvet'], ench: { velvet: 0 }, skins: ['chrome'],
        trophies: {},
        stats: { lucky: 0, fires: 0, wells: 0, bumps: 0, warps: 0, best: 0, bestName: '', streakBest: 0 },
        rate: 0,                 // gold per second, a moving average (offline earnings use it)
        lastScoreT: 0,
        dragon: { state: 'sleep', next: DRAGON.first, t: 0, fire: 0 },
        events: [],
    };
    freshRun(G);
    return G;
}

// ------------------------------------------------------------------ derived numbers (the UI reads these too)
export const capacity = (G) => BASE_CAPACITY + G.glob.cap + (G.scales >= 40 ? 2 : 0);
export const diceCount = (G) => G.dice.length;
export const trayOf = (G) => TRAYS_BY_ID[G.tray];
export const trayIndex = (G) => Math.max(...G.trays.map((id) => TRAYS.findIndex((t) => t.id === id)));
export const timeScale = (G) => timeScaleOf(G.glob.quick);
export const trophyCount = (G) => Object.keys(G.trophies).length;
/** The tray's features with the enchant level applied. */
export function featsOf(G) {
    const T = trayOf(G), k = enchantK(G.ench[G.tray] || 0);
    return T.feats.map((f) => ({ ...f, pips: f.pips ? f.pips * k : 0, mult: f.mult ? 1 + (f.mult - 1) * k : 1 }));
}
export function globalMult(G) {
    const T = trayOf(G);
    return T.mult * (1 + 0.25 * (G.ench[G.tray] || 0))
        * (1 + PRESTIGE.each * G.scales)
        * (1 + 0.02 * trophyCount(G))
        * (1 + 0.03 * (G.skins.length - 1))
        * (G.dragon.fire > 0 ? DRAGON.fireMult : 1);
}
export const unlockedDice = (G) => DIE_ORDER.filter((t) => DICE_UNLOCK[t] <= trayIndex(G));

// ------------------------------------------------------------------ bodies
function randomQuat(rng) {
    // Shoemake: a uniformly random rotation
    const u1 = rng(), u2 = rng() * Math.PI * 2, u3 = rng() * Math.PI * 2;
    const a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
    return [a * Math.sin(u2), a * Math.cos(u2), b * Math.sin(u3), b * Math.cos(u3)];
}

function blankRollState(b) {
    b.captured = false; b.falling = -1; b.bumps = 0; b.warps = 0; b.lucky = false; b.luckTried = false;
    b.cocked = 0; b.done = false; b.face = 0; b.inRoll = false;
}

/** A drop point above the tray clear of every other die (it would otherwise start inside one). */
function freeSpot(G, type) {
    let best = null, bd = -1;
    for (let k = 0; k < 24; k++) {
        const p = [G.rng.range(-HW + 1.2, HW - 1.2), 3 + G.rng.range(0, 2), G.rng.range(-HD + 1.2, HD - 1.2)];
        let md = Infinity;
        for (const o of G.dice) md = Math.min(md, Math.hypot(o.pos[0] - p[0], o.pos[1] - p[1], o.pos[2] - p[2]) - SHAPES[o.type].R);
        if (md > bd) { bd = md; best = p; }
        if (md > SHAPES[type].R + 0.3) break;
    }
    return best;
}

function addBody(G, type) {
    const n = G.dice.length;
    const b = {
        id: G.nextId++, type,
        pos: freeSpot(G, type),
        q: randomQuat(G.rng), v: [0, -2, 0], w: [G.rng.range(-6, 6), G.rng.range(-6, 6), G.rng.range(-6, 6)],
        asleep: false, still: 0, onFloor: false, clackT: 0, warpCd: 0, bumpCd: trayOf(G).feats.map(() => 0),
    };
    blankRollState(b);
    G.dice.push(b);
    G.events.push({ type: 'drop', id: b.id, die: type });
    return b;
}

// A die's settle speed: its Speed level, and a damping that grows once a roll runs long, so a cluster of dice
// nudging each other always comes to rest (the roll never has to be cut off by the timeout).
const spdOf = (G) => {
    const assist = G.phase === 'rolling' ? 1 + Math.max(0, G.rollT - 2.5) * 1.2 : 1;
    return (b) => speedFactor(G.up[b.type].spd) * assist;
};

// ------------------------------------------------------------------ throwing and reading
export function canThrow(G) { return G.phase === 'idle' && G.cool <= 0 && G.dice.length > 0; }

function throwDice(G, aim) {
    const n = G.dice.length;
    const ax = aim ? clamp(aim.x, -HW + 1.2, HW - 1.2) : G.rng.range(-HW * 0.55, HW * 0.55);
    const az = aim ? clamp(aim.z, -HD + 1.2, HD - 1.2) : G.rng.range(-HD * 0.35, HD * 0.45);
    const perRow = n > 8 ? 5 : 4;
    G.dice.forEach((b, i) => {
        blankRollState(b);
        b.inRoll = true;
        wake(b);
        const row = Math.floor(i / perRow), col = i % perRow, inRow = Math.min(perRow, n - row * perRow);
        const sx = clamp((col - (inRow - 1) / 2) * 2.05 + G.rng.range(-0.2, 0.2), -HW + 1, HW - 1);
        const sz = -HD + 1.1 + row * 2.05;
        b.pos = [sx, THROW.height + (i % 2) * 0.5, sz];
        let dx = ax - sx, dz = az - sz;
        const d = Math.hypot(dx, dz) || 1;
        dx /= d; dz /= d;
        const sp = THROW.speed * G.rng.range(0.85, 1.15) * Math.min(1.25, Math.sqrt(d / 5));
        b.v = [dx * sp, THROW.up * G.rng.range(0.6, 1.2), dz * sp];
        b.q = randomQuat(G.rng);
        b.w = [G.rng.range(-1, 1) * THROW.spin, G.rng.range(-1, 1) * THROW.spin, G.rng.range(-1, 1) * THROW.spin];
        b.bumpCd = trayOf(G).feats.map(() => 0);
    });
    G.phase = 'rolling';
    G.rollT = 0;
    G.autoT = 0;
    G.events.push({ type: 'throw', n, aim: { x: ax, z: az } });
}

/** Tip a resting die towards a better face: its luck at work, played out by the physics. */
function nudge(G, b, cur) {
    const S = SHAPES[b.type];
    let target = null, tv = cur;
    const dirs = S.mode === 'vertex'
        ? S.verts.map((v, i) => ({ n: v.map((c) => c / S.R), value: S.vertValues[i] }))
        : S.faces.map((f) => ({ n: f.n, value: f.value }));
    for (const d of dirs) {
        const nw = qrot(b.q, d.n);
        if (d.value > tv && nw[1] > -0.6 && nw[1] < 0.9) { tv = d.value; target = nw; }
    }
    if (!target) return false;
    let ax = -target[2], az = target[0];              // target × up: spinning about it turns target towards up
    const l = Math.hypot(ax, az) || 1;
    ax /= l; az /= l;
    const ang = Math.acos(clamp(target[1], -1, 1));
    wake(b);
    b.w = [ax * (ang * 5 + 4), 0, az * (ang * 5 + 4)];
    b.v = [0, 4.2, 0];
    b.lucky = true;
    G.stats.lucky++;
    G.events.push({ type: 'lucky', id: b.id, from: cur, to: tv });
    return true;
}

function updateRoll(G, dt) {
    G.rollT += dt;
    let pending = 0;
    const timeout = G.rollT > PHYS.rollTimeout;
    for (const b of G.dice) {
        if (!b.inRoll || b.done) continue;
        if (b.captured) { b.done = true; b.face = DICE[b.type].sides; continue; }
        if (!b.asleep && !timeout) { pending++; continue; }
        const r = readDie(b);
        if (timeout) { b.done = true; b.face = r.value; continue; }
        if (r.dot < PHYS.settleDot && b.cocked < 2) {
            // cocked against a wall or another die: give it a hop
            b.cocked++;
            wake(b);
            b.v = [G.rng.range(-1, 1), 3.2, G.rng.range(-1, 1)];
            b.w = [G.rng.range(-6, 6), G.rng.range(-6, 6), G.rng.range(-6, 6)];
            G.events.push({ type: 'cocked', id: b.id });
            pending++;
            continue;
        }
        if (!b.luckTried) {
            b.luckTried = true;
            const sides = DICE[b.type].sides;
            if (r.value <= sides / 2 && G.rng() < luckChance(G.up[b.type].luck) && nudge(G, b, r.value)) { pending++; continue; }
        }
        b.done = true;
        b.face = r.value;
    }
    if (pending === 0) scoreRoll(G);
}

function inZone(feats, b) {
    let m = 1;
    for (const f of feats) if (f.kind === 'zone' && (b.pos[0] - f.x) ** 2 + (b.pos[2] - f.z) ** 2 < f.r * f.r) m = Math.max(m, f.mult);
    return m;
}

function scoreRoll(G) {
    const feats = featsOf(G);
    const bump = feats.find((f) => f.kind === 'bumper');
    const pipsPer = bump ? bump.pips : 0;
    const port = feats.find((f) => f.kind === 'portal');
    const rolled = G.dice.filter((b) => b.inRoll);
    const dice = rolled.map((b) => {
        const T = DICE[b.type];
        const wellMult = b.captured ? feats[b.falling].mult : 1;
        const zone = b.captured ? 1 : inZone(feats, b);
        const warp = b.warps && port ? Math.pow(port.mult, b.warps) : 1;
        const pips = b.bumps * pipsPer;
        const value = (b.face + pips) * T.mul * valMult(G.up[b.type].val) * zone * warp * wellMult;
        return { id: b.id, type: b.type, face: b.face, pips, zone, warp, well: wellMult, value, lucky: b.lucky, inWell: b.captured };
    });
    // a die down a well pays its best face, but it has left the hand: combos read the dice still on the felt
    const combo = evaluate(dice.filter((d) => !d.inWell).map((d) => d.face), G.glob.combo);
    const par = rolled.reduce((s, b) => s + (DICE[b.type].sides + 1) / 2, 0);
    const sum = dice.reduce((s, d) => s + d.face, 0);
    const hot = sum > par;
    G.streak = hot ? G.streak + 1 : 0;
    G.stats.streakBest = Math.max(G.stats.streakBest, G.streak);
    const streakMult = 1 + streakStep(G.glob.streak) * Math.min(G.streak, streakCap(G.glob.streak));
    const base = dice.reduce((s, d) => s + d.value, 0);
    const gm = globalMult(G);
    const gain = base * combo.mult * combo.allMult * streakMult * gm;
    G.gold += gain; G.lifetime += gain; G.total += gain;
    G.rolls++;
    const R = {
        n: G.rolls, gain, base, combo, allSame: combo.allSame, streak: G.streak, hot, streakMult, gm, dice,
        bumps: rolled.reduce((s, b) => s + b.bumps, 0), wells: dice.filter((d) => d.well > 1).length,
        warps: rolled.reduce((s, b) => s + b.warps, 0), zones: dice.filter((d) => d.zone > 1).length,
    };
    G.stats.bumps += R.bumps; G.stats.wells += R.wells; G.stats.warps += R.warps;
    if (gain > G.stats.best) { G.stats.best = gain; G.stats.bestName = combo.name; }
    for (const b of rolled) b.inRoll = false;
    G.last = { n: R.n, gain, name: combo.name, allSame: combo.allSame, mult: combo.mult * combo.allMult, streak: G.streak };
    G.phase = 'idle';
    G.cool = ROLL.manualCooldown;
    G.autoT = 0;
    // the income rate, averaged over about a minute and a half of play (dragonfire left out): offline earnings use it
    const el = Math.max(0.5, G.t - G.lastScoreT);
    const inst = gain / el / (G.dragon.fire > 0 ? DRAGON.fireMult : 1);
    G.rate = G.rate ? G.rate + (inst - G.rate) * Math.min(1, el / 90) : inst;
    G.lastScoreT = G.t;
    G.events.push({ type: 'roll', ...R });
    checkTrophies(G, R);
}

function checkTrophies(G, R) {
    for (const T of TROPHIES) {
        if (G.trophies[T.id]) continue;
        if (T.test(G, R)) { G.trophies[T.id] = G.rolls || 1; G.events.push({ type: 'trophy', id: T.id, name: T.name }); }
    }
}

// ------------------------------------------------------------------ the step
export function step(G, inp, dt) {
    G.t += dt;
    const ts = timeScale(G);
    stepPhysics(G, dt * ts, featsOf(G), trayOf(G).gravity, spdOf(G), G.events);
    if (G.cool > 0) G.cool -= dt;
    if (G.phase === 'rolling') updateRoll(G, dt * ts);
    else {
        if (inp && inp.a && canThrow(G)) throwDice(G, inp.aim || null);
        else if (G.glob.auto > 0 && canThrow(G)) {
            G.autoT += dt;
            if (G.autoT >= autoDelay(G.glob.auto)) throwDice(G, null);
        }
    }
    stepDragon(G, dt);
    // bound the queue: a headless run that never drains must not grow without end
    if (G.events.length > 4000) G.events.splice(0, G.events.length - 2000);
}

function stepDragon(G, dt) {
    const D = G.dragon;
    if (D.fire > 0) { D.fire -= dt; if (D.fire <= 0) { D.fire = 0; G.events.push({ type: 'fireOut' }); } }
    if (D.state === 'sleep') {
        D.next -= dt;
        if (D.next <= 0 && D.fire <= 0) { D.state = 'awake'; D.t = DRAGON.awake; G.events.push({ type: 'dragonWake' }); }
    } else {
        D.t -= dt;
        if (D.t <= 0) { D.state = 'sleep'; D.next = G.rng.range(...DRAGON.every); G.events.push({ type: 'dragonSleep' }); }
    }
}

// ------------------------------------------------------------------ commands
function pay(G, cost) {
    if (!(cost <= G.gold) || !Number.isFinite(cost)) return false;
    G.gold -= cost;
    return true;
}

/** What a command would cost right now (Infinity if it cannot be bought), for the UI and the bot. */
export function costOf(G, cmd) {
    const u = cmd.die && G.up[cmd.die];
    switch (cmd.t) {
        case 'buyDie': return unlockedDice(G).includes(cmd.die) && (G.dice.length < capacity(G) || tradeIn(G, cmd.die)) ? dieCost(cmd.die, G.owned[cmd.die]) : Infinity;
        case 'val': return u && u.val < MAX_LVL.val ? valCost(cmd.die, u.val) : Infinity;
        case 'spd': return u && u.spd < MAX_LVL.spd ? spdCost(cmd.die, u.spd) : Infinity;
        case 'luck': return u && u.luck < MAX_LVL.luck ? luckCost(cmd.die, u.luck) : Infinity;
        case 'glob': { const g = GLOBAL[cmd.id]; return g && G.glob[cmd.id] < g.max ? g.cost(G.glob[cmd.id]) : Infinity; }
        case 'buySkin': return SKIN[cmd.skin] && !G.skins.includes(cmd.skin) ? SKIN[cmd.skin].cost : Infinity;
        case 'buyTray': {
            const i = TRAYS.findIndex((t) => t.id === cmd.id);
            return i > 0 && !G.trays.includes(cmd.id) && i <= trayIndex(G) + 1 ? TRAYS[i].cost : Infinity;
        }
        case 'enchant': return G.trays.includes(cmd.id) && G.ench[cmd.id] < MAX_ENCHANT ? enchantCost(TRAYS_BY_ID[cmd.id], G.ench[cmd.id]) : Infinity;
        default: return Infinity;
    }
}

/** The die a full tray would trade in for a new die of type `die`: the lowest tier below it, or null. */
export function tradeIn(G, die) {
    const tier = DIE_ORDER.indexOf(die);
    for (let i = 0; i < tier; i++) if (G.owned[DIE_ORDER[i]] > 0 && !(DIE_ORDER[i] === 'd6' && die === 'd4')) return DIE_ORDER[i];
    return null;
}

export function act(G, cmd) {
    if (!cmd || typeof cmd !== 'object') return false;
    switch (cmd.t) {
        case 'buyDie': {
            if (G.phase === 'rolling' && G.dice.length >= capacity(G)) return false;
            if (!pay(G, costOf(G, cmd))) return false;
            if (G.dice.length >= capacity(G)) {
                // a full tray trades in its humblest die for the new one
                const old = tradeIn(G, cmd.die);
                const i = G.dice.map((b) => b.type).lastIndexOf(old);
                G.dice.splice(i, 1);
                G.owned[old]--;
                G.events.push({ type: 'retire', die: old, traded: true });
            }
            G.owned[cmd.die]++;
            addBody(G, cmd.die);
            G.events.push({ type: 'buy', what: 'die', die: cmd.die });
            checkTrophies(G, null);
            return true;
        }
        case 'retire': {
            if (G.owned[cmd.die] <= 0 || G.dice.length <= 1 || G.phase === 'rolling') return false;
            const i = G.dice.map((b) => b.type).lastIndexOf(cmd.die);
            G.dice.splice(i, 1);
            G.owned[cmd.die]--;
            G.events.push({ type: 'retire', die: cmd.die });
            return true;
        }
        case 'val': case 'spd': case 'luck': {
            if (!pay(G, costOf(G, cmd))) return false;
            G.up[cmd.die][cmd.t]++;
            G.events.push({ type: 'buy', what: cmd.t, die: cmd.die });
            return true;
        }
        case 'glob': {
            if (!pay(G, costOf(G, cmd))) return false;
            G.glob[cmd.id]++;
            G.events.push({ type: 'buy', what: 'glob', id: cmd.id });
            return true;
        }
        case 'buySkin': {
            if (!pay(G, costOf(G, cmd))) return false;
            G.skins.push(cmd.skin);
            G.events.push({ type: 'buy', what: 'skin', skin: cmd.skin });
            checkTrophies(G, null);
            return true;
        }
        case 'skin': {
            if (!G.skins.includes(cmd.skin) || !G.up[cmd.die]) return false;
            G.up[cmd.die].skin = cmd.skin;
            G.events.push({ type: 'skin', die: cmd.die, skin: cmd.skin });
            return true;
        }
        case 'buyTray': {
            if (G.phase === 'rolling' || !pay(G, costOf(G, cmd))) return false;
            G.trays.push(cmd.id);
            G.ench[cmd.id] = 0;
            G.events.push({ type: 'buy', what: 'tray', id: cmd.id });
            switchTray(G, cmd.id);
            checkTrophies(G, null);
            return true;
        }
        case 'tray': {
            if (G.phase === 'rolling' || !G.trays.includes(cmd.id) || G.tray === cmd.id) return false;
            switchTray(G, cmd.id);
            return true;
        }
        case 'enchant': {
            if (!pay(G, costOf(G, cmd))) return false;
            G.ench[cmd.id]++;
            G.events.push({ type: 'buy', what: 'enchant', id: cmd.id });
            return true;
        }
        case 'dragon': {
            if (G.dragon.state !== 'awake') return false;
            G.dragon.state = 'sleep';
            G.dragon.fire = DRAGON.fire;
            G.dragon.next = G.rng.range(...DRAGON.every);
            G.stats.fires++;
            G.events.push({ type: 'dragonFire' });
            checkTrophies(G, null);
            return true;
        }
        case 'prestige': {
            const s = scalesFor(G.lifetime);
            if (s <= 0 || G.phase === 'rolling') return false;
            G.scales += s;
            G.prestiges++;
            freshRun(G);
            G.events.push({ type: 'prestige', scales: s, total: G.scales });
            checkTrophies(G, null);
            return true;
        }
        default: return false;
    }
}

function switchTray(G, id) {
    G.tray = id;
    // every die is lifted and dropped into the new tray
    G.dice.forEach((b, i) => {
        blankRollState(b);
        wake(b);
        b.pos = [(i % 5 - 2) * 2.1, 3.5 + Math.floor(i / 5) * 2.1, G.rng.range(-0.5, 0.5)];
        b.v = [0, -1, 0];
        b.w = [G.rng.range(-5, 5), G.rng.range(-5, 5), G.rng.range(-5, 5)];
        b.bumpCd = trayOf(G).feats.map(() => 0);
    });
    G.phase = 'idle';
    G.events.push({ type: 'tray', id });
}

/** Gold earned while the game was closed: the auto-thrower keeps going at half the recent rate, up to 8 hours. */
export function offline(G, seconds) {
    if (!(seconds >= OFFLINE.min) || G.glob.auto < 1 || !(G.rate > 0)) return 0;
    const secs = Math.min(seconds, OFFLINE.cap);
    const gain = G.rate * secs * OFFLINE.rate;
    G.gold += gain; G.lifetime += gain; G.total += gain;
    G.events.push({ type: 'offline', secs, gain });
    return gain;
}

// ------------------------------------------------------------------ saving
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    if (!Array.isArray(G.dice) || !G.up || !G.owned) throw new Error('save is missing its dice');
    return G;
}
