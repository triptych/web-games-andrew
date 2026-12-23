// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays.
import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';
const SETTINGS_KEY = SAVE_KEY + '.settings', DEFAULTS = { sfx: 0.7, music: 0.4, calm: false };
const read = (k) => { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const loadSettings = () => { const s = read(SETTINGS_KEY); return { ...DEFAULTS, ...(s && typeof s === 'object' ? s : {}) }; };
export const saveSettings = (s) => write(SETTINGS_KEY, s);
export const saveGame = (G) => write(SAVE_KEY, { savedAt: G.now, data: serialize(G) });
export function loadGame() {
    const s = read(SAVE_KEY); if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export const clearSave = () => { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } };
