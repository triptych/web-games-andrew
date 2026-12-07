// StoryCrafter — the open book (a tale's picture, quests and endings on the left, its empty spaces on the right) and
// the sticker tray. Stickers go in by dragging, or by tapping a sticker and then a space (either order). Every change
// goes through the game's act(): this module only reads G and sends commands.

import { BY_ID } from '../sim/data/elements.js';
import { TALE_BY_ID, VILLAGE_BY_ID } from '../sim/data/tales.js';
import { fits } from '../sim/story.js';
import { foundList, ready, kindWords } from '../sim/game.js';
import { hint as botHint } from '../sim/bot.js';
import { elSrc } from '../view/stage.js';

const $ = (id) => document.getElementById(id);
const KIND_ICON = { being: '👤🐾', person: '👤', beast: '🐾', thing: '🗝', place: '🏰', magic: '✨' };
const pretty = (w) => w.charAt(0).toUpperCase() + w.slice(1).replace(/([a-z])([A-Z])/g, '$1 $2');

/** Every ending a tale can reach (read from its beats), in order of first appearance. */
const endsCache = {};
export function talesEndings(T) {
    if (endsCache[T.id]) return endsCache[T.id];
    const out = [];
    for (const beat of T.beats) for (const v of beat) if (v.end && !out.includes(v.end)) out.push(v.end);
    return (endsCache[T.id] = out);
}
export const endingName = (k) => `The ${pretty(k)} Ending`;

export class Book {
    constructor({ game, act, audio, onPlay, toast }) {
        this.game = game;          // () => G
        this.act = act;            // (cmd) => result, drains events
        this.audio = audio;
        this.onPlay = onPlay;
        this.toast = toast;
        this.page = 0;             // index into G.pages
        this.kind = 'all';
        this.mine = false;         // the tray shows only the stickers of the book this page belongs to
        this.picked = null;        // a sticker id waiting for a space
        this.pickedSlot = null;    // a slot key waiting for a sticker
        this.drag = null;
        this._wire();
    }

    get G() { return this.game(); }
    get tale() { return this.G.pages[this.page]; }
    get T() { return TALE_BY_ID[this.tale]; }

    goto(taleId) {
        const i = this.G.pages.indexOf(taleId);
        if (i < 0) return;
        if (i !== this.page) { this.audio.fx('page'); $('book').classList.remove('turn'); void $('book').offsetWidth; $('book').classList.add('turn'); }
        this.page = i;
        this.picked = null; this.pickedSlot = null;
        this.render();
    }
    flip(d) {
        const n = this.G.pages.length;
        const i = this.page + d;
        if (i < 0 || i >= n) return;
        this.goto(this.G.pages[i]);
    }

    // ------------------------------------------------------------------ render
    render() {
        if (this.page >= this.G.pages.length) this.page = 0;
        this.renderLeft();
        this.renderSlots();
        this.renderTray();
    }

    renderLeft() {
        const G = this.G, T = this.T;
        $('tale-img').src = `art/tale-${T.id}.webp`;
        $('tale-img').alt = T.title;
        $('tale-title').textContent = T.title;
        $('tale-blurb').textContent = T.blurb;
        const qs = [...T.quests].sort((a, b) => (b.main ? 1 : 0) - (a.main ? 1 : 0));
        $('quests').innerHTML = '';
        for (const q of qs) {
            const li = document.createElement('li');
            li.dataset.q = q.id;
            li.className = (q.main ? 'main ' : '') + (G.done[q.id] ? 'done' : '');
            const gift = q.give.length ? `${q.give.length} sticker${q.give.length > 1 ? 's' : ''}` : '';
            const pages = q.pages.length ? `${q.pages.length} new page${q.pages.length > 1 ? 's' : ''}` : '';
            const reward = G.done[q.id] ? q.give.map((id) => BY_ID[id].name).join(', ') : [q.main ? 'a spark of magic' : '', gift, pages].filter(Boolean).join(' · ');
            li.innerHTML = `<span class="box"></span><span><span class="goal"></span><span class="reward"></span></span>`;
            li.querySelector('.goal').textContent = q.goal;
            li.querySelector('.reward').textContent = (G.done[q.id] ? 'Gave: ' : 'Reward: ') + (reward || 'the ending');
            $('quests').appendChild(li);
        }
        const all = talesEndings(T), seen = G.endings[T.id] || [];
        $('endings').innerHTML = '<span>Endings found</span>';
        all.forEach((k, i) => {
            const s = document.createElement('span');
            const got = seen.includes(k);
            s.className = 'seal' + (got ? '' : ' unseen');
            s.textContent = got ? pretty(k).charAt(0) : '?';
            s.title = got ? endingName(k) : 'An ending not yet found';
            $('endings').appendChild(s);
            void i;
        });
        const c = document.createElement('span');
        c.textContent = `${seen.length} / ${all.length}`;
        $('endings').appendChild(c);
    }

