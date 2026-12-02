// The CRYPTDOOR simulation. Pure: no DOM, no renderer, no Math.random, no clock, no storage.
// The view reads G and drains G.events; the player, the bot and the tests all change G through act(G, cmd),
// and time passes through step(G) (one game second) or advance(G, seconds) (offline progress).

import {
    PARTY_MAX, ROSTER_MAX, INV_MAX, MAX_LEVEL, ENC_TICKS, MAX_ROUNDS, REST_SECS, DOWN_SECS, RESTED_FIGHTS, TAVERN_REFRESH,
    LOG_MAX, ENEMY, XP, LOOT, LEGACY, RARITY_MULT, RARITY_WEIGHT, OFFLINE_CAP,
} from '../config.js';
import { makeRng } from '../rng.js';
import {
    CLASSES, CLASS_IDS, WANT, SLOTS, ZONES, STORY, EPICS, SIDE_VERBS, SIDE_OBJECTS, ITEM_BASES, ITEM_PREFIX, ITEM_SUFFIX,
    HANDLE_A, HANDLE_B, BIOS, PROLOGUE, ENDING, RARITY_NAMES,
} from './data.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const nid = (G) => ++G.nid;
export const xpNeed = (l) => Math.round(XP.base * Math.pow(l, XP.pow));
export const sellValue = (it) => Math.max(1, Math.round((1 + it.lvl) * RARITY_MULT[it.rar] * (1 + it.rar * 0.6)));
export const trainCost = (m) => Math.round(xpNeed(m.lvl) * 0.5);
export const fmtDur = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : m ? `${m}m ${s % 60}s` : `${s}s`; };

// ---------------------------------------------------------------- the game record
export function newGame(seed = 1) {
    return {
        v: 1, seed, rng: makeRng(seed), t: 0, phase: 'create', handle: '', nid: 0,
        mem: {}, party: [], inv: [], gold: 0, legacy: 0, hall: [],
        quest: null, prog: {}, done: {}, board: [], tavern: [], tavernT: TAVERN_REFRESH,
        policy: 'story', holdLvl: 0, streak: 0, opts: { autoRest: true, autoEquip: true, sellMax: 0 },
        won: false, maxZone: 0, log: [], last: null, waiting: false,
        stats: { kills: 0, fights: 0, wipes: 0, gold: 0, xp: 0, items: 0, quests: 0, levels: 0, sold: 0, bosses: 0, rests: 0 },
        seen: {},                         // rewards already announced to this player (older saves have none)
        events: [],                       // { type, ... } since the last drain; never saved
    };
}

// ---------------------------------------------------------------- unlocks: rewards for finishing quests
/** The Hercules graphics display is the reward for resolving any first quest (story, epic or job). Derived from the quest count every save already has, so older saves qualify with no migration. */
export const hgcUnlocked = (G) => G.stats.quests >= 1;
/** Announce each reward once (a log line and an `unlock` event). True when something new was announced. Also runs for saves from before the reward existed. */
export function claimUnlocks(G) {
    if (!hgcUnlocked(G) || G.seen?.hgc) return false;
    (G.seen ||= {}).hgc = true;
    log(G, 'QUEST REWARD: Hercules graphics unlocked! Options > Display.', 'good');
    ev(G, 'unlock', { what: 'hgc' });
    return true;
}

function log(G, text, k = 'sys') {
    G.log.push({ t: G.t, text, k });
    if (G.log.length > LOG_MAX) G.log.splice(0, G.log.length - LOG_MAX);
}
const ev = (G, type, extra) => G.events.push({ type, ...extra });

// ---------------------------------------------------------------- members
export function stats(G, m) {
    const c = CLASSES[m.cls], l = m.lvl - 1;
    let hp = c.hp + c.ghp * l + m.bonus.hp, atk = c.atk + c.gatk * l + m.bonus.atk;
    let def = c.def + c.gdef * l + m.bonus.def, mag = c.mag + c.gmag * l + m.bonus.mag;
    for (const s of SLOTS) {
        const it = m.eq[s];
        if (it) { hp += it.hp || 0; atk += it.atk || 0; def += it.def || 0; mag += it.mag || 0; }
    }
    const mult = 1 + Math.min(LEGACY.cap, G.legacy * LEGACY.per);
    hp *= mult; atk *= mult; def *= mult; mag *= mult;
    if (m.rested > 0) { atk *= 1.1; mag *= 1.1; }
    if (m.fat >= 80) { atk *= 0.75; mag *= 0.75; }
    return { hp: Math.round(hp), atk, def, mag };
}

function makeMember(G, o) {
    const m = {
        id: nid(G), name: o.name, cls: o.cls, face: o.face | 0, lvl: o.lvl || 1, xp: 0, hp: 1, fat: 0, st: 'reserve', restT: 0,
        rested: 0, bench: false, bonus: { hp: 0, atk: 0, def: 0, mag: 0, ...(o.bonus || {}) }, eq: { weapon: null, armor: null, charm: null },
        bio: o.bio || '', mc: !!o.mc, kills: 0, joined: G.t,
    };
    G.mem[m.id] = m;
    m.hp = stats(G, m).hp;
    return m;
}
export const roster = (G) => Object.values(G.mem).filter((m) => m.st !== 'retired').sort((a, b) => a.id - b.id);
export const partyMembers = (G) => G.party.map((id) => G.mem[id]).filter(Boolean);
export function partyAvg(G) {
    const p = partyMembers(G).filter((m) => m.hp > 0);
    return p.length ? p.reduce((a, m) => a + m.lvl, 0) / p.length : 0;
}
const maxHp = (G, m) => stats(G, m).hp;

