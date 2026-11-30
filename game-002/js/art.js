// art.js — pictures. The gems, Jewel's poses and the world backdrops are ElevenLabs paintings (art/*.webp);
// special-gem overlays, ice and crates are drawn here in code. Every picture has a drawn fallback so a
// missing file never leaves a hole in the board.

import { GEMS } from './levels.js';

const files = {
  gems: [0, 1, 2, 3, 4, 5].map((i) => `art/gem-${i}.webp`),
  jewel: { idle: 'art/jewel-idle.webp', cheer: 'art/jewel-cheer.webp', sad: 'art/jewel-sad.webp', hint: 'art/jewel-hint.webp' },
  title: 'art/title.webp',
  bg: ['garden', 'cavern', 'forge', 'peaks', 'aurora'].map((n) => `art/bg-${n}.webp`),
};

function img(src) {
  const i = new Image();
  i.decoding = 'async';
  const p = new Promise((res) => { i.onload = () => res(i); i.onerror = () => { i.failed = true; res(i); }; });
  i.src = src;
  i.ready = p;
  return i;
}

export const art = {
  gems: files.gems.map(img),
  jewel: Object.fromEntries(Object.entries(files.jewel).map(([k, v]) => [k, img(v)])),
  title: img(files.title),
  bg: files.bg.map(img),
  /** Resolves once the board's gems and Jewel's idle pose are in (the rest can arrive later). */
  ready: null,
};
art.ready = Promise.all([...art.gems.map((g) => g.ready), art.jewel.idle.ready]);

const ok = (i) => i && i.complete && !i.failed && i.naturalWidth > 0;

// ---------------------------------------------------------------- gems

const SHAPES = [
  // polygon outlines in a -1..1 box, one per gem, so the fallback keeps six different silhouettes
  Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 6.283), Math.sin((i / 16) * 6.283)]),
  [[-.8, -.5], [-.5, -.8], [.5, -.8], [.8, -.5], [.8, .5], [.5, .8], [-.5, .8], [-.8, .5]],
  [[0, -1], [.87, -.5], [.87, .5], [0, 1], [-.87, .5], [-.87, -.5]],
  [[0, -1], [.95, 0], [0, 1], [-.95, 0]],
  [[0, -1], [.55, -.4], [.8, .25], [.45, .8], [0, 1], [-.45, .8], [-.8, .25], [-.55, -.4]],
  Array.from({ length: 16 }, (_, i) => { const r = i % 2 ? .52 : 1; const a = (i / 16) * 6.283 - 1.57; return [Math.cos(a) * r, Math.sin(a) * r]; }),
];

/** Draw gem type t (0-5) centred on cx,cy, `size` px across. */
export function drawGem(ctx, t, cx, cy, size) {
  const im = art.gems[t];
  if (ok(im)) { ctx.drawImage(im, cx - size / 2, cy - size / 2, size, size); return; }
  const gem = GEMS[t], r = size / 2;
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(r, r);
  const grad = ctx.createLinearGradient(-.7, -.8, .7, .9);
  grad.addColorStop(0, gem.light); grad.addColorStop(.35, gem.color); grad.addColorStop(1, gem.dark);
  ctx.fillStyle = grad; ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = .06;
  ctx.beginPath();
  SHAPES[t].forEach(([x, y], i) => (i ? ctx.lineTo(x * .92, y * .92) : ctx.moveTo(x * .92, y * .92)));
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff66';
  ctx.beginPath(); ctx.ellipse(-.25, -.3, .28, .14, -.6, 0, 7); ctx.fill();
  ctx.restore();
}

let conicOK = null;

/** The glow and marks that make a gem special. kind: 1 row blaster, 2 column blaster, 3 bomb, 4 prism. */
export function drawSpecial(ctx, kind, cx, cy, size, time, t) {
  const r = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.006);
  if (kind === 4) {
    // the prism: a spinning rainbow orb
    ctx.rotate(time * 0.0012);
    if (conicOK === null) conicOK = typeof ctx.createConicGradient === 'function';
    ctx.shadowColor = '#fff'; ctx.shadowBlur = r * 0.6;
    if (conicOK) {
      const cg = ctx.createConicGradient(0, 0, 0);
      ['#ff4d6d', '#ffd23f', '#3fe08a', '#4aa3ff', '#b377ff', '#ff4d6d'].forEach((c, i, a) => cg.addColorStop(i / (a.length - 1), c));
      ctx.fillStyle = cg;
    } else ctx.fillStyle = '#c9a6ff';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    const rg = ctx.createRadialGradient(-r * .2, -r * .25, r * .05, 0, 0, r * .9);
    rg.addColorStop(0, '#ffffffee'); rg.addColorStop(.45, '#ffffff22'); rg.addColorStop(1, '#00000055');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, r * .86, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.arc(0, 0, r * .86, 0, 7); ctx.stroke();
    ctx.restore();
    return;
  }
  // a gold halo for every other special
  const halo = ctx.createRadialGradient(0, 0, r * .5, 0, 0, r * (1.15 + pulse * .08));
  halo.addColorStop(0, '#ffe98a00'); halo.addColorStop(.75, `rgba(255,233,138,${0.28 + pulse * 0.22})`); halo.addColorStop(1, '#ffe98a00');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, r * 1.2, 0, 7); ctx.fill();
  if (kind === 1 || kind === 2) {
    if (kind === 2) ctx.rotate(Math.PI / 2);
    // a bright band across the gem and an arrowhead each end
    const sweep = (time * 0.0016) % 1;
    const band = ctx.createLinearGradient(-r, 0, r, 0);
    band.addColorStop(0, '#fff0'); band.addColorStop(Math.max(0, sweep - .2), '#fff0'); band.addColorStop(sweep, '#ffffffcc'); band.addColorStop(Math.min(1, sweep + .2), '#fff0'); band.addColorStop(1, '#fff0');
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(-r * .8, -r * .13, r * 1.6, r * .26);
    ctx.fillStyle = band; ctx.fillRect(-r * .8, -r * .13, r * 1.6, r * .26);
    ctx.fillStyle = '#fff6b8'; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = r * .35;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * r * 1.02, 0); ctx.lineTo(s * r * .66, -r * .27); ctx.lineTo(s * r * .66, r * .27); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 3) {
    // the bomb: a ring of sparks turning around it, and a hot core
    ctx.rotate(time * 0.002);
    ctx.fillStyle = '#fff3b0'; ctx.shadowColor = '#ff9340'; ctx.shadowBlur = r * .4;
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(r * .98, 0); ctx.lineTo(r * .74, -r * .1); ctx.lineTo(r * .74, r * .1); ctx.closePath(); ctx.fill();
    }
    ctx.rotate(-time * 0.002);
    ctx.shadowBlur = 0;
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, r * .42);
    core.addColorStop(0, '#fffbe0'); core.addColorStop(.5, `rgba(255,170,60,${0.6 + pulse * 0.3})`); core.addColorStop(1, '#ff6a0000');
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, r * .45, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- obstacles (cached per cell size)

