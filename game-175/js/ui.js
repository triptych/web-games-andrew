// The DOM layer: screens, the HUD, subtitles, the story dialogue, Madame Zola's skill-tree shop, toasts, settings
// and the touch deck. Reads the sim; never changes it (the shop calls back into main to learn a skill).

import { VERSION, WAVES, SOULS_TOTAL } from './config.js';
import { SKILLS, BRANCHES, SKILL, canLearn, ROOT } from './sim/skills.js';
import { SPEAKER } from './story.js';

const $ = (id) => document.getElementById(id);

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave }) {
        this.audio = audio;
        this.settings = settings;
        this.stack = [];                   // open screens, top last
        this.touchOn = false;
        this.subT = 0;
        this.storyQ = null;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it when it lifts.
        // Keyboard clicks have detail 0 and always count.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });

        const sfx = $('set-sfx'), music = $('set-music'), voice = $('set-voice'), touch = $('set-touch'), shake = $('set-shake');
        sfx.value = settings.sfx; music.value = settings.music; voice.value = settings.voice; touch.value = settings.touch; shake.checked = settings.shake;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, voice: +voice.value, touch: touch.value, shake: shake.checked });
            onSettings(settings);
        };
        for (const el of [sfx, music, voice, touch, shake]) { el.addEventListener('change', changed); el.addEventListener('input', changed); }
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        // the story box
        $('story-next').addEventListener('click', () => { this.audio.ui('click'); this.storyNext(); });
        $('story-skip').addEventListener('click', () => { this.audio.ui('click'); this.storyEnd(); });

        // the shop
        this.sel = null;
        $('si-learn').addEventListener('click', () => this.learnSel());
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // the newest screen sits on top, whatever its place in the page (Settings opened from Pause)
        $(id).style.zIndex = String(50 + this.stack.length);
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    closeAll() { for (const id of [...this.stack]) this.closeScreen(id); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }

    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) {
        const pref = $(id).querySelector('[data-focus]') || (id === 'story' ? $('story-next') : null);
        (pref && pref.offsetParent !== null ? pref : this.buttons(id)[0])?.focus({ preventScroll: true });
    }
    /** Arrow keys move focus through the top screen's controls; Enter is the browser's own click. */
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
        this.audio.ui('move');
    }

    // ------------------------------------------------------------------ HUD
    showHud(on) { $('hud').hidden = !on; this.setTouch(this.touchOn, on); if (!on) { $('sub').hidden = true; } }
    hud(G) {
        const p = G.player;
        const hp = Math.max(0, p.hp / G.st.maxHp);
        $('hp-fill').style.width = (hp * 100).toFixed(1) + '%';
        $('hud-hp').classList.toggle('low', hp < 0.3 && G.phase === 'wave');
        const tix = Math.floor(G.tickets + 1e-6);
        if (tix !== this.lastTix) {
            $('tix-n').textContent = tix;
            if (this.lastTix !== undefined && tix > this.lastTix) { const el = $('hud-tix'); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
            this.lastTix = tix;
        }
        $('souls-n').textContent = G.souls;
        const w = WAVES[G.wave];
        $('show-name').textContent = `Show ${G.wave + 1}/10 · ${w.name}`;
        const sp = G.spawn;
        $('show-fill').style.width = (sp ? (1 - sp.left / Math.max(1, sp.total)) * 100 : 0).toFixed(1) + '%';
        const B = G.boss;
        $('hud-boss').hidden = !B;
        $('hud-show').hidden = !!B;
        if (B) $('boss-fill').style.width = ((B.hp / B.max) * 100).toFixed(1) + '%';
    }
    setTouch(on, playing = !$('hud').hidden) {
        this.touchOn = on;
        $('touch').hidden = !(on && playing);
        document.body.classList.toggle('touch', on && playing);
    }
    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 2500);
    }
    banner(n, name) {
        const b = $('banner');
        b.hidden = true; void b.offsetWidth;
        $('banner-n').textContent = n ? `SHOW ${n}` : '';
        $('banner-name').textContent = name;
        b.hidden = false;
        clearTimeout(this.bannerT);
        this.bannerT = setTimeout(() => { b.hidden = true; }, 2500);
    }

    /** A subtitle for a line spoken during play. */
    sub(line, secs) {
        if (!line) return;
        const el = $('sub');
        el.classList.toggle('zola', line.who === 'zola');
        $('sub-who').textContent = SPEAKER[line.who].name + ':';
        $('sub-text').textContent = line.text;
        el.hidden = false;
        this.subT = Math.max(2.2, secs + 0.6);
    }
    tick(dt) {
        if (this.subT > 0 && (this.subT -= dt) <= 0) $('sub').hidden = true;
        if (this.storyQ && this.storyQ.auto > 0 && (this.storyQ.auto -= dt) <= 0) this.storyNext();
    }

    // ------------------------------------------------------------------ the story box
    /** Show lines one at a time. onLine(line) plays it and resolves to its length; onDone runs after the last. */
    story(lines, { onLine, onDone, art = null }) {
        this.storyQ = { lines, i: -1, onLine, onDone, auto: 0 };
        $('story').classList.toggle('art-end', art === 'ending');
        this.openScreen('story');
        this.storyNext();
    }
    async storyNext() {
        const q = this.storyQ;
        if (!q) return;
        q.i++;
        if (q.i >= q.lines.length) { this.storyEnd(); return; }
        const line = q.lines[q.i];
        const sp = SPEAKER[line.who];
        $('story-pic').src = sp.portrait;
        const who = $('story-who');
        who.textContent = sp.name;
        who.className = 'who ' + line.who;
        $('story-text').textContent = line.text;
        $('story-next').textContent = q.i === q.lines.length - 1 ? 'Continue ▸' : 'Next ▸';
        q.auto = 0;
        const i = q.i;
        const secs = (await q.onLine?.(line)) || 0;
        // move on by itself a moment after the line ends (or after a reading time without sound)
        if (this.storyQ === q && q.i === i) q.auto = (secs || line.text.length / 15) + 1.6;
    }
    storyEnd() {
        const q = this.storyQ;
        if (!q) return;
        this.storyQ = null;
        this.closeScreen('story');
        this.audio.stopVoice();
        q.onDone?.();
    }
    inStory() { return !!this.storyQ; }

    // ------------------------------------------------------------------ Madame Zola's booth
    openShop(G, { line, onLearn, onGo }) {
        this.shopG = G;
        this.onLearn = onLearn;
        $('shop-line').textContent = line ? line.text : '';
        $('shop-go').onclick = () => { this.audio.ui('click'); onGo(); };
        $('shop-go').textContent = `Next: ${WAVES[G.wave].name} ▸`;
        this.sel = null;
        this.buildTree();
        this.refreshShop();
        this.openScreen('shop');
        // start on the cheapest skill you can learn, so Enter learns something sensible
        const tix = Math.floor(G.tickets + 1e-6);
        const first = SKILLS.filter((s) => canLearn(G.owned, tix, s.id) === '').sort((a, b) => a.cost - b.cost)[0];
        this.select(first ? first.id : null);
        (first ? this.nodes[first.id] : $('shop-go')).focus({ preventScroll: true });
    }

    buildTree() {
        if (this.nodes) return;
        this.nodes = {};
        const tree = $('tree');
        const X = { '-1': 24, 0: 50, 1: 76 };
        const Y = (tier) => 300 - (tier - 1) * 66;           // tier 1 at the bottom, near the root
        BRANCHES.forEach((br, bi) => {
            const col = document.createElement('div');
            col.className = 'branch';
            col.innerHTML = `<h3 style="color:${br.color}">${br.name}</h3><div class="lanes"><svg viewBox="0 0 100 330" preserveAspectRatio="none"></svg></div>`;
            const lanes = col.querySelector('.lanes'), svg = col.querySelector('svg');
            const mine = SKILLS.filter((s) => s.br === bi);
            for (const s of mine) {
                for (const r of s.req) {
                    const p = r === ROOT ? null : SKILL[r];
                    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                    line.setAttribute('x1', X[s.lane]); line.setAttribute('y1', Y(s.tier));
                    line.setAttribute('x2', p ? X[p.lane] : 50); line.setAttribute('y2', p ? Y(p.tier) : 340);
                    line.setAttribute('stroke', 'rgba(232,213,176,0.25)'); line.setAttribute('stroke-width', '3');
                    line.setAttribute('vector-effect', 'non-scaling-stroke');
                    line.dataset.from = r; line.dataset.to = s.id;
                    svg.appendChild(line);
                }
            }
            // top tier first, so Tab and the arrow keys walk down each branch toward the root... reversed below
            for (const s of mine.slice().sort((a, b) => a.tier - b.tier || a.lane - b.lane)) {
                const b = document.createElement('button');
                b.className = 'node';
                b.style.left = X[s.lane] + '%';
                b.style.top = (Y(s.tier) / 330) * 100 + '%';
                b.style.setProperty('--bc', br.color);
                b.innerHTML = `${s.icon}<span class="c">${s.cost}</span>`;
                b.setAttribute('aria-label', `${s.name}, ${s.cost} tickets. ${s.desc}`);
                b.addEventListener('click', () => {
                    if (this.sel === s.id) this.learnSel();
                    else { this.audio.ui('move'); this.select(s.id); }
                });
                b.addEventListener('focus', () => this.select(s.id));
                lanes.appendChild(b);
                this.nodes[s.id] = b;
            }
            tree.appendChild(col);
        });
        const root = document.createElement('div');
        root.className = 'root';
        root.style.gridColumn = '1 / 4';
        root.textContent = '🏮 the Lantern Heart';
        tree.appendChild(root);
    }

    refreshShop() {
        const G = this.shopG;
        if (!G) return;
        const tix = Math.floor(G.tickets + 1e-6);
        $('shop-tix').textContent = tix;
        $('shop-souls').textContent = `${G.souls}`;
        for (const s of SKILLS) {
            const why = canLearn(G.owned, tix, s.id);
            const b = this.nodes[s.id];
            b.classList.toggle('owned', why === 'owned');
            b.classList.toggle('open', why === '' || why === 'tickets');
            b.classList.toggle('poor', why === 'tickets');
            b.classList.toggle('sel', this.sel === s.id);
            b.querySelector('.c').textContent = why === 'owned' ? '✓' : s.cost;
        }
        for (const l of document.querySelectorAll('#tree line')) {
            const lit = G.owned.includes(l.dataset.to) && (l.dataset.from === ROOT || G.owned.includes(l.dataset.from));
            l.setAttribute('stroke', lit ? '#ffd46b' : 'rgba(232,213,176,0.25)');
        }
        this.showSel();
    }

    select(id) {
        this.sel = id;
        for (const s of SKILLS) this.nodes[s.id].classList.toggle('sel', s.id === id);
        this.showSel();
    }

    showSel() {
        const G = this.shopG, id = this.sel;
        const btn = $('si-learn');
        if (!G || !id) {
            $('si-icon').textContent = '🔮'; $('si-name').textContent = 'Choose a charm'; $('si-cost').textContent = '';
            $('si-desc').textContent = 'Tap a glowing charm to see what it does. Each one leads to the next.';
            btn.disabled = true; btn.textContent = 'Learn';
            return;
        }
        const s = SKILL[id];
        const why = canLearn(G.owned, Math.floor(G.tickets + 1e-6), id);
        $('si-icon').textContent = s.icon;
        $('si-name').textContent = s.name;
        $('si-cost').textContent = why === 'owned' ? 'learned' : `🎟️ ${s.cost}`;
        $('si-desc').textContent = s.desc;
        btn.disabled = why !== '';
        btn.textContent = why === '' ? `Learn ${s.name}` : why === 'owned' ? 'Already learned' : why === 'locked' ? 'Learn the charm below it first' : `Need ${s.cost - Math.floor(G.tickets + 1e-6)} more tickets`;
    }

    learnSel() {
        if (!this.sel || !this.shopG) return;
        const why = this.onLearn(this.sel);
        if (why) { this.audio.ui('no'); this.showSel(); return; }
        const b = this.nodes[this.sel];
        b.animate([{ transform: 'translate(-50%,-50%) scale(1.5)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 320, easing: 'ease-out' });
        this.refreshShop();
    }
    closeShop() { this.shopG = null; this.closeScreen('shop'); }

    // ------------------------------------------------------------------ the end of a show, or of the night
    showDead(G) {
        const w = WAVES[G.wave];
        const tix = Math.floor((G.tickets - (G.ckpt?.tickets ?? G.tickets)) / 2);
        $('dead-text').textContent = `${w.name} got the better of you.\nTry again: you keep every trick you've learned${tix > 0 ? `, and ${tix} of the tickets you picked up` : ''}.`;
        this.openScreen('dead');
    }
    showEnding(G) {
        $('end-text').textContent = `All ${SOULS_TOTAL} lost souls are free, and the gates of the Moonlit Midway stand open.\n\nCreeps popped: ${G.kills}\nLanterns relit: ${G.retries}\nCharms learned: ${G.owned.length} of ${SKILLS.length}`;
        this.openScreen('ending');
    }
}
