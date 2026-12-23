// Damage both ways, kills and their drops, and everything in flight. Pure.

import { CRIT, HITSTOP, SPELLS, PLAYER, XP, depthMul } from '../config.js';
import { FOES, BOSSES, CHAMPIONS, isMistdeep } from './data.js';
import { rollItem, rollRarity, heroStats } from './loot.js';
import { moveCircle, dist, angDiff, blocked, unstuck } from './world.js';
import { T, tileAt, idx } from './dungeon.js';

export const foeDef = (f) => (f.boss ? BOSSES[f.kind] : FOES[f.kind]);

/** Is a foe solid to hits right now? Wisps (and the Warden) are only there inside lantern light. */
export function tangible(G, f) {
    const def = foeDef(f);
    if (!def.fly || f.kind === 'warden' && f.phase >= 2) return f.hp > 0;
    const p = G.p, R = G.run;
    if (dist(f, p) <= lightRadius(G) * 0.85) return true;
    return R.map.posts.some((q) => q.lit && dist(f, q) <= 4.5);
}

/** Is this omen on the current floor? */
export const omen = (G, k) => !!G.run?.omens?.includes(k);

export function lightRadius(G) {
    const R = G.run;
    let r = G.st.light;
    if (omen(G, 'starlit')) r += 1.2;
    if (omen(G, 'thick')) r *= 0.75;
    if (R && R.dark) r *= 0.62;
    return r;
}

/** Make a foe a Mistdeep champion with this trait: bigger, tougher, and with the trait's twist. */
export function makeChampion(f, trait) {
    const C = CHAMPIONS[trait];
    f.champ = trait;
    f.hp = f.maxHp = Math.round(f.maxHp * C.hp);
    f.r = Math.round(f.r * 1.25 * 100) / 100;
    return f;
}

/** The player deals `base` damage to foe f. opts: { ang, knock, heavy, el, melee, noCrit, mul }. */
export function hitFoe(G, f, base, opts = {}) {
    if (f.hp <= 0) return 0;
    // a guardian asleep behind its gates can't be hurt: the fight starts when Wick walks into the arena
    if (f.boss && f.st === 'sleep') { G.events.push({ type: 'asleep', kind: f.kind, x: f.x, y: f.y }); return 0; }
    if (!tangible(G, f)) { G.events.push({ type: 'phase', x: f.x, y: f.y }); return 0; }
    const S = G.st, def = foeDef(f), p = G.p;
    let dmg = base * (opts.mul ?? 1);
    const crit = !opts.noCrit && G.rng() < S.crit + (p.critNext ? 1 : 0);
    if (crit) { dmg *= CRIT.mul; p.critNext = false; }
    if (def.armor && f.st !== 'stun') dmg *= 1 - def.armor;
    if (f.champ) dmg *= 1 - (CHAMPIONS[f.champ].ward || 0);
    if (omen(G, 'iron')) dmg *= 0.8;
    if (f.st === 'stun') dmg *= 1.5;
    if ((G.meta.skills.a3b || 0) && dist(f, p) <= lightRadius(G) * 0.7) dmg *= 1.15;
    if (p.buffs.ember > 0) dmg *= 1.35;
    dmg = Math.max(1, Math.round(dmg));
    f.hp -= dmg;
    if (opts.el !== 'burn') f.flash = 0.12;   // a burn tick is not a fresh blow: no white flash
    f.aware = true;
    if (opts.knock && !f.boss) {
        const k = opts.knock * (def.weight ?? 1) * (f.st === 'stun' ? 0.3 : 1);
        f.kx += Math.cos(opts.ang) * k; f.ky += Math.sin(opts.ang) * k;
    }
    if (opts.el === 'frost') f.slow = Math.max(f.slow, SPELLS.frost.slow);
    if (opts.el === 'fire' || opts.burn) f.burn = Math.max(f.burn, SPELLS.fire.burn);
    G.events.push({ type: 'hit', x: f.x, y: f.y, n: dmg, crit, kind: f.kind, ang: opts.ang ?? 0, heavy: !!opts.heavy, el: opts.el || null, boss: !!f.boss });
    if (opts.melee) {
        if (S.steal) healP(G, dmg * S.steal, false);
        G.hitstop = Math.max(G.hitstop, opts.heavy ? HITSTOP.heavy : HITSTOP.light);
        if (S.chain && G.rng() < S.chain) chainZap(G, f, S.wdmg * S.dmgMul * 0.6, 2);
        if (S.burn && G.rng() < S.burn) f.burn = Math.max(f.burn, SPELLS.fire.burn);
    }
    if (f.hp <= 0) killFoe(G, f);
    return dmg;
}

