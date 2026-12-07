// StoryCrafter — the stage: a little puppet theatre in Canvas 2D that plays out a telling (G.last). It only reads the
// telling; it never touches G. Each scene names a verb and the slots it acts on ('love A B'); the stickers in those
// slots walk on, and the verb animates them, with particles, a camera shake and a pop of sound. Morphs swap a sticker
// for what it became, and crafted stickers float up and fly into the book.

import { BY_ID } from '../sim/data/elements.js';

const TAU = Math.PI * 2;
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const out = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - (1 - t) * (1 - t));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// how long each verb animates (seconds), and words that pop up with some of them
const DUR = { fight: 2, wed: 2.2, roar: 1.4, flee: 1.6, chase: 2, eat: 1.6, boom: 1.4, fly: 2, dance: 2, cheer: 1.8, morph: 1.6, steal: 1.8 };
const POP = { roar: 'ROAR!', boom: 'POOF!', eat: 'CHOMP!', laugh: 'Ha ha!', fight: 'BONK!', trick: 'Hee hee!', morph: 'POOF!', build: 'Tap tap!', wake: 'Yawn!' };

const imgCache = new Map();
export function loadImg(src) {
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise((res) => {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => res(im);
        im.onerror = () => res(null);
        im.src = src;
    });
    imgCache.set(src, p);
    return p;
}
export const elSrc = (id) => `art/el-${id}.webp`;

export class Stage {
    constructor(canvas, { onLine, onDone, audio, settings }) {
        this.cv = canvas;
        this.ctx = canvas.getContext('2d');
        this.onLine = onLine; this.onDone = onDone;
        this.audio = audio; this.settings = settings;
        this.open = false;
        this.parts = [];
        this.tintCache = new WeakMap();
    }

