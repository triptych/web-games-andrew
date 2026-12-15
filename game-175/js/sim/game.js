// MIDWAY MORTIS — the simulation. Pure: no DOM, no rendering, no Math.random, no clock.
// The view reads G and drains G.events; the UI, the bot and the tests drive it through step(), startWave(),
// learn() and retryWave().
//
// The top of the field is a coin pusher: the Ringmaster's machine drops creeps (and now and then a prize or a
// ticket) onto a tray, a shelf sweeps back and forth pushing the pile forward, and whatever is shoved over the lip
// falls into the arena. Creeps sprout legs and chase the player; tickets and prizes land as pickups. Creeps can be
// shot while they are still on the tray: they turn into tickets there and ride the pusher out.

import {
    FIELD, MACHINE_Y, LIP, TRAY, SHELF, ARENA, PLAYER, TRAY_OBJ, PICKUP, FOES, FOE_HP_GROWTH, TIX_RATE, CROWD, WAVES, SOULS_PER_WAVE,
    SOULS_TOTAL, BLEAK, PRIZES, PRIZE_EVERY, TAUNT,
} from '../config.js';
import { makeRng } from '../rng.js';
import { stats, canLearn, SKILL } from './skills.js';
import { WAVE_INTRO, TAUNTS, BARBS, ZOLA } from '../story.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

// ===================================================================== setup

export function newGame(seed = 1) {
    const G = {
        v: 1, seed, rng: makeRng(seed),
        t: 0, phase: 'intro', wave: 0,
        tickets: 0, owned: [], souls: 0, kills: 0, retries: 0, best: 0,
        st: stats([]),
        player: newPlayer(),
        shelf: { s: SHELF.min, t: 0 },
        tray: [], foes: [], bul: [], ebul: [], items: [],
        spawn: null, boss: null, endT: 0,
        spill: [], jackT: 0,
        tauntT: 10, sayCd: 0, lowSaid: false,
        magnetT: 0,
        nextId: 1,
        ckpt: null,
        events: [],
    };
    for (let i = 0; i < TRAY_OBJ.startTickets; i++) addTray(G, 'ticket', G.rng.range(TRAY.x0 + 0.5, TRAY.x1 - 0.5), G.rng.range(SHELF.max + 0.6, LIP - 0.6), { val: 1 });
    for (let i = 0; i < TRAY_OBJ.startPrizes; i++) addTray(G, 'prize', G.rng.range(TRAY.x0 + 1, TRAY.x1 - 1), G.rng.range(SHELF.max + 0.6, LIP - 1), { prize: i ? 'magnet' : 'candy' });
    settleTray(G, 40);
    return G;
}

function newPlayer() {
    return {
        x: FIELD.w / 2, y: FIELD.h - 4, vx: 0, vy: 0, fx: 0, fy: -1,
        hp: 100, inv: 0, dash: 0, dashCd: 0, revives: 0,
        cd: { pop: 0.3, rings: 0.5, fire: 1, hammer: 1.5, bolt: 3 }, pinA: 0,
    };
}

const id = (G) => G.nextId++;

function addTray(G, kind, x, y, extra = {}) {
    const r = kind === 'ticket' ? TRAY_OBJ.ticketR : kind === 'prize' ? TRAY_OBJ.prizeR : FOES[extra.type].r;
    const o = { id: id(G), kind, x, y, r, ...extra };
    G.tray.push(o);
    return o;
}

const hpScale = (G) => 1 + FOE_HP_GROWTH * G.wave;

function trayCreep(G, type, x) {
    const d = FOES[type];
    const hp = Math.round(d.hp * hpScale(G));
    return addTray(G, 'creep', x, MACHINE_Y + 0.3, { type, hp, max: hp, drop: 0.35 });
}

// ===================================================================== waves

/** Start the next show (G.wave). Saves a checkpoint first so a lost show can be replayed from here. */
export function startWave(G) {
    G.ckpt = snapshot(G);
    begin(G);
}

/** Replay the current show from its checkpoint, with the tickets and skills you had when it began. */
export function retryWave(G) {
    if (!G.ckpt) return;
    // half of the tickets picked up in the lost attempt are kept: a retry is never a total loss
    const kept = Math.max(0, Math.floor((G.tickets - G.ckpt.tickets) / 2));
    restore(G, G.ckpt);
    G.tickets += kept;
    G.retries++;
    G.events.push({ type: 'retry', kept });
    begin(G, true);
}

function snapshot(G) {
    return JSON.parse(JSON.stringify({ wave: G.wave, tickets: G.tickets, owned: G.owned, souls: G.souls, tray: G.tray, kills: G.kills }));
}
function restore(G, c) {
    const d = JSON.parse(JSON.stringify(c));
    Object.assign(G, { wave: d.wave, tickets: d.tickets, owned: d.owned, souls: d.souls, tray: d.tray, kills: d.kills });
    G.st = stats(G.owned);
}

function begin(G, retry = false) {
    const def = WAVES[G.wave];
    G.phase = 'wave';
    G.st = stats(G.owned);
    const p = G.player = newPlayer();
    p.hp = G.st.maxHp;
    p.revives = G.st.revive;
    G.foes = []; G.bul = []; G.ebul = []; G.items = [];
    G.boss = null; G.endT = 0; G.magnetT = 0; G.spill = []; G.jackT = 0;
    G.waveT = 0;
    G.spawn = {
        left: Math.round(def.secs / def.every), t: 2.2, n: 0, total: Math.round(def.secs / def.every),
        prizeT: PRIZE_EVERY * 0.6, boss: def.boss || null, bossT: def.boss === 'bleak' ? 3.5 : 6,
    };
    G.tauntT = G.rng.range(TAUNT.every[0], TAUNT.every[1]);
    G.sayCd = 0; G.lowSaid = false;
    G.events.push({ type: 'wavestart', n: G.wave + 1, name: def.name, boss: def.boss || null });
    say(G, retry ? ZOLA.retry.vo : WAVE_INTRO[G.wave].vo, true);
}

