// Keyboard, gamepads and touch, merged into one input per player: { x, y, L, H, S, T } for the sim,
// plus an ordered queue of presses for the menus ({ key, p }, p = the player who pressed it).
//
// - Directions are read fresh every frame. Button presses are *edges*: they stay set until a sim step
//   consumes them, so a tap shorter than one step is never lost.
// - In one-player mode every key set drives player 1. In two-player mode player 1 has WASD and F/G/H/R,
//   player 2 the arrows and J/K/L/I or the numpad. Gamepad 1 is player 1 and gamepad 2 is player 2; with
//   one pad in two-player mode the pad is player 2.
// - Macros: super (S+H) and assist (↓+T) have keys and buttons of their own.

const KEYS_1P = {
    move: { KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r', ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' },
    btn: { KeyJ: 'L', KeyZ: 'L', KeyK: 'H', KeyX: 'H', KeyL: 'S', KeyC: 'S', KeyU: 'T', KeyV: 'T', Space: 'T', KeyO: 'SH', KeyB: 'SH', KeyI: 'AS', KeyN: 'AS' },
};
const KEYS_2P = [
    { move: { KeyW: 'u', KeyS: 'd', KeyA: 'l', KeyD: 'r' }, btn: { KeyF: 'L', KeyG: 'H', KeyH: 'S', KeyR: 'T', KeyT: 'SH', KeyY: 'AS' } },
    {
        move: { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r' },
        btn: { KeyJ: 'L', Numpad1: 'L', Comma: 'L', KeyK: 'H', Numpad2: 'H', Period: 'H', KeyL: 'S', Numpad3: 'S', Slash: 'S', KeyI: 'T', Numpad0: 'T', ShiftRight: 'T', KeyO: 'SH', Numpad6: 'SH', KeyU: 'AS', Numpad4: 'AS' },
    },
];
const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];
// pad: A light, X heavy, Y special, B tag, RB/RT super, LB/LT assist
const PAD_PLAY = { 0: 'L', 2: 'H', 3: 'S', 1: 'T', 5: 'SH', 7: 'SH', 4: 'AS', 6: 'AS' };
const PAD_MENU = { 0: 'Enter', 1: 'Escape', 9: 'KeyP', 8: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 2: 'KeyX', 3: 'KeyY' };

function blank() { return { L: false, H: false, S: false, T: false, force: 0 }; }

