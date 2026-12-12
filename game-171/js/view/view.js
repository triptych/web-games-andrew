// One More Spin: the Canvas 2D view. Draws the haunted machine, spins the reels to where the sim already stopped
// them, and plays the ghostly effects. Never changes G: main.js hands it each event as it plays back, and it reads the
// display state D (the counters as of the event playing now) for the gauge and the hauntings.
//
// The machine is laid out in machine units (mu), about 116 wide and 124 tall, fitted to the space between the HUD and
// the dock. A static cabinet is rendered once per size into an offscreen canvas.

import { REELS, ROWS, LINES, BETS, UNREST, SYMBOL_IDS } from '../config.js';
import { STRIPS, STRIP_LEN } from '../sim/game.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutCubic = (u) => 1 - Math.pow(1 - u, 3);
const mod = (a, n) => ((a % n) + n) % n;

// geometry (mu)
const B = { x0: -6, x1: 112, y0: -4, y1: 121 };        // what must fit on screen
const WIN = { x: 8, y: 23, w: 84, h: 70 };              // the glass
const REEL_W = 26, REEL_GAP = 2, CELL = 22;
const reelX = (r) => 9 + r * (REEL_W + REEL_GAP);
const rowY = (row) => 25 + row * CELL;                   // top of a row's cell
const SHELF = { y: 95, h: 12 };
const GAUGE = { x: 12, y: 109.5, w: 76, h: 5 };
const LEVER = { x: 100, y: 34 };

function loadImg(src) { const im = new Image(); im.src = src; return im; }

export class View {
    constructor(canvas) {
        this.left = B.x0;                               // the cabinet's left edge, in machine units (ui.js places the whisper beside it)
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.sym = Object.fromEntries(SYMBOL_IDS.map((id) => [id, loadImg(`art/sym-${id}.webp`)]));
        this.captain = loadImg('art/captain.webp');
        this.calm = false;
        this.speed = 1;
        this.pos = [0, 0, 0];               // reel positions in strip indices (the middle row's index)
        this.anim = [null, null, null];
        this.override = [null, null, null]; // a possessed reel shows ghosts, not its strip
        this.held = [false, false, false];
        this.wins = []; this.winT = 0;      // highlighted lines
        this.curseLines = []; this.curseT = 0;
        this.letterCells = []; this.letterT = 0;
        this.parts = [];
        this.fx = { flash: 0, shake: 0, frost: 0, frostReel: -1, rain: 0, tide: 0, song: 0, red: 0, flare: 0, lever: 0 };
        this.coin = null;                   // the gamble's flipping coin
        this.D = { unrest: 0, haunt: null, bet: 1 };
        this.time = 0;
        this.hooks = { reelStop: () => {}, allStopped: () => {} };
        this.fog = this.makeFog();
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
        document.fonts?.ready.then(() => { this.cabinet = null; });
        this.captain.onload = () => { this.cabinet = null; };
    }

