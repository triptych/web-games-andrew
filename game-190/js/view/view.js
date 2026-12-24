// The picture. Reads G every frame and answers its events. Never changes G.
import { W, H, DAY_START, SEASON_DAYS } from '../config.js';
import { hash3 } from '../rng.js';
import { PLACE, CROPS, ITEMS, PROCESS } from '../sim/data.js';
import { GR, ground, at, xy, inside, BUILDINGS, COTTAGES, cottages, isUp, firstMurk, reserved } from '../sim/world.js';
import { focus, canPlace, canPlant, front, ripe, goal } from '../sim/game.js';
import { need, present, inSeason } from '../sim/day.js';
import { waiting } from '../sim/people.js';
import { PEOPLE } from '../sim/story/cast.js';
import { img, SPR, itemKey, known } from './assets.js';
import { Ground } from './ground.js';

const TAU = Math.PI * 2, lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const OBJ = { bush: 1.1, tuft: 0.95, stone: 1, copper: 1, cobalt: 1, crystal: 0.95, geode: 0.85, scrap: 1.05, log: 1.25, stump: 0.8 };
const PW = { statue: 1.3, scrubber2: 1.45, fence: 1.14, lamp: 0.62, bunting: 1.15, birdbath: 1.1, windchime: 0.8, sprinkler: 0.8, warmlamp: 0.8, bench: 1.15, path: 1.02, raindrone: 1, harvester: 1, sawbot: 1.15, milker: 1.1, drill: 1.05 };
const BW = { cabin: 1.12, ship: 1.06, stall: 1.12, board: 0.95, galley: 1.15, barn: 1.08, workshop: 1.15, lab: 1.1, pad: 1.1, observatory: 1.02, fountain: 1.05, dome: 1.04 };
const GLOW = { embergourd: '255,170,80', plumlantern: '200,140,255', glowkale: '150,255,190', aurorabean: '150,220,255', moonpea: '180,255,220' };
const LEAF = [['#ffd1e4', '#fff0f6'], ['#ffe9a0', '#fff6cf'], ['#ffa45c', '#e8743c'], ['#ffffff', '#e4f1ff']];

export class View {
    constructor(canvas) {
        this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.ground = new Ground();
        this.cam = { x: 40, y: 27, on: false }; this.parts = []; this.texts = []; this.air = []; this.shake = {}; this.say = {}; this.zoom = 1; this.t = 0; this.pics = 0; this.tags = true;
        this.light = document.createElement('canvas'); this.calm = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        this.resize(); const r = () => this.resize(); window.addEventListener('resize', r); window.visualViewport?.addEventListener('resize', r);
    }
    resize() {
        const vv = window.visualViewport, w = Math.max(1, Math.round(vv ? vv.width : innerWidth)), h = Math.max(1, Math.round(vv ? vv.height : innerHeight)), dpr = Math.min(window.devicePixelRatio || 1, 2);
        const T = clamp(Math.round(Math.sqrt(w * h) / 16 * this.zoom), 34, 110);
        if (w === this.w && h === this.h && dpr === this.dpr && T === this.T) return;
        Object.assign(this, { w, h, dpr, T }); const c = this.canvas; c.style.width = w + 'px'; c.style.height = h + 'px'; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
        this.light.width = Math.ceil(w / 4); this.light.height = Math.ceil(h / 4);
    }
    toWorld(cx, cy) { const r = this.canvas.getBoundingClientRect(); return { x: this.cam.x + (cx - r.left - this.w / 2) / this.T, y: this.cam.y + (cy - r.top - this.h / 2) / this.T }; }
    X(x) { return (x - this.cam.x) * this.T + this.w / 2; }
    Y(y) { return (y - this.cam.y) * this.T + this.h / 2; }