    resize() {
        const r = this.cv.getBoundingClientRect();
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
        this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    /** Start a telling. tale: the tale's data; told: G.last. Resolves once the art is loaded and the curtain rises. */
    async begin(tale, told) {
        this.tale = tale; this.told = told;
        this.open = false; this.done = false; this.closing = 0; this.closedFired = false; this.line = '';
        this.parts = []; this.shake = 0; this.flash = 0; this.time = 0;
        this.resize();
        const ids = new Set(Object.values(told.slots));
        for (const s of told.scenes) for (const id of s.made) ids.add(id);
        const [bg, ...ims] = await Promise.all([loadImg(`art/tale-${tale.id}.webp`), ...[...ids].map((id) => loadImg(elSrc(id)))]);
        this.bg = bg;
        this.imgs = Object.fromEntries([...ids].map((id, i) => [id, ims[i]]));
        this.actors = tale.slots.map((s, i) => this._actor(s.k, told.slots[s.k], i));
        this.props = [];
        this.curtain = 0; // 0 closed .. 1 open
        this.idx = -1;
        this.open = true;
        this.audio?.fx('curtain');
        this.next(true);
    }

    _actor(key, id, order) {
        const e = BY_ID[id];
        const kind = e.tags[0];
        let size = kind === 'thing' ? 0.2 : kind === 'magic' ? 0.18 : kind === 'place' ? 0.4 : 0.36;
        if (e.tags.includes('giant') || e.tags.includes('big')) size *= 1.22;
        if (e.tags.includes('wee') || e.tags.includes('small')) size *= 0.72;
        return {
            key, id, kind, order, size, img: this.imgs[id],
            on: false, x: 0, y: 0, tx: 0, alpha: 0, face: 1,
            grow: 1, tint: null, gone: false,
            verb: null, vt: 0, role: 0, partner: null, // the current animation
        };
    }

    // ------------------------------------------------------------------ flow
    /** Show the next line (or finish typing the current one). */
    next(first = false) {
        if (!this.open || this.done) return;
        if (!first && this.typing) { this.typed = this.line.length; return; }
        this.idx++;
        const sc = this.told.scenes[this.idx];
        if (!sc) { this.done = true; this.closing = 0.001; this.onLine(''); return; }
        this.line = sc.say; this.typed = 0; this.sceneT = 0;
        this._enact(sc);
    }

    skip() {
        if (!this.open) return;
        if (this.done) { this.closing = Math.max(this.closing, 0.41); return; }
        this.done = true;
        this.closing = 0.41; // the next frame reports the end
        this.onLine('');
    }

    close() { this.open = false; this.parts = []; }

    get typing() { return this.typed < (this.line?.length || 0); }

    _enact(sc) {
        const [verb, ...keys] = sc.act;
        const W = this.W;
        const named = keys.map((k) => this.actors.find((a) => a.key === k)).filter(Boolean);
        // everyone named comes on stage
        for (const a of named) {
            if (!a.on || a.gone) {
                a.on = true; a.gone = false;
                a.x = a.order % 2 ? W * 1.15 : -W * 0.15;
                a.alpha = 1;
            }
        }
        this._layout();
        // the verb
        const subj = named[0], obj = named[1];
        if (subj) {
            subj.verb = verb; subj.vt = 0; subj.role = 0; subj.partner = obj || null;
            if (obj) { obj.verb = verb; obj.vt = 0; obj.role = 1; obj.partner = subj; }
            if (obj && Math.abs(obj.tx - subj.tx) > 1) subj.face = obj.tx > subj.tx ? 1 : -1;
        }
        this.audio?.verb(verb);
        const pop = POP[verb];
        if (pop && subj) this._text(subj, pop);
        if (verb === 'boom') { this.flash = 1; this.shake = 14; }
        if (verb === 'roar') this.shake = 10;
        // morphs and crafts
        if (sc.morph && sc.made[0]) {
            const a = this.actors.find((x) => x.key === sc.morph);
            if (a) { a.morphTo = sc.made[0]; a.morphT = verb === 'morph' || verb === 'gold' ? 0.55 : 0.4; a.morphAt = 0; }
            for (const id of sc.made.slice(1)) this._prop(id);
        } else {
            for (const id of sc.made) this._prop(id);
        }
    }

    _prop(id) {
        const fresh = (this.told.crafted || []).includes(id);
        this.props.push({ id, img: this.imgs[id], t: 0, x: this.W * 0.5, y: this.H * 0.42, fresh });
        this.audio?.fx('craft', { gap: 0.2 });
    }

    /** Spread whoever is on stage along the floor. Places hang at the back; magic floats. */
    _layout() {
        const W = this.W;
        const line = this.actors.filter((a) => a.on && !a.gone && (a.kind !== 'place' && a.kind !== 'magic'));
        const n = line.length;
        const gap = Math.min(0.24, 0.72 / Math.max(1, n));
        line.forEach((a, i) => { a.tx = W * (0.5 + (i - (n - 1) / 2) * gap); });
        const places = this.actors.filter((a) => a.on && a.kind === 'place');
        places.forEach((a, i) => { a.tx = W * (i % 2 ? 0.8 : 0.2); });
        const magic = this.actors.filter((a) => a.on && a.kind === 'magic');
        magic.forEach((a, i) => { a.tx = W * (0.5 + (i % 2 ? 0.22 : -0.22)); });
    }

    // ------------------------------------------------------------------ per frame
    frame(dt) {
        if (!this.open) return;
        dt = Math.min(dt, 0.05);
        const speed = this.settings?.speed || 1;
        this.time += dt;
        // curtain
        if (this.closing > 0) {
            this.closing += dt;
            if (this.closing > 0.4 && !this.closedFired) { this.closedFired = true; this.onDone?.(); }
        } else this.curtain = clamp(this.curtain + dt * 0.9, 0, 1);
        // typing
        if (this.done) { /* the caption is gone once the tale is over */ } else if (this.line && this.typing) {
            this.typed = Math.min(this.line.length, this.typed + dt * 42 * speed);
            this.onLine(this.line.slice(0, Math.floor(this.typed)), true);
        } else if (this.line) this.onLine(this.line, false);
        this.sceneT += dt;
        if (this.settings?.auto && !this.done && !this.typing && this.sceneT > 1.6 + (this.line?.length || 0) * 0.025 / speed) this.next();
        // actors
        for (const a of this.actors) {
            if (!a.on) continue;
            a.x += (a.tx - a.x) * Math.min(1, dt * 3.2);
            if (a.verb) {
                a.vt += dt / (DUR[a.verb] || 1.3);
                if (a.vt >= 1) this._settle(a);
            }
            if (a.morphTo) {
                a.morphAt += dt / 1.2;
                if (a.morphAt >= a.morphT && !a.morphed) {
                    a.morphed = true;
                    this._puff(a, 26);
                    this.audio?.fx('morph', { gap: 0.2 });
                    a.id = a.morphTo; a.img = this.imgs[a.morphTo]; a.tint = null; a.grow = 1;
                    const e = BY_ID[a.id];
                    if (e) a.kind = e.tags[0] === 'place' || e.tags[0] === 'magic' ? a.kind : e.tags[0];
                }
                if (a.morphAt >= 1) { a.morphTo = null; a.morphed = false; }
            }
        }
        for (const p of this.props) p.t += dt;
        this.props = this.props.filter((p) => p.t < 3.2);
        // particles
        for (const p of this.parts) {
            p.life += dt;
            p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.g || 0) * dt;
            p.rot += (p.vr || 0) * dt;
        }
        this.parts = this.parts.filter((p) => p.life < p.max);
        this.shake = Math.max(0, this.shake - dt * 30);
        this.flash = Math.max(0, this.flash - dt * 2.5);
        this.draw();
    }

