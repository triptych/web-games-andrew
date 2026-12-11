// Keyboard, gamepad and touch merged into one state, { x, y, dx, dy, bomb, nova }, plus an ordered queue of presses.
//
// - Held directions are read every frame. The ship fires on its own.
// - Touch: drag anywhere on the play area and the ship moves with your finger (relatively, so the finger never
//   hides it). The drag is summed in client px until a simulation step takes it.
// - Bomb and Supernova presses are edges that stay set until a step consumes them: a frame shorter than the fixed
//   step runs no step, and a tap made in it must not be lost.
// - Menu presses go into a FIFO, one consumed per frame.

const BOMB_KEYS = ['KeyX', 'KeyK', 'ShiftLeft', 'ShiftRight'];
const NOVA_KEYS = ['KeyC', 'KeyL', 'Space'];
const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const PAD_KEYS = { 0: 'Enter', 1: 'Escape', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown' };

export class Input {
    constructor() {
        this.keys = new Set();
        this.queue = [];
        this.edges = { bomb: false, nova: false };
        this.drag = { id: null, lx: 0, ly: 0, dx: 0, dy: 0 };
        this.pad = { x: 0, y: 0, prev: [] };
        this.lastDevice = 'keys';
        this.onTouch = null;
        this.enabled = false;           // the drag only moves the ship while playing

        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            if (e.repeat) return;
            this.queue.push({ key: e.code });
            if (BOMB_KEYS.includes(e.code)) this.edges.bomb = true;
            if (NOVA_KEYS.includes(e.code) && tag !== 'BUTTON') this.edges.nova = true;
            this.keys.add(e.code);
        });
        window.addEventListener('keyup', (e) => this.keys.delete(e.code));
        window.addEventListener('blur', () => this.clear());
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch' || this.lastDevice === 'touch') return;
            this.lastDevice = 'touch';
            this.onTouch?.();
        }, { capture: true });
    }

    /** Drag on this element (the canvas) to fly. Any finger that isn't on a button can steer. */
    bindDrag(el) {
        const end = (e) => { if (e.pointerId === this.drag.id) this.drag.id = null; };
        el.addEventListener('pointerdown', (e) => {
            if (!this.enabled) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            e.preventDefault();
            this.drag.id = e.pointerId;
            this.drag.lx = e.clientX; this.drag.ly = e.clientY;
            try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
        });
        el.addEventListener('pointermove', (e) => {
            if (e.pointerId !== this.drag.id) return;
            e.preventDefault();
            // coalesced events keep a fast swipe from losing distance
            this.drag.dx += e.clientX - this.drag.lx;
            this.drag.dy += e.clientY - this.drag.ly;
            this.drag.lx = e.clientX; this.drag.ly = e.clientY;
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, end);
    }

    /** A touch button that acts on finger-down (a click waits for the lift and feels late). */
    bindButton(btn, onPress) {
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onPress(); });
        // keyboard users reach it too
        btn.addEventListener('click', (e) => { if (e.detail === 0) onPress(); });
    }

    pressBomb() { this.edges.bomb = true; }
    pressNova() { this.edges.nova = true; }

    _pollPad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) { this.pad.x = this.pad.y = 0; return; }
        const b = (i) => !!gp.buttons[i]?.pressed;
        const dead = (v) => (Math.abs(v) > 0.2 ? v : 0);
        this.pad.x = b(14) ? -1 : b(15) ? 1 : dead(gp.axes[0] || 0);
        this.pad.y = b(12) ? -1 : b(13) ? 1 : dead(gp.axes[1] || 0);
        for (const i in PAD_KEYS) {
            if (b(+i) && !this.pad.prev[i]) { this.queue.push({ key: PAD_KEYS[i], pad: true }); this.lastDevice = 'pad'; }
            this.pad.prev[i] = b(+i);
        }
        // A or Y: Supernova; B, X or a shoulder: bomb
        const nova = b(0) || b(3), bomb = b(1) || b(2) || b(4) || b(5);
        if (nova && !this.pad.prev.nova) this.edges.nova = true;
        if (bomb && !this.pad.prev.bomb) this.edges.bomb = true;
        this.pad.prev.nova = nova; this.pad.prev.bomb = bomb;
    }

    /** The held state for this frame, the drag in client px. Edges and the drag stay until consumeEdges(). */
    state() {
        this._pollPad();
        const k = this.keys;
        let x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
        let y = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
        // Z slows the ship for threading tight gaps
        const slow = k.has('KeyZ') || k.has('KeyJ') ? 0.45 : 1;
        if (this.pad.x || this.pad.y) { x = this.pad.x; y = this.pad.y; }
        return { x: x * slow, y: y * slow, dx: this.drag.dx, dy: this.drag.dy, bomb: this.edges.bomb, nova: this.edges.nova };
    }

    consumeEdges() { this.edges.bomb = this.edges.nova = false; this.drag.dx = this.drag.dy = 0; }
    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; this.consumeEdges(); }
    clear() { this.keys.clear(); this.flush(); this.drag.id = null; }
}
