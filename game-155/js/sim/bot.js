// An auto-player. It gives the same commands a person would, so the tests, the balance table and an attract-mode
// demo all exercise the real rules. Pure, like the rest of js/sim.
//
// skill 1: asks what the edicts and the tells point at, stops once a fault is proved, spends spare wicks on coins
// and every obol on chain links. Lower skills skip each wanted question with probability (1 - skill).
// skill 0: never asks anything, and admits everyone: the worst clerk the Registry could hire.

import { makeRng } from '../rng.js';
import { BY_ID } from './data/cast.js';
import { DAYS } from './data/days.js';
import { BATTLE } from '../config.js';
import { canAsk, curChar, knownFaults, plan, nextLink } from './game.js';

export function makeBot({ skill = 1, coin = true, chain = true, seed = 7 } = {}) {
    return { skill, coin, chain, rng: makeRng(seed), skipped: {} };
}

/** Wicks a perfect clerk still needs for the souls after the current one. */
function futureNeed(G) {
    const d = DAYS[G.day];
    let w = 0;
    for (let i = G.qi + 1; i < G.queue.length; i++) w += plan(BY_ID[G.queue[i]], d.edicts, G.links).length;
    return w;
}

export function botCmd(G, bot) {
    switch (G.phase) {
        case 'brief': case 'debrief': {
            const L = nextLink(G);
            if (bot.chain && L && G.obols >= L.cost) return { t: 'strain' };
            return { t: G.phase === 'brief' ? 'begin' : 'continue' };
        }
        case 'failed': return { t: 'retry' };
        case 'climb': return { t: 'next' };
        case 'lost': return { t: 'again' };
        case 'won': return null;
        case 'battle': return battleChoice(G);
        case 'queue': break;
        default: return null;
    }
    const c = curChar(G);
    const edicts = DAYS[G.day].edicts;
    const known = new Set(Object.keys(G.cur.known).filter((q) => G.cur.known[q]));
    if (bot.skill <= 0) return { t: 'admit' };
    if (knownFaults(c, edicts, known).length) return { t: 'refuse' };

    // the next question a careful clerk would ask, if the candle allows
    const wanted = plan(c, edicts, G.links).filter((q) => !known.has(q));
    for (const q of wanted) {
        const key = G.cur.id + ':' + q;
        if (bot.skipped[key] === undefined) bot.skipped[key] = bot.rng() > bot.skill;
        if (bot.skipped[key]) continue;
        if (canAsk(G, q)) return { t: 'ask', q };
        break;                                      // no wicks left for it: decide on what is known
    }
    // spare wicks go to coins, but never wicks a later soul needs
    if (bot.coin && G.coinUnlocked && !G.cur.coinAsked) {
        const spare = G.candle - 1 - (G.queue.length - G.qi) - futureNeed(G) - wanted.filter((q) => !bot.skipped[G.cur.id + ':' + q]).length;
        if (spare > 0 && canAsk(G, 'coin')) return { t: 'ask', q: 'coin' };
    }
    return { t: 'admit' };
}

function battleChoice(G) {
    const B = G.battle;
    if (B.fog >= 2) return { t: 'battle', cmd: 'rouse' };
    if (B.hp < B.hpMax * 0.4) return { t: 'battle', cmd: 'mend' };
    if (B.obols >= BATTLE.obolCost && B.hypnos > BATTLE.obolStrike) return { t: 'battle', cmd: 'obol' };
    return { t: 'battle', cmd: 'charge' };
}
