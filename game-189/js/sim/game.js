// The rules of CLAIM ALL. Pure: no page, no Math.random, no clock of its own.
//
//   act(G, cmd, clock)   one thing the player does; returns { ok, ... } and pushes G.events
//   tick(G, dt, clock)   dt seconds pass with the game open
//   claims(G)            every free thing that can be taken right now, as commands: the red dots, the Claim All
//                        button, the bot and the tests all use this one list
//
// clock = { now, tz }: milliseconds since 1970 and the minutes between UTC and the player's midnight.

import { makeRng, hash3 } from '../rng.js';
import { MIN, HOUR, DAY } from '../config.js';
import * as D from './data.js';

export const dayOf = (c) => Math.floor((c.now - c.tz * MIN) / DAY);
export const weekOf = (day) => Math.floor((day + 3) / 7);                    // weeks start on Monday
export const dateOf = (day) => { const d = new Date(day * DAY); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: (d.getUTCDay() + 6) % 7 }; };
export const monthOf = (day) => { const d = dateOf(day); return d.y * 12 + d.m; };
/** Milliseconds until the next local midnight, Monday or first of the month. */
export function untilReset(G, what) {
    const { y, m, wd } = dateOf(G.day), end = what === 'day' ? G.day + 1 : what === 'week' ? G.day + 7 - wd : Date.UTC(y, m + 1, 1) / DAY;
    return Math.max(0, end * DAY + G.tz * MIN - G.now);
}

export function newGame(seed = 1, clock = { now: 0, tz: 0 }) {
    const now = clock.now, G = {
        v: 1, seed, rng: makeRng(Math.floor(hash3(seed, 17, 5) * 4294967296)), now, tz: clock.tz, created: now,
        day: dayOf(clock), week: 0, month: 0,
        coins: 0, gems: 10, tickets: 3, caps: 1, run: 0, life: 0, top: 0,
        xp: 0, level: 1, tapLv: 1, energy: D.ENERGY.max, combo: { n: 0, at: 0 }, fever: 0, boost: 0, happy: 0,
        machines: D.MACHINES.map(() => 0),
        login: { day: null, n: 0, streak: 0, best: 0, freezes: 2, broken: 0 },
        punch: { n: 0, at: 0 }, wk: { claimed: false, days: 1, quests: null }, mo: { claimed: false, days: 1, got: [] },
        play: { sec: 0, got: 0 }, gift: 0, wheel: { at: 0, pity: 0 }, card: null, chests: [], chestN: 0,
        pity: { epic: 0, legend: 0 }, stickers: {}, sets: {}, quests: null, questsAll: false,
        pass: { xp: D.PASS_START, gold: false, free: 0, paid: 0 }, piggy: 0,
        wrap: { popped: [], at: 0, gem: 0, ticket: 0, sheet: 0 }, code: null, league: null, last: null,
        offer: { slot: 0, id: 0, bought: false }, balloon: { at: now + 25000, until: 0 },
        trophies: {}, hooks: {}, loyalty: 0, offline: null, rated: false,
        stats: { taps: 0, plays: 0, claims: 0, days: 1, time: 0 }, events: [],
    };
    G.week = weekOf(G.day); G.month = monthOf(G.day);
    newSheet(G);
    return G;
}

// ------------------------------------------------------------------ worth
export const has = (G, id) => G.level >= D.FEATURE[id].lv;
export const stars = (n) => D.STAR_AT.filter((s) => n >= s).length;
export function mult(G) {
    let s = 1;
    for (const k of D.STICKERS) if (G.stickers[k.id]) s += D.RARITY[k.rank].bonus * stars(G.stickers[k.id]);
    for (let m = 1; m <= 12; m++) if (G.stickers['month' + m]) s += D.MONTH_BONUS;
    return s * (1 + Object.keys(G.sets).length * D.SET_BONUS) * (1 + G.loyalty * D.LOYAL.bonus) * (1 + Math.min(100, G.login.streak) * D.STREAK_BONUS);
}
const doubles = (n) => 2 ** D.MILESTONES.filter((m) => n >= m).length;
export const machineRate = (G, i) => D.MACHINES[i].rate * G.machines[i] * doubles(G.machines[i]) * mult(G);
export const perSec = (G) => { const m = mult(G); return G.machines.reduce((s, n, i) => s + (n ? D.MACHINES[i].rate * n * doubles(n) : 0), 0) * m; };
export const perTap = (G) => G.tapLv * doubles(G.tapLv) * mult(G) + perSec(G) * 0.04;
/** What a coin prize of 1 is worth now. */
export const unit = (G) => perTap(G) * 8 + perSec(G) * 9;
export const boostMult = (G) => (G.boost > G.now ? 2 : 1) * (G.happy > G.now ? 3 : 1);
export const machineCost = (G, i, n = 1) => { const g = D.MACHINE_GROW; return Math.ceil(D.MACHINES[i].cost * g ** G.machines[i] * (g ** n - 1) / (g - 1)); };
export const maxBuy = (G, i) => { const g = D.MACHINE_GROW; return Math.max(0, Math.floor(Math.log(G.coins * (g - 1) / (D.MACHINES[i].cost * g ** G.machines[i]) + 1) / Math.log(g) + 1e-9)); };
export const tapCost = (G) => Math.ceil(D.TAP_COST * D.TAP_GROW ** (G.tapLv - 1));
export const piggyCap = (G) => unit(G) * D.PIGGY.cap;
export const loyalGain = (G) => (G.run < D.LOYAL.at ? 0 : Math.floor(5 * (G.run / D.LOYAL.at) ** 0.2));
export const chestSkip = (G, i) => Math.max(1, Math.ceil((G.chests[i].at - G.now) / MIN));
export const passTier = (G) => { let x = G.pass.xp, t = 0; while (t < D.PASS_TIERS && x >= D.passNeed(t)) x -= D.passNeed(t++); return { tier: t, xp: x, need: t < D.PASS_TIERS ? D.passNeed(t) : 0 }; };
export const offerNow = (G) => D.OFFERS[G.offer.id];
export const offerCost = (G) => { const o = offerNow(G); return o.gems ? { gems: o.gems } : { coins: Math.ceil(unit(G) * o.coins) }; };

