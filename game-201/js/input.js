// Keys and gamepad go into a queue, one press consumed a frame; the midway is dragged, wheeled or tapped on the canvas.

const PAD = { 0: 'Enter', 1: 'Escape', 2: 'KeyX', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown' };
export class Input {
    constructor(canvas) {
        this.queue = []; this.keys = new Set(); this.prev = {}; this.drag = null;
        this.onPan = this.onTap = this.onUp = null;
        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            if ((tag === 'INPUT' || tag === 'SELECT') && e.code !== 'Escape') return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (/^Arrow/.test(e.code) || (e.code === 'Space' && tag !== 'BUTTON')) e.preventDefault();
            if (!e.repeat) this.queue.push({ key: e.code, button: tag === 'BUTTON' || tag === 'A' });
            this.keys.add(e.code);
        });
        window.addEventListener('keyup', (e) => { this.keys.delete(e.code); this.onUp?.(e.code); });
        window.addEventListener('blur', () => this.clear());
        // a press that wanders more than 10 px walks along the midway; one that doesn't is a tap
        canvas.addEventListener('pointerdown', (e) => { if (this.drag) return; this.drag = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, far: false }; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
        canvas.addEventListener('pointermove', (e) => { const d = this.drag; if (!d || d.id !== e.pointerId) return; if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 10) d.far = true; if (d.far) this.onPan?.(e.clientX - d.x); d.x = e.clientX; });
        const end = (tap) => (e) => { const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null; if (tap && !d.far) this.onTap?.(e.clientX, e.clientY); };
        canvas.addEventListener('pointerup', end(true)); canvas.addEventListener('pointercancel', end(false));
        canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.onPan?.(-(e.deltaX || e.deltaY) * .8); }, { passive: false });
    }
    poll() {
        const gp = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected);
        this.padX = 0;
        if (!gp) return;
        const b = (i) => !!gp.buttons[i]?.pressed;
        this.padX = b(14) ? -1 : b(15) ? 1 : Math.abs(gp.axes[0] || 0) > .3 ? gp.axes[0] : 0;
        for (const i in PAD) { if (b(+i) && !this.prev[i]) this.queue.push({ key: PAD[i], pad: true }); if (!b(+i) && this.prev[i]) this.onUp?.(PAD[i]); this.prev[i] = b(+i); }
    }
    get walk() { return (this.keys.has('ArrowRight') || this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('ArrowLeft') || this.keys.has('KeyA') ? 1 : 0) || this.padX || 0; }
    next() { return this.queue.shift() || null; }
    clear() { this.keys.clear(); this.queue.length = 0; }
}
