// Everything that happens on a screen: the lift, Field Mods, the store, the broker, the bench, permanent upgrades.
// act(G, { t: ... }) returns { ok, why }. The simulation decides; the screens only ask.

import { FINAL_DECK, isBossDeck } from '../config.js';
import { ITEMS } from './data/items.js';
import { PERKS } from './data/perks.js';
import { UPGRADES } from './data/upgrades.js';
import { BLUEPRINTS, CHASSIS, ALERTS, ALERT_CORES, alertPrize, known } from './data/unlocks.js';
import { TRACKS, TRACK_MAX, trackCost, SIG_COST, BORE, WARHEADS, RTRACKS, WEAPONS } from './data/weapons.js';
import { emit, recalc, gotoTopside, newRun, streakMult, inflate, perkWeights } from './state.js';
import { enterDeck, useItem } from './world.js';
import { heal } from './combat.js';
import { note, questAct } from './quests.js';

const no = (why) => ({ ok: false, why });
const OK = { ok: true };
const POOR = 'Not enough scrip';

/** Supplies: what a purchase gives and costs right now. */
export function supplies(G, at = 'store') {
    const m = G.m, S = G.S, k = inflate(G) * (at === 'fab' ? 1.25 : 1), need = Math.ceil(S.hull - m.hull);
    return [
        { id: 'ammo', name: 'Ammunition', n: Math.min(100, Math.ceil(S.ammo - m.ammo)), unit: '+100 rounds', price: Math.round(16 * k), full: m.ammo >= S.ammo - 0.5, have: `${Math.floor(m.ammo)} / ${S.ammo}` },
        { id: 'rocket', name: 'Rocket', n: 1, unit: '+1 rocket', price: Math.round(13 * k), full: m.rk >= S.rk, have: `${m.rk} / ${S.rk}` },
        { id: 'bat', name: 'Battery charge', n: 50, unit: '+50 power', price: Math.round(15 * k), full: m.bat >= S.bat - 0.5, have: `${Math.floor(m.bat)} / ${S.bat}` },
        { id: 'over', name: 'Overcharge', n: 0, unit: 'battery to 150%', price: Math.round(34 * k), full: m.bat >= S.bat * 1.5 - 1, have: m.bat > S.bat ? 'charged' : 'off' },
        { id: 'hull', name: 'Hull repair', n: Math.min(25, need), unit: `+${Math.min(25, Math.max(0, need))} hull`, price: Math.round(Math.min(25, need) * 1.3 * k), full: need <= 0, have: `${Math.ceil(m.hull)} / ${S.hull}` },
    ];
}
export const sellPrice = (G, id) => Math.round(ITEMS[id].sell * streakMult(G) * (G.R.wanted === id ? 2 : 1));
export const gunSell = (g) => Math.round(WEAPONS[g.id].price * 0.3 + (g.dmg + g.rate + g.eff) * 30 + (g.sig ? 90 : 0) + (g.bore || 0) * 140 + (g.id === 'autocannon' ? 30 : 0));
export const benchCost = (G, lvl) => trackCost(lvl);
/** Cores for clearing a deck. */
export const deckCores = (deck) => 1 + Math.floor(deck / 3) + (isBossDeck(deck) ? 2 : 0);
export const rerollCost = (G) => Math.round((50 + 40 * (G.R.paid || 0)) * inflate(G));
export const fresh = (G) => G.phase === 'topside' && !G.R.cleared && G.R.t === 0;

export function rollPerks(G) {
    const R = G.R, pool = perkWeights(G), out = [];
    const draw = (list) => { let tot = 0; for (const q of list) tot += q.w; let r = G.rng() * tot, i = 0; while (i < list.length - 1 && (r -= list[i].w) > 0) i++; const [q] = pool.splice(pool.indexOf(list[i]), 1); return q.id; };
    while (out.length < 3 && pool.length) {
        // never three plain numbers: the last of the three always does something
        const live = out.length === 2 && out.every((k) => PERKS[k].icon < 16) ? pool.filter((q) => PERKS[q.id].icon > 15) : [];
        out.push(draw(live.length ? live : pool));
    }
    R.offers = out;
}

