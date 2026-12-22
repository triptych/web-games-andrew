// Keyboard and gamepad presses in one ordered queue; main.js takes one a frame, so presses never merge or get lost.
// Pointers go straight to the canvas (main.js) and the DOM (ui.js).

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const PAD_KEYS = { 0: 'Enter', 1: 'Escape', 2: 'KeyQ', 3: 'Space', 4: 'TabPrev', 5: 'TabNext', 8: 'KeyF', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };

export class Input {
    constructor() {
        this.queue = [];
        this.prev = [];
        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            // a slider keeps its own keys, but Escape must still close the sheet it sits in
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            const onButton = tag === 'BUTTON' || tag === 'A';
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && onButton)) e.preventDefault();
            if (e.repeat && !e.code.startsWith('Arrow')) return;
            this.queue.push({ key: e.code, onButton });
        });
        window.addEventListener('blur', () => this.flush());
    }

    _poll() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) return;
        for (const i in PAD_KEYS) {
            const down = !!gp.buttons[i]?.pressed;
            if (down && !this.prev[i]) this.queue.push({ key: PAD_KEYS[i], pad: true });
            this.prev[i] = down;
        }
    }
    next() { this._poll(); return this.queue.shift() || null; }
    flush() { this.queue.length = 0; }
}
