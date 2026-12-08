// An auto-player: the planner says which word the story needs next; the bot spells it if it can,
// clears the board if the board is in the way, and otherwise swaps toward it. Pure.
//
// botTurn(G, rand, skill) does one turn (a play, swap, sweep or command) through act() and
// returns what it did. rand is the bot's own random function (never G's, so a watched game and
// a bot game draw the same tiles); skill 0..1 is the chance it sees a play that is there.

import { act, nextCommand, museWord } from './game.js';
import { placementsFor, rackCovers, boardEmpty } from './board.js';

export function botTurn(G, rand = () => 0.5, skill = 1) {
    if (G.over) return null;
    if (G.pending.length) act(G, { t: 'recall' });
    const c = nextCommand(G);
    if (!c) return null;
    if (c.ready) {
        act(G, { t: 'say', words: c.known });
        return { t: 'say', words: c.known };
    }
    const target = museWord(G);
    const slot = c.plan.cmds.flatMap((x) => x.slots).find((o) => o.includes(target));
    const order = [target, ...slot.filter((w) => w !== target)];
    if (rand() < skill) {
        for (const w of order) {
            const best = placementsFor(G, w.toUpperCase(), G.rack, 30)[0];
            if (!best) continue;
            for (const p of best.placements) act(G, { t: 'place', id: p.t.id, r: p.r, c: p.c });
            const res = act(G, { t: 'play' });
            if (res.ok) return { t: 'play', word: w, score: best.score };
            act(G, { t: 'recall' });
        }
    }
    if (!boardEmpty(G) && order.some((w) => rackCovers(G.rack, w.toUpperCase()))) {
        act(G, { t: 'sweep' });
        return { t: 'sweep' };
    }
    // keep what the target word can use; trade the rest
    const need = target.toUpperCase().split('');
    const ids = [];
    for (const t of G.rack) {
        if (t.g) continue;
        const i = need.indexOf(t.l);
        if (i >= 0) need.splice(i, 1); else ids.push(t.id);
    }
    if (!ids.length) { act(G, { t: 'sweep' }); return { t: 'sweep' }; }
    act(G, { t: 'swap', ids });
    return { t: 'swap', n: ids.length };
}

/** Play a whole game. Returns the finished G and a turn count, or stops at maxTurns. */
export function botGame(G, rand, skill = 1, maxTurns = 600) {
    let n = 0;
    while (!G.over && n < maxTurns) {
        const r = botTurn(G, rand, skill);
        if (!r) break;
        n++;
        G.events.length = 0;
    }
    return n;
}
