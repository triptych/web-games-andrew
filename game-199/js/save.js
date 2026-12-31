// Progress, the game in play and the settings. localStorage may be blocked: then nothing is remembered, nothing breaks.

import { readJSON, writeJSON, removeKey, makeSettings } from '../../lib/core/store.js';
import { SAVE_KEY } from './config.js';
import { serialize, deserialize, WALLS } from './sim/game.js';

const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const settings = makeSettings(SAVE_KEY + '.settings', { sfx: 0.8, music: 0.5, calm, tips: true, intro: false, seen: false });      // seen: the trailer has been offered once

const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);
export function loadProgress() {
    const s = readJSON(SAVE_KEY), P = { v: 1, stars: {}, scores: {}, fails: {}, cleared: 0, totalStars: 0, best: 0, bestWall: 0, game: null };
    if (s && s.v === 1) {
        for (let i = 0; i < WALLS.length; i++) {
            const n = Math.min(3, Math.floor(num(s.stars?.[i]))); if (n) P.stars[i] = n;
            if (num(s.scores?.[i])) P.scores[i] = num(s.scores[i]);
            if (num(s.fails?.[i])) P.fails[i] = num(s.fails[i]);
        }
        P.best = num(s.best); P.bestWall = num(s.bestWall); P.game = s.game || null;
    } else P.best = num(Number(readJSON('strikebreak.best', 0)));      // the prototype's only record
    tally(P);
    return P;
}
function tally(P) { const v = Object.values(P.stars); P.cleared = v.length; P.totalStars = v.reduce((a, b) => a + b, 0); }
export const saveProgress = (P) => { tally(P); return writeJSON(SAVE_KEY, P); };
export function eraseProgress() { removeKey(SAVE_KEY); removeKey('strikebreak.best'); }

export function keepGame(P, G) { P.game = G && !G.over ? serialize(G) : null; return saveProgress(P); }
export function takeGame(P) {
    if (!P.game) return null;
    try { return deserialize(P.game); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
/** A wall opens when the one before it is down, or has beaten you three times. */
export const open = (P, i) => i === 0 || !!P.stars[i] || !!P.stars[i - 1] || (P.fails[i - 1] || 0) >= 3;
