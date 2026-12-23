// The Canvas 2D view. Reads G and drains events; never writes the game.
//
// The Deepwood is laid out in game pixels (16 a tile) but drawn at the screen's own resolution, straight
// onto the canvas with a scale of `zoom` device pixels per game pixel, so the tiles and effects stay chunky
// pixel art while Wick and the monsters (art/actors.png, ADENS sheet pixels per game pixel) keep their
// detail. A darkness layer, cut by the lantern and other lights, is drawn at game resolution and
// smoothed up. Oakhaven is the painted backdrop with live lantern glows, mist and fireflies on top.

import { TILE_PX, COMBO, DASH } from '../config.js';
import { T, W, H, idx, tileAt } from '../sim/dungeon.js';
import { CHAMPIONS } from '../sim/data.js';
import { lightRadius, tangible } from '../sim/combat.js';
import { FRAMES, FACE, BACKDROP, ACTORS, ADENS } from './atlas.js';
import { ACT } from './atlas-act.js';
import { paintFloor, PALETTES, FLOOR_PX } from './tiles.js';
import { FX, pixelText, textWidth } from './fx.js';

const S = TILE_PX;
const ELC = { fire: '#ff9a3a', frost: '#7fd0ff', spark: '#fff27a' };
const CHAMP_COL = { mighty: '#ff9a4a', swift: '#8fffb0', stoneskin: '#e0d0a0', vampiric: '#ff6a8a' };
const DROP_ICON = { gold: 'i_gold', moss: 'i_moss', cogs: 'i_cogs', dust: 'i_dust', amber: 'i_amber', red: 'i_red', blue: 'i_blue', green: 'i_green', orange: 'i_orange', blade: 'i_blade', focus: 'i_focus', cloak: 'i_cloak', charm: 'i_charm' };
// 8-way facing (0 east, then clockwise in screen space) to a painted column and whether to mirror it
const DIR_COL = [2, 1, 0, 1, 2, 3, 4, 3];
const DIR_FLIP = [false, false, false, true, true, true, false, false];
const dir8 = (a) => ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
// which row of a sheet to show at each quarter of a cycle: walk L, pass, R, pass; a slime crouches, leaps, lands
const CYCLE = [0, 1, 2, 1];
const HOP = [1, 0, 2, 0];
const FLOATERS = { wisp: 1, warden: 1 };
const RARC = { common: '#e8e0d0', enchanted: '#6fc3ff', relic: '#ffb347' };
// where things stand in the village painting, as fractions of its width and height
export const VILLAGE = {
    beacons: [[0.421, 0.517], [0.619, 0.517], [0.391, 0.660], [0.638, 0.660], [0.574, 0.759]],
    windows: [[0.43, 0.27], [0.48, 0.26], [0.535, 0.24], [0.58, 0.27], [0.45, 0.36], [0.56, 0.35]],
    forge: [0.165, 0.53], chimneys: [[0.18, 0.40], [0.445, 0.11], [0.83, 0.33]],
};
// the same for the upright painting (art/village-tall.webp), which phones held upright and tall windows get
export const VILLAGE_TALL = {
    w: 765, h: 1360,
    beacons: [[0.438, 0.576], [0.561, 0.576], [0.277, 0.717], [0.735, 0.717], [0.614, 0.787]],
    windows: [[0.337, 0.283], [0.47, 0.274], [0.591, 0.274], [0.337, 0.321], [0.47, 0.321], [0.587, 0.323], [0.718, 0.322], [0.467, 0.371], [0.586, 0.374], [0.707, 0.371]],
    forge: [0.131, 0.518], chimneys: [[0.105, 0.42], [0.395, 0.185], [0.92, 0.405]],
};
const CAST_POSE = 0.26;        // seconds Wick holds his staff out after a spell

