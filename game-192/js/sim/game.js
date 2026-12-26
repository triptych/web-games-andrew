// Commands. Everything the player, the tests and the bot can do goes through act(G, cmd) and is listed by legal(G).

import { makeRng } from '../../../lib/core/rng.js';
import { ROOMS, ROOM_IDS, EDGES, EDGE, LINKS, SHAFTS, side, hops } from './data/ship.js';
import { SYS, KINDS, NIGHTS, UPGRADES, LEVELS, LIVES, PAWS, CRATE_HP, CAR_HP, LAST_NIGHT, PAR, longNight } from './data/rules.js';
import { other, has, unlocked, sysCost, sysCd, resetShip, barrier, isOpen, visible, threat, threatsIn, emit, hurt, stun, shove, burn, catReach, botReach, broken, dropTo, doorMax, held, holdMax } from './core.js';
import { endTurn, spawn } from './turn.js';

const no = (why) => ({ ok: false, why });

export function newGame(seed = 1, { mode = 'story', level = 'steady' } = {}) {
    const L = LEVELS[level];
    const G = {
        v: 1, seed, mode, level, rng: makeRng(seed, { hashSeed: true }),
        night: 1, phase: 'day', turn: 0, len: 0, over: false, dock: false, extraHp: L.hp,
        power: 0, maxPower: 0, maxPaws: PAWS, vit: L.vitals, vitMax: L.vitals, scrap: mode === 'long' ? 8 : 0, up: {},
        cat: { state: mode === 'long' ? 'home' : 'none', room: 'med', lives: LIVES, trust: mode === 'long' ? 5 : 0, paws: 0, care: null, cared: false, napped: false },
        bots: [], th: [], queue: [], nid: 1, resist: [], fed: 0, mercy: 0, dmgBy: {}, heard: [], loose: [],
        tally: {}, stats: { killed: 0, ejected: 0, wounds: 0, retries: 0, turns: 0, nights: 0 }, report: null,
        check: null, hist: [], events: [],
    };
    resetShip(G);
    return G;
}

