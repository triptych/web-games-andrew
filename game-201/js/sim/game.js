// The whole game as plain data. act() takes a command (from the screens, the bot or a test), step() runs time.
// Pure: no DOM, no renderer, no Math.random, no clock.

import { tiredFoes, HAGGLE, COST, DUPES, MAX_BOOTH, MAX_STAR, STAGES } from '../config.js';
import { rnd } from '../rng.js';
import { garland, GIRLS, GIRL_IDS, BOOTHS, BOOTH_IDS, TREATS, treatCost, eventFor, EVENTS, MASTERY, MASTER_COST, SECOND, GUEST_JOBS, guestFor, plots } from './data.js';
import { TALENTS, PROPS, RELICS, TASKS, onSale, tasksFor, bondRank, gownCost, willTire } from './troupe.js';
import { startBattle, stepBattle, encore, hurry } from './battle.js';
import { openCarnival, stepCarnival, takeTip, touchAct, grant, rate, takings, shut, tonight } from './carnival.js';

export function newGame(seed = 1) {
    return {
        v: 1, seed, rs: (seed * 2654435761) | 0, t: 0,
        day: 1, phase: 'day', stage: 1, best: 0, gala: false,          // phase: day | battle | result | night | open
        gold: 100, tickets: 4, star: 4, cloth: 2,
        girls: { bella: { lv: 1, xp: 0, star: 1, dup: 0 }, sylvie: { lv: 1, xp: 0, star: 1, dup: 0 } },
        squad: ['bella', null, 'sylvie', null],                         // two in front, two behind
        booths: Object.fromEntries(BOOTH_IDS.map((b) => [b, 1])),
        assign: Object.fromEntries(BOOTH_IDS.map((b) => [b, null])),
        morale: {}, treats: {}, props: {}, relics: [], offer: null, show: null, lastShow: null, bought: false, rested: [], tasks: tasksFor(1).map((id) => ({ id, n: 0 })), tally: {}, seen: [],  master: {}, who: null, guest: null, job: null, haggled: 0, lights: 0, draft: null, drafts: 0, opened: false,
        battle: null, night: null, result: null,
        story: false, ults: 0, encores: 0, finales: 0, pairs: {}, auto: false, recruits: 0, wins: 0, earned: 0,
        events: [],
    };
}

export const xpFor = (lv) => 24 + 14 * lv;
export const upgradeCost = (G, b) => { const l = G.booths[b]; return l >= MAX_BOOTH ? null : { gold: Math.round(70 * Math.pow(l, 1.45) / 5) * 5, cloth: 1 + 2 * l, tickets: l >= 2 ? 4 * l : 0 }; };
export const draftCost = (G) => COST.gold * (1 + G.drafts) + 10 * (G.stage - 1);
/** Rehearsing: gold for a level. Nobody can rehearse further ahead than the road has taught her. */
export const trainCap = (G) => 4 + G.stage + Math.floor(G.day / 4);
export const trainCost = (G, g) => (G.girls[g].lv >= trainCap(G) ? null : Math.round(30 * Math.pow(1.17, G.girls[g].lv) / 5) * 5);
export const haggleCost = (G) => (G.haggled < HAGGLE.times ? HAGGLE.cost + HAGGLE.step * G.haggled : null);
/** What one of the two golden buttons would do tonight: the gold it should bring, and how many it would tire. */
export function preview(G, rest) { const H = { ...G, assign: { ...G.assign }, events: [] }; act(H, { t: 'auto', rest }); return { gold: takings(H), tired: BOOTH_IDS.filter((b) => H.assign[b] && willTire(G, H.assign[b])).length }; }
export const pool = (G) => GIRL_IDS.filter((g) => G.best >= (GIRLS[g].after || 0));

function say(G, type, more) { G.events.push({ type, ...more }); return true; }

function giveXp(G, id, n) {
    const o = G.girls[id];
    o.xp += n;
    while (o.xp >= xpFor(o.lv)) { o.xp -= xpFor(o.lv); o.lv++; say(G, 'level', { girl: id, lv: o.lv }); }
}

