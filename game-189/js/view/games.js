// The moving parts of the arcade: the wheel, the scratch card, the reels and the coin drop. Every result is already
// decided and paid by the rules before anything here starts to move; these only show it. Each play() returns a promise.
import { WHEEL, REEL, PLINKO, PLINKO_ROWS, SCRATCH } from '../sim/data.js';
import { symArt } from '../ui/bits.js';

const pics = {}, pic = (src) => (pics[src] ??= Object.assign(new Image(), { src }));
function fit(c) { const r = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d); if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; } return d; }
/** Calls f(seconds) every frame until it returns true or the canvas leaves the page. */
const loop = (el, f) => new Promise((done) => { const t0 = performance.now(); const go = (t) => { if (!el.isConnected || f((t - t0) / 1000) === true) done(); else requestAnimationFrame(go); }; requestAnimationFrame(go); });
export const speed = { k: 1 };                      // tests and the calm setting make everything quicker

const WICON = { coins: 'icon/coin', gems: 'icon/gem', tickets: 'icon/ticket', caps: 'icon/capsule', boost: 'icon/bolt' }, WCOL = ['#ff5a6e', '#ffd34d', '#8f63f4', '#4cc3ff', '#ff86c2', '#42d8a5', '#ff9340', '#ffe9b0', '#6f7bff', '#ffbe1a'];
export class Wheel {
    constructor(c, coins) { this.c = c; this.coins = coins; this.a = -Math.PI / 2 - 0.3; for (const k in WICON) pic(`art/${WICON[k]}.webp`).addEventListener('load', () => this.draw()); this.draw(); }
    draw(flash = -1) {
        const { c } = this; fit(c); const g = c.getContext('2d'), R = c.width / 2, r = R * 0.92, st = Math.PI / 5; if (!R) return; g.clearRect(0, 0, c.width, c.height); g.save(); g.translate(R, R);
        g.fillStyle = '#5b2a94'; g.beginPath(); g.arc(0, 0, R * 0.99, 0, 7); g.fill(); g.rotate(this.a);
        WHEEL.forEach(([, p], i) => {
            g.fillStyle = flash === i ? '#fff' : WCOL[i]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, i * st, (i + 1) * st); g.fill(); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = R * 0.012; g.stroke();
            g.save(); g.rotate((i + 0.5) * st); g.translate(r * 0.7, 0); g.rotate(Math.PI / 2); const k = Object.keys(p)[0], im = pics[`art/${WICON[k]}.webp`], z = R * (i === 9 ? 0.34 : 0.24); if (im?.complete && im.naturalWidth) g.drawImage(im, -z / 2, -z * 0.8, z, z);
            const s = i === 9 ? 'JACKPOT' : k === 'boost' ? '×2' : k === 'coins' ? this.coins(p.coins) : '×' + p[k]; g.font = `${R * (i === 9 ? 0.082 : 0.13)}px "Lilita One", sans-serif`; g.textAlign = 'center'; g.lineWidth = R * 0.03; g.strokeStyle = 'rgba(60,20,90,.85)'; g.lineJoin = 'round'; g.strokeText(s, 0, z * 0.62); g.fillStyle = '#fff'; g.fillText(s, 0, z * 0.62); g.restore();
        });
        for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#fff6c8' : '#ffc531'; g.beginPath(); g.arc(Math.cos(i * st / 2) * R * 0.955, Math.sin(i * st / 2) * R * 0.955, R * 0.02, 0, 7); g.fill(); }
        g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, R * 0.17, 0, 7); g.fill(); g.restore();
    }
    async play({ i, at }, sound) {
        const st = Math.PI / 5, from = this.a, tau = Math.PI * 2; let to = -Math.PI / 2 - (i + at) * st; while (to < from + tau * 5) to += tau; const T = 3.8 / speed.k; let n = 0;
        this.skip = false; await loop(this.c, (t) => { const u = this.skip ? 1 : Math.min(1, t / T); this.a = from + (to - from) * (1 - (1 - u) ** 3.4); const k = Math.floor(this.a / st); if (k !== n) { n = k; sound('tick'); } this.draw(); return u >= 1; });
        for (let k = 0; k < 4; k++) { this.draw(k % 2 ? -1 : i); await new Promise((r) => setTimeout(r, 90 / speed.k)); } this.a %= tau; this.draw();
    }
}