/** Learn a skill in the shop. Returns '' on success or the reason it can't be learned. */
export function learn(G, skillId) {
    if (G.phase !== 'shop') return 'not now';
    const why = canLearn(G.owned, Math.floor(G.tickets + 1e-6), skillId);
    if (why) return why;
    G.tickets -= SKILL[skillId].cost;
    G.owned.push(skillId);
    G.st = stats(G.owned);
    G.events.push({ type: 'learn', id: skillId });
    return '';
}

function say(G, vo, force = false) {
    if (!force && G.sayCd > 0) return;
    G.sayCd = TAUNT.gap;
    G.events.push({ type: 'say', vo });
}

// ===================================================================== step

/** Advance one fixed step. inp = { x, y, a }: x and y in [-1, 1] (y down), a = dodge pressed since the last step. */
export function step(G, inp, dt) {
    if (G.phase !== 'wave') return;
    G.t += dt;
    G.waveT += dt;
    G.sayCd -= dt;
    G.jackT -= dt;
    stepShelf(G, dt);
    stepMachine(G, dt);
    stepTray(G, dt);
    if (G.phase !== 'wave') return;
    stepPlayer(G, inp, dt);
    stepWeapons(G, dt);
    stepBullets(G, dt);
    stepFoes(G, dt);
    stepEnemyShots(G, dt);
    if (G.boss) stepBoss(G, dt);
    stepItems(G, dt);
    stepTaunts(G, dt);
    checkEnd(G, dt);
}

// --------------------------------------------------------------------- the pusher
export const shelfAt = (t) => SHELF.min + (SHELF.max - SHELF.min) * (0.5 - 0.5 * Math.cos((TAU * t) / SHELF.period));

function stepShelf(G, dt) {
    G.shelf.t += dt;
    G.shelf.s = shelfAt(G.shelf.t);
}

function stepMachine(G, dt) {
    const sp = G.spawn;
    const def = WAVES[G.wave];
    sp.t -= dt;
    sp.prizeT -= dt;
    if (sp.boss) {
        sp.bossT -= dt;
        if (sp.bossT <= 0) {
            if (sp.boss === 'teddy') { trayCreep(G, 'teddy', FIELD.w / 2); G.events.push({ type: 'drop', x: FIELD.w / 2, big: true }); }
            else if (sp.boss === 'bleak') summonBleak(G);
            sp.boss = null;
        }
    }
    const bleakAlive = G.boss && G.boss.kind === 'bleak';
    if (sp.left <= 0 && !bleakAlive) return;
    if (sp.t > 0) return;
    // a crowded arena holds the machine back: a show gets longer, never unwinnable
    if (G.foes.length >= CROWD.base + CROWD.perWave * G.wave) { sp.t = 0.4; return; }
    const prog = sp.total ? sp.n / sp.total : 1;
    let every = def.every * (1 - 0.25 * Math.min(1, prog));
    if (bleakAlive && G.boss.ph >= 2) every *= 0.55;
    if (bleakAlive && G.boss.st === 'enter') every = 3;
    sp.t = every;
    if (sp.left > 0) sp.left--;
    sp.n++;
    const x = G.rng.range(TRAY.x0 + 1.2, TRAY.x1 - 1.2);
    const n = Math.round(def.n[0] + (def.n[1] - def.n[0]) * Math.min(1, prog));
    let type = 'plush';
    for (let k = 0; k < n; k++) {
        type = pickWeighted(G, def.mix);
        const group = FOES[type].group || 1;
        const cx = x + (k - (n - 1) / 2) * 1.3;
        for (let i = 0; i < group; i++) trayCreep(G, type, clamp(cx + (i - (group - 1) / 2) * 0.6, TRAY.x0 + 0.5, TRAY.x1 - 0.5));
    }
    G.events.push({ type: 'drop', x, kind: type, n });
    if (G.rng() < 0.3) addTray(G, 'ticket', clamp(x + G.rng.range(-1.5, 1.5), TRAY.x0 + 0.5, TRAY.x1 - 0.5), MACHINE_Y + 0.4, { val: 1, drop: 0.35 });
    if (sp.prizeT <= 0) {
        sp.prizeT = PRIZE_EVERY;
        const kinds = Object.keys(PRIZES);
        addTray(G, 'prize', G.rng.range(TRAY.x0 + 1, TRAY.x1 - 1), MACHINE_Y + 0.4, { prize: kinds[G.rng.int(0, kinds.length - 1)], drop: 0.35 });
    }
}

function pickWeighted(G, mix) {
    const keys = Object.keys(mix);
    let sum = 0;
    for (const k of keys) sum += mix[k];
    let r = G.rng() * sum;
    for (const k of keys) { r -= mix[k]; if (r <= 0) return k; }
    return keys[keys.length - 1];
}

/** Push things apart, keep them on the tray, in front of the shelf. */
function settleTray(G, iters = 2) {
    const T = G.tray, s = G.shelf.s;
    for (let it = 0; it < iters; it++) {
        for (let i = 0; i < T.length; i++) {
            const a = T[i];
            for (let j = i + 1; j < T.length; j++) {
                const b = T[j];
                const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
                const d2 = dx * dx + dy * dy;
                if (d2 >= rr * rr) continue;
                const d = Math.sqrt(d2) || 0.001;
                const push = (rr - d) / 2;
                const nx = d2 ? dx / d : 0, ny = d2 ? dy / d : 1;
                // the pile settles forward: the one nearer the lip takes more of the shove
                const fa = a.y > b.y ? 1.3 : 0.7, fb = 2 - fa;
                a.x -= nx * push * fa; a.y -= ny * push * fa;
                b.x += nx * push * fb; b.y += ny * push * fb;
            }
        }
        for (const o of T) {
            if (o.drop > 0) continue;
            if (o.y - o.r < s) o.y = s + o.r;
            o.x = clamp(o.x, TRAY.x0 + o.r, TRAY.x1 - o.r);
        }
    }
}

