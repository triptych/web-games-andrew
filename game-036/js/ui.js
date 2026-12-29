/**
 * ui.js — the few words that appear over the island, and leave again: a place's name as you arrive,
 * what you just picked up, a hint while you are new. Nothing stays on screen while you walk.
 */
import { events } from './events.js';
const $ = (id) => document.getElementById(id);
let timers = {};
const show = (id, ms) => { const e = $(id); e.classList.add('on'); clearTimeout(timers[id]); if (ms) timers[id] = setTimeout(() => e.classList.remove('on'), ms); };
const hide = (id) => { $(id).classList.remove('on'); };

export function initUI() {
    events.on('itemCollected', ({ kind, name, lore }) => card(name, lore, kind === 'book' ? 'A book' : 'Something kept'));
    events.on('itemsDeposited', ({ kind, items }) => card(items.length === 1 ? items[0].name : `${items.length} ${kind === 'book' ? 'books' : 'things'}`, kind === 'book' ? (items.length === 1 ? 'Back on the shelf, spine out.' : 'Back on the shelf, spines out.') : items.length === 1 ? 'On its plinth, under the whale.' : 'Each on its own plinth, under the whale.', 'Home again'));
    events.on('gameComplete', () => setTimeout(() => card('Everything is where it belongs', 'The shelves are full and the plinths are taken. The lamps stay on. There is no need to hurry off.', 'The island', 14000), 6500));
}
export function card(title, text, kicker = '', ms = 9000) { $('found').classList.toggle('long', (text || '').length > 140); $('found-kicker').textContent = kicker; $('found-name').textContent = title; $('found-lore').textContent = text || ''; show('found', ms); window.A11Y?.announce(`${title}. ${text || ''}`); }
export function hideCard() { hide('found'); }
export function place(name, sub = '') { $('place-name').textContent = name; $('place-sub').textContent = sub; show('place', 4600); window.A11Y?.announce(name); }
export function hint(text, ms = 6500) { if (!text) { hide('hint'); return; } $('hint').textContent = text; show('hint', ms); }
let signText = '';
/** Boards of a signpost, as [arrow, place] pairs, or null. */
export function setSign(ways) {
    const t = ways ? ways.map((w) => w.join(' ')).join('|') : ''; if (t === signText) return; signText = t;
    if (!ways) { hide('sign'); return; }
    $('sign').replaceChildren(...ways.map(([a, n]) => { const d = document.createElement('div'), i = document.createElement('i'); i.textContent = a; d.append(i, n); return d; })); show('sign');
}
let promptText = null;
export function setPrompt(text) { if (text === promptText) return; promptText = text; if (text) { $('prompt').textContent = text; show('prompt'); } else hide('prompt'); }
export function showToast(text) { hint(text, 4500); }
