// SAGEBOUND — the canvas view. Everything is placed on a 384×216 field, but the canvas holds as many pixels as the
// screen shows it at (resize()), and the painted art is stored at up to 4× its field size, so it stays sharp.
// It reads G and answers events; it never writes G. Battle events are played back one at a time, so the
// UI waits on view.busy() before it asks for the next command.

import { ATLAS } from './atlas.js';
import { paintTile, chibi, TILE } from './tiles.js';
import { FIELD, DOOR_AT } from './field-atlas.js';
import { WALK } from './walk-atlas.js';
import { DUNGEONS, NODES, EDGES, HEARTHMERE, HEARTH_W, HEARTH_H, ROOFS, PLOTS, DECOR, TOWNS, NPCS, SHOP_SCENE, SAGES } from '../sim/data/regions.js';
import { EL_COLOR } from '../sim/data/skills.js';
import { CROPS } from '../sim/data/items.js';
import { T, isVisible } from '../sim/dungeon.js';
import { mode } from '../sim/game.js';
import { guide } from '../sim/quest.js';

/**
 * The field is 384 wide. It is 216 tall for battles and pictures; 1.1.0: walking about on a tall screen it is taller
 * (main.js, View.setTall), so a phone held upright shows more of the village and not a letterbox. `H` is a live binding.
 */
export const W = 384, BASE_H = 216;
export let H = BASE_H;
const FONT = '8px "Press Start 2P", monospace';