function joinParty(G, m, at) {
    m.st = 'party'; m.bench = false;
    if (at != null && at <= G.party.length) G.party.splice(at, 0, m.id); else G.party.push(m.id);
}
function leaveParty(G, m) {
    const i = G.party.indexOf(m.id);
    if (i >= 0) G.party.splice(i, 1);
    return i;
}

// ---------------------------------------------------------------- items
export function makeItem(G, slot, lvl, rar, o = {}) {
    const m = RARITY_MULT[rar], tier = Math.min(5, Math.floor(lvl / 8));
    const kind = o.kind || (slot === 'weapon' ? (G.rng() < 0.5 ? 'blade' : 'staff') : slot);
    const base = ITEM_BASES[kind][tier];
    const prefix = rar > 0 ? G.rng.pick(ITEM_PREFIX[rar]) : '';
    const suffix = rar >= 2 && !o.name ? G.rng.pick(ITEM_SUFFIX) : '';
    const it = { id: nid(G), slot, kind, name: o.name || [prefix, base, suffix].filter(Boolean).join(' '), rar, lvl, atk: 0, def: 0, hp: 0, mag: 0, unique: !!o.name };
    if (slot === 'weapon') {
        const main = Math.round(3 + lvl * 1.15 * m), side = Math.round(lvl * 0.25 * m);
        if (kind === 'staff') { it.mag = main; it.atk = side; } else { it.atk = main; it.mag = side; }
    } else if (slot === 'armor') { it.def = Math.round(2 + lvl * 0.85 * m); it.hp = Math.round(5 + lvl * 3 * m); }
    else { it.hp = Math.round(3 + lvl * 1.4 * m); it.atk = Math.round(lvl * 0.35 * m); it.mag = Math.round(lvl * 0.35 * m); }
    return it;
}
export function itemValue(m, it) {
    if (!it) return 0;
    const w = WANT[m.cls];
    return w.atk * it.atk + w.def * it.def + w.hp * it.hp + w.mag * it.mag;
}
function rollRarity(G, bonus = 0) {
    let r = G.rng() * RARITY_WEIGHT.reduce((a, b) => a + b, 0), i = 0;
    for (; i < RARITY_WEIGHT.length - 1; i++) { r -= RARITY_WEIGHT[i]; if (r < 0) break; }
    return Math.min(4, i + bonus);
}
function sellItem(G, it, quiet) {
    const v = sellValue(it);
    G.gold += v; G.stats.gold += v; G.stats.sold++;
    if (!quiet) log(G, `Sold ${it.name} for ${v} gold.`, 'loot');
    return v;
}
function stash(G, it) {
    G.inv.push(it);
    while (G.inv.length > INV_MAX) {                         // a full pack sheds its cheapest, non-unique item
        let low = -1;
        G.inv.forEach((x, i) => { if (!x.unique && (low < 0 || sellValue(x) < sellValue(G.inv[low]))) low = i; });
        if (low < 0) break;
        sellItem(G, G.inv.splice(low, 1)[0], true);
    }
}
function tryAutoEquip(G, it) {
    let best = null, gain = 0.01;
    for (const m of roster(G)) {
        const g = itemValue(m, it) - itemValue(m, m.eq[it.slot]);
        if (g > gain) { gain = g; best = m; }
    }
    if (!best) return false;
    equipOn(G, best, it, true);
    return true;
}
function equipOn(G, m, it, auto) {
    const old = m.eq[it.slot];
    m.eq[it.slot] = it;
    m.hp = Math.min(m.hp, maxHp(G, m));
    ev(G, 'equip');
    log(G, `${m.name} ${auto ? 'finds a use for' : 'equips'} ${it.name}.`, 'loot');
    if (old) takeItem(G, old, true);
}
/**
 * Re-gear the whole party from everything they own: the pack and what they wear. Repeatedly hands the best-fitting item to the
 * member who gains most from it (what they drop goes back to the pack). Every step raises the party's total fit, so it ends.
 * Returns how many items changed hands.
 */
export function optimizeGear(G) {
    let moves = 0;
    for (let guard = 0; guard < 300; guard++) {
        let best = null, gain = 0.01;
        for (const m of roster(G)) for (const it of G.inv) { const g = itemValue(m, it) - itemValue(m, m.eq[it.slot]); if (g > gain) { gain = g; best = { m, it }; } }
        if (!best) break;
        G.inv.splice(G.inv.indexOf(best.it), 1);
        const old = best.m.eq[best.it.slot];
        best.m.eq[best.it.slot] = best.it;
        if (old) G.inv.push(old);
        moves++;
    }
    if (moves) for (const m of roster(G)) m.hp = Math.min(m.hp, maxHp(G, m));
    return moves;
}
function takeItem(G, it, swapped) {
    if (!swapped) G.stats.items++;
    if (!it.unique && G.opts.sellMax >= it.rar) { sellItem(G, it, true); return; }
    if (G.opts.autoEquip && !swapped && tryAutoEquip(G, it)) return;
    stash(G, it);
}
function dropLoot(G, lvl, bonus, label) {
    const slot = G.rng.pick(SLOTS);
    const it = makeItem(G, slot, lvl, rollRarity(G, bonus));
    log(G, `${label} ${it.name} [${RARITY_NAMES[it.rar]}] drops.`, 'loot');
    ev(G, 'loot', { rar: it.rar });
    takeItem(G, it, false);
    return it;
}

