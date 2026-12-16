// Keyboard and gamepad: an ordered queue of presses (one consumed per frame, so nothing merges) and the set of
// keys held down (the dial and the beam turn while an arrow is held). Touch goes straight to the controls in ui.js.

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const PAD_KEYS = { 0: 'Enter', 1: 'Escape', 2: 'KeyR', 3: 'Space', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };

export class Input {
    constructor() {
        this.keys = new Set();
        this.queue = [];                    // { key, shift, pad } in the order they were pressed
        this.held = {};                     // code → seconds held
        this.pad = { prev: [], x: 0, y: 0 };
        this.lastDevice = 'keys';

        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            // a slider or a select keeps its own keys, but Escape must still close the sheet it sits in
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            // Space and the arrows must not scroll the page, but Space must still press a focused button
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            this.keys.add(e.code);
            if (e.repeat) return;
            this.queue.push({ key: e.code, shift: e.shiftKey, onButton: tag === 'BUTTON' });
        });
        window.addEventListener('keyup', (e) => { this.keys.delete(e.code); delete this.held[e.code]; });
        window.addEventListener('blur', () => this.clear());
        window.addEventListener('pointerdown', (e) => { this.lastDevice = e.pointerType === 'touch' ? 'touch' : 'mouse'; }, { capture: true });
    }

    _pollPad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) { this.pad.x = this.pad.y = 0; return; }
        const b = (i) => !!gp.buttons[i]?.pressed;
        const dead = (v) => (Math.abs(v) > 0.3 ? v : 0);
        this.pad.x = dead(gp.axes[0] || 0);
        this.pad.y = dead(gp.axes[1] || 0);
        for (const i in PAD_KEYS) {
            if (b(+i) && !this.pad.prev[i]) { this.queue.push({ key: PAD_KEYS[i], pad: true }); this.lastDevice = 'pad'; }
            this.pad.prev[i] = b(+i);
        }
    }

    /** Advance hold timers; returns how long each of these codes has been held (0 if not). */
    tick(dt) {
        this._pollPad();
        for (const k of this.keys) this.held[k] = (this.held[k] || 0) + dt;
    }
    heldFor(code) { return this.keys.has(code) ? this.held[code] || 0 : 0; }
    shift() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }

    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; }
    clear() { this.keys.clear(); this.held = {}; this.flush(); }
}
