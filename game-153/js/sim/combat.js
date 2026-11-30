// Combat: damage, the probe's weapons, enemies, clouds and abilities. Pure; G in, G out, events pushed.

import { ARENA, WAVE, EVENTS_MAX } from '../config.js';
import { S, waveScale, planetOf } from './stats.js';
import { BOSS_BY_ID } from './data/planets.js';

export const BLOCK = { tank: 4, melee: 2, mite: 1 };
export const D2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const live = (G) => G.enemies.filter((e) => !e.dead);

export function emit(G, ev) {
    G.events.push(ev);
    if (G.events.length > EVENTS_MAX) G.events.splice(0, G.events.length - EVENTS_MAX);
}

/** Every hit goes through here: adaptation, shields, armour, then hp. Returns the damage done. */
export function hurt(G, e, amount, type, src = 'probe') {
    if (e.dead || !(amount > 0)) return 0;
    const s = S(G);
    let a = amount;
    if (e.boss) a *= s.vsBoss;
    if (type === 'energy') a *= s.energy;
    if (type === 'swarm') a *= s.swarm;
    if (G.adapt && G.adapt === type) a *= 1 - (planetOf(G).mod.adapt || 0);
    if (G.buffs.frenzy > 0) a *= 2;
    if (e.flier && type === 'energy') a *= s.vsShield;
    if (e.shield > 0) {
        const k = (type === 'energy' ? 2 : 1) * s.vsShield;
        const took = Math.min(e.shield, a * k);
        e.shield -= took;
        a -= took / k;
        if (e.shield <= 0) emit(G, { type: 'shatter', x: e.x, y: e.y });
        if (a <= 0) { G.run.dmg[type] = (G.run.dmg[type] || 0) + took / k; return took / k; }
    }
    if (e.armor > 0) a = Math.max(a * 0.2, a - e.armor * (1 - (e.corrode || 0)));
    e.hp -= a;
    e.flash = 0.12;
    G.run.dmg[type] = (G.run.dmg[type] || 0) + a;
    if (src === 'tap') G.life.tapDmg += a;
    if (e.hp <= 0) kill(G, e, src);
    return a;
}

function kill(G, e, src) {
    e.dead = 1;
    const s = S(G);
    let gather = 1;
    for (const u of G.units) if (u.kind === 'drone' && u.ref === 'harvester' && !u.down) gather += 0.06 * (1 + 0.1 * (G.drones.harvester?.lvl | 0));
    const n = e.reward * s.nanite * gather * (G.buffs.surge > 0 ? 3 : 1);
    G.nanites += n;
    G.run.earned += n;
    G.run.xp += e.xp * s.xp;
    gainXp(G, e.xp);
    G.life.kills++;
    G.run.kills++;
    emit(G, { type: 'kill', x: e.x, y: e.y, enemy: e.kind, boss: e.boss | 0, n, size: e.size });
    if (e.split && !e.small) {
        for (let i = 0; i < e.split; i++) {
            const a = i * Math.PI + e.x;
            spawnEnemy(G, e.kind, { x: e.x + Math.cos(a) * 0.6, y: e.y + Math.sin(a) * 0.6, small: 1, hpMul: 0.4, rewardMul: 0.3 });
        }
    }
    if (s.goo) {
        let c = 0;
        for (const o of G.enemies) if (!o.dead && D2(o, e) < 9 && c < s.goo) { addCloud(G, o.x, o.y, 1.4, s.dmg * 0.3 * s.goo, 3); c++; }
    }
    if (s.replicate && G.rng() < s.replicate) G.pendingMites++;
    if (e.boss) G.bossDown = e;
}

