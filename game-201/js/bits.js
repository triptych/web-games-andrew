// Little pieces of HTML that every screen uses.

import { MAX_STAR } from './config.js';

export const $ = (id) => document.getElementById(id);
export const stars = (n) => `<span class="stars" aria-label="${n} stars">${'★'.repeat(n)}<u>${'★'.repeat(MAX_STAR - n)}</u></span>`;
export const ic = (n, alt = '') => `<img class="i" src="art/ic/${n}.webp" alt="${alt}">`;
export const por = (g, alt = '') => `<img src="art/por-${g}.webp" alt="${alt}" loading="lazy">`;
/** One of a girl's four painted faces: 0 happy, 1 worried, 2 cross, 3 sly. */
export const face = (g, mood = 0) => `<i class="mood" style="background-image:url(art/face-${g}.webp);background-position:${mood * 33.3333}% 0"></i>`;
export const fmt = (n) => (n >= 100000 ? (n / 1000).toFixed(0) + 'k' : Math.round(n).toLocaleString('en-US'));
const NAMES = { gold: 'gold', cloth: 'materials', tickets: 'tickets', star: 'Starlight' }, PIC = { gold: 'gold', cloth: 'cloth', tickets: 'ticket', star: 'star4' };
export const cost = (G, k) => Object.entries(k).filter(([, v]) => v).map(([n, v]) => `<span class="cost ${G[n] < v ? 'no' : ''}">${ic(PIC[n], NAMES[n])} ${v}</span>`).join(' ');
export const cmd = (o) => `data-cmd='${JSON.stringify(o).replace(/'/g, '&#39;')}'`;
export const pips = (n, max, cls = '') => `<span class="pips ${cls}" aria-label="${n} of ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
