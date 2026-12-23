// SAGEBOUND — life between dungeons: the inn, shops, the smith, the Arcanum, farming, fishing, cooking,
// crafting, trading, the quest board and the passing of days. Pure.

import { ITEMS, EQUIP, CROPS, TIERS, TIER_ORE, FORGE, RARITY, GEMS } from './data/items.js';
import { MEALS, CRAFT_BY_ID, MASTERWORK } from './data/recipes.js';
import { TOWNS, MARKETS, MARKET_GOODS, FISH_SPOTS, APOTHECARY, ARCANUM_GLYPHS, SHARD_SHOP, SEED_SHOP, PANTRY, DOCK_SHOP, PLOTS, DUNGEONS, DUNGEON_ORDER } from './data/regions.js';
import { MONSTERS } from './data/monsters.js';
import { rnd, rint, rpick, rweighted, emit, say, addItem, takeItem, count, hasAll, takeAll, gainGold, addGear, rollAffixes, gearBy, wornBy, gearValue, sagesFreed, shopTier, hasGift, hasFlag, flag, itemName, hashStr } from './core.js';
import { healAll, heroStats, activeParty, makeHero, canWear, gearScore, MAX_ROSTER, MAX_PARTY } from './party.js';

// ------------------------------------------------------------------ days
export function advanceDay(G, n = 1) {
    for (let k = 0; k < n; k++) {
        G.day++;
        // crops grow when watered (the sprinkler waters every plot)
        const sprinkler = count(G, 'watering_can2') > 0;
        for (const p of G.farm.plots) {
            if (!p.crop) continue;
            if (p.water || sprinkler) p.age++;
            p.water = false;
        }
        // markets settle back toward their usual prices
        for (const m of Object.keys(G.market)) for (const g of Object.keys(G.market[m])) { G.market[m][g] *= 0.7; if (Math.abs(G.market[m][g]) < 0.01) delete G.market[m][g]; }
        if (G.day >= G.questDay + 3) refreshQuests(G);
    }
    emit(G, 'day', { day: G.day });
}

// ------------------------------------------------------------------ the inn
export function innCost(G, town) { return Math.round((TOWNS[town]?.inn || 20) * (1 + sagesFreed(G) * 0.4)); }
export function rest(G, town) {
    const c = town === 'hearthmere' && sagesFreed(G) === 0 ? 0 : innCost(G, town);
    if (G.gold < c) return 'poor';
    gainGold(G, -c);
    healAll(G);
    advanceDay(G);
    G.lastTown = town;
    emit(G, 'rest', { town });
    emit(G, 'save');
    return 'ok';
}

// ------------------------------------------------------------------ prices
const discount = (G) => 1 - Math.min(0.2, G.rank * 0.02);
export function buyPrice(G, id) {
    const p = ITEMS[id]?.price ?? EQUIP[id]?.price ?? 0;
    return Math.max(1, Math.round(p * discount(G)));
}
export function sellPrice(G, id) { return Math.max(1, Math.floor((ITEMS[id]?.price ?? 0) * 0.5)); }

/** What a shop lists right now (items and gear bases). */
export function shopStock(G, shop, town = 'hearthmere') {
    const s = sagesFreed(G);
    switch (shop) {
        case 'apothecary': return APOTHECARY.slice(0, s + 1).flat();
        case 'smithy': {
            if (town !== 'hearthmere') return TOWNS[town].stock || [];
            const out = [];
            const top = shopTier(G);
            for (const e of Object.values(EQUIP)) if (!e.legend && e.slot !== 'acc' && e.tier <= top && e.tier >= top - 1) out.push(e.id);
            for (const a of ['power_band', 'sage_ring', 'iron_bangle', 'moon_pendant', 'heart_locket', 'mana_brooch']) if (s >= (EQUIP[a].tier || 1) - 1) out.push(a);
            return out;
        }
        case 'arcanum': return ARCANUM_GLYPHS.filter((g, i) => i < 5 + s * 2);
        case 'kitchen': return PANTRY;
        case 'farm': return SEED_SHOP.filter(([, n]) => s >= n).map(([id]) => id);
        case 'docks': return DOCK_SHOP.filter(([, n]) => s >= n).map(([id]) => id);
        default: return TOWNS[town]?.stock || [];
    }
}
export function buy(G, id, n = 1, shop = null, town = 'hearthmere') {
    n = Math.max(1, Math.min(99, n | 0));
    if (shop && !shopStock(G, shop, town).includes(id)) return 'notsold';
    const p = buyPrice(G, id) * n;
    if (G.gold < p) return 'poor';
    gainGold(G, -p);
    if (EQUIP[id]) { for (let i = 0; i < n; i++) addGear(G, id, 0); }
    else addItem(G, id, n);
    emit(G, 'buy', { id, n, gold: p });
    return 'ok';
}
export function sell(G, id, n = 1) {
    n = Math.max(1, n | 0);
    const it = ITEMS[id];
    if (!it || it.cat === 'key' || it.cat === 'rod' || count(G, id) < n) return 'bad';
    takeItem(G, id, n);
    const p = sellPrice(G, id) * n;
    gainGold(G, p);
    emit(G, 'sell', { id, n, gold: p });
    return 'ok';
}
export function sellGear(G, uid) {
    const g = gearBy(G, uid);
    if (!g || wornBy(G, uid) || EQUIP[g.id].legend) return 'bad';
    G.gear = G.gear.filter((x) => x !== g);
    const p = Math.round(gearValue(g) * 0.4);
    gainGold(G, p);
    emit(G, 'sell', { gear: g.id, gold: p });
    return 'ok';
}

