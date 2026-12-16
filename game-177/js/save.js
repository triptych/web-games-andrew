// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays, it just
// can't remember anything. The save is the sim's own JSON plus the time it was written, which is how the game knows
// how long you were away. PAINT_KEY (your own painting) lives in paint.js.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

// written out in full, so the Pocket Garden character (avatar/avatar.json save.keys) and its check can find it
const SETTINGS_KEY = 'wyrm-rom.v1.settings';
if (!SETTINGS_KEY.startsWith(SAVE_KEY)) console.warn('[save] key names out of step with SAVE_KEY');
const DEFAULTS = { sfx: 0.8, music: 0.6, voice: 0.9, shake: true };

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
export function saveGame(G) { return write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G) }); }
/** { G, savedAt } or null. */
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return { G: deserialize(s.data), savedAt: +s.savedAt || Date.now() }; } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