export function gainXp(G, xp) {
    const s = S(G);
    G.xp += xp * s.xp;
    while (G.xp >= xpNeed(G.level)) {
        G.xp -= xpNeed(G.level);
        G.level++;
        G.sp += G.level % 5 === 0 ? 2 : 1;      // a bonus point every fifth level
        emit(G, { type: 'level', level: G.level });
    }
    // deployed defenders learn from every kill
    for (const u of G.units) {
        if (u.kind !== 'def' || u.down) continue;
        const d = G.defenders[u.ref];
        if (!d || d.lvl >= s.lvlCap) continue;
        d.xp += xp * 0.5 * s.unitXp;
        while (d.xp >= defXpNeed(d.lvl) && d.lvl < s.lvlCap) {
            d.xp -= defXpNeed(d.lvl);
            d.lvl++;
            G.life.bestDef = Math.max(G.life.bestDef | 0, d.lvl);
            G._dirty = true;
            emit(G, { type: 'deflevel', id: u.ref, level: d.lvl });
        }
    }
}
export const xpNeed = (lvl) => 10 * Math.pow(1.2, lvl - 1);
export const defXpNeed = (lvl) => 25 * Math.pow(1.24, lvl - 1);

// ------------------------------------------------------------------ enemies
export function spawnEnemy(G, kind, o = {}) {
    const P = planetOf(G);
    const def = P.enemies.find((x) => x.id === kind) || BOSS_BY_ID[kind];
    const sc = waveScale(G);
    const boss = o.boss | 0;
    const ang = o.ang ?? G.rng() * Math.PI * 2;
    const hpMul = (boss === 2 ? WAVE.wardenHp : boss ? WAVE.bossHp : 1) * (def.hp || 1) * (o.hpMul || 1);
    const t = def.traits || {};
    const e = {
        uid: G.uid++, kind, boss,
        x: o.x ?? Math.cos(ang) * ARENA.spawnR, y: o.y ?? Math.sin(ang) * ARENA.spawnR,
        hp: sc.hp * hpMul, maxHp: sc.hp * hpMul,
        spd: (def.spd || 1) * (o.small ? 1.2 : 1), dps: sc.dps * (def.dps || 1) * (boss === 2 ? WAVE.wardenDps : boss ? WAVE.bossDps : 1),
        reward: sc.reward * (def.reward || 1) * (boss === 2 ? WAVE.wardenReward : boss ? WAVE.bossReward : 1) * (o.rewardMul || 1),
        xp: sc.xp * (def.reward || 1) * (boss === 2 ? 40 : boss ? 15 : 1) * (o.rewardMul || 1),
        size: (def.size || 0.6) * (o.small ? 0.65 : 1),
        armor: (t.armor || 0) * sc.hp * 0.25 * (boss ? 1.5 : 1), shield: 0,
        regen: t.regen || 0, ranged: t.ranged || 0, flier: t.flier ? 1 : 0, hack: t.hack ? 1 : 0, heal: t.heal ? 1 : 0,
        split: t.split || 0, small: o.small ? 1 : 0,
        stun: 0, slow: 0, corrode: 0, flash: 0, cd: G.rng(), hackT: 3 + G.rng() * 3, face: 1,
    };
    if (t.shield) e.shield = t.shield * e.maxHp * 0.6;
    G.enemies.push(e);
    // the first of a kind is announced with its numbers (bosses every time): the UI shows an intel card
    G.seen = G.seen || {};
    if (!o.small && (boss || !G.seen[kind])) {
        G.seen[kind] = 1;
        emit(G, { type: 'newenemy', kind, boss, hp: e.maxHp, dps: e.dps, armor: e.armor, shield: e.shield, traits: Object.keys(t) });
    }
    return e;
}

