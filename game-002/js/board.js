// board.js — draws the board and plays the sim's steps as animation. It never decides a rule.
//
//   const board = createBoard(canvas, hooks)
//   board.setState(st)               a fresh level
//   await board.play(result.steps)   animate a move (the sim has already finished it)
//
// hooks: requestSwap(a, b) · requestTap(cell) (hammer mode) · hud(partial) · callout(level) · mood(name, ms)
//        fly(kind, t, clientX, clientY, delay) · busy() -> bool (input is ignored while true)

import { W, H, LINE_H, LINE_V, BOMB, RAINBOW } from './sim.js';
import { GEMS } from './levels.js';
import { art, drawGem, drawSpecial, iceSprite, crateSprite, drawMallet } from './art.js';
import { audio } from './audio.js';

const ease = {
  lin: (t) => t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  inout: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  bounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const later = (ms, fn) => (ms <= 0 ? fn() : setTimeout(fn, ms));
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19];
const CALLOUT = ['', '', 'sweet', 'sparkly', 'dazzling', 'gemtastic'];

export function createBoard(canvas, hooks) {
  const ctx = canvas.getContext('2d');
  let st = null;
  let cell = 40, cssW = 320, cssH = 320, dpr = 1;
  const sprites = new Map();
  let vgrid = [], vice = [], vrock = [], hole = [];
  let particles = [], rings = [], beams = [], bolts = [], floaters = [], shards = [];
  let shake = 0, shakeX = 0, shakeY = 0;
  let hover = null, selected = null, kb = { x: 3, y: 3, on: false }, hint = null, mode = null;
  let mallet = null;
  let down = null;
  let speed = 1;
  let flash = 0;
  const rockShake = new Map();
  const api = {};

  // ---------------------------------------------------------------- layout
  function layout() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = r.width; cssH = r.height;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr);
    cell = cssW / W;
  }
  new ResizeObserver(layout).observe(canvas);
  layout();

  // ---------------------------------------------------------------- state
  function makeSprite(g, x, y) {
    return { id: g.id, t: g.t, s: g.s, x, y, sx: 1, sy: 1, rot: 0, alpha: 1, scale: 1, dx: 0, dy: 0, glow: 0, phase: Math.random() * 6.28, tw: [] };
  }

  api.setState = (state) => {
    st = state;
    sprites.clear();
    particles = []; rings = []; beams = []; bolts = []; floaters = []; shards = [];
    hint = null; selected = null; mode = null; mallet = null; down = null;
    hole = st.hole.map((r) => r.slice());
    vice = st.ice.map((r) => r.slice());
    vrock = st.rock.map((r) => r.slice());
    vgrid = Array.from({ length: H }, () => Array(W).fill(null));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const g = st.grid[y][x];
      if (!g) continue;
      const s = makeSprite(g, x, y);
      vgrid[y][x] = g.id;
      sprites.set(g.id, s);
      // the opening drop: columns pour in from above
      s.y = y - H - 1 - (x % 3) * 0.6;
      tween(s, { y }, (520 + y * 40) * speed, { ease: 'bounce', delay: x * 35 * speed });
    }
  };

  /** Snap every sprite to the sim's board; the safety net after a move. */
  function reconcile() {
    const seen = new Set();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const g = st.grid[y][x];
      vgrid[y][x] = g ? g.id : null;
      if (!g) continue;
      seen.add(g.id);
      let s = sprites.get(g.id);
      if (!s) { s = makeSprite(g, x, y); sprites.set(g.id, s); }
      s.t = g.t; s.s = g.s; s.x = x; s.y = y; s.tw = []; s.scale = 1; s.sx = s.sy = 1; s.alpha = 1; s.rot = 0; s.dx = s.dy = 0;
    }
    for (const id of [...sprites.keys()]) if (!seen.has(id)) sprites.delete(id);
    vice = st.ice.map((r) => r.slice());
    vrock = st.rock.map((r) => r.slice());
  }

  function tween(s, props, dur, o = {}) {
    const t0 = performance.now() + (o.delay || 0);
    for (const [k, to] of Object.entries(props)) {
      s.tw = s.tw.filter((e) => e.k !== k);
      s.tw.push({ k, to, t0, dur: Math.max(1, dur), ease: ease[o.ease || 'out'], fin: o.fin });
    }
  }

  function updateSprites(now) {
    for (const s of sprites.values()) {
      if (!s.tw.length) continue;
      for (let i = s.tw.length - 1; i >= 0; i--) {
        const e = s.tw[i];
        if (now < e.t0) continue;
        if (e.from === undefined) e.from = s[e.k];
        const p = Math.min(1, (now - e.t0) / e.dur);
        s[e.k] = e.from + (e.to - e.from) * e.ease(p);
        if (p >= 1) { s.tw.splice(i, 1); e.fin?.(); }
      }
    }
  }

  // ---------------------------------------------------------------- effects
  const centre = (x, y) => [(x + 0.5) * cell, (y + 0.5) * cell];

  function burst(x, y, t, n = 9, power = 1) {
    const [cx, cy] = centre(x, y);
    const col = t >= 0 && t < 6 ? GEMS[t].color : '#fff3a8';
    const light = t >= 0 && t < 6 ? GEMS[t].light : '#ffffff';
    for (let i = 0; i < n && particles.length < 420; i++) {
      const a = Math.random() * 6.283, v = (1.2 + Math.random() * 3.6) * power * cell / 44;
      particles.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.1, life: 1, decay: 0.022 + Math.random() * 0.018, r: (2 + Math.random() * 3.4) * cell / 44, color: Math.random() < 0.5 ? col : light, star: Math.random() < 0.55, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3 });
    }
    for (let i = 0; i < Math.ceil(n / 3) && shards.length < 120; i++) {
      const a = Math.random() * 6.283, v = (1 + Math.random() * 3) * power * cell / 44;
      shards.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 1, r: (4 + Math.random() * 6) * cell / 44, color: col, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4 });
    }
  }
  function chips(x, y, color, n = 8) {
    const [cx, cy] = centre(x, y);
    for (let i = 0; i < n && shards.length < 160; i++) {
      const a = Math.random() * 6.283, v = 1 + Math.random() * 3;
      shards.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, life: 1, r: (3 + Math.random() * 5) * cell / 44, color, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4 });
    }
  }
  const ring = (x, y, color = '#fff3b0', max = 2.2, dur = 520) => rings.push({ x, y, color, max, t0: performance.now(), dur });
  const addShake = (v) => { if (!reduced()) shake = Math.max(shake, v); };
  const reduced = () => api.reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function floater(x, y, text, size, color = '#fff2a5') {
    const [cx, cy] = centre(x, y);
    floaters.push({ x: Math.max(cell, Math.min(cssW - cell, cx)), y: cy, text, size, color, life: 1, born: performance.now() });
  }

  // ---------------------------------------------------------------- playing steps
  api.play = async (steps) => {
    hint = null; selected = null;
    speed = reduced() ? 0.55 : 1;
    api.playing++;
    try {
      for (const step of steps) {
        if (hooks.paused?.()) await hooks.whenActive();
        try { await playStep(step); } catch (e) { console.error('gemcore: step', step.k, e); }
      }
      if (hooks.paused?.()) await hooks.whenActive();
    } finally { api.playing--; }
    const d = drift();
    if (d.length) { api.drift += d.length; api.driftLog.push(...d.slice(0, 5)); if (api.driftLog.length > 50) api.driftLog.splice(0, api.driftLog.length - 50); }
    reconcile();
  };
  // How far the animated board is from the sim's at the end of a move. It should always be nothing: the steps
  // describe the move exactly. Anything here is a bug that reconcile() then hides; dev/flowtest.mjs reads it.
  api.drift = 0; api.driftLog = []; api.playing = 0;
  function drift() {
    const out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const g = st.grid[y][x], id = vgrid[y][x];
      if ((g ? g.id : null) !== id) { out.push(`${x},${y}: view ${id} sim ${g ? g.id : null}`); continue; }
      if (!g) continue;
      const s = sprites.get(id);
      if (!s) out.push(`${x},${y}: no sprite for ${id}`);
      else if (s.t !== g.t || s.s !== g.s) out.push(`${x},${y}: sprite t${s.t}/s${s.s}, sim t${g.t}/s${g.s}`);
    }
    return out;
  }

  async function playStep(step) {
    switch (step.k) {
      case 'swap': return stepSwap(step);
      case 'clear': return stepClear(step);
      case 'fall': return stepFall(step);
      case 'shuffle': return stepShuffle(step);
      case 'transform': return stepTransform(step);
      case 'hammer': return stepHammer(step);
      case 'bonus': return stepBonus(step);
      case 'moves': hooks.hud?.({ moves: step.total }); return null;
      case 'won': flash = 1; return null;
      default: return null;
    }
  }

  async function stepSwap(step) {
    const ida = vgrid[step.a.y][step.a.x], idb = vgrid[step.b.y][step.b.x];
    const a = sprites.get(ida), b = sprites.get(idb);
    if (!a || !b) return;
    const d = 125 * speed;
    audio.play('swap');
    a.dx = a.dy = b.dx = b.dy = 0;
    tween(a, { x: step.b.x, y: step.b.y }, d, { ease: 'inout' });
    tween(b, { x: step.a.x, y: step.a.y }, d, { ease: 'inout' });
    if (step.ok) {
      vgrid[step.a.y][step.a.x] = idb; vgrid[step.b.y][step.b.x] = ida;
      if (step.moves !== undefined) hooks.hud?.({ moves: step.moves });
      await wait(d + 10);
      return;
    }
    await wait(d);
    tween(a, { x: step.a.x, y: step.a.y }, d, { ease: 'inout' });
    tween(b, { x: step.b.x, y: step.b.y }, d, { ease: 'inout' });
    audio.play('bad'); addShake(3);
    hooks.mood?.('sad', 900);
    await wait(d + 20);
  }

  async function stepClear(step) {
    const casc = step.casc;
    const rate = Math.pow(2, PENTA[Math.min(casc - 1, PENTA.length - 1)] / 12);
    audio.play('match', { rate });
    if (casc >= 2) audio.play('combo', { rate: 1 + (casc - 2) * 0.04, vol: 0.7, gap: 0.3 });
    let maxEnd = 0;
    const delayAt = new Map();
    for (const c of step.cells) {
      const delay = c.delay * speed;
      delayAt.set(c.y * W + c.x, delay);
      vgrid[c.y][c.x] = null;
      const s = sprites.get(c.id);
      later(delay, () => {
        burst(c.x, c.y, c.t, 8 + Math.min(8, step.cells.length / 2), step.big ? 1.25 : 1);
        if (s) {
          tween(s, { scale: 1.2 }, 55 * speed, { ease: 'out', fin: () => tween(s, { scale: 0, alpha: 0, rot: (Math.random() - 0.5) * 1.2 }, 125 * speed, { ease: 'lin', fin: () => sprites.delete(c.id) }) });
        }
        const [px, py] = canvasToClient(...centre(c.x, c.y));
        if (c.t < 6) hooks.fly?.('gem', c.t, px, py, 120);
      });
      maxEnd = Math.max(maxEnd, delay + 190);
    }
    // special gems earned
    for (const c of step.created) {
      const s = sprites.get(c.id);
      if (!s) continue;
      const delay = 80 * speed;
      later(delay, () => {
        s.s = c.s; s.t = c.t;
        s.scale = 0.2; tween(s, { scale: 1 }, 380 * speed, { ease: 'back' });
        s.glow = 1; tween(s, { glow: 0 }, 700 * speed, { ease: 'out' });
        ring(c.x, c.y, '#ffe98a', 1.6, 480); burst(c.x, c.y, -1, 14, 1.1);
        audio.play('forge');
        floater(c.x, c.y - 0.5, c.s === RAINBOW ? 'PRISM!' : c.s === BOMB ? 'BOMB!' : 'BLASTER!', Math.max(15, cell * 0.3), '#ffffff');
        hooks.mood?.('cheer', 1100);
      });
      maxEnd = Math.max(maxEnd, delay + 380);
    }
    // special effects
    for (const f of step.fx) {
      const d = f.delay * speed;
      later(d, () => {
        const now = performance.now();
        if (f.type === 'row') { beams.push({ dir: 'h', i: f.y, t0: now, dur: 460 }); audio.play('blast'); addShake(4); }
        else if (f.type === 'col') { beams.push({ dir: 'v', i: f.x, t0: now, dur: 460 }); audio.play('blast'); addShake(4); }
        else if (f.type === 'blast') { ring(f.x, f.y, '#ffb35a', 1 + f.r * 1.15, 560); ring(f.x, f.y, '#fff3b0', 0.6 + f.r * 0.7, 380); audio.play('bomb'); addShake(3 + f.r * 3); flash = Math.max(flash, 0.45); }
        else if (f.type === 'rainbow') {
          audio.play('rainbow'); addShake(4);
          f.targets.slice(0, 40).forEach((tg, i) => bolts.push({ x0: f.x, y0: f.y, x1: tg.x, y1: tg.y, t0: now + i * 18 * speed, dur: 380 }));
          flash = Math.max(flash, 0.5);
        }
      });
      maxEnd = Math.max(maxEnd, d + 500);
    }
    // ice and crates
    for (const ic of step.ice) {
      const d = (delayAt.get(ic.y * W + ic.x) || 0) + 60;
      later(d, () => { vice[ic.y][ic.x] = ic.left; chips(ic.x, ic.y, '#c8f2ff', ic.left ? 5 : 10); if (!ic.left) { const [px, py] = canvasToClient(...centre(ic.x, ic.y)); hooks.fly?.('ice', 0, px, py, 150); } });
    }
    for (const r of step.rocks) {
      later(120 * speed, () => {
        vrock[r.y][r.x] = r.hp;
        rockShake.set(r.y * W + r.x, performance.now());
        chips(r.x, r.y, '#b97c40', r.gone ? 14 : 6);
        if (r.gone) { audio.play('hammer', { vol: 0.5, rate: 1.1 }); const [px, py] = canvasToClient(...centre(r.x, r.y)); hooks.fly?.('rock', 0, px, py, 150); }
      });
    }
    // score and callouts
    if (step.cells.length) {
      later(200 * speed, () => {
        const txt = casc > 1 ? `+${step.score.toLocaleString()}  ×${casc}` : `+${step.score.toLocaleString()}`;
        floater(step.at.x, step.at.y, txt, Math.max(15, Math.min(34, cell * (0.3 + Math.min(casc, 6) * 0.05))), casc > 2 ? '#ffe36a' : '#fff2a5');
        hooks.hud?.({ score: step.total, goals: step.goals, power: step.power, starsNow: step.starsNow });
        if (casc >= 2) hooks.callout?.(casc);
      });
    }
    if (step.big) addShake(Math.min(9, 3 + step.cells.length / 4));
    await wait(maxEnd + 15);
  }

  async function stepFall(step) {
    let maxEnd = 0;
    audio.play('swap', { vol: 0.35, rate: 0.7, gap: 0.12 });
    for (const m of step.moves) {
      const s = sprites.get(m.id);
      if (!s) continue;
      vgrid[m.y0][m.x] = vgrid[m.y0][m.x] === m.id ? null : vgrid[m.y0][m.x];
    }
    for (const m of step.moves) {
      const s = sprites.get(m.id);
      if (!s) continue;
      vgrid[m.y1][m.x] = m.id;
      const dur = (115 + 62 * Math.sqrt(m.y1 - m.y0)) * speed;
      tween(s, { y: m.y1 }, dur, { ease: 'bounce' });
      maxEnd = Math.max(maxEnd, dur);
    }
    step.spawns.forEach((sp, i) => {
      const g = { id: sp.id, t: sp.t, s: sp.s };
      const s = makeSprite(g, sp.x, sp.fade ? sp.y1 : sp.y0);
      sprites.set(sp.id, s);
      vgrid[sp.y1][sp.x] = sp.id;
      if (sp.fade) { s.scale = 0; tween(s, { scale: 1 }, 260 * speed, { ease: 'back', delay: 60 }); maxEnd = Math.max(maxEnd, 330 * speed); return; }
      const dist = sp.y1 - sp.y0;
      const dur = (125 + 62 * Math.sqrt(dist)) * speed;
      tween(s, { y: sp.y1 }, dur, { ease: 'bounce', delay: (i % 8) * 14 * speed });
      maxEnd = Math.max(maxEnd, dur + (i % 8) * 14 * speed);
    });
    await wait(maxEnd + 10);
  }

  async function stepShuffle(step) {
    audio.play('shuffle'); hooks.mood?.('hint', 1000);
    for (const r of step.recolor || []) { const s = sprites.get(r.id); if (s) s.t = r.t; }
    for (const row of vgrid) row.fill(null);
    for (const m of step.moves) {
      const s = sprites.get(m.id);
      vgrid[m.y1][m.x1] = m.id;
      if (!s) continue;
      tween(s, { x: m.x1, y: m.y1 }, 620 * speed, { ease: 'inout' });
      tween(s, { rot: Math.PI * 2 }, 620 * speed, { ease: 'inout', fin: () => { s.rot = 0; } });
      tween(s, { scale: 0.7 }, 310 * speed, { ease: 'out', fin: () => tween(s, { scale: 1 }, 310 * speed, { ease: 'out' }) });
    }
    ring(3.5, 3.5, '#d8c2ff', 3.4, 700);
    await wait(680 * speed);
  }

  async function stepTransform(step) {
    audio.play(step.wish ? 'combo' : 'forge');
    if (step.wish) hooks.mood?.('cheer', 1400);
    step.list.forEach((c, i) => {
      later(i * 140 * speed, () => {
        const s = sprites.get(c.id);
        if (!s) return;
        s.s = c.s; s.t = c.t;
        s.scale = 0.2; tween(s, { scale: 1 }, 400 * speed, { ease: 'back' });
        ring(c.x, c.y, '#ffe98a', 1.8, 520); burst(c.x, c.y, -1, 16, 1.2);
        if (i) audio.play('forge', { vol: 0.6, rate: 1 + i * 0.12 });
      });
    });
    await wait((step.list.length * 140 + 420) * speed);
  }

  async function stepHammer(step) {
    const [cx, cy] = centre(step.x, step.y);
    mallet = { x: cx, y: cy, t0: performance.now(), dur: 340 * speed };
    await wait(250 * speed);
    audio.play('hammer'); addShake(5); ring(step.x, step.y, '#ffd9a0', 1.3, 360);
    chips(step.x, step.y, '#ffe08a', 10);
    await wait(150 * speed);
    mallet = null;
  }

  async function stepBonus(step) {
    hooks.callout?.(0, `Bonus! ${step.left} moves left`);
    audio.play('star'); hooks.mood?.('cheer', 2200);
    step.list.forEach((c, i) => {
      later((250 + i * 120) * speed, () => {
        const s = sprites.get(c.id);
        if (s) { s.s = c.s; s.scale = 0.3; tween(s, { scale: 1 }, 320 * speed, { ease: 'back' }); }
        ring(c.x, c.y, '#ffe98a', 1.5, 420);
        audio.play('forge', { vol: 0.45, rate: 1 + i * 0.07 });
        hooks.hud?.({ moves: Math.max(0, step.left - i - 1) });
      });
    });
    await wait((300 + step.list.length * 120 + 250) * speed);
  }

  // ---------------------------------------------------------------- input
  const canvasToClient = (x, y) => { const r = canvas.getBoundingClientRect(); return [r.left + x * (r.width / cssW), r.top + y * (r.height / cssH)]; };
  api.cellToClient = (x, y) => canvasToClient(...centre(x, y));

  function cellAt(e) {
    const r = canvas.getBoundingClientRect();
    const fx = ((e.clientX - r.left) / r.width) * W, fy = ((e.clientY - r.top) / r.height) * H;
    return { x: Math.max(0, Math.min(W - 1, Math.floor(fx))), y: Math.max(0, Math.min(H - 1, Math.floor(fy))), fx, fy };
  }
  const playable = (c) => st && !hole[c.y][c.x];
  const interactive = () => st && !hooks.busy?.();

  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (!interactive()) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* not supported */ }
    const c = cellAt(e);
    hint = null; kb.on = false;
    if (mode === 'hammer') { hooks.requestTap?.(c); return; }
    if (!playable(c)) return;
    down = { c, id: vgrid[c.y][c.x], fx: c.fx, fy: c.fy };
  });

  canvas.addEventListener('pointermove', (e) => {
    const c = cellAt(e);
    if (e.pointerType === 'mouse' || e.pointerType === 'pen') hover = playable(c) ? c : null;
    canvas.style.cursor = interactive() && (hover || mode) ? (mode === 'hammer' ? 'crosshair' : 'pointer') : '';
    if (!down || !interactive()) return;
    const dx = c.fx - down.fx, dy = c.fy - down.fy;
    const s = sprites.get(down.id);
    const ax = Math.abs(dx), ay = Math.abs(dy);
    if (s) { s.dx = ax >= ay ? Math.max(-0.4, Math.min(0.4, dx)) : 0; s.dy = ax < ay ? Math.max(-0.4, Math.min(0.4, dy)) : 0; }
    if (Math.max(ax, ay) > 0.45) {
      const a = down.c;
      const b = ax >= ay ? { x: a.x + Math.sign(dx), y: a.y } : { x: a.x, y: a.y + Math.sign(dy) };
      const was = down; down = null;
      if (s) { s.dx = 0; s.dy = 0; }
      selected = null;
      if (b.x >= 0 && b.x < W && b.y >= 0 && b.y < H && playable(b) && was) hooks.requestSwap?.(a, b);
    }
  });

  function release(e) {
    if (!down) return;
    const s = sprites.get(down.id);
    if (s) tween(s, { dx: 0, dy: 0 }, 120, { ease: 'out' });
    const c = down.c; down = null;
    if (!interactive()) return;
    if (!selected) { selected = c; audio.play('ui', { vol: 0.5 }); return; }
    if (selected.x === c.x && selected.y === c.y) { selected = null; return; }
    if (Math.abs(selected.x - c.x) + Math.abs(selected.y - c.y) === 1) { const a = selected; selected = null; hooks.requestSwap?.(a, c); return; }
    selected = c; audio.play('ui', { vol: 0.5 });
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', () => { if (down) { const s = sprites.get(down.id); if (s) { s.dx = s.dy = 0; } down = null; } });
  canvas.addEventListener('pointerleave', () => { hover = null; });

  /** Keyboard: arrows move a cursor; Enter or Space picks a gem; arrows then swap it. Returns true if the key was used. */
  api.key = (e) => {
    if (!interactive()) return false;
    const k = e.key;
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] }[k];
    if (dir) {
      kb.on = true; hint = null;
      if (selected) {
        const b = { x: selected.x + dir[0], y: selected.y + dir[1] };
        if (b.x >= 0 && b.x < W && b.y >= 0 && b.y < H && playable(b)) { const a = selected; selected = null; kb.x = b.x; kb.y = b.y; hooks.requestSwap?.(a, b); }
      } else {
        kb.x = Math.max(0, Math.min(W - 1, kb.x + dir[0])); kb.y = Math.max(0, Math.min(H - 1, kb.y + dir[1]));
      }
      return true;
    }
    if (k === 'Enter' || k === ' ') {
      kb.on = true;
      if (mode === 'hammer') { hooks.requestTap?.({ x: kb.x, y: kb.y }); return true; }
      selected = selected ? null : { x: kb.x, y: kb.y };
      audio.play('ui', { vol: 0.5 });
      return true;
    }
    if (k === 'Escape' && selected) { selected = null; return true; }
    return false;
  };

  api.setMode = (m) => { mode = m; selected = null; canvas.style.cursor = m === 'hammer' ? 'crosshair' : ''; };
  api.getMode = () => mode;
  api.showHint = (h) => { hint = h ? { ...h, t0: performance.now() } : null; };
  api.clearSelection = () => { selected = null; };
  api.setReduce = (v) => { api.reduce = v; };
  api.cellSize = () => cell;
  api.pulse = (x, y) => { ring(x, y, '#ffffff', 1.4, 400); };

  // ---------------------------------------------------------------- drawing
  function frame(now) {
    updateSprites(now);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    if (st) draw(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, r)); }

  function draw(now) {
    // shake
    if (shake > 0.05) { shakeX = (Math.random() - 0.5) * shake; shakeY = (Math.random() - 0.5) * shake; shake *= 0.86; } else { shake = 0; shakeX = shakeY = 0; }
    ctx.save();
    ctx.translate(shakeX, shakeY);

    // tiles
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (hole[y][x]) continue;
      ctx.fillStyle = (x + y) % 2 ? '#ffffff12' : '#00000026';
      rr(x * cell + 1.5, y * cell + 1.5, cell - 3, cell - 3, cell * 0.16); ctx.fill();
    }
    // ice
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (vice[y][x] > 0) ctx.drawImage(iceSprite(Math.round(cell * dpr), vice[y][x]), x * cell, y * cell, cell, cell);
    }
    // hover tile
    if (hover && interactive() && !down) {
      ctx.fillStyle = '#ffffff1c'; rr(hover.x * cell + 1.5, hover.y * cell + 1.5, cell - 3, cell - 3, cell * 0.16); ctx.fill();
      ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    // gems, popping ones on top
    const list = [...sprites.values()].sort((a, b) => (a.scale > 1.01 ? 1 : 0) - (b.scale > 1.01 ? 1 : 0) || a.y - b.y);
    const hx = hover && interactive() ? hover.x : -9, hy = hover && interactive() ? hover.y : -9;
    for (const s of list) drawSprite(s, now, hx, hy);
    // crates
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const hp = vrock[y][x];
      if (hp <= 0) continue;
      const sh = rockShake.get(y * W + x);
      let ox = 0, oy = 0;
      if (sh && now - sh < 260) { const k = 1 - (now - sh) / 260; ox = Math.sin(now * 0.08) * cell * 0.06 * k; oy = Math.cos(now * 0.07) * cell * 0.03 * k; }
      ctx.drawImage(crateSprite(Math.round(cell * dpr), hp), x * cell + ox, y * cell + oy, cell, cell);
    }

    drawEffects(now);

    // hint
    if (hint) {
      const k = 0.5 + 0.5 * Math.sin((now - hint.t0) * 0.008);
      for (const p of [hint.a, hint.b]) {
        ctx.strokeStyle = `rgba(255,255,255,${0.45 + k * 0.5})`; ctx.lineWidth = 3;
        ctx.shadowColor = '#fff6a1'; ctx.shadowBlur = 12;
        rr(p.x * cell + 3, p.y * cell + 3, cell - 6, cell - 6, cell * 0.17); ctx.stroke();
      }
      ctx.shadowBlur = 0;
      // an arrow nudging one toward the other
      const [ax, ay] = centre(hint.a.x, hint.a.y), [bx, by] = centre(hint.b.x, hint.b.y);
      const mx = (ax + bx) / 2, my = (ay + by) / 2, ang = Math.atan2(by - ay, bx - ax);
      ctx.save(); ctx.translate(mx, my); ctx.rotate(ang);
      ctx.fillStyle = `rgba(255,255,255,${0.55 + k * 0.4})`;
      ctx.beginPath(); ctx.moveTo(cell * 0.16, 0); ctx.lineTo(-cell * 0.06, -cell * 0.14); ctx.lineTo(-cell * 0.06, cell * 0.14); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // selection and keyboard cursor
    if (selected) {
      const k = 0.5 + 0.5 * Math.sin(now * 0.01);
      ctx.strokeStyle = '#fff8ad'; ctx.lineWidth = 3.5; ctx.shadowColor = '#fff6a1'; ctx.shadowBlur = 10 + k * 8;
      rr(selected.x * cell + 3, selected.y * cell + 3, cell - 6, cell - 6, cell * 0.17); ctx.stroke(); ctx.shadowBlur = 0;
    }
    if (kb.on && interactive()) {
      ctx.setLineDash([cell * 0.12, cell * 0.1]); ctx.strokeStyle = '#8fe8ff'; ctx.lineWidth = 2.5;
      rr(kb.x * cell + 2, kb.y * cell + 2, cell - 4, cell - 4, cell * 0.17); ctx.stroke(); ctx.setLineDash([]);
    }
    if (mode === 'hammer' && hover) drawMallet(ctx, hover.x * cell + cell * 0.9, hover.y * cell + cell * 0.1, cell * 0.8, 0.5 + Math.sin(now * 0.01) * 0.1);
    if (mallet) {
      const p = Math.min(1, (now - mallet.t0) / mallet.dur);
      drawMallet(ctx, mallet.x + cell * 0.5 * (1 - p), mallet.y - cell * 0.5 * (1 - p), cell * 1.1, -1.1 + 1.9 * ease.out(p));
    }
    ctx.restore();

    // a white flash over everything on big moments
    if (flash > 0.02) { ctx.fillStyle = `rgba(255,255,255,${flash * 0.35})`; ctx.fillRect(0, 0, cssW, cssH); flash *= 0.88; }
  }

  function drawSprite(s, now, hx, hy) {
    if (s.alpha <= 0.01 || s.scale <= 0.01) return;
    const gx = Math.round(s.x), gy = Math.round(s.y);
    const hovered = gx === hx && gy === hy && s.tw.length === 0;
    const sel = selected && selected.x === gx && selected.y === gy;
    let scale = s.scale * (hovered ? 1.1 : 1) * (sel ? 1.07 + Math.sin(now * 0.012) * 0.03 : 1);
    let wob = 0;
    if (hint && ((hint.a.x === gx && hint.a.y === gy) || (hint.b.x === gx && hint.b.y === gy))) { const k = Math.sin((now - hint.t0) * 0.012); wob = k * 0.18; scale *= 1 + Math.abs(k) * 0.06; }
    const cx = (s.x + s.dx + 0.5) * cell, cy = (s.y + s.dy + 0.5) * cell - (hovered ? cell * 0.04 : 0) + Math.sin(now * 0.003 + s.phase) * cell * 0.006;
    const size = cell * 0.9 * scale;
    ctx.save();
    ctx.globalAlpha = s.alpha;
    ctx.translate(cx, cy);
    if (s.rot || wob) ctx.rotate(s.rot + wob);
    ctx.scale(s.sx, s.sy);
    if (hovered || sel || s.glow > 0.02) {
      const col = s.t < 6 ? GEMS[s.t].color : '#ffffff';
      const g = ctx.createRadialGradient(0, 0, size * 0.2, 0, 0, size * (0.75 + s.glow * 0.5));
      g.addColorStop(0, col + (hovered || sel ? '66' : '88')); g.addColorStop(1, col + '00');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size * (0.75 + s.glow * 0.5), 0, 7); ctx.fill();
    }
    if (s.s === RAINBOW) drawSpecial(ctx, RAINBOW, 0, 0, size, now, s.t);
    else { drawGem(ctx, s.t, 0, 0, size); if (s.s) drawSpecial(ctx, s.s, 0, 0, size, now, s.t); }
    ctx.restore();
  }

  function drawEffects(now) {
    // beams
    for (let i = beams.length - 1; i >= 0; i--) {
      const b = beams[i], p = (now - b.t0) / b.dur;
      if (p >= 1) { beams.splice(i, 1); continue; }
      const a = (1 - p) * (p < 0.15 ? p / 0.15 : 1);
      const th = cell * (0.55 + 0.3 * (1 - p));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = b.dir === 'h' ? ctx.createLinearGradient(0, 0, 0, th) : ctx.createLinearGradient(0, 0, th, 0);
      g.addColorStop(0, '#ffffff00'); g.addColorStop(0.5, `rgba(255,244,190,${a})`); g.addColorStop(1, '#ffffff00');
      ctx.fillStyle = g;
      if (b.dir === 'h') { ctx.translate(0, (b.i + 0.5) * cell - th / 2); ctx.fillRect(0, 0, cssW, th); }
      else { ctx.translate((b.i + 0.5) * cell - th / 2, 0); ctx.fillRect(0, 0, th, cssH); }
      ctx.restore();
    }
    // rings
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i], p = (now - r.t0) / r.dur;
      if (p >= 1) { rings.splice(i, 1); continue; }
      if (p < 0) continue;
      const [cx, cy] = centre(r.x, r.y);
      ctx.strokeStyle = r.color; ctx.globalAlpha = (1 - p) * 0.9; ctx.lineWidth = cell * 0.14 * (1 - p) + 1;
      ctx.beginPath(); ctx.arc(cx, cy, cell * r.max * ease.out(p) * 0.6 + cell * 0.1, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // lightning
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i], p = (now - b.t0) / b.dur;
      if (p >= 1) { bolts.splice(i, 1); continue; }
      if (p < 0) continue;
      const [x0, y0] = centre(b.x0, b.y0), [x1, y1] = centre(b.x1, b.y1);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `hsla(${(i * 47 + now * 0.3) % 360},100%,75%,${1 - p})`; ctx.lineWidth = cell * 0.09; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0);
      const n = 5;
      for (let k = 1; k < n; k++) { const f = k / n; ctx.lineTo(x0 + (x1 - x0) * f + (Math.random() - 0.5) * cell * 0.35, y0 + (y1 - y0) * f + (Math.random() - 0.5) * cell * 0.35); }
      ctx.lineTo(x1, y1); ctx.stroke(); ctx.restore();
    }
    // shards then sparkles
    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.x += s.vx; s.y += s.vy; s.vy += 0.2; s.rot += s.vr; s.life -= 0.022;
      if (s.life <= 0) { shards.splice(i, 1); continue; }
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.globalAlpha = Math.min(1, s.life * 1.4); ctx.fillStyle = s.color;
      ctx.beginPath(); ctx.moveTo(0, -s.r); ctx.lineTo(s.r * 0.7, s.r * 0.6); ctx.lineTo(-s.r * 0.7, s.r * 0.5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.09; p.vx *= 0.985; p.life -= p.decay; p.rot += p.vr;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life * 1.3); ctx.fillStyle = p.color;
      if (p.star) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); const r = p.r * (0.6 + p.life * 0.9);
        ctx.beginPath(); ctx.moveTo(0, -r * 1.6); ctx.lineTo(r * 0.35, -r * 0.35); ctx.lineTo(r * 1.6, 0); ctx.lineTo(r * 0.35, r * 0.35); ctx.lineTo(0, r * 1.6); ctx.lineTo(-r * 0.35, r * 0.35); ctx.lineTo(-r * 1.6, 0); ctx.lineTo(-r * 0.35, -r * 0.35); ctx.closePath(); ctx.fill(); ctx.restore();
      } else { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.1, p.r * p.life), 0, 7); ctx.fill(); }
    }
    ctx.restore();
    // floating text
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i], p = (now - f.born) / 1100;
      if (p >= 1) { floaters.splice(i, 1); continue; }
      const sc = p < 0.15 ? 0.6 + (p / 0.15) * 0.6 : 1.2 - Math.min(0.2, (p - 0.15) * 0.3);
      ctx.save(); ctx.translate(f.x, f.y - p * cell * 1.1); ctx.scale(sc, sc); ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
      ctx.font = `800 ${f.size}px Outfit, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = f.size * 0.2; ctx.strokeStyle = '#2a1458'; ctx.lineJoin = 'round'; ctx.strokeText(f.text, 0, 0);
      ctx.shadowColor = f.color; ctx.shadowBlur = 10; ctx.fillStyle = f.color; ctx.fillText(f.text, 0, 0); ctx.restore();
    }
  }

  api.reconcile = () => st && reconcile();
  api.sprites = sprites;
  return api;
}
