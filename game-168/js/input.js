// Keyboard and gamepad presses, in order, in one queue. Pointer taps on the field are handled by main.js through the
// view's toTile(); DOM buttons click themselves.
//
// Presses go into a FIFO and one is consumed per frame: at 2 fps "Down, Down, Enter" must not collapse into one
// frame's worth of keys (game-074, game-075).

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
// pad buttons -> keys: A, B, X (hire), Y (speed), Start, d-pad, the shoulders cycle crew
const PAD_KEYS = { 0: 'Enter', 1: 'Escape', 2: 'KeyH', 3: 'KeyF', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 4: 'BracketLeft', 5: 'BracketRight' };

export class Input {
    constructor() {
        this.queue = [];
        this.padPrev = [];
        this.lastDevice = 'pointer';
        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            // a slider or a select keeps its own keys, but Escape must still close the sheet it sits in (game-117)
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            // Space must still press a focused button: preventDefault() on it cancels the click (game-078)
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            if (e.repeat) return;
            this.queue.push({ key: e.code, onButton: tag === 'BUTTON' });
        });
        window.addEventListener('blur', () => this.flush());
        window.addEventListener('pointerdown', () => { this.lastDevice = 'pointer'; }, { capture: true });
    }

    poll() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) return;
        for (const i in PAD_KEYS) {
            const down = !!gp.buttons[i]?.pressed;
            if (down && !this.padPrev[i]) { this.queue.push({ key: PAD_KEYS[i], pad: true }); this.lastDevice = 'pad'; }
            this.padPrev[i] = down;
        }
    }

    /** The next queued press, or null. */
    next() { this.poll(); return this.queue.shift() || null; }
    flush() { this.queue.length = 0; }
}
