// Keyboard, mouse and touch for a builder: a camera you pan, turn and zoom, and taps on the world.
//
// - Menu keys go into a FIFO, one consumed per frame: at 2 fps "Down, Down, Enter" must not
//   collapse into one frame's worth of keys.
// - The world is a pointer surface: a press that never moved is a tap, one that did is a camera drag
//   (so panning never builds anything), two fingers pinch to zoom.
// - Commands are applied the instant they are made (not on the next sim step), so no tap can be lost.

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const PAD_KEYS = { 0: 'Enter', 1: 'Escape', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown' };
const DRAG_PX = 9;

export class Input {
    constructor() {
        this.keys = new Set();
        this.queue = [];                    // { key } in the order they were pressed
        this.lastDevice = 'keys';
        this.onTouch = null;                // called once when a touch is first seen
        this.pad = { prev: [] };
        this.pointers = new Map();          // id → { x, y, sx, sy, moved }
        this.pinch = 0;
        this.handlers = {};                 // tap(x, y), hover(x, y), pan(dx, dy), zoom(factor)

        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            // a slider or a select keeps its own keys, but Escape must still close the sheet it sits in
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            // Space and the arrows must not scroll the page, but Space must still press a focused button
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            if (e.repeat) return;
            this.queue.push({ key: e.code });
            this.keys.add(e.code);
        });
        window.addEventListener('keyup', (e) => this.keys.delete(e.code));
        window.addEventListener('blur', () => this.clear());
        // Capture phase, so a touch on any menu switches the touch layout on before play starts.
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch' || this.lastDevice === 'touch') return;
            this.lastDevice = 'touch';
            this.onTouch?.();
        }, { capture: true });
    }

    /** Wire the world canvas. */
    bindWorld(canvas, handlers) {
        this.handlers = handlers;
        canvas.addEventListener('pointerdown', (e) => {
            canvas.setPointerCapture?.(e.pointerId);
            this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
            if (this.pointers.size === 2) this.pinch = this._span();
        });
        canvas.addEventListener('pointermove', (e) => {
            const p = this.pointers.get(e.pointerId);
            if (!p) { if (e.pointerType === 'mouse') this.handlers.hover?.(e.clientX, e.clientY); return; }
            const dx = e.clientX - p.x, dy = e.clientY - p.y;
            p.x = e.clientX; p.y = e.clientY;
            if (!p.moved && Math.hypot(p.x - p.sx, p.y - p.sy) > DRAG_PX) p.moved = true;
            if (this.pointers.size >= 2) {
                p.moved = true;
                const span = this._span();
                if (this.pinch > 0 && span > 0) this.handlers.zoom?.(this.pinch / span);
                this.pinch = span;
            } else if (p.moved) this.handlers.pan?.(dx, dy);
            else if (e.pointerType === 'mouse') this.handlers.hover?.(e.clientX, e.clientY);
        });
        const up = (e) => {
            const p = this.pointers.get(e.pointerId);
            if (!p) return;
            this.pointers.delete(e.pointerId);
            if (e.type === 'pointerup' && !p.moved && this.pointers.size === 0) this.handlers.tap?.(e.clientX, e.clientY, e.pointerType);
        };
        canvas.addEventListener('pointerup', up);
        canvas.addEventListener('pointercancel', up);
        canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this.handlers.hover?.(-1, -1); });
        canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.handlers.zoom?.(e.deltaY > 0 ? 1.1 : 1 / 1.1); }, { passive: false });
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    _span() {
        const [a, b] = [...this.pointers.values()];
        return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    }

    _pollPad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) return;
        for (const i in PAD_KEYS) {
            const down = !!gp.buttons[+i]?.pressed;
            if (down && !this.pad.prev[i]) { this.queue.push({ key: PAD_KEYS[i], pad: true }); this.lastDevice = 'pad'; }
            this.pad.prev[i] = down;
        }
    }

    /** Held camera keys this frame: pan x/y, turn, zoom. */
    camera() {
        this._pollPad();
        const k = this.keys;
        return {
            x: (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0),
            y: (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0),
            turn: (k.has('KeyE') ? 1 : 0) - (k.has('KeyQ') ? 1 : 0),
            zoom: (k.has('Equal') || k.has('NumpadAdd') ? -1 : 0) + (k.has('Minus') || k.has('NumpadSubtract') ? 1 : 0),
        };
    }

    /** The next queued press, or null. Menus take one per frame. */
    next() { return this.queue.shift() || null; }
    /** Drop queued presses, so a mashed key can't fall through into the next screen. */
    flush() { this.queue.length = 0; }
    clear() { this.keys.clear(); this.flush(); this.pointers.clear(); }
}
