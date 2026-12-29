/** touch.js — phones: the left half is a stick that appears under your thumb, the right half looks. */
export function initTouch({ canvas, camera, player, onFirst }) {
    const stick = document.getElementById('stick'), knob = stick.firstElementChild, R = 52;
    let move = null, look = null;
    const place = (el, x, y) => { el.style.transform = `translate(${x}px, ${y}px)`; };
    const on = () => { if (camera.touch) return; camera.touch = true; document.body.classList.add('touch'); onFirst?.(); };
    window.addEventListener('touchstart', on, { passive: true });
    canvas.addEventListener('touchstart', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
            if (t.clientX < innerWidth * 0.45 && !move) { move = { id: t.identifier, x: t.clientX, y: t.clientY }; place(stick, t.clientX, t.clientY); place(knob, 0, 0); stick.classList.add('on'); }
            else if (!look) look = { id: t.identifier, x: t.clientX, y: t.clientY };
        }
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
        e.preventDefault();
        for (const t of e.changedTouches) {
            if (move?.id === t.identifier) { let dx = t.clientX - move.x, dy = t.clientY - move.y; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } place(knob, dx, dy); player.stick = [dx / R, dy / R]; }
            else if (look?.id === t.identifier) { if (camera.active) camera.turn(t.clientX - look.x, t.clientY - look.y, 0.0052); look.x = t.clientX; look.y = t.clientY; }
        }
    }, { passive: false });
    const end = (e) => { for (const t of e.changedTouches) { if (move?.id === t.identifier) { move = null; player.stick = [0, 0]; stick.classList.remove('on'); } if (look?.id === t.identifier) look = null; } };
    canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
}
