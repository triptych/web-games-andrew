// SAGEBOUND — shared simulation helpers: the state's own RNG, events, inventory and gear. Pure.

import { ITEMS, EQUIP, RARITY, AFFIXES, TIERS } from './data/items.js';

/** One step of mulberry32 on G.rs, so the RNG state lives in the save and a seed replays exactly. */
export function rnd(G) {
    const a = G.rs = (G.rs + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rint = (G, lo, hi) => lo + Math.floor(rnd(G) * (hi - lo + 1));
export const rpick = (G, arr) => arr[Math.floor(rnd(G) * arr.length)];
export function rweighted(G, pairs) {
    let tot = 0;
    for (const p of pairs) tot += p[1];
    let r = rnd(G) * tot;
    for (const p of pairs) { r -= p[1]; if (r < 0) return p[0]; }
    return pairs[pairs.length - 1][0];
}

/** A standalone seeded generator (for map generation, which must not move G.rs). */
export function gen(seed) {
    let a = seed | 0;
    const r = () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    r.pick = (arr) => arr[Math.floor(r() * arr.length)];
    r.chance = (p) => r() < p;
    r.shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
    return r;
}
export function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h | 0;
}

export function emit(G, type, data = {}) { G.events.push({ type, ...data }); }
export function say(G, text, extra = {}) { emit(G, 'msg', { text, ...extra }); }

// ------------------------------------------------------------------ inventory
export const count = (G, id) => G.inv[id] || 0;
export function addItem(G, id, n = 1) {
    if (!ITEMS[id] && !EQUIP[id]) throw new Error(`unknown item ${id}`);
    if (EQUIP[id]) { for (let i = 0; i < n; i++) addGear(G, id); return; }
    if (ITEMS[id].cat === 'auto') return;
    G.inv[id] = (G.inv[id] || 0) + n;
}
export function takeItem(G, id, n = 1) {
    if ((G.inv[id] || 0) < n) return false;
    G.inv[id] -= n;
    if (G.inv[id] <= 0) delete G.inv[id];
    return true;
}
export function hasAll(G, needs) { return Object.entries(needs).every(([id, n]) => count(G, id) >= n); }
export function takeAll(G, needs) {
    if (!hasAll(G, needs)) return false;
    for (const [id, n] of Object.entries(needs)) takeItem(G, id, n);
    return true;
}
export const itemName = (id) => ITEMS[id]?.name || EQUIP[id]?.name || id;

// ------------------------------------------------------------------ gear instances
export function addGear(G, id, rar = 0, plus = 0, aff = null) {
    const base = EQUIP[id];
    if (!base) throw new Error(`unknown gear ${id}`);
    if (base.legend) rar = Math.max(rar, 4);
    const R = RARITY[rar];
    const g = { uid: G.nextId++, id, plus, rar, aff: aff || [], sock: Array(R.sockets).fill(null) };
    G.gear.push(g);
    return g;
}
/** Roll a random affix set for a new piece of gear (no repeats; elemental ones on weapons only). */
export function rollAffixes(G, slot, n) {
    const pool = Object.keys(AFFIXES).filter((k) => slot === 'weapon' || !AFFIXES[k].weaponOnly);
    const out = [];
    while (out.length < n && pool.length) {
        const k = pool.splice(Math.floor(rnd(G) * pool.length), 1)[0];
        if (AFFIXES[k].weaponOnly && out.some((o) => AFFIXES[o].weaponOnly)) continue;
        out.push(k);
    }
    return out;
}
/** Make a random piece of gear of a tier. minRar raises the floor; luck shifts the roll. */
export function rollGear(G, tier, { minRar = 0, luck = 0, slot = null, type = null } = {}) {
    tier = Math.max(1, Math.min(TIERS.length - 1, tier));
    const kinds = Object.values(EQUIP).filter((e) => !e.legend && e.tier === tier && e.type !== 'acc' && (!slot || e.slot === slot) && (!type || e.type === type));
    const base = kinds[Math.floor(rnd(G) * kinds.length)];
    let r = rnd(G) * (1 - Math.min(0.5, luck));
    let rar = r < 0.02 ? 4 : r < 0.08 ? 3 : r < 0.22 ? 2 : r < 0.5 ? 1 : 0;
    rar = Math.max(rar, minRar);
    return addGear(G, base.id, rar, 0, rollAffixes(G, base.slot, RARITY[rar].affixes));
}
export const gearBy = (G, uid) => G.gear.find((g) => g.uid === uid) || null;
export function gearName(g) {
    const b = EQUIP[g.id];
    const pre = g.aff.filter((a) => !AFFIXES[a].weaponOnly).map((a) => AFFIXES[a].name);
    const suf = g.aff.filter((a) => AFFIXES[a].weaponOnly).map((a) => AFFIXES[a].name);
    return `${pre.length ? pre[0] + ' ' : ''}${b.name}${suf.length ? ' ' + suf[0] : ''}${g.plus ? ` +${g.plus}` : ''}`;
}
/** Who wears a piece of gear (hero id) or null. */
export function wornBy(G, uid) {
    for (const h of G.heroes) for (const s of ['weapon', 'armor', 'acc']) if (h.eq[s] === uid) return h.id;
    return null;
}
export function gearValue(g) {
    const b = EQUIP[g.id];
    return Math.round((b.price || 400) * RARITY[g.rar].mult * (1 + 0.15 * g.plus));
}

// ------------------------------------------------------------------ progress
export const sagesFreed = (G) => Object.keys(G.sages).length;
export const hasGift = (G, gift) => !!G.gifts[gift];
export function flag(G, f, v = true) { G.flags[f] = v; }
export const hasFlag = (G, f) => !!G.flags[f];
export function gainGold(G, n) { G.gold = Math.max(0, G.gold + Math.round(n)); }
/** The best tier the Smithy sells and monsters of your progress drop. */
export const shopTier = (G) => Math.min(7, 1 + sagesFreed(G) + (hasFlag(G, 'ending') ? 1 : 0));
export const tierForLevel = (lv) => Math.max(1, Math.min(7, 1 + Math.floor((lv + 2) / 9)));
