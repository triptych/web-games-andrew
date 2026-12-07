// StoryCrafter — the screens over the desk: a stack of modal sheets (contents, map, arrival, album, settings...),
// toasts, and Folio the guide. Reads G; changes it only through the act() it is given.

import { BY_ID, ELEMENTS } from '../sim/data/elements.js';
import { TALES, TALE_BY_ID, VILLAGES, VILLAGE_BY_ID, START, mainCount } from '../sim/data/tales.js';
import { BOOKS, BOOK_BY_ID } from '../sim/data/books.js';
import { villageOpen, bookOpen, bookDone, bookSparks, bookAt } from '../sim/game.js';
import { elSrc } from '../view/stage.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const KIND_NAME = { person: 'Person', beast: 'Creature', thing: 'Thing', place: 'Place', magic: 'Magic' };

// ------------------------------------------------------------------ pictures not painted yet
// A sticker whose picture is missing gets a painted badge in its book's colour with its name on it, so the game
// still plays (and reads) while art is on its way. Scenes and places just fall back to their paper backgrounds.
const badgeCache = {};
export function badge(id) {
    if (badgeCache[id]) return badgeCache[id];
    const e = BY_ID[id], col = BOOK_BY_ID[e?.book]?.colour || '#a8303a';
    const words = (e?.name || '?').split(' ');
    const lines = [];
    for (const w of words) { const l = lines[lines.length - 1]; if (l && (l + ' ' + w).length <= 11) lines[lines.length - 1] = l + ' ' + w; else lines.push(w); }
    const y0 = 128 - (lines.length - 1) * 15;
    const text = lines.slice(0, 4).map((l, i) => `<text x="128" y="${y0 + i * 30}">${esc(l)}</text>`).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><circle cx="128" cy="128" r="112" fill="${col}" stroke="#fff" stroke-width="12"/>`
        + `<circle cx="128" cy="128" r="92" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-dasharray="6 8"/>`
        + `<g font-family="Georgia,serif" font-size="27" fill="#fff8e8" text-anchor="middle" dominant-baseline="middle">${text}</g></svg>`;
    return (badgeCache[id] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
}
window.addEventListener('error', (e) => {
    const im = e.target;
    if (!(im instanceof HTMLImageElement) || im.dataset.fell) return;
    const m = /art\/el-([a-z0-9]+)\.webp/.exec(im.getAttribute('src') || '');
    im.dataset.fell = '1';
    if (m) im.src = badge(m[1]);
    else im.classList.add('nopic');
}, true);

// ------------------------------------------------------------------ the screen stack
const stack = [];
let shownAt = 0;
let downAt = -1;
// a click whose press began before the screen opened (the finger that opened it) must not act on it
window.addEventListener('pointerdown', () => { downAt = performance.now(); }, true);
window.addEventListener('click', (e) => {
    if (!e.target.closest('.screen')) return;
    if (downAt >= 0 && downAt < shownAt) { e.stopPropagation(); e.preventDefault(); }
}, true);

export function show(id) {
    const el = $(id);
    if (!el) return;
    const i = stack.indexOf(id);
    if (i >= 0) stack.splice(i, 1);
    stack.push(id);
    el.hidden = false;
    el.style.zIndex = String(50 + stack.length);
    shownAt = performance.now();
    const f = el.querySelector('.btn.primary:not([hidden])') || el.querySelector('button:not([hidden])');
    if (f && matchMedia('(pointer: fine)').matches) f.focus({ preventScroll: true });
}
export function hide(id) {
    const el = $(id);
    if (el) el.hidden = true;
    const i = stack.indexOf(id);
    if (i >= 0) stack.splice(i, 1);
    if (document.activeElement && el?.contains(document.activeElement)) document.activeElement.blur();
}
export const top = () => stack[stack.length - 1] || null;
export const isOpen = (id) => stack.includes(id);
export const anyOpen = () => stack.length > 0;
export function hideAll() { for (const id of [...stack]) hide(id); }

// ------------------------------------------------------------------ toasts
export function toast(text, { el = null, warn = false, life = 3.2 } = {}) {
    const box = $('toasts');
    while (box.children.length > 3) box.firstChild.remove();
    const t = document.createElement('div');
    t.className = 'toast' + (warn ? ' warn' : '');
    t.style.setProperty('--life', `${life}s`);
    if (el && BY_ID[el]) { const im = document.createElement('img'); im.src = elSrc(el); im.alt = ''; t.appendChild(im); }
    const s = document.createElement('span'); s.textContent = text; t.appendChild(s);
    box.appendChild(t);
    setTimeout(() => t.remove(), (life + 0.5) * 1000);
}

// ------------------------------------------------------------------ Folio, the guide
const TIPS = {
    start: 'Hello! I\'m Folio, your little book. Drag a sticker from the sheet onto an empty space on my page, or tap a sticker and then a space.',
    ready: 'Every space is full! Press "Tell the Tale!" and we\'ll see how it ends.',
    craft: 'That ending crafted a brand-new sticker! It\'s on your sheet now, marked "new!". Other tales will need it.',
    page: 'A new page! Turn to it with the arrows at the sides of the book, or pick it from the Pages list.',
    map: 'The magic is coming back! A new village has appeared. Open the Map to travel there.',
    shelf: 'A new book! Open the Shelf at the top to see every book in the library, and tap one to step inside it.',
    oops: 'Quests marked ✦ restore magic. If a telling doesn\'t meet one, swap a sticker and try again. Odd choices make funny endings!',
};
export class Guide {
    constructor(settings, save) {
        this.settings = settings; this.save = save; this.queue = [];
        $('guide-ok').addEventListener('click', () => this.dismiss());
    }
    tip(key) {
        if (this.settings.guide[key] || this.queue.includes(key) || this.cur === key) return;
        this.queue.push(key);
        if (!this.cur) this._next();
    }
    _next() {
        const k = this.queue.shift();
        this.cur = k || null;
        if (!k) { $('guide').hidden = true; return; }
        $('guide-text').textContent = TIPS[k];
        $('guide').hidden = false;
    }
    dismiss() {
        if (!this.cur) return;
        this.settings.guide[this.cur] = true;
        this.save();
        this._next();
    }
    hideNow() { $('guide').hidden = true; }
    resume() { if (this.cur) $('guide').hidden = false; }
    reset() { this.queue = []; this.cur = null; $('guide').hidden = true; }
}

// ------------------------------------------------------------------ top bar
export function renderTop(G) {
    const B = BOOK_BY_ID[bookAt(G)];
    $('where').textContent = VILLAGE_BY_ID[G.at].name;
    $('where').title = `${B.title}: ${VILLAGE_BY_ID[G.at].name}`;
    document.body.dataset.book = B.id;
    // the sparks of the book you are in (a finished book shows all of its sparks lit)
    const n = mainCount(B.id), lit0 = bookDone(G, B.id) ? n : bookSparks(G, B.id);
    $('spark-count').textContent = `${lit0} / ${n}`;
    $('sparks').title = `Sparks of magic restored in ${B.short}`;
    const stars = $('spark-stars');
    if (stars.children.length !== n || stars.dataset.book !== B.id) { stars.innerHTML = '<i></i>'.repeat(n); stars.dataset.book = B.id; delete stars.dataset.ready; }
    [...stars.children].forEach((s, i) => {
        const lit = i < lit0;
        if (lit && !s.classList.contains('lit') && stars.dataset.ready) { s.classList.add('new'); setTimeout(() => s.classList.remove('new'), 1600); }
        s.classList.toggle('lit', lit);
    });
    stars.dataset.ready = '1';
    $('btn-box').hidden = !G.free;
    const mapBtn = document.querySelector('.tbtn[data-act="map"]');
    mapBtn.classList.toggle('glow', VILLAGES.some((v) => v.book === B.id && villageOpen(G, v.id) && !G.visited[v.id]));
    const shelf = document.querySelector('.tbtn[data-act="shelf"]');
    shelf.hidden = !BOOKS.some((b) => b.id !== 'kingdom' && bookOpen(G, b.id));
    shelf.classList.toggle('glow', BOOKS.some((b) => b.id !== B.id && unseenBook(G, b.id)));
}

/** A book that is open on the shelf but that you haven't set foot in yet. */
export const unseenBook = (G, b) => bookOpen(G, b) && !VILLAGES.some((v) => v.book === b && G.visited[v.id]);

// ------------------------------------------------------------------ contents
export function renderContents(G, current, onPick) {
    const list = $('contents-list');
    list.innerHTML = '';
    const here = TALE_BY_ID[current]?.book || bookAt(G);
    // the book you are reading first, then the others you have opened
    const books = [BOOK_BY_ID[here], ...BOOKS.filter((b) => b.id !== here)].filter((b) => bookOpen(G, b.id));
    for (const B of books) {
        if (books.length > 1) list.insertAdjacentHTML('beforeend', `<h3 class="cbook" style="--bk:${B.colour}">${esc(B.title)}</h3>`);
        renderContentsBook(G, B.id, current, onPick, list);
    }
}
function renderContentsBook(G, book, current, onPick, list) {
    for (const v of VILLAGES.filter((x) => x.book === book)) {
        const sec = document.createElement('div');
        sec.className = 'cv';
        const open = G.visited[v.id];
        const tales = v.tales.filter((t) => G.pages.includes(t));
        sec.innerHTML = `<h3 class="${open || tales.length ? '' : 'locked'}">${esc(v.name)}</h3>`;
        if (!tales.length) {
            const need = villageOpen(G, v.id) ? 'Travel here on the map.' : `Lost in the grey. Restore ${v.need} ${BOOK_BY_ID[book].short} sparks to find it.`;
            sec.insertAdjacentHTML('beforeend', `<div class="none">${esc(need)}</div>`);
        }
        for (const t of tales) {
            const T = TALE_BY_ID[t];
            const main = T.quests.filter((q) => q.main), rest = T.quests.filter((q) => !q.main);
            const mainDone = main.filter((q) => G.done[q.id]).length, restDone = rest.filter((q) => G.done[q.id]).length;
            const b = document.createElement('button');
            if (t === current) b.className = 'here';
            b.innerHTML = `<span>${esc(T.title)}</span><span class="st">${main.length ? `<b>✦</b> ${mainDone}/${main.length} · ` : ''}${restDone}/${rest.length} secret</span>`;
            b.addEventListener('click', () => onPick(t));
            sec.appendChild(b);
        }
        list.appendChild(sec);
    }
}

// ------------------------------------------------------------------ the map
export function renderMap(G, book, onTravel) {
    const B = BOOK_BY_ID[book];
    const pins = $('map-pins');
    pins.innerHTML = '';
    const img = $('map-img');
    if (img.getAttribute('src') !== `art/${B.map}.webp`) { img.classList.remove('nopic'); delete img.dataset.fell; img.src = `art/${B.map}.webp`; }
    img.alt = B.title;
    $('map-box').style.setProperty('--bk', B.colour);
    $('map-title').textContent = B.title;
    $('map-shelf').hidden = !BOOKS.some((b) => b.id !== 'kingdom' && bookOpen(G, b.id));
    const sparks = bookSparks(G, book);
    $('map-info').textContent = 'Tap a place to travel there.';
    for (const v of VILLAGES.filter((x) => x.book === book)) {
        const open = villageOpen(G, v.id);
        if (!open) {
            const f = document.createElement('div');
            f.className = 'fog';
            f.style.left = `${v.x * 100}%`; f.style.top = `${v.y * 100}%`;
            pins.appendChild(f);
        }
        const b = document.createElement('button');
        b.className = 'pin' + (G.at === v.id ? ' here' : '') + (open ? '' : ' locked') + (open && !G.visited[v.id] ? ' new' : '');
        b.style.left = `${v.x * 100}%`; b.style.top = `${v.y * 100}%`;
        if (!open) b.dataset.need = `✦${v.need}`;
        b.innerHTML = `<span class="flag">${esc(open ? v.name : '???')}</span><span class="dot"></span>`;
        b.setAttribute('aria-label', open ? v.name : `A lost place: restore ${v.need} sparks`);
        const info = () => {
            $('map-info').textContent = open
                ? `${v.name}: ${v.blurb}${G.at === v.id ? ' (You are here.)' : ''}`
                : `Lost in the grey. Restore ${v.need} sparks of magic in ${B.short} to find it (you have ${sparks}).`;
        };
        b.addEventListener('pointerenter', info);
        b.addEventListener('focus', info);
        b.addEventListener('click', () => { info(); if (open) onTravel(v.id); });
        pins.appendChild(b);
    }
}

// ------------------------------------------------------------------ the library shelf
export function renderShelf(G, onOpen) {
    const shelf = $('shelf');
    shelf.innerHTML = '';
    const here = bookAt(G);
    const done = BOOKS.filter((b) => bookDone(G, b.id)).length;
    $('shelf-note').textContent = done === BOOKS.length
        ? 'Every book on the shelf is full of stories. Open any of them and play.'
        : `${done} of ${BOOKS.length} books restored. Finish a book's last tale to open the next ones.`;
    for (const B of BOOKS) {
        const open = bookOpen(G, B.id), full = bookDone(G, B.id);
        const n = mainCount(B.id), lit = full ? n : bookSparks(G, B.id);
        const b = document.createElement('button');
        b.className = 'bk-cover' + (open ? '' : ' locked') + (full ? ' full' : '') + (B.id === here ? ' here' : '') + (unseenBook(G, B.id) ? ' new' : '');
        b.style.setProperty('--bk', B.colour);
        b.dataset.book = B.id;
        const needs = B.needs.map((x) => BOOK_BY_ID[x].short);
        const state = !open ? `Opens when ${needs.length > 1 ? needs.slice(0, -1).join(', ') + ' and ' + needs[needs.length - 1] : needs[0]} ${needs.length > 1 ? 'are' : 'is'} finished`
            : full ? 'Finished ✓' : `✦ ${lit} / ${n} sparks`;
        b.innerHTML = `<span class="art"><img alt="" loading="lazy"></span><span class="ct"></span><span class="cg"></span><span class="cs"></span>`;
        b.querySelector('img').src = `art/cover-${B.id}.webp`;
        b.querySelector('.ct').textContent = B.title;
        b.querySelector('.cg').textContent = open ? B.blurb : B.genre;
        b.querySelector('.cs').textContent = (B.id === here ? 'Reading now · ' : '') + state;
        b.setAttribute('aria-label', `${B.title}. ${state}`);
        b.addEventListener('click', () => { if (open) onOpen(B.id); else toast(`${B.title} is still locked. ${state}.`); });
        shelf.appendChild(b);
    }
}