/** The enemy a unit or the probe is fighting: walks in, stops at whatever it touches, hits it. */
function stepEnemy(G, e, dt) {
    const s = S(G);
    if (e.flash > 0) e.flash -= dt;
    if (e.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.regen * e.maxHp * dt);
    if (e.stun > 0) { e.stun -= dt; return; }
    const d = Math.hypot(e.x, e.y) || 1e-6;
    let spd = e.spd * (e.slow > 0 ? 0.5 : 1);
    if (e.slow > 0) e.slow -= dt;
    if (d < s.range * 0.65) spd *= 1 - s.well;

    // touching a front-line unit with room to hold it? fight it. Tanks hold four, melee two, a mite one; ranged and
    // support units are walked past, and fliers pass over everything, so the probe itself always feels the wave.
    let foe = null;
    if (!e.flier) {
        for (const u of G.units) {
            if (u.down) continue;
            const cap = BLOCK[u.role] || 0;
            if ((u.held || 0) >= cap && u !== e.foe) continue;
            const r = e.size + 0.55;
            if ((u.x - e.x) ** 2 + (u.y - e.y) ** 2 < r * r) { foe = u; break; }
        }
    }
    e.foe = foe;
    if (foe) foe.held = (foe.held || 0) + 1;
    const reach = ARENA.probeR + e.size * 0.8;
    const atProbe = d <= reach;
    const inRange = e.ranged && d <= e.ranged;
    if (!foe && !atProbe && !inRange) {
        e.x -= (e.x / d) * spd * dt;
        e.y -= (e.y / d) * spd * dt;
        e.face = e.x > 0 ? -1 : 1;
        return;
    }
    // attack
    const rage = 1 + (G.rage || 0);
    e.cd -= dt;
    const tick = e.cd <= 0;
    if (tick) e.cd += 1;
    if (foe) {
        const bite = e.dps * rage * dt * (foe.guard > 0 ? 0.5 : 1);
        foe.hp -= bite;
        G.run.soaked = (G.run.soaked || 0) + bite;
        if (tick) emit(G, { type: 'bite', x: foe.x, y: foe.y });
    } else {
        hurtProbe(G, e.dps * rage * dt);
        if (tick) emit(G, inRange && !atProbe ? { type: 'eshot', x1: e.x, y1: e.y, x2: 0, y2: 0, kind: e.kind } : { type: 'bite', x: e.x * 0.4, y: e.y * 0.4 });
        if (atProbe && s.thorns) hurt(G, e, s.thorns * s.dmg * dt, 'kinetic', 'thorns');
    }
    if (e.hack) {
        e.hackT -= dt;
        if (e.hackT <= 0) {
            e.hackT = 7;
            const targets = G.units.filter((u) => !u.down && u.kind === 'def');
            if (targets.length) { const u = G.rng.pick(targets); u.hacked = 4; emit(G, { type: 'hack', x: u.x, y: u.y }); }
        }
    }
    // healers mend their small neighbours, never a boss (a boss behind three healers could never fall)
    if (e.heal) for (const o of G.enemies) if (!o.dead && o !== e && !o.boss && D2(o, e) < 9) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.03 * dt);
}

export function hurtProbe(G, amount) {
    const s = S(G), p = G.probe;
    let a = amount * (1 - s.reduce);
    p.calm = 0;
    if (p.shield > 0) { const t = Math.min(p.shield, a); p.shield -= t; a -= t; }
    p.hp -= a;
    G.run.taken = (G.run.taken || 0) + amount;
}

// ------------------------------------------------------------------ clouds and black holes
export function addCloud(G, x, y, r, dps, life) {
    if (G.clouds.length > 40) G.clouds.shift();
    G.clouds.push({ x, y, r, dps, t: life });
}

function stepClouds(G, dt) {
    const s = S(G);
    for (const c of G.clouds) {
        c.t -= dt;
        for (const e of G.enemies) {
            if (e.dead || D2(e, c) > c.r * c.r) continue;
            if (s.corrode) e.corrode = Math.max(e.corrode, s.corrode);
            if (c.pull) { const d = Math.hypot(e.x - c.x, e.y - c.y) || 1; e.x -= ((e.x - c.x) / d) * Math.min(d, 3 * dt); e.y -= ((e.y - c.y) / d) * Math.min(d, 3 * dt); }
            hurt(G, e, c.dps * dt, c.pull ? 'energy' : 'swarm', 'cloud');
        }
    }
    G.clouds = G.clouds.filter((c) => c.t > 0);
}

/** The point with the most enemies within r of it. */
export function densest(G, r = 3) {
    let best = null, bn = -1;
    for (const e of G.enemies) {
        if (e.dead) continue;
        let n = 0;
        for (const o of G.enemies) if (!o.dead && D2(o, e) < r * r) n += o.boss ? 4 : 1;
        if (n > bn) { bn = n; best = e; }
    }
    return best;
}