function finish(G) {
    const B = G.battle, won = B.mode === 'won', s = B.stage, first = won && s > G.best, boss = s % 5 === 0;
    if (B.pops) note(G, 'pop', B.pops); if (B.perfect) note(G, 'floor', B.perfect);
    G.lost = won ? 0 : (G.lost || 0) + 1;
    const r = { won, stage: s, tired: tiredFoes(G.lost) < 1, first, boss, gold: 0, tickets: 0, star: 0, cloth: 0, xp: 0, hurt: { ...B.hurt }, took: { ...B.took }, healed: { ...B.healed }, combo: B.best, breaks: B.breaks, fool: { ...B.fool }, foe: B.units.find((u) => u.boss)?.kind || null, up: [] };
    if (won && B.rules.includes('cart') && B.units.some((u) => u.cart && u.hp > 0)) r.cart = true;
    r.gold = Math.round(((won ? 45 + 13 * s : 14 + 4 * s) + B.gold) * (won && G.treats.ribbon ? 1.5 : 1));
    r.tickets = won ? 3 + (boss ? 5 : 0) : 1;
    r.star = won ? 3 + (first ? 1 : 0) + (boss ? 4 : 0) : 1;
    if (first && s === 1) r.star = Math.max(r.star, COST.star - G.star);                    // enough for a first draft tonight
    r.cloth = won ? 3 + Math.floor(s / 4) + 1 + (boss ? 3 : 0) : 2;
    r.xp = won ? 20 + 6 * s : 10 + 3 * s;
    G.rested = Object.keys(G.girls).filter((g) => !G.squad.includes(g));
    const before = Object.fromEntries(Object.entries(G.girls).map(([k, o]) => [k, o.lv]));
    for (const id of Object.keys(G.girls)) giveXp(G, id, Math.round(r.xp * 1));
    catchUp(G);
    for (const g of G.squad) if (g) { befriend(G, g); const o = G.girls[g]; o.fought = (o.fought || 0) + 1; o.dealt = (o.dealt || 0) + (B.hurt[g] || 0); }
    r.up = Object.keys(G.girls).filter((k) => G.girls[k].lv > before[k]);
    if (r.cart) { r.tickets += 5; r.cloth += 3; }
    G.gold += r.gold; G.tickets += r.tickets; G.star += r.star; G.cloth += r.cloth; G.earned += r.gold;
    if (won) { G.wins++; G.best = Math.max(G.best, s); G.stage = s + 1; }
    if (first && s === STAGES) { G.gala = true; G.galaDay = G.day; r.gala = true; }
    if (won) { note(G, 'win'); if (B.units.filter((u) => u.slot >= 0).every((u) => u.hp > 0)) note(G, 'unhurt'); if (G.fresh?.some((g) => G.squad.includes(g))) note(G, 'fresh'); }
    if (won && boss) { const left = Object.keys(PROPS).filter((p) => !(p in G.props)); if (first && left.length) { r.prop = left[Math.floor(rnd(G) * left.length)]; G.props[r.prop] = null; } }
    if (won && s >= STAGES && boss) { const K = Object.keys(RELICS), i = Math.floor(rnd(G) * K.length); G.offer = [0, 1, 2].map((k) => K[(i + k * (1 + s / 5 % 2)) % K.length]); }
    G.fresh = G.rested; G.morale = {}; G.treats = {}; G.battle = null; G.result = r; G.phase = 'result';
    say(G, 'result', { won, gala: !!r.gala });
}

