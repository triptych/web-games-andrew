// Aetherial Genesis — the world map: terrain, the mist of the void, flora and fauna, villages, the shrine and the
// goddess above it, the night's worship motes, rifts, the obsidian fortress, the Chaos Lord and the marching party.
// Virtual size 512 x 384 (16 x 12 tiles of 32 px), fitted into the stage. Reads G; never writes it.

import { MAP, SHRINE } from '../config.js';
import { BIOME, QUESTS, TOOLS } from '../sim/data.js';
import { canSettle, canPlace, idx } from '../sim/world.js';
import { formFor, auraRadius } from '../sim/goddess.js';
import { img, ready, ART } from '../assets.js';
import { Fx, glow, label, rnd, rr } from './fx.js';

export const TILE = 32;
export const MW = MAP.w * TILE, MH = MAP.h * TILE;
const BIOME_COLOR = ['#3a3550', '#2f7fd0', '#8cc65a', '#2f7d3c', '#8a8170', '#3a1f55'];
const hashT = (x, y, k = 0) => {
    let h = Math.imul(x + 31, 374761393) ^ Math.imul(y + 17, 668265263) ^ Math.imul(k + 7, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export class MapScene {
    constructor() {
        this.fx = new Fx();
        this.terrain = document.createElement('canvas');
        this.terrain.width = MW; this.terrain.height = MH;
        this.mask = document.createElement('canvas');
        this.mask.width = MW; this.mask.height = MH;
        this.layer = document.createElement('canvas');
        this.layer.width = MW; this.layer.height = MH;
        this.key = '';
        this.mist = makeMist();
        this.obsidian = makeObsidian();
        this.voidTex = makeVoid();
        this.hover = null;          // { x, y } tile under the pointer (genesis, placing)
        this.tool = null;           // the genesis tool in hand
        this.focus = null;          // { x, y } a tile the UI points at (a petition's village, a quest site)
        this.god = { x: SHRINE.x + 0.5, y: SHRINE.y - 0.4 };
        this.lord = null;
        this.night = 0;             // 0 day .. 1 night, eased
        this.trails = new Map();
        this.flash = new Map();     // tile index -> time left on its paint flash
        this.warm = 0;              // the morning's warm light
        this.t = 0;
        this.party = null;
    }

    /** Fit the map into a w x h area (css px). */
    layout(w, h) {
        this.s = Math.min(w / MW, h / MH);
        this.ox = (w - MW * this.s) / 2;
        this.oy = (h - MH * this.s) / 2;
    }

    /** Client px -> tile coordinates (floats) through the canvas rect. */
    toTile(canvas, cx, cy) {
        const r = canvas.getBoundingClientRect();
        return { x: (cx - r.left - this.ox) / this.s / TILE, y: (cy - r.top - this.oy) / this.s / TILE };
    }
    /** Tile coordinates -> css px in the canvas. */
    toScreen(x, y) { return { x: this.ox + x * TILE * this.s, y: this.oy + y * TILE * this.s }; }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        const fx = this.fx;
        let quiet = 0;
        for (const e of events) {
            switch (e.type) {
                case 'paint': {
                    const cx = (e.x + 0.5) * TILE, cy = (e.y + 0.5) * TILE;
                    this.flash.set(idx(e.x, e.y), 0.35);
                    if (!e.quiet || quiet++ % 3 === 0) fx.burst(cx, cy, e.quiet ? 3 : 8, { color: [BIOME_COLOR[e.biome], '#ffffff'], speed: 50, life: 0.5, size: 2.2 });
                    break;
                }
                case 'feature': case 'village': {
                    const cx = (e.x + 0.5) * TILE, cy = (e.y + 0.5) * TILE;
                    fx.burst(cx, cy, e.type === 'village' ? 22 : 10, { color: ['#fff3b0', '#ffd34d', '#ffffff'], speed: 70, life: 0.7 });
                    this.flash.set(idx(e.x, e.y), 0.35);
                    break;
                }
                case 'unfeature':
                    fx.burst((e.x + 0.5) * TILE, (e.y + 0.5) * TILE, 8, { color: '#bbb', speed: 40, life: 0.4, add: false });
                    break;
                case 'collect': {
                    const x = e.x * TILE, y = e.y * TILE;
                    fx.burst(x, y, e.click ? 14 : 5, { color: ['#ffe680', '#fff7cf', '#ffb83d'], speed: e.click ? 90 : 40, life: 0.5, size: 2 });
                    if (e.click) fx.float(x, y - 6, `+${e.val}`, { color: '#ffe680', size: 10 });
                    this.trails.delete(e.id);
                    break;
                }
                case 'devour':
                    fx.burst(e.x * TILE, e.y * TILE, 10, { color: ['#b26bff', '#5b1a99', '#ff6bf0'], speed: 50, life: 0.6 });
                    this.trails.delete(e.id);
                    break;
                case 'skipNight': {
                    const sx = (SHRINE.x + 0.5) * TILE, sy = (SHRINE.y + 0.3) * TILE;
                    fx.burst(sx, sy, 40, { color: ['#ffe680', '#fff7cf'], speed: 120, life: 0.9 });
                    if (e.gained) fx.float(sx, sy - 24, `+${e.gained}`, { color: '#ffe680', size: 13, life: 1.6 });
                    this.trails.clear();
                    break;
                }
                case 'level': case 'form': {
                    fx.burst(this.god.x * TILE, this.god.y * TILE, e.type === 'form' ? 60 : 30, { color: ['#fff', '#ffe680', '#ffd0f0'], speed: e.type === 'form' ? 160 : 100, life: 1 });
                    break;
                }
                case 'dawn': this.warm = 1; this.trails.clear(); break;
                case 'rifts':
                    for (const r of e.rifts) fx.burst((r.x + 0.5) * TILE, (r.y + 0.5) * TILE, 30, { color: ['#b26bff', '#ff6bf0', '#2a0b44'], speed: 110, life: 1.1 });
                    fx.burst((e.fortress.x + 0.5) * TILE, (e.fortress.y + 0.5) * TILE, 40, { color: ['#b26bff', '#000', '#ff6bf0'], speed: 130, life: 1.2 });
                    break;
                case 'lordMove':
                    fx.burst((e.x + 0.5) * TILE, (e.y + 0.6) * TILE, 18, { color: ['#7d2bd1', '#1a0a2a'], speed: 50, life: 0.8, add: false });
                    break;
                case 'grant': {
                    const cx = (e.x + 0.5) * TILE, cy = (e.y + 0.3) * TILE;
                    if (e.id === 'rain') for (let k = 0; k < 30; k++) fx.burst(cx + rr(-22, 22), cy - rr(20, 50), 1, { color: '#9fd6ff', speed: 0, life: 0.7, grav: 260, size: 1.6, shape: 'spark', dir: Math.PI / 2, spread: 0, add: false });
                    else if (e.id === 'crops') fx.burst(cx, cy + 6, 24, { color: ['#a6ff6b', '#e8ff9a'], speed: 50, life: 0.9, grav: -40 });
                    else if (e.id === 'healing') fx.burst(cx, cy, 24, { color: ['#fff', '#b8fff0'], speed: 60, life: 0.9, grav: -30 });
                    else fx.burst(cx, cy, 24, { color: ['#ffe680', '#fff'], speed: 80, life: 0.8 });
                    break;
                }
                case 'endure': case 'suffer':
                    fx.float((e.x + 0.5) * TILE, e.y * TILE, `-${e.lost}`, { color: '#ff6b6b', size: 10, life: 1.6 });
                    fx.burst((e.x + 0.5) * TILE, (e.y + 0.5) * TILE, 14, { color: '#ff6b6b', speed: 50, life: 0.6, add: false });
                    break;
                case 'quest': if (e.site) fx.burst((e.site.x + 0.5) * TILE, (e.site.y + 0.5) * TILE, 24, { color: ['#ffe680', '#fff'], speed: 70, life: 1 }); break;
                case 'night': this.trails.clear(); break;
            }
        }
    }

    // ------------------------------------------------------------------ update
    update(G, dt) {
        this.t += dt;
        this.fx.update(dt);
        for (const [k, v] of this.flash) { if (v - dt <= 0) this.flash.delete(k); else this.flash.set(k, v - dt); }
        const isNight = G.phase === 'night';
        this.night += ((isNight ? 1 : 0) - this.night) * Math.min(1, dt * 1.6);
        this.warm = Math.max(0, this.warm - dt * 0.25);
        // the goddess follows the hand during creation, and hovers over her shrine after
        const gx = G.phase === 'genesis' && this.hover ? this.hover.x + 0.5 : SHRINE.x + 0.5;
        const gy = G.phase === 'genesis' && this.hover ? this.hover.y - 0.2 : SHRINE.y - 0.45;
        const k = Math.min(1, dt * (G.phase === 'genesis' ? 6 : 3));
        this.god.x += (gx - this.god.x) * k;
        this.god.y += (gy - this.god.y) * k;
        // the Lord glides between the tiles the sim jumps him to
        const L = G.chaos.lord;
        if (L) {
            if (!this.lord) this.lord = { x: L.x, y: L.y };
            this.lord.x += (L.x - this.lord.x) * Math.min(1, dt * 1.5);
            this.lord.y += (L.y - this.lord.y) * Math.min(1, dt * 1.5);
        } else this.lord = null;
        // mote trails
        if (G.phase === 'night') {
            for (const m of G.motes) {
                let tr = this.trails.get(m.id);
                if (!tr) { tr = []; this.trails.set(m.id, tr); }
                tr.push(m.x, m.y);
                if (tr.length > 16) tr.splice(0, 2);
            }
            if (this.trails.size > G.motes.length + 40) {
                const live = new Set(G.motes.map((m) => m.id));
                for (const id of this.trails.keys()) if (!live.has(id)) this.trails.delete(id);
            }
            // rifts drink the light around them
            for (const r of G.chaos.rifts) if (rnd() < dt * 6) this.fx.burst((r.x + 0.5) * TILE + rr(-14, 14), (r.y + 0.5) * TILE + rr(-14, 14), 1, { color: '#b26bff', speed: 10, life: 0.8, size: 1.6 });
        }
        // herbs glimmer
        if (rnd() < dt * 3) {
            const herbs = [];
            G.map.feat.forEach((f, i) => { if (f === 'herb') herbs.push(i); });
            if (herbs.length) {
                const i = herbs[Math.floor(rnd() * herbs.length)];
                this.fx.burst((i % MAP.w + 0.5) * TILE + rr(-6, 6), (Math.floor(i / MAP.w) + 0.5) * TILE, 1, { color: '#c8ff9a', speed: 8, life: 1.2, grav: -14, size: 1.5 });
            }
        }
    }

    // ------------------------------------------------------------------ terrain cache
    _terrain(G) {
        const key = G.map.tiles.join('');
        if (key === this.key) return;
        const tex = img('art/map/terrain.webp');
        if (!ready(tex) || !this.mist) return;
        this.key = key;
        const c = this.terrain.getContext('2d');
        const m = this.mask.getContext('2d');
        c.clearRect(0, 0, MW, MH);
        m.clearRect(0, 0, MW, MH);
        m.fillStyle = '#fff';
        const T = G.map.tiles;
        for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
            const b = T[idx(x, y)];
            const px = x * TILE, py = y * TILE;
            const sx = (x % 4) * TILE, sy = (y % 4) * TILE;
            if (b >= 1 && b <= 4) c.drawImage(tex, (b - 1) * 128 + sx, sy, TILE, TILE, px, py, TILE, TILE);
            else if (b === BIOME.OBSIDIAN) c.drawImage(this.obsidian, sx, sy, TILE, TILE, px, py, TILE, TILE);
            else { c.drawImage(this.voidTex, sx, sy, TILE, TILE, px, py, TILE, TILE); m.fillRect(px - 2, py - 2, TILE + 4, TILE + 4); }
        }
        // soften the seams between land biomes with a little of the neighbour's texture
        for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
            const b = T[idx(x, y)];
            if (b < 2 || b > 4) continue;
            for (const [dx, dy] of [[1, 0], [0, 1]]) {
                const nx = x + dx, ny = y + dy;
                if (nx >= MAP.w || ny >= MAP.h) continue;
                const nb = T[idx(nx, ny)];
                if (nb < 2 || nb > 4 || nb === b) continue;
                for (let k = 0; k < 6; k++) {
                    c.globalAlpha = 0.5 - k * 0.08;
                    const sx = (nx % 4) * TILE, sy = (ny % 4) * TILE;
                    if (dx) c.drawImage(tex, (nb - 1) * 128 + sx + k, sy, 1, TILE, nx * TILE - 1 - k, ny * TILE, 1, TILE);
                    else c.drawImage(tex, (nb - 1) * 128 + sx, sy + k, TILE, 1, nx * TILE, ny * TILE - 1 - k, TILE, 1);
                    c.globalAlpha = 0.5 - k * 0.08;
                    const bx = (x % 4) * TILE, by = (y % 4) * TILE;
                    if (dx) c.drawImage(tex, (b - 1) * 128 + bx + TILE - 1 - k, by, 1, TILE, nx * TILE + k, y * TILE, 1, TILE);
                    else c.drawImage(tex, (b - 1) * 128 + bx, by + TILE - 1 - k, TILE, 1, x * TILE, ny * TILE + k, TILE, 1);
                }
                c.globalAlpha = 1;
            }
        }
        // shorelines: sand on the land side, foam on the water side
        for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
            const b = T[idx(x, y)];
            if (b === BIOME.OCEAN || b === BIOME.VOID) continue;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = x + dx, ny = y + dy;
                if (nx < 0 || ny < 0 || nx >= MAP.w || ny >= MAP.h || T[idx(nx, ny)] !== BIOME.OCEAN) continue;
                const px = x * TILE, py = y * TILE;
                c.fillStyle = 'rgba(236, 214, 150, 0.85)';
                const sand = 3, foam = 3;
                if (dx === 1) c.fillRect(px + TILE - sand, py, sand, TILE);
                if (dx === -1) c.fillRect(px, py, sand, TILE);
                if (dy === 1) c.fillRect(px, py + TILE - sand, TILE, sand);
                if (dy === -1) c.fillRect(px, py, TILE, sand);
                c.fillStyle = 'rgba(255, 255, 255, 0.35)';
                if (dx === 1) c.fillRect(px + TILE, py, foam, TILE);
                if (dx === -1) c.fillRect(px - foam, py, foam, TILE);
                if (dy === 1) c.fillRect(px, py + TILE, TILE, foam);
                if (dy === -1) c.fillRect(px, py - foam, TILE, foam);
            }
            // mountains cast a short shadow downhill
            if (b === BIOME.MOUNTAIN && y + 1 < MAP.h && T[idx(x, y + 1)] !== BIOME.MOUNTAIN) {
                const g = c.createLinearGradient(0, (y + 1) * TILE, 0, (y + 1) * TILE + 8);
                g.addColorStop(0, 'rgba(0,0,0,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                c.fillStyle = g;
                c.fillRect(x * TILE, (y + 1) * TILE, TILE, 8);
            }
        }
    }

    // ------------------------------------------------------------------ draw
    draw(ctx, G, w, h) {
        this.layout(w, h);
        this._terrain(G);
        const t = this.t;
        // the sky around the world
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#0b0c26'); sky.addColorStop(1, '#1d1440');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);
        for (let k = 0; k < 40; k++) {
            const sx = hashT(k, 1) * w, sy = hashT(k, 2) * h;
            ctx.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(t * 0.8 + k));
            ctx.fillStyle = '#fff';
            ctx.fillRect(sx, sy, 1.5, 1.5);
        }
        ctx.globalAlpha = 1;

        ctx.save();
        ctx.translate(this.ox, this.oy);
        ctx.scale(this.s, this.s);
        ctx.beginPath(); ctx.rect(0, 0, MW, MH); ctx.clip();
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(this.terrain, 0, 0);

        this._water(ctx, G, t);
        if (G.phase === 'genesis' || G.map.tiles.includes(BIOME.VOID)) this._mist(ctx, t);
        for (const [i, v] of this.flash) {
            ctx.fillStyle = `rgba(255,255,255,${v * 1.2})`;
            ctx.fillRect((i % MAP.w) * TILE, Math.floor(i / MAP.w) * TILE, TILE, TILE);
        }
        if (G.phase === 'genesis') this._genesisGrid(ctx, G, t);
        if (G.placing) this._placeable(ctx, G, t);
        if (G.chaos.lord && !G.result) this._lordPath(ctx, G, t);
        if (G.march) this._marchPath(ctx, G, t);
        this._rifts(ctx, G, t, false);
        this._objects(ctx, G, t);

        // night falls over the land, then the lights come through it
        if (this.night > 0.01) {
            ctx.fillStyle = `rgba(8, 10, 46, ${this.night * 0.56})`;
            ctx.fillRect(0, 0, MW, MH);
        }
        if (this.warm > 0.01) {
            ctx.fillStyle = `rgba(255, 190, 110, ${this.warm * 0.16})`;
            ctx.fillRect(0, 0, MW, MH);
        }
        this._lights(ctx, G, t);
        this._rifts(ctx, G, t, true);
        this._motes(ctx, G, t);
        this._goddess(ctx, G, t);
        if (this.focus) {
            const fx = (this.focus.x + 0.5) * TILE, fy = (this.focus.y + 0.5) * TILE;
            ctx.strokeStyle = `rgba(255, 233, 128, ${0.6 + 0.4 * Math.sin(t * 6)})`;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(fx, fy, 15 + Math.sin(t * 6) * 2, 0, Math.PI * 2); ctx.stroke();
        }
        this.fx.draw(ctx);
        ctx.restore();
        // a thin frame around the world
        ctx.strokeStyle = 'rgba(200, 210, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(this.ox - 0.5, this.oy - 0.5, MW * this.s + 1, MH * this.s + 1);
    }

    _water(ctx, G, t) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const T = G.map.tiles;
        for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
            if (T[idx(x, y)] !== BIOME.OCEAN) continue;
            for (let k = 0; k < 2; k++) {
                const h = hashT(x, y, k);
                const a = Math.sin(t * 1.6 + h * 40);
                if (a < 0.3) continue;
                ctx.globalAlpha = (a - 0.3) * 0.45;
                ctx.fillStyle = '#bfe6ff';
                const px = x * TILE + 4 + h * 22 + Math.sin(t * 0.7 + h * 9) * 3, py = y * TILE + 5 + hashT(y, x, k) * 22;
                ctx.fillRect(px, py, 6, 1.5);
            }
        }
        ctx.restore();
    }

    _mist(ctx, t) {
        const L = this.layer.getContext('2d');
        L.globalCompositeOperation = 'source-over';
        L.clearRect(0, 0, MW, MH);
        const ox = (t * 6) % MW, oy = (t * 2.5) % MH;
        L.globalAlpha = 0.9;
        for (const [dx, dy] of [[0, 0], [-MW, 0], [0, -MH], [-MW, -MH]]) L.drawImage(this.mist, ox + dx, oy + dy, MW, MH);
        L.globalAlpha = 0.6;
        const ox2 = MW - (t * 4) % MW;
        for (const [dx, dy] of [[0, 0], [-MW, 0]]) L.drawImage(this.mist, ox2 + dx, dy - 40, MW, MH + 80);
        L.globalAlpha = 1;
        L.globalCompositeOperation = 'destination-in';
        L.drawImage(this.mask, 0, 0);
        ctx.drawImage(this.layer, 0, 0);
    }

    _genesisGrid(ctx, G, t) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 1; x < MAP.w; x++) { ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, MH); }
        for (let y = 1; y < MAP.h; y++) { ctx.moveTo(0, y * TILE); ctx.lineTo(MW, y * TILE); }
        ctx.stroke();
        const tool = this.tool && TOOLS[this.tool];
        // features and villages show where they may go
        if (tool && tool.step === G.gstep && tool.step > 1) {
            ctx.fillStyle = 'rgba(140, 255, 170, 0.10)';
            for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) if (canPlace(G, this.tool, x, y) && !G.map.feat[idx(x, y)]) ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
        }
        if (this.hover && this.hover.x >= 0 && this.hover.y >= 0 && this.hover.x < MAP.w && this.hover.y < MAP.h) {
            const { x, y } = this.hover;
            const okay = tool && tool.step === G.gstep && canPlace(G, this.tool, x, y);
            ctx.strokeStyle = okay ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 110, 110, 0.85)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
            if (okay && tool.biome) {
                ctx.globalAlpha = 0.35 + Math.sin(t * 8) * 0.1;
                ctx.fillStyle = BIOME_COLOR[tool.biome];
                ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
                ctx.globalAlpha = 1;
            }
        }
        // the shrine is the goddess's own
        const sx = SHRINE.x * TILE, sy = SHRINE.y * TILE;
        ctx.strokeStyle = `rgba(255, 230, 128, ${0.4 + 0.2 * Math.sin(t * 3)})`;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
    }

    _placeable(ctx, G, t) {
        ctx.fillStyle = `rgba(140, 255, 170, ${0.18 + 0.08 * Math.sin(t * 5)})`;
        ctx.strokeStyle = 'rgba(180, 255, 200, 0.6)';
        ctx.lineWidth = 1;
        for (let y = 0; y < MAP.h; y++) for (let x = 0; x < MAP.w; x++) {
            if (!canSettle(G, x, y)) continue;
            ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
            ctx.strokeRect(x * TILE + 2.5, y * TILE + 2.5, TILE - 5, TILE - 5);
        }
    }

    _lordPath(ctx, G, t) {
        const L = G.chaos.lord;
        if (!L.path) return;
        ctx.save();
        ctx.setLineDash([3, 5]);
        ctx.lineDashOffset = -t * 12;
        ctx.strokeStyle = 'rgba(190, 90, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = Math.max(0, L.pi); k < L.path.length; k++) {
            const [x, y] = L.path[k];
            if (k === Math.max(0, L.pi)) ctx.moveTo((x + 0.5) * TILE, (y + 0.5) * TILE); else ctx.lineTo((x + 0.5) * TILE, (y + 0.5) * TILE);
        }
        ctx.stroke();
        ctx.restore();
    }

    _marchPath(ctx, G, t) {
        const M = G.march;
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -t * 16;
        ctx.strokeStyle = 'rgba(255, 233, 128, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let k = M.i; k < M.path.length; k++) {
            const [x, y] = M.path[k];
            if (k === M.i) ctx.moveTo((x + 0.5) * TILE, (y + 0.5) * TILE); else ctx.lineTo((x + 0.5) * TILE, (y + 0.5) * TILE);
        }
        ctx.stroke();
        ctx.restore();
    }

    _rifts(ctx, G, t, front) {
        for (const r of G.chaos.rifts) {
            const cx = (r.x + 0.5) * TILE, cy = (r.y + 0.5) * TILE;
            if (!front) {
                // a scorched tear in the ground
                ctx.fillStyle = 'rgba(20, 0, 30, 0.55)';
                ctx.beginPath(); ctx.ellipse(cx, cy + 3, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
                continue;
            }
            glow(ctx, cx, cy, 30 + Math.sin(t * 3 + r.x) * 4, 'rgba(170, 70, 255, 0.8)', 0.7);
            ctx.save();
            ctx.translate(cx, cy);
            for (let k = 0; k < 3; k++) {
                ctx.rotate(t * (1.2 + k * 0.4));
                ctx.strokeStyle = ['rgba(255,120,250,0.8)', 'rgba(160,80,255,0.9)', 'rgba(60,0,90,0.9)'][k];
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(0, 0, 11 - k * 3, 5 - k, 0, 0.3, Math.PI * 1.6);
                ctx.stroke();
            }
            ctx.fillStyle = '#12001c';
            ctx.beginPath(); ctx.ellipse(0, 0, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
    }

    _objects(ctx, G, t) {
        const list = [];
        const F = G.map.feat;
        for (let i = 0; i < F.length; i++) {
            const f = F[i];
            if (!f || f === 'village') continue;
            list.push({ y: Math.floor(i / MAP.w) + 0.9, x: i % MAP.w, f, i });
        }
        for (const v of G.villages) list.push({ y: v.y + 0.95, x: v.x, f: 'village', v });
        list.push({ y: SHRINE.y + 0.95, x: SHRINE.x, f: 'shrine' });
        if (G.chaos.fortress) list.push({ y: G.chaos.fortress.y + 0.95, x: G.chaos.fortress.x, f: 'fortress' });
        for (const q of G.quests.open) { const s = G.quests.sites[q]; if (s) list.push({ y: s.y + 0.9, x: s.x, f: 'quest', q }); }
        if (this.lord && !G.result) list.push({ y: this.lord.y + 0.99, x: this.lord.x, f: 'lord' });
        if (G.march) {
            const M = G.march;
            const a = M.path[M.i], b = M.path[Math.min(M.path.length - 1, M.i + 1)];
            const f = Math.min(1, M.f);
            list.push({ y: a[1] + (b[1] - a[1]) * f + 0.97, x: a[0] + (b[0] - a[0]) * f, f: 'party', dir: b[0] - a[0] });
        }
        list.sort((a, b) => a.y - b.y);
        for (const o of list) this._object(ctx, G, o, t);
    }

    _sprite(ctx, src, x, y, { h = null, flip = false, alpha = 1 } = {}) {
        const im = img(src);
        if (!ready(im)) return null;
        let w = im.naturalWidth, hh = im.naturalHeight;
        if (h) { w = w * h / hh; hh = h; }
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, y);
        if (flip) ctx.scale(-1, 1);
        ctx.drawImage(im, -w / 2, -hh, w, hh);
        ctx.restore();
        return { w, h: hh };
    }

    _object(ctx, G, o, t) {
        const cx = (o.x + 0.5) * TILE, by = o.y * TILE;
        const shadow = (rx = 10) => { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(cx, by - 1, rx, 3, 0, 0, Math.PI * 2); ctx.fill(); };
        switch (o.f) {
            case 'tree': shadow(12); this._sprite(ctx, ART.map('tree'), cx, by + Math.sin(t + o.i) * 0.3); break;
            case 'herb': {
                glow(ctx, cx, by - 9, 16, 'rgba(160, 255, 140, 0.7)', 0.35 + 0.2 * Math.sin(t * 2.5 + o.i));
                this._sprite(ctx, ART.map('herb'), cx, by);
                break;
            }
            case 'beast': {
                const b = G.map.tiles[o.i];
                const kinds = ['deer', 'rabbit', 'fox'];
                const kind = b === BIOME.MOUNTAIN ? 'goat' : kinds[Math.floor(hashT(o.i, 3) * 3)];
                const ph = hashT(o.i, 9) * 6.28;
                const sp = kind === 'rabbit' ? 1.1 : 0.45;
                const dx = Math.sin(t * sp + ph) * 7;
                const hop = kind === 'rabbit' ? Math.abs(Math.sin(t * 5 + ph)) * 2 : 0;
                ctx.save(); ctx.translate(dx, 0);
                shadow(7);
                this._sprite(ctx, ART.map(kind), cx, by - 2 - hop, { flip: Math.cos(t * sp + ph) < 0 });
                ctx.restore();
                break;
            }
            case 'village': {
                const v = o.v;
                shadow(14);
                this._sprite(ctx, ART.map(v.pop >= 40 ? 'town' : 'village'), cx, by);
                if (v.ward > 0) {
                    ctx.strokeStyle = `rgba(150, 220, 255, ${0.35 + 0.15 * Math.sin(t * 2)})`;
                    ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.ellipse(cx, by - 6, 18, 16, 0, Math.PI, 0); ctx.stroke();
                }
                if (G.phase === 'morning' || G.phase === 'genesis') label(ctx, String(v.pop), cx, by + 4, 6, '#fff3b0');
                break;
            }
            case 'shrine': {
                glow(ctx, cx, by - 10, 30, 'rgba(255, 220, 130, 0.8)', 0.35 + 0.1 * Math.sin(t * 2));
                this._sprite(ctx, ART.map(G.level >= 5 ? 'temple' : 'shrine'), cx, by);
                break;
            }
            case 'fortress': {
                glow(ctx, cx, by - 20, 40, 'rgba(150, 50, 255, 0.8)', 0.4 + 0.15 * Math.sin(t * 2));
                this._sprite(ctx, ART.map('fortress'), cx, by + 2);
                break;
            }
            case 'quest': {
                const Q = QUESTS[o.q];
                const pulse = 0.5 + 0.5 * Math.sin(t * 4);
                ctx.strokeStyle = `rgba(255, 225, 110, ${0.5 + pulse * 0.5})`;
                ctx.lineWidth = 2;
                ctx.beginPath(); ctx.ellipse(cx, by - 3, 13 + pulse * 2, 5, 0, 0, Math.PI * 2); ctx.stroke();
                this._sprite(ctx, ART.mon(Q.boss), cx, by - 2, { h: 26, flip: false });
                label(ctx, '!', cx + 12, by - 26 - pulse * 2, 9, '#ffe680');
                break;
            }
            case 'lord': {
                glow(ctx, cx, by - 18, 34, 'rgba(140, 40, 220, 0.9)', 0.6);
                shadow(12);
                this._sprite(ctx, ART.mon('lord1'), cx, by + Math.sin(t * 2) * 0.8, { h: 38 });
                break;
            }
            case 'party': {
                shadow(9);
                this._sprite(ctx, ART.map('party'), cx, by - Math.abs(Math.sin(t * 10)) * 1.5, { flip: o.dir > 0 });
                break;
            }
        }
    }

    _lights(ctx, G, t) {
        if (this.night < 0.02) return;
        const n = this.night;
        for (const v of G.villages) {
            const cx = (v.x + 0.5) * TILE, cy = (v.y + 0.65) * TILE;
            glow(ctx, cx, cy, 24 + v.pop * 0.12, v.fervor ? 'rgba(255, 220, 120, 1)' : 'rgba(255, 180, 80, 0.9)', n * (0.55 + 0.08 * Math.sin(t * 5 + v.id)));
        }
        G.map.feat.forEach((f, i) => {
            if (f === 'herb') glow(ctx, (i % MAP.w + 0.5) * TILE, (Math.floor(i / MAP.w) + 0.7) * TILE, 14, 'rgba(160, 255, 140, 0.8)', n * 0.5);
            if (f === 'tree') glow(ctx, (i % MAP.w + 0.5) * TILE, (Math.floor(i / MAP.w) + 0.4) * TILE, 22, 'rgba(160, 220, 255, 0.6)', n * 0.3);
        });
        const sx = (SHRINE.x + 0.5) * TILE, sy = (SHRINE.y + 0.5) * TILE;
        const ar = auraRadius(G) * TILE;
        glow(ctx, sx, sy, ar * 1.3, 'rgba(255, 220, 130, 0.55)', n * 0.6);
        ctx.save();
        ctx.globalAlpha = n * (0.3 + 0.15 * Math.sin(t * 2));
        ctx.strokeStyle = '#ffe9a0';
        ctx.setLineDash([2, 6]);
        ctx.lineDashOffset = t * 10;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx, sy, ar, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
    }

    _motes(ctx, G, t) {
        if (G.phase !== 'night' || !G.motes.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const m of G.motes) {
            const tr = this.trails.get(m.id);
            if (tr && tr.length >= 4) {
                ctx.strokeStyle = 'rgba(255, 200, 80, 0.35)';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(tr[0] * TILE, tr[1] * TILE);
                for (let k = 2; k < tr.length; k += 2) ctx.lineTo(tr[k] * TILE, tr[k + 1] * TILE);
                ctx.stroke();
            }
        }
        for (const m of G.motes) {
            const x = m.x * TILE, y = m.y * TILE;
            const tw = 0.75 + 0.25 * Math.sin(t * 9 + m.ph * 3);
            const big = m.val > 1 ? 1.3 : 1;
            const g = ctx.createRadialGradient(x, y, 0, x, y, 10 * big);
            g.addColorStop(0, `rgba(255, 250, 220, ${tw})`);
            g.addColorStop(0.3, `rgba(255, 210, 90, ${0.8 * tw})`);
            g.addColorStop(1, 'rgba(255, 170, 40, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(x - 10 * big, y - 10 * big, 20 * big, 20 * big);
            ctx.fillStyle = '#fffbe6';
            ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
        }
        ctx.restore();
    }

    _goddess(ctx, G, t) {
        const form = formFor(G.level).key;
        const x = this.god.x * TILE, y = this.god.y * TILE + Math.sin(t * 2.2) * 2.5;
        const flick = form === 'wisp' ? 0.75 + 0.25 * Math.sin(t * 13) * Math.sin(t * 7.3) : 1;
        glow(ctx, x, y - 8, form === 'deity' ? 44 : form === 'winged' ? 34 : 24, 'rgba(255, 240, 200, 0.9)', 0.55 * flick);
        if (form === 'deity') {
            // the rotating halo: a ring with orbiting lights behind her
            ctx.save();
            ctx.translate(x, y - 22);
            ctx.strokeStyle = 'rgba(255, 225, 120, 0.85)';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.ellipse(0, 0, 16, 5, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.globalCompositeOperation = 'lighter';
            for (let k = 0; k < 8; k++) {
                const a = t * 1.6 + k * Math.PI / 4;
                ctx.fillStyle = 'rgba(255, 240, 170, 0.9)';
                ctx.beginPath(); ctx.arc(Math.cos(a) * 16, Math.sin(a) * 5, 1.6, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        }
        this._sprite(ctx, ART.god(form + '-s'), x, y + 6, { alpha: flick });
        if (form === 'winged' && rnd() < 0.2) this.fx.burst(x + rr(-12, 12), y - rr(0, 20), 1, { color: '#fff3c0', speed: 6, life: 0.9, grav: 10, size: 1.3 });
        if (form === 'wisp' && rnd() < 0.3) this.fx.burst(x, y - 4, 1, { color: '#fff7d0', speed: 12, life: 0.6, grav: -10, size: 1.2 });
    }
}

// ------------------------------------------------------------------ procedural textures
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Drifting lavender mist (tiled over the void). */
function makeMist() {
    const c = canvas(MW, MH), g = c.getContext('2d');
    for (let k = 0; k < 70; k++) {
        const x = hashT(k, 11) * MW, y = hashT(k, 12) * MH, r = 30 + hashT(k, 13) * 70;
        for (const [dx, dy] of [[0, 0], [MW, 0], [-MW, 0], [0, MH], [0, -MH]]) {
            const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
            gr.addColorStop(0, `rgba(${200 + hashT(k, 14) * 40}, ${190 + hashT(k, 15) * 30}, 235, 0.16)`);
            gr.addColorStop(1, 'rgba(200, 190, 235, 0)');
            g.fillStyle = gr;
            g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
        }
    }
    return c;
}

/** The void under the mist: deep violet-grey with a faint starfield. */
function makeVoid() {
    const c = canvas(128, 128), g = c.getContext('2d');
    g.fillStyle = '#2a2540';
    g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 220; k++) {
        const x = hashT(k, 21) * 128, y = hashT(k, 22) * 128;
        g.fillStyle = `rgba(${150 + hashT(k, 23) * 80}, 140, 200, ${0.05 + hashT(k, 24) * 0.12})`;
        g.fillRect(x, y, 3 + hashT(k, 25) * 8, 3 + hashT(k, 26) * 8);
    }
    for (let k = 0; k < 24; k++) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(hashT(k, 27) * 128, hashT(k, 28) * 128, 1, 1); }
    return c;
}

/** Black volcanic glass with violet cracks, for the Chaos Lord's ground. */
function makeObsidian() {
    const c = canvas(128, 128), g = c.getContext('2d');
    g.fillStyle = '#16101f';
    g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 60; k++) {
        g.fillStyle = `rgba(${40 + hashT(k, 31) * 30}, ${30 + hashT(k, 32) * 20}, ${60 + hashT(k, 33) * 40}, 0.6)`;
        const x = hashT(k, 34) * 128, y = hashT(k, 35) * 128;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 + hashT(k, 36) * 14, y + hashT(k, 37) * 8); g.lineTo(x + hashT(k, 38) * 10, y + 10 + hashT(k, 39) * 10); g.fill();
    }
    g.strokeStyle = 'rgba(190, 90, 255, 0.7)';
    g.lineWidth = 1;
    for (let k = 0; k < 9; k++) {
        let x = hashT(k, 41) * 128, y = hashT(k, 42) * 128;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 5; s++) { x += (hashT(k, 43 + s) - 0.5) * 30; y += (hashT(k, 50 + s) - 0.5) * 30; g.lineTo(x, y); }
        g.stroke();
    }
    return c;
}