const cache = new Map();
function sprite(key, size, draw) {
  const k = key + '@' + size;
  let c = cache.get(k);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = Math.max(1, Math.round(size));
  draw(c.getContext('2d'), c.width);
  cache.set(k, c);
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  return c;
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

export function iceSprite(size, layers) {
  return sprite('ice' + layers, size, (ctx, s) => {
    const p = s * 0.04;
    rr(ctx, p, p, s - p * 2, s - p * 2, s * 0.16);
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, layers > 1 ? '#d8f6ffcc' : '#c9f0ff66'); g.addColorStop(1, layers > 1 ? '#7cc8f0b0' : '#8fd6ff44');
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = layers > 1 ? s * 0.06 : s * 0.035; ctx.strokeStyle = layers > 1 ? '#f2fdffee' : '#e6f9ffaa'; ctx.stroke();
    ctx.strokeStyle = '#ffffff99'; ctx.lineWidth = s * 0.02;
    ctx.beginPath(); ctx.moveTo(s * .16, s * .3); ctx.lineTo(s * .3, s * .16); ctx.moveTo(s * .16, s * .46); ctx.lineTo(s * .46, s * .16); ctx.stroke();
    if (layers > 1) { ctx.beginPath(); ctx.moveTo(s * .55, s * .9); ctx.lineTo(s * .62, s * .68); ctx.lineTo(s * .5, s * .6); ctx.lineTo(s * .58, s * .42); ctx.stroke(); }
  });
}

export function crateSprite(size, hp) {
  return sprite('crate' + hp, size, (ctx, s) => {
    const p = s * 0.07;
    const base = hp > 1 ? ['#8a6a4a', '#5b4430'] : ['#c98f52', '#8a5a2b'];
    rr(ctx, p, p, s - p * 2, s - p * 2, s * 0.1);
    const g = ctx.createLinearGradient(0, 0, 0, s); g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = s * 0.045; ctx.strokeStyle = '#3d2610'; ctx.stroke();
    ctx.strokeStyle = '#3d261088'; ctx.lineWidth = s * 0.03;
    for (const f of [0.38, 0.62]) { ctx.beginPath(); ctx.moveTo(p, s * f); ctx.lineTo(s - p, s * f); ctx.stroke(); }
    ctx.strokeStyle = '#3d2610aa'; ctx.lineWidth = s * 0.05;
    ctx.beginPath(); ctx.moveTo(p * 1.6, p * 1.6); ctx.lineTo(s - p * 1.6, s - p * 1.6); ctx.moveTo(s - p * 1.6, p * 1.6); ctx.lineTo(p * 1.6, s - p * 1.6); ctx.stroke();
    if (hp > 1) {
      ctx.fillStyle = '#c3cad6'; ctx.strokeStyle = '#59606c'; ctx.lineWidth = s * .02;
      for (const [x, y] of [[p, p], [s - p - s * .2, p], [p, s - p - s * .2], [s - p - s * .2, s - p - s * .2]]) { ctx.fillRect(x, y, s * .2, s * .2); ctx.strokeRect(x, y, s * .2, s * .2); }
    }
    ctx.fillStyle = '#ffd9a055'; ctx.fillRect(p * 1.4, p * 1.2, s * .4, s * .05);
  });
}

/** The hammer, drawn as a shape so it never depends on an emoji font. */
export function drawMallet(ctx, x, y, size, angle) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = '#b07a43'; ctx.strokeStyle = '#3d2610'; ctx.lineWidth = size * .04;
  ctx.beginPath(); ctx.roundRect(-size * .05, 0, size * .1, size * .75, size * .03); ctx.fill(); ctx.stroke();
  const g = ctx.createLinearGradient(0, -size * .3, 0, 0); g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#d9953a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(-size * .3, -size * .22, size * .6, size * .3, size * .06); ctx.fill(); ctx.stroke();
  ctx.restore();
}
