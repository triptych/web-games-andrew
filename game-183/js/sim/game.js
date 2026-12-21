// The simulation. Pure: no DOM, no rendering library, no Math.random, no clock.
// The lab is driven by commands, act(G, cmd); expeditions are real-time auto battles advanced by
// step(G, inp, dt). The view reads G and drains G.events; the tests and the bot drive both directly.

import { LAB, BATTLE, HARVEST, levelCost, levelMult, MAX_LEVEL, FIELD } from '../config.js';
import { makeRng } from '../rng.js';
import { PART_TYPES, TYPE_INFO, FAMILIES, TRAIT, tierFor, monsterName, AREAS, QUESTS, TALK } from './data.js';

export const SAVE_V = 1;

// ====================================================================== new game
export function newGame(seed = 1) {
    const G = {
        v: SAVE_V,
        seed,
        rng: makeRng(seed),
        t: 0,
        mode: 'lab',               // lab | battle | result
        goo: LAB.startGoo,
        nextUid: 1,
        parts: {},                 // uid → { uid, fam, type, lvl }
        mons: Array.from({ length: LAB.slabs }, () => ({ slots: {} })),
        unlocked: 1,               // how many areas are open
        cleared: {},               // area id → times its champion was beaten
        moon: 0,                   // after the ending, every area grows by 2 levels per moon
        quest: 0,                  // index into QUESTS of the active quest (QUESTS.length when all done)
        stats: { wins: 0, losses: 0, harvest: 0, zaps: 0, expeditions: 0, levels: 0 },
        talk: TALK.intro.map((l) => ({ ...l })),
        battle: null,
        result: null,
        over: false,               // the game never ends; the ending opens the moon levels
        ended: false,
        wildUid: 100000,
        events: [],                // { type, ... } since the last drain; never saved
    };
    // Ivy's starter crate: enough for one monster and the bones of a second
    for (const [fam, type] of [['pumpkin', 'head'], ['slime', 'torso'], ['fuzz', 'arms'], ['bone', 'legs'], ['slime', 'head'], ['pumpkin', 'torso']]) {
        addPart(G, fam, type, 1);
    }
    return G;
}

export function addPart(G, fam, type, lvl) {
    const uid = G.nextUid++;
    G.parts[uid] = { uid, fam, type, lvl };
    return G.parts[uid];
}

// ====================================================================== stats
/** One part's stats at its level. */
export function partStats(p) {
    const b = TYPE_INFO[p.type].base, m = FAMILIES[p.fam].mult, k = levelMult(p.lvl);
    return {
        hp: b.hp * m.hp * k,
        atk: b.atk * m.atk * k,
        def: b.def * (m.def ?? 1) * k,
        spd: b.spd * m.spd,
        crit: b.crit,
        dodge: b.dodge,
    };
}

/** The parts on a monster, as a list of part objects (looked up in G.parts). */
export function monParts(G, mon) {
    const out = [];
    for (const t of PART_TYPES) { const uid = mon.slots[t]; if (uid != null && G.parts[uid]) out.push(G.parts[uid]); }
    return out;
}

export const isReady = (G, mon) => mon.slots.head != null && mon.slots.torso != null && !!G.parts[mon.slots.head] && !!G.parts[mon.slots.torso];

/** Combat stats for a list of parts (a lab monster or a wild one). */
export function statsFor(parts, boost = 1) {
    const s = { hp: 10, atk: 2, def: 0, spdBonus: 0, crit: 0.03, dodge: 0.02, traits: {}, lvl: 1 };
    const count = {};
    let lv = 0;
    for (const p of parts) {
        const ps = partStats(p);
        s.hp += ps.hp; s.atk += ps.atk; s.def += ps.def; s.spdBonus += ps.spd; s.crit += ps.crit; s.dodge += ps.dodge;
        count[p.fam] = (count[p.fam] || 0) + 1;
        lv += p.lvl;
    }
    s.lvl = parts.length ? lv / parts.length : 1;
    for (const f in count) {
        const tier = tierFor(count[f]);
        if (tier) s.traits[FAMILIES[f].trait] = tier;
    }
    if (s.traits.dodge) s.dodge += TRAIT.dodge[s.traits.dodge];
    s.hp = Math.round(s.hp * boost);
    s.atk *= Math.sqrt(boost);
    s.aps = 0.7 * (1 + s.spdBonus);          // attacks per second
    s.crit = Math.min(0.5, s.crit);
    s.dodge = Math.min(0.5, s.dodge);
    s.power = Math.round(Math.sqrt(s.hp * s.atk * s.aps * (1 + s.def / 40)) * 10);
    s.familyCount = count;
    return s;
}

