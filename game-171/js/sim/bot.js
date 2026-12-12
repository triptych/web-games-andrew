// An auto-player. It plays through the same commands the player uses, so the tests, the balance table and the
// attract mode all exercise the real rules. Pure, like the rest of js/sim.
//
// skill: how often it works out the best holds (by enumerating every stop of the free reels) and how well it
//        manages the stake.  greed: the chance it gambles a win (and again, up to twice).  ending: 'walk' | 'spin'.

import { BETS, HOLD, REELS, SYMBOLS } from '../config.js';
import { makeRng } from '../rng.js';
import { STRIPS, STRIP_LEN, gridFor, evaluate, lettersNeeded } from './game.js';

export function makeBot({ skill = 1, greed = 0, ending = 'walk', seed = 1 } = {}) {
    return { skill, greed, ending, rngState: (seed * 2654435761) >>> 0, plan: null, gambled: 0 };
}

function roll(bot) {
    const r = makeRng(bot.rngState);
    const x = r();
    bot.rngState = r.state();
    return x;
}

/** What a grid is worth to the bot: coins plus letters (the story is the point). */
function value(G, grid) {
    const ev = evaluate(grid, G.bet);
    return ev.total + ev.letters.length * 8 - ev.curses * 6;
}

/** Expected value of holding `held` reels, over every stop of the others. */
function holdValue(G, held) {
    const free = [];
    for (let r = 0; r < REELS; r++) if (!held[r]) free.push(r);
    const stops = G.stops.slice();
    let sum = 0, n = 0;
    const rec = (i) => {
        if (i === free.length) { sum += value(G, gridFor(stops)); n++; return; }
        for (let s = 0; s < STRIP_LEN; s++) { stops[free[i]] = s; rec(i + 1); }
    };
    rec(0);
    return sum / n;
}

/** The hold pattern with the best expected value (no hold included), at most HOLD.max reels. */
export function bestHolds(G) {
    let best = [false, false, false], bestV = -Infinity;
    for (let mask = 0; mask < 1 << REELS; mask++) {
        const held = [0, 1, 2].map((r) => !!(mask & (1 << r)));
        const k = held.filter(Boolean).length;
        if (k > HOLD.max || k === 0) continue;
        const v = holdValue(G, held);
        if (v > bestV) { bestV = v; best = held; }
    }
    // holding nothing is worth the strip average; work it out once per stake
    const none = baseValue(G);
    return none >= bestV ? [false, false, false] : best;
}

const baseCache = {};
function baseValue(G) {
    if (baseCache[G.bet] !== undefined) return baseCache[G.bet];
    let sum = 0;
    for (let a = 0; a < STRIP_LEN; a++) for (let b = 0; b < STRIP_LEN; b++) for (let c = 0; c < STRIP_LEN; c++) sum += value(G, gridFor([a, b, c]));
    return (baseCache[G.bet] = sum / STRIP_LEN ** 3);
}

function chooseBet(G, bot) {
    if (bot.skill < 0.5) return Math.min(G.bet, BETS.length - 1);
    if (G.coins >= 60) return 2;
    if (G.coins >= 12) return 1;
    return 0;
}

/** The next command for this bot, or null if there is nothing to do. */
export function botCommand(G, bot) {
    if (G.over) return null;
    switch (G.phase) {
        case 'memory': return { t: 'read' };
        case 'final': return { t: 'choose', c: bot.ending };
        case 'pending':
            if (bot.gambled < 2 && roll(bot) < bot.greed) { bot.gambled++; return { t: 'gamble', call: roll(bot) < 0.5 ? 'heads' : 'tails' }; }
            bot.gambled = 0;
            return { t: 'collect' };
        case 'idle': {
            bot.gambled = 0;
            const want = chooseBet(G, bot);
            if (want !== G.bet && BETS[want].cost <= G.coins) return { t: 'bet', n: want };
            if (G.holdOffered) {
                if (!bot.plan) bot.plan = roll(bot) < bot.skill ? bestHolds(G) : [false, false, false];
                for (let r = 0; r < REELS; r++) if (bot.plan[r] !== G.holds[r]) return { t: 'hold', reel: r };
            }
            bot.plan = null;
            return { t: 'spin' };
        }
        default: return null;
    }
}

/** Expected return per coin staked at a bet, ignoring holds and hauntings (for the balance table). */
export function baseRtp(betIndex) {
    let sum = 0, letters = 0;
    for (let a = 0; a < STRIP_LEN; a++) for (let b = 0; b < STRIP_LEN; b++) for (let c = 0; c < STRIP_LEN; c++) {
        const ev = evaluate(gridFor([a, b, c]), betIndex);
        sum += ev.total; letters += ev.letters.length;
    }
    const n = STRIP_LEN ** 3;
    return { rtp: sum / n / BETS[betIndex].cost, letters: letters / n };
}

export { STRIPS, SYMBOLS, lettersNeeded };
