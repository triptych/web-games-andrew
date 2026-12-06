// SAGEBOUND — heroes: stats, levels, classes, skill trees, equipment and spell glyphs. Pure.
//
// A hero has a character level (lv/xp) that sets how strong they are, and a level in every class they have
// trained (cls[c].lv/cp/sp). Stats grow from the MAIN class's growth (plus a quarter of the SUB class's), so
// changing class reshapes a hero without making them weaker. Skill points come from class levels; passives
// learned in ANY class stay on forever, actives can be used from the main and sub trees.

import { CLASSES, BASE_STATS, TIER_LV, TIER_LV_ADV, SUB_UNLOCK } from './data/classes.js';
import { EQUIP, WEAPON_TYPES, ARMOR_TYPES, RARITY, AFFIXES, GEMS, ITEMS } from './data/items.js';
import { ABILITIES, GLYPHS } from './data/skills.js';
import { SAGES } from './data/regions.js';
import { gearBy, emit, sagesFreed, hasGift, takeItem } from './core.js';

export const STATS = ['hp', 'mp', 'atk', 'def', 'mag', 'res', 'agi', 'luk'];
export const MAX_LV = 99;
export const CLASS_MAX = 50;
export const xpNext = (lv) => Math.floor(16 + 8 * lv ** 2.05);
export const cpNext = (lv) => Math.floor(10 + 4 * lv ** 1.5);
export const MAX_PARTY = 4, MAX_ROSTER = 8;

export function makeHero(G, { name, cls = 'fighter', look = null, lv = 1 }) {
    const h = {
        id: G.nextId++, name: String(name || 'Hero').slice(0, 12), look: look || `${cls}_m`, main: cls, sub: null,
        lv: 1, xp: 0, hp: 1, mp: 0, cls: {}, eq: { weapon: null, armor: null, acc: null }, glyphs: {},
    };
    trainClass(h, cls);
    for (let i = 1; i < lv; i++) { h.lv++; }
    const s = heroStats(G, h);
    h.hp = s.hp; h.mp = s.mp;
    return h;
}
export function trainClass(h, c) {
    if (!h.cls[c]) h.cls[c] = { lv: 1, cp: 0, sp: 1, nodes: [] };
    return h.cls[c];
}
export const heroBy = (G, id) => G.heroes.find((h) => h.id === id) || null;
export const activeParty = (G) => G.party.map((id) => heroBy(G, id)).filter(Boolean);

// ------------------------------------------------------------------ passives and modifiers
function addMods(P, mods, k = 1) {
    if (!mods) return;
    for (const [key, v] of Object.entries(mods)) {
        if (typeof v === 'number') P[key] = (P[key] || 0) + v * k;
        else if (Array.isArray(v)) P[key] = [...(P[key] || []), ...v];
        else if (typeof v === 'string') P[key] = v;
        else if (v && typeof v === 'object') { P[key] = { ...(P[key] || {}) }; for (const [a, b] of Object.entries(v)) P[key][a] = Math.min(0.9, (P[key][a] || 0) + b * k); }
    }
}
/** Every passive the hero has learned, in every class tree. */
export function passives(h) {
    const P = {};
    for (const [c, rec] of Object.entries(h.cls)) {
        const tree = CLASSES[c].tree;
        for (const nid of rec.nodes) { const n = tree.find((x) => x.id === nid); if (n?.kind === 'pass') addMods(P, n.pass); }
    }
    return P;
}
export function gearMods(g) {
    const P = {};
    const b = EQUIP[g.id];
    addMods(P, b.mods);
    for (const a of g.aff) addMods(P, AFFIXES[a].mods);
    for (const s of g.sock) if (s) { const it = ITEMS[s]; addMods(P, GEMS[it.gem].mods(it.grade)); }
    return P;
}
export function gearPower(g) { return EQUIP[g.id].power * (1 + 0.07 * g.plus) * RARITY[g.rar].mult; }

/**
 * The hero's full stats as they fight: base + growth, gear, then percentage modifiers from passives,
 * gear affixes, gems and the party's meal. Also returns the merged modifier table (`P`).
 */