export const monStats = (G, mon) => statsFor(monParts(G, mon));
export const monName = (G, mon) => monsterName(G.parts[mon.slots.head], G.parts[mon.slots.torso]);

/** Where a part is worn: { m, slot } or null. */
export function wornBy(G, uid) {
    for (let m = 0; m < G.mons.length; m++) for (const t of PART_TYPES) if (G.mons[m].slots[t] === uid) return { m, slot: t };
    return null;
}

export const areaLevel = (G, i) => AREAS[i].lvl + G.moon * 2;
export const readyCount = (G) => G.mons.filter((m) => isReady(G, m)).length;

// ====================================================================== commands
/**
 * Every lab action goes through here, from the UI, the bot and the tests alike.
 * Returns true if the command did something.
 */
export function act(G, cmd) {
    const ok = doAct(G, cmd);
    if (ok) checkQuests(G);
    return ok;
}

function doAct(G, c) {
    switch (c.t) {
        case 'talk':
            if (!G.talk.length) return false;
            G.talk.shift();
            G.events.push({ type: 'talk' });
            return true;
        case 'equip': {
            if (G.mode !== 'lab') return false;
            const mon = G.mons[c.m], p = G.parts[c.uid];
            if (!mon || !p || p.type !== c.slot) return false;
            if (mon.slots[c.slot] === c.uid) return false;
            const was = wornBy(G, c.uid);
            if (was) delete G.mons[was.m].slots[was.slot];
            mon.slots[c.slot] = c.uid;
            G.events.push({ type: 'equip', m: c.m, slot: c.slot, uid: c.uid, fam: p.fam });
            return true;
        }
        case 'unequip': {
            if (G.mode !== 'lab') return false;
            const mon = G.mons[c.m];
            if (!mon || mon.slots[c.slot] == null) return false;
            delete mon.slots[c.slot];
            G.events.push({ type: 'unequip', m: c.m, slot: c.slot });
            return true;
        }
        case 'level': {
            if (G.mode !== 'lab') return false;
            const p = G.parts[c.uid];
            if (!p || p.lvl >= MAX_LEVEL) return false;
            const cost = levelCost(p.lvl);
            if (G.goo < cost) return false;
            G.goo -= cost;
            p.lvl++;
            G.stats.levels++;
            G.events.push({ type: 'level', uid: p.uid, lvl: p.lvl, fam: p.fam });
            return true;
        }
        case 'scrap': {
            if (G.mode !== 'lab') return false;
            const p = G.parts[c.uid];
            if (!p || wornBy(G, c.uid)) return false;
            delete G.parts[c.uid];
            G.goo += LAB.scrapGoo * p.lvl;
            G.events.push({ type: 'scrap', uid: c.uid, goo: LAB.scrapGoo * p.lvl });
            return true;
        }
        case 'swap': {   // reorder slabs: the first ready monster stands in front
            if (G.mode !== 'lab') return false;
            const a = c.a, b = c.b;
            if (a === b || !G.mons[a] || !G.mons[b]) return false;
            [G.mons[a], G.mons[b]] = [G.mons[b], G.mons[a]];
            G.events.push({ type: 'swap', a, b });
            return true;
        }
        case 'send': {
            if (G.mode !== 'lab' || c.area < 0 || c.area >= G.unlocked) return false;
            if (!readyCount(G)) { G.talk.push({ ...TALK.hint.noReady }); G.events.push({ type: 'noready' }); return true; }
            startExpedition(G, c.area);
            return true;
        }
        case 'retreat':
            if (G.mode !== 'battle') return false;
            endExpedition(G, 'retreat');
            return true;
        case 'done': {
            if (G.mode !== 'result') return false;
            G.mode = 'lab';
            const r = G.result;
            G.result = null;
            G.battle = null;
            if (r && !G.talk.length) {
                if (r.outcome === 'lost') G.talk.push({ ...TALK.hint.lost });
                else if (r.outcome === 'retreat') G.talk.push({ ...TALK.hint.retreat });
            }
            G.events.push({ type: 'tolab' });
            return true;
        }
    }
    return false;
}

