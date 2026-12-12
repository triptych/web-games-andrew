// StoryCrafter — the Sticker Studio's pages, as plain data. Pure: no DOM, no clock, no Math.random.
//
// The studio is a free-play scrapbook: pick a backdrop you have unlocked (a plain paper, a tale's picture, a place
// you have visited, a book's map), put any sticker you have found anywhere on it, size it, turn it, flip it, stack it.
// A page is { bg, items: [{ k, id, x, y, s, r, f }] } in a fixed 1600 × 1000 space:
//   k  a key unique within the studio      x, y  the sticker's centre
//   id the sticker (an element id)         s     its size (1 = STICKER px on the longest side)
//   r  its turn in radians                 f     flipped left-to-right
// Later items sit on top. The UI changes pages only through these functions, so the tests can check every rule.

import { BY_ID } from './data/elements.js';
import { TALES, TALE_BY_ID, VILLAGES, VILLAGE_BY_ID } from './data/tales.js';
import { BOOKS, BOOK_BY_ID } from './data/books.js';
import { foundList } from './game.js';

export const STUDIO_V = 1;
export const PAGE_W = 1600;
export const PAGE_H = 1000;
export const STICKER = 220;          // longest side of a sticker at size 1
export const MIN_S = 0.2;
export const MAX_S = 4;
export const MAX_PAGES = 12;
export const MAX_ITEMS = 200;
const TAU = Math.PI * 2;

/** Plain papers: always there, drawn by the view (no picture). */
export const PAPERS = [
    { id: 'paper:cream', name: 'Cream paper' },
    { id: 'paper:sky', name: 'Blue sky' },
    { id: 'paper:meadow', name: 'Meadow' },
    { id: 'paper:sea', name: 'Open sea' },
    { id: 'paper:night', name: 'Starry night' },
    { id: 'paper:rose', name: 'Rose paper' },
];
const PAPER_IDS = new Set(PAPERS.map((p) => p.id));

/** Where a backdrop's picture is, or null for a paper. */
export function backdropSrc(bg) {
    const [kind, id] = String(bg).split(':');
    if (kind === 'tale' && TALE_BY_ID[id]) return `art/tale-${id}.webp`;
    if (kind === 'village' && VILLAGE_BY_ID[id]) return `art/village-${id}.webp`;
    if (kind === 'map' && BOOK_BY_ID[id]) return `art/${BOOK_BY_ID[id].map}.webp`;
    return null;
}
export const isBackdrop = (bg) => PAPER_IDS.has(bg) || backdropSrc(bg) !== null;

export function backdropName(bg) {
    const [kind, id] = String(bg).split(':');
    if (kind === 'tale') return TALE_BY_ID[id]?.title || bg;
    if (kind === 'village') return VILLAGE_BY_ID[id]?.name || bg;
    if (kind === 'map') return `Map of ${BOOK_BY_ID[id]?.short || id}`;
    return PAPERS.find((p) => p.id === bg)?.name || bg;
}

/**
 * Every backdrop the player has unlocked, in groups: the papers, then for each book the places visited, the tales
 * on its pages (its picture is a page you have) and its map once you have been there.
 */
export function backdrops(G) {
    const groups = [{ book: null, title: 'Papers', items: PAPERS.map((p) => p.id) }];
    for (const B of BOOKS) {
        const items = [];
        const been = VILLAGES.filter((v) => v.book === B.id && G?.visited?.[v.id]);
        if (been.length) items.push(`map:${B.id}`);
        for (const v of been) items.push(`village:${v.id}`);
        for (const T of TALES) if (T.book === B.id && G?.pages?.includes(T.id)) items.push(`tale:${T.id}`);
        if (items.length) groups.push({ book: B.id, title: B.short, items });
    }
    return groups;
}
export const unlockedBackdrops = (G) => backdrops(G).flatMap((g) => g.items);

/** Stickers you can use: every one you have found (in free play the sticker box adds every finished book's). */
export const stickers = (G) => (G ? foundList(G) : []);

// ------------------------------------------------------------------ the studio and its pages
export function newStudio() {
    return { v: STUDIO_V, pages: [newPage()], at: 0, next: 1 };
}
export function newPage(bg = 'paper:cream') {
    return { bg, items: [] };
}

export const page = (st) => st.pages[st.at];
export const itemAt = (P, k) => P.items.find((it) => it.k === k) || null;

/** Keep a sticker on the page (its centre inside it), its size in range and its turn in [0, 2π). */
export function clampItem(it) {
    it.x = Math.min(PAGE_W, Math.max(0, it.x));
    it.y = Math.min(PAGE_H, Math.max(0, it.y));
    it.s = Math.min(MAX_S, Math.max(MIN_S, it.s));
    it.r = ((it.r % TAU) + TAU) % TAU;
    if (Math.abs(it.r - TAU) < 1e-9) it.r = 0;
    it.f = !!it.f;
    return it;
}

/** Add a sticker to the current page. Returns the new item, or null (unknown sticker or a full page). */
export function addSticker(st, id, x = PAGE_W / 2, y = PAGE_H / 2, s = 1) {
    const P = page(st);
    if (!BY_ID[id] || P.items.length >= MAX_ITEMS) return null;
    const it = clampItem({ k: st.next++, id, x, y, s, r: 0, f: false });
    P.items.push(it);
    return it;
}