// ------------------------------------------------------------------ what can be done
const ready = (G, room, s) => !G.cd[`${room}.${s}`] && !G.rooms[room].off;
/** Every command open to the player right now. */
export function legal(G) {
    if (G.phase !== 'night' || G.over) return [];
    const L = [{ t: 'end' }], P = G.power;
    const add = (c) => L.push(c);
    for (const e of EDGES) {
        if (e.kind === 'shaft' || e.kind === 'grille') continue;
        const d = G.doors[e.id]; if (d.hp <= 0) continue;
        if (d.shut) add({ t: 'door', e: e.id }); else if (P >= 1 && (e.shut || held(G) < holdMax(G))) add({ t: 'door', e: e.id });
    }
    for (const room of ROOM_IDS) for (const s of ROOMS[room].sys) {
        if (!unlocked(G, s) || P < sysCost(G, s) || !ready(G, room, s)) continue;
        if (s === 'turret') { if (G.ammo[room] > 0) for (const t of targets(G, room)) add({ t: 'turret', room, id: t.id }); }
        else if (s === 'grav') { if (threatsIn(G, room).some((t) => visible(G, t))) for (const l of LINKS[room]) if (isOpen(G, l.e)) add({ t: 'grav', room, to: l.to }); }
        else if (catStops(G, room, s)) continue;
        else add({ t: 'sys', room, s });
    }
    if (unlocked(G, 'lure') && P >= 1 && !G.cd.lure) for (const room of ROOM_IDS) if (room !== 'med' && hearers(G, room).length) add({ t: 'lure', room });
    if (unlocked(G, 'lift')) for (const s in SHAFTS) if (P >= 1 && !G.cd['lift.' + s] && G.cars[s].hp > 0) for (let i = 0; i < 4; i++) if (i !== G.cars[s].at) add({ t: 'lift', shaft: s, at: i });
    if (P >= 1) G.bots.forEach((b, i) => { if (!b.out) for (const room in botReach(G, b)) if (room !== b.room || broken(G, room).length) add({ t: 'bot', i, room }); });
    if (threatsIn(G, 'med').length && !G.cd.defib && G.carts > 0) add({ t: 'defib' });
    const c = G.cat;
    if (c.state === 'home' && c.paws > 0) {
        for (const room in catReach(G)) add({ t: 'cat', room });
        if (G.th.some((t) => hops(t.room, c.room) === 1)) add({ t: 'yowl' });
        if (c.trust >= 2 && G.rooms[c.room].crates > 0) {
            for (const { e, to } of LINKS[c.room]) if (e.kind === 'door' && !G.doors[e.id].crate) add({ t: 'push', to });
            if (dropTo(G, c.room)) add({ t: 'drop' });
        }
        if (c.trust >= 3 && (unlocked(G, 'lift') || G.night >= 5)) for (const s in SHAFTS) if (SHAFTS[s].rooms.includes(c.room) && !G.cd['lift.' + s] && G.cars[s].hp > 0) for (let i = 0; i < 4; i++) if (i !== G.cars[s].at) add({ t: 'ride', shaft: s, at: i });
        if (c.trust >= 4 && G.th.some((t) => t.kind === 'skit' && hops(t.room, c.room) <= 1 && t.stun === 0)) add({ t: 'hiss' });
        if (c.trust >= 5 && c.room === 'med' && !c.napped && G.vit < G.vitMax) add({ t: 'nap' });
    }
    return L;
}
/** Nothing that would hurt the cat is allowed to happen to the cat. */
export const catStops = (G, room, s) => G.cat.room === room && (G.cat.state === 'home' || G.cat.state === 'lost') && s !== 'water' && s !== 'turret';
export function targets(G, room) { return G.th.filter((t) => visible(G, t) && (t.room === room || LINKS[room].some((l) => l.to === t.room && isOpen(G, l.e)))); }
export const hearers = (G, room) => G.th.filter((t) => t.room !== room && hops(t.room, room) <= (has(G, 'voice') ? 4 : 3) && !(t.kind === 'stow' && G.heard.includes(room)));
const same = (a, b) => Object.keys({ ...a, ...b }).every((k) => a[k] === b[k]);

// ------------------------------------------------------------------ doing it
/** Do a command. The player's door in: keeps undo history. */
export function act(G, c) {
    if (c.t === 'undo') return undo(G);
    if (G.phase !== 'night') return day(G, c);
    if (G.over) return no('The night is over.');
    if (!legal(G).some((l) => same(l, c))) return no('That can’t be done now.');
    if (c.t === 'end') { G.hist = []; G.stats.turns++; endTurn(G); if (G.over) dawn(G); return { ok: true }; }
    G.hist.push(JSON.stringify(plain(G))); if (G.hist.length > 40) G.hist.shift();
    apply(G, c);
    if (G.over) dawn(G);
    return { ok: true };
}
function plain(G) { const { events, hist, check, rng, ...rest } = G; return { ...rest, rngState: rng ? rng.state() : G.rngState }; }
export function undo(G) {
    if (!G.hist.length) return no('Nothing to take back.');
    const d = JSON.parse(G.hist.pop()), rs = d.rngState; delete d.rngState;
    Object.assign(G, d); G.rng.setState(rs);
    emit(G, 'undo', {});
    return { ok: true };
}

