// The stage: the painted backdrop, a full-screen event picture (CG) and the people standing in front of it. DOM
// images, not canvas, so the browser decodes and scales them at full quality. Every picture comes in several widths
// (dev/art/export.py); the stage picks the smallest one that covers the screen at its real pixel density, so a
// phone gets a sharp 2880 or 3840 backdrop and a small window gets a light 1280. Reads G.stage; never writes G.

import { MAX_DPR } from '../config.js';

export const WIDE = [1280, 1920, 2880, 3840];
export const POR = [480, 800, 1200];
/** The looks each portrait was painted in. Others fall back: angry → sad, smug → happy, anything else → neutral. */
export const LOOKS = {
    cinder: ['neutral', 'happy', 'blush', 'sad', 'angry', 'smug'],
    vesper: ['neutral', 'happy', 'blush', 'sad'],
    lenore: ['neutral', 'happy', 'blush', 'sad'],
    nerys: ['neutral', 'happy', 'blush', 'sad'],
    bryony: ['neutral', 'happy', 'blush', 'sad'],
    orrin: ['neutral'],
    ysolde: ['neutral'],
};
const FALLBACK = { angry: 'sad', smug: 'happy' };

const dpr = () => Math.min(window.devicePixelRatio || 1, MAX_DPR);
const pick = (list, px) => list.find((w) => w >= px) ?? list[list.length - 1];

export function look(who, expr) {
    const have = LOOKS[who] || ['neutral'];
    if (have.includes(expr)) return expr;
    const f = FALLBACK[expr];
    return f && have.includes(f) ? f : 'neutral';
}

/** The URL of a portrait at a CSS height (px) on this screen. */
export function porUrl(who, expr, cssW) {
    const e = look(who, expr);
    return `art/por/${who}${e === 'neutral' ? '' : '-' + e}-${pick(POR, cssW * dpr())}.webp`;
}

/** The URL of a backdrop or CG wide enough to cover a box of this CSS size. */
export function wideUrl(folder, id, cssW, cssH) {
    const need = Math.max(cssW, cssH * 16 / 9) * dpr();
    return `art/${folder}/${id}-${pick(WIDE, need)}.webp`;
}

const loaded = new Map();         // url → Promise that resolves when it has decoded
export function preload(url) {
    if (!loaded.has(url)) {
        const im = new Image();
        im.decoding = 'async';
        im.src = url;
        loaded.set(url, (im.decode ? im.decode() : new Promise((r) => { im.onload = r; })).catch(() => {}));
    }
    return loaded.get(url);
}

/** One full-screen layer that crossfades between pictures. */
class Fader {
    constructor(el, folder) {
        this.el = el;
        this.folder = folder;
        this.id = null;
        this.url = null;
        this.top = null;
    }
    set(id, w, h) {
        if (!id) {
            if (this.id === null) return;
            this.id = null; this.url = null;
            for (const im of this.el.querySelectorAll('img')) { im.classList.remove('on'); setTimeout(() => im.remove(), 700); }
            this.top = null;
            return;
        }
        const url = wideUrl(this.folder, id, w, h);
        if (id === this.id && url === this.url) return;
        // the same picture at a sharper size: swap without a fade once it has decoded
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
                if (old) { old.classList.remove('on'); setTimeout(() => old.remove(), sharper ? 50 : 700); }
            });
        });
    }
}

export class Stage {
    constructor() {
        this.bg = new Fader(document.getElementById('bg'), 'bg');
        this.cg = new Fader(document.getElementById('cg'), 'cg');
        this.actorsEl = document.getElementById('actors');
        this.actors = new Map();      // id → { el, pos, expr }
        this.w = 0; this.h = 0;
    }

    size() {
        const vv = window.visualViewport;
        this.w = Math.round(vv ? vv.width : innerWidth);
        this.h = Math.round(vv ? vv.height : innerHeight);
    }

    /** How tall a portrait stands, in CSS px. */
    porH() { return Math.min(this.h * 0.9, this.w * 1.25); }

    /**
     * Show the stage. bg and cg are picture ids (or null); actors are [{ id, expr, pos }] with pos l, c or r;
     * speaker is the id of whoever is talking (the others step back a little).
     */
    show({ bg, cg, actors = [], speaker = null }) {
        this.size();
        this.bg.set(bg, this.w, this.h);
        this.cg.set(cg, this.w, this.h);
        const narrow = this.w < this.h * 0.8;
        const H = this.porH();
        const keep = new Set();
        for (const a of actors) {
            keep.add(a.id);
            let A = this.actors.get(a.id);
            if (!A) {
                const el = document.createElement('img');
                el.className = 'actor';
                el.alt = '';
                el.draggable = false;
                this.actorsEl.appendChild(el);
                A = { el, pos: null, url: null };
                this.actors.set(a.id, A);
                requestAnimationFrame(() => el.classList.add('in'));
            }
            const url = porUrl(a.id, a.expr, H * 0.62);
            if (url !== A.url) {
                A.url = url;
                preload(url).then(() => { if (A.url === url) A.el.src = url; });
            }
            const x = narrow ? { l: 26, c: 50, r: 74 }[a.pos] : { l: 24, c: 50, r: 76 }[a.pos];
            A.el.style.left = x + '%';
            A.el.style.height = Math.round(H) + 'px';
            A.el.classList.toggle('dim', !!speaker && speaker !== a.id && actors.length > 1);
            A.el.classList.toggle('front', speaker === a.id);
        }
        for (const [id, A] of this.actors) {
            if (keep.has(id)) continue;
            this.actors.delete(id);
            A.el.classList.remove('in');
            setTimeout(() => A.el.remove(), 500);
        }
    }

    /** Warm the cache with every look of the people on stage, so an expression change never flashes. */
    warm(ids) {
        this.size();
        const H = this.porH();
        for (const id of ids) for (const e of LOOKS[id] || []) preload(porUrl(id, e, H * 0.62));
    }
}
