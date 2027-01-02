export const LOGICAL_W = 1280;
export const LOGICAL_H = 720;

class Vec2 {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
  }
  clone() { return new Vec2(this.x, this.y); }
  add(v) { return new Vec2(this.x + v.x, this.y + v.y); }
  sub(v) { return new Vec2(this.x - v.x, this.y - v.y); }
  scale(s) { return new Vec2(this.x * s, this.y * s); }
  len() { return Math.hypot(this.x, this.y); }
  dist(v) { return Math.hypot(this.x - v.x, this.y - v.y); }
  unit() {
    const l = this.len() || 1;
    return new Vec2(this.x / l, this.y / l);
  }
}

function makeColor(r = 255, g = 255, b = 255) {
  if (r && typeof r === 'object') {
    return { r: r.r ?? 255, g: r.g ?? 255, b: r.b ?? 255 };
  }
  return { r: Number(r) || 0, g: Number(g) || 0, b: Number(b) || 0 };
}

function colorToCss(c, alpha = 1) {
  if (!c) return `rgba(255,255,255,${alpha})`;
  if (typeof c === 'string') return c;
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${alpha})`;
}

export function createEngine(canvas) {
  const ctx = canvas.getContext('2d');
  let rafId = null;
  let lastTs = 0;
  let curDt = 0;
  let timeSec = 0;
  let paused = false;
  let curScene = null;
  let mouse = new Vec2(LOGICAL_W / 2, LOGICAL_H / 2);

  const scenes = new Map();
  const keyDownSet = new Set();
  const keyPressHandlers = new Map();
  const updateHandlers = [];
  const drawHandlers = [];
  const clickHandlers = [];
  const leaveHandlers = [];
  const pointerHandlers = { down: [], move: [], up: [] };
  const entities = [];
  const timers = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = canvas.clientWidth || window.innerWidth;
    const ch = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.round(cw * dpr));
    canvas.height = Math.max(1, Math.round(ch * dpr));
  }
  resize();
  window.addEventListener('resize', resize);

  function toLogical(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const scale = Math.min(r.width / LOGICAL_W, r.height / LOGICAL_H) || 1;
    const ox = (r.width - LOGICAL_W * scale) * 0.5;
    const oy = (r.height - LOGICAL_H * scale) * 0.5;
    return new Vec2(
      (clientX - r.left - ox) / scale,
      (clientY - r.top - oy) / scale
    );
  }

  function anchorOffset(ent, w, h) {
    const a = ent.anchor || 'topleft';
    let ox = 0;
    let oy = 0;
    if (a === 'center') { ox = -w * 0.5; oy = -h * 0.5; }
    else if (a === 'top') { ox = -w * 0.5; oy = 0; }
    else if (a === 'bot' || a === 'bottom') { ox = -w * 0.5; oy = -h; }
    else if (a === 'left') { ox = 0; oy = -h * 0.5; }
    else if (a === 'right') { ox = -w; oy = -h * 0.5; }
    else if (a === 'topright') { ox = -w; oy = 0; }
    else if (a === 'botleft') { ox = 0; oy = -h; }
    else if (a === 'botright') { ox = -w; oy = -h; }
    return { ox, oy };
  }

  function hitTestEntity(ent, pt) {
    if (!ent._alive || !ent.pos) return false;
    if (ent.shape === 'circle') {
      const r = ent.radius || 0;
      const dx = pt.x - ent.pos.x;
      const dy = pt.y - ent.pos.y;
      return dx * dx + dy * dy <= r * r;
    }
    const w = ent.width || 0;
    const h = ent.height || 0;
    if (w <= 0 || h <= 0) return false;
    const { ox, oy } = anchorOffset(ent, w, h);
    const x0 = ent.pos.x + ox;
    const y0 = ent.pos.y + oy;
    return pt.x >= x0 && pt.x <= x0 + w && pt.y >= y0 && pt.y <= y0 + h;
  }

  function onKeyDown(e) {
    const code = e.key.toLowerCase();
    if (!e.repeat) {
      keyDownSet.add(code);
      const list = keyPressHandlers.get(code);
      if (list) list.slice().forEach((fn) => fn(e));
      const any = keyPressHandlers.get('*');
      if (any) any.slice().forEach((fn) => fn(e));
    }
  }
  function onKeyUp(e) {
    keyDownSet.delete(e.key.toLowerCase());
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  canvas.addEventListener('pointerdown', (e) => {
    const pt = toLogical(e.clientX, e.clientY);
    mouse = pt;
    pointerHandlers.down.slice().forEach((fn) => fn(pt, e));
    // Trigger entity onClick (topmost z first)
    const sorted = entities.slice().sort((a, b) => (b.z || 0) - (a.z || 0));
    for (const ent of sorted) {
      if (ent._alive && ent._clickHandlers.length && hitTestEntity(ent, pt)) {
        ent._clickHandlers.slice().forEach((fn) => fn(pt, e));
        break;
      }
    }
    clickHandlers.slice().forEach((fn) => fn(pt, e));
  });
  canvas.addEventListener('pointermove', (e) => {
    const pt = toLogical(e.clientX, e.clientY);
    mouse = pt;
    pointerHandlers.move.slice().forEach((fn) => fn(pt, e));
  });
  window.addEventListener('pointerup', (e) => {
    const pt = toLogical(e.clientX, e.clientY);
    mouse = pt;
    pointerHandlers.up.slice().forEach((fn) => fn(pt, e));
  });

  function clearSceneState() {
    leaveHandlers.slice().forEach((fn) => { try { fn(); } catch {} });
    leaveHandlers.length = 0;
    updateHandlers.length = 0;
    drawHandlers.length = 0;
    clickHandlers.length = 0;
    keyPressHandlers.clear();
    timers.length = 0;
    for (const ent of entities) ent._alive = false;
    entities.length = 0;
    pointerHandlers.down.length = 0;
    pointerHandlers.move.length = 0;
    pointerHandlers.up.length = 0;
  }

  function createEntity(comps = []) {
    const ent = {
      pos: new Vec2(0, 0),
      shape: null,
      width: 0,
      height: 0,
      radius: 0,
      cornerRadius: 0,
      text: '',
      textSize: 16,
      textFont: 'system-ui, sans-serif',
      textAlign: 'left',
      textWidth: null,
      color: { r: 255, g: 255, b: 255 },
      opacity: 1,
      z: 0,
      angle: 0,
      anchor: 'topleft',
      outlineWidth: 0,
      outlineColor: null,
      tags: new Set(),
      _alive: true,
      _updateHandlers: [],
      _clickHandlers: [],
      _destroyHandlers: [],
      exists() { return this._alive; },
      is(tag) { return this.tags.has(tag); },
      onUpdate(fn) { this._updateHandlers.push(fn); return { cancel: () => {} }; },
      onClick(fn) { this._clickHandlers.push(fn); return { cancel: () => {} }; },
      onDestroy(fn) { this._destroyHandlers.push(fn); return { cancel: () => {} }; },
      destroy() {
        if (!this._alive) return;
        this._alive = false;
        this._destroyHandlers.slice().forEach((fn) => { try { fn(); } catch {} });
      },
      move(dx, dy) {
        if (dx && typeof dx === 'object') { this.pos.x += dx.x * curDt; this.pos.y += dx.y * curDt; }
        else { this.pos.x += dx * curDt; this.pos.y += dy * curDt; }
      },
    };

    for (const c of comps) {
      if (typeof c === 'string') {
        ent.tags.add(c);
      } else if (c && typeof c === 'object') {
        if (c._kind === 'pos') ent.pos = new Vec2(c.x, c.y);
        else if (c._kind === 'rect') {
          ent.shape = 'rect';
          ent.width = c.w;
          ent.height = c.h;
          ent.cornerRadius = c.radius || 0;
        } else if (c._kind === 'circle') {
          ent.shape = 'circle';
          ent.radius = c.r;
        } else if (c._kind === 'text') {
          ent.shape = 'text';
          ent.text = String(c.str ?? '');
          ent.textSize = c.opts?.size || 16;
          ent.textFont = c.opts?.font || 'system-ui, sans-serif';
          ent.textAlign = c.opts?.align || 'left';
          ent.textWidth = c.opts?.width || null;
        } else if (c._kind === 'color') ent.color = c.color;
        else if (c._kind === 'opacity') ent.opacity = c.value;
        else if (c._kind === 'z') ent.z = c.value;
        else if (c._kind === 'anchor') ent.anchor = c.value;
        else if (c._kind === 'rotate') ent.angle = c.angle;
        else if (c._kind === 'outline') { ent.outlineWidth = c.width; ent.outlineColor = c.color; }
        else if (c._kind !== 'area') {
          Object.assign(ent, c);
        }
      }
    }
    return ent;
  }

  function drawEntity(ent) {
    if (!ent._alive || !ent.shape || ent.opacity <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, ent.opacity));
    ctx.translate(ent.pos.x, ent.pos.y);
    if (ent.angle) ctx.rotate((ent.angle * Math.PI) / 180);

    if (ent.shape === 'rect') {
      const { ox, oy } = anchorOffset(ent, ent.width, ent.height);
      const r = ent.cornerRadius;
      ctx.beginPath();
      if (r > 0 && typeof ctx.roundRect === 'function') {
        ctx.roundRect(ox, oy, ent.width, ent.height, r);
      } else {
        ctx.rect(ox, oy, ent.width, ent.height);
      }
      ctx.fillStyle = colorToCss(ent.color, 1);
      ctx.fill();
      if (ent.outlineWidth > 0) {
        ctx.lineWidth = ent.outlineWidth;
        ctx.strokeStyle = colorToCss(ent.outlineColor || { r: 255, g: 255, b: 255 }, 1);
        ctx.stroke();
      }
    } else if (ent.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(0, ent.radius), 0, Math.PI * 2);
      ctx.fillStyle = colorToCss(ent.color, 1);
      ctx.fill();
      if (ent.outlineWidth > 0) {
        ctx.lineWidth = ent.outlineWidth;
        ctx.strokeStyle = colorToCss(ent.outlineColor || { r: 255, g: 255, b: 255 }, 1);
        ctx.stroke();
      }
    } else if (ent.shape === 'text') {
      const lines = String(ent.text ?? '').split('\n');
      const sz = Math.max(12, ent.textSize || 14);
      ctx.font = `600 ${sz}px ${ent.textFont}`;
      ctx.fillStyle = colorToCss(ent.color, 1);
      const a = ent.anchor || 'topleft';
      let align = 'left';
      let baseline = 'top';
      if (a.includes('center')) { align = 'center'; baseline = 'middle'; }
      else if (a === 'top') { align = 'center'; baseline = 'top'; }
      else if (a === 'bot' || a === 'bottom') { align = 'center'; baseline = 'bottom'; }
      else if (a === 'left') { align = 'left'; baseline = 'middle'; }
      else if (a === 'right') { align = 'right'; baseline = 'middle'; }
      else if (a === 'topright') { align = 'right'; baseline = 'top'; }
      else if (a === 'botleft') { align = 'left'; baseline = 'bottom'; }
      else if (a === 'botright') { align = 'right'; baseline = 'bottom'; }
      ctx.textAlign = align;
      ctx.textBaseline = baseline;
      const lineH = sz * 1.2;
      const startY = baseline === 'middle' ? -((lines.length - 1) * lineH) * 0.5 : 0;
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], 0, startY + i * lineH);
      }
    }
    ctx.restore();
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const rawDt = Math.max(0, (ts - lastTs) / 1000);
    lastTs = ts;
    curDt = paused ? 0 : Math.min(rawDt, 0.05);
    timeSec += curDt;

    if (!paused) {
      for (let i = timers.length - 1; i >= 0; i--) {
        const t = timers[i];
        if (t.cancelled) { timers.splice(i, 1); continue; }
        t.remaining -= curDt;
        if (t.remaining <= 0) {
          timers.splice(i, 1);
          t.fn();
        }
      }
      for (const fn of updateHandlers.slice()) fn(curDt);
      for (const ent of entities.slice()) {
        if (!ent._alive) continue;
        for (const fn of ent._updateHandlers.slice()) fn(curDt);
      }
    }

    // Compact dead entities
    for (let i = entities.length - 1; i >= 0; i--) {
      if (!entities[i]._alive) entities.splice(i, 1);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#090914';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const scale = Math.min(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H) || 1;
    const ox = (canvas.width - LOGICAL_W * scale) * 0.5;
    const oy = (canvas.height - LOGICAL_H * scale) * 0.5;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.clip();

    const sorted = entities.slice().sort((a, b) => (a.z || 0) - (b.z || 0));
    for (const ent of sorted) drawEntity(ent);
    for (const fn of drawHandlers.slice()) fn(ctx);

    rafId = requestAnimationFrame(frame);
  }

  const k = {
    ctx,
    width: () => LOGICAL_W,
    height: () => LOGICAL_H,
    dt: () => curDt,
    time: () => timeSec,
    isPaused: () => paused,
    setPaused: (v) => { paused = Boolean(v); },
    isKeyDown: (key) => keyDownSet.has(String(key).toLowerCase()),
    mousePos: () => mouse.clone(),
    onKeyPress: (key, fn) => {
      const code = String(key).toLowerCase();
      if (!keyPressHandlers.has(code)) keyPressHandlers.set(code, []);
      keyPressHandlers.get(code).push(fn);
      return { cancel: () => {} };
    },
    onAnyKey: (fn) => {
      if (!keyPressHandlers.has('*')) keyPressHandlers.set('*', []);
      keyPressHandlers.get('*').push(fn);
      return { cancel: () => {} };
    },
    onUpdate: (fn) => { updateHandlers.push(fn); return { cancel: () => {} }; },
    onDraw: (fn) => { drawHandlers.push(fn); return { cancel: () => {} }; },
    onClick: (fn) => { clickHandlers.push(fn); return { cancel: () => {} }; },
    onSceneLeave: (fn) => { leaveHandlers.push(fn); return { cancel: () => {} }; },
    onPointerDown: (fn) => { pointerHandlers.down.push(fn); return { cancel: () => {} }; },
    onPointerMove: (fn) => { pointerHandlers.move.push(fn); return { cancel: () => {} }; },
    onPointerUp: (fn) => { pointerHandlers.up.push(fn); return { cancel: () => {} }; },
    wait: (sec, fn) => {
      const t = { remaining: Number(sec) || 0, fn, cancelled: false };
      timers.push(t);
      return { cancel: () => { t.cancelled = true; } };
    },
    add: (comps) => {
      const ent = createEntity(comps);
      entities.push(ent);
      return ent;
    },
    get: (tag) => entities.filter((e) => e._alive && (!tag || e.tags.has(tag))),
    destroyAll: (tag) => {
      for (const e of entities) {
        if (e._alive && (!tag || e.tags.has(tag))) e.destroy();
      }
    },
    pos: (x, y) => (x && typeof x === 'object' ? { _kind: 'pos', x: x.x, y: x.y } : { _kind: 'pos', x: Number(x) || 0, y: Number(y) || 0 }),
    rect: (w, h, opts) => ({ _kind: 'rect', w: Number(w) || 0, h: Number(h) || 0, radius: opts?.radius || 0 }),
    circle: (r) => ({ _kind: 'circle', r: Number(r) || 0 }),
    text: (str, opts) => ({ _kind: 'text', str, opts }),
    color: (r, g, b) => ({ _kind: 'color', color: makeColor(r, g, b) }),
    rgb: (r, g, b) => makeColor(r, g, b),
    opacity: (value) => ({ _kind: 'opacity', value: Number(value) }),
    z: (value) => ({ _kind: 'z', value: Number(value) || 0 }),
    anchor: (value) => ({ _kind: 'anchor', value }),
    rotate: (angle) => ({ _kind: 'rotate', angle: Number(angle) || 0 }),
    outline: (width, color) => ({ _kind: 'outline', width: Number(width) || 0, color: makeColor(color) }),
    area: () => ({ _kind: 'area' }),
    vec2: (x, y) => new Vec2(x, y),
    scene: (name, fn) => { scenes.set(name, fn); },
    go: (name, ...args) => {
      clearSceneState();
      curScene = name;
      paused = false;
      const fn = scenes.get(name);
      if (fn) fn(...args);
    },
    drawRect: (x, y, w, h, fill, stroke, lineWidth = 1) => {
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.strokeRect(x, y, w, h); }
    },
    drawCircle: (x, y, r, fill, stroke, lineWidth = 1) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
    },
    drawText: (str, x, y, opts = {}) => {
      ctx.save();
      ctx.font = `${opts.weight || 600} ${opts.size || 14}px ${opts.font || 'system-ui, sans-serif'}`;
      ctx.fillStyle = opts.color || '#f4f1ff';
      ctx.textAlign = opts.align || 'left';
      ctx.textBaseline = opts.baseline || 'top';
      ctx.fillText(String(str), x, y);
      ctx.restore();
    },
    start: () => { if (!rafId) rafId = requestAnimationFrame(frame); },
    destroy: () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      clearSceneState();
    },
  };
  return k;
}
