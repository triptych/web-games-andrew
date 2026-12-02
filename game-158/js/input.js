// Keyboard into an ordered queue of presses, one consumed per frame: at 2 fps "Down, Down, Enter" must not collapse
// into one frame's worth of keys. A BBS is driven by keys and taps, so there is no stick, no held state.

const NAMES = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Enter', NumpadEnter: 'Enter', Escape: 'Esc', Backspace: 'Back', Space: 'Enter' };

export class Input {
    constructor() {
        this.queue = [];
        this.onFirst = null;                   // called once, on the first key or touch (audio needs a gesture)
        window.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const tag = e.target?.tagName;
            // a text box keeps its own keys (Enter and Escape are handled by the page)
            if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
            if (e.target?.closest?.('dialog')) return;
            const name = NAMES[e.code] || (e.key.length === 1 ? e.key.toUpperCase() : e.key);
            // Space and the arrows must not scroll the page; Space still presses a focused button
            if (['Up', 'Down', 'Left', 'Right'].includes(name) || (e.code === 'Space' && tag !== 'BUTTON')) e.preventDefault();
            if (e.code === 'Space' && tag === 'BUTTON') return;
            if (e.repeat) return;
            this.queue.push({ key: name });
        });
        window.addEventListener('blur', () => this.flush());
    }
    next() { return this.queue.shift() || null; }
    flush() { this.queue.length = 0; }
}