// Junk: junk items, and spare plain gear (common or fine, +0, no gems; weapons and armour only)
// that no hero would rather wear than what they have on in that slot.
export function junk(G) {
    const items = Object.keys(G.inv).filter((id) => ITEMS[id]?.cat === 'junk' && count(G, id) > 0).map((id) => [id, count(G, id)]);
    const gear = [];
    for (const g of G.gear) {
        const b = EQUIP[g.id];
        if (b.slot === 'acc' || b.legend || g.rar > 1 || g.plus > 0 || g.sock.some((x) => x) || wornBy(G, g.uid)) continue;
        const sc = gearScore(g);
        const wanted = G.heroes.some((h) => {
            if (!canWear(h, g)) return false;
            const cur = h.eq[b.slot] != null ? gearBy(G, h.eq[b.slot]) : null;
            return !cur || gearScore(cur) < sc;
        });
        if (!wanted) gear.push(g.uid);
    }
    let gold = items.reduce((t, [id, n]) => t + sellPrice(G, id) * n, 0);
    for (const uid of gear) gold += Math.round(gearValue(gearBy(G, uid)) * 0.4);
    return { items, gear, gold };
}
export function sellJunk(G) {
    const j = junk(G);
    if (!j.items.length && !j.gear.length) return 'none';
    for (const [id, n] of j.items) takeItem(G, id, n);
    G.gear = G.gear.filter((g) => !j.gear.includes(g.uid));
    gainGold(G, j.gold);
    emit(G, 'sell', { junk: true, n: j.items.reduce((t, x) => t + x[1], 0) + j.gear.length, gold: j.gold });
    return j;
}

