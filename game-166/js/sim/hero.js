// Wick, the hero: movement, the sword/staff combo, dash and charged leap, spells, potions, pickups. Pure.

import { PLAYER, COMBO, DASH, SPELLS, HITSTOP } from '../config.js';
import { POTIONS } from './data.js';
import { rollItem, rollRarity } from './loot.js';
import { T, tileAt, idx, W, H } from './dungeon.js';
import { moveCircle, angDiff, dist, rayLen, roomAt, unstuck } from './world.js';
import { hitFoe, tangible, healP, shoot, dropGold, drop, itemLevel, lightRadius } from './combat.js';

export const BAG_MAX = 24;

export function newHero(G, x, y) {
    return {
        x, y, z: 0, kx: 0, ky: 0, vx: 0, vy: 0, face: Math.PI / 2, hp: G.st.maxHp, mana: G.st.maxMana,
        inv: 0, combo: -1, swingT: 0, window: 0, rest: 0, atkBuf: 0, spin2: 0,
        dashT: 0, dashCd: 0, dashAng: 0, dashHit: [], holding: false, hold: 0, charging: false, charge: 0, air: null,
        spellCd: 0, el: 0, castN: 0, buffs: { surge: 0, regen: 0, ember: 0 }, safe: { x, y }, critNext: false,
        moving: false, walkT: 0, bagMsg: 0,
    };
}