export function removeItem(st, k) {
    const P = page(st), i = P.items.findIndex((it) => it.k === k);
    if (i < 0) return false;
    P.items.splice(i, 1);
    return true;
}

/** Copy a sticker a little down and to the right, on top of everything. */
export function duplicate(st, k) {
    const src = itemAt(page(st), k);
    if (!src) return null;
    const it = addSticker(st, src.id, src.x + 40, src.y + 40, src.s);
    if (it) { it.r = src.r; it.f = src.f; clampItem(it); }
    return it;
}

/** Change a sticker's place, size, turn or flip, kept in range. */
export function setItem(st, k, ch) {
    const it = itemAt(page(st), k);
    if (!it) return null;
    for (const key of ['x', 'y', 's', 'r', 'f']) if (key in ch) it[key] = ch[key];
    return clampItem(it);
}

/** Move a sticker in the stack: 'up' or 'down' one, or to the 'top' or 'bottom'. */
export function restack(st, k, how) {
    const P = page(st), i = P.items.findIndex((it) => it.k === k);
    if (i < 0) return false;
    const [it] = P.items.splice(i, 1);
    const j = how === 'top' ? P.items.length : how === 'bottom' ? 0 : how === 'up' ? Math.min(P.items.length, i + 1) : Math.max(0, i - 1);
    P.items.splice(j, 0, it);
    return j !== i;
}

export function setBackdrop(st, bg) {
    if (!isBackdrop(bg)) return false;
    page(st).bg = bg;
    return true;
}

export function addPage(st, bg) {
    if (st.pages.length >= MAX_PAGES) return false;
    st.pages.splice(st.at + 1, 0, newPage(bg && isBackdrop(bg) ? bg : page(st).bg));
    st.at++;
    return true;
}

/** Remove the current page; the last page left is emptied instead. */
export function deletePage(st) {
    if (st.pages.length === 1) { st.pages[0] = newPage(); return true; }
    st.pages.splice(st.at, 1);
    st.at = Math.min(st.at, st.pages.length - 1);
    return true;
}

export function gotoPage(st, i) {
    if (i < 0 || i >= st.pages.length) return false;
    st.at = i;
    return true;
}

// ------------------------------------------------------------------ geometry (shared by the view and the tests)
/** A sticker's half size in page units, from its picture's natural size (w × h). */
export function halfSize(it, w = 1, h = 1) {
    const k = (STICKER * it.s) / Math.max(w, h, 1);
    return { hw: (w * k) / 2, hh: (h * k) / 2 };
}
/** A page point in a sticker's own frame (unturned, unflipped, centred). */
export function toLocal(it, x, y) {
    const dx = x - it.x, dy = y - it.y, c = Math.cos(-it.r), s = Math.sin(-it.r);
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    return { x: it.f ? -lx : lx, y: ly };
}
/** A point in a sticker's own frame back on the page. */
export function toPage(it, lx, ly) {
    const fx = it.f ? -lx : lx, c = Math.cos(it.r), s = Math.sin(it.r);
    return { x: it.x + fx * c - ly * s, y: it.y + fx * s + ly * c };
}
/** The topmost sticker whose box holds a page point (`size(it)` gives its picture's natural w, h). */
export function hitBox(P, x, y, size = () => ({ w: 1, h: 1 })) {
    for (let i = P.items.length - 1; i >= 0; i--) {
        const it = P.items[i], { w, h } = size(it), { hw, hh } = halfSize(it, w, h), l = toLocal(it, x, y);
        if (Math.abs(l.x) <= hw && Math.abs(l.y) <= hh) return it;
    }
    return null;
}

// ------------------------------------------------------------------ saving
export function serializeStudio(st) {
    return JSON.parse(JSON.stringify({ v: st.v, pages: st.pages, at: st.at, next: st.next }));
}

/** A studio from saved data. Unknown stickers and backdrops are dropped rather than failing the whole studio. */
export function deserializeStudio(d) {
    if (!d || typeof d !== 'object' || d.v !== STUDIO_V || !Array.isArray(d.pages)) throw new Error('not a studio save');
    const st = { v: STUDIO_V, pages: [], at: 0, next: 1 };
    for (const p of d.pages.slice(0, MAX_PAGES)) {
        if (!p || typeof p !== 'object') continue;
        const P = newPage(isBackdrop(p.bg) ? p.bg : 'paper:cream');
        for (const it of Array.isArray(p.items) ? p.items.slice(0, MAX_ITEMS) : []) {
            if (!it || !BY_ID[it.id] || ![it.x, it.y, it.s, it.r].every(Number.isFinite)) continue;
            P.items.push(clampItem({ k: st.next++, id: it.id, x: it.x, y: it.y, s: it.s, r: it.r, f: !!it.f }));
        }
        st.pages.push(P);
    }
    if (!st.pages.length) st.pages.push(newPage());
    st.at = Number.isInteger(d.at) ? Math.min(Math.max(0, d.at), st.pages.length - 1) : 0;
    return st;
}
