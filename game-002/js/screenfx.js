// screenfx.js — effects that fly across the whole page rather than staying on the board:
// gems that sail up to their goal, confetti, star bursts. One transparent canvas, drawn only while something is moving.

import { drawGem } from './art.js';
import { GEMS } from './levels.js';

export function createScreenFx(canvas) {
  const ctx = canvas.getContext('2d');
  let dpr = 1, w = 0, h = 0;
  const items = [];
  let raf = 0;

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }
  size();
  window.addEventListener('resize', size);

  function kick() { if (!raf) raf = requestAnimationFrame(loop); }

  function loop(now) {
    raf = 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (now < it.t0) continue;
      const p = Math.min(1, (now - it.t0) / it.dur);
      if (it.kind === 'fly') {
        const e = p * p * (3 - 2 * p);
        const x = (1 - e) * (1 - e) * it.x0 + 2 * (1 - e) * e * it.cx + e * e * it.x1;
        const y = (1 - e) * (1 - e) * it.y0 + 2 * (1 - e) * e * it.cy + e * e * it.y1;
        ctx.save(); ctx.globalAlpha = Math.min(1, 1.4 - p * 0.5);
        if (it.t >= 0) drawGem(ctx, it.t, x, y, it.size * (1 - p * 0.45));
        else { ctx.fillStyle = it.color; ctx.shadowColor = it.color; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(x, y, it.size * 0.35 * (1 - p * 0.4), 0, 7); ctx.fill(); }
        ctx.restore();
        if (p >= 1) { it.arrive?.(); items.splice(i, 1); }
      } else if (it.kind === 'confetti') {
        it.vy += 0.16; it.x += it.vx; it.y += it.vy; it.vx *= 0.995; it.rot += it.vr;
        const life = 1 - p;
        if (p >= 1 || it.y > h + 30) { items.splice(i, 1); continue; }
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot); ctx.scale(1, Math.cos(it.rot * 2.3));
        ctx.globalAlpha = Math.min(1, life * 2); ctx.fillStyle = it.color; ctx.fillRect(-it.s / 2, -it.s / 4, it.s, it.s / 2); ctx.restore();
      } else if (it.kind === 'star') {
        const e = 1 - Math.pow(1 - p, 3);
        ctx.save(); ctx.translate(it.x, it.y); ctx.globalAlpha = 1 - p; ctx.strokeStyle = '#ffe98a'; ctx.lineWidth = 4 * (1 - p) + 1;
        ctx.beginPath(); ctx.arc(0, 0, 10 + e * it.r, 0, 7); ctx.stroke();
        ctx.fillStyle = '#fff6b8';
        for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283 + it.rot, d = e * it.r * 1.2; ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 3.5 * (1 - p), 0, 7); ctx.fill(); }
        ctx.restore();
        if (p >= 1) items.splice(i, 1);
      }
    }
    if (items.length) kick();
    else ctx.clearRect(0, 0, w, h);   // the last frame drew the last gem at its final spot: wipe it, or it stays on screen
  }

  const api = {
    /** A gem (type t) or a coloured dot sails from (x0,y0) to the element `target`. */
    fly(t, x0, y0, target, delay = 0, arrive, color = '#fff') {
      if (!target || items.filter((i) => i.kind === 'fly').length > 36) { arrive?.(); return; }
      const r = target.getBoundingClientRect();
      const x1 = r.left + r.width / 2, y1 = r.top + r.height / 2;
      items.push({ kind: 'fly', t, color, x0, y0, x1, y1, cx: (x0 + x1) / 2 + (Math.random() - 0.5) * 120, cy: Math.min(y0, y1) - 40 - Math.random() * 60, size: 30, t0: performance.now() + delay, dur: 620 + Math.random() * 160, arrive });
      kick();
    },
    confetti(x, y, n = 70, spread = 1) {
      const cols = [...GEMS.map((g) => g.color), '#ffffff', '#ffd35c'];
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2 * spread, v = 5 + Math.random() * 11;
        items.push({ kind: 'confetti', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, s: 6 + Math.random() * 8, color: cols[i % cols.length], t0: performance.now(), dur: 3200 + Math.random() * 1200 });
      }
      kick();
    },
    starBurst(x, y, r = 90) { items.push({ kind: 'star', x, y, r, rot: Math.random(), t0: performance.now(), dur: 800 }); kick(); },
    clear() { items.length = 0; },
  };
  return api;
}
