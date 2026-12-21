// Saves and settings in localStorage. Every access is guarded: with storage blocked the game still plays, it just
// can't remember. One key holds two games: `auto`, written after every command, and `slot`, written by SAVE.
import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';

const SETTINGS_KEY = SAVE_KEY + '.settings';
const DEFAULTS = { sfx: 0.6, music: 0.5, phosphor: 'green', speed: 'normal', taps: true, scan: true };
const LINES = 60;                       // how much of the text comes back with a saved game

function read(key) { try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; } }
function write(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; } }

export function loadSettings() { const s = read(SETTINGS_KEY); return { ...DEFAULTS, ...(s && typeof s === 'object' && !Array.isArray(s) ? s : {}) }; }
export function saveSettings(s) { return write(SETTINGS_KEY, s); }

const file = () => { const s = read(SAVE_KEY); return s && typeof s === 'object' ? s : {}; };
const pack = (G, log) => ({ g: serialize(G), log: log.slice(-LINES), at: Date.now() });
function unpack(s) { try { return s ? { G: deserialize(s.g), log: Array.isArray(s.log) ? s.log : [] } : null; } catch { return null; } }

export function autosave(G, log) { return write(SAVE_KEY, { ...file(), auto: pack(G, log) }); }
export function saveSlot(G, log) { const s = pack(G, log); return write(SAVE_KEY, { auto: s, slot: s }); }
export const loadAuto = () => unpack(file().auto);
export const loadSlot = () => unpack(file().slot);
export const hasSave = () => !!loadAuto();
/** The story is finished: nothing to continue, but a game saved by hand is still the player's. */
export function clearAuto() { const { slot } = file(); if (slot) write(SAVE_KEY, { slot }); else clearAll(); }
export function clearAll() { try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } }
