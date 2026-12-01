// Saves and settings in localStorage. Every access is guarded: with storage blocked the game
// still plays, it just can't remember anything.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const META_KEY = 'hotslice-highway.v1.meta';     // spelled out: the Messages character reads this key
const DEFAULTS = { sfx: 0.85, music: 0.55, touch: 'auto', crt: true, calm: false };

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

/** Progress that outlives a run: best score, stars per district, and how far the story has got. */
export function loadMeta() {
    const m = read(META_KEY);
    return { best: 0, stars: [0, 0, 0, 0, 0], reached: 0, won: false, ...(m && typeof m === 'object' ? m : {}) };
}
export function saveMeta(m) { write(META_KEY, m); }

export function hasSave() { return !!read(SAVE_KEY)?.data; }
export function saveGame(G) { return G.mode !== 'dead' && G.mode !== 'won' && write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G) }); }
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
