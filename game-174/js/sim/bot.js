// The courier bot. It plays through the same commands and the same { x, y, a } input as a person,
// so the tests, the balance table and the title screen's attract mode all run the real rules.
//
//   botPlan(G, bot)   → the next command between legs (or null when it's time to go)
//   botInput(G, bot)  → { x, y, gun } on the road
//
// skill 1 notices everything and steers clean; lower skill notices hazards less often and later,
// steers with a wobble, and plans fuel with less margin. Pure, like the rest of js/sim.

import { ROAD, CAR, ENEMY, UPGRADES, PICKUP, GATE, RAIL } from '../config.js';
import { roadsFrom, pathTo, goal, isHaven, buyable, node, maxFuel, maxAmmo, maxHull, capacity, upgradeCost } from './game.js';
import { curvAt, bridgeAt } from './track.js';
import { CARGO } from './data/story.js';
import { trackOf } from './drive.js';
import { distances } from './world.js';
import { vmax } from './car.js';
import { hash3 } from '../rng.js';

const UPGRADE_ORDER = ['tank', 'armor', 'gun', 'mag', 'engine', 'plow', 'lamps', 'rack', 'tank', 'armor', 'gun', 'engine', 'mag', 'lamps', 'plow', 'rack'];

export function makeBot({ skill = 1 } = {}) {
    return { skill, tick: 0, lane: 1.6, plan: null, noticed: {} };
}

/** Litres a leg of `len` metres will take, with a margin. */
const need = (len, margin) => len / 40 * 0.62 * margin + 8;

function nearestHaven(G, from) {
    const { D } = distances(G.world, from, (e) => !e.locked || G.choirOpen);
    let best = -1, bd = Infinity;
    G.world.nodes.forEach((n, i) => { if (n.kind === 'haven' && D[i] < bd) { bd = D[i]; best = i; } });
    return { id: best, len: bd };
}

export function botPlan(G, bot) {
    if (G.mode !== 'node' || G.over) return null;
    const margin = 1.1 + (1 - bot.skill) * 0.3;
    if (G.talk >= 0 && isHaven(G)) return { t: 'talk', warm: bot.skill > 0.3 || hash3(G.seed, G.talk) < 0.5 };
    if (isHaven(G)) {
        // what to spend on first: enough fuel to get somewhere, then hull and ammo, then a full tank
        const fuelFloor = Math.min(maxFuel(G), 70) - G.fuel;
        if (fuelFloor >= 1 && buyable(G, 'fuel').n > 0) return { t: 'buy', what: 'fuel', n: Math.ceil(fuelFloor) };
        const hullGap = Math.floor(maxHull(G) * 0.85 - G.hull), ammoGap = Math.floor(maxAmmo(G) * 0.8 - G.ammo);
        if (hullGap > 0 && buyable(G, 'repair').n > 0) return { t: 'buy', what: 'repair', n: hullGap };
        if (ammoGap > 0 && buyable(G, 'ammo').n > 0) return { t: 'buy', what: 'ammo', n: ammoGap };
        if (buyable(G, 'fuel').n > 0) return { t: 'buy', what: 'fuel' };
        if (G.hull < maxHull(G) && buyable(G, 'repair').n > 0) return { t: 'buy', what: 'repair' };
        if (G.ammo < maxAmmo(G) && buyable(G, 'ammo').n > 0) return { t: 'buy', what: 'ammo' };
        const reserve = 40 + G.chapter * 10;
        for (const k of UPGRADE_ORDER) {
            const c = upgradeCost(G, k);
            if (c != null && G.scrap - c >= reserve && G.fuel >= maxFuel(G) - 1) return { t: 'upgrade', key: k };
        }
        // side jobs that are on the way, or one leg off it
        const g = goal(G);
        const route = g >= 0 ? pathTo(G, g) : null;
        const onWay = new Set(route ? route.path : []);
        const free = capacity(G) - G.cargo.filter((c) => !c.main).length;
        if (free > 0) {
            const i = G.offers.findIndex((o) => onWay.has(o.to));
            if (i >= 0) return { t: 'accept', i };
        }
    }
    // a side job that has drifted far off the story's road is left with whoever is here
    const far = G.cargo.findIndex((c) => !c.main && (pathTo(G, c.to)?.len ?? Infinity) > 4200);
    if (far >= 0) return { t: 'drop', i: far };
    // where to: the main job, unless a side delivery is right next door
    let target = goal(G);
    const near = G.cargo.filter((c) => !c.main).map((c) => ({ c, p: pathTo(G, c.to) })).filter((x) => x.p).sort((a, b) => a.p.len - b.p.len)[0];
    if (near && (target < 0 || near.p.len < 1800 || G.chapter === 5)) target = near.c.to;
    if (target < 0 || target === G.at) target = goal(G);
    if (target < 0 || target === G.at) return null;
    const p = pathTo(G, target);
    if (!p) return null;
    const next = p.path[1];
    const leg = roadsFrom(G).find((r) => r.to === next);
    if (!isHaven(G) && G.hull < maxHull(G) * 0.45 && buyable(G, 'repair').n > 0) return { t: 'buy', what: 'repair' };
    // battered and nowhere to mend it: a haven first, unless the next stop is one
    if (!isHaven(G) && G.hull < maxHull(G) * 0.4 && node(G, next).kind !== 'haven') {
        const h = nearestHaven(G, G.at);
        const hp = h.id >= 0 ? pathTo(G, h.id) : null;
        if (hp && hp.path.length > 1) return { t: 'travel', to: hp.path[1] };
    }
    // fuel: enough for the leg and then to a haven from there, else top up or detour
    const after = nearestHaven(G, next);
    const want = need(leg.len, margin) + (node(G, next).kind === 'haven' ? 0 : need(after.len, margin));
    if (G.fuel < want) {
        if (!isHaven(G) && buyable(G, 'fuel').n > 0) return { t: 'buy', what: 'fuel' };
        if (!isHaven(G)) {
            const h = nearestHaven(G, G.at);
            const hp = h.id >= 0 ? pathTo(G, h.id) : null;
            if (hp && hp.path.length > 1) return { t: 'travel', to: hp.path[1] };
        }
    }
    // the Choir: go in with a full drum
    return { t: 'travel', to: next };
}

/** Steering and throttle on the road. */
export function botInput(G, bot) {
    const D = G.drive;
    if (!D) return { x: 0, y: 0, a: false };
    const car = D.car, T = trackOf(G);
    bot.tick++;
    const sk = bot.skill;
    // what's ahead: things to dodge and things to grab
    const look = 30 + car.v * 1.6;
    const lanes = [-4.4, -3.2, -1.6, 0, 1.6, 3.2, 4.4];
    let best = bot.lane, bestScore = -Infinity;
    // a bridge ahead: only the lanes between its railings
    const narrow = T.bridges.some((b) => b.s1 > car.s - 4 && b.s0 < car.s + look);
    const fragile = G.cargo.some((c) => CARGO[c.kind]?.fragile);
    for (const lane of lanes) {
        let score = -Math.abs(lane - bot.lane) * 0.4 - Math.abs(lane - 1.6) * 0.15;
        if (narrow && Math.abs(lane) > ROAD.half + RAIL - CAR.width / 2 - 0.3) score -= 60;
        for (const h of D.holes || []) {
            const ds = h.s - car.s;
            if (ds < 0) continue;
            if (ds > look) break;
            if (!notice(bot, 'h' + Math.round(h.s * 10), sk)) continue;
            if (Math.abs(h.d - (lane - 0.85)) < h.r + 0.2 || Math.abs(h.d - (lane + 0.85)) < h.r + 0.2) score -= (fragile ? 5 : 3) * (1 - ds / look / 2);
        }
        for (const o of D.obs) {
            const ds = o.s - car.s;
            if (ds < -2 || ds > look) continue;
            if (!notice(bot, 'o' + o.s, sk)) continue;
            if (Math.abs(o.d - lane) < o.r + CAR.width / 2 + 0.5) score -= 30 * (1 - ds / look / 2);
        }
        for (const e of D.ents) {
            if (e.hp <= 0) continue;
            const def = ENEMY[e.type];
            const ds = e.s - car.s;
            if (ds < -1 || ds > look) continue;
            if (!notice(bot, 'e' + e.id, sk)) continue;
            const w = def.sturdy ? 40 : def.ghost ? 18 : def.flying ? 6 : 8;
            if (Math.abs(e.d - lane) < def.r + CAR.width / 2 + 0.6) score -= w * (1 - ds / look / 2);
        }
        for (const p of D.picks) {
            if (p.taken) continue;
            const ds = p.s - car.s;
            if (ds < 0 || ds > look) continue;
            const want = p.kind === 'fuel' ? 6 + (1 - G.fuel / maxFuel(G)) * 14 : p.kind === 'ammo' ? 4 + (1 - G.ammo / maxAmmo(G)) * 10 : 4;
            if (Math.abs(p.d - lane) < PICKUP[p.kind].r) score += want;
        }
        if (score > bestScore) { bestScore = score; best = lane; }
    }
    bot.lane = best;
    // steer: heading toward the lane, plus the road's own bend
    const wobble = (1 - sk) * Math.sin(bot.tick * 0.031) * 0.9;
    const target = bot.lane + wobble;
    const k = curvAt(T, car.s + car.v * 0.4);
    const yawCap = Math.max(0.05, Math.min(CAR.maxYaw, car.v / CAR.turnRadius));
    const aWant = Math.atan2(target - car.d, Math.max(8, car.v * 0.9));
    const yaw = k * car.v + (aWant - car.a) * 3.2;
    const x = Math.max(-1, Math.min(1, yaw / yawCap));
    // speed: slow for bends, for sturdy things, and at the Choir's barrier
    let vt = vmax(G) * (0.85 + sk * 0.1);
    const kAhead = Math.max(Math.abs(curvAt(T, car.s + 20)), Math.abs(curvAt(T, car.s + 40)));
    if (kAhead > 0) vt = Math.min(vt, Math.sqrt(CAR.grip * (0.5 + sk * 0.35) / kAhead));
    const k60 = Math.abs(curvAt(T, car.s + 60));
    if (k60 > 0) vt = Math.min(vt, Math.max(Math.sqrt(CAR.grip * (0.5 + sk * 0.35) / k60) + 4, 10 + (1 - sk) * 4));
    if (Math.abs(car.d) > ROAD.half) vt = Math.min(vt, 12);
    // a gate: roll up to it and lean on it
    const g = (D.gates || []).find((x) => x.open < GATE.pass && x.s > car.s);
    if (g) {
        const gap = g.s - (car.s + CAR.length / 2);
        if (gap < 70) vt = Math.min(vt, gap < 0.5 ? vmax(G) : 4 + gap * 0.3 + (1 - sk) * 1.5);
    }
    // broken road: ease off, more with something fragile aboard
    if ((D.rough || []).some((r) => r.s1 > car.s && r.s0 < car.s + 30)) vt = Math.min(vt, (fragile ? 14 : 19) + (1 - sk) * 8);
    if (D.final && D.wall) {
        const left = D.wall - 3 - car.s;
        vt = Math.min(vt, Math.max(0, left * 0.45));
    }
    if (bestScore < -20) vt = Math.min(vt, 10);
    if (G.fuel < maxFuel(G) * 0.15) vt = Math.min(vt, vmax(G) * 0.6);
    const y = car.v < vt ? -1 : car.v > vt + 3 ? Math.min(1, (car.v - vt) / 6) : 0;
    const nearHeart = D.final && D.wall && D.wall - car.s < 60;
    const gun = nearHeart || G.ammo > maxAmmo(G) * 0.7 ? 'auto' : G.ammo > 0 ? 'guard' : 'off';
    return { x, y, a: false, gun };
}

/** Does the bot see this hazard in time? Decided once per thing, from the skill. */
function notice(bot, key, sk) {
    if (sk >= 1) return true;
    if (!(key in bot.noticed)) bot.noticed[key] = hash3(bot.tick >> 9, key.length * 131 + key.charCodeAt(key.length - 1), (key.slice(1) | 0)) < 0.45 + sk * 0.55;
    return bot.noticed[key];
}

/** Play the whole game headless: plan at nodes, drive legs. Used by the tests. */
export function playGame(Gm, G, bot, { maxLegs = 140, maxSeconds = 9000, dt = 1 / 60, onStep } = {}) {
    let t = 0, cmds = 0;
    while (!G.over && G.legs < maxLegs && t < maxSeconds) {
        if (G.mode === 'node') {
            const cmd = botPlan(G, bot);
            if (!cmd) break;
            Gm.act(G, cmd);
            if (++cmds > 5000) break;
        } else {
            Gm.step(G, botInput(G, bot), dt);
            t += dt;
            if (onStep) onStep(G);
        }
        G.events.length = 0;
    }
    return { t, cmds };
}
