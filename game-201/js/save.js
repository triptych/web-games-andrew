// The save and the settings, in localStorage. Every access is guarded: with storage blocked the game still plays.

import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.8, music: 0.5, voice: 0.8, calm: false, speed: 1, hush: '', film: false };

function read(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; } }
function write(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; } }

export function loadSettings() {
    let calm = false;
    try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* old browser */ }
    const s = read(SETTINGS_KEY);
    return { ...DEFAULTS, calm, ...(s && typeof s === 'object' ? s : {}) };
}
export const saveSettings = (s) => write(SETTINGS_KEY, s);
export const saveGame = (G) => write(SAVE_KEY, { savedAt: Date.now(), data: serialize(G) });
export function loadGame() {
    const s = read(SAVE_KEY);
    if (!s?.data) return null;
    try { return deserialize(s.data); } catch (err) { console.warn('[save] unreadable', err); return null; }
}
export function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
