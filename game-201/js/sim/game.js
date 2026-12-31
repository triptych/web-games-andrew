// The whole game as plain data. act() takes a command (from the screens, the bot or a test), step() runs time.
// Pure: no DOM, no renderer, no Math.random, no clock.

import { COST, DUPES, MAX_BOOTH, MAX_STAR, STAGES } from '../config.js';
import { rnd } from '../rng.js';
import { GIRLS, GIRL_IDS, BOOTHS, BOOTH_IDS, TREATS } from './data.js';
import { startBattle, stepBattle, encore, hurry } from './battle.js';
import { openCarnival, stepCarnival, takeTip } from './carnival.js';

export function newGame(seed = 1) {
    return {
        v: 1, seed, rs: (seed * 2654435761) | 0, t: 0,
        day: 1, phase: 'day', stage: 1, best: 0, gala: false,          // phase: day | battle | result | night | open
        gold: 100, tickets: 4, star: 4, cloth: 2,
        girls: { bella: { lv: 1, xp: 0, star: 1, dup: 0 }, sylvie: { lv: 1, xp: 0, star: 1, dup: 0 } },
        squad: ['bella', null, 'sylvie', null],                         // two in front, two behind
        booths: Object.fromEntries(BOOTH_IDS.map((b) => [b, 1])),
        assign: Object.fromEntries(BOOTH_IDS.map((b) => [b, null])),
        morale: {}, treats: {}, draft: null, drafts: 0, opened: false,
        battle: null, night: null, result: null,
        ults: 0, encores: 0, finales: 0, pairs: {}, auto: false, recruits: 0, wins: 0, earned: 0,
        events: [],
    };
}

export const xpFor = (lv) => 24 + 14 * lv;
export const upgradeCost = (G, b) => { const l = G.booths[b]; return l >= MAX_BOOTH ? null : { gold: Math.round(70 * Math.pow(l, 1.45) / 5) * 5, cloth: 1 + 2 * l, tickets: l >= 2 ? 4 * l : 0 }; };
export const draftCost = (G) => COST.gold * (1 + G.drafts) + 10 * (G.stage - 1);
/** Rehearsing: gold for a level. Nobody can rehearse further ahead than the road has taught her. */
export const trainCap = (G) => 4 + G.stage + Math.floor(G.day / 4);
export const trainCost = (G, g) => (G.girls[g].lv >= trainCap(G) ? null : Math.round(30 * Math.pow(1.17, G.girls[g].lv) / 5) * 5);
export const pool = (G) => GIRL_IDS.filter((g) => G.best >= (GIRLS[g].after || 0));

function say(G, type, more) { G.events.push({ type, ...more }); return true; }

function giveXp(G, id, n) {
    const o = G.girls[id];
    o.xp += n;
    while (o.xp >= xpFor(o.lv)) { o.xp -= xpFor(o.lv); o.lv++; say(G, 'level', { girl: id, lv: o.lv }); }
}

function finish(G) {
    const B = G.battle, won = B.mode === 'won', s = B.stage, first = won && s > G.best, boss = s % 5 === 0;
    const r = { won, stage: s, first, boss, gold: 0, tickets: 0, star: 0, cloth: 0, xp: 0, hurt: { ...B.hurt }, took: { ...B.took }, healed: { ...B.healed }, combo: B.best, breaks: B.breaks, up: [] };
    if (won && B.rules.includes('cart') && B.units.some((u) => u.cart && u.hp > 0)) r.cart = true;
    r.gold = Math.round(((won ? 45 + 13 * s : 14 + 4 * s) + B.gold) * (won && G.treats.ribbon ? 1.5 : 1));
    r.tickets = won ? 3 + (boss ? 5 : 0) : 1;
    r.star = won ? 3 + (first ? 1 : 0) + (boss ? 4 : 0) : 1;
    if (first && s === 1) r.star = Math.max(r.star, COST.star - G.star);                    // enough for a first draft tonight
    r.cloth = won ? 3 + Math.floor(s / 4) + (boss ? 3 : 0) : 2;
    r.xp = won ? 20 + 6 * s : 10 + 3 * s;
    const before = Object.fromEntries(Object.entries(G.girls).map(([k, o]) => [k, o.lv]));
    for (const id of Object.keys(G.girls)) giveXp(G, id, Math.round(r.xp * (G.squad.includes(id) ? 1 : .6)));
    r.up = Object.keys(G.girls).filter((k) => G.girls[k].lv > before[k]);
    if (r.cart) { r.tickets += 5; r.cloth += 3; }
    G.gold += r.gold; G.tickets += r.tickets; G.star += r.star; G.cloth += r.cloth; G.earned += r.gold;
    if (won) { G.wins++; G.best = Math.max(G.best, s); G.stage = s + 1; }
    if (first && s === STAGES) { G.gala = true; r.gala = true; }
    G.morale = {}; G.treats = {}; G.battle = null; G.result = r; G.phase = 'result';
    say(G, 'result', { won, gala: !!r.gala });
}