function stepTray(G, dt) {
    const crawl = TRAY_OBJ.crawl * (1 + G.wave * 0.04);
    for (const o of G.tray) {
        if (o.drop > 0) {
            // falling out of the machine's chute onto the shelf
            o.drop -= dt;
            if (o.drop <= 0) { o.y = Math.max(o.y, G.shelf.s + o.r); G.events.push({ type: 'land', x: o.x, kind: o.kind }); }
            continue;
        }
        if (o.kind === 'creep') o.y += crawl * dt;
        if (o.kick) { o.y -= o.kick * dt; o.kick = Math.max(0, o.kick - 6 * dt); }
    }
    settleTray(G, 2);
    for (let i = G.tray.length - 1; i >= 0; i--) {
        const o = G.tray[i];
        if (o.drop > 0 || o.y < LIP) continue;
        G.tray.splice(i, 1);
        fallOff(G, o);
    }
    // jackpot: a burst of tickets spilling at once
    G.spill = G.spill.filter((t) => G.t - t < TRAY_OBJ.jackpot.span);
    if (G.spill.length >= TRAY_OBJ.jackpot.n && G.jackT <= 0) {
        G.jackT = 7;
        G.spill.length = 0;
        for (let i = 0; i < TRAY_OBJ.jackpot.bonus; i++) dropItem(G, 'ticket', G.rng.range(3, FIELD.w - 3), LIP + 0.4, { val: 1, spray: true });
        G.events.push({ type: 'jackpot', n: TRAY_OBJ.jackpot.bonus });
        say(G, BARBS.jackpot.vo);
    }
}

function fallOff(G, o) {
    G.events.push({ type: 'fall', x: o.x, kind: o.kind, foe: o.type || null });
    if (o.kind === 'creep') {
        const d = FOES[o.type];
        G.foes.push({
            id: o.id, type: o.type, x: o.x, y: LIP + 0.5, r: d.r, hp: o.hp, max: o.max,
            kx: 0, ky: 0.5, vx: 0, vy: 0, slow: 0, sprout: 0.45, pinT: 0, ct: 1 + G.rng() * 1.5, st: 'walk', st_t: 0,
            dir: 0, flash: 0, boss: !!d.boss, ph: G.rng() * TAU,
        });
        G.events.push({ type: 'sprout', x: o.x, y: LIP + 0.5, foe: o.type, boss: !!d.boss });
    } else if (o.kind === 'ticket') {
        const n = Math.max(1, Math.round(o.val));
        for (let i = 0; i < n; i++) dropItem(G, 'ticket', o.x + (i - (n - 1) / 2) * 0.3, LIP + 0.2, { val: 1 });
        G.spill.push(G.t);
    } else if (o.kind === 'prize') {
        dropItem(G, o.prize, o.x, LIP + 0.2, {});
    }
}

/** A pickup bouncing into the arena. */
function dropItem(G, kind, x, y, { val = 1, spray = false } = {}) {
    const a = spray ? G.rng.range(0.3, Math.PI - 0.3) : G.rng.range(1.2, 1.95);
    const sp = spray ? G.rng.range(3, 8) : G.rng.range(2.5, 4.5);
    G.items.push({ id: id(G), kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, h: 0.6, vh: G.rng.range(2, 4), val, age: 0, pull: 0 });
}

// --------------------------------------------------------------------- the player
function stepPlayer(G, inp, dt) {
    const p = G.player, st = G.st;
    p.inv = Math.max(0, p.inv - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    const len = Math.hypot(inp.x, inp.y);
    let mx = 0, my = 0;
    if (len > 0.05) { const k = len > 1 ? 1 / len : 1; mx = inp.x * k; my = inp.y * k; p.fx = mx / (Math.hypot(mx, my) || 1); p.fy = my / (Math.hypot(mx, my) || 1); }
    if (inp.a && p.dashCd <= 0) {
        p.dash = PLAYER.dash.time;
        p.dashCd = st.dashCd;
        p.inv = Math.max(p.inv, PLAYER.dash.time + 0.08);
        if (len < 0.05) { mx = p.fx; my = p.fy; }
        p.dvx = (len < 0.05 ? p.fx : mx / (Math.hypot(mx, my) || 1));
        p.dvy = (len < 0.05 ? p.fy : my / (Math.hypot(mx, my) || 1));
        G.events.push({ type: 'dash', x: p.x, y: p.y });
    }
    if (p.dash > 0) {
        p.dash -= dt;
        p.vx = p.dvx * st.speed * PLAYER.dash.mult;
        p.vy = p.dvy * st.speed * PLAYER.dash.mult;
    } else {
        p.vx = mx * st.speed;
        p.vy = my * st.speed;
    }
    p.x = clamp(p.x + p.vx * dt, ARENA.pad, FIELD.w - ARENA.pad);
    p.y = clamp(p.y + p.vy * dt, ARENA.top, FIELD.h - ARENA.pad);
    if (st.regen && p.hp < st.maxHp) p.hp = Math.min(st.maxHp, p.hp + st.regen * dt);
    p.pinA += st.pins.spin * dt;
}

export function hurtPlayer(G, dmg, src = 'foe') {
    const p = G.player;
    if (p.inv > 0 || G.phase !== 'wave') return false;
    const d = Math.round(dmg * (1 - G.st.armor));
    p.hp -= d;
    p.inv = PLAYER.iframes;
    G.events.push({ type: 'hurt', dmg: d, x: p.x, y: p.y, src });
    if (p.hp <= 0) {
        if (p.revives > 0) {
            p.revives--;
            p.hp = Math.round(G.st.maxHp / 2);
            p.inv = 2.2;
            G.events.push({ type: 'revive', x: p.x, y: p.y });
            return true;
        }
        p.hp = 0;
        G.phase = 'dead';
        G.events.push({ type: 'dead', wave: G.wave + 1 });
        say(G, BARBS.death.vo, true);
        return true;
    }
    if (!G.lowSaid && p.hp < G.st.maxHp * 0.3) { G.lowSaid = true; say(G, BARBS.low.vo); }
    else if (G.rng() < 0.12) say(G, BARBS.hurt.vo);
    return true;
}

// --------------------------------------------------------------------- targets and damage

/** Everything the player's weapons can hit: arena creeps, creeps still on the tray, and the Ringmaster. */
/** A tray creep can be hit only once it pokes out from under the glass. */
export const exposed = (o) => o.kind === 'creep' && !(o.drop > 0) && o.y + o.r > TRAY.open && !FOES[o.type].boss;

// Creeps that are already walking come first; the ones still on the tray are shot only when nothing walking is
// in range.
function nearestTarget(G, x, y, range) {
    let best = null, bd = range * range;
    for (const f of G.foes) { const d = dist2(x, y, f.x, f.y); if (d < bd) { bd = d; best = f; } }
    const b = G.boss;
    if (b && b.st !== 'enter') { const d = dist2(x, y, b.x, b.y); if (d < bd) { bd = d; best = b; } }
    if (best) return best;
    for (const o of G.tray) { if (!exposed(o)) continue; const d = dist2(x, y, o.x, o.y); if (d < bd) { bd = d; best = o; } }
    return best;
}

function dmgRoll(G, base) {
    let d = base * G.st.dmgMul;
    const crit = G.st.crit > 0 && G.rng() < G.st.crit;
    if (crit) d *= 2;
    return { d: Math.round(d), crit };
}

/** Damage a creep (arena or tray) or the boss. kb: knockback away from (sx, sy). */
function hurt(G, t, base, sx, sy, kb = 0, src = 'cork') {
    if (t.hp <= 0) return;
    if (t === G.boss) { hurtBoss(G, base, src); return; }
    const { d, crit } = dmgRoll(G, base);
    t.hp -= d;
    t.flash = 0.12;
    G.events.push({ type: 'hit', x: t.x, y: t.y, dmg: d, crit, src, tray: t.kind === 'creep' });
    if (kb) {
        const dx = t.x - sx, dy = t.y - sy, l = Math.hypot(dx, dy) || 1;
        const k = t.boss ? kb * 0.15 : kb;
        if (t.kind === 'creep') t.kick = (t.kick || 0) + k * 0.6;   // a cork shoves a tray creep back up the tray
        else { t.kx += (dx / l) * k; t.ky += (dy / l) * k; }
    }
    if (t.hp <= 0) {
        if (t.kind === 'creep') killTray(G, t);
        else killFoe(G, t);
    }
}

function killFoe(G, f) {
    const i = G.foes.indexOf(f);
    if (i >= 0) G.foes.splice(i, 1);
    const d = FOES[f.type];
    G.kills++;
    const raw = d.tix * TIX_RATE;
    const n = Math.floor(raw) + (G.rng() < raw % 1 ? 1 : 0);
    for (let k = 0; k < Math.min(n, 14); k++) dropItem(G, 'ticket', f.x, f.y, { val: n > 14 ? n / 14 : 1, spray: true });
    G.events.push({ type: 'kill', x: f.x, y: f.y, foe: f.type, big: !!d.boss || d.r >= 0.7 });
    if (f.type === 'teddy') {
        G.events.push({ type: 'bossdown', boss: 'teddy', x: f.x, y: f.y });
        say(G, BARBS.bossTeddy.vo, true);
    }
}

function killTray(G, o) {
    const i = G.tray.indexOf(o);
    if (i >= 0) G.tray.splice(i, 1);
    const d = FOES[o.type];
    G.kills++;
    // the creep bursts into a ticket that rides the pusher out
    addTray(G, 'ticket', o.x, o.y, { val: Math.max(1, Math.round(d.tix * TIX_RATE)) });
    G.events.push({ type: 'kill', x: o.x, y: o.y, foe: o.type, tray: true, big: !!d.boss });
    if (o.type === 'teddy') {
        G.events.push({ type: 'bossdown', boss: 'teddy', x: o.x, y: o.y });
        say(G, BARBS.bossTeddy.vo, true);
    }
}

// --------------------------------------------------------------------- weapons
function stepWeapons(G, dt) {
    const p = G.player, st = G.st, cd = p.cd;
    for (const k in cd) cd[k] -= dt;

    // popgun
    if (cd.pop <= 0) {
        const t = nearestTarget(G, p.x, p.y, st.pop.range);
        if (t) {
            cd.pop = st.pop.cd;
            const a = Math.atan2(t.y - p.y, t.x - p.x);
            for (let i = 0; i < st.pop.shots; i++) {
                const off = (i - (st.pop.shots - 1) / 2) * 0.13;
                G.bul.push({ kind: 'cork', x: p.x, y: p.y, vx: Math.cos(a + off) * st.pop.spd, vy: Math.sin(a + off) * st.pop.spd, dmg: st.pop.dmg, pierce: st.pop.pierce, life: st.pop.range / st.pop.spd + 0.1, hit: [] });
            }
            G.events.push({ type: 'shoot', x: p.x, y: p.y, a, n: st.pop.shots });
        } else cd.pop = 0.1;
    }

    // ring toss
    if (st.rings.n > 0 && cd.rings <= 0) {
        const t = nearestTarget(G, p.x, p.y, st.rings.range + 2);
        if (t) {
            cd.rings = st.rings.cd;
            const a0 = Math.atan2(t.y - p.y, t.x - p.x);
            for (let i = 0; i < st.rings.n; i++) {
                const a = a0 + (i * TAU) / st.rings.n;
                G.bul.push({ kind: 'ring', x: p.x, y: p.y, vx: Math.cos(a) * st.rings.spd, vy: Math.sin(a) * st.rings.spd, dmg: st.rings.dmg, r: st.rings.size, out: st.rings.range, back: false, life: 3, hit: [] });
            }
            G.events.push({ type: 'ring', x: p.x, y: p.y });
        } else cd.rings = 0.15;
    }

    // juggling pins
    if (st.pins.n > 0) {
        for (const f of G.foes) f.pinT -= dt;
        for (let i = 0; i < st.pins.n; i++) {
            const a = p.pinA + (i * TAU) / st.pins.n;
            const px = p.x + Math.cos(a) * st.pins.r, py = p.y + Math.sin(a) * st.pins.r;
            for (let j = G.foes.length - 1; j >= 0; j--) {
                const f = G.foes[j];
                if (!f || f.pinT > 0) continue;
                if (dist2(px, py, f.x, f.y) < (f.r + 0.35) ** 2) { f.pinT = st.pins.tick; hurt(G, f, st.pins.dmg, p.x, p.y, 2.2, 'pin'); }
            }
            const b = G.boss;
            if (b && b.st !== 'enter' && (b.pinT = (b.pinT || 0) - dt / st.pins.n) <= 0 && dist2(px, py, b.x, b.y) < (b.r + 0.35) ** 2) { b.pinT = st.pins.tick; hurtBoss(G, st.pins.dmg, 'pin'); }
        }
    }

    // cotton candy cloud
    if (st.cloud.on) {
        const r2 = st.cloud.r ** 2;
        for (let j = G.foes.length - 1; j >= 0; j--) {
            const f = G.foes[j];
            if (dist2(p.x, p.y, f.x, f.y) < r2) {
                f.slow = st.cloud.slow;
                f.cloudAcc = (f.cloudAcc || 0) + st.cloud.dps * dt;
                if (f.cloudAcc >= 4) { const n = Math.floor(f.cloudAcc); f.cloudAcc -= n; hurt(G, f, n, p.x, p.y, 0, 'cloud'); }
            }
        }
    }

    // fire breather: a cone the way you face
    if (st.fire.on && cd.fire <= 0) {
        const t = nearestTarget(G, p.x, p.y, st.fire.range);
        if (t) {
            cd.fire = st.fire.cd;
            const moving = Math.hypot(p.vx, p.vy) > 0.5;
            const a = moving ? Math.atan2(p.fy, p.fx) : Math.atan2(t.y - p.y, t.x - p.x);
            G.events.push({ type: 'fire', x: p.x, y: p.y, a, range: st.fire.range, arc: st.fire.arc });
            const inCone = (o) => {
                const d = Math.hypot(o.x - p.x, o.y - p.y);
                if (d > st.fire.range + (o.r || 0)) return false;
                let da = Math.atan2(o.y - p.y, o.x - p.x) - a;
                da = Math.atan2(Math.sin(da), Math.cos(da));
                return Math.abs(da) < st.fire.arc / 2 || d < 0.9;
            };
            for (const f of [...G.foes]) if (inCone(f)) hurt(G, f, st.fire.dmg, p.x, p.y, 3, 'fire');
            for (const o of [...G.tray]) if (exposed(o) && inCone(o)) hurt(G, o, st.fire.dmg, p.x, p.y, 3, 'fire');
            if (G.boss && G.boss.st !== 'enter' && inCone(G.boss)) hurtBoss(G, st.fire.dmg, 'fire');
        } else cd.fire = 0.2;
    }

    // high striker: a shockwave when something gets close
    if (st.hammer.on && cd.hammer <= 0) {
        const near = G.foes.some((f) => dist2(p.x, p.y, f.x, f.y) < (st.hammer.r * 0.75) ** 2) || (G.boss && G.boss.st !== 'enter' && dist2(p.x, p.y, G.boss.x, G.boss.y) < st.hammer.r ** 2);
        if (near) {
            cd.hammer = st.hammer.cd;
            G.events.push({ type: 'slam', x: p.x, y: p.y, r: st.hammer.r });
            for (const f of [...G.foes]) if (dist2(p.x, p.y, f.x, f.y) < (st.hammer.r + f.r) ** 2) hurt(G, f, st.hammer.dmg, p.x, p.y, st.hammer.kb, 'hammer');
            if (G.boss && dist2(p.x, p.y, G.boss.x, G.boss.y) < (st.hammer.r + G.boss.r) ** 2) hurtBoss(G, st.hammer.dmg, 'hammer');
        } else cd.hammer = 0.1;
    }

    // crystal ball: lightning on the creeps nearest the lip
    if (st.bolt.on && cd.bolt <= 0) {
        const creeps = G.tray.filter((o) => o.kind === 'creep' && !(o.drop > 0)).sort((a, b) => b.y - a.y).slice(0, st.bolt.n);
        if (creeps.length) {
            cd.bolt = st.bolt.cd;
            G.events.push({ type: 'zap', pts: creeps.map((o) => ({ x: o.x, y: o.y })) });
            for (const o of creeps) hurt(G, o, st.bolt.dmg, o.x, o.y - 1, 0, 'zap');
        } else cd.bolt = 0.5;
    }
}

function stepBullets(G, dt) {
    const p = G.player;
    for (let i = G.bul.length - 1; i >= 0; i--) {
        const b = G.bul[i];
        b.life -= dt;
        if (b.kind === 'ring') {
            if (!b.back) {
                b.out -= Math.hypot(b.vx, b.vy) * dt;
                if (b.out <= 0) { b.back = true; b.hit.length = 0; }
            } else {
                const dx = p.x - b.x, dy = p.y - b.y, l = Math.hypot(dx, dy) || 1;
                const sp = G.st.rings.spd * 1.25;
                b.vx = (dx / l) * sp; b.vy = (dy / l) * sp;
                if (l < 0.6) { G.bul.splice(i, 1); continue; }
            }
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.life <= 0 || b.x < -1 || b.x > FIELD.w + 1 || b.y < MACHINE_Y - 0.5 || b.y > FIELD.h + 1) { G.bul.splice(i, 1); continue; }
        const br = b.kind === 'ring' ? b.r : 0.18;
        let dead = false;
        const tryHit = (t) => {
            if (dead || b.hit.includes(t.id)) return;
            if (dist2(b.x, b.y, t.x, t.y) > (br + t.r) ** 2) return;
            b.hit.push(t.id);
            hurt(G, t, b.dmg, b.x - b.vx * 0.05, b.y - b.vy * 0.05, b.kind === 'cork' ? 1.6 : 1.2, b.kind);
            if (b.kind === 'cork') { if (b.pierce-- <= 0) dead = true; }
        };
        for (let j = G.foes.length - 1; j >= 0 && !dead; j--) if (G.foes[j]) tryHit(G.foes[j]);
        if (!dead && b.y < LIP + 0.5) for (let j = G.tray.length - 1; j >= 0 && !dead; j--) { const o = G.tray[j]; if (o && exposed(o)) tryHit(o); }
        // the glass over the back of the tray stops corks (rings bounce back)
        if (!dead && b.y < TRAY.open && b.x > TRAY.x0 - 0.3 && b.x < TRAY.x1 + 0.3 && !(G.boss && b.hit.includes(-1))) {
            if (b.kind === 'cork') { dead = true; G.events.push({ type: 'glass', x: b.x, y: TRAY.open }); }
            else if (!b.back) { b.back = true; b.hit.length = 0; }
        }
        if (!dead && G.boss && G.boss.st !== 'enter' && !b.hit.includes(-1) && dist2(b.x, b.y, G.boss.x, G.boss.y) < (br + G.boss.r) ** 2) {
            b.hit.push(-1);
            hurtBoss(G, b.dmg, b.kind);
            if (b.kind === 'cork' && b.pierce-- <= 0) dead = true;
        }
        if (dead) G.bul.splice(i, 1);
        if (G.phase !== 'wave') return;
    }
}

// --------------------------------------------------------------------- creeps in the arena
const grid = new Map();
function separate(G) {
    grid.clear();
    const C = 1.6;
    for (const f of G.foes) {
        const k = Math.floor(f.x / C) + Math.floor(f.y / C) * 64;
        let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(f);
    }
    for (const f of G.foes) {
        const cx = Math.floor(f.x / C), cy = Math.floor(f.y / C);
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
            const a = grid.get(cx + ox + (cy + oy) * 64);
            if (!a) continue;
            for (const g of a) {
                if (g.id <= f.id) continue;
                const dx = g.x - f.x, dy = g.y - f.y, rr = (f.r + g.r) * 0.9;
                const d2 = dx * dx + dy * dy;
                if (d2 >= rr * rr || d2 === 0) continue;
                const d = Math.sqrt(d2), push = (rr - d) * 0.5;
                const wf = f.boss ? 0.1 : g.boss ? 1.9 : 1, wg = 2 - wf;
                f.x -= (dx / d) * push * wf * 0.5; f.y -= (dy / d) * push * wf * 0.5;
                g.x += (dx / d) * push * wg * 0.5; g.y += (dy / d) * push * wg * 0.5;
            }
        }
    }
}

