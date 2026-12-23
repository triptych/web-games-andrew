// A player made of rules: taps, claims every red dot, spends tickets, buys what pays back soonest. Pure.
import { act, claims, has, perSec, perTap, machineCost, tapCost, machineRate, loyalGain } from './game.js';
import { MACHINES, CODE, FEATURES, PASS_GEMS } from './data.js';

/** taps = taps a second; care = the chance it notices something each second. */
export const makeBot = ({ taps = 5, care = 1, reinstall = true } = {}) => ({ taps, care, reinstall, due: 0, turn: 0 });

export function crack(tries) {                    // the first guess that fits everything seen so far
    const n = CODE.syms.length, fits = (g) => tries.every((t) => t.guess.every((x, i) => (g[i] === x ? 2 : g.includes(x) ? 1 : 0) === t.marks[i]));
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let c = 0; c < n; c++) if (a !== b && b !== c && a !== c && fits([a, b, c])) return [a, b, c];
    return null;
}
function shop(G, clock) {
    for (let k = 0; k < 12; k++) {
        const gain = (i) => machineRate({ ...G, machines: G.machines.map((n, j) => n + (i === j)) }, i) - machineRate(G, i);
        let best = { t: 'buyTap' }, cost = tapCost(G), pay = cost / (perTap(G) * 4 / G.tapLv);
        if (has(G, 'machines')) MACHINES.forEach((_, i) => { const c = machineCost(G, i), p = c / gain(i); if (p < pay) { pay = p; best = { t: 'buy', i }; cost = c; } });
        if (cost > G.coins || !act(G, best, clock).ok) return;
    }
}
/** One second of play. */
export function botSecond(G, bot, clock) {
    bot.due += bot.taps; while (bot.due >= 1) { bot.due--; act(G, { t: 'tap' }, clock); }
    if (G.rng() > bot.care) return;
    if (G.balloon.until) act(G, { t: 'balloon' }, clock);
    const c = claims(G)[0]; if (c) act(G, c.cmd, clock);
    shop(G, clock);
    if (G.card) act(G, { t: 'scratchDone' }, clock);
    else if (G.tickets > 0 && ++bot.turn % 3 === 0) {
        const games = ['wheel', 'scratch', 'slots', 'plinko', 'pick'].filter((f) => has(G, f)), g = games[Math.floor(bot.turn / 3) % games.length];
        if (g) act(G, { t: g, paid: true, bet: G.tickets > 60 ? 10 : 1, i: 0 }, clock);
    }
    if (has(G, 'wrap') && G.now >= G.wrap.at) for (let i = 0, n = 0; i < 30 && n < 4; i++) if (!G.wrap.popped.includes(i)) { act(G, { t: 'pop', i }, clock); n++; }
    if (G.code && !G.code.done) act(G, { t: 'code', guess: crack(G.code.tries) }, clock);
    if (has(G, 'ads') && G.boost < G.now) act(G, { t: 'ad', what: 'boost' }, clock);
    if (has(G, 'pass') && !G.pass.gold && G.gems >= PASS_GEMS) act(G, { t: 'goldPass' }, clock);
    if (has(G, 'caps') && G.gems >= 400) act(G, { t: 'capsule', n: 10, gems: true }, clock);
    const h = FEATURES.find((f) => has(G, f.id) && !G.hooks[f.id]); if (h) act(G, { t: 'hook', id: h.id }, clock);
    if (bot.reinstall && loyalGain(G) >= Math.max(8, G.loyalty)) act(G, { t: 'reinstall' }, clock);
}
export { perSec };
