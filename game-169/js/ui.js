// The DOM layer: screens, toasts, settings, Pip's radio calls, the story scenes and the touch deck.
// Reads the sim; never changes it.

import { VERSION, NOVA } from './config.js';
import { CAST } from './story.js';

const $ = (id) => document.getElementById(id);

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave }) {
        this.audio = audio;
        this.settings = settings;
        this.stack = [];
        this.touchOn = false;
        this.scene = null;          // { lines, i, typed, done, onEnd, art }
        this.commT = 0;
        $('version').textContent = 'v' + VERSION;

        // a press that began outside a screen must not click inside it when it lifts
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen, .scene'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });

        const ids = ['sfx', 'music', 'voice', 'touch', 'shake', 'subs'];
        const el = Object.fromEntries(ids.map((k) => [k, $('set-' + k)]));
        for (const k of ['sfx', 'music', 'voice', 'touch']) el[k].value = settings[k];
        el.shake.checked = settings.shake; el.subs.checked = settings.subs;
        const changed = () => {
            Object.assign(settings, { sfx: +el.sfx.value, music: +el.music.value, voice: +el.voice.value, touch: el.touch.value, shake: el.shake.checked, subs: el.subs.checked });
            onSettings(settings);
        };
        for (const k of ids) el[k].addEventListener('change', changed);
        for (const k of ['sfx', 'music', 'voice']) el[k].addEventListener('input', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        // scenes advance on a tap anywhere in them
        $('scene').addEventListener('pointerdown', (e) => { if (e.target.closest('#scene-skip')) return; e.preventDefault(); this.advance(); });
        $('scene-skip').addEventListener('click', (e) => { e.stopPropagation(); this.endScene(); });
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // screens share a z-index and would stack in page order: Settings opened from Pause would sit under it
        $(id).style.zIndex = 50 + this.stack.length;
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
    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && b.offsetParent !== null); }
    focusFirst(id) { this.buttons(id)[0]?.focus({ preventScroll: true }); }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    showHud(on) { $('hud').hidden = !on; this.setTouch(this.touchOn, on); if (!on) this.hideComm(); }
    setTouch(on, playing = !$('hud').hidden) { this.touchOn = on; $('touch').hidden = !(on && playing); }

    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 2500);
    }

    /** The touch deck's bomb count and Nova meter. */
    hud(G) {
        if ($('touch').hidden) return;
        const bc = $('bomb-cnt');
        if (bc.textContent !== String(G.bombs)) bc.textContent = G.bombs;
        $('btn-bomb').classList.toggle('empty', G.bombs <= 0);
        const f = G.novaT > 0 ? G.novaT / NOVA.dur : G.nova / NOVA.max;
        $('nova-fill').style.width = Math.round(f * 100) + '%';
        $('btn-nova').classList.toggle('ready', G.nova >= NOVA.max && G.novaT <= 0);
    }

    // ------------------------------------------------------------------ radio calls
    /** A line over the action: portrait, name, words; it hides itself after the voice (or a reading time). */
    comm(line, dur = 0) {
        const c = CAST[line.who];
        if (!c || !c.por) return;
        const el = $('comm');
        el.classList.toggle('vorgoth', line.who === 'vorgoth');
        $('comm-por').src = `art/${c.por[line.mood] || c.por['']}.webp`;
        $('comm-name').textContent = c.name;
        $('comm-text').textContent = this.settings.subs ? line.text : '';
        el.hidden = false;
        // restart the slide-in
        el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
        this.commT = Math.max(1.6, dur || 0.9 + line.text.length * 0.045) + 0.4;
    }
    hideComm() { $('comm').hidden = true; this.commT = 0; }
    tick(dt) { if (this.commT > 0) { this.commT -= dt; if (this.commT <= 0) this.hideComm(); } if (this.scene) this.typeTick(dt); }

    // ------------------------------------------------------------------ story scenes
    /** Play lines one by one; the game waits. art: an image behind (intro, ending), or none for the field. */
    playScene(lines, { art = null, onEnd = null } = {}) {
        this.hideComm();
        this.scene = { lines, i: -1, onEnd, typed: 0, full: '' };
        const a = $('scene-art');
        a.style.backgroundImage = art ? `url(art/${art}.webp)` : '';
        a.classList.toggle('on', !!art);
        $('scene').hidden = false;
        this.audio.preload(lines.map((l) => l.vo));
        this.advance();
    }
    inScene() { return !!this.scene; }
    advance() {
        const S = this.scene;
        if (!S) return;
        // the first tap finishes the line being typed; the next one moves on
        if (S.i >= 0 && S.typed < S.full.length) { S.typed = S.full.length; $('scene-text').textContent = S.full; return; }
        S.i++;
        if (S.i >= S.lines.length) { this.endScene(); return; }
        const line = S.lines[S.i], c = CAST[line.who];
        const sc = $('scene');
        sc.classList.toggle('vorgoth', line.who === 'vorgoth');
        $('scene-por').src = `art/${c.por[line.mood] || c.por['']}.webp`;
        $('scene-name').textContent = c.name;
        S.full = line.text; S.typed = 0;
        $('scene-text').textContent = '';
        const box = sc.querySelector('.scene-box');
        box.style.animation = 'none'; void box.offsetWidth; box.style.animation = '';
        this.audio.voice(line.vo, 2);
    }
    typeTick(dt) {
        const S = this.scene;
        if (!S || S.typed >= S.full.length) return;
        const before = Math.floor(S.typed);
        S.typed = Math.min(S.full.length, S.typed + dt * 42);
        if (Math.floor(S.typed) !== before) {
            $('scene-text').textContent = S.full.slice(0, Math.floor(S.typed));
            if (Math.floor(S.typed) % 3 === 0) this.audio.ui('text');
        }
    }
    endScene() {
        const S = this.scene;
        if (!S) return;
        this.scene = null;
        $('scene').hidden = true;
        this.audio.stopVoice();
        S.onEnd?.();
    }
}
