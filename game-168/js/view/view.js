// Broadside Bay — the Canvas 2D view. Reads G every frame and answers sim events with 1980s-cartoon effects:
// starburst "BOOM!" and "POW!" bubbles, smoke, splashes, coins, banners and a shaking camera. Never changes G.
//
// World units are tiles (the sim's own): a tile's centre is (x + .5, y + .5). The 16 x 9 field is fitted between the
// HUD and the crew dock (their heights come from the UI each frame), letterboxed, and drawn at device resolution.

import { COLS, ROWS } from '../config.js';
import { CREW } from '../sim/data/crew.js';
import { ENEMIES } from '../sim/data/enemies.js';
import { gridFor, placeable, tileAt } from '../sim/grid.js';
import { crewStats } from '../sim/stats.js';
import { crewById, occupied } from '../sim/battle.js';

const TAU = Math.PI * 2;
const BAKE = 64;                         // px per tile in the baked terrain
const rnd = Math.random;                 // the view may use Math.random: nothing it does reaches the sim
const pick = (a) => a[Math.floor(rnd() * a.length)];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Sprite sizes, longest side in tiles.
const BOSS_SIZE = { blackgill: 2.7, morwenna: 2.5, kraken: 2.9 };
const crewSize = (type) => (CREW[type].kind === 'ship' ? (type === 'galleon' ? 1.55 : 1.35) : type === 'cannon' ? 1.2 : 1.05);
const foeSize = (E, id) => BOSS_SIZE[id] || (E.elite ? 1.55 : 1.0 * (E.scale || 1)) * (id === 'crab' || id === 'shark' ? 1.15 : 1);

// The cartoon words. Each list is picked from at random.
const WORDS = {
    boom: ['BOOM!', 'KA-BOOM!', 'BLAM!', 'KRAKOOM!', 'BADOOM!'],
    splash: ['SPLOOSH!', 'SPLASH!', 'KER-SPLASH!', 'GLOOP!'],
    crit: ['POW!', 'WHAM!', 'THWACK!', 'KAPOW!', 'CRACK!'],
    hit: ['BANG!', 'ZING!', 'THUNK!', 'BOP!', 'WHACK!'],
    kill: ['BONK!', 'SMASH!', 'CRUNCH!', 'KER-RASH!', 'SPLAT!'],
    big: ['KA-POW!!', 'KRA-KA-BOOM!!', 'SHAZAM!!', 'KER-BLAMMO!!'],
};
const BURST_FILL = ['#ffe14d', '#ffb02e', '#ff6b4a', '#7fe7ff', '#c4ff6b', '#ff8fd0'];

function loadImg(src) {
    const im = new Image();
    im.decoding = 'async';
    im.src = src;
    return im;
}
const ready = (im) => im && im.complete && im.naturalWidth > 0;

