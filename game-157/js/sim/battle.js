// The battle engine. Pure. Round-based, speed-ordered turns with Shells, Breaks and Embers:
//   - every foe has a Shell; each hit of a kind it is weak to cracks one point. At 0 it is Broken: it loses its next
//     turn, takes double damage until then, and its Shell comes back after the skipped turn.
//   - every unit gains an Ember at the start of its turn (not the turn after it spent some) and can spend up to 3
//     on an action: more hits on an attack, more power on a skill.
// Weakness knowledge lives in G.known (by foe kind) so it carries between battles, as the player would remember.
//
// The battle sits in G.battle. The sim calls `battleCommand(G, cmd)` for the acting party member; `runBattle(G)`
// advances everything until a party member must choose, or the battle is over.

import { SKILLS, RELICS } from './data/skills.js';
import { FOES, FOE_SKILLS, TIERS, ENCOUNTERS } from './data/enemies.js';
import { COMPANIONS, corwenStats, GROWTH, heartsFor } from './data/party.js';
import { BATTLE } from '../config.js';
import { release } from './curse.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Live stats for a party member, from level, chapter, bond and relics. */
export function partyStats(G, id) {
    if (id === 'corwen') {
        const s = corwenStats(G.level);
        let mag = s.mag;
        if (G.held.includes('ring')) mag *= 1.25;
        if (G.held.includes('staff')) mag *= 1.2;
        return { ...s, mag: Math.round(mag) };
    }
    const c = COMPANIONS[id];
    const k = 1 + GROWTH * G.ch;
    const h = heartsFor(G.bond[id] || 0);
    const bk = 1 + (h >= 2 ? 0.08 : 0) + (h >= 4 ? 0.08 : 0);
    const out = {};
    for (const [stat, v] of Object.entries(c.base)) out[stat] = Math.round(v * (stat === 'spd' ? 1 + (k - 1) * 0.35 : k) * (stat === 'spd' ? 1 : bk));
    if (id === 'kestrel' && G.given.ring !== undefined) out.spd += 4;
    if (id === 'pell' && G.given.aegis !== undefined) out.def = Math.round(out.def * 1.2);
    return out;
}

/** The skills a party member can use right now. */
export function partySkills(G, id) {
    if (id === 'corwen') {
        const list = G.held.filter((h) => SKILLS[h]);
        if (G.battle?.final && G.held.length) list.push('letgo');
        return list;
    }
    const c = COMPANIONS[id];
    return [...c.skills, ...(G.given[c.relic] !== undefined ? c.relicSkills : [])];
}

export function skillCost(G, unit, skillId) {
    const sk = SKILLS[skillId];
    let mp = sk.mp || 0;
    if (unit.key === 'corwen' && G.held.includes('staff')) mp = Math.ceil(mp * 0.8);
    return mp;
}

// ------------------------------------------------------------------ setup
export function startBattle(G, encId, nodeId) {
    const ids = ENCOUNTERS[encId];
    const tier = TIERS[G.ch];
    const units = [];
    const resolve = Math.min(BATTLE.resolveMax, G.resolve?.[nodeId] || 0);
    const rk = 1 + BATTLE.resolve * resolve;
    for (const id of ['corwen', ...G.joined]) {
        const st = { ...partyStats(G, id) };
        for (const k of ['atk', 'mag', 'def', 'mdef']) st[k] = Math.round(st[k] * rk);
        const p = G.party[id];
        units.push({
            id, key: id, side: 'party', name: id === 'corwen' ? 'Corwen' : COMPANIONS[id].short,
            ...st, hp: clamp(p.hp, 0, st.maxHp), mp: clamp(p.mp, 0, st.maxMp), ko: p.hp <= 0,
            ember: 1, boosted: false, buffs: {}, weapon: id === 'corwen' ? 'staff' : COMPANIONS[id].weapon,
        });
    }
    ids.forEach((fid, i) => {
        const f = FOES[fid];
        const hp = Math.round(tier.hp * f.hp);
        units.push({
            id: 'f' + i, key: fid, side: 'foe', name: f.name, boss: !!f.boss, final: !!f.final,
            maxHp: hp, hp, atk: Math.round(tier.atk * f.atk), mag: Math.round(tier.mag * f.mag),
            def: Math.round(tier.def * f.def), mdef: Math.round(tier.mdef * f.mdef), spd: Math.round(tier.spd * f.spd),
            shell: f.shell, maxShell: f.shell, weak: f.weak.slice(), broken: false, stunned: false, charge: 0,
            ember: 0, boosted: false, buffs: {}, ko: false, restored: false,
        });
    });
    // Two foes of a kind get letters, the way the old games did.
    const counts = {};
    for (const u of units) if (u.side === 'foe') counts[u.key] = (counts[u.key] || 0) + 1;
    const seen = {};
    for (const u of units) if (u.side === 'foe' && counts[u.key] > 1) { seen[u.key] = (seen[u.key] || 0) + 1; u.name += ' ' + 'ABCD'[seen[u.key] - 1]; }

    G.battle = {
        enc: encId, node: nodeId, units, round: 0, order: [], turn: 0, actor: null, result: null,
        final: ids.some((f) => FOES[f].final), boss: ids.some((f) => FOES[f].boss), letgos: 0, resolve,
        snapshot: Object.fromEntries(Object.entries(G.party).map(([k, v]) => [k, { ...v }])),
    };
    G.events.push({ type: 'battleStart', enc: encId, boss: G.battle.boss, final: G.battle.final });
    newRound(G);
    runBattle(G);
}

