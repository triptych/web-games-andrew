// The word board: placing tiles, checking a play and scoring it. Pure.
//
// G.board  N×N array of '' or an uppercase letter (committed tiles)
// G.gold   N×N array of 0/1: the committed tile there is golden
// G.pending [{ r, c, t: { id, l, g } }]: tiles placed this turn, not yet played
//
// The same validator serves the player's Play button, the bot's move search and the hint.

import { N, CENTER, VALUES, PREMIUM, BINGO, GOLD_VALUE } from '../config.js';
import { isWord } from './dict.js';

export const idx = (r, c) => r * N + c;
export const inside = (r, c) => r >= 0 && c >= 0 && r < N && c < N;

/** Letter at (r, c), counting pending tiles. */
function letterAt(G, r, c, pend) {
    if (!inside(r, c)) return '';
    const p = pend.get(idx(r, c));
    return p ? p.l : G.board[idx(r, c)];
}

export function boardEmpty(G) { return G.board.every((x) => !x); }
export function tileCount(G) { return G.board.reduce((n, x) => n + (x ? 1 : 0), 0); }

/** Read the word through (r, c) along (dr, dc). Returns { word, cells } (cells as [r, c]). */
function wordThrough(G, r, c, dr, dc, pend) {
    while (letterAt(G, r - dr, c - dc, pend)) { r -= dr; c -= dc; }
    let word = '';
    const cells = [];
    while (letterAt(G, r, c, pend)) { word += letterAt(G, r, c, pend); cells.push([r, c]); r += dr; c += dc; }
    return { word, cells };
}

/**
 * Check a set of placements [{ r, c, t }] against the board. Returns
 * { ok: true, words: [{ word, cells, score }], score, main } or { ok: false, reason, bad? }.
 */
export function evaluate(G, placements) {
    if (!placements.length) return { ok: false, reason: 'Place some tiles on the board first.' };
    const pend = new Map();
    for (const p of placements) {
        if (!inside(p.r, p.c) || G.board[idx(p.r, p.c)] || pend.has(idx(p.r, p.c))) return { ok: false, reason: 'Two tiles cannot share a square.' };
        pend.set(idx(p.r, p.c), { l: p.t.l, g: p.t.g });
    }
    const rows = new Set(placements.map((p) => p.r)), cols = new Set(placements.map((p) => p.c));
    if (rows.size > 1 && cols.size > 1) return { ok: false, reason: 'Tiles must go in one straight line, across or down.' };

    // direction of the main word
    let dr = 0, dc = 1;
    if (placements.length > 1) { if (cols.size === 1) { dr = 1; dc = 0; } } else {
        const { r, c } = placements[0];
        const across = letterAt(G, r, c - 1, pend) || letterAt(G, r, c + 1, pend);
        const down = letterAt(G, r - 1, c, pend) || letterAt(G, r + 1, c, pend);
        if (!across && down) { dr = 1; dc = 0; }
    }
    // no gaps: every square between the first and last new tile is filled
    const along = placements.map((p) => (dr ? p.r : p.c));
    const lo = Math.min(...along), hi = Math.max(...along);
    const fixed = dr ? placements[0].c : placements[0].r;
    for (let k = lo; k <= hi; k++) {
        const r = dr ? k : fixed, c = dr ? fixed : k;
        if (!letterAt(G, r, c, pend)) return { ok: false, reason: 'There is a gap in your word.' };
    }

    const empty = boardEmpty(G);
    if (empty && !pend.has(idx(CENTER, CENTER))) return { ok: false, reason: 'The first word must cover the centre star.' };

    const words = [];
    const main = wordThrough(G, placements[0].r, placements[0].c, dr, dc, pend);
    if (main.word.length >= 2) words.push(main);
    for (const p of placements) {
        const cross = wordThrough(G, p.r, p.c, dc, dr, pend);
        if (cross.word.length >= 2) words.push(cross);
    }
    if (!words.length) return { ok: false, reason: 'A word needs at least two letters.' };

    if (!empty) {
        // must join what is already there
        let joins = false;
        for (const w of words) for (const [r, c] of w.cells) if (G.board[idx(r, c)]) joins = true;
        if (!joins) return { ok: false, reason: 'Your word must join the words already on the board.' };
    }
    const bad = words.filter((w) => !isWord(w.word)).map((w) => w.word);
    if (bad.length) return { ok: false, reason: `${bad.join(', ')} ${bad.length > 1 ? 'are' : 'is'} not a word I know.`, bad };

    let total = 0;
    for (const w of words) {
        let sum = 0, mul = 1;
        for (const [r, c] of w.cells) {
            const p = pend.get(idx(r, c));
            const g = p ? p.g : G.gold[idx(r, c)];
            let v = g ? GOLD_VALUE : VALUES[letterAt(G, r, c, pend)];
            if (p) {
                const sq = PREMIUM[r][c];
                if (sq === 'l') v *= 2;
                else if (sq === 'L') v *= 3;
                else if (sq === 'D' || sq === '*') mul *= 2;
                else if (sq === 'T') mul *= 3;
            }
            sum += v;
        }
        w.score = sum * mul;
        total += w.score;
    }
    if (placements.length >= 7) total += BINGO;
    return { ok: true, words, score: total, main: main.word.length >= 2 ? main.word : words[0].word };
}

