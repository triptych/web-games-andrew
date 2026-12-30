// Progress, settings and the one game in play, on the shared guarded storage.
import { makeSettings, makeSaveSlot, readJSON, writeJSON } from '../../lib/core/store.js';
import { SAVE_KEY } from './config.js';
import { serialize, deserialize } from './sim/game.js';
import { MACHINES, rule } from './sim/machines.js';

export const settings = makeSettings(SAVE_KEY + '.settings', { sfx: 0.8, music: 0.55, voice: 0.8, calm: false, auto: false, hints: true, grid: false, quality: 'auto', pace: 'normal', buzz: true, taught: '' });
export const slot = makeSaveSlot(SAVE_KEY + '.game', { serialize, deserialize });
const fresh = () => ({ v: 1, stars: {}, best: {}, hi: {}, open: 1, tickets: 15, skins: ['steel'], skin: 'steel', flips: ['own'], flip: 'own', toppers: [], topper: null, room: [], feats: {}, wizard: {}, side: {}, daily: {}, extra: {}, using: {}, woe: {}, name: 'YOU', plays: 0, cleared: 0 });
export function loadProgress() { const p = readJSON(SAVE_KEY); return p && p.v === 1 ? { ...fresh(), ...p } : fresh(); }
/** The daily machine: the same for everyone, all day (UTC). */
export function today(now = Date.now()) { const n = Math.floor(now / 864e5), k = (n * 7 + 3) % MACHINES.length, mods = ['surge', 'hungry', 'haunted', 'light', 'silver', 'tight']; return { day: n, m: MACHINES[k].id, mod: mods[(n * 5 + Math.floor(n / 6)) % 6], seed: n * 7919 }; }
export const saveProgress = (p) => writeJSON(SAVE_KEY, p);
const HOUSE = ['TLT', 'BRU', 'GAM', 'ROX', 'HEN'];
/** Five names on every machine: the house's, until you push them off. */
export function table(p, id) { const [m, b2] = id.split('.'), [a, b] = id === 'daily' ? [15e6, 40e6] : rule({ m, mod: b2 === 'b' ? 'b' : null }).stars.map((v) => v * (b2 === 'w' ? 1.5 : 1)); return p.hi[id] || [b * 1.4, b, a * 1.15, a * 0.7, a * 0.35].map((s, i) => [HOUSE[i], Math.round(s / 1000) * 1000]); }
export function enter(p, id, name, score) { const t = [...table(p, id), [name, score, 1]].sort((x, y) => y[1] - x[1]).slice(0, 5); p.hi[id] = t; return t.findIndex((r) => r[0] === name && r[1] === score); }
