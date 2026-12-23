// Keyboard, gamepad and touch merged into the sim's input shape
// { x, y, atk, cast, dash, dashHeld, swap, potion, use }, plus an ordered queue of presses for menus.
//
// - Held directions (and the held dash button, for the leap) are read every frame.
// - Action presses are *edges* that stay set until a simulation step consumes them: a frame shorter
//   than the fixed step runs no step, and a tap made in it must not be lost.
// - Menu presses go into a FIFO, one consumed per frame: at 2 fps "Down, Down, Enter" must not
//   collapse into one frame's worth of keys.

const KEYMAP = {
    Space: 'atk', KeyJ: 'atk', KeyZ: 'atk',
    ShiftLeft: 'dash', ShiftRight: 'dash', KeyK: 'dash', KeyX: 'dash',
    KeyE: 'cast', KeyL: 'cast', KeyC: 'cast',
    KeyQ: 'swap', KeyR: 'potion', KeyF: 'use', KeyV: 'use',
};
const EDGES = ['atk', 'cast', 'dash', 'swap', 'potion', 'use'];
const TAP_MS = 260, TAP_SLOP = 10;       // a touch shorter and stiller than this is a tap, not the stick
const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];
// gamepad buttons: play actions, and what they mean in menus
const PAD_PLAY = { 0: 'atk', 1: 'dash', 2: 'cast', 3: 'use', 4: 'swap', 5: 'potion', 6: 'dash', 7: 'cast' };
const PAD_MENU = { 0: 'Enter', 1: 'PadB', 8: 'KeyI', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 3: 'KeyM' };

export class Input {
    constructor() {
        this.keys = new Set();
        this.queue = [];                    // { key, pad? } in the order they were pressed
        this.edges = Object.fromEntries(EDGES.map((k) => [k, false]));
        this.held = { dash: false };        // touch and pad dash buttons held
        this.stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
        this.pad = { x: 0, y: 0, prev: [] };
        this.lastDevice = 'keys';
        this.onTap = null;                  // (clientX, clientY): a quick tap on the stick's half of the screen
        this.onTouch = null;                // called once when a touch is first seen
        this.drinkI = null;                 // a belt slot clicked in the HUD, held like an edge until a step drinks it

        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            // a slider or a select keeps its own keys, but Escape must still close the sheet it sits in
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            // Space and the arrows must not scroll the page, but Space must still press a focused
            // button: preventDefault() on it cancels the click
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            if (e.repeat) return;
            this.queue.push({ key: e.code });
            if (tag !== 'BUTTON' || e.code !== 'Space') { const a = KEYMAP[e.code]; if (a) this.edges[a] = true; }
            this.keys.add(e.code);
        });
        window.addEventListener('keyup', (e) => this.keys.delete(e.code));
        window.addEventListener('blur', () => this.clear());
        // Capture phase, so a touch on any menu switches the touch deck on before play starts.
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch' || this.lastDevice === 'touch') return;
            this.lastDevice = 'touch';
            this.onTouch?.();
        }, { capture: true });
    }

    /** A floating stick: zone captures the thumb, el is the visual ring, knob follows the thumb. */
    bindStick(zone, el, knob) {
        const R = () => Math.min(70, Math.max(44, window.innerWidth * 0.11));
        const end = (e) => {
            if (e.pointerId !== this.stick.id || !this.stick.active) return;
            // a quick tap that never became a drag is meant for the ground (or the foe) under it
            if (e.type === 'pointerup' && !this.stick.moved && performance.now() - this.stick.at < TAP_MS) this.onTap?.(e.clientX, e.clientY);
            this.stick.active = false;
            this.stick.x = this.stick.y = 0;
            knob.style.transform = '';
            el.classList.remove('on');
            // back to its corner: left where a tap landed it would sit over the fight
            el.style.left = el.style.top = el.style.bottom = '';
        };
        zone.addEventListener('pointerdown', (e) => {
            if (this.stick.active) return;
            e.preventDefault();
            const r = zone.getBoundingClientRect();
            Object.assign(this.stick, { active: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, at: performance.now(), moved: false });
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
            if (d > TAP_SLOP) this.stick.moved = true;
            if (d > rad) {
                // drag the base along so the thumb never runs off the end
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

    /** A touch button that acts on finger-down (a click waits for the lift and feels late).
     *  With hold, the action also counts as held until the finger lifts (the dash → leap). */
    bindButton(btn, action, { hold = false } = {}) {
        let id = null;
        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.edges[action] = true;
            if (hold) { id = e.pointerId; this.held[action] = true; try { btn.setPointerCapture(e.pointerId); } catch { /* synthetic */ } }
            btn.classList.add('down');
        });
        const up = (e) => {
            btn.classList.remove('down');
            if (hold && e.pointerId === id) { this.held[action] = false; id = null; }
        };
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, up);
    }

    press(action) { this.edges[action] = true; }
    drink(i) { this.drinkI = i; }

    _pollPad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) { this.pad.x = this.pad.y = 0; this.padDash = false; return; }
        const b = (i) => !!gp.buttons[i]?.pressed;
        const dead = (v) => (Math.abs(v) > 0.22 ? v : 0);
        this.pad.x = b(14) ? -1 : b(15) ? 1 : dead(gp.axes[0] || 0);
        this.pad.y = b(12) ? -1 : b(13) ? 1 : dead(gp.axes[1] || 0);
        for (let i = 0; i < 16; i++) {
            const now = b(i);
            if (now && !this.pad.prev[i]) {
                this.lastDevice = 'pad';
                if (PAD_MENU[i]) this.queue.push({ key: PAD_MENU[i], pad: true });
                if (PAD_PLAY[i]) this.edges[PAD_PLAY[i]] = true;
            }
            this.pad.prev[i] = now;
        }
        this.padDash = b(1) || b(6);
    }

    /** The state for this frame. Edges stay set until consumeEdges(). */
    state() {
        this._pollPad();
        const k = this.keys;
        let x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
        let y = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
        if (this.pad.x || this.pad.y) { x = this.pad.x; y = this.pad.y; }
        if (this.stick.active) {
            const sx = this.stick.x, sy = this.stick.y;
            // any tilt aims (a leap charged standing still can still be pointed)
            if (Math.hypot(sx, sy) > 0.2) { x = sx; y = sy; } else { x = sx * 0.02; y = sy * 0.02; }
        }
        const dashHeld = k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyK') || k.has('KeyX') || this.held.dash || !!this.padDash;
        return { x, y, ...this.edges, dashHeld: dashHeld || this.edges.dash, drink: this.drinkI };
    }

    consumeEdges() { for (const e of EDGES) this.edges[e] = false; this.drinkI = null; }
    /** The next queued press, or null. Menus take one per frame. */
    next() { return this.queue.shift() || null; }
    /** Drop queued presses, so a mashed key can't fall through into the next screen. */
    flush() { this.queue.length = 0; this.consumeEdges(); }
    clear() {
        this.keys.clear();
        this.flush();
        this.held.dash = false;
        this.stick.active = false;
        this.stick.x = this.stick.y = 0;
    }
}