export function updateHero(G, inp, dt) {
    const p = G.p, R = G.run, S = G.st, map = R.map;
    for (const k of ['inv', 'spellCd', 'dashCd', 'window', 'rest', 'atkBuf', 'swingT', 'bagMsg']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
    for (const k in p.buffs) if (p.buffs[k] > 0) p.buffs[k] = Math.max(0, p.buffs[k] - dt);
    p.mana = Math.min(S.maxMana, p.mana + S.manaRegen * dt);
    if (p.buffs.regen > 0) healP(G, S.maxHp * 0.04 * S.potionMul * dt, false);

    // ---- in the air: a leap follows its arc and nothing else happens
    if (p.air) {
        const a = p.air;
        a.t += dt;
        const k = Math.min(1, a.t / a.dur);
        p.x = a.sx + (a.tx - a.sx) * k;
        p.y = a.sy + (a.ty - a.sy) * k;
        p.z = Math.sin(Math.PI * k) * (0.8 + a.dist * 0.15);
        if (inp.atk) p.atkBuf = 0.3;
        if (k >= 1) land(G);
        return;
    }

    // ---- dash (tap) and leap (hold the same button, release to jump)
    if (inp.dash) {
        p.holding = true; p.hold = 0;
        if (p.dashCd <= 0) startDash(G, inp);
    }
    if (inp.dashHeld && p.holding) {
        p.hold += dt;
        if (!p.charging && p.dashT <= 0 && p.hold >= DASH.leapMin) { p.charging = true; p.charge = 0; G.events.push({ type: 'charge' }); }
        if (p.charging) p.charge = Math.min(DASH.chargeMax, p.charge + dt);
    } else {
        if (p.charging) leap(G, inp);
        p.holding = false; p.hold = 0; p.charging = false;
    }

    if (p.dashT > 0) {
        p.dashT -= dt;
        moveCircle(map, p, Math.cos(p.dashAng) * DASH.speed * dt, Math.sin(p.dashAng) * DASH.speed * dt, PLAYER.radius);
        if (G.meta.skills.v3a) {
            for (const f of R.foes) {
                if (f.hp <= 0 || p.dashHit.includes(f.id) || dist(f, p) > f.r + PLAYER.radius + 0.35) continue;
                p.dashHit.push(f.id);
                hitFoe(G, f, S.wdmg * S.dmgMul * 0.7, { ang: p.dashAng, knock: 3, melee: true });
            }
        }
        pickups(G, dt);
        return;
    }

    // ---- attacks (a mouse click turns Wick toward what it points at first)
    if (inp.aim != null && p.swingT <= 0) p.face = inp.aim;
    if (inp.atk) p.atkBuf = 0.3;
    if (p.spin2 > 0) { p.spin2 -= dt; if (p.spin2 <= 0) swingHits(G, 2, true); }
    if (p.swung && p.swingT <= 0) {
        // a finished swing opens the combo window (or, after the finisher, a short rest)
        p.swung = false;
        if (p.combo < 2) p.window = COMBO.window; else { p.rest = COMBO.rest; p.combo = -1; }
    } else if (!p.swung && p.window <= 0 && p.combo >= 0) p.combo = -1;
    if (p.atkBuf > 0 && p.swingT <= 0 && p.rest <= 0 && !p.charging) {
        p.atkBuf = 0;
        startSwing(G, inp);
    }

    // ---- spells
    if (inp.swap && S.elements.length > 1) {
        p.el = (p.el + 1) % S.elements.length;
        G.events.push({ type: 'swap', el: S.elements[p.el] });
    }
    if (inp.cast && p.spellCd <= 0) { if (inp.aim != null) p.face = inp.aim; cast(G); }
    if (inp.potion) drinkPotion(G);
    else if (inp.drink != null) drinkPotion(G, inp.drink);
    if (inp.use) interact(G, inp);

    // ---- walking
    const len = Math.hypot(inp.x, inp.y);
    const k = len > 1 ? 1 / len : 1;
    let speed = PLAYER.speed * S.speedMul;
    if (p.swingT > 0) speed *= 0.4;
    if (p.charging) speed *= 0.35;
    p.vx = inp.x * k * speed; p.vy = inp.y * k * speed;
    p.moving = len > 0.15;
    if (p.moving && p.swingT <= 0) p.face = Math.atan2(inp.y, inp.x);
    if (p.moving) p.walkT += dt * speed;
    const decay = Math.exp(-10 * dt);
    moveCircle(map, p, (p.vx + p.kx) * dt, (p.vy + p.ky) * dt, PLAYER.radius);
    p.kx *= decay; p.ky *= decay;
    if (tileAt(map, p.x, p.y) === T.FLOOR) { p.safe.x = p.x; p.safe.y = p.y; }

    pickups(G, dt);
    reveal(G, dt);
}

function startDash(G, inp) {
    const p = G.p, S = G.st;
    const moving = Math.hypot(inp.x, inp.y) > 0.15;
    p.dashAng = moving ? Math.atan2(inp.y, inp.x) : inp.aim != null ? inp.aim : p.face;
    p.face = p.dashAng;
    p.dashT = DASH.time;
    p.inv = Math.max(p.inv, DASH.iframes);
    p.dashCd = DASH.cooldown * S.dashCd;
    p.dashHit = [];
    p.swingT = 0; p.window = 0; p.combo = -1; p.swung = false;
    G.events.push({ type: 'dash', x: p.x, y: p.y, ang: p.dashAng });
    if (S.nova) {
        G.events.push({ type: 'nova', x: p.x, y: p.y, r: 2.2 });
        for (const f of G.run.foes) if (f.hp > 0 && dist(f, p) < 2.2 + f.r) hitFoe(G, f, S.sdmg * S.spellMul * 0.5, { el: 'frost', noCrit: true, ang: Math.atan2(f.y - p.y, f.x - p.x), knock: 2 });
    }
}

function leap(G, inp) {
    const p = G.p, S = G.st;
    // any tilt of the stick aims the leap, however slight (you may be standing still to charge)
    const moving = Math.hypot(inp.x, inp.y) > 0.005;
    const ang = moving ? Math.atan2(inp.y, inp.x) : p.face;
    const want = DASH.leapMinDist + (DASH.leapMaxDist - DASH.leapMinDist) * (p.charge / DASH.chargeMax);
    const room = rayLen(G.run.map, p.x, p.y, ang, want + 0.5);
    const d = Math.max(0, Math.min(want, room - 0.45));
    p.air = { t: 0, dur: DASH.leapTime * (0.75 + 0.25 * d / DASH.leapMaxDist), sx: p.x, sy: p.y, tx: p.x + Math.cos(ang) * d, ty: p.y + Math.sin(ang) * d, dist: d };
    p.face = ang;
    p.inv = Math.max(p.inv, p.air.dur + 0.1);
    p.dashCd = Math.max(p.dashCd, DASH.cooldown * S.dashCd);
    p.charging = false; p.charge = 0; p.swingT = 0; p.combo = -1; p.swung = false;
    G.events.push({ type: 'leap', x: p.x, y: p.y, tx: p.air.tx, ty: p.air.ty });
}

function land(G) {
    const p = G.p, R = G.run, S = G.st;
    p.air = null; p.z = 0;
    const t = tileAt(R.map, p.x, p.y);
    if (t === T.FLOOR) unstuck(R.map, p, PLAYER.radius);
    if (t !== T.FLOOR) {
        // into the chasm: climb back out where you last stood, a little bruised
        G.events.push({ type: 'fall', x: p.x, y: p.y });
        p.x = p.safe.x; p.y = p.safe.y;
        p.hp = Math.max(1, p.hp - Math.round(S.maxHp * 0.08));
        p.inv = 1.0;
        return;
    }
    p.inv = Math.max(p.inv, 0.12);
    G.events.push({ type: 'land', x: p.x, y: p.y, r: DASH.landRadius });
    G.hitstop = Math.max(G.hitstop, HITSTOP.light);
    for (const f of R.foes) {
        if (f.hp <= 0 || dist(f, p) > DASH.landRadius + f.r) continue;
        const ang = Math.atan2(f.y - p.y, f.x - p.x);
        hitFoe(G, f, S.wdmg * S.dmgMul * DASH.landMul, { ang, knock: 6, melee: true, heavy: true });
    }
    if (G.meta.skills.a4b) {
        G.events.push({ type: 'pulse', x: p.x, y: p.y, r: 2.8 });
        for (const f of R.foes) {
            if (f.hp <= 0 || dist(f, p) > 2.8 + f.r) continue;
            hitFoe(G, f, S.sdmg * S.spellMul * 1.2, { el: 'fire', noCrit: true, ang: Math.atan2(f.y - p.y, f.x - p.x), knock: 4 });
        }
    }
    if (p.atkBuf > 0) { p.atkBuf = 0; startSwing(G, { x: 0, y: 0 }); }
}

/** The nearest live foe in front of the hero (within maxAng of ang), or else any near one. */
function aimAt(G, ang, range, maxAng) {
    const p = G.p;
    let best = null, bs = Infinity;
    for (const f of G.run.foes) {
        if (f.hp <= 0 || f.st === 'sleep') continue;
        const d = dist(f, p);
        if (d > range + f.r) continue;
        const da = Math.abs(angDiff(Math.atan2(f.y - p.y, f.x - p.x), ang));
        if (da > maxAng) continue;
        const score = d + da * 2 + (tangible(G, f) ? 0 : 4);
        if (score < bs) { bs = score; best = f; }
    }
    return best;
}

function startSwing(G, inp) {
    const p = G.p;
    const i = p.window > 0 && p.combo >= 0 && p.combo < 2 ? p.combo + 1 : 0;
    const h = COMBO.hits[i];
    const moving = Math.hypot(inp.x, inp.y) > 0.15;
    const ang = moving ? Math.atan2(inp.y, inp.x) : p.face;
    const t = aimAt(G, ang, h.reach + 1.6, COMBO.assist) || (!moving && aimAt(G, ang, h.reach + 0.6, Math.PI));
    p.face = t ? Math.atan2(t.y - p.y, t.x - p.x) : ang;
    p.combo = i; p.swingT = h.dur; p.window = 0; p.swung = true;
    p.kx += Math.cos(p.face) * (i === 2 ? 2.5 : 3.2);
    p.ky += Math.sin(p.face) * (i === 2 ? 2.5 : 3.2);
    G.events.push({ type: 'swing', i, x: p.x, y: p.y, ang: p.face, el: G.st.elements[p.el % G.st.elements.length] });
    swingHits(G, i, false);
    if (i === 2 && G.meta.skills.v4a) p.spin2 = 0.14;
}

function swingHits(G, i, second) {
    const p = G.p, S = G.st, R = G.run, h = COMBO.hits[i];
    const momentum = i === 2 && G.meta.skills.v2;
    const reach = h.reach * (momentum ? 1.4 : 1);
    const arc = i === 2 ? Math.PI * 2 : h.arc;
    const el = i === 2 ? S.elements[p.el % S.elements.length] : null;
    if (i === 2) G.events.push({ type: 'spin', x: p.x, y: p.y, r: reach, el, second });
    for (const f of R.foes) {
        if (f.hp <= 0 || f.st === 'sleep') continue;
        const d = dist(f, p);
        if (d > reach + f.r) continue;
        const a = Math.atan2(f.y - p.y, f.x - p.x);
        if (Math.abs(angDiff(a, p.face)) > arc / 2 && d > f.r + 0.3) continue;
        hitFoe(G, f, S.wdmg * S.dmgMul * h.mul * (second ? 0.6 : 1), { ang: a, knock: h.knock * (momentum ? 1.5 : 1), melee: true, heavy: i === 2, el: el === 'frost' ? 'frost' : null, burn: el === 'fire' });
        if (el === 'spark' && f.hp > 0 && !second) {
            // the spark finisher leaps on to one more foe
            let best = null, bd = 3.2;
            for (const g of R.foes) if (g.hp > 0 && g !== f && dist(g, f) < bd) { bd = dist(g, f); best = g; }
            if (best) { hitFoe(G, best, S.wdmg * S.dmgMul * 0.6, { el: 'spark', noCrit: true, ang: a }); G.events.push({ type: 'zap', pts: [[f.x, f.y], [best.x, best.y]] }); }
        }
    }
    // pots and crates break; foes' orbs are batted away
    for (let k = R.map.props.length - 1; k >= 0; k--) {
        const pr = R.map.props[k];
        if (!pr.hp) continue;
        const d = Math.hypot(pr.x - p.x, pr.y - p.y);
        if (d > reach + 0.5) continue;
        if (Math.abs(angDiff(Math.atan2(pr.y - p.y, pr.x - p.x), p.face)) > arc / 2 + 0.3) continue;
        R.map.props.splice(k, 1);
        R.map.tiles[idx(pr.x | 0, pr.y | 0)] = T.FLOOR;
        G.events.push({ type: 'break', x: pr.x, y: pr.y, kind: pr.kind });
        if (G.rng() < 0.7) dropGold(G, pr.x, pr.y, G.rng.int(1, 4) * R.depth);
        if (G.rng() < 0.08) drop(G, pr.x, pr.y, { kind: 'potion', potion: 'red' });
    }
    for (const s of R.shots) {
        if (s.from !== 'e' || s.life <= 0 || s.kind !== 'orb') continue;
        if (Math.hypot(s.x - p.x, s.y - p.y) < reach + 0.3) { s.life = 0; G.events.push({ type: 'fizzle', x: s.x, y: s.y, el: 'orb' }); }
    }
}

function cast(G) {
    const p = G.p, S = G.st;
    const el = S.elements[p.el % S.elements.length];
    const sp = SPELLS[el];
    let cost = sp.cost * (p.buffs.surge > 0 ? 0.5 : 1) * (G.meta.skills.a4a ? 0.75 : 1);
    const overload = G.meta.skills.a4a && (p.castN + 1) % 4 === 0;
    if (overload) cost = 0;
    if (p.mana < cost) { G.events.push({ type: 'nomana' }); p.spellCd = 0.25; return; }
    p.mana -= cost;
    p.castN++;
    const t = aimAt(G, p.face, 11, 1.2) || aimAt(G, p.face, 6, Math.PI);
    const ang = t ? Math.atan2(t.y - p.y, t.x - p.x) : p.face;
    p.face = ang;
    shoot(G, {
        from: 'p', el, kind: el, x: p.x + Math.cos(ang) * 0.4, y: p.y + Math.sin(ang) * 0.4,
        vx: Math.cos(ang) * sp.speed, vy: Math.sin(ang) * sp.speed, r: sp.radius * (overload ? 1.5 : 1), life: sp.life,
        dmg: S.sdmg * S.spellMul * sp.mul * (overload ? 2 : 1), pierce: sp.pierce || 0, big: overload,
    });
    p.spellCd = SPELLS.cooldown;
    G.events.push({ type: 'cast', el, x: p.x, y: p.y, ang, big: overload });
}

/** Drink a potion: the one in belt slot i, or else the most useful one for the moment. */
export function drinkPotion(G, i = null) {
    const p = G.p, S = G.st, belt = G.meta.belt;
    if (!belt.length) { G.events.push({ type: 'nopotion' }); return false; }
    const hurt = p.hp < S.maxHp * 0.9;
    const order = hurt ? ['red', 'green', 'orange', 'blue'] : p.mana < S.maxMana * 0.5 ? ['blue', 'orange', 'green', 'red'] : ['orange', 'blue', 'green', 'red'];
    const pick = i != null && belt[i] ? i : belt.indexOf(order.find((k) => belt.includes(k)));
    const kind = belt[pick];
    belt.splice(pick, 1);
    if (kind === 'red') healP(G, S.maxHp * 0.45 * S.potionMul);
    else if (kind === 'blue') { p.mana = S.maxMana; p.buffs.surge = 10; }
    else if (kind === 'green') p.buffs.regen = 10;
    else if (kind === 'orange') p.buffs.ember = 15;
    G.events.push({ type: 'potion', kind, x: p.x, y: p.y });
    return true;
}

/** Things the hero can use, nearest first: chests, lantern posts, the stairs, waystones. */
export function nearestUsable(G, range = 1.5) {
    const p = G.p, m = G.run.map;
    const list = [];
    for (const c of m.chests) if (!c.open) list.push({ what: 'chest', o: c });
    for (const q of m.posts) if (!q.lit) list.push({ what: 'post', o: q });
    if (m.stairs) list.push({ what: 'stairs', o: m.stairs });
    if (m.waystone) list.push({ what: 'home', o: m.waystone });
    if (m.homestone) list.push({ what: 'home', o: m.homestone });
    let best = null, bd = range;
    for (const u of list) { const d = dist(u.o, p); if (d < bd) { bd = d; best = u; } }
    return best;
}

function interact(G, inp = {}) {
    const u = nearestUsable(G);
    if (!u) return;
    const R = G.run, S = G.st, p = G.p;
    if (u.what === 'chest') {
        const c = u.o;
        c.open = true;
        const relic = c.kind === 'relic';
        dropGold(G, c.x, c.y, Math.round(G.rng.int(8, 18) * (1 + 0.5 * (R.depth - 1)) * S.goldMul * (relic ? 2 : 1)));
        const n = 1 + (G.meta.skills.c3a ? 1 : 0) + (R.omens?.includes('hoard') ? 1 : 0);
        for (let k = 0; k < n; k++) {
            const rarity = relic && k === 0 ? 'relic' : rollRarity(G.rng, S.luck + 0.15, S.relicMul, R.floor + 3);
            drop(G, c.x, c.y, { kind: 'item', item: rollItem(G, G.rng, { ilvl: itemLevel(R) + (relic ? 1 : 0), rarity }) });
        }
        if (G.rng() < 0.35) drop(G, c.x, c.y, { kind: 'potion', potion: G.rng.pick(['red', 'red', 'blue', 'green']) });
        G.events.push({ type: 'chest', x: c.x, y: c.y, relic });
    } else if (u.what === 'post') {
        u.o.lit = true;
        healP(G, S.maxHp * 0.2);
        p.mana = S.maxMana;
        const r = roomAt(R.map, u.o.x, u.o.y);
        if (r) for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) R.seen[idx(x, y)] = 1;
        G.events.push({ type: 'post', x: u.o.x, y: u.o.y, deep: R.depth >= 4 });
    } else if (inp.sure) {
        R.pending = u.what === 'stairs' ? 'descend' : 'home';
    } else {
        // leaving a floor can't be undone: the player is asked first, and a yes comes back as use + sure
        G.events.push({ type: 'askLeave', what: u.what, x: u.o.x, y: u.o.y });
    }
}