/** Nobody is left behind: a girl who sits out is never more than two levels below the squad. */
function catchUp(G) {
    const S = G.squad.filter(Boolean), avg = Math.floor(S.reduce((a, g) => a + G.girls[g].lv, 0) / S.length) - 2;
    for (const g in G.girls) if (G.girls[g].lv < avg) { G.girls[g].lv = avg; G.girls[g].xp = 0; }
}
export function befriend(G, g) { const o = G.girls[g], r = bondRank(o); o.bond = (o.bond || 0) + 1; if (bondRank(o) > r) say(G, 'bond', { girl: g, rank: bondRank(o) }); }
/** Count towards today's tasks and the totals for the Gala. */
export function note(G, what, n = 1) {
    G.tally[what] = (G.tally[what] || 0) + n;
    for (const q of G.tasks) { const T = TASKS[q.id]; if (T.on !== what || q.n >= T.need) continue; q.n = Math.min(T.need, q.n + n); if (q.n >= T.need) { for (const k in T.pay) G[k] += T.pay[k]; say(G, 'task', { id: q.id }); } }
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
        case 'encore': { const from = G.events.length, ok = G.phase === 'battle' && encore(G, c.girl); count(G, from); return ok; }
        case 'seen': if (G.seen.includes(c.id)) return false; G.seen.push(c.id); return true;
        case 'story': G.story = !!c.on; return say(G, 'story', { on: G.story });                 // gentler foes from the next battle on; who plays is up to the page
        case 'auto-encore': G.auto = !!c.on; return true;
        case 'hurry': return G.phase === 'battle' && hurry(G);
        case 'retreat':                                                 // counts as a lost battle, without the bruises
            if (G.phase !== 'battle') return false;
            G.battle.mode = 'lost'; G.battle.timer = 0; finish(G); return true;
        case 'dusk':
            if (G.phase !== 'result' || G.offer) return false;
            G.phase = 'night'; G.show = eventFor(G.day, G.lastShow); G.lastShow = G.show;
            { const K = Object.keys(G.girls); G.who = EVENTS[G.show]?.who !== undefined ? K[(G.day * 3 + 1) % K.length] : null; } G.opened = false; G.night = null; G.guest = guestFor(G.day, G.best); G.job = null; return say(G, 'dusk', { guest: G.guest });
        case 'assign': {
            if (G.phase !== 'night' || !plots(G).includes(c.booth) || (c.girl && (!G.girls[c.girl] || shut(G, c.booth)))) return false;
            const cap = tonight(G).limit; if (cap && c.girl && !G.assign[c.booth] && BOOTH_IDS.filter((b) => G.assign[b] && G.assign[b] !== c.girl).length >= cap) return false;
            for (const b of BOOTH_IDS) if (c.girl && G.assign[b] === c.girl) G.assign[b] = null;
            G.assign[c.booth] = c.girl || null;
            return say(G, 'assign', { booth: c.booth, girl: c.girl, match: c.girl === BOOTHS[c.booth].girl });
        }
        case 'auto': {
            if (G.phase !== 'night') return false;
            const E = tonight(G);
            if (E.swap) {                                                 // everyone somewhere new: each girl goes to the next one's booth
                const g = GIRL_IDS.filter((q) => G.girls[q] && plots(G).includes(GIRLS[q].booth)), at = (q) => BOOTHS[GIRLS[q].booth] && GIRLS[q].booth;
                for (const b of BOOTH_IDS) G.assign[b] = null;
                g.forEach((q, i) => { G.assign[at(g[(i + 1) % g.length])] = q; });
                return say(G, 'assign', { auto: true, match: false });
            }
            // at most two of the weariest rest: an empty street helps nobody
            const off = c.rest ? G.squad.filter((g) => g && willTire(G, g)).sort((a, b) => (G.girls[b].run || 0) - (G.girls[a].run || 0) || BOOTHS[GIRLS[a].booth].gold - BOOTHS[GIRLS[b].booth].gold).slice(0, Math.min(2, Object.keys(G.girls).length - 3)) : [];
            const order = E.limit ? ['stage', 'wheel', 'dart', 'candy', 'lantern', 'puppet', 'tarot', 'acro', 'ring'].filter((b) => plots(G).includes(b)) : plots(G); let n = 0;
            for (const b of order) G.assign[b] = G.girls[BOOTHS[b].girl] && !shut(G, b) && n < (E.limit || 9) && !off.includes(BOOTHS[b].girl) && !(E.who === 0 && G.who === BOOTHS[b].girl) ? (n++, BOOTHS[b].girl) : null;
            // an empty booth is worth a fresh understudy, if it pays better than where she is
            for (const b of plots(G)) { const q = SECOND[b]; if (G.assign[b] || shut(G, b) || !G.girls[q] || (E.who === 0 && G.who === q) || off.includes(q)) continue; const at = BOOTH_IDS.find((k) => G.assign[k] === q); if (at && (!c.rest || BOOTHS[at].girl !== q)) continue; if (!at && n >= (E.limit || 9)) continue; const was = at ? rate(G, at).gold : 0; if (at) G.assign[at] = null; G.assign[b] = q; if (rate(G, b).gold <= was) { G.assign[b] = null; G.assign[at] = q; } else if (!at) n++; }
            return say(G, 'assign', { auto: true, match: true }); }
        case 'job':                                                     // what tonight's guest star is asked to do
            if (G.phase !== 'night' || G.opened || !G.guest || !GUEST_JOBS[c.id]) return false;
            G.job = c.id; return say(G, 'job', { id: c.id });
        case 'haggle': {
            const k = haggleCost(G); if (!free(G) || !k || G.gold < k) return false;
            G.gold -= k; G.cloth += HAGGLE.cloth; G.haggled++; return say(G, 'trade');
        }
        case 'garland': {
            const k = garland(G); if (G.phase !== 'night' || !k || G.cloth < k.cloth || G.tickets < k.tickets) return false;
            G.cloth -= k.cloth; G.tickets -= k.tickets; G.lights = (G.lights || 0) + 1; return say(G, 'garland', { n: G.lights });
        }
        case 'upgrade': {
            const k = G.phase === 'night' && BOOTHS[c.booth] && upgradeCost(G, c.booth);
            if (!k || !plots(G).includes(c.booth) || G.gold < k.gold || G.cloth < k.cloth || G.tickets < k.tickets) return false;
            G.gold -= k.gold; G.cloth -= k.cloth; G.tickets -= k.tickets; G.booths[c.booth]++; note(G, 'upgrade');
            return say(G, 'upgrade', { booth: c.booth, lv: G.booths[c.booth] });
        }
        case 'open':
            if (G.phase !== 'night' || G.opened || !BOOTH_IDS.some((b) => G.assign[b] && !shut(G, b))) return false;
            if (tonight(G).limit && BOOTH_IDS.filter((b) => G.assign[b]).length > tonight(G).limit) return false;
            openCarnival(G); return true;
        case 'act': { const q = touchAct(G, !!c.up, c.i); if (q >= 3) note(G, 'great'); if (q === 4) note(G, 'perfect'); return !!q; }
        case 'master': {                                                // a booth at its top level learns one last trick
            const k = MASTER_COST;
            if (G.phase !== 'night' || !MASTERY[c.booth] || G.booths[c.booth] < MAX_BOOTH || G.master[c.booth] || G.gold < k.gold || G.cloth < k.cloth || G.tickets < k.tickets) return false;
            G.gold -= k.gold; G.cloth -= k.cloth; G.tickets -= k.tickets; G.master[c.booth] = true;
            return say(G, 'mastered', { booth: c.booth });
        }
        case 'gown': {                                                  // buy her Gala costume, or change in and out of it
            const o = G.girls[c.girl]; if (!free(G) || !o || o.star < MAX_STAR) return false;
            if (o.gown) { o.gown = o.gown === 1 ? 2 : 1; return say(G, 'dressed', { girl: c.girl }); }
            const k = gownCost(G); if (G.gold < k) return false;
            G.gold -= k; o.gown = 1; return say(G, 'gown', { girl: c.girl });
        }
        case 'wish': { const ok = grant(G, c.id); if (ok) note(G, 'wish'); return ok; }
        case 'tip': { const ok = takeTip(G, c.id); if (ok) note(G, 'tip'); return ok; }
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
                if (!G.assign[GIRLS[id].booth] && plots(G).includes(GIRLS[id].booth)) G.assign[GIRLS[id].booth] = id;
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
            if (!free(G) || !TREATS[c.id] || G.treats[c.id] || G.tickets < treatCost(G)) return false;
            G.tickets -= treatCost(G); G.treats[c.id] = true;
            return say(G, 'treat', { id: c.id });
        case 'talent': {                                                // the first choice is free, a change of mind costs tickets
            const o = G.girls[c.girl], T = o && TALENTS[c.girl][c.tier]?.find((q) => q[0] === c.id);
            if (!free(G) || !T || o.star < c.tier || o.tal?.[c.tier] === c.id) return false;
            if (o.tal?.[c.tier]) { if (G.tickets < 10) return false; G.tickets -= 10; }
            o.tal = { ...o.tal, [c.tier]: c.id };
            return say(G, 'talent', { girl: c.girl, id: c.id });
        }
        case 'equip': {
            if (!free(G) || !(c.prop in G.props) || (c.girl && !G.girls[c.girl])) return false;
            if (c.girl) for (const p in G.props) if (G.props[p] === c.girl && PROPS[p].slot === PROPS[c.prop].slot) G.props[p] = null;
            G.props[c.prop] = c.girl || null;
            return say(G, 'equip', { prop: c.prop, girl: c.girl });
        }
        case 'buy':
            if (!free(G) || G.bought || !onSale(G).includes(c.prop) || G.tickets < PROPS[c.prop].cost) return false;
            G.tickets -= PROPS[c.prop].cost; G.props[c.prop] = null; G.bought = true;
            return say(G, 'bought', { prop: c.prop });
        case 'trade':                                                   // tickets for materials, when the booths are hungry
            if (!free(G) || G.tickets < 6) return false;
            G.tickets -= 6; G.cloth += 5; return say(G, 'trade');
        case 'relic':
            if (!G.offer?.includes(c.id)) return false;
            G.relics.push(c.id); G.offer = null; return say(G, 'relic', { id: c.id });
        case 'dawn':
            if (G.phase !== 'night' || G.draft) return false;
            G.day++; G.drafts = Math.floor(G.drafts / 2);                    // last night's price has only half forgotten itself
            G.phase = 'day'; G.night = null; G.result = null; G.opened = false; G.bought = false; G.haggled = 0; G.show = null; G.tasks = tasksFor(G.day, G).map((id) => ({ id, n: 0 }));
            return say(G, 'dawn', { day: G.day });
        default: return false;
    }
}

