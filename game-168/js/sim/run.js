// Broadside Bay — the voyage: three acts of a sea chart, each step a choice of battle, elite, event, treasure or port,
// ending with a boss. Pure, like everything in js/sim.

import { RUN, PRICES, LEVEL } from '../config.js';
import { CREW, CREW_IDS, FIRST, LAST, SHIP_NAMES } from './data/crew.js';
import { TRINKETS, TRINKET_IDS } from './data/items.js';
import { EVENTS, EVENT_IDS } from './data/events.js';
import { MAPS_BY_ACT, BOSS_MAP } from './data/maps.js';
import { newBattle, addXp, rollOffer, crewById, depth } from './battle.js';

const emit = (G, e) => G.events.push(e);
const pick = (G, arr) => arr[Math.floor(G.rng() * arr.length)];

export const berths = (G) => RUN.berths + (G.trinkets.includes('bell') ? 2 : 0);
export const roomForCrew = (G) => G.roster.length < berths(G);

export function newCrew(G, type) {
    const T = CREW[type];
    let name;
    if (T.kind === 'ship') {
        const used = new Set(G.roster.map((c) => c.name));
        const free = SHIP_NAMES.filter((n) => !used.has('The ' + n));
        name = 'The ' + (free.length ? pick(G, free) : pick(G, SHIP_NAMES));
    } else name = pick(G, FIRST) + ' ' + pick(G, LAST);
    const c = { id: G.nid++, type, name, lv: 1, xp: 0, perks: {}, pend: 0, offer: null };
    G.roster.push(c);
    emit(G, { type: 'recruit', uid: c.id, crew: type, name });
    return c;
}

export function giveTrinket(G, id) {
    if (!id || G.trinkets.includes(id)) return;
    G.trinkets.push(id);
    if (id === 'chest') { G.hoardMax += 10; G.hoard += 10; }
    emit(G, { type: 'trinket', id });
}

const freeTrinkets = (G) => TRINKET_IDS.filter((t) => !G.trinkets.includes(t));

// ------------------------------------------------------------------ the chart

function mapChoices(G) {
    const pool = [];
    for (let a = 1; a <= G.act; a++) pool.push(...MAPS_BY_ACT[a]);
    return pool;
}

/** One act's chart: a list of steps, each a list of nodes to choose between. */
export function makeChart(G) {
    const maps = mapChoices(G);
    const node = (type) => {
        const n = { type };
        if (type === 'battle' || type === 'elite') n.map = pick(G, maps);
        if (type === 'event') n.ev = pick(G, EVENT_IDS);
        return n;
    };
    const steps = [];
    // 1: the voyage opens with one battle on Half Moon Beach, two lanes that the two starting sailors can cover
    // (it is where the tutorial teaches placing); later acts open with two battles on different maps
    if (G.act === 1) steps.push([{ type: 'battle', map: 'half_moon' }]);
    else {
        const a = node('battle'), b = node('battle');
        if (b.map === a.map && maps.length > 1) b.map = maps.find((m) => m !== a.map && MAPS_BY_ACT[G.act].includes(m)) || maps.find((m) => m !== a.map);
        steps.push([a, b]);
    }
    // 2-3: a mix, never two of a kind
    for (let s = 1; s <= 2; s++) {
        const kinds = ['battle', 'elite', 'event', 'treasure'];
        const n = G.rng() < 0.5 ? 2 : 3;
        const opts = [];
        while (opts.length < n) {
            const k = kinds.splice(Math.floor(G.rng() * kinds.length), 1)[0];
            opts.push(node(k));
        }
        if (!opts.some((o) => o.type === 'battle' || o.type === 'elite')) opts[0] = node('battle');
        steps.push(opts);
    }
    // 4: always a port, and something else
    steps.push([node('port'), node(pick(G, ['battle', 'event', 'elite']))]);
    // 5: the boss
    steps.push([{ type: 'boss', map: BOSS_MAP[G.act] }]);
    // events in one act never repeat
    const seen = new Set();
    for (const st of steps) for (const n of st) if (n.type === 'event') {
        while (seen.has(n.ev) && seen.size < EVENT_IDS.length) n.ev = pick(G, EVENT_IDS);
        seen.add(n.ev);
    }
    return steps;
}