    renderSlots() {
        const G = this.G, T = this.T;
        const placed = G.placed[T.id] || {};
        const v = VILLAGE_BY_ID[T.village];
        $('page-no').textContent = `Page ${this.page + 1} of ${G.pages.length}`;
        $('page-village').textContent = v ? v.name : '';
        const box = $('slots');
        box.innerHTML = '';
        T.slots.forEach((s, i) => {
            const id = placed[s.k];
            const b = document.createElement('button');
            b.className = 'slot' + (id ? ' filled' : '') + (this.pickedSlot === s.k ? ' picked' : '');
            b.dataset.k = s.k;
            b.setAttribute('aria-label', `${s.label}: ${id ? BY_ID[id].name : 'empty, wants ' + kindWords(s.kinds)}`);
            b.style.setProperty('--rot', `${(i % 2 ? 3 : -3) + (i % 3) - 1}deg`);
            b.innerHTML = `<span class="well"></span><span class="key">${s.k}</span><span class="sname"></span><span class="label"></span>`;
            const well = b.querySelector('.well');
            if (id) {
                const im = document.createElement('img');
                im.src = elSrc(id); im.alt = BY_ID[id].name;
                well.appendChild(im);
                b.querySelector('.sname').textContent = BY_ID[id].name;
            } else {
                well.innerHTML = `<span class="kinds">${s.kinds.split(' ').map((k) => KIND_ICON[k] || '').join('')}</span>`;
            }
            b.querySelector('.label').textContent = s.label;
            b.title = `${s.label}: wants ${kindWords(s.kinds)}`;
            box.appendChild(b);
        });
        const ok = ready(G, T.id);
        $('btn-play').disabled = !ok;
        $('btn-play').classList.toggle('ready', ok);
        $('btn-clear').disabled = !Object.keys(placed).length;
        $('flip-prev').disabled = this.page === 0;
        $('flip-next').disabled = this.page >= G.pages.length - 1;
        this._marks();
    }

    renderTray() {
        const G = this.G;
        const grid = $('tray-grid');
        // the book filter only matters once stickers from more than one book are in the tray
        const multi = new Set(foundList(G).map((id) => BY_ID[id].book)).size > 1;
        $('tray-book').hidden = !multi;
        const mine = multi && this.mine, book = this.T?.book;
        $('tray-book').classList.toggle('on', mine);
        $('tray-book').setAttribute('aria-pressed', String(mine));
        const ids = foundList(G).filter((id) => (this.kind === 'all' || BY_ID[id].tags[0] === this.kind) && (!mine || BY_ID[id].book === book));
        // newest finds first, so a fresh craft is easy to spot
        ids.reverse();
        const have = new Map([...grid.children].map((n) => [n.dataset.id, n]));
        const frag = document.createDocumentFragment();
        for (const id of ids) {
            let n = have.get(id);
            if (!n) {
                n = document.createElement('button');
                n.className = 'stk';
                n.dataset.id = id;
                n.title = BY_ID[id].name;
                n.innerHTML = `<img alt="" loading="lazy" decoding="async"><span></span>`;
                n.querySelector('img').src = elSrc(id);
                n.querySelector('span').textContent = BY_ID[id].name;
            }
            frag.appendChild(n);
        }
        grid.replaceChildren(frag);
        this._marks();
        this._note();
    }