// ------------------------------------------------------------------ the probe
function nearest(G, k, range, from = { x: 0, y: 0 }) {
    const out = [];
    for (const e of G.enemies) {
        if (e.dead) continue;
        const d = D2(e, from);
        if (d <= range * range) out.push([d, e]);
    }
    out.sort((a, b) => a[0] - b[0] || a[1].uid - b[1].uid);
    return out.slice(0, k).map((x) => x[1]);
}

function fireAt(G, e) {
    const s = S(G), p = G.probe;
    p.shots++;
    const crit = G.rng() < s.crit;
    const dmg = s.dmg * (crit ? s.critMul : 1);
    if (s.railgun && p.shots % 8 === 0) {
        const d = Math.hypot(e.x, e.y) || 1, ux = e.x / d, uy = e.y / d, L = s.range * 1.6;
        for (const o of G.enemies) {
            if (o.dead) continue;
            const t = o.x * ux + o.y * uy;
            if (t < 0 || t > L) continue;
            if (Math.abs(o.x * uy - o.y * ux) < 0.7 + o.size * 0.5) hurt(G, o, dmg * (3 + s.railgun), 'kinetic');
        }
        emit(G, { type: 'rail', x2: ux * L, y2: uy * L });
        return;
    }
    emit(G, { type: 'shot', x2: e.x, y2: e.y, crit });
    hurt(G, e, dmg, 'kinetic');
    if (s.arcChance && G.rng() < s.arcChance) {
        const pts = [[e.x, e.y]];
        let at = e;
        const hit = new Set([e.uid]);
        for (let i = 0; i < s.arcChains; i++) {
            const nx = nearest(G, 6, 4.5, at).find((o) => !hit.has(o.uid));
            if (!nx) break;
            hit.add(nx.uid);
            hurt(G, nx, s.dmg * 0.8, 'energy');
            pts.push([nx.x, nx.y]);
            at = nx;
        }
        if (pts.length > 1) emit(G, { type: 'arc', pts });
    }
    if (s.cloudChance && G.rng() < s.cloudChance) addCloud(G, e.x, e.y, 1.8, s.dmg * 0.8, 4);
    if (s.stasis && !e.dead && G.rng() < s.stasis) { e.stun = Math.max(e.stun, 1.5); emit(G, { type: 'freeze', x: e.x, y: e.y }); }
}