    /** A verb finished: some leave a lasting mark. */
    _settle(a) {
        const v = a.verb;
        if (a.role === 0) {
            if (v === 'flee') { a.gone = true; this._layout(); }
            if (v === 'grow') a.grow = 1.45;
            if (v === 'shrink') a.grow = 0.55;
            if (v === 'gold') a.tint = 'gold';
            if (v === 'freeze') a.tint = 'ice';
        } else {
            if (v === 'eat' && a.kind !== 'place') { a.gone = true; this._layout(); }
            if (v === 'chase') { /* comes back */ }
        }
        a.verb = null;
    }

    // ------------------------------------------------------------------ the verbs
    /** Where an actor is drawn this frame: offsets from its spot, scale and rotation, and particles it gives off. */
    _pose(a) {
        const H = this.H, W = this.W;
        let dx = 0, dy = 0, sc = a.grow, rot = 0, alpha = a.gone ? 0 : 1;
        const t = a.verb ? a.vt : 0, v = a.verb, me = a.role === 0;
        const toward = a.partner ? Math.sign(a.partner.tx - a.tx) || 1 : a.face;
        const bob = Math.sin(this.time * 2 + a.order * 1.7);
        if (a.kind === 'magic') { dy = -H * 0.32 + bob * 8; rot = Math.sin(this.time * 1.3 + a.order) * 0.08; }
        else if (a.kind === 'place') { dy = -H * 0.3 + bob * 4; }
        else dy = Math.abs(Math.sin(this.time * 1.6 + a.order)) * -2;
        const em = (n) => Math.random() < n * 0.016;
        switch (v) {
            case 'walk': case 'enter': case 'appear': dy -= Math.abs(Math.sin(t * 14)) * 10 * (1 - t); break;
            case 'love': case 'kiss':
                dx = toward * W * 0.035 * Math.sin(t * Math.PI); rot = toward * 0.08 * Math.sin(t * Math.PI);
                if (me && em(4)) this._p('heart', a, { vy: -60, size: rnd(12, 22), max: 1.6, dx: toward * W * 0.06 });
                break;
            case 'wed':
                dx = toward * W * 0.04 * ease(t * 2); dy -= Math.abs(Math.sin(t * 9)) * 12;
                if (me && em(7)) this._confetti(a);
                if (me && em(3)) this._p('heart', a, { vy: -70, size: rnd(14, 24), max: 1.8, dx: toward * W * 0.07 });
                break;
            case 'cheer': case 'dance': case 'sing':
                dy -= Math.abs(Math.sin(t * (v === 'dance' ? 12 : 10))) * (v === 'cheer' ? 26 : 14);
                rot = v === 'dance' ? Math.sin(t * 12) * 0.18 : 0;
                if (v === 'cheer' && em(5)) this._confetti(a);
                if (v === 'sing' && em(4)) this._p('note', a, { vy: -60, vx: rnd(-30, 30), size: 26, max: 1.6 });
                if (v === 'dance' && em(2)) this._p('note', a, { vy: -50, vx: rnd(-40, 40), size: 22, max: 1.4 });
                break;
            case 'laugh': dy -= Math.abs(Math.sin(t * 16)) * 8; rot = Math.sin(t * 16) * 0.05; break;
            case 'cry':
                dx = Math.sin(t * 40) * 2; dy += 4;
                if (em(6)) this._p('tear', a, { vy: 40, vx: rnd(-50, 50), g: 300, size: 9, max: 0.9, at: -0.75 });
                break;
            case 'roar': sc *= 1 + 0.16 * Math.sin(clamp(t * 1.5, 0, 1) * Math.PI); dx = Math.sin(t * 50) * 3 * (1 - t); break;
            case 'fight': case 'chase': {
                if (v === 'fight') {
                    const k = Math.abs(Math.sin(t * Math.PI * 3));
                    dx = toward * W * 0.05 * k;
                    if (me && k > 0.97 && em(30)) { this._burst(a.x + toward * W * 0.06, a.y - H * 0.18, 'star', 6); this.shake = 6; }
                    if (em(2)) this._p('dust', a, { vy: -20, vx: rnd(-60, 60), size: rnd(14, 26), max: 0.8, at: 0 });
                } else {
                    dx = W * 0.32 * Math.sin(t * Math.PI) * (me ? 1 : 1.05); dy -= Math.abs(Math.sin(t * 18)) * 10;
                }
                break;
            }
            case 'flee': dx = W * 0.9 * ease(t) * (a.x > W / 2 ? 1 : -1); dy -= Math.abs(Math.sin(t * 20)) * 10; if (em(3)) this._p('dust', a, { size: 18, max: 0.6, at: 0 }); break;
            case 'steal': case 'trick': case 'hide':
                if (v === 'hide') { alpha = 1 - 0.65 * ease(t * 2); break; }
                if (me) { dx = toward * W * 0.1 * Math.sin(t * Math.PI); dy -= Math.abs(Math.sin(t * 20)) * 4; }
                if (me && em(2)) this._p('sparkle', a, { size: 12, max: 0.8 });
                break;
            case 'give': case 'place':
                if (me) { dx = toward * W * 0.05 * Math.sin(t * Math.PI); if (t < 0.6 && em(5)) this._p('sparkle', a, { vx: toward * 160, vy: -40, size: 14, max: 0.9, at: -0.5 }); }
                break;
            case 'magic': case 'spark': case 'glow': case 'wake':
                if (em(me ? 8 : 4)) this._p('sparkle', a, { vx: rnd(-80, 80), vy: rnd(-90, -20), size: rnd(10, 20), max: 1.2, at: rnd(-0.9, -0.1), spread: 0.4 });
                break;
            case 'morph': if (me) { rot = Math.sin(t * 30) * 0.1 * (1 - t); sc *= 1 + 0.1 * Math.sin(t * 20) * (1 - t); } break;
            case 'gold':
                if (me && em(6)) this._p('coin', a, { vy: -160, vx: rnd(-90, 90), g: 420, size: rnd(9, 14), max: 1.4, at: -0.5 });
                if (me && em(4)) this._p('sparkle', a, { size: 14, max: 0.9, color: '#ffd76a' });
                break;
            case 'sleep':
                rot = -0.22 * ease(t * 2); dy += 6 * ease(t * 2);
                if (em(2.5)) this._p('zzz', a, { vy: -40, vx: 20, size: rnd(18, 30), max: 1.8, at: -0.85 });
                break;
            case 'fly': dy -= H * 0.22 * Math.sin(t * Math.PI) ; rot = Math.sin(t * 9) * 0.08; if (em(3)) this._p('wind', a, { vx: -120, vy: 30, size: 30, max: 0.6 }); break;
            case 'climb': dy -= H * 0.18 * Math.sin(t * Math.PI); break;
            case 'grow': if (me) sc *= 1 + 0.45 * out(t); if (me && em(3)) this._p('sparkle', a, { size: 14, max: 0.9 }); break;
            case 'shrink': if (me) sc *= 1 - 0.45 * out(t); if (me && em(3)) this._p('sparkle', a, { size: 12, max: 0.9 }); break;
            case 'freeze':
                if (em(me ? 6 : 2)) this._p('snow', a, { vy: rnd(20, 60), vx: rnd(-30, 30), size: rnd(3, 6), max: 1.6, at: rnd(-1, -0.4), spread: 0.6 });
                if (me && em(3)) this._p('ice', a, { vy: -80, vx: rnd(-80, 80), g: 200, size: rnd(8, 14), max: 1, at: -0.4 });
                break;
            case 'burn':
                if (em(8)) this._p('flame', a, { vy: -90, vx: rnd(-20, 20), size: rnd(10, 22), max: 0.8, at: 0, spread: 0.35 });
                if (em(3)) this._p('smoke', a, { vy: -50, size: rnd(16, 26), max: 1.4, at: -0.6 });
                break;
            case 'splash': case 'swim':
                dy += Math.sin(t * 10) * 6;
                if (em(5)) this._p('drop', a, { vy: -200, vx: rnd(-120, 120), g: 600, size: rnd(5, 9), max: 1, at: 0 });
                break;
            case 'sail': dy += Math.sin(this.time * 3) * 6; rot = Math.sin(this.time * 2) * 0.06; break;
            case 'boom': sc *= 1 + 0.1 * Math.sin(t * 25) * (1 - t); if (me && t < 0.1) this._puff(a, 18); break;
            case 'eat':
                if (me) { dx = toward * W * 0.08 * Math.sin(clamp(t * 1.3, 0, 1) * Math.PI); sc *= 1 + 0.12 * Math.abs(Math.sin(t * 16)) * (t < 0.7 ? 1 : 0); }
                else { sc *= 1 - ease((t - 0.3) * 2.2); }
                break;
            case 'build': dy -= Math.abs(Math.sin(t * 20)) * 6; if (em(3)) this._p('dust', a, { size: 14, max: 0.6, at: 0 }); break;
            case 'blow': if (me && em(5)) this._p('wind', a, { vx: toward * 260, vy: rnd(-20, 20), size: 40, max: 0.7, at: -0.5 }); if (!me) { rot = toward * -0.12 * Math.sin(t * Math.PI); dx = -toward * W * 0.04 * Math.sin(t * Math.PI); } break;
            default: if (v && me) dy -= Math.abs(Math.sin(t * 8)) * 8 * (1 - t);
        }
        // the morph: a shimmy, then the swap
        if (a.morphTo && !a.morphed) { rot += Math.sin(this.time * 40) * 0.06; sc *= 1 + Math.sin(this.time * 30) * 0.04; }
        return { dx, dy, sc, rot, alpha };
    }

