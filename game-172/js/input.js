// Keyboard, gamepad and taps. A throw is an *edge* that stays set until a simulation step consumes it (a frame
// shorter than the fixed step runs no step, and a tap made in it must not be lost); a tap on the tray carries where it
// aimed. Menu keys go into a FIFO, one consumed per frame, so "Down, Down, Enter" at 2 fps never merges.

const THROW_KEYS = ['Space', 'Enter', 'KeyR'];
const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
const PAD_KEYS = { 0: 'Enter', 1: 'Escape', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 2: 'KeyB', 3: 'KeyD' };

export class Input {
    constructor() {
        this.queue = [];                    // { key, pad } in the order they were pressed
        this.edge = null;                   // null, or { aim } — a throw asked for and not yet consumed
        this.padPrev = [];
        this.lastDevice = 'keys';
        this.onTouch = null;

        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            // a slider or a select keeps its own keys, but Escape still closes the sheet it sits in
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            // Space must still press a focused button: preventDefault() on it would cancel the click
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            if (e.repeat) return;
            this.queue.push({ key: e.code, onButton: tag === 'BUTTON' });
        });
        window.addEventListener('blur', () => this.flush());
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch' || this.lastDevice === 'touch') return;
            this.lastDevice = 'touch';
            this.onTouch?.();
        }, { capture: true });
    }

    throwAt(aim = null) { this.edge = { aim }; }
    isThrowKey(code) { return THROW_KEYS.includes(code); }

    pollPad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) return;
        for (const i in PAD_KEYS) {
            const down = !!gp.buttons[+i]?.pressed;
            if (down && !this.padPrev[i]) { this.queue.push({ key: PAD_KEYS[i], pad: true }); this.lastDevice = 'pad'; }
            this.padPrev[i] = down;
        }
    }

    /** The input for one sim step: { a, aim }. The edge stays set until consume(). */
    state() { return this.edge ? { a: true, aim: this.edge.aim } : { a: false, aim: null }; }
    consume() { this.edge = null; }
    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; this.edge = null; }
}
