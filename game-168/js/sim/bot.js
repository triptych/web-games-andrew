// Broadside Bay — an auto-captain. It plays through act(), the same commands the player sends, so the tests, the
// balance table and the title screen's attract mode all exercise the real rules. Pure, like the rest of js/sim.
//
// skill 1: places crew where they cover the most lane, hires with spare gold, buys at ports.
// skill 0: places crew on random legal tiles and never hires (a careless captain, for the balance spread).

import { COLS, ROWS, PRICES } from '../config.js';
import { CREW } from './data/crew.js';
import { TRINKETS } from './data/items.js';
import { EVENTS } from './data/events.js';
import { gridFor, placeable } from './grid.js';
import { occupied } from './battle.js';
import { crewStats } from './stats.js';
import { roomForCrew, canChoose, trainPrice } from './run.js';

const PERK_PREF = ['double', 'heavy', 'quick', 'deadeye', 'lucky', 'glass', 'grape', 'redhot', 'tough', 'chain', 'plunder'];
const TRINKET_PREF = ['grog', 'parrot', 'compass', 'map', 'bell', 'powder', 'earplugs', 'flag', 'cutlass', 'figurehead', 'chest', 'boots'];

export function makeBot({ skill = 1, seed = 7 } = {}) {
    return { skill, s: seed >>> 0, think: 0 };
}

// the bot's own dice, so a careless captain doesn't shift the voyage's seed
function roll(bot) {
    bot.s = (Math.imul(bot.s ^ (bot.s >>> 15), 2246822519) + 0x9E3779B9) >>> 0;
    return bot.s / 4294967296;
}

/** How much lane a crew member standing on (x, y) can shoot at. */
export function tileScore(grid, st, x, y) {
    let s = 0;
    const cx = x + 0.5, cy = y + 0.5;
    for (const lane of grid.lanes) {
        lane.path.forEach(([lx, ly], i) => {
            const d = Math.hypot(lx + 0.5 - cx, ly + 0.5 - cy);
            if (d <= st.range && d >= st.minRange) s += 1 + (0.6 * i) / lane.len;
        });
    }
    return s;
}

function bestTile(G, st, bot) {
    const B = G.battle;
    const grid = gridFor(B.map);
    let best = null, bs = -1;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        if (!placeable(grid, st.kind, x, y) || occupied(B, x, y)) continue;
        const s = bot.skill > 0 ? tileScore(grid, st, x, y) : roll(bot);
        if (s > bs) { bs = s; best = [x, y]; }
    }
    return best;
}

function pickHire(G, bot) {
    const B = G.battle;
    const grid = gridFor(B.map);
    const kinds = new Set(grid.lanes.map((l) => l.kind));
    const onField = (k) => B.units.filter((u) => crewStats(G, G.roster.find((c) => c.id === u.uid)).kind === k).length;
    // the side with fewer guns per lane gets the next hire
    const seaLanes = grid.lanes.filter((l) => l.kind === 'sea').length, landLanes = grid.lanes.length - seaLanes;
    const want = !kinds.has('land') ? 'ship' : !kinds.has('sea') ? 'land'
        : onField('ship') / Math.max(1, seaLanes) <= onField('land') / Math.max(1, landLanes) ? 'ship' : 'land';
    const opts = Object.keys(CREW).filter((id) => CREW[id].kind === want && CREW[id].cost <= G.gold);
    if (!opts.length) return null;
    // the dearest affordable, but a second bard is never worth it
    const bards = G.roster.filter((c) => c.type === 'bard').length;
    const ok = opts.filter((id) => !(id === 'bard' && bards >= 1));
    if (!ok.length) return null;
    ok.sort((a, b) => CREW[b].cost - CREW[a].cost);
    return ok[0];
}