// ------------------------------------------------------------------ paying out
const ev = (G, type, o = {}) => { G.events.push({ type, ...o }); };
const bump = (G, k, n = 1) => { G.stats[k] = (G.stats[k] || 0) + n; };
function earn(G, n) {
    n *= boostMult(G);
    G.coins += n; G.run += n; G.life += n; G.top = Math.max(G.top, G.coins);
    if (has(G, 'piggy')) G.piggy = Math.min(piggyCap(G), G.piggy + n * D.PIGGY.share);
    return n;
}
/** Pay a prize from the tables; returns what was really paid, for the page to show. */
function pay(G, prize, src, k = 1) {
    const got = {};
    if (prize.coins) got.coins = earn(G, Math.max(1, Math.round(prize.coins * k * unit(G))));
    for (const c of ['gems', 'tickets', 'caps']) if (prize[c]) { got[c] = prize[c] * k; G[c] += got[c]; }
    if (prize.boost) { got.boost = prize.boost; G.boost = Math.min(G.now + D.AD.max * 1000, Math.max(G.now, G.boost) + prize.boost * 1000); }
    if (prize.happy) { got.happy = prize.happy; G.happy = Math.max(G.now, G.happy) + prize.happy * 1000; ev(G, 'happy'); }
    if (src) ev(G, 'prize', { src, got });
    return got;
}
function addXp(G, n) {
    G.xp += n;
    if (has(G, 'pass')) { const t = passTier(G).tier; G.pass.xp += n; if (passTier(G).tier > t) ev(G, 'tier', { tier: t + 1 }); }
    if (G.league) G.league.pts += n;
    while (G.xp >= D.xpNeed(G.level)) {
        G.xp -= D.xpNeed(G.level); G.level++;
        const opened = D.FEATURES.filter((f) => f.lv === G.level).map((f) => f.id), got = pay(G, D.LEVEL_PRIZE);
        if (opened.includes('quests')) newQuests(G);
        if (opened.includes('week')) newWeek(G);
        if (opened.includes('league')) newLeague(G);
        if (opened.includes('code')) newCode(G);
        if (opened.includes('chests')) G.chests.push({ k: 0, at: 0 });
        ev(G, 'level', { level: G.level, opened, got });
    }
}
const table = (G, rows) => { let r = G.rng() * rows.reduce((s, x) => s + x[0], 0); for (const x of rows) if ((r -= x[0]) < 0) return x[1]; return rows[rows.length - 1][1]; };
function progress(G) {                           // arcade plays and claims fill the chest meter
    if (!has(G, 'chests') || G.chests.length >= 4 || ++G.chestN < D.CHEST_EVERY) return;
    G.chestN = 0;
    const k = table(G, D.CHESTS.map((c, i) => [c.w, i]));
    G.chests.push({ k, at: 0 }); ev(G, 'chest', { k });
}
const claimed = (G) => { bump(G, 'claims'); addXp(G, D.XP.claim); progress(G); };
const played = (G, k) => { bump(G, k); bump(G, 'plays'); addXp(G, D.XP.play); progress(G); };

