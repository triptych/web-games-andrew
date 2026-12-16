// Saves and settings in localStorage. Every access is guarded: with storage blocked the game
// still plays, it just can't remember anything. Only the campaign is saved, between days.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.8, music: 0.55, voice: 0.95, sens: 1, invert: false, touch: 'auto', pixels: 'retro' };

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
export function saveGame(G) {
    if (G.mode === 'end') { clearSave(); return false; }
    return write(SAVE_KEY, { savedAt: Date.now(), day: G.C.day, data: serialize(G) });
}
export function saveInfo() { const s = read(SAVE_KEY); return s ? { day: s.day } : null; }
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