function loadImage(src) {
    return new Promise((res) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => res(null);
        im.src = src;
    });
}
function tinted(img, color) {
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    return c;
}

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.lightC = document.createElement('canvas');
        this.lg = this.lightC.getContext('2d');
        this.mini = document.createElement('canvas');
        this.mini.width = W; this.mini.height = H;
        this.mg = this.mini.getContext('2d');
        this.fx = new FX();
        this.cam = { x: 0, y: 0, init: false };
        this.ox = 0; this.oy = 0;
        this.target = null;        // the foe a mouse order is after (an id), ringed on the ground
        this.marker = null;        // where the last click landed: { x, y, c }
        this.markT = 0; this.markOf = null;
        this.floorCanvas = null;
        this.floorKey = null;
        this.bigMap = false;
        this.vrect = { x: 0, y: 0, s: 1, w: 1, h: 1 };        // the village painting on screen, in CSS px
        // decoration only (the view may use Math.random; the sim may not)
        this.flies = Array.from({ length: 46 }, (_, i) => ({ x: Math.random(), y: 0.25 + Math.random() * 0.75, p: Math.random() * 6.3, s: 0.3 + Math.random() * 0.7, i }));
        this.dflies = Array.from({ length: 18 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6.3 }));
        this.smoke = [];
        this.t = 0;
        this.ready = false;
        this.anim = new Map();      // per foe: where it was last frame and how far it has walked (view-only)
        this.heroFrame = null;      // the frame Wick was last drawn with, and the foe frames drawn lately (for tests)
        this.foeFrames = new Set();
        this.dt = 0;
        const set = (img) => img && { base: img, white: tinted(img, '#ffffff'), red: tinted(img, '#ff3020'), blue: tinted(img, '#80c8ff') };
        this.bright = 0.5;          // the Brightness setting, 0..1
        this.miniTop = 92;          // where the small map starts, in CSS px: under the buttons (the UI says)
        this.deck = false;          // the touch buttons are on screen
        this.castT = 0;             // seconds left of the casting pose
        this.assets = Promise.all(['sprites.png', 'village.webp', 'actors.png', 'hero-act.png', 'terrain.webp', 'village-tall.webp'].map((f) => loadImage('art/' + f))).then(([sheet, village, actors, act, terrain, tall]) => {
            this.village = village;
            this.villageTall = tall;
            this.terrain = terrain;
            this.act = set(act);
            this.floorKey = null;                    // a floor painted before the stone arrived is painted again
            if (!tall) { this.noTall = true; this.resize(); }
            this.sprites = set(sheet);
            this.actors = set(actors);
            this.ready = true;
        });
        this.resize();
        window.addEventListener('resize', () => this.resize());
        window.visualViewport?.addEventListener('resize', () => this.resize());
    }

    /** Sized in px from the visual viewport (100vh lies on phones). */
    resize() {
        const vv = window.visualViewport;
        const cssW = Math.max(1, Math.round(vv?.width ?? window.innerWidth));
        const cssH = Math.max(1, Math.round(vv?.height ?? window.innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        this.cssW = cssW; this.cssH = cssH; this.dpr = dpr;
        this.canvas.style.width = cssW + 'px';
        this.canvas.style.height = cssH + 'px';
        this.canvas.width = Math.round(cssW * dpr);
        this.canvas.height = Math.round(cssH * dpr);
        // whole device pixels per game pixel; about 15 tiles across the short side
        const dev = Math.min(this.canvas.width, this.canvas.height);
        this.zoom = Math.max(2, Math.round(dev / (S * 15)));
        this.gw = Math.ceil(this.canvas.width / this.zoom);
        this.gh = Math.ceil(this.canvas.height / this.zoom);
        this.lightC.width = this.gw; this.lightC.height = this.gh;
        // the village painting: an upright screen has its own, which covers it; the wide one covers wide screens
        // and is let run a little past the sides of squarer ones
        this.tall = cssH > cssW * 1.15 && !this.noTall;
        const B = this.tall ? VILLAGE_TALL : BACKDROP;
        const s = Math.max(cssW / B.w, this.tall ? cssH / B.h : Math.min(cssH / B.h, cssW * 1.35 / B.w));
        this.vrect = { s, x: (cssW - B.w * s) / 2, y: (cssH - B.h * s) / 2, w: B.w * s, h: B.h * s };
        this.onResize?.();
    }

    setShake(on) { this.fx.shakeOn = on; }

    /** A point on the screen (client px) as a point in the Deepwood (tiles), from the last frame's camera. */
    toWorld(cx, cy) {
        const r = this.canvas.getBoundingClientRect();
        const bx = (cx - r.left) * (this.canvas.width / Math.max(1, r.width)) / this.zoom;
        const by = (cy - r.top) * (this.canvas.height / Math.max(1, r.height)) / this.zoom;
        return { x: (bx + this.ox) / S, y: (by + this.oy) / S };
    }
    /** The other way: a point in the Deepwood as client px (the tests click with it). */
    toScreen(x, y) {
        const r = this.canvas.getBoundingClientRect();
        const k = this.zoom / (this.canvas.width / Math.max(1, r.width));
        return { x: r.left + (x * S - this.ox) * k, y: r.top + (y * S - this.oy) * k };
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'floor' || e.type === 'depart') { this.floorKey = null; this.cam.init = false; this.fx.clear(); this.anim.clear(); }
            if (e.type === 'home' || e.type === 'death') this.fx.clear();
            if (e.type === 'cast') this.castT = CAST_POSE;
        }
        if (G.scene === 'dungeon') this.fx.onEvents(G, events);
    }

    frame(G, dt, time) {
        this.t = time;
        this.dt = dt;
        this.castT = Math.max(0, this.castT - dt);
        this.fx.update(dt);
        this.ctx.imageSmoothingEnabled = false;
        if (G.scene === 'dungeon' && G.run) this.drawDungeon(G, dt);
        else this.drawVillage(G, dt);
    }

    // ================================================================== sprites
    /** A frame's size in game px, from the walk sheet or the small sheet. */
    frameSize(name) {
        const a = (this.act && ACT[name]) || (this.actors && ACTORS[name]);
        if (a) return [a[2] / ADENS, a[3] / ADENS];
        const f = FRAMES[name];
        return f ? [f[2], f[3]] : null;
    }
    /** Draw a frame with its feet at (x, y) in game px. o: flip, alpha, scale, lift, tint, over, overA. */
    spr(g, name, x, y, o = {}) {
        let f = this.act && ACT[name], set = this.act, d = ADENS;
        if (!f) { f = this.actors && ACTORS[name]; set = this.actors; }
        if (!f) { f = FRAMES[name]; set = this.sprites; d = 1; }
        if (!f || !set) return false;
        const [fx, fy, fw, fh, ax] = f;
        const sc = (o.scale || 1) / d, z = this.zoom;
        const w = fw * sc, h = fh * sc;
        const an = ax != null ? ax * sc : w / 2;
        // snapped to whole device pixels; nearest-neighbour when each sheet pixel is a whole number of them
        const dx = Math.round((x - (o.flip ? w - an : an)) * z) / z, dy = Math.round((y - h + (o.lift ?? (d > 1 ? 1.3 : 2))) * z) / z;
        const k = z * sc;
        g.save();
        g.imageSmoothingEnabled = Math.abs(k - Math.round(k)) > 0.01;
        g.imageSmoothingQuality = 'high';
        if (o.alpha != null) g.globalAlpha = o.alpha;
        if (o.flip) { g.translate(dx + w, dy); g.scale(-1, 1); } else g.translate(dx, dy);
        g.drawImage(set[o.tint || 'base'], fx, fy, fw, fh, 0, 0, w, h);
        if (o.over && o.overA > 0) { g.globalAlpha = (o.alpha ?? 1) * o.overA; g.drawImage(set[o.over], fx, fy, fw, fh, 0, 0, w, h); }
        g.restore();
        return true;
    }
    shadow(g, x, y, rx, ry = rx * 0.42, a = 0.35) {
        g.fillStyle = `rgba(0,0,0,${a})`;
        g.beginPath(); g.ellipse(Math.round(x), Math.round(y), Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2); g.fill();
    }

    // ================================================================== the Deepwood
    drawDungeon(G, dt) {
        const R = G.run, m = R.map, p = G.p, b = this.ctx;
        const P = PALETTES[m.biome] || PALETTES.ruins;
        const key = `${R.floor}:${G.meta.runs}`;
        if (this.floorKey !== key) { this.floorCanvas = paintFloor(m, this.terrain); this.floorKey = key; }

        // the camera leads a little toward where Wick faces; it never shows past the map's edge
        const lead = p.moving ? 1.2 : 0.4;
        const tx = p.x + Math.cos(p.face) * lead, ty = p.y + Math.sin(p.face) * lead;
        if (!this.cam.init) { this.cam.x = tx; this.cam.y = ty; this.cam.init = true; }
        const k = 1 - Math.exp(-6 * dt);
        this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
        const vw = this.gw / S, vh = this.gh / S;
        const cx = vw >= W ? W / 2 : Math.max(vw / 2, Math.min(W - vw / 2, this.cam.x));
        // on an upright phone the HUD covers the top of the picture and the buttons the bottom: the camera may go that
        // far past the map's edge, so Wick is never played under them
        const tile = S * this.zoom / this.dpr, hud = this.deck && this.tall ? [170 / tile, 230 / tile] : [0.5, 0.5];
        const cy = vh >= H + hud[1] ? H / 2 : Math.max(vh / 2 - hud[0], Math.min(H - vh / 2 + hud[1], this.cam.y));
        const sh = this.fx.offset();
        const ox = Math.round(cx * S - this.gw / 2 + sh.x), oy = Math.round(cy * S - this.gh / 2 + sh.y);
        this.ox = ox; this.oy = oy;
        const X = (x) => Math.round(x * S - ox), Y = (y) => Math.round(y * S - oy);

        b.setTransform(this.zoom, 0, 0, this.zoom, 0, 0);
        b.imageSmoothingEnabled = false;
        b.globalAlpha = 1; b.globalCompositeOperation = 'source-over';
        b.fillStyle = P.fog; b.fillRect(0, 0, this.gw, this.gh);
        // only the part in view, so a phone doesn't scale the whole floor every frame
        const fx0 = Math.max(0, ox), fy0 = Math.max(0, oy), fx1 = Math.min(W * S, ox + this.gw), fy1 = Math.min(H * S, oy + this.gh);
        if (fx1 > fx0 && fy1 > fy0) {
            b.imageSmoothingEnabled = !!this.terrain;
            b.drawImage(this.floorCanvas, fx0 * FLOOR_PX, fy0 * FLOOR_PX, (fx1 - fx0) * FLOOR_PX, (fy1 - fy0) * FLOOR_PX, fx0 - ox, fy0 - oy, fx1 - fx0, fy1 - fy0);
            b.imageSmoothingEnabled = false;
        }

        const x0 = Math.max(0, Math.floor(ox / S)), y0 = Math.max(0, Math.floor(oy / S));
        const x1 = Math.min(W - 1, Math.ceil((ox + this.gw) / S)), y1 = Math.min(H - 1, Math.ceil((oy + this.gh) / S));
        // live tiles: the arena gates
        for (const [gx, gy] of m.gates) {
            if (m.tiles[idx(gx, gy)] !== T.GATE) continue;
            const px = gx * S - ox, py = gy * S - oy;
            b.fillStyle = '#16121c'; b.fillRect(px, py, S, S);
            b.fillStyle = '#5a5a6a';
            for (let k2 = 1; k2 < S; k2 += 4) b.fillRect(px + k2, py - 6, 2, S + 6);
            b.fillStyle = '#8a8aa0'; b.fillRect(px, py - 6, S, 2); b.fillRect(px, py + 6, S, 2);
            b.fillStyle = `rgba(255,120,60,${0.5 + 0.3 * Math.sin(this.t * 5)})`; b.fillRect(px + 6, py + 2, 4, 2);
        }

        // ---- lights, and the ground layer
        const lights = [];
        const lr = lightRadius(G);
        const flick = 1 + Math.sin(this.t * 9.3) * 0.02 + Math.sin(this.t * 23.1) * 0.012;
        lights.push({ x: p.x, y: p.y - 0.3, r: lr * flick, c: '#ffcf8a', a: 0.22 });
        if (m.stairs) { this.spr(b, 'stairs', X(m.stairs.x), Y(m.stairs.y) + 8, { lift: 0 }); lights.push({ x: m.stairs.x, y: m.stairs.y, r: 2.2, c: '#8fb6ff', a: 0.25 }); }
        for (const ws of [m.waystone, m.homestone]) if (ws) lights.push({ x: ws.x, y: ws.y, r: 2.4, c: '#6fffe0', a: 0.25 });
        for (const q of m.posts) if (q.lit) lights.push({ x: q.x, y: q.y - 0.8, r: 4.6 * flick, c: '#ffcf8a', a: 0.3 });
        for (const pr of m.props) if (pr.kind === 'amethyst') lights.push({ x: pr.x, y: pr.y, r: 1.3, c: '#c48af0', a: 0.2 });

        // ---- mouse orders: a ring where the click landed, and one under the foe being chased
        if (this.marker !== this.markOf) { this.markOf = this.marker; this.markT = 0; }
        this.markT += dt;
        if (this.marker && this.markT < 0.6) {
            const k2 = this.markT / 0.6, mk = this.marker;
            b.globalAlpha = 1 - k2; b.strokeStyle = mk.c; b.lineWidth = 1;
            b.beginPath(); b.ellipse(X(mk.x), Y(mk.y), 3 + 6 * (1 - k2), 2 + 4 * (1 - k2), 0, 0, Math.PI * 2); b.stroke();
            b.globalAlpha = 1;
        }
        const tf = this.target != null && R.foes.find((f) => f.id === this.target && f.hp > 0);
        if (tf) {
            const rr = tf.r * S * (tf.big ? 1.4 : 1) + 3, foot = Math.round(tf.r * S * 0.7);
            b.globalAlpha = 0.55 + 0.25 * Math.sin(this.t * 8); b.strokeStyle = '#ff7a5a'; b.lineWidth = 1;
            b.beginPath(); b.ellipse(X(tf.x), Y(tf.y) + foot, rr, rr * 0.5, 0, 0, Math.PI * 2); b.stroke();
            b.globalAlpha = 1;
        }

        // ---- the sorted layer: props, chests, posts, drops, foes, Wick
        const list = [];
        const near = (o, pad = 3) => o.x > x0 - pad && o.x < x1 + pad && o.y > y0 - pad && o.y < y1 + pad + 2;
        for (const pr of m.props) {
            if (!near(pr)) continue;
            list.push({ y: pr.y + (pr.solid ? 0.2 : -0.3), d: () => this.spr(b, pr.kind, X(pr.x), Y(pr.y) + (pr.solid ? 7 : 6)) });
        }
        for (const c of m.chests) {
            const relic = c.kind === 'relic';
            if (relic && !c.open) lights.push({ x: c.x, y: c.y, r: 1.6, c: '#ffb347', a: 0.25 });
            if (!near(c)) continue;
            list.push({ y: c.y, d: () => {
                this.shadow(b, X(c.x), Y(c.y) + 6, 7);
                this.spr(b, (relic ? 'relic' : 'chest') + (c.open ? '_open' : ''), X(c.x), Y(c.y) + 7);
                if (!c.open && ((this.t * 2 + c.x) % 3) < 0.25) { b.fillStyle = '#fff7c0'; b.fillRect(X(c.x) + 3, Y(c.y) - 6, 1, 1); }
            } });
        }
        for (const q of m.posts) if (near(q)) list.push({ y: q.y, d: () => { this.shadow(b, X(q.x), Y(q.y) + 6, 5); this.spr(b, q.lit ? 'post_lit' : 'post', X(q.x), Y(q.y) + 7); } });
        for (const ws of [m.waystone, m.homestone]) if (ws && near(ws)) list.push({ y: ws.y, d: () => { this.shadow(b, X(ws.x), Y(ws.y) + 6, 7); this.spr(b, 'waystone', X(ws.x), Y(ws.y) + 7); } });
        for (const d of R.drops) {
            if (d.gone || !near(d)) continue;
            const icon = d.kind === 'gold' ? 'i_gold' : d.kind === 'mat' ? DROP_ICON[d.mat] : d.kind === 'potion' ? DROP_ICON[d.potion] : DROP_ICON[d.item?.slot] || 'i_key';
            const bob = Math.round(Math.sin(this.t * 4 + d.x * 3) * 1.5);
            list.push({ y: d.y, d: () => {
                this.shadow(b, X(d.x), Y(d.y) + 4, 4, 1.6);
                if (d.kind === 'item') {
                    b.fillStyle = RARC[d.item.rarity]; b.globalAlpha = 0.25 + 0.1 * Math.sin(this.t * 5);
                    b.fillRect(X(d.x) - 1, Y(d.y) - 22, 2, 20);
                    b.globalAlpha = 1;
                }
                if (d.kind === 'mat' && d.mat === 'star') this.drawStar(b, X(d.x), Y(d.y) - 3 + bob, 4 + Math.sin(this.t * 6 + d.x) * 0.6);
                else this.spr(b, icon, X(d.x), Y(d.y) + 3 + bob);
            } });
            if (d.kind === 'mat' && d.mat === 'star') lights.push({ x: d.x, y: d.y, r: 1.6, c: '#9fcbff', a: 0.35 });
            if (d.kind === 'item' && d.item.rarity !== 'common') lights.push({ x: d.x, y: d.y, r: 1.4, c: RARC[d.item.rarity], a: 0.25 });
        }
        for (const f of R.foes) {
            if (f.hp <= 0 || !near(f, 5)) continue;
            list.push({ y: f.y, d: () => this.drawFoe(b, G, f, X, Y) });
            if (f.burn > 0) lights.push({ x: f.x, y: f.y, r: 1.4, c: '#ff8a3a', a: 0.3 });
            if (f.champ) lights.push({ x: f.x, y: f.y, r: 1.8, c: CHAMP_COL[f.champ], a: 0.22 });
            if (f.kind === 'wisp' || f.kind === 'warden') lights.push({ x: f.x, y: f.y, r: f.boss ? 2.2 : 1.0, c: '#8a6aff', a: 0.15 });
        }
        list.push({ y: p.y, d: () => this.drawHero(b, G, X, Y) });
        list.sort((a, c) => a.y - c.y);
        for (const e of list) e.d();

        // ---- particles in the world
        for (const q of this.fx.parts) {
            if (q.glow) continue;
            b.globalAlpha = Math.min(1, q.life / q.max * 2);
            b.fillStyle = q.c;
            b.fillRect(X(q.x), Y(q.y) - Math.round(q.z * S), q.s, q.s);
        }
        b.globalAlpha = 1;

        // ---- light and darkness
        for (const s of R.shots) if (s.life > 0) lights.push({ x: s.x, y: s.y, r: s.from === 'p' ? 1.8 : 1.1, c: s.from === 'p' ? ELC[s.el] || '#ffb347' : s.kind === 'orb' ? '#c48af0' : s.kind === 'gear' ? '#ffb347' : '#a09080', a: 0.35 });
        for (const l of this.fx.lights) lights.push({ x: l.x, y: l.y, r: l.r * (0.5 + 0.5 * l.life / l.max), c: l.c, a: 0.4 * l.life / l.max });
        const lg = this.lg;
        lg.globalCompositeOperation = 'source-over';
        lg.clearRect(0, 0, this.gw, this.gh);
        const amb = Math.min(0.97, (P.amb + (R.dark ? 0.1 : 0)) * (1.25 - this.bright * 0.5));
        lg.fillStyle = P.fog; lg.globalAlpha = amb; lg.fillRect(0, 0, this.gw, this.gh);
        lg.globalAlpha = 1;
        lg.globalCompositeOperation = 'destination-out';
        for (const l of lights) {
            const px = l.x * S - ox, py = l.y * S - oy, r = l.r * S;
            if (px < -r || py < -r || px > this.gw + r || py > this.gh + r) continue;
            const gr = lg.createRadialGradient(px, py, 0, px, py, r);
            gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
            lg.fillStyle = gr; lg.fillRect(px - r, py - r, r * 2, r * 2);
        }
        b.imageSmoothingEnabled = true;
        b.drawImage(this.lightC, 0, 0);
        b.imageSmoothingEnabled = false;
        // warm colour where the light falls
        b.globalCompositeOperation = 'lighter';
        for (const l of lights) {
            const px = l.x * S - ox, py = l.y * S - oy, r = l.r * S * 0.8;
            if (px < -r || py < -r || px > this.gw + r || py > this.gh + r) continue;
            const gr = b.createRadialGradient(px, py, 0, px, py, r);
            gr.addColorStop(0, hexA(l.c, l.a * 0.6)); gr.addColorStop(1, hexA(l.c, 0));
            b.fillStyle = gr; b.fillRect(px - r, py - r, r * 2, r * 2);
        }
        b.globalCompositeOperation = 'source-over';

        // ---- fog of war: what you have never seen is black; Pip's outlines show dimly
        b.fillStyle = P.fog;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const s = R.seen[idx(x, y)];
            if (s === 1) continue;
            b.globalAlpha = s === 2 ? 0.72 : 1;
            b.fillRect(x * S - ox, y * S - oy, S, S);
        }
        b.globalAlpha = 1;

        // ---- dangers and magic, drawn over the dark so they always read
        this.drawTelegraphs(b, G, X, Y);
        this.drawShots(b, G, X, Y);
        b.globalCompositeOperation = 'lighter';
        for (const q of this.fx.parts) {
            if (!q.glow) continue;
            b.globalAlpha = Math.min(1, q.life / q.max * 1.5);
            b.fillStyle = q.c;
            b.fillRect(X(q.x), Y(q.y) - Math.round(q.z * S), q.s, q.s);
        }
        for (const z of this.fx.zaps) {
            b.strokeStyle = '#fff27a'; b.lineWidth = 1; b.globalAlpha = z.life / 0.16;
            b.beginPath();
            for (let i = 0; i < z.pts.length; i++) {
                const [zx, zy] = z.pts[i];
                if (i === 0) { b.moveTo(X(zx), Y(zy) - 6); continue; }
                const [px, py] = z.pts[i - 1];
                for (let s = 1; s <= 4; s++) {
                    const k2 = s / 4, j = s < 4 ? 1 : 0;
                    b.lineTo(X(px + (zx - px) * k2) + j * (((this.t * 977 * s) % 5) - 2), Y(py + (zy - py) * k2) - 6 + j * (((this.t * 631 * s) % 5) - 2));
                }
            }
            b.stroke();
        }
        for (const r of this.fx.rings) {
            const k2 = 1 - r.life / r.max, rad = (r.r0 + (r.r1 - r.r0) * easeOut(k2)) * S;
            b.globalAlpha = 1 - k2; b.strokeStyle = r.c; b.lineWidth = r.w;
            b.beginPath(); b.ellipse(X(r.x), Y(r.y), Math.max(0.5, rad), Math.max(0.5, rad * 0.75), 0, 0, Math.PI * 2); b.stroke();
        }
        // fireflies drift through the ruins and the Heart
        if (m.biome !== 'caverns') {
            for (const ff of this.dflies) {
                const fx = (((ff.x * this.gw + Math.sin(this.t * 0.4 + ff.p) * 30 + this.t * 3) % this.gw) + this.gw) % this.gw;
                const fy = (((ff.y * this.gh + Math.cos(this.t * 0.3 + ff.p * 2) * 20) % this.gh) + this.gh) % this.gh;
                b.globalAlpha = Math.max(0, 0.4 + 0.4 * Math.sin(this.t * 2.5 + ff.p * 5));
                b.fillStyle = m.biome === 'heart' ? '#c8a0ff' : '#e8ff8a';
                b.fillRect(Math.round(fx), Math.round(fy), 1, 1);
            }
        }
        b.globalAlpha = 1;
        b.globalCompositeOperation = 'source-over';

        // ---- damage numbers
        for (const n of this.fx.nums) {
            if (n.t < 0) continue;
            const rise = easeOut(Math.min(1, n.t / 0.6)) * 10;
            b.globalAlpha = n.t > 0.6 ? Math.max(0, 1 - (n.t - 0.6) / 0.3) : 1;
            const sz = Math.round(n.s * (n.t < 0.08 ? 1.5 : 1));
            pixelText(b, n.text, X(n.x) - (textWidth(n.text, sz) >> 1), Y(n.y) - 8 - Math.round(rise), n.c, sz);
        }
        b.globalAlpha = 1;
        if (this.fx.flash.a > 0) { b.globalAlpha = this.fx.flash.a; b.fillStyle = this.fx.flash.c; b.fillRect(0, 0, this.gw, this.gh); b.globalAlpha = 1; }

        // ---- the frame: a vignette, a red pulse at low health, the minimap
        const g = this.ctx;
        g.setTransform(1, 0, 0, 1, 0, 0);
        const cw = this.canvas.width, ch = this.canvas.height;
        const vg = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)');
        g.fillStyle = vg; g.fillRect(0, 0, cw, ch);
        if (p.hp < G.st.maxHp * 0.25) {
            // low health: a slow red pulse at the edges
            const a = 0.25 + 0.15 * Math.sin(this.t * 5);
            const rg = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
            rg.addColorStop(0, 'rgba(160,0,0,0)'); rg.addColorStop(1, `rgba(160,0,0,${a})`);
            g.fillStyle = rg; g.fillRect(0, 0, cw, ch);
        }
        this.drawMinimap(G);
    }

    drawHero(b, G, X, Y) {
        const p = G.p, px = X(p.x), py = Y(p.y);
        const c = Math.cos(p.face), s = Math.sin(p.face);
        let name, flip = false, bob = 0, lungeX = 0, lungeY = 0;
        if (this.actors && ACTORS.hero_0_1) {
            // eight ways from five painted columns; the walk cycle steps with the distance walked
            const d = dir8(p.face);
            const busy = p.swingT > 0 || p.dashT > 0 || p.air;
            // stepped by the ground actually covered, so pushing into a wall doesn't walk on the spot
            const w = this.walked('hero', p.x, p.y);
            const step = busy ? (p.combo === 1 ? 2 : 0) : p.moving && w.mv > 0 ? CYCLE[Math.floor(w.d / 0.36) % 4] : 1;
            name = `hero_${DIR_COL[d]}_${step}`; flip = DIR_FLIP[d];
            if (p.moving && !busy && step === 1) bob = -1;
            // the painted actions: a leap or dash, the two slashes, the staff spun all the way round, a spell
            let pose = p.air || p.dashT > 0 ? 'leap' : p.swingT > 0 ? (p.combo === 2 ? 'cast' : 'slash') : this.castT > 0 ? 'cast' : null;
            if (pose && this.act) {
                const spin = pose === 'cast' && p.swingT > 0 ? Math.floor((1 - p.swingT / COMBO.hits[2].dur) * 8) : 0;
                const e = (d + spin) % 8;
                name = `${pose}_${DIR_COL[e]}`; flip = DIR_FLIP[e]; bob = 0;
                // a slash carries him forward a step and back
                if (pose === 'slash') { const h = COMBO.hits[Math.max(0, p.combo)], k = Math.sin(Math.PI * Math.min(1, 1 - p.swingT / h.dur)) * 3; lungeX = c * k; lungeY = s * k; }
            }
        } else if (p.swingT > 0 || p.dashT > 0 || p.air) { name = p.swingT > 0 ? 'hero_lunge' : 'hero_side'; flip = c < 0; }
        else if (Math.abs(s) > Math.abs(c) * 1.15) name = s > 0 ? 'hero_front' : 'hero_back';
        else { name = 'hero_side'; flip = c < 0; }
        this.heroFrame = name + (flip ? '<' : '');
        const lift = p.air ? Math.round(p.z * S) : 0;
        if (!this.actors && p.moving && !p.air) bob = -Math.round(Math.abs(Math.sin(p.walkT * 2.4)) * 1.5);
        // the leap: a charge ring and a preview of where you'll land
        if (p.charging) {
            const k = p.charge / DASH.chargeMax;
            b.strokeStyle = k >= 1 ? '#ffe14a' : '#f0e0c0'; b.lineWidth = 1;
            b.beginPath(); b.ellipse(px, py + 6, 6 + k * 6, (6 + k * 6) * 0.45, -Math.PI / 2, 0, Math.PI * 2 * Math.max(0.05, k)); b.stroke();
            const want = DASH.leapMinDist + (DASH.leapMaxDist - DASH.leapMinDist) * k;
            const m = G.run.map;
            let d = 0;
            while (d < want + 0.5) {
                const t = tileAt(m, p.x + c * (d + 0.25), p.y + s * (d + 0.25));
                if (t === T.WALL || t === T.BLOCK || t === T.GATE) break;
                d += 0.25;
            }
            d = Math.max(0, Math.min(want, d + 0.25 - 0.45));
            const lx = p.x + c * d, ly = p.y + s * d;
            const bad = tileAt(m, lx, ly) !== T.FLOOR;
            const col = bad ? '#ff5a4a' : '#f0e0c0';
            b.fillStyle = col;
            for (let t = 0.6; t < d; t += 0.45) b.fillRect(X(p.x + c * t), Y(p.y + s * t) + 4 - Math.round(Math.sin(Math.PI * t / Math.max(0.1, d)) * 10), 1, 1);
            b.strokeStyle = col;
            b.beginPath(); b.ellipse(X(lx), Y(ly) + 4, 6, 3, 0, 0, Math.PI * 2); b.stroke();
        }
        // afterimages while dashing
        if (p.dashT > 0) this.fx.trail.push({ x: p.x, y: p.y, name, flip, life: 0.16 });
        for (const t of this.fx.trail) this.spr(b, t.name, X(t.x), Y(t.y) + 7, { flip: t.flip, alpha: t.life / 0.16 * 0.45, tint: 'blue' });
        this.shadow(b, px, py + 6, p.air ? Math.max(2, 6 - p.z * 2) : 6);
        const hurtBlink = p.inv > 0 && !p.dashT && !p.air && Math.floor(this.t * 20) % 2 === 0;
        const ok = this.spr(b, name, px + lungeX, py + 7 - lift + bob + lungeY, { flip, alpha: hurtBlink ? 0.45 : 1 });
        if (!ok) { b.fillStyle = '#ff8a3a'; b.fillRect(px - 5, py - 12 - lift, 10, 14); }
        // the swing: a bright crescent sweeping across its arc
        if (p.swingT > 0 && p.combo >= 0) {
            const h = COMBO.hits[p.combo];
            const k = 1 - p.swingT / h.dur;
            const el = G.st.elements[p.el % G.st.elements.length];
            const arc = p.combo === 2 ? Math.PI * 2 : h.arc;
            const r = h.reach * S;
            const a0 = p.face - arc / 2, a1 = a0 + arc * easeOut(k);
            b.strokeStyle = p.combo === 2 ? ELC[el] : '#ffffff';
            b.globalAlpha = 1 - k * 0.7;
            b.lineWidth = 3;
            b.beginPath(); b.ellipse(px, py - 4, r, r * 0.8, 0, a0, a1); b.stroke();
            b.lineWidth = 1; b.strokeStyle = '#ffffff';
            b.beginPath(); b.ellipse(px, py - 4, r - 3, (r - 3) * 0.8, 0, Math.max(a0, a1 - 0.8), a1); b.stroke();
            b.globalAlpha = 1;
        }
    }

    /** How far something has walked, for its walk cycle: the view's own bookkeeping (the sim keeps no such thing).
     *  mv stays above 0 for a moment after it last moved, so a frame without a sim step doesn't stop the cycle. */
    walked(key, x, y) {
        let a = this.anim.get(key);
        if (!a) { a = { x, y, d: 0, mv: 0 }; this.anim.set(key, a); }
        const moved = Math.hypot(x - a.x, y - a.y);
        a.x = x; a.y = y;
        if (moved > 0.002 && moved < 8) { a.d += moved; a.mv = 0.15; } else a.mv = Math.max(0, a.mv - this.dt);
        return a;
    }

    drawFoe(b, G, f, X, Y) {
        const z = this.zoom;
        // foes are placed to the device pixel, not the game pixel, so a slow walk glides instead of stepping
        const px = Math.round((f.x * S - this.ox) * z) / z, py = Math.round((f.y * S - this.oy) * z) / z;
        const sc = f.big ? 1.4 : f.champ ? 1.25 : 1;
        const a = this.walked(f.id, f.x, f.y);
        const walking = a.mv > 0;
        const float = FLOATERS[f.kind], slime = f.kind === 'slime';
        let name = f.kind, flip = false;
        if (this.actors && ACTORS[`${f.kind}_0_1`]) {
            const d = dir8(f.face);
            const stride = (f.boss ? 0.55 : slime ? 0.3 : 0.26) * sc;
            const q = float ? Math.floor(this.t * 5 + f.id) % 4 : walking ? Math.floor(a.d / stride) % 4 : -1;
            const step = q < 0 ? 1 : (slime ? HOP : CYCLE)[q];
            name = `${f.kind}_${DIR_COL[d]}_${step}`; flip = DIR_FLIP[d];
        } else {
            const facing = FACE[f.kind];
            flip = facing ? (Math.cos(f.face) < 0) === (facing === 1) : false;
        }
        if (this.foeFrames.size > 300) this.foeFrames.clear();
        this.foeFrames.add(name);
        const size = this.frameSize(name);
        const winding = f.tels && f.tels.some((t) => t.t > 0);
        const jig = winding ? Math.round(Math.sin(this.t * 60)) : 0;
        const ghost = (f.kind === 'wisp' || f.kind === 'warden') && !tangible(G, f);
        let alpha = ghost ? 0.38 + 0.12 * Math.sin(this.t * 6) : 1;
        if (f.st === 'sleep') alpha *= 0.85;
        const hover = float ? Math.round(Math.sin(this.t * 3 + f.id) * 2) - 3 : 0;
        const squish = slime && !walking ? Math.sin(this.t * 6 + f.id) * 0.05 : 0;
        const foot = Math.round(f.r * S * 0.7);
        this.shadow(b, px, py + foot - 1, f.r * S * 0.9 * sc, undefined, ghost ? 0.15 : 0.35);
        // a champion stands in a turning ring of mist-gold, tinted by its trait
        if (f.champ) {
            const rr = f.r * S * 1.05, col = CHAMP_COL[f.champ];
            b.save();
            b.globalAlpha = (ghost ? 0.4 : 0.85) * (0.75 + 0.25 * Math.sin(this.t * 4 + f.id));
            b.strokeStyle = col; b.lineWidth = 1;
            b.setLineDash([3, 2]); b.lineDashOffset = -this.t * 8;
            b.beginPath(); b.ellipse(px, py + foot - 1, rr, rr * 0.55, 0, 0, Math.PI * 2); b.stroke();
            b.restore();
        }
        const over = f.flash > 0 ? 'white' : f.slow > 0 ? 'blue' : winding ? 'red' : null;
        const overA = f.flash > 0 ? 0.85 : f.slow > 0 ? 0.35 : winding ? 0.25 + 0.25 * Math.sin(this.t * 30) : 0;
        if (size) {
            b.save();
            b.translate(px + jig, py + foot + hover);
            if (squish) b.scale(1 + squish, 1 - squish);
            this.spr(b, name, 0, 0, { flip, alpha, over, overA, scale: sc });
            b.restore();
        } else {
            b.fillStyle = '#c04040'; b.beginPath(); b.arc(px, py, f.r * S, 0, Math.PI * 2); b.fill();
        }
        const top = Math.round(py + foot + hover - (size ? size[1] * sc : 16));
        if (f.st === 'stun') {
            for (let k = 0; k < 3; k++) {
                const a = this.t * 5 + k * 2.1;
                b.fillStyle = '#ffe14a';
                b.fillRect(px + Math.round(Math.cos(a) * 6), top + Math.round(Math.sin(a) * 2), 1, 1);
            }
        }
        if (f.champ) {
            // the trait's name over a champion, always with its health
            b.save();
            b.font = 'bold 5px system-ui, sans-serif'; b.textAlign = 'center'; b.textBaseline = 'bottom';
            b.globalAlpha = ghost ? 0.5 : 1;
            b.fillStyle = '#000'; b.fillText(CHAMPIONS[f.champ].name, px + 0.4, top - 5.6);
            b.fillStyle = CHAMP_COL[f.champ]; b.fillText(CHAMPIONS[f.champ].name, px, top - 6);
            b.restore();
        }
        if (!f.boss && (f.hp < f.maxHp || f.champ)) {
            const w = f.champ ? 16 : 12, k = Math.max(0, f.hp / f.maxHp);
            const ty = top - 3;
            b.fillStyle = f.champ ? CHAMP_COL[f.champ] : '#120c08'; b.fillRect(px - w / 2 - 1, ty - 1, w + 2, 4);
            b.fillStyle = '#4a1a1a'; b.fillRect(px - w / 2, ty, w, 2);
            b.fillStyle = k > 0.5 ? '#7fd04a' : k > 0.25 ? '#ffcf3a' : '#ff5a4a'; b.fillRect(px - w / 2, ty, Math.ceil(w * k), 2);
        }
    }

    /** A Starlight shard: a small four-pointed star with a soft glow. */
    drawStar(b, x, y, r) {
        b.save();
        b.globalCompositeOperation = 'lighter';
        const g = b.createRadialGradient(x, y, 0, x, y, r * 2.2);
        g.addColorStop(0, 'rgba(170,210,255,0.55)'); g.addColorStop(1, 'rgba(170,210,255,0)');
        b.fillStyle = g; b.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
        b.globalCompositeOperation = 'source-over';
        b.translate(x, y); b.rotate(Math.sin(this.t * 2) * 0.2);
        b.fillStyle = '#eef7ff'; b.strokeStyle = '#6a9ae0'; b.lineWidth = 0.6;
        b.beginPath();
        for (let k = 0; k < 8; k++) {
            const a = k * Math.PI / 4 - Math.PI / 2, l = k % 2 ? r * 0.38 : r;
            b[k ? 'lineTo' : 'moveTo'](Math.cos(a) * l, Math.sin(a) * l);
        }
        b.closePath(); b.fill(); b.stroke();
        b.restore();
    }

    drawTelegraphs(b, G, X, Y) {
        const R = G.run;
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 18);
        for (const f of R.foes) {
            if (f.hp <= 0 || !f.tels) continue;
            for (const t of f.tels) {
                const k = t.T > 0 ? Math.min(1, Math.max(0, 1 - t.t / t.T)) : 1;
                if (t.kind === 'circle') {
                    const r = t.r * S;
                    b.fillStyle = `rgba(255,60,40,${0.14 + 0.06 * pulse})`;
                    b.beginPath(); b.ellipse(X(t.x), Y(t.y), r, r * 0.8, 0, 0, Math.PI * 2); b.fill();
                    b.fillStyle = 'rgba(255,90,50,0.32)';
                    b.beginPath(); b.ellipse(X(t.x), Y(t.y), Math.max(0.5, r * k), Math.max(0.5, r * k * 0.8), 0, 0, Math.PI * 2); b.fill();
                    b.strokeStyle = 'rgba(255,140,100,0.95)'; b.lineWidth = 1;
                    b.beginPath(); b.ellipse(X(t.x), Y(t.y), r, r * 0.8, 0, 0, Math.PI * 2); b.stroke();
                } else if (t.kind === 'line' || t.kind === 'beam') {
                    b.save();
                    b.translate(X(t.x), Y(t.y));
                    b.rotate(t.ang);
                    const len = t.len * S, w = t.w * S;
                    if (t.kind === 'beam') {
                        b.globalCompositeOperation = 'lighter';
                        b.fillStyle = `rgba(180,120,255,${0.55 + 0.25 * pulse})`; b.fillRect(0, -w / 2, len, w);
                        b.fillStyle = 'rgba(255,230,255,0.9)'; b.fillRect(0, -w / 6, len, w / 3);
                    } else {
                        b.fillStyle = `rgba(255,60,40,${0.14 + 0.06 * pulse})`; b.fillRect(0, -w / 2, len, w);
                        b.fillStyle = 'rgba(255,90,50,0.32)'; b.fillRect(0, -w / 2, len * k, w);
                        b.strokeStyle = 'rgba(255,140,100,0.95)'; b.lineWidth = 1; b.strokeRect(0.5, -w / 2 + 0.5, Math.max(1, len - 1), Math.max(1, w - 1));
                    }
                    b.restore();
                } else if (t.kind === 'glow') {
                    const r = t.r * S * (0.6 + 0.4 * k);
                    b.globalCompositeOperation = 'lighter';
                    const gr = b.createRadialGradient(X(f.x), Y(f.y) - 6, 0, X(f.x), Y(f.y) - 6, r);
                    gr.addColorStop(0, `rgba(200,140,255,${0.5 * k})`); gr.addColorStop(1, 'rgba(200,140,255,0)');
                    b.fillStyle = gr; b.fillRect(X(f.x) - r, Y(f.y) - 6 - r, r * 2, r * 2);
                    b.globalCompositeOperation = 'source-over';
                }
            }
        }
        // thorn and furnace rings
        for (const r of R.rings) {
            const col = R.map.biome === 'caverns' ? '#ff8a3a' : R.map.biome === 'heart' ? '#c48af0' : '#a0d060';
            b.strokeStyle = col; b.lineWidth = Math.max(2, r.w * S * 0.6); b.globalAlpha = Math.min(1, r.life);
            b.beginPath(); b.ellipse(X(r.x), Y(r.y), r.r * S, r.r * S * 0.8, 0, 0, Math.PI * 2); b.stroke();
            b.globalAlpha = 1;
        }
    }

    drawShots(b, G, X, Y) {
        for (const s of G.run.shots) {
            if (s.life <= 0) continue;
            const px = X(s.x), py = Y(s.y) - 6, r = Math.max(2, Math.round(s.r * S));
            if (s.from === 'p') {
                const c = ELC[s.el] || '#ffb347';
                b.globalCompositeOperation = 'lighter';
                const gr = b.createRadialGradient(px, py, 0, px, py, r * 2.5);
                gr.addColorStop(0, hexA(c, 0.9)); gr.addColorStop(1, hexA(c, 0));
                b.fillStyle = gr; b.fillRect(px - r * 2.5, py - r * 2.5, r * 5, r * 5);
                b.globalCompositeOperation = 'source-over';
                b.fillStyle = '#ffffff';
                if (s.el === 'frost') { b.save(); b.translate(px, py); b.rotate(Math.atan2(s.vy, s.vx)); b.fillRect(-r, -1, r * 2, 2); b.restore(); }
                else b.fillRect(px - 1, py - 1, 3, 3);
                if (this.fx.parts.length < 800 && Math.random() < 0.6) this.fx.burst(s.x, s.y, [c, '#ffffff'], 1, 0.5, { z: 0.38, up: 0, grav: 0, life: 0.25, glow: true });
            } else {
                const col = s.kind === 'orb' ? '#c48af0' : s.kind === 'gear' ? '#ffb347' : s.kind === 'thorn' ? '#a0d060' : '#c8b8a0';
                b.fillStyle = '#120c08';
                b.beginPath(); b.arc(px, py, r + 1, 0, Math.PI * 2); b.fill();
                b.fillStyle = col;
                b.beginPath(); b.arc(px, py, r, 0, Math.PI * 2); b.fill();
                b.fillStyle = '#ffffff'; b.fillRect(px - 1, py - 1, 1, 1);
                if (s.kind === 'gear') { b.save(); b.translate(px, py); b.rotate(this.t * 12); b.fillStyle = '#7a5a2a'; for (let k = 0; k < 4; k++) { b.rotate(Math.PI / 2); b.fillRect(r - 1, -1, 2, 2); } b.restore(); }
            }
        }
    }

    // ================================================================== minimap
    drawMinimap(G) {
        // a small screen gives the map's place to the guardian's health bar during that fight
        const small = this.cssW < 700 || this.cssH < 420;
        if (small && !this.bigMap && G.run.sealed && !G.run.bossDone) return;
        const R = G.run, m = R.map, mg = this.mg;
        if (this.miniT == null || this.t - this.miniT > 0.25 || this.t < this.miniT) {
            this.miniT = this.t;
            const img = mg.createImageData(W, H);
            const d = img.data;
            for (let i = 0; i < W * H; i++) {
                const s = R.seen[i];
                if (!s) continue;
                const t = m.tiles[i];
                let c;
                if (t === T.FLOOR || t === T.BLOCK) c = s === 1 ? [150, 140, 110] : [80, 76, 66];
                else if (t === T.CHASM) c = [20, 16, 30];
                else if (t === T.GATE) c = [200, 90, 60];
                else c = s === 1 ? [52, 46, 40] : [36, 32, 30];
                d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
            }
            mg.putImageData(img, 0, 0);
            const dot = (o, col, show) => { if (o && show) { mg.fillStyle = col; mg.fillRect(Math.floor(o.x), Math.floor(o.y), 2, 2); } };
            const st = G.meta.stalls.cartographer, sense = G.meta.skills.c3a;
            const seenAt = (o) => R.seen[idx(o.x | 0, o.y | 0)] === 1;
            for (const c of m.chests) dot(c, c.kind === 'relic' ? '#ffb347' : '#ffe14a', !c.open && (seenAt(c) || st >= 2 || sense));
            for (const q of m.posts) dot(q, q.lit ? '#ffcf8a' : '#a08060', seenAt(q) || st >= 2);
            dot(m.stairs, '#8fb6ff', m.stairs && (seenAt(m.stairs) || st >= 3));
            dot(m.waystone, '#6fffe0', m.waystone && seenAt(m.waystone));
            dot(m.homestone, '#6fffe0', true);
            if (m.boss && !R.bossDone) {
                const a = m.rooms[m.exit], ax = a.x + (a.w >> 1), ay = a.y + (a.h >> 1);
                if (st >= 1 || R.seen[idx(ax, ay)]) { mg.fillStyle = '#ff5a4a'; mg.fillRect(ax - 1, ay - 1, 3, 3); }
            }
        }
        const g = this.ctx, dpr = this.dpr;
        const big = this.bigMap;
        const sc = big ? Math.max(2, Math.floor(Math.min(this.canvas.width * 0.92 / W, this.canvas.height * 0.75 / H))) : Math.round(2 * dpr);
        const w = W * sc, h = H * sc;
        const x = big ? Math.round((this.canvas.width - w) / 2) : Math.round(this.canvas.width - w - 12 * dpr);
        const y = big ? Math.round((this.canvas.height - h) / 2) : Math.round(this.miniTop * dpr);
        const pad = 3 * dpr;
        g.globalAlpha = big ? 0.94 : 0.82;
        g.fillStyle = '#0b0a10'; g.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
        g.strokeStyle = '#6a5440'; g.lineWidth = Math.max(1, dpr); g.strokeRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
        g.drawImage(this.mini, x, y, w, h);
        g.globalAlpha = 1;
        const p = G.p;
        g.fillStyle = (this.t * 3) % 1 < 0.6 ? '#ffffff' : '#ff9a3a';
        g.fillRect(Math.round(x + p.x * sc - sc), Math.round(y + p.y * sc - sc), sc * 2, sc * 2);
    }

    // ================================================================== Oakhaven
    drawVillage(G, dt) {
        const g = this.ctx, dpr = this.dpr, c = this.canvas;
        const v = this.vrect;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        g.imageSmoothingEnabled = false;
        // the forest beyond the painting (seen above and below it on tall screens)
        const bgG = g.createLinearGradient(0, 0, 0, c.height);
        bgG.addColorStop(0, '#0e1a1a'); bgG.addColorStop(0.5, '#1a2a22'); bgG.addColorStop(1, '#0c1210');
        g.fillStyle = bgG; g.fillRect(0, 0, c.width, c.height);
        const sx = v.x * dpr, sy = v.y * dpr, sw = v.w * dpr, sh = v.h * dpr;
        const P = (fx, fy) => [sx + fx * sw, sy + fy * sh];
        const V = this.tall ? VILLAGE_TALL : VILLAGE, pic = this.tall ? this.villageTall : this.village;
        g.imageSmoothingEnabled = sw < (pic?.width || 0) * 1.5;      // smooth when shrunk, crisp pixels when enlarged
        if (pic) g.drawImage(pic, sx, sy, sw, sh);
        g.imageSmoothingEnabled = false;
        // feather the painting into the forest at its top and bottom edges
        if (sy > 1) {
            for (const [ya, yb] of [[sy, sy + 40 * dpr], [sy + sh, sy + sh - 40 * dpr]]) {
                const gr = g.createLinearGradient(0, ya, 0, yb);
                gr.addColorStop(0, '#0e1a1a'); gr.addColorStop(1, 'rgba(14,26,26,0)');
                g.fillStyle = gr; g.fillRect(0, Math.min(ya, yb), c.width, Math.abs(yb - ya));
            }
        }
        const lit = G.meta?.beacons || 0;
        // dusk: darker while the beacons are dark
        g.fillStyle = `rgba(14,18,44,${0.42 - lit * 0.05})`;
        g.fillRect(0, 0, c.width, c.height);
        const u = this.tall ? sw / VILLAGE_TALL.w * 1.5 : sw / BACKDROP.w;      // device px per painting px (the upright one is painted larger)
        const glow = (x, y, r, col, a) => {
            const gr = g.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, hexA(col, a)); gr.addColorStop(1, hexA(col, 0));
            g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
        };
        g.globalCompositeOperation = 'lighter';
        for (const [fx, fy] of V.windows) { const [x, y] = P(fx, fy); glow(x, y, 16 * u, '#ffb35a', 0.35 + 0.05 * Math.sin(this.t * 3 + fx * 9)); }
        { const [x, y] = P(...V.forge); glow(x, y, 34 * u, '#ff7a2a', 0.42 + 0.12 * Math.sin(this.t * 7) + 0.06 * Math.sin(this.t * 17)); }
        V.beacons.forEach(([fx, fy], i) => {
            const [x, y] = P(fx, fy - 0.07);
            if (i < lit) {
                const f = 1 + 0.06 * Math.sin(this.t * 8 + i) + 0.03 * Math.sin(this.t * 21 + i * 2);
                glow(x, y, 70 * u * f, '#ffcf6a', 0.5);
                glow(x, y, 16 * u * f, '#fff0c0', 0.8);
            } else glow(x, y, 9 * u, '#7aa0c8', 0.18 + 0.06 * Math.sin(this.t * 2 + i));
        });
        g.globalCompositeOperation = 'source-over';
        // chimney smoke
        if (Math.random() < dt * 6) {
            const [fx, fy] = V.chimneys[(Math.random() * V.chimneys.length) | 0];
            this.smoke.push({ x: fx, y: fy, t: 0, r: 2 + Math.random() * 2 });
        }
        for (const s of this.smoke) { s.t += dt; s.y -= dt * 0.025; s.x += dt * 0.008; }
        this.smoke = this.smoke.filter((s) => s.t < 4);
        for (const s of this.smoke) {
            const [x, y] = P(s.x, s.y);
            g.fillStyle = `rgba(200,200,210,${0.22 * (1 - s.t / 4)})`;
            const r = (s.r + s.t * 3) * u;
            g.fillRect(Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2));
        }
        // the mist: thick at the edges, thinner with every beacon lit
        const fog = Math.max(0, 1 - lit / 5);
        const cx = sx + sw / 2, cy = sy + sh * 0.58;
        const r0 = Math.max(sw, sh) * (0.18 + lit * 0.06), r1 = Math.max(sw, sh) * (0.62 + lit * 0.08);
        const mg = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
        mg.addColorStop(0, 'rgba(170,186,204,0)');
        mg.addColorStop(1, `rgba(170,186,204,${0.18 + 0.5 * fog})`);
        g.fillStyle = mg; g.fillRect(0, 0, c.width, c.height);
        for (let k = 0; k < 7; k++) {
            const a = (k / 7) * Math.PI * 2 + this.t * 0.03;
            const rr = r1 * (0.8 + 0.1 * Math.sin(this.t * 0.2 + k));
            const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * 0.6;
            const br = r1 * 0.35;
            const gr = g.createRadialGradient(x, y, 0, x, y, br);
            gr.addColorStop(0, `rgba(190,204,220,${0.12 + 0.18 * fog})`); gr.addColorStop(1, 'rgba(190,204,220,0)');
            g.fillStyle = gr; g.fillRect(x - br, y - br, br * 2, br * 2);
        }
        // fireflies
        g.globalCompositeOperation = 'lighter';
        for (const f of this.flies) {
            const x = sx + ((f.x + Math.sin(this.t * 0.15 * f.s + f.p) * 0.05 + 1) % 1) * sw;
            const y = sy + (f.y + Math.cos(this.t * 0.21 * f.s + f.p * 1.7) * 0.04) * sh;
            const a = Math.max(0, Math.sin(this.t * (1.2 + f.s) + f.p * 4));
            glow(x, y, 6 * u, '#d8ff7a', 0.35 * a);
            g.fillStyle = `rgba(240,255,180,${a})`;
            g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(u)), Math.max(1, Math.round(u)));
        }
        g.globalCompositeOperation = 'source-over';
        const vg = g.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.3, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
        g.fillStyle = vg; g.fillRect(0, 0, c.width, c.height);
    }

    /** Where a point of the village painting is on screen, in CSS px (for the UI's hotspots). */
    villagePoint(fx, fy) { return { x: this.vrect.x + fx * this.vrect.w, y: this.vrect.y + fy * this.vrect.h }; }
}

function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
}
const easeOut = (k) => 1 - (1 - k) * (1 - k);
