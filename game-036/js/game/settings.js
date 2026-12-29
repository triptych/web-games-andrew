/** settings.js — the few choices a walker has, remembered between visits. */
import { events } from '../events.js';
const KEY = 'island-walker-settings';
const DEFAULTS = { volume: 0.8, music: 0.6, look: 1, bob: true, minimap: false, taste: 1 };
let v = { ...DEFAULTS };
try { v = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* storage blocked: defaults will do */ }
if (window.A11Y?.reducedMotion) v.bob = false;
export const settings = {
    get: (k) => v[k],
    set(k, x) { v[k] = x; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ } events.emit('settingsChanged', { key: k, value: x }); },
};
