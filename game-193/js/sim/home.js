// Willowmere: building, crafting, learning, cultivating, and what the incense clock banks while you are away.
import { BANK_HOURS, REALM_LEVELS, MAX_LEVEL } from '../config.js';
import { PERK_AT, STATIONS, STATION_IDS, MATS, MAX_STATION, TEAS, MEALS, CHARMS, INSIGHTS, PATHS, TIER_NEEDS, ART_IDS } from './data/base.js';
import { HERO_SKILLS, RANK_PAGES, MAX_RANK, SKILLS } from './data/skills.js';
import { COMPANIONS } from './data/companions.js';
import { MARKS } from './data/marks.js';
import { AWAY } from './data/story.js';
import { FOES } from './data/foes.js';
import { gather, realmOf, stationLvl, nodeById, perkById, loadoutSize } from './stats.js';
import { startBattle } from './battle.js';

const ev = (G, type, o = {}) => G.events.push({ type, ...o });
export const afford = (G, cost) => Object.entries(cost).every(([k, v]) => G.res[k] >= v);
export function pay(G, cost) { if (!afford(G, cost)) return false; for (const k in cost) G.res[k] -= cost[k]; return true; }
export function gain(G, k, n) { n = Math.round(n); if (n > 0) { G.res[k] += n; ev(G, 'gain', { k, n }); } return n; }

// ------------------------------------------------------------------ cultivation
export const levelCost = (L) => Math.round(35 * 1.168 ** (L - 1) * (1 + (L - 1) * 0.06));
export const atGate = (G) => G.hero.level % REALM_LEVELS === 0 && G.hero.level < MAX_LEVEL;      // the next level is a new realm
export function cultivate(G) {
    if (G.hero.level >= MAX_LEVEL || atGate(G)) return false;
    if (!pay(G, { karma: levelCost(G.hero.level) })) return false;
    G.hero.level++; G.stats.levels++;
    ev(G, 'level', { level: G.hero.level });
    return true;
}
/** The tribulation: alone, against your own Heart-Shadow, at the gate of the next realm. */
export function trial(G) {
    if (!atGate(G) || G.J || G.B) return false;
    if (!pay(G, { karma: levelCost(G.hero.level) })) return false;
    const r = realmOf(G);
    startBattle(G, { kind: 'trial', list: ['shadow'], lvl: G.hero.level, bg: '7', party: ['hero'], hpMul: (0.3 + r * 0.055) * (1 - (gather(G).trial || 0)), atkMul: 0.6 + r * 0.045, say: null });
    return true;
}
export function insight(G, id) {
    const p = G.pendingInsight;
    if (!p || !INSIGHTS[p].some((i) => i.id === id)) return false;
    G.hero.insights.push(id); G.pendingInsight = 0;
    ev(G, 'insight', { id });
    return true;
}
export const artCost = (lv) => Math.round(14 * 1.115 ** lv);
export function artXp(G, k, n) {
    const a = G.hero.arts[k];
    a.xp += n * (1 + (gather(G, { journey: false }).artxp || 0));
    while (a.xp >= artCost(a.lv) && a.lv < 60) { a.xp -= artCost(a.lv); a.lv++; ev(G, 'art', { k, lv: a.lv }); }
}

// ------------------------------------------------------------------ paths
export function nodeState(G, path, n) {
    if (G.hero.nodes.includes(n.id)) return 'owned';
    const owned = PATHS[path].nodes.filter((x) => G.hero.nodes.includes(x.id)).length;
    if (owned < TIER_NEEDS[n.tier]) return 'locked';
    return G.hero[path === 'might' ? 'resolve' : 'compassion'] >= n.cost ? 'open' : 'poor';
}
export function takeNode(G, id) {
    const path = PATHS.might.nodes.some((n) => n.id === id) ? 'might' : 'mercy', n = nodeById(id);
    if (!n || nodeState(G, path, n) !== 'open') return false;
    G.hero[path === 'might' ? 'resolve' : 'compassion'] -= n.cost;
    G.hero.nodes.push(id);
    if (n.skill && !G.hero.skills[n.skill]) { G.hero.skills[n.skill] = { rank: 1, tech: null }; if (G.hero.loadout.length < loadoutSize(G)) G.hero.loadout.push(n.skill); }
    ev(G, 'node', { id });
    return true;
}

// ------------------------------------------------------------------ stations
export const isUnlocked = (G, id) => STATIONS[id].unlock === 0 ? true : STATIONS[id].unlock === 1 ? !!G.regions[1]?.done || G.hero.level >= 5 : !!G.regions[2]?.done || G.hero.level >= 10;
export function stationCost(G, id) {
    const l = stationLvl(G, id), c = {};
    for (const [k, v] of Object.entries(STATIONS[id].cost)) c[k] = Math.round(v * 1.5 * 1.52 ** l * (l === 0 ? 0.7 : 1));
    if (l >= 3) c.coin = Math.round(12 * 1.5 ** (l - 2));
    return c;
}
export const stationCap = (G) => Math.min(MAX_STATION, 2 + realmOf(G) + (realmOf(G) >= 3 ? 1 : 0));       // the base grows as you grow
export function build(G, id) {
    if (!isUnlocked(G, id) || stationLvl(G, id) >= stationCap(G)) return false;
    if (!pay(G, stationCost(G, id))) return false;
    const s = G.stations[id] || (G.stations[id] = { lvl: 0, perks: [], helper: null });
    s.lvl++;
    ev(G, 'build', { id, lvl: s.lvl });
    return true;
}
export function openPerk(G, id) {
    const s = G.stations[id]; if (!s) return 0;
    for (const at of PERK_AT) if (s.lvl >= at && !s.perks.some((p) => STATIONS[id].perks[at].some((x) => x.id === p))) return at;
    return 0;
}
export function choosePerk(G, id, perk) {
    const at = openPerk(G, id);
    if (!at || !STATIONS[id].perks[at].some((p) => p.id === perk)) return false;
    G.stations[id].perks.push(perk);
    ev(G, 'perk', { id, perk });
    return true;
}
export const helperSlots = (G) => stationLvl(G, 'grove') ? Math.min(7, 1 + Math.ceil(stationLvl(G, 'grove') * 0.6)) : 0;
export const helpersUsed = (G) => Object.values(G.stations).filter((s) => s.helper).length;
export const helperPower = (G) => 0.15 + stationLvl(G, 'grove') * 0.03;
export function setHelper(G, id, foe) {
    const s = G.stations[id];
    if (!s?.lvl || !stationLvl(G, 'grove') || id === 'grove') return false;
    if (foe === null) { s.helper = null; return true; }
    if (!G.spirits[foe] || Object.values(G.stations).some((x) => x.helper === foe)) return false;
    if (!s.helper && helpersUsed(G) >= helperSlots(G)) return false;
    s.helper = foe;
    ev(G, 'helper', { id, foe });
    return true;
}

// ------------------------------------------------------------------ the incense clock
/** What sort of incense is burning: it leans the whole clock one way. */
export const BURN = { even: { karma: 1, art: 1, goods: 1 }, sandal: { karma: 1.5, art: 0.7, goods: 0.7 }, pine: { karma: 0.7, art: 1.9, goods: 0.7 }, cedar: { karma: 0.7, art: 0.7, goods: 1.5 } };
/** What one hour banks, per material, and how much training. */
export function rates(G) {
    const out = {}, realm = realmOf(G), hp = helperPower(G);
    let all = 1;
    for (const id in G.stations) for (const p of G.stations[id].perks) all += perkById(id, p)?.idle?.all || 0;
    for (const id of STATION_IDS) {
        const s = G.stations[id];
        if (!s?.lvl) continue;
        const helper = s.helper ? 1 + hp + (FOES[s.helper]?.elite ? 0.1 : 0) : 1;
        for (const [k, v] of Object.entries(STATIONS[id].yields)) {
            let r = k === 'karma' ? levelCost(Math.min(MAX_LEVEL - 1, G.hero.level)) * 0.038 * (1 + 0.16 * (s.lvl - 1))
                : k === 'art' ? artCost(G.hero.arts[G.focus].lv) * 0.075 * (1 + 0.1 * (s.lvl - 1))
                    : k === 'page' ? v * (1 + 0.25 * (s.lvl - 1)) * (1 + 0.08 * realm) : v * (1 + 0.42 * (s.lvl - 1)) * (1 + 0.16 * realm);
            for (const p of s.perks) r *= 1 + (perkById(id, p)?.idle?.[k] || 0);
            r *= BURN[G.burn || 'even'][k === 'karma' ? 'karma' : k === 'art' ? 'art' : 'goods'];
            if (k === 'karma') r *= 1 + (gather(G, { journey: false }).karma || 0);
            out[k] = (out[k] || 0) + r * helper * all;
        }
    }
    return out;
}
export function tick(G, hours) {
    if (!(hours > 0)) return;
    G.bank.h = Math.min(BANK_HOURS, G.bank.h + hours);
}
export function banked(G) { const r = rates(G), o = {}; for (const k in r) o[k] = Math.floor(r[k] * G.bank.h); return o; }
/** Gather everything the clock has banked. */
export function collect(G) {
    const h = G.bank.h, got = banked(G);
    if (h < 0.02 || !Object.values(got).some((v) => v > 0)) return false;
    G.bank.h = 0;
    for (const k in got) if (k !== 'art') G.res[k] += got[k];
    if (got.art) {
        artXp(G, G.focus, got.art);
        if (G.spar && G.comp[G.spar]?.joined) { artXp(G, COMPANIONS[G.spar].dojo, got.art * 0.6); addBond(G, G.spar, Math.min(2.5, h * 0.1)); }
    }
    let bed = null;
    if (h >= 4 && G.bed && stationLvl(G, 'garden') && teaCount(G) < teaCap(G) + 1) { bed = G.bed; G.teas[bed] = (G.teas[bed] || 0) + 1; }
    const names = Object.values(G.stations).map((s) => s.helper).filter(Boolean);
    const who = names.slice(), lines = AWAY.slice(), tale = () => { const f = who.splice(G.rng.int(0, who.length - 1), 1)[0], line = lines.splice(G.rng.int(0, lines.length - 1), 1)[0]; return { f, text: line.replace('{s}', 'The ' + FOES[f].name.replace(/^The /, '')) }; };
    const notes = names.length && h >= 1 ? [tale(), ...(names.length > 1 && h > 6 ? [tale()] : [])] : [], note = notes[0]?.text || null;
    ev(G, 'collect', { got, h, note, notes, bed });
    G.lastNote = note;
    return true;
}