function alive(B, side) { return B.units.filter((u) => u.side === side && !u.ko); }
const unitById = (B, id) => B.units.find((u) => u.id === id);

function speedOf(u) {
    let s = u.spd;
    if (u.buffs.spd) s *= 1.6;
    if (u.buffs.slow) s *= 0.5;
    return s;
}

function newRound(G) {
    const B = G.battle;
    B.round++;
    const order = B.units.filter((u) => !u.ko).map((u) => ({ id: u.id, s: speedOf(u) + G.rng() * 3 }));
    order.sort((a, b) => b.s - a.s || (a.id < b.id ? -1 : 1));
    B.order = order.map((o) => o.id);
    B.turn = 0;
    G.events.push({ type: 'round', round: B.round, order: B.order.slice() });
}

function endRound(G) {
    const B = G.battle;
    for (const u of B.units) {
        for (const k of Object.keys(u.buffs)) if (--u.buffs[k] <= 0) delete u.buffs[k];
    }
}

/** Advance until a party unit must choose, or the battle ends. */
export function runBattle(G) {
    const B = G.battle;
    let guard = 0;
    while (!B.result && guard++ < 500) {
        if (B.actor) return;
        if (B.turn >= B.order.length) { endRound(G); newRound(G); continue; }
        const u = unitById(B, B.order[B.turn]);
        if (!u || u.ko) { B.turn++; continue; }
        // start of turn
        if (u.stunned) {
            u.stunned = false;
            G.events.push({ type: 'stunned', unit: u.id });
            u.broken = false;
            u.shell = u.maxShell;
            G.events.push({ type: 'recover', unit: u.id, shell: u.shell });
            B.turn++;
            continue;
        }
        if (!u.boosted) u.ember = Math.min(BATTLE.maxEmber, u.ember + 1);
        u.boosted = false;
        if (u.side === 'party') {
            u.defending = false;            // a Defend lasts until the unit's next turn
            startOfPartyTurn(G, u);
            if (u.ko) { B.turn++; if (checkEnd(G)) return; continue; }
            B.actor = u.id;
            G.events.push({ type: 'turn', unit: u.id });
            return;
        }
        foeAct(G, u);
        B.turn++;
        if (checkEnd(G)) return;
    }
}

function startOfPartyTurn(G, u) {
    if (G.held.includes('lantern')) {
        const h = Math.round(u.maxHp * 0.04);
        if (u.hp < u.maxHp) { u.hp = Math.min(u.maxHp, u.hp + h); G.events.push({ type: 'heal', unit: u.id, amount: h, quiet: true }); }
    }
    if (u.key === 'corwen' && G.held.includes('conch')) u.mp = Math.min(u.maxMp, u.mp + 6);
    if (u.key === 'kestrel' && G.given.ring === undefined) {
        const burn = Math.max(1, Math.round(u.maxHp * BATTLE.brandBurn));
        u.hp = Math.max(1, u.hp - burn);
        G.events.push({ type: 'brand', unit: u.id, amount: burn });
    }
}