/** Lightning leaps from foe `from` to up to n more foes nearby. */
export function chainZap(G, from, dmg, n) {
    const pts = [[from.x, from.y]];
    const hitSet = new Set([from.id]);
    let cur = from;
    for (let k = 0; k < n; k++) {
        let best = null, bd = 3.6;
        for (const f of G.run.foes) {
            if (f.hp <= 0 || hitSet.has(f.id)) continue;
            const d = dist(f, cur);
            if (d < bd) { bd = d; best = f; }
        }
        if (!best) break;
        hitSet.add(best.id);
        pts.push([best.x, best.y]);
        hitFoe(G, best, dmg, { el: 'spark', noCrit: true, ang: Math.atan2(best.y - cur.y, best.x - cur.x), knock: 1 });
        cur = best;
    }
    if (pts.length > 1) G.events.push({ type: 'zap', pts });
}

export function healP(G, n, show = true) {
    const p = G.p;
    const before = p.hp;
    p.hp = Math.min(G.st.maxHp, p.hp + n);
    if (show && p.hp - before >= 1) G.events.push({ type: 'heal', n: Math.round(p.hp - before), x: p.x, y: p.y });
}

/** A foe (or its shot) hits the player for `base` (before depth scaling). src: {x, y} for knockback. */
export function hurtPlayer(G, base, src, attacker = null) {
    const p = G.p;
    if (p.inv > 0 || p.air || G.scene !== 'dungeon') return false;
    const m = depthMul(G.run.depth).dmg;
    const C = attacker?.champ ? CHAMPIONS[attacker.champ] : null;
    let dmg = Math.max(1, Math.round(base * m * (C?.dmg || 1) * (1 - G.st.armor)));
    p.hp -= dmg;
    if (C?.drain && attacker.hp > 0) {
        const before = attacker.hp;
        attacker.hp = Math.min(attacker.maxHp, Math.round(attacker.hp + attacker.maxHp * C.drain));
        G.events.push({ type: 'drain', x: attacker.x, y: attacker.y, n: Math.round(attacker.hp - before) });
    }
    p.inv = PLAYER.hurtIframes;
    const ang = Math.atan2(p.y - src.y, p.x - src.x);
    p.kx += Math.cos(ang) * 6; p.ky += Math.sin(ang) * 6;
    p.charging = false; p.charge = 0;
    G.hitstop = Math.max(G.hitstop, 0.05);
    G.events.push({ type: 'hurt', n: dmg, ang, x: p.x, y: p.y });
    if (attacker && G.st.thorns && attacker.hp > 0) hitFoe(G, attacker, G.st.thorns, { noCrit: true, ang: ang + Math.PI });
    if (p.hp <= 0) {
        if ((G.meta.skills.v4b || 0) && !G.run.windUsed) {
            G.run.windUsed = true;
            p.hp = Math.round(G.st.maxHp * 0.3);
            p.inv = 1.5;
            G.events.push({ type: 'secondwind', x: p.x, y: p.y });
        } else {
            p.hp = 0;
            G.run.dead = true;
        }
    }
    return true;
}

