// An auto-player. It plays through the same commands the lab buttons send and the same ZAP! the
// player presses, so the tests, the balance table and the attract demo all exercise the real rules.
// Pure, like the rest of js/sim.

import { PART_TYPES, AREAS } from './data.js';
import { partStats, isReady, wornBy, readyCount, statsFor, monParts } from './game.js';
import { levelCost, MAX_LEVEL, BATTLE } from '../config.js';

/** skill 1 plays well; lower skill zaps late, ignores families and upgrades at random. */
export function makeBot({ skill = 1 } = {}) {
    return { skill, fails: {}, farm: 0, tick: 0 };
}

function partScore(p) {
    const s = partStats(p);
    return s.hp * 0.5 + s.atk * 3 + s.def * 1.5 + s.spd * 40 + s.crit * 60 + s.dodge * 80;
}

/** The squad the bot wants: greedy, slab by slab, slot by slot, with a bonus for matching families. */
function plan(G, bot) {
    const used = new Set();
    const want = [];
    const all = Object.values(G.parts);
    const synergy = bot.skill >= 1 ? 12 : 0;
    for (let m = 0; m < G.mons.length; m++) {
        const slots = {};
        const famCount = {};
        // torso and head first: they make a monster battle-ready
        for (const type of ['torso', 'head', 'arms', 'legs', 'back', 'tail']) {
            let best = null, bs = -Infinity;
            for (const p of all) {
                if (p.type !== type || used.has(p.uid)) continue;
                const sc = partScore(p) + (famCount[p.fam] || 0) * synergy;
                if (sc > bs || (sc === bs && p.uid < best.uid)) { bs = sc; best = p; }
            }
            if (best) { slots[type] = best.uid; used.add(best.uid); famCount[best.fam] = (famCount[best.fam] || 0) + 1; }
        }
        // a monster without a head and a torso is no use: give its parts back
        if (slots.head == null || slots.torso == null) { for (const t in slots) used.delete(slots[t]); want.push({}); }
        else want.push(slots);
    }
    return want;
}

/** The next lab command, or null when there is nothing to do (mid-battle). */
export function botCommand(G, bot) {
    if (G.talk.length) return { t: 'talk' };
    if (G.mode === 'result') return { t: 'done' };
    if (G.mode !== 'lab') return null;
    bot.tick++;

    // 1. stitch the planned squad
    const want = plan(G, bot);
    for (let m = 0; m < G.mons.length; m++) {
        for (const t of PART_TYPES) {
            const cur = G.mons[m].slots[t], w = want[m][t];
            if (w != null && cur !== w) return { t: 'equip', m, slot: t, uid: w };
            if (w == null && cur != null && !want[m].torso) return { t: 'unequip', m, slot: t };
        }
    }
    // 2. pour goo into the worn part that gains most per goo (or a random worn part, for a sloppy bot)
    const worn = [];
    for (const mon of G.mons) if (isReady(G, mon)) worn.push(...monParts(G, mon));
    const affordable = worn.filter((p) => p.lvl < MAX_LEVEL && levelCost(p.lvl) <= G.goo);
    if (affordable.length) {
        let pick = affordable[0];
        if (bot.skill >= 1) {
            let bs = -1;
            for (const p of affordable) {
                const s = partScore(p) / p.lvl / levelCost(p.lvl);
                if (s > bs) { bs = s; pick = p; }
            }
        } else pick = affordable[bot.tick % affordable.length];
        return { t: 'level', uid: pick.uid };
    }
    // 3. scrap spares, keeping a few of each slot
    const spares = Object.values(G.parts).filter((p) => !wornBy(G, p.uid));
    if (spares.length > 18) {
        spares.sort((a, b) => partScore(a) - partScore(b));
        return { t: 'scrap', uid: spares[0].uid };
    }
    if (!readyCount(G)) return null;     // stuck: nothing can fight (the tests count this as a failure)
    // 4. pick an expedition: push the newest area; after two losses there, farm the one before it a while
    let target = G.unlocked - 1;
    const allCleared = AREAS.every((a) => G.cleared[a.id]);
    if (allCleared) target = AREAS.length - 1;
    if (bot.farm > 0 && target > 0) { bot.farm--; target = Math.max(0, target - 1); }
    return { t: 'send', area: target };
}

/** Called after each expedition with its result, so the bot can decide to farm. */
export function botLearn(G, bot, result) {
    if (!result) return;
    if (result.outcome === 'won') bot.fails[result.area] = 0;
    else {
        bot.fails[result.area] = (bot.fails[result.area] || 0) + 1;
        if (bot.fails[result.area] >= 2) { bot.farm = 3; bot.fails[result.area] = 0; }
    }
}

/** Battle input: ZAP! as soon as it's ready (skill 1), or now and then. */
export function botInput(G, bot) {
    const B = G.battle;
    if (!B || B.gap > 0 || B.zapCd > 0) return { x: 0, y: 0, a: false };
    if (bot.skill >= 1) return { x: 0, y: 0, a: true };
    // a sloppy player zaps late: only once a fight has dragged on a bit
    return { x: 0, y: 0, a: B.fightT > BATTLE.zapCooldown * (1.5 - bot.skill) };
}

/** Squad power, for the balance table. */
export const squadPower = (G) => G.mons.filter((m) => isReady(G, m)).reduce((a, m) => a + statsFor(monParts(G, m)).power, 0);
