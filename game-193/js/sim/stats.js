// Everything that turns choices into numbers: one bag of modifiers, gathered from every layer, and the units built from it.
// Pure, like all of js/sim.
import { ART_STEP, GROW, FOE_GROW, HERO_BASE, FOE_BASE, REALM_LEVELS, DIFFICULTY, BOSS } from '../config.js';
import { STATIONS, INSIGHTS, PATHS, CHARMS, MEALS, REALMS, ART_IDS } from './data/base.js';
import { MARKS, BOONS, KEEPSAKES } from './data/marks.js';
import { COMPANIONS, BOND_AT } from './data/companions.js';
import { FOES } from './data/foes.js';
import { WHEEL } from './data/elements.js';

export const realmOf = (G) => Math.min(REALMS.length - 1, Math.floor((G.hero.level - 1) / REALM_LEVELS));
export const bondOf = (G, id) => { const b = G.comp[id]?.bond ?? 0; let n = 0; while (n < BOND_AT.length && b >= BOND_AT[n]) n++; return n; };
export const stationLvl = (G, id) => G.stations[id]?.lvl ?? 0;
const allNodes = [...PATHS.might.nodes, ...PATHS.mercy.nodes];
export const nodeById = (id) => allNodes.find((n) => n.id === id);
export const perkById = (st, id) => Object.values(STATIONS[st].perks).flat().find((p) => p.id === id);
const MAXED = new Set(['revive']);      // these do not add up: the best one counts

/** Every modifier the player has right now, summed. journey: include marks and the packed meal. */
export function gather(G, { journey = true } = {}) {
    const m = {};
    const add = (o, k = 1) => { for (const key in o || {}) m[key] = MAXED.has(key) ? Math.max(m[key] || 0, o[key]) : (m[key] || 0) + o[key] * k; };
    for (const id in G.stations) {
        const s = G.stations[id];
        if (!s.lvl) continue;
        add(STATIONS[id].mods(s.lvl));
        for (const p of s.perks) add(perkById(id, p)?.mods);
    }
    for (const id of G.hero.insights) for (const pair of INSIGHTS) for (const i of pair || []) if (i.id === id) add(i.mods);
    for (const id of G.hero.nodes) add(nodeById(id)?.mods);
    const ck = 1 + (Math.max(1, stationLvl(G, 'wood')) - 1) * 0.07;
    for (const id of G.hero.charms) { const o = {}; for (const [k, v] of Object.entries(CHARMS[id].mods)) o[k] = v >= 1 ? v : v * ck; add(o); }
    for (const b in G.boons) add(BOONS[b]?.[G.boons[b]]?.mods);
    for (const c in G.keepsakes || {}) add(KEEPSAKES[c][G.keepsakes[c]].mods);
    if (G.seals) { add({ dmg: 0.02 * G.seals, hp: 0.02 * G.seals, heal: 0.02 * G.seals }); }
    if (m.kinDmg) { m.dmg = (m.dmg || 0) + Math.min(0.15, m.kinDmg * Object.keys(G.spirits).length); }
    if (journey && G.J) {
        for (const id of G.J.marks) add(MARKS[id].mods);
        if (G.J.meal) {
            const k = 1 + (Math.max(1, stationLvl(G, 'mill')) - 1) * 0.08, o = {};
            for (const [key, v] of Object.entries(MEALS[G.J.meal].mods)) o[key] = v >= 1 ? v : v * k;
            add(o);
            for (const p of G.stations.mill?.perks || []) add(perkById('mill', p)?.meal);
        }
        if (G.J.whet) m.whet = WHEEL.indexOf(G.J.whet) + 1;
        if (m.mercyStack) { const v = m.mercyStack * G.J.freed + (m.kinFreed || 0) * Math.min(20, Object.keys(G.spirits).length); m.dmg = (m.dmg || 0) + v; m.heal = (m.heal || 0) + v; }
        if (m.slayStack) m.dmg = (m.dmg || 0) + m.slayStack * G.J.slain;
    }
    return m;
}

export const artLv = (G, k, m) => (G.hero.arts[k]?.lv ?? 0) + (m?.arts || 0);
export const temperMul = (G) => 1 + 0.06 * G.hero.temper;

/** The numbers of 'hero' or a companion id at the current level. */
export function statsOf(G, id, m = gather(G)) {
    const p = GROW ** (G.hero.level - 1);
    const c = id === 'hero' ? null : COMPANIONS[id];
    const share = c ? 0.7 : 1;                              // companions learn most of what you train
    const bond = c ? 1 + 0.03 * bondOf(G, id) : 1;
    const k = {};
    for (const a of ART_IDS) k[a] = 1 + ART_STEP * artLv(G, a, m) * share;
    const cs = c ? c.stats : { hp: 1, might: 1, brush: 1, mercy: 1, guard: 1, grace: 1 };
    const t = temperMul(G);
    const s = {
        hp: Math.round(HERO_BASE.hp * p * cs.hp * k.vigor * bond * (1 + (m.hp || 0))),
        might: HERO_BASE.might * p * cs.might * k.might * t * bond,
        brush: HERO_BASE.brush * p * cs.brush * k.brush * t * bond,
        mercy: HERO_BASE.mercy * p * cs.mercy * k.mercy * t * bond,
        guard: HERO_BASE.guard * p * cs.guard * k.guard * (1 + 0.03 * G.hero.temper) * bond * (1 + (m.guard || 0)),
        crit: 0.05 * cs.grace + 0.0045 * artLv(G, 'grace', m) * share + (m.crit || 0),
    };
    if (m.mercyDmg) { s.might += s.mercy * m.mercyDmg; s.brush += s.mercy * m.mercyDmg; }
    return s;
}

/** One figure for "how strong are we", shown on the map next to a land's strength. */
export function power(G) {
    const m = gather(G, { journey: false });
    const ids = ['hero', ...G.party];
    let v = 0;
    for (const id of ids) { const s = statsOf(G, id, m); v += (s.hp / 6 + Math.max(s.might, s.brush, s.mercy) * 1.6 + s.guard * 0.6) * (1 + (m.dmg || 0) * 0.5); }
    let ranks = 0;
    for (const id of G.hero.loadout) ranks += (G.hero.skills[id]?.rank || 1) - 1;
    return Math.round(v * (1 + ranks * 0.012));
}
export function foePower(lvl) { return Math.round((FOE_BASE.hp / 6 * 1.6 + FOE_BASE.atk * 1.6 + FOE_BASE.guard * 0.6) * FOE_GROW ** (lvl - 1) * 1.46 * (lvl < 6 ? 0.8 : 1)); }      // scaled so that equal strength came through about two times in three (dev/roadcheck.mjs)

export function makeFoe(G, id, lvl, uid, { hpMul = 1, atkMul = 1, elder = false } = {}) {
    const f = FOES[id], p = FOE_GROW ** (lvl - 1), d = DIFFICULTY[G.diff]?.foe ?? 1;
    if (f.boss) { hpMul *= BOSS.hp; atkMul *= BOSS.atk; }
    if (elder) { hpMul *= 1.75; atkMul *= 1.12; }
    if (G.scroll > 1) { hpMul *= 1 + 0.06 * (G.scroll - 1); atkMul *= 1 + 0.06 * (G.scroll - 1); }
    const hp = Math.round(FOE_BASE.hp * p * f.hp * hpMul * (DIFFICULTY[G.diff]?.hp ?? 1));
    return {
        uid, side: 'e', ref: id, name: elder ? 'Elder ' + f.name.replace(/^The /, '') : f.name, el: f.el, lvl, hp, maxhp: hp, atk: FOE_BASE.atk * p * f.atk * atkMul * d, guard: FOE_BASE.guard * p * f.guard,
        strings: f.strings + (elder ? 1 : 0), maxStrings: f.strings + (elder ? 1 : 0), elder, collapsed: 0, st: {}, shield: 0, acts: f.acts || 1, intents: [], alive: true, boss: !!f.boss, elite: !!f.elite, trait: f.trait || null,
    };
}
export function makeAlly(G, id, uid, m) {
    const s = statsOf(G, id, m), c = id === 'hero' ? null : COMPANIONS[id];
    const share = G.J?.hp?.[id] ?? 1;
    const u = { uid, side: 'p', ref: id, name: c ? c.name : G.name, el: c ? c.el : G.hero.el, hp: Math.max(1, Math.round(s.hp * share)), maxhp: s.hp, ...s, st: {}, shield: 0, alive: true, acted: false, used: {} };
    u.maxhp = s.hp; u.hp = Math.max(1, Math.round(s.hp * share));
    return u;
}

/** What the hero or a companion can do in battle right now. */
export function kitOf(G, id) {
    if (id === 'hero') return G.B?.kind === 'prologue' ? ['ember', 'bow', 'crescent', 'rain'] : G.hero.loadout.slice();
    const b = bondOf(G, id), s = COMPANIONS[id].skills;
    return [s[0], s[1], ...(b >= 2 ? [s[2]] : []), ...(b >= 4 ? [s[3]] : [])];
}
export const loadoutSize = (G) => 4 + (realmOf(G) >= 2 ? 1 : 0) + (realmOf(G) >= 5 ? 1 : 0);
