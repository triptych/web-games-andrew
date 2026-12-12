// One More Spin — the simulation. Pure: no DOM, no renderer, no Math.random, no clock.
// Turn-based: every player action is a command to act(G, cmd); it resolves at once and pushes G.events, which the
// view plays back (the reels spin on screen after the sim already knows where they stop).
//
// Commands: { t: 'spin' } · { t: 'bet', n } · { t: 'hold', reel } · { t: 'collect' } · { t: 'gamble', call }
//           { t: 'read' } (close a memory) · { t: 'choose', c: 'walk' | 'spin' } (the final choice)
// Phases:   idle → (spin) → pending (a win: collect or gamble) → idle … memory (a story page) … final … over

import {
    SYMBOLS, PAIR_PAY, STRIP, STRIP_SEED, REELS, ROWS, LINES, BETS, START_COINS, RESCUE, HOLD, GAMBLE, CURSE,
    UNREST, HAUNTS, MEMORY_COST, FINAL,
} from '../config.js';
import { makeRng, hash3 } from '../rng.js';

// ------------------------------------------------------------------ the strips (the same in every game)
function buildStrip(r) {
    const list = [];
    for (const [id, n] of Object.entries(STRIP)) for (let i = 0; i < n; i++) list.push(id);
    const rng = makeRng(STRIP_SEED + r * 101);
    for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
}
export const STRIPS = Array.from({ length: REELS }, (_, r) => buildStrip(r));
export const STRIP_LEN = STRIPS[0].length;
const mod = (a, n) => ((a % n) + n) % n;

/** The 3×3 window as grid[reel][row] for these stops (stop = the strip index on the middle row). */
export function gridFor(stops) {
    return stops.map((s, r) => [STRIPS[r][mod(s - 1, STRIP_LEN)], STRIPS[r][s], STRIPS[r][mod(s + 1, STRIP_LEN)]]);
}

/** Pay for three symbols on one line: { sym, pay, n } or a curse ({ curse: true }) or null. Ghosts are wild. */
export function linePay(syms) {
    if (syms.every((s) => s === 'skull')) return { curse: true, sym: 'skull', n: 3, pay: 0 };
    if (syms.every((s) => s === 'ghost')) return { sym: 'ghost', n: 3, pay: SYMBOLS.ghost.pay };
    const base = syms.find((s) => s !== 'ghost');
    if (!SYMBOLS[base].pay) return null;
    const same = (s) => s === base || s === 'ghost';
    if (syms.every(same)) return { sym: base, n: 3, pay: SYMBOLS[base].pay };
    const first = syms[0] === 'ghost' ? syms.find((s) => s !== 'ghost') : syms[0];
    if (PAIR_PAY[first] && same(syms[0]) && syms[1] !== undefined && (syms[1] === first || syms[1] === 'ghost')) {
        return { sym: first, n: 2, pay: PAIR_PAY[first] };
    }
    return null;
}

/** The cells (reel*ROWS+row) that the first `lines` paylines cross. */
export function playedCells(lines) {
    const set = new Set();
    for (let i = 0; i < lines; i++) LINES[i].forEach((row, r) => set.add(r * ROWS + row));
    return set;
}

/** Everything a grid is worth at a stake: line wins, curses and letters. Used by the sim and the bot. */
export function evaluate(grid, betIndex) {
    const bet = BETS[betIndex];
    const wins = [];
    let total = 0, curses = 0;
    for (let i = 0; i < bet.lines; i++) {
        const res = linePay(LINES[i].map((row, r) => grid[r][row]));
        if (!res) continue;
        if (res.curse) { curses++; wins.push({ line: i, ...res }); continue; }
        wins.push({ line: i, ...res });
        total += res.pay;
    }
    const cells = playedCells(bet.lines);
    const letters = [];
    for (const c of cells) if (grid[Math.floor(c / ROWS)][c % ROWS] === 'letter') letters.push(c);
    return { wins, total, curses, letters };
}

// ------------------------------------------------------------------ a new game
export function newGame(seed = 1) {
    const s = Math.floor(hash3(seed, 171, 7) * 4294967296) >>> 0;
    const rng = makeRng(s);
    const G = {
        v: 1,
        seed,
        rng,
        coins: START_COINS,
        bet: 1,
        stops: Array.from({ length: REELS }, () => rng.int(0, STRIP_LEN - 1)),
        holds: [false, false, false],
        holdOffered: false,
        phase: 'idle',
        pending: 0,
        last: null,               // the last spin: { grid, wins, total, letters, haunt, possessReel }
        letters: 0,               // toward the next memory
        memory: 0,                // memories seen (0..8)
        memReady: false,
        unrest: 0,
        haunt: null,              // { kind, reel } armed for the next spin
        bound: 0,                 // times the player chose one more spin at the end
        ending: null,
        over: false,
        stats: { spins: 0, wins: 0, won: 0, biggest: 0, gambles: 0, gamblesWon: 0, collected: 0, rescues: 0, hauntings: 0, curses: 0, letters: 0, staked: 0 },
        events: [],
    };
    G.last = { grid: gridFor(G.stops), wins: [], total: 0, letters: [], haunt: null, possessReel: -1 };
    return G;
}