/** The effect of a command already known to be legal. Used raw by the bot on copies. */
export function apply(G, c) {
    const c1 = G.cat;
    if (c.t === 'door') {
        const d = G.doors[c.e]; if (!d.shut) G.power -= 1;
        d.shut = !d.shut; d.jam = 0; emit(G, 'door', { e: c.e, shut: d.shut });
    } else if (c.t === 'sys') system(G, c.room, c.s);
    else if (c.t === 'turret') {
        const t = threat(G, c.id); G.power -= 1; G.ammo[c.room]--; G.cd[`${c.room}.turret`] = 1;
        emit(G, 'shot', { room: c.room, to: t.room, id: t.id }); hurt(G, t, 2, 'shot');
    } else if (c.t === 'grav') {
        G.power -= 1; G.cd[`${c.room}.grav`] = sysCd(G, 'grav'); const e = LINKS[c.room].find((l) => l.to === c.to).e;
        emit(G, 'sys', { room: c.room, s: 'grav', to: c.to });
        for (const t of threatsIn(G, c.room)) shove(G, t, e, c.to);
    } else if (c.t === 'lure') {
        G.power -= 1; G.cd.lure = sysCd(G, 'lure'); emit(G, 'lure', { room: c.room });
        draw(G, hearers(G, c.room), c.room); if (!G.heard.includes(c.room)) G.heard.push(c.room);
    } else if (c.t === 'lift' || c.t === 'ride') {
        if (c.t === 'lift') G.power -= 1; else c1.paws--;
        const car = G.cars[c.shaft], from = car.at, room = SHAFTS[c.shaft].rooms[c.at];
        car.at = c.at; G.cd['lift.' + c.shaft] = 1; emit(G, 'lift', { shaft: c.shaft, from, to: c.at, room, cat: c.t === 'ride' });
        for (const t of threatsIn(G, room)) hurt(G, t, 2, 'crush');
    } else if (c.t === 'bot') {
        G.power -= 1; const b = G.bots[c.i], from = b.room; b.room = c.room; emit(G, 'bot', { i: c.i, from, to: c.room });
        for (const x of broken(G, c.room)) {
            if (x === c.room) G.rooms[x].off = 0; else { const e = EDGE[x]; if (e.kind === 'shaft') G.cars[e.shaft].hp = CAR_HP; else { G.doors[x].hp = doorMax(G, e); if (e.kind === 'grille') G.doors[x].shut = true; } }
            emit(G, 'mend', { what: x, room: c.room });
        }
    } else if (c.t === 'defib') {
        G.carts--; emit(G, 'defib', {});
        for (const t of threatsIn(G, 'med')) {
            const back = LINKS.med.find((l) => l.to === t.prev) || LINKS.med[0];
            hurt(G, t, 1, 'shock'); if (t.hp > 0) { shove(G, t, back.e, back.to); stun(G, t, 1); }
        }
    } else if (c.t === 'cat') { const from = c1.room; c1.paws--; c1.room = c.room; emit(G, 'cat', { from, to: c.room }); }
    else if (c.t === 'yowl') { c1.paws--; emit(G, 'yowl', { room: c1.room }); draw(G, G.th.filter((t) => hops(t.room, c1.room) === 1), c1.room); }
    else if (c.t === 'push') {
        c1.paws--; G.rooms[c1.room].crates--; const e = LINKS[c1.room].find((l) => l.to === c.to).e;
        G.doors[e.id].crate = CRATE_HP; emit(G, 'push', { room: c1.room, e: e.id });
    } else if (c.t === 'drop') {
        const d = dropTo(G, c1.room); c1.paws--; G.rooms[c1.room].crates--; G.rooms[d.room].crates++;
        emit(G, 'drop', { from: c1.room, room: d.room, shaft: d.shaft });
        const t = threatsIn(G, d.room)[0]; if (t) hurt(G, t, 3, 'crush');
    } else if (c.t === 'hiss') { c1.paws--; emit(G, 'hiss', { room: c1.room }); for (const t of G.th) if (t.kind === 'skit' && hops(t.room, c1.room) <= 1) stun(G, t, 1); }
    else if (c.t === 'nap') { c1.paws--; c1.napped = true; G.vit++; emit(G, 'nap', { vit: G.vit }); }
    if (!G.th.length && !G.queue.length && c1.state !== 'lost') { G.tally.early = 1; G.over = true; emit(G, 'dawn', { early: true }); }
}
function draw(G, list, room) { for (const t of list) { t.lure = room; t.lureT = 1; emit(G, 'heard', { id: t.id, room }); } }