function checkEnd(G) {
    const B = G.battle;
    if (!alive(B, 'foe').length) { B.result = 'win'; B.actor = null; G.events.push({ type: 'victory' }); return true; }
    if (!alive(B, 'party').length) { B.result = 'lose'; B.actor = null; G.events.push({ type: 'defeat' }); return true; }
    return false;
}

// ------------------------------------------------------------------ damage
function damage(G, att, tgt, { kind, power, stat, boostMul = 1, hits = 1 }) {
    const B = G.battle;
    let total = 0;
    for (let h = 0; h < hits && !tgt.ko; h++) {
        const a = stat === 'mag' ? att.mag : att.atk;
        const d = stat === 'mag' ? tgt.mdef : tgt.def;
        let dmg = a * power * boostMul * (att.buffs.atk ? 1.3 : 1) * (100 / (100 + d));
        let weak = false;
        if (tgt.side === 'foe') {
            weak = tgt.weak.includes(kind);
            if (weak) {
                dmg *= BATTLE.weak;
                G.known[tgt.key] = G.known[tgt.key] || [];
                if (!G.known[tgt.key].includes(kind)) { G.known[tgt.key].push(kind); G.events.push({ type: 'reveal', unit: tgt.id, kind }); }
                if (!tgt.broken) {
                    tgt.shell--;
                    G.events.push({ type: 'shell', unit: tgt.id, shell: tgt.shell });
                    if (tgt.shell <= 0) breakUnit(G, tgt);
                }
            } else {
                dmg *= BATTLE.resist;
                if (!G.tried[tgt.key + ':' + kind]) { G.tried[tgt.key + ':' + kind] = true; G.events.push({ type: 'resist', unit: tgt.id, kind }); }
            }
            if (tgt.broken) dmg *= 2;
            if (tgt.buffs.def) dmg *= 0.6;
        } else {
            if (tgt.buffs.def) dmg *= 0.5;
            if (tgt.defending) dmg *= 0.5;
            if (G.held.includes('aegis')) dmg *= 0.85;
            if (tgt.buffs.evade && G.rng() < 0.5) { G.events.push({ type: 'miss', unit: tgt.id, by: att.id }); continue; }
        }
        dmg = Math.max(1, Math.round(dmg * (0.94 + G.rng() * 0.12)));
        tgt.hp = Math.max(0, tgt.hp - dmg);
        total += dmg;
        G.events.push({ type: 'hit', unit: tgt.id, by: att.id, amount: dmg, kind, weak, broken: tgt.broken });
        if (tgt.hp <= 0) fall(G, tgt);
    }
    return total;
}

function breakUnit(G, u) {
    const B = G.battle;
    u.broken = true;
    u.stunned = true;
    u.charge = 0;
    G.events.push({ type: 'break', unit: u.id });
    // a unit whose turn is still ahead this round loses that one; otherwise it loses its turn next round
}

function fall(G, u) {
    u.ko = true;
    u.hp = 0;
    if (u.side === 'foe') {
        u.restored = true;
        G.events.push({ type: 'restored', unit: u.id, key: u.key });
    } else {
        u.buffs = {};
        G.events.push({ type: 'ko', unit: u.id });
    }
}

function heal(G, from, tgt, amount) {
    if (tgt.ko) return 0;
    const h = Math.round(amount);
    const real = Math.min(tgt.maxHp - tgt.hp, h);
    tgt.hp += real;
    G.events.push({ type: 'heal', unit: tgt.id, amount: h });
    return real;
}

// ------------------------------------------------------------------ party commands
/**
 * cmd: { kind: 'attack', target, boost } | { kind: 'skill', skill, target, boost } | { kind: 'item', item, target }
 *    | { kind: 'defend' } | { kind: 'letgo', release }
 * Returns an error string if the command is not allowed (nothing changes), else null.
 */
