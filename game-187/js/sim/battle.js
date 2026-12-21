// Turn-based side-view battles. Pure. The party is G.party (hp and mp change in place); the foes live in G.battle.
// The sim resolves every foe turn at once and stops at each hero's turn (B.await); the view plays the events back.

import { BATTLE, XP_NEED } from '../config.js';
import { CLASSES, SPELLS, ITEMS, ENEMIES, ARTIFACTS, QUESTS } from './data.js';
import { gainFaith, spendFaith, divineCost, has } from './goddess.js';

// ------------------------------------------------------------------ heroes
export function newHero(cls, lv = 1) {
    const C = CLASSES[cls];
    const h = {
        cls, name: C.hero, lv: 1, xp: 0, boons: [],
        base: { hp: C.hp, mp: C.mp, atk: C.atk, def: C.def, mag: C.mag, spd: C.spd },
        hp: C.hp, mp: C.mp,
    };
    while (h.lv < lv) grow(h);
    h.hp = h.base.hp; h.mp = h.base.mp;
    return h;
}
function grow(h) {
    const g = CLASSES[h.cls].g;
    h.lv++;
    for (const k of Object.keys(g)) h.base[k] += g[k];
}

/** A hero's numbers with the party's artifacts applied. */
export function stats(G, h) {
    const s = { ...h.base };
    for (const a of G.artifacts) {
        const A = ARTIFACTS[a];
        for (const k of ['atk', 'def', 'mag', 'mp']) if (A[k]) s[k] += A[k];
    }
    return s;
}
export function spellsOf(h) { return CLASSES[h.cls].spells.filter(([, lv]) => h.lv >= lv).map(([id]) => id); }

// ------------------------------------------------------------------ setup
function foe(key, tag = '') {
    const E = ENEMIES[key];
    return { key, name: E.name + tag, hp: E.hp, max: E.hp, atk: E.atk, def: E.def, mag: E.mag, spd: E.spd,
        chaos: !!E.chaos, armor: !!E.armor, oblivion: !!E.oblivion, skill: E.skill || null, turns: 0, size: E.size, boss: !!E.boss, xp: E.xp, faith: E.faith };
}

/** kind: quest | raid | lord. keys: the foes. bg: the backdrop. ref: the quest id, village id or lord phase. */
export function startBattle(G, kind, keys, bg, ref = null) {
    const total = {}, seen = {};
    for (const k of keys) total[k] = (total[k] || 0) + 1;
    const foes = keys.map((k) => { seen[k] = (seen[k] || 0) + 1; return foe(k, total[k] > 1 ? ' ' + 'ABCD'[seen[k] - 1] : ''); });
    for (const h of G.party) if (h.hp <= 0) h.hp = 1;   // the fallen stand back up for a new fight
    G.battle = {
        kind, ref, bg, foes, order: [], oi: 0, round: 0, await: null,
        guard: G.party.map(() => false), rally: 0, mark: null, armorBroken: false, divineRound: -1, phase: 1, result: null,
    };
    G.phase = 'battle';
    // the view replays a fight from this snapshot, then from the hp/mp each hit and heal carries
    G.events.push({ type: 'battle', kind, bg, ref, foes: foes.map((f) => ({ key: f.key, name: f.name, hp: f.hp, max: f.max, size: f.size })),
        party: G.party.map((h) => ({ hp: h.hp, mp: h.mp })) });
    if (kind === 'lord') G.events.push({ type: 'say', who: 'lord-appear' });
    advance(G);
}

// ------------------------------------------------------------------ the turn loop
const alive = (x) => x.hp > 0;
export const heroesAlive = (G) => G.party.filter(alive);
const foesAlive = (B) => B.foes.filter(alive);

function newRound(G) {
    const B = G.battle;
    B.round++;
    B.guard = G.party.map(() => false);
    const list = [];
    G.party.forEach((h, i) => { if (alive(h)) list.push({ s: 'h', i, v: stats(G, h).spd + G.rng() * 4 }); });
    B.foes.forEach((f, i) => { if (alive(f)) list.push({ s: 'e', i, v: f.spd + G.rng() * 4 }); });
    list.sort((a, b) => b.v - a.v);
    B.order = list.map(({ s, i }) => ({ s, i }));
    B.oi = 0;
}

function endRound(G) {
    const B = G.battle;
    if (B.rally > 0 && --B.rally === 0) G.events.push({ type: 'rallyEnd' });
    if (B.mark) {
        const h = G.party[B.mark.i];
        if (!alive(h)) B.mark = null;
        else if (--B.mark.n <= 0) {
            const guarded = B.guard[B.mark.i];
            const aegis = has(G, 'aegis');
            const dmg = guarded ? 0 : aegis ? Math.ceil(stats(G, h).hp * 0.5) : h.hp;
            h.hp = Math.max(0, h.hp - dmg);
            G.events.push({ type: 'erase', i: B.mark.i, dmg, guarded, aegis, hp: h.hp });
            if (!alive(h)) G.events.push({ type: 'down', side: 'h', i: B.mark.i });
            B.mark = null;
        } else G.events.push({ type: 'mark', i: B.mark.i, n: B.mark.n });
    }
}

