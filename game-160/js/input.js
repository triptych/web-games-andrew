// Keyboard, gamepad and touch merged into one state, { x, y, run, a, cam, zoom }, plus an ordered queue of presses.
// x/y are screen-relative (up = away from the camera); main.js turns them into a world direction.
//
// - Held directions are read every frame.
// - Action presses are *edges* that stay set until a simulation step consumes them: a frame
//   shorter than the fixed step runs no step, and a tap made in it must not be lost.
// - Menu presses go into a FIFO, one consumed per frame: at 2 fps "Down, Down, Enter" must not
//   collapse into one frame's worth of keys.

const ACTION_KEYS = ['Space', 'KeyZ', 'Enter', 'NumpadEnter'];
const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const PAD_KEYS = { 0: 'Enter', 1: 'Escape', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 2: 'KeyI', 3: 'KeyM' };

export class Input {
    constructor() {
        this.keys = new Set();
        this.queue = [];
        this.edges = { a: false };
        this.stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
        this.pad = { x: 0, y: 0, prev: [] };
        this.lastDevice = 'keys';
        this.onTouch = null;
        this.onTap = null;         // a click or tap on the world (not a drag)
        this.camDrag = 0;          // accumulated camera turn (radians) since the last read
        this.zoomAcc = 0;
        this.runToggle = false;
        this.camSpeed = 1;

        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            if (e.repeat) return;
            this.queue.push({ key: e.code });
            if (ACTION_KEYS.includes(e.code)) this.edges.a = true;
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

    /** Drag on the game view (mouse) or the camera zone (touch) to turn the camera; wheel or pinch to zoom. A press
     *  that barely moves and lets go quickly is a tap instead: onTap(clientX, clientY) (click to walk). */
    bindCamera(canvas, zone) {
        const drag = (el, scale) => {
            let id = null, lx = 0, sx = 0, sy = 0, moved = 0, t0 = 0, btn = 0;
            el.addEventListener('pointerdown', (e) => {
                if (id !== null) return;
                if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
                id = e.pointerId; lx = sx = e.clientX; sy = e.clientY; moved = 0; t0 = performance.now(); btn = e.button;
                try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
            });
            el.addEventListener('pointermove', (e) => {
                if (e.pointerId !== id) return;
                this.camDrag -= (e.clientX - lx) * scale * this.camSpeed;
                lx = e.clientX;
                moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy));
            });
            el.addEventListener('pointerup', (e) => {
                if (e.pointerId !== id) return;
                id = null;
                if (moved < 9 && performance.now() - t0 < 600 && btn === 0) {
                    this.camDrag = 0;   // a tap is not a turn, however slightly the finger wobbled
                    this.onTap?.(e.clientX, e.clientY);
                }
            });
            for (const ev of ['pointercancel', 'lostpointercapture']) el.addEventListener(ev, (e) => { if (e.pointerId === id) id = null; });
        };
        drag(canvas, 0.006);
        if (zone) drag(zone, 0.009);
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomAcc += Math.sign(e.deltaY) * 1.2; }, { passive: false });
    }

    bindStick(zone, el, knob) {
        const R = () => Math.min(70, Math.max(48, window.innerWidth * 0.12));
        const end = (e) => {
            if (e.pointerId !== this.stick.id) return;
            this.stick.active = false;
            this.stick.x = this.stick.y = 0;
            knob.style.transform = '';
            el.classList.remove('on');
        };
        zone.addEventListener('pointerdown', (e) => {
            if (this.stick.active) return;
            e.preventDefault();
            const r = zone.getBoundingClientRect();
            Object.assign(this.stick, { active: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
            el.style.left = `${e.clientX - r.left}px`;
            el.style.top = `${e.clientY - r.top}px`;
            el.style.bottom = 'auto';
            el.classList.add('on');
            try { zone.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
        });
        zone.addEventListener('pointermove', (e) => {
            if (!this.stick.active || e.pointerId !== this.stick.id) return;
            e.preventDefault();
            const rad = R();
            let dx = e.clientX - this.stick.ox, dy = e.clientY - this.stick.oy;
            const d = Math.hypot(dx, dy);
            if (d > rad) {
                const k = (d - rad) / d;
                this.stick.ox += dx * k; this.stick.oy += dy * k;
                const r = zone.getBoundingClientRect();
                el.style.left = `${this.stick.ox - r.left}px`;
                el.style.top = `${this.stick.oy - r.top}px`;
                dx = e.clientX - this.stick.ox; dy = e.clientY - this.stick.oy;
            }
            this.stick.x = dx / rad; this.stick.y = dy / rad;
            knob.style.transform = `translate(${dx}px, ${dy}px)`;
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(ev, end);
    }

    bindButton(btn, onPress) {
        btn.addEventListener('pointerdown', (e) => { e.preventDefault(); onPress(); });
    }

    pressA() { this.edges.a = true; }

    _pollPad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) { this.pad.x = this.pad.y = 0; return; }
        const b = (i) => !!gp.buttons[i]?.pressed;
        const dead = (v) => (Math.abs(v) > 0.25 ? v : 0);
        this.pad.x = b(14) ? -1 : b(15) ? 1 : dead(gp.axes[0] || 0);
        this.pad.y = b(12) ? -1 : b(13) ? 1 : dead(gp.axes[1] || 0);
        for (const i in PAD_KEYS) {
            if (b(+i) && !this.pad.prev[i]) { this.queue.push({ key: PAD_KEYS[i], pad: true }); this.lastDevice = 'pad'; }
            this.pad.prev[i] = b(+i);
        }
        if (b(0) && !this.pad.prev.a) this.edges.a = true;
        this.pad.prev.a = b(0);
        this.pad.run = b(4) || b(5) || b(7) || b(10);
        this.pad.cam = Math.abs(gp.axes[2] || 0) > 0.2 ? gp.axes[2] : 0;
        this.pad.zoom = Math.abs(gp.axes[3] || 0) > 0.3 ? gp.axes[3] : 0;
    }

    state() {
        this._pollPad();
        const k = this.keys;
        let x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
        let y = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
        if (this.pad.x || this.pad.y) { x = this.pad.x; y = this.pad.y; }
        let run = k.has('ShiftLeft') || k.has('ShiftRight') || !!this.pad.run || this.runToggle;
        if (this.stick.active) {
            const sx = this.stick.x, sy = this.stick.y, m = Math.hypot(sx, sy);
            if (m > 0.2) { x = sx; y = sy; if (m > 0.92) run = true; }
        }
        const cam = ((k.has('KeyQ') ? 1 : 0) - (k.has('KeyE') ? 1 : 0)) * 2.2 * this.camSpeed - (this.pad.cam || 0) * 2.6 * this.camSpeed;
        return { x, y, run, a: this.edges.a, cam, zoom: (this.pad.zoom || 0) * 8 };
    }

    consumeEdges() { this.edges.a = false; }
    /** Camera turn from dragging since the last call (radians), and wheel zoom steps. */
    takeCamera() { const d = this.camDrag, z = this.zoomAcc; this.camDrag = 0; this.zoomAcc = 0; return { d, z }; }
    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; this.edges.a = false; }
    clear() {
        this.keys.clear();
        this.flush();
        this.stick.active = false;
        this.stick.x = this.stick.y = 0;
    }
}