/** The next command, or null to let time pass. Call it every so often during a battle, and in a loop elsewhere. */
export function botAct(G, bot) {
    // perks first, wherever we are
    for (const c of G.roster) {
        if (c.offer) {
            const p = bot.skill > 0 ? PERK_PREF.find((x) => c.offer.includes(x)) || c.offer[0] : c.offer[Math.floor(roll(bot) * c.offer.length)];
            return { type: 'perk', uid: c.id, perk: p };
        }
    }
    switch (G.screen) {
        case 'chart': {
            const opts = G.chart[G.step];
            const crewPower = G.roster.reduce((s, c) => s + c.lv, 0);
            let bi = 0, bs = -Infinity;
            opts.forEach((n, i) => {
                let s = { battle: 3, elite: crewPower >= 10 + 4 * (G.act - 1) ? 3.5 : 1, treasure: 3.2, event: 2.4, port: 1 + G.gold / 120, boss: 9 }[n.type];
                if (n.type === 'port' && G.hoard < G.hoardMax * 0.6) s += 2;
                if (bot.skill <= 0) s = roll(bot);
                if (s > bs) { bs = s; bi = i; }
            });
            return { type: 'go', i: bi };
        }
        case 'battle': {
            const B = G.battle;
            const bench = G.roster.filter((c) => !B.units.some((u) => u.uid === c.id));
            for (const c of bench) {
                const t = bestTile(G, crewStats(G, c), bot);
                if (t) return { type: 'place', uid: c.id, x: t[0], y: t[1] };
            }
            if (bot.skill > 0 && roomForCrew(G)) {
                const h = pickHire(G, bot);
                if (h) {
                    const t = bestTile(G, crewStats(G, { type: h, lv: 1, perks: {} }), bot);
                    if (t) return { type: 'hire', crew: h, x: t[0], y: t[1] };
                }
            }
            if (B.wave === 0 || (B.timer !== null && B.timer < (bot.skill > 0 ? 10 : 0.5))) return { type: 'wave' };
            return null;
        }
        case 'reward': {
            const L = G.offer.list;
            let i = L.findIndex((o) => o.kind === 'recruit' && G.roster.length < 5);
            if (i < 0) i = L.findIndex((o) => o.kind === 'trinket');
            if (i < 0) i = 0;
            if (bot.skill <= 0) i = Math.floor(roll(bot) * L.length);
            return { type: 'take', i };
        }
        case 'port': {
            const P = G.port;
            if (bot.skill > 0) {
                if (G.hoard <= G.hoardMax - PRICES.repairHp && G.gold >= PRICES.repair) return { type: 'repair' };
                const r = P.recruits.map((id, i) => ({ id, i })).filter(({ id, i }) => !P.sold.includes('r' + i) && CREW[id].cost <= G.gold && CREW[id].cost >= 80)
                    .sort((a, b) => CREW[b.id].cost - CREW[a.id].cost)[0];
                if (r && roomForCrew(G)) return { type: 'buy', what: 'r', i: r.i };
                const t = P.trinkets.map((id, i) => ({ id, i })).filter(({ id, i }) => !P.sold.includes('t' + i) && TRINKETS[id].cost <= G.gold)
                    .sort((a, b) => TRINKET_PREF.indexOf(a.id) - TRINKET_PREF.indexOf(b.id))[0];
                if (t) return { type: 'buy', what: 't', i: t.i };
                const c = G.roster.filter((m) => m.lv < 10 && trainPrice(m) <= G.gold - 40).sort((a, b) => b.lv - a.lv)[0];
                if (c) return { type: 'train', uid: c.id };
            }
            return { type: 'leave' };
        }
        case 'event': {
            if (G.ev.done) return { type: 'ok' };
            const E = EVENTS[G.ev.id];
            let i = E.choices.findIndex((ch) => canChoose(G, ch) && !ch.fx.some(([k, n]) => k === 'hoard' && n < 0 && G.hoard <= 12));
            if (i < 0) i = E.choices.length - 1;
            return { type: 'choose', i };
        }
        case 'treasure': return { type: 'ok' };
        default: return null;
    }
}

/**
 * Play a whole voyage headlessly: returns the final G. `dt` is the sim step; the bot thinks every half second of
 * battle time. Used by dev/simtest.mjs and the balance table.
 */
export function playVoyage({ newGame, act, step }, seed, opts = {}) {
    const G = newGame(seed);
    const bot = makeBot({ skill: opts.skill ?? 1, seed: seed * 31 + 7 });
    const dt = opts.dt || 1 / 30;
    let guard = 0;
    const limit = opts.limit || 400000;
    while (!G.over && guard++ < limit) {
        if (G.screen === 'battle') {
            bot.think -= dt;
            if (bot.think <= 0) {
                let cmd, n = 0;
                while ((cmd = botAct(G, bot)) && n++ < 12) { if (act(G, cmd)) break; }
                bot.think = 0.5;
            }
            step(G, dt);
        } else {
            const cmd = botAct(G, bot);
            const err = cmd ? act(G, cmd) : 'no move';
            if (err) {
                // never get stuck on a screen: leave or take the first thing
                const fall = { port: { type: 'leave' }, reward: { type: 'take', i: 0 }, event: G.ev && G.ev.done ? { type: 'ok' } : { type: 'choose', i: 1 }, treasure: { type: 'ok' } }[G.screen];
                if (!fall || act(G, fall)) break;
            }
        }
        G.events.length = 0;
    }
    return G;
}