// ---------------------------------------------------------------- quests
export function questDef(G, kind, id) {
    if (kind === 'story') return STORY.find((s) => s.id === id) || null;
    if (kind === 'epic') return EPICS.find((s) => s.id === id) || null;
    return G.quest?.kind === 'side' && G.quest.id === id ? G.quest.side : G.board.find((b) => b.id === id) || null;
}
export const nextStory = (G) => STORY.find((s) => !G.done[s.id]) || null;
export const availableEpics = (G) => EPICS.filter((e) => G.done[e.unlock] && !G.done[e.id]);
const progKey = (q) => `${q.kind}:${q.id}`;

function genSide(G, forceLvl) {
    let zone = G.rng.int(0, G.won ? ZONES.length - 1 : G.maxZone);
    if (forceLvl) { zone = 0; while (zone < G.maxZone && ZONES[zone + 1].lvl <= forceLvl) zone++; }
    const lvl = forceLvl || ZONES[zone].lvl + G.rng.int(0, 5);
    const enc = G.rng.int(10, 18);
    let name;
    do { name = `${G.rng.pick(SIDE_VERBS)} ${G.rng.pick(SIDE_OBJECTS)}`; } while (G.board.some((b) => b.name === name) && G.board.length < 8);
    return { id: 'b' + nid(G), kind: 'side', name, zone, lvl, stages: [{ name: ZONES[zone].place, enc, text: `A job on the board: ${name.toLowerCase()} near ${ZONES[zone].place}.` }],
        gold: Math.round(lvl * enc * 2.4), xp: Math.round(xpNeed(Math.max(1, lvl)) * 0.12) };
}
function fillBoard(G) {
    while (G.board.length < 4) G.board.push(genSide(G));
    // there is always a job the party can handle: one at (or just under) their own level
    const avg = Math.max(1, Math.round(partyAvg(G) || 1));
    if (!G.board.some((b) => b.lvl <= avg && b.lvl >= avg - 3)) G.board[G.board.length - 1] = genSide(G, Math.max(1, avg - 1));
}

function startQuest(G, kind, id) {
    const def = questDef(G, kind, id);
    if (!def) return false;
    if (kind === 'side') G.board = G.board.filter((b) => b.id !== id);
    const p = kind === 'side' ? { stage: 0, enc: 0 } : G.prog[`${kind}:${id}`] || { stage: 0, enc: 0 };
    G.quest = { kind, id, stage: p.stage, enc: p.enc, timer: 0, side: kind === 'side' ? def : null };
    if (kind === 'side') fillBoard(G);
    if (kind === 'story' && p.stage === 0 && p.enc === 0) { log(G, `== CHAPTER ${STORY.indexOf(def) + 1}: ${def.name.toUpperCase()} ==`, 'story'); log(G, def.intro, 'story'); ev(G, 'story'); }
    else if (kind === 'epic' && p.stage === 0 && p.enc === 0) { log(G, `== EPIC: ${def.name.toUpperCase()} ==`, 'story'); log(G, def.intro, 'story'); ev(G, 'story'); }
    else log(G, `Quest: ${def.name}.`, 'sys');
    return true;
}
export function qdef(G) { return G.quest ? questDef(G, G.quest.kind, G.quest.id) : null; }

function startNext(G) {
    if (G.policy === 'hold') return;
    const avg = partyAvg(G) || (partyMembers(G)[0]?.lvl ?? 1);
    const want = Math.max(G.holdLvl, 0);
    const wantEpic = G.policy === 'epic' ? availableEpics(G)[0] : null;
    if (wantEpic && avg >= Math.max(wantEpic.minLvl, want)) { startQuest(G, 'epic', wantEpic.id); return; }
    const ns = nextStory(G);
    if ((G.policy === 'story' || G.policy === 'epic') && ns && avg >= Math.max(ns.minLvl, want)) { startQuest(G, 'story', ns.id); return; }
    // grind: the board quest closest to the party's level
    if (!G.board.length) fillBoard(G);
    let best = null;
    for (const b of G.board) if (b.lvl <= avg && (!best || b.lvl > best.lvl)) best = b;       // the hardest job they can take
    if (!best) best = G.board.reduce((a, b) => (b.lvl < a.lvl ? b : a), G.board[0]);
    startQuest(G, 'side', best.id);
}

function stageDone(G) {
    const q = G.quest, d = qdef(G), st = d.stages[q.stage];
    log(G, `Cleared: ${st.name}.`, 'good');
    q.stage++; q.enc = 0; q.timer = 0;
    if (q.stage >= d.stages.length) { questDone(G); return; }
    if (q.kind !== 'side') G.prog[progKey(q)] = { stage: q.stage, enc: 0 };
    log(G, d.stages[q.stage].text, 'story');
}

function bonusXp(G, frac) {
    const mem = roster(G).filter((m) => m.st === 'party' || m.st === 'reserve');
    for (const m of mem) gainXp(G, m, Math.round(xpNeed(m.lvl) * frac));
}

