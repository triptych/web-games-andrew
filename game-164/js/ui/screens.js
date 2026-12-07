// StoryCrafter — the screens over the desk: a stack of modal sheets (contents, map, arrival, album, settings...),
// toasts, and Folio the guide. Reads G; changes it only through the act() it is given.

import { BY_ID, ELEMENTS } from '../sim/data/elements.js';
import { TALES, TALE_BY_ID, VILLAGES, VILLAGE_BY_ID, MAIN_COUNT, START } from '../sim/data/tales.js';
import { villageOpen } from '../sim/game.js';
import { elSrc } from '../view/stage.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const KIND_NAME = { person: 'Person', beast: 'Creature', thing: 'Thing', place: 'Place', magic: 'Magic' };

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
    $('where').textContent = VILLAGE_BY_ID[G.at].name;
    $('spark-count').textContent = `${G.sparks} / ${MAIN_COUNT}`;
    const stars = $('spark-stars');
    if (stars.children.length !== MAIN_COUNT) stars.innerHTML = '<i></i>'.repeat(MAIN_COUNT);
    [...stars.children].forEach((s, i) => {
        const lit = i < G.sparks;
        if (lit && !s.classList.contains('lit') && stars.dataset.ready) { s.classList.add('new'); setTimeout(() => s.classList.remove('new'), 1600); }
        s.classList.toggle('lit', lit);
    });
    stars.dataset.ready = '1';
    $('btn-box').hidden = !G.free;
    const mapBtn = document.querySelector('.tbtn[data-act="map"]');
    mapBtn.classList.toggle('glow', VILLAGES.some((v) => villageOpen(G, v.id) && !G.visited[v.id]));
}

// ------------------------------------------------------------------ contents
export function renderContents(G, current, onPick) {
    const list = $('contents-list');
    list.innerHTML = '';
    for (const v of VILLAGES) {
        const sec = document.createElement('div');
        sec.className = 'cv';
        const open = G.visited[v.id];
        const tales = v.tales.filter((t) => G.pages.includes(t));
        sec.innerHTML = `<h3 class="${open || tales.length ? '' : 'locked'}">${esc(v.name)}</h3>`;
        if (!tales.length) {
            const need = villageOpen(G, v.id) ? 'Travel here on the map.' : `Lost in the grey. Restore ${v.need} sparks to find it.`;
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
export function renderMap(G, onTravel) {
    const pins = $('map-pins');
    pins.innerHTML = '';
    $('map-info').textContent = 'Tap a village to travel there.';
    for (const v of VILLAGES) {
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
        b.setAttribute('aria-label', open ? v.name : `A lost village: restore ${v.need} sparks`);
        const info = () => {
            $('map-info').textContent = open
                ? `${v.name}: ${v.blurb}${G.at === v.id ? ' (You are here.)' : ''}`
                : `Lost in the grey. Restore ${v.need} sparks of magic to find it (you have ${G.sparks}).`;
        };
        b.addEventListener('pointerenter', info);
        b.addEventListener('focus', info);
        b.addEventListener('click', () => { info(); if (open) onTravel(v.id); });
        pins.appendChild(b);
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
        this.game = game; this.kind = 'all';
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
        const all = ELEMENTS.filter((e) => this.kind === 'all' || e.tags[0] === this.kind);
        $('album-count').textContent = `${Object.keys(G.found).length} of ${ELEMENTS.length} found`;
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
        if (!G.found[id]) { box.textContent = `A ${KIND_NAME[e.tags[0]].toLowerCase()} you haven't found yet${SOURCE[id] ? ` (hint: ${SOURCE[id].replace(/".*"/, 'somewhere in the kingdom')})` : ''}.`; return; }
        const traits = e.tags.slice(1).filter((t) => !['man', 'woman', 'named'].includes(t)).join(', ');
        box.innerHTML = `<b></b> · <i></i> <span></span>`;
        box.querySelector('b').textContent = e.name;
        box.querySelector('i').textContent = `${KIND_NAME[e.tags[0]]}${traits ? ` (${traits})` : ''}`;
        box.querySelector('span').textContent = `${e.says ? `"${e.says}" ` : ''}${SOURCE[id] ? `· ${SOURCE[id]}` : ''}`;
    }
}