export function battleCommand(G, cmd) {
    const B = G.battle;
    if (!B || B.result || !B.actor) return 'no actor';
    const u = unitById(B, B.actor);
    const boost = clamp(cmd.boost | 0, 0, Math.min(BATTLE.maxBoost, u.ember));
    const foes = alive(B, 'foe');
    const pickFoe = (t) => { const f = unitById(B, t); return f && f.side === 'foe' && !f.ko ? f : null; };
    const pickAlly = (t, allowKo = false) => { const f = unitById(B, t); return f && f.side === 'party' && (allowKo || !f.ko) ? f : null; };

    if (cmd.kind === 'attack') {
        const t = pickFoe(cmd.target) || foes[0];
        if (!t) return 'no target';
        spendBoost(u, boost);
        G.events.push({ type: 'act', unit: u.id, name: 'Attack', kind: u.weapon, targets: [t.id], boost });
        damage(G, u, t, { kind: u.weapon, power: 1, stat: 'atk', hits: 1 + boost });
    } else if (cmd.kind === 'skill') {
        const sk = SKILLS[cmd.skill];
        if (!sk || !partySkills(G, u.key).includes(cmd.skill) || sk.letgo) return 'unknown skill';
        const cost = skillCost(G, u, cmd.skill);
        if (u.mp < cost) return 'not enough MP';
        let targets;
        if (sk.target === 'foe') { const t = pickFoe(cmd.target) || foes[0]; if (!t) return 'no target'; targets = [t]; }
        else if (sk.target === 'foes') targets = foes;
        else if (sk.target === 'ally') { const t = pickAlly(cmd.target) || u; targets = [t]; }
        else if (sk.target === 'allies') targets = alive(B, 'party');
        else if (sk.target === 'fallen') targets = B.units.filter((x) => x.side === 'party');
        else targets = [u];
        u.mp -= cost;
        spendBoost(u, boost);
        const boostMul = 1 + BATTLE.boostPower * boost;
        G.events.push({ type: 'act', unit: u.id, name: sk.name, skill: cmd.skill, kind: sk.kind, targets: targets.map((t) => t.id), boost });
        const stat = sk.stat || (['blade', 'spear', 'bow', 'staff', 'dagger'].includes(sk.kind) ? 'atk' : 'mag');
        for (const t of targets) {
            if (sk.power) damage(G, u, t, { kind: sk.kind, power: sk.power, stat, boostMul, hits: sk.hits || 1 });
            if (sk.shatter && !t.ko && !t.broken) {
                t.shell = Math.max(0, t.shell - sk.shatter);
                G.events.push({ type: 'shell', unit: t.id, shell: t.shell });
                if (t.shell <= 0) breakUnit(G, t);
            }
            if (sk.heal) {
                if (sk.target === 'fallen' && t.ko) { t.ko = false; t.hp = 0; G.events.push({ type: 'revive', unit: t.id }); }
                heal(G, u, t, u.mag * sk.heal * boostMul);
            }
            if (sk.buff) {
                for (const [k, n] of Object.entries(sk.buff)) {
                    if (k === 'ember') t.ember = Math.min(BATTLE.maxEmber, t.ember + n);
                    else t.buffs[k] = Math.max(t.buffs[k] || 0, n + (boost ? 1 : 0));
                }
                G.events.push({ type: 'buff', unit: t.id, buff: Object.keys(sk.buff) });
            }
            if (sk.debuff && !t.ko) { t.buffs.slow = sk.debuff.spd; G.events.push({ type: 'debuff', unit: t.id }); }
        }
    } else if (cmd.kind === 'item') {
        if (!(G.items[cmd.item] > 0)) return 'no item';
        const t = pickAlly(cmd.target, cmd.item === 'salts');
        if (!t) return 'no target';
        if (cmd.item === 'tonic' && t.ko) return 'fallen';
        if (cmd.item === 'salts' && !t.ko) return 'not fallen';
        G.items[cmd.item]--;
        G.events.push({ type: 'act', unit: u.id, name: cmd.item === 'tonic' ? 'Tonic' : 'Sea Salts', item: cmd.item, targets: [t.id], boost: 0 });
        if (cmd.item === 'salts') { t.ko = false; t.hp = 0; G.events.push({ type: 'revive', unit: t.id }); heal(G, u, t, t.maxHp * 0.4); }
        else heal(G, u, t, t.maxHp * 0.5);
    } else if (cmd.kind === 'defend') {
        u.defending = true;
        u.ember = Math.min(BATTLE.maxEmber, u.ember + 1);
        G.events.push({ type: 'act', unit: u.id, name: 'Defend', targets: [u.id], boost: 0 });
    } else if (cmd.kind === 'letgo') {
        if (!B.final || u.key !== 'corwen') return 'not now';
        if (!G.held.includes(cmd.release)) return 'not held';
        G.events.push({ type: 'act', unit: u.id, name: 'Let Go', targets: foes.map((f) => f.id), boost: 0 });
        release(G, cmd.release, 'letgo');
        B.letgos++;
        for (const f of foes) {
            if (f.broken) continue;
            f.shell = Math.max(0, f.shell - BATTLE.letgoShatter);
            G.events.push({ type: 'shell', unit: f.id, shell: f.shell });
            if (f.shell <= 0) breakUnit(G, f);
        }
        for (const p of alive(B, 'party')) p.ember = Math.min(BATTLE.maxEmber, p.ember + 1);
        // Corwen's stats follow what he still holds
        Object.assign(u, partyStats(G, 'corwen'), { hp: Math.min(u.hp, partyStats(G, 'corwen').maxHp) });
    } else return 'unknown command';

    B.actor = null;
    B.turn++;
    if (!checkEnd(G)) runBattle(G);
    return null;
}