function questDone(G) {
    const q = G.quest, d = qdef(G);
    G.stats.quests++;
    ev(G, 'questdone', { kind: q.kind });
    if (q.kind === 'story') {
        const ch = STORY.indexOf(d);
        G.done[d.id] = true; delete G.prog[progKey(q)];
        G.maxZone = Math.min(ZONES.length - 1, ch + 1);
        const gold = 80 * (ch + 1) * (ch + 2);
        G.gold += gold; G.stats.gold += gold;
        log(G, `CHAPTER ${ch + 1} COMPLETE: you hold ${d.key}.`, 'good');
        log(G, d.outro, 'story');
        dropLoot(G, ZONES[ch].lvl + 5, 2, 'The chapter reward:');
        bonusXp(G, 0.3);
        G.holdLvl = 0;
        if (ch === STORY.length - 1) { G.won = true; for (const l of ENDING) log(G, l, 'story'); ev(G, 'ending'); }
    } else if (q.kind === 'epic') {
        G.done[d.id] = true; delete G.prog[progKey(q)];
        const gold = 60 * (d.zone + 1) * (d.zone + 2);
        G.gold += gold; G.stats.gold += gold;
        log(G, `EPIC COMPLETE: ${d.name}!`, 'good');
        log(G, d.outro, 'story');
        const it = makeItem(G, d.item.slot, ZONES[d.zone].lvl + 8, 4, { name: d.item.n, kind: d.item.kind });
        it.unique = true;
        log(G, `Legendary: ${it.name}!`, 'loot');
        ev(G, 'loot', { rar: 4 });
        takeItem(G, it, false);
        bonusXp(G, 0.35);
    } else {
        G.gold += d.gold; G.stats.gold += d.gold;
        log(G, `Quest complete: ${d.name}. +${d.gold}g`, 'good');
        bonusXp(G, 0.12);
        if (G.rng() < 0.3) dropLoot(G, d.lvl, 1, 'Quest reward:');
    }
    claimUnlocks(G);                                   // the first quest of any kind unlocks the Hercules display
    G.quest = null; G.streak = 0;
    startNext(G);
}

// ---------------------------------------------------------------- fighting
function gainXp(G, m, xp) {
    if (m.lvl >= MAX_LEVEL || xp <= 0) return;
    if (m.rested > 0) xp = Math.round(xp * 1.25);
    m.xp += xp; G.stats.xp += xp;
    while (m.lvl < MAX_LEVEL && m.xp >= xpNeed(m.lvl)) {
        m.xp -= xpNeed(m.lvl); m.lvl++; G.stats.levels++; m.trained = false;
        if (m.hp > 0) m.hp = Math.min(maxHp(G, m), m.hp + Math.round(maxHp(G, m) * 0.25));
        log(G, `${m.name} reaches level ${m.lvl}!`, 'lvl');
        ev(G, 'levelup', { id: m.id, lvl: m.lvl });
    }
    if (m.lvl >= MAX_LEVEL) m.xp = 0;
}

function makeFoe(G, def, L, boss) {
    const hp = (ENEMY.hp0 + ENEMY.hpL * L) * (def.hp || 1) * (boss ? ENEMY.bossHp : 1);
    return {
        name: def.n, art: def.a, lvl: L, boss, hp: Math.round(hp), max: Math.round(hp),
        atk: (ENEMY.atk0 + ENEMY.atkL * L) * (def.atk || 1) * (boss ? ENEMY.bossAtk : 1),
        def: (1 + ENEMY.defL * L) * (def.def || 1) * (boss ? ENEMY.bossDef : 1),
        xp: (ENEMY.xp0 + ENEMY.xpL * L) * (def.xp || 1) * (boss ? 4 : 1),
    };
}

function fight(G, foes, boss) {
    const party = partyMembers(G).filter((m) => m.hp > 0);
    const S = {}; for (const m of party) S[m.id] = stats(G, m);
    const lines = [], say = (t) => { if (lines.length < 12) lines.push(t); };
    const hitFoe = (f, raw, pierce = 0.5) => { const d = Math.max(1, Math.round(raw - f.def * pierce)); f.hp = Math.max(0, f.hp - d); return d; };
    let buff = 1, rounds = 0;
    const bards = party.filter((m) => m.cls === 'bard').length;
    if (bards) { buff = 1 + 0.1 * Math.min(2, bards); say(`The Bard strikes up an anthem. (+${Math.round((buff - 1) * 100)}% damage)`); }
    for (let r = 1; r <= (boss ? MAX_ROUNDS * 2 : MAX_ROUNDS); r++) {
        rounds = r;
        const able = party.filter((m) => m.hp > 0), live = () => foes.filter((f) => f.hp > 0);
        if (!able.length || !live().length) break;
        for (const m of able) {
            const s = S[m.id], tgts = live();
            if (!tgts.length) break;
            const f = tgts[0], c = CLASSES[m.cls];
            if (c.role === 'tank') { const d = hitFoe(f, s.atk * G.rng.range(0.9, 1.2) * buff); say(`${m.name} bashes ${f.name} for ${d}.`); }
            else if (c.role === 'crit') {
                const crit = G.rng() < 0.3, d = hitFoe(f, s.atk * G.rng.range(0.85, 1.15) * buff * (crit ? 2 : 1));
                say(`${m.name} ${crit ? 'BACKSTABS' : 'stabs'} ${f.name} for ${d}.`);
            } else if (c.role === 'magic') {
                let tot = 0; for (const x of tgts) tot += hitFoe(x, s.mag * 1.25 * G.rng.range(0.9, 1.15) * buff, 0.15);
                say(`${m.name} bursts the room for ${tot}.`);
            } else if (c.role === 'heal') {
                let w = null, wf = 0.8;
                for (const a of able) { const fr = a.hp / S[a.id].hp; if (fr < wf) { wf = fr; w = a; } }
                if (w) { const h = Math.round(s.mag * 1.4 + m.lvl); w.hp = Math.min(S[w.id].hp, w.hp + h); say(`${m.name} mends ${w.name} for ${h}.`); }
                else { const d = hitFoe(f, (s.atk * 0.8 + s.mag * 0.5) * buff); say(`${m.name} smites ${f.name} for ${d}.`); }
            } else if (c.role === 'multi') {
                for (let k = 0; k < 2; k++) { const t = G.rng.pick(live().length ? live() : [f]); if (t.hp <= 0) continue; const d = hitFoe(t, s.atk * 0.7 * G.rng.range(0.9, 1.15) * buff, 0.35); say(`${m.name} looses an arrow at ${t.name} for ${d}.`); }
            } else { const d = hitFoe(f, (s.atk * 0.7 + s.mag * 0.5) * buff); say(`${m.name} twangs ${f.name} for ${d}.`); }
        }
        for (const f of live()) {
            for (let k = 0; k < (f.boss ? 2 : 1); k++) {
                const alive = party.filter((m) => m.hp > 0);
                if (!alive.length) break;
                let tot = 0; for (const m of alive) tot += m.cls === 'knight' ? 3 : 1;
                let pick = G.rng() * tot, t = alive[0];
                for (const m of alive) { pick -= m.cls === 'knight' ? 3 : 1; if (pick < 0) { t = m; break; } }
                const d = Math.max(1, Math.round(f.atk * G.rng.range(0.8, 1.2) - S[t.id].def * 0.6));
                t.hp = Math.max(0, t.hp - d);
                say(`${f.name} hits ${t.name} for ${d}.${t.hp <= 0 ? ' ' + t.name + ' is down!' : ''}`);
            }
        }
    }
    const won = foes.every((f) => f.hp <= 0), wiped = party.every((m) => m.hp <= 0);
    return { won, wiped, rounds, lines };
}