// ------------------------------------------------------------------ kills and drops
export function killFoe(G, f) {
    const R = G.run, def = foeDef(f), S = G.st;
    f.hp = 0;
    f.dead = 0;
    R.kills++;
    G.meta.kills++;
    G.hitstop = Math.max(G.hitstop, f.boss ? HITSTOP.boss : HITSTOP.kill);
    G.events.push({ type: 'kill', kind: f.kind, x: f.x, y: f.y, boss: !!f.boss, big: !!f.big, champ: f.champ || null, deep: isMistdeep(R.depth) });
    if (f.champ) G.meta.champs = (G.meta.champs || 0) + 1;
    gainXp(G, Math.round(def.xp * (f.big ? 1.6 : 1) * (f.champ ? 3 : 1) * (omen(G, 'swarm') ? 1.25 : 1) * (1 + 0.15 * (R.depth - 1))));
    if (f.kind === 'slime' && f.big) {
        for (let k = 0; k < 2; k++) {
            const a = G.rng() * Math.PI * 2;
            const child = makeFoe(G, 'slime', f.x + Math.cos(a) * 0.5, f.y + Math.sin(a) * 0.5, f.room);
            child.aware = true; child.hp = child.maxHp = Math.round(child.maxHp * 0.5);
            child.kx = Math.cos(a) * 4; child.ky = Math.sin(a) * 4;
            R.foes.push(child);
        }
        G.events.push({ type: 'split', x: f.x, y: f.y });
    }
    if (f.summoned) return;                         // a boss's minions drop nothing, so a fight can't be farmed
    const [g0, g1] = def.gold;
    const gold = Math.round(G.rng.int(g0, g1) * 0.75 * (1 + 0.35 * (R.depth - 1)) * S.goldMul * (f.boss ? 12 : f.big ? 1.6 : f.champ ? 3.5 : 1) * (omen(G, 'thick') ? 1.4 : 1));
    dropGold(G, f.x, f.y, gold);
    const forage = G.meta.skills.c2 ? 1 : 0;
    const iron = omen(G, 'iron') ? 2 : 1;
    if (G.rng() < 0.32 + 0.15 * forage || f.boss || f.champ) drop(G, f.x, f.y, { kind: 'mat', mat: def.mat || 'moss', n: (f.boss ? 6 : f.champ ? 3 : 1 + forage) * iron });
    // a champion's Starlight, and always a piece of gear worth a look
    if (f.champ) {
        drop(G, f.x, f.y, { kind: 'mat', mat: 'star', n: 1 + Math.floor((R.depth - 4) / 4) + (omen(G, 'starlit') ? 1 : 0) });
        const rarity = G.rng() < 0.35 * S.relicMul ? 'relic' : 'enchanted';
        drop(G, f.x, f.y, { kind: 'item', item: rollItem(G, G.rng, { ilvl: itemLevel(R) + 1, rarity }) });
        return;
    }
    if (forage && G.rng() < 0.06) drop(G, f.x, f.y, { kind: 'potion', potion: 'red' });
    const itemChance = f.boss ? 1 : f.big ? 0.14 : 0.07;
    if (G.rng() < itemChance) {
        const rarity = f.boss ? (G.rng() < 0.5 ? 'relic' : 'enchanted') : rollRarity(G.rng, S.luck, S.relicMul, R.floor);
        drop(G, f.x, f.y, { kind: 'item', item: rollItem(G, G.rng, { ilvl: itemLevel(R), rarity }) });
    }
}

export const itemLevel = (R) => 1 + R.floor + Math.floor(R.floor / 2);

export function dropGold(G, x, y, gold) {
    let left = gold;
    const coins = Math.min(5, Math.max(1, Math.round(gold / 6)));
    for (let i = 0; i < coins && left > 0; i++) {
        const v = i === coins - 1 ? left : Math.max(1, Math.round(gold / coins));
        left -= v;
        drop(G, x, y, { kind: 'gold', n: v });
    }
}

export function drop(G, x, y, d) {
    const a = G.rng() * Math.PI * 2, s = G.rng.range(1.5, 4);
    const o = { id: ++G.nextId, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, z: 0, vz: 4, t: 0, ...d };
    // never leave a drop over a chasm or inside a wall
    unstuck(G.run.map, o, 0.2);
    G.run.drops.push(o);
}

export function gainXp(G, n) {
    const M = G.meta;
    M.xp += n;
    while (M.xp >= XP.toNext(M.level)) {
        M.xp -= XP.toNext(M.level);
        M.level++;
        M.points++;
        G.events.push({ type: 'levelup', lvl: M.level });
        G.st = heroStats(M);
        if (G.p) G.p.hp = Math.min(G.st.maxHp, G.p.hp + G.st.maxHp * 0.3);
    }
}

// ------------------------------------------------------------------ foes come from here so kills can split slimes
export function makeFoe(G, kind, x, y, room, boss = false) {
    const def = boss ? BOSSES[kind] : FOES[kind];
    const m = depthMul(G.run.depth);
    const hp = Math.round(def.hp * m.hp);
    return {
        id: ++G.nextId, kind, boss, x, y, hx: x, hy: y, room, r: def.r, hp, maxHp: hp,
        st: boss ? 'sleep' : 'idle', stT: G.rng.range(0.3, 2), face: G.rng() * Math.PI * 2, aware: false,
        kx: 0, ky: 0, slow: 0, burn: 0, flash: 0, cd: G.rng.range(0.5, 1.5), tel: null, phase: 0, t2: 0, t3: 0,
        big: false, summoned: false,
    };
}