export class Input {
    constructor() {
        this.mode = '1p';
        this.keys = new Set();
        this.queue = [];
        this.edges = [blank(), blank()];
        this.stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
        this.pads = [{ x: 0, y: 0, prev: [] }, { x: 0, y: 0, prev: [] }];
        this.lastDevice = 'keys';
        this.onTouch = null;
        this.touchHeld = { d: false };

        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape' && e.code !== 'Enter' && !e.code.startsWith('Arrow')) return;
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            if (e.repeat) return;
            this.queue.push({ key: e.code, p: this.playerOfKey(e.code) });
            if (tag !== 'BUTTON' || e.code !== 'Space') {
                for (const p of [0, 1]) { const b = this.map(p).btn[e.code]; if (b) this.press(p, b); }
            }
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

    /** The key map for player p in the current mode (one player: everything drives player 1). */
    map(p) {
        if (this.mode === '2p') return KEYS_2P[p];
        return p === 0 ? KEYS_1P : { move: {}, btn: {} };
    }
    playerOfKey(code) {
        if (this.mode !== '2p') return 0;
        if (KEYS_2P[1].move[code] || KEYS_2P[1].btn[code]) return 1;
        return 0;
    }

    press(p, b) {
        const e = this.edges[p];
        if (b === 'SH') { e.S = true; e.H = true; }
        else if (b === 'AS') { e.T = true; e.force = 3; }      // hold ↓ for a few frames with the T
        else e[b] = true;
    }

    /** A floating stick for the thumb: the zone catches it, el is the ring, knob follows. */
    bindStick(zone, el, knob) {
        const R = () => Math.min(64, Math.max(40, window.innerWidth * 0.09));
        const end = (e) => {
            if (e.pointerId !== this.stick.id) return;
            this.stick.active = false; this.stick.x = this.stick.y = 0;
            knob.style.transform = ''; el.classList.remove('on');
        };
        zone.addEventListener('pointerdown', (e) => {
            if (this.stick.active) return;
            e.preventDefault();
            const r = zone.getBoundingClientRect();
            Object.assign(this.stick, { active: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
            el.style.left = `${e.clientX - r.left}px`; el.style.top = `${e.clientY - r.top}px`; el.style.bottom = 'auto';
            el.classList.add('on');
            try { zone.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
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
                el.style.left = `${this.stick.ox - r.left}px`; el.style.top = `${this.stick.oy - r.top}px`;
                dx = e.clientX - this.stick.ox; dy = e.clientY - this.stick.oy;
            }
            this.stick.x = dx / rad; this.stick.y = dy / rad;
            knob.style.transform = `translate(${dx}px, ${dy}px)`;
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(ev, end);
    }

    /** A touch button that acts on finger-down. */
    bindButton(btn, action) {
        btn.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.press(0, action);
            btn.classList.add('down');
        });
        for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, () => btn.classList.remove('down'));
    }

    _pollPads() {
        const all = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
        // who each pad belongs to
        const owner = (i) => (this.mode !== '2p' ? 0 : all.length === 1 ? 1 : i);
        for (const P of this.pads) { P.x = 0; P.y = 0; }
        all.slice(0, 2).forEach((gp, i) => {
            const p = owner(i);
            const P = this.pads[i];
            const b = (k) => !!gp.buttons[k]?.pressed;
            const dead = (v) => (Math.abs(v) > 0.35 ? v : 0);
            const x = b(14) ? -1 : b(15) ? 1 : dead(gp.axes[0] || 0);
            const y = b(12) ? -1 : b(13) ? 1 : dead(gp.axes[1] || 0);
            P.x = x; P.y = y; P.owner = p;
            for (let k = 0; k < 17; k++) {
                const now = b(k);
                if (now && !P.prev[k]) {
                    this.lastDevice = 'pad';
                    if (PAD_MENU[k]) this.queue.push({ key: PAD_MENU[k], p, pad: true });
                    if (PAD_PLAY[k]) this.press(p, PAD_PLAY[k]);
                }
                P.prev[k] = now;
            }
        });
        this.padCount = all.length;
    }

    /** Player p's input for this frame. Edges stay set until consumeEdges(). */
    state(p) {
        if (p === 0) this._pollPads();
        const k = this.keys, mv = this.map(p).move;
        let x = 0, y = 0;
        for (const code of k) {
            const d = mv[code];
            if (d === 'l') x -= 1; else if (d === 'r') x += 1; else if (d === 'u') y -= 1; else if (d === 'd') y += 1;
        }
        x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y));
        for (const P of this.pads) if (P.owner === p && (P.x || P.y)) { x = P.x; y = P.y; }
        if (p === 0 && this.stick.active) {
            const sx = this.stick.x, sy = this.stick.y;
            if (Math.hypot(sx, sy) > 0.3) { x = Math.abs(sx) > 0.38 ? Math.sign(sx) : 0; y = Math.abs(sy) > 0.5 ? Math.sign(sy) : 0; }
        }
        const e = this.edges[p];
        if (e.force > 0) y = 1;
        return { x, y, L: e.L, H: e.H, S: e.S, T: e.T };
    }

    consumeEdges() {
        for (const e of this.edges) { e.L = e.H = e.S = e.T = false; if (e.force > 0) e.force--; }
    }
    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; for (const e of this.edges) { e.L = e.H = e.S = e.T = false; e.force = 0; } }
    clear() {
        this.keys.clear();
        this.flush();
        this.stick.active = false; this.stick.x = this.stick.y = 0;
    }
}
