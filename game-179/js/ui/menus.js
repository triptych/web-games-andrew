// Screens, settings, toasts and the comms panel. Reads the sim; never changes it.

import { VERSION } from '../config.js';
import { PEOPLE } from '../sim/story.js';

const $ = (id) => document.getElementById(id);

export class Menus {
    constructor({ audio, settings, onSettings, onDeleteSave }) {
        this.audio = audio;
        this.settings = settings;
        this.stack = [];
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen must not click inside it when it lifts.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });

        const ids = ['sfx', 'music', 'voice', 'sens', 'invert', 'pixels', 'touch'];
        const el = Object.fromEntries(ids.map((k) => [k, $('set-' + k)]));
        for (const k of ids) { if (el[k].type === 'checkbox') el[k].checked = !!settings[k]; else el[k].value = settings[k]; }
        const changed = () => {
            for (const k of ids) settings[k] = el[k].type === 'checkbox' ? el[k].checked : el[k].type === 'range' ? +el[k].value : el[k].value;
            onSettings(settings);
        };
        for (const k of ids) el[k].addEventListener(el[k].type === 'range' ? 'input' : 'change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved campaign deleted.'); });

        // comms queue
        this.comms = [];
        this.onCommsDone = null;
        $('comms-next').addEventListener('click', () => { this.audio.ui('click'); this.nextComms(); });
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    closeAll() { for (const s of [...this.stack]) this.closeScreen(s); }

    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) { this.buttons(id)[0]?.focus({ preventScroll: true }); }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    toast(text, kind = '') {
        const el = document.createElement('div');
        el.className = 'toast ' + kind;
        el.textContent = text;
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 2500);
    }

    // ------------------------------------------------------------------ comms
    queueComms(list) {
        for (const m of list) this.comms.push(m);
        if ($('comms').hidden && this.comms.length) this.nextComms();
    }
    commsOpen() { return !$('comms').hidden; }
    nextComms() {
        const m = this.comms.shift();
        if (!m) { $('comms').hidden = true; this.onCommsDone?.(); return; }
        const who = PEOPLE[m.who] || { name: m.who, portrait: 'crew_brandt', color: '#fff' };
        $('comms').hidden = false;
        $('comms-face').src = `assets/art/${who.portrait}.jpg`;
        $('comms-who').textContent = who.name.toUpperCase();
        $('comms-who').style.color = who.color;
        $('comms-text').textContent = m.text;
        $('comms-more').textContent = this.comms.length ? `${this.comms.length} more` : '';
        $('comms-next').textContent = this.comms.length ? 'Next' : 'Continue';
        if (m.vo) this.audio.voice(m.vo);
        $('comms-next').focus({ preventScroll: true });
    }
    clearComms() { this.comms.length = 0; $('comms').hidden = true; }
}
