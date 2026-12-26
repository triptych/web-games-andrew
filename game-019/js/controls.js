const status = document.getElementById('status');
const hint = document.getElementById('hint');
const buttons = Object.fromEntries(
    ['action', 'pause', 'restart', 'menu', 'sound'].map(id => [id, document.getElementById(id)])
);

export function bindControls(handlers, signal) {
    for (const [id, handler] of Object.entries(handlers)) {
        const button = buttons[id];
        button.addEventListener('click', handler, { signal });
        // A quick tap after a board drag can lose its synthesized click.
        button.addEventListener('touchend', event => {
            event.preventDefault();
            const { left, right, top, bottom } = button.getBoundingClientRect();
            if (Array.from(event.changedTouches).some(({ clientX, clientY, target }) =>
                button.contains(target) && clientX >= left && clientX <= right && clientY >= top && clientY <= bottom
            )) handler();
        }, { passive: false, signal });
    }
}

export function showTitleControls() {
    status.textContent = 'Synthwave Breakout';
    hint.hidden = false;
    buttons.action.textContent = 'Start';
    buttons.action.hidden = false;
    buttons.action.removeAttribute('aria-disabled');
    for (const id of ['pause', 'restart', 'menu', 'sound']) buttons[id].hidden = true;
}

export function showGameControls({ score, lives, level, paused, over, action, muted }) {
    const text = `Level ${level} · Score ${score} · Lives ${lives}`;
    if (status.textContent !== text) status.textContent = text;
    hint.hidden = true;
    buttons.action.hidden = paused || over;
    if (buttons.action.textContent !== action) buttons.action.textContent = action;
    buttons.action.setAttribute('aria-disabled', String(action !== 'Launch' && action !== 'Fire laser'));
    buttons.pause.hidden = over;
    buttons.pause.textContent = paused ? 'Resume' : 'Pause';
    buttons.restart.hidden = buttons.menu.hidden = !paused && !over;
    buttons.sound.hidden = false;
    buttons.sound.textContent = muted ? 'Unmute' : 'Mute';
}