    // ------------------------------------------------------------------ layout
    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const dock = document.getElementById('dock');
        const dockH = dock && !dock.hidden ? dock.offsetHeight : 76;
        if (w === this.w && h === this.h && dpr === this.dpr && dockH === this.dockH) return;
        this.w = w; this.h = h; this.dpr = dpr; this.dockH = dockH;
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
        const wide = w > h * 1.25;
        const top = wide ? 8 : 50, bottom = dockH + 4;
        const bw = B.x1 - B.x0, bh = B.y1 - B.y0;
        this.s = Math.min((w - 16) / bw, (h - top - bottom) / bh);
        this.ox = (w - bw * this.s) / 2 - B.x0 * this.s;
        this.oy = top + (h - top - bottom - bh * this.s) / 2 - B.y0 * this.s;
        this.cabinet = null;
    }
    X(x) { return this.ox + x * this.s; }
    Y(y) { return this.oy + y * this.s; }

    /** Where a hold button goes for reel r (CSS px, the centre of the shelf under the reel). */
    holdAnchor(r) { return { x: this.X(reelX(r) + REEL_W / 2), y: this.Y(SHELF.y + 0.5), w: REEL_W * this.s }; }
    /** Is this client point on the lever (or the knob)? */
    onLever(cx, cy) {
        const r = this.canvas.getBoundingClientRect();
        const x = (cx - r.left - this.ox) / this.s, y = (cy - r.top - this.oy) / this.s;
        return x > 94 && x < 112 && y > 8 && y < 70;
    }

    // ------------------------------------------------------------------ state from main
    sync(G, D) {
        for (let r = 0; r < REELS; r++) { this.pos[r] = G.stops[r]; this.anim[r] = null; this.override[r] = null; }
        if (G.last?.possessReel >= 0) this.override[G.last.possessReel] = G.last.grid[G.last.possessReel];
        this.held = G.holds.slice();
        this.wins = []; this.curseLines = []; this.letterCells = [];
        this.coin = null;
        this.D = D;
    }
    setHolds(holds) { this.held = holds.slice(); }

    // ------------------------------------------------------------------ playback (each returns seconds to wait)
    spin(e) {
        const sp = this.speed;
        this.wins = []; this.curseLines = []; this.letterCells = []; this.coin = null;
        this.held = e.held.slice();
        this.fx.lever = 1;
        let last = 0;
        const now = this.time;
        let moving = 0;
        for (let r = 0; r < REELS; r++) {
            if (e.held[r]) continue;
            this.override[r] = null;
            const from = this.pos[r];
            let to = e.stops[r];
            const laps = 2 + moving;
            to = from + mod(to - from, STRIP_LEN) + laps * STRIP_LEN;
            const dur = (0.85 + moving * 0.38 + (e.haunt === 'possess' && r === e.possessReel ? 0.5 : 0)) / sp;
            this.anim[r] = { t0: now + 0.08 / sp, dur, from, to, landed: false, possessed: r === e.possessReel ? e.grid[r] : null };
            last = Math.max(last, 0.08 / sp + dur);
            moving++;
        }
        if (!moving && e.possessReel >= 0) {            // every reel held (can't happen with max 2 holds, but be safe)
            this.override[e.possessReel] = e.grid[e.possessReel];
        }
        this.spinEnd = now + last;
        return last + 0.15 / sp;
    }
    reelsBusy() { return this.anim.some(Boolean); }

    showWins(e) {
        this.wins = e.wins.map((w) => ({ line: w.line, n: w.n }));
        this.winT = 1;
        const big = e.big;
        const n = Math.min(60, Math.round(6 + e.total / (big ? 3 : 5)));
        this.burstCoins(n, big);
        if (big && !this.calm) this.fx.flash = Math.max(this.fx.flash, 0.5);
        return (big ? 2.0 : 1.1) / Math.min(this.speed, 1.6);
    }
    showCurse(e) {
        this.curseLines = e.lines.slice(); this.curseT = 1;
        this.fx.red = 1;
        if (!this.calm) this.fx.shake = 0.6;
        return 1.2 / Math.min(this.speed, 1.6);
    }
    showLetters(e) {
        this.letterCells = e.cells.slice(); this.letterT = 1;
        const target = this.domCenter('hud-letters');
        for (const c of e.cells) {
            const r = Math.floor(c / ROWS), row = c % ROWS;
            this.parts.push({ kind: 'letter', x: this.X(reelX(r) + REEL_W / 2), y: this.Y(rowY(row) + CELL / 2), tx: target.x, ty: target.y, t: 0, dur: 0.9, delay: 0.25 });
        }
        for (let i = 0; i < (e.n - e.cells.length); i++) {      // a haunting's gift: letters drift up out of the fog
            this.parts.push({ kind: 'letter', x: this.X(50 + (i - 0.5) * 18), y: this.Y(100), tx: target.x, ty: target.y, t: 0, dur: 1.1, delay: 0.15 * i });
        }
        return 1.0 / Math.min(this.speed, 1.6);
    }
    haunted(e) {
        const k = e.kind;
        if (k === 'storm') { this.fx.rain = 3; if (!this.calm) { this.fx.flash = 1; this.fx.shake = 0.5; } }
        else if (k === 'tithe') { this.fx.tide = 1; }
        else if (k === 'whisper') { this.fx.song = 1; }
        else if (k === 'possess') { this.fx.frost = 1; this.fx.frostReel = e.reel; }
        this.fx.flare = 1;
        return 1.1;
    }
    armed(e) {
        this.fx.flare = 1;
        if (!this.calm) this.fx.flash = Math.max(this.fx.flash, 0.25);
        return 1.3;
    }
    gamble(e) {
        this.coin = { t0: this.time, dur: 1.0, face: e.flip, win: e.win };
        return 1.5;
    }
    collect(amount) {
        this.burstCoins(Math.min(40, 4 + Math.round(amount / 4)), false, true);
        return 0.5;
    }
    rescue(n) {
        const target = this.domCenter('hud-coins');
        for (let i = 0; i < n; i++) {
            this.parts.push({ kind: 'coin', x: this.X(50 + (i - n / 2) * 3), y: this.Y(116), tx: target.x, ty: target.y, t: 0, dur: 1.0, delay: i * 0.05, rot: i });
        }
        this.fx.flare = 0.6;
        return 1.0;
    }

    burstCoins(n, big, toHud = true) {
        const target = this.domCenter('hud-coins');
        for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU, sp = (big ? 220 : 140) * (0.4 + Math.random());
            this.parts.push({
                kind: 'coin', x: this.X(50), y: this.Y(WIN.y + WIN.h / 2), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
                tx: toHud ? target.x : null, ty: target.y, t: 0, dur: 1.1 + Math.random() * 0.5, delay: Math.random() * 0.25, rot: Math.random() * 6,
            });
        }
    }
    domCenter(id) {
        const el = document.getElementById(id);
        const r = el?.getBoundingClientRect();
        if (!r || !r.width) return { x: this.w - 60, y: 24 };
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }

    // ------------------------------------------------------------------ the frame
    frame(dt, time, D) {
        this.time = time;
        this.D = D || this.D;
        this.resize();
        if (!this.cabinet) this.cabinet = this.renderCabinet();
        const { ctx } = this;
        const fx = this.fx;
        const u = clamp((this.D.unrest || 0) / UNREST.max, 0, 1);
        const armed = this.D.haunt;

        // reels
        for (let r = 0; r < REELS; r++) {
            const a = this.anim[r];
            if (!a) continue;
            const k = (time - a.t0) / a.dur;
            if (k <= 0) { this.pos[r] = a.from; continue; }
            if (k >= 1) {
                this.pos[r] = mod(a.to, STRIP_LEN);
                if (a.possessed) this.override[r] = a.possessed;
                this.anim[r] = null;
                this.bounce = this.bounce || [0, 0, 0];
                this.bounce[r] = 1;
                const lastOne = !this.anim.some(Boolean);
                this.hooks.reelStop(r, lastOne, !!a.possessed);
                if (lastOne) this.hooks.allStopped();
                continue;
            }
            this.pos[r] = a.from + (a.to - a.from) * easeOutCubic(k);
        }
        if (this.bounce) for (let r = 0; r < REELS; r++) this.bounce[r] = Math.max(0, this.bounce[r] - dt * 4);

        // decay effects
        fx.flash = Math.max(0, fx.flash - dt * 2.5);
        fx.shake = Math.max(0, fx.shake - dt * 1.5);
        fx.red = Math.max(0, fx.red - dt * 0.9);
        fx.flare = Math.max(0, fx.flare - dt * 0.7);
        fx.lever = Math.max(0, fx.lever - dt * 2.2);
        fx.rain = Math.max(armed === 'storm' ? 0.6 : 0, fx.rain - dt);
        fx.tide = Math.max(0, fx.tide - dt * 0.45);
        fx.song = Math.max(0, fx.song - dt * 0.35);
        if (fx.frost > 0 && !this.anim[fx.frostReel] && this.override[fx.frostReel]) fx.frost = Math.max(0.35, fx.frost - dt * 0.4);
        if (!this.override.some(Boolean)) fx.frost = Math.max(0, fx.frost - dt);
        this.winT = Math.max(0.25, this.winT - dt * 0.6);
        this.curseT = Math.max(0, this.curseT - dt * 0.5);
        this.letterT = Math.max(0, this.letterT - dt * 0.7);

        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.w, this.h);
        // a dark vignette over the backdrop, deeper as the captain stirs
        const vg = ctx.createRadialGradient(this.w / 2, this.h * 0.45, Math.min(this.w, this.h) * 0.25, this.w / 2, this.h * 0.5, Math.max(this.w, this.h) * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, `rgba(0,6,8,${0.55 + u * 0.3})`);
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, this.w, this.h);

        let sx = 0, sy = 0;
        if (fx.shake > 0 && !this.calm) { sx = (Math.random() - 0.5) * 10 * fx.shake; sy = (Math.random() - 0.5) * 8 * fx.shake; }
        ctx.save();
        ctx.translate(sx, sy);
        this.drawCaptainBehind(u, armed, time);
        this.drawFog(time, u, armed, 0);
        ctx.drawImage(this.cabinet, 0, 0, this.w, this.h);
        this.drawLever();
        this.drawReels(time, u, armed);
        this.drawLines(time);
        this.drawPaylineLamps();
        this.drawShelf(time, armed);
        this.drawGauge(time, u, armed);
        this.drawCoin(time);
        this.drawFog(time, u, armed, 1);
        ctx.restore();

        this.drawWeather(dt, time);
        this.drawParts(dt);
        // the lamps dim as unrest climbs: a slow breath, never a blink (1.0.0 blacked the screen out for a frame or two
        // at random once the gauge passed 60%, which read as the screen flickering)
        if (!this.calm && u > 0.6) {
            ctx.fillStyle = `rgba(0,0,0,${(u - 0.6) * 0.3 * (0.5 + 0.5 * Math.sin(time * 1.1))})`;
            ctx.fillRect(0, 0, this.w, this.h);
        }
        if (fx.flash > 0) { ctx.fillStyle = `rgba(225,245,255,${fx.flash * 0.6})`; ctx.fillRect(0, 0, this.w, this.h); }
        if (fx.red > 0) {
            const rg = ctx.createRadialGradient(this.w / 2, this.h / 2, Math.min(this.w, this.h) * 0.2, this.w / 2, this.h / 2, Math.max(this.w, this.h) * 0.7);
            rg.addColorStop(0, 'rgba(120,0,0,0)'); rg.addColorStop(1, `rgba(150,10,5,${fx.red * 0.55})`);
            ctx.fillStyle = rg; ctx.fillRect(0, 0, this.w, this.h);
        }
    }

    // ------------------------------------------------------------------ the cabinet (static, cached per size)
    renderCabinet() {
        const c = document.createElement('canvas');
        c.width = Math.round(this.w * this.dpr); c.height = Math.round(this.h * this.dpr);
        const ctx = c.getContext('2d');
        ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
        const lw = 1 / this.s;              // one css pixel in mu

        // shadow on the planks
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(50, 121, 60, 4, 0, 0, TAU); ctx.fill();

        // body
        const body = new Path2D();
        roundRect(body, -1, 14, 102, 106, 5);
        const wood = ctx.createLinearGradient(-1, 0, 101, 0);
        wood.addColorStop(0, '#1d120b'); wood.addColorStop(0.15, '#3b2617'); wood.addColorStop(0.5, '#4a3020');
        wood.addColorStop(0.85, '#3b2617'); wood.addColorStop(1, '#1d120b');
        ctx.fillStyle = wood; ctx.fill(body);
        ctx.save(); ctx.clip(body);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.35;
        for (let x = 3; x < 101; x += 7.5) { ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x + 0.6, 120); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,220,170,0.05)'; ctx.lineWidth = 0.25;
        for (let i = 0; i < 40; i++) {
            const x = (i * 37.7) % 100, y = 16 + (i * 53.3) % 100;
            ctx.beginPath(); ctx.ellipse(x, y, 2.4, 0.8, 0.2, 0, TAU); ctx.stroke();
        }
        ctx.restore();
        ctx.strokeStyle = '#a8813f'; ctx.lineWidth = 1.2; ctx.stroke(body);
        ctx.strokeStyle = 'rgba(255,230,160,0.35)'; ctx.lineWidth = lw; ctx.stroke(body);

        // marquee crest
        const crest = new Path2D();
        crest.moveTo(-3, 22); crest.lineTo(-3, 12);
        crest.bezierCurveTo(10, 4, 30, -2, 50, -3);
        crest.bezierCurveTo(70, -2, 90, 4, 103, 12);
        crest.lineTo(103, 22); crest.closePath();
        const cg = ctx.createLinearGradient(0, -3, 0, 22);
        cg.addColorStop(0, '#5a3a22'); cg.addColorStop(1, '#2a1a0f');
        ctx.fillStyle = cg; ctx.fill(crest);
        ctx.strokeStyle = '#c59a4a'; ctx.lineWidth = 1.4; ctx.stroke(crest);
        // brass rivets along the crest
        ctx.fillStyle = '#e0b866';
        for (let i = 0; i <= 12; i++) {
            const t = i / 12, x = -1 + t * 102;
            const y = 13 - Math.sin(t * Math.PI) * 13.5 + 1.6;
            ctx.beginPath(); ctx.arc(x, y, 0.55, 0, TAU); ctx.fill();
        }
        // the title, carved and gilded
        ctx.save();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `400 11px 'Pirata One', 'IM Fell English', serif`;
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillText('One More Spin', 50.4, 11.4);
        const tg = ctx.createLinearGradient(0, 6, 0, 16);
        tg.addColorStop(0, '#fff0b8'); tg.addColorStop(0.5, '#e0b45c'); tg.addColorStop(1, '#8c6224');
        ctx.fillStyle = tg; ctx.fillText('One More Spin', 50, 11);
        ctx.restore();

        // the glass frame
        const fr = new Path2D(); roundRect(fr, WIN.x - 2.5, WIN.y - 2.5, WIN.w + 5, WIN.h + 5, 3.5);
        ctx.fillStyle = '#7d5a26'; ctx.fill(fr);
        const fg = ctx.createLinearGradient(0, WIN.y - 3, 0, WIN.y + WIN.h + 3);
        fg.addColorStop(0, '#f3d48d'); fg.addColorStop(0.5, '#9b7032'); fg.addColorStop(1, '#e8c477');
        ctx.strokeStyle = fg; ctx.lineWidth = 1.6; ctx.stroke(fr);
        ctx.fillStyle = '#090d0e';
        ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);

        // the shelf plate and the gauge tube
        const sh = new Path2D(); roundRect(sh, WIN.x, SHELF.y, WIN.w, SHELF.h, 2);
        const sg = ctx.createLinearGradient(0, SHELF.y, 0, SHELF.y + SHELF.h);
        sg.addColorStop(0, '#2a1b10'); sg.addColorStop(1, '#170e08');
        ctx.fillStyle = sg; ctx.fill(sh);
        ctx.strokeStyle = 'rgba(214,176,104,0.45)'; ctx.lineWidth = 0.5; ctx.stroke(sh);
        const gt = new Path2D(); roundRect(gt, GAUGE.x - 1, GAUGE.y - 1, GAUGE.w + 2, GAUGE.h + 2, (GAUGE.h + 2) / 2);
        ctx.fillStyle = '#0a1214'; ctx.fill(gt);
        ctx.strokeStyle = '#b48a44'; ctx.lineWidth = 0.9; ctx.stroke(gt);
        if (this.sym.ghost.complete && this.sym.ghost.naturalWidth) ctx.drawImage(this.sym.ghost, GAUGE.x - 9, GAUGE.y - 3.5, 10, 10);
        if (this.sym.skull.complete && this.sym.skull.naturalWidth) ctx.drawImage(this.sym.skull, GAUGE.x + GAUGE.w - 0.5, GAUGE.y - 3, 9, 9);

        // feet and the coin slot
        ctx.fillStyle = '#c59a4a';
        ctx.fillRect(3, 119, 12, 2.2); ctx.fillRect(85, 119, 12, 2.2);
        ctx.fillStyle = '#0a0705'; ctx.fillRect(46, 16.5, 8, 1.3);
        ctx.strokeStyle = '#c59a4a'; ctx.lineWidth = 0.4; ctx.strokeRect(45.5, 16, 9, 2.3);
        return c;
    }

    drawLever() {
        const { ctx } = this;
        const pull = this.fx.lever > 0 ? Math.sin(Math.min(1, (1 - this.fx.lever) * 1.4) * Math.PI) : 0;
        const tipY = LEVER.y - 22 + pull * 34;
        ctx.save();
        ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * (this.ox + (this.shakeX || 0)), this.dpr * this.oy);
        // the housing
        ctx.fillStyle = '#7d5a26';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(100, LEVER.y - 3, 6, 12, 2) : ctx.rect(100, LEVER.y - 3, 6, 12); ctx.fill();
        ctx.strokeStyle = '#e8c477'; ctx.lineWidth = 0.6; ctx.stroke();
        // the rod
        ctx.strokeStyle = '#c9c2b0'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(103, LEVER.y + 3); ctx.lineTo(106, tipY); ctx.stroke();
        // the knob
        const kg = ctx.createRadialGradient(105, tipY - 1.2, 0.5, 106, tipY, 4);
        kg.addColorStop(0, '#ff9b85'); kg.addColorStop(0.5, '#a3241a'); kg.addColorStop(1, '#3a0805');
        ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(106, tipY, 3.8, 0, TAU); ctx.fill();
        ctx.restore();
    }

    // ------------------------------------------------------------------ the reels
    drawReels(time, u, armed) {
        const { ctx } = this;
        ctx.save();
        ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
        for (let r = 0; r < REELS; r++) {
            const x = reelX(r);
            ctx.save();
            ctx.beginPath(); ctx.rect(x, WIN.y + 1, REEL_W, WIN.h - 2); ctx.clip();
            // the drum: ivory, darker toward its top and bottom edges
            const dg = ctx.createLinearGradient(0, WIN.y, 0, WIN.y + WIN.h);
            dg.addColorStop(0, '#2c2519'); dg.addColorStop(0.18, '#b7a88a'); dg.addColorStop(0.5, '#e6dcc4');
            dg.addColorStop(0.82, '#b7a88a'); dg.addColorStop(1, '#2c2519');
            ctx.fillStyle = dg; ctx.fillRect(x, WIN.y, REEL_W, WIN.h);

            const a = this.anim[r];
            const speed = a ? Math.max(0, 1 - (time - a.t0) / a.dur) : 0;
            const p = this.pos[r];
            const bounce = this.bounce ? Math.sin((1 - this.bounce[r]) * Math.PI * 2) * this.bounce[r] * 0.12 : 0;
            const mid = rowY(1) + CELL / 2;
            const base = Math.floor(p);
            for (let j = -2; j <= 2; j++) {
                const i = base + j;
                const yc = mid + (i - p + bounce) * CELL;
                let id = STRIPS[r][mod(i, STRIP_LEN)];
                if (!a && this.override[r]) {
                    const row = Math.round(yc - rowY(0) - CELL / 2) / CELL;
                    if (row >= -0.5 && row <= 2.5) id = this.override[r][clamp(Math.round(row), 0, 2)];
                }
                // cylinder: symbols squash toward the edges of the drum
                const ang = (yc - (WIN.y + WIN.h / 2)) / (WIN.h / 2) * 1.05;
                const sq = Math.max(0.15, Math.cos(ang));
                const img = this.sym[id];
                if (!img?.complete || !img.naturalWidth) continue;
                const sz = CELL * 0.88;
                ctx.globalAlpha = speed > 0.3 ? 0.55 : 1;
                ctx.drawImage(img, x + (REEL_W - sz) / 2, yc - (sz * sq) / 2, sz, sz * sq);
                if (speed > 0.15) {             // motion blur: ghost copies along the travel
                    ctx.globalAlpha = 0.18 * speed;
                    ctx.drawImage(img, x + (REEL_W - sz) / 2, yc - (sz * sq) / 2 - CELL * 0.25, sz, sz * sq);
                    ctx.drawImage(img, x + (REEL_W - sz) / 2, yc - (sz * sq) / 2 - CELL * 0.5, sz, sz * sq);
                }
                ctx.globalAlpha = 1;
            }
            // frost on a possessed reel
            if (this.fx.frost > 0 && this.fx.frostReel === r) this.drawFrost(x, time);
            // the edge shading of the drum
            const eg = ctx.createLinearGradient(x, 0, x + REEL_W, 0);
            eg.addColorStop(0, 'rgba(0,0,0,0.35)'); eg.addColorStop(0.12, 'rgba(0,0,0,0)');
            eg.addColorStop(0.88, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,0.35)');
            ctx.fillStyle = eg; ctx.fillRect(x, WIN.y, REEL_W, WIN.h);
            ctx.restore();
            // a held reel glows
            if (this.held[r]) {
                ctx.strokeStyle = `rgba(127,245,220,${0.7 + Math.sin(time * 5) * 0.2})`;
                ctx.lineWidth = 0.9;
                ctx.strokeRect(x + 0.4, WIN.y + 1.4, REEL_W - 0.8, WIN.h - 2.8);
            }
        }

        // the captain in the glass: a reflection that grows stronger as he stirs
        const cap = this.captain;
        if (cap.complete && cap.naturalWidth) {
            const k = armed ? 0.32 + Math.sin(time * 3) * 0.08 : 0.04 + u * 0.16;
            const a = clamp(k + this.fx.flare * 0.3, 0, 0.6);
            if (a > 0.01) {
                ctx.save();
                ctx.beginPath(); ctx.rect(WIN.x, WIN.y, WIN.w, WIN.h); ctx.clip();
                ctx.globalCompositeOperation = 'screen';
                ctx.globalAlpha = a;
                const h = WIN.h * 1.9, w = h * cap.naturalWidth / cap.naturalHeight;
                const drift = Math.sin(time * 0.4) * 3;
                ctx.drawImage(cap, 50 - w / 2 + drift, WIN.y - 4 + Math.sin(time * 0.7) * 1.5, w, h);
                ctx.restore();
            }
        }
        // glass sheen
        const gl = ctx.createLinearGradient(WIN.x, WIN.y, WIN.x + WIN.w, WIN.y + WIN.h);
        gl.addColorStop(0, 'rgba(255,255,255,0.10)'); gl.addColorStop(0.35, 'rgba(255,255,255,0)');
        gl.addColorStop(0.6, 'rgba(255,255,255,0)'); gl.addColorStop(0.68, 'rgba(255,255,255,0.06)'); gl.addColorStop(0.75, 'rgba(255,255,255,0)');
        ctx.fillStyle = gl; ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
        ctx.restore();
    }

    drawFrost(x, time) {
        const { ctx } = this;
        const a = this.fx.frost;
        ctx.save();
        ctx.globalAlpha = 0.55 * a;
        const fg = ctx.createLinearGradient(0, WIN.y, 0, WIN.y + WIN.h);
        fg.addColorStop(0, 'rgba(200,255,250,0.8)'); fg.addColorStop(0.5, 'rgba(127,245,220,0.15)'); fg.addColorStop(1, 'rgba(200,255,250,0.8)');
        ctx.fillStyle = fg; ctx.fillRect(x, WIN.y, REEL_W, WIN.h);
        ctx.globalAlpha = 0.8 * a;
        ctx.strokeStyle = '#e8fffb'; ctx.lineWidth = 0.25;
        for (let i = 0; i < 14; i++) {
            const sx = x + ((i * 7.3) % REEL_W), sy = WIN.y + ((i * 13.7) % WIN.h);
            for (let b = 0; b < 3; b++) {
                const ang = i + b * 2.1;
                ctx.beginPath(); ctx.moveTo(sx, sy);
                ctx.lineTo(sx + Math.cos(ang) * 3.5, sy + Math.sin(ang) * 3.5);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    drawLines(time) {
        const { ctx } = this;
        ctx.save();
        ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
        const path = (line, n) => {
            ctx.beginPath();
            LINES[line].forEach((row, r) => {
                const x = reelX(r) + REEL_W / 2, y = rowY(row) + CELL / 2;
                if (r === 0) ctx.moveTo(x - REEL_W / 2, y); else ctx.lineTo(x, y);
                if (r === REELS - 1) ctx.lineTo(x + REEL_W / 2, y);
            });
        };
        if (this.wins.length) {
            const pulse = 0.6 + Math.sin(time * 8) * 0.4;
            for (const w of this.wins) {
                ctx.strokeStyle = `rgba(255,214,110,${this.winT * 0.5})`; ctx.lineWidth = 3;
                path(w.line); ctx.stroke();
                ctx.strokeStyle = `rgba(255,248,210,${this.winT})`; ctx.lineWidth = 0.9;
                path(w.line); ctx.stroke();
                for (let r = 0; r < w.n; r++) {
                    const row = LINES[w.line][r];
                    ctx.strokeStyle = `rgba(255,220,120,${this.winT * pulse})`; ctx.lineWidth = 0.8;
                    ctx.strokeRect(reelX(r) + 1, rowY(row) + 0.6, REEL_W - 2, CELL - 1.2);
                }
            }
        }
        if (this.curseT > 0) for (const l of this.curseLines) {
            ctx.strokeStyle = `rgba(230,50,40,${this.curseT})`; ctx.lineWidth = 2.2;
            path(l); ctx.stroke();
        }
        if (this.letterT > 0) for (const c of this.letterCells) {
            const r = Math.floor(c / ROWS), row = c % ROWS;
            ctx.fillStyle = `rgba(255,240,200,${this.letterT * 0.35})`;
            ctx.fillRect(reelX(r) + 0.5, rowY(row) + 0.5, REEL_W - 1, CELL - 1);
        }
        ctx.restore();
    }

    drawPaylineLamps() {
        const { ctx } = this;
        const played = BETS[this.D.bet ?? 1].lines;
        ctx.save();
        ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `700 3.6px 'IM Fell English', serif`;
        const lamp = (x, y, i) => {
            const on = i < played;
            const win = this.wins.some((w) => w.line === i);
            ctx.fillStyle = win ? '#fff3c4' : on ? '#e0b45c' : '#3a2a18';
            ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill();
            ctx.strokeStyle = '#6b4a1f'; ctx.lineWidth = 0.4; ctx.stroke();
            ctx.fillStyle = on ? '#2a1a08' : '#6b5638';
            ctx.fillText(String(i + 1), x, y + 0.2);
        };
        for (let i = 0; i < LINES.length; i++) {
            const L = LINES[i];
            const yl = i === 3 ? WIN.y + 3 : i === 4 ? WIN.y + WIN.h - 3 : rowY(L[0]) + CELL / 2;
            const yr = i === 3 ? WIN.y + WIN.h - 3 : i === 4 ? WIN.y + 3 : rowY(L[2]) + CELL / 2;
            lamp(WIN.x - 4.6, yl, i);
            lamp(WIN.x + WIN.w + 4.6, yr, i);
        }
        ctx.restore();
    }

    drawShelf(time, armed) {
        if (!armed) return;
        const { ctx } = this;
        const NAMES = { possess: 'He reaches for a reel', storm: 'A storm is rising', tithe: 'The tide is turning', whisper: 'Someone is singing' };
        ctx.save();
        ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `italic 400 5px 'IM Fell English', serif`;
        ctx.shadowColor = '#7ff5dc'; ctx.shadowBlur = 6;
        ctx.fillStyle = `rgba(210,255,246,${0.75 + Math.sin(time * 4) * 0.25})`;
        ctx.fillText(NAMES[armed] || '', 50, SHELF.y + SHELF.h / 2 + 0.3);
        ctx.restore();
    }

    drawGauge(time, u, armed) {
        const { ctx } = this;
        ctx.save();
        ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
        const fill = armed ? 1 : u;
        const w = GAUGE.w * fill;
        if (w > 0.5) {
            const g = ctx.createLinearGradient(GAUGE.x, 0, GAUGE.x + GAUGE.w, 0);
            g.addColorStop(0, '#1f8f7c'); g.addColorStop(0.7, '#7ff5dc'); g.addColorStop(1, '#e6fffa');
            ctx.fillStyle = g;
            ctx.globalAlpha = armed ? 0.7 + Math.sin(time * 6) * 0.3 : 0.9;
            ctx.beginPath(); roundRect(ctx, GAUGE.x, GAUGE.y, w, GAUGE.h, GAUGE.h / 2); ctx.fill();
            // bubbles
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            for (let i = 0; i < 6; i++) {
                const bx = GAUGE.x + ((time * (4 + i) * 3 + i * 17) % Math.max(1, w));
                ctx.beginPath(); ctx.arc(bx, GAUGE.y + GAUGE.h / 2 + Math.sin(time * 3 + i) * 1.2, 0.5, 0, TAU); ctx.fill();
            }
            ctx.globalAlpha = 1;
        }
        ctx.restore();
    }

    drawCoin(time) {
        const c = this.coin;
        if (!c) return;
        const { ctx } = this;
        const k = clamp((time - c.t0) / c.dur, 0, 1);
        const turns = 7;
        const phase = k < 1 ? easeOutCubic(k) * turns * Math.PI : turns * Math.PI;
        let face = Math.cos(phase) >= 0 ? 'heads' : 'tails';
        if (k >= 1) face = c.face;
        const sq = k >= 1 ? 1 : Math.abs(Math.cos(phase));
        const hop = Math.sin(k * Math.PI) * 18;
        const cx = 50, cy = WIN.y + WIN.h / 2 - hop, R = 15;
        ctx.save();
        ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.h);
        ctx.translate(cx, cy);
        ctx.scale(1, Math.max(0.06, sq));
        const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, R);
        if (face === 'heads') { g.addColorStop(0, '#fff1b0'); g.addColorStop(0.6, '#d8a843'); g.addColorStop(1, '#7a5418'); }
        else { g.addColorStop(0, '#f2f2ee'); g.addColorStop(0.6, '#a9a9a2'); g.addColorStop(1, '#4b4b46'); }
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
        ctx.strokeStyle = face === 'heads' ? '#5a3c0e' : '#2e2e2a'; ctx.lineWidth = 0.8; ctx.stroke();
        const img = this.sym[face === 'heads' ? 'doubloon' : 'skull'];
        if (img.complete && img.naturalWidth) ctx.drawImage(img, -R * 0.75, -R * 0.75, R * 1.5, R * 1.5);
        ctx.restore();
        if (k >= 1) {
            ctx.save();
            ctx.setTransform(this.dpr * this.s, 0, 0, this.dpr * this.s, this.dpr * this.ox, this.dpr * this.oy);
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.font = `400 8px 'Pirata One', serif`;
            ctx.fillStyle = c.win ? '#ffe9a6' : '#ffb3a8';
            ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
            ctx.fillText(face === 'heads' ? 'Heads' : 'Tails', cx, WIN.y + WIN.h - 7);
            ctx.restore();
        }
        if (time > c.t0 + c.dur + 1.6) this.coin = null;
    }

    // ------------------------------------------------------------------ the captain, the fog, the weather
    drawCaptainBehind(u, armed, time) {
        const cap = this.captain;
        if (!cap.complete || !cap.naturalWidth) return;
        const { ctx } = this;
        const a = clamp((armed ? 0.55 : 0.08 + u * 0.35) + this.fx.flare * 0.3 + Math.sin(time * 1.3) * 0.03, 0, 0.85);
        const h = 150 * this.s, w = h * cap.naturalWidth / cap.naturalHeight;
        const x = this.X(50) - w / 2 + Math.sin(time * 0.35) * 6;
        const y = this.Y(-38) + Math.sin(time * 0.6) * 5;
        // softened once (a blurred copy), not with a canvas filter every frame: a filter whose radius changes each frame
        // is slow on phones and drops frames there
        if (!this.capSoft) this.capSoft = softCopy(cap, Math.max(1, cap.naturalHeight / 300));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(this.calm ? cap : this.capSoft, x, y, w, h);
        ctx.restore();
    }

    makeFog() {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const g = c.getContext('2d');
        const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        rg.addColorStop(0, 'rgba(200,235,230,0.55)'); rg.addColorStop(0.5, 'rgba(160,210,205,0.2)'); rg.addColorStop(1, 'rgba(140,190,190,0)');
        g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
        return c;
    }
    drawFog(time, u, armed, layer) {
        const { ctx } = this;
        const n = layer ? 5 : 7;
        const base = layer ? 0.1 + u * 0.25 : 0.15 + u * 0.3;
        const a = clamp(base + (armed ? 0.15 : 0) + this.fx.tide * 0.2, 0, 0.7);
        ctx.save();
        ctx.globalAlpha = a;
        for (let i = 0; i < n; i++) {
            const sp = (layer ? 14 : 8) * (1 + (i % 3) * 0.4);
            const W = this.w * (0.5 + (i % 3) * 0.2), H = W * 0.35;
            const x = mod(i * 397 + time * sp * (i % 2 ? 1 : -1), this.w + W) - W;
            const y = layer ? this.h - H * (0.6 + (i % 2) * 0.3) : this.h * (0.35 + (i % 4) * 0.15) - H / 2;
            ctx.drawImage(this.fog, x, y, W, H);
        }
        ctx.restore();
    }

    drawWeather(dt, time) {
        const { ctx, fx } = this;
        if (fx.rain > 0) {
            ctx.save();
            ctx.strokeStyle = `rgba(190,220,230,${clamp(fx.rain, 0, 1) * 0.35})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 0; i < 90; i++) {
                const x = mod(i * 97.3 + time * 220, this.w + 60) - 30;
                const y = mod(i * 53.1 + time * 900, this.h + 40) - 20;
                ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 22);
            }
            ctx.stroke();
            ctx.restore();
        }
        if (fx.tide > 0) {                       // the sea rises over the planks and draws back
            const k = Math.sin(clamp(fx.tide, 0, 1) * Math.PI);
            const top = this.h - k * this.h * 0.38;
            ctx.save();
            const g = ctx.createLinearGradient(0, top, 0, this.h);
            g.addColorStop(0, 'rgba(90,190,180,0.35)'); g.addColorStop(0.2, 'rgba(10,60,70,0.55)'); g.addColorStop(1, 'rgba(2,20,28,0.8)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(0, this.h);
            for (let x = 0; x <= this.w + 20; x += 20) ctx.lineTo(x, top + Math.sin(x * 0.02 + time * 3) * 8);
            ctx.lineTo(this.w, this.h); ctx.closePath(); ctx.fill();
            ctx.restore();
        }
        if (fx.song > 0) {                       // a warm beam from far off, sweeping across, and motes
            const k = clamp(fx.song, 0, 1);
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            const ang = -0.5 + (1 - k) * 1.2;
            const ox = -this.w * 0.1, oy = this.h * 0.25;
            ctx.translate(ox, oy); ctx.rotate(ang * 0.4);
            const g = ctx.createLinearGradient(0, 0, this.w * 1.3, 0);
            g.addColorStop(0, `rgba(255,214,140,${0.45 * k})`); g.addColorStop(1, 'rgba(255,214,140,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(this.w * 1.3, -this.h * 0.25); ctx.lineTo(this.w * 1.3, this.h * 0.25); ctx.lineTo(0, 8); ctx.fill();
            ctx.restore();
            ctx.save();
            ctx.fillStyle = `rgba(255,236,190,${0.7 * k})`;
            for (let i = 0; i < 24; i++) {
                const x = mod(i * 71.3 + time * 18, this.w);
                const y = this.h - mod(i * 37.9 + time * 30, this.h);
                ctx.beginPath(); ctx.arc(x, y, 1.4 + (i % 3) * 0.6, 0, TAU); ctx.fill();
            }
            ctx.restore();
        }
    }

    drawParts(dt) {
        const { ctx } = this;
        const coin = this.sym.doubloon, letter = this.sym.letter;
        const keep = [];
        for (const p of this.parts) {
            if (p.delay > 0) { p.delay -= dt; keep.push(p); continue; }
            p.t += dt;
            const k = clamp(p.t / p.dur, 0, 1);
            let x, y;
            if (p.vx !== undefined && p.tx === null) {             // free coins (a collect without a target)
                p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; x = p.x; y = p.y;
            } else if (p.vx !== undefined) {                         // burst, then home to the HUD
                if (k < 0.45) { p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.hx = p.x; p.hy = p.y; x = p.x; y = p.y; }
                else { const q = easeOutCubic((k - 0.45) / 0.55); x = p.hx + (p.tx - p.hx) * q; y = p.hy + (p.ty - p.hy) * q; }
            } else {
                const q = easeOutCubic(k);
                x = p.x + (p.tx - p.x) * q; y = p.y + (p.ty - p.y) * q - Math.sin(k * Math.PI) * 60;
            }
            const img = p.kind === 'coin' ? coin : letter;
            const sz = (p.kind === 'coin' ? 22 : 30) * (1 - k * 0.4);
            if (img.complete && img.naturalWidth) {
                ctx.save();
                ctx.globalAlpha = k > 0.9 ? (1 - k) * 10 : 1;
                ctx.translate(x, y);
                if (p.kind === 'coin') ctx.scale(Math.abs(Math.cos((p.rot || 0) + p.t * 9)) * 0.9 + 0.1, 1);
                ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
                ctx.restore();
            }
            if (k < 1) keep.push(p);
        }
        this.parts = keep;
    }
}

/** A blurred copy of an image, made once. Falls back to the image where canvas filters aren't supported. */
function softCopy(img, blur) {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d');
    if (!('filter' in g)) return img;
    g.filter = `blur(${blur}px)`;
    g.drawImage(img, 0, 0);
    return c;
}

function roundRect(p, x, y, w, h, r) {
    p.moveTo(x + r, y);
    p.arcTo(x + w, y, x + w, y + h, r);
    p.arcTo(x + w, y + h, x, y + h, r);
    p.arcTo(x, y + h, x, y, r);
    p.arcTo(x, y, x + w, y, r);
    p.closePath();
}
