// LANTERNFALL — the root of the simulation. Pure: no DOM, no rendering, no Math.random, no clock.
//
// G.mode: 'ship' (orbit, the management screens) → 'expedition' (first person) → 'debrief' →
// 'ship' (next day) … → 'end'. The view reads G and drains G.events; the UI sends ship actions
// through act(); main.js and the tests drive stepGame() with a fixed dt.
//
// Saves only hold the campaign. An expedition is rebuilt from its spec and never saved: quitting
// mid-drop returns you to the ship as it was before launch.

import { makeRng } from '../rng.js';
import {
    newCampaign, makeOffers, assignCrew, moveSurvivor, setResearch, buyUpgrade, refine, dose,
    tempestFate, launch, applyResult, endDay, breakOrbit, aboard,
} from './campaign.js';
import { checkStory } from './story.js';
import { newExpedition, stepExpedition, result, abort } from './fps.js';

export const SAVE_VERSION = 1;

export function newGame(seed = 1) {
    const G = { v: SAVE_VERSION, seed, rng: makeRng(seed), mode: 'ship', C: newCampaign(), E: null, events: [], t: 0 };
    makeOffers(G.C, G.rng);
    checkStory(G.C);
    return G;
}

/** A ship-phase action from the UI or a bot. Returns true or a reason string. */
export function act(G, a) {
    const C = G.C;
    if (G.mode === 'end') return 'The campaign is over.';
    let r;
    switch (a.type) {
        case 'assign': r = assignCrew(C, a.id, a.station); break;
        case 'move': r = moveSurvivor(C, a.sid, a.where); break;
        case 'research': r = setResearch(C, a.id); break;
        case 'upgrade': r = buyUpgrade(C, a.id); break;
        case 'refine': r = refine(C); break;
        case 'dose': r = dose(C, a.kind || 'surv', a.id); break;
        case 'fate': r = tempestFate(C, a.fate); break;
        case 'launch': {
            if (G.mode !== 'ship') return 'Not now.';
            if (C.tempest === 'held') return 'Decide what to do with the TEMPEST core first.';
            const spec = launch(C, a.k);
            if (typeof spec === 'string') return spec;
            G.E = newExpedition(spec);
            G.mode = 'expedition';
            G.events.push({ type: 'launch', spec });
            return true;
        }
        case 'hold': {
            if (G.mode !== 'ship') return 'Not now.';
            if (C.tempest === 'held') return 'Decide what to do with the TEMPEST core first.';
            const night = endDay(C, G.rng);
            G.events.push({ type: 'night', night });
            if (C.ending) { G.mode = 'end'; G.events.push({ type: 'ending', ending: C.ending }); }
            return true;
        }
        case 'continue': {                               // from the debrief into the night
            if (G.mode !== 'debrief') return 'Not now.';
            if (C.tempest === 'held') return 'Decide what to do with the TEMPEST core first.';
            const night = endDay(C, G.rng);
            G.mode = C.ending ? 'end' : 'ship';
            G.events.push({ type: 'night', night });
            if (C.ending) G.events.push({ type: 'ending', ending: C.ending });
            return true;
        }
        case 'break': {
            if (G.mode !== 'ship') return 'Not now.';
            breakOrbit(C);
            G.mode = 'end';
            G.events.push({ type: 'ending', ending: C.ending });
            return true;
        }
        case 'abort': {
            if (G.mode !== 'expedition' || !G.E) return 'Not on the surface.';
            abort(G.E);
            return true;
        }
        default: return 'Unknown action.';
    }
    if (r === true) G.events.push({ type: 'acted', a });
    return r;
}

/** Advance the simulation by dt (only the expedition runs in time; the ship is turn based). */
export function stepGame(G, inp, dt) {
    G.t += dt;
    if (G.mode !== 'expedition' || !G.E) return;
    const E = G.E;
    stepExpedition(E, inp, dt);
    if (E.events.length) { for (const e of E.events) G.events.push(e); E.events.length = 0; }
    if (E.phase === 'done') {
        E.endT = (E.endT || 0) + dt;
        if (E.endT >= 2.5) finishExpedition(G);
    }
}

export function finishExpedition(G) {
    const E = G.E;
    const r = result(E);
    // survivors lost on the surface during the hold
    for (const sid of r.lost) if (G.C.surv[sid].where === 'pod') { G.C.surv[sid].where = 'dead'; G.C.surv[sid].hp = 0; G.C.stats.deaths++; }
    const d = applyResult(G.C, r, G.rng);
    G.lastResult = r;
    G.mode = 'debrief';
    G.events.push({ type: 'debrief', debrief: d, result: r });
    G.E = null;
}

// ==================================================================== save

export function serialize(G) {
    const C = JSON.parse(JSON.stringify({ ...G.C, comms: [], active: null }));
    return { v: G.v, seed: G.seed, rngState: G.rng.state(), mode: G.mode === 'expedition' ? 'ship' : G.mode, C, t: G.t };
}

export function deserialize(d) {
    if (!d || d.v !== SAVE_VERSION || !d.C) throw new Error('unknown save version');
    const G = { v: d.v, seed: d.seed, rng: makeRng(0), mode: d.mode, C: JSON.parse(JSON.stringify(d.C)), E: null, events: [], t: d.t || 0 };
    G.rng.setState(d.rngState);
    if (!['ship', 'debrief', 'end'].includes(G.mode)) G.mode = 'ship';
    return G;
}

export { aboard };