// ------------------------------------------------------------------ making things
export const teaCap = (G) => 2 + Math.floor(stationLvl(G, 'garden') / 3) + (gather(G, { journey: false }).teaSlots || 0);
export const teaCount = (G) => Object.values(G.teas).reduce((a, b) => a + b, 0);
export function brew(G, id) {
    const t = TEAS[id];
    if (!t || t.cross || !stationLvl(G, 'garden') || realmOf(G) < t.realm || teaCount(G) >= teaCap(G)) return false;
    if (!pay(G, { herb: teaCost(G, id) })) return false;
    G.teas[id] = (G.teas[id] || 0) + 1; ev(G, 'brew', { id });
    return true;
}
export const teaCost = (G, id) => Math.round(TEAS[id].herb * (1 + realmOf(G) * 0.5));
export const mealCost = (G, id) => Math.round(MEALS[id].grain * (1 + realmOf(G) * 0.45));
export function cook(G, id) {
    const m = MEALS[id];
    if (!m || stationLvl(G, 'mill') < m.lvl || (m.land && !G.regions[m.land]?.done) || G.meal) return false;
    if (!pay(G, { grain: mealCost(G, id) })) return false;
    G.meal = id; G.flags.cooked = true; ev(G, 'cook', { id });
    return true;
}
export function temperCost(G) { const t = G.hero.temper; return { ore: Math.round(8 * 1.5 ** t), coin: Math.round(10 * 1.46 ** t) }; }
export function temper(G) {
    if (G.hero.temper >= stationLvl(G, 'forge')) return false;
    if (!pay(G, temperCost(G))) return false;
    G.hero.temper++; ev(G, 'temper', { n: G.hero.temper });
    return true;
}
export const charmSlots = (G) => stationLvl(G, 'wood') ? (stationLvl(G, 'wood') >= 6 ? 3 : 2) : 0;
export function carve(G, id) {
    const i = Object.keys(CHARMS).indexOf(id), c = CHARMS[id];
    if (!c || G.hero.owned.includes(id) || i >= Math.min(10, 2 + stationLvl(G, 'wood')) || !stationLvl(G, 'wood')) return false;
    if (!pay(G, { timber: c.timber, coin: c.coin })) return false;
    G.hero.owned.push(id);
    if (G.hero.charms.length < charmSlots(G)) G.hero.charms.push(id);
    ev(G, 'carve', { id });
    return true;
}
export function wear(G, id) {
    const w = G.hero.charms, i = w.indexOf(id);
    if (i >= 0) { w.splice(i, 1); return true; }
    if (!G.hero.owned.includes(id) || w.length >= charmSlots(G)) return false;
    w.push(id); return true;
}

