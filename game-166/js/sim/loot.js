// Loot: rolling items, naming them, and adding up the hero's stats from gear, skills, blessings and beacons.
// Pure. Items are plain objects so they save as JSON.

import { PLAYER, XP } from '../config.js';
import { SLOTS, BASES, RARITY, AFFIXES, AFFIX_SLOTS, BASE_STAT, UPGRADE_MAX, CONSTELLATIONS } from './data.js';

let uid = 0;   // ids only need to be unique within a save; G.nextId is the real counter

/** Roll a rarity. luck: 0 = none; each 0.1 nudges the odds up. */
export function rollRarity(rng, luck = 0, relicMul = 1, floorBonus = 0) {
    const relic = Math.min(0.25, (0.03 + 0.012 * floorBonus + 0.03 * luck) * relicMul);
    const ench = Math.min(0.55, 0.22 + 0.025 * floorBonus + 0.1 * luck);
    const r = rng();
    return r < relic ? 'relic' : r < relic + ench ? 'enchanted' : 'common';
}

/** A new item. ilvl grows with depth; rarity from rollRarity. */
export function rollItem(G, rng, { ilvl = 1, rarity = 'common', slot = null } = {}) {
    slot = slot || rng.pick(SLOTS);
    const R = RARITY[rarity];
    const nAff = rng.int(R.affixes[0], R.affixes[1]);
    const pool = AFFIX_SLOTS[slot].filter((a) => rarity === 'relic' || !AFFIXES[a].relic);
    const affixes = {};
    // a Relic always carries one relic-only power when its slot has one
    const relicPool = pool.filter((a) => AFFIXES[a].relic);
    if (rarity === 'relic' && relicPool.length) { const a = rng.pick(relicPool); affixes[a] = rollAffix(rng, a, ilvl, R.mul); }
    let guard = 0;
    while (Object.keys(affixes).length < nAff && guard++ < 50) {
        const a = rng.pick(pool);
        if (!affixes[a]) affixes[a] = rollAffix(rng, a, ilvl, R.mul);
    }
    const band = Math.min(BASES[slot].length - 1, Math.floor((ilvl - 1) / 3));
    const it = { id: G ? ++G.nextId : ++uid, slot, ilvl, rarity, base: BASES[slot][band], affixes, up: 0 };
    it.name = itemName(it);
    return it;
}

function rollAffix(rng, a, ilvl, mul) {
    const A = AFFIXES[a];
    if (A.flag) return 1;
    const v = (rng.range(A.roll[0], A.roll[1]) + A.per * (ilvl - 1)) * mul;
    return A.pct ? Math.round(v * 1000) / 1000 : Math.round(v * 10) / 10;
}

export function itemName(it) {
    const keys = Object.keys(it.affixes);
    const pre = keys.map((k) => AFFIXES[k].pre).find(Boolean);
    const suf = keys.map((k) => AFFIXES[k].suf).find(Boolean);
    return [pre, it.base, suf].filter(Boolean).join(' ') + (it.up ? ` +${it.up}` : '');
}

/** The item's base stat value (damage for a blade, etc.), with forge upgrades. */
export function baseValue(it) {
    const B = BASE_STAT[it.slot];
    const v = (B.v + B.per * (it.ilvl - 1)) * RARITY[it.rarity].mul * (1 + 0.12 * it.up);
    return it.slot === 'charm' ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
}
export const affixValue = (it, a) => it.affixes[a] * (AFFIXES[a].flag ? 1 : 1 + 0.12 * it.up);

/** A number to compare items of a slot by (the bot and the "better" marker use it). */
export function itemScore(it) {
    let s = baseValue(it) * ({ blade: 3, focus: 2, cloak: 1.2, charm: 20 })[it.slot];
    const w = { dmg: 120, hp: 1, speed: 60, light: 6, steal: 160, crit: 90, spell: 60, mana: 3, armor: 140, gold: 20, thorns: 1.5, chain: 90, burn: 80, nova: 8 };
    for (const a in it.affixes) s += affixValue(it, a) * (w[a] || 1);
    return Math.round(s * 10) / 10;
}

/** Salvage value of an item: gold and a material. */
export function salvageValue(it, smithLevel = 0) {
    const k = { common: 1, enchanted: 2.2, relic: 4 }[it.rarity] * (1 + 0.25 * smithLevel);
    const mat = { blade: 'cogs', focus: 'dust', cloak: 'moss', charm: 'amber' }[it.slot];
    return { gold: Math.round((4 + 2 * it.ilvl) * k), [mat]: Math.max(1, Math.round(k * (1 + it.ilvl / 4))) };
}
export const upgradeCost = (it) => ({ gold: Math.round((20 + 6 * it.ilvl) * (1 + it.up) * { common: 1, enchanted: 1.4, relic: 2 }[it.rarity]), cogs: 1 + it.up * 2 });
export const maxUpgrade = (smithLevel) => Math.min(UPGRADE_MAX, [1, 3, 4, 5][smithLevel] ?? 1);