// ------------------------------------------------------------------ arriving in a village
export function renderArrive(village, gifts, pages) {
    const v = VILLAGE_BY_ID[village];
    $('arrive-img').src = `art/village-${v.id}.webp`;
    $('arrive-img').alt = v.name;
    $('arrive-name').textContent = v.name;
    $('arrive-blurb').textContent = v.blurb;
    const box = $('arrive-gifts');
    box.innerHTML = '';
    if (gifts.length || pages.length) box.insertAdjacentHTML('beforeend', '<div class="gifts-head">The villagers give you</div>');
    gifts.forEach((id, i) => box.appendChild(giftCard(id, i)));
    pages.forEach((t, i) => box.appendChild(pageCard(t, gifts.length + i)));
}

export function giftCard(id, i = 0) {
    const d = document.createElement('div');
    d.className = 'gift';
    d.style.animationDelay = `${0.15 + i * 0.12}s`;
    d.innerHTML = `<img alt=""><span></span>`;
    d.querySelector('img').src = elSrc(id);
    d.querySelector('span').textContent = BY_ID[id].name;
    return d;
}
export function pageCard(t, i = 0) {
    const d = document.createElement('div');
    d.className = 'gift leaf';
    d.style.animationDelay = `${0.15 + i * 0.12}s`;
    d.innerHTML = `<b>❦</b><span></span>`;
    d.querySelector('span').textContent = TALE_BY_ID[t].title;
    return d;
}