// ------------------------------------------------------------------ things that come round again
function newSheet(G) { const s = D.WRAP.size; G.wrap = { popped: [], at: 0, gem: G.rng.int(0, s - 1), ticket: G.rng.int(0, s - 1), sheet: G.wrap.sheet + 1 }; }
function newQuests(G) {
    const pool = D.QUESTS.filter((q) => has(G, q.f)), out = [];
    while (out.length < 5 && pool.length) { const q = pool.splice(G.rng.int(0, pool.length - 1), 1)[0]; out.push({ stat: q.stat, from: G.stats[q.stat] || 0, done: false }); }
    G.quests = out; G.questsAll = false;
}
function newWeek(G) { G.wk = { claimed: false, days: G.wk.days, quests: D.WEEK_QUESTS.map((q) => ({ from: G.stats[q.stat] || 0, done: false })) }; }
function newCode(G) {
    const s = D.CODE.syms.map((_, i) => i), secret = [];
    while (secret.length < D.CODE.len) secret.push(s.splice(G.rng.int(0, s.length - 1), 1)[0]);
    G.code = { secret, tries: [], done: false, won: false };
}
function newLeague(G, tier = G.league?.tier || 0) { G.league = { tier, pts: 0, from: G.now, week: G.week }; }
/** The table right now: eleven robots on a fixed pace for the week, and the player. */
export function standings(G, L = G.league, at = G.now) {
    const end = L.from + Math.max(HOUR, 7 * DAY - ((L.from - L.week * 7 * DAY + 3 * DAY - G.tz * MIN) % (7 * DAY) + 7 * DAY) % (7 * DAY));
    const t = Math.min(1, Math.max(0, (at - L.from) / (end - L.from))), pace = D.LEAGUE_PACE[L.tier] * Math.max(0.15, (end - L.from) / (7 * DAY));
    const rows = D.ROBOTS.slice(0, 11).map((name, i) => {
        const h = hash3(G.seed + i * 7, L.week, L.tier);
        return { name, robot: i, pts: Math.floor(pace * (1 - i * 0.082) * (0.8 + h * 0.2) * t ** (0.7 + 0.5 * hash3(i, L.week, 9))) };
    });
    rows.push({ name: 'You', you: true, pts: Math.floor(L.pts) });
    return rows.sort((a, b) => b.pts - a.pts || (a.you ? -1 : 1));
}
export const offerSlot = (now) => Math.floor(now / (D.OFFER_MIN * MIN));

function clockIn(G, clock) {
    if (clock.now < G.now - MIN) {                 // the clock went back: no timer may wait longer than it ever could
        bump(G, 'timetravel'); ev(G, 'timetravel');
        const cap = (t, ms) => Math.min(t, clock.now + ms);
        G.punch.at = cap(G.punch.at, 30 * MIN); G.gift = cap(G.gift, D.GIFT_WAIT * MIN); G.wheel.at = cap(G.wheel.at, D.WHEEL_WAIT * MIN); G.wrap.at = cap(G.wrap.at, D.WRAP.wait * 1000);
        for (const c of G.chests) c.at = cap(c.at, D.CHESTS[c.k].min * MIN);
        G.boost = cap(G.boost, D.AD.max * 1000); G.happy = cap(G.happy, 60000); G.fever = 0; G.balloon = { at: clock.now + 30000, until: 0 }; G.combo = { n: 0, at: 0 };
        if (G.league) G.league.from = Math.min(G.league.from, clock.now);
        G.day = Math.min(G.day, dayOf(clock));
        if (G.login.day !== null) G.login.day = Math.min(G.login.day, G.day);
    }
    G.now = clock.now; G.tz = clock.tz;
    const day = dayOf(clock);
    if (day > G.day) {
        G.day = day; bump(G, 'days');
        G.punch = { n: 0, at: 0 }; G.play = { sec: 0, got: 0 }; G.login.broken = 0;
        if (has(G, 'quests')) newQuests(G);
        if (has(G, 'code')) newCode(G);
        const w = weekOf(day), m = monthOf(day);
        if (w > G.week) {
            G.week = w; G.wk.days = 0;
            if (has(G, 'week')) newWeek(G);
            if (G.league) {
                const place = standings(G, G.league, Infinity).findIndex((r) => r.you), tier = G.league.tier, up = place < 3 && tier < D.TIERS.length - 1;
                if (G.league.pts > 0) G.last = { place, tier, up };
                newLeague(G, tier + (up ? 1 : 0));
            }
        }
        if (m > G.month) { G.month = m; G.mo = { claimed: false, days: 0, got: [] }; G.pass = { xp: D.PASS_START, gold: false, free: 0, paid: 0 }; }
        G.wk.days++; G.mo.days++;
        ev(G, 'day');
    }
    const slot = offerSlot(G.now);
    if (slot !== G.offer.slot) G.offer = { slot, id: Math.floor(hash3(G.seed, slot % 1e6, 3) * D.OFFERS.length), bought: false };
}

