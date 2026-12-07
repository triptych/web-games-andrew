// Keyboard presses in an ordered queue (one consumed per frame) so a fast "1, R, Space" is never
// merged into one frame's worth of keys. Pointer handling lives in main.js, on the canvas.
const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

export class Input {
    constructor() {
        this.queue = [];
        this.lastDevice = 'mouse';
        this.onTouch = null;
        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            // Space must still press a focused button: preventDefault() on it cancels the click
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            if (e.repeat) return;
            this.lastDevice = 'keys';
            this.queue.push({ key: e.code, shift: e.shiftKey });
        });
        window.addEventListener('blur', () => this.flush());
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'touch' && this.lastDevice !== 'touch') { this.lastDevice = 'touch'; this.onTouch?.(); }
        }, { capture: true });
    }
    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; }
}