function encounter(G) {
    const q = G.quest, d = qdef(G), st = d.stages[q.stage];
    const zone = ZONES[d.zone];
    const bossNow = !!st.boss && q.enc >= st.enc;
    const base = d.kind === 'side' ? d.lvl : zone.lvl + q.stage * 2;
    const foes = [];
    // on its own, the party will not walk into a boss it cannot beat: it goes and levels up first
    // (a quest the player started by hand skips this: they asked for it)
    if (bossNow && !q.force && partyAvg(G) < base + 2) {
        G.holdLvl = base + 2;
        log(G, `${zone.boss.n} is far too strong. The party goes to grind until level ${G.holdLvl}.`, 'sys');
        G.quest = null;
        startNext(G);
        return;
    }
    if (bossNow) foes.push(makeFoe(G, zone.boss, base + 3, true));
    else {
        const size = partyMembers(G).length;                 // bigger parties draw bigger crowds (and bigger xp)
        const cap = size >= 4 ? 4 : size >= 2 ? 3 : 2;
        const n = clamp(1 + (G.rng() < 0.55 ? 1 : 0) + (G.rng() < 0.2 ? 1 : 0) + (size >= 3 && G.rng() < 0.35 ? 1 : 0), 1, cap);
        for (let i = 0; i < n; i++) foes.push(makeFoe(G, G.rng.pick(zone.foes), Math.max(1, base + G.rng.int(-1, 1)), false));
    }
    if (bossNow) { log(G, `${foes[0].name} blocks the way!`, 'story'); ev(G, 'boss'); }
    const fought = partyMembers(G).filter((m) => m.hp > 0);
    const avgBefore = fought.reduce((a, m) => a + m.lvl, 0) / Math.max(1, fought.length);
    const r = fight(G, foes, bossNow);
    G.stats.fights++;
    for (const m of fought) { m.fat = Math.min(100, m.fat + (m.cls === 'knight' ? 2 : 2.5)); if (m.rested > 0) m.rested--; }
    G.last = { foes: foes.map((f) => ({ n: f.name, a: f.art, hp: f.hp, max: f.max, lvl: f.lvl, boss: f.boss })), won: r.won, wiped: r.wiped, rounds: r.rounds, lines: r.lines, t: G.t, boss: bossNow, xp: 0, gold: 0, drops: [] };
    // anyone knocked out goes to the Inn
    for (const m of fought) {
        if (m.hp <= 0) {
            leaveParty(G, m); m.st = 'rest'; m.restT = DOWN_SECS; m.fat = 0; G.stats.rests++;
            log(G, `${m.name} is carried to the Inn.`, 'bad');
        }
    }
    if (r.won) {
        const kills = foes.length;
        G.stats.kills += kills;
        let xp = 0, gold = 0;
        for (const f of foes) { xp += f.xp; gold += Math.round(f.lvl * 2.2 + G.rng.int(1, 4)) * (f.boss ? 5 : 1); }
        const act = fought.filter((m) => G.mem[m.id].st === 'party' || m.hp > 0);
        const each = xp / (1 + 0.1 * (Math.max(1, fought.length) - 1));
        for (const m of fought) { m.kills += 1; gainXp(G, m, Math.round(each)); }
        for (const m of roster(G)) if (m.st === 'reserve') gainXp(G, m, Math.round(each * XP.reserveShare));
        G.gold += gold; G.stats.gold += gold;
        G.last.xp = Math.round(each); G.last.gold = gold;
        log(G, `${foes.map((f) => f.name).join(', ')} defeated. +${Math.round(each)}xp +${gold}g`, 'hit');
        ev(G, 'hit', { boss: bossNow, kills });
        if (bossNow) G.stats.bosses++;
        if (bossNow || G.rng() < LOOT.chance + LOOT.perFoe * foes.length) {
            const it = dropLoot(G, Math.max(...foes.map((f) => f.lvl)), bossNow ? LOOT.bossTier : 0, 'Loot:');
            G.last.drops.push(it.name);
        }
        void act;
        if (bossNow) stageDone(G);
        else {
            q.enc++;
            if (!st.boss && q.enc >= st.enc) stageDone(G);
            else if (q.kind !== 'side') G.prog[progKey(q)] = { stage: q.stage, enc: q.enc };
        }
    } else if (r.wiped) {
        G.stats.wipes++; G.streak++;
        log(G, 'THE PARTY HAS FALLEN. The Inn takes them in.', 'bad');
        ev(G, 'wipe');
        q.enc = 0;
        if (q.kind !== 'side') G.prog[progKey(q)] = { stage: q.stage, enc: 0 };
        if (q.kind !== 'side' && G.streak >= 1) {      // lost: go and level up before trying again
            G.holdLvl = Math.floor(avgBefore) + 2;
            log(G, `The party retreats to grind until level ${G.holdLvl}.`, 'sys');
            G.quest = null; G.streak = 0;
            startNext(G);
        }
    } else if (bossNow && q.kind !== 'side') {         // a stalemate with a boss is a defeat: go and get stronger
        G.holdLvl = Math.floor(avgBefore) + 2;
        log(G, `${foes[0].name} cannot be worn down. The party retreats to grind until level ${G.holdLvl}.`, 'sys');
        q.enc = 0; G.prog[progKey(q)] = { stage: q.stage, enc: 0 };
        G.quest = null; G.streak = 0;
        startNext(G);
    } else {
        log(G, 'The foes scatter. The party moves on, a little bruised.', 'sys');
        ev(G, 'hit', { boss: false, kills: 0 });
    }
}

