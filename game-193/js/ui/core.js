// Small DOM helpers, and the sheets (scrolls that unroll over the game). Screens are strings of HTML; a button says what it
// does with data-do (a simulation command) or data-ui (something the interface does), and one listener in main.js answers.
import { MATS } from '../sim/data/base.js';
import { EL } from '../sim/data/elements.js';
export const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => map[c]);
/** *stars* become italics, so the writing in the data can lean on a word. */
export const txt = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
export const ic = (n, cls = '') => `<img class="ic ${cls}" src="art/icon/${n}.webp" alt="" draggable="false">`;
export const num = (n) => { n = Math.floor(n); return n < 10000 ? String(n) : n < 1e6 ? (n / 1000).toFixed(n < 1e5 ? 1 : 0).replace('.0', '') + 'k' : (n / 1e6).toFixed(2).replace(/0$/, '') + 'm'; };
export const cost = (G, c) => `<span class="cost">${Object.entries(c).map(([k, v]) => `<span class="${G.res[k] >= v ? '' : 'short'}">${ic(MATS[k].icon)}<span class="sr" hidden>${MATS[k].name}</span> ${num(v)}</span>`).join('')}</span>`;
export const doo = (o) => `data-do='${esc(JSON.stringify(o))}'`;
export const elTag = (el) => `<span class="tag el-${el}">${EL[el].name}</span>`;
export const bar = (k, col = '') => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, k * 100)).toFixed(1)}%${col ? ';background:' + col : ''}"></i></div>`;
export const por = (id, warm) => `art/por/${id}${warm ? '-warm' : ''}.webp`;

export const sheets = [];
/** Unroll a scroll. make() returns { title, body, foot, tabs, cls }; it is called again whenever something changes. */
export function openSheet(id, make, { modal = false, onClose = null } = {}) {
    closeSheet(id, true);
    const veil = document.createElement('div'); veil.className = 'veil'; veil.dataset.id = id; veil.style.zIndex = 100 + sheets.length;
    $('#sheets').append(veil); const s = { id, make, veil, modal, onClose, from: document.activeElement }; sheets.push(s);
    draw(s, true); return s;
}
export function draw(s, fresh = false) {
    const m = s.make(), old = $('.body', s.veil), top = old?.scrollTop || 0, key = document.activeElement?.dataset?.k;
    s.veil.innerHTML = `<div class="sheet ${m.cls || ''}" role="dialog" aria-modal="true" aria-label="${esc(m.title || '')}" ${fresh ? '' : 'style="animation:none"'}>${m.title || !s.modal ? `<header>${m.icon ? ic(m.icon, 'l') : ''}<h2>${m.title || ''}</h2>${s.modal ? '' : '<button class="btn" data-ui="close" data-k="x" aria-label="Close">✕</button>'}</header>` : ''}${m.tabs ? `<nav class="tabs">${m.tabs.map((t) => `<button data-ui="tab:${t.id}" data-k="tab-${t.id}" class="${t.on ? 'on' : ''} ${t.dot ? 'dot' : ''}">${t.name}</button>`).join('')}</nav>` : ''}<div class="body">${m.body}</div>${m.foot ? `<footer>${m.foot}</footer>` : ''}</div>`;
    const b = $('.body', s.veil), more = () => b.classList.toggle('more', b.scrollHeight - b.scrollTop - b.clientHeight > 14); b.addEventListener('scroll', more, { passive: true }); b.addEventListener('load', more, true); requestAnimationFrame(more);
    if (!fresh) b.scrollTop = top;
    const f = (!fresh && key && $$('[data-k]', s.veil).find((b) => b.dataset.k === key && !b.disabled)) || (fresh && ($('footer .btn.red:not(:disabled)', s.veil) || $('.body button:not(:disabled)', s.veil) || $('button', s.veil)));
    if (f) f.focus({ preventScroll: true });
}
export function redraw() { for (const s of sheets) draw(s); }
export function closeSheet(id, quiet = false) {
    const i = id ? sheets.findIndex((s) => s.id === id) : sheets.length - 1; if (i < 0) return false;
    const [s] = sheets.splice(i, 1); s.veil.remove(); s.hush?.(); if (!quiet) { s.onClose?.(); s.from?.isConnected && s.from.focus?.({ preventScroll: true }); } return true;
}
export const topSheet = () => sheets[sheets.length - 1] || null;
export function closeAll() { while (sheets.length) closeSheet(sheets[0].id, true); }
export function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = t; $('#toasts').append(d); while ($('#toasts').children.length > 2) $('#toasts').firstChild.remove(); setTimeout(() => d.remove(), 3200); window.A11Y?.announce?.(d.textContent); }

/** A conversation, line by line. lines: [{ who, text, vo }], vo: the recording of that very line. who: hero, shou, void, anansi, a companion id, or null for the narrator. */
export function talk(app, lines, done, { names = {}, last = 'Go on' } = {}) {
    let i = 0;
    const speak = () => { app.audio.hush(); if (lines[i]?.vo) app.audio.say(lines[i].vo, { force: true }); };
    const next = () => { i++; speak(); if (i >= lines.length) { closeSheet('talk', true); done?.(); } else { draw(s, true); app.audio.fx('scroll', { vol: 0.35 }); } };
    const s = openSheet('talk', () => {
        const l = lines[i], n = l.who === 'hero' ? app.G.name : l.who === 'shou' ? 'Grandmother Shou' : l.who === 'void' ? 'The Void' : l.who === 'anansi' ? 'Anansi' : names[l.who] || '';
        const face = l.who === 'hero' ? app.heroPor() : l.who === 'void' ? 'art/pup/void2.webp' : l.who ? por(l.who, l.warm) : null;
        return { cls: 'narrow', title: n, body: `<div class="talk">${face ? `<img src="${face}" alt="" ${l.who === 'void' ? 'style="object-position:30% 8%;background:#e9e2d2"' : ''}>` : ''}<div>${[].concat(l.text).map((p) => `<p>${txt(p)}</p>`).join('')}</div></div>`, foot: `${lines.length > 2 ? `<button class="btn quiet" data-ui="talkskip">Skip</button>` : ''}<button class="btn red" data-ui="talknext" data-k="next">${i === lines.length - 1 ? last : 'Go on'}</button>` };
    }, { modal: true });
    speak(); s.next = next; s.skip = () => { i = lines.length - 1; next(); };
    return s;
}