function checkEnd(G) {
    const B = G.battle;
    if (B.result) return true;
    if (!foesAlive(B).length) {
        if (B.kind === 'lord' && B.phase < 3) { nextPhase(G); return false; }
        win(G);
        return true;
    }
    if (!heroesAlive(G).length) { lose(G); return true; }
    return false;
}

function nextPhase(G) {
    const B = G.battle;
    B.phase++;
    const f = foe('lord' + B.phase);
    B.foes = [f];
    B.mark = null;
    B.armorBroken = true;
    G.events.push({ type: 'phase', phase: B.phase, key: f.key, name: f.name, hp: f.hp, max: f.max });
    G.events.push({ type: 'say', who: 'lord-phase' + B.phase });
    // the new form acts next round
    B.order = []; B.oi = 0;
}

/** Run foe turns until a hero must choose (B.await) or the battle ends. */
export function advance(G) {
    const B = G.battle;
    for (let guardN = 0; guardN < 200; guardN++) {
        if (checkEnd(G)) return;
        if (B.oi >= B.order.length) {
            if (B.round > 0) endRound(G);
            if (checkEnd(G)) return;
            newRound(G);
            G.events.push({ type: 'round', round: B.round });
        }
        const a = B.order[B.oi++];
        if (a.s === 'e') {
            const f = B.foes[a.i];
            if (f && alive(f)) foeTurn(G, a.i);
        } else if (alive(G.party[a.i])) {
            B.await = a.i;
            G.events.push({ type: 'turn', i: a.i });
            return;
        }
    }
}

// ------------------------------------------------------------------ damage
function roll(G, pow, def) {
    return Math.max(1, Math.round(pow * BATTLE.atkK * 50 / (50 + def * BATTLE.defK) * (0.9 + G.rng() * 0.2)));
}

function hurtFoe(G, i, dmg, ev) {
    const B = G.battle, f = B.foes[i];
    if (f.armor && !B.armorBroken) dmg = Math.max(1, Math.round(dmg * BATTLE.armor));
    f.hp = Math.max(0, f.hp - dmg);
    ev.hits.push({ side: 'e', i, dmg, hp: f.hp, crit: ev.crit || false, armored: f.armor && !B.armorBroken });
    if (!alive(f)) ev.downs.push({ side: 'e', i });
    return dmg;
}
function hurtHero(G, i, dmg, ev) {
    const h = G.party[i];
    if (G.battle.guard[i]) dmg = Math.max(1, Math.round(dmg * BATTLE.guard));
    h.hp = Math.max(0, h.hp - dmg);
    ev.hits.push({ side: 'h', i, dmg, hp: h.hp, guarded: G.battle.guard[i] });
    if (!alive(h)) ev.downs.push({ side: 'h', i });
}
function emit(G, ev) {
    G.events.push(ev);
    for (const d of ev.downs) G.events.push({ type: 'down', ...d });
}

function foeTurn(G, i) {
    const B = G.battle, f = B.foes[i];
    f.turns++;
    const targets = G.party.map((h, j) => j).filter((j) => alive(G.party[j]));
    if (!targets.length) return;
    // Oblivion: the Avatar marks a hero on its first turn and every fourth after
    if (f.oblivion && !B.mark && (f.turns === 1 || f.turns % 4 === 1)) {
        const t = G.rng.pick(targets);
        B.mark = { i: t, n: BATTLE.oblivion };
        G.events.push({ type: 'oblivion', src: i, i: t, n: BATTLE.oblivion });
        return;
    }
    const sk = f.skill && f.turns % f.skill.every === 0 ? f.skill : null;
    const ev = { type: 'foeAct', src: i, name: sk ? sk.name : null, kind: sk ? sk.kind : 'phys', all: sk?.tgt === 'all', hits: [], downs: [] };
    if (sk) {
        const tg = sk.tgt === 'all' ? targets : [G.rng.pick(targets)];
        for (const t of tg) {
            const s = stats(G, G.party[t]);
            const dmg = sk.kind === 'mag' ? roll(G, f.mag * sk.pow, s.def * 0.5) : roll(G, f.atk * sk.pow, s.def);
            hurtHero(G, t, dmg, ev);
        }
    } else {
        // foes favour the wounded a little, and the hero who hits hardest
        const t = pickTarget(G, targets);
        hurtHero(G, t, roll(G, f.atk, stats(G, G.party[t]).def), ev);
    }
    emit(G, ev);
}
function pickTarget(G, targets) {
    let best = targets[0], bs = -Infinity;
    for (const t of targets) {
        const h = G.party[t], s = stats(G, h);
        const sc = G.rng() * 2 + (1 - h.hp / s.hp) * 0.8 + (h.cls === 'warrior' ? 0.6 : 0);
        if (sc > bs) { bs = sc; best = t; }
    }
    return best;
}