const rank = (meta, k) => meta.skills[k] || 0;

/** Everything the combat rules need, added up from level, gear, skills, blessings and beacons. */
export function heroStats(meta) {
    const s = {
        maxHp: PLAYER.hp + XP.hpPerLevel * (meta.level - 1),
        maxMana: PLAYER.mana, manaRegen: PLAYER.manaRegen,
        wdmg: 4, sdmg: 4,
        dmgMul: 1 + XP.dmgPerLevel * (meta.level - 1), spellMul: 1,
        speedMul: 1, light: PLAYER.baseLight, steal: 0, crit: 0.05, armor: 0, goldMul: 1, luck: 0, thorns: 0,
        chain: 0, burn: 0, nova: false, dashCd: 1, belt: PLAYER.belt, potionMul: 1, relicMul: 1, priceMul: 1,
        elements: ['fire'],
    };
    for (const slot of SLOTS) {
        const it = meta.equip[slot];
        if (!it) continue;
        const bv = baseValue(it);
        if (slot === 'blade') s.wdmg = bv;
        else if (slot === 'focus') s.sdmg = bv;
        else if (slot === 'cloak') s.maxHp += bv;
        else s.light += bv;
        for (const a in it.affixes) {
            const v = affixValue(it, a);
            switch (a) {
                case 'dmg': s.dmgMul += v; break;
                case 'hp': s.maxHp += v; break;
                case 'speed': s.speedMul += v; break;
                case 'light': s.light += v; break;
                case 'steal': s.steal += v; break;
                case 'crit': s.crit += v; break;
                case 'spell': s.spellMul += v; break;
                case 'mana': s.manaRegen += v; break;
                case 'armor': s.armor += v; break;
                case 'gold': s.goldMul += v; break;
                case 'thorns': s.thorns += v; break;
                case 'chain': s.chain += v; break;
                case 'burn': s.burn += v; break;
                case 'nova': s.nova = true; break;
            }
        }
    }
    // skills
    s.dmgMul += 0.08 * rank(meta, 'v1');
    if (rank(meta, 'v3b')) { s.maxHp += 25; s.armor += 0.1; }
    s.spellMul += 0.1 * rank(meta, 'a1');
    s.light += 0.3 * rank(meta, 'a1');
    if (rank(meta, 'a2')) s.elements.push('frost');
    if (rank(meta, 'a3a')) s.elements.push('spark');
    s.goldMul += 0.12 * rank(meta, 'c1');
    s.luck += 0.1 * rank(meta, 'c1');
    if (rank(meta, 'c3b')) { s.potionMul += 0.5; s.belt += 1; }
    if (rank(meta, 'c4a')) s.relicMul = 2;
    if (rank(meta, 'c4b')) s.priceMul = 0.8;
    // blessings
    const b = meta.blessings;
    s.maxHp += 10 * (b.vigor || 0);
    s.light += 0.5 * (b.glow || 0);
    s.dmgMul += 0.06 * (b.edge || 0);
    s.goldMul += 0.1 * (b.fortune || 0); s.luck += 0.08 * (b.fortune || 0);
    s.dashCd *= 1 - 0.1 * (b.fleet || 0); s.speedMul += 0.03 * (b.fleet || 0);
    // beacons
    const lit = meta.beacons;
    if (lit >= 1) s.belt += 1;
    if (lit >= 2) s.dmgMul += 0.08;
    if (lit >= 3) s.light += 0.6;
    if (lit >= 4) s.maxHp += 20;
    // the Starwell's constellations (no top rank)
    for (const k in meta.stars || {}) {
        const C = CONSTELLATIONS[k], v = C.per * meta.stars[k];
        if (C.stat === 'dmg') s.dmgMul += v;
        else if (C.stat === 'hp') s.maxHp += v;
        else if (C.stat === 'spell') s.spellMul += v;
        else if (C.stat === 'gold') { s.goldMul += v; s.luck += v / 3; }
    }
    // the apothecary's own perks
    if (meta.stalls.apothecary >= 1) s.belt += 1;
    if (meta.stalls.apothecary >= 2) s.potionMul += 0.25;
    if (meta.stalls.apothecary >= 3) s.belt += 1;
    if (meta.stalls.cartographer >= 3) s.goldMul += 0.1;
    // caps
    s.speedMul = Math.min(s.speedMul, 1.35);
    s.light = Math.min(s.light, 9.5);
    s.steal = Math.min(s.steal, 0.12);
    s.crit = Math.min(s.crit, 0.45);
    s.armor = Math.min(s.armor, 0.55);
    s.maxHp = Math.round(s.maxHp);
    return s;
}