export class View {
    constructor(canvas) {
        this.cv = canvas;
        this.cx = canvas.getContext('2d');
        this.sx = this.sy = 1;    // canvas pixels per field pixel (resize())
        this.img = {};
        for (const n of ['sprites', 'icons', 'worldmap', 'title', 'field', 'hearth']) this.load(n);
        this.bq = [];             // battle events still to play
        this.bt = 0;              // time left on the current one
        this.shown = {};          // unit key → { hp, mhp, mp, alive, sprite, flash, step }
        this.fx = [];             // floating numbers and sparks
        this.caption = null;      // { text, t }
        this.shake = 0;
        this.flash = 0;
        this.trans = 0;           // battle swirl-in
        this.walk = null;         // world map travel animation { from, to, t }
        this.speed = 1;
        this.bigMap = false;      // 1.0.7: the dungeon's automap drawn large over the picture (toggled by the player)
        this.mapRect = null;      // where the automap was last drawn, in field pixels (a tap there toggles it)
        this.zoom = 1;            // 1.0.7: how close the map is drawn in Hearthmere, dungeons and the world map (main.js sets it)
        this.fol = null;          // where the hero is drawn, gliding a step behind the tile they stand on { key, x, y }
        this.dt = 1 / 60;
        this.hurry = false;       // a press during playback: run the queue faster until it empties
        this.onBeat = null;       // called with each battle event as it plays (the audio listens)
        this.t = 0;
        this.tileCache = new Map();
        this.lastBattle = null;
        this.cam = null;          // 1.1.0: where the walking views last drew from { camX, camY, Z }, to turn a tap into a tile
        this.goal = null;         // 1.1.0: the tile a tap sent the hero to { x, y }, marked on the ground
        // If the page's graphics are lost and restored, or the page comes back from the background, paint the tiles
        // afresh: a cached tile canvas can come back empty (they are cheap to repaint, a few dozen per floor).
        const repaint = () => this.tileCache.clear();
        canvas.addEventListener('contextlost', repaint);
        canvas.addEventListener('contextrestored', repaint);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) repaint(); });
        window.addEventListener('pageshow', repaint);
    }
    load(name) {
        if (this.img[name]) return this.img[name];
        const im = new Image();
        im.src = `art/${name}.webp`;
        this.img[name] = im;
        return im;
    }
    /** Match the canvas to the size it is shown at (CSS px) and the screen's pixel density. */
    resize(cssW, cssH) {
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        const k = Math.max(1, Math.min(2560 / W, (cssW * dpr) / W, (cssH * dpr) / H));
        const bw = Math.round(W * k), bh = Math.round(H * k);
        if (this.cv.width !== bw || this.cv.height !== bh) { this.cv.width = bw; this.cv.height = bh; }
        this.sx = bw / W; this.sy = bh / H;
    }
    /** How tall the field is, in game pixels (BASE_H, or more for the walking views on a tall screen). */
    setTall(h) { H = Math.max(BASE_H, Math.round(h)); }
    ready(name) { const im = this.load(name); return im.complete && im.naturalWidth > 0 ? im : null; }

    /** Is something still playing that the player should watch before choosing again? */
    busy() { return this.bq.length > 0 || this.bt > 0 || this.trans > 0 || !!this.walk; }
    skip() { while (this.bq.length) this.playEvent(this.bq.shift()); this.bt = 0; this.trans = 0; this.walk = null; this.hurry = false; }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'bstart': this.initBattle(G); this.trans = 0.55; break;
                case 'act': case 'hit': case 'heal': case 'status': case 'ko': case 'revive': case 'reso': case 'enrage':
                case 'transform': case 'song': case 'flee': case 'mflee': case 'bmsg': case 'scan': case 'bend': case 'round':
                    if (G.battle || e.type === 'bend') this.bq.push(e);
                    break;
                case 'travel': this.walk = { from: e.from, to: e.to, t: 0, days: e.days }; break;
                case 'phurt': this.flash = 0.25; this.shake = 0.2; break;
                case 'trap': this.flash = 0.3; break;
                case 'stairs': case 'floor': this.fade = 0.35; break;
                default: break;
            }
        }
    }
    initBattle(G) {
        this.shown = {};
        this.fx = [];
        this.bq = [];
        if (!G.battle) return;
        for (const u of G.battle.units) this.shown[u.key] = { hp: u.hp, mhp: u.mhp, mp: u.mp, mmp: u.mmp, alive: u.alive, sprite: u.sprite, flash: 0, step: 0, fade: u.alive ? 1 : 0, st: {} };
        this.lastBattle = G.battle;
    }
    /** Units as the player currently sees them (HP lags behind the sim until the hit plays). */
    unit(key) { return this.shown[key]; }

    playEvent(e) {
        const S = this.shown[e.u];
        const sp = this.speed;
        switch (e.type) {
            case 'round': return 0.05;
            case 'act': {
                const a = this.shown[e.u];
                if (a) a.step = 0.35;
                this.caption = { text: e.name, t: 1.1 / sp, el: e.el || '' };
                this.actor = e.u;
                return 0.42;
            }
            case 'hit':
                if (!S) return 0;
                if (e.miss) { this.float(e.u, 'Miss', '#cfd8ff'); return 0.25; }
                S.hp = Math.max(0, S.hp - e.dmg);
                S.flash = 0.25;
                this.float(e.u, String(e.dmg), e.crit ? '#ffd75a' : e.u.startsWith('p') ? '#ff9a9a' : '#ffffff', e.crit ? 1.5 : 1);
                if (e.react) this.float(e.u, e.react + '!', EL_COLOR[e.el] || '#fff', 1, -12);
                else if (e.weak) this.float(e.u, 'Weak!', '#ffe35c', 0.9, -12);
                else if (e.resist) this.float(e.u, 'Resist', '#9ab0d0', 0.9, -12);
                this.burst(e.u, e.el, e.crit);
                if (e.crit) this.shake = 0.25;
                return e.react ? 0.45 : 0.3;
            case 'heal':
                if (!S) return 0;
                if (e.mp) S.mp = Math.min(S.mmp, S.mp + e.amt);
                else S.hp = Math.min(S.mhp, S.hp + e.amt);
                this.float(e.u, `+${Math.round(e.amt)}`, e.mp ? '#7cc8ff' : '#7cf09a');
                this.glitter(e.u, e.mp ? '#7cc8ff' : '#7cf09a');
                return 0.25;
            case 'status':
                if (!S) return 0;
                if (e.on) { S.st[e.st] = true; this.float(e.u, e.st, '#d8b8ff', 0.8, -10); return 0.2; }
                delete S.st[e.st];
                return 0.05;
            case 'ko': if (S) { S.alive = false; S.hp = 0; } return 0.35;
            case 'revive': if (S) { S.alive = true; S.fade = 1; S.hp = e.hp; this.float(e.u, 'Revived', '#7cf09a'); } return 0.35;
            case 'mflee': if (S) { S.alive = false; S.fled = true; } return 0.3;
            case 'reso': this.caption = { text: `Resonance ×${e.n}`, t: 0.9 / sp, el: e.el }; return 0.3;
            case 'enrage': this.caption = { text: 'It flies into a rage!', t: 1 / sp, el: 'fire' }; if (S) S.flash = 0.4; this.shake = 0.3; return 0.5;
            case 'transform': if (S) { S.sprite = e.to; S.alive = true; S.fade = 1; S.flash = 0.8; } this.flash = 0.6; this.shake = 0.6; return 1.0;
            case 'song':
                if (!S) return 0;
                Object.assign(S, { alive: true, fade: 1, hp: e.hp, mp: e.mp, st: {} });
                this.caption = { text: 'The six sages sing!', t: 1.6 / sp, el: 'light' };
                this.float(e.u, '♪', '#ffd75a', 1.5); this.glitter(e.u, '#ffd75a');
                return 0.35;
            case 'flee': this.caption = { text: e.ok ? 'Got away!' : 'Couldn\'t escape!', t: 0.9 / sp }; return 0.5;
            case 'bmsg': case 'scan': if (e.text) this.caption = { text: e.text, t: 1 / sp }; return e.text ? 0.45 : 0.1;
            case 'bend': return 0.3;
            default: return 0;
        }
    }
    float(key, text, color, scale = 1, dy = 0) {
        const p = this.unitPos(key);
        if (!p) return;
        this.fx.push({ kind: 'num', x: p.x, y: p.y - p.h * 0.5 + dy, text, color, t: 0, life: 0.9, scale });
    }
    /** 1.1.0: a blow you can read: a cut for a weapon, and a picture of its own for each element. */
    burst(key, el, crit) {
        const p = this.unitPos(key);
        if (!p) return;
        const x = p.x, y = p.y - p.h * 0.45, r = Math.max(16, Math.min(46, p.h * 0.55)) * (crit ? 1.35 : 1);
        this.fx.push({ kind: el ? 'el' : 'cut', el, x, y, foot: p.y, r, seed: Math.random() * 6.28, crit, side: key[0], t: 0, life: el ? 0.55 : 0.28 });
        if (el) this.sparks(key, EL_COLOR[el]);
    }
    /** Motes rising off someone healed. */
    glitter(key, color) {
        const p = this.unitPos(key);
        if (!p) return;
        for (let i = 0; i < 9; i++) this.fx.push({ kind: 'mote', x: p.x + ((i * 37) % 30) - 15, y: p.y - ((i * 23) % 20), vx: 0, vy: -26 - (i % 4) * 8, color, t: -i * 0.03, life: 0.8 });
    }
    drawBurst(f, k) {
        const c = this.cx, { x, y, r } = f, out = 1 - k, col = EL_COLOR[f.el];
        const ease = 1 - (1 - k) * (1 - k);
        c.save();
        c.lineCap = 'round'; c.lineJoin = 'round';
        const poly = (pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a, b)); c.closePath(); c.fill(); };
        if (f.kind === 'cut') {
            // one bright crescent sweeping through (two, crossed, for a critical hit)
            for (const d of f.crit ? [1, -1] : [f.side === 'p' ? -1 : 1]) {
                c.save(); c.translate(x, y); c.scale(d, 1); c.rotate(-0.7);
                const a = Math.PI * (1.15 - ease * 1.3), w = r * 0.24 * Math.sin(Math.PI * Math.min(1, k + 0.15));
                c.strokeStyle = f.crit ? '#ffd75a' : '#bfe4ff'; c.globalAlpha = out * 0.8; c.lineWidth = w + 3;
                c.beginPath(); c.arc(0, 0, r, a, a + 1.5); c.stroke();
                c.strokeStyle = '#fff'; c.globalAlpha = Math.min(1, out * 1.6); c.lineWidth = Math.max(0.8, w);
                c.beginPath(); c.arc(0, 0, r, a + 0.1, a + 1.3); c.stroke();
                c.restore();
            }
            c.restore(); return;
        }
        c.globalAlpha = Math.min(1, out * 2);
        switch (f.el) {
            case 'fire':
                for (let i = 0; i < 9; i++) {
                    const q = (k * 1.6 + i / 9) % 1, a = x + Math.sin(i * 2.4 + f.seed) * r * 0.7, b = f.foot - q * r * 1.9, s = (1 - q) * r * 0.42;
                    poly([[a - s * 0.6, b], [a, b - s * 2], [a + s * 0.6, b], [a, b + s * 0.7]], i % 3 ? '#ff7a2a' : '#ffe08a');
                }
                break;
            case 'frost':
                for (let i = 0; i < 7; i++) {
                    const a = (i / 7) * Math.PI * 2 + f.seed, d = r * (0.25 + ease * 0.7), s = r * 0.34, ca = Math.cos(a), sa = Math.sin(a);
                    poly([[x + ca * (d + s), y + sa * (d + s)], [x + ca * d - sa * s * 0.3, y + sa * d + ca * s * 0.3], [x + ca * (d - s * 0.5), y + sa * (d - s * 0.5)], [x + ca * d + sa * s * 0.3, y + sa * d - ca * s * 0.3]], i % 2 ? '#dff6ff' : col);
                }
                break;
            case 'storm': {
                // a bolt from the top of the picture, redrawn jagged a few times
                const step = Math.floor(k * 5), pts = [];
                for (let i = 0; i <= 8; i++) pts.push([x + (i === 8 ? 0 : (i % 2 ? 1 : -1) * (0.25 + Math.abs(Math.sin(i * 12.9 + step * 7.7 + f.seed))) * r * 0.42), (f.foot * i) / 8]);
                for (const [w, s] of [[7, 'rgba(255,227,92,0.45)'], [3, '#ffe35c'], [1.2, '#fff']]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); pts.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a, b)); c.stroke(); }
                break;
            }
            case 'earth':
                for (let i = 0; i < 6; i++) {
                    const a = x + (i - 2.5) * r * 0.36, up = Math.sin(Math.min(1, k * 1.7) * Math.PI * 0.6) * r * (1.1 + Math.sin(i * 5 + f.seed) * 0.4), w = r * 0.2;
                    poly([[a - w, f.foot + 2], [a - w * 0.4, f.foot - up * 0.8], [a + w * 0.2, f.foot - up], [a + w, f.foot + 2]], i % 2 ? '#8a6a44' : '#b8925e');
                }
                break;
            case 'tide':
                for (let i = 0; i < 3; i++) {
                    const q = Math.min(1, k * 1.3 + i * 0.12);
                    c.strokeStyle = i === 1 ? '#e6fbff' : col; c.lineWidth = (1 - q) * 7 + 1;
                    c.beginPath(); c.ellipse(x, f.foot - q * r * 1.2, r * (0.45 + q * 0.6), r * 0.26, 0, f.seed + i, f.seed + i + 4.4); c.stroke();
                }
                break;
            case 'gale':
                for (let i = 0; i < 4; i++) {
                    c.strokeStyle = i % 2 ? '#ffffff' : col; c.lineWidth = 2.4 * out + 0.5;
                    const a = f.seed + k * 9 + i * 1.6;
                    c.beginPath(); c.ellipse(x, y + (i - 1.5) * r * 0.42, r * (0.5 + i * 0.14), r * 0.2, -0.15, a, a + 3.6); c.stroke();
                }
                break;
            case 'light':
                c.globalCompositeOperation = 'lighter';
                for (let i = 0; i < 3; i++) { const w = r * (0.9 - i * 0.28) * Math.sin(Math.PI * Math.min(1, k * 1.1 + 0.1)); c.fillStyle = ['rgba(255,226,130,0.22)', 'rgba(255,240,180,0.28)', 'rgba(255,255,255,0.4)'][i]; c.fillRect(x - w / 2, 0, w, f.foot); }
                break;
            default: {
                // shadow, and anything unnamed: a dark ball drawing in, then a ring let go
                const q = k < 0.5 ? 1 - k * 1.4 : 0.3 + (k - 0.5) * 2;
                c.fillStyle = f.el === 'shadow' ? 'rgba(24,6,44,0.8)' : 'rgba(255,255,255,0.3)';
                c.beginPath(); c.arc(x, y, r * Math.min(1, q), 0, Math.PI * 2); c.fill();
                c.strokeStyle = col || '#fff'; c.lineWidth = 2.5;
                c.beginPath(); c.arc(x, y, r * q, f.seed, f.seed + 5); c.stroke();
            }
        }
        c.restore();
    }
    sparks(key, color) {
        const p = this.unitPos(key);
        if (!p) return;
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + this.t;
            this.fx.push({ kind: 'spark', x: p.x, y: p.y - p.h * 0.4, vx: Math.cos(a) * 46, vy: Math.sin(a) * 46 - 20, color, t: 0, life: 0.45 });
        }
    }

    // ------------------------------------------------------------------ the frame
    update(dt) {
        this.t += dt;
        this.dt = dt;
        if (this.hurry && !this.bq.length && this.bt <= 0) this.hurry = false;
        const sp = this.speed * (this.hurry ? 3 : 1);
        if (this.trans > 0) this.trans = Math.max(0, this.trans - dt);
        else if (this.bt > 0) this.bt = Math.max(0, this.bt - dt * sp);
        else if (this.bq.length) { const e = this.bq.shift(); this.bt = this.playEvent(e); this.onBeat?.(e); }
        for (const s of Object.values(this.shown)) {
            s.flash = Math.max(0, s.flash - dt);
            s.step = Math.max(0, s.step - dt * sp);
            if (!s.alive) s.fade = Math.max(0, s.fade - dt * 2.5);
        }
        for (const f of this.fx) { f.t += dt; if (f.t > 0 && (f.kind === 'spark' || f.kind === 'mote')) { f.x += f.vx * dt; f.y += f.vy * dt; if (f.kind === 'spark') f.vy += 120 * dt; } }
        this.fx = this.fx.filter((f) => f.t < f.life);
        if (this.caption) { this.caption.t -= dt; if (this.caption.t <= 0) this.caption = null; }
        this.shake = Math.max(0, this.shake - dt);
        this.flash = Math.max(0, this.flash - dt);
        if (this.fade) this.fade = Math.max(0, this.fade - dt);
        if (this.walk) { this.walk.t += dt / 0.9; if (this.walk.t >= 1) this.walk = null; }
    }

    draw(G, S = {}) {
        const c = this.cx;
        c.setTransform(this.sx, 0, 0, this.sy, 0, 0);
        c.save();
        // painted art is drawn smooth from its large frames; the code-drawn tiles turn smoothing off for themselves
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = 'high';
        if (this.shake > 0) c.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 3));
        c.fillStyle = '#000';
        c.fillRect(-4, -4, W + 8, H + 8);
        const m = S.title ? 'title' : G ? mode(G) : 'title';
        // the battle keeps drawing while its last events play out, even once the sim has moved on
        const inBattle = G?.battle || (this.lastBattle && this.busy() && m !== 'title');
        if (m === 'title') this.drawTitle();
        else if (inBattle) this.drawBattle(G);
        else if (m === 'scene') this.drawSceneBg(G, S);
        else if (G.dun) this.drawDungeon(G);
        else if (G.loc.at === 'world') this.drawWorld(G, S);
        else if (G.loc.at === 'town') {
            if (G.shop && SHOP_SCENE[G.shop] && G.loc.town !== 'hearthmere') this.drawPicture(SHOP_SCENE[G.shop]);
            else if (G.loc.town === 'hearthmere') this.drawHearth(G, S);
            else this.drawPicture(TOWNS[G.loc.town].scene);
        }
        if (this.flash > 0) { c.fillStyle = `rgba(255,255,255,${Math.min(0.7, this.flash * 2)})`; c.fillRect(0, 0, W, H); }
        if (this.fade > 0) { c.fillStyle = `rgba(0,0,0,${Math.min(1, this.fade * 3)})`; c.fillRect(0, 0, W, H); }
        c.restore();
    }

    // ------------------------------------------------------------------ pictures
    drawTitle() {
        const im = this.ready('title');
        if (im) this.cover(im);
    }
    cover(im) {
        const k = Math.max(W / im.naturalWidth, H / im.naturalHeight);
        const w = im.naturalWidth * k, h = im.naturalHeight * k;
        this.cx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    }
    /** A painted scene (240×201) centred on a blurred copy of itself. */
    drawPicture(name) {
        const im = this.ready(name);
        if (!im) return;
        const c = this.cx;
        c.save();
        c.globalAlpha = 0.35;
        this.cover(im);
        c.restore();
        c.fillStyle = 'rgba(0,0,20,0.35)';
        c.fillRect(0, 0, W, H);
        const k = Math.min(1.55, (W - 8) / im.naturalWidth, (H - 8) / im.naturalHeight);
        const w = im.naturalWidth * k, h = im.naturalHeight * k;
        c.drawImage(im, Math.round((W - w) / 2), Math.round((H - h) / 2), Math.round(w), Math.round(h));
        c.strokeStyle = '#e8ecff';
        c.lineWidth = 2;
        c.strokeRect(Math.round((W - w) / 2) - 1, Math.round((H - h) / 2) - 1, Math.round(w) + 2, Math.round(h) + 2);
    }
    drawSceneBg(G, S) {
        const id = G.sceneQ[0];
        if (id === 'ending' || id === 'starwell_clear') { const im = this.ready('ending'); if (im) { this.cover(im); return; } }
        if (id === 'prologue') { const im = this.ready('title'); if (im) { this.cover(im); this.cx.fillStyle = 'rgba(0,0,0,0.35)'; this.cx.fillRect(0, 0, W, H); return; } }
        if (G.battle || this.lastBattle && id === 'vesper_unsung') { this.drawBattle(G); return; }
        if (G.dun) { const im = this.ready(DUNGEONS[G.dun.d].bg); if (im) { this.cover(im); return; } }
        if (G.loc.at === 'town' && G.loc.town === 'hearthmere') { this.drawHearth(G, S); return; }
        if (G.loc.at === 'town') { this.drawPicture(TOWNS[G.loc.town].scene); return; }
        if (G.loc.at === 'world') { this.drawWorld(G, S); return; }
        const im = this.ready('bg-meadow');
        if (im) this.cover(im);
    }

    sprite(id, x, y, { h = null, flip = false, alpha = 1, white = 0 } = {}) {
        const r = ATLAS.sprites[id];
        const im = this.ready('sprites');
        if (!r || !im) return null;
        const gw = r[4] ?? r[2], gh = r[5] ?? r[3];     // the size on the field; r[2], r[3] is the (larger) frame
        const k = h ? h / gh : 1;
        const w = Math.round(gw * k), hh = Math.round(gh * k);
        const c = this.cx;
        c.save();
        c.globalAlpha = alpha;
        if (flip) { c.translate(Math.round(x), 0); c.scale(-1, 1); c.drawImage(im, r[0], r[1], r[2], r[3], -Math.round(w / 2), Math.round(y - hh), w, hh); }
        else c.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x - w / 2), Math.round(y - hh), w, hh);
        if (white > 0) {
            // a white flash: draw again with 'lighter'
            c.globalCompositeOperation = 'lighter';
            c.globalAlpha = Math.min(1, white) * alpha;
            if (flip) c.drawImage(im, r[0], r[1], r[2], r[3], -Math.round(w / 2), Math.round(y - hh), w, hh);
            else c.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x - w / 2), Math.round(y - hh), w, hh);
        }
        c.restore();
        return { w, h: hh };
    }
    icon(id, x, y, size = 24) {
        const r = ATLAS.icons[id];
        const im = this.ready('icons');
        if (!r || !im) return;
        this.cx.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x), Math.round(y), size, size);
    }
    text(s, x, y, { color = '#fff', align = 'left', shadow = true, size = 8 } = {}) {
        const c = this.cx;
        c.font = size === 8 ? FONT : `${size}px "Press Start 2P", monospace`;
        c.textAlign = align;
        c.textBaseline = 'top';
        if (shadow) { c.fillStyle = '#000'; c.fillText(s, Math.round(x) + 1, Math.round(y) + 1); }
        c.fillStyle = color;
        c.fillText(s, Math.round(x), Math.round(y));
    }

    // ------------------------------------------------------------------ battle
    /** Where a unit stands: foes on the left in a loose wedge, the party on the right in a column. */
    unitPos(key) {
        const B = this.lastBattle;
        if (!B) return null;
        const u = B.units.find((q) => q.key === key);
        if (!u) return null;
        let p;
        if (u.side === 'p') {
            const ps = B.units.filter((q) => q.side === 'p');
            const i = ps.indexOf(u), n = ps.length;
            // 1.0.4: heroes stand a third taller than their 40 game px (they read as small beside the monsters),
            // in a diagonal file down the right side; four of them still keep their feet on the picture
            const gap = n >= 4 ? 42 : 46;
            p = { x: 294 + i * 12, y: Math.round(141 + (i - (n - 1) / 2) * gap), h: 54 };
        } else {
            const es = B.units.filter((q) => q.side === 'e');
            const i = es.indexOf(u), n = es.length;
            const r = ATLAS.sprites[this.shown[key]?.sprite || u.sprite];
            const h = r ? (r[5] ?? r[3]) : 52;
            if (n === 1) p = { x: 112, y: 150, h };
            else {
                const cols = n <= 3 ? [[86, 92], [140, 132], [86, 172]] : [[70, 96], [130, 110], [70, 168], [130, 182], [100, 140]];
                const [x, y] = cols[i % cols.length];
                p = { x, y: Math.min(204, y + Math.min(30, h * 0.3)), h };
            }
        }
        // 1.1.0: a taller field spreads them out and stands them lower, on the ground of the painting
        const more = Math.min(1.45, 1 + ((H - BASE_H) / BASE_H) * 0.7);
        p.y = Math.round(141 + (p.y - 141) * more + (H - BASE_H) * 0.52);
        // 1.0.9: the field keeps one size and place for the whole fight. It used to shrink to fit above the battle
        // window on a wide screen, and that window changes height between the commands and the moves playing out,
        // so the party jumped between two sizes every round.
        return p;
    }
    drawBattle(G) {
        const B = G?.battle || this.lastBattle;
        if (!B) return;
        if (G?.battle && G.battle !== this.lastBattle) this.initBattle(G);
        const c = this.cx;
        const bg = this.ready(B.bg) || this.ready('bg-meadow');
        if (bg) this.cover(bg);
        c.fillStyle = 'rgba(0,0,0,0.12)';
        c.fillRect(0, 0, W, H);
        const draw = [];
        for (const u of B.units) {
            const s = this.shown[u.key];
            if (!s || (s.fade <= 0 && !s.alive)) continue;
            const p = this.unitPos(u.key);
            draw.push({ u, s, p });
        }
        draw.sort((a, b) => a.p.y - b.p.y);
        for (const { u, s, p } of draw) {
            const step = s.step > 0 ? Math.sin((s.step / 0.35) * Math.PI) * (u.side === 'p' ? -14 : 12) : 0;
            const bob = u.side === 'p' ? 0 : Math.round(Math.sin(this.t * 2 + p.x) * 1.5);
            // shadow
            c.fillStyle = 'rgba(0,0,0,0.3)';
            c.beginPath(); c.ellipse(p.x + step, p.y, Math.max(10, p.h * 0.32), 4, 0, 0, Math.PI * 2); c.fill();
            const low = u.side === 'p' && s.alive && s.hp < s.mhp * 0.25;
            const ko = u.side === 'p' && !s.alive;
            if (ko) {
                // a fallen hero lies down
                c.save(); c.translate(p.x, p.y - 6); c.rotate(-Math.PI / 2); c.globalAlpha = 0.85;
                this.sprite(s.sprite, 0, 20, { h: 34 });
                c.restore();
            } else {
                this.sprite(s.sprite, p.x + step, p.y + bob + (low ? 2 : 0), { h: p.h, alpha: u.side === 'e' ? Math.max(0.05, s.fade) : 1, white: s.flash * 3 });
            }
            if (s.st.guard && s.alive) { c.strokeStyle = 'rgba(160,220,255,0.8)'; c.lineWidth = 1; c.beginPath(); c.arc(p.x, p.y - p.h * 0.5, p.h * 0.55, 0, Math.PI * 2); c.stroke(); }
        }
        // the active hero's marker
        if (this.pick && this.shown[this.pick]) {
            const p = this.unitPos(this.pick);
            if (p) this.text('▼', p.x - 4, p.y - p.h - 12 + Math.round(Math.sin(this.t * 8) * 2), { color: '#ffd75a' });
        }
        if (this.target && this.shown[this.target]) {
            const p = this.unitPos(this.target);
            if (p) { c.strokeStyle = '#ffd75a'; c.lineWidth = 1; const r = Math.max(12, p.h * 0.45); c.strokeRect(Math.round(p.x - r), Math.round(p.y - p.h - 2), Math.round(r * 2), p.h + 4); }
        }
        // foe names along the top-left, as in the old games
        for (const f of [...this.fx].sort((a, b) => (a.kind === 'num') - (b.kind === 'num'))) {
            const k = f.t / f.life;
            if (k < 0) continue;
            if (f.kind === 'cut' || f.kind === 'el') this.drawBurst(f, k);
            else if (f.kind === 'num') this.text(f.text, f.x, f.y - k * 16, { color: f.color, align: 'center', size: f.scale > 1.2 ? 16 : 8 });
            else { c.fillStyle = f.color; c.globalAlpha = 1 - k; c.fillRect(Math.round(f.x), Math.round(f.y), 2, 2); c.globalAlpha = 1; }
        }
        if (this.caption) {
            const tw = Math.min(W - 20, this.caption.text.length * 8 + 16);
            c.fillStyle = 'rgba(20,28,90,0.92)';
            const y = this.sx / (window.devicePixelRatio || 1) < 1.5 ? 52 : 6;     // a phone's buttons cover the top of the picture
            c.fillRect((W - tw) / 2, y, tw, 16);
            c.strokeStyle = '#e8ecff'; c.lineWidth = 1; c.strokeRect((W - tw) / 2 + 0.5, y + 0.5, tw - 1, 15);
            this.text(this.caption.text, W / 2, y + 4, { align: 'center', color: this.caption.el ? EL_COLOR[this.caption.el] : '#fff' });
        }
        if (B.reso?.n >= 2 && B.reso.el) this.text(`♪×${B.reso.n}`, 6, 6, { color: EL_COLOR[B.reso.el] });
        if (this.trans > 0) {
            // swirl in: bars closing from the edges
            const k = this.trans / 0.55;
            c.fillStyle = '#000';
            for (let i = 0; i < 12; i++) { const h = (H / 12) * k; c.fillRect(0, i * (H / 12), W, h); }
        }
    }

    // ------------------------------------------------------------------ the camera
    /** Where to draw the hero: it glides to the tile they stand on at walking speed, so a step is a slide, not a jump. */
    follow(key, x, y) {
        const f = this.fol;
        if (!f || f.key !== key || Math.abs(f.x - x) + Math.abs(f.y - y) > 2.5) return (this.fol = { key, x, y, dist: 0, at: -1 });
        const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy), v = Math.min(0.1, this.dt) * 8.5;
        if (d > 0.001) { f.dist += Math.min(d, v); f.at = this.t; }
        if (d <= v) { f.x = x; f.y = y; } else { f.x += (dx / d) * v; f.y += (dy / d) * v; }
        return f;
    }
    /**
     * The party's leader on foot (1.2.0): four steps of a walk toward you, away or to the side, taken by the distance
     * covered, and standing still between. Until the hero's sheet has loaded their battle sprite stands in.
     */
    walker(hero, x, y, face, dist, moving, tall = 22) {
        const id = heroLook(hero), cell = WALK[id], im = cell && this.ready(`walk-${id}`);
        if (!im) { this.sprite(id, x, y - (Math.floor(this.t * 4) % 2), { h: tall, flip: face === 1 }); return; }
        const step = moving ? Math.floor(dist / 0.6) % 4 : 1, row = face === 0 ? 2 : face === 2 ? 0 : 1;
        const sw = im.naturalWidth / 4, sh = im.naturalHeight / 3, k = tall / 22, w = cell[0] * k, h = cell[1] * k, c = this.cx;
        c.save();
        c.translate(x, y);
        if (face === 1) c.scale(-1, 1);
        c.drawImage(im, step * sw, row * sh, sw, sh, -w / 2, -h, w, h);
        c.restore();
    }
    /** Is the hero gliding toward the tile they stand on (or was a moment ago, between two steps)? */
    get afoot() { return !!this.fol && this.t - this.fol.at < 0.1; }
    /** A camera on the hero (fx, fy in tiles) over a map of mw × mh tiles at zoom Z, held inside the map (plus a margin). */
    camera(fx, fy, mw, mh, Z, margin = 0) {
        const vw = W / Z, vh = H / Z;
        const cx = Math.max(-margin, Math.min(mw * TILE - vw + margin, fx * TILE + 8 - vw / 2));
        const cy = Math.max(-margin, Math.min(mh * TILE - vh + margin, fy * TILE + 8 - vh / 2));
        // whole screen pixels, so the tiles never shimmer as the camera glides
        return { camX: Math.round(cx * Z) / Z, camY: Math.round(cy * Z) / Z, vw, vh };
    }

    // ------------------------------------------------------------------ dungeon
    drawDungeon(G) {
        const D = G.dun;
        const DG = DUNGEONS[D.d];
        const c = this.cx;
        const Z = this.zoom;
        const f = this.follow(`d:${D.d}:${D.floor}`, D.px, D.py);
        const { camX, camY, vw, vh } = this.camera(f.x, f.y, D.w, D.h, Z, 16);
        const cols = Math.ceil(vw / TILE) + 2, rows = Math.ceil(vh / TILE) + 2;
        const x0 = Math.floor(camX / TILE), y0 = Math.floor(camY / TILE);
        c.save();
        c.scale(Z, Z);
        this.cam = { camX, camY, Z };
        const vis = new Set(D.vis);
        const pal = DG.tiles;
        const surf = this.ready(`dun-${D.d}`), haz = this.ready('dun-hazard');
        const at = (x, y) => (x < 0 || y < 0 || x >= D.w || y >= D.h ? T.WALL : D.t[y * D.w + x]);
        const uprights = [];
        for (let ty = y0; ty < y0 + rows; ty++) {
            for (let tx = x0; tx < x0 + cols; tx++) {
                if (tx < 0 || ty < 0 || tx >= D.w || ty >= D.h) continue;
                const i = ty * D.w + tx;
                if (!D.seen[i]) continue;
                const t = D.t[i];
                const sx = tx * TILE - camX, sy = ty * TILE - camY;
                if (!surf) { this.plainTile(D, t, tx, ty, sx, sy, pal); this.tileAnim(t, sx, sy, D, i, pal); continue; }
                this.groundTile(surf, haz, at, t, tx, ty, sx, sy);
                const up = TILE_SPRITE[t];
                if (up) uprights.push([up, sx + 8, sy + (FLAT.has(up) ? 16 : 15), t, i]);
                else if (OVER.has(t)) this.plainTile(D, t, tx, ty, sx, sy, pal, true);
                if (!SOFT.has(t)) this.tileAnim(t, sx, sy, D, i, pal);
            }
        }
        for (const [id, x, y, t, i] of uprights) { this.prop(id === 'ore' && D.d === 'forest' ? 'glowcap' : id, x, y); this.glow(t, x, y, i); }
        // things on the floor
        const on = (x, y) => D.seen[y * D.w + x];
        for (const ch of D.chests) {
            if (!on(ch.x, ch.y)) continue;
            this.chest(ch.x * TILE - camX, ch.y * TILE - camY, ch.open, ch.vault);
        }
        for (const tr of D.traps) if (tr.seen && !tr.done && on(tr.x, tr.y)) {
            const sx = tr.x * TILE - camX, sy = tr.y * TILE - camY;
            c.strokeStyle = '#ff5a5a'; c.lineWidth = 1;
            c.beginPath(); c.moveTo(sx + 4, sy + 4); c.lineTo(sx + 12, sy + 12); c.moveTo(sx + 12, sy + 4); c.lineTo(sx + 4, sy + 12); c.stroke();
        }
        for (const b of D.boulders) if (on(b[0], b[1])) {
            const sx = b[0] * TILE - camX, sy = b[1] * TILE - camY;
            c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(sx + 8, sy + 14, 7.5, 3, 0, 0, Math.PI * 2); c.fill();
            this.prop('boulder', sx + 8, sy + 15);
        }
        for (const r of D.runes || []) if (on(r.x, r.y)) {
            const sx = r.x * TILE - camX, sy = r.y * TILE - camY;
            const col = ['#ff7a3d', '#3fa8ff', '#5fd06a', '#ffe35c', '#c8c8ff', '#ffc94a'][r.sym];
            const lit = D.puzzle?.done || (D.puzzle?.seq && D.puzzle.seq.slice(0, D.puzzle.pos).includes(r.sym));
            c.fillStyle = col; c.globalAlpha = lit ? 1 : 0.55 + Math.sin(this.t * 3 + r.sym) * 0.2;
            this.runeGlyph(r.sym, sx, sy, col);
            c.globalAlpha = 1;
        }
        this.goalMark(camX, camY);
        // monsters you can see
        for (const m of D.mons) {
            if (!vis.has(m.y * D.w + m.x)) continue;
            const sx = m.x * TILE - camX + 8, sy = m.y * TILE - camY + 15;
            const big = m.kind === 'boss' || m.kind === 'final';
            const h = big ? 30 : m.kind === 'elite' || m.kind === 'guardian' ? 20 : 16;
            const bob = m.still ? 0 : Math.round(Math.abs(Math.sin(this.t * 5 + m.id)) * 2);
            c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(sx, sy, big ? 10 : 6, 2.5, 0, 0, Math.PI * 2); c.fill();
            this.sprite(m.group[0].mid, sx, sy - bob, { h });
            if (m.kind === 'elite' || m.kind === 'guardian') this.text('!', sx + 6, sy - h - 6, { color: '#ff5a5a' });
            if (m.chase && !m.stun) this.text('!', sx - 2, sy - h - 10, { color: '#ffd75a' });
            if (m.kind === 'treasure') { c.fillStyle = '#ffd75a'; c.fillRect(sx - 1 + Math.sin(this.t * 6) * 6, sy - h - 2, 2, 2); }
        }
        // the party leader
        const lead = G.heroes.find((h) => h.id === G.party[0]);
        const px = f.x * TILE - camX + 8, py = f.y * TILE - camY + 15;
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(px, py, 6, 2.5, 0, 0, Math.PI * 2); c.fill();
        this.walker(lead, px, py, D.face, f.dist, this.afoot);
        // darkness beyond the light
        for (let ty = y0; ty < y0 + rows; ty++) {
            for (let tx = x0; tx < x0 + cols; tx++) {
                if (tx < 0 || ty < 0 || tx >= D.w || ty >= D.h) continue;
                const i = ty * D.w + tx;
                if (D.seen[i] && !vis.has(i)) { c.fillStyle = 'rgba(4,4,16,0.55)'; c.fillRect(tx * TILE - camX, ty * TILE - camY, TILE, TILE); }
            }
        }
        c.restore();
        // a soft vignette, round the hero on the screen
        const g = c.createRadialGradient(px * Z, (py - 6) * Z, 30 * Z, px * Z, (py - 6) * Z, 220);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        // (the floor's name and the torch are in the HUD)
        this.minimap(D);
    }
    tileAnim(t, sx, sy, D, i, pal) {
        const c = this.cx;
        const k = Math.floor(this.t * 4);
        if (t === T.LAVA || t === T.MAGMA) { c.fillStyle = (k + i) % 3 === 0 ? 'rgba(255,220,120,0.5)' : 'rgba(255,120,40,0.25)'; c.fillRect(sx + ((i * 5 + k) % 12), sy + ((i * 3 + k * 2) % 12), 3, 2); }
        else if (t === T.CURRENT) {
            const dir = D.cur[i] ?? 2;
            const off = (Math.floor(this.t * 16) % 16);
            c.fillStyle = 'rgba(220,250,255,0.75)';
            for (let j = 0; j < 2; j++) {
                const o = (off + j * 8) % 16;
                if (dir === 0) c.fillRect(sx + 7, sy + 15 - o, 2, 3); else if (dir === 2) c.fillRect(sx + 7, sy + o, 2, 3);
                else if (dir === 1) c.fillRect(sx + o, sy + 7, 3, 2); else c.fillRect(sx + 15 - o, sy + 7, 3, 2);
            }
        } else if (t === T.WATER || t === T.SPRING) { c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(sx + ((k * 3 + i) % 12) + 1, sy + 5 + (i % 6), 3, 1); }
        else if (t === T.LIT) { c.fillStyle = k % 2 ? '#ffd75a' : '#ff8a3a'; c.fillRect(sx + 6, sy + 2 - (k % 2), 4, 4); c.fillStyle = '#fff4c8'; c.fillRect(sx + 7, sy + 3, 2, 2); }
        else if (t === T.CRYSTAL) { c.fillStyle = `rgba(160,240,255,${0.25 + Math.sin(this.t * 3) * 0.15})`; c.fillRect(sx + 2, sy + 1, 12, 14); }
        else if (t === T.ALTAR) { c.fillStyle = `rgba(255,240,180,${0.25 + Math.sin(this.t * 2) * 0.15})`; c.fillRect(sx, sy - 4, 16, 20); }
        else if (t === T.GATHER) { if ((k + i) % 6 === 0) { c.fillStyle = '#fff'; c.fillRect(sx + 4 + (i % 7), sy + 3 + (i % 5), 2, 2); } }
        void pal;
    }
    runeGlyph(sym, sx, sy, col) {
        const c = this.cx;
        c.strokeStyle = col; c.lineWidth = 1.5;
        c.beginPath();
        const x = sx + 8, y = sy + 8;
        switch (sym) {
            case 0: c.moveTo(x, y - 5); c.lineTo(x + 4, y + 4); c.lineTo(x - 4, y + 4); c.closePath(); break;           // flame: a triangle
            case 1: c.moveTo(x - 5, y); c.quadraticCurveTo(x - 2, y - 4, x, y); c.quadraticCurveTo(x + 2, y + 4, x + 5, y); break; // wave
            case 2: c.moveTo(x, y + 5); c.lineTo(x, y - 5); c.moveTo(x, y); c.lineTo(x + 4, y - 3); c.moveTo(x, y + 2); c.lineTo(x - 4, y - 1); break; // leaf
            case 3: for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 4 * Math.PI / 5; c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 5, y + Math.sin(a) * 5); } c.closePath(); break; // star
            case 4: c.arc(x, y, 5, 0.6, Math.PI * 2 - 0.6); break;                                                        // moon
            default: c.arc(x, y, 3, 0, Math.PI * 2); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; c.moveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); c.lineTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); } // sun
        }
        c.stroke();
    }
    chest(sx, sy, open, vault) {
        const c = this.cx;
        c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(sx + 8, sy + 14, 7.5, 2.5, 0, 0, Math.PI * 2); c.fill();
        this.prop((vault ? 'vault' : 'chest') + (open ? '_open' : ''), sx + 8, sy + 15);
        if (vault && !open && Math.floor(this.t * 3) % 3 === 0) { c.fillStyle = '#fff6c8'; c.fillRect(sx + 3 + (Math.floor(this.t) % 9), sy + 4, 1.5, 1.5); }
    }
    /** The automap: small in the top right corner, or (bigMap) large over the picture. Remembers where it was drawn. */
    minimap(D) {
        const c = this.cx;
        const k = (this.cv.clientWidth || W) / W;
        let s, ox, oy;
        if (this.bigMap) {
            // as large as fits under the HUD, centred, over a dimmed dungeon
            const top = Math.ceil(52 / k), room = H - top - 16;
            s = Math.max(1, Math.min((W - 16) / D.w, room / D.h));
            s = s >= 2 ? Math.floor(s) : Math.floor(s * 2) / 2;
            ox = Math.round((W - D.w * s) / 2); oy = Math.round(top + (room - D.h * s) / 2);
            c.fillStyle = 'rgba(0,0,16,0.72)';
            c.fillRect(0, 0, W, H);
        } else {
            s = D.w * 2 > 96 ? 1 : 2;
            // top right, just under the HUD's menu button (54 css px down, whatever the scale)
            ox = W - D.w * s - 4; oy = Math.min(H - D.h * s - 4, Math.ceil(54 / k));
        }
        const mw = D.w * s, mh = D.h * s;
        this.mapRect = { x: ox - 1, y: oy - 1, w: mw + 2, h: mh + 2 };
        c.fillStyle = 'rgba(0,0,20,0.55)';
        c.fillRect(ox - 1, oy - 1, mw + 2, mh + 2);
        for (let i = 0; i < D.t.length; i++) {
            if (!D.seen[i]) continue;
            const t = D.t[i];
            if (t === T.WALL) continue;
            c.fillStyle = t === T.DOWN ? '#ffd75a' : t === T.UP ? '#7cf09a' : t === T.CRYSTAL ? '#7ce8ff' : t === T.ALTAR ? '#ffffff' : 'rgba(170,190,255,0.45)';
            c.fillRect(ox + (i % D.w) * s, oy + ((i / D.w) | 0) * s, s, s);
        }
        if (this.bigMap) {
            // the big map also marks unopened chests you have seen, and the stairs down stand out
            for (const ch of D.chests) if (!ch.open && D.seen[ch.y * D.w + ch.x]) { c.fillStyle = ch.vault ? '#ffe08a' : '#c08040'; c.fillRect(ox + ch.x * s + s * 0.15, oy + ch.y * s + s * 0.15, s * 0.7, s * 0.7); }
            // a key along the bottom, each entry measured so they never run into each other
            const key = [['■ down', '#ffd75a'], ['■ up', '#7cf09a'], ['■ chest', '#c08040'], ['■ you', '#ff5a5a'], ['· tap: go', '#cfd8ff']];
            c.font = FONT;
            const gap = 10, widths = key.map(([t]) => c.measureText(t).width);
            let x = Math.round((W - widths.reduce((a, b) => a + b, 0) - gap * (key.length - 1)) / 2);
            c.fillStyle = 'rgba(0,0,16,0.8)'; c.fillRect(0, H - 13, W, 13);
            key.forEach(([t, col], i) => { this.text(t, x, H - 11, { color: col }); x += widths[i] + gap; });
        }
        c.fillStyle = Math.floor(this.t * 4) % 2 ? '#ff5a5a' : '#fff';
        c.fillRect(ox + D.px * s, oy + D.py * s, s, s);
    }

    // ------------------------------------------------------------------ the painted field (1.1.0)
    /** An upright painted sprite (art/field.webp) with its feet at (x, y); ax: which part of its width stands at x. */
    prop(id, x, y, { alpha = 1, ax = 0.5, h = null } = {}) {
        const r = FIELD[id], im = this.ready('field');
        if (!r || !im) return null;
        const k = h ? h / r[5] : 1, w = r[4] * k, hh = r[5] * k;
        const c = this.cx;
        if (alpha !== 1) c.globalAlpha = alpha;
        c.drawImage(im, r[0], r[1], r[2], r[3], x - w * ax, y - hh, w, hh);
        if (alpha !== 1) c.globalAlpha = 1;
        return r;
    }
    /** A dungeon tile drawn in code: the whole tile while its painting loads, or (over) only what lies on the floor. */
    plainTile(D, t, tx, ty, sx, sy, pal, over = false) {
        const c = this.cx;
        const v = t === T.WALL ? ty + 1 < D.h && D.t[(ty + 1) * D.w + tx] !== T.WALL : (tx * 7 + ty * 13) % 3;
        const key = `${D.d}:${t}:${v}:${over}`;
        let tile = this.tileCache.get(key);
        if (!tile) { tile = paintTile(t, pal, v, over); this.tileCache.set(key, tile); }
        c.imageSmoothingEnabled = false;
        c.drawImage(tile, sx, sy);
        c.imageSmoothingEnabled = true;
    }
    /**
     * One painted dungeon tile. surf (art/dun-*.webp, 3 px a game px) holds 8×8 tiles of floor, a 24 px wall face and
     * 8×4 tiles of wall top; haz holds 4×4 tiles each of water, lava, sand and shelves. Tiles are drawn a hair over
     * their edge, so no seam shows between them at a fractional scale.
     */
    groundTile(surf, haz, at, t, tx, ty, sx, sy) {
        const c = this.cx, S = 48, E = 16.4;
        if (t === T.WALL) {
            const face = at(tx, ty + 1) !== T.WALL;
            c.drawImage(surf, (tx & 7) * S, 456 + (ty & 3) * S, S, S, sx, sy, E, E);
            // the edge of the rock, where it meets open floor
            c.fillStyle = 'rgba(255,255,255,0.13)';
            if (at(tx - 1, ty) !== T.WALL) c.fillRect(sx, sy, 1, 16);
            if (at(tx + 1, ty) !== T.WALL) c.fillRect(sx + 15, sy, 1, 16);
            if (at(tx, ty - 1) !== T.WALL) c.fillRect(sx, sy, 16, 1);
            if (face) {
                // the face stands a tile and a half tall where there is rock above it to climb
                const tall = at(tx, ty - 1) === T.WALL, h = tall ? 24 : 16;
                c.drawImage(surf, (tx & 7) * S, 384 + (24 - h) * 3, S, h * 3, sx, sy + 16 - h, E, h + 0.4);
                c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(sx, sy + 16 - h, E, 1);
            }
            return;
        }
        const kind = t === T.WATER ? 0 : t === T.LAVA || t === T.MAGMA ? 1 : t === T.SAND || t === T.DEEPSAND ? 2 : t === T.SHELF || t === T.SEALED ? 3 : -1;
        if (haz && kind >= 0) {
            const drift = kind === 0 ? Math.sin(this.t * 0.8 + ty) * 1.5 : 0;     // the water sways a little inside its tile
            const ox = kind === 3 ? 5 + (tx & 1) * 96 : (tx & 3) * S + Math.max(0, Math.min(3, drift + 1.5)) * (tx & 3 ? 1 : 0), oy = kind === 3 ? 50 : (ty & 3) * S;
            c.drawImage(haz, kind * 192 + ox, oy, kind === 3 ? 60 : S, kind === 3 ? 76 : S, sx, sy, E, E);
            if (t === T.DEEPSAND || t === T.SAND) {
                // quicksand turns slowly toward its middle
                c.strokeStyle = 'rgba(70,40,14,0.55)'; c.lineWidth = 1;
                const a = this.t * 0.9 + tx + ty;
                for (const r of t === T.DEEPSAND ? [2, 4.2, 6.4] : [2, 4.4]) { c.beginPath(); c.arc(sx + 8, sy + 8, r, a + r, a + r + 4.4); c.stroke(); }
            }
            if (t === T.LAVA) { c.fillStyle = 'rgba(30,8,4,0.28)'; c.fillRect(sx, sy, E, E); }
            if (t === T.SEALED) { c.fillStyle = `rgba(190,120,255,${0.32 + Math.sin(this.t * 2) * 0.1})`; c.fillRect(sx, sy, 16, 16); }
            if (kind !== 3) this.rim(at, t, tx, ty, sx, sy, kind === 1 ? '#2a0c06' : kind === 0 ? '#0a2038' : '#6a4820');
        } else if (t === T.CHASM) {
            c.fillStyle = '#05060e'; c.fillRect(sx, sy, E, E);
            // the broken edge of the floor above drops away into the dark
            if (at(tx, ty - 1) !== T.CHASM) { c.drawImage(surf, (tx & 7) * S, 384, S, 27, sx, sy, E, 9); const g = c.createLinearGradient(0, sy, 0, sy + 9); g.addColorStop(0, 'rgba(5,6,14,0.2)'); g.addColorStop(1, '#05060e'); c.fillStyle = g; c.fillRect(sx, sy, E, 9.4); }
            c.fillStyle = 'rgba(200,220,255,0.14)'; const d = (this.t * 3 + tx * 5) % 22; c.fillRect(sx + d - 6 < sx ? sx : sx + d - 6, sy + 10 + (tx * 3 + ty) % 4, Math.min(5, 22 - d), 1);
        } else c.drawImage(surf, (tx & 7) * S, (ty & 7) * S, S, S, sx, sy, E, E);
        // walls throw a shadow on the ground at their feet
        if (at(tx, ty - 1) === T.WALL) { c.fillStyle = 'rgba(0,0,10,0.34)'; c.fillRect(sx, sy, E, 3); c.fillStyle = 'rgba(0,0,10,0.16)'; c.fillRect(sx, sy + 3, E, 3); }
        if (at(tx - 1, ty) === T.WALL) { c.fillStyle = 'rgba(0,0,10,0.2)'; c.fillRect(sx, sy, 2, E); }
    }
    /** A dark lip and a light line where a pool of water, lava or sand meets the floor. */
    rim(at, t, tx, ty, sx, sy, col) {
        const c = this.cx, same = (x, y) => HAZARD_KIN[at(x, y)] === HAZARD_KIN[t];
        c.fillStyle = col;
        if (!same(tx, ty - 1)) c.fillRect(sx, sy, 16.4, 2);
        if (!same(tx, ty + 1)) c.fillRect(sx, sy + 15, 16.4, 1);
        if (!same(tx - 1, ty)) c.fillRect(sx, sy, 1, 16.4);
        if (!same(tx + 1, ty)) c.fillRect(sx + 15, sy, 1, 16.4);
        if (!same(tx, ty - 1)) { c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(sx, sy + 2, 16.4, 0.7); }
    }
    /** The living light of a crystal, an altar, a fire or a spring, over its painting. */
    glow(t, x, y, i) {
        const c = this.cx;
        const G_ = { [T.CRYSTAL]: ['120,240,255', 15, 9], [T.ALTAR]: ['255,225,140', 17, 14], [T.LIT]: ['255,170,70', 20, 10], [T.SPRING]: ['110,200,255', 13, 8] }[t];
        if (t === T.LIT) {
            const k = this.t * 9 + i;
            for (let j = 0; j < 4; j++) { c.fillStyle = ['#ff6a2a', '#ff9a3a', '#ffd75a', '#fff4c8'][j]; const w = 8 - j * 2; c.fillRect(x - w / 2 + Math.sin(k + j) * 0.8, y - 10 - 8 + j * 2.2 + Math.sin(k * 1.3 + j) * 1, w, 7 - j * 1.4); }
        }
        if (!G_) { if (t === T.GATHER && (Math.floor(this.t * 4) + i) % 6 === 0) { c.fillStyle = '#fff'; c.fillRect(x - 4 + (i % 7), y - 12 + (i % 5), 1.5, 1.5); } return; }
        this.halo(x, y - G_[2], G_[1], G_[0], 0.34 + Math.sin(this.t * 2.4 + i) * 0.1);
    }
    halo(x, y, r, rgb, a) {
        const c = this.cx;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
        c.globalCompositeOperation = 'source-over';
    }
    /** The tile a tap sent the hero to: four corners closing in on it. */
    goalMark(camX, camY) {
        if (!this.goal) return;
        const c = this.cx, p = 1.5 + Math.sin(this.t * 7) * 1.2, x = this.goal.x * TILE - camX - p, y = this.goal.y * TILE - camY - p, s = TILE + p * 2;
        c.strokeStyle = '#ffd75a'; c.lineWidth = 1.4;
        c.beginPath();
        for (const [a, b, dx, dy] of [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]]) { c.moveTo(a + dx * 5, b); c.lineTo(a, b); c.lineTo(a, b + dy * 5); }
        c.stroke();
    }
    /** The map tile under a point of the picture (0..1 across and down), as last drawn. */
    tileAt(u, v) {
        const q = this.cam;
        return q ? { x: Math.floor((u * W / q.Z + q.camX) / TILE), y: Math.floor((v * H / q.Z + q.camY) / TILE), px: u * W / q.Z + q.camX, py: v * H / q.Z + q.camY } : null;
    }
    /** A building under a point of Hearthmere (map px): its roof stands well above its tiles. Returns its door's letter. */
    buildingAt(px, py) {
        let hit = null;
        for (const [d, r] of Object.entries(ROOFS)) {
            const b = buildingBox(d, r);
            if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.base && (!hit || b.base > hit.base)) hit = { d, base: b.base };
        }
        return hit?.d || null;
    }

    // ------------------------------------------------------------------ Hearthmere
    drawHearth(G, S) {
        const c = this.cx;
        const p = G.pos;
        const Z = this.zoom;
        const f = this.follow('hearthmere', p.x, p.y);
        const { camX, camY, vw, vh } = this.camera(f.x, f.y, HEARTH_W, HEARTH_H, Z);
        this.cam = { camX, camY, Z };
        const x0 = Math.max(0, Math.floor(camX / TILE) - 1), y0 = Math.max(0, Math.floor(camY / TILE));
        const x1 = Math.min(HEARTH_W, Math.ceil((camX + vw) / TILE) + 1), y1 = Math.min(HEARTH_H, Math.ceil((camY + vh) / TILE) + 3);
        const evening = (G.day % 4) === 3;
        c.save();
        c.scale(Z, Z);
        const ground = this.ready('hearth');
        if (ground) { const k = ground.naturalWidth / (HEARTH_W * TILE); c.drawImage(ground, camX * k, camY * k, vw * k, vh * k, 0, 0, vw, vh); } else { c.fillStyle = '#4f9a3c'; c.fillRect(0, 0, vw, vh); }
        // light on the pond, sliding
        for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
            if (HEARTHMERE[ty][tx] !== '~' || HEARTHMERE[ty][tx - 1] !== '~' || HEARTHMERE[ty][tx + 1] !== '~') continue;
            const h = (tx * 37 + ty * 61) % 17, k = (this.t * 0.5 + h / 17) % 1;
            if (h > 9) continue;
            c.fillStyle = `rgba(225,245,255,${Math.sin(k * Math.PI) * 0.55})`;
            c.fillRect(tx * TILE - camX + 2 + k * 6, ty * TILE - camY + 3 + h, 5, 0.8);
        }
        // crops on the farm
        for (let i = 0; i < PLOTS.length; i++) {
            const [x, y] = PLOTS[i];
            const sx = x * TILE - camX, sy = y * TILE - camY;
            if (sx < -20 || sy < -20 || sx > vw + 4 || sy > vh + 20) continue;
            const pl = G.farm.plots[i];
            if (i >= G.farm.n) { this.prop('leafy', sx + 8, sy + 14, { h: 9 }); continue; }     // not dug yet: weeds
            if (pl.water) { c.fillStyle = 'rgba(16,18,40,0.42)'; c.fillRect(sx + 1, sy + 2, 14, 12); }
        }
        // everything that stands up, sorted by where its feet are, so the nearer ones are in front
        const lead = G.heroes.find((h) => h.id === G.party[0]);
        const hx = f.x * TILE + 8, hy = f.y * TILE + 15;
        const list = [];
        for (let i = 0; i < Math.min(G.farm.n, PLOTS.length); i++) if (G.farm.plots[i].crop) list.push({ y: PLOTS[i][1] * TILE + 13, k: 'crop', i });
        for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
            const ch = HEARTHMERE[ty][tx];
            if (ch === 't') list.push({ y: ty * TILE + 14, k: 'tree', tx, ty });
            else if (ch === 'c') list.push({ y: ty * TILE + 13, k: 'fence', tx, ty });
            else if (ch === 'w') list.push({ y: ty * TILE + 15, k: 'prop', id: 'well', x: tx * TILE + 8 });
            else if (ch === 'F') list.push({ y: ty * TILE + 15, k: 'prop', id: 'sign', x: tx * TILE + 8 });
        }
        for (const [id, x, y, w] of DECOR) list.push({ y: y * TILE + 15, k: 'prop', id, x: (x + w / 2) * TILE });
        list.push({ y: 28 * TILE + Math.sin(this.t) * 0.6, k: 'prop', id: 'boat', x: 33 * TILE });
        list.push({ y: 33 * TILE - 2, k: 'prop', id: 'arch', x: 24 * TILE });
        for (const [d, r] of Object.entries(ROOFS)) list.push({ y: (r.y + r.h) * TILE - 1, k: 'house', d, r });
        for (const n of G.npcs) list.push({ y: n.y * TILE + 15, k: 'npc', n });
        list.push({ y: hy, k: 'you' });
        list.sort((a, b) => a.y - b.y);
        const signs = [];
        for (const e of list) {
            const sy = e.y - camY;
            if (sy < -4 || sy > vh + 110) continue;
            if (e.k === 'prop') {
                const sx = e.x - camX;
                if (sx > -45 && sx < vw + 45) { this.prop(e.id, sx, sy); if (evening && e.id === 'lamp') this.halo(sx, sy - 27, 26, '255,190,90', 0.55); }
            } else if (e.k === 'tree') {
                const h = (e.tx * 73 + e.ty * 151) % 11, sx = e.tx * TILE - camX + 8;
                const inner = e.tx >= 2 && e.ty >= 2 && e.tx < HEARTH_W - 2 && e.ty < HEARTH_H - 2;
                const id = inner ? (h % 2 ? 'cherry' : 'oak') : h < 5 ? 'pine' : 'oak';
                const r = FIELD[id], top = e.y - r[5], hide = hy < e.y && hy > top + 8 && Math.abs(hx - (e.tx * TILE + 8)) < r[4] / 2;
                this.prop(id, sx + (inner ? 0 : (h % 3) - 1), sy + (inner ? 0 : h % 3), { alpha: hide ? 0.55 : 1 });
            } else if (e.k === 'fence') this.fence(e.tx, e.ty, camX, camY);
            else if (e.k === 'crop') {
                const [x] = PLOTS[e.i], pl = G.farm.plots[e.i], C = CROPS[pl.crop];
                const k = Math.min(1, pl.age / Math.max(1, C.days - (pl.fert ? 1 : 0)));
                const id = k < 0.34 ? 'seedling' : k < 1 ? 'leafy' : FIELD[pl.crop] ? pl.crop : 'sunfruit';
                this.prop(id, x * TILE - camX + 8, sy);
            } else if (e.k === 'house') {
                const b = buildingBox(e.d, e.r), sx = b.x - camX;
                if (sx > vw || sx + b.w < 0) continue;
                // walk behind a roof and it turns to glass
                const behind = hy < e.y - 4 && hy > b.y + 6 && hx > b.x && hx < b.x + b.w;
                this.prop('b_' + e.d, sx, e.y + 1 - camY, { ax: 0, alpha: behind ? 0.5 : 1 });
                if (SMOKE[e.d]) this.smoke(b.x + b.w * SMOKE[e.d] - camX, b.y - camY + (e.d === 'K' ? 1 : 3), e.d.charCodeAt(0));
                if (evening) this.halo(sx + b.w * DOOR_AT[e.d], sy - 16, 34, '255,180,90', 0.3);
                signs.push({ d: e.d, x: (e.r.x + (e.r.w >> 1)) * TILE + 8, y: (e.r.y + e.r.h) * TILE });
            } else {
                const n = e.k === 'npc' ? e.n : null, sx = (n ? n.x * TILE + 8 : hx) - camX;
                if (sx < -20 || sx > vw + 20) continue;
                c.fillStyle = 'rgba(0,0,0,0.32)'; c.beginPath(); c.ellipse(sx, sy, 6, 2.5, 0, 0, Math.PI * 2); c.fill();
                if (!n) { this.walker(lead, sx, sy, p.face, f.dist, this.afoot); continue; }
                const def = NPCS.find((q) => q.id === n.id), r = ATLAS.sprites['v_' + n.id];
                // painted like the heroes, at the hero's scale (children come out shorter), turned toward the hero
                if (r) this.sprite('v_' + n.id, sx, sy - (Math.floor(this.t * 2 + n.x * 0.7) % 2), { h: Math.round(22 * r[5] / 40), flip: p.x > n.x });
                else chibi(c, sx, sy, def.look, this.t + n.x);
                if (Math.abs(n.x - p.x) + Math.abs(n.y - p.y) <= 2) signs.push({ name: def.name, x: n.x * TILE + 8, y: n.y * TILE - 8, near: 1 });
            }
        }
        this.goalMark(camX, camY);
        // the bell tower rings once a sage is free
        if (S.bell) { const r = ROOFS.B; this.text('♪', r.x * TILE - camX + 50 + Math.sin(this.t * 6) * 6, r.y * TILE - camY - 10 - (this.t * 20) % 20, { color: '#ffd75a' }); }
        c.restore();
        if (evening) { c.fillStyle = 'rgba(48,24,96,0.2)'; c.fillRect(0, 0, W, H); }
        // name plates: a door you are near, a villager beside you (drawn unzoomed, so they are always the same size)
        for (const s of signs) {
            const dx = s.x - hx, dy = s.y - hy;
            if (!s.near && (Math.abs(dx) > 44 || dy > 28 || dy < -52)) continue;
            this.plate(s.name || PLATES[s.d], (s.x - camX) * Z, (s.y - camY - (s.name ? 14 : 27)) * Z);
        }
        for (const [x, y, name] of [[24 * TILE, 32 * TILE - 30, 'World Gate'], [34 * TILE + 8, 26 * TILE - 6, 'Fishing Pier'], [12 * TILE + 8, 20 * TILE - 6, 'Your Farm']]) {
            if (Math.abs(x - hx) < 60 && Math.abs(y - hy) < 66) this.plate(name, (x - camX) * Z, (y - camY) * Z);
        }
        this.guideMark(G, camX, camY, Z);
    }
    /** A gold arrow over the door a new player should try next, or at the picture's edge pointing the way (1.2.0). */
    guideMark(G, camX, camY, Z) {
        const g = guide(G);
        if (!g || mode(G) !== 'town') return;
        const r = ROOFS[g.door], tx = r ? (r.x + (r.w >> 1)) * TILE + 8 : 24 * TILE, ty = r ? (r.y + r.h) * TILE - 40 : 32 * TILE - 44;
        const c = this.cx, sx = (tx - camX) * Z, sy = (ty - camY) * Z, m = 24, top = H > BASE_H ? 104 : 44;     // clear of the buttons over the picture
        const x = Math.max(m, Math.min(W - m, sx)), y = Math.max(top, Math.min(H - m, sy)), here = x === sx && y === sy;
        const a = here ? Math.PI / 2 : Math.atan2(sy - y, sx - x), bob = Math.sin(this.t * 5) * 3;
        c.save();
        c.translate(x + Math.cos(a) * bob, y + Math.sin(a) * bob);
        c.rotate(a);
        c.beginPath(); c.moveTo(10, 0); c.lineTo(-6, -9); c.lineTo(-2, 0); c.lineTo(-6, 9); c.closePath();
        c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(20,14,40,0.9)'; c.stroke();
        c.fillStyle = '#ffd75a'; c.fill();
        c.restore();
        if (!here) this.plate(g.label, x, y + (y > H - 40 ? -20 : 20));
    }
    /** A small dark label with its middle at x, kept inside the picture and under the HUD. */
    plate(text, x, y) {
        const c = this.cx, k = Math.max(1, Math.min(1.7, 330 / (this.cv.clientWidth || W)));      // a phone's picture is small: larger letters
        const w = text.length * 8 * k * 0.75 + 8, h = 9 * k + 2;
        x = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, x));
        c.fillStyle = 'rgba(10,12,40,0.82)'; c.fillRect(x - w / 2, y - h / 2, w, h);
        c.fillStyle = 'rgba(255,215,90,0.75)'; c.fillRect(x - w / 2, y + h / 2 - 0.8, w, 0.8);
        this.text(text, x, y - 3 * k, { align: 'center', size: 6 * k, shadow: false });
    }
    /** A stretch of farm fence: rails across, or a run going down the picture seen end on. */
    fence(tx, ty, camX, camY) {
        const c = this.cx, x = tx * TILE - camX, y = ty * TILE - camY;
        const is = (a, b) => HEARTHMERE[b]?.[a] === 'c';
        const post = () => { c.fillStyle = '#3c2417'; c.fillRect(x + 5.5, y + 1, 5, 13); c.fillStyle = '#8a5a34'; c.fillRect(x + 6.3, y + 1.8, 3.4, 11.4); c.fillStyle = '#b57f4c'; c.fillRect(x + 6.3, y + 1.8, 3.4, 1.4); c.fillRect(x + 6.3, y + 3, 1, 9); };
        const rail = (a, b, h) => { c.fillStyle = '#3c2417'; c.fillRect(a, h - 0.8, b - a, 4); c.fillStyle = '#7d5030'; c.fillRect(a, h, b - a, 2.4); c.fillStyle = '#a87546'; c.fillRect(a, h, b - a, 0.8); };
        const l = is(tx - 1, ty), r = is(tx + 1, ty);
        if (is(tx, ty - 1) || is(tx, ty + 1)) {
            const t = is(tx, ty - 1) ? y : y + 6, b = is(tx, ty + 1) ? y + 16.3 : y + 8;
            c.fillStyle = '#3c2417'; c.fillRect(x + 6.2, t, 3.6, b - t); c.fillStyle = '#7d5030'; c.fillRect(x + 7, t, 2, b - t);
        }
        if (l || r) { const a = l ? x : x + 8, b = r ? x + 16.3 : x + 8; rail(a, b, y + 4.5); rail(a, b, y + 9); }
        post();
    }
    smoke(x, y, seed) {
        const c = this.cx;
        for (let i = 0; i < 4; i++) {
            const k = (this.t * 0.28 + i / 4 + seed * 0.13) % 1;
            c.fillStyle = `rgba(226,226,236,${(1 - k) * 0.42})`;
            c.beginPath(); c.arc(x + Math.sin(k * 5 + seed) * 2.5 + k * 9, y - k * 24, 1.6 + k * 4, 0, Math.PI * 2); c.fill();
        }
    }

    // ------------------------------------------------------------------ the world map
    drawWorld(G, S) {
        const im = this.ready('worldmap');
        const c = this.cx;
        let at = NODES[G.loc.node || 'hearthmere'];
        let ax = at.x, ay = at.y;
        if (this.walk) {
            const a = NODES[this.walk.from], b = NODES[this.walk.to];
            const k = this.walk.t < 0 ? 0 : this.walk.t;
            ax = a.x + (b.x - a.x) * k; ay = a.y + (b.y - a.y) * k;
        }
        const mk = im ? im.naturalWidth / 768 : 1;     // the picture is larger than the 768×429 map coordinates
        const mw = 768, mh = 429;
        const Z = this.zoom, vw = W / Z, vh = H / Z;
        const camX = Math.round(Math.max(0, Math.min(mw - vw, ax - vw / 2)) * Z) / Z;
        const camY = Math.round(Math.max(0, Math.min(mh - vh, ay - vh / 2)) * Z) / Z;
        c.save();
        c.scale(Z, Z);
        if (im) c.drawImage(im, camX * mk, camY * mk, vw * mk, vh * mk, 0, 0, vw, vh);
        // roads
        for (const [a, b, , gate] of EDGES) {
            const A = NODES[a], B = NODES[b];
            const open = !gate || G.flags[gate];
            c.setLineDash(open ? [4, 3] : [2, 4]);
            c.strokeStyle = open ? 'rgba(255,225,140,0.9)' : 'rgba(120,60,60,0.6)';
            c.lineWidth = open ? 2 : 1;
            c.beginPath(); c.moveTo(A.x - camX, A.y - camY); c.lineTo(B.x - camX, B.y - camY); c.stroke();
        }
        c.setLineDash([]);
        // places
        for (const [id, N] of Object.entries(NODES)) {
            const x = N.x - camX, y = N.y - camY;
            if (x < -30 || y < -30 || x > vw + 30 || y > vh + 30) continue;
            const known = G.townsSeen[id] || G.dungeonsSeen[N.dungeon] || roadsOpenTo(G, id);
            if (!known) continue;
            const cleared = N.dungeon && (G.sages[N.dungeon] || (N.dungeon === 'hush' && G.flags.ending) || (N.dungeon === 'starwell' && G.flags.starwell_clear));
            if (N.kind === 'town') { c.fillStyle = '#7a3a2a'; c.fillRect(x - 5, y - 4, 10, 7); c.fillStyle = '#e8d8b0'; c.fillRect(x - 4, y - 1, 8, 5); c.fillStyle = '#c04a3a'; c.beginPath(); c.moveTo(x - 7, y - 3); c.lineTo(x, y - 9); c.lineTo(x + 7, y - 3); c.fill(); }
            else if (N.kind === 'dungeon') {
                const col = N.dungeon && SAGES[N.dungeon] ? SAGES[N.dungeon].color : N.dungeon === 'hush' ? '#b08cff' : N.dungeon === 'starwell' ? '#ffe8a0' : '#ccc';
                c.fillStyle = '#1a1a2a'; c.fillRect(x - 5, y - 9, 10, 12);
                c.fillStyle = col; c.fillRect(x - 3, y - 7, 6, 3); c.fillRect(x - 2, y - 2, 4, 5);
                if (!cleared) { c.strokeStyle = `rgba(255,255,255,${0.4 + Math.sin(this.t * 4) * 0.3})`; c.strokeRect(x - 7.5, y - 11.5, 15, 17); }
                else this.text('✓', x + 4, y - 14, { color: '#7cf09a' });
            } else { c.fillStyle = '#e8d8b0'; c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
            this.text(N.name, x, y + 6, { align: 'center', color: id === G.loc.node ? '#ffd75a' : '#ffffff' });
        }
        // the party
        const lead = G.heroes.find((h) => h.id === G.party[0]);
        let face = 2;
        if (this.walk) { const a = NODES[this.walk.from], b = NODES[this.walk.to], dx = b.x - a.x, dy = b.y - a.y; face = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; }
        this.walker(lead, ax - camX, ay - camY - 6, face, this.t * 4, !!this.walk, 20);
        if (G.flags.skylark) this.text('⛵', ax - camX + 10, ay - camY - 22, { color: '#fff' });
        c.restore();
        void S;
    }
}

