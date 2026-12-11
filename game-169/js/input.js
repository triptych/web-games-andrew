// Keyboard, gamepad and touch. The game is turn-based, so input is a queue of presses: main.js takes one per
// frame, so "Down, Down, Enter" made in one slow frame still arrive as three presses in order. Swipes on the board
// become direction presses; taps go straight to the board's hit test.

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown'];
const PAD_KEYS = { 0: 'Enter', 1: 'Escape', 2: 'KeyU', 3: 'KeyH', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };

export class Input {
    constructor() {
        this.queue = [];
        this.lastDevice = 'keys';
        this.onTouch = null;
        this.padPrev = [];
        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            // a text box, slider or select keeps its own keys, but Escape still closes the sheet it sits in
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') {
                if (e.code === 'Enter' && e.target.id === 'name-input') this.queue.push({ key: 'NameEnter' });
                return;
            }
            // Space and Enter on a focused button are the button's own click
            if ((e.code === 'Space' || e.code === 'Enter') && tag === 'BUTTON') return;
            if (NO_SCROLL.includes(e.code)) e.preventDefault();
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            this.lastDevice = 'keys';
            this.queue.push({ key: e.code, repeat: e.repeat });
        });
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType !== 'touch' || this.lastDevice === 'touch') return;
            this.lastDevice = 'touch';
            this.onTouch?.();
        }, { capture: true });
    }

    /** Taps and swipes on an element: onTap(x, y) in element px, onSwipe(dir). */
    bindBoard(el, onTap, onSwipe) {
        let start = null;
        el.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            const r = el.getBoundingClientRect();
            start = { id: e.pointerId, x: e.clientX, y: e.clientY, rx: r.left, ry: r.top };
        });
        el.addEventListener('pointerup', (e) => {
            if (!start || e.pointerId !== start.id) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            const s = start;
            start = null;
            if (Math.hypot(dx, dy) > 28) onSwipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'));
            else onTap(s.x - s.rx, s.y - s.ry);
        });
        el.addEventListener('pointercancel', () => { start = null; });
    }

    poll() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        const gp = [...pads].find((p) => p && p.connected);
        if (!gp) return;
        for (const i in PAD_KEYS) {
            const on = !!gp.buttons[+i]?.pressed;
            if (on && !this.padPrev[i]) { this.queue.push({ key: PAD_KEYS[i], pad: true }); this.lastDevice = 'pad'; }
            this.padPrev[i] = on;
        }
    }

    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; }
}