function system(G, room, s) {
    const R = G.rooms[room], here = threatsIn(G, room);
    G.power -= sysCost(G, s); G.cd[`${room}.${s}`] = sysCd(G, s);
    emit(G, 'sys', { room, s, wet: R.wet > 0 });
    if (s === 'steam') for (const t of here) {
        const back = t.prev && LINKS[room].find((l) => l.to === t.prev), free = back && isOpen(G, back.e) && !KINDS[t.kind].heavy;
        hurt(G, t, 1 + (has(G, 'boiler') ? 1 : 0) + (free || KINDS[t.kind].heavy ? 0 : 1), 'heat');
        if (t.hp > 0 && free) { shove(G, t, back.e, back.to); t.prev = null; }
    } else if (s === 'water') {
        R.wet = 3 + (has(G, 'pumps') ? 1 : 0); if (R.fire) { R.fire = 0; emit(G, 'fireout', { room }); }
        if (room === 'hydro' && !here.length) { R.vine = 1; emit(G, 'vine', { room }); }
    } else if (s === 'arc') for (const t of here) { hurt(G, t, (R.wet ? 3 : 1) + (has(G, 'coils') ? 1 : 0), 'shock'); if (R.wet) stun(G, t, 1); }
    else if (s === 'cryo') for (const t of here) { stun(G, t, R.wet ? 2 : 1); t.shown = 1; if (R.wet) t.brittle = 1; }
    else if (s === 'flame') { for (const t of here) hurt(G, t, 3, 'heat'); burn(G, room, 2); }
    else if (s === 'airlock') R.armed = 1;
}

// ------------------------------------------------------------------ days and nights
export const nightSpec = (G, n = G.night) => (G.mode === 'long' ? longNight(n, makeRng((G.seed * 131 + n * 7919) | 0, { hashSeed: true })) : NIGHTS[n]);

/** Commands of the day: buy, care for the cat, begin the night; retry after dying. */
function day(G, c) {
    if (c.t === 'retry' && G.phase === 'dead') {
        const keep = G.check, r = G.stats.retries + 1, m = Math.min(3, G.mercy + 1), H = deserialize(JSON.parse(keep));
        for (const k in G) delete G[k];
        Object.assign(G, H); G.check = keep; G.stats.retries = r; G.vit = Math.max(G.vit, 2); G.mercy = m;
        begin(G); return { ok: true };
    }
    if (G.phase !== 'day') return no('Not now.');
    if (c.t === 'buy') {
        const U = UPGRADES[c.id]; if (!U || G.up[c.id]) return no('You have that.');
        if (!offered(G, c.id)) return no('That part of the ship is still dead.');
        if (G.scrap < U.cost) return no(`That takes ${U.cost} scrap.`);
        G.scrap -= U.cost; G.up[c.id] = 1; if (c.id === 'drip') { G.vitMax++; G.vit++; }
        emit(G, 'buy', { id: c.id }); return { ok: true };
    }
    if (c.t === 'care') {
        const k = G.cat; if (k.state !== 'home' || k.cared || !['feed', 'play', 'rest'].includes(c.k)) return no('He is asleep.');
        k.cared = true; k.care = c.k; k.trust = Math.min(5, k.trust + 1); if (c.k === 'rest') G.vit = Math.min(G.vitMax, G.vit + 1);
        emit(G, 'care', { k: c.k, trust: k.trust }); return { ok: true };
    }
    if (c.t === 'begin') { G.check = JSON.stringify(serialize({ ...G, check: null })); begin(G); return { ok: true }; }
    return no('Not now.');
}
export const offered = (G, id) => { const n = UPGRADES[id].needs; return !n || (n === 'cat' ? G.cat.state === 'home' : unlocked(G, n)); };

