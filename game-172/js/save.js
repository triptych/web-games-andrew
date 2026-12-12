// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays, it just
// can't remember anything. A save carries the time it was written, for the gold earned while away.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.8, music: 0.5, voice: 0.9, subs: true, quality: 'high' };

function read(key) {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; }
}
function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
}

export function loadSettings() {
    const s = read(SETTINGS_KEY);
    const out = { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) };
    for (const k of ['sfx', 'music', 'voice']) out[k] = Math.max(0, Math.min(1, Number.isFinite(+out[k]) ? +out[k] : DEFAULTS[k]));
    out.quality = out.quality === 'low' ? 'low' : 'high';
    out.subs = out.subs !== false;
    return out;
}
export function saveSettings(s) { write(SETTINGS_KEY, s); }

export function hasSave() { return !!read(SAVE_KEY)?.data; }
/** Returns false when nothing was written (storage blocked or full). */
export function saveGame(G, now = Date.now()) { return write(SAVE_KEY, { savedAt: now, data: serialize(G) }); }
/** { G, savedAt } or null. */
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return { G: deserialize(s.data), savedAt: Number.isFinite(s.savedAt) ? s.savedAt : null }; } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