/** Seconds pass with the game open. */
export function tick(G, dt, clock) {
    clockIn(G, clock);
    if (dt > 0) {
        const r = perSec(G) * dt;
        if (r > 0) earn(G, r);
        G.energy = Math.min(D.ENERGY.max, G.energy + D.ENERGY.regen * dt);
        const m0 = Math.floor(G.play.sec / 1800); G.play.sec += dt; bump(G, 'time', dt);
        if (Math.floor(G.play.sec / 1800) > m0) ev(G, 'breather', { min: Math.round(G.play.sec / 60) });
    }
    const b = G.balloon;
    if (!b.until && G.now >= b.at) { b.until = G.now + D.BALLOON.stay * 1000; ev(G, 'balloon'); }
    else if (b.until && G.now > b.until) nextBalloon(G);
}
const nextBalloon = (G) => { G.balloon = { at: G.now + G.rng.range(...D.BALLOON.every) * 1000, until: 0 }; };
/** The game was closed, or its tab was hidden: the funfair kept going, for a while and at half speed. */
export function resume(G, clock) {
    const gap = (clock.now - G.now) / 1000;
    clockIn(G, clock);
    if (gap <= 0) return;
    G.energy = Math.min(D.ENERGY.max, G.energy + D.ENERGY.regen * gap);
    if (gap < D.OFFLINE.after) { earn(G, perSec(G) * gap); return; }
    const sec = Math.min(gap, D.OFFLINE.hours * 3600), coins = Math.floor(perSec(G) * sec * D.OFFLINE.share);
    if (coins > 0) { G.offline = { coins: (G.offline?.coins || 0) + coins, sec: Math.floor(gap) }; ev(G, 'offline'); }
}

// ------------------------------------------------------------------ the red dots
export const questGoal = (q) => D.QUESTS.find((x) => x.stat === q.stat);
export const questN = (G, q) => Math.min(questGoal(q).goal, (G.stats[q.stat] || 0) - q.from);
export const weekN = (G, i) => Math.min(D.WEEK_QUESTS[i].goal, Math.floor((G.stats[D.WEEK_QUESTS[i].stat] || 0) - G.wk.quests[i].from));
export const setDone = (G, i) => D.SETS[i].items.every((s) => G.stickers[s.id]);
export const trophyTier = (G, t) => t.goals.filter((g) => (G.stats[t.stat] || 0) >= g).length;

export function claims(G) {
    const out = [], add = (id, t, o) => out.push({ id, cmd: { t, ...o } });
    if (G.offline) add('offline', 'offline');
    if (G.login.day !== G.day) add('login', 'login');
    if (has(G, 'punch') && G.punch.n < 10 && G.now >= G.punch.at) add('punch', 'punch');
    if (has(G, 'gift') && G.now >= G.gift) add('gift', 'gift');
    if (has(G, 'play') && G.play.got < D.PLAY.length && G.play.sec >= D.PLAY[G.play.got].min * 60) add('play', 'play');
    if (has(G, 'week')) {
        if (!G.wk.claimed) add('week', 'week');
        G.wk.quests?.forEach((q, i) => { if (!q.done && weekN(G, i) >= D.WEEK_QUESTS[i].goal) add('week', 'weekQuest', { i }); });
    }
    if (has(G, 'month')) {
        if (!G.mo.claimed) add('month', 'month');
        D.STAMPS.forEach((s, i) => { if (G.mo.days >= s.days && !G.mo.got.includes(i)) add('month', 'stamp', { i }); });
    }
    if (has(G, 'wheel') && G.now >= G.wheel.at) add('wheel', 'wheel');
    if (has(G, 'chests')) {
        let busy = false;
        G.chests.forEach((c, i) => { if (c.at && G.now >= c.at) add('chests', 'chestOpen', { i }); else if (c.at) busy = true; });
        if (!busy && !out.some((o) => o.id === 'chests') && G.chests.length) add('chests', 'chestStart', { i: G.chests.findIndex((c) => !c.at) });
    }
    if (G.quests) {
        G.quests.forEach((q, i) => { if (!q.done && questN(G, q) >= questGoal(q).goal) add('quests', 'quest', { i }); });
        if (!G.questsAll && G.quests.every((q) => q.done)) add('quests', 'questAll');
    }
    if (has(G, 'caps') && G.caps > 0) add('caps', 'capsule', { n: 1 });
    if (has(G, 'album')) D.SETS.forEach((_, i) => { if (!G.sets[i] && setDone(G, i)) add('album', 'set', { i }); });
    if (has(G, 'pass')) { const t = passTier(G).tier; if (G.pass.free < t) add('pass', 'pass', { gold: false }); if (G.pass.gold && G.pass.paid < t) add('pass', 'pass', { gold: true }); }
    if (has(G, 'piggy') && G.piggy >= piggyCap(G) * 0.999) add('piggy', 'piggy');
    if (G.last) add('league', 'league');
    for (const t of D.TROPHIES) if ((G.trophies[t.stat] || 0) < trophyTier(G, t)) add('trophies', 'trophy', { id: t.stat });
    return out;
}
/** Things that are not free prizes but would like a look: a softer dot. */
export function lures(G) {
    const out = [];
    if (has(G, 'wrap') && G.now >= G.wrap.at) out.push('wrap');
    if (G.code && !G.code.done) out.push('code');
    if (G.card) out.push('scratch');
    for (const f of D.FEATURES) if (has(G, f.id) && !G.hooks[f.id]) { out.push('hooks'); break; }
    return out;
}