function spendBoost(u, n) {
    if (n > 0) { u.ember -= n; u.boosted = true; }
}

// ------------------------------------------------------------------ foes
function foeAct(G, u) {
    const B = G.battle;
    const f = FOES[u.key];
    const party = alive(B, 'party');
    if (!party.length) return;
    let skillId;
    if (u.charge) skillId = Object.keys(f.skills).filter((s) => FOE_SKILLS[s].power).sort((a, b) => (FOE_SKILLS[b].power * (FOE_SKILLS[b].hits || 1) * (FOE_SKILLS[b].target === 'all' ? 1.6 : 1)) - (FOE_SKILLS[a].power * (FOE_SKILLS[a].hits || 1) * (FOE_SKILLS[a].target === 'all' ? 1.6 : 1)))[0];
    else {
        const opts = Object.entries(f.skills).filter(([s]) => !(s === 'windup' && (B.round < 2 || u.lastSkill === 'windup')) && !(s === 'harden' && u.buffs.def));
        const total = opts.reduce((a, [, w]) => a + w, 0);
        let r = G.rng() * total;
        skillId = opts[opts.length - 1][0];
        for (const [s, w] of opts) { r -= w; if (r <= 0) { skillId = s; break; } }
    }
    u.lastSkill = skillId;
    const sk = FOE_SKILLS[skillId];
    if (sk.charge) {
        u.charge = sk.charge;
        G.events.push({ type: 'act', unit: u.id, name: sk.name, foeSkill: skillId, targets: [u.id], boost: 0 });
        G.events.push({ type: 'windup', unit: u.id });
        return;
    }
    if (sk.buff) {
        for (const [k, n] of Object.entries(sk.buff)) u.buffs[k] = n;
        G.events.push({ type: 'act', unit: u.id, name: sk.name, foeSkill: skillId, targets: [u.id], boost: 0 });
        G.events.push({ type: 'buff', unit: u.id, buff: Object.keys(sk.buff) });
        return;
    }
    let targets;
    if (sk.target === 'all') targets = party;
    else {
        // the curse wants Corwen; everything else picks at random
        const cor = party.find((p) => p.key === 'corwen');
        targets = [(cor && (f.final || u.key === 'kestrelboss') && G.rng() < 0.45) ? cor : party[Math.floor(G.rng() * party.length)]];
    }
    const mult = u.charge || 1;
    u.charge = 0;
    G.events.push({ type: 'act', unit: u.id, name: sk.name, foeSkill: skillId, targets: targets.map((t) => t.id), boost: 0, charged: mult > 1 });
    for (const t of targets) {
        const dealt = damage(G, u, t, { kind: 'hollow', power: sk.power * mult, stat: sk.stat, hits: sk.hits || 1 });
        if (sk.drain && dealt) { const h = Math.round(dealt * sk.drain); u.hp = Math.min(u.maxHp, u.hp + h); G.events.push({ type: 'heal', unit: u.id, amount: h }); }
        if (sk.drainMp && !t.ko) t.mp = Math.max(0, t.mp - sk.drainMp);
    }
}

/** Copy the battle's party state back to G.party when it ends. */
export function endBattle(G) {
    const B = G.battle;
    for (const u of B.units) {
        if (u.side !== 'party') continue;
        G.party[u.key].hp = u.ko ? 0 : u.hp;
        G.party[u.key].mp = u.mp;
    }
}