    // ------------------------------------------------------------------ drawing one thing
    /** A picture whose feet are at (x, y), w tiles wide. */
    spr(k, x, y, w, o = {}) {
        const s = SPR[k], im = s && img(k), c = this.ctx, T = this.T; if (!im) { if (o.dot) { c.fillStyle = o.dot; c.beginPath(); c.arc(this.X(x), this.Y(y) - w * T * 0.3, w * T * 0.35, 0, TAU); c.fill(); } return 0; }
        const z = w * T / s[0], h = s[1] * z; this.pics++;
        if (o.a != null) c.globalAlpha = o.a;
        if (o.flip || o.rot || o.sx || o.sy) {
            c.save(); c.translate(this.X(x), this.Y(y)); if (o.rot) c.rotate(o.rot); c.scale((o.flip ? -1 : 1) * (o.sx || 1), o.sy || 1); c.drawImage(im, -s[2] * z, -h, s[0] * z, h); c.restore();
        } else c.drawImage(im, this.X(x) - s[2] * z, this.Y(y) - h, s[0] * z, h);
        if (o.a != null) c.globalAlpha = 1;
        return h / T;
    }
    shadow(x, y, r, a = 0.2) { const c = this.ctx, T = this.T; c.fillStyle = `rgba(24,34,66,${a})`; c.beginPath(); c.ellipse(this.X(x), this.Y(y), r * T, r * T * 0.42, 0, 0, TAU); c.fill(); }
    icon(id, x, y, size) { const k = itemKey(id), im = k && img(k), c = this.ctx; if (!im) { c.font = `${size}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(ITEMS[id]?.icon || '❔', x, y); return; } const z = size / Math.max(im.width, im.height); c.drawImage(im, x - im.width * z / 2, y - im.height * z / 2, im.width * z, im.height * z); }
    bubble(x, y, draw, col = '#fffaf0') {
        const c = this.ctx, T = this.T, s = T * 0.36, X = this.X(x), Y = this.Y(y) + Math.sin(this.t * 2.6 + x) * T * 0.05;
        c.fillStyle = 'rgba(30,30,60,.22)'; c.beginPath(); c.arc(X, Y + 3, s, 0, TAU); c.fill();
        c.fillStyle = col; c.beginPath(); c.arc(X, Y, s, 0, TAU); c.fill(); c.beginPath(); c.moveTo(X - s * 0.35, Y + s * 0.8); c.lineTo(X, Y + s * 1.45); c.lineTo(X + s * 0.35, Y + s * 0.8); c.fill(); draw(X, Y, s);
    }

    // ------------------------------------------------------------------ events
    onEvents(G, ev) {
        const P = G.player;
        for (const e of ev) {
            const [x, y] = e.i != null ? xy(e.i) : [P.x - 0.5, P.y - 0.5];
            if (e.type === 'gain' && !(e.quiet && !this.near(x, y))) this.float(x + 0.5, y + 0.1, e.n > 0 ? `+${e.n}` : '', e.item);
            else if (e.type === 'hit') { this.shake[e.i] = 1; this.burst(x + 0.5, y + 0.45, e.k === 'tree' ? 5 : 6, { tree: LEAF[G.season][0], stone: '#cfc6de', copper: '#f0b070', cobalt: '#86a8e8', crystal: '#e4c1ff', geode: '#b9a4e8', scrap: '#d6c0a0', log: '#c79a6b', tuft: '#9fe0b0', bush: '#9fe0b0' }[e.k] || '#ddd', e.k === 'tree' ? 1.4 : 0.4); } else if (e.type === 'fell') this.burst(x + 0.5, y + 0.4, 14, e.k === 'tree' ? LEAF[G.season][1] : '#e8e0f0', e.k === 'tree' ? 1.6 : 0.3);
            else if (e.type === 'clean') { this.burst(x + 0.5, y + 0.6, 7, '#b9f5dc', 0.2, true); } else if (e.type === 'scrub') this.burst(x + 0.5, y + 0.6, 5, '#ffffff', 0.2);
            else if (e.type === 'water') for (const i of e.cells) { const [a, b] = xy(i); this.burst(a + 0.5, b + 0.5, 5, '#9fe6ff', 0.4); } else if (e.type === 'harvest' || e.type === 'pick') this.burst(x + 0.5, y + 0.5, 6, '#fff2a8', 0.3, true);
            else if (e.type === 'star') this.burst(x + 0.5, y + 0.3, 16, '#ffe066', 0.4, true); else if (e.type === 'plant' || e.type === 'place') this.burst(x + 0.5, y + 0.8, 5, '#c79a6b', 0.1);
            else if (e.type === 'pet' || e.type === 'milk') { const a = G.animals[e.k]; if (a) this.hearts(a.x, a.y - 0.9, e.type === 'pet' ? 3 : 2); } else if (e.type === 'folk') this.say = { k: e.k, text: e.line, t: 4 };
            else if (e.type === 'heart' || e.type === 'warm') { const p = G.people[e.who]; if (p) this.hearts(p.x, p.y - 1.4, e.type === 'heart' ? 8 : 2); } else if (e.type === 'catch') this.burst(P.x, P.y - 0.6, 10, '#bff3ff', 0.5, true);
            else if (e.type === 'cast' || e.type === 'bite') this.burst(x + 0.5, y + 0.5, 5, '#dff8ff', 0.1); else if (e.type === 'built') this.confetti(BUILDINGS[e.id]); else if (e.type === 'wed' || e.type === 'charter') this.confetti({ x: P.x - 4, y: P.y - 3, w: 8, h: 4 });
            else if (e.type === 'order' || e.type === 'goal') this.burst(P.x, P.y - 1, 10, '#ffe066', 0.4, true); else if (e.type === 'wish') this.burst(41.5, 25.6, 18, '#bfeaff', 0.6, true); else if (e.type === 'morning') this.cam.on = false;
        }
    }
    near(x, y) { return Math.abs(x - this.cam.x) * this.T < this.w * 0.6 && Math.abs(y - this.cam.y) * this.T < this.h * 0.6; }
    burst(x, y, n, col, up = 0.4, glow) { if (!this.near(x, y) || this.parts.length > 260) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 0.6 + Math.random() * 1.6; this.parts.push({ x, y: y - up * Math.random(), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 1.4, g: glow ? 0.6 : 5, l: 0.5 + Math.random() * 0.5, t: 0, col, r: 0.035 + Math.random() * 0.05, glow }); } }
    hearts(x, y, n) { for (let i = 0; i < n; i++) this.parts.push({ x: x + (Math.random() - 0.5) * 0.8, y, vx: (Math.random() - 0.5) * 0.4, vy: -0.7 - Math.random() * 0.5, g: 0, l: 1.2 + Math.random() * 0.5, t: -i * 0.09, heart: true, r: 0.2 + Math.random() * 0.14 }); }
    confetti(b) { for (let i = 0; i < 70; i++) this.parts.push({ x: b.x + Math.random() * b.w, y: b.y + Math.random() * b.h - 2, vx: (Math.random() - 0.5) * 3, vy: -2.5 - Math.random() * 3, g: 2.6, l: 2 + Math.random(), t: 0, col: ['#ffd166', '#ff8fa3', '#7fe0c3', '#9fc5ff', '#fff'][i % 5], r: 0.07 + Math.random() * 0.05, sq: true }); }
    float(x, y, text, item) { const same = this.texts.filter((q) => q.t < 0.4 && Math.abs(q.x - x) < 1 && Math.abs(q.y0 - y) < 1).length; this.texts.push({ x, y0: y, t: -same * 0.12, text, item, lift: same * 0.42 }); if (this.texts.length > 24) this.texts.shift(); }

    // ------------------------------------------------------------------ the frame
    /** o: { play: show the player and hints, dt, hint: 'E' or '' } */
    frame(G, dt, o = {}) {
        this.resize(); this.t += dt; this.pics = 0; const { ctx: c, T, cam, w, h } = this, P = G.player;
        const tx = o.play ? P.x : 40 + Math.sin(this.t * 0.05) * 9, ty = o.play ? P.y - 0.4 : 28 + Math.cos(this.t * 0.07) * 4;
        if (!cam.on) { cam.x = tx; cam.y = ty; cam.on = true; } else { const k = 1 - Math.exp(-dt * 6); cam.x = lerp(cam.x, tx, k); cam.y = lerp(cam.y, ty, k); }
        const hw = w / T / 2, hh = h / T / 2; cam.x = hw * 2 > W ? W / 2 : clamp(cam.x, hw, W - hw); cam.y = hh * 2 > H ? H / 2 : clamp(cam.y, hh, H - hh);
        c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = '#39506a'; c.fillRect(0, 0, w, h);
        const x0 = Math.max(0, Math.floor(cam.x - hw) - 1), x1 = Math.min(W - 1, Math.ceil(cam.x + hw)), y0 = Math.max(0, Math.floor(cam.y - hh) - 1), y1 = Math.min(H - 1, Math.ceil(cam.y + hh) + 3);
        this.ground.draw(c, G, T, T * this.dpr, x0, y0, x1, y1, this.X(0), this.Y(0));
        const night = this.night(G), lights = [], list = [];
        this.flat(G, x0, y0, x1, y1, list, lights, night);
        this.stand(G, x0, y0, x1, y1, list, lights, night, o);
        list.sort((a, b) => a.y - b.y); for (const e of list) e.d();
        this.fx(G, dt); if (night > 0.01 || G.weather !== 'clear') this.dark(G, night, lights);
        this.sky(G, dt, night); this.labels(G, dt, o);
    }
    night(G) { const h = G.t / 60; return h < 7 ? clamp((7 - h) / 1.5, 0, 1) * 0.55 : h < 17 ? 0 : clamp((h - 17) / 4, 0, 1); }

    flat(G, x0, y0, x1, y1, list, lights, night) {
        const c = this.ctx, T = this.T, g = ground(G.seed), t = this.t;
        // glints on the water
        c.lineCap = 'round';
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[at(x, y)] === GR.water) { const h = hash3(x, y, 3); if (h > 0.4) continue; const p = (t * 0.22 + h * 9) % 1, a = Math.sin(p * Math.PI) * 0.5; c.strokeStyle = `rgba(225,250,255,${a})`; c.lineWidth = Math.max(1.5, T * 0.035); const X = this.X(x + 0.2 + h + p * 0.3), Y = this.Y(y + 0.3 + h); c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + T * 0.16, Y - T * 0.06, X + T * 0.34, Y); c.stroke(); }
        // tilled plots: joined where they touch
        const soil = img('ground/soil');
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const s = G.soil[at(x, y)]; if (!s) continue; const X = this.X(x), Y = this.Y(y), l = G.soil[at(x - 1, y)] ? 0 : 0.05, r = G.soil[at(x + 1, y)] ? 0 : 0.05, u = G.soil[at(x, y - 1)] ? 0 : 0.05, d = G.soil[at(x, y + 1)] ? 0 : 0.05, q = (a, b) => (a && b ? T * 0.22 : 0);
            c.save(); c.beginPath(); c.roundRect(X + l * T, Y + u * T, T * (1 - l - r) + 0.7, T * (1 - u - d) + 0.7, [q(l, u), q(r, u), q(r, d), q(l, d)]);
            if (soil) { c.clip(); const z = soil.width / 3; c.drawImage(soil, (x % 3) * z, (y % 3) * z, z, z, X, Y, T + 0.7, T + 0.7); } else { c.fillStyle = '#8a5a3c'; c.fill(); }
            if (s.w) { c.fillStyle = 'rgba(38,22,46,.42)'; c.fillRect(X, Y, T + 1, T + 1); } c.restore();
        }
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const i = at(x, y), p = G.placed[i], m = G.murk[i];
            if (p && PLACE[p.k].flat) this.spr('place/path', x + 0.5, y + 1, 1.04);
            if (m) { const k = img(m > 1 ? 'nature/murk2' : 'nature/murk1'), X = this.X(x + 0.5), Y = this.Y(y + 0.55), r = T * 0.86; const gr = c.createRadialGradient(X, Y, 0, X, Y, r); gr.addColorStop(0, m > 1 ? 'rgba(44,22,58,.85)' : 'rgba(62,36,72,.66)'); gr.addColorStop(0.6, m > 1 ? 'rgba(44,22,58,.6)' : 'rgba(62,36,72,.4)'); gr.addColorStop(1, 'rgba(50,28,62,0)'); c.fillStyle = gr; c.fillRect(X - r, Y - r, r * 2, r * 2); void k; }
        }
    }

    stand(G, x0, y0, x1, y1, list, lights, night, o) {
        const c = this.ctx, T = this.T, g = ground(G.seed), t = this.t, P = G.player, add = (y, d) => list.push({ y, d });
        const lamp = (x, y, r, col = '255,205,130', a = 1) => lights.push([x, y, r, col, a]);
        const behind = (x, y, w, h) => o.play && P.y < y && P.y > y - h && Math.abs(P.x - x) < w;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const i = at(x, y), h = hash3(x, y, 12), ob = G.obj[i], p = G.placed[i], s = G.soil[i], X = x + 0.5, base = y + 0.9;
            if (g[i] === GR.cliff) { if (h < 0.4 && y < 54) add(y + 0.7, () => this.spr(`tree/${(h * 7.5 | 0) % 3}_${G.season}`, X, y + 0.8, 2 + h, { dot: '#4a7d6c' })); continue; }
            if (G.murk[i]) { if (h < 0.62) add(y + 0.85, () => this.spr(G.murk[i] > 1 ? 'nature/murk2' : 'nature/murk1', X + (h - 0.3) * 0.5, y + 0.95, G.murk[i] > 1 ? 1.25 : 0.95, { sy: 1 + Math.sin(t * 1.4 + h * 40) * 0.05, sx: 1, dot: '#3d2348' })); continue; }
            if (ob) {
                const sh = this.shake[i] || 0, rot = sh ? Math.sin(t * 46) * 0.07 * sh : 0;
                if (ob.k === 'tree') { const a = behind(X, base, 1, 2.5) ? 0.5 : null, sway = this.calm ? 0 : Math.sin(t * 0.9 + x * 0.7 + y) * 0.008; add(base, () => { this.shadow(X, base - 0.05, 0.62); this.spr(`tree/${ob.s || 0}_${G.season}`, X, base + 0.05, 2.15 + h * 0.3, { rot: rot + sway || 0.0001, flip: h > 0.5, a, dot: '#58a88c' }); }); } else if (ob.k === 'forage') add(base, () => { this.shadow(X, base - 0.08, 0.25); this.icon(ob.item, this.X(X), this.Y(base - 0.32 + Math.sin(t * 2 + h * 9) * 0.03), T * 0.6); if ((t + h * 9) % 3 < 0.5) this.twinkle(X + 0.2, base - 0.6, (t + h * 9) % 3 * 2); });
                else add(base, () => { this.shadow(X, base - 0.07, 0.42, 0.16); this.spr(ob.k === 'bush' ? (ob.b ? 'nature/berrybush' : 'nature/bush') : 'nature/' + ob.k, X, base + 0.04, OBJ[ob.k] || 1, { rot, sx: 1, flip: h > 0.5, dot: '#9d93b5' }); if (G.season === 3 && ob.k !== 'tuft') { c.fillStyle = 'rgba(255,255,255,.0)'; } });
                if (ob.k === 'crystal' || ob.k === 'geode') lamp(X, y + 0.4, 1.4, '205,160,255', 0.7);
            } else if (p) this.placed(G, p, x, y, add, lamp, night, h);
            else if (s?.c) this.crop(G, s, i, x, y, add, lamp, h);
            else if (g[i] === GR.grass && !reserved(x, y) && h < 0.4 && firstMurk(G.seed, x, y)) add(y + 0.4, () => this.spr('nature/flowers', X, y + 0.9, 0.75 + h * 0.5, { flip: h > 0.2 }));
            else if (g[i] === GR.water && h < 0.05 && y < 54) add(y + 0.4, () => this.spr('nature/reeds', X, y + 0.9, 0.9));
        }
        // buildings, sites and pegged-out plots
        const house = (b, k, f, id) => {
            const x = b.x + b.w / 2, y = b.y + b.h; if (x + b.w < x0 - 1 || x - b.w > x1 + 1 || y < y0 || b.y - 5 > y1) return;
            const wd = b.w * f, hgt = SPR[k] ? SPR[k][1] / SPR[k][0] * wd : b.h;
            add(y - 0.02, () => { c.fillStyle = 'rgba(24,34,66,.13)'; for (const q of [1, 0.9]) { c.beginPath(); c.ellipse(this.X(x), this.Y(y - 0.3), wd * T * 0.47 * q, T * 0.62 * q, 0, 0, TAU); c.fill(); } this.spr(k, x, y + 0.08, wd, { a: behind(x, y - 0.1, wd / 2, hgt) ? 0.55 : null, dot: '#f6efe2' }); });
            lamp(x, y - 0.8, b.w * 0.9, '255,200,120', 0.95); if (id === 'fountain') lamp(x, y - 1, 3, '150,230,255', 0.8);
        };
        for (const id in BUILDINGS) {
            const b = BUILDINGS[id];
            if (G.building === id) house(b, 'build/scaffold', 1.05); else if (isUp(G, id)) house(b, id === 'cabin' && G.built.hearth ? 'build/home' : 'build/' + id, id === 'cabin' && G.built.hearth ? 1.45 : BW[id], id);
            else if (b.x < x1 + 2 && b.x + b.w > x0 && b.y < y1 && b.y + b.h > y0) { c.strokeStyle = 'rgba(255,250,235,.55)'; c.lineWidth = 2; c.setLineDash([6, 7]); c.strokeRect(this.X(b.x + 0.1), this.Y(b.y + 0.1), (b.w - 0.2) * T, (b.h - 0.2) * T); c.setLineDash([]); c.fillStyle = '#a87a52'; for (const [a, d] of [[0, 0], [1, 0], [0, 1], [1, 1]]) c.fillRect(this.X(b.x + 0.1 + a * (b.w - 0.2)) - 3, this.Y(b.y + 0.1 + d * (b.h - 0.2)) - T * 0.2, 6, T * 0.26); }
        }
        for (let k = 0; k < cottages(G); k++) house(COTTAGES[k], 'build/cottage' + (k % 3), 1.18);
        if (G.weddingDay) add(29.9, () => this.spr('build/arch', 41.5, 30, 3));
        if (G.day === SEASON_DAYS) for (const [x, y] of [[36, 24], [36, 27.6], [46, 23.6], [46, 28.4], [39, 28.9], [44, 28.9]]) { add(y, () => this.spr('misc/lantern', x, y, 0.75)); lamp(x, y - 0.6, 2.4, '255,190,110'); }
        if (y1 > 40 && x0 < 60) add(45.9, () => this.spr('misc/dock', 53.6, 46.2, 2));
        add(31.9, () => this.spr('misc/campfire', 38, 32, 1.1)); lamp(38, 31.5, 3 + Math.sin(t * 9) * 0.12, '255,160,80');
        add(42.4, () => { this.spr('misc/hay', 19.6, 42.2, 1.1); this.spr('misc/hay', 20.5, 42.5, 1); });
        // everybody
        for (const w in G.people) {
            const p = G.people[w]; if (!present(G, w) || p.x < x0 - 1 || p.x > x1 + 2 || p.y < y0 - 1 || p.y > y1 + 2) continue;
            const hgt = this.body(add, w, p, w === 'pip' ? 1.3 : 1.55, G.weather === 'rain'); if (w === 'pip') lamp(p.x, p.y - 0.8, 1.6, '140,240,255', 0.8);
            if (o.play && waiting(G, w)) add(99, () => this.bubble(p.x, p.y - hgt - 0.35, (X, Y, s) => (p.met ? this.glyph('item/heart', X, Y, s * 1.3) : this.bang(X, Y, s)), p.met ? '#fff0f3' : '#fffaf0'));
        }
        G.folk.forEach((f, k) => { this.body(add, 'look' + f.look, f, 1.45); if (this.say.k === k && this.say.t > 0) add(99, () => this.speech(f.x, f.y - 1.9, this.say.text)); });
        for (const a of G.animals) {
            const f = a.moving ? (t * (a.k === 'hen' ? 7 : 3.4) | 0) % 2 : 0, wd = { cow: 1.7, hen: 0.72, fluff: 1.4 }[a.k];
            add(a.y, () => { this.shadow(a.x, a.y - 0.04, wd * 0.36); this.spr(`animal/${a.k}${f}`, a.x, a.y + 0.04, wd * (a.age < 1 ? 0.75 : 1), { flip: a.dir < 0, sy: a.moving ? 1 : 1 + Math.sin(t * 2 + a.x) * 0.012, sx: 1, dot: '#fff' }); });
            if (o.play && a.ready) add(99, () => this.bubble(a.x, a.y - wd * 0.8 - 0.35, (X, Y, s) => this.icon({ cow: 'milk', hen: 'egg', fluff: 'wool' }[a.k], X, Y, s * 1.4)));
        }
        if (o.play) { this.body(add, 'look' + G.look, P, 1.55, false, G); lamp(P.x, P.y - 0.7, 3.4, '255,225,170', 0.85); this.aim(G, add); }
    }
    glyph(k, X, Y, s) { const im = img(k); if (im) { const z = s / Math.max(im.width, im.height); this.ctx.drawImage(im, X - im.width * z / 2, Y - im.height * z / 2, im.width * z, im.height * z); } }
    bang(X, Y, s) { const c = this.ctx; c.fillStyle = '#e0703a'; c.font = `900 ${s * 1.5}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', X, Y + 1); }
    twinkle(x, y, p) { const c = this.ctx, s = Math.sin(p * Math.PI) * this.T * 0.13, X = this.X(x), Y = this.Y(y); if (s <= 0) return; c.fillStyle = '#fffbe0'; c.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? s * 0.28 : s, a = k * Math.PI / 4; c.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } c.fill(); }

    body(add, who, p, hgt, wet, G) {
        const s = SPR[`walk/${who}_s0`]; if (!s) return hgt; const per = hgt / s[1], d = p.dir === 'w' ? 'e' : p.dir, step = p.moving ? [1, 0, 2, 0][(this.t * 7.5 | 0) % 4] : 0, k = `walk/${who}_${d}${step}`, bob = p.moving && step ? 0.03 : 0;
        const busy = G && p.busy > 0.05 ? Math.sin(Math.min(1, p.busy / 0.34) * Math.PI) : 0;
        add(p.y + 0.12, () => {
            this.shadow(p.x, p.y + 0.08, 0.32);
            const fl = p.dir === 'w'; this.spr(k, p.x, p.y + 0.14 - bob, SPR[k][0] * per, { flip: fl, sy: p.moving ? 1 : 1 + Math.sin(this.t * 2.2 + p.x) * 0.01, sx: 1, rot: busy * 0.07 * (fl ? -1 : 1), dot: '#f4c9a0' });
            if (busy && !G.fish) { const v = { n: [0, -0.7], s: [0.1, 0.1], e: [0.6, -0.3], w: [-0.6, -0.3] }[p.dir], im = img('item/tool'), c = this.ctx; if (im) { c.save(); c.translate(this.X(p.x + v[0]), this.Y(p.y - 0.55 + v[1])); c.rotate((fl ? -1 : 1) * (busy * 1.5 - 0.7)); const z = this.T * 0.6 / im.width; c.drawImage(im, -im.width * z / 2, -im.height * z / 2, im.width * z, im.height * z); c.restore(); } }
            if (G?.fish) { const [fx, fy] = xy(G.fish.i), c = this.ctx, bite = G.fish.bite, bx = fx + 0.5, by = fy + 0.6 + (bite ? Math.sin(this.t * 30) * 0.06 : Math.sin(this.t * 2.5) * 0.04); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(this.X(p.x + 0.2), this.Y(p.y - 1.1)); c.quadraticCurveTo(this.X((p.x + bx) / 2), this.Y(Math.min(p.y, by) - 0.7), this.X(bx), this.Y(by - 0.2)); c.stroke(); this.spr('misc/float', bx, by, 0.32); if (bite) this.bubble(p.x, p.y - 2, (X, Y, s) => this.bang(X, Y, s), '#fff3c9'); }
        });
        return hgt;
    }
    placed(G, p, x, y, add, lamp, night, h) {
        const d = PLACE[p.k]; if (d.flat) return; const X = x + 0.5, base = y + 0.92, t = this.t, on = d.power < 0, w = PW[p.k] || 1.05;
        add(base, () => {
            this.shadow(X, base - 0.06, 0.42);
            const jig = p.left > 0 || on ? Math.sin(t * 9 + h * 20) * 0.012 : 0, hover = p.k === 'raindrone' ? 0.35 + Math.sin(t * 2 + h * 9) * 0.08 : 0;
            this.spr('place/' + p.k, X, base + 0.05 - hover, w, { sy: 1 + jig, sx: 1, dot: '#b8d8d0' });
            if (p.left > 0) { const c = this.ctx, T = this.T, k = 1 - p.left / (p.of || p.left); c.fillStyle = 'rgba(30,30,60,.5)'; c.beginPath(); c.roundRect(this.X(X) - T * 0.36, this.Y(y - 0.25), T * 0.72, T * 0.13, T * 0.06); c.fill(); c.fillStyle = '#ffd166'; c.beginPath(); c.roundRect(this.X(X) - T * 0.33, this.Y(y - 0.225), T * 0.66 * k, T * 0.08, T * 0.04); c.fill(); }
        });
        if (p.done) add(99, () => this.bubble(X, y - 0.55, (a, b, s) => this.icon(p.done, a, b, s * 1.4)));
        if ((p.k === 'scrubber' || p.k === 'scrubber2') && Math.random() < 0.05) this.parts.push({ x: X + (Math.random() - 0.5), y: y + 0.5, vx: 0, vy: -0.7, g: 0, l: 1.2, t: 0, col: '#c8f7e4', r: 0.05, glow: true });
        if (p.k === 'smelter' && p.left > 0 && Math.random() < 0.08) this.parts.push({ x: X, y: y - 0.2, vx: 0.15, vy: -0.6, g: 0, l: 1.6, t: 0, col: 'rgba(235,235,245,.6)', r: 0.12 });
        const l = d.light || { smelter: p.left > 0 ? 2.2 : 0, warmlamp: 3, statue: 1.5, windchime: 1.2, birdbath: 1.8 }[p.k] || (on ? 1.3 : 0); if (l) lamp(X, y + 0.1, l, p.k === 'smelter' ? '255,150,80' : p.k === 'birdbath' ? '160,220,255' : '255,214,140', d.light ? 1 : 0.8);
        void PROCESS;
    }
    crop(G, s, i, x, y, add, lamp, h) {
        const n = need(G, s.c), done = ripe(G, s), t = this.t, X = x + 0.5, base = y + 0.88, k = done ? `crop/${s.c}1` : s.d <= 0 ? 'crop/sprout' : s.d / n < 0.5 ? 'crop/seedling' : `crop/${s.c}0`;
        add(base, () => { this.spr(k, X, base, k === 'crop/sprout' ? 0.55 : k === 'crop/seedling' ? 0.7 : 0.98, { rot: (this.calm ? 0 : Math.sin(t * 1.6 + x + y * 0.6) * 0.03) || 0.0001, sy: done ? 1 + Math.sin(t * 3 + h * 9) * 0.025 : 1, sx: 1, dot: '#6fc28a' }); if (done && (t * 0.8 + h * 7) % 2.4 < 0.6) this.twinkle(X + 0.25, y + 0.15, (t * 0.8 + h * 7) % 2.4 / 0.6); if (!done && !inSeason(G, i, s.c)) this.zz(X, y); });
        if (GLOW[s.c] && s.d > 0) lamp(X, y + 0.4, done ? 1.6 : 0.9, GLOW[s.c], 0.9);
    }
    zz(x, y) { const c = this.ctx; c.font = `700 ${this.T * 0.24}px system-ui`; c.fillStyle = 'rgba(255,255,255,.8)'; c.textAlign = 'center'; c.fillText('z', this.X(x + 0.2), this.Y(y + 0.2 + Math.sin(this.t * 2 + x) * 0.05)); }

    /** Where the button would act, and where a seed or a machine would go. */
    aim(G, add) {
        const f = focus(G), c = this.ctx, T = this.T, held = G.held, kind = ITEMS[held]?.kind; this.focus = f;
        const box = (x, y, col, fill) => { const a = 0.08 + Math.sin(this.t * 5) * 0.02; c.lineWidth = Math.max(2, T * 0.05); c.strokeStyle = col; if (fill) { c.fillStyle = fill; c.beginPath(); c.roundRect(this.X(x + a), this.Y(y + a), T * (1 - a * 2), T * (1 - a * 2), T * 0.16); c.fill(); } c.beginPath(); c.roundRect(this.X(x + a), this.Y(y + a), T * (1 - a * 2), T * (1 - a * 2), T * 0.16); c.setLineDash([T * 0.3, T * 0.22]); c.lineDashOffset = -this.t * T * 0.2; c.stroke(); c.setLineDash([]); };
        if (kind === 'place') {
            const [x, y] = front(G); if (!inside(x, y)) return; const i = at(x, y), ok = canPlace(G, i, held), r = PLACE[held].r;
            add(-1, () => { if (r) { c.fillStyle = 'rgba(160,240,220,.16)'; c.strokeStyle = 'rgba(200,255,240,.6)'; c.lineWidth = 2; c.beginPath(); if (held.startsWith('scrubber') || held === 'milker') c.arc(this.X(x + 0.5), this.Y(y + 0.5), (r + 0.5) * T, 0, TAU); else c.roundRect(this.X(x - r), this.Y(y - r), (r * 2 + 1) * T, (r * 2 + 1) * T, T * 0.3); c.fill(); c.stroke(); } box(x, y, ok ? '#c9ffe9' : '#ff9c9c', ok ? 'rgba(180,255,220,.25)' : 'rgba(255,120,120,.25)'); });
            add(y + 0.93, () => this.spr('place/' + held, x + 0.5, y + 0.97, PW[held] || 1.05, { a: ok ? 0.75 : 0.35 })); return;
        }
        if (f?.i != null && f.kind !== 'open' && f.kind !== 'reel') { const [x, y] = xy(f.i); add(-1, () => box(x, y, f.kind === 'no' ? '#ffb0a0' : '#fff6c8', f.kind === 'plant' ? 'rgba(255,246,200,.2)' : null)); }
        void canPlant;
    }
    labels(G, dt, o) {
        const c = this.ctx, T = this.T, f = this.focus, P = G.player;
        if (this.say.t > 0) this.say.t -= dt;
        if (this.ping) { const q = this.ping, k = (q.t += dt) / 0.45; if (k > 1) this.ping = null; else { c.strokeStyle = `rgba(255,250,225,${1 - k})`; c.lineWidth = 3; c.beginPath(); c.ellipse(this.X(q.x), this.Y(q.y), T * (0.15 + k * 0.4), T * (0.09 + k * 0.24), 0, 0, TAU); c.stroke(); } }
        if (o.play && o.hint && f && !G.scene) {
            let x = P.x, y = P.y - 1.95; if (f.kind === 'talk') { const p = G.people[f.who]; x = p.x; y = p.y + 0.45; } else if (f.kind === 'animal') { const a = G.animals[f.k]; if (a) { x = a.x; y = a.y + 0.4; } } else if (f.i != null && f.kind !== 'open') { [x, y] = xy(f.i); x += 0.5; y += 1.25; }
            const text = f.kind === 'talk' ? PEOPLE[f.who].short : f.label, fs = Math.max(12, T * 0.23); c.font = `700 ${fs}px "Baloo 2", system-ui`; const tw = c.measureText(text).width, k = fs * 1.35, X = this.X(x), Y = this.Y(y), w = tw + k + fs * 1.3;
            c.fillStyle = 'rgba(36,40,72,.82)'; c.beginPath(); c.roundRect(X - w / 2, Y - k * 0.65, w, k * 1.3, k * 0.65); c.fill(); c.fillStyle = '#ffd98a'; c.beginPath(); c.roundRect(X - w / 2 + fs * 0.3, Y - k * 0.42, k * 0.84, k * 0.84, fs * 0.3); c.fill();
            c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#3a2c1c'; c.fillText(o.hint, X - w / 2 + fs * 0.3 + k * 0.42, Y + 1); c.textAlign = 'left'; c.fillStyle = '#fff'; c.fillText(text, X - w / 2 + k + fs * 0.45, Y + 1);
        }
        if (o.play && !G.scene) this.pointer(G);
        for (const q of this.texts) { q.t += dt; if (q.t < 0) continue; const k = q.t / 1.5, X = this.X(q.x), Y = this.Y(q.y0 - q.lift - (1 - (1 - Math.min(1, k * 1.6)) ** 2) * 0.8), fs = Math.max(14, T * 0.3); c.globalAlpha = clamp((1.5 - q.t) * 3, 0, 1); c.font = `800 ${fs}px "Baloo 2", system-ui`; c.textAlign = 'left'; c.textBaseline = 'middle'; const tw = c.measureText(q.text).width; c.lineJoin = 'round'; c.lineWidth = fs * 0.26; c.strokeStyle = 'rgba(46,40,80,.85)'; c.strokeText(q.text, X - tw / 2 - fs * 0.5, Y); c.fillStyle = '#fff'; c.fillText(q.text, X - tw / 2 - fs * 0.5, Y); if (q.item) this.icon(q.item, X + tw / 2 + fs * 0.25, Y, fs * 1.35); c.globalAlpha = 1; }
        this.texts = this.texts.filter((q) => q.t < 1.5);
    }
    /** A small pointer at the edge of the picture, for a goal that is somewhere: a person to meet, a door to find. */
    pointer(G) {
        const g = goal(G)?.id, P = G.people, who = g === 'talk' ? 'ines' : g === 'meet' ? ['tamsin', 'idris', 'pip'].find((w) => !P[w].met) : null, b = { sell: 'stall', order: 'board', galley: 'ship', barn: 'ship', workshop: 'ship', cow: 'barn' }[g];
        const at = who ? [P[who].x, P[who].y - 0.8] : b && isUp(G, b) && !G.building ? [BUILDINGS[b].x + BUILDINGS[b].w / 2, BUILDINGS[b].y + BUILDINGS[b].h - 1] : null; if (!at) return;
        const c = this.ctx, X = this.X(at[0]), Y = this.Y(at[1]), { w, h } = this, top = w < 560 ? 196 : 130, low = h - (w < 560 ? 210 : 120), r = 25; if (X > 0 && X < w && Y > 40 && Y < h) return;
        const x = clamp(X, r + 14, w - r - 14), y = clamp(Y, Math.min(top, h * 0.45), Math.max(low, h * 0.55)), a = Math.atan2(Y - y, X - x), k = 1 + Math.sin(this.t * 4) * 0.05;
        c.save(); c.translate(x, y); c.scale(k, k); c.fillStyle = '#ef7d57'; c.beginPath(); c.moveTo(Math.cos(a) * (r + 13), Math.sin(a) * (r + 13)); c.arc(0, 0, r + 1, a + 0.6, a - 0.6 + TAU); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(0, 0, r - 3, 0, TAU); c.fill(); c.clip();
        const im = img(who ? `face/${who}_n` : 'build/' + b); if (im) { const z = who ? 46 / im.width * 1.5 : 40 / im.width; c.drawImage(im, -im.width * z / 2, who ? -24 : -im.height * z / 2, im.width * z, im.height * z); } c.restore();
    }
    speech(x, y, text) {
        const c = this.ctx, fs = Math.max(13, this.T * 0.24); c.font = `600 ${fs}px "Baloo 2", system-ui`; const words = text.split(' '), lines = ['']; for (const w of words) { const l = lines.at(-1); if (c.measureText(l + ' ' + w).width > fs * 13 && l) lines.push(w); else lines[lines.length - 1] = l ? l + ' ' + w : w; }
        const w = Math.max(...lines.map((l) => c.measureText(l).width)) + fs * 1.4, h = lines.length * fs * 1.25 + fs * 0.8, X = clamp(this.X(x), w / 2 + 6, this.w - w / 2 - 6), Y = this.Y(y) - h;
        c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect(X - w / 2, Y, w, h, fs * 0.7); c.fill(); c.beginPath(); c.moveTo(this.X(x) - 7, Y + h - 1); c.lineTo(this.X(x), Y + h + 9); c.lineTo(this.X(x) + 7, Y + h - 1); c.fill(); c.fillStyle = '#453a52'; c.textAlign = 'center'; c.textBaseline = 'middle'; lines.forEach((l, k) => c.fillText(l, X, Y + fs * 1.05 + k * fs * 1.25));
    }
    fx(G, dt) {
        for (const i in this.shake) { this.shake[i] -= dt * 4; if (this.shake[i] <= 0) delete this.shake[i]; }
        const c = this.ctx, T = this.T;
        for (const p of this.parts) {
            p.t += dt; if (p.t < 0) continue; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; const k = 1 - p.t / p.l; if (k <= 0) continue; const X = this.X(p.x), Y = this.Y(p.y);
            c.globalAlpha = Math.min(1, k * 2); if (p.heart) this.glyph('item/heart', X, Y, p.r * T * 1.6); else { c.fillStyle = p.col; if (p.sq) { c.save(); c.translate(X, Y); c.rotate(p.t * 5 + p.x); c.fillRect(-p.r * T, -p.r * T * 0.5, p.r * T * 2, p.r * T); c.restore(); } else { c.beginPath(); c.arc(X, Y, p.r * T * (p.glow ? k + 0.3 : 1), 0, TAU); c.fill(); } }
        }
        c.globalAlpha = 1; this.parts = this.parts.filter((p) => p.t < p.l);
    }
    /** Night falls on a small picture that is then multiplied over the big one; lamps are holes in it. */
    dark(G, n, lights) {
        const L = this.light, l = L.getContext('2d'), wet = G.weather !== 'clear' ? 0.16 : 0, h = G.t / 60, dusk = h > 15 ? clamp(1 - Math.abs(h - 18.4) / 1.9, 0, 1) : clamp(1 - Math.abs(h - 6.3) / 1, 0, 1) * 0.6;
        const mix = (d, u, a) => Math.round(lerp(lerp(255, d, n), u, a)); l.globalCompositeOperation = 'source-over';
        l.fillStyle = `rgb(${Math.round(mix(74, 255, dusk * 0.5) * (1 - wet))},${Math.round(mix(88, 190, dusk * 0.5) * (1 - wet * 0.8))},${Math.round(mix(152, 160, dusk * 0.5) * (1 - wet * 0.4))})`; l.fillRect(0, 0, L.width, L.height);
        if (n > 0.08) { l.globalCompositeOperation = 'lighter'; for (const [x, y, r, col, a] of lights) { const X = this.X(x) / 4, Y = this.Y(y) / 4, R = r * this.T / 4; if (X < -R || Y < -R || X > L.width + R || Y > L.height + R) continue; const g = l.createRadialGradient(X, Y, 0, X, Y, R), k = n * a * 0.85; g.addColorStop(0, `rgba(${col},${k})`); g.addColorStop(0.45, `rgba(${col},${k * 0.45})`); g.addColorStop(1, `rgba(${col},0)`); l.fillStyle = g; l.fillRect(X - R, Y - R, R * 2, R * 2); } }
        const c = this.ctx; c.globalCompositeOperation = 'multiply'; c.imageSmoothingEnabled = true; c.drawImage(L, 0, 0, L.width * 4, L.height * 4); c.globalCompositeOperation = 'source-over';
    }
    /** Weather, petals, fireflies and the northern lights, all in screen space. */
    sky(G, dt, n) {
        const c = this.ctx, { w, h, T, air } = this, kind = G.weather === 'rain' ? 'rain' : G.weather === 'snow' ? 'snow' : n > 0.6 && G.season < 2 ? 'fly' : 'leaf';
        const want = Math.round((kind === 'rain' ? 130 : kind === 'snow' ? 110 : kind === 'fly' ? 26 : 12) * Math.min(1.3, w * h / 900000 + 0.35) * (this.calm ? 0.5 : 1));
        while (air.length < want) air.push({ x: Math.random() * w, y: Math.random() * h, s: Math.random(), k: kind });
        const dx = (this.cam.x - (this.lx ?? this.cam.x)) * T, dy = (this.cam.y - (this.ly ?? this.cam.y)) * T; this.lx = this.cam.x; this.ly = this.cam.y;
        c.lineCap = 'round';
        for (let i = air.length - 1; i >= 0; i--) {
            const a = air[i]; a.x -= dx; a.y -= dy;
            if (a.k === 'rain') { a.y += (640 + a.s * 300) * dt; a.x -= 120 * dt; c.strokeStyle = 'rgba(205,232,255,.42)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(a.x + 3, a.y - 15 - a.s * 9); c.stroke(); } else if (a.k === 'snow') { a.y += (34 + a.s * 40) * dt; a.x += Math.sin(this.t + a.s * 40) * 16 * dt; c.fillStyle = 'rgba(255,255,255,.88)'; c.beginPath(); c.arc(a.x, a.y, 1.4 + a.s * 2.4, 0, TAU); c.fill(); } else if (a.k === 'fly') { a.x += Math.sin(this.t * 0.8 + a.s * 50) * 22 * dt; a.y += Math.cos(this.t * 0.7 + a.s * 90) * 18 * dt; const b = Math.max(0, Math.sin(this.t * 1.7 + a.s * 60)); c.fillStyle = `rgba(230,255,150,${b * 0.85})`; c.beginPath(); c.arc(a.x, a.y, 2.2, 0, TAU); c.fill(); c.fillStyle = `rgba(230,255,150,${b * 0.16})`; c.beginPath(); c.arc(a.x, a.y, 8, 0, TAU); c.fill(); } else { a.y += (16 + a.s * 22) * dt; a.x += (12 + Math.sin(this.t + a.s * 30) * 20) * dt; c.save(); c.translate(a.x, a.y); c.rotate(this.t * (a.s - 0.5) * 3 + a.s * 9); c.fillStyle = LEAF[G.season][a.s > 0.5 ? 1 : 0]; c.globalAlpha = 0.85; c.beginPath(); c.ellipse(0, 0, 4 + a.s * 2, 2.4, 0, 0, TAU); c.fill(); c.restore(); }
            if (a.y > h + 24 || a.x < -30 || a.x > w + 30 || a.y < -40) { if (a.k !== kind || air.length > want) { air.splice(i, 1); continue; } a.x = Math.random() * w; a.y = a.y > h ? -10 : a.y < -40 ? h : Math.random() * h; }
        }
        if (n > 0.5 && G.season === 3 && G.weather === 'clear') { c.globalCompositeOperation = 'screen'; for (let k = 0; k < 3; k++) { const y = h * (0.05 + k * 0.07), g = c.createLinearGradient(0, y, 0, y + h * 0.32); g.addColorStop(0, 'rgba(90,255,190,0)'); g.addColorStop(0.35, `rgba(${[90, 120, 190][k]},${[255, 200, 130][k]},${[190, 255, 255][k]},${0.15 * n})`); g.addColorStop(1, 'rgba(90,160,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += w / 12) c.lineTo(x, y + Math.sin(x * 0.006 + this.t * 0.35 + k * 2) * 26); c.lineTo(w, y + h * 0.34); c.lineTo(0, y + h * 0.34); c.fill(); } c.globalCompositeOperation = 'source-over'; }
        c.globalAlpha = 1;
    }
}
export { DAY_START, CROPS, known };