// ------------------------------------------------------------------ commands
const no = (why) => ({ ok: false, why });
const take = (G, k, n) => { if (G[k] < n) return false; G[k] -= n; return true; };
function pullOne(G) {
    G.pity.epic++; G.pity.legend++;
    let r = G.rng() * 100, rank = 0;
    while (rank < 3 && (r -= D.RARITY[rank].p) >= 0) rank++;
    if (G.pity.legend >= D.PITY_LEGEND) rank = 3; else if (G.pity.epic >= D.PITY_EPIC) rank = Math.max(rank, 2);
    if (rank === 3) G.pity.legend = 0;
    if (rank >= 2) G.pity.epic = 0;
    const all = D.STICKERS.filter((s) => s.rank === rank), fresh = all.filter((s) => !G.stickers[s.id]);
    const s = G.rng.pick(fresh.length && G.rng() < D.NEW_LEAN ? fresh : all), n = G.stickers[s.id] = (G.stickers[s.id] || 0) + 1;
    if (n > 1) G.gems += D.RARITY[rank].gems;
    bump(G, 'capsules');
    return { id: s.id, rank, n, isNew: n === 1, up: n > 1 && stars(n) > stars(n - 1), gems: n > 1 ? D.RARITY[rank].gems : 0 };
}
const bet = (b) => (D.BETS.includes(b) ? b : 1);