/** Foil over nine pictures. Touching a fresh sheet buys the card and starts scratching it, all in one stroke. Rubs off under a finger; finished when the winning three can be seen. */
export class Scratch {
    constructor(box, { sound, dust, done, buy }) {
        Object.assign(this, { box, sound, dust, done, buy, fresh: true }); this.c = box.querySelector('canvas'); this.on = false; let last = null; this.foil();
        const at = (e) => { const r = this.c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
        this.c.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.fresh) this.buy(); if (!this.on) return; try { this.c.setPointerCapture(e.pointerId); } catch { /* made by a test */ } last = at(e); this.rub(last, last); });
        this.c.addEventListener('pointermove', (e) => { if (!last || !this.on) return; e.preventDefault(); const q = at(e); this.rub(last, q); last = q; this.dust(e.clientX, e.clientY); });
        this.c.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });      // the sheet must not scroll instead
        for (const t of ['pointerup', 'pointercancel']) this.c.addEventListener(t, () => { last = null; });
    }
    deal(card) {
        this.card = card; this.on = true; this.fresh = false; this.hit = Array.from({ length: 9 }, () => new Set()); this.box.querySelector('.cells').innerHTML = card.cells.map((s) => `<div class="cell"><img src="${symArt(SCRATCH[s].sym)}" alt=""></div>`).join('');
        this.foil();
    }
    /** A fresh sheet of silver. */
    foil() {
        fit(this.c); const g = this.c.getContext('2d'), { width: w, height: h } = this.c; g.globalCompositeOperation = 'source-over'; const f = g.createLinearGradient(0, 0, w, h); ['#d9d3ea', '#f7f4ff', '#b9b0d4', '#efeaff', '#c5bde0'].forEach((c, i) => f.addColorStop(i / 4, c)); g.fillStyle = f; g.fillRect(0, 0, w, h);
        g.font = `${w / 11}px "Lilita One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(110,84,160,.4)'; for (let i = 0; i < 9; i++) g.fillText('?', (i % 3 + 0.5) * w / 3, (Math.floor(i / 3) + 0.5) * h / 3);
        this.c.style.opacity = 1;
    }
    rub(a, b) {
        const g = this.c.getContext('2d'), { width: w, height: h } = this.c; g.globalCompositeOperation = 'destination-out'; g.lineWidth = w * 0.15; g.lineCap = 'round'; g.beginPath(); g.moveTo(a.x * w, a.y * h); g.lineTo(b.x * w + 0.1, b.y * h); g.stroke(); this.sound('scratch');
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 25));
        for (let k = 0; k <= n; k++) { const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { if (i * i + j * j > 5) continue; const p = Math.floor((x + i * 0.03) * 15), q = Math.floor((y + j * 0.03) * 15); if (p >= 0 && p < 15 && q >= 0 && q < 15) this.hit[Math.floor(q / 5) * 3 + Math.floor(p / 5)].add(q * 15 + p); } }
        if (this.card.cells.every((s, i) => s !== this.card.win || this.hit[i].size >= 13) || this.hit.reduce((n, h) => n + h.size, 0) > 150) this.finish();
    }
    finish() { if (!this.on) return; this.on = false; this.c.style.opacity = 0; this.box.querySelectorAll('.cell').forEach((c, i) => c.classList.toggle('win', this.card.cells[i] === this.card.win)); this.done(); }
}

export class Slots {
    constructor(box) { this.box = box; this.now = [4, 4, 4]; this.reels = [...box.querySelectorAll('.reel')]; this.reels.forEach((r) => { r.innerHTML = `<div class="strip">${this.cells([0, 4, 5])}</div>`; }); }
    cells(a) { return a.map((s) => `<img src="${symArt(REEL[s].sym)}" alt="">`).join(''); }
    async play({ reels }, sound) {
        const rnd = () => Math.floor(Math.random() * REEL.length); this.box.classList.remove('hit');
        await Promise.all(this.reels.map(async (r, i) => {
            const n = 14 + i * 9, list = [rnd(), reels[i], rnd(), ...Array.from({ length: n }, rnd), rnd(), this.now[i], rnd()], s = r.firstChild, T = (900 + i * 550) / speed.k; s.innerHTML = this.cells(list); const step = 100 / list.length;
            const an = s.animate([{ transform: `translateY(${-step * (list.length - 3)}%)` }, { transform: `translateY(1.2%)`, offset: 0.93 }, { transform: 'translateY(0)' }], { duration: T, easing: 'cubic-bezier(.2,.6,.3,1)' }); await an.finished.catch(() => {}); s.innerHTML = this.cells(list.slice(0, 3)); this.now[i] = reels[i]; sound('stop');
        }));
        if (reels[0] === reels[1] && reels[1] === reels[2]) this.box.classList.add('hit');
    }
}

export class Plinko {
    constructor(c, sound) { this.c = c; this.sound = sound; this.balls = []; this.lit = {}; pic('art/icon/coin.webp'); this.run(); }
    async run() { let last = 0; await loop(this.c, (t) => { const dt = Math.min(0.05, t - last); last = t; this.draw(dt); }); for (const b of this.balls) b.done(); }
    play({ path, slot }) { return new Promise((done) => this.balls.push({ path, slot, t: 0, done, row: -1 })); }
    draw(dt) {
        const { c } = this; fit(c); const g = c.getContext('2d'), W = c.width, H = c.height, n = PLINKO_ROWS, dx = W / (n + 1.3), top = H * 0.1, dy = (H * 0.86 - top) / n, X = (r, k) => W / 2 + (k - r / 2) * dx; if (!W) return; g.clearRect(0, 0, W, H);
        for (let r = 0; r < n; r++) for (let k = 0; k <= r; k++) { const l = this.lit[r + ':' + k] || 0; this.lit[r + ':' + k] = Math.max(0, l - dt * 4); g.fillStyle = l > 0 ? '#ffe27a' : '#fff'; g.beginPath(); g.arc(X(r, k), top + r * dy + dy * 0.5, W * (0.011 + l * 0.008), 0, 7); g.fill(); }
        PLINKO.forEach((p, k) => { const l = this.lit['s' + k] || 0; this.lit['s' + k] = Math.max(0, l - dt); g.fillStyle = l > 0 ? '#fff' : p >= 80 ? '#ff4d5e' : p >= 20 ? '#ff9340' : p >= 8 ? '#ffc531' : p >= 4 ? '#8f63f4' : '#6b5a9c'; g.beginPath(); g.roundRect(X(n, k) - dx * 0.46, H * 0.885, dx * 0.92, H * 0.1, W * 0.018); g.fill(); g.fillStyle = l > 0 ? '#5b2a94' : '#fff'; g.font = `${W * 0.044}px "Lilita One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×' + p, X(n, k), H * 0.937); });
        this.balls = this.balls.filter((b) => {
            b.t += dt * speed.k / 0.34; const r = Math.min(n, Math.floor(b.t)), u = b.t - r, k0 = b.path.slice(0, r).reduce((a, x) => a + x, 0);
            if (r > b.row) { b.row = r; if (r < n) { this.lit[r + ':' + k0] = 1; this.sound('peg', r + k0); } }
            if (r >= n) { this.lit['s' + b.slot] = 1.2; b.done(); return false; }
            const x = X(r, k0) + (X(r + 1, k0 + b.path[r]) - X(r, k0)) * u, y = top + r * dy + dy * (0.3 + u) - Math.sin(u * Math.PI) * dy * 0.35, z = W * 0.075, im = pics['art/icon/coin.webp']; if (im?.complete) g.drawImage(im, x - z / 2, y - z / 2, z, z); return true;
        });
    }
}