export function act(G, c) {
    const R = G.R, P = G.P, m = G.m;
    const pay = (n) => { if (R.scrip < n) return false; R.scrip -= n; note(G, 'buy', n); return true; };
    switch (c.t) {
        // ---- the lift
        case 'descend': {
            if (R.over || R.owed) return no('Pick a Field Mod first');
            if (G.phase === 'topside') {
                // Rivet never lets Dolly out unable to fight
                const h = Math.ceil(G.S.hull * 0.5); if (m.hull < h) m.hull = h; if (m.ammo < 120) m.ammo = 120; if (m.bat < G.S.bat * 0.6) m.bat = G.S.bat * 0.6; if (m.rk < 1) m.rk = 1;
            } else if (!G.live) return no('The lift is dead until the job is done'); else if (!G.left) leaveDeck(G);
            G.left = false; R.keys = {};
            enterDeck(G, R.deck); return OK;
        }
        case 'leave': {          // the deck is done: settle up, then pick a Field Mod
            if (G.phase !== 'deck' || !G.live) return no('Not yet');
            if (!G.left) leaveDeck(G); return OK;
        }
        case 'topside': {
            if (G.phase === 'deck') { if (!G.live) return no('Not yet'); if (R.owed) return no('Pick a Field Mod first'); if (!G.left) leaveDeck(G); G.left = false; R.streak = 0; }
            R.keys = {}; gotoTopside(G); emit(G, 'topside', {}); return OK;
        }
        case 'perk': {
            if (!R.owed || !R.offers?.includes(c.id)) return no('Not on offer');
            R.perks[c.id] = (R.perks[c.id] || 0) + 1; R.owed--; recalc(G);
            if (c.id === 'plates') heal(G, 18);
            if (R.owed) rollPerks(G); else R.offers = null;
            emit(G, 'perk', { id: c.id }); return OK;
        }
        case 'offer': { if (R.owed && !R.offers) rollPerks(G); return OK; }
        case 'reroll': { if (!R.owed) return no(''); if (R.rerolls > 0) R.rerolls--; else { if (!pay(rerollCost(G))) return no(POOR); R.paid = (R.paid || 0) + 1; } rollPerks(G); return OK; }
        case 'buymod': { const q = R.stock?.mod; if (!q || q.sold) return no('Sold'); if (!pay(q.price)) return no(POOR); q.sold = 1; R.boughtMods = (R.boughtMods || 0) + 1; R.perks[q.id] = (R.perks[q.id] || 0) + 1; recalc(G); if (q.id === 'plates') heal(G, 18); note(G, 'modbought'); emit(G, 'perk', { id: q.id }); return OK; }
        case 'newrun': {
            if (!R.over && G.phase !== 'won') return no('Dolly is still running');
            if (G.phase === 'won') { P.runs++; P.insured = 0; P.history = [{ deck: G.L.deck, by: null, won: 1, alert: R.alert || 0, kills: R.stat.kill || 0, t: Math.round(R.t) }, ...(P.history || [])].slice(0, 8); note(G, 'run'); }
            const s = Math.min(c.sector || 0, P.up.lift || 0, P.bosses, 3);
            newRun(G, 1 + s * 3); gotoTopside(G); emit(G, 'newrun', {}); return OK;
        }
        case 'start': {          // Express Lift: only on a fresh run
            if (G.phase !== 'topside' || R.cleared || R.t > 0) return no('Only at the start of a run');
            const s = Math.min(c.sector, P.up.lift || 0, P.bosses, 3); newRun(G, 1 + s * 3); gotoTopside(G); return OK;
        }
        case 'deeper': { if (G.phase !== 'won') return no(''); G.phase = 'deck'; return OK; }     // back in the lift, Field Mod still to pick
        // ---- buying and selling
        case 'supply': {
            const q = supplies(G, c.at).find((s) => s.id === c.id); if (!q) return no(''); if (q.full) return no('Already full'); if (!pay(q.price)) return no(POOR);
            if (c.id === 'ammo') m.ammo = Math.min(G.S.ammo, m.ammo + 100); else if (c.id === 'rocket') m.rk++; else if (c.id === 'bat') m.bat = Math.min(G.S.bat, m.bat + 50); else if (c.id === 'over') m.bat = G.S.bat * 1.5; else heal(G, 25);
            emit(G, 'bought', { id: c.id }); return OK;
        }
        case 'fill': {           // everything to full, or as far as the money goes
            let n = 0; for (const id of ['hull', 'ammo', 'rocket', 'bat']) for (let i = 0; i < 30; i++) { const r = act(G, { t: 'supply', id, at: c.at }); if (!r.ok) break; n++; }
            return n ? OK : no(R.scrip < 10 ? POOR : 'Already full');
        }
        case 'buy': {
            const st = c.at === 'fab' ? R.fab : R.stock, q = st?.items[c.i]; if (!q || q.n < 1) return no('Sold out'); if (R.hold.length >= G.S.hold) return no('The hold is full'); if (!pay(q.price)) return no(POOR);
            q.n--; R.hold.push(q.id); emit(G, 'bought', { id: q.id }); return OK;
        }
        case 'buygun': {
            const q = R.stock.guns[c.i]; if (!q || q.sold) return no('Sold'); if (R.guns.some((g) => g.id === q.g.id)) return no('Dolly already carries one'); if (!pay(q.price)) return no(POOR);
            q.sold = 1; const g = { ...q.g };
            if (R.guns.length < 2) { R.guns.push(g); R.gi = 1; } else { const old = R.guns[R.gi]; R.scrip += gunSell(old); note(G, 'sell', gunSell(old)); R.guns[R.gi] = g; }
            emit(G, 'bought', { id: g.id, gun: 1 }); return OK;
        }
        case 'sell': {
            const id = R.hold[c.i]; if (!id) return no(''); const v = sellPrice(G, id);
            R.hold.splice(c.i, 1); R.scrip += v; note(G, 'sell', v); note(G, 'sellitem', 1); note(G, 'sold', 1, id); emit(G, 'sold', { id, n: v }); return OK;
        }
        // ---- the bench
        case 'track': {
            const g = R.guns[c.i]; if (!g || !TRACKS[c.k] || g[c.k] >= TRACK_MAX) return no('At its best');
            if (R.freeBench > 0) R.freeBench--; else if (!pay(trackCost(g[c.k]))) return no(POOR);
            g[c.k]++; note(G, 'bench'); if (g.dmg + g.rate + g.eff === TRACK_MAX * 3) note(G, 'maxgun'); emit(G, 'bench', { id: g.id }); return OK;
        }
        case 'sig': {
            const g = R.guns[c.i], s = c.s || 1; if (!g || g.sig === s) return no('Already fitted'); if (['dmg', 'rate', 'eff'].filter((k) => g[k] >= 2).length < 2) return no('Two tracks at level 2 first'); if (!pay(g.sig ? Math.round(SIG_COST / 2) : SIG_COST)) return no(POOR);
            g.sig = s; note(G, 'sig'); note(G, 'refit', 1, `${g.id}${s}`); emit(G, 'bench', { id: g.id, sig: 1 }); return OK;
        }
        case 'bore': {
            const g = R.guns[c.i]; if (!g || g.dmg + g.rate + g.eff < TRACK_MAX * 3) return no('Finish all three tracks first'); if (!pay(BORE.cost(g.bore || 0))) return no(POOR);
            g.bore = (g.bore || 0) + 1; note(G, 'bore'); emit(G, 'bench', { id: g.id }); return OK;
        }
        case 'blueprint': {
            const b = BLUEPRINTS[c.id]; if (!b || known(P, c.id)) return no('Already on the wall'); if (P.cores < b.cost) return no('Not enough cores');
            P.cores -= b.cost; P.bp[c.id] = 1; note(G, 'blueprint'); emit(G, 'upgraded', { id: c.id });
            if (b.kind === 'gun' && G.phase === 'topside' && R.stock?.guns.length) { const q = R.stock.guns[R.stock.guns.length - 1]; if (!q.sold) R.stock.guns[R.stock.guns.length - 1] = { g: { id: c.id, dmg: 0, rate: 0, eff: 0, sig: 0, bore: 0 }, price: Math.round(WEAPONS[c.id].price * 0.75) }; }
            return OK;
        }
        case 'chassis': {
            const q = CHASSIS[c.id]; if (!q) return no('');
            if (!P.chassis[c.id]) { if (P.cores < q.price) return no('Not enough cores'); P.cores -= q.price; P.chassis[c.id] = 1; note(G, 'blueprint'); emit(G, 'upgraded', { id: c.id }); }
            P.ride = c.id; if (fresh(G) && R.ride !== c.id) { newRun(G, R.from); gotoTopside(G); } return OK;
        }
        case 'alert': {
            if (!(c.lvl >= 0 && c.lvl <= Math.min(P.alertMax, ALERTS.length))) return no('Win at the level below first');
            P.alert = c.lvl; if (fresh(G) && R.alert !== c.lvl) { newRun(G, R.from); gotoTopside(G); } return OK;
        }
        case 'rtrack': {
            const l = R.rt[c.k]; if (l === undefined || l >= TRACK_MAX) return no('At its best'); if (R.freeBench > 0) R.freeBench--; else if (!pay(trackCost(l))) return no(POOR);
            R.rt[c.k]++; note(G, 'bench'); recalc(G); emit(G, 'bench', { id: c.k }); return OK;
        }
        case 'warhead': {
            if (!R.whOwned.includes(c.id)) { if (!WARHEADS[c.id]) return no(''); if (!pay(WARHEADS[c.id].price)) return no(POOR); R.whOwned.push(c.id); emit(G, 'bench', { id: c.id }); }
            R.wh = c.id; return OK;
        }
        case 'upgrade': {
            const u = UPGRADES[c.id], l = P.up[c.id] || 0; if (!u || l >= u.max) return no('At its best'); const cost = u.cost(l); if (P.cores < cost) return no('Not enough cores');
            P.cores -= cost; P.up[c.id] = l + 1; note(G, 'upgrade');
            if (!fresh(G)) { emit(G, 'upgraded', { id: c.id, later: 1 }); return OK; }      // Dolly is out of the workshop: it goes into the next one
            R.up[c.id] = l + 1; const full = m.hull >= G.S.hull, fb = m.bat >= G.S.bat, fa = m.ammo >= G.S.ammo, fr = m.rk >= G.S.rk;
            if (c.id === 'drone') R.perks.drone = Math.max(1, R.perks.drone || 0); if (c.id === 'phoenix') R.phoenix = 1; if (c.id === 'reroll') R.rerolls++; if (c.id === 'purse') R.scrip += 60; if (c.id === 'foundry') R.freeBench++;
            recalc(G); if (full) m.hull = G.S.hull; if (fb) m.bat = Math.max(m.bat, G.S.bat); if (fa) m.ammo = G.S.ammo; if (fr) m.rk = G.S.rk; m.shield = G.S.shield;
            emit(G, 'upgraded', { id: c.id }); return OK;
        }
        // ---- the hold
        case 'use': return useItem(G, c.i);
        case 'swap': { if (R.guns.length < 2) return no('Only one gun'); R.gi = 1 - R.gi; if (R.perks.quick) m.quickT = 2.5; m.spin = 0; m.foc = 0; m.focN = 0; emit(G, 'swap', { id: R.guns[R.gi].id }); return OK; }
        case 'front': { const [q] = R.hold.splice(c.i, 1); if (q) R.hold.unshift(q); return OK; }
        case 'bin': { const id = R.hold[c.i]; if (!id) return no(''); R.hold.splice(c.i, 1); if (G.phase === 'deck') G.drops.push({ i: G.nid++, k: 'item', id, n: 1, x: m.x, y: m.y, vx: 0, vy: 0, t: -2, told: 1 }); return OK; }
        case 'take': case 'drop': case 'accept': case 'claim': return questAct(G, c);
        case 'assist': P.assist = c.v; return OK;
        case 'intro': P.intro = 1; return OK;
        case 'tip': P.tips[c.id] = 1; return OK;
    }
    return no('');
}

