// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays,
// it just can't remember anything. Besides the game, the last dawn is kept, so a lost siege can be tried again.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DAWN_KEY = SAVE_KEY + '.dawn';
const DEFAULTS = { sfx: 0.75, music: 0.5, voice: 0.9, muted: false, anim: 1 };

function read(key) {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; }
}
function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
}
function remove(key) { try { localStorage.removeItem(key); } catch { /* blocked */ } }

export function loadSettings() {
    const s = read(SETTINGS_KEY);
    return { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) };
}
export function saveSettings(s) { write(SETTINGS_KEY, s); }

export function hasSave() { return !!read(SAVE_KEY)?.data; }
export function saveGame(G) {
    if (!G || G.result) return false;
    return write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G) });
}
function load(key) {
    const s = read(key);
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export const loadGame = () => load(SAVE_KEY);
export function clearSave() { remove(SAVE_KEY); }

/** The state at the start of a morning, kept apart from the running save. */
export function saveDawn(G) { return write(DAWN_KEY, { savedAt: Date.now(), data: serialize(G) }); }
export const loadDawn = () => load(DAWN_KEY);
export const hasDawn = () => !!read(DAWN_KEY)?.data;
export function clearDawn() { remove(DAWN_KEY); }
