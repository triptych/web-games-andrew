// ============================================================
// Keyboard + touch. A floating joystick appears where the left
// thumb lands; A is the smart action, B is run (hold) / cancel.
// ============================================================

export class Input {
    constructor() {
        this.keys = new Set();
        this.stick = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
        this.a = false; this.b = false;
        this.edges = [];
        this.handlers = new Map();
        this.touchMode = false;
        this.menuOpen = false;
        this._cleanups = [];
        this.bindKeys();
    }
    on(name, fn) {
        let set = this.handlers.get(name);
        if (!set) { set = new Set(); this.handlers.set(name, set); }
        set.add(fn);
        return () => set.delete(fn);
    }
    fire(name, arg) {
        const set = this.handlers.get(name);
        if (!set) return;
        for (const fn of set) fn(arg);
    }
    _listen(target, type, fn, opts) {
        target.addEventListener(type, fn, opts);
        this._cleanups.push(() => target.removeEventListener(type, fn, opts));
    }
    destroy() {
        for (const off of this._cleanups) off();
        this._cleanups.length = 0;
        this.handlers.clear();
        this.keys.clear();
        this.edges.length = 0;
        this.a = this.b = false;
        this.stick.on = false;
    }

    bindKeys() {
        this._listen(window, 'keydown', e => {
            // a focused slider or text field keeps its keys, but Escape still closes the panel it is in
            // (games 117 and 118; lib/core/input.js)
            const t = e.target;
            const editable = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t?.isContentEditable;
            if (editable && e.key !== 'Escape') return;
            const k = e.key.toLowerCase();
            if (!this.keys.has(k)) this.edges.push(k);
            this.keys.add(k);
            if (!this.menuOpen && !editable && [' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
            this.fire('key', k);
        });
        this._listen(window, 'keyup', e => this.keys.delete(e.key.toLowerCase()));
        this._listen(window, 'blur', () => { this.keys.clear(); this.a = this.b = false; this.stick.on = false; });
    }

    bindTouch(zone, stickEl, knobEl, aBtn, bBtn) {
        this.stickEl = stickEl; this.knobEl = knobEl;
        const R = 50;
        if (zone && stickEl && knobEl) {
            this._listen(zone, 'pointerdown', e => {
                if (this.stick.on) return;
                this.touchMode = true;
                zone.setPointerCapture?.(e.pointerId);
                const s = this.stick;
                s.on = true; s.id = e.pointerId; s.ox = e.clientX; s.oy = e.clientY; s.x = 0; s.y = 0;
                const zr = zone.getBoundingClientRect();
                stickEl.style.left = (e.clientX - zr.left) + 'px'; stickEl.style.top = (e.clientY - zr.top) + 'px';
                stickEl.classList.add('on'); knobEl.style.transform = '';
                e.preventDefault();
            });
            this._listen(zone, 'pointermove', e => {
                const s = this.stick;
                if (!s.on || e.pointerId !== s.id) return;
                let dx = e.clientX - s.ox, dy = e.clientY - s.oy;
                const d = Math.hypot(dx, dy);
                if (d > R) {
                    // drag the anchor along so reversing direction is instant
                    const k = (d - R) / d; s.ox += dx * k; s.oy += dy * k; dx *= R / d; dy *= R / d;
                    const zr = zone.getBoundingClientRect();
                    stickEl.style.left = (s.ox - zr.left) + 'px'; stickEl.style.top = (s.oy - zr.top) + 'px';
                }
                s.x = dx / R; s.y = dy / R;
                knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
                e.preventDefault();
            });
            const end = e => { const s = this.stick; if (e.pointerId !== s.id) return; s.on = false; s.id = null; s.x = s.y = 0; stickEl.classList.remove('on'); };
            this._listen(zone, 'pointerup', end);
            this._listen(zone, 'pointercancel', end);
            this._listen(zone, 'lostpointercapture', end);
        }
        const btn = (el, name) => {
            if (!el) return;
            let pid = null;
            this._listen(el, 'pointerdown', e => {
                if (pid !== null) return;
                pid = e.pointerId;
                el.setPointerCapture?.(e.pointerId);
                this.touchMode = true; this[name] = true; el.classList.add('on'); this.edges.push(name === 'a' ? 'btn-a' : 'btn-b'); e.preventDefault();
            });
            const up = e => {
                if (pid === null || e.pointerId !== pid) return;
                pid = null;
                this[name] = false; el.classList.remove('on');
            };
            this._listen(el, 'pointerup', up);
            this._listen(el, 'pointercancel', up);
            this._listen(el, 'lostpointercapture', up);
        };
        btn(aBtn, 'a'); btn(bBtn, 'b');
    }

    /** Movement vector and flags for this frame. */
    read() {
        const k = this.keys;
        let mx = 0, my = 0;
        if (k.has('arrowleft') || k.has('a')) mx -= 1;
        if (k.has('arrowright') || k.has('d')) mx += 1;
        if (k.has('arrowup') || k.has('w')) my -= 1;
        if (k.has('arrowdown') || k.has('s')) my += 1;
        if (mx && my) { mx *= 1 / Math.SQRT2; my *= 1 / Math.SQRT2; }
        if (this.stick.on) {
            const d = Math.hypot(this.stick.x, this.stick.y);
            if (d > 0.18) { mx = this.stick.x; my = this.stick.y; }
        }
        const edges = this.edges; this.edges = [];
        const act = edges.some(e => e === ' ' || e === 'e' || e === 'j' || e === 'enter' || e === 'btn-a');
        const cancel = edges.some(e => e === 'escape' || e === 'btn-b' || e === 'x');
        const run = k.has('shift') || k.has('k') || this.b;
        return { mx, my, run, act, cancel, edges };
    }
    clear() { this.edges = []; }
}