export function heroStats(G, h) {
    const C = CLASSES[h.main], S = h.sub ? CLASSES[h.sub] : null;
    const s = {};
    for (const k of STATS) s[k] = BASE_STATS[k] + (h.lv - 1) * (C.growth[k] + (S ? S.growth[k] * 0.25 : 0));
    const P = passives(h);
    let el = '', crit = 0.05;
    for (const slot of ['weapon', 'armor', 'acc']) {
        const g = h.eq[slot] != null ? gearBy(G, h.eq[slot]) : null;
        if (!g) continue;
        const b = EQUIP[g.id];
        const pw = gearPower(g);
        const T = slot === 'weapon' ? WEAPON_TYPES[b.type] : slot === 'armor' ? ARMOR_TYPES[b.type] : null;
        if (T) for (const [k, v] of Object.entries(T.stat)) s[k] += pw * v;
        if (T?.crit) crit += T.crit;
        if (b.el) el = b.el;
        addMods(P, gearMods(g));
    }
    if (G.meal) addMods(P, G.meal.mods);
    for (const k of STATS) s[k] = Math.max(1, Math.round(s[k] * (1 + (P[k] || 0))));
    s.crit = crit + (P.crit || 0) + s.luk / 2000;
    s.el = P.el || el;
    s.P = P;
    s.glyphSlots = 1 + (P.glyph || 0) + (hasGift(G, 'lore') ? 1 : 0);
    return s;
}
/** Party-wide best of a passive (detection, gold find and the like count once, from whoever has the most). */
export function partyBest(G, key) {
    let best = 0;
    for (const h of activeParty(G)) best = Math.max(best, heroStats(G, h).P[key] || 0);
    return best;
}

// ------------------------------------------------------------------ levels
/** Give character XP; returns the number of levels gained. */
export function gainXp(G, h, xp) {
    let ups = 0;
    h.xp += Math.round(xp);
    while (h.lv < MAX_LV && h.xp >= xpNext(h.lv)) {
        h.xp -= xpNext(h.lv); h.lv++; ups++;
    }
    if (h.lv >= MAX_LV) h.xp = 0;
    if (ups) {
        const s = heroStats(G, h);
        h.hp = Math.min(s.hp, h.hp + Math.round(s.hp * 0.25)); h.mp = Math.min(s.mp, h.mp + Math.round(s.mp * 0.25));
        emit(G, 'levelup', { hid: h.id, lv: h.lv });
    }
    return ups;
}
export function gainCp(G, h, c, cp) {
    const rec = trainClass(h, c);
    rec.cp += Math.round(cp);
    let ups = 0;
    while (rec.lv < CLASS_MAX && rec.cp >= cpNext(rec.lv)) { rec.cp -= cpNext(rec.lv); rec.lv++; rec.sp++; ups++; }
    if (rec.lv >= CLASS_MAX) rec.cp = 0;
    if (ups) emit(G, 'classup', { hid: h.id, cls: c, lv: rec.lv });
    return ups;
}

// ------------------------------------------------------------------ classes
export function classUnlocked(G, h, c) {
    const C = CLASSES[c];
    if (!C) return false;
    if (!C.adv) return true;
    if (h.cls[c]) return true;
    const n = C.needs;
    if (n.sages) return sagesFreed(G) >= n.sages && Object.values(h.cls).some((r) => r.lv >= n.any);
    return Object.entries(n).every(([k, lv]) => (h.cls[k]?.lv || 0) >= lv);
}
export const subUnlocked = (h) => Object.values(h.cls).some((r) => r.lv >= SUB_UNLOCK);
export function setClass(G, h, main, sub) {
    if (!classUnlocked(G, h, main)) return 'locked';
    if (sub != null && (sub === main || !subUnlocked(h) || !classUnlocked(G, h, sub))) return 'badsub';
    const ratio = heroStats(G, h);
    const hpF = h.hp / ratio.hp, mpF = ratio.mp ? h.mp / ratio.mp : 1;
    h.main = main; h.sub = sub || null;
    trainClass(h, main); if (sub) trainClass(h, sub);
    for (const slot of ['weapon', 'armor']) { const g = h.eq[slot] != null ? gearBy(G, h.eq[slot]) : null; if (g && !canWear(h, g)) h.eq[slot] = null; }
    const s = heroStats(G, h);
    h.hp = Math.max(1, Math.round(s.hp * hpF)); h.mp = Math.round(s.mp * mpF);
    return 'ok';
}
// How good a piece is for its slot: power for weapons and armour, price and rarity for an accessory.
export function gearScore(g) { const b = EQUIP[g.id]; return b.slot === 'acc' ? (b.price || 300) * (1 + g.rar) : gearPower(g); }
// Put the best gear each hero can use on them. Gear worn by a hero in the active party stays put;
// a hero in the party may take a piece from a hero in reserve. Returns how many slots changed.
export function autoEquip(G, heroes) {
    let changed = 0;
    for (const h of heroes) {
        const inParty = G.party.includes(h.id);
        for (const slot of ['weapon', 'armor', 'acc']) {
            const cur = h.eq[slot] != null ? gearBy(G, h.eq[slot]) : null;
            let best = cur, bs = cur ? gearScore(cur) : -1;
            for (const g of G.gear) {
                if (g === cur || EQUIP[g.id].slot !== slot || !canWear(h, g)) continue;
                const w = G.heroes.find((o) => o !== h && ['weapon', 'armor', 'acc'].some((s) => o.eq[s] === g.uid));
                if (w && (!inParty || G.party.includes(w.id))) continue;
                const sc = gearScore(g);
                if (sc > bs) { best = g; bs = sc; }
            }
            if (best && best !== cur && equip(G, h, slot, best.uid) === 'ok') changed++;
        }
    }
    emit(G, 'autoequip', { n: changed });
    return changed;
}
export function canWear(h, g) {
    const b = EQUIP[g.id], C = CLASSES[h.main];
    if (b.slot === 'acc') return true;
    if (b.slot === 'weapon') return C.weapons.includes(b.type);
    const ok = { heavy: ['heavy', 'light'], light: ['light'], robe: ['robe', 'light'] }[C.armor];
    return ok.includes(b.type);
}
export function equip(G, h, slot, uid) {
    if (uid == null) { h.eq[slot] = null; return 'ok'; }
    const g = gearBy(G, uid);
    if (!g || EQUIP[g.id].slot !== slot) return 'bad';
    if (!canWear(h, g)) return 'cannot';
    for (const o of G.heroes) for (const s of ['weapon', 'armor', 'acc']) if (o.eq[s] === uid) o.eq[s] = null;
    h.eq[slot] = uid;
    const s = heroStats(G, h);
    h.hp = Math.min(h.hp, s.hp); h.mp = Math.min(h.mp, s.mp);
    return 'ok';
}