// ------------------------------------------------------------------ the smith
export function forgeCost(G, g) {
    const b = EQUIP[g.id];
    const tierPrice = b.legend ? TIERS[Math.min(7, b.tier + 1)].price : (b.price || 500);
    const ore = b.slot === 'acc' ? null : TIER_ORE[Math.min(7, b.legend ? 6 : b.tier)];
    return { gold: Math.round(tierPrice * FORGE.gold[g.plus] || 0), ore, oreN: FORGE.ore[g.plus] || 0, chance: FORGE.chance[g.plus] || 0 };
}
export function canForge(G, g) {
    if (!g || EQUIP[g.id].slot === 'acc') return 'acc';
    const cap = hasGift(G, 'forgeflame') ? FORGE.max : FORGE.maxNoGift;
    if (g.plus >= cap) return g.plus >= FORGE.max ? 'max' : 'needgift';
    const c = forgeCost(G, g);
    if (G.gold < c.gold) return 'poor';
    if (count(G, c.ore) < c.oreN) return 'ore';
    return 'ok';
}
export function forge(G, uid) {
    const g = gearBy(G, uid);
    const ok = canForge(G, g);
    if (ok !== 'ok') return ok;
    const c = forgeCost(G, g);
    gainGold(G, -c.gold); takeItem(G, c.ore, c.oreN);
    const success = rnd(G) < c.chance + (hasGift(G, 'forgeflame') ? 0.1 : 0);
    if (success) { g.plus++; G.stats.forged++; G.stats.maxPlus = Math.max(G.stats.maxPlus, g.plus); }
    emit(G, 'forge', { uid, ok: success, plus: g.plus });
    return success ? 'ok' : 'fail';
}
export function socket(G, uid, slot, gem) {
    const g = gearBy(G, uid);
    if (!g || slot < 0 || slot >= g.sock.length || !ITEMS[gem]?.gem) return 'bad';
    if (!takeItem(G, gem)) return 'none';
    if (g.sock[slot]) addItem(G, g.sock[slot]);
    g.sock[slot] = gem;
    emit(G, 'socket', { uid });
    return 'ok';
}
export function unsocket(G, uid, slot) {
    const g = gearBy(G, uid);
    if (!g || !g.sock[slot]) return 'bad';
    const cost = 50 * ITEMS[g.sock[slot]].grade;
    if (G.gold < cost) return 'poor';
    gainGold(G, -cost);
    addItem(G, g.sock[slot]);
    g.sock[slot] = null;
    return 'ok';
}
/** Forge a new Rare-or-better piece of a tier the Smithy sells, from ore and a monster trophy. */
export function masterworkCost(G, type, tier) {
    return { ore: TIER_ORE[tier], oreN: MASTERWORK.ore + tier, gold: Math.round(TIERS[tier].price * MASTERWORK.goldMul) };
}
export function masterwork(G, type, tier, trophy) {
    if (tier > shopTier(G) || tier < 1 || !MASTERWORK.trophies.includes(trophy)) return 'bad';
    const base = Object.values(EQUIP).find((e) => !e.legend && e.type === type && e.tier === tier);
    if (!base) return 'bad';
    const c = masterworkCost(G, type, tier);
    if (G.gold < c.gold) return 'poor';
    if (count(G, c.ore) < c.oreN || count(G, trophy) < 1) return 'mats';
    gainGold(G, -c.gold); takeItem(G, c.ore, c.oreN); takeItem(G, trophy);
    const bonus = MASTERWORK.trophies.indexOf(trophy) / MASTERWORK.trophies.length;
    const r = rnd(G) + bonus * 0.3;
    const rar = r > 0.95 ? 4 : r > 0.6 ? 3 : 2;
    const g = addGear(G, base.id, rar, 0, rollAffixes(G, base.slot, RARITY[rar].affixes));
    emit(G, 'forge', { uid: g.uid, ok: true, new: true });
    G.stats.forged++;
    return g;
}

// ------------------------------------------------------------------ the Arcanum's echo shard exchange
export function shardBuy(G, id) {
    const row = SHARD_SHOP.find((r) => r[0] === id);
    if (!row || sagesFreed(G) < row[2]) return 'bad';
    if (count(G, 'echo_shard') < row[1]) return 'poor';
    takeItem(G, 'echo_shard', row[1]);
    addItem(G, id);
    emit(G, 'buy', { id, n: 1 });
    return 'ok';
}

// ------------------------------------------------------------------ crafting
export function canCraft(G, id) {
    const c = CRAFT_BY_ID[id];
    if (!c) return 'bad';
    if (sagesFreed(G) < c.sages) return 'locked';
    if (c.special === 'plots' && G.farm.n >= PLOTS.length) return 'done';
    if (c.special === 'cargo' && G.flags.wagon) return 'done';
    if (c.special === 'skylark' && (G.flags.skylark || !G.sages.tide || !G.sages.ember)) return G.flags.skylark ? 'done' : 'locked';
    if (c.out === 'watering_can2' && count(G, 'watering_can2')) return 'done';
    if (G.gold < c.gold) return 'poor';
    if (!hasAll(G, c.needs)) return 'mats';
    return 'ok';
}
export function craft(G, id) {
    const ok = canCraft(G, id);
    if (ok !== 'ok') return ok;
    const c = CRAFT_BY_ID[id];
    takeAll(G, c.needs);
    gainGold(G, -c.gold);
    G.stats.crafted++;
    if (c.special === 'plots') G.farm.n = PLOTS.length;
    else if (c.special === 'cargo') G.flags.wagon = true;
    else if (c.special === 'skylark') { flag(G, 'skylark'); G.sceneQ.push('skylark_built'); }
    else addItem(G, c.out, c.n);
    emit(G, 'craft', { id, out: c.out, n: c.n });
    return 'ok';
}
/** Polish a gem one grade with a Sage Gem. */
export function polish(G, gem) {
    const it = ITEMS[gem];
    if (!it?.gem || it.grade >= 3) return 'bad';
    if (!count(G, 'sage_gem') || !count(G, gem)) return 'mats';
    takeItem(G, 'sage_gem'); takeItem(G, gem); addItem(G, `${it.gem}${it.grade + 1}`);
    emit(G, 'craft', { id: 'polish', out: `${it.gem}${it.grade + 1}`, n: 1 });
    return 'ok';
}