export class View {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.insets = { top: 56, bottom: 0, right: 0, left: 0 };
        this.img = {};
        const add = (k, src) => { this.img[k] = loadImg(src); };
        for (const id of Object.keys(CREW)) add('crew-' + id, `art/crew/${id}.webp`);
        for (const id of Object.keys(ENEMIES)) if (ENEMIES[id].art) add('foe-' + id, `art/foe/${id}.webp`);
        for (const id of ['palm', 'rock', 'reef', 'wreck', 'hoard']) add('prop-' + id, `art/prop/${id}.webp`);
        for (const id of ['water', 'sand']) add('tex-' + id, `art/tex/${id}.webp`);
        for (const id of ['title', 'chart', 'port']) add('bg-' + id, `art/bg/${id}.webp`);
        this.baked = {};                 // map id -> canvas
        this.fx = [];                    // particles, in tiles
        this.texts = [];                 // floating numbers and words
        this.bursts = [];                // comic starbursts
        this.banner = null;
        this.shake = 0;
        this.shakeOn = true;
        this.burstsOn = true;
        this.burstGap = 0;               // small bursts are rationed, or a big wave is a wall of words
        this.flash = {};                 // fid/uid -> seconds of hit squash
        this.recoil = {};                // uid -> seconds since a shot
        this.sel = null;                 // { uid, mode: 'place' | 'move' } from the UI
        this.hover = null;               // tile under the pointer
        this.coachTile = null;           // { x, y }: the tile the first-battle coach points at
        this.time = 0;
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    // ------------------------------------------------------------------ layout
    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w !== this.w || h !== this.h || dpr !== this.dpr) {
            this.w = w; this.h = h; this.dpr = dpr;
            // CSS size in px, never 100vw/100vh; backing store at device pixels.
            this.canvas.style.width = w + 'px';
            this.canvas.style.height = h + 'px';
            this.canvas.width = Math.round(w * dpr);
            this.canvas.height = Math.round(h * dpr);
        }
        const m = 6;
        const { top, bottom: bot, right, left } = this.insets;
        const aw = w - left - right - m * 2, ah = Math.max(60, h - top - bot - m * 2);
        this.ts = Math.max(8, Math.min(aw / COLS, ah / ROWS));
        this.ox = Math.round(left + (w - left - right - this.ts * COLS) / 2);
        this.oy = Math.round(top + m + (ah - this.ts * ROWS) / 2);
    }

    /** Room the HUD and the dock take on each edge, in CSS px; the field fits in what is left. */
    setInsets(top, bottom, right = 0, left = 0) {
        const I = this.insets;
        if (top === I.top && bottom === I.bottom && right === I.right && left === I.left) return;
        this.insets = { top, bottom, right, left };
        this.w = 0;                      // force a re-fit
        this.resize();
    }

    /** Client px -> the tile under it, or null off the field. */
    toTile(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect();
        const x = Math.floor((clientX - r.left - this.ox) / this.ts);
        const y = Math.floor((clientY - r.top - this.oy) / this.ts);
        return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
    }
    /** Tile coords -> client px (for UI popups). */
    toClient(x, y) {
        const r = this.canvas.getBoundingClientRect();
        return { x: r.left + this.ox + x * this.ts, y: r.top + this.oy + y * this.ts };
    }

    // ------------------------------------------------------------------ the baked field
    bake(mapId) {
        const water = this.img['tex-water'], sand = this.img['tex-sand'];
        const props = ['palm', 'rock', 'reef', 'hoard'].every((k) => ready(this.img['prop-' + k]));
        const full = ready(water) && ready(sand) && props;
        const have = this.baked[mapId];
        // baked at most twice: once without the art (if it is still loading), once with it
        if (have && (have.full || !full)) return have;
        const W = COLS * BAKE, H = ROWS * BAKE;
        const cv = document.createElement('canvas');
        cv.width = W; cv.height = H;
        const g = cv.getContext('2d');
        const grid = gridFor(mapId);
        const isLand = (x, y) => { const c = tileAt(grid, x, y); return c === '.' || c === 'T' || c === '^' || c === 'H'; };

        // water
        if (ready(water)) g.drawImage(water, 0, 0, W, H);
        else { g.fillStyle = '#1f8fc4'; g.fillRect(0, 0, W, H); }

        // the sand shape: one rounded blob per land tile, merged
        const mask = document.createElement('canvas');
        mask.width = W; mask.height = H;
        const mg = mask.getContext('2d');
        mg.fillStyle = '#fff';
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            if (!isLand(x, y)) continue;
            const l = isLand(x - 1, y), r = isLand(x + 1, y), u = isLand(x, y - 1), d = isLand(x, y + 1);
            const e = 6;
            const x0 = x * BAKE - (l ? e : -2), x1 = (x + 1) * BAKE + (r ? e : -2);
            const y0 = y * BAKE - (u ? e : -2), y1 = (y + 1) * BAKE + (d ? e : -2);
            const R = 22;
            mg.beginPath();
            mg.roundRect(x0, y0, x1 - x0, y1 - y0, [(!l && !u) ? R : 0, (!r && !u) ? R : 0, (!r && !d) ? R : 0, (!l && !d) ? R : 0]);
            mg.fill();
        }
        // surf: the shape, blurred white, under the sand
        g.save();
        g.filter = 'blur(7px)';
        g.globalAlpha = 0.85;
        g.drawImage(tint(mask, '#e9fbff'), -2, 2);
        g.drawImage(tint(mask, '#e9fbff'), 3, -2);
        g.restore();
        g.save();
        g.globalAlpha = 0.35;
        g.filter = 'blur(14px)';
        g.drawImage(tint(mask, '#7fe0ff'), 0, 0);
        g.restore();
        // sand, cut to the shape
        const sl = document.createElement('canvas');
        sl.width = W; sl.height = H;
        const sg = sl.getContext('2d');
        if (ready(sand)) {
            sg.drawImage(sand, 0, 0, W, H);
            // wash the painted shells and pebbles back, so they don't read as obstacles
            sg.fillStyle = 'rgba(244, 214, 150, 0.45)';
            sg.fillRect(0, 0, W, H);
        } else { sg.fillStyle = '#f1d08a'; sg.fillRect(0, 0, W, H); }
        sg.globalCompositeOperation = 'destination-in';
        sg.drawImage(mask, 0, 0);
        g.drawImage(sl, 0, 0);
        // a cartoon ink line round the beach
        g.save();
        g.globalAlpha = 0.5;
        g.filter = 'blur(1px)';
        const edge = tint(mask, '#5a3a12');
        g.globalCompositeOperation = 'source-over';
        g.drawImage(outline(edge, 3), 0, 0);
        g.restore();

        // lanes: a dark channel on the sea, a trodden track on the sand, arrows showing the way in
        for (const lane of grid.lanes) {
            const pts = lane.path.map(([x, y]) => [(x + 0.5) * BAKE, (y + 0.5) * BAKE]);
            g.save();
            g.lineJoin = 'round'; g.lineCap = 'round';
            g.strokeStyle = lane.kind === 'sea' ? 'rgba(6, 40, 90, 0.30)' : 'rgba(120, 72, 28, 0.30)';
            g.lineWidth = BAKE * 0.7;
            poly(g, pts); g.stroke();
            g.strokeStyle = lane.kind === 'sea' ? 'rgba(255, 255, 255, 0.35)' : 'rgba(90, 50, 15, 0.45)';
            g.lineWidth = 3;
            g.setLineDash(lane.kind === 'sea' ? [10, 14] : [4, 12]);
            poly(g, pts); g.stroke();
            g.setLineDash([]);
            // chevrons every other tile
            g.fillStyle = lane.kind === 'sea' ? 'rgba(255,255,255,0.55)' : 'rgba(80,44,12,0.55)';
            for (let i = 1; i < lane.path.length - 1; i += 2) {
                const [ax, ay] = lane.path[i], [bx, by] = lane.path[i + 1];
                chevron(g, (ax + 0.5) * BAKE, (ay + 0.5) * BAKE, Math.atan2(by - ay, bx - ax), 9);
            }
            // the entry: a red skull marker on the edge
            const [sx, sy] = pts[0];
            g.fillStyle = '#d83a2e';
            g.strokeStyle = '#2a0d08'; g.lineWidth = 3;
            g.beginPath(); g.arc(sx, sy, 13, 0, TAU); g.fill(); g.stroke();
            g.fillStyle = '#fff';
            g.font = '18px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
            g.fillText('☠', sx, sy + 1);
            g.restore();
        }

        // props, back to front
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            const c = tileAt(grid, x, y);
            const k = c === 'T' ? 'palm' : c === '^' ? 'rock' : c === 'o' ? 'reef' : c === 'H' ? 'hoard' : null;
            if (!k) continue;
            const im = this.img['prop-' + k];
            const size = (k === 'palm' ? 1.45 : k === 'hoard' ? 1.9 : 1.05) * BAKE;
            const cx = (x + 0.5) * BAKE, by = (y + (k === 'reef' ? 0.8 : 0.95)) * BAKE;
            if (k === 'palm' || k === 'rock' || k === 'hoard') {
                g.fillStyle = 'rgba(40, 20, 0, 0.25)';
                g.beginPath(); g.ellipse(cx, by - 6, size * 0.34, size * 0.1, 0, 0, TAU); g.fill();
            }
            if (ready(im)) {
                const s = size / Math.max(im.naturalWidth, im.naturalHeight);
                const dw = im.naturalWidth * s, dh = im.naturalHeight * s;
                g.drawImage(im, cx - dw / 2, by - dh, dw, dh);
            } else {
                g.fillStyle = k === 'palm' ? '#2f9a3a' : k === 'hoard' ? '#c98a2a' : '#777';
                g.beginPath(); g.arc(cx, by - size / 2, size / 3, 0, TAU); g.fill();
            }
        }
        cv.full = full;
        this.baked[mapId] = cv;
        return cv;
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        const B = G.battle;
        for (const e of events) {
            switch (e.type) {
                case 'shot':
                    this.recoil[e.uid] = 0.18;
                    if (e.kind === 'ball' || e.kind === 'big' || e.kind === 'mortar') this.smoke(e.x, e.y, e.kind === 'big' ? 5 : 3);
                    else if (e.kind === 'shot') this.puff(e.x, e.y, '#fff6c0', 2);
                    break;
                case 'boom':
                    if (e.water) {
                        this.splash(e.x, e.y, 14);
                        if (rnd() < 0.35) this.word(e.x, e.y, pick(WORDS.splash), { fill: '#7fe7ff', ink: '#0d3b66', small: true });
                    } else {
                        this.explode(e.x, e.y, e.r);
                        this.kick(e.kind === 'mortar' || e.r > 1.2 ? 7 : 4);
                        this.word(e.x, e.y, pick(WORDS.boom), { big: e.n >= 3 || e.crit, force: e.n >= 3 });
                    }
                    break;
                case 'miss':
                    if (B && isSeaAt(B, e.x, e.y)) this.splash(e.x, e.y, 6); else this.puff(e.x, e.y, '#e7c98a', 4);
                    break;
                case 'hit':
                    this.flash['f' + e.fid] = 0.14;
                    if (e.crit) { this.word(e.x, e.y, pick(WORDS.crit), { force: true }); this.text(e.x, e.y - 0.4, String(e.dmg), '#ffe14d', 1.1); }
                    else if (rnd() < 0.12) this.word(e.x, e.y, pick(WORDS.hit), { small: true });
                    this.sparks(e.x, e.y, e.crit ? 10 : 4);
                    break;
                case 'kill': {
                    this.debris(e.x, e.y, e.boss ? 40 : e.elite ? 22 : 9, B && isSeaAt(B, e.x, e.y));
                    this.coins(e.x, e.y, Math.min(8, 1 + Math.round(e.gold / 3)));
                    if (e.gold) this.text(e.x, e.y - 0.5, '+' + e.gold, '#ffd23f', 0.9);
                    if (e.boss || e.elite) {
                        this.word(e.x, e.y, pick(WORDS.big), { big: true, force: true });
                        this.kick(e.boss ? 16 : 9);
                        this.explode(e.x, e.y, e.boss ? 2 : 1.2);
                    } else if (rnd() < 0.3) this.word(e.x, e.y, pick(WORDS.kill), { small: true });
                    break;
                }
                case 'blast':
                    this.explode(e.x, e.y, e.r);
                    this.word(e.x, e.y, 'KA-BLAM!', { big: true, force: true, fill: '#ff5a3c', ink: '#fff' });
                    this.kick(10);
                    break;
                case 'foeHit':
                    this.flash['u' + targetUid(B, e.tx, e.ty)] = 0.16;
                    if (e.big) { this.smoke(e.x, e.y, 3); this.line(e.x, e.y, e.tx, e.ty, '#ffcf4a'); }
                    else this.line(e.x, e.y, e.tx, e.ty, ENEMIES[e.id]?.tags.includes('magic') ? '#7ffcff' : '#fff');
                    this.sparks(e.tx, e.ty, 5);
                    if (rnd() < 0.18) this.word(e.tx, e.ty, e.id === 'mermaid' ? 'SPLOOSH!' : pick(['CLANG!', 'SHING!', 'OOF!']), { small: true, fill: '#ff8fd0' });
                    break;
                case 'broadside':
                    this.word(e.x, e.y, 'BRAKA-BOOM!', { big: true, force: true, fill: '#ff6b4a' });
                    this.smoke(e.x, e.y, 8);
                    this.kick(8);
                    break;
                case 'slam':
                    this.word(e.tx, e.ty, 'WHAM!!', { big: true, force: true, fill: '#c38bff', ink: '#fff' });
                    this.splash(e.tx, e.ty, 18);
                    this.line(e.x, e.y, e.tx, e.ty, '#b0306a', 0.35);
                    this.kick(12);
                    break;
                case 'charm':
                    this.word(e.tx, e.ty, pick(['La-la-laa~', 'Ooooh~', 'Hmm-mmm~']), { cloud: true, force: true });
                    this.hearts(e.tx, e.ty, 5);
                    break;
                case 'summon':
                    this.splash(e.x, e.y, 12);
                    this.word(e.x, e.y, e.id === 'shark' ? 'RAAAARGH!' : e.id === 'mermaid' ? 'RISE, SISTERS!' : 'YARR! BOARD \'EM!', { force: true, fill: '#ffb02e' });
                    break;
                case 'spawn':
                    if (e.boss) { this.kick(10); this.splash(e.x, e.y, 30); }
                    else if (B && isSeaAt(B, e.x, e.y)) this.splash(e.x, e.y, 4);
                    break;
                case 'leak':
                    this.word(e.x, e.y, e.boss ? 'CHOMP!!' : 'YOINK!', { big: e.boss, force: true, fill: '#ff4d6d', ink: '#fff' });
                    this.coins(e.x, e.y, 6, -1);
                    this.text(e.x, e.y - 0.6, '−' + e.n + ' ♥', '#ff4d6d', 1.2);
                    this.kick(e.boss ? 14 : 5);
                    break;
                case 'regroup':
                    this.word(e.x, e.y, 'COMING ABOUT!', { force: true, fill: '#ffb02e' });
                    break;
                case 'ko':
                    this.word(e.x, e.y, 'BONK!', { force: true, fill: '#c38bff', ink: '#fff' });
                    this.debris(e.x, e.y, 8, B && isSeaAt(B, e.x, e.y));
                    break;
                case 'revive': this.sparkle(e.x, e.y, '#9effa0'); break;
                case 'crumble': this.debris(e.x, e.y, 10, false, '#f4f1e1'); this.word(e.x, e.y, 'CLATTER!', { small: true, force: true, fill: '#e9e3c8' }); break;
                case 'rise': this.sparkle(e.x, e.y, '#7dff6b'); break;
                case 'levelup': if (e.x) { this.word(e.x, e.y, 'LEVEL UP!', { force: true, fill: '#ffe14d', star: true }); this.sparkle(e.x, e.y, '#ffe14d'); } break;
                case 'place': if (e.kind === 'ship') this.splash(e.x, e.y, 10); else this.puff(e.x, e.y, '#e7c98a', 8); break;
                case 'arrive': this.puff(e.x, e.y, '#e7c98a', 3); break;
                case 'wave':
                    this.banner = { text: e.boss ? 'BOSS AHOY!' : `WAVE ${e.n}!`, sub: e.boss ? bossName(B) : `of ${e.of}`, t: 0, life: 2.0, color: e.boss ? '#ff4d6d' : '#ffe14d' };
                    break;
                case 'waveClear':
                    this.banner = { text: 'WAVE CLEARED!', sub: 'Call the next one early for bonus doubloons', t: 0, life: 2.2, color: '#c4ff6b' };
                    break;
                case 'early': this.text(COLS / 2, ROWS / 2, `+${e.gold} doubloons`, '#ffd23f', 1.6, true); break;
                case 'battleWon':
                    this.banner = { text: 'VICTORY!', sub: `${e.kills} sunk · ${e.gold} doubloons`, t: 0, life: 99, color: '#ffe14d', big: true };
                    for (let i = 0; i < 6; i++) this.word(1 + rnd() * (COLS - 2), 1 + rnd() * (ROWS - 2), pick(['HOORAY!', 'YO HO HO!', 'HUZZAH!', 'ARRR!']), { force: true });
                    break;
                case 'battleLost':
                    this.banner = { text: 'PLUNDERED!', sub: 'The hoard is gone', t: 0, life: 99, color: '#ff4d6d', big: true };
                    this.kick(16);
                    break;
                case 'battleStart': this.banner = null; this.fx.length = 0; this.texts.length = 0; this.bursts.length = 0; break;
                default: break;
            }
        }
    }

    // ------------------------------------------------------------------ effect makers
    kick(n) { if (this.shakeOn) this.shake = Math.min(18, this.shake + n); }
    part(p) { if (this.fx.length < 420) this.fx.push(p); }
    smoke(x, y, n) {
        for (let i = 0; i < n; i++) this.part({ k: 'smoke', x: x + (rnd() - 0.5) * 0.3, y: y + (rnd() - 0.5) * 0.3, vx: (rnd() - 0.5) * 0.6, vy: -0.3 - rnd() * 0.4, t: 0, life: 0.7 + rnd() * 0.5, r: 0.12 + rnd() * 0.1, c: rnd() < 0.5 ? '#e8e2d6' : '#bdb6aa' });
    }
    puff(x, y, c, n) {
        for (let i = 0; i < n; i++) this.part({ k: 'smoke', x, y, vx: (rnd() - 0.5) * 1.4, vy: (rnd() - 0.5) * 1.0, t: 0, life: 0.35 + rnd() * 0.3, r: 0.06 + rnd() * 0.06, c });
    }
    splash(x, y, n) {
        for (let i = 0; i < n; i++) {
            const a = rnd() * TAU, s = 0.8 + rnd() * 2.2;
            this.part({ k: 'drop', x, y, vx: Math.cos(a) * s * 0.6, vy: -1.5 - rnd() * 2.5, z: 0, t: 0, life: 0.5 + rnd() * 0.35, r: 0.04 + rnd() * 0.05, c: rnd() < 0.5 ? '#ffffff' : '#9fe6ff' });
        }
        this.part({ k: 'ring', x, y, t: 0, life: 0.6, r: 0.5 });
    }
    sparks(x, y, n) {
        for (let i = 0; i < n; i++) {
            const a = rnd() * TAU, s = 2 + rnd() * 3;
            this.part({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, life: 0.18 + rnd() * 0.15, c: rnd() < 0.5 ? '#fff6a0' : '#ffb02e' });
        }
    }
    explode(x, y, r) {
        this.part({ k: 'flash', x, y, t: 0, life: 0.22, r: r * 1.1 });
        for (let i = 0; i < 10 + r * 8; i++) {
            const a = rnd() * TAU, d = rnd() * r * 0.6;
            this.part({ k: 'fire', x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * 0.8, vy: Math.sin(a) * 0.8 - 0.4, t: 0, life: 0.4 + rnd() * 0.4, r: 0.15 + rnd() * 0.2 * r });
        }
        this.smoke(x, y, 6 + Math.round(r * 4));
        this.sparks(x, y, 10);
    }
    debris(x, y, n, sea, color) {
        for (let i = 0; i < n; i++) {
            const a = rnd() * TAU, s = 1 + rnd() * 2.5;
            this.part({ k: 'chip', x, y, vx: Math.cos(a) * s, vy: -2 - rnd() * 2.5, z: 0, t: 0, life: 0.7 + rnd() * 0.4, r: 0.05 + rnd() * 0.06, rot: rnd() * TAU, vr: (rnd() - 0.5) * 18, c: color || pick(['#8a5a2b', '#5e3a17', '#b37a3c', '#2b2b2b']) });
        }
        if (sea) this.splash(x, y, Math.round(n / 2));
    }
    coins(x, y, n, dir = 1) {
        for (let i = 0; i < n; i++) this.part({ k: 'coin', x: x + (rnd() - 0.5) * 0.4, y, vx: (rnd() - 0.5) * 1.4, vy: -2.5 - rnd() * 1.5, z: 0, t: 0, life: 0.8 + rnd() * 0.3, r: 0.07, dir });
    }
    hearts(x, y, n) {
        for (let i = 0; i < n; i++) this.part({ k: 'heart', x: x + (rnd() - 0.5) * 0.6, y, vx: (rnd() - 0.5) * 0.4, vy: -0.6 - rnd() * 0.5, t: 0, life: 1.2 + rnd() * 0.4, r: 0.14 });
    }
    sparkle(x, y, c) {
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * TAU;
            this.part({ k: 'spark', x, y, vx: Math.cos(a) * 2.2, vy: Math.sin(a) * 2.2, t: 0, life: 0.45, c });
        }
    }
    line(x, y, tx, ty, c, w = 0.12) { this.part({ k: 'line', x, y, tx, ty, t: 0, life: 0.18, c, w }); }
    text(x, y, s, c, size = 1, fixed = false) { if (this.texts.length < 40) this.texts.push({ x, y, s, c, t: 0, life: 1.0, size, fixed }); }
    /** A comic starburst word. force: always shown; otherwise rationed. */
    word(x, y, s, o = {}) {
        if (!this.burstsOn && !o.force) return;
        if (!o.force) { if (this.burstGap > 0) return; this.burstGap = 0.3; }
        // several powder monkeys going up at once (or a big shot sinking two foes) must read as one KA-BLAM!,
        // not a stack: a young burst nearby with the same word is enough, and a different one moves aside
        let bx = x, by = y;
        for (const b of this.bursts) {
            if (b.t > 0.45 || Math.hypot(b.x - bx, b.y - (by - 0.5)) > 1.1) continue;
            if (b.s === s) { b.t = Math.min(b.t, 0.1); return; }
            by = b.y - 0.75 + 0.5;
            bx += bx > COLS / 2 ? -0.6 : 0.6;
        }
        x = bx; y = by;
        if (this.bursts.length >= 9) this.bursts.shift();
        const spikes = o.cloud ? 9 : 11 + Math.floor(rnd() * 5);
        const jag = [];
        for (let i = 0; i < spikes * 2; i++) jag.push(0.78 + rnd() * 0.32);
        this.bursts.push({
            x: clamp(x + (rnd() - 0.5) * 0.4, 1, COLS - 1), y: clamp(y - 0.5, 0.8, ROWS - 0.6), s, t: 0,
            life: o.big ? 1.25 : o.small ? 0.7 : 0.95, size: o.big ? 1.35 : o.small ? 0.7 : 0.95,
            rot: (rnd() - 0.5) * 0.5, fill: o.fill || pick(BURST_FILL), ink: o.ink || '#d1121b', jag, cloud: !!o.cloud, star: !!o.star,
        });
    }

    // ------------------------------------------------------------------ frame
    frame(G, dt, time, scr) {
        this.resize();
        this.time = time;
        const { ctx } = this;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        const B = G && G.battle;
        const showField = B && (scr === 'battle' || scr === 'reward' || scr === 'over' || scr === 'end');
        if (!showField) {
            const bg = scr === 'title' || scr === 'won' ? 'bg-title' : scr === 'port' ? 'bg-port' : 'bg-chart';
            this.drawBg(this.img[bg], time, scr === 'title');
            return;
        }
        this.burstGap = Math.max(0, this.burstGap - dt);
        this.shake = Math.max(0, this.shake - dt * 30);
        ctx.fillStyle = '#0b2f4a';
        ctx.fillRect(0, 0, this.w, this.h);
        const sx = this.shake ? (rnd() - 0.5) * this.shake : 0, sy = this.shake ? (rnd() - 0.5) * this.shake : 0;
        ctx.save();
        ctx.translate(this.ox + sx, this.oy + sy);
        const s = this.ts;

        // the field and its frame
        ctx.fillStyle = '#2a170a';
        ctx.beginPath(); ctx.roundRect(-6, -6, COLS * s + 12, ROWS * s + 12, 10); ctx.fill();
        ctx.drawImage(this.bake(B.map), 0, 0, COLS * s, ROWS * s);
        this.drawWaterGlints(B, time);
        this.drawSelection(G, B);
        this.drawCoach();

        // everything that stands on the field, back to front
        const items = [];
        for (const u of B.units) items.push({ y: u.y, u });
        for (const f of B.foes) items.push({ y: f.y + (ENEMIES[f.id].boss ? 0.6 : 0), f });
        items.sort((a, b) => a.y - b.y);
        for (const it of items) { if (it.u) this.drawUnit(G, B, it.u, time); else this.drawFoe(B, it.f, time); }
        this.drawShots(G, B);
        this.stepFx(dt);
        this.drawFx();
        this.drawBursts(dt);
        this.drawBossBar(B);
        ctx.restore();
        this.drawBanner(dt);
        for (const k in this.flash) { this.flash[k] -= dt; if (this.flash[k] <= 0) delete this.flash[k]; }
        for (const k in this.recoil) { this.recoil[k] -= dt; if (this.recoil[k] <= 0) delete this.recoil[k]; }
    }

    drawBg(im, time, drift) {
        const { ctx, w, h } = this;
        ctx.fillStyle = '#0b2f4a';
        ctx.fillRect(0, 0, w, h);
        if (!ready(im)) return;
        const z = drift ? 1.06 + Math.sin(time * 0.05) * 0.04 : 1.02;
        const sc = Math.max(w / im.naturalWidth, h / im.naturalHeight) * z;
        const dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
        const dx = (w - dw) / 2 + (drift ? Math.sin(time * 0.07) * 14 : 0), dy = (h - dh) / 2;
        ctx.drawImage(im, dx, dy, dw, dh);
    }

    drawWaterGlints(B, time) {
        const { ctx } = this, s = this.ts;
        const grid = gridFor(B.map);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = Math.max(1, s * 0.035);
        ctx.lineCap = 'round';
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            if (tileAt(grid, x, y) !== '~') continue;
            const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
            if (h % 3) continue;
            const ph = (h % 1000) / 1000;
            const k = (time * 0.35 + ph) % 1;
            const a = Math.sin(k * Math.PI);
            ctx.globalAlpha = a * 0.7;
            const cx = (x + 0.2 + ph * 0.6) * s, cy = (y + 0.3 + ((h >> 8) % 100) / 200) * s;
            ctx.beginPath();
            ctx.arc(cx, cy, s * 0.13, Math.PI * 1.15, Math.PI * 1.85);
            ctx.arc(cx + s * 0.22, cy, s * 0.13, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
        }
        ctx.restore();
    }

    /** The coach's suggested tile: a pulsing gold ring with a star, and an arrow bobbing over it. */
    drawCoach() {
        const t = this.coachTile;
        if (!t) return;
        const { ctx } = this, s = this.ts;
        const cx = (t.x + 0.5) * s, cy = (t.y + 0.5) * s;
        const k = (this.time * 1.4) % 1;
        ctx.save();
        ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = Math.max(2, s * 0.09);
        ctx.fillStyle = 'rgba(255, 225, 77, 0.35)';
        ctx.beginPath(); ctx.roundRect(t.x * s + 2, t.y * s + 2, s - 4, s - 4, s * 0.2); ctx.fill(); ctx.stroke();
        ctx.globalAlpha = 1 - k;
        ctx.lineWidth = Math.max(1.5, s * 0.05);
        ctx.beginPath(); ctx.arc(cx, cy, s * (0.5 + k * 0.6), 0, TAU); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.font = `${Math.round(s * 0.55)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#120a03'; ctx.lineWidth = Math.max(1.5, s * 0.05);
        ctx.strokeText('★', cx, cy + s * 0.02);
        ctx.fillText('★', cx, cy + s * 0.02);
        // the arrow: points down at the tile from above, or up from below on the top row
        const up = t.y === 0;
        const bob = Math.sin(this.time * 6) * s * 0.12;
        const ay = up ? cy + s * (0.95) + bob : cy - s * (0.95) + bob;
        const d = up ? -1 : 1;
        ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#120a03'; ctx.lineWidth = Math.max(2, s * 0.07); ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, ay + d * s * 0.35);
        ctx.lineTo(cx - s * 0.32, ay - d * s * 0.02); ctx.lineTo(cx - s * 0.12, ay - d * s * 0.02);
        ctx.lineTo(cx - s * 0.12, ay - d * s * 0.4); ctx.lineTo(cx + s * 0.12, ay - d * s * 0.4);
        ctx.lineTo(cx + s * 0.12, ay - d * s * 0.02); ctx.lineTo(cx + s * 0.32, ay - d * s * 0.02);
        ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.restore();
    }

    /** The UI's selection: legal tiles to place or move onto, and the range ring. */
    drawSelection(G, B) {
        const sel = this.sel;
        if (!sel) return;
        const c = crewById(G, sel.uid);
        if (!c) return;
        const { ctx } = this, s = this.ts;
        const st = crewStats(G, c);
        const grid = gridFor(B.map);
        const u = B.units.find((v) => v.uid === sel.uid);
        ctx.save();
        const pulse = 0.5 + Math.sin(this.time * 5) * 0.2;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
            if (!placeable(grid, st.kind, x, y) || occupied(B, x, y, sel.uid)) continue;
            ctx.fillStyle = `rgba(120, 255, 140, ${0.16 * pulse + 0.08})`;
            ctx.strokeStyle = 'rgba(30, 120, 40, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.roundRect(x * s + 3, y * s + 3, s - 6, s - 6, s * 0.18); ctx.fill(); ctx.stroke();
        }
        // range ring: at the hovered tile if it's legal, else where the unit stands
        let rx = null, ry = null;
        const hv = this.hover;
        if (hv && placeable(grid, st.kind, hv.x, hv.y) && !occupied(B, hv.x, hv.y, sel.uid)) { rx = hv.x + 0.5; ry = hv.y + 0.5; }
        else if (u) { rx = u.x; ry = u.y; }
        if (rx !== null) {
            ctx.fillStyle = 'rgba(255, 230, 90, 0.12)';
            ctx.strokeStyle = 'rgba(255, 220, 60, 0.95)';
            ctx.setLineDash([s * 0.18, s * 0.12]);
            ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.arc(rx * s, ry * s, st.range * s, 0, TAU); ctx.fill(); ctx.stroke();
            if (st.minRange) { ctx.strokeStyle = 'rgba(255, 90, 60, 0.9)'; ctx.beginPath(); ctx.arc(rx * s, ry * s, st.minRange * s, 0, TAU); ctx.stroke(); }
            ctx.setLineDash([]);
            if (hv && rx === hv.x + 0.5) {
                ctx.globalAlpha = 0.55;
                this.sprite('crew-' + c.type, rx, ry, crewSize(c.type), 1, 0);
            }
        }
        ctx.restore();
    }

    sprite(key, x, y, size, face, rot = 0, sqx = 1, sqy = 1, anchorBottom = false) {
        const { ctx } = this, s = this.ts;
        const im = this.img[key];
        if (!ready(im)) {
            ctx.fillStyle = key.startsWith('crew') ? '#4ab0ff' : '#ff6b4a';
            ctx.beginPath(); ctx.arc(x * s, y * s, size * s * 0.35, 0, TAU); ctx.fill();
            return;
        }
        const sc = (size * s) / Math.max(im.naturalWidth, im.naturalHeight);
        const dw = im.naturalWidth * sc * sqx, dh = im.naturalHeight * sc * sqy;
        ctx.save();
        ctx.translate(x * s, y * s);
        if (rot) ctx.rotate(rot);
        if (face < 0) ctx.scale(-1, 1);
        ctx.drawImage(im, -dw / 2, anchorBottom ? -dh : -dh / 2, dw, dh);
        ctx.restore();
    }

    drawUnit(G, B, u, time) {
        const { ctx } = this, s = this.ts;
        const c = crewById(G, u.uid);
        if (!c) return;
        const T = CREW[c.type];
        const st = crewStats(G, c);
        const ship = T.kind === 'ship';
        const moving = u.path.length > 0;
        const size = crewSize(c.type);
        let x = u.x, y = u.y, rot = 0, sqx = 1, sqy = 1;
        if (ship) { y += Math.sin(time * 2.2 + u.uid) * 0.035; rot = Math.sin(time * 1.7 + u.uid) * 0.04; }
        else if (moving) { y -= Math.abs(Math.sin(time * (T.walk === 'roll' ? 6 : 11))) * 0.1; if (T.walk === 'roll') rot = Math.sin(time * 8) * 0.03; }
        const rc = this.recoil[u.uid];
        if (rc) { sqx = 1 + rc * 0.9; sqy = 1 - rc * 0.6; x -= u.face * rc * 0.4; }
        const fl = this.flash['u' + u.uid];
        if (fl) x += Math.sin(fl * 90) * 0.05;
        // ground
        ctx.save();
        if (ship) {
            ctx.strokeStyle = 'rgba(255,255,255,0.6)';
            ctx.lineWidth = Math.max(1, s * 0.04);
            const k = (time * 0.8 + u.uid * 0.3) % 1;
            ctx.globalAlpha = 1 - k;
            ctx.beginPath(); ctx.ellipse(u.x * s, (u.y + 0.3) * s, s * (0.45 + k * 0.25), s * (0.14 + k * 0.08), 0, 0, TAU); ctx.stroke();
        } else {
            ctx.fillStyle = 'rgba(40,20,0,0.28)';
            ctx.beginPath(); ctx.ellipse(u.x * s, (u.y + 0.38) * s, s * 0.34, s * 0.1, 0, 0, TAU); ctx.fill();
        }
        ctx.restore();
        ctx.save();
        if (u.ko) { ctx.globalAlpha = 0.45; rot = ship ? 0.5 : 1.3; }
        if (this.sel && this.sel.uid === u.uid) {
            ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(u.x * s, (u.y + 0.32) * s, s * 0.5, s * 0.17, 0, 0, TAU); ctx.stroke();
        }
        this.sprite('crew-' + c.type, x, y - (ship ? 0.05 : 0.08), size, u.face, rot, sqx, sqy);
        ctx.restore();
        // status
        const top = (y - size * 0.5 - 0.05) * s;
        if (u.ko) this.orbit(u.x, y - size * 0.45, '💫', time);
        else if (u.charm > 0) this.orbit(u.x, y - size * 0.45, '💗', time);
        else if (u.stun > 0) this.orbit(u.x, y - size * 0.45, '⭐', time);
        if (!u.ko && u.hp < st.hp) this.bar(u.x, top / s - 0.05, 0.8, u.hp / st.hp, '#5fe36a');
        // level badge, and a bouncing "!" when a perk is waiting
        const bx = (u.x - size * 0.42) * s, by = top + s * 0.1;
        ctx.save();
        ctx.fillStyle = '#1b2440'; ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 2;
        const br = Math.max(7, s * 0.16);
        ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.round(br * 1.25)}px Bangers, Impact, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(c.lv), bx, by + 1);
        if (c.offer) {
            const ex = (u.x + size * 0.4) * s, ey = top - Math.abs(Math.sin(time * 6)) * s * 0.15;
            ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = '#7a2a00';
            ctx.beginPath(); ctx.arc(ex, ey, br * 1.1, 0, TAU); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#7a2a00';
            ctx.fillText('!', ex, ey + 1);
        }
        ctx.restore();
    }

    orbit(x, y, ch, time) {
        const { ctx } = this, s = this.ts;
        ctx.save();
        ctx.font = `${Math.round(s * 0.28)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let i = 0; i < 3; i++) {
            const a = time * 4 + (i * TAU) / 3;
            ctx.fillText(ch, (x + Math.cos(a) * 0.32) * s, (y + Math.sin(a) * 0.1) * s);
        }
        ctx.restore();
    }

    bar(x, y, w, k, color) {
        const { ctx } = this, s = this.ts;
        const bw = w * s, bh = Math.max(4, s * 0.09);
        ctx.fillStyle = '#1a0c06';
        ctx.fillRect(x * s - bw / 2 - 1, y * s - 1, bw + 2, bh + 2);
        ctx.fillStyle = '#5a1d1d';
        ctx.fillRect(x * s - bw / 2, y * s, bw, bh);
        ctx.fillStyle = k > 0.35 ? color : '#ff5a3c';
        ctx.fillRect(x * s - bw / 2, y * s, bw * clamp(k, 0, 1), bh);
    }

    drawFoe(B, f, time) {
        const { ctx } = this, s = this.ts;
        const E = ENEMIES[f.id];
        const sea = E.move === 'sea';
        const size = foeSize(E, f.id);
        let x = f.x, y = f.y, rot = 0, sqx = 1, sqy = 1;
        if (sea) { y += Math.sin(time * 2.4 + f.fid) * 0.04; rot = Math.sin(time * 1.9 + f.fid) * 0.05; }
        else { rot = Math.sin(time * 10 + f.fid) * 0.07; y -= Math.abs(Math.sin(time * 10 + f.fid)) * 0.05; }
        if (f.id === 'crab') rot = Math.sin(time * 14 + f.fid) * 0.05;
        const fl = this.flash['f' + f.fid];
        if (fl) { sqx = 1.12; sqy = 0.9; x += (rnd() - 0.5) * 0.06; }
        ctx.save();
        if (f.down > 0) { ctx.globalAlpha = 0.8; sqy = 0.35; sqx = 1.2; }
        if (f.phased) ctx.globalAlpha = 0.28 + Math.sin(time * 12) * 0.08;
        if (!sea) {
            ctx.fillStyle = 'rgba(40,20,0,0.28)';
            ctx.beginPath(); ctx.ellipse(f.x * s, (f.y + 0.36) * s, s * size * 0.32, s * 0.1, 0, 0, TAU); ctx.fill();
        } else if (!E.boss) {
            ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = Math.max(1, s * 0.035);
            ctx.beginPath(); ctx.ellipse(f.x * s, (f.y + 0.28) * s, s * size * 0.4, s * 0.12, 0, 0, TAU); ctx.stroke();
        }
        const key = 'foe-' + (E.sprite || f.id);
        // art faces left; flip when sailing right
        this.sprite(key, x, y - (sea ? 0 : 0.12), size, -f.face, rot, sqx, sqy);
        ctx.restore();
        if (f.slowT > 0) {
            ctx.save(); ctx.strokeStyle = 'rgba(120, 200, 255, 0.85)'; ctx.lineWidth = 2; ctx.setLineDash([3, 3]);
            ctx.beginPath(); ctx.ellipse(f.x * s, (f.y + 0.25) * s, s * size * 0.42, s * 0.14, 0, 0, TAU); ctx.stroke(); ctx.restore();
        }
        if (f.burnT > 0 && rnd() < 0.5) this.part({ k: 'fire', x: f.x + (rnd() - 0.5) * 0.4, y: f.y - 0.1, vx: 0, vy: -1, t: 0, life: 0.35, r: 0.1 });
        if (E.charm && rnd() < 0.05) this.part({ k: 'note', x: f.x + (rnd() - 0.5) * 0.5, y: f.y - 0.4, vx: (rnd() - 0.5) * 0.4, vy: -0.6, t: 0, life: 1.2, r: 0.2 });
        if (!E.boss && f.hp < f.hpMax && f.down <= 0) this.bar(f.x, f.y - size * 0.55 - 0.08, E.elite ? 1.1 : 0.7, f.hp / f.hpMax, '#ffb02e');
    }

    drawShots(G, B) {
        const { ctx } = this, s = this.ts;
        ctx.save();
        for (const sh of B.shots) {
            const dx = sh.px - sh.x, dy = sh.py - sh.y, l = Math.hypot(dx, dy) || 1;
            const ux = dx / l, uy = dy / l;
            if (sh.kind === 'mortar') {
                const z = sh.z || 0;
                ctx.fillStyle = 'rgba(0,0,0,0.25)';
                ctx.beginPath(); ctx.ellipse(sh.x * s, sh.y * s, s * 0.12, s * 0.05, 0, 0, TAU); ctx.fill();
                ball(ctx, sh.x * s, (sh.y - z) * s, s * 0.14);
                ctx.fillStyle = rnd() < 0.5 ? '#ffe14d' : '#ff6b4a';
                ctx.beginPath(); ctx.arc((sh.x - 0.08) * s, (sh.y - z - 0.14) * s, s * 0.04, 0, TAU); ctx.fill();
            } else if (sh.kind === 'ball' || sh.kind === 'big') {
                const r = s * (sh.kind === 'big' ? 0.13 : 0.085);
                ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = r;
                ctx.lineCap = 'round';
                ctx.beginPath(); ctx.moveTo(sh.x * s, sh.y * s); ctx.lineTo((sh.x - ux * 0.35) * s, (sh.y - uy * 0.35) * s); ctx.stroke();
                ball(ctx, sh.x * s, sh.y * s, r);
            } else if (sh.kind === 'shot') {
                ctx.strokeStyle = '#fff6a0'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.lineCap = 'round';
                ctx.beginPath(); ctx.moveTo(sh.x * s, sh.y * s); ctx.lineTo((sh.x - ux * 0.4) * s, (sh.y - uy * 0.4) * s); ctx.stroke();
            } else if (sh.kind === 'harpoon') {
                const u = B.units.find((v) => v.uid === sh.from);
                if (u) {
                    ctx.strokeStyle = '#d9c9a0'; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.moveTo(u.x * s, u.y * s);
                    ctx.quadraticCurveTo(((u.x + sh.x) / 2) * s, ((u.y + sh.y) / 2 + 0.2) * s, sh.x * s, sh.y * s); ctx.stroke();
                }
                ctx.save(); ctx.translate(sh.x * s, sh.y * s); ctx.rotate(Math.atan2(uy, ux));
                ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = Math.max(2, s * 0.05);
                ctx.beginPath(); ctx.moveTo(-s * 0.45, 0); ctx.lineTo(0, 0); ctx.stroke();
                ctx.fillStyle = '#cfd6dd'; ctx.strokeStyle = '#222'; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.moveTo(s * 0.14, 0); ctx.lineTo(-s * 0.04, -s * 0.07); ctx.lineTo(-s * 0.04, s * 0.07); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.restore();
            } else if (sh.kind === 'bottle') {
                ctx.save(); ctx.translate(sh.x * s, sh.y * s); ctx.rotate(sh.t * 18);
                ctx.fillStyle = '#3fae5a'; ctx.strokeStyle = '#123'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.roundRect(-s * 0.06, -s * 0.12, s * 0.12, s * 0.24, s * 0.04); ctx.fill(); ctx.stroke();
                ctx.restore();
            }
        }
        ctx.restore();
    }

    stepFx(dt) {
        for (let i = this.fx.length - 1; i >= 0; i--) {
            const p = this.fx[i];
            p.t += dt;
            if (p.t >= p.life) { this.fx.splice(i, 1); continue; }
            if (p.vx !== undefined) {
                p.x += p.vx * dt;
                if (p.z !== undefined) { p.z += p.vy * dt; p.vy += 9 * dt; if (p.z > 0) { p.z = 0; p.vy *= -0.3; p.vx *= 0.6; } }
                else p.y += p.vy * dt;
                if (p.k === 'smoke') { p.vx *= 0.96; p.vy *= 0.96; }
            }
            if (p.rot !== undefined) p.rot += p.vr * dt;
        }
        for (let i = this.texts.length - 1; i >= 0; i--) {
            const t = this.texts[i];
            t.t += dt;
            if (!t.fixed) t.y -= dt * 0.8;
            if (t.t >= t.life) this.texts.splice(i, 1);
        }
    }

    drawFx() {
        const { ctx } = this, s = this.ts;
        ctx.save();
        for (const p of this.fx) {
            const k = p.t / p.life;
            const y = p.z !== undefined ? p.y + p.z : p.y;
            switch (p.k) {
                case 'smoke':
                    ctx.globalAlpha = (1 - k) * 0.75;
                    ctx.fillStyle = p.c;
                    ctx.beginPath(); ctx.arc(p.x * s, y * s, p.r * s * (1 + k * 1.8), 0, TAU); ctx.fill();
                    break;
                case 'fire': {
                    ctx.globalAlpha = 1 - k;
                    ctx.fillStyle = k < 0.3 ? '#fff3a0' : k < 0.6 ? '#ffb02e' : '#e0461e';
                    ctx.beginPath(); ctx.arc(p.x * s, y * s, p.r * s * (1 - k * 0.5), 0, TAU); ctx.fill();
                    break;
                }
                case 'flash':
                    ctx.globalAlpha = 1 - k;
                    ctx.fillStyle = '#fffbe0';
                    ctx.beginPath(); ctx.arc(p.x * s, y * s, p.r * s * (0.6 + k * 0.6), 0, TAU); ctx.fill();
                    break;
                case 'drop': case 'spark':
                    ctx.globalAlpha = 1 - k * 0.6;
                    ctx.fillStyle = p.c;
                    ctx.beginPath(); ctx.arc(p.x * s, y * s, (p.r || 0.035) * s, 0, TAU); ctx.fill();
                    break;
                case 'ring':
                    ctx.globalAlpha = 1 - k;
                    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.ellipse(p.x * s, p.y * s, p.r * s * (0.3 + k), p.r * s * (0.12 + k * 0.4), 0, 0, TAU); ctx.stroke();
                    break;
                case 'chip':
                    ctx.globalAlpha = 1 - k * 0.5;
                    ctx.fillStyle = p.c;
                    ctx.save(); ctx.translate(p.x * s, y * s); ctx.rotate(p.rot);
                    ctx.fillRect(-p.r * s * 1.6, -p.r * s * 0.6, p.r * s * 3.2, p.r * s * 1.2);
                    ctx.restore();
                    break;
                case 'coin':
                    ctx.globalAlpha = 1 - k * 0.4;
                    ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 1.5;
                    ctx.beginPath(); ctx.ellipse(p.x * s, y * s, p.r * s * Math.abs(Math.cos(p.t * 12)) + 1, p.r * s, 0, 0, TAU); ctx.fill(); ctx.stroke();
                    break;
                case 'heart': case 'note':
                    ctx.globalAlpha = 1 - k;
                    ctx.font = `${Math.round(p.r * s * 1.6)}px sans-serif`;
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillStyle = p.k === 'heart' ? '#ff5fa8' : '#c38bff';
                    ctx.fillText(p.k === 'heart' ? '♥' : '♪', p.x * s, y * s);
                    break;
                case 'line':
                    ctx.globalAlpha = 1 - k;
                    ctx.strokeStyle = p.c; ctx.lineWidth = Math.max(2, p.w * s * (1 - k)); ctx.lineCap = 'round';
                    ctx.beginPath(); ctx.moveTo(p.x * s, p.y * s); ctx.lineTo(p.tx * s, p.ty * s); ctx.stroke();
                    break;
                default: break;
            }
        }
        ctx.globalAlpha = 1;
        for (const t of this.texts) {
            const k = t.t / t.life;
            ctx.globalAlpha = k < 0.7 ? 1 : (1 - k) / 0.3;
            const fs = Math.round(s * 0.32 * t.size);
            ctx.font = `${fs}px Bangers, Impact, sans-serif`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.lineWidth = Math.max(3, fs * 0.18); ctx.strokeStyle = '#1a0c06'; ctx.lineJoin = 'round';
            ctx.strokeText(t.s, t.x * s, t.y * s);
            ctx.fillStyle = t.c;
            ctx.fillText(t.s, t.x * s, t.y * s);
        }
        ctx.restore();
    }

    drawBursts(dt) {
        const { ctx } = this, s = this.ts;
        for (let i = this.bursts.length - 1; i >= 0; i--) {
            const b = this.bursts[i];
            b.t += dt;
            if (b.t >= b.life) { this.bursts.splice(i, 1); continue; }
            const k = b.t / b.life;
            // pop in past full size, settle, then shrink away
            const pop = k < 0.15 ? (k / 0.15) * 1.25 : k < 0.3 ? 1.25 - ((k - 0.15) / 0.15) * 0.25 : k > 0.8 ? 1 - ((k - 0.8) / 0.2) * 0.6 : 1;
            const fs = Math.max(12, s * 0.42 * b.size);
            ctx.save();
            ctx.translate(b.x * s, b.y * s);
            ctx.rotate(b.rot);
            ctx.scale(pop, pop);
            ctx.globalAlpha = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
            ctx.font = `${Math.round(fs)}px Bangers, Impact, sans-serif`;
            const tw = ctx.measureText(b.s).width;
            const rx = tw * 0.62 + fs * 0.35, ry = fs * 0.95;
            if (b.cloud) {
                ctx.fillStyle = '#fbe4ff'; ctx.strokeStyle = '#7a2a8a'; ctx.lineWidth = 3;
                ctx.beginPath();
                for (let j = 0; j < b.jag.length / 2; j++) {
                    const a = (j / (b.jag.length / 2)) * TAU;
                    ctx.moveTo(Math.cos(a) * rx * 0.8 + fs * 0.4, Math.sin(a) * ry * 0.7);
                    ctx.arc(Math.cos(a) * rx * 0.8, Math.sin(a) * ry * 0.7, fs * 0.4, 0, TAU);
                }
                ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#fbe4ff';
                ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.85, ry * 0.7, 0, 0, TAU); ctx.fill();
            } else {
                // the jagged starburst, with a black drop shadow
                const n = b.jag.length;
                const path = () => {
                    ctx.beginPath();
                    for (let j = 0; j < n; j++) {
                        const a = (j / n) * TAU;
                        const r = (j % 2 ? 0.66 : 1.0) * b.jag[j];
                        const px = Math.cos(a) * rx * r, py = Math.sin(a) * ry * r;
                        if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py);
                    }
                    ctx.closePath();
                };
                ctx.save(); ctx.translate(4, 5); path(); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill(); ctx.restore();
                path();
                ctx.fillStyle = b.fill; ctx.fill();
                ctx.lineWidth = 3; ctx.strokeStyle = '#111'; ctx.lineJoin = 'round'; ctx.stroke();
                // halftone dots, like a comic print
                ctx.save(); path(); ctx.clip();
                ctx.fillStyle = 'rgba(255,255,255,0.35)';
                const st = Math.max(5, fs * 0.22);
                for (let yy = -ry; yy < ry; yy += st) for (let xx = -rx; xx < rx; xx += st) {
                    ctx.beginPath(); ctx.arc(xx + ((yy / st) % 2 ? st / 2 : 0), yy, st * 0.18, 0, TAU); ctx.fill();
                }
                ctx.restore();
            }
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.lineJoin = 'round';
            ctx.lineWidth = Math.max(4, fs * 0.2);
            ctx.strokeStyle = b.cloud ? '#4a1060' : '#111';
            ctx.strokeText(b.s, 0, fs * 0.05);
            ctx.fillStyle = b.cloud ? '#ff5fa8' : b.ink;
            ctx.fillText(b.s, 0, fs * 0.05);
            ctx.restore();
        }
    }

    drawBossBar(B) {
        const boss = B.foes.find((f) => ENEMIES[f.id].boss);
        if (!boss) return;
        const { ctx } = this, s = this.ts;
        const E = ENEMIES[boss.id];
        const w = Math.min(COLS * s * 0.6, 520), x = (COLS * s - w) / 2, y = s * 0.15, h = Math.max(10, s * 0.22);
        ctx.save();
        ctx.fillStyle = 'rgba(10, 5, 0, 0.7)';
        ctx.beginPath(); ctx.roundRect(x - 8, y - 4, w + 16, h + s * 0.45, 8); ctx.fill();
        ctx.font = `${Math.round(Math.max(12, s * 0.28))}px Bangers, Impact, sans-serif`;
        ctx.fillStyle = '#ffe14d'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillText(E.name, x + w / 2, y - 1);
        const by = y + s * 0.3;
        ctx.fillStyle = '#3a0c10'; ctx.fillRect(x, by, w, h);
        ctx.fillStyle = '#ff3d5a'; ctx.fillRect(x, by, w * clamp(boss.hp / boss.hpMax, 0, 1), h);
        ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(x, by, w, h);
        ctx.restore();
    }

    drawBanner(dt) {
        const b = this.banner;
        if (!b) return;
        b.t += dt;
        if (b.t > b.life) { this.banner = null; return; }
        const { ctx } = this;
        const cx = this.ox + (COLS * this.ts) / 2, cy = this.oy + (ROWS * this.ts) * (b.big ? 0.42 : 0.3);
        const k = b.t;
        const sc = k < 0.18 ? 0.3 + (k / 0.18) * 0.9 : k < 0.3 ? 1.2 - ((k - 0.18) / 0.12) * 0.2 : 1;
        const fade = b.life - b.t < 0.35 ? (b.life - b.t) / 0.35 : 1;
        const fs = Math.min(this.ts * (b.big ? 1.5 : 1.05), this.w / (b.text.length * 0.55));
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(cx, cy);
        ctx.rotate(-0.05);
        ctx.scale(sc, sc);
        ctx.font = `${Math.round(fs)}px Bangers, Impact, sans-serif`;
        const tw = ctx.measureText(b.text).width;
        // a ribbon behind the words
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.beginPath(); ctx.moveTo(-tw / 2 - fs * 0.6 + 6, -fs * 0.55 + 8); ctx.lineTo(tw / 2 + fs * 0.6 + 6, -fs * 0.65 + 8); ctx.lineTo(tw / 2 + fs * 0.5 + 6, fs * 0.6 + 8); ctx.lineTo(-tw / 2 - fs * 0.5 + 6, fs * 0.7 + 8); ctx.fill();
        ctx.fillStyle = '#1b2440'; ctx.strokeStyle = b.color; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-tw / 2 - fs * 0.6, -fs * 0.55); ctx.lineTo(tw / 2 + fs * 0.6, -fs * 0.65); ctx.lineTo(tw / 2 + fs * 0.5, fs * 0.6); ctx.lineTo(-tw / 2 - fs * 0.5, fs * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.16; ctx.strokeStyle = '#000';
        ctx.strokeText(b.text, 0, 0);
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, 0, 0);
        if (b.sub) {
            const ss = Math.max(12, fs * 0.32);
            ctx.font = `${Math.round(ss)}px Bangers, Impact, sans-serif`;
            ctx.lineWidth = ss * 0.25;
            ctx.strokeText(b.sub, 0, fs * 0.95);
            ctx.fillStyle = '#fff';
            ctx.fillText(b.sub, 0, fs * 0.95);
        }
        ctx.restore();
    }
}