function stepFoes(G, dt) {
    const p = G.player;
    for (let i = G.foes.length - 1; i >= 0; i--) {
        const f = G.foes[i];
        if (!f) continue;
        f.flash = Math.max(0, f.flash - dt);
        f.ph += dt;
        const slowK = 1 - (f.slow || 0);
        f.slow = 0;
        if (f.sprout > 0) { f.sprout -= dt; continue; }
        const d = FOES[f.type];
        const dx = p.x - f.x, dy = p.y - f.y, l = Math.hypot(dx, dy) || 1;
        const ux = dx / l, uy = dy / l;
        let vx = 0, vy = 0;
        f.ct -= dt;
        switch (d.ai) {
            case 'chase': vx = ux * d.spd; vy = uy * d.spd; break;
            case 'wobble': {
                const w = Math.sin(f.ph * 4) * 0.8;
                vx = (ux - uy * w) * d.spd; vy = (uy + ux * w) * d.spd;
                break;
            }
            case 'charge':
                if (f.st === 'walk') {
                    vx = ux * d.spd; vy = uy * d.spd;
                    if (f.ct <= 0 && l < 10) { f.st = 'wind'; f.st_t = 0.55; f.dir = Math.atan2(dy, dx); G.events.push({ type: 'wind', x: f.x, y: f.y, foe: f.type }); }
                } else if (f.st === 'wind') {
                    f.st_t -= dt;
                    if (f.st_t <= 0) { f.st = 'dash'; f.st_t = 0.65; }
                } else {
                    f.st_t -= dt;
                    vx = Math.cos(f.dir) * 10.5; vy = Math.sin(f.dir) * 10.5;
                    if (f.st_t <= 0) { f.st = 'walk'; f.ct = 2.6 + G.rng() * 0.8; }
                }
                break;
            case 'hop':
                if (f.st === 'hop') {
                    f.st_t -= dt;
                    vx = Math.cos(f.dir) * 7.5; vy = Math.sin(f.dir) * 7.5;
                    if (f.st_t <= 0) { f.st = 'walk'; f.ct = 0.85 + G.rng() * 0.4; G.events.push({ type: 'thud', x: f.x, y: f.y }); }
                } else if (f.ct <= 0) { f.st = 'hop'; f.st_t = 0.36; f.dir = Math.atan2(dy, dx) + G.rng.range(-0.25, 0.25); }
                break;
            case 'drift': {
                f.vx += ux * 7 * dt; f.vy += uy * 7 * dt;
                const s = Math.hypot(f.vx, f.vy);
                if (s > d.spd) { f.vx *= d.spd / s; f.vy *= d.spd / s; }
                vx = f.vx; vy = f.vy;
                break;
            }
            case 'shoot':
                if (l > 6.5) { vx = ux * d.spd; vy = uy * d.spd; }
                else if (l < 4.5) { vx = -ux * d.spd; vy = -uy * d.spd; }
                else { vx = -uy * d.spd * 0.5; vy = ux * d.spd * 0.5; }
                if (f.ct <= 0) {
                    f.ct = 2.4 + G.rng() * 0.6;
                    G.ebul.push({ kind: 'orb', x: f.x, y: f.y, vx: ux * 5, vy: uy * 5, r: 0.3, dmg: d.dmg, life: 5 });
                    G.events.push({ type: 'eshoot', x: f.x, y: f.y });
                }
                break;
            case 'teddy':
                if (f.st === 'wind') {
                    f.st_t -= dt;
                    if (f.st_t <= 0) {
                        f.st = 'walk'; f.ct = 5.5;
                        G.events.push({ type: 'tslam', x: f.x, y: f.y, r: 3.4 });
                        if (dist2(p.x, p.y, f.x, f.y) < 3.4 ** 2) hurtPlayer(G, 22, 'slam');
                        if (G.phase !== 'wave') return;
                    }
                } else {
                    vx = ux * d.spd; vy = uy * d.spd;
                    if (f.ct <= 0 && l < 6) { f.st = 'wind'; f.st_t = 0.95; G.events.push({ type: 'wind', x: f.x, y: f.y, foe: 'teddy', r: 3.4 }); }
                    f.spawnT = (f.spawnT ?? 4) - dt;
                    if (f.spawnT <= 0) {
                        f.spawnT = 4.5;
                        for (let k = 0; k < 2; k++) {
                            const hp = Math.round(FOES.plush.hp * hpScale(G));
                            G.foes.push({ id: id(G), type: 'plush', x: f.x + G.rng.range(-1.5, 1.5), y: f.y + G.rng.range(-1, 1), r: FOES.plush.r, hp, max: hp, kx: 0, ky: 0, vx: 0, vy: 0, slow: 0, sprout: 0.3, pinT: 0, ct: 1, st: 'walk', st_t: 0, dir: 0, flash: 0, boss: false, ph: G.rng() * TAU });
                        }
                        G.events.push({ type: 'spawn', x: f.x, y: f.y });
                    }
                }
                break;
            default: break;
        }
        f.x += (vx * slowK + f.kx) * dt;
        f.y += (vy * slowK + f.ky) * dt;
        const damp = Math.exp(-7 * dt);
        f.kx *= damp; f.ky *= damp;
        f.x = clamp(f.x, f.r * 0.6, FIELD.w - f.r * 0.6);
        f.y = clamp(f.y, LIP + 0.3, FIELD.h - f.r * 0.6);
        if (dist2(p.x, p.y, f.x, f.y) < (f.r + PLAYER.radius) ** 2) {
            if (hurtPlayer(G, d.dmg)) { f.kx -= ux * 4; f.ky -= uy * 4; }
            if (G.phase !== 'wave') return;
        }
    }
    separate(G);
}