export function step(G, dt) {
    G.t += dt;
    const from = G.events.length;
    if (G.phase === 'battle') { stepBattle(G, dt); if (['won', 'lost'].includes(G.battle.mode) && G.battle.timer <= 0) finish(G); }
    else if (G.phase === 'open') stepCarnival(G, dt);
    count(G, from);
}
function count(G, from) {
    for (let i = from, n = G.events.length; i < n; i++) { const e = G.events[i]; if (e.type === 'ult' && e.encore) { note(G, 'encore'); if (e.dbl) note(G, 'double'); if (e.n === 3) note(G, 'chain3'); if (e.pair) note(G, 'pair'); const o = G.girls[e.kind]; if (o) o.encores = (o.encores || 0) + 1; } else if (e.type === 'pay') note(G, 'pay'); else if (e.type === 'jackpot') note(G, 'jackpot'); else if (e.type === 'own-booth') befriend(G, e.girl); }
}

export function serialize(G) { const { events, ...rest } = G; return JSON.parse(JSON.stringify(rest)); }
export function deserialize(d) {
    if (!d || d.v !== 1 || !d.girls || !d.booths) throw new Error('unknown save version');
    const G = { ...JSON.parse(JSON.stringify(d)), events: [] };
    for (const b of BOOTH_IDS) { G.booths[b] ??= 1; G.assign[b] ??= null; }                 // booths that came with later versions
    if (G.battle) G.battle.fool ??= { laughed: 0, clang: 0, swat: 0, emptied: 0, slam: 0 };
    if (G.battle) G.battle.weary ??= 1;
    G.lights ??= 0; G.haggled ??= 0; G.guest ??= null; G.job ??= null; G.story ??= false; G.master ??= {}; G.who ??= null; if (G.night?.act && !G.night.act.kind) G.night.act = null; if (G.night) G.night.left ??= 0;
    if (G.show && EVENTS[G.show]?.who !== undefined) G.who ??= Object.keys(G.girls)[0];
    G.pairs ??= {}; G.finales ??= 0; G.auto ??= false;                       // saves from before 1.3
    G.props ??= {}; G.relics ??= []; G.offer ??= null; G.show ??= null; if (G.night && !G.night.acts) { G.night = null; if (G.phase === 'open') { G.phase = 'night'; G.opened = true; } } G.rested ??= []; G.tally ??= {}; G.seen ??= G.day > 1 ? ['d1', 'd2', 'd3'] : []; G.tasks ??= tasksFor(G.day).map((id) => ({ id, n: 0 }));
    if (G.battle && !G.battle.list) { G.battle = null; G.phase = 'day'; }     // a battle by the old rules starts again
    return G;
}