function begin(G) {
    const N = nightSpec(G);
    resetShip(G);
    Object.assign(G, { phase: 'night', over: false, turn: 1, len: N.len, dock: !!N.dock, th: [], heard: [], dmgBy: {}, hist: [], events: [], tally: { hurt: 0, cat: 0, drove: 0, early: 0, found: 0 }, carts: has(G, 'cart') ? 2 : 1 });
    G.maxPower = N.power + (has(G, 'tap') ? 1 : 0) + LEVELS[G.level].power + Math.max(0, G.mercy - 1); G.power = G.maxPower;
    const list = N.spawn.map(([n, k, room, o]) => [n, k, room, { ...(o || {}), ...(k === 'stow' && G.fed ? { hp: (o?.hp ?? KINDS.stow.hp) + G.fed } : {}) }]);
    G.loose.forEach((k, i) => list.push([2 + i, k, ['engine', 'port', 'bridge', 'cargo', 'pods'][i], {}]));
    G.queue = list.filter((q) => q[0] > 1);
    G.bots = unlocked(G, 'bot') ? [{ room: 'shop', out: 0 }] : [];
    const c = G.cat; G.maxPaws = PAWS + (c.care === 'play' ? 1 : 0); c.paws = c.state === 'home' ? G.maxPaws : 0; c.napped = false; c.room = 'med';
    if (G.mode === 'story' && G.night === 3 && c.state !== 'home') { c.state = 'lost'; c.room = 'quarters'; for (const { e } of LINKS.quarters) { G.doors[e.id].shut = true; G.doors[e.id].jam = 1; } }
    emit(G, 'night', { night: G.night });
    for (const q of list.filter((x) => x[0] === 1)) spawn(G, q[1], q[2], q[3]);
}

function dawn(G) {
    const T = G.tally, c = G.cat, lines = [[`Night ${G.night} survived`, PAR]];
    if (!T.hurt) lines.push(['Not a scratch', 1]);
    if (T.drove) lines.push(['Drove off the Stowaway', 1]);
    if (T.early) lines.push(['All quiet before dawn', 1]);
    if (T.found) lines.push(['Brought Bosun in', 2]);
    if (c.state === 'lost' || c.state === 'vents') { c.state = 'home'; c.trust = 1; lines.push(['Bosun found his own way', 0]); }
    const got = lines.reduce((a, l) => a + l[1], 0); G.scrap += got;
    // what was not dealt with is still aboard: it comes back early tomorrow, and the Stowaway comes back fed
    const alive = G.th.concat(G.queue.map((q) => ({ kind: q[1] })));
    G.fed = alive.some((t) => t.kind === 'stow') ? 2 : 0;
    G.loose = G.th.filter((t) => t.kind !== 'stow' && t.kind !== 'queen').slice(0, G.mode === 'long' ? 5 : 3).map((t) => t.kind);
    let learned = null;
    if (G.night > 1 || G.mode === 'long') { const top = Object.entries(G.dmgBy).sort((a, b) => b[1] - a[1])[0]; if (top && top[1] >= 3) learned = top[0]; }
    G.resist = learned ? [learned] : [];
    G.report = { loose: G.loose, fed: G.fed, night: G.night, lines, got, learned, wounds: T.hurt };
    G.stats.nights = Math.max(G.stats.nights, G.night);
    G.th = []; G.queue = []; G.hist = []; c.care = null; c.cared = false; c.room = 'med';
    if (G.mode === 'story' && G.night >= LAST_NIGHT) { G.phase = 'won'; emit(G, 'won', {}); return; }
    G.night++; G.mercy = 0; if (G.mode !== 'long' || G.night % 2) G.vit = Math.min(G.vitMax, G.vit + 1); G.phase = 'day'; resetShip(G);
    emit(G, 'day', { night: G.night, learned });
}

// ------------------------------------------------------------------ saves
export function serialize(G) { return JSON.parse(JSON.stringify({ ...plain(G), check: G.check })); }
export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = JSON.parse(JSON.stringify(d));
    const G = { ...rest, rng: makeRng(0), events: [], hist: [] };
    G.rng.setState(rngState);
    return G;
}
export { SYS, KINDS, ROOMS, side, other, barrier, isOpen, visible };