function stepEnemyShots(G, dt) {
    const p = G.player;
    for (let i = G.ebul.length - 1; i >= 0; i--) {
        const b = G.ebul[i];
        b.life -= dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.spin !== undefined) b.spin += dt * 10;
        if (b.life <= 0 || b.x < -1 || b.x > FIELD.w + 1 || b.y > FIELD.h + 1 || b.y < MACHINE_Y) { G.ebul.splice(i, 1); continue; }
        if (dist2(p.x, p.y, b.x, b.y) < (b.r + PLAYER.radius * 0.8) ** 2) {
            G.ebul.splice(i, 1);
            hurtPlayer(G, b.dmg, b.kind);
            if (G.phase !== 'wave') return;
        }
    }
}

// --------------------------------------------------------------------- Ringmaster Bleak
function summonBleak(G) {
    G.boss = { kind: 'bleak', id: -1, x: FIELD.w / 2, y: MACHINE_Y - 1.2, r: BLEAK.r, hp: BLEAK.hp, max: BLEAK.hp, ph: 0, st: 'enter', t: 2.6, hatT: 2, sweepT: BLEAK.sweepEvery, diveT: BLEAK.diveEvery, sweep: null, dive: null, flash: 0, a: 0 };
    G.events.push({ type: 'bossin', boss: 'bleak' });
}

