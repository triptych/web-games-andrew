// Oakhaven: everything you do between runs. Pure. The UI and the bot both go through act(G, action),
// which checks the rules, pays the price, pushes events and returns { ok, msg }.

import { POTIONS, STALLS, BLESSINGS, BEACONS, SKILLS, SLOTS, AFFIXES, CONSTELLATIONS, constellationCost, FLOORS_PER_DEPTH } from './data.js';
import { rollItem, heroStats, salvageValue, upgradeCost, maxUpgrade, itemName, itemScore } from './loot.js';
import { BAG_MAX } from './hero.js';
import { newQuestState, claimQuest, currentQuest, updateQuests } from './quests.js';

export function newMeta(G) {
    const blade = rollItem(G, G.rng, { slot: 'blade', ilvl: 1, rarity: 'common' });
    blade.affixes = {}; blade.base = 'Twig Sword'; blade.name = itemName(blade);
    const focus = rollItem(G, G.rng, { slot: 'focus', ilvl: 1, rarity: 'common' });
    focus.affixes = {}; focus.base = 'Oak Wand'; focus.name = itemName(focus);
    return {
        gold: 30, mats: { moss: 0, cogs: 0, dust: 0, amber: 0, star: 0 }, hearts: [false, false, false], beacons: 0,
        blessings: {}, stalls: { apothecary: 0, smithy: 0, cartographer: 0 }, deepest: 0, bossBeat: {},
        level: 1, xp: 0, points: 0, skills: {}, equip: { blade, focus, cloak: null, charm: null }, bag: [], belt: ['red', 'red'],
        ended: false, runs: 0, deaths: 0, kills: 0, talk: { fennick: 0, brun: 0, pip: 0 }, last: null,
        intro: false, quest: newQuestState(),
        stars: {}, champs: 0,          // the Mistdeep: constellation ranks, champions felled
        checkpoints: [],               // checkpoint floors cleared (indexes): an expedition may start below each
    };
}

/** A cost with Thrifty applied. Hearts are never discounted. */
export function price(G, cost) {
    const k = G.st.priceMul;
    const out = {};
    for (const key in cost) out[key] = key === 'heart' || !cost[key] ? cost[key] : Math.max(1, Math.ceil(cost[key] * k));
    return out;
}
export function canAfford(G, cost) {
    const M = G.meta;
    for (const k in cost) {
        if (!cost[k]) continue;
        if (k === 'gold') { if (M.gold < cost.gold) return false; }
        else if (k === 'heart') { if (!M.hearts[cost.heart - 1]) return false; }
        else if ((M.mats[k] || 0) < cost[k]) return false;
    }
    return true;
}
function pay(G, cost) {
    const M = G.meta;
    for (const k in cost) {
        if (!cost[k] || k === 'heart') continue;
        if (k === 'gold') M.gold -= cost.gold; else M.mats[k] -= cost[k];
    }
}
const refresh = (G) => { G.st = heroStats(G.meta); };

/** Depths you may start a run at: 1, and each depth whose previous boss you have beaten. */
export function maxStartDepth(G) {
    let d = 1;
    while (G.meta.bossBeat[d]) d++;
    return d;
}

/** Floors an expedition may start on (indexes, sorted): the top, the first floor of each depth Pip's maps
 *  reach (with the tent improved), and the floor below every cleared checkpoint. */
export function startFloors(G) {
    const M = G.meta, out = new Set([0]);
    if (M.stalls.cartographer >= 1) for (let d = 1; d <= maxStartDepth(G); d++) out.add((d - 1) * FLOORS_PER_DEPTH);
    for (const f of M.checkpoints || []) out.add(f + 1);
    return [...out].sort((a, b) => a - b);
}

export function skillState(G, key) {
    const S = SKILLS[key], M = G.meta;
    const rank = M.skills[key] || 0;
    const max = S.max || 1;
    const unlocked = !S.needs || (M.skills[S.needs] || 0) >= 1;
    return { rank, max, unlocked, can: unlocked && rank < max && M.points > 0 };
}

export function findItem(G, id) {
    const M = G.meta;
    const i = M.bag.findIndex((it) => it.id === id);
    if (i >= 0) return { it: M.bag[i], where: 'bag', i };
    for (const s of SLOTS) if (M.equip[s]?.id === id) return { it: M.equip[s], where: 'equip', slot: s };
    return null;
}

/** Is this bag item better than what's in its slot? */
export const isUpgrade = (G, it) => !G.meta.equip[it.slot] || itemScore(it) > itemScore(G.meta.equip[it.slot]);

/** One village action. Quests then count what it did (a claim checks the next quest itself). */
export function act(G, a) {
    const from = G.events.length;
    const r = villageAct(G, a);
    if (a.type !== 'quest') updateQuests(G, from);
    return r;
}