// ------------------------------------------------------------------ cooking
export function findMeal(ings) {
    let best = null, score = -1;
    for (const m of MEALS) {
        if (!m.needs || m.needs.length !== ings.length) continue;
        if (!coverExact(m.needs, ings)) continue;
        const s = m.needs.filter((n) => !n.startsWith('#')).length * 10 + m.needs.length;
        if (s > score) { score = s; best = m; }
    }
    return best || MEALS[0];
}
function coverExact(needs, ings) {
    // a small matching: try every assignment of ingredients to needs
    const used = new Array(ings.length).fill(false);
    const fits = (need, id) => (need.startsWith('#') ? (ITEMS[id]?.tags || []).includes(need.slice(1)) : need === id);
    const order = [...needs].sort((a, b) => (a.startsWith('#') ? 1 : 0) - (b.startsWith('#') ? 1 : 0));
    const rec = (i) => {
        if (i === order.length) return true;
        for (let j = 0; j < ings.length; j++) {
            if (used[j] || !fits(order[i], ings[j])) continue;
            used[j] = true;
            if (rec(i + 1)) return true;
            used[j] = false;
        }
        return false;
    };
    return rec(0);
}
export function cook(G, ings) {
    if (!Array.isArray(ings) || !ings.length || ings.length > 3) return 'bad';
    const need = {};
    for (const id of ings) need[id] = (need[id] || 0) + 1;
    if (!hasAll(G, need)) return 'mats';
    for (const id of ings) if (!ITEMS[id] || ['key', 'rod', 'glyph', 'gem', 'meal', 'use', 'seed', 'auto', 'bait'].includes(ITEMS[id].cat)) return 'bad';
    takeAll(G, need);
    const m = findMeal(ings);
    const fresh = !G.cook[m.id] && m.id !== 'mystery_stew';
    G.cook[m.id] = (G.cook[m.id] || 0) + 1;
    addItem(G, m.id);
    G.stats.cooked++;
    emit(G, 'cook', { meal: m.id, fresh });
    return m.id;
}
export function eat(G, mealId) {
    const m = MEALS.find((x) => x.id === mealId);
    if (!m || !takeItem(G, mealId)) return 'none';
    for (const h of activeParty(G)) {
        if (h.hp <= 0) h.hp = 1;
        const s = heroStats(G, h);
        h.hp = Math.min(s.hp, h.hp + Math.round(s.hp * m.heal));
    }
    if (m.battles > 0) G.meal = { id: m.id, mods: m.mods, left: m.battles };
    for (const h of activeParty(G)) { const s = heroStats(G, h); h.hp = Math.min(h.hp, s.hp); }
    emit(G, 'eat', { meal: m.id });
    return 'ok';
}

// ------------------------------------------------------------------ using items outside battle
export function useField(G, id, hid) {
    const it = ITEMS[id];
    if (!it || !count(G, id)) return 'none';
    if (it.meal) return eat(G, id);
    const h = G.heroes.find((x) => x.id === hid) || activeParty(G)[0];
    if (it.field === 'tent') {
        if (!G.dun) return 'notdungeon';
        takeItem(G, id);
        for (const x of activeParty(G)) { const s = heroStats(G, x); x.hp = s.hp; x.mp = s.mp; }
        emit(G, 'rest', { tent: true });
        return 'ok';
    }
    if (it.field === 'torch') { if (!G.dun) return 'notdungeon'; takeItem(G, id); G.dun.torch = 200; emit(G, 'torch'); return 'ok'; }
    if (it.field === 'warp') { if (!G.dun) return 'notdungeon'; takeItem(G, id); return 'warp'; }
    if (it.field === 'pick') return 'auto';
    if (!h) return 'bad';
    const s = heroStats(G, h);
    if (it.revive) { if (h.hp > 0) return 'nouse'; takeItem(G, id); h.hp = Math.max(1, Math.round(s.hp * it.revive)); emit(G, 'fieldheal', { hid: h.id }); return 'ok'; }
    if (!(it.heal || it.pct || it.mp || it.mpPct)) return 'nouse';
    if (h.hp <= 0) return 'ko';
    takeItem(G, id);
    if (it.heal) h.hp = Math.min(s.hp, h.hp + it.heal);
    if (it.pct) h.hp = Math.min(s.hp, h.hp + Math.round(s.hp * it.pct));
    if (it.mp) h.mp = Math.min(s.mp, h.mp + it.mp);
    if (it.mpPct) h.mp = Math.min(s.mp, h.mp + Math.round(s.mp * it.mpPct));
    emit(G, 'fieldheal', { hid: h.id });
    return 'ok';
}

