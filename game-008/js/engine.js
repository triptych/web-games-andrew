export const LOGICAL_W = 1280;
export const LOGICAL_H = 720;

export function createEngine(canvas) {
  const ctx = canvas.getContext('2d');
  let rafId = null;
  let lastTs = 0;
  let curDt = 0;
  let timeSec = 0;
  let paused = false;
  let curScene = null;
  const scenes = new Map();
  const keyDownSet = new Set();
  const keyPressHandlers = new Map();
  const updateHandlers = [];
  const drawHandlers = [];
  const pointerHandlers = { down: [], move: [], up: [] };
  const entities = [];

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
    const scale = Math.min(r.width / LOGICAL_W, r.height / LOGICAL_H);
    const ox = (r.width - LOGICAL_W * scale) * 0.5;
    const oy = (r.height - LOGICAL_H * scale) * 0.5;
    return {
      x: (clientX - r.left - ox) / scale,
      y: (clientY - r.top - oy) / scale,
    };
  }

  function onKeyDown(e) {
    const code = e.key.toLowerCase();
    if (!e.repeat) {
      keyDownSet.add(code);
      const list = keyPressHandlers.get(code);
      if (list) list.forEach((fn) => fn(e));
      const any = keyPressHandlers.get('*');
      if (any) any.forEach((fn) => fn(e));
    }
  }
  function onKeyUp(e) {
    keyDownSet.delete(e.key.toLowerCase());
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  canvas.addEventListener('pointerdown', (e) => {
    const pt = toLogical(e.clientX, e.clientY);
    pointerHandlers.down.forEach((fn) => fn(pt, e));
  });
  canvas.addEventListener('pointermove', (e) => {
    const pt = toLogical(e.clientX, e.clientY);
    pointerHandlers.move.forEach((fn) => fn(pt, e));
  });
  window.addEventListener('pointerup', (e) => {
    const pt = toLogical(e.clientX, e.clientY);
    pointerHandlers.up.forEach((fn) => fn(pt, e));
  });

  function clearSceneState() {
    updateHandlers.length = 0;
    drawHandlers.length = 0;
    keyPressHandlers.clear();
    entities.length = 0;
    pointerHandlers.down.length = 0;
    pointerHandlers.move.length = 0;
    pointerHandlers.up.length = 0;
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const rawDt = Math.max(0, (ts - lastTs) / 1000);
    lastTs = ts;
    curDt = paused ? 0 : Math.min(rawDt, 0.05);
    timeSec += curDt;

    if (!paused) {
      for (const fn of updateHandlers) fn(curDt);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#090914';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const scale = Math.min(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H);
    const ox = (canvas.width - LOGICAL_W * scale) * 0.5;
    const oy = (canvas.height - LOGICAL_H * scale) * 0.5;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.clip();

    for (const fn of drawHandlers) fn(ctx);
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
    onKeyPress: (key, fn) => {
      const code = String(key).toLowerCase();
      if (!keyPressHandlers.has(code)) keyPressHandlers.set(code, []);
      keyPressHandlers.get(code).push(fn);
    },
    onAnyKey: (fn) => {
      if (!keyPressHandlers.has('*')) keyPressHandlers.set('*', []);
      keyPressHandlers.get('*').push(fn);
    },
    onUpdate: (fn) => { updateHandlers.push(fn); },
    onDraw: (fn) => { drawHandlers.push(fn); },
    onPointerDown: (fn) => { pointerHandlers.down.push(fn); },
    onPointerMove: (fn) => { pointerHandlers.move.push(fn); },
    onPointerUp: (fn) => { pointerHandlers.up.push(fn); },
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