// ---------------------------------------------------------------- the clock
function finishRest(G, m) {
    m.st = 'reserve'; m.restT = 0; m.hp = maxHp(G, m); m.fat = 0; m.rested = RESTED_FIGHTS; m.bench = false;
    log(G, `${m.name} wakes rested and ready.`, 'good');
    ev(G, 'rested', { id: m.id });
}

function manage(G, timers = true) {
    for (const m of roster(G)) {
        if (m.st === 'rest') { if (timers) { m.restT--; if (m.restT <= 0) finishRest(G, m); } continue; }
        const mx = maxHp(G, m);
        if (m.st === 'party' && m.hp > 0) m.hp = Math.min(mx, m.hp + mx * 0.012);
        else if (m.st === 'reserve') { m.hp = Math.min(mx, m.hp + mx * 0.02); m.fat = Math.max(0, m.fat - 0.6); }
    }
    if (G.opts.autoRest) {
        for (let i = 0; i < G.party.length; i++) {
            const p = G.mem[G.party[i]];
            if (!(p.hp < maxHp(G, p) * 0.3 || p.fat >= 85)) continue;
            let r = null;
            for (const m of roster(G)) if (m.st === 'reserve' && !m.bench && m.hp >= maxHp(G, m) * 0.6 && m.fat < 60 && (!r || m.lvl > r.lvl)) r = m;
            if (!r) continue;
            leaveParty(G, p); p.st = 'rest'; p.restT = REST_SECS; G.stats.rests++;
            joinParty(G, r, i);
            log(G, `${p.name} goes to rest; ${r.name} steps in.`, 'sys');
            ev(G, 'swap');
        }
    }
    while (G.party.length < PARTY_MAX) {            // a free slot fills from the bench (never someone the player benched)
        let r = null;
        for (const m of roster(G)) if (m.st === 'reserve' && !m.bench && m.hp > 0 && (!r || m.lvl > r.lvl)) r = m;
        if (!r) break;
        joinParty(G, r);
    }
}

/** One game second. */
export function step(G) {
    if (G.phase !== 'play') return;
    G.t++;
    G.tavernT--;
    if (!G.seen?.hgc && G.stats.quests >= 1) claimUnlocks(G);        // a save from before the reward existed
    if (G.tavernT <= 0) { G.tavernT = TAVERN_REFRESH; fillTavern(G, true); }
    manage(G);
    if (!G.quest) startNext(G);
    const able = partyMembers(G).some((m) => m.hp > 0);
    G.waiting = !able;
    if (!G.quest || !able) return;
    G.quest.timer++;
    if (G.quest.timer >= ENC_TICKS) { G.quest.timer = 0; encounter(G); }
}

/** Offline progress: run the clock ahead. Events are dropped (the view shows a report instead). */
export function advance(G, secs, { keepEvents = false } = {}) {
    secs = Math.min(Math.max(0, Math.floor(secs)), OFFLINE_CAP);
    for (let i = 0; i < secs; i++) { step(G); if (!keepEvents) G.events.length = 0; }
    return secs;
}

// ---------------------------------------------------------------- the Inn
function genCandidate(G) {
    const avg = Math.max(1, Math.round(partyAvg(G) || 1));
    const lvl = Math.max(1, avg + G.rng.int(-2, 1));
    const pts = G.rng.int(0, 3), keys = ['hp', 'atk', 'def', 'mag'], bonus = { hp: 0, atk: 0, def: 0, mag: 0 };
    for (let i = 0; i < pts; i++) bonus[G.rng.pick(keys)] += 1;
    bonus.hp *= 5;
    return { id: 'c' + nid(G), name: G.rng.pick(HANDLE_A) + G.rng.pick(HANDLE_B), cls: G.rng.pick(CLASS_IDS), face: G.rng.int(0, 3), lvl, bonus, bio: G.rng.pick(BIOS), cost: 40 + lvl * 28 };
}
function fillTavern(G, fresh) {
    if (fresh) G.tavern = [];
    while (G.tavern.length < 3) G.tavern.push(genCandidate(G));
}