/** Three girls to choose from. A Starlight draft always brings someone new while there is anyone new. */
function deal(G, star) {
    const P = pool(G), news = P.filter((g) => !G.girls[g]), out = [];
    const open = P.filter((g) => !G.girls[g] || G.girls[g].star < MAX_STAR), from = open.length ? open : P;
    while (out.length < 3) {
        const sure = !out.length && news.length && star;
        let bag = (sure ? news : from).filter((g) => !out.includes(g));
        if (!bag.length) bag = P.filter((g) => !out.includes(g));
        out.push(bag[Math.floor(rnd(G) * bag.length)]);
    }
    for (let i = 2; i > 0; i--) { const j = Math.floor(rnd(G) * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    G.draft = { cards: out, star };
}

const free = (G) => G.phase === 'day' || G.phase === 'night';

/** Every decision in the game. Returns true if it happened. */
export function act(G, c) {
    switch (c.t) {
        case 'slot': {                                                  // put a girl in a squad slot (or clear it); she swaps with whoever is there
            if (!free(G) || c.slot < 0 || c.slot > 3 || (c.girl && !G.girls[c.girl])) return false;
            const from = c.girl ? G.squad.indexOf(c.girl) : -1, was = G.squad[c.slot];
            if (!c.girl && G.squad.filter(Boolean).length <= 1) return false;
            if (from >= 0) G.squad[from] = was;
            G.squad[c.slot] = c.girl || null;
            return say(G, 'squad');
        }
        case 'fight':
            if (G.phase !== 'day' || !G.squad.some(Boolean)) return false;
            startBattle(G); return true;
        case 'encore': return G.phase === 'battle' && encore(G, c.girl);
        case 'auto-encore': G.auto = !!c.on; return true;
        case 'hurry': return G.phase === 'battle' && hurry(G);
        case 'retreat':                                                 // counts as a lost battle, without the bruises
            if (G.phase !== 'battle') return false;
            G.battle.mode = 'lost'; G.battle.timer = 0; finish(G); return true;
        case 'dusk':
            if (G.phase !== 'result') return false;
            G.phase = 'night'; G.opened = false; G.night = null; return say(G, 'dusk');
        case 'assign': {
            if (G.phase !== 'night' || !BOOTHS[c.booth] || (c.girl && !G.girls[c.girl])) return false;
            for (const b of BOOTH_IDS) if (c.girl && G.assign[b] === c.girl) G.assign[b] = null;
            G.assign[c.booth] = c.girl || null;
            return say(G, 'assign', { booth: c.booth, girl: c.girl, match: c.girl === BOOTHS[c.booth].girl });
        }
        case 'auto':
            if (G.phase !== 'night') return false;
            for (const b of BOOTH_IDS) G.assign[b] = G.girls[BOOTHS[b].girl] ? BOOTHS[b].girl : null;
            return say(G, 'assign', { auto: true, match: true });
        case 'upgrade': {
            const k = G.phase === 'night' && BOOTHS[c.booth] && upgradeCost(G, c.booth);
            if (!k || G.gold < k.gold || G.cloth < k.cloth || G.tickets < k.tickets) return false;
            G.gold -= k.gold; G.cloth -= k.cloth; G.tickets -= k.tickets; G.booths[c.booth]++;
            return say(G, 'upgrade', { booth: c.booth, lv: G.booths[c.booth] });
        }
        case 'open':
            if (G.phase !== 'night' || G.opened || !BOOTH_IDS.some((b) => G.assign[b])) return false;
            openCarnival(G); return true;
        case 'tip': return takeTip(G, c.id);
        case 'draft': {
            if (G.phase !== 'night' || G.draft) return false;
            if (c.star ? G.star < COST.star : G.gold < draftCost(G)) return false;
            if (c.star) G.star -= COST.star; else { G.gold -= draftCost(G); G.drafts++; }
            deal(G, !!c.star);
            return say(G, 'draft', { cards: [...G.draft.cards] });
        }
        case 'reroll':
            if (!G.draft || G.tickets < COST.reroll) return false;
            G.tickets -= COST.reroll; deal(G, G.draft.star);
            return say(G, 'draft', { cards: [...G.draft.cards], again: true });
        case 'pick': {
            const id = G.draft?.cards[c.i];
            if (!id) return false;
            G.draft = null; G.recruits++;
            const o = G.girls[id];
            if (!o) {
                const lv = Math.max(1, Math.round(Object.values(G.girls).reduce((a, q) => a + q.lv, 0) / Object.keys(G.girls).length) - 1);
                G.girls[id] = { lv, xp: 0, star: 1, dup: 0 };
                const row = GIRLS[id].row === 'front' ? [0, 1, 2, 3] : [2, 3, 1, 0], s = row.find((i) => !G.squad[i]);
                if (s !== undefined) G.squad[s] = id;
                if (!G.assign[GIRLS[id].booth]) G.assign[GIRLS[id].booth] = id;
                return say(G, 'joined', { girl: id });
            }
            if (o.star >= MAX_STAR) { G.gold += 120; return say(G, 'keepsake', { girl: id, gold: 120 }); }
            o.dup++;
            if (o.dup >= DUPES[o.star]) { o.star++; return say(G, 'starup', { girl: id, star: o.star }); }
            return say(G, 'copy', { girl: id, dup: o.dup, need: DUPES[o.star] });
        }
        case 'train': {
            const k = free(G) && G.girls[c.girl] && trainCost(G, c.girl);
            if (!k || G.gold < k) return false;
            G.gold -= k; G.girls[c.girl].lv++; G.girls[c.girl].xp = 0;
            return say(G, 'level', { girl: c.girl, lv: G.girls[c.girl].lv, trained: true });
        }
        case 'treat':
            if (!free(G) || !TREATS[c.id] || G.treats[c.id] || G.tickets < TREATS[c.id].cost) return false;
            G.tickets -= TREATS[c.id].cost; G.treats[c.id] = true;
            return say(G, 'treat', { id: c.id });
        case 'dawn':
            if (G.phase !== 'night' || G.draft) return false;
            G.day++; G.drafts = 0; G.phase = 'day'; G.night = null; G.result = null; G.opened = false;
            return say(G, 'dawn', { day: G.day });
        default: return false;
    }
}

export function step(G, dt) {
    G.t += dt;
    if (G.phase === 'battle') { stepBattle(G, dt); if (['won', 'lost'].includes(G.battle.mode) && G.battle.timer <= 0) finish(G); }
    else if (G.phase === 'open') stepCarnival(G, dt);
}

export function serialize(G) { const { events, ...rest } = G; return JSON.parse(JSON.stringify(rest)); }
export function deserialize(d) {
    if (!d || d.v !== 1 || !d.girls || !d.booths) throw new Error('unknown save version');
    const G = { ...JSON.parse(JSON.stringify(d)), events: [] };
    G.pairs ??= {}; G.finales ??= 0; G.auto ??= false;                       // saves from before 1.3
    if (G.battle && !G.battle.list) { G.battle = null; G.phase = 'day'; }     // a battle by the old rules starts again
    return G;
}
