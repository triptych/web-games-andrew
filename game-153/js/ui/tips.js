// Tooltips for anything with a data-tip attribute: hover with a mouse (after a short pause), long-press with a finger.
// A long-press shows the tip and swallows the click that would follow, so holding a button explains it instead of
// pressing it. The text is plain; new lines in it become line breaks.

const HOVER_MS = 280, PRESS_MS = 450, MOVE_PX = 10;

export function initTips() {
    const tip = document.createElement('div');
    tip.id = 'tip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);
    let target = null, timer = 0, press = 0, swallow = false;

    const place = (el) => {
        const r = el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
        tip.style.left = '0px'; tip.style.top = '0px';
        const w = tip.offsetWidth, hgt = tip.offsetHeight, pad = 8;
        let x = Math.min(vw - w - pad, Math.max(pad, r.left + r.width / 2 - w / 2));
        let y = r.top - hgt - 8;
        if (y < pad) y = Math.min(vh - hgt - pad, r.bottom + 8);
        tip.style.left = `${Math.round(x)}px`;
        tip.style.top = `${Math.round(y)}px`;
    };
    const show = (el) => {
        const text = el.dataset.tip;
        if (!text || !el.isConnected) return;
        tip.textContent = text;
        tip.classList.add('on');
        target = el;
        place(el);
    };
    const hide = () => { clearTimeout(timer); tip.classList.remove('on'); target = null; };

    // mouse: hover
    document.addEventListener('pointerover', (e) => {
        if (e.pointerType !== 'mouse') return;
        const el = e.target.closest?.('[data-tip]');
        if (el === target) return;
        clearTimeout(timer);
        if (!el) { hide(); return; }
        timer = setTimeout(() => show(el), target ? 0 : HOVER_MS);
    });
    document.addEventListener('pointerout', (e) => {
        if (e.pointerType !== 'mouse') return;
        const el = e.target.closest?.('[data-tip]');
        if (el && !el.contains(e.relatedTarget)) { clearTimeout(timer); if (target === el) hide(); }
    });

    // touch and pen: long-press
    document.addEventListener('pointerdown', (e) => {
        hide();
        if (e.pointerType === 'mouse') return;
        const el = e.target.closest?.('[data-tip]');
        if (!el) return;
        const x = e.clientX, y = e.clientY;
        const off = () => { clearTimeout(press); for (const t of ['pointerup', 'pointercancel', 'pointermove']) document.removeEventListener(t, cancel, true); };
        const cancel = (ev) => {
            if (ev.type === 'pointermove' && Math.hypot(ev.clientX - x, ev.clientY - y) < MOVE_PX) return;
            off();
        };
        press = setTimeout(() => { show(el); swallow = true; off(); }, PRESS_MS);
        for (const t of ['pointerup', 'pointercancel', 'pointermove']) document.addEventListener(t, cancel, true);
    }, true);
    document.addEventListener('click', (e) => {
        if (!swallow) return;
        swallow = false;
        e.stopImmediatePropagation();
        e.preventDefault();
    }, true);
    // a tip shown by long-press stays until the next touch; any scroll hides it
    window.addEventListener('scroll', hide, true);
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape') hide(); });
    return { hide, show };
}
