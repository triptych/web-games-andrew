// Keyboard and gamepad presses in one ordered queue. The dungeon is turn-based, so every press is a command and
// none may be lost or merged: main.js takes one press per frame, and only when the view isn't mid-step.
// The touch deck is ordinary buttons (ui.js); a capture-phase pointerdown notes the first touch.

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
// gamepad: d-pad moves and turns, A attacks, B breathes, X waits, Y leaves, LB/RB strafe, Start pauses
const PAD_KEYS = { 0: 'Space', 1: 'KeyB', 2: 'KeyX', 3: 'KeyL', 4: 'KeyA', 5: 'KeyD', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };

export class Input {
    constructor() {
        this.queue = [];
        this.prev = [];
        this.lastDevice = 'keys';
        this.onTouch = null;
        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            // a slider keeps its own keys, but Escape must still close the sheet it sits in (game-117, game-118)
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            // Space and the arrows must not scroll the page, but Space must still press a focused button (game-078)
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            this.lastDevice = 'keys';
            if (e.repeat) return;
            this.queue.push({ key: e.code, onButton: tag === 'BUTTON' });
            if (this.queue.length > 6) this.queue.shift();
        });
        window.addEventListener('blur', () => this.flush());
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch' || this.lastDevice === 'touch') return;
            this.lastDevice = 'touch';
            this.onTouch?.();
        }, { capture: true });
    }

    pollPad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) return;
        for (const i in PAD_KEYS) {
            const down = !!gp.buttons[+i]?.pressed;
            if (down && !this.prev[i]) { this.queue.push({ key: PAD_KEYS[i], pad: true }); this.lastDevice = 'pad'; }
            this.prev[i] = down;
        }
    }

    peek() { return this.queue[0] || null; }
    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; }
}
