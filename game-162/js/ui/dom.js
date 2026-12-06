// SAGEBOUND — small DOM helpers shared by the menus: element building, icons from the generated sheet, names.

import { ATLAS } from '../view/atlas.js';
import { ITEMS, EQUIP, RARITY } from '../sim/data/items.js';
import { gearName } from '../sim/core.js';

/** h('div.win#id', { onclick, title, ... }, children...) */
export function h(tag, props = {}, ...kids) {
    const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(tag);
    const el = document.createElement(m[1] || 'div');
    for (const part of (m[2] || '').match(/[.#][\w-]+/g) || []) {
        if (part[0] === '.') el.classList.add(part.slice(1)); else el.id = part.slice(1);
    }
    if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = {}; }
    for (const [k, v] of Object.entries(props || {})) {
        if (v == null || v === false) continue;
        if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'cls') el.className += ' ' + v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
    }
    for (const k of kids.flat(Infinity)) {
        if (k == null || k === false) continue;
        el.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
    return el;
}

const [ICON_W, ICON_H] = ATLAS.size?.icons || [512, 172];
/** An icon from art/icons.webp at size px (24 by default). */
export function icon(id, size = 24) {
    const r = ATLAS.icons[id];
    if (!r) return h('span.icon', { style: { background: 'none', width: `${size}px`, height: `${size}px` } });
    const k = size / r[2];
    return h('span.icon', { style: { width: `${size}px`, height: `${size}px`, backgroundPosition: `${-r[0] * k}px ${-r[1] * k}px`, backgroundSize: `${ICON_W * k}px ${ICON_H * k}px` } });
}
export function portrait(id, size = 72) {
    const r = ATLAS.icons[id];
    const el = h('span.portrait', { style: { width: `${size}px`, height: `${size}px` } });
    if (r) { const k = size / r[2]; Object.assign(el.style, { backgroundPosition: `${-r[0] * k}px ${-r[1] * k}px`, backgroundSize: `${ICON_W * k}px ${ICON_H * k}px` }); }
    return el;
}
const [SPR_W, SPR_H] = ATLAS.size?.sprites || [1024, 367];
/** A battle sprite at a given height in px. */
export function spriteEl(id, height = 40) {
    const r = ATLAS.sprites[id];
    if (!r) return h('span.sprite');
    const k = height / r[3];
    return h('span.sprite', { style: { width: `${Math.round(r[2] * k)}px`, height: `${height}px`, backgroundPosition: `${-r[0] * k}px ${-r[1] * k}px`, backgroundSize: `${SPR_W * k}px ${SPR_H * k}px` } });
}

/** The sheet icon that best fits an item or gear id (the item's own emoji when there is none). */
export function itemIcon(id, size = 24) {
    const E = EQUIP[id];
    if (E) {
        if (E.slot === 'weapon') return icon(ATLAS.icons[E.type] ? E.type : 'sword', size);
        if (E.slot === 'armor') return icon(E.type === 'heavy' ? 'heavy' : E.type === 'robe' ? 'robe' : 'light', size);
        return icon('ring', size);
    }
    const it = ITEMS[id];
    if (!it) return icon('mat', size);
    const pick = id.includes('potion') ? 'potion' : id.includes('ether') ? 'ether' : id === 'elixir' ? 'elixir' : id === 'phoenix' ? 'phoenix'
        : id.includes('bomb') ? 'bomb' : id === 'torch' ? 'torch' : ['lockpick', 'dungeon_key'].includes(id) ? 'key' : id.startsWith('glyph_') ? 'rune'
            : id === 'warp_wing' ? 'wing' : id === 'tent' ? 'tent' : it.gem ? 'gem' : it.meal ? 'meal'
                : ({ seed: 'seed', crop: 'crop', fish: 'fish', meat: 'meat', trade: 'trade', mat: 'mat', ingr: 'meal', bait: 'seed', rod: 'staff', junk: 'mat' })[it.cat];
    if (pick && ATLAS.icons[pick] && !(it.icon && ['mat', 'use', 'key'].includes(it.cat) && !['potion', 'ether', 'elixir', 'phoenix', 'bomb', 'torch', 'key', 'rune', 'wing', 'tent', 'gem'].includes(pick))) return icon(pick, size);
    return h('span.icon', { style: { background: 'none', width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.8)}px`, lineHeight: `${size}px`, textAlign: 'center' } }, it.icon || '•');
}
export const nameOf = (id) => ITEMS[id]?.name || EQUIP[id]?.name || id;
export function gearLabel(g) { return h('span', { style: { color: RARITY[g.rar].color } }, gearName(g)); }
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const pct = (v) => `${Math.round(v * 100)}%`;
export function bar(v, max, cls = '') { return h(`div.bar${cls ? '.' + cls : ''}`, h('i', { style: { width: `${Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100))}%` } })); }
/** A menu row: a button with an icon, a label, a right-hand note and an optional sub line. */
// A menu choice drawn as a button. `go` adds a chevron: the choice opens another page.
export function opt({ icon: ic = null, label, right = null, sub = null, onclick, disabled = false, cls = '', go = false } = {}) {
    return h(`button.opt${cls ? '.' + cls : ''}${go ? '.go' : ''}`, { onclick: disabled ? null : onclick, disabled, type: 'button' },
        ic, h('span.grow', label, sub ? h('span.sub', sub) : null), right != null && right !== '' ? h('span.r', right) : null, go ? h('span.chev', { 'aria-hidden': 'true' }, '›') : null);
}