/** Settle up at the lift: rewards, records, the next deck. */
function leaveDeck(G) {
    const R = G.R, P = G.P, d = G.L.deck, lost = R.deckStat.lost || 0;
    G.left = true; R.cleared++; R.streak++; R.deck = d + 1; R.owed = (R.owed || 0) + 1; rollPerks(G);
    let cores = deckCores(d); if (G.swept) cores++; if (lost <= 25) cores++;
    const lvl = R.alert || 0; cores = Math.round(cores * (1 + ALERT_CORES * lvl));
    P.cores += cores; P.stat.cores = (P.stat.cores || 0) + cores; R.cores = (R.cores || 0) + cores;
    P.best = Math.max(P.best, d); P.alertBest[lvl] = Math.max(P.alertBest[lvl] || 0, d);
    note(G, 'deck'); note(G, 'depth', d, null, 'max'); note(G, 'streak', R.streak, null, 'max');
    if (G.swept) note(G, 'swept'); if (lost <= 25) note(G, 'clean');
    if (R.up.patch) heal(G, 8 * R.up.patch);
    R.report = { deck: d, cores, swept: !!G.swept, clean: lost <= 25, lost: Math.round(lost), t: Math.round(G.deckT), kills: (P.stat.kill || 0) - (R.deckStat.kills || 0) };
    G.swept = false;
    if (d === FINAL_DECK) {
        P.wins++; note(G, 'win'); note(G, 'win', 1, R.ride); note(G, 'alertwin', lvl, null, 'max');
        if (!P.alertWon[lvl]) { P.alertWon[lvl] = 1; const n = alertPrize(lvl); P.cores += n; P.stat.cores += n; R.cores += n; R.prize = n; }
        if (lvl === P.alertMax && lvl < ALERTS.length) { P.alertMax++; P.alert = P.alertMax; }
    }
    if (d === FINAL_DECK) { G.phase = 'won'; emit(G, 'won', { t: Math.round(R.t), kills: R.stat.kill || 0 }); return; }
    emit(G, 'deckdone', R.report);
}
/** The run is over: what is kept, and a line in the log book. */
export function endRun(G) {
    const R = G.R, P = G.P, keep = Math.round(R.scrip * 0.2 * (P.up.insure || 0));
    P.runs++; P.history = [{ deck: G.L.deck, by: R.over.by, alert: R.alert || 0, kills: R.stat.kill || 0, t: Math.round(R.t) }, ...(P.history || [])].slice(0, 8);
    R.over.kept = keep; R.over.scrip = R.scrip; G.phase = 'dead'; P.insured = keep;
    note(G, 'run'); emit(G, 'dead', { ...R.over, cores: R.cores || 0 });
}