function hurtBoss(G, base, src) {
    const b = G.boss;
    if (!b || b.st === 'enter' || b.hp <= 0) return;
    const { d, crit } = dmgRoll(G, base);
    b.hp -= d;
    b.flash = 0.1;
    G.events.push({ type: 'hit', x: b.x, y: b.y, dmg: d, crit, src, boss: true });
    const ratio = b.hp / b.max;
    if (b.ph < 2 && ratio < BLEAK.phases[b.ph]) {
        b.ph++;
        G.events.push({ type: 'bossphase', ph: b.ph });
        say(G, (b.ph === 1 ? BARBS.phase2 : BARBS.phase3).vo, true);
    }
    if (b.hp <= 0) {
        b.hp = 0;
        G.events.push({ type: 'bossdie', boss: 'bleak', x: b.x, y: b.y });
        say(G, BARBS.defeat.vo, true);
        G.boss = null;
        G.spawn.left = 0;
        G.endT = 3.2;
        // every creep bursts, every soul goes free
        for (const f of [...G.foes]) killFoe(G, f);
        for (const o of [...G.tray]) if (o.kind === 'creep') killTray(G, o);
        G.ebul.length = 0;
    }
}

function stepBoss(G, dt) {
    const b = G.boss, p = G.player;
    b.flash = Math.max(0, b.flash - dt);
    b.a += dt;
    if (b.st === 'enter') {
        b.t -= dt;
        b.y += (BLEAK.y - b.y) * Math.min(1, dt * 1.6);
        if (b.t <= 0) { b.st = 'fight'; G.events.push({ type: 'bossready', boss: 'bleak' }); }
        return;
    }
    if (b.dive) {
        const dv = b.dive;
        dv.t -= dt;
        if (dv.st === 'go') {
            const dx = dv.tx - b.x, dy = dv.ty - b.y, l = Math.hypot(dx, dy);
            const sp = 13 * dt;
            if (l <= sp || dv.t <= 0) { dv.st = 'back'; dv.t = 1.5; G.events.push({ type: 'thud', x: b.x, y: b.y, big: true }); }
            else { b.x += (dx / l) * sp; b.y += (dy / l) * sp; }
        } else {
            b.x += (FIELD.w / 2 - b.x) * Math.min(1, dt * 2);
            b.y += (BLEAK.y - b.y) * Math.min(1, dt * 2);
            if (dv.t <= 0) b.dive = null;
        }
    } else {
        const tx = FIELD.w / 2 + Math.sin(b.a * 0.55) * 6.5;
        b.x += (tx - b.x) * Math.min(1, dt * 1.5);
        b.y += (BLEAK.y + Math.sin(b.a * 1.3) * 0.5 - b.y) * Math.min(1, dt * 2);
    }
    // top hats
    b.hatT -= dt;
    if (b.hatT <= 0 && !b.dive) {
        b.hatT = BLEAK.hatEvery[b.ph];
        const a0 = Math.atan2(p.y - b.y, p.x - b.x);
        const n = b.ph === 0 ? 3 : 5;
        for (let i = 0; i < n; i++) {
            const a = a0 + (i - (n - 1) / 2) * 0.28;
            G.ebul.push({ kind: 'hat', x: b.x, y: b.y + 0.4, vx: Math.cos(a) * BLEAK.hatSpeed, vy: Math.sin(a) * BLEAK.hatSpeed, r: 0.38, dmg: BLEAK.hatDmg, life: 5, spin: 0 });
        }
        G.events.push({ type: 'hats', x: b.x, y: b.y });
    }
    // cane sweep across a row
    if (b.ph >= 1) {
        if (b.sweep) {
            b.sweep.t -= dt;
            if (b.sweep.t <= 0) {
                G.events.push({ type: 'sweep', y: b.sweep.y });
                if (Math.abs(p.y - b.sweep.y) < 0.95) hurtPlayer(G, BLEAK.sweepDmg, 'sweep');
                b.sweep = null;
                if (G.phase !== 'wave') return;
            }
        } else {
            b.sweepT -= dt;
            if (b.sweepT <= 0) { b.sweepT = BLEAK.sweepEvery * (b.ph >= 2 ? 0.75 : 1); b.sweep = { y: p.y, t: BLEAK.sweepWarn }; G.events.push({ type: 'sweepwarn', y: p.y }); }
        }
    }
    // dive bomb
    if (b.ph >= 2 && !b.dive) {
        b.diveT -= dt;
        if (b.diveT <= 0) { b.diveT = BLEAK.diveEvery; b.dive = { st: 'go', tx: p.x, ty: p.y, t: 1.4 }; G.events.push({ type: 'dive', x: b.x, y: b.y }); }
    }
    if (dist2(p.x, p.y, b.x, b.y) < (b.r + PLAYER.radius) ** 2) hurtPlayer(G, b.dive ? BLEAK.diveDmg : 12, 'bleak');
}

