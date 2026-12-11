// The bot. It plays the whole game through act(), the same commands the player gives: it solves each contraption
// with that kind's solver (the Hint button's), walks between floors, makes choices in scenes, spends its nights
// and gives its gifts. Pure. Policies:
//   choices: 'warm' takes the choice worth the most affection, 'first' always the first, 'random' a seeded pick
//   heart:   a guardian id to court above all others, or null to visit whoever has a story scene waiting
//   romance: 'all', 'none' or a guardian id: whose confession the bot says yes to
//   completist: leave the Great Door until every other contraption is solved

import { KINDS } from './kinds/index.js';
import { PUZZLES } from './data/world.js';
import { CAST, GUARDIANS } from './data/cast.js';
import { SCENE_AFF } from '../config.js';
import { linesOf, blocked, abilities, visitScene } from './game.js';
import { parseLine } from './scene.js';
import { makeRng, hashSeed } from '../rng.js';

export function makeBot({ choices = 'warm', heart = null, seed = 1, romance = 'all', completist = true } = {}) {
    return { choices, heart, romance, completist, rng: makeRng(hashSeed(seed)), plan: null, planFor: null };
}

const affOf = (fx = '') => [...fx.matchAll(/aff\.\w+\+(\d+)/g)].reduce((s, m) => s + +m[1], 0) + (fx.includes('romance:') ? 3 : 0);

/** The next command, or null if the bot is stuck. */
export function botCommand(G, bot) {
    switch (G.mode) {
        case 'scene': {
            const cur = G.scene.cur;
            if (!cur?.choice) return { t: 'next' };
            const opts = parseLine(linesOf(G, G.scene.id)[G.scene.pc]).opts;
            const offered = cur.choice.map((c) => c.i);
            let pick = offered[0];
            if (bot.choices === 'random') pick = offered[Math.floor(bot.rng() * offered.length)];
            else if (bot.choices === 'warm') {
                const val = (i) => {
                    const m = (opts[i].fx || '').match(/romance:(\w+)/);
                    if (m && bot.romance !== 'all' && bot.romance !== m[1]) return -1;
                    return affOf(opts[i].fx);
                };
                pick = offered.reduce((a, b) => (val(b) > val(a) ? b : a));
            }
            return { t: 'choose', i: pick };
        }
        case 'tower': {
            let todo = PUZZLES.filter((p) => !G.solved.includes(p.id) && !blocked(G, p.id));
            if (bot.completist && todo.length > 1) todo = todo.filter((p) => !p.final);
            const here = todo.find((p) => p.floor === G.floor);
            if (here) return { t: 'enter', id: here.id };
            // the nearest floor with something open
            const open = todo.map((p) => p.floor);
            if (!open.length) return null;
            const n = open.reduce((a, b) => (Math.abs(b - G.floor) < Math.abs(a - G.floor) ? b : a));
            return { t: 'floor', n };
        }
        case 'puzzle': {
            const P = G.pz;
            if (bot.planFor !== P || !bot.plan?.length) {
                bot.plan = KINDS[P.kind].solve(P.st, abilities(G));
                bot.planFor = P;
                if (!bot.plan) return null;
            }
            return { t: 'p', c: bot.plan.shift() };
        }
        case 'night': {
            if (bot.heart && G.freed.includes(bot.heart)) return { t: 'visit', g: bot.heart };
            // someone with a story scene ready, the least-courted first
            const ready = G.freed.filter((g) => visitScene(G, g).startsWith('night:'));
            const pool = ready.length ? ready : G.freed;
            const g = pool.reduce((a, b) => (G.aff[b] < G.aff[a] ? b : a));
            return { t: 'visit', g };
        }
        case 'gift': {
            const g = G.giftTo;
            const loved = G.treasures.find((t) => CAST[g].loves.includes(t));
            if (loved) return { t: 'gift', item: loved };
            // keep anything another guardian loves; give away the rest
            const spare = G.treasures.find((t) => !GUARDIANS.some((h) => CAST[h].loves.includes(t)));
            return { t: 'gift', item: spare ?? null };
        }
        default:
            return null;
    }
}

export { SCENE_AFF };
