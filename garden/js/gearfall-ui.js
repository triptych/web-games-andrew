// Pieces of paper and a keypad. The papers on the Hut's desk open as a
// page you can read: a maintenance log with the vault door's code written in
// it and a hint about the Great Gear. The keypad by the vault door opens as a
// panel of keys: type the code (or click it in) and it answers. Down in the city
// the rest of the log turns up, a page at a time.

import { store } from './util.js';

const $ = (id) => document.getElementById(id);

/** A modal that owns the keyboard while it is open. */
class Modal {
    constructor(id) {
        this.el = $(id);
        this.open = false;
        this._key = (e) => {
            if (!this.open) return;
            if (this.onKey(e) !== false) {
                e.stopImmediatePropagation();
            }
        };
        addEventListener('keydown', this._key, true);
        this.el?.addEventListener('pointerdown', (e) => {
            if (e.target === this.el) this.close();
        });
    }

    show() {
        if (!this.el) return;
        this.open = true;
        this.el.hidden = false;
        this.onShow?.();
    }

    close() {
        if (!this.open) return;
        this.open = false;
        this.el.hidden = true;
        this.onClose?.();
    }

    onKey(e) {
        if (e.key === 'Escape') this.close();
        return true;
    }
}

/** The page from the Hut's desk. */
export class PaperNote extends Modal {
    constructor() {
        super('hut-note');
        $('hut-note-close')?.addEventListener('click', () => this.close());
    }

    onShow() {
        $('hut-note-close')?.focus({ preventScroll: true });
        store.set('gearfallNote', true);   // so the keypad can remind you what you read
    }
}

/** A page of the same log, found beside a memory cog down in the city. */
export class CityPage extends Modal {
    constructor() {
        if (!$('city-page')) {
            const s = document.createElement('section');
            s.id = 'city-page';
            s.className = 'note-overlay';
            s.hidden = true;
            s.setAttribute('role', 'dialog');
            s.setAttribute('aria-modal', 'true');
            s.setAttribute('aria-labelledby', 'city-page-title');
            s.innerHTML = `<article class="note-page"><p class="np-head"></p><h2 id="city-page-title"></h2><div class="np-body"></div>
                <p class="np-sig">&mdash; H.</p><p class="np-next"></p><button class="btn np-keep" type="button">Fold it away <kbd>Esc</kbd></button></article>`;
            document.body.append(s);
        }
        super('city-page');
        this.el.querySelector('.np-keep').addEventListener('click', () => this.close());
    }

    /** @param {{ head: string, title: string, page: string[], next: string }} o */
    read(o) {
        const q = (s) => this.el.querySelector(s);
        q('.np-head').textContent = o.head;
        q('h2').textContent = o.title;
        q('.np-body').replaceChildren(...o.page.map((t) => Object.assign(document.createElement('p'), { textContent: t })));
        q('.np-next').textContent = o.next;
        this.show();
        q('.np-keep').focus({ preventScroll: true });
    }
}

/** The vault door's keypad. `check(code)` says whether it is right. */
export class Keypad extends Modal {
    constructor() {
        super('keypad');
        this.code = '';
        this.screen = $('kp-screen');
        this.state = 'typing';   // 'typing' | 'denied' | 'granted'
        this.timer = 0;          // the one thing it is waiting to do next
        this.tries = 0;
        this.hint = this.el?.querySelector('.kp-hint');
        this.el?.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', (e) => {
            this.press(b.dataset.key);
            if (e.detail) b.blur();   // clicked, not tabbed to: a later Enter should enter the code, not press this again
        }));
        $('kp-close')?.addEventListener('click', () => this.close());
    }

    onShow() {
        this._reset();
        this._hint();
    }

    onClose() {
        // closed on a right code (or you left): the door still opens
        if (this.state === 'granted') this._later(() => this._open(), 0);
        else this._reset();
        this.onLeave?.();
    }

    _later(f, ms) {
        clearTimeout(this.timer);
        this.timer = setTimeout(f, ms);
    }

    _reset() {
        clearTimeout(this.timer);
        this.state = 'typing';
        this.code = '';
        this.el?.classList.remove('kp-ok', 'kp-bad');
        this._draw();
    }

    /** Under the keys: what you know about the code so far. */
    _hint() {
        if (!this.hint) return;
        this.hint.textContent = store.get('gearfallNote', false) ? `You copied it from H.’s log: ${this.reminder}`
            : this.tries ? 'The card by the door says: it’s in H.’s log, on the desk in the Hut' : 'Four digits. Type them, or press the keys';
    }

    onKey(e) {
        const k = e.key;
        if (k === 'Escape') this.close();
        else if (/^[0-9]$/.test(k)) this.press(k);
        else if (k === 'Backspace') this.press('del');
        else if (k === 'Enter') {
            if (this.el.contains(document.activeElement) && document.activeElement.matches('button')) return true;   // the button you tabbed to
            this.press('ok');
        }
        else if (k === 'Tab') return false;
        else return true;
        e.preventDefault();
        return true;
    }

    press(k) {
        if (this.state === 'granted') return;
        // after a wrong code the next key starts again at once: nothing you type is lost
        if (this.state === 'denied') this._reset();
        if (k === 'ok') return this._submit();
        if (k === 'del') this.code = this.code.slice(0, -1);
        else if (k === 'clr') this.code = '';
        else if (this.code.length < 4) this.code += k;
        else return;
        clearTimeout(this.timer);
        this.onBeep?.(this.code.length);
        this._draw();
        if (this.code.length === 4) this._later(() => this._submit(), 250);
    }

    _draw(msg) {
        if (!this.screen) return;
        this.screen.textContent = msg ?? (this.code.padEnd(4, '·').split('').join(' '));
    }

    _submit() {
        if (this.state !== 'typing' || !this.code) return;
        const ok = !!this.check?.(this.code);
        this.state = ok ? 'granted' : 'denied';
        this.el.classList.toggle('kp-ok', ok);
        this.el.classList.toggle('kp-bad', !ok);
        this._draw(ok ? 'ACCESS GRANTED' : 'ACCESS DENIED');
        if (ok) {
            this.onGranted?.();
            this._later(() => this.close(), 900);
        } else {
            this.tries++;
            this._hint();
            this.onDenied?.();
            this._later(() => this._reset(), 1400);
        }
    }

    _open() {
        this._reset();
        this.onOpen?.();
    }
}
