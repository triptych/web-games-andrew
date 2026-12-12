// An auto-player. It plays through the same input and commands the player uses, so the tests, the balance
// table and the attract mode all exercise the real rules. Pure, like the rest of js/sim.
//
// skill 1: throws the moment it can, aims at the tray's best feature, taps the dragon every time and spends well.
// Lower skill throws less often (an idle player who looks in now and then), misses the dragon, and
// decides less often what to buy.

import {
    capacity, costOf, unlockedDice, trayIndex, featsOf, canThrow, tradeIn,
} from './game.js';
import { DICE, valMult, GLOBALS, TRAYS, SKINS, scalesFor, timeScaleOf } from './data.js';
import { DIE_ORDER } from './dice.js';

export function makeBot({ skill = 1, prestige = true } = {}) {
    return { skill, prestige, think: 0, tap: 0 };
}

/** Rough income a die type adds per roll, before the multipliers that apply to everything. */
const dieWorth = (G, t) => ((DICE[t].sides + 1) / 2) * DICE[t].mul * valMult(G.up[t].val);

/** Every command the bot might buy, each with its cost and a rough fractional income gain. */
export function options(G) {
    const base = G.dice.reduce((s, b) => s + dieWorth(G, b.type), 0) || 1;
    const out = [];
    const free = G.dice.length < capacity(G);
    for (const t of unlockedDice(G)) {
        if (free) out.push({ cmd: { t: 'buyDie', die: t }, gain: (dieWorth(G, t) / base) * 1.3 });
        else {
            const old = tradeIn(G, t);
            if (old) out.push({ cmd: { t: 'buyDie', die: t }, gain: (dieWorth(G, t) - dieWorth(G, old)) / base });
        }
        if (G.owned[t] > 0) {
            const lvl = G.up[t].val;
            out.push({ cmd: { t: 'val', die: t }, gain: (G.owned[t] * dieWorth(G, t) * (valMult(lvl + 1) / valMult(lvl) - 1)) / base });
            out.push({ cmd: { t: 'luck', die: t }, gain: (0.012 * G.owned[t] * dieWorth(G, t)) / base });
            out.push({ cmd: { t: 'spd', die: t }, gain: 0.02 * (G.owned[t] / G.dice.length) });
        }
    }
    for (const g of GLOBALS) {
        const l = G.glob[g.id];
        let gain = 0;
        if (g.id === 'auto') gain = l === 0 ? 0.6 : 0.08;
        if (g.id === 'cap') gain = free ? 0 : 0.35;
        if (g.id === 'quick') gain = timeScaleOf(l + 1) / timeScaleOf(l) - 1;
        if (g.id === 'combo') gain = G.dice.length >= 2 ? 0.15 / (1 + 0.15 * l) * 0.8 : 0;
        if (g.id === 'streak') gain = 0.04;
        out.push({ cmd: { t: 'glob', id: g.id }, gain });
    }
    const ti = trayIndex(G);
    if (ti + 1 < TRAYS.length) out.push({ cmd: { t: 'buyTray', id: TRAYS[ti + 1].id }, gain: 1.4 });
    if (G.trays.length > 1 || TRAYS[0].id === G.tray) out.push({ cmd: { t: 'enchant', id: G.tray }, gain: 0.25 / (1 + 0.25 * G.ench[G.tray]) + (featsOf(G).length ? 0.15 : 0) });
    for (const s of SKINS) if (!G.skins.includes(s.id)) { out.push({ cmd: { t: 'buySkin', skin: s.id }, gain: 0.03 / (1 + 0.03 * (G.skins.length - 1)) }); break; }
    for (const o of out) o.cost = costOf(G, o.cmd);
    return out.filter((o) => Number.isFinite(o.cost) && o.gain > 0);
}

/** The aim point: the best feature of the tray (a well, then a rune, then the middle). */
function aimFor(G, bot) {
    const f = featsOf(G);
    const w = f.find((x) => x.kind === 'well') || f.find((x) => x.kind === 'zone') || f.find((x) => x.kind === 'bumper');
    if (!w || bot.skill < 0.7) return null;
    return { x: w.x, z: w.z };
}

/**
 * The bot's input for this step: { a, aim, cmds }. cmds are applied with act() by whoever drives the game
 * (the test loop, or main.js in attract mode), in order.
 */
export function botInput(G, bot, dt = 1 / 120) {
    const cmds = [];
    bot.think -= dt;
    bot.tap -= dt;
    if (bot.think <= 0) {
        bot.think = bot.skill >= 1 ? 0.5 : 0.5 + (1 - bot.skill) * 20;
        if (G.dragon.state === 'awake' && (bot.skill >= 1 || hash01(G.t) < bot.skill)) cmds.push({ t: 'dragon' });
        const s = scalesFor(G.lifetime);
        if (bot.prestige && s >= Math.max(3, G.scales) && G.phase === 'idle') cmds.push({ t: 'prestige' });
        else cmds.push(...shopping(G));
        // stand in the best tray that is open
        const top = TRAYS[trayIndex(G)].id;
        if (G.tray !== top && G.phase === 'idle') cmds.push({ t: 'tray', id: top });
        // wear the best finish on every die type
        const best = G.skins[G.skins.length - 1];
        for (const t of DIE_ORDER) if (G.owned[t] && G.up[t].skin !== best) cmds.push({ t: 'skin', die: t, skin: best });
    }
    let a = false;
    if (canThrow(G)) {
        if (bot.skill >= 1) a = true;
        else if (bot.tap <= 0) { a = true; bot.tap = (1 - bot.skill) * 12; }
    }
    return { a, aim: a ? aimFor(G, bot) : null, cmds };
}

const hash01 = (t) => { const x = Math.sin(t * 12.9898) * 43758.5453; return x - Math.floor(x); };

/** Buy the best value-for-money option; save up for it unless that would take more than four minutes. */
function shopping(G) {
    const opts = options(G);
    if (!opts.length) return [];
    for (const o of opts) o.score = o.gain / o.cost;
    opts.sort((a, b) => b.score - a.score);
    const best = opts[0];
    if (best.cost <= G.gold) return [best.cmd];
    const perSec = Math.max(G.rate, 1e-9);
    if ((best.cost - G.gold) / perSec > 240) {
        const can = opts.find((o) => o.cost <= G.gold * 0.5);
        if (can) return [can.cmd];
    }
    return [];
}