// ------------------------------------------------------------------ the guild
export const recruitCost = (G) => (G.recruits < 3 ? 0 : Math.round(150 * (G.recruits - 2) ** 1.5));
/** Classes for the free places left in the party that round it out: someone to heal, cast, stand in front and pick locks. */
export function suggestParty(G) {
    const has = (...c) => G.heroes.some((h) => c.includes(h.main));
    const want = [['cleric', 'druid'], ['mage'], ['knight'], ['thief', 'ranger'], ['fighter']].filter((c) => !has(...c)).map(([c]) => c);
    return want.slice(0, Math.max(0, Math.min(3 - G.recruits, MAX_PARTY - G.party.length)));
}
export function recruit(G, name, cls, look) {
    if (G.heroes.length >= MAX_ROSTER) return 'full';
    if (!['fighter', 'knight', 'thief', 'ranger', 'monk', 'mage', 'cleric', 'druid'].includes(cls)) return 'bad';
    const c = recruitCost(G);
    if (G.gold < c) return 'poor';
    gainGold(G, -c);
    const lv = Math.max(1, Math.round(G.heroes.reduce((a, h) => a + h.lv, 0) / Math.max(1, G.heroes.length)) - 2);
    const h = makeHero(G, { name, cls, look, lv });
    G.heroes.push(h);
    G.recruits++;
    if (G.party.length < MAX_PARTY) G.party.push(h.id);
    emit(G, 'recruit', { hid: h.id });
    return h;
}
export function setParty(G, ids) {
    const uniq = [...new Set(ids)].filter((id) => G.heroes.some((h) => h.id === id)).slice(0, MAX_PARTY);
    if (!uniq.length) return 'bad';
    G.party = uniq;
    return 'ok';
}
export function dismiss(G, hid) {
    if (G.heroes.length <= 1) return 'bad';
    const h = G.heroes.find((x) => x.id === hid);
    if (!h) return 'bad';
    h.eq = { weapon: null, armor: null, acc: null };
    G.heroes = G.heroes.filter((x) => x !== h);
    G.party = G.party.filter((id) => id !== hid);
    if (!G.party.length) G.party = [G.heroes[0].id];
    return 'ok';
}

// ------------------------------------------------------------------ farming
export function plant(G, plot, seed) {
    const p = G.farm.plots[plot];
    if (!p || plot >= G.farm.n || p.crop) return 'bad';
    const it = ITEMS[seed];
    if (!it?.crop || !takeItem(G, seed)) return 'none';
    p.crop = it.crop; p.age = 0; p.water = false;
    p.fert = takeItem(G, 'fertilizer');
    emit(G, 'plant', { plot });
    return 'ok';
}
export function water(G) {
    let n = 0;
    for (let i = 0; i < G.farm.n; i++) { const p = G.farm.plots[i]; if (p.crop && !p.water) { p.water = true; n++; } }
    if (n) emit(G, 'water', { n });
    return n;
}
export const cropReady = (p) => !!p.crop && p.age >= CROPS[p.crop].days - (p.fert ? 1 : 0);
export function harvest(G, plot) {
    const p = G.farm.plots[plot];
    if (!p || !cropReady(p)) return 'bad';
    const C = CROPS[p.crop];
    const n = C.yield + (p.fert ? 1 : 0);
    addItem(G, p.crop, n);
    G.dex.crops[p.crop] = (G.dex.crops[p.crop] || 0) + n;
    G.stats.harvests++;
    emit(G, 'harvest', { plot, crop: p.crop, n });
    if (C.regrow) { p.age = C.days - C.regrow; p.fert = false; }
    else { p.crop = null; p.age = 0; p.fert = false; }
    p.water = false;
    return 'ok';
}