// ------------------------------------------------------------------ strokes
export function learn(G, id) {
    const h = HERO_SKILLS.find((x) => x.id === id);
    if (!h || h.path || G.hero.skills[id] || realmOf(G) < h.realm || !stationLvl(G, 'scribe')) return false;
    if (!pay(G, { page: h.pages })) return false;
    G.hero.skills[id] = { rank: 1, tech: null }; G.flags.learned = true;
    if (G.hero.loadout.length < loadoutSize(G)) G.hero.loadout.push(id);
    ev(G, 'learn', { id });
    return true;
}
export const rankCap = (G) => stationLvl(G, 'scribe') ? Math.min(MAX_RANK, 1 + Math.ceil(stationLvl(G, 'scribe') / 2)) : 1;
export function deepen(G, id) {
    const s = G.hero.skills[id];
    if (!s || s.rank >= rankCap(G)) return false;
    if (!pay(G, { page: RANK_PAGES[s.rank] })) return false;
    s.rank++; ev(G, 'deepen', { id, rank: s.rank });
    return true;
}
export function technique(G, id, tech) {
    const s = G.hero.skills[id];
    if (!s || s.rank < 3 || !['swift', 'heavy'].includes(tech) || (tech === 'swift' && SKILLS[id].cost < 1)) return false;
    s.tech = tech; ev(G, 'tech', { id, tech });
    return true;
}
export function setLoadout(G, list) {
    const l = [...new Set(list)].filter((id) => G.hero.skills[id]);
    if (l.length > loadoutSize(G) || !l.length) return false;
    G.hero.loadout = l; return true;
}
export function setParty(G, list) {
    const l = [...new Set(list)].filter((id) => G.comp[id]?.joined).slice(0, 2);
    G.party = l; return true;
}

// ------------------------------------------------------------------ bonds
export function addBond(G, id, n) {
    const c = G.comp[id]; if (!c?.joined) return;
    c.bond += n * (1 + (gather(G, { journey: false }).bond || 0));
    ev(G, 'bond', { id, n });
}
export const giftCost = (G, id) => { const k = COMPANIONS[id].gift; return { [k]: k === 'page' ? 3 : Math.round(6 * (1 + realmOf(G) * 0.6)) }; };
export function gift(G, id) {
    const c = G.comp[id];
    if (!c?.joined || c.gifted) return false;
    if (!pay(G, giftCost(G, id))) return false;
    c.gifted = true;                                   // once per journey
    addBond(G, id, 2); ev(G, 'gift', { id });
    return true;
}
export { ART_IDS, MATS };

// ------------------------------------------------------------------ one small decision per station, made again every journey
/** Garden: what is planted in the two beds. Crossed, they give one special tea every time the clock is gathered (4 h or more). */
export function plant(G, id) { if (!stationLvl(G, 'garden') || (id && !TEAS[id]?.cross) || (id && realmOf(G) < TEAS[id].realm)) return false; G.bed = id || null; ev(G, 'brew', { id }); return true; }
/** Forge: whet everybody's edge for one phase: +20% on the next journey. */
export const whetCost = (G) => ({ ore: Math.round(6 * (1 + realmOf(G) * 0.8)) });
export function whet(G, el) { if (!stationLvl(G, 'forge') || !['wood', 'fire', 'earth', 'metal', 'water'].includes(el) || G.whet === el) return false; if (!G.whet && !pay(G, whetCost(G))) return false; G.whet = el; ev(G, 'temper', { whet: el }); return true; }
/** Scriptorium: copy out one mark you have carried before, common or rare, to begin the next journey with. */
export const copyCost = (r) => ({ page: r === 2 ? 5 : 3 });
export function copyMark(G, id) { const m = MARKS[id]; if (!stationLvl(G, 'scribe') || !m || m.r > 2 || !G.known?.[id] || G.copied) return false; if (!pay(G, copyCost(m.r))) return false; G.copied = id; ev(G, 'learn', { mark: id }); return true; }
/** Shrine: which incense. */
export function burn(G, k) { if (!stationLvl(G, 'shrine') || !BURN[k]) return false; G.burn = k; return true; }
/** Spirit Grove: one freed creature walks with you. */
export function setWalker(G, id) { if (!stationLvl(G, 'grove') || (id && !G.spirits[id])) return false; G.walker = id || null; ev(G, 'helper', { walker: id }); return true; }