// ------------------------------------------------------------------ hero commands
/** What a hero can do right now. */
export function options(G) {
    const B = G.battle;
    if (!B || B.await === null) return null;
    const h = G.party[B.await];
    return {
        hero: B.await,
        spells: spellsOf(h).map((id) => ({ id, ...SPELLS[id], ok: h.mp >= SPELLS[id].mp && (SPELLS[id].tgt !== 'fallen' || G.party.some((x) => !alive(x))) })),
        items: Object.keys(ITEMS).map((id) => ({ id, ...ITEMS[id], n: G.bag[id] || 0 })),
        divine: { cost: divineCost(G), ok: G.faith >= divineCost(G) && B.divineRound !== B.round },
    };
}

/**
 * cmd: { act: 'attack', target } | { act: 'magic', spell, target } | { act: 'item', item, target } | { act: 'guard' } | { act: 'divine' }
 * Returns false if the command was not legal (nothing changes).
 */
export function command(G, cmd) {
    const B = G.battle;
    if (!B || B.result || B.await === null) return false;
    const hi = B.await, h = G.party[hi], s = stats(G, h);
    const foeOk = (t) => Number.isInteger(t) && B.foes[t] && alive(B.foes[t]);
    const allyOk = (t) => Number.isInteger(t) && G.party[t] && alive(G.party[t]);
    const firstFoe = () => B.foes.findIndex(alive);

    if (cmd.act === 'divine') {
        const cost = divineCost(G);
        if (B.divineRound === B.round || !spendFaith(G, cost)) return false;
        B.divineRound = B.round;
        const ev = { type: 'divine', cost, hits: [], downs: [], heals: [], dispel: !!B.mark, broke: B.foes.some((f) => f.armor) && !B.armorBroken };
        B.mark = null;
        B.armorBroken = true;
        G.party.forEach((x, j) => {
            const sx = stats(G, x);
            const amt = alive(x) ? Math.round(sx.hp * BATTLE.divineHeal) : Math.round(sx.hp * 0.25);
            x.hp = Math.min(sx.hp, x.hp + amt);
            ev.heals.push({ i: j, amt, hp: x.hp, revived: amt > 0 && x.hp === amt });
        });
        const pow = BATTLE.divinePow + G.level * 8;
        B.foes.forEach((f, j) => { if (alive(f)) hurtFoe(G, j, Math.round(pow * (f.chaos ? 1.5 : 1) * (0.95 + G.rng() * 0.1)), ev); });
        G.stats.divine++;
        emit(G, ev);
        // the goddess's grace does not cost the hero their turn
        if (checkEnd(G)) { B.await = null; return true; }
        return true;
    }

    if (cmd.act === 'guard') {
        B.guard[hi] = true;
        G.events.push({ type: 'guard', i: hi });
    } else if (cmd.act === 'attack') {
        const t = foeOk(cmd.target) ? cmd.target : firstFoe();
        const f = B.foes[t];
        const crit = G.rng() < BATTLE.crit;
        let pow = s.atk * (B.rally ? BATTLE.rally : 1) * (crit ? BATTLE.critMul : 1);
        if (f.chaos && has(G, 'sunblade')) pow *= 1.5;
        const ev = { type: 'heroAct', src: hi, act: 'attack', crit, hits: [], downs: [] };
        hurtFoe(G, t, roll(G, pow, f.def), ev);
        emit(G, ev);
    } else if (cmd.act === 'magic') {
        const S = SPELLS[cmd.spell];
        if (!S || !spellsOf(h).includes(cmd.spell) || h.mp < S.mp) return false;
        const ev = { type: 'heroAct', src: hi, act: 'magic', spell: cmd.spell, hits: [], downs: [], heals: [] };
        if (S.kind === 'phys') {
            const t = foeOk(cmd.target) ? cmd.target : firstFoe();
            for (let k = 0; k < (S.hits || 1); k++) {
                const f = B.foes[t];
                if (!alive(f)) break;
                const crit = G.rng() < (S.crit || BATTLE.crit);
                let pow = s.atk * S.pow * (B.rally ? BATTLE.rally : 1) * (crit ? BATTLE.critMul : 1);
                if (f.chaos && has(G, 'sunblade')) pow *= 1.5;
                ev.crit = crit;
                hurtFoe(G, t, roll(G, pow, f.def), ev);
            }
        } else if (S.kind === 'mag') {
            const tg = S.tgt === 'enemies' ? B.foes.map((f, j) => j).filter((j) => alive(B.foes[j])) : [foeOk(cmd.target) ? cmd.target : firstFoe()];
            for (const t of tg) hurtFoe(G, t, roll(G, s.mag * S.pow, B.foes[t].def * 0.5), ev);
        } else if (S.kind === 'holy') {
            const t = foeOk(cmd.target) ? cmd.target : firstFoe();
            const f = B.foes[t];
            if (f.armor && !B.armorBroken) { B.armorBroken = true; ev.broke = true; }
            hurtFoe(G, t, roll(G, s.mag * S.pow * (f.chaos ? 1.5 : 1), f.def * 0.5), ev);
        } else if (S.kind === 'heal') {
            const t = allyOk(cmd.target) ? cmd.target : lowestAlly(G);
            const x = G.party[t], sx = stats(G, x);
            const amt = Math.min(sx.hp - x.hp, Math.round((s.mag * S.pow + S.base) * (0.9 + G.rng() * 0.2)));
            x.hp += amt;
            ev.heals.push({ i: t, amt, hp: x.hp });
        } else if (S.kind === 'revive') {
            const t = Number.isInteger(cmd.target) && G.party[cmd.target] && !alive(G.party[cmd.target]) ? cmd.target : G.party.findIndex((x) => !alive(x));
            if (t < 0) return false;
            const x = G.party[t];
            x.hp = Math.max(1, Math.round(stats(G, x).hp * S.pow));
            ev.heals.push({ i: t, amt: x.hp, hp: x.hp, revived: true });
        } else if (S.kind === 'buff') {
            B.rally = BATTLE.rallyTurns + 1;
            ev.buff = 'rally';
        }
        h.mp -= S.mp;
        ev.mp = h.mp;
        emit(G, ev);
    } else if (cmd.act === 'item') {
        const I = ITEMS[cmd.item];
        if (!I || !(G.bag[cmd.item] > 0)) return false;
        const t = allyOk(cmd.target) ? cmd.target : (I.heal ? lowestAlly(G) : lowestMpAlly(G));
        const x = G.party[t], sx = stats(G, x);
        G.bag[cmd.item]--;
        const ev = { type: 'heroAct', src: hi, act: 'item', item: cmd.item, hits: [], downs: [], heals: [] };
        if (I.heal) { const amt = Math.min(sx.hp - x.hp, I.heal); x.hp += amt; ev.heals.push({ i: t, amt, hp: x.hp }); }
        if (I.mp) { const amt = Math.min(sx.mp - x.mp, I.mp); x.mp += amt; ev.heals.push({ i: t, amt, mp: x.mp }); }
        emit(G, ev);
    } else return false;

    B.await = null;
    advance(G);
    return true;
}
function lowestAlly(G) {
    let best = 0, bv = Infinity;
    G.party.forEach((x, j) => { if (!alive(x)) return; const v = x.hp / stats(G, x).hp; if (v < bv) { bv = v; best = j; } });
    return best;
}
function lowestMpAlly(G) {
    let best = 0, bv = Infinity;
    G.party.forEach((x, j) => { if (!alive(x)) return; const m = stats(G, x).mp; const v = m ? x.mp / m : 2; if (v < bv) { bv = v; best = j; } });
    return best;
}