// ------------------------------------------------------------------ fishing
export function fishSpotFor(G) {
    if (G.loc.at !== 'town') return null;
    return TOWNS[G.loc.town]?.fish || null;
}
export const bestRod = (G) => Math.max(0, ...['rod1', 'rod2', 'rod3', 'rod4'].map((r, i) => (count(G, r) ? i + 1 : 0)));
/** Cast a line: the sim decides what bites. bait: an item id or null. */
export function cast(G, spot, bait = null) {
    const S = FISH_SPOTS[spot];
    const rod = bestRod(G);
    if (!S || !rod) return 'norod';
    let b = 0;
    if (bait) { if (!takeItem(G, bait)) return 'nobait'; b = ITEMS[bait].bait; }
    const pairs = S.fish.map(([id, w]) => {
        const diff = ITEMS[id].diff || 1;
        return [id, w * (1 + (rod - 1 + b) * diff * 0.12)];
    });
    const fish = rweighted(G, pairs);
    const diff = ITEMS[fish].diff || 1;
    G.fishing = { spot, fish, diff, need: fishNeed(diff, rod, b) };
    emit(G, 'bite', { fish, diff });
    return 'ok';
}
export const fishNeed = (diff, rod, bait) => Math.max(0.12, Math.min(0.92, 0.2 + diff * 0.075 - (rod - 1) * 0.07 - bait * 0.03));
/** Reel in with quality q (0..1) from the minigame. */
export function reel(G, q) {
    const F = G.fishing;
    if (!F) return 'none';
    G.fishing = null;
    if (!(q >= F.need)) { emit(G, 'escape', { fish: F.fish }); return 'escape'; }
    addItem(G, F.fish);
    if (ITEMS[F.fish].cat === 'fish') G.dex.fish[F.fish] = (G.dex.fish[F.fish] || 0) + 1;
    G.stats.fish++;
    emit(G, 'catch', { fish: F.fish });
    return 'catch';
}

// ------------------------------------------------------------------ trading
export const cargoCap = (G) => 20 + (G.flags.wagon ? 30 : 0) + (G.flags.skylark ? 30 : 0);
export const cargo = (G) => Object.entries(G.inv).reduce((a, [id, n]) => a + (ITEMS[id]?.cat === 'trade' ? n : 0), 0);
export function marketPrice(G, market, good) {
    const base = ITEMS[good].price;
    const f = MARKETS[market]?.[good] ?? 1;
    const drift = 0.85 + 0.3 * ((hashStr(`${G.seed}:${market}:${good}:${G.day}`) >>> 0) / 4294967296);
    const pressure = 1 + (G.market[market]?.[good] || 0);
    return Math.max(1, Math.round(base * f * drift * pressure));
}
export const tradeBuy = (G, m, g) => Math.round(marketPrice(G, m, g) * 1.06);
export const tradeSell = (G, m, g) => Math.round(marketPrice(G, m, g) * 0.94);
export function trade(G, market, good, n) {
    if (!MARKET_GOODS[market]?.includes(good) && n > 0) return 'notsold';
    const mk = G.market[market] || (G.market[market] = {});
    if (n > 0) {
        if (cargo(G) + n > cargoCap(G)) return 'full';
        let cost = 0;
        for (let i = 0; i < n; i++) { cost += tradeBuy(G, market, good); mk[good] = (mk[good] || 0) + 0.03; }
        if (G.gold < cost) { mk[good] -= 0.03 * n; return 'poor'; }
        gainGold(G, -cost); addItem(G, good, n);
        G.stats.traded += n;
        emit(G, 'buy', { id: good, n, gold: cost });
        return 'ok';
    }
    n = -n;
    if (count(G, good) < n) return 'none';
    let pay = 0;
    for (let i = 0; i < n; i++) { pay += tradeSell(G, market, good); mk[good] = (mk[good] || 0) - 0.03; }
    takeItem(G, good, n); gainGold(G, pay);
    G.stats.traded += n;
    G.stats.tradeGold += pay;
    emit(G, 'sell', { id: good, n, gold: pay });
    return 'ok';
}