    // ------------------------------------------------------------------ particles
    _p(type, a, o = {}) {
        const h = this.H * a.size * a.grow;
        const spread = (o.spread ?? 0.25) * h;
        this.parts.push({
            type, x: a.x + (o.dx || 0) + rnd(-spread, spread), y: this.H * 0.8 + (o.at ?? -0.7) * h + rnd(-10, 10),
            vx: o.vx ?? rnd(-30, 30), vy: o.vy ?? -40, g: o.g || 0, size: o.size || 12, life: 0, max: o.max || 1,
            rot: rnd(0, TAU), vr: rnd(-3, 3), color: o.color || null,
        });
    }
    _confetti(a) {
        const cols = ['#e06c75', '#f2cf7c', '#7fb3d5', '#98c379', '#c678dd', '#fff'];
        for (let i = 0; i < 3; i++) {
            this.parts.push({ type: 'confetti', x: a.x + rnd(-60, 60), y: this.H * 0.8 - this.H * a.size * 1.1, vx: rnd(-90, 90), vy: rnd(-260, -120), g: 260,
                size: rnd(5, 9), life: 0, max: 2.2, rot: rnd(0, TAU), vr: rnd(-8, 8), color: cols[(Math.random() * cols.length) | 0] });
        }
    }
    _burst(x, y, type, n) {
        for (let i = 0; i < n; i++) {
            const ang = rnd(0, TAU), sp = rnd(80, 220);
            this.parts.push({ type, x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: 0, size: rnd(10, 18), life: 0, max: 0.7, rot: 0, vr: rnd(-6, 6) });
        }
    }
    _puff(a, n) {
        const h = this.H * a.size * a.grow;
        for (let i = 0; i < n; i++) {
            const ang = rnd(0, TAU), sp = rnd(40, 160);
            this.parts.push({ type: 'smoke', x: a.x + rnd(-h * 0.2, h * 0.2), y: this.H * 0.8 - h * 0.5 + rnd(-h * 0.2, h * 0.2), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 30,
                g: 0, size: rnd(18, 40), life: 0, max: rnd(0.7, 1.2), rot: 0, vr: 0, color: '#f4ecff' });
        }
        for (let i = 0; i < 10; i++) this._p('sparkle', a, { vx: rnd(-160, 160), vy: rnd(-160, 40), size: rnd(10, 18), max: 1, at: -0.5, spread: 0.3 });
    }
    _text(a, text) {
        const h = this.H * a.size * a.grow;
        this.parts.push({ type: 'text', text, x: a.x + rnd(-20, 20), y: this.H * 0.8 - h * 1.05, vx: 0, vy: -30, g: 0, size: 34, life: 0, max: 1.3, rot: rnd(-0.15, 0.15), vr: 0 });
    }

