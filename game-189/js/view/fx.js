// The layer above everything: coins that fly to the counter, numbers that float up, confetti. It never takes a press.
const IMG = {}, SRC = { coins: 'icon/coin', gems: 'icon/gem', tickets: 'icon/ticket', caps: 'icon/capsule', boost: 'icon/bolt', happy: 'icon/star', xp: 'icon/star' };
for (const k in SRC) { IMG[k] = new Image(); IMG[k].src = `art/${SRC[k]}.webp`; }
const COLORS = ['#ff4d5e', '#ffc531', '#ff6fb5', '#8a5cf6', '#3db8ff', '#3fd6a0'];
export class Fx {
    constructor(canvas, { calm, land, dest }) { Object.assign(this, { c: canvas, g: canvas.getContext('2d'), calm, land, dest, p: [], ray: 0 }); this.resize(); for (const t of [window, window.visualViewport]) t?.addEventListener('resize', () => this.resize()); }
    resize() {
        const v = window.visualViewport, w = Math.round(v?.width || innerWidth), h = Math.round(v?.height || innerHeight), d = Math.min(2, devicePixelRatio || 1);
        this.w = w; this.h = h; this.d = d; this.c.width = w * d; this.c.height = h * d; this.c.style.width = w + 'px'; this.c.style.height = h + 'px';
    }
    /** n pictures burst out of (x, y) and fly to their counter. */
    fly(kind, n, x, y) {
        n = Math.min(this.calm() ? 4 : n, 260 - this.p.length); const to = this.dest(kind);
        for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 30 + Math.random() * 90; this.p.push({ t: -i * 0.018, life: 0.75 + Math.random() * 0.35, k: 'fly', kind, x, y, mx: x + Math.cos(a) * r, my: y + Math.sin(a) * r * 0.8 - 40, to, s: 22 + Math.random() * 12, spin: Math.random() * 6 }); }
    }
    text(s, x, y, { size = 26, color = '#fff', big = false } = {}) { if (this.p.length < 280) this.p.push({ t: 0, life: big ? 1.4 : 0.85, k: 'text', s, x: Math.max(40, Math.min(this.w - 40, x)), y, size, color }); }
    confetti(n = 90) { if (this.calm()) n = 12; for (let i = 0; i < n; i++) this.p.push({ t: -Math.random() * 0.5, life: 2.4, k: 'conf', x: Math.random() * this.w, y: -20, vx: (Math.random() - 0.5) * 90, vy: 160 + Math.random() * 260, c: COLORS[i % 6], s: 6 + Math.random() * 7, spin: Math.random() * 6 }); }
    ring(x, y, color = '#fff') { this.p.push({ t: 0, life: 0.4, k: 'ring', x, y, color }); }
    shards(x, y, n = 8, colors = COLORS) { if (this.calm()) n = 3; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 80 + Math.random() * 190; this.p.push({ t: 0, life: 0.55, k: 'shard', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, c: colors[i % colors.length], s: 3 + Math.random() * 4 }); } }
    frame(dt) {
        const { g, d } = this; if (!this.p.length) { if (this.dirty) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); this.dirty = false; } return; }
        this.dirty = true; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.w, this.h);
        this.p = this.p.filter((p) => {
            p.t += dt; if (p.t < 0) return true; const u = p.t / p.life; if (u >= 1) { if (p.k === 'fly') this.land(p.kind); return false; }
            g.globalAlpha = 1;
            if (p.k === 'fly') {
                const im = IMG[p.kind], o = Math.min(1, u * 2.6), e = 1 - (1 - o) ** 3; let x = p.x + (p.mx - p.x) * e, y = p.y + (p.my - p.y) * e;
                if (u > 0.38 && p.to) { const q = ((u - 0.38) / 0.62) ** 2; x += (p.to.x - x) * q; y += (p.to.y - y) * q; }
                const w = p.s * (kindFlip(p) ? Math.abs(Math.cos(p.t * 9 + p.spin)) * 0.7 + 0.3 : 1); if (im?.complete) g.drawImage(im, x - w / 2, y - p.s / 2, w, p.s);
            } else if (p.k === 'text') {
                g.globalAlpha = Math.min(1, (1 - u) * 2.5); const z = p.size * (u < 0.12 ? 0.6 + u * 4 : 1.08 - Math.min(0.08, (u - 0.12) * 0.6));
                g.font = `${z}px "Lilita One", "Arial Black", sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = z * 0.2; g.strokeStyle = 'rgba(74,32,110,.9)'; g.strokeText(p.s, p.x, p.y - u * 64); g.fillStyle = p.color; g.fillText(p.s, p.x, p.y - u * 64);
            } else if (p.k === 'ring') { g.globalAlpha = 1 - u; g.strokeStyle = p.color; g.lineWidth = 7 * (1 - u); g.beginPath(); g.arc(p.x, p.y, 20 + u * 60, 0, 7); g.stroke(); }
            else {
                p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'shard') p.vy += 520 * dt; g.globalAlpha = Math.min(1, (1 - u) * 3); g.fillStyle = p.c;
                if (p.k === 'conf') { g.save(); g.translate(p.x + Math.sin(p.t * 3 + p.spin) * 14, p.y); g.rotate(p.t * 3 + p.spin); g.scale(1, Math.cos(p.t * 7 + p.spin)); g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); g.restore(); } else { g.beginPath(); g.arc(p.x, p.y, p.s * (1 - u * 0.6), 0, 7); g.fill(); }
            }
            return true;
        });
        g.globalAlpha = 1;
    }
}
const kindFlip = (p) => p.kind === 'coins';