// ====================================================================== quests
export function questDone(G, need) {
    const anyLevel = (n) => Object.values(G.parts).some((p) => p.lvl >= n);
    const anySet = (tier) => G.mons.some((m) => Object.values(monStats(G, m).traits).some((t) => t >= tier));
    if (need.startsWith('ready')) return readyCount(G) >= +need.slice(5);
    if (need.startsWith('clear_')) return !!G.cleared[need.slice(6)];
    switch (need) {
        case 'wins1': return G.stats.wins >= 1;
        case 'zaps3': return G.stats.zaps >= 3;
        case 'harvest3': return G.stats.harvest >= 3;
        case 'level2': return anyLevel(2);
        case 'level5': return anyLevel(5);
        case 'back1': return G.mons.some((m) => m.slots.back != null);
        case 'set1': return anySet(1);
        case 'set2': return anySet(2);
    }
    return false;
}

export function checkQuests(G) {
    // one pass per completed quest; stops the moment a pass makes no progress
    while (G.quest < QUESTS.length && questDone(G, QUESTS[G.quest].need)) {
        const q = QUESTS[G.quest];
        G.goo += q.goo;
        G.quest++;
        G.events.push({ type: 'quest', id: q.id, name: q.name, goo: q.goo });
        const line = TALK.quest[q.id];
        if (line) G.talk.push({ ...line, quest: q.name, goo: q.goo });
    }
}

/** The active quest, or null when they are all done. */
export const activeQuest = (G) => QUESTS[G.quest] || null;

// ====================================================================== battle
const LANES_Y = [FIELD.h * 0.42, FIELD.h * 0.62, FIELD.h * 0.82];

function laneY(i, n) {
    if (n === 1) return LANES_Y[1];
    if (n === 2) return i === 0 ? FIELD.h * 0.5 : FIELD.h * 0.76;
    return LANES_Y[i];
}

function makeUnit(G, side, lane, n, parts, extra = {}) {
    const s = statsFor(parts, extra.boost || 1);
    return {
        id: G.wildUid++,
        side, lane,
        parts: parts.map((p) => ({ uid: p.uid, fam: p.fam, type: p.type, lvl: p.lvl })),
        name: extra.name || monsterName(parts.find((p) => p.type === 'head'), parts.find((p) => p.type === 'torso')),
        mon: extra.mon ?? -1,
        champ: !!extra.champ, boss: !!extra.boss,
        scale: extra.scale || 1,
        maxHp: s.hp, hp: s.hp, atk: s.atk, def: s.def, aps: s.aps, crit: s.crit, dodge: s.dodge, traits: s.traits,
        lvl: s.lvl,
        x: side === 0 ? FIELD.w * 0.3 - lane * 1.2 : FIELD.w * 0.7 + lane * 1.2,
        y: laneY(lane, n),
        cd: 0.4 + G.rng() * 0.6,
        lunge: 0, hurt: 0,
        burnT: 0, burnDps: 0, slowT: 0, slow: 0, stunT: 0,
        alive: true,
    };
}

/** A wild monster: random parts from the area's families. */
function makeWild(G, area, lvl, champ) {
    const parts = [];
    // the first area's wildlings are half-stitched; later ones come with all their limbs
    const early = area.id === 'patch';
    const types = ['head', 'torso'];
    if (champ || !early || G.rng() < 0.5) types.push('arms');
    if (champ || !early) types.push('legs');
    if (champ || (!early && G.rng() < 0.45)) types.push('back');
    if (champ || (!early && G.rng() < 0.45)) types.push('tail');
    // wild monsters lean towards one family, so their traits sometimes wake up too
    const lean = G.rng.pick(area.fams);
    for (const type of types) {
        const fam = champ ? area.champ : (G.rng() < 0.55 ? lean : G.rng.pick(area.fams));
        const pl = Math.max(1, lvl + (champ ? (early ? 0 : 1) : G.rng.int(-1, 0)));
        parts.push({ uid: G.wildUid++, fam, type, lvl: pl });
    }
    return parts;
}

function startExpedition(G, ai) {
    const area = AREAS[ai];
    G.mode = 'battle';
    G.stats.expeditions++;
    const ready = G.mons.map((m, i) => ({ m, i })).filter(({ m }) => isReady(G, m));
    const units = ready.map(({ m, i }, lane) => makeUnit(G, 0, lane, ready.length, monParts(G, m), { mon: i, name: monName(G, m) }));
    G.battle = {
        area: ai, fight: 0, t: 0, fightT: 0, gap: 0,
        zapCd: 0, zapT: 0,
        units, foes: [],
        harvested: [], goo: 0, done: false,
    };
    spawnFight(G);
    G.events.push({ type: 'expedition', area: ai });
}