// --------------------------------------------------------------------- pickups
function stepItems(G, dt) {
    const p = G.player, st = G.st;
    G.magnetT = Math.max(0, G.magnetT - dt);
    const mr2 = st.magnet ** 2;
    for (let i = G.items.length - 1; i >= 0; i--) {
        const it = G.items[i];
        it.age += dt;
        if (it.h > 0 || it.vh > 0) {
            it.vh -= 18 * dt;
            it.h += it.vh * dt;
            if (it.h <= 0) { it.h = 0; it.vh = Math.abs(it.vh) > 2 ? -it.vh * 0.4 : 0; }
        }
        const d2 = dist2(p.x, p.y, it.x, it.y);
        if (it.age > 0.35 && (d2 < mr2 || (G.magnetT > 0 && it.kind === 'ticket') || it.pull > 0)) {
            it.pull = Math.min(1, it.pull + dt * 2.5);
            const d = Math.sqrt(d2) || 1;
            const sp = PICKUP.pullSpeed * (0.35 + it.pull);
            it.vx = ((p.x - it.x) / d) * sp; it.vy = ((p.y - it.y) / d) * sp;
        } else {
            const damp = Math.exp(-3.5 * dt);
            it.vx *= damp; it.vy *= damp;
        }
        it.x = clamp(it.x + it.vx * dt, 0.3, FIELD.w - 0.3);
        it.y = clamp(it.y + it.vy * dt, LIP + 0.2, FIELD.h - 0.3);
        if (it.age > 0.2 && dist2(p.x, p.y, it.x, it.y) < PICKUP.collect ** 2) {
            G.items.splice(i, 1);
            collect(G, it);
            if (G.phase !== 'wave') return;
        }
    }
}

function collect(G, it) {
    const p = G.player;
    if (it.kind === 'ticket') {
        G.tickets += it.val * G.st.tixMul;
        G.events.push({ type: 'ticket', x: it.x, y: it.y });
        return;
    }
    G.events.push({ type: 'prize', kind: it.kind, x: it.x, y: it.y });
    if (it.kind === 'candy') p.hp = Math.min(G.st.maxHp, p.hp + PRIZES.candy.heal);
    else if (it.kind === 'magnet') G.magnetT = 3;
    else if (it.kind === 'rocket') {
        G.events.push({ type: 'boom', x: p.x, y: p.y });
        for (const f of [...G.foes]) hurt(G, f, PRIZES.rocket.dmg, p.x, p.y, 5, 'rocket');
        if (G.boss) hurtBoss(G, PRIZES.rocket.dmg * 2, 'rocket');
    }
}

// --------------------------------------------------------------------- heckling and the end of a show
function stepTaunts(G, dt) {
    G.tauntT -= dt;
    if (G.tauntT > 0) return;
    G.tauntT = G.rng.range(TAUNT.every[0], TAUNT.every[1]);
    say(G, TAUNTS[G.rng.int(0, TAUNTS.length - 1)].vo);
}

function checkEnd(G, dt) {
    if (G.endT > 0) { G.endT -= dt; if (G.endT > 0) return; }
    const sp = G.spawn;
    if (sp.left > 0 || sp.boss || G.boss || G.foes.length) return;
    if (G.tray.some((o) => o.kind === 'creep')) return;
    // the show is over: loose tickets are swept up, souls go free
    let swept = 0;
    for (const it of G.items) if (it.kind === 'ticket') swept += it.val * G.st.tixMul;
    G.tickets += swept;
    G.items.length = 0;
    G.bul.length = 0; G.ebul.length = 0;
    const n = G.wave + 1;
    const last = n >= WAVES.length;
    const freed = last ? SOULS_TOTAL - G.souls : SOULS_PER_WAVE[G.wave];
    G.souls += freed;
    G.best = Math.max(G.best, n);
    G.events.push({ type: 'clear', n, swept: Math.round(swept), souls: freed, last });
    if (last) {
        G.phase = 'won';
        G.events.push({ type: 'won' });
        return;
    }
    if (G.wave !== 4) say(G, [BARBS.clear1, BARBS.clear2, BARBS.clear3][G.rng.int(0, 2)].vo, true);
    G.wave++;
    G.phase = 'shop';
}

// ===================================================================== save

export function serialize(G) {
    const { rng, events, st, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    G.st = stats(G.owned);
    return G;
}