    // ------------------------------------------------------------------ drawing
    draw() {
        const { ctx, W, H } = this;
        ctx.save();
        if (this.shake > 0) ctx.translate(rnd(-1, 1) * this.shake, rnd(-1, 1) * this.shake);
        // the backdrop, slowly drifting
        ctx.fillStyle = '#2a1a10'; ctx.fillRect(-20, -20, W + 40, H + 40);
        if (this.bg) {
            const z = 1.04 + 0.04 * Math.sin(this.time * 0.08);
            const s = Math.max(W / this.bg.width, H / this.bg.height) * z;
            const bw = this.bg.width * s, bh = this.bg.height * s;
            ctx.drawImage(this.bg, (W - bw) / 2 + Math.sin(this.time * 0.05) * 12, (H - bh) / 2, bw, bh);
        }
        // a soft spotlight on the floor
        const g = ctx.createRadialGradient(W / 2, H * 0.78, 10, W / 2, H * 0.78, W * 0.55);
        g.addColorStop(0, 'rgba(255,230,170,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        // places at the back, then the cast by depth (things in front)
        const cast = this.actors.filter((a) => a.on).sort((a, b) => (a.kind === 'place' ? -1 : 0) - (b.kind === 'place' ? -1 : 0) || (a.kind === 'thing') - (b.kind === 'thing'));
        for (const a of cast) this._drawActor(a);
        for (const p of this.props) this._drawProp(p);
        for (const p of this.parts) this._drawPart(p);
        ctx.restore();
        if (this.flash > 0) { ctx.fillStyle = `rgba(255,250,235,${this.flash * 0.8})`; ctx.fillRect(0, 0, W, H); }
        // vignette and the theatre
        const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
        v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,8,2,.55)');
        ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
        this._drawCurtains();
    }