// ------------------------------------------------------------------ skill trees
export function nodeState(h, c, node) {
    const rec = h.cls[c];
    if (!rec) return 'locked';
    if (rec.nodes.includes(node.id)) return 'learned';
    const lvs = CLASSES[c].adv ? TIER_LV_ADV : TIER_LV;
    if (rec.lv < lvs[node.tier]) return 'locked';
    if (node.tier > 1) {
        const prev = CLASSES[c].tree.find((n) => n.br === node.br && n.tier === node.tier - 1);
        if (prev && !rec.nodes.includes(prev.id)) return 'locked';
    }
    return rec.sp >= node.tier ? 'open' : 'poor';
}
export function learn(h, c, nid) {
    const node = CLASSES[c]?.tree.find((n) => n.id === nid);
    if (!node || nodeState(h, c, node) !== 'open') return false;
    h.cls[c].sp -= node.tier;
    h.cls[c].nodes.push(nid);
    return true;
}

// ------------------------------------------------------------------ abilities
/** Every ability the hero can use in battle: main and sub tree actives, the sages' arts and Scan. */
export function heroAbilities(G, h) {
    const out = [];
    const add = (id) => { if (!out.includes(id)) out.push(id); };
    for (const c of [h.main, h.sub]) {
        if (!c || !h.cls[c]) continue;
        for (const nid of h.cls[c].nodes) { const n = CLASSES[c].tree.find((x) => x.id === nid); if (n?.kind === 'act') add(n.ab); }
    }
    for (const k of Object.keys(G.sages)) add(SAGES[k].art);
    add('scan');
    return out;
}
export const isSpell = (ab) => ['mag', 'heal', 'hybrid'].includes(ABILITIES[ab]?.kind) || (ABILITIES[ab]?.kind === 'buff' && ABILITIES[ab]?.mp >= 5 && !ABILITIES[ab]?.st?.[0]?.startsWith('en'));
export const canGlyph = (ab) => ['mag', 'heal', 'hybrid'].includes(ABILITIES[ab]?.kind);
/** The MP an ability costs this hero, with glyphs and MP passives. */
export function abilityCost(G, h, ab, s = heroStats(G, h)) {
    const A = ABILITIES[ab];
    let mp = A.mp;
    for (const g of h.glyphs[ab] || []) mp *= GLYPHS[g].mp || 1;
    mp *= 1 - Math.min(0.5, s.P.mpCost || 0);
    return Math.round(mp);
}
export function inscribe(G, h, ab, glyph) {
    if (!canGlyph(ab) || !GLYPHS[glyph]) return 'bad';
    const list = h.glyphs[ab] || [];
    if (list.length >= heroStats(G, h).glyphSlots) return 'full';
    if (list.some((g) => g === glyph || (g.startsWith('infuse') && glyph.startsWith('infuse')))) return 'dupe';
    if (!takeItem(G, `glyph_${glyph}`)) return 'none';
    h.glyphs[ab] = [...list, glyph];
    return 'ok';
}
export function erase(h, ab, i) {
    const list = h.glyphs[ab] || [];
    list.splice(i, 1);
    if (!list.length) delete h.glyphs[ab]; else h.glyphs[ab] = list;
}

/** Full heal for everyone in the roster (inn, crystals of rest, waking up). */
export function healAll(G) {
    for (const h of G.heroes) { const s = heroStats(G, h); h.hp = s.hp; h.mp = s.mp; }
}
export function partyAlive(G) { return activeParty(G).some((h) => h.hp > 0); }
