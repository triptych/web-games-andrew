// Keys and taps, queued in the order they happened and handed to main.js one per frame for keys and all at once
// for taps (a tap is a command for the sim; none is lost or merged). The canvas maps pointers through its own
// getBoundingClientRect(), never through 100vh.

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

export class Input {
    constructor(canvas) {
        this.keys = [];            // { key }
        this.taps = [];            // { x, y } client px
        this.lastDevice = 'mouse';
        this.onTouch = null;
        this.hover = null;
        window.addEventListener('keydown', (e) => {
            const tag = e.target?.tagName;
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            // Space must still press a focused button: preventDefault() on it cancels the click (game-078)
            if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && tag === 'BUTTON')) e.preventDefault();
            if (e.repeat) return;
            this.keys.push({ key: e.code, button: tag === 'BUTTON' });
        });
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'touch' && this.lastDevice !== 'touch') { this.lastDevice = 'touch'; this.onTouch?.(); }
            else if (e.pointerType === 'mouse') this.lastDevice = 'mouse';
        }, { capture: true });
        canvas.addEventListener('pointerdown', (e) => {
            if (e.button > 0) return;
            e.preventDefault();
            this.taps.push({ x: e.clientX, y: e.clientY });
        });
        canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.hover = { x: e.clientX, y: e.clientY }; });
        canvas.addEventListener('pointerleave', () => { this.hover = null; });
    }
    nextKey() { return this.keys.shift() || null; }
    takeTaps() { const t = this.taps; this.taps = []; return t; }
    flush() { this.keys.length = 0; this.taps.length = 0; }
}
