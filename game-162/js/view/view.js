// SAGEBOUND — the canvas view. Everything is placed on a 384×216 field, but the canvas holds as many pixels as the
// screen shows it at (resize()), and the painted art is stored at up to 4× its field size, so it stays sharp.
// It reads G and answers events; it never writes G. Battle events are played back one at a time, so the
// UI waits on view.busy() before it asks for the next command.

import { ATLAS } from './atlas.js';
import { paintTile, paintTownTile, chibi, TILE } from './tiles.js';
import { DUNGEONS, NODES, EDGES, HEARTHMERE, HEARTH_W, HEARTH_H, ROOFS, PLOTS, TOWNS, NPCS, SHOP_SCENE, SAGES } from '../sim/data/regions.js';
import { EL_COLOR } from '../sim/data/skills.js';
import { CROPS } from '../sim/data/items.js';
import { T, isVisible } from '../sim/dungeon.js';
import { mode } from '../sim/game.js';

export const W = 384, H = 216;
const FONT = '8px "Press Start 2P", monospace';

export class View {
    constructor(canvas) {
        this.cv = canvas;
        this.cx = canvas.getContext('2d');
        this.sx = this.sy = 1;    // canvas pixels per field pixel (resize())
        this.img = {};
        for (const n of ['sprites', 'icons', 'worldmap', 'title']) this.load(n);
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
        this.floor = H;           // the lowest picture row not under a window (main.js measures it)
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
                case 'transform': case 'flee': case 'mflee': case 'bmsg': case 'scan': case 'bend': case 'round':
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
                if (e.el) this.sparks(e.u, EL_COLOR[e.el]);
                if (e.crit) this.shake = 0.25;
                return e.react ? 0.45 : 0.3;
            case 'heal':
                if (!S) return 0;
                if (e.mp) S.mp = Math.min(S.mmp, S.mp + e.amt);
                else S.hp = Math.min(S.mhp, S.hp + e.amt);
                this.float(e.u, `+${Math.round(e.amt)}`, e.mp ? '#7cc8ff' : '#7cf09a');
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
        for (const f of this.fx) { f.t += dt; if (f.kind === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 120 * dt; } }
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
        const k = Math.min(1, (H - 8) / im.naturalHeight);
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
        // when a window covers the bottom of the picture (landscape), fit the field into what is left
        const floor = Math.min(H - 6, this.floor || H), top = 30;
        const k = Math.max(0.66, Math.min(1, (floor - top) / (206 - 40)));
        if (k < 1) { p.y = top + (p.y - 40) * k + 10 * (1 - k); p.h = Math.round(p.h * k); p.k = k; }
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
                this.sprite(s.sprite, 0, 20, { h: Math.round(34 * (p.k || 1)) });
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
        for (const f of this.fx) {
            const k = f.t / f.life;
            if (f.kind === 'num') this.text(f.text, f.x, f.y - k * 16, { color: f.color, align: 'center', size: f.scale > 1.2 ? 16 : 8 });
            else { c.fillStyle = f.color; c.globalAlpha = 1 - k; c.fillRect(Math.round(f.x), Math.round(f.y), 2, 2); c.globalAlpha = 1; }
        }
        if (this.caption) {
            const tw = Math.min(W - 20, this.caption.text.length * 8 + 16);
            c.fillStyle = 'rgba(20,28,90,0.92)';
            c.fillRect((W - tw) / 2, 6, tw, 16);
            c.strokeStyle = '#e8ecff'; c.lineWidth = 1; c.strokeRect((W - tw) / 2 + 0.5, 6.5, tw - 1, 15);
            this.text(this.caption.text, W / 2, 10, { align: 'center', color: this.caption.el ? EL_COLOR[this.caption.el] : '#fff' });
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
        if (!f || f.key !== key || Math.abs(f.x - x) + Math.abs(f.y - y) > 2.5) return (this.fol = { key, x, y });
        const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy), v = Math.min(0.1, this.dt) * 8.5;
        if (d <= v) { f.x = x; f.y = y; } else { f.x += (dx / d) * v; f.y += (dy / d) * v; }
        return f;
    }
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
        const vis = new Set(D.vis);
        const pal = DG.tiles;
        for (let ty = y0; ty < y0 + rows; ty++) {
            for (let tx = x0; tx < x0 + cols; tx++) {
                if (tx < 0 || ty < 0 || tx >= D.w || ty >= D.h) continue;
                const i = ty * D.w + tx;
                if (!D.seen[i]) continue;
                const t = D.t[i];
                const below = ty + 1 < D.h ? D.t[i + D.w] : 0;
                const sx = tx * TILE - camX, sy = ty * TILE - camY;
                const key = `${D.d}:${t}:${t === 0 ? (below !== 0 ? 1 : 0) : ((tx * 7 + ty * 13) % 3)}`;
                let tile = this.tileCache.get(key);
                if (!tile) { tile = paintTile(t, pal, t === 0 ? below !== 0 : (tx * 7 + ty * 13) % 3); this.tileCache.set(key, tile); }
                c.imageSmoothingEnabled = false;
                c.drawImage(tile, sx, sy);
                c.imageSmoothingEnabled = true;
                this.tileAnim(t, sx, sy, D, i, pal);
            }
        }
        // things on the floor
        const on = (x, y) => D.seen[y * D.w + x];
        for (const p of D.plates || []) if (on(p[0], p[1])) { /* plates are tiles */ }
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
            c.fillStyle = '#2a2a30'; c.beginPath(); c.ellipse(sx + 8, sy + 13, 7, 3, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#8a8a94'; c.beginPath(); c.arc(sx + 8, sy + 8, 6.5, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#b4b4c0'; c.fillRect(sx + 5, sy + 4, 3, 2);
            c.fillStyle = '#5a5a66'; c.fillRect(sx + 9, sy + 10, 3, 2);
        }
        for (const r of D.runes || []) if (on(r.x, r.y)) {
            const sx = r.x * TILE - camX, sy = r.y * TILE - camY;
            const col = ['#ff7a3d', '#3fa8ff', '#5fd06a', '#ffe35c', '#c8c8ff', '#ffc94a'][r.sym];
            const lit = D.puzzle?.done || (D.puzzle?.seq && D.puzzle.seq.slice(0, D.puzzle.pos).includes(r.sym));
            c.fillStyle = col; c.globalAlpha = lit ? 1 : 0.55 + Math.sin(this.t * 3 + r.sym) * 0.2;
            this.runeGlyph(r.sym, sx, sy, col);
            c.globalAlpha = 1;
        }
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
        this.sprite(heroLook(lead), px, py - (Math.floor(this.t * 4) % 2), { h: 22, flip: D.face === 1 });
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
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(sx + 2, sy + 12, 12, 3);
        c.fillStyle = vault ? '#c89a20' : '#8a5a2a'; c.fillRect(sx + 2, sy + 6, 12, 8);
        c.fillStyle = vault ? '#ffe08a' : '#c08040';
        if (open) { c.fillRect(sx + 2, sy + 2, 12, 3); c.fillStyle = '#1a0e06'; c.fillRect(sx + 3, sy + 6, 10, 2); }
        else { c.fillRect(sx + 2, sy + 4, 12, 4); c.fillStyle = '#ffd75a'; c.fillRect(sx + 7, sy + 7, 2, 3); }
        c.fillStyle = '#2a1a0a'; c.fillRect(sx + 2, sy + 13, 12, 1);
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
            const key = [['■ down', '#ffd75a'], ['■ up', '#7cf09a'], ['■ chest', '#c08040'], ['■ you', '#ff5a5a'], ['· tap to close', '#cfd8ff']];
            c.font = FONT;
            const gap = 10, widths = key.map(([t]) => c.measureText(t).width);
            let x = Math.round((W - widths.reduce((a, b) => a + b, 0) - gap * (key.length - 1)) / 2);
            c.fillStyle = 'rgba(0,0,16,0.8)'; c.fillRect(0, H - 13, W, 13);
            key.forEach(([t, col], i) => { this.text(t, x, H - 11, { color: col }); x += widths[i] + gap; });
        }
        c.fillStyle = Math.floor(this.t * 4) % 2 ? '#ff5a5a' : '#fff';
        c.fillRect(ox + D.px * s, oy + D.py * s, s, s);
    }

    // ------------------------------------------------------------------ Hearthmere
    drawHearth(G, S) {
        const c = this.cx;
        const p = G.pos;
        const Z = this.zoom;
        const f = this.follow('hearthmere', p.x, p.y);
        const { camX, camY, vw, vh } = this.camera(f.x, f.y, HEARTH_W, HEARTH_H, Z);
        const x0 = Math.max(0, Math.floor(camX / TILE)), y0 = Math.max(0, Math.floor(camY / TILE));
        const cols = Math.ceil(vw / TILE) + 2, rows = Math.ceil(vh / TILE) + 2;
        c.save();
        c.scale(Z, Z);
        const anim = Math.floor(this.t * 2) % 2;
        c.imageSmoothingEnabled = false;
        for (let ty = y0; ty < y0 + rows && ty < HEARTH_H; ty++) {
            for (let tx = x0; tx < x0 + cols && tx < HEARTH_W; tx++) {
                const ch = HEARTHMERE[ty][tx];
                const key = `h:${ch}:${(tx * 7 + ty * 5) % 4}:${ch === '~' ? anim : 0}`;
                let tile = this.tileCache.get(key);
                if (!tile) { tile = paintTownTile(ch, (tx * 7 + ty * 5) % 4, anim); this.tileCache.set(key, tile); }
                c.drawImage(tile, tx * TILE - camX, ty * TILE - camY);
            }
        }
        c.imageSmoothingEnabled = true;
        // crops on the farm
        for (let i = 0; i < PLOTS.length; i++) {
            const [x, y] = PLOTS[i];
            const sx = x * TILE - camX, sy = y * TILE - camY;
            const pl = G.farm.plots[i];
            if (i >= G.farm.n) { c.fillStyle = 'rgba(40,60,20,0.6)'; c.fillRect(sx, sy, 16, 16); continue; }
            if (pl.water) { c.fillStyle = 'rgba(30,20,10,0.35)'; c.fillRect(sx + 1, sy + 1, 14, 14); }
            if (pl.crop) cropSprite(c, sx, sy, pl, CROPS[pl.crop]);
        }
        // the buildings: walls, roofs, doors and signs
        for (const [d, r] of Object.entries(ROOFS)) {
            const sx = r.x * TILE - camX, sy = r.y * TILE - camY;
            if (sx > vw || sy > vh || sx + r.w * TILE < 0 || sy + r.h * TILE < 0) continue;
            building(c, sx, sy, r, d, this.t);
        }
        // people, sorted by row so the nearer ones stand in front
        const people = G.npcs.map((n) => ({ ...NPCS.find((q) => q.id === n.id), x: n.x, y: n.y }));
        people.push({ id: 'you', x: f.x, y: f.y });
        people.sort((a, b) => a.y - b.y);
        for (const n of people) {
            const sx = n.x * TILE - camX + 8, sy = n.y * TILE - camY + 15;
            if (sx < -20 || sy < -20 || sx > vw + 20 || sy > vh + 30) continue;
            c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(sx, sy, 6, 2.5, 0, 0, Math.PI * 2); c.fill();
            if (n.id === 'you') {
                const lead = G.heroes.find((h) => h.id === G.party[0]);
                this.sprite(heroLook(lead), sx, sy - (Math.floor(this.t * 4) % 2), { h: 22, flip: p.face === 1 });
            } else if (ATLAS.sprites['v_' + n.id]) {
                // painted like the heroes, at the hero's scale (children come out shorter), turned toward the hero
                const r = ATLAS.sprites['v_' + n.id];
                const bob = Math.floor(this.t * 2 + n.x * 0.7) % 2;
                this.sprite('v_' + n.id, sx, sy - bob, { h: Math.round(22 * r[5] / 40), flip: p.x > n.x });
            } else chibi(c, sx, sy, n.look, this.t + n.x);
        }
        // trees overhang whoever walks behind them
        for (let ty = y0; ty < y0 + rows && ty < HEARTH_H; ty++) for (let tx = x0; tx < x0 + cols && tx < HEARTH_W; tx++) {
            if (HEARTHMERE[ty][tx] !== 't') continue;
            const sx = tx * TILE - camX, sy = ty * TILE - camY;
            c.fillStyle = ((tx + ty) % 2) ? '#2f6a2a' : '#357a30';
            c.beginPath(); c.arc(sx + 8, sy + 2, 9, 0, Math.PI * 2); c.fill();
            c.fillStyle = 'rgba(160,230,120,0.25)'; c.fillRect(sx + 3, sy - 4, 5, 3);
        }
        // the bell tower rings once a sage is free
        if (S.bell) { const r = ROOFS.B; this.text('♪', r.x * TILE - camX + 50 + Math.sin(this.t * 6) * 6, r.y * TILE - camY - 10 - (this.t * 20) % 20, { color: '#ffd75a' }); }
        c.restore();
        // evening light, deepening with the days
        const dusk = (G.day % 4) === 3 ? 0.18 : 0;
        if (dusk) { c.fillStyle = `rgba(40,20,80,${dusk})`; c.fillRect(0, 0, W, H); }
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
        const bob = Math.round(Math.abs(Math.sin(this.t * (this.walk ? 12 : 3))) * 2);
        this.sprite(heroLook(lead), ax - camX, ay - camY - 6 - bob, { h: 20, flip: this.walk ? NODES[this.walk.to].x > NODES[this.walk.from].x : false });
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
function cropSprite(c, sx, sy, pl, C) {
    const k = Math.min(1, pl.age / Math.max(1, C.days - (pl.fert ? 1 : 0)));
    const col = C.color || '#e05a3a';
    c.fillStyle = '#3a8a2a';
    if (k < 0.34) { c.fillRect(sx + 7, sy + 9, 2, 4); c.fillRect(sx + 5, sy + 8, 3, 2); }
    else if (k < 1) { c.fillRect(sx + 7, sy + 5, 2, 8); c.fillRect(sx + 3, sy + 6, 4, 3); c.fillRect(sx + 9, sy + 4, 4, 3); }
    else {
        c.fillRect(sx + 7, sy + 3, 2, 9); c.fillRect(sx + 3, sy + 4, 4, 3); c.fillRect(sx + 9, sy + 3, 4, 3);
        c.fillStyle = col; c.fillRect(sx + 4, sy + 9, 8, 5);
        c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(sx + 5, sy + 10, 2, 1);
    }
}
function building(c, sx, sy, r, door, t) {
    const w = r.w * TILE, h = r.h * TILE;
    // walls
    c.fillStyle = '#d8c8a0'; c.fillRect(sx, sy + 2 * TILE, w, h - 2 * TILE);
    c.fillStyle = '#b8a47a';
    for (let y = sy + 2 * TILE + 6; y < sy + h; y += 8) c.fillRect(sx, y, w, 1);
    c.fillStyle = '#6a4a2a'; c.fillRect(sx, sy + 2 * TILE, 3, h - 2 * TILE); c.fillRect(sx + w - 3, sy + 2 * TILE, 3, h - 2 * TILE);
    // windows
    c.fillStyle = '#3a5a8a';
    for (let x = sx + 10; x < sx + w - 12; x += 26) { c.fillRect(x, sy + 2 * TILE + 8, 9, 8); c.fillStyle = '#ffe8a0'; c.fillRect(x + 1, sy + 2 * TILE + 9, 3, 3); c.fillStyle = '#3a5a8a'; }
    // roof
    c.fillStyle = r.roof; c.fillRect(sx - 3, sy, w + 6, 2 * TILE + 4);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = sy + 5; y < sy + 2 * TILE + 4; y += 6) c.fillRect(sx - 3, y, w + 6, 2);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(sx - 3, sy, w + 6, 3);
    // door
    const dx = sx + Math.floor(r.w / 2) * TILE, dy = sy + h - TILE;
    c.fillStyle = '#4a2a14'; c.fillRect(dx + 3, dy + 2, 10, 14);
    c.fillStyle = '#ffd75a'; c.fillRect(dx + 10, dy + 9, 2, 2);
    // a sign with the shop's letter
    c.fillStyle = '#6a4a2a'; c.fillRect(dx - 12, dy - 10, 12, 9);
    c.fillStyle = '#f4e8c0';
    c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'top';
    const sym = { I: '☕', G: '⚔', K: '🍲', W: '⚙', S: '⚒', A: '✦', P: '⚗', T: '⚖', B: '♪' }[door] || door;
    c.fillText(door, dx - 6, dy - 9);
    void sym; void t;
}