// ------------------------------------------------------------------ the quest board
export function refreshQuests(G) {
    G.questDay = G.day;
    G.quests = G.quests.filter((q) => q.done === 'claimed' ? false : q.taken);
    const open = DUNGEON_ORDER.filter((d) => d === 'forest' || G.dungeonsSeen[d]);
    const mats = [...new Set(open.flatMap((d) => DUNGEONS[d].mats))];
    const mons = [...new Set(open.flatMap((d) => DUNGEONS[d].pool.map(([m]) => m)))];
    const fish = ['minnow', 'perch', 'carp', ...(G.townsSeen.saltreach ? ['sardine', 'mackerel', 'sea_bass'] : []), ...(G.townsSeen.emberfall ? ['magma_carp', 'cinderfin'] : []), ...(G.townsSeen.skyharbor ? ['cloud_minnow', 'sky_trout'] : [])];
    const crops = ['turnip', 'potato', 'carrot', 'wheat', ...(sagesFreed(G) >= 1 ? ['tomato', 'pumpkin'] : []), ...(sagesFreed(G) >= 2 ? ['ember_pepper'] : [])];
    const meals = Object.keys(G.cook).filter((m) => m !== 'mystery_stew');
    const lvl = Math.max(1, ...G.heroes.map((h) => h.lv));
    while (G.quests.length < 3) {
        const kinds = ['bring', 'hunt', 'fish', 'crop', ...(meals.length ? ['cook'] : [])];
        const kind = rpick(G, kinds);
        let q;
        if (kind === 'bring') { const it = rpick(G, mats); const n = rint(G, 2, 5); q = { kind, target: it, n, gold: Math.round(ITEMS[it].price * n * 2.2 + 30) }; }
        else if (kind === 'hunt') { const m = rpick(G, mons); const n = rint(G, 3, 7); q = { kind, target: m, n, gold: Math.round((20 + lvl * 9) * n * 0.6) }; }
        else if (kind === 'fish') { const f = rpick(G, fish); q = { kind: 'bring', target: f, n: rint(G, 1, 2), gold: Math.round(ITEMS[f].price * 3 + 40) }; }
        else if (kind === 'crop') { const c = rpick(G, crops); const n = rint(G, 2, 5); q = { kind: 'bring', target: c, n, gold: Math.round(ITEMS[c].price * n * 1.8 + 30) }; }
        else { const m = rpick(G, meals); q = { kind: 'bring', target: m, n: 1, gold: Math.round(ITEMS[m].price * 2 + 50) }; }
        q.id = G.nextId++;
        q.have = 0; q.taken = false; q.done = false;
        if (rnd(G) < 0.3) q.item = rpick(G, ['hi_potion', 'ether', 'remedy', 'phoenix', 'fertilizer', 'glyph_thrift', 'ruby1', 'sapphire1', 'emerald1']);
        if (!G.quests.some((o) => o.target === q.target)) G.quests.push(q);
    }
}
export function takeQuest(G, id) {
    const q = G.quests.find((x) => x.id === id);
    if (!q || q.taken) return 'bad';
    q.taken = true;
    if (q.kind === 'hunt') q.have = 0;
    return 'ok';
}
export function questReady(G, q) {
    if (!q.taken || q.done) return false;
    return q.kind === 'hunt' ? q.have >= q.n : count(G, q.target) >= q.n;
}
export function turnIn(G, id) {
    const q = G.quests.find((x) => x.id === id);
    if (!q || !questReady(G, q)) return 'bad';
    if (q.kind !== 'hunt') takeItem(G, q.target, q.n);
    gainGold(G, q.gold);
    if (q.item) addItem(G, q.item);
    q.done = 'claimed';
    G.stats.quests++;
    G.rankPts++;
    const before = G.rank;
    G.rank = Math.min(10, Math.floor(Math.sqrt(G.rankPts * 1.5)));
    emit(G, 'quest', { id, gold: q.gold, item: q.item || null, rank: G.rank > before ? G.rank : null });
    G.quests = G.quests.filter((x) => x !== q);
    refreshQuests(G);
    return 'ok';
}
export const RANKS = ['Unranked', 'Copper', 'Bronze', 'Iron', 'Silver', 'Gold', 'Platinum', 'Mithril', 'Adamant', 'Starsteel', 'Sagesworn'];
export { GEMS as _GEMS, MONSTERS as _MONSTERS, say as _say, itemName as _itemName, hasFlag as _hasFlag };
