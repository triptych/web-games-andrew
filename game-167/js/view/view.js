// The Canvas 2D view. Reads G, answers events with effects, never writes G.
//
// Each fighter is a painted sprite (art/fighters/<key>.webp) plus five pose frames (punch, kick, special,
// guard, hurt in art/fighters/poses/<key>.webp) shown while attacking, guarding or getting hit. Motion comes
// from pose transforms over those pictures: a breath, a lean, a lunge, a squash, a spin. Effects are drawn over the sprites: smears, sparks,
// projectiles, beams, the super cut-in. The HUD (health, meter, timer, combo) is drawn on the canvas too.

import { STAGE_HALF, BODY_H, METER_MAX } from '../config.js';
import { SPRITES, SPRITE_H, HEAD, ATLAS_COLS } from './spritemeta.js';
import { POSES, POSE_SCALE } from './posemeta.js';
import { STAGES } from './stages.js';
import { BY_KEY } from '../sim/fighters.js';
import { kitOf, moveOf, pointOf } from '../sim/match.js';

export const EL_COLOR = {
    fire: '#ff6a2a', ice: '#8fe6ff', volt: '#ffe94a', wind: '#9cf5b8', arcane: '#c98cff', nature: '#7ee36a', shadow: '#9a6cff',
    tech: '#5ad1ff', water: '#4aa8ff', light: '#fff3a0', earth: '#e0a860', glitch: '#c0c4cc',
};
const SIDE_COLOR = ['#ff5a6a', '#4ab0ff'];
const GLOW = 16;                          // the rim glow's blur, in sprite units (about 10 px on screen)
const DEG = Math.PI / 180;
const DRAW_H = BODY_H * 1.18;

// The pose frame for each move kind (an index into POSES[key]); moves not listed keep the sprite.
const PUNCH = 0, KICK = 1, SPECIAL = 2, GUARD = 3, HURT = 4;
const FRAME_OF = {
    L5: PUNCH, H5: PUNCH, L2: PUNCH, jL: PUNCH, throw: PUNCH, dashpunch: PUNCH, flurry: PUNCH, armorcharge: PUNCH, overhead: PUNCH,
    uprising: PUNCH, cmdgrab: PUNCH, slam: PUNCH, super_rush: PUNCH, super_grab: PUNCH,
    H2: KICK, jH: KICK, spinkick: KICK, slide: KICK, divekick: KICK, stomp: KICK, pounce: KICK, tagin: KICK,
    fireball: SPECIAL, lob: SPECIAL, orb: SPECIAL, multishot: SPECIAL, beam: SPECIAL, pillar: SPECIAL, trap: SPECIAL, antiair_shot: SPECIAL,
    airshot: SPECIAL, charge: SPECIAL, teleport: SPECIAL, super_beam: SPECIAL, super_pillar: SPECIAL, super_barrage: SPECIAL, counter: GUARD,
};
// kinds whose own motion (a spin, a roll) is the whole look: their frame keeps the full rotation
const SPIN = new Set(['spinkick', 'rollattack', 'divekick', 'stomp', 'pounce', 'tagin', 'slide']);