function stepProbe(G, dt) {
    const s = S(G), p = G.probe;
    if (p.tapCd > 0) p.tapCd -= dt;
    p.calm += dt;
    // repair slows under fire: 35% while hit in the last two seconds, full speed once calm
    p.hp = Math.min(s.maxHp, p.hp + s.regen * dt * (p.calm < 2 ? 0.35 : 1));
    if (s.shieldMax && p.calm > 3) p.shield = Math.min(s.shieldMax, p.shield + s.shieldMax * 0.15 * dt);
    p.cd -= dt * s.rate * (G.buffs.overdrive > 0 ? 2 : 1);
    let guard = 0;
    while (p.cd <= 0 && guard++ < 8) {
        const ts = nearest(G, s.multishot, s.range);
        if (!ts.length) { p.cd = 0; break; }
        for (const e of ts) fireAt(G, e);
        p.cd += 1;
    }
    if (s.barrage) {
        p.barrageT -= dt;
        if (p.barrageT <= 0) {
            p.barrageT = 12;
            const R = s.range * 1.2;
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a);
                let best = null, bt = R;
                for (const e of G.enemies) {
                    if (e.dead) continue;
                    const t = e.x * ux + e.y * uy;
                    if (t > 0 && t < bt && Math.abs(e.x * uy - e.y * ux) < 0.6 + e.size * 0.5) { bt = t; best = e; }
                }
                if (best) hurt(G, best, s.dmg * 2 * (1 + 0.5 * (s.barrage - 1)), 'kinetic');
            }
            emit(G, { type: 'barrage', r: R });
        }
    }
    if (s.tesla) {
        p.teslaT -= dt;
        if (p.teslaT <= 0) {
            p.teslaT = 0.5;
            let any = false;
            for (const e of G.enemies) if (!e.dead && D2(e, { x: 0, y: 0 }) < 16) { hurt(G, e, s.dmg * 0.25 * s.tesla, 'energy'); any = true; }
            if (any) emit(G, { type: 'tesla' });
        }
    }
    if (s.ion) {
        p.ionT -= dt;
        if (p.ionT <= 0) {
            p.ionT = 2;
            const pool = live(G).filter((e) => D2(e, { x: 0, y: 0 }) < (s.range + 4) ** 2);
            for (let i = 0; i < s.ion && pool.length; i++) {
                const e = pool[Math.floor(G.rng() * pool.length)];
                hurt(G, e, s.dmg * 4, 'energy');
                emit(G, { type: 'ion', x: e.x, y: e.y });
            }
        }
    }
    if (s.repulse) {
        p.repulseT -= dt;
        if (p.repulseT <= 0) {
            const near = live(G).filter((e) => Math.hypot(e.x, e.y) < ARENA.probeR + e.size + 1.2 && !e.boss);
            if (near.length) {
                p.repulseT = 6;
                for (const e of near) {
                    const d = Math.hypot(e.x, e.y) || 1;
                    e.x += (e.x / d) * (2 + s.repulse * 0.5); e.y += (e.y / d) * (2 + s.repulse * 0.5);
                    hurt(G, e, s.dmg * s.repulse, 'kinetic');
                }
                emit(G, { type: 'repulse' });
            }
        }
    }
    if (s.horizon) {
        p.horizonT -= dt;
        if (p.horizonT <= 0) {
            const c = densest(G, 3.5);
            if (c) {
                p.horizonT = 15;
                G.clouds.push({ x: c.x, y: c.y, r: 3.5, dps: s.dmg * 0.8 * s.horizon, t: 3, pull: 1 });
                emit(G, { type: 'horizon', x: c.x, y: c.y });
            }
        }
    }
    if (s.emergency) {
        p.emergencyT -= dt;
        if (p.hp < s.maxHp * 0.25 && p.emergencyT <= 0) {
            p.hp += s.maxHp * 0.4;
            p.emergencyT = 90 - 15 * (s.emergency - 1);
            emit(G, { type: 'emergency' });
        }
    }
}

// ------------------------------------------------------------------ abilities
export const AB_CD = { orbital: 30, overdrive: 60, emp: 45, surge: 90 };

export function cast(G, id, at = null) {
    const s = S(G), r = s.ab[id];
    if (!r || G.ab[id] > 0) return false;
    if (id === 'orbital') {
        const c = at || densest(G, 3.5);
        if (!c) return false;
        const dmg = s.dmg * 25 * (1 + 0.3 * (r - 1));
        for (const e of G.enemies) if (!e.dead && D2(e, c) < 3.5 * 3.5) hurt(G, e, dmg, 'kinetic');
        emit(G, { type: 'cast', id, x: c.x, y: c.y });
    } else if (id === 'overdrive') {
        G.buffs.overdrive = 10 + 2 * (r - 1);
        emit(G, { type: 'cast', id });
    } else if (id === 'emp') {
        if (!live(G).length) return false;
        for (const e of G.enemies) if (!e.dead) { e.stun = Math.max(e.stun, 3 + 0.5 * (r - 1)); e.shield = 0; hurt(G, e, s.dmg * 3 * r, 'energy'); }
        emit(G, { type: 'cast', id });
    } else if (id === 'surge') {
        G.buffs.surge = 15;
        emit(G, { type: 'cast', id });
    }
    G.ab[id] = AB_CD[id];
    G.life.casts++;
    return true;
}

export function stepCombat(G, dt) {
    for (const k in G.ab) if (G.ab[k] > 0) G.ab[k] = Math.max(0, G.ab[k] - dt);
    for (const k in G.buffs) if (G.buffs[k] > 0) G.buffs[k] = Math.max(0, G.buffs[k] - dt);
    stepProbe(G, dt);
    for (const u of G.units) u.held = 0;
    const n = G.enemies.length;
    for (let i = 0; i < n; i++) if (!G.enemies[i].dead) stepEnemy(G, G.enemies[i], dt);
    stepClouds(G, dt);
}
