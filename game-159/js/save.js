// Saves, settings and the high-score table in localStorage. Every access is guarded: with storage blocked the game still
// plays, it just can't remember anything.

import { SAVE_KEY, SCORES_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.8, music: 0.6, voice: 0.9, touch: 'auto', crt: true, bloom: true, shake: true, gfx: 'high', flash: true };

function read(key) {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; }
}
function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
}

export function loadSettings() {
    const s = read(SETTINGS_KEY);
    return { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) };
}
export function saveSettings(s) { write(SETTINGS_KEY, s); }

export function hasSave() { return !!read(SAVE_KEY)?.data; }
export function saveGame(G) { return !!G && G.mode !== 'over' && write(SAVE_KEY, { savedAt: Date.now(), wave: G.wave, score: G.score, data: serialize(G) }); }
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function saveInfo() { const s = read(SAVE_KEY); return s?.data ? { wave: s.wave, score: s.score } : null; }
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }

// ---------------------------------------------------------------- high scores

/** The arcade's resident champions, so the table is never empty. */
export const DEFAULT_SCORES = [
    { name: 'MEG', score: 250000, wave: 21 }, { name: 'ACE', score: 180000, wave: 17 }, { name: 'ZAP', score: 120000, wave: 14 },
    { name: 'REX', score: 80000, wave: 11 }, { name: 'KIT', score: 52000, wave: 9 }, { name: 'JAX', score: 30000, wave: 7 },
    { name: 'NOA', score: 18000, wave: 5 }, { name: 'LEO', score: 10000, wave: 4 }, { name: 'AVA', score: 5000, wave: 3 }, { name: 'BOB', score: 2000, wave: 2 },
];

export function loadScores() {
    const s = read(SCORES_KEY);
    if (!Array.isArray(s)) return DEFAULT_SCORES.map((x) => ({ ...x }));
    return s.filter((r) => r && typeof r.name === 'string' && Number.isFinite(r.score)).slice(0, 10);
}
export function qualifies(score) {
    if (score <= 0) return false;
    const t = loadScores();
    return t.length < 10 || score > t[t.length - 1].score;
}
/** Insert a score; returns its rank (0 = best) or -1. */
export function addScore(name, score, wave) {
    const t = loadScores();
    const row = { name: String(name).toUpperCase().replace(/[^A-Z0-9 .!?-]/g, '').slice(0, 3).padEnd(3, ' '), score: Math.floor(score), wave };
    t.push(row);
    t.sort((a, b) => b.score - a.score);
    const rank = t.indexOf(row);
    const top = t.slice(0, 10);
    write(SCORES_KEY, top);
    return rank < 10 ? rank : -1;
}
export function bestScore() { return loadScores()[0]?.score ?? 0; }