// ---------------------------------------------------------------- commands
const no = (msg) => ({ ok: false, msg });
const yes = (msg) => ({ ok: true, msg });
const NAME_RE = /^[A-Za-z0-9_.\- ]{1,12}$/;

/** Everything the player can do. The UI, the bot and the tests all go through here. */
export function act(G, c) {
    const m = c.id != null ? G.mem[c.id] : null;
    switch (c.t) {
        case 'newchar': {
            if (G.phase !== 'create') return no('You already have a character.');
            const name = String(c.name || '').trim();
            if (!NAME_RE.test(name)) return no('Handles are 1-12 letters, digits, spaces, _ . -');
            if (!CLASSES[c.cls]) return no('Pick a class.');
            const pts = c.pts || {}, sum = ['hp', 'atk', 'def', 'mag'].reduce((a, k) => a + Math.max(0, pts[k] | 0), 0);
            if (sum > 6) return no('You only have 6 points to spend.');
            const mc = makeMember(G, { name, cls: c.cls, face: c.face | 0, mc: true, bonus: { hp: (pts.hp | 0) * 5, atk: pts.atk | 0, def: pts.def | 0, mag: pts.mag | 0 }, bio: 'A Caller from the outside.' });
            G.handle = name; G.phase = 'play'; G.gold = 25;
            const w = makeItem(G, 'weapon', 1, 0, { kind: c.cls === 'mage' || c.cls === 'cleric' ? 'staff' : 'blade' });
            mc.eq.weapon = w; mc.hp = maxHp(G, mc);
            joinParty(G, mc);
            fillTavern(G); fillBoard(G);
            for (const l of PROLOGUE) log(G, l, 'story');
            log(G, `Handle registered: ${name} the ${CLASSES[c.cls].name}.`, 'good');
            ev(G, 'newchar');
            startNext(G);
            return yes('Welcome to the Door.');
        }
        case 'recruit': {
            const cand = G.tavern[c.idx];
            if (!cand) return no('Nobody there.');
            if (roster(G).length >= ROSTER_MAX) return no(`The roster is full (${ROSTER_MAX}). Retire someone first.`);
            if (G.gold < cand.cost) return no(`You need ${cand.cost} gold.`);
            G.gold -= cand.cost;
            G.tavern.splice(c.idx, 1); fillTavern(G);
            const nm = makeMember(G, cand);
            if (G.party.length < PARTY_MAX) joinParty(G, nm);
            log(G, `${nm.name} the ${CLASSES[nm.cls].name} (L${nm.lvl}) joins you for ${cand.cost}g.`, 'good');
            if (G.opts.autoEquip && optimizeGear(G)) log(G, 'The party re-gears with what is in the pack.', 'loot');
            ev(G, 'recruit');
            return yes(`${nm.name} joins.`);
        }
        case 'reroll': {
            const cost = 20 + Math.round(partyAvg(G) * 4);
            if (G.gold < cost) return no(`A fresh round of faces costs ${cost} gold.`);
            G.gold -= cost; fillTavern(G, true); G.tavernT = TAVERN_REFRESH;
            return yes('New faces at the bar.');
        }
        case 'add': {
            if (!m || m.st !== 'reserve') return no('Only a rested member on the bench can join.');
            if (G.party.length >= PARTY_MAX) return no(`The party is full (${PARTY_MAX}). Bench someone first.`);
            if (m.hp <= 0) return no('They are knocked out.');
            joinParty(G, m); ev(G, 'equip'); log(G, `${m.name} joins the party.`, 'sys');
            return yes(`${m.name} joins the party.`);
        }
        case 'bench': {
            if (!m || m.st !== 'party') return no('They are not in the party.');
            if (G.party.length <= 1) return no('The party needs at least one member.');
            leaveParty(G, m); m.st = 'reserve'; m.bench = true; log(G, `${m.name} sits out.`, 'sys');
            return yes(`${m.name} is on the bench.`);
        }
        case 'rest': {
            if (!m || (m.st !== 'party' && m.st !== 'reserve')) return no('They cannot rest right now.');
            leaveParty(G, m); m.st = 'rest'; m.restT = REST_SECS; m.bench = false; G.stats.rests++;
            log(G, `${m.name} checks in to the Inn (${REST_SECS}s).`, 'sys'); ev(G, 'rest');
            manage(G, false);
            return yes(`${m.name} is resting.`);
        }
        case 'finishrest': {
            if (!m || m.st !== 'rest') return no('They are not resting.');
            const cost = Math.max(10, m.lvl * 8);
            if (G.gold < cost) return no(`A hot meal and a good bed costs ${cost} gold.`);
            G.gold -= cost; finishRest(G, m); manage(G, false); ev(G, 'rest');
            return yes(`${m.name} is up and rested.`);
        }
        case 'retire': {
            if (!m || m.st === 'retired') return no('Nobody to retire.');
            if (m.mc) return no('You cannot retire yourself: you are the Caller.');
            leaveParty(G, m);
            for (const s of SLOTS) if (m.eq[s]) { stash(G, m.eq[s]); m.eq[s] = null; }
            m.st = 'retired'; G.legacy += m.lvl;
            G.hall.push({ name: m.name, cls: m.cls, face: m.face, lvl: m.lvl, kills: m.kills, at: G.t });
            log(G, `${m.name} retires to the Hall of Legends. The whole party feels it. (+${m.lvl} legacy)`, 'good');
            ev(G, 'retire');
            manage(G, false);
            return yes(`${m.name} retires.`);
        }
        case 'train': {
            if (!m || m.st === 'retired' || m.st === 'rest') return no('They cannot study right now.');
            if (m.lvl >= MAX_LEVEL) return no('Nothing left to learn.');
            if (m.trained) return no('They have studied enough for this level.');
            const cost = trainCost(m);
            if (G.gold < cost) return no(`Studying costs ${cost} gold.`);
            G.gold -= cost; m.trained = true;
            log(G, `${m.name} studies the old manuals (${cost}g).`, 'sys');
            gainXp(G, m, Math.round(xpNeed(m.lvl) * 0.4));
            ev(G, 'train');
            return yes(`${m.name} learns a lot.`);
        }
        case 'equip': {
            const i = G.inv.findIndex((x) => x.id === c.item);
            if (i < 0 || !m || m.st === 'retired') return no('Nothing to equip.');
            const it = G.inv.splice(i, 1)[0];
            equipOn(G, m, it, false);
            return yes(`${m.name} equips ${it.name}.`);
        }
        case 'unequip': {
            const it = m?.eq[c.slot];
            if (!it) return no('Nothing there.');
            m.eq[c.slot] = null; m.hp = Math.min(m.hp, maxHp(G, m)); stash(G, it);
            return yes(`${it.name} goes in the pack.`);
        }
        case 'sell': {
            const i = G.inv.findIndex((x) => x.id === c.item);
            if (i < 0) return no('Nothing to sell.');
            const v = sellItem(G, G.inv.splice(i, 1)[0], false); ev(G, 'sell');
            return yes(`Sold for ${v} gold.`);
        }
        case 'selljunk': {
            const max = c.max ?? 0; let n = 0, v = 0;
            G.inv = G.inv.filter((x) => { if (x.rar <= max && !x.unique) { v += sellItem(G, x, true); n++; return false; } return true; });
            if (n) { log(G, `Sold ${n} item${n === 1 ? '' : 's'} for ${v} gold.`, 'loot'); ev(G, 'sell'); }
            return n ? yes(`Sold ${n} for ${v} gold.`) : no('No junk to sell.');
        }
        case 'autoequip': {
            const n = optimizeGear(G);
            if (!n) return no('Everyone already wears the best gear they can.');
            log(G, `Gear up: the party re-equips (${n} change${n === 1 ? '' : 's'}).`, 'loot'); ev(G, 'equip');
            return yes(`Re-equipped the party: ${n} change${n === 1 ? '' : 's'}.`);
        }
        case 'quest': {
            const def = questDef(G, c.kind, c.qid);
            if (!def) return no('No such quest.');
            if (c.kind === 'story') { if (G.done[def.id]) return no('Already cleared.'); if (nextStory(G)?.id !== def.id) return no('Finish the earlier chapters first.'); }
            if (c.kind === 'epic' && !availableEpics(G).some((e) => e.id === def.id)) return no('That epic is not open yet.');
            if (G.quest) G.quest.timer = 0;
            startQuest(G, c.kind, c.qid); G.quest.force = true; ev(G, 'story');
            return yes(`Started ${def.name}.`);
        }
        case 'abandon': {
            if (!G.quest) return no('No quest running.');
            log(G, `Abandoned: ${qdef(G).name}.`, 'sys'); G.quest = null; G.policy = 'hold';
            return yes('The party waits at the Door.');
        }
        case 'policy': {
            if (!['story', 'epic', 'side', 'hold'].includes(c.v)) return no('Unknown policy.');
            G.policy = c.v; G.holdLvl = 0;
            if (!G.quest) startNext(G);
            return yes(`Policy: ${c.v}.`);
        }
        case 'opt': {
            if (c.k === 'sellMax') G.opts.sellMax = clamp(c.v | 0, -1, 4);
            else if (c.k === 'autoRest' || c.k === 'autoEquip') {
                G.opts[c.k] = !!c.v;
                if (c.k === 'autoEquip' && c.v && optimizeGear(G)) { log(G, 'Auto-equip is on: the party re-gears.', 'loot'); ev(G, 'equip'); }
            } else return no('Unknown option.');
            return yes('Saved.');
        }
        default: return no('Unknown command.');
    }
}

// ---------------------------------------------------------------- views for the UI
export function questView(G) {
    const q = G.quest;
    if (!q) return null;
    const d = qdef(G), st = d.stages[q.stage];
    return { kind: q.kind, name: d.name, stage: q.stage, stages: d.stages.length, stageName: st.name, enc: q.enc, encMax: st.enc, boss: !!st.boss, bossReady: !!st.boss && q.enc >= st.enc, timer: q.timer, zone: d.zone, lvl: d.lvl ?? d.minLvl };
}
export const keycodes = (G) => STORY.filter((s) => G.done[s.id]).length;

// ---------------------------------------------------------------- save, load
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}
export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.seen ||= {};                                    // saves from before rewards were tracked
    G.rng.setState(rngState);
    return G;
}

/** A compact record of the counters a "while you were away" report compares. */
export function tally(G) {
    return { ...G.stats, goldNow: G.gold, lvlSum: roster(G).reduce((a, m) => a + m.lvl, 0), chapters: keycodes(G), epics: EPICS.filter((e) => G.done[e.id]).length, t: G.t };
}
