// Size a canvas's backing store to its CSS box at device resolution. Returns the context with a CSS-px transform,
// or null when the canvas is hidden (a pane on another tab).

export function fit(canvas, maxDpr = 2) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    const ctx = canvas._ctx || (canvas._ctx = canvas.getContext('2d'));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h, dpr };
}

export const PENCIL_FONT = "'Segoe Print', 'Bradley Hand', 'Comic Sans MS', 'Chalkboard SE', cursive";
export const MONO_FONT = "'Courier New', ui-monospace, monospace";