export function heroLook(h) {
    if (!h) return 'fighter_m';
    const sex = (h.look || '').endsWith('_f') ? 'f' : 'm';
    const id = `${h.main}_${sex}`;
    return ATLAS.sprites[id] ? id : h.look || 'fighter_m';
}
function roadsOpenTo(G, id) {
    return EDGES.some(([a, b, , gate]) => (a === id || b === id) && (!gate || G.flags[gate]) && (G.townsSeen[a === id ? b : a] || G.loc.node === (a === id ? b : a)));
}
/** Where a house is drawn, in map px: its door over its door tile, its base on the bottom of its lot. */
function buildingBox(d, r) {
    const q = FIELD['b_' + d];
    const base = (r.y + r.h) * TILE;
    return { x: (r.x + (r.w >> 1)) * TILE + 8 - q[4] * DOOR_AT[d], y: base - q[5], w: q[4], h: q[5], base };
}
/** Which houses have a fire going, and where the chimney is, 0..1 across. */
const SMOKE = { I: 0.22, K: 0.17, S: 0.86, W: 0.27 };
/** Short names for the plates over the doors. */
const PLATES = { I: 'Inn', G: 'Guild', K: 'Tavern', W: 'Workshop', S: 'Smithy', A: 'Arcanum', P: 'Apothecary', T: 'Trading Post', B: 'Bell Tower' };
/** Dungeon tiles with a painted sprite standing on them (FLAT ones fill their tile), and those still drawn in code over the floor. */
const TILE_SPRITE = {
    [T.DOOR]: 'door', [T.LOCK]: 'lock', [T.DOWN]: 'down', [T.UP]: 'up', [T.BRAZIER]: 'brazier', [T.LIT]: 'brazier', [T.TABLET]: 'tablet', [T.RIDDLE]: 'riddle',
    [T.ALTAR]: 'altar', [T.CRYSTAL]: 'crystal', [T.GATHER]: 'ore', [T.SPRING]: 'spring', [T.DRY]: 'dry', [T.BRAMBLE]: 'bramble', [T.THORN]: 'thorn',
};
const FLAT = new Set(['down', 'up', 'door', 'lock', 'riddle', 'bramble']);
const OVER = new Set([T.GATE, T.PLATE, T.RUNE, T.LEVER, T.LEVER_ON, T.RESET, T.CURRENT]);
/** Tiles whose old code-drawn shimmer the painting replaces. */
const SOFT = new Set([T.LIT, T.CRYSTAL, T.ALTAR, T.GATHER, T.SPRING]);
const HAZARD_KIN = { [T.WATER]: 'w', [T.CURRENT]: 'w', [T.LAVA]: 'l', [T.MAGMA]: 'l', [T.SAND]: 's', [T.DEEPSAND]: 's' };
