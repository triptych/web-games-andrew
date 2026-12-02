// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays, it just
// can't remember anything. The save is { savedAt, data } so the next visit knows how long you were away.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.8, music: 0.5, theme: 'green', crt: true, size: 0, display: 'ascii' };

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

/** What the login screen needs to know without loading the whole game. */
export function peekSave() {
    const s = read(SAVE_KEY);
    if (!s?.data || s.data.v !== 1) return null;
    return { handle: s.data.handle, savedAt: s.savedAt || 0 };
}
export const hasSave = () => !!peekSave();
export function saveGame(G) { return G.phase === 'play' && write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G) }); }
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return { G: deserialize(s.data), savedAt: s.savedAt || 0 }; } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