/** Commit placements to the board (after evaluate said ok). */
export function commit(G, placements) {
    for (const p of placements) {
        G.board[idx(p.r, p.c)] = p.t.l;
        G.gold[idx(p.r, p.c)] = p.t.g ? 1 : 0;
    }
}

/** Take tiles for `letters` out of a copy of the rack: returns the tiles used, or null if the rack can't cover them. */
function takeFrom(rack, letters) {
    const pool = rack.slice();
    const used = [];
    for (const l of letters) {
        // prefer a plain tile, keep golden ones for when nothing else will do
        let i = pool.findIndex((t) => t.l === l && !t.g);
        if (i < 0) i = pool.findIndex((t) => t.l === l);
        if (i < 0) return null;
        used.push(pool[i]);
        pool.splice(i, 1);
    }
    return used;
}

/**
 * Every legal way to lay `word` (uppercase) with the rack against the board, best score first.
 * Used by the bot and the hint. The word must be exactly that line segment (nothing touching its ends).
 */
export function placementsFor(G, word, rack = G.rack, limit = Infinity) {
    const out = [];
    const L = word.length;
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
            const er = r + dr * (L - 1), ec = c + dc * (L - 1);
            if (!inside(er, ec)) continue;
            if (inside(r - dr, c - dc) && G.board[idx(r - dr, c - dc)]) continue;
            if (inside(er + dr, ec + dc) && G.board[idx(er + dr, ec + dc)]) continue;
            const need = [], cells = [];
            let fits = true;
            for (let k = 0; k < L; k++) {
                const rr = r + dr * k, cc = c + dc * k;
                const b = G.board[idx(rr, cc)];
                if (b) { if (b !== word[k]) { fits = false; break; } } else { need.push(word[k]); cells.push([rr, cc]); }
            }
            if (!fits || !need.length) continue;
            const tiles = takeFrom(rack, need);
            if (!tiles) continue;
            const placements = cells.map(([rr, cc], i) => ({ r: rr, c: cc, t: tiles[i] }));
            const ev = evaluate(G, placements);
            if (ev.ok && ev.words.some((w) => w.word === word)) {
                out.push({ placements, score: ev.score, words: ev.words.map((w) => w.word) });
                if (out.length >= limit) return out;
            }
        }
    }
    out.sort((a, b) => b.score - a.score);
    return out;
}

/** Can the rack alone (no board letters) spell word? */
export function rackCovers(rack, word) { return !!takeFrom(rack, word.split('')); }
