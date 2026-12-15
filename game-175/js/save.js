// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays, it just
// can't remember anything. The save is the sim's own JSON; it is kept after a win (phase 'won') so the Pocket
// Garden's Madame Zola can still count the souls you freed.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

// written out in full, so the Pocket Garden character (avatar/avatar.json save.keys) and its check can find it
const SETTINGS_KEY = 'midway-mortis.v1.settings';
if (!SETTINGS_KEY.startsWith(SAVE_KEY)) console.warn('[save] key names out of step with SAVE_KEY');
const DEFAULTS = { sfx: 0.8, music: 0.6, voice: 0.9, touch: 'auto', shake: true };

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

/** A game that can be continued (a won game is kept, but not continued). */
export function hasSave() { const d = read(SAVE_KEY)?.data; return !!d && d.phase !== 'won'; }
export function saveGame(G) { return write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G) }); }
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