export class View {
    constructor(canvas) {
        this.c = canvas;
        // opaque (every frame paints the whole stage) and low-latency: where the browser can, the frame goes
        // to the screen without waiting a compositor frame
        this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true }) || canvas.getContext('2d');
        this.imgs = {};
        this.fx = [];
        this.ghosts = [];
        this.cam = { x: 0, y: 0, s: 1 };
        this.shake = 0; this.shakeOn = true;
        this.flash = null;           // the super cut-in
        this.white = 0;              // KO flash
        this.banner = null;          // { text, sub, t, dur, color }
        this.combo = [null, null];
        this.spin = {};
        this.stage = 'void';
        this.glitchSide = -1;        // story: the possessed side wears grey placeholder boxes
        this.names = ['P1', 'P2'];
        this.showBoxes = false;
        this.training = null;
        this.atlas = this.load('art/heads.webp');
        this.resize();
        const vv = window.visualViewport;
        (vv || window).addEventListener('resize', () => this.resize());
        window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    }

    load(src) {
        if (this.imgs[src]) return this.imgs[src];
        const im = new Image();
        im.decoding = 'async';
        im.src = src;
        this.imgs[src] = im;
        return im;
    }
    sprite(key) { return this.load(`art/fighters/${key}.webp`); }
    poseSheet(key) { return POSES[key] ? this.load(`art/fighters/poses/${key}.webp`) : null; }
    /**
     * What to draw for a fighter in pose frame fi (-1: the sprite): the image, the source rectangle and where it
     * goes in sprite px around the foot point. Falls back to the sprite while the frames are loading.
     */
    picture(key, fi = -1) {
        const meta = SPRITES[key];
        const R = fi >= 0 && POSES[key]?.[fi];
        const sheet = R && this.poseSheet(key);
        if (R && sheet.complete && sheet.naturalWidth) {
            const [x, y, w, h, fx, fy] = R, k = 1 / POSE_SCALE;
            return { im: sheet, fi, src: [x, y, w, h], dst: [-fx * k, -fy * k, w * k, h * k] };
        }
        const im = this.sprite(key);
        if (!im.complete || !im.naturalWidth) return null;
        return { im, fi: -1, src: [0, 0, im.naturalWidth, im.naturalHeight], dst: [-meta.fx, -meta.fy, meta.w, meta.h] };
    }
    blit(ctx, pic, im = pic.im, whole = false) {
        const [sx, sy, sw, sh] = whole ? [0, 0, im.width, im.height] : pic.src;
        ctx.drawImage(im, sx, sy, sw, sh, ...pic.dst);
    }
    /** A one-colour silhouette of a picture, made once: hit flashes and afterimages draw it over the sprite. */
    silhouette(key, color, pic = this.picture(key)) {
        if (!pic) return null;
        const id = key + '|' + pic.fi + '|' + color;
        this.sil ||= {};
        if (this.sil[id]) return this.sil[id];
        const [sx, sy, sw, sh] = pic.src;
        const c = document.createElement('canvas');
        c.width = sw; c.height = sh;
        const x = c.getContext('2d');
        x.drawImage(pic.im, sx, sy, sw, sh, 0, 0, sw, sh);
        x.globalCompositeOperation = 'source-in';
        x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
        return (this.sil[id] = c);
    }
    /** The side's coloured rim glow for a picture, baked once at quarter size: a live shadowBlur on a sprite
     *  this big is one of the slowest things a 2D canvas does, every frame, for every fighter. */
    glow(key, side, pic) {
        const id = key + '|' + pic.fi + '|' + side;
        this.glows ||= {};
        if (this.glows[id]) return this.glows[id];
        const [sx, sy, sw, sh] = pic.src, [, , dw] = pic.dst;
        const g = 0.25, r = dw / sw;               // r: sprite units per source pixel
        const blur = (GLOW / r) * g, pad = Math.ceil(blur * 2.5);
        const w = Math.ceil(sw * g), h = Math.ceil(sh * g);
        const c = document.createElement('canvas');
        c.width = w + pad * 2; c.height = h + pad * 2;
        const x = c.getContext('2d');
        // only the shadow lands on the canvas: the image itself is drawn off to the side
        x.shadowColor = SIDE_COLOR[side]; x.shadowBlur = blur; x.shadowOffsetX = c.width;
        x.drawImage(pic.im, sx, sy, sw, sh, pad - c.width, pad, w, h);
        return (this.glows[id] = { c, pad: (pad / g) * r, sw: (w / g) * r, sh: (h / g) * r });
    }
    /** The pose frame a fighter shows now, or -1 for the sprite. */
    frameOf(G, f) {
        if (!POSES[f.key]) return -1;
        switch (f.st) {
            case 'blockstun': return GUARD;
            case 'hitstun': case 'thrown': case 'held': return HURT;
            case 'hurtAir': return f.t < 24 && !f.dead ? HURT : -1;
            case 'idle': return f.guard && !f.crouch ? GUARD : -1;
            case 'attack': {
                const m = moveOf(f);
                if (!m) return -1;
                const fr = FRAME_OF[f.mid === 'tagin' ? 'tagin' : m.kind] ?? (m.rank >= 3 ? SPECIAL : PUNCH);
                // the pose shows from the move's first frame (the press answers at once) through the first half of
                // the recovery
                const su = m.startup, end = su + m.active + Math.ceil(m.recovery * 0.6);
                if (fr === GUARD) return f.t <= su + m.active ? GUARD : -1;
                if (SPIN.has(f.mid === 'tagin' ? 'tagin' : m.kind)) return fr;
                if (f.lock) return fr;
                return f.t < end ? fr : -1;
            }
        }
        return -1;
    }
    stageImg(key) { return this.load(`art/stages/${key}.webp`); }
    /** Fetch every image a match will need before it starts. */
    preload(keys, stage) {
        const ims = [...keys.map((k) => this.sprite(k)), ...keys.map((k) => this.poseSheet(k)).filter(Boolean), this.stageImg(stage), this.atlas];
        return Promise.all(ims.map((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = im.onerror = r; setTimeout(r, 4000); }))));
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.round(vv ? vv.width : window.innerWidth), h = Math.round(vv ? vv.height : window.innerHeight);
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        this.w = w; this.h = h; this.dpr = dpr;
        this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr);
        this.c.style.width = w + 'px'; this.c.style.height = h + 'px';
        // portrait phones: stand the fight above the thumbs, closer in
        this.portrait = h > w * 1.15;
        this.ground = Math.round(h * (this.portrait ? 0.6 : 0.87));
        this.onResize?.();
    }
    setShake(on) { this.shakeOn = on; }
    setStage(key) { this.stage = key; this.stageImg(key); }
    reset() { this.fx = []; this.ghosts = []; this.shown = {}; this.flash = null; this.banner = null; this.combo = [null, null]; this.white = 0; this.shake = 0; this.spin = {}; }

    // ------------------------------------------------------------------ events
    onEvents(G, ev) {
        for (const e of ev) {
            const el = e.el ? EL_COLOR[e.el] : '#fff';
            switch (e.type) {
                case 'hit':
                    this.spark(e.x, e.y, e.lock ? 0.6 : e.rank >= 3 || e.heavy ? 1.4 : 0.9, e.rank >= 3 ? el : '#fff', e.rank >= 3 ? el : '#ffd36a');
                    this.addShake(e.lock ? 2 : e.rank >= 4 ? 10 : e.heavy ? 7 : 3);
                    break;
                case 'block': this.fx.push({ type: 'guard', x: e.x, y: e.y, t: 0, life: 0.22, color: '#8fd0ff' }); this.addShake(1); break;
                case 'armor': this.fx.push({ type: 'guard', x: e.x, y: e.y, t: 0, life: 0.3, color: '#ffb040' }); break;
                case 'clash': case 'counter': this.spark(e.x, e.y, 1.2, '#fff', '#8fd0ff'); this.addShake(4); break;
                case 'tech': this.spark(e.x, e.y, 1, '#fff', '#fff'); this.say('TECH', '', '#8fd0ff', 0.6, true); break;
                case 'land': case 'kd': this.dust(this.fighter(G, e.fid)?.x ?? e.x ?? 0, e.type === 'kd' ? 1.4 : 0.6); if (e.type === 'kd') this.addShake(3); break;
                case 'jump': if (e.double) this.spin[e.fid] = performance.now(); this.dust(this.fighter(G, e.fid)?.x ?? 0, 0.5); break;
                case 'dash': this.dust(this.fighter(G, e.fid)?.x ?? 0, 0.7); break;
                case 'quake': this.addShake(9); this.dust(e.x - 90, 1.6); this.dust(e.x + 90, 1.6); break;
                case 'pillar': case 'trap': this.addShake(e.big ? 6 : 4); break;
                case 'warp': this.fx.push({ type: 'warp', x: e.from, y: 100, t: 0, life: 0.35 }, { type: 'warp', x: e.to, y: 100, t: 0, life: 0.35 }); break;
                case 'super':
                    this.flash = { t: 0, dur: e.ult ? 1.2 : 0.72, side: e.side, key: e.key, name: e.name, ult: e.ult, el: EL_COLOR[e.el] || '#fff' };
                    this.banner = null;      // the cut-in owns the middle of the screen
                    break;
                case 'tag': this.say(e.dhc ? 'CROSSOVER!' : e.cancel ? 'TAG CANCEL' : 'TAG', '', SIDE_COLOR[e.side], 0.7, true, e.side); break;
                case 'assist': this.say('ASSIST', '', SIDE_COLOR[e.side], 0.6, true, e.side); break;
                case 'power': this.fx.push({ type: 'ring', x: this.fighter(G, e.fid)?.x ?? 0, y: 110, t: 0, life: 0.5, color: '#ffe94a', r: 120 }); break;
                case 'ko': this.white = 0.5; this.addShake(14); this.say('K.O.', '', '#ff4040', 1.6); break;
                case 'round': this.say(e.final ? 'FINAL ROUND' : `ROUND ${e.n}`, '', '#fff', 1.3); break;
                case 'fight': this.say('FIGHT!', '', '#ffd23f', 0.9); break;
                case 'timeup': this.say('TIME', '', '#fff', 1.4); break;
                case 'roundWin': {
                    const t = e.draw ? 'DRAW' : `${this.names[e.side]} WINS`;
                    setTimeout(() => this.say(t, e.perfect ? 'PERFECT' : '', e.draw ? '#fff' : SIDE_COLOR[e.side], 2.2), 900);
                    break;
                }
                case 'comboEnd': if (e.hits >= 3) this.combo[e.side] = { hits: e.hits, dmg: e.dmg, t: 0, done: true }; break;
                case 'bar': break;
            }
        }
    }
    fighter(G, fid) { if (fid === undefined) return null; return G.teams[Math.floor(fid / 3)]?.f[fid % 3]; }
    spark(x, y, size, inner, outer) {
        const n = Math.round(7 + size * 5);
        const rays = [];
        for (let i = 0; i < n; i++) rays.push({ a: Math.random() * Math.PI * 2, l: (0.5 + Math.random()) * size, w: 2 + Math.random() * 4 * size });
        this.fx.push({ type: 'spark', x, y, t: 0, life: 0.18 + size * 0.06, size, inner, outer, rays });
    }
    dust(x, size) {
        for (let i = 0; i < 4; i++) this.fx.push({ type: 'dust', x: x + (Math.random() - 0.5) * 50 * size, y: 6, vx: (Math.random() - 0.5) * 80, vy: 20 + Math.random() * 30, t: 0, life: 0.4 + Math.random() * 0.2, r: (10 + Math.random() * 10) * size });
    }
    addShake(n) { if (this.shakeOn) this.shake = Math.max(this.shake, n); }
    say(text, sub, color, dur, small = false, side = -1) {
        if (small) { this.fx.push({ type: 'tagtext', text, color, t: 0, life: dur, side }); return; }
        this.banner = { text, sub, color, t: 0, dur };
    }

    // ------------------------------------------------------------------ frame
    frame(G, dt, time) {
        const ctx = this.ctx, W = this.w, H = this.h;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.imageSmoothingQuality = 'high';
        if (!G) { this.drawStage(Math.sin(time * 0.1) * STAGE_HALF * 0.6, 0, 1); this.drawFx(dt); return; }
        this.updateCam(G, dt);
        const sh = this.shake;
        this.shake = Math.max(0, this.shake - dt * 40);
        ctx.save();
        if (sh > 0) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
        this.drawStage(this.cam.x, this.cam.y, this.cam.s);
        const dim = G.freeze > 0 && this.flash ? Math.min(0.55, this.flash.t * 4) : 0;
        // shadows, then fighters back to front (assists and the bench behind the point fighters)
        const list = [];
        for (const T of G.teams) for (const f of T.f) if (this.visible(f)) list.push(f);
        list.sort((a, b) => (a.field === 'point') - (b.field === 'point'));
        for (const f of list) this.drawShadow(f);
        this.drawGhosts(dt);
        for (const f of list) this.drawFighter(G, f, time);
        this.drawShots(G, time);
        for (const f of list) this.drawSwing(G, f);
        if (dim) { ctx.fillStyle = `rgba(0,0,10,${dim})`; ctx.fillRect(-20, -20, W + 40, H + 40); if (G.freezeBy >= 0) this.drawFighter(G, pointOf(G.teams[G.freezeBy]), time, true); }
        this.drawFx(dt);
        if (this.showBoxes) this.drawBoxes(G);
        ctx.restore();
        if (this.flash) this.drawCutIn(G, dt);
        if (this.white > 0) { ctx.fillStyle = `rgba(255,255,255,${this.white})`; ctx.fillRect(0, 0, W, H); this.white = Math.max(0, this.white - dt * 1.5); }
        this.drawHud(G, dt, time);
    }

    visible(f) {
        if (f.field === 'bench' || f.field === 'out') return false;
        if (f.field === 'ko' && f.koT > 90) return false;
        return true;
    }

    updateCam(G, dt) {
        const A = pointOf(G.teams[0]), B = pointOf(G.teams[1]);
        const xs = [A, B].filter((f) => this.visible(f) && f.st !== 'exit');
        const mid = xs.length ? xs.reduce((s, f) => s + f.x, 0) / xs.length : 0;
        const gap = xs.length === 2 ? Math.abs(A.x - B.x) : 0;
        // the painted extent of each fighter, so a cornered one's back leg or weapon stays on screen
        const PAD = 30;
        let lo = Infinity, hi = -Infinity;
        for (const f of xs) { const [l, r] = this.extent(f); lo = Math.min(lo, l); hi = Math.max(hi, r); }
        const span = xs.length ? hi - lo + PAD * 2 : 0;
        const vw = Math.max(this.portrait ? 520 : 760, gap + 400, span);
        const s = Math.min(this.w / vw, (this.h * 0.5) / 300);
        const half = this.w / s / 2;
        const lim = Math.max(0, STAGE_HALF + 60 - half);
        let tx = Math.max(-lim, Math.min(lim, mid));
        if (xs.length && hi - lo + PAD * 2 <= half * 2) tx = Math.max(hi + PAD - half, Math.min(lo - PAD + half, tx));
        const top = Math.max(...xs.map((f) => f.y), 0);
        const ty = Math.max(0, top - 160) * 0.6;
        const k = Math.min(1, dt * 7);
        this.cam.x += (tx - this.cam.x) * k;
        this.cam.y += (ty - this.cam.y) * k;
        this.cam.s += (s - this.cam.s) * k;
        if (!this.camInit) { this.cam.x = tx; this.cam.y = ty; this.cam.s = s; this.camInit = true; }
    }
    /** World x range a fighter's sprite covers, from its foot point and facing. */
    extent(f) {
        const meta = SPRITES[f.key];
        if (!meta) return [f.x - 60, f.x + 60];
        const k = (DRAW_H * (f.key === 'untitled2' ? 1.3 : 1)) / SPRITE_H;
        let back = meta.fx * k, front = (meta.w - meta.fx) * k;
        // the frame on screen now, when it reaches further than the sprite
        const R = POSES[f.key]?.[this.shown?.[f.id] ?? -1];
        if (R) { const q = k / POSE_SCALE; back = Math.max(back, R[4] * q); front = Math.max(front, (R[2] - R[4]) * q); }
        return f.face > 0 ? [f.x - back, f.x + front] : [f.x - front, f.x + back];
    }
    snapCam() { this.camInit = false; }
    sx(x) { return this.w / 2 + (x - this.cam.x) * this.cam.s; }
    sy(y) { return this.ground + this.cam.y * this.cam.s - y * this.cam.s; }

    drawStage(camX, camY, s) {
        const ctx = this.ctx, W = this.w, H = this.h;
        const im = this.stageImg(this.stage);
        const info = STAGES[this.stage] || { floor: 0.87, sky: '#101018' };
        ctx.fillStyle = info.sky || '#101018';
        ctx.fillRect(0, 0, W, H);
        if (!im.complete || !im.naturalWidth) return;
        const iw = im.naturalWidth, ih = im.naturalHeight, F = info.floor;
        const floorY = this.ground + camY * s * 0.6;
        // portrait: fit the painting above the floor line and run its last rows on down under the deck
        const bs = this.portrait
            ? Math.max(floorY / (F * ih), (W * 1.3) / iw)
            : Math.max(floorY / (F * ih), (H - floorY) / ((1 - F) * ih), (W * 1.3) / iw);
        const dw = iw * bs, dh = ih * bs;
        const extra = dw - W;
        const p = Math.max(-1, Math.min(1, camX / STAGE_HALF));
        const x = -extra / 2 - p * extra / 2 * 0.95;
        const y = floorY - F * dh;
        ctx.drawImage(im, x, y, dw, dh);
        if (y + dh < H) {
            ctx.drawImage(im, 0, ih - 6, iw, 6, x, y + dh - 1, dw, H - (y + dh) + 1);
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.fillRect(0, y + dh, W, H - (y + dh));
        }
        // a soft vignette keeps the fighters forward of the painting
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); g.addColorStop(0.85, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.3)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }

    drawShadow(f) {
        const ctx = this.ctx, s = this.cam.s;
        const w = kitOf(f.key).stats.w * s * 0.9 * Math.max(0.4, 1 - f.y / 400);
        ctx.fillStyle = `rgba(0,0,0,${0.35 * Math.max(0.3, 1 - f.y / 300)})`;
        ctx.beginPath();
        ctx.ellipse(this.sx(f.x), this.sy(0), w, w * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    /** The pose for a fighter this frame: offsets in world units, rotation, squash and stretch. */
    pose(G, f, time, fi = -1) {
        const P = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1, flash: 0, pivot: 0.45, jitter: 0 };
        const breath = Math.sin(time * 3.2 + f.id * 1.7) * 0.014;
        const m = f.st === 'attack' ? moveOf(f) : null;
        switch (f.st) {
            case 'idle':
                if (f.crouch) { P.sy = 0.74; P.sx = 1.07; P.pivot = 0; break; }
                if (Math.abs(f.vx) > 0.1) {
                    P.dy = Math.abs(Math.sin(time * 11 + f.id)) * 5;
                    P.rot = 4 * DEG * Math.sign(f.vx * f.face);
                    P.pivot = 0;
                } else { P.sy = 1 + breath; P.sx = 1 - breath * 0.6; P.pivot = 0; }
                if (f.guard) { P.rot = -5 * DEG; P.pivot = 0; }
                break;
            case 'pre': P.sy = 0.86; P.sx = 1.07; P.pivot = 0; break;
            case 'air': case 'enter': {
                P.sy = f.vy > 2 ? 1.06 : 1; P.sx = f.vy > 2 ? 0.96 : 1;
                const sp = this.spin[f.id];
                if (sp) { const k = (performance.now() - sp) / 380; if (k < 1) P.rot = -k * Math.PI * 2 * 1; else delete this.spin[f.id]; }
                break;
            }
            case 'land': P.sy = 0.9; P.sx = 1.05; P.pivot = 0; break;
            case 'dash': P.rot = 12 * DEG; P.pivot = 0; break;
            case 'backdash': P.rot = -10 * DEG; P.pivot = 0; break;
            case 'hitstun': P.rot = -10 * DEG; P.dx = -8; P.flash = f.t < 5 ? 1 : 0; P.pivot = 0; P.jitter = G.hitstop > 0 ? 4 : 0; break;
            case 'blockstun': P.rot = -5 * DEG; P.dx = -4; P.pivot = 0; P.jitter = G.hitstop > 0 ? 2 : 0; break;
            case 'hurtAir': P.rot = -Math.min(f.dead ? 100 : 80, f.t * 5) * DEG; P.flash = f.t < 5 ? 1 : 0; P.jitter = G.hitstop > 0 ? 4 : 0; break;
            case 'knock': case 'ko': P.rot = -90 * DEG; P.pivot = 0; P.dy = 0; if (f.st === 'ko') P.alpha = Math.max(0, 1 - Math.max(0, f.koT - 50) / 40); break;
            case 'getup': P.rot = -90 * DEG * Math.max(0, 1 - f.t / 14); P.pivot = 0; break;
            case 'thrown': case 'held': P.rot = -22 * DEG; P.jitter = 3; P.flash = (G.frame >> 2) & 1 ? 0.6 : 0; break;
            case 'exit': P.alpha = Math.max(0, 1 - f.t / 26); P.rot = -15 * DEG; break;
            case 'win': P.dy = Math.abs(Math.sin(time * 5)) * 12; P.sy = 1 + Math.sin(time * 10) * 0.02; P.pivot = 0; break;
        }
        if (m) {
            const t = f.t, su = m.startup, act = su + m.active - 1;
            const wind = t < su ? t / su : 1;
            const kind = m.kind;
            P.pivot = 0;
            if (t < su) { P.dx = -6 * wind; P.rot = -5 * DEG * wind; P.sx = 1 - 0.03 * wind; }
            else if (t <= act) { P.dx = 16; P.rot = 9 * DEG; P.sx = 1.07; P.sy = 0.97; }
            else { const k = Math.max(0, 1 - (t - act) / Math.max(1, m.recovery)); P.dx = 16 * k; P.rot = 9 * DEG * k; }
            if (kind === 'L2' || kind === 'H2') { P.sy *= 0.74; P.sx *= 1.07; }
            if (kind === 'uprising') { P.rot = t >= su ? -14 * DEG : P.rot; P.sy = t >= su ? 1.12 : 0.85; }
            if (kind === 'slide') { P.rot = t >= su && t <= act ? -38 * DEG : P.rot; }
            if (kind === 'spinkick' && t >= su && t <= act) { P.rot = (t - su) * 0.45; P.pivot = 0.45; }
            if (kind === 'rollattack' && t >= su && t <= act) { P.rot = (t - su) * 0.55; P.pivot = 0.45; P.sy = 0.8; P.sx = 0.9; }
            if ((kind === 'divekick' || kind === 'stomp' || f.mid === 'tagin') && t >= su) { P.rot = 25 * DEG; P.pivot = 0.45; }
            if (kind === 'pounce' && t >= su) { P.rot = 18 * DEG; P.pivot = 0.45; }
            if (m.proj || m.beam || m.spawn) { P.dx = t >= su ? 10 : -4; P.rot = t >= su ? -5 * DEG : 3 * DEG; }
            if (kind === 'counter' && t >= su && t <= act) { P.rot = -3 * DEG; P.flash = (t >> 2) & 1 ? 0.4 : 0; }
            if (kind === 'charge') { P.sy = 1 + Math.sin(t * 0.8) * 0.04; P.flash = 0.3; }
            if (f.lock) { P.dx = 18 + Math.sin(G.frame * 1.3) * 10; P.rot = (G.frame % 10 < 5 ? 10 : -4) * DEG; }
        }
        if (f.inv > 0 && f.st === 'getup') P.alpha *= 0.7;
        // a pose frame already shows the strike or the flinch: keep the lunge, soften the lean and the squash
        if (fi >= 0 && !(m && SPIN.has(f.mid === 'tagin' ? 'tagin' : m.kind))) {
            P.rot *= f.st === 'hurtAir' ? 0.6 : 0.3;
            P.sx = 1 + (P.sx - 1) * 0.35;
            P.sy = 1 + (P.sy - 1) * 0.35;
        }
        return P;
    }

    drawFighter(G, f, time, over = false) {
        const ctx = this.ctx;
        const meta = SPRITES[f.key];
        if (!meta) return;
        const pic = this.picture(f.key, this.frameOf(G, f));
        (this.shown ||= {})[f.id] = pic ? pic.fi : -1;
        const P = this.pose(G, f, time, pic ? pic.fi : -1);
        if (P.alpha <= 0) return;
        const s = this.cam.s;
        const big = f.key === 'untitled2' ? 1.3 : 1;
        const k = (DRAW_H * big * s) / SPRITE_H;
        const x = this.sx(f.x + P.dx * f.face) + (P.jitter ? (Math.random() - 0.5) * P.jitter * 2 : 0);
        const y = this.sy(f.y + P.dy);
        const hpx = meta.fy - (meta.top || 0);   // body height above the foot point, in sprite px
        ctx.save();
        ctx.globalAlpha = P.alpha * (f.field === 'assist' ? 0.95 : 1);
        ctx.translate(x, y);
        const pivotY = -hpx * k * P.pivot;
        ctx.translate(0, pivotY);
        ctx.rotate(P.rot * f.face);
        ctx.translate(0, -pivotY);
        ctx.scale(f.face * k * P.sx, k * P.sy);
        if (pic) {
            // a coloured rim for the side, so mirror matches stay readable
            if (f.field === 'point' && !over) {
                const gl = this.glow(f.key, f.side, pic), [dx, dy] = pic.dst;
                ctx.drawImage(gl.c, dx - gl.pad, dy - gl.pad, gl.sw + gl.pad * 2, gl.sh + gl.pad * 2);
            }
            this.blit(ctx, pic);
            const sil = P.flash ? this.silhouette(f.key, '#ffffff', pic) : null;
            if (sil) { ctx.globalAlpha = P.alpha * 0.6 * P.flash; this.blit(ctx, pic, sil, true); }
        } else {
            ctx.fillStyle = BY_KEY[f.key]?.color || '#888';
            ctx.fillRect(-60, -SPRITE_H, 120, SPRITE_H);
        }
        // possessed: grey placeholder boxes crawl over the statue
        if (this.glitchSide === f.side && !f.dead) {
            ctx.globalAlpha = P.alpha * 0.8;
            for (let i = 0; i < 5; i++) {
                const ph = (G.frame * 0.03 + i * 1.7 + f.id) % 1;
                const bx = Math.sin(i * 12.9 + f.id * 3) * meta.w * 0.35;
                const by = -meta.fy * (0.15 + ((i * 0.37 + ph * 0.2) % 0.8));
                const sz = 26 + (i % 3) * 14;
                ctx.fillStyle = i % 2 ? '#9aa0a8' : '#6c7078';
                ctx.fillRect(bx - sz / 2, by - sz / 2, sz, sz);
                ctx.strokeStyle = '#d0d4dc'; ctx.lineWidth = 2; ctx.strokeRect(bx - sz / 2, by - sz / 2, sz, sz);
            }
        }
        ctx.restore();
        // afterimages on dashes, supers and warps
        if ((f.st === 'dash' || (f.st === 'attack' && (moveOf(f)?.rank >= 4 || f.mid === 'tagin'))) && G.frame % 3 === 0) {
            this.ghosts.push({ key: f.key, fi: pic ? pic.fi : -1, x: f.x + P.dx * f.face, y: f.y + P.dy, face: f.face, rot: P.rot, sx: P.sx, sy: P.sy, pivot: P.pivot, t: 0, color: SIDE_COLOR[f.side] });
        }
        // the guard shield
        if (f.st === 'blockstun' || f.guard) {
            ctx.save();
            ctx.globalAlpha = f.st === 'blockstun' ? 0.75 : 0.25;
            ctx.strokeStyle = '#8fd0ff'; ctx.lineWidth = 4;
            const cx = this.sx(f.x + f.face * 46), cy = this.sy(f.y + 100);
            ctx.beginPath();
            ctx.ellipse(cx, cy, 26 * s, 105 * s, 0, -Math.PI / 2, Math.PI / 2, f.face < 0);
            ctx.stroke();
            ctx.restore();
        }
    }

    drawGhosts(dt) {
        const ctx = this.ctx;
        this.ghosts = this.ghosts.filter((g) => (g.t += dt) < 0.25);
        for (const g of this.ghosts) {
            const meta = SPRITES[g.key], pic = meta && this.picture(g.key, g.fi);
            if (!pic) continue;
            const k = (DRAW_H * (g.key === 'untitled2' ? 1.3 : 1) * this.cam.s) / SPRITE_H;
            ctx.save();
            ctx.globalAlpha = 0.35 * (1 - g.t / 0.25);
            ctx.translate(this.sx(g.x), this.sy(g.y));
            const pivotY = -meta.fy * k * g.pivot;
            ctx.translate(0, pivotY); ctx.rotate(g.rot * g.face); ctx.translate(0, -pivotY);
            ctx.scale(g.face * k * g.sx, k * g.sy);
            const sil = this.silhouette(g.key, g.color, pic);
            if (sil) this.blit(ctx, pic, sil, true); else this.blit(ctx, pic);
            ctx.restore();
        }
    }

    /** Smears for melee hits, and beams. */
    drawSwing(G, f) {
        if (f.st !== 'attack') return;
        const m = moveOf(f);
        if (!m || !m.box || m.guard === 'throw' || m.counterMove && !(f.t > m.startup + m.active)) return;
        const su = m.startup, act = su + m.active - 1;
        if (f.t < su || f.t > act + 3) return;
        const ctx = this.ctx, s = this.cam.s;
        const col = m.rank >= 3 ? EL_COLOR[kitOf(f.key).el] : '#ffffff';
        const b = m.box;
        if (m.beam) {
            const x0 = this.sx(f.x + f.face * b[0]), x1 = this.sx(f.x + f.face * b[2]);
            const yc = this.sy(f.y + (b[1] + b[3]) / 2), hh = (b[3] - b[1]) * s / 2 * (0.85 + Math.random() * 0.2);
            const left = Math.min(x0, x1), wdt = Math.abs(x1 - x0);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            const g = ctx.createLinearGradient(0, yc - hh, 0, yc + hh);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, col); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.7, col); g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g; ctx.globalAlpha = 0.9;
            ctx.fillRect(left, yc - hh, wdt, hh * 2);
            ctx.beginPath(); ctx.arc(x0, yc, hh * 1.2, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
            return;
        }
        if (f.lock) return;
        const reach = (b[2] - Math.max(0, b[0])) * s;
        const cx = this.sx(f.x + f.face * Math.max(0, b[0])), cy = this.sy(f.y + (b[1] + b[3]) / 2);
        const age = (f.t - su) / Math.max(1, m.active + 3);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 0.85 - age * 0.8);
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = col;
        ctx.lineCap = 'round';
        const low = m.low, a0 = low ? 0.2 : -1.1, a1 = low ? 0.9 : 0.7;
        for (let i = 0; i < 3; i++) {
            ctx.lineWidth = (14 - i * 4) * s * (m.rank >= 2 ? 1.4 : 1);
            ctx.globalAlpha *= 0.8;
            ctx.beginPath();
            const r = reach * (0.75 + i * 0.12);
            if (f.face > 0) ctx.arc(cx, cy, r, a0 + age, a1 + age);
            else ctx.arc(cx, cy, r, Math.PI - a1 - age, Math.PI - a0 - age);
            ctx.stroke();
        }
        ctx.restore();
    }

    drawShots(G, time) {
        const ctx = this.ctx, s = this.cam.s;
        ctx.save();
        for (const sh of G.shots) {
            const col = EL_COLOR[sh.el] || '#fff';
            const x = this.sx(sh.x), y = this.sy(sh.y);
            if (sh.kind === 'pillar') {
                const w = sh.w * s;
                if (sh.delay > 0) {   // the warning glow on the floor
                    ctx.globalAlpha = 0.5 + Math.sin(time * 30) * 0.3;
                    ctx.fillStyle = col;
                    ctx.beginPath(); ctx.ellipse(x, this.sy(0), w * 0.6, w * 0.14, 0, 0, Math.PI * 2); ctx.fill();
                    continue;
                }
                const k = Math.max(0, sh.life / 14);
                ctx.globalCompositeOperation = 'lighter';
                const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
                g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.35, col); g.addColorStop(0.5, '#fff'); g.addColorStop(0.65, col); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.globalAlpha = Math.min(1, k * 1.5);
                ctx.fillStyle = g;
                const top = this.sy(sh.h * Math.min(1, sh.t / 4));
                ctx.fillRect(x - w / 2, top, w, this.sy(0) - top);
                ctx.globalCompositeOperation = 'source-over';
            } else if (sh.kind === 'trap') {
                ctx.globalAlpha = sh.live ? 1 : 0.55 + Math.sin(time * 8) * 0.25;
                ctx.strokeStyle = col; ctx.lineWidth = 3;
                const r = (sh.live ? 60 : 26) * s;
                ctx.beginPath();
                ctx.moveTo(x, y - r * 0.5); ctx.lineTo(x + r, y - r * 0.15); ctx.lineTo(x, y + r * 0.2); ctx.lineTo(x - r, y - r * 0.15); ctx.closePath();
                ctx.stroke();
                if (sh.live) { ctx.fillStyle = col; ctx.globalAlpha = 0.5; ctx.fill(); }
            } else {
                const r = (sh.w / 2) * s * (sh.small ? 1 : 1.1);
                ctx.globalCompositeOperation = 'lighter';
                // trail
                for (let i = 1; i <= 4; i++) {
                    ctx.globalAlpha = 0.18 * (5 - i) / 4;
                    ctx.fillStyle = col;
                    ctx.beginPath(); ctx.arc(x - sh.vx * s * i * 2, y + sh.vy * s * i * 2, r * (1 - i * 0.12), 0, Math.PI * 2); ctx.fill();
                }
                ctx.globalAlpha = 1;
                const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.3);
                g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, col); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.beginPath(); ctx.arc(x, y, r * (1.25 + Math.sin(time * 40 + sh.id) * 0.08), 0, Math.PI * 2); ctx.fill();
                ctx.globalCompositeOperation = 'source-over';
            }
        }
        ctx.restore();
    }

    drawFx(dt) {
        const ctx = this.ctx, s = this.cam.s;
        this.fx = this.fx.filter((e) => (e.t += dt) < e.life);
        for (const e of this.fx) {
            const k = e.t / e.life;
            ctx.save();
            if (e.type === 'spark') {
                const x = this.sx(e.x), y = this.sy(e.y);
                ctx.globalCompositeOperation = 'lighter';
                ctx.globalAlpha = 1 - k;
                ctx.strokeStyle = e.outer; ctx.lineCap = 'round';
                for (const r of e.rays) {
                    const l0 = 20 * s * e.size * k, l1 = (40 + 80 * r.l) * s * Math.min(1, k * 3 + 0.3);
                    ctx.lineWidth = r.w * s * (1 - k);
                    ctx.beginPath(); ctx.moveTo(x + Math.cos(r.a) * l0, y + Math.sin(r.a) * l0); ctx.lineTo(x + Math.cos(r.a) * l1, y + Math.sin(r.a) * l1); ctx.stroke();
                }
                ctx.fillStyle = e.inner;
                ctx.beginPath(); ctx.arc(x, y, 34 * s * e.size * (1 - k * 0.6), 0, Math.PI * 2); ctx.globalAlpha = (1 - k) * 0.8; ctx.fill();
                ctx.strokeStyle = e.outer; ctx.lineWidth = 4 * s; ctx.globalAlpha = 1 - k;
                ctx.beginPath(); ctx.arc(x, y, 90 * s * e.size * k, 0, Math.PI * 2); ctx.stroke();
            } else if (e.type === 'guard') {
                const x = this.sx(e.x), y = this.sy(e.y);
                ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.color; ctx.lineWidth = 5 * s;
                const r = (40 + 30 * k) * s;
                ctx.beginPath();
                for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
                ctx.closePath(); ctx.stroke();
            } else if (e.type === 'dust') {
                e.x += e.vx * dt; e.y += e.vy * dt;
                ctx.globalAlpha = 0.45 * (1 - k); ctx.fillStyle = '#d8d0c0';
                ctx.beginPath(); ctx.arc(this.sx(e.x), this.sy(e.y), e.r * s * (0.6 + k), 0, Math.PI * 2); ctx.fill();
            } else if (e.type === 'ring') {
                ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.color; ctx.lineWidth = 6 * s;
                ctx.beginPath(); ctx.ellipse(this.sx(e.x), this.sy(e.y), e.r * s * k, e.r * s * k * 1.4, 0, 0, Math.PI * 2); ctx.stroke();
            } else if (e.type === 'warp') {
                ctx.globalAlpha = 1 - k; ctx.fillStyle = '#c0c4cc';
                for (let i = 0; i < 8; i++) { const sz = (10 + i * 3) * s; ctx.fillRect(this.sx(e.x) + Math.sin(i * 7 + k * 9) * 50 * s - sz / 2, this.sy(e.y + i * 22) - sz / 2, sz, sz); }
            } else if (e.type === 'tagtext') {
                const x = e.side === 0 ? this.w * 0.22 : e.side === 1 ? this.w * 0.78 : this.w / 2;
                ctx.globalAlpha = Math.min(1, (1 - k) * 3);
                ctx.font = `${Math.round(Math.min(46, this.w * 0.05))}px Bangers, Impact, sans-serif`;
                ctx.textAlign = 'center';
                ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.fillStyle = e.color;
                const y = this.h * 0.32 - k * 30;
                ctx.strokeText(e.text, x, y); ctx.fillText(e.text, x, y);
            }
            ctx.restore();
        }
    }

    drawCutIn(G, dt) {
        const F = this.flash;
        F.t += dt;
        if (F.t > F.dur && G.freeze <= 0) { this.flash = null; return; }
        const ctx = this.ctx, W = this.w, H = this.h;
        const k = Math.min(1, F.t / 0.12), out = Math.max(0, (F.t - F.dur + 0.15) / 0.15);
        const a = Math.max(0, k - out);
        const bandH = Math.min(H * 0.34, 220);
        const cy = H * 0.42;
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(0, cy);
        ctx.transform(1, -0.08, 0, 1, 0, 0);
        const g = ctx.createLinearGradient(0, -bandH / 2, 0, bandH / 2);
        g.addColorStop(0, F.ult ? '#200830' : '#0a0a18'); g.addColorStop(0.5, F.el); g.addColorStop(1, F.ult ? '#200830' : '#0a0a18');
        ctx.fillStyle = g; ctx.globalAlpha = a * 0.92;
        ctx.fillRect(-20, -bandH / 2, W + 40, bandH);
        // speed lines
        ctx.globalAlpha = a * 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
            const yy = -bandH / 2 + ((i * 37 + F.t * 900) % bandH);
            const xx = ((i * 211 + F.t * 2600) % (W + 400)) - 200;
            ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 160, yy); ctx.stroke();
        }
        // the fighter, big, sliding in from their side
        const meta = SPRITES[F.key], im = this.sprite(F.key);
        if (meta && im.complete && im.naturalWidth) {
            ctx.save();
            ctx.beginPath(); ctx.rect(-20, -bandH / 2, W + 40, bandH); ctx.clip();
            const sc = (bandH * 2.1) / SPRITE_H;
            const slide = (1 - Math.min(1, F.t / 0.25)) * 200 + F.t * 30;
            const left = F.side === 0;
            const x = left ? W * 0.22 + slide : W * 0.78 - slide;
            ctx.globalAlpha = a;
            // the body's top just inside the band, so it shows head and chest (about half the body)
            ctx.translate(x, -bandH / 2 + bandH * 0.05 + (meta.fy - meta.top) * sc);
            ctx.scale((left ? 1 : -1) * sc, sc);
            ctx.drawImage(im, -meta.fx, -meta.fy);
            ctx.restore();
        }
        ctx.globalAlpha = a;
        ctx.font = `${Math.round(Math.min(64, W * 0.065))}px Bangers, Impact, sans-serif`;
        ctx.textAlign = F.side === 0 ? 'right' : 'left';
        ctx.lineWidth = 8; ctx.strokeStyle = '#000'; ctx.fillStyle = '#fff';
        const tx = F.side === 0 ? W * 0.94 : W * 0.06;
        ctx.strokeText(F.name.toUpperCase(), tx, 12); ctx.fillText(F.name.toUpperCase(), tx, 12);
        if (F.ult) {
            ctx.font = `${Math.round(Math.min(30, W * 0.03))}px Bangers, Impact, sans-serif`;
            ctx.fillStyle = '#ffd23f';
            ctx.strokeText('ULTIMATE', tx, 12 + Math.min(46, W * 0.05)); ctx.fillText('ULTIMATE', tx, 12 + Math.min(46, W * 0.05));
        }
        ctx.restore();
    }

    drawBoxes(G) {
        const ctx = this.ctx;
        ctx.save();
        ctx.lineWidth = 2;
        const rect = (b, c) => { ctx.strokeStyle = c; ctx.strokeRect(this.sx(b[0]), this.sy(b[3]), (b[2] - b[0]) * this.cam.s, (b[3] - b[1]) * this.cam.s); };
        for (const T of G.teams) for (const f of T.f) {
            if (!this.visible(f)) continue;
            const w = kitOf(f.key).stats.w, h = f.crouch ? BODY_H * 0.65 : BODY_H;
            rect([f.x - w / 2, f.y, f.x + w / 2, f.y + h], f.inv > 0 ? '#ffffff' : '#40ff80');
            const m = f.st === 'attack' ? moveOf(f) : null;
            if (m && m.box && f.t >= m.startup && f.t < m.startup + m.active) {
                const b = m.box;
                rect(f.face > 0 ? [f.x + b[0], f.y + b[1], f.x + b[2], f.y + b[3]] : [f.x - b[2], f.y + b[1], f.x - b[0], f.y + b[3]], '#ff4040');
            }
        }
        ctx.restore();
    }

    // ------------------------------------------------------------------ HUD
    head(key, x, y, size, flip = false, alpha = 1) {
        const meta = SPRITES[key];
        if (!meta || !this.atlas.complete) return;
        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x + (flip ? size : 0), y);
        ctx.scale(flip ? -1 : 1, 1);
        ctx.drawImage(this.atlas, (meta.slot % ATLAS_COLS) * HEAD, Math.floor(meta.slot / ATLAS_COLS) * HEAD, HEAD, HEAD, 0, 0, size, size);
        ctx.restore();
    }

    drawHud(G, dt, time) {
        const ctx = this.ctx, W = this.w, H = this.h;
        const small = W < 700;
        const barW = Math.min(W * 0.36, 470), barH = small ? 14 : 20;
        const top = small ? 8 : 16;
        const portrait = small ? 40 : 58;
        ctx.save();
        ctx.textBaseline = 'alphabetic';
        for (const T of G.teams) {
            const left = T.side === 0;
            const P = pointOf(T);
            const bs = small ? 26 : 34;
            const benchW = (T.f.length - 1) * (bs + 4) + 6;
            const px = left ? 8 + benchW : W - 8 - benchW - portrait;
            // narrow (portrait) screens: the bar gets its own row under the portraits, half the width each
            const narrow = W < 520;
            let x0 = left ? px + portrait + 10 : px - 10 - Math.min(barW, px - 10 - W / 2 - 40);
            let bw = left ? Math.min(barW, W / 2 - 40 - x0) : px - 10 - x0;
            if (narrow) { x0 = left ? 8 : W / 2 + 30; bw = W / 2 - 38; }
            const by = narrow ? top + portrait + 10 : top + 4;     // the bar's top; the name and dots hang under it
            // the point fighter's portrait and bar
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(px - 2, top - 2, portrait + 4, portrait + 4);
            this.head(P.key, px, top, portrait, !left, P.dead ? 0.4 : 1);
            ctx.strokeStyle = SIDE_COLOR[T.side]; ctx.lineWidth = 2; ctx.strokeRect(px - 2, top - 2, portrait + 4, portrait + 4);
            this.bar(x0, by, bw, barH, P, left);
            ctx.font = `${small ? 14 : 19}px "Barlow Condensed", "Arial Narrow", sans-serif`;
            ctx.fillStyle = '#fff'; ctx.textAlign = left ? 'left' : 'right';
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
            const name = BY_KEY[P.key].name.toUpperCase();
            ctx.strokeText(name, left ? x0 : x0 + bw, by - 4 + barH + (small ? 18 : 24));
            ctx.fillText(name, left ? x0 : x0 + bw, by - 4 + barH + (small ? 18 : 24));
            // the bench: small portraits with their health, the next one in line first
            const bench = [];
            for (let k = 1; k < T.f.length; k++) bench.push(T.f[(T.point + k) % T.f.length]);
            bench.forEach((f, i) => {
                const bx = left ? 8 + i * (bs + 4) : W - 8 - bs - i * (bs + 4);
                const by = top;
                ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx - 1, by - 1, bs + 2, bs + 8);
                this.head(f.key, bx, by, bs, !left, f.dead ? 0.25 : 0.95);
                const frac = Math.max(0, f.hp / f.maxHp), rec = Math.max(0, f.rec / f.maxHp);
                ctx.fillStyle = '#a01818'; ctx.fillRect(bx, by + bs + 1, bs * rec, 5);
                ctx.fillStyle = f.dead ? '#444' : '#ffd23f'; ctx.fillRect(bx, by + bs + 1, bs * frac, 5);
                if (f.field === 'assist') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(bx - 1, by - 1, bs + 2, bs + 8); }
                if (f.dead) { ctx.strokeStyle = '#ff4040'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx + 4, by + 4); ctx.lineTo(bx + bs - 4, by + bs - 4); ctx.stroke(); }
            });
            // tag and assist readiness under the bench
            if (bench.length) {
                ctx.font = `${small ? 11 : 13}px "Barlow Condensed", sans-serif`;
                ctx.textAlign = left ? 'left' : 'right';
                const ix = left ? 8 : W - 8, iy = top + bs + 22;
                const tagOk = T.tagCd === 0 && bench.some((f) => !f.dead && f.field === 'bench');
                const asOk = T.assistCd === 0 && bench.some((f) => !f.dead && f.field === 'bench');
                ctx.fillStyle = tagOk ? '#9cf5b8' : 'rgba(255,255,255,0.35)';
                ctx.fillText('TAG', ix, iy);
                ctx.fillStyle = asOk ? '#9cf5b8' : 'rgba(255,255,255,0.35)';
                ctx.fillText('ASSIST', left ? ix + (small ? 22 : 28) : ix - (small ? 22 : 28), iy);
            }
            // round wins
            for (let i = 0; i < G.rounds; i++) {
                const cx = left ? x0 + bw - 10 - i * 18 : x0 + 10 + i * 18;
                ctx.fillStyle = i < T.wins ? '#ffd23f' : 'rgba(0,0,0,0.5)';
                ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.arc(cx, by - 4 + barH + 16, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
            // meter: three segments at the bottom
            // with the touch deck up the bottom corners belong to the thumbs: tuck it under the name
            let mw = Math.min(W * 0.28, 300), mh = small ? 10 : 14;
            let mx = left ? 16 : W - 16 - mw, my = H - (small ? 14 : 24) - mh;
            if (this.touch) {
                mw = Math.min(bw * 0.6, 260); mh = small ? 8 : 12;
                mx = left ? x0 : x0 + bw - mw; my = by - 4 + barH + (small ? 26 : 34);
            }
            const bars = Math.floor(T.meter / 100);
            ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
            for (let i = 0; i < 3; i++) {
                const seg = Math.max(0, Math.min(1, (T.meter - i * 100) / 100));
                const sw = (mw - 8) / 3;
                const sx = left ? mx + i * (sw + 4) : mx + mw - (i + 1) * (sw + 4) + 4;
                ctx.fillStyle = 'rgba(255,255,255,0.1)'; ctx.fillRect(sx, my, sw, mh);
                ctx.fillStyle = seg >= 1 ? (bars >= 3 ? `hsl(${(time * 240) % 360},90%,60%)` : '#4ae0ff') : '#2a6a90';
                ctx.fillRect(left ? sx : sx + sw * (1 - seg), my, sw * seg, mh);
            }
            ctx.font = `${this.touch ? (small ? 20 : 28) : small ? 26 : 38}px Teko, Impact, sans-serif`;
            ctx.textAlign = left ? 'left' : 'right';
            ctx.fillStyle = bars ? '#4ae0ff' : 'rgba(255,255,255,0.5)';
            ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
            const tx = left ? mx + mw + 10 : mx - 10;
            ctx.strokeText(String(bars), tx, my + mh + 4); ctx.fillText(String(bars), tx, my + mh + 4);
            // combo counter
            const c = this.combo[T.side];
            const live = T.show && T.show.hits >= 2 && G.frame - T.show.t < 50;
            if (live) this.combo[T.side] = { hits: T.show.hits, dmg: T.show.dmg, t: 0 };
            if (c) {
                c.t += dt;
                if (c.t > 1.4) this.combo[T.side] = null;
                else if (c.hits >= 2 && !this.flash) {
                    const cx = left ? 24 : W - 24;
                    const cyy = H * 0.36;
                    ctx.globalAlpha = Math.min(1, (1.4 - c.t) * 3);
                    ctx.textAlign = left ? 'left' : 'right';
                    ctx.font = `${small ? 40 : 64}px Bangers, Impact, sans-serif`;
                    ctx.lineWidth = 7; ctx.strokeStyle = '#000';
                    ctx.fillStyle = c.hits >= 10 ? '#ff5aa0' : '#ffd23f';
                    ctx.strokeText(`${c.hits}`, cx, cyy); ctx.fillText(`${c.hits}`, cx, cyy);
                    ctx.font = `${small ? 18 : 26}px Bangers, Impact, sans-serif`;
                    ctx.fillStyle = '#fff';
                    ctx.strokeText('HITS', cx, cyy + (small ? 20 : 30)); ctx.fillText('HITS', cx, cyy + (small ? 20 : 30));
                    if (c.done || this.training) {
                        ctx.font = `${small ? 16 : 20}px Teko, sans-serif`;
                        ctx.strokeText(`${c.dmg} DMG`, cx, cyy + (small ? 38 : 54)); ctx.fillText(`${c.dmg} DMG`, cx, cyy + (small ? 38 : 54));
                    }
                    ctx.globalAlpha = 1;
                }
            }
        }
        // the timer
        const tw = small ? 44 : 64;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(W / 2 - tw / 2, top - 2, tw, small ? 36 : 50);
        ctx.font = `${small ? 34 : 50}px Teko, Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = G.timer < 600 && G.timeLimit ? '#ff6060' : '#fff';
        const secs = G.training || !G.timeLimit ? '∞' : String(Math.max(0, Math.ceil(G.timer / 60)));
        ctx.fillText(secs, W / 2, top + (small ? 30 : 42));
        // the announcer's banner
        const B = this.banner;
        if (B) {
            B.t += dt;
            if (B.t > B.dur) this.banner = null;
            else {
                const k = B.t / B.dur;
                const pop = Math.min(1, B.t / 0.12);
                ctx.globalAlpha = Math.min(1, (1 - k) * 4);
                ctx.textAlign = 'center';
                const size = Math.min(110, W * 0.12) * (1.4 - 0.4 * pop);
                ctx.font = `${Math.round(size)}px Bangers, Impact, sans-serif`;
                ctx.lineWidth = 10; ctx.strokeStyle = '#000'; ctx.fillStyle = B.color;
                ctx.strokeText(B.text, W / 2, H * 0.46); ctx.fillText(B.text, W / 2, H * 0.46);
                if (B.sub) {
                    ctx.font = `${Math.round(size * 0.45)}px Bangers, Impact, sans-serif`;
                    ctx.fillStyle = '#ffd23f';
                    ctx.strokeText(B.sub, W / 2, H * 0.46 + size * 0.6); ctx.fillText(B.sub, W / 2, H * 0.46 + size * 0.6);
                }
                ctx.globalAlpha = 1;
            }
        }
        ctx.restore();
    }

    bar(x, y, w, h, f, left) {
        const ctx = this.ctx;
        const frac = Math.max(0, f.hp / f.maxHp), rec = Math.max(0, f.rec / f.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
        ctx.fillStyle = '#3a0c0c'; ctx.fillRect(x, y, w, h);
        // the trailing damage, the red (recoverable) part, then health
        f._trail = Math.max(frac, (f._trail ?? frac) - 0.004);
        const fill = (v, c) => { ctx.fillStyle = c; ctx.fillRect(left ? x + w * (1 - v) : x, y, w * v, h); };
        fill(f._trail, '#ffffff');
        fill(rec, '#c02020');
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, frac < 0.25 ? '#ff7a3a' : '#ffe26a'); g.addColorStop(1, frac < 0.25 ? '#c03010' : '#e0a020');
        fill(frac, g);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    }
}
