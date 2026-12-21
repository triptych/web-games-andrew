// Plays the whole story from the same nextStep() the hints use. If this gets stuck, so would a player who asked for help. Pure.
import { newGame, act, nextStep, suggest } from './game.js';
import { options } from './core.js';

/** Plays until the end (or `max` commands). pick(G, options) chooses an answer; default the first. */
export function playthrough({ max = 900, pick = () => 0, onStep, G = newGame(), until } = {}) {
    const log = [];
    while (!G.over && log.length < max && !(until && until(G))) {
        let cmd;
        if (G.mode?.type === 'talk') cmd = String(1 + Math.min(pick(G, options(G)), options(G).length - 1));
        else cmd = nextStep(G)[1];
        onStep?.(G, cmd, suggest(G));
        const at = JSON.stringify([G.room, G.mode, G.f, G.at, G.timer, G.said, G.energy]);
        act(G, cmd); log.push(cmd);
        if (JSON.stringify([G.room, G.mode, G.f, G.at, G.timer, G.said, G.energy]) === at) return { G, log, stuck: cmd };
    }
    return { G, log, stuck: G.over || until ? null : 'ran out of turns' };
}