// ------------------------------------------------------------------ projectiles
export function updateShots(G, dt) {
    const R = G.run, p = G.p;
    for (const s of R.shots) {
        s.life -= dt;
        if (s.home) {
            const want = Math.atan2(p.y - s.y, p.x - s.x);
            const cur = Math.atan2(s.vy, s.vx);
            const sp = Math.hypot(s.vx, s.vy);
            const na = cur + Math.max(-s.home * dt, Math.min(s.home * dt, angDiff(want, cur)));
            s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
        }
        const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
        const t = tileAt(R.map, nx, ny);
        if (t === T.WALL || t === T.BLOCK || t === T.GATE) {
            s.life = 0;
            // a spell smashes the pot or crate it hits (a pillar just stops it)
            if (s.from !== 'e' && t === T.BLOCK) {
                const k = R.map.props.findIndex((pr) => pr.hp && (pr.x | 0) === (nx | 0) && (pr.y | 0) === (ny | 0));
                if (k >= 0) breakProp(G, k);
            }
            if (s.el === 'fire') fireBurst(G, s);
            G.events.push({ type: 'fizzle', x: s.x, y: s.y, el: s.el || s.kind });
            continue;
        }
        s.x = nx; s.y = ny;
        if (s.from === 'e') {
            if (Math.hypot(p.x - s.x, p.y - s.y) < s.r + PLAYER.radius && !p.air && p.inv <= 0) {
                hurtPlayer(G, s.dmg, s, null);
                s.life = 0;
            }
        } else {
            for (const f of R.foes) {
                if (f.hp <= 0 || s.hit.includes(f.id)) continue;
                if (Math.hypot(f.x - s.x, f.y - s.y) < s.r + f.r) {
                    if (!tangible(G, f)) continue;
                    s.hit.push(f.id);
                    const ang = Math.atan2(s.vy, s.vx);
                    hitFoe(G, f, s.dmg, { el: s.el, ang, knock: 2.5 });
                    if (s.el === 'spark') chainZap(G, f, s.dmg * 0.7, SPELLS.spark.chain);
                    if (s.el === 'fire') fireBurst(G, s, f.id);
                    if (s.pierce > 0) s.pierce--; else { s.life = 0; break; }
                }
            }
            // a player spell also pops foes' orbs
            for (const o of R.shots) if (o.from === 'e' && o.kind === 'orb' && o.life > 0 && Math.hypot(o.x - s.x, o.y - s.y) < o.r + s.r) { o.life = 0; G.events.push({ type: 'fizzle', x: o.x, y: o.y, el: 'orb' }); }
        }
    }
    R.shots = R.shots.filter((s) => s.life > 0);
}

/** Smash the breakable prop at index k of the floor's props (a pot or a crate): it may drop gold or a potion. */
export function breakProp(G, k) {
    const R = G.run, pr = R.map.props[k];
    R.map.props.splice(k, 1);
    R.map.tiles[idx(pr.x | 0, pr.y | 0)] = T.FLOOR;
    G.events.push({ type: 'break', x: pr.x, y: pr.y, kind: pr.kind });
    if (G.rng() < 0.7) dropGold(G, pr.x, pr.y, G.rng.int(1, 4) * R.depth);
    if (G.rng() < 0.08) drop(G, pr.x, pr.y, { kind: 'potion', potion: 'red' });
}

function fireBurst(G, s, skip = null) {
    G.events.push({ type: 'burst', x: s.x, y: s.y, r: 1.1 });
    // the blast smashes pots and crates around it too
    const props = G.run.map.props;
    for (let k = props.length - 1; k >= 0; k--) if (props[k].hp && Math.hypot(props[k].x - s.x, props[k].y - s.y) < 1.1 + 0.4) breakProp(G, k);
    for (const f of G.run.foes) {
        if (f.hp <= 0 || f.id === skip) continue;
        if (Math.hypot(f.x - s.x, f.y - s.y) < 1.1 + f.r) hitFoe(G, f, s.dmg * 0.5, { el: 'fire', noCrit: true, ang: Math.atan2(f.y - s.y, f.x - s.x), knock: 2 });
    }
}

export function shoot(G, o) {
    G.run.shots.push({ id: ++G.nextId, r: 0.22, life: 3, pierce: 0, hit: [], home: 0, ...o });
}

/** Burning and chill tick on foes; returns nothing. */
export function foeStatus(G, f, dt) {
    if (f.burn > 0) {
        f.burn -= dt;
        f.burnAcc = (f.burnAcc || 0) + dt;
        if (f.burnAcc >= 0.5) {
            f.burnAcc = 0;
            if (tangible(G, f)) hitFoe(G, f, Math.max(1, G.st.sdmg * G.st.spellMul * 0.25), { noCrit: true, el: 'burn' });
        }
    }
    if (f.slow > 0) f.slow -= dt;
    if (f.flash > 0) f.flash -= dt;
}

export { blocked };
