// Broadside Bay — the simulation's front door. Pure: no DOM, no rendering, no Math.random, no clock.
//
//   newGame(seed)      a fresh voyage
//   act(G, cmd)        everything the captain decides: returns null, or a reason it can't be done
//   step(G, dt)        advances the battle (the only thing that runs in time)
//   serialize / deserialize   a JSON round trip, versioned
//
// The view reads G and drains G.events; the tests and the bot drive act() and step() directly.

import { RUN } from '../config.js';
import { makeRng } from '../rng.js';
import { CREW } from './data/crew.js';
import { stepBattle, placeCrew, moveCrew, callWave, crewById } from './battle.js';
import { crewStats } from './stats.js';
import {
    makeChart, chooseNode, advance, battleOver, takeReward, portBuy, repair, train, chooseEvent, choosePerk,
    dismiss, newCrew, roomForCrew,
} from './run.js';

export const SAVE_VERSION = 1;

export function newGame(seed = 1) {
    const G = {
        v: SAVE_VERSION,
        seed,
        rng: makeRng(seed),
        nid: 1,
        act: 1, step: 0,
        screen: 'chart',
        gold: RUN.gold,
        hoard: RUN.hoard, hoardMax: RUN.hoard,
        trinkets: [],
        roster: [],
        chart: null,
        node: null, battle: null, offer: null, ev: null, port: null, treasure: null,
        speed: 1,
        over: false, won: false,
        stats: { kills: 0, battles: 0, bosses: 0 },
        events: [],
    };
    for (const t of RUN.start) newCrew(G, t);
    G.chart = makeChart(G);
    G.events.length = 0;                   // the opening crew is not news
    return G;
}

/** Hire mid-battle (or at any time the captain has the gold): the sailor joins the roster, ready to place. */
function hire(G, type) {
    if (!CREW[type]) return 'no such crew';
    if (!roomForCrew(G)) return 'no berth free';
    if (G.gold < CREW[type].cost) return 'not enough doubloons';
    G.gold -= CREW[type].cost;
    return newCrew(G, type);
}

export function act(G, cmd) {
    if (G.over) return 'the voyage is over';
    const s = G.screen;
    const need = (scr) => (s === scr ? null : `not now (${s})`);
    let err;
    switch (cmd.type) {
        case 'go': return need('chart') || chooseNode(G, cmd.i);
        case 'place': return need('battle') || placeCrew(G, cmd.uid, cmd.x, cmd.y);
        case 'move': return need('battle') || moveCrew(G, cmd.uid, cmd.x, cmd.y);
        case 'wave': return need('battle') || callWave(G);
        case 'hire': {
            if ((err = need('battle'))) return err;
            const c = hire(G, cmd.crew);
            if (typeof c === 'string') return c;
            if (cmd.x != null) {
                const e = placeCrew(G, c.id, cmd.x, cmd.y);
                if (e) return null;            // hired, but the tile was bad: the sailor waits on the bench
            }
            return null;
        }
        case 'perk': {
            const c = crewById(G, cmd.uid);
            const before = c ? crewStats(G, c).hp : 0;
            if ((err = choosePerk(G, cmd.uid, cmd.perk))) return err;
            const u = G.battle && !G.battle.done ? G.battle.units.find((v) => v.uid === cmd.uid) : null;
            if (u && !u.ko) u.hp += crewStats(G, c).hp - before;
            return null;
        }
        case 'speed': G.speed = cmd.n === 2 ? 2 : cmd.n === 3 ? 3 : 1; return null;
        case 'take': return need('reward') || takeReward(G, cmd.i);
        case 'buy': return need('port') || portBuy(G, cmd.what, cmd.i);
        case 'repair': return need('port') || repair(G);
        case 'train': return need('port') || train(G, cmd.uid);
        case 'leave':
            if (s !== 'port' && s !== 'treasure') return `not now (${s})`;
            advance(G); return null;
        case 'choose': return need('event') || chooseEvent(G, cmd.i);
        case 'ok':
            if (s === 'event' && G.ev && G.ev.done) { advance(G); return null; }
            if (s === 'treasure') { advance(G); return null; }
            return `not now (${s})`;
        case 'dismiss': return dismiss(G, cmd.uid);
        default: return 'unknown command';
    }
}

/** Advance the simulation by dt seconds of game time (the caller applies G.speed by stepping more). */
export function step(G, dt) {
    if (G.screen !== 'battle' || !G.battle) return;
    stepBattle(G, dt);
    if (G.battle.done && G.screen === 'battle') battleOver(G);
}

export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_VERSION) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}
