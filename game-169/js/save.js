// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays, it just
// can't remember anything. The save is the sim's own JSON plus which story scenes were already shown.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

// written out in full, so the Pocket Garden character (avatar/avatar.json save.keys) and its check can find them
const SETTINGS_KEY = 'supernova-squadron.v1.settings';
const BEST_KEY = 'supernova-squadron.v1.best';
if (!SETTINGS_KEY.startsWith(SAVE_KEY) || !BEST_KEY.startsWith(SAVE_KEY)) console.warn('[save] key names out of step with SAVE_KEY');
const DEFAULTS = { sfx: 0.8, music: 0.6, voice: 0.9, touch: 'auto', shake: true, subs: true };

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
export function saveGame(G, seen = []) { return !G.over && write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G), seen }); }
/** { G, seen } or null. */
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return { G: deserialize(s.data), seen: Array.isArray(s.seen) ? s.seen : [] }; } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }

/** The best score and the furthest sector, kept across games. */
export function loadBest() { const b = read(BEST_KEY); return { score: +b?.score || 0, sector: +b?.sector || 0, won: !!b?.won }; }
export function saveBest(G) {
    const b = loadBest();
    const n = { score: Math.max(b.score, G.score), sector: Math.max(b.sector, G.sector + 1), won: b.won || G.won };
    write(BEST_KEY, n);
    return n.score > b.score;
}