    /** Classes that follow the selection: used, fresh, picked, dimmed, slots that can take the picked sticker. */
    _marks() {
        const G = this.G, T = this.T;
        if (!T) return;
        const placed = Object.values(G.placed[T.id] || {});
        const slot = this.pickedSlot && T.slots.find((s) => s.k === this.pickedSlot);
        for (const n of $('tray-grid').children) {
            const id = n.dataset.id;
            n.classList.toggle('used', placed.includes(id));
            n.classList.toggle('fresh', !!G.fresh[id]);
            n.classList.toggle('picked', this.picked === id);
            n.classList.toggle('dim', !!slot && !fits(slot, BY_ID[id]));
        }
        const want = this.drag?.id || this.picked;
        for (const b of $('slots').children) {
            const s = T.slots.find((x) => x.k === b.dataset.k);
            if (!s) continue;
            const can = !!want && fits(s, BY_ID[want]);
            b.classList.toggle('can', can);
            b.classList.toggle('cant', !!want && !can);
            b.classList.toggle('picked', this.pickedSlot === s.k);
        }
    }

    _note() {
        const T = this.T;
        let t = 'Drag a sticker onto a space, or tap a sticker and then a space.';
        if (this.picked) t = `${BY_ID[this.picked].name}: now tap a space for it.`;
        else if (this.pickedSlot) { const s = T.slots.find((x) => x.k === this.pickedSlot); t = `${s.label}: pick ${kindWords(s.kinds)}.`; }
        $('tray-note').textContent = t;
    }

    unpick() { this.picked = null; this.pickedSlot = null; this._marks(); this._note(); }

    // ------------------------------------------------------------------ actions
    place(slot, el) {
        const ok = this.act({ t: 'place', tale: this.T.id, slot, el });
        this.unpick();
        if (ok) this.renderSlots();
        return ok;
    }
    peel(slot) {
        if (this.act({ t: 'remove', tale: this.T.id, slot })) this.renderSlots();
        this.unpick();
    }

    hint() {
        const h = botHint(this.G, this.T.id);
        this.toast(h.text, { el: h.el, life: 5 });
        if (h.slot) {
            const b = $('slots').querySelector(`[data-k="${h.slot}"]`);
            b?.classList.remove('hint'); void b?.offsetWidth; b?.classList.add('hint');
            if (this.mine && BY_ID[h.el].book !== this.T.book) { this.mine = false; this.renderTray(); }
            if (this.kind !== 'all' && BY_ID[h.el].tags[0] !== this.kind) this.setKind('all');
            const n = $('tray-grid').querySelector(`[data-id="${h.el}"]`);
            if (n) { n.classList.remove('hint'); void n.offsetWidth; n.classList.add('hint'); n.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
        }
    }

    setKind(k) {
        this.kind = k;
        for (const b of $('tray-tabs').children) b.classList.toggle('on', b.dataset.kind === k);
        this.renderTray();
    }

    // ------------------------------------------------------------------ input: taps and drags
    _wire() {
        $('tray-tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-kind]'); if (b) this.setKind(b.dataset.kind); });
        $('tray-book').addEventListener('click', () => { this.mine = !this.mine; this.renderTray(); });
        $('btn-play').addEventListener('click', () => this.onPlay());
        $('btn-hint').addEventListener('click', () => this.hint());
        $('btn-clear').addEventListener('click', () => { if (this.act({ t: 'clear', tale: this.T.id })) { this.audio.fx('peel'); this.render(); } });
        $('flip-prev').addEventListener('click', () => this.flip(-1));
        $('flip-next').addEventListener('click', () => this.flip(1));