    _drawActor(a) {
        const { ctx, H } = this;
        const pose = this._pose(a);
        if (pose.alpha <= 0.01 && !a.verb) return;
        const h = H * a.size * pose.sc;
        const im = a.img;
        const w = im ? h * im.width / im.height : h;
        const x = a.x + pose.dx, foot = H * 0.8 + pose.dy;
        ctx.save();
        ctx.globalAlpha = pose.alpha;
        if (a.kind !== 'magic' && a.kind !== 'place') { // a shadow on the floor
            ctx.fillStyle = 'rgba(30,15,5,.3)';
            ctx.beginPath(); ctx.ellipse(a.x + pose.dx, H * 0.8 + 4, w * 0.38, h * 0.05, 0, 0, TAU); ctx.fill();
        } else if (a.kind === 'magic') { // a glow behind magic
            const g = ctx.createRadialGradient(x, foot - h / 2, 2, x, foot - h / 2, h * 0.75);
            g.addColorStop(0, 'rgba(255,240,190,.55)'); g.addColorStop(1, 'rgba(255,240,190,0)');
            ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, foot - h / 2, h * 0.75, 0, TAU); ctx.fill();
        }
        ctx.translate(x, foot);
        ctx.rotate(pose.rot);
        if (a.face < 0 && a.kind !== 'place' && a.kind !== 'magic') ctx.scale(-1, 1);
        if (im) ctx.drawImage(a.tint ? this._tinted(im, a.tint) : im, -w / 2, -h, w, h);
        else { // no picture: a painted badge with the name
            ctx.fillStyle = '#f4e6c8'; ctx.beginPath(); ctx.arc(0, -h / 2, h * 0.4, 0, TAU); ctx.fill();
            ctx.fillStyle = '#3b2a1e'; ctx.font = `${Math.round(h * 0.12)}px serif`; ctx.textAlign = 'center';
            ctx.fillText(BY_ID[a.id]?.name || '?', 0, -h / 2);
        }
        ctx.restore();
    }

    _tinted(im, tint) {
        let m = this.tintCache.get(im);
        if (!m) { m = {}; this.tintCache.set(im, m); }
        if (m[tint]) return m[tint];
        const c = document.createElement('canvas');
        c.width = im.width; c.height = im.height;
        const x = c.getContext('2d');
        x.drawImage(im, 0, 0);
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = tint === 'gold' ? 'rgba(240,190,60,.62)' : 'rgba(150,210,255,.55)';
        x.fillRect(0, 0, c.width, c.height);
        x.globalCompositeOperation = 'lighter';
        x.globalAlpha = 0.18;
        x.drawImage(im, 0, 0);
        m[tint] = c;
        return c;
    }

    _drawProp(p) {
        const { ctx, W, H } = this;
        const t = p.t;
        const h = H * 0.2;
        let x = p.x, y = p.y - 30 * out(t), s = out(t * 2.5), a = 1;
        if (t > 2.2) { // fly into the book (top right)
            const k = ease((t - 2.2) / 0.9);
            x += (W - 70 - x) * k; y += (60 - y) * k; s *= 1 - 0.75 * k; a = 1 - k * 0.6;
        }
        ctx.save();
        ctx.globalAlpha = a;
        const g = ctx.createRadialGradient(x, y, 4, x, y, h * 0.9 * s);
        g.addColorStop(0, 'rgba(255,245,200,.85)'); g.addColorStop(1, 'rgba(255,220,140,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, h * 0.9 * s, 0, TAU); ctx.fill();
        ctx.translate(x, y); ctx.rotate(Math.sin(t * 3) * 0.08);
        if (p.img) { const w = h * s * p.img.width / p.img.height; ctx.drawImage(p.img, -w / 2, -h * s / 2, w, h * s); }
        if (p.fresh && t > 0.4 && t < 2.3) {
            ctx.rotate(-Math.sin(t * 3) * 0.08 - 0.08);
            ctx.font = `700 ${Math.round(H * 0.03)}px Alegreya, Georgia, serif`;
            ctx.textAlign = 'center';
            const ty = h * s * 0.62;
            const tw = ctx.measureText('New sticker!').width + 20;
            ctx.fillStyle = '#b85a62'; ctx.beginPath(); ctx.roundRect?.(-tw / 2, ty - H * 0.028, tw, H * 0.042, 10); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.fillText('New sticker!', 0, ty);
        }
        ctx.restore();
        if (t < 2.2 && Math.random() < 0.3) this.parts.push({ type: 'sparkle', x: x + rnd(-h * 0.5, h * 0.5), y: y + rnd(-h * 0.5, h * 0.5), vx: 0, vy: -20, g: 0, size: rnd(8, 14), life: 0, max: 0.8, rot: 0, vr: 2 });
    }

    _drawPart(p) {
        const { ctx } = this;
        const k = p.life / p.max;
        const a = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4);
        ctx.save();
        ctx.globalAlpha = clamp(a, 0, 1);
        ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        const s = p.size;
        switch (p.type) {
            case 'heart':
                ctx.rotate(-p.rot + Math.sin(p.life * 4) * 0.2);
                ctx.fillStyle = '#e0607a';
                ctx.beginPath(); ctx.moveTo(0, s * 0.35);
                ctx.bezierCurveTo(-s, -s * 0.3, -s * 0.45, -s, 0, -s * 0.45);
                ctx.bezierCurveTo(s * 0.45, -s, s, -s * 0.3, 0, s * 0.35); ctx.fill();
                break;
            case 'sparkle': case 'star': {
                const n = p.type === 'star' ? 5 : 4, r2 = p.type === 'star' ? 0.45 : 0.22;
                ctx.fillStyle = p.color || (p.type === 'star' ? '#ffd25e' : '#fff6c8');
                ctx.shadowColor = '#ffe08a'; ctx.shadowBlur = 10;
                ctx.beginPath();
                for (let i = 0; i < n * 2; i++) { const r = i % 2 ? s * r2 : s, an = (i / (n * 2)) * TAU; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
                ctx.fill();
                break;
            }
            case 'coin': ctx.fillStyle = '#f3c440'; ctx.strokeStyle = '#a8741a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, s, s * Math.abs(Math.cos(p.life * 8)) + 1, 0, 0, TAU); ctx.fill(); ctx.stroke(); break;
            case 'confetti': ctx.fillStyle = p.color; ctx.fillRect(-s / 2, -s / 4, s, s / 2); break;
            case 'tear': case 'drop': ctx.rotate(-p.rot); ctx.fillStyle = p.type === 'tear' ? '#8cc6ef' : '#a9dcf5'; ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s, s * 0.4, 0, s); ctx.quadraticCurveTo(-s, s * 0.4, 0, -s); ctx.fill(); break;
            case 'zzz': case 'note': ctx.rotate(-p.rot); ctx.fillStyle = p.type === 'zzz' ? '#e9f0ff' : '#ffe6a8'; ctx.strokeStyle = '#3b2a1e'; ctx.lineWidth = 3; ctx.font = `700 ${s}px Georgia, serif`; ctx.textAlign = 'center'; ctx.strokeText(p.type === 'zzz' ? 'z' : '♪', 0, 0); ctx.fillText(p.type === 'zzz' ? 'z' : '♪', 0, 0); break;
            case 'smoke': case 'dust': {
                const r = s * (0.6 + k * 1.2);
                ctx.fillStyle = p.type === 'dust' ? 'rgba(190,160,120,.55)' : (p.color ? 'rgba(244,236,255,.8)' : 'rgba(120,110,110,.45)');
                ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
                break;
            }
            case 'flame': { ctx.rotate(-p.rot); const r = s * (1 - k * 0.6); const g = ctx.createRadialGradient(0, r * 0.3, 1, 0, 0, r); g.addColorStop(0, '#fff1a8'); g.addColorStop(0.5, '#ff9d2e'); g.addColorStop(1, 'rgba(220,60,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -r * 1.6); ctx.quadraticCurveTo(r, 0, 0, r); ctx.quadraticCurveTo(-r, 0, 0, -r * 1.6); ctx.fill(); break; }
            case 'snow': ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill(); break;
            case 'ice': ctx.fillStyle = 'rgba(200,235,255,.9)'; ctx.strokeStyle = '#7fb8e0'; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.4, s); ctx.lineTo(-s * 0.4, s); ctx.closePath(); ctx.fill(); ctx.stroke(); break;
            case 'wind': ctx.rotate(-p.rot); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.3, s, 0); ctx.stroke(); break;
            case 'text': {
                ctx.font = `400 ${Math.round(this.H * 0.06 * (1 + 0.3 * out(k * 4)))}px 'IM Fell English', Georgia, serif`;
                ctx.textAlign = 'center'; ctx.lineJoin = 'round';
                ctx.strokeStyle = '#3b1d0c'; ctx.lineWidth = 8; ctx.strokeText(p.text, 0, 0);
                ctx.fillStyle = '#ffe9a8'; ctx.fillText(p.text, 0, 0);
                break;
            }
            default: break;
        }
        ctx.restore();
    }

    _drawCurtains() {
        const { ctx, W, H } = this;
        let open = ease(this.curtain);
        if (this.closing > 0) open = 1 - ease(this.closing / 0.9);
        const cw = W * 0.5 * (1 - open) + W * 0.045;
        for (const side of [0, 1]) {
            ctx.save();
            if (side) { ctx.translate(W, 0); ctx.scale(-1, 1); }
            const g = ctx.createLinearGradient(0, 0, cw, 0);
            const folds = 7;
            for (let i = 0; i <= folds; i++) {
                const f = i / folds;
                g.addColorStop(f, i % 2 ? '#7d1b22' : '#a8303a');
            }
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cw, 0);
            ctx.quadraticCurveTo(cw - W * 0.02 * open, H * 0.55, cw + W * 0.015 * open, H); ctx.lineTo(0, H); ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(cw - 6, 0, 6, H);
            // a gold tie-back
            if (open > 0.5) { ctx.fillStyle = '#d8a744'; ctx.fillRect(cw - W * 0.012, H * 0.55, W * 0.028, 10); }
            ctx.restore();
        }
        // the valance with a gold fringe
        const vh = H * 0.07;
        const vg = ctx.createLinearGradient(0, 0, 0, vh);
        vg.addColorStop(0, '#5e1117'); vg.addColorStop(1, '#93262f');
        ctx.fillStyle = vg;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, vh * 0.7);
        const n = Math.ceil(W / 90);
        for (let i = n; i >= 0; i--) { const x = (i / n) * W; ctx.quadraticCurveTo(x + W / n / 2, vh * 1.25, x, vh * 0.7); }
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#d8a744'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, vh * 0.7);
        for (let i = 0; i <= n; i++) { const x = (i / n) * W; ctx.quadraticCurveTo(x - W / n / 2, vh * 1.25, x, vh * 0.7); }
        ctx.stroke();
        // the title while the curtain rises
        if (this.curtain < 1 && this.idx <= 0 && this.closing === 0) {
            ctx.save();
            ctx.globalAlpha = 1 - ease(this.curtain * 1.2);
            ctx.font = `400 ${Math.round(Math.min(W, H * 1.6) * 0.07)}px 'IM Fell English', Georgia, serif`;
            ctx.textAlign = 'center';
            ctx.fillStyle = '#ffeec8'; ctx.shadowColor = '#000'; ctx.shadowBlur = 16;
            ctx.fillText(this.tale.title, W / 2, H * 0.45);
            ctx.restore();
        }
    }
}
