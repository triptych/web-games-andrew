// The room behind the desk, on the full-window canvas: the wall, the lamp, and the window onto the valley
// (snow from night 3, a light on the mountain where Hollow Pine was). Reads G; never changes it.

export class Room {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.flakes = Array.from({ length: 140 }, () => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random() * 1.6, v: 0.02 + Math.random() * 0.05 }));
        this.flash = 0;
        this.resize();
        const onResize = () => this.resize();
        window.addEventListener('resize', onResize);
        window.visualViewport?.addEventListener('resize', onResize);
    }

    resize() {
        const vv = window.visualViewport;
        const w = Math.max(1, Math.round(vv ? vv.width : innerWidth));
        const h = Math.max(1, Math.round(vv ? vv.height : innerHeight));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        if (w === this.w && h === this.h && dpr === this.dpr) return;
        this.w = w; this.h = h; this.dpr = dpr;
        // CSS size in px, never 100vw/100vh
        this.canvas.style.width = w + 'px';
        this.canvas.style.height = h + 'px';
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
    }

    frame(G, dt, time, playing) {
        this.resize();
        const { ctx, w, h } = this;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        // wall
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#1b120c'); g.addColorStop(1, '#090604');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 0.05; ctx.fillStyle = '#d8b48a';
        for (let x = 0; x < w; x += 22) ctx.fillRect(x, 0, 2, h);
        ctx.globalAlpha = 1;

        // the window: centred on the title, high on the right while playing
        const ww = Math.min(w * 0.5, 420), wh = ww * 0.62;
        const wx = playing ? w - ww - 20 : (w - ww) / 2, wy = playing ? 70 : Math.max(60, h * 0.12);
        const snow = G && G.night >= 3;
        ctx.save();
        ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
        const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
        sky.addColorStop(0, snow ? '#1c2230' : '#0b1430'); sky.addColorStop(1, snow ? '#3a3e48' : '#1d2b4a');
        ctx.fillStyle = sky; ctx.fillRect(wx, wy, ww, wh);
        if (!snow) { // stars and the moon
            ctx.fillStyle = '#dfe8ff';
            for (let i = 0; i < 40; i++) { const sx = wx + ((i * 97) % 100) / 100 * ww, sy = wy + ((i * 53) % 60) / 100 * wh; ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(time * 0.7 + i)); ctx.fillRect(sx, sy, 1.5, 1.5); }
            ctx.globalAlpha = 1;
            ctx.beginPath(); ctx.arc(wx + ww * 0.78, wy + wh * 0.25, wh * 0.09, 0, 7); ctx.fillStyle = '#f2ecd2'; ctx.fill();
        }
        // mountains, and a light where there should be none
        ctx.fillStyle = snow ? '#5a5f6a' : '#101828';
        ctx.beginPath(); ctx.moveTo(wx, wy + wh);
        const peaks = [0.12, 0.55, 0.22, 0.4, 0.33, 0.7, 0.48, 0.3, 0.62, 0.5, 0.8, 0.62, 1, 0.58];
        for (let i = 0; i < peaks.length; i += 2) ctx.lineTo(wx + peaks[i] * ww, wy + peaks[i + 1] * wh);
        ctx.lineTo(wx + ww, wy + wh); ctx.fill();
        if (snow) { ctx.fillStyle = '#c9ced8'; ctx.globalAlpha = 0.5; ctx.fillRect(wx, wy + wh * 0.82, ww, wh * 0.18); ctx.globalAlpha = 1; }
        const glow = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.5)) + this.flash;
        ctx.fillStyle = `rgba(255, 210, 140, ${Math.min(1, glow * 0.8)})`;
        ctx.beginPath(); ctx.arc(wx + ww * 0.29, wy + wh * 0.47, 2.2, 0, 7); ctx.fill();
        if (snow) {
            ctx.fillStyle = '#eef2ff';
            for (const f of this.flakes) {
                f.y += f.v * dt; f.x += Math.sin(time + f.s * 4) * 0.0008;
                if (f.y > 1) { f.y = 0; f.x = Math.random(); }
                ctx.globalAlpha = 0.5 + f.s * 0.25;
                ctx.fillRect(wx + f.x * ww, wy + f.y * wh, f.s, f.s);
            }
            ctx.globalAlpha = 1;
        }
        ctx.restore();
        // frame and mullions
        ctx.strokeStyle = '#3b2a1c'; ctx.lineWidth = 8; ctx.strokeRect(wx, wy, ww, wh);
        ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();

        // the lamp's pool of light
        const lamp = ctx.createRadialGradient(w * 0.15, h * 0.1, 10, w * 0.15, h * 0.1, Math.max(w, h) * 0.7);
        lamp.addColorStop(0, 'rgba(255, 190, 110, 0.20)'); lamp.addColorStop(1, 'rgba(255, 190, 110, 0)');
        ctx.fillStyle = lamp; ctx.fillRect(0, 0, w, h);
        // desk edge
        ctx.fillStyle = '#2a1a10'; ctx.fillRect(0, h - 30, w, 30);
        this.flash = Math.max(0, this.flash - dt * 0.8);
    }

    onEvents(G, events) {
        for (const e of events) if (e.type === 'clue' || e.type === 'over') this.flash = 1;
    }
}
