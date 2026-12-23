// Small pieces of HTML used by every panel.
import { fmt, left } from '../fmt.js';
export const symArt = (s) => (s === 'dot' ? 'art/dot/wave.webp' : `art/icon/${s === 'moon' ? 'crescent' : s}.webp`);
export const src = (id) => `art/${id === 'm8' ? 'fair' : 'icon'}/${id}.webp`;
export const ico = (id, cls = '') => `<img class="i ${cls}" src="${src(id)}" alt="" draggable="false">`;
export const CUR = { coins: ['coin', 'coins'], gems: ['gem', 'gems'], tickets: ['ticket', 'tickets'], caps: ['capsule', 'capsules'], boost: ['bolt', 'of ×2 coins'], happy: ['star', 'of ×3 coins'] };
export const amount = (k, v) => (k === 'boost' || k === 'happy' ? left(v) : k === 'coins' ? fmt(v) : String(Math.round(v)));
/** What was won, or will be: little pictures with numbers. unit turns table coins into real ones. */
export const chips = (p, unit = 1) => `<span class="chips">${Object.keys(CUR).filter((k) => p[k]).map((k) => `<span class="chip">${ico(CUR[k][0])}${k === 'boost' ? '×2 ' : k === 'happy' ? '×3 ' : ''}${amount(k, k === 'coins' ? Math.max(1, p[k] * unit) : p[k])}</span>`).join('')}</span>`;
export const say = (p) => Object.keys(CUR).filter((k) => p[k]).map((k) => `${amount(k, p[k])} ${CUR[k][1]}`).join(', ');
const q = (o) => JSON.stringify(o).replace(/"/g, '&quot;');
/** A button that does a rule command. */
export const go = (cmd, label, { cls = 'gold', off = false, k = '' } = {}) => `<button class="btn ${cls}" data-do="${q(cmd)}"${k ? ` data-k="${k}"` : ''}${off ? ' aria-disabled="true"' : ''}>${label}</button>`;
export const cost = (k, n, have) => `<span class="cost${have < n ? ' poor' : ''}">${ico(CUR[k][0])}${k === 'coins' ? fmt(n) : n}</span>`;
export const bar = (v, max, text = '') => `<div class="pbar"><i style="width:${Math.round(Math.min(1, max ? v / max : 0) * 1000) / 10}%"></i><b>${text}</b></div>`;
export const rate = (n) => (n < 100 ? n.toFixed(1) : fmt(n));
export { fmt, left };