const CMD = {
    tap(G) {
        const fever = G.fever > G.now, tired = !fever && G.energy < 1;
        if (!fever && !tired) G.energy -= 1;
        G.combo.n = G.now - G.combo.at < D.COMBO.gap * 1000 ? G.combo.n + 1 : 1; G.combo.at = G.now;
        if (tired) G.combo.n = 0;
        else if (!fever && G.combo.n >= D.COMBO.fever) { G.fever = G.now + D.COMBO.secs * 1000; G.combo.n = 1; ev(G, 'fever'); }
        const crit = !tired && G.rng() < D.CRIT.p, m = Math.min(D.COMBO.max, 1 + G.combo.n * D.COMBO.step) * (fever ? D.COMBO.mult : 1) * (crit ? D.CRIT.mult : 1) * (tired ? 0.1 : 1);
        const n = earn(G, perTap(G) * m);
        bump(G, 'taps'); if (!tired) addXp(G, D.XP.tap);
        ev(G, 'tap', { n, crit, tired, combo: G.combo.n });
        return { n, crit, tired };
    },
    buyTap(G) { if (!take(G, 'coins', tapCost(G))) return no('coins'); G.tapLv++; addXp(G, D.XP.buy); ev(G, 'buy', { tap: true, double: D.MILESTONES.includes(G.tapLv) }); },
    buy(G, { i, n = 1 }) {
        if (!has(G, 'machines') || !D.MACHINES[i]) return no('locked');
        if (n === 'max') n = Math.max(1, maxBuy(G, i));
        if (!Number.isInteger(n) || n < 1) return no('none');
        if (!take(G, 'coins', machineCost(G, i, n))) return no('coins');
        const was = doubles(G.machines[i]), first = !G.machines[i];
        G.machines[i] += n; bump(G, 'bought', n); addXp(G, D.XP.buy + (first ? 10 : 0)); ev(G, 'buy', { i, n, first, double: doubles(G.machines[i]) > was });
    },
    login(G) {
        const L = G.login; if (L.day === G.day) return no('done');
        const missed = L.day === null ? 0 : G.day - L.day - 1; let frozen = 0;
        if (missed > 0 && L.freezes < missed) { L.broken = L.streak; L.streak = 0; }
        else if (missed > 0) { L.freezes -= missed; frozen = missed; }
        L.streak++; L.best = Math.max(L.best, L.streak); L.day = G.day;
        const i = L.n % 7, got = pay(G, D.LOGIN[i], 'login'); L.n++; claimed(G);
        return { i, got, frozen, broken: L.broken };
    },
    repair(G) { const L = G.login; if (!L.broken) return no('done'); if (!take(G, 'gems', D.REPAIR_GEMS)) return no('gems'); L.streak += L.broken; L.best = Math.max(L.best, L.streak); L.broken = 0; ev(G, 'repair'); },
    punch(G) {
        if (!has(G, 'punch')) return no('locked'); const P = G.punch; if (P.n >= 10) return no('done'); if (G.now < P.at) return no('wait');
        const got = pay(G, D.PUNCH[P.n], 'punch'); P.n++; P.at = P.n < 10 ? G.now + D.PUNCH_WAIT[P.n - 1] * MIN : 0; bump(G, 'punches'); claimed(G); return { got, n: P.n };
    },
    gift(G) { if (!has(G, 'gift')) return no('locked'); if (G.now < G.gift) return no('wait'); G.gift = G.now + D.GIFT_WAIT * MIN; const got = pay(G, table(G, D.GIFTS), 'gift'); bump(G, 'gifts'); claimed(G); return { got }; },
    play(G) {
        const p = has(G, 'play') && D.PLAY[G.play.got]; if (!p) return no('done'); if (G.play.sec < p.min * 60) return no('wait');
        G.play.got++; const got = pay(G, p.prize, 'play'); claimed(G); return { got };
    },
    week(G) {
        if (!has(G, 'week')) return no('locked'); if (G.wk.claimed) return no('done');
        G.wk.claimed = true; G.login.freezes = Math.min(D.MAX_FREEZES, G.login.freezes + 1);
        const got = pay(G, { gems: D.WEEK_GEMS + Math.min(7, G.login.streak) * D.WEEK_PER_DAY }, 'week'); claimed(G); return { got };
    },
    weekQuest(G, { i }) { const q = G.wk.quests?.[i]; if (!q || q.done || weekN(G, i) < D.WEEK_QUESTS[i].goal) return no('wait'); q.done = true; const got = pay(G, D.WEEK_QUESTS[i].prize, 'week'); claimed(G); return { got }; },
    month(G) {
        if (!has(G, 'month')) return no('locked'); if (G.mo.claimed) return no('done');
        G.mo.claimed = true; const id = 'month' + (dateOf(G.day).m + 1), n = G.stickers[id] = (G.stickers[id] || 0) + 1;
        const got = pay(G, D.MONTH_PRIZE, 'month'); ev(G, 'sticker', { got: [{ id, rank: 3, n, isNew: n === 1, month: true }] }); claimed(G); return { got, id };
    },
    stamp(G, { i }) { const s = D.STAMPS[i]; if (!s || !has(G, 'month') || G.mo.got.includes(i) || G.mo.days < s.days) return no('wait'); G.mo.got.push(i); const got = pay(G, s.prize, 'month'); claimed(G); return { got }; },
    wheel(G, { paid }) {
        if (!has(G, 'wheel')) return no('locked');
        if (paid) { if (!take(G, 'tickets', 1)) return no('tickets'); } else { if (G.now < G.wheel.at) return no('wait'); G.wheel.at = G.now + D.WHEEL_WAIT * MIN; }
        const sure = ++G.wheel.pity >= D.WHEEL_PITY, i = sure ? D.JACKPOT : table(G, D.WHEEL.map((s, k) => [s[0], k]));
        if (i === D.JACKPOT) G.wheel.pity = 0;
        const got = pay(G, D.WHEEL[i][1], 'wheel'); played(G, 'wheel'); if (!paid) bump(G, 'claims');
        return { i, at: G.rng.range(0.08, 0.92), got, jackpot: i === D.JACKPOT };
    },
    scratch(G) {
        if (!has(G, 'scratch')) return no('locked'); if (G.card) return no('open'); if (!take(G, 'tickets', 1)) return no('tickets');
        const win = table(G, D.SCRATCH.map((s, i) => [s.w, i])), others = D.SCRATCH.map((_, i) => i).filter((i) => i !== win), cells = [win, win, win], left = Object.fromEntries(others.map((i) => [i, 2]));
        while (cells.length < 9) { const i = G.rng.pick(others); if (left[i]-- > 0) cells.push(i); }
        for (let i = 8; i > 0; i--) { const j = G.rng.int(0, i); [cells[i], cells[j]] = [cells[j], cells[i]]; }
        G.card = { cells, win }; return { card: G.card };
    },
    scratchDone(G) { const c = G.card; if (!c) return no('none'); G.card = null; const got = pay(G, D.SCRATCH[c.win].prize, 'scratch'); played(G, 'scratch'); return { got, win: c.win }; },
    slots(G, c) {
        if (!has(G, 'slots')) return no('locked'); const b = bet(c.bet); if (!take(G, 'tickets', b)) return no('tickets');
        const r = [0, 1, 2].map(() => table(G, D.REEL.map((s, i) => [s.w, i]))), three = r[0] === r[1] && r[1] === r[2], two = !three && (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]);
        const got = pay(G, three ? D.REEL[r[0]].three : two ? D.REEL_PAIR : D.REEL_NONE, 'slots', b); played(G, 'slots'); return { reels: r, three, two, got };
    },
    plinko(G, c) {
        if (!has(G, 'plinko')) return no('locked'); const b = bet(c.bet); if (!take(G, 'tickets', b)) return no('tickets');
        const path = Array.from({ length: D.PLINKO_ROWS }, () => (G.rng() < 0.5 ? 0 : 1)), slot = path.reduce((a, x) => a + x, 0);
        const got = pay(G, { coins: D.PLINKO[slot] }, 'plinko', b); played(G, 'plinko'); return { path, slot, got };
    },
    pick(G, { i }) {
        if (!has(G, 'pick')) return no('locked'); if (![0, 1, 2].includes(i)) return no('none'); if (!take(G, 'tickets', 1)) return no('tickets');
        const b = [G.rng() < 0.15 ? { caps: 2 } : { coins: 28 }, G.rng() < 0.5 ? { gems: 6 } : { tickets: 2 }, { coins: 4 }];
        for (let k = 2; k > 0; k--) { const j = G.rng.int(0, k); [b[k], b[j]] = [b[j], b[k]]; }
        const show = b.map((p) => (p.coins ? { coins: p.coins * unit(G) } : p)), got = pay(G, b[i], 'pick'); played(G, 'picks'); return { boxes: show, i, got };
    },
    pop(G, { i }) {
        const W = G.wrap; if (!has(G, 'wrap')) return no('locked'); if (G.now < W.at) return no('wait'); if (!(Number.isInteger(i) && i >= 0 && i < D.WRAP.size) || W.popped.includes(i)) return no('done');
        W.popped.push(i); bump(G, 'pops'); addXp(G, D.XP.pop);
        const p = { coins: D.WRAP.pop }; if (i === W.gem) p.gems = D.WRAP.gems; if (i === W.ticket) p.tickets = D.WRAP.tickets;
        const got = pay(G, p); ev(G, 'pop', { i, got });
        if (W.popped.length < D.WRAP.size) return { got };
        const all = pay(G, D.WRAP.done, 'wrap'); newSheet(G); G.wrap.at = G.now + D.WRAP.wait * 1000; played(G, 'sheets'); return { got, all };
    },
    chestStart(G, { i }) { const c = G.chests[i]; if (!c || c.at) return no('none'); if (G.chests.some((x) => x.at > G.now)) return no('busy'); c.at = G.now + D.CHESTS[c.k].min * MIN; ev(G, 'lock', { i }); },
    chestSkip(G, { i }) { const c = G.chests[i]; if (!c || !c.at || c.at <= G.now) return no('none'); if (!take(G, 'gems', chestSkip(G, i))) return no('gems'); c.at = G.now; return CMD.chestOpen(G, { i }); },
    chestOpen(G, { i }) {
        const c = G.chests[i]; if (!c || !c.at) return no('none'); if (G.now < c.at) return no('wait'); const T = D.CHESTS[c.k];
        G.chests.splice(i, 1); const caps = T.caps < 1 ? +(G.rng() < T.caps) : T.caps;
        const got = pay(G, { coins: T.coins * G.rng.range(0.8, 1.3), gems: T.gems, tickets: T.tickets, caps }, 'chests'); bump(G, 'chests'); claimed(G); return { got, k: c.k };
    },
    capsule(G, { n = 1, gems }) {
        if (!has(G, 'caps')) return no('locked'); n = n === 10 ? 10 : 1;
        if (gems) { if (!take(G, 'gems', n * D.CAP_GEMS * (n === 10 ? 0.9 : 1))) return no('gems'); } else if (!take(G, 'caps', n)) return no('caps');
        const got = Array.from({ length: n }, () => pullOne(G)); addXp(G, D.XP.play * n); progress(G); ev(G, 'sticker', { got }); return { got };
    },
    set(G, { i }) { if (!D.SETS[i] || G.sets[i] || !setDone(G, i)) return no('wait'); G.sets[i] = true; const got = pay(G, D.SET_PRIZE, 'album'); claimed(G); return { got }; },
    quest(G, { i }) { const q = G.quests?.[i]; if (!q || q.done || questN(G, q) < questGoal(q).goal) return no('wait'); q.done = true; const got = pay(G, D.QUEST_PRIZE, 'quests'); bump(G, 'quests'); bump(G, 'claims'); addXp(G, D.XP.quest); progress(G); return { got }; },
    questAll(G) { if (!G.quests || G.questsAll || !G.quests.every((q) => q.done)) return no('wait'); G.questsAll = true; const got = pay(G, D.QUEST_ALL, 'quests'); claimed(G); return { got }; },
    pass(G, { gold }) { const k = gold ? 'paid' : 'free'; if (!has(G, 'pass') || (gold && !G.pass.gold) || G.pass[k] >= passTier(G).tier) return no('wait'); const i = G.pass[k]++, got = pay(G, D.PASS[i][gold ? 'gold' : 'free'], 'pass'); bump(G, 'claims'); progress(G); return { got, i }; },
    goldPass(G) { if (!has(G, 'pass') || G.pass.gold) return no('done'); if (!take(G, 'gems', D.PASS_GEMS)) return no('gems'); G.pass.gold = true; ev(G, 'gold'); },
    piggy(G) {
        if (!has(G, 'piggy') || G.piggy < piggyCap(G) * 0.999) return no('wait'); const n = G.piggy; G.piggy = 0;
        G.coins += n; G.run += n; G.life += n; G.gems += D.PIGGY.gems; const got = { coins: n, gems: D.PIGGY.gems }; ev(G, 'prize', { src: 'piggy', got }); bump(G, 'piggies'); claimed(G); return { got };
    },
    code(G, { guess }) {
        const C = G.code; if (!C || C.done) return no('done');
        if (!Array.isArray(guess) || guess.length !== D.CODE.len || new Set(guess).size !== D.CODE.len || guess.some((x) => !D.CODE.syms[x])) return no('none');
        const marks = guess.map((g, i) => (C.secret[i] === g ? 2 : C.secret.includes(g) ? 1 : 0)); C.tries.push({ guess: [...guess], marks });
        C.won = marks.every((m) => m === 2); C.done = C.won || C.tries.length >= D.CODE.tries; if (!C.done) return { marks };
        const got = pay(G, C.won ? D.CODE.prize : D.CODE.sorry, 'code'); if (C.won) bump(G, 'codes'); played(G, 'codeDays'); return { marks, won: C.won, got };
    },
    league(G) { const L = G.last; if (!L) return no('none'); G.last = null; const got = pay(G, D.LEAGUE_PRIZE[Math.min(D.LEAGUE_PRIZE.length - 1, L.place)], 'league', 1 + L.tier * 0.5); claimed(G); return { got, ...L }; },
    ad(G, { what, i }) {
        if (what === 'offline') { if (!G.offline) return no('none'); G.offline.coins *= 2; bump(G, 'ads'); return CMD.offline(G); }
        if (!has(G, 'ads')) return no('locked');
        if (what === 'chest') { const c = G.chests[i]; if (!c || c.at <= G.now) return no('none'); c.at = Math.max(G.now, c.at - D.AD.chest * MIN); }
        else { if (G.boost - G.now > (D.AD.max - 20) * 1000) return no('full'); pay(G, { boost: D.AD.boost }, 'ads'); }
        bump(G, 'ads'); addXp(G, D.XP.claim);
    },
    offline(G) { const o = G.offline; if (!o) return no('none'); G.offline = null; G.coins += o.coins; G.run += o.coins; G.life += o.coins; const got = { coins: o.coins }; ev(G, 'prize', { src: 'offline', got }); claimed(G); return { got }; },
    offer(G) {
        if (!has(G, 'offer')) return no('locked'); if (G.offer.bought) return no('done'); const c = offerCost(G), k = c.gems ? 'gems' : 'coins'; if (!take(G, k, c[k])) return no(k);
        G.offer.bought = true; const got = pay(G, offerNow(G).prize, 'offer'); bump(G, 'offers'); addXp(G, D.XP.claim); return { got };
    },
    balloon(G) { if (!G.balloon.until || G.now > G.balloon.until) return no('none'); nextBalloon(G); const got = pay(G, table(G, D.BALLOONS), 'balloon'); bump(G, 'balloons'); claimed(G); return { got }; },
    trophy(G, { id }) { const t = D.TROPHIES.find((x) => x.stat === id), n = G.trophies[id] || 0; if (!t || n >= trophyTier(G, t)) return no('wait'); G.trophies[id] = n + 1; const got = pay(G, { gems: D.TROPHY_GEMS[n] }, 'trophies'); claimed(G); return { got }; },
    hook(G, { id }) { if (!D.FEATURE[id] || !has(G, id) || G.hooks[id]) return no('done'); G.hooks[id] = true; return { got: pay(G, { gems: 1 }, 'hooks') }; },
    rate(G) { if (G.rated) return no('done'); G.rated = true; return { got: pay(G, { gems: D.RATE_GEMS }, 'rate') }; },
    claimAll(G) {
        if (!has(G, 'claimall')) return no('locked'); let n = 0; const got = {}, ids = [];
        for (let guard = 0; guard < 500; guard++) {                  // capsules are left alone: opening them is the fun part
            const c = claims(G).find((x) => x.cmd.t !== 'capsule' && (x.cmd.t !== 'chestStart' || !ids.includes('lock'))); if (!c) break;
            const r = CMD[c.cmd.t](G, c.cmd); if (r && r.ok === false) break;
            if (c.cmd.t === 'chestStart') { ids.push('lock'); continue; }
            n++; if (!ids.includes(c.id)) ids.push(c.id);
            if (r?.got && !Array.isArray(r.got)) for (const k in r.got) got[k] = (got[k] || 0) + r.got[k];
        }
        if (n) ev(G, 'claimAll', { n, got }); return n ? { n, got, ids } : no('none');
    },
    reinstall(G) {
        if (!has(G, 'reinstall')) return no('locked'); const n = loyalGain(G); if (!n) return no('coins');
        G.loyalty += n; G.coins = 0; G.run = 0; G.piggy = 0; G.tapLv = 1; G.machines = G.machines.map(() => 0); G.energy = D.ENERGY.max; G.offline = null;
        bump(G, 'reinstalls'); pay(G, { tickets: 10, gems: 20 }); ev(G, 'reinstall', { n }); return { n };
    },
};
export function act(G, cmd, clock) {
    if (clock) clockIn(G, clock);
    const f = Object.hasOwn(CMD, cmd.t) && CMD[cmd.t]; if (!f) return no('unknown');
    const r = f(G, cmd) || {};
    if (r.ok === false) { if (cmd.t !== 'tap') ev(G, 'no', { why: r.why, t: cmd.t }); return r; }
    return { ok: true, ...r };
}

export function serialize(G) { const { rng, events, ...rest } = G; return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() })); }
export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = JSON.parse(JSON.stringify(d)), fresh = newGame(1, { now: d.now, tz: d.tz });
    const G = { ...fresh, ...rest, stats: { ...fresh.stats, ...rest.stats }, events: [] };
    G.rng = makeRng(0); G.rng.setState(rngState);
    while (G.machines.length < D.MACHINES.length) G.machines.push(0);
    return G;
}
