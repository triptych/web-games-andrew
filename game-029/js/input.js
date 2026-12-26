const keys = {
    a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
    w: 'forward', arrowup: 'forward', s: 'back', arrowdown: 'back',
    ' ': 'swing',
};
const keyboard = new Map();
const pointers = new Map();
let swingQueued = false;

export function clearInput() {
    keyboard.clear();
    pointers.clear();
    swingQueued = false;
}

export function initInput(isPlaying) {
    document.addEventListener('keydown', (event) => {
        if (!isPlaying() || event.altKey || event.ctrlKey || event.metaKey ||
            event.target.closest('button, a') || !Object.hasOwn(keys, event.key.toLowerCase())) return;
        event.preventDefault();
        if (event.repeat) return;
        const action = keys[event.key.toLowerCase()];
        keyboard.set(event.code || event.key, action);
        if (action === 'swing') swingQueued = true;
    });
    document.addEventListener('keyup', (event) => keyboard.delete(event.code || event.key));

    for (const button of document.querySelectorAll('[data-action]')) {
        button.addEventListener('pointerdown', (event) => {
            if (!isPlaying() || event.button !== 0 || button.disabled) return;
            event.preventDefault();
            button.setPointerCapture(event.pointerId);
            pointers.set(event.pointerId, button.dataset.action);
            if (button.dataset.action === 'swing') swingQueued = true;
        });
        for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
            button.addEventListener(event, ({ pointerId }) => pointers.delete(pointerId));
        }
    }
    document.getElementById('touch-controls').addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('blur', clearInput);
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });
}

export function readInput() {
    const held = new Set([...keyboard.values(), ...pointers.values()]);
    const swing = swingQueued || held.has('swing');
    swingQueued = false;
    return {
        x: Number(held.has('left')) - Number(held.has('right')),
        z: Number(held.has('forward')) - Number(held.has('back')),
        swing,
    };
}