function spawnFight(G) {
    const B = G.battle, area = AREAS[B.area], lvl = areaLevel(G, B.area);
    const last = B.fight === BATTLE.fights - 1;
    const n = area.pack[B.fight];
    B.foes = [];
    for (let i = 0; i < n; i++) {
        const champ = last && i === 0;
        const parts = makeWild(G, area, lvl, champ);
        const extra = champ
            ? { champ: true, boss: !!area.boss, name: area.champName, boost: (area.boss ? BATTLE.bossBoost : BATTLE.champBoost) * area.tough * area.tough, scale: area.boss ? 1.45 : 1.25 }
            : { boost: BATTLE.wildBoost * area.tough };
        B.foes.push(makeUnit(G, 1, i, n, parts, extra));
    }
    B.fightT = 0;
    // everyone still standing walks back to their spot
    const alive = B.units.filter((u) => u.alive);
    alive.forEach((u, k) => { u.y = laneY(k, alive.length); u.x = FIELD.w * 0.3 - k * 1.2; u.lane = k; });
    G.events.push({ type: 'fight', n: B.fight, last, champ: last ? area.champName : null });
}

const living = (list) => list.filter((u) => u.alive);

function pickTarget(u, foes) {
    const alive = living(foes);
    if (!alive.length) return null;
    const same = alive.find((f) => f.lane === u.lane);
    if (same) return same;
    let best = alive[0];
    for (const f of alive) if (f.hp < best.hp) best = f;
    return best;
}

function damage(G, from, to, amount, kind) {
    if (!to.alive) return;
    to.hp -= amount;
    // burn ticks every step, so it must not re-arm the hit flash (it would shake for as long as it burns)
    if (kind !== 'burn') to.hurt = 0.25;
    if (to.hp <= 0) {
        to.hp = 0;
        to.alive = false;
        G.events.push({ type: 'pop', id: to.id, side: to.side, x: to.x, y: to.y, champ: to.champ, kind });
        if (to.side === 1) harvestFrom(G, to);
    }
}

function harvestFrom(G, foe) {
    const B = G.battle;
    const goo = HARVEST.goo(Math.round(foe.lvl)) * (foe.champ ? 3 : 1);
    B.goo += goo;
    G.goo += goo;
    if (G.rng() < (foe.champ ? HARVEST.champChance : HARVEST.chance)) {
        const pick = foe.champ ? foe.parts[G.rng.int(0, foe.parts.length - 1)] : G.rng.pick(foe.parts);
        const lvl = Math.max(1, Math.round(pick.lvl) - (foe.champ ? 0 : G.rng.int(0, 1)));
        const p = addPart(G, pick.fam, pick.type, lvl);
        B.harvested.push(p.uid);
        G.stats.harvest++;
        G.events.push({ type: 'harvest', uid: p.uid, fam: p.fam, partType: p.type, lvl: p.lvl, x: foe.x, y: foe.y });
    }
    G.events.push({ type: 'goo', n: goo, x: foe.x, y: foe.y });
}

function attack(G, u, foe) {
    u.lunge = BATTLE.lunge;
    if (G.rng() < foe.dodge) {
        G.events.push({ type: 'miss', id: foe.id, x: foe.x, y: foe.y, side: foe.side });
        return;
    }
    let atk = u.atk;
    if (u.traits.rage && u.hp < u.maxHp * 0.4) atk *= 1 + TRAIT.rage[u.traits.rage];
    const crit = G.rng() < u.crit;
    let dmg = atk * (1 - foe.def / (foe.def + 40)) * (crit ? BATTLE.critMult : 1) * (0.9 + G.rng() * 0.2);
    dmg = Math.max(1, dmg);
    G.events.push({ type: 'hit', from: u.id, to: foe.id, dmg: Math.round(dmg), crit, x: foe.x, y: foe.y, side: foe.side, fam: u.parts.find((p) => p.type === 'arms')?.fam || u.parts[0]?.fam });
    if (u.traits.lifesteal) u.hp = Math.min(u.maxHp, u.hp + dmg * TRAIT.lifesteal[u.traits.lifesteal]);
    if (u.traits.burn) { foe.burnT = 3; foe.burnDps = TRAIT.burn[u.traits.burn] * (0.6 + u.lvl * 0.4); }
    if (u.traits.ink) { foe.slowT = 2; foe.slow = TRAIT.ink[u.traits.ink]; }
    if (u.traits.wrap && G.rng() < TRAIT.wrap[u.traits.wrap]) { foe.stunT = 1; G.events.push({ type: 'stun', id: foe.id, x: foe.x, y: foe.y }); }
    if (foe.traits.thorns && foe.alive) damage(G, foe, u, dmg * TRAIT.thorns[foe.traits.thorns], 'thorns');
    damage(G, u, foe, dmg, 'hit');
}

/** Advance one fixed step. inp = { a } : a = ZAP! pressed since the last step. */
export function step(G, inp, dt) {
    G.t += dt;
    if (G.mode !== 'battle' || !G.battle) return;
    const B = G.battle;
    B.t += dt;
    B.zapCd = Math.max(0, B.zapCd - dt);
    B.zapT = Math.max(0, B.zapT - dt);
    // the hit flash and lunge run down between fights too, not only while one is on
    for (const u of B.units.concat(B.foes)) {
        u.lunge = Math.max(0, u.lunge - dt);
        u.hurt = Math.max(0, u.hurt - dt);
    }
    if (inp && inp.a && B.zapCd <= 0 && B.gap <= 0) {
        B.zapCd = BATTLE.zapCooldown;
        B.zapT = BATTLE.zapTime;
        G.stats.zaps++;
        G.events.push({ type: 'zap' });
        checkQuests(G);
    }
    if (B.gap > 0) {
        B.gap -= dt;
        if (B.gap <= 0) {
            B.gap = 0;
            if (B.done) endExpedition(G, B.outcome);
            else spawnFight(G);
        }
        return;
    }
    B.fightT += dt;
    const all = B.units.concat(B.foes);
    for (const u of all) {
        if (!u.alive) continue;
        if (u.burnT > 0) { u.burnT -= dt; damage(G, null, u, u.burnDps * dt, 'burn'); if (!u.alive) continue; }
        if (u.traits.regen) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * TRAIT.regen[u.traits.regen] * dt);
        if (u.slowT > 0) u.slowT -= dt;
        if (u.stunT > 0) { u.stunT -= dt; continue; }
        const haste = (u.side === 0 && B.zapT > 0 ? BATTLE.zapHaste : 1) * (u.slowT > 0 ? 1 - u.slow : 1);
        u.cd -= dt * haste;
        if (u.cd <= 0) {
            const foe = pickTarget(u, u.side === 0 ? B.foes : B.units);
            if (!foe) continue;
            u.cd = 1 / u.aps;
            attack(G, u, foe);
        }
    }
    const foesLeft = living(B.foes).length, oursLeft = living(B.units).length;
    if (!foesLeft) {
        G.stats.wins++;
        const last = B.fight === BATTLE.fights - 1;
        G.events.push({ type: 'fightwon', n: B.fight, last });
        if (last) {
            const area = AREAS[B.area];
            G.cleared[area.id] = (G.cleared[area.id] || 0) + 1;
            if (G.unlocked < B.area + 2 && B.area + 1 < AREAS.length) {
                G.unlocked = B.area + 2;
                G.events.push({ type: 'unlock', area: B.area + 1 });
            }
            if (area.boss) {
                G.moon++;
                if (!G.ended) { G.ended = true; G.events.push({ type: 'ending' }); }
                else G.events.push({ type: 'moon', moon: G.moon });
            }
            B.done = true; B.outcome = 'won';
        } else {
            B.fight++;
            // the survivors catch their breath
            for (const u of living(B.units)) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * 0.25);
        }
        checkQuests(G);
        B.gap = BATTLE.gapSec;
    } else if (!oursLeft) {
        G.stats.losses++;
        G.events.push({ type: 'fightlost' });
        B.done = true; B.outcome = 'lost';
        B.gap = BATTLE.gapSec;
    } else if (B.fightT > BATTLE.timeLimit) {
        endExpedition(G, 'retreat');
    }
}

function endExpedition(G, outcome) {
    const B = G.battle;
    G.mode = 'result';
    G.result = {
        area: B.area, outcome, fightsWon: B.fight + (outcome === 'won' ? 1 : 0),
        harvested: B.harvested.slice(), goo: Math.round(B.goo),
        ending: outcome === 'won' && AREAS[B.area].boss && G.moon === 1,
    };
    if (G.result.ending) for (const l of TALK.ending) G.talk.push({ ...l });
    B.done = true;
    G.events.push({ type: 'result', outcome });
    checkQuests(G);
}

// ====================================================================== save
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_V) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    // a save made mid-expedition resumes at the result screen rather than half a fight
    if (G.mode === 'battle') { G.mode = 'lab'; G.battle = null; }
    if (G.mode === 'result' && !G.result) G.mode = 'lab';
    return G;
}