export const lettersNeeded = (G) => (G.memory < MEMORY_COST.length ? MEMORY_COST[G.memory] : FINAL.again);

/** Push an event with a snapshot of the counters as they stand at that moment. The view plays a spin back over a
 *  few seconds, and the HUD shows each event's snapshot as it plays instead of jumping to the end state. */
function emit(G, e) {
    e.s = { coins: G.coins, unrest: G.unrest, letters: G.letters, memory: G.memory, need: lettersNeeded(G), bet: G.bet };
    G.events.push(e);
}

function armHaunt(G) {
    let total = 0;
    for (const h of Object.values(HAUNTS)) total += h.weight;
    let x = G.rng() * total, kind = 'possess';
    for (const [k, h] of Object.entries(HAUNTS)) { x -= h.weight; if (x < 0) { kind = k; break; } }
    G.haunt = { kind, reel: G.rng.int(0, REELS - 1) };
    G.unrest = UNREST.after;
    G.holdOffered = false;
    G.holds = [false, false, false];
    emit(G, { type: 'haunt', kind, reel: G.haunt.reel });
}

function checkMemory(G) {
    if (!G.memReady && G.letters >= lettersNeeded(G)) G.memReady = true;
}

/** Between actions: open a memory or the final choice, bail the player out when broke, keep the stake affordable. */
function settle(G) {
    if (G.phase !== 'idle' || G.over) return;
    if (G.memReady) {
        G.memReady = false;
        if (G.memory < MEMORY_COST.length) {
            G.letters -= MEMORY_COST[G.memory];
            G.memory++;
            G.phase = 'memory';
            emit(G, { type: 'memory', n: G.memory });
        } else {
            G.letters = 0;
            G.phase = 'final';
            emit(G, { type: 'final', bound: G.bound });
        }
        return;
    }
    if (G.coins < BETS[0].cost) {
        G.coins += RESCUE.coins;
        G.unrest = Math.min(UNREST.max, G.unrest + RESCUE.unrest);
        G.stats.rescues++;
        emit(G, { type: 'rescue', coins: RESCUE.coins });
        if (G.unrest >= UNREST.max && !G.haunt) armHaunt(G);
    }
    if (BETS[G.bet].cost > G.coins) {
        let b = G.bet;
        while (b > 0 && BETS[b].cost > G.coins) b--;
        G.bet = b;
        emit(G, { type: 'bet', n: b, forced: true });
    }
}

function spin(G) {
    const bet = BETS[G.bet];
    if (G.coins < bet.cost) return false;
    G.coins -= bet.cost;
    G.stats.spins++;
    G.stats.staked += bet.cost;
    const haunt = G.haunt;
    G.haunt = null;
    const held = G.holdOffered ? G.holds.slice() : [false, false, false];
    for (let r = 0; r < REELS; r++) if (!held[r]) G.stops[r] = G.rng.int(0, STRIP_LEN - 1);
    G.holds = [false, false, false];
    G.holdOffered = false;
    const grid = gridFor(G.stops);
    let possessReel = -1;
    if (haunt?.kind === 'possess') { possessReel = haunt.reel; grid[possessReel] = ['ghost', 'ghost', 'ghost']; }
    const ev = evaluate(grid, G.bet);
    let total = ev.total * (haunt?.kind === 'storm' ? 2 : 1);

    // unrest: every ordinary spin stirs the captain, more as the story deepens and with skulls and ghosts showing.
    // (Done before the spin event so its snapshot carries it; the curse below adds on top, and both clamp at max.)
    let skulls = 0, ghosts = 0;
    grid.forEach((col, r) => col.forEach((s) => {
        if (s === 'skull') skulls++;
        if (s === 'ghost' && r !== possessReel) ghosts++;
    }));
    if (!haunt) {
        G.unrest = Math.min(UNREST.max, G.unrest + UNREST.perSpin + UNREST.perMemory * G.memory + skulls * UNREST.skull + ghosts * UNREST.ghost);
    }
    emit(G, { type: 'spin', stops: G.stops.slice(), held, grid, haunt: haunt?.kind || null, possessReel, bet: G.bet });

    // the haunting's own toll or gift
    let bonusLetters = 0;
    if (haunt) {
        G.stats.hauntings++;
        const H = HAUNTS[haunt.kind];
        let took = 0;
        if (haunt.kind === 'tithe') {
            took = Math.min(G.coins, Math.max(H.min, Math.floor(G.coins * H.take)));
            G.coins -= took;
        }
        bonusLetters = H.letters || 0;
        emit(G, { type: 'haunted', kind: haunt.kind, took, letters: bonusLetters, reel: possessReel });
    }

    // curses: three skulls on a played line
    if (ev.curses) {
        const took = Math.min(G.coins, Math.max(CURSE.min, Math.floor(G.coins * CURSE.take)) * ev.curses);
        G.coins -= took;
        G.unrest = Math.min(UNREST.max, G.unrest + CURSE.unrest * ev.curses);
        G.stats.curses += ev.curses;
        emit(G, { type: 'curse', took, lines: ev.wins.filter((w) => w.curse).map((w) => w.line) });
    }

    // letters
    const nLetters = ev.letters.length + bonusLetters;
    if (nLetters) {
        G.letters += nLetters;
        G.stats.letters += nLetters;
        emit(G, { type: 'letters', n: nLetters, cells: ev.letters, total: G.letters, need: lettersNeeded(G) });
        checkMemory(G);
    }

    G.last = { grid, wins: ev.wins, total, letters: ev.letters, haunt: haunt?.kind || null, possessReel };
    if (total > 0) {
        G.stats.wins++;
        G.stats.biggest = Math.max(G.stats.biggest, total);
        G.pending = total;
        G.phase = 'pending';
        const big = ev.wins.some((w) => w.sym === 'lantern' || w.sym === 'ghost') || total >= bet.cost * 12;
        emit(G, { type: 'win', total, wins: ev.wins.filter((w) => !w.curse), big, storm: haunt?.kind === 'storm' });
    } else if (!haunt && G.rng() < HOLD.chance) {
        G.holdOffered = true;
        emit(G, { type: 'holds' });
    }
    if (G.unrest >= UNREST.max && !G.haunt) armHaunt(G);
    settle(G);
    return true;
}

