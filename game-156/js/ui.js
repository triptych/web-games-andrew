// The DOM layer: screens, the HUD, banners, popups, story cards and the touch deck. Reads the sim; never changes it.

import { VERSION, PLAYER } from './config.js';
import { DISTRICTS } from './sim/data/districts.js';
import { CAST, STAR_NAMES } from './sim/data/story.js';
import { multOf } from './sim/game.js';

const $ = (id) => document.getElementById(id);
const PORTRAITS = { dash: 'assets/art/portrait-dash.webp', pop: 'assets/art/portrait-pop.webp', don: 'assets/art/portrait-don.webp' };

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave }) {
        this.audio = audio;
        this.settings = settings;
        this.stack = [];                   // open screens, top last
        this.touchOn = false;
        this.heartsShown = -1;
        this.lastHearts = 0;
        this.storyState = null;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it
        // when it lifts. Keyboard clicks have detail 0 and always count.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) {
            b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });
        }

        const sfx = $('set-sfx'), music = $('set-music'), touch = $('set-touch'), crt = $('set-crt'), calm = $('set-calm');
        sfx.value = settings.sfx; music.value = settings.music; touch.value = settings.touch;
        crt.checked = settings.crt; calm.checked = settings.calm;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, touch: touch.value, crt: crt.checked, calm: calm.checked });
            onSettings(settings);
        };
        for (const el of [sfx, music, touch, crt, calm]) el.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });
        this.applyLook(settings);
    }

    applyLook(s) {
        const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        document.body.classList.toggle('nocrt', !s.crt);
        document.body.classList.toggle('calm', !!(s.calm || reduce));
    }
    get calm() { return document.body.classList.contains('calm'); }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        const el = $(id);
        el.hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // a screen opened from another screen sits on top of it
        el.style.zIndex = String(50 + this.stack.length);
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

    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.closest('[hidden]')); }
    focusFirst(id) {
        const list = this.buttons(id);
        // a primary button is the one Enter should press
        (list.find((b) => b.classList.contains('primary') && !b.hidden) || list[0])?.focus({ preventScroll: true });
    }
    /** Arrow keys move focus through the top screen's controls; Enter is the browser's own click. */
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    // ------------------------------------------------------------------ HUD
    showHud(on) { $('hud').hidden = !on; this.setTouch(this.touchOn, on); document.body.classList.toggle('heat', false); }
    setTouch(on, playing = !$('hud').hidden) {
        this.touchOn = on;
        document.body.classList.toggle('touchui', on);
        $('touch').hidden = !(on && playing);
    }

    hearts(n) {
        if (n === this.heartsShown) return;
        const box = $('hud-hearts');
        const total = Math.min(PLAYER.maxHearts, Math.max(PLAYER.hearts, n));
        box.innerHTML = '';
        for (let i = 0; i < total; i++) {
            const s = document.createElement('span');
            s.className = 'h' + (i < Math.min(n, total) ? '' : ' off') + (this.heartsShown >= 0 && i === n ? ' pop' : '');
            s.textContent = '♥';
            box.appendChild(s);
        }
        this.heartsShown = n;
    }

    hud(G) {
        const D = DISTRICTS[G.district];
        $('hud-score').textContent = String(G.score).padStart(6, '0');
        this.hearts(G.hearts);
        $('ammo-n').textContent = G.mode === 'boss' ? '∞' : `x${G.ammo}`;
        $('hud-ammo').classList.toggle('low', G.mode === 'run' && G.ammo <= 1);
        const q = $('quota-n');
        q.textContent = `${G.delivered}/${D.quota}`;
        $('hud-quota').style.color = G.delivered >= D.quota ? '#6fff9a' : '';
        $('combo-x').textContent = 'x' + multOf(G.combo);
        $('heat-fill').style.width = G.heat > 0 ? `${Math.min(100, (G.heat / 4.6) * 100)}%` : `${((G.combo % 4) / 4) * 100}%`;
        $('hud').classList.toggle('hot', G.heat > 0);
        document.body.classList.toggle('heat', G.heat > 0);
        $('hud-bar').style.width = `${Math.min(100, (G.dist / D.length) * 100)}%`;
        $('hud-dname').textContent = D.name.toUpperCase();
        const bb = $('bossbar');
        bb.hidden = !G.boss;
        if (G.boss) {
            $('bossname').textContent = G.boss.name.toUpperCase();
            $('bossfill').style.width = `${Math.max(0, (G.boss.hp / G.boss.max) * 100)}%`;
        }
    }

    /** The get-ready overlay: n = 3, 2, 1, 0 (GO!) or null to hide it. */
    count(n) {
        const box = $('countdown');
        if (n === null) { box.hidden = true; this.countShown = null; return; }
        box.hidden = false;
        if (n === this.countShown) return;
        this.countShown = n;
        const el = $('count-num');
        el.textContent = n > 0 ? String(n) : 'GO!';
        el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat');
        this.audio.ui(n > 0 ? 'blip' : 'star');
        if (n > 0) this.audio.tone?.({ freq: 440, dur: 0.12, type: 'square', vol: 0.12 });
        else this.audio.tone?.({ freq: 880, to: 1320, dur: 0.35, type: 'square', vol: 0.16 });
    }

    banner(title, sub = '') {
        const b = $('banner');
        b.classList.remove('show');
        b.innerHTML = '';
        b.append(document.createTextNode(title));
        if (sub) { const s = document.createElement('small'); s.textContent = sub; b.appendChild(s); }
        void b.offsetWidth;
        b.classList.add('show');
    }

    popup(text, x, y, cls = '') {
        const box = $('popups');
        if (box.children.length > 14) box.firstChild.remove();
        const d = document.createElement('div');
        d.className = 'pop ' + cls;
        d.textContent = text;
        d.style.left = Math.max(40, Math.min(innerWidth - 40, x)) + 'px';
        d.style.top = Math.max(60, Math.min(innerHeight - 100, y)) + 'px';
        box.appendChild(d);
        setTimeout(() => d.remove(), 1500);
    }

    flash() {
        if (this.calm) return;
        const f = $('flash');
        f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    }

    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        const box = $('toasts');
        box.appendChild(el);
        while (box.children.length > 3) box.firstChild.remove();       // a fast-forward or a mashed key must not stack them
        setTimeout(() => el.remove(), 2500);
    }

    setTitleInfo(meta) {
        const stars = meta.stars.reduce((a, b) => a + b, 0);
        $('hiscore').textContent = meta.best ? `HI-SCORE ${String(meta.best).padStart(6, '0')}  ·  ★ ${stars}/15` : 'INSERT PIZZA TO PLAY';
    }

    // ------------------------------------------------------------------ story cards
    /** Show a run of lines, one at a time, typed out. `done` runs after the last one (or Skip). */
    story(lines, done) {
        this.storyState = { lines, i: -1, done, typing: false, timer: 0 };
        this.openScreen('story');
        this.storyNext();
    }
    storyNext() {
        const st = this.storyState;
        if (!st) return;
        if (st.typing) { this.finishTyping(); return; }
        st.i++;
        if (st.i >= st.lines.length) { this.storyEnd(); return; }
        const line = st.lines[st.i];
        const who = CAST[line.who] || CAST.pop;
        $('story-who').textContent = who.name;
        $('story-who').style.color = who.color;
        const img = $('story-img');
        img.src = PORTRAITS[line.who] || PORTRAITS.pop;
        img.alt = who.name;
        $('story-next').textContent = st.i === st.lines.length - 1 ? 'Go! ▶' : 'Next ▶';
        st.typing = true; st.pos = 0; st.text = line.text;
        $('story-text').textContent = '';
        clearInterval(st.timer);
        st.timer = setInterval(() => {
            st.pos += 2;
            $('story-text').textContent = st.text.slice(0, st.pos);
            if (st.pos % 4 === 0) this.audio.ui('blip');
            if (st.pos >= st.text.length) this.finishTyping();
        }, 28);
    }
    finishTyping() {
        const st = this.storyState;
        if (!st) return;
        clearInterval(st.timer);
        st.typing = false;
        $('story-text').textContent = st.text;
    }
    storyEnd() {
        const st = this.storyState;
        if (!st) return;
        clearInterval(st.timer);
        this.storyState = null;
        this.closeScreen('story');
        st.done?.();
    }
    storySkip() {
        const st = this.storyState;
        if (st) { st.i = st.lines.length; this.storyEnd(); }
    }

    // ------------------------------------------------------------------ result and game over
    result(G, D, line, { final = false, best = 0 } = {}) {
        $('res-kicker').textContent = final ? 'DELIVERY COMPLETE' : 'DISTRICT CLEAR';
        $('res-name').textContent = D.name;
        $('res-rank').textContent = STAR_NAMES[G.stars] || '';
        $('res-deliv').textContent = `${G.delivered} / ${D.quota}`;
        $('res-perf').textContent = G.perfects;
        $('res-streak').textContent = 'x' + G.bestCombo;
        $('res-crash').textContent = G.crashes;
        $('res-score').textContent = String(G.score).padStart(6, '0') + (G.score >= best && best > 0 ? ' NEW!' : '');
        $('res-quote').textContent = line ? `"${line.text}"` : '';
        $('res-next').textContent = final ? 'The End ▶' : 'Next District ▶';
        const box = $('res-stars');
        box.innerHTML = '';
        for (let i = 0; i < 3; i++) { const s = document.createElement('i'); s.textContent = '★'; box.appendChild(s); }
        this.openScreen('result');
        [...box.children].slice(0, G.stars).forEach((s, i) => setTimeout(() => { s.classList.add('on'); this.audio.ui('star'); }, 350 + i * 420));
        if (this.calm) [...box.children].slice(0, G.stars).forEach((s) => s.classList.add('on'));
    }

    over(G) {
        $('over-text').textContent = `Out of hearts in ${DISTRICTS[G.district].name}. Score ${G.score}. The pizza goes cold at the next doorstep: try again?`;
        this.openScreen('over');
    }
}
