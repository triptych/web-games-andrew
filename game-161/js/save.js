// Saves, settings and the lifetime record in localStorage. Every access is guarded: with storage
// blocked the game still plays, it just can't remember anything.

import { SAVE_KEY, META_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.8, music: 0.6, voice: 0.9, touch: 'auto', calm: false };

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
    if (G.over || G.sandbox) return false;        // a sandbox island is a toy: it is not worth a slot
    return write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G) });
}
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }

/** What past games unlocked: tools, gods met and lifetime totals. Feeds the sandbox. */
export function loadMeta() {
    const m = read(META_KEY);
    return m && m.v === 1 && Array.isArray(m.tools) && Array.isArray(m.known) ? m : null;
}
export function saveMeta(m) { return write(META_KEY, m); }
export function clearMeta() { try { localStorage.removeItem(META_KEY); } catch { /* blocked */ } }
