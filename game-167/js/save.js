// Settings and progress in localStorage. Every access is guarded: with storage blocked the game
// still plays, it just can't remember anything. A match is short, so only progress is saved, never a fight.

import { SAVE_KEY } from './config.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.8, music: 0.6, voice: 0.9, touch: 'auto', shake: 'on', cpu: 4, timer: 99, size: 3, boxes: 'off' };
const PROGRESS = { v: 1, story: 0, storyTeam: null, storyDone: false, arcadeClears: 0, arcadeBest: 0, wins: 0, played: {}, trainer: {}, tutorial: false };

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

export function loadProgress() {
    const p = read(SAVE_KEY);
    if (!p || p.v !== 1) return structuredClone(PROGRESS);
    // a save from before the tutorial existed: someone who has already fought isn't sent through it
    if (p.tutorial === undefined) p.tutorial = !!(p.wins || p.story || p.arcadeClears || Object.keys(p.played || {}).length || Object.keys(p.trainer || {}).length);
    return { ...structuredClone(PROGRESS), ...p };
}
export function saveProgress(p) { return write(SAVE_KEY, p); }
export function clearProgress() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