// ------------------------------------------------------------------ the end of a fight
function win(G) {
    const B = G.battle;
    B.result = 'win';
    B.await = null;
    const xp = B.kind === 'lord' ? 0 : B.foes.reduce((a, f) => a + f.xp, 0);
    const faith = B.foes.reduce((a, f) => a + f.faith, 0) + (B.kind === 'raid' ? 6 : 0);
    const ups = [];
    for (const h of G.party) {
        if (!alive(h)) h.hp = 1;
        h.xp += xp;
        while (h.xp >= XP_NEED(h.lv)) {
            h.xp -= XP_NEED(h.lv);
            const before = spellsOf(h);
            grow(h);
            const learned = spellsOf(h).filter((x) => !before.includes(x));
            ups.push({ name: h.name, lv: h.lv, learned });
        }
    }
    let artifact = null;
    if (B.kind === 'quest') {
        artifact = QUESTS[B.ref].artifact;
        if (!G.artifacts.includes(artifact)) G.artifacts.push(artifact);
    }
    G.events.push({ type: 'win', kind: B.kind, xp, faith, artifact, ups });
    if (faith) gainFaith(G, faith);
    G.stats.wins++;
}

function lose(G) {
    const B = G.battle;
    B.result = 'lose';
    B.await = null;
    for (const h of G.party) h.hp = Math.max(1, h.hp);
    G.events.push({ type: 'lose', kind: B.kind });
    G.stats.losses++;
}