function pickups(G, dt) {
    const p = G.p, R = G.run, S = G.st, M = G.meta;
    for (const d of R.drops) {
        d.t += dt;
        if (d.z > 0 || d.vz > 0) {
            d.vz -= 18 * dt; d.z = Math.max(0, d.z + d.vz * dt);
            if (d.z === 0) d.vz = d.vz < -2 ? -d.vz * 0.35 : 0;
            moveCircle(R.map, d, d.vx * dt, d.vy * dt, 0.15);
            d.vx *= Math.exp(-4 * dt); d.vy *= Math.exp(-4 * dt);
            continue;
        }
        const dd = dist(d, p);
        if (d.kind !== 'item' && d.t > 0.35 && dd < PLAYER.pickup) {
            const k = 9 / Math.max(0.3, dd);
            d.x += (p.x - d.x) / dd * Math.min(dd, k * dt);
            d.y += (p.y - d.y) / dd * Math.min(dd, k * dt);
        }
        if (dist(d, p) > 0.55 || d.t < 0.3) continue;
        if (d.kind === 'gold') { R.carried.gold += d.n; d.gone = true; G.events.push({ type: 'pickup', what: 'gold', n: d.n, x: d.x, y: d.y }); }
        else if (d.kind === 'mat') { R.carried[d.mat] += d.n; d.gone = true; G.events.push({ type: 'pickup', what: d.mat, n: d.n, x: d.x, y: d.y }); }
        else if (d.kind === 'potion') {
            if (M.belt.length < S.belt) { M.belt.push(d.potion); d.gone = true; G.events.push({ type: 'pickup', what: 'potion', potion: d.potion, n: 1, x: d.x, y: d.y }); }
        } else if (d.kind === 'item') {
            if (M.bag.length >= BAG_MAX) { if (p.bagMsg <= 0) { p.bagMsg = 3; G.events.push({ type: 'bagfull' }); } continue; }
            d.item.fresh = true;
            M.bag.push(d.item);
            d.gone = true;
            G.events.push({ type: 'loot', rarity: d.item.rarity, name: d.item.name, x: d.x, y: d.y });
        }
    }
    R.drops = R.drops.filter((d) => !d.gone);
}

/** Mark what the lantern shows as explored (the fog of war and the map read this). */
function reveal(G, dt) {
    const R = G.run, p = G.p;
    R.seenT -= dt;
    if (R.seenT > 0) return;
    R.seenT = 0.1;
    const rad = Math.ceil(lightRadius(G) + 1.5);
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (let y = Math.max(0, cy - rad); y <= Math.min(H - 1, cy + rad); y++) {
        for (let x = Math.max(0, cx - rad); x <= Math.min(W - 1, cx + rad); x++) {
            if ((x - cx) ** 2 + (y - cy) ** 2 <= rad * rad) R.seen[idx(x, y)] = 1;
        }
    }
}

export { POTIONS };