        const down = (e) => {
            if (e.button > 0) return;
            const stk = e.target.closest('#tray-grid .stk');
            const slot = e.target.closest('#slots .slot');
            if (!stk && !slot) return;
            this.audio.init?.();
            const from = slot ? slot.dataset.k : null;
            const id = stk ? stk.dataset.id : (this.G.placed[this.T.id] || {})[from];
            this.press = { id, from, slot: !!slot, x: e.clientX, y: e.clientY, pid: e.pointerId, t: performance.now(), touch: e.pointerType === 'touch' };
            if (this.press.touch && id) this.holdTimer = setTimeout(() => { if (this.press && !this.drag) this._startDrag(e.clientX, e.clientY); }, 260);
        };
        const move = (e) => {
            const p = this.press;
            if (!p || e.pointerId !== p.pid) return;
            if (this.drag) { this._dragTo(e.clientX, e.clientY); return; }
            const dx = e.clientX - p.x, dy = e.clientY - p.y;
            const far = Math.hypot(dx, dy) > 8;
            // a touch that moves up or down first is a scroll; sideways (or a mouse) picks the sticker up
            if (far && p.id && (!p.touch || Math.abs(dx) > Math.abs(dy))) this._startDrag(e.clientX, e.clientY);
            else if (far && p.touch) { clearTimeout(this.holdTimer); this.press = null; }
        };
        const up = (e) => {
            const p = this.press;
            clearTimeout(this.holdTimer);
            if (!p || e.pointerId !== p.pid) return;
            this.press = null;
            if (this.drag) { this._drop(e.clientX, e.clientY); return; }
            this._tap(p);
        };
        const cancel = () => { clearTimeout(this.holdTimer); if (!this.drag) this.press = null; };
        window.addEventListener('pointerdown', down);
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', (e) => { if (this.drag) this._drop(e.clientX, e.clientY, true); cancel(); });
        // while a sticker is held, the page must not scroll under the finger
        document.addEventListener('touchmove', (e) => { if (this.drag) e.preventDefault(); }, { passive: false });
        $('desk').addEventListener('contextmenu', (e) => { if (e.target.closest('.stk, .slot')) e.preventDefault(); });
    }

    _tap(p) {
        if (!p.slot) { // a sticker in the tray
            if (this.pickedSlot) { this.place(this.pickedSlot, p.id); return; }
            this.picked = this.picked === p.id ? null : p.id;
            if (this.picked) this.audio.fx('peel', { vol: 0.5 });
            this._marks(); this._note();
            return;
        }
        // a space on the page
        if (this.picked) { this.place(p.from, this.picked); return; }
        if (p.id) { this.peel(p.from); return; }
        this.pickedSlot = this.pickedSlot === p.from ? null : p.from;
        this._marks(); this._note();
    }

    _startDrag(x, y) {
        const p = this.press;
        if (!p?.id) return;
        clearTimeout(this.holdTimer);
        this.drag = { id: p.id, from: p.from };
        this.picked = null; this.pickedSlot = null;
        const g = $('ghost');
        g.innerHTML = `<img src="${elSrc(p.id)}" alt="">`;
        g.classList.add('on');
        this.audio.fx('peel', { vol: 0.7 });
        if (p.from) { // lift it off the page while it's held
            const im = $('slots').querySelector(`[data-k="${p.from}"] img`);
            if (im) im.style.opacity = '0.25';
        }
        this._dragTo(x, y);
        this._marks();
    }

    _dragTo(x, y) {
        const g = $('ghost');
        g.style.transform = `translate(${x - 55}px, ${y - 70}px)`;
        const over = document.elementFromPoint(x, y)?.closest('#slots .slot');
        for (const b of $('slots').children) b.classList.toggle('over', b === over && b.classList.contains('can'));
    }

    _drop(x, y, cancelled = false) {
        const d = this.drag;
        this.drag = null;
        $('ghost').classList.remove('on');
        const over = cancelled ? null : document.elementFromPoint(x, y)?.closest('#slots .slot');
        if (over && over.dataset.k !== d.from) this.place(over.dataset.k, d.id);
        else if (!over && d.from && !cancelled) this.peel(d.from);
        else this.renderSlots();
        this._marks();
    }
}