function bank(G) {
    G.coins += G.pending;
    G.stats.won += G.pending;
    G.stats.collected++;
    emit(G, { type: 'collect', amount: G.pending });
    G.pending = 0;
    G.phase = 'idle';
}

/** Apply one command. Returns true if it did something. */
export function act(G, cmd) {
    if (G.over || !cmd) return false;
    switch (cmd.t) {
        case 'spin':
            if (G.phase !== 'idle') return false;
            return spin(G);
        case 'bet': {
            const n = cmd.n | 0;
            if (G.phase !== 'idle' || n < 0 || n >= BETS.length || BETS[n].cost > G.coins || n === G.bet) return false;
            G.bet = n;
            emit(G, { type: 'bet', n });
            return true;
        }
        case 'hold': {
            const r = cmd.reel | 0;
            if (G.phase !== 'idle' || !G.holdOffered || r < 0 || r >= REELS) return false;
            if (!G.holds[r] && G.holds.filter(Boolean).length >= HOLD.max) return false;
            G.holds[r] = !G.holds[r];
            emit(G, { type: 'hold', reel: r, on: G.holds[r] });
            return true;
        }
        case 'collect':
            if (G.phase !== 'pending') return false;
            bank(G);
            settle(G);
            return true;
        case 'gamble': {
            if (G.phase !== 'pending') return false;
            const call = cmd.call === 'tails' ? 'tails' : 'heads';
            const flip = G.rng() < 0.5 ? 'heads' : 'tails';
            G.stats.gambles++;
            G.unrest = Math.min(UNREST.max, G.unrest + GAMBLE.unrest);
            if (flip === call) {
                G.pending *= 2;
                G.stats.gamblesWon++;
                emit(G, { type: 'gamble', win: true, call, flip, pending: G.pending });
                if (G.pending >= GAMBLE.cap) bank(G);
            } else {
                emit(G, { type: 'gamble', win: false, call, flip, lost: G.pending });
                G.pending = 0;
                G.phase = 'idle';
            }
            if (G.unrest >= UNREST.max && !G.haunt) armHaunt(G);
            settle(G);
            return true;
        }
        case 'read':
            if (G.phase !== 'memory') return false;
            emit(G, { type: 'read', n: G.memory });
            if (G.memory >= MEMORY_COST.length) {
                G.phase = 'final';
                emit(G, { type: 'final', bound: G.bound });
            } else {
                G.phase = 'idle';
                checkMemory(G);
                settle(G);
            }
            return true;
        case 'choose':
            if (G.phase !== 'final') return false;
            if (cmd.c === 'walk') {
                G.ending = 'free';
                G.over = true;
                G.phase = 'over';
                emit(G, { type: 'ending', ending: 'free' });
                return true;
            }
            G.bound++;
            if (G.bound >= FINAL.boundAt) {
                G.ending = 'bound';
                G.over = true;
                G.phase = 'over';
                emit(G, { type: 'ending', ending: 'bound' });
                return true;
            }
            G.phase = 'idle';
            G.letters = 0;
            emit(G, { type: 'oneMore', bound: G.bound });
            armHaunt(G);
            settle(G);
            return true;
        default:
            return false;
    }
}

export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}
