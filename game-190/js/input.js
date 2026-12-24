// Keyboard, gamepad, mouse and touch. On the picture: a tap walks there and does what there is to do; a drag
// is a floating stick for a finger, and "come this way" for a mouse.
const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const ACT = ['Space', 'KeyE', 'Enter'];
const PAD = { 0: 'PadA', 1: 'Escape', 2: 'KeyB', 3: 'KeyP', 4: 'KeyQ', 5: 'KeyR', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };

export class Input {
    constructor(canvas, stick) {
        this.keys = new Set(); this.queue = []; this.a = false; this.btn = false; this.drag = null; this.pad = { x: 0, y: 0, prev: [], a: false }; this.last = window.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keys'; this.onTap = null; this.onWay = null; this.canvas = canvas; this.stick = stick;
        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName; if ((tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') && e.code !== 'Escape') return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.last = 'keys'; if (e.repeat) return; this.queue.push(e.code); if (ACT.includes(e.code)) this.a = true; this.keys.add(e.code);
        });
        window.addEventListener('keyup', (e) => this.keys.delete(e.code));
        window.addEventListener('blur', () => this.clear());
        window.addEventListener('pointerdown', (e) => { this.last = e.pointerType === 'touch' ? 'touch' : 'mouse'; }, { capture: true });
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
        canvas.addEventListener('pointerdown', (e) => {
            if (this.drag || e.button > 0) return; e.preventDefault(); document.activeElement?.blur?.();
            this.drag = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), on: false, touch: e.pointerType !== 'mouse' };
            try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ }
        });
        canvas.addEventListener('pointermove', (e) => {
            const d = this.drag; if (!d || e.pointerId !== d.id) return; d.x = e.clientX; d.y = e.clientY;
            const l = Math.hypot(d.x - d.ox, d.y - d.oy); if (l > 12) d.on = true;
            if (d.on && d.touch) { const R = 58; if (l > R) { d.ox += (d.x - d.ox) * (l - R) / l; d.oy += (d.y - d.oy) * (l - R) / l; } this.ring(d); }
        });
        const end = (e) => { const d = this.drag; if (!d || e.pointerId !== d.id) return; this.drag = null; this.ring(null); if (e.type === 'pointerup' && !d.on && !this.held(d)) this.onTap?.(d.x, d.y); };
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, end);
    }
    held(d) { return !d.touch && performance.now() - d.t > 450; }
    ring(d) { const s = this.stick; s.hidden = !d; if (d) { s.style.left = d.ox + 'px'; s.style.top = d.oy + 'px'; s.firstElementChild.style.transform = `translate(${d.x - d.ox}px,${d.y - d.oy}px)`; } }
    /** The round button: acts on finger-down, and keeps acting while held. */
    bindAct(b) {
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.a = true; this.btn = true; try { b.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } });
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { this.btn = false; });
        b.addEventListener('click', (e) => { if (!e.detail) this.a = true; });
    }
    poll() {
        const gp = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected), P = this.pad; if (!gp) { P.x = P.y = 0; P.a = false; return; }
        const b = (i) => !!gp.buttons[i]?.pressed, dead = (v) => (Math.abs(v || 0) > 0.25 ? v : 0);
        P.x = b(14) ? -1 : b(15) ? 1 : dead(gp.axes[0]); P.y = b(12) ? -1 : b(13) ? 1 : dead(gp.axes[1]);
        for (const i in PAD) { if (b(+i) && !P.prev[i]) { this.queue.push(PAD[i]); this.last = 'pad'; if (+i === 0) this.a = true; } P.prev[i] = b(+i); }
        P.a = b(0);
    }
    state() {
        const k = this.keys, d = this.drag, on = (...c) => (c.some((q) => k.has(q)) ? 1 : 0);
        let x = on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA'), y = on('ArrowDown', 'KeyS') - on('ArrowUp', 'KeyW');
        if (this.pad.x || this.pad.y) { x = this.pad.x; y = this.pad.y; }
        if (d && (d.on || this.held(d))) {
            if (d.touch) { x = (d.x - d.ox) / 46; y = (d.y - d.oy) / 46; if (Math.hypot(x, y) < 0.22) x = y = 0; } else { const w = this.onWay?.(d.x, d.y); if (w) { x = w.x; y = w.y; } }
        }
        return { x, y, a: this.a, hold: this.btn || this.pad.a || on('Space', 'KeyE') > 0 };
    }
    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; this.a = false; }
    clear() { this.keys.clear(); this.flush(); this.btn = false; this.drag = null; this.ring(null); }
    get hint() { return this.last === 'keys' ? 'E' : this.last === 'pad' ? 'A' : ''; }
}