/** What Fennick gives back for a potion off the belt: half the gold it costs now. */
export function potionRefund(G, kind) {
    return Math.floor((price(G, POTIONS[kind].cost).gold || 0) / 2);
}

function villageAct(G, a) {
    const M = G.meta;
    const fail = (msg) => ({ ok: false, msg });
    const ok = (msg, ev) => { if (ev) G.events.push(ev); return { ok: true, msg }; };
    const inVillage = G.scene === 'village';
    switch (a.type) {
        case 'buyPotion': {
            const P = POTIONS[a.kind];
            if (!P || !inVillage) return fail('Not here.');
            if ((P.stall || 0) > M.stalls.apothecary) return fail('Fennick hasn\'t learned that brew yet.');
            if (M.belt.length >= G.st.belt) return fail('Your potion belt is full. Give one back to Fennick to make room.');
            const c = price(G, P.cost);
            if (!canAfford(G, c)) return fail('You can\'t afford that.');
            pay(G, c); M.belt.push(a.kind);
            return ok(`${P.name} added to your belt.`, { type: 'buy', what: a.kind, who: 'fennick' });
        }
        case 'returnPotion': {
            // Fennick takes a potion back off the belt for half its gold (the materials in it are spent)
            const kind = M.belt[a.i];
            if (!inVillage) return fail('Fennick is back in Oakhaven.');
            if (!kind) return fail('That belt slot is empty.');
            const back = potionRefund(G, kind);
            M.belt.splice(a.i, 1);
            M.gold += back;
            return ok(`${POTIONS[kind].name} given back${back ? ` for ${back} gold` : ''}.`, { type: 'returnPotion', what: kind, gold: back });
        }
        case 'stall': {
            const S = STALLS[a.stall];
            if (!S || !inVillage) return fail('Not here.');
            const l = M.stalls[a.stall];
            if (l >= S.max) return fail('Already as fine as it gets.');
            const c = price(G, S.cost(l));
            if (!canAfford(G, c)) return fail('You need more materials.');
            pay(G, c); M.stalls[a.stall] = l + 1; refresh(G);
            return ok(`${S.name} improved: ${S.perks[l + 1]}.`, { type: 'stall', stall: a.stall, level: l + 1, who: S.who });
        }
        case 'bless': {
            const B = BLESSINGS[a.key];
            if (!B || !inVillage) return fail('Not here.');
            const l = M.blessings[a.key] || 0;
            if (l >= B.max) return fail('That blessing is complete.');
            const c = price(G, B.cost(l));
            if (!canAfford(G, c)) return fail('The shrine asks for more.');
            pay(G, c); M.blessings[a.key] = l + 1; refresh(G);
            return ok(`${B.name} deepens.`, { type: 'bless', key: a.key, level: l + 1 });
        }
        case 'beacon': {
            if (!inVillage) return fail('Not here.');
            if (M.beacons >= BEACONS.length) return fail('Every beacon burns.');
            const B = BEACONS[M.beacons];
            const c = price(G, B.cost);
            if (c.heart && !M.hearts[c.heart - 1]) return fail('This beacon needs a Lantern Heart from the depths.');
            if (!canAfford(G, c)) return fail('You need more to light it.');
            pay(G, c); M.beacons++; refresh(G);
            G.events.push({ type: 'beacon', n: M.beacons, name: B.name });
            if (M.beacons === BEACONS.length && !M.ended) { M.ended = true; G.events.push({ type: 'ending' }); }
            return { ok: true, msg: `${B.name} blazes up! ${B.boon}.` };
        }
        case 'star': {
            // the Starwell: a constellation rank, no top rank
            const C = CONSTELLATIONS[a.key];
            if (!C || !inVillage) return fail('Not here.');
            if (!M.ended) return fail('The Starwell wakes once the mist has lifted.');
            const l = M.stars[a.key] || 0;
            const c = price(G, constellationCost(l));
            if (!canAfford(G, c)) return fail('The Starwell asks for more Starlight.');
            pay(G, c); M.stars[a.key] = l + 1; refresh(G);
            return ok(`${C.name} shines brighter (rank ${l + 1}).`, { type: 'star', key: a.key, level: l + 1 });
        }
        case 'learn': {
            const S = SKILLS[a.key];
            if (!S) return fail('No such skill.');
            const st = skillState(G, a.key);
            if (!st.unlocked) return fail(`Learn ${SKILLS[S.needs].name} first.`);
            if (st.rank >= st.max) return fail('Already mastered.');
            if (M.points <= 0) return fail('No skill points. Level up in the Deepwood.');
            M.points--; M.skills[a.key] = st.rank + 1; refresh(G);
            if (G.p) G.p.hp = Math.min(G.p.hp, G.st.maxHp);
            return ok(`${S.name} learned.`, { type: 'learn', key: a.key });
        }
        case 'equip': {
            const f = findItem(G, a.id);
            if (!f || f.where !== 'bag') return fail('Not in your bag.');
            const it = f.it, old = M.equip[it.slot];
            M.bag.splice(f.i, 1);
            M.equip[it.slot] = it;
            if (old) M.bag.push(old);
            refresh(G);
            if (G.p) { G.p.hp = Math.min(G.p.hp, G.st.maxHp); G.p.el %= G.st.elements.length; }
            return ok(`Equipped ${it.name}.`, { type: 'equip', slot: it.slot });
        }
        case 'unequip': {
            const it = M.equip[a.slot];
            if (!it) return fail('Nothing there.');
            if (a.slot === 'blade' || a.slot === 'focus') return fail('Keep a blade and a focus in hand.');
            if (M.bag.length >= BAG_MAX) return fail('Your bag is full.');
            M.equip[a.slot] = null; M.bag.push(it); refresh(G);
            if (G.p) G.p.hp = Math.min(G.p.hp, G.st.maxHp);
            return ok(`Took off ${it.name}.`, { type: 'equip', slot: a.slot });
        }
        case 'salvage': {
            if (!inVillage) return fail('Only Brun can salvage, back in Oakhaven.');
            const f = findItem(G, a.id);
            if (!f || f.where !== 'bag') return fail('Not in your bag.');
            const v = salvageValue(f.it, M.stalls.smithy);
            M.bag.splice(f.i, 1);
            for (const k in v) if (k === 'gold') M.gold += v.gold; else M.mats[k] += v[k];
            return ok(`Salvaged ${f.it.name}.`, { type: 'salvage', who: 'brun', v });
        }
        case 'salvageCommons': {
            if (!inVillage) return fail('Not here.');
            const list = M.bag.filter((it) => it.rarity === 'common' && !isUpgrade(G, it));
            if (!list.length) return fail('No spare common gear to salvage.');
            for (const it of list) act(G, { type: 'salvage', id: it.id });
            return { ok: true, msg: `Salvaged ${list.length} common item${list.length > 1 ? 's' : ''}.` };
        }
        case 'upgrade': {
            if (!inVillage) return fail('Only at Brun\'s forge.');
            const f = findItem(G, a.id);
            if (!f) return fail('No such item.');
            if (f.it.up >= maxUpgrade(M.stalls.smithy)) return fail(M.stalls.smithy >= 3 ? 'That is as fine as steel gets.' : 'Brun\'s forge needs improving for that.');
            const c = price(G, upgradeCost(f.it));
            if (!canAfford(G, c)) return fail('You need more gold or cogs.');
            pay(G, c); f.it.up++; f.it.name = itemName(f.it); refresh(G);
            return ok(`${f.it.name}!`, { type: 'upgrade', who: 'brun' });
        }
        case 'reforge': {
            if (!inVillage) return fail('Only at Brun\'s forge.');
            if (M.stalls.smithy < 2) return fail('Brun can\'t reforge yet.');
            const f = findItem(G, a.id);
            if (!f || !Object.keys(f.it.affixes).length) return fail('Nothing to reforge.');
            const c = price(G, { gold: 40 + 10 * f.it.ilvl, amber: 1 });
            if (!canAfford(G, c)) return fail('You need more gold or amber.');
            pay(G, c);
            const fresh = rollItem(G, G.rng, { slot: f.it.slot, ilvl: f.it.ilvl, rarity: f.it.rarity });
            // keep the item; re-roll its affixes (a Relic keeps its relic power)
            const relicKey = Object.keys(f.it.affixes).find((k) => AFFIXES[k].relic);
            f.it.affixes = fresh.affixes;
            if (relicKey && !Object.keys(f.it.affixes).some((k) => AFFIXES[k].relic)) f.it.affixes[relicKey] = fresh.affixes[relicKey] ?? 1;
            f.it.name = itemName(f.it); refresh(G);
            return ok(`Reforged: ${f.it.name}.`, { type: 'upgrade', who: 'brun' });
        }
        case 'intro': {
            if (M.intro) return fail('Already heard it.');
            M.intro = true;
            return ok('', { type: 'intro' });
        }
        case 'quest': {
            if (!inVillage) return fail('Hand it in back in Oakhaven.');
            const q = currentQuest(G);
            if (a.who && q && q.who !== a.who) return fail('That task is for someone else.');
            return claimQuest(G);
        }
        case 'questSeen': {
            if (M.quest.seen) return fail('');
            M.quest.seen = true;
            return { ok: true, msg: '' };
        }
        case 'talk': {
            if (!M.talk[a.who] && M.talk[a.who] !== 0) return fail('Nobody here.');
            M.talk[a.who]++;
            return ok('', { type: 'talk', who: a.who, n: M.talk[a.who] });
        }
        default: return fail('Unknown action.');
    }
}