export function chooseNode(G, i) {
    const opts = G.chart[G.step];
    const n = opts && opts[i];
    if (!n) return 'no such place on the chart';
    G.node = n;
    emit(G, { type: 'node', node: n.type });
    if (n.type === 'battle' || n.type === 'elite' || n.type === 'boss') {
        G.battle = newBattle(G, n);
        G.screen = 'battle';
        emit(G, { type: 'battleStart', kind: n.type, map: n.map });
    } else if (n.type === 'event') {
        G.ev = { id: n.ev, done: null };
        G.screen = 'event';
    } else if (n.type === 'treasure') {
        const gold = 50 + 8 * depth(G);
        G.gold += gold;
        const t = G.rng() < 0.5 ? pick(G, freeTrinkets(G)) : null;
        if (t) giveTrinket(G, t);
        G.treasure = { gold, trinket: t };
        G.screen = 'treasure';
        emit(G, { type: 'gold', n: gold });
    } else if (n.type === 'port') {
        const recruits = [];
        for (let k = 0; k < 3; k++) recruits.push(pick(G, CREW_IDS));
        const tr = freeTrinkets(G).slice();
        const trinkets = [];
        for (let k = 0; k < 2 && tr.length; k++) trinkets.push(tr.splice(Math.floor(G.rng() * tr.length), 1)[0]);
        G.port = { recruits, trinkets, sold: [] };
        G.screen = 'port';
    }
    return null;
}

/** Back to the chart, one step on. After the boss: the next act, or the end of the voyage. */
export function advance(G) {
    G.battle = null; G.offer = null; G.ev = null; G.port = null; G.treasure = null; G.node = null;
    G.step++;
    if (G.step >= G.chart.length) {
        if (G.act >= RUN.acts) {
            G.screen = 'won'; G.over = true; G.won = true;
            emit(G, { type: 'won' });
            return;
        }
        G.act++;
        G.step = 0;
        G.chart = makeChart(G);
        emit(G, { type: 'act', act: G.act });
    }
    G.screen = 'chart';
}

// ------------------------------------------------------------------ after a battle

export function battleOver(G) {
    const B = G.battle;
    if (!B.won) {
        G.screen = 'over'; G.over = true;
        emit(G, { type: 'over' });
        return;
    }
    G.stats.battles++;
    if (G.trinkets.includes('map')) { G.gold += 40; emit(G, { type: 'gold', n: 40 }); }
    const d = depth(G);
    const got = { trinket: null, gold: 0, hoard: 0 };
    if (B.kind === 'elite' || B.kind === 'boss') got.trinket = pick(G, freeTrinkets(G)) || null;
    if (got.trinket) giveTrinket(G, got.trinket);
    if (B.kind === 'boss') {
        got.gold = 100 + 40 * G.act;
        got.hoard = Math.min(10, G.hoardMax - G.hoard);
        G.gold += got.gold; G.hoard += got.hoard;
        G.stats.bosses++;
    }
    // pick one of three
    const offer = [];
    const t = freeTrinkets(G);
    if (t.length) offer.push({ kind: 'trinket', id: pick(G, t) });
    if (roomForCrew(G)) offer.push({ kind: 'recruit', id: pick(G, CREW_IDS) });
    else offer.push({ kind: 'xp', n: 60 + 10 * d });
    offer.push({ kind: 'gold', n: 40 + 10 * d });
    G.offer = { got, list: offer };
    G.screen = 'reward';
}

export function takeReward(G, i) {
    const o = G.offer && G.offer.list[i];
    if (!o) return 'no such reward';
    if (o.kind === 'trinket') giveTrinket(G, o.id);
    else if (o.kind === 'recruit') { if (!roomForCrew(G)) return 'no berth free'; newCrew(G, o.id); }
    else if (o.kind === 'gold') { G.gold += o.n; emit(G, { type: 'gold', n: o.n }); }
    else if (o.kind === 'xp') for (const c of G.roster) addXp(G, c, o.n);
    advance(G);
    return null;
}

// ------------------------------------------------------------------ port

export const trainPrice = (c) => PRICES.train * c.lv;

export function portBuy(G, what, i) {
    const P = G.port;
    if (!P) return 'not in port';
    const k = what + i;
    if (P.sold.includes(k)) return 'sold out';
    if (what === 'r') {
        const id = P.recruits[i];
        if (!id) return 'no such sailor';
        if (!roomForCrew(G)) return 'no berth free';
        if (G.gold < CREW[id].cost) return 'not enough doubloons';
        G.gold -= CREW[id].cost;
        newCrew(G, id);
    } else if (what === 't') {
        const id = P.trinkets[i];
        if (!id) return 'no such trinket';
        if (G.gold < TRINKETS[id].cost) return 'not enough doubloons';
        G.gold -= TRINKETS[id].cost;
        giveTrinket(G, id);
    } else return 'unknown item';
    P.sold.push(k);
    emit(G, { type: 'buy' });
    return null;
}

