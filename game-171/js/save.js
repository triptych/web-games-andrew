// Saves, settings and the profile (memories and endings found in any game) in localStorage. Every access is
// guarded: with storage blocked the game still plays, it just can't remember anything.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const PROFILE_KEY = SAVE_KEY + '.profile';
const DEFAULTS = { sfx: 0.8, music: 0.55, voice: 0.95, speed: 1, calm: false };

function read(key) {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; }
}
function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
}

export function loadSettings() {
    const s = read(SETTINGS_KEY);
    const out = { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) };
    out.speed = [1, 1.6, 3].includes(+out.speed) ? +out.speed : 1;
    return out;
}
export function saveSettings(s) { write(SETTINGS_KEY, s); }

export function loadProfile() {
    const p = read(PROFILE_KEY);
    const ok = p && typeof p === 'object';
    return {
        memories: ok && Array.isArray(p.memories) ? p.memories.filter((n) => Number.isInteger(n) && n >= 1 && n <= 8) : [],
        endings: ok && Array.isArray(p.endings) ? p.endings.filter((e) => e === 'free' || e === 'bound') : [],
    };
}
export function saveProfile(p) { write(PROFILE_KEY, p); }

export function hasSave() { return !!read(SAVE_KEY)?.data; }
/** Returns false when nothing was written (the game is over, or storage is blocked). */
export function saveGame(G) { return !G.over && write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G) }); }
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