// ------------------------------------------------------------------ helpers
function tint(mask, color) {
    const c = document.createElement('canvas');
    c.width = mask.width; c.height = mask.height;
    const g = c.getContext('2d');
    g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
}
/** The edge of a shape: the shape grown by w, minus the shape. */
function outline(shape, w) {
    const c = document.createElement('canvas');
    c.width = shape.width; c.height = shape.height;
    const g = c.getContext('2d');
    for (const [dx, dy] of [[-w, 0], [w, 0], [0, -w], [0, w], [-w * 0.7, -w * 0.7], [w * 0.7, w * 0.7], [-w * 0.7, w * 0.7], [w * 0.7, -w * 0.7]]) g.drawImage(shape, dx, dy);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(shape, 0, 0);
    return c;
}
function poly(g, pts) {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
}
function chevron(g, x, y, a, r) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.6, -r * 0.8); g.lineTo(-r * 0.2, 0); g.lineTo(-r * 0.6, r * 0.8); g.closePath(); g.fill();
    g.restore();
}
function ball(ctx, x, y, r) {
    ctx.fillStyle = '#1b1b1f';
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, TAU); ctx.fill();
}
function isSeaAt(B, x, y) {
    const c = tileAt(gridFor(B.map), Math.floor(x), Math.floor(y));
    return c === '~' || c === 'o';
}
function targetUid(B, x, y) {
    let best = 0, bd = 0.3;
    if (!B) return 0;
    for (const u of B.units) { const d = Math.hypot(u.x - x, u.y - y); if (d < bd) { bd = d; best = u.uid; } }
    return best;
}
function bossName(B) {
    const w = B && B.waves[B.wave - 1];
    const id = w && w.find((s) => ENEMIES[s.id].boss)?.id;
    return id ? ENEMIES[id].name : '';
}