export function repair(G) {
    if (G.gold < PRICES.repair) return 'not enough doubloons';
    if (G.hoard >= G.hoardMax) return 'the hoard is already full';
    G.gold -= PRICES.repair;
    G.hoard = Math.min(G.hoardMax, G.hoard + PRICES.repairHp);
    emit(G, { type: 'repair', hoard: G.hoard });
    return null;
}

export function train(G, uid) {
    const c = crewById(G, uid);
    if (!c) return 'no such crew';
    if (c.lv >= LEVEL.max) return 'already a legend';
    const price = trainPrice(c);
    if (G.gold < price) return 'not enough doubloons';
    G.gold -= price;
    c.xp = 0;
    addXp(G, c, LEVEL.need(c.lv) / (G.trinkets.includes('cutlass') ? 1.4 : 1) + 0.001);
    return null;
}

// ------------------------------------------------------------------ events

export function canChoose(G, ch) {
    for (const [k, n] of ch.fx) {
        if (k === 'gold' && n < 0 && G.gold < -n) return false;
        if (k === 'recruit' && !roomForCrew(G)) return false;
    }
    return true;
}

export function chooseEvent(G, i) {
    const E = EVENTS[G.ev.id];
    const ch = E.choices[i];
    if (!ch || G.ev.done) return 'no such choice';
    if (!canChoose(G, ch)) return ch.fx.some(([k]) => k === 'recruit') && !roomForCrew(G) ? 'no berth free' : 'not enough doubloons';
    let text = ch.result;
    for (const fx of ch.fx) {
        const [k, a, b, c, h] = fx;
        if (k === 'gold') G.gold += a;
        else if (k === 'hoard') G.hoard = Math.max(1, Math.min(G.hoardMax, G.hoard + a));
        else if (k === 'trinket') { const t = pick(G, freeTrinkets(G)); if (t) giveTrinket(G, t); }
        else if (k === 'recruit') newCrew(G, a || pick(G, CREW_IDS));
        else if (k === 'xp') for (const m of G.roster) addXp(G, m, a);
        else if (k === 'level') {
            const m = G.roster.filter((x) => x.lv < LEVEL.max).sort((x, y) => y.lv - x.lv)[0];
            if (m) { m.xp = 0; addXp(G, m, LEVEL.need(m.lv) / (G.trinkets.includes('cutlass') ? 1.4 : 1) + 0.001); text = `${m.name} comes out with a black eye and a lot more confidence (level ${m.lv}).`; }
        } else if (k === 'gamble') {
            if (G.rng() < a) { G.gold += b; text = `Fortune smiles! You win ${b} doubloons.`; }
            else {
                G.gold = Math.max(0, G.gold + c);
                if (h) G.hoard = Math.max(1, G.hoard + h);
                text = c < 0 ? `Snake eyes. You lose ${-c} doubloons.` : `Something huge grabs at you from the dark. You flee empty-handed${h ? ` and the hoard takes a knock (${h})` : ''}.`;
            }
        }
    }
    G.ev.done = { i, text };
    emit(G, { type: 'eventDone', id: G.ev.id, i });
    return null;
}

// ------------------------------------------------------------------ perks and crew

export function choosePerk(G, uid, perk) {
    const c = crewById(G, uid);
    if (!c || !c.offer || !c.offer.includes(perk)) return 'no such perk on offer';
    c.perks[perk] = (c.perks[perk] || 0) + 1;
    c.pend = Math.max(0, c.pend - 1);
    // a sturdier crew member is healed up to the new maximum share
    c.offer = c.pend > 0 ? rollOffer(G, c) : null;
    if (!c.offer) c.pend = 0;
    emit(G, { type: 'perk', uid, perk });
    return null;
}

export function dismiss(G, uid) {
    if (G.screen === 'battle') return 'not during a battle';
    if (G.roster.length <= 1) return 'you need at least one sailor';
    const i = G.roster.findIndex((c) => c.id === uid);
    if (i < 0) return 'no such crew';
    G.roster.splice(i, 1);
    emit(G, { type: 'dismiss', uid });
    return null;
}

export function score(G) {
    return G.stats.kills * 2 + G.stats.battles * 25 + G.stats.bosses * 150 + ((G.act - 1) * RUN.steps + G.step) * 10 + (G.won ? 500 + G.hoard * 10 : 0);
}
