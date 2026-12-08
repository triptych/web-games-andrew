// The save and the settings in localStorage. Every access is guarded: with storage blocked the
// game still plays, it just can't remember anything between visits.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.8, music: 0.5, text: 'm' };

function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, val) {
    try { localStorage.setItem(key, val); return true; } catch { return false; }
}

export function loadSettings() {
    let s = null;
    try { s = JSON.parse(read(SETTINGS_KEY) || 'null'); } catch { s = null; }
    return { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) };
}
export function saveSettings(s) { write(SETTINGS_KEY, JSON.stringify(s)); }

export function hasSave() { return !!loadGame(); }
export function saveGame(G) { return write(SAVE_KEY, serialize(G)); }
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s) return null;
    const G = deserialize(s);
    return G && !G.over ? G : null;
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
