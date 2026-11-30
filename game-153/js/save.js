// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays, it just
// can't remember anything. The save carries the time it was written, so the next visit can pay for time away.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.7, music: 0.5, voice: 0.8, numbers: true, calm: false, shake: true };

function read(key) {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; }
}
function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
}

export function loadSettings() {
    const s = read(SETTINGS_KEY);
    const out = { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) };
    try { if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches && !(s && 'calm' in s)) out.calm = true; } catch { /* */ }
    return out;
}
export function saveSettings(s) { return write(SETTINGS_KEY, s); }

export function hasSave() { return !!read(SAVE_KEY)?.data; }
export function saveGame(G, now) { return write(SAVE_KEY, { savedAt: now, data: serialize(G) }); }
/** { G, savedAt } or null. */
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return { G: deserialize(s.data), savedAt: +s.savedAt || 0 }; } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
export function exportSave() { try { return btoa(unescape(encodeURIComponent(localStorage.getItem(SAVE_KEY) || ''))); } catch { return ''; } }
export function importSave(text) {
    try {
        const raw = decodeURIComponent(escape(atob(text.trim())));
        const s = JSON.parse(raw);
        deserialize(s.data);
        localStorage.setItem(SAVE_KEY, raw);
        return true;
    } catch { return false; }
}
