// The stage: the painted backdrop and the people standing in front of it. DOM images, not canvas, so the browser
// decodes and scales them at full quality. Every picture comes in several widths (dev/art/export.py); the stage
// picks the smallest one that covers the screen at its real pixel density. Adapted from game-170. Never writes G.

import { MAX_DPR } from '../config.js';

export const WIDE = [1280, 1920, 2752];
export const POR = [480, 800, 1200];
/** Width / height of each cut-out portrait (from export.py's crops), so a portrait is sized before it loads. */
export const ASPECT = {
    biscuit: 880 / 1699, bramble: 1149 / 2170, cinnabar: 1382 / 2325, thessaly: 1212 / 2139, pip: 1356 / 1952,
    hollis: 1240 / 2010, puffcap: 1103 / 2115, juniper: 850 / 2022, oakhart: 1403 / 2418,
    corvin: 1152 / 2400, sorrel: 1471 / 2237, lumi: 1367 / 2372, pebble: 1143 / 1885,
};
/** How tall each character stands, as a share of a grown-up: a cat on a stool, a little girl, a fairy, a small golem. */
const SCALE = { biscuit: 0.62, juniper: 0.7, puffcap: 0.72, pip: 0.6, oakhart: 1.04, hollis: 1.0, pebble: 0.66, sorrel: 0.9 };

const dpr = () => Math.min(window.devicePixelRatio || 1, MAX_DPR);
const pick = (list, px) => list.find((w) => w >= px) ?? list[list.length - 1];

export function porUrl(who, happy, cssW) {
    return `art/por/${who}${happy ? '-happy' : ''}-${pick(POR, cssW * dpr())}.webp`;
}
export function wideUrl(id, cssW, cssH) {
    const need = Math.max(cssW, cssH * 16 / 9) * dpr();
    return `art/bg/${id}-${pick(WIDE, need)}.webp`;
}

const loaded = new Map();
export function preload(url) {
    if (!loaded.has(url)) {
        const im = new Image();
        im.decoding = 'async';
        im.src = url;
        loaded.set(url, (im.decode ? im.decode() : new Promise((r) => { im.onload = r; im.onerror = r; })).catch(() => {}));
    }
    return loaded.get(url);
}

/** A full-screen layer that crossfades between pictures. */
class Fader {
    constructor(el) { this.el = el; this.id = null; this.url = null; this.top = null; }
    set(id, w, h) {
        const url = wideUrl(id, w, h);
        if (id === this.id && url === this.url) return;
        const sharper = id === this.id;
        this.id = id; this.url = url;
        preload(url).then(() => {
            if (this.url !== url) return;
            const im = document.createElement('img');
            im.alt = '';
            im.src = url;
            im.draggable = false;
            if (sharper) im.className = 'on now';
            this.el.appendChild(im);
            const old = this.top;
            this.top = im;
            requestAnimationFrame(() => {
                im.classList.add('on');
                if (old) { old.classList.remove('on'); setTimeout(() => old.remove(), sharper ? 50 : 800); }
            });
        });
    }
}

export class Stage {
    constructor() {
        this.bg = new Fader(document.getElementById('bg'));
        this.actorsEl = document.getElementById('actors');
        this.actors = new Map();
        this.w = 0; this.h = 0;
    }

    size() {
        const vv = window.visualViewport;
        this.w = Math.round(vv ? vv.width : innerWidth);
        this.h = Math.round(vv ? vv.height : innerHeight);
    }

    /** A grown-up's height in CSS px: tall enough that the face sits above the dialogue box. */
    fullH() { return Math.min(this.h * 0.92, this.w * 1.7, 1100); }

    /**
     * Show the stage: bg is a backdrop id; actors are [{ id, happy, pos }] with pos l, c or r;
     * speaker is whoever is talking (the others step back a little).
     */
    show({ bg, actors = [], speaker = null }) {
        this.size();
        this.bg.set(bg, this.w, this.h);
        const narrow = this.w < this.h * 0.8;
        const short = this.h < 500 && this.w > this.h * 1.3;
        const keep = new Set();
        for (const a of actors) {
            keep.add(a.id);
            let A = this.actors.get(a.id);
            if (!A) {
                const el = document.createElement('img');
                el.className = 'actor';
                el.alt = '';
                el.draggable = false;
                el.dataset.who = a.id;
                this.actorsEl.appendChild(el);
                A = { el, url: null, happy: false };
                this.actors.set(a.id, A);
                requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
            }
            const H = this.fullH() * (SCALE[a.id] || 0.95);
            const W = H * (ASPECT[a.id] || 0.55);
            const url = porUrl(a.id, a.happy, W);
            if (a.happy && !A.happy && A.url) { A.el.classList.remove('hop'); void A.el.offsetWidth; A.el.classList.add('hop'); }
            A.happy = a.happy;
            if (url !== A.url) {
                A.url = url;
                preload(url).then(() => { if (A.url === url) A.el.src = url; });
            }
            // a short landscape phone puts the dialogue on the right (style.css), so people stand on the left
            const x = short ? { l: 10, c: 21, r: 32 }[a.pos] : narrow ? { l: 28, c: 50, r: 70 }[a.pos] : { l: 30, c: 50, r: 68 }[a.pos];
            A.el.style.left = x + '%';
            A.el.style.height = Math.round(H) + 'px';
            A.el.style.width = Math.round(W) + 'px';
            A.el.classList.toggle('dim', !!speaker && speaker !== a.id && actors.length > 1);
            A.el.style.zIndex = speaker === a.id ? 2 : 1;
        }
        for (const [id, A] of this.actors) {
            if (keep.has(id)) continue;
            this.actors.delete(id);
            A.el.classList.remove('in');
            setTimeout(() => A.el.remove(), 500);
        }
    }

    /** Warm the cache with both looks of these people, so a smile never flashes. */
    warm(ids) {
        this.size();
        for (const id of ids) {
            const W = this.fullH() * (SCALE[id] || 0.95) * (ASPECT[id] || 0.55);
            preload(porUrl(id, false, W)); preload(porUrl(id, true, W));
        }
    }
}