// ------------------------------------------------------------------ the album
// Where each sticker comes from, for the album's notes.
const SOURCE = {};
for (const id of START.found) SOURCE[id] = 'in your book from the very start';
for (const v of VILLAGES) for (const id of v.gifts) SOURCE[id] ||= `a gift from ${v.name}`;
for (const T of TALES) {
    for (const q of T.quests) for (const id of q.give) SOURCE[id] ||= `a reward in "${T.title}"`;
    for (const beat of T.beats) for (const v of beat) {
        if (!v.make) continue;
        const ids = typeof v.make === 'string' ? v.make.split(' ') : Object.values(v.make.map || {});
        for (const id of ids) if (BY_ID[id]) SOURCE[id] ||= `crafted in "${T.title}"`;
    }
}

export class Album {
    constructor(game) {
        this.game = game; this.kind = 'all'; this.book = 'all';
        $('album-books').addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            this.book = b.dataset.book;
            this.render();
        });
        $('album-tabs').addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            this.kind = b.dataset.kind;
            for (const x of $('album-tabs').children) x.classList.toggle('on', x === b);
            this.render();
        });
        $('album-grid').addEventListener('click', (e) => { const n = e.target.closest('.stk'); if (n) this.detail(n.dataset.id); });
    }
    render() {
        const G = this.game();
        const books = BOOKS.filter((b) => bookOpen(G, b.id));
        if (!books.some((b) => b.id === this.book)) this.book = 'all';
        const tabs = $('album-books');
        tabs.hidden = books.length < 2;
        tabs.innerHTML = [{ id: 'all', short: 'Every book' }, ...books].map((b) => `<button data-book="${b.id}" class="${b.id === this.book ? 'on' : ''}">${esc(b.short)}</button>`).join('');
        // a book you haven't opened keeps its stickers a secret, unless you already own some of them
        const shown = (e) => bookOpen(G, e.book) || G.found[e.id];
        const all = ELEMENTS.filter((e) => shown(e) && (this.kind === 'all' || e.tags[0] === this.kind) && (this.book === 'all' || e.book === this.book));
        const pool = ELEMENTS.filter((e) => this.book === 'all' || e.book === this.book);
        $('album-count').textContent = `${pool.filter((e) => G.found[e.id]).length} of ${pool.length} found`;
        const grid = $('album-grid');
        grid.innerHTML = '';
        for (const e of all) {
            const got = !!G.found[e.id];
            const n = document.createElement('button');
            n.className = 'stk' + (got ? '' : ' unknown');
            n.dataset.id = e.id;
            n.innerHTML = `<img alt="" loading="lazy" decoding="async"><span></span>`;
            n.querySelector('img').src = elSrc(e.id);
            n.querySelector('span').textContent = got ? e.name : '???';
            grid.appendChild(n);
        }
        $('album-detail').textContent = 'Tap a sticker to read about it. Grey ones are still out there to find or craft.';
    }
    detail(id) {
        const G = this.game(), e = BY_ID[id];
        const box = $('album-detail');
        if (!G.found[id]) { box.textContent = `A ${KIND_NAME[e.tags[0]].toLowerCase()} you haven't found yet${SOURCE[id] ? ` (hint: ${SOURCE[id].replace(/".*"/, `somewhere in ${BOOK_BY_ID[e.book].short}`)})` : ''}.`; return; }
        const traits = e.tags.slice(1).filter((t) => !['man', 'woman', 'named'].includes(t)).join(', ');
        box.innerHTML = `<b></b> · <i></i> <span></span>`;
        box.querySelector('b').textContent = e.name;
        box.querySelector('i').textContent = `${KIND_NAME[e.tags[0]]}${traits ? ` (${traits})` : ''}`;
        box.querySelector('span').textContent = `${e.says ? `"${e.says}" ` : ''}${SOURCE[id] ? `· ${SOURCE[id]}` : ''}`;
    }
}
