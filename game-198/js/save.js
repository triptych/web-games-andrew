// Saves, settings and the endings found, in localStorage. Every access is guarded: with storage blocked the game still
// plays, it just can't remember anything. Slot 0 is the autosave; 1..SLOTS are the player's.

import { SAVE_KEY, SLOTS } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings', ALBUM_KEY = SAVE_KEY + '.album';
const DEFAULTS = { sfx: 0.8, music: 0.6, voice: 0.9, speed: 1, assist: 0, calm: false };

function read(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; } }
function write(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; } }
function remove(key) { try { localStorage.removeItem(key); } catch { /* blocked */ } }

export function loadSettings() { const s = read(SETTINGS_KEY); return { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) }; }
export function saveSettings(s) { write(SETTINGS_KEY, s); }

const slotKey = (i) => `${SAVE_KEY}.slot${i}`;
export function listSlots() {
    return Array.from({ length: SLOTS + 1 }, (_, i) => { const s = read(slotKey(i)); return s?.data ? { i, savedAt: s.savedAt, sum: s.sum } : null; });
}
export function saveSlot(i, G) {
    if (G.over) return false;
    const sum = { name: G.name, week: G.week, best: Math.max(...Object.values(G.bond)) };
    return write(slotKey(i), { savedAt: Date.now(), sum, data: serialize(G) });
}
export function loadSlot(i) {
    const s = read(slotKey(i));
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable slot', i, err); return null; }
}
export function latestSlot() {
    let best = null;
    for (const s of listSlots()) if (s && (!best || s.savedAt > best.savedAt)) best = s;
    return best ? best.i : -1;
}
export function clearSlot(i) { remove(slotKey(i)); }
export function clearAll() { for (let i = 0; i <= SLOTS; i++) clearSlot(i); remove(ALBUM_KEY); }

export function loadAlbum() { const a = read(ALBUM_KEY); return { endings: Array.isArray(a?.endings) ? a.endings : [], name: a?.name || '' }; }
export function saveAlbum(a) { write(ALBUM_KEY, a); }
