// Keyboard and gamepad. Touch and mouse go straight to the controls they press (see main.js).
// Held keys are read every frame; presses wait in a queue and are handed out one a frame, so none is lost or merged.

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const PAD = { 0: 'PadA', 1: 'Escape', 2: 'PadX', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown' };

export class Input {
    constructor() {
        this.keys = new Set(); this.queue = []; this.pad = { x: 0, hook: 0, a: false, prev: {} };
        addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const tag = e.target?.tagName;
            if (tag === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox' && e.code !== 'Escape') return;
            if (tag === 'INPUT' && NO_SCROLL.includes(e.code)) return;                 // sliders keep their own keys
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            if (e.repeat) return;
            this.keys.add(e.code); this.queue.push({ key: e.code, down: true });
        });
        addEventListener('keyup', (e) => { if (this.keys.delete(e.code)) this.queue.push({ key: e.code, down: false }); });
        addEventListener('blur', () => { this.clear(); this.onBlur?.(); });
    }
    poll() {
        const gp = navigator.getGamepads ? [...navigator.getGamepads()].find((p) => p?.connected) : null, P = this.pad;
        if (!gp) { P.x = P.hook = 0; return; }
        const b = (i) => !!gp.buttons[i]?.pressed, ax = gp.axes[0] || 0;
        P.x = b(14) ? -1 : b(15) ? 1 : Math.abs(ax) > 0.2 ? ax : 0;
        P.hook = (b(5) ? 1 : 0) - (b(4) ? 1 : 0);
        for (const i in PAD) if (b(+i) !== !!P.prev[i]) { P.prev[i] = b(+i); this.queue.push({ key: PAD[i], down: b(+i), pad: true }); }
    }
    get aim() { return this.pad.x || (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0); }
    get hook() { return this.pad.hook || (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0); }
    next() { return this.queue.shift() || null; }
    clear() { this.keys.clear(); this.queue.length = 0; }
}
