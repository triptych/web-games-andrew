// Keyboard and gamepad → named actions, queued in order and taken by main.js once a frame. The game is turn-based,
// so there is no held state: every press is one action. On-screen buttons call main.js directly.
//
// Actions: spin (Space/Enter/A: spin, or collect a win) · heads (H/X) · tails (T/Y) · hold0..2 (1 2 3)
//          betDown / betUp (← → − +, LB RB, d-pad) · pause (P/Esc/Start) · up / down (menu focus)

const KEYS = {
    Space: 'spin', Enter: 'spin', NumpadEnter: 'spin',
    KeyH: 'heads', KeyT: 'tails',
    Digit1: 'hold0', Digit2: 'hold1', Digit3: 'hold2', Numpad1: 'hold0', Numpad2: 'hold1', Numpad3: 'hold2',
    ArrowLeft: 'betDown', ArrowRight: 'betUp', Minus: 'betDown', Equal: 'betUp', NumpadSubtract: 'betDown', NumpadAdd: 'betUp',
    KeyA: 'betDown', KeyD: 'betUp',
    KeyP: 'pause', Escape: 'pause',
    ArrowUp: 'up', ArrowDown: 'down', KeyW: 'up', KeyS: 'down',
};
const PAD = { 0: 'spin', 2: 'heads', 3: 'tails', 4: 'betDown', 5: 'betUp', 14: 'betDown', 15: 'betUp', 12: 'up', 13: 'down', 9: 'pause' };

export class Input {
    constructor() {
        this.queue = [];
        this.padPrev = {};
        window.addEventListener('keydown', (e) => {
            const a = KEYS[e.code];
            if (!a || e.ctrlKey || e.metaKey || e.altKey) return;
            // Enter and Space on a focused button are the browser's own click; let it through
            const t = e.target;
            const onControl = t && (t.tagName === 'BUTTON' || t.tagName === 'SELECT' || t.tagName === 'INPUT');
            if (onControl && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter')) return;
            if (onControl && t.tagName !== 'BUTTON' && a.startsWith('bet')) return;   // arrows move a slider
            e.preventDefault();
            if (e.repeat && a !== 'up' && a !== 'down') return;
            this.queue.push(a);
        });
    }

    /** The actions pressed since the last call, oldest first. */
    take() {
        this.pollPad();
        const q = this.queue;
        this.queue = [];
        return q;
    }

    pollPad() {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (const p of pads) {
            if (!p) continue;
            for (const [i, a] of Object.entries(PAD)) {
                const down = !!p.buttons[i]?.pressed;
                const key = p.index + ':' + i;
                if (down && !this.padPrev[key]) this.queue.push(a);
                this.padPrev[key] = down;
            }
        }
    }
}
