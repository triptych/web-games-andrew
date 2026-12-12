// The DOM layer: screens, the HUD, the dock, the captain's whisper, the story pages, toasts and settings.
// Reads the display state; never changes the sim.

import { VERSION, BETS, SYMBOLS, PAIR_PAY, HOLD } from './config.js';
import { MEMORIES, FINAL, ENDINGS } from './sim/data/story.js';

const $ = (id) => document.getElementById(id);

/** Story text: paragraphs with *italics*. Built as nodes, never innerHTML from data. */
function paragraphs(el, list) {
    el.textContent = '';
    for (const t of list) {
        const p = document.createElement('p');
        t.split(/(\*[^*]+\*)/).forEach((part) => {
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
                const em = document.createElement('em'); em.textContent = part.slice(1, -1); p.appendChild(em);
            } else if (part) p.appendChild(document.createTextNode(part));
        });
        el.appendChild(p);
    }
}

export class UI {
    constructor({ audio, settings, onSettings, onErase }) {
        this.audio = audio;
        this.settings = settings;
        this.stack = [];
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
        for (const b of document.querySelectorAll('[data-close]')) {
            b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });
        }

        const sfx = $('set-sfx'), music = $('set-music'), voice = $('set-voice'), speed = $('set-speed'), calm = $('set-calm');
        sfx.value = settings.sfx; music.value = settings.music; voice.value = settings.voice; speed.value = String(settings.speed); calm.checked = settings.calm;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, voice: +voice.value, speed: +speed.value, calm: calm.checked });
            onSettings(settings);
        };
        for (const el of [sfx, music, voice, speed, calm]) el.addEventListener('change', changed);
        for (const el of [sfx, music, voice]) el.addEventListener('input', changed);
        $('set-delete').addEventListener('click', () => { onErase(); this.toast('The saved game is gone.'); });

        // the pay table in How to Play
        const pays = $('howto-pays');
        for (const [id, s] of Object.entries(SYMBOLS)) {
            const d = document.createElement('div');
            const img = document.createElement('img'); img.src = `art/sym-${id}.webp`; img.alt = '';
            const t = document.createElement('span');
            const pay = id === 'ghost' ? `${s.pay} · wild` : id === 'skull' ? 'curse' : id === 'letter' ? 'a letter' : `${s.pay}${PAIR_PAY[id] ? ` (two: ${PAIR_PAY[id]})` : ''}`;
            t.append(`${s.name} `);
            const b = document.createElement('b'); b.textContent = pay; t.appendChild(b);
            d.append(img, t);
            pays.appendChild(d);
        }
        this.pips = [];
        for (let i = 0; i < MEMORIES.length; i++) { const p = document.createElement('i'); $('hud-pips').appendChild(p); this.pips.push(p); }
        this.whisperT = null;
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        $(id).querySelector('.sheet')?.scrollTo?.(0, 0);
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
    isOpen(id) { return this.stack.includes(id); }

    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && b.offsetParent !== null && !b.disabled); }
    focusFirst(id) {
        const list = this.buttons(id);
        (list.find((b) => b.classList.contains('primary')) || list[0])?.focus({ preventScroll: true });
    }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    // ------------------------------------------------------------------ HUD and dock
    showPlay(on) { $('hud').hidden = !on; $('dock').hidden = !on; if (!on) $('holds').hidden = true; }

    /** D: the display state. busy: the machine is still playing something back. */
    hud(D, busy) {
        $('hud-coins-n').textContent = D.coins;
        $('hud-letters-n').textContent = `${Math.min(D.letters, D.need)}/${D.need}`;
        this.pips.forEach((p, i) => p.classList.toggle('on', i < D.memory));
        const bet = BETS[D.bet];
        $('stake-cost').textContent = bet.cost;
        $('stake-cost').dataset.unit = bet.cost === 1 ? ' coin' : ' coins';
        $('stake-lines').textContent = bet.lines === 1 ? '1 line' : `${bet.lines} lines`;
        const idle = D.phase === 'idle' && !busy;
        $('bet-down').disabled = !idle || D.bet <= 0;
        $('bet-up').disabled = !idle || D.bet >= BETS.length - 1 || BETS[D.bet + 1].cost > D.coins;
        const pending = D.phase === 'pending' && !busy;
        $('gamble').hidden = !pending;
        $('btn-spin').hidden = pending;
        $('stake').hidden = pending;           // out of the row, so Collect, Heads and Tails fit on one line
        $('btn-spin').classList.toggle('busy', !idle);
        $('btn-spin').textContent = busy ? '…' : 'SPIN';
        if (pending) $('pending-n').textContent = D.pending;
        $('holds').hidden = !(D.holdOffered && idle);
        const n = D.holds.filter(Boolean).length;
        document.querySelectorAll('.hold').forEach((b, r) => {
            b.classList.toggle('on', !!D.holds[r]);
            b.textContent = D.holds[r] ? 'HELD' : 'HOLD';
            b.disabled = !D.holds[r] && n >= HOLD.max;
            b.setAttribute('aria-pressed', D.holds[r] ? 'true' : 'false');
        });
    }
    placeHolds(view) {
        if ($('holds').hidden) return;
        document.querySelectorAll('.hold').forEach((b, r) => {
            const a = view.holdAnchor(r);
            b.style.left = a.x + 'px';
            b.style.top = (a.y - 22) + 'px';
            b.style.width = Math.max(64, Math.min(a.w - 6, 120)) + 'px';
        });
    }
    /** On a wide window the whisper sits in the free space left of the cabinet; otherwise under the HUD (style.css). */
    placeWhisper(view) {
        const el = $('whisper');
        const side = view.X(view.left) - 16;
        const wide = view.w > view.h * 1.25 && side >= 170;
        if (wide === this.whisperWide && view.s === this.whisperS) return;
        this.whisperWide = wide; this.whisperS = view.s;
        el.classList.toggle('side', wide);
        el.style.width = wide ? Math.min(side - 16, 340) + 'px' : '';
        el.style.left = wide ? Math.max(12, (side - Math.min(side - 16, 340)) / 2) + 'px' : '';
        el.style.top = wide ? view.Y(34) + 'px' : '';
    }
    bump(id) { const el = $(id); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

    whisper(text, secs = 4) {
        const el = $('whisper');
        el.textContent = text;
        el.classList.add('on');
        clearTimeout(this.whisperT);
        this.whisperT = setTimeout(() => el.classList.remove('on'), secs * 1000);
    }
    hushWhisper() { clearTimeout(this.whisperT); $('whisper').classList.remove('on'); }
    banner(text, tone = '') {
        const el = $('banner');
        el.textContent = text;
        el.className = '';
        void el.offsetWidth;
        el.className = `on ${tone}`;
    }

    // ------------------------------------------------------------------ the story
    showMemory(n, { replay = false } = {}) {
        this.clearToasts();
        const m = MEMORIES[n - 1];
        $('memory-art').src = `art/${m.art}.webp`;
        $('memory-art').alt = m.title;
        $('memory-kicker').textContent = `Memory ${n} of ${MEMORIES.length}`;
        $('memory-title').textContent = m.title;
        $('memory-line').textContent = m.line;
        paragraphs($('memory-text'), m.text);
        $('memory-next').textContent = replay ? 'Close' : n === MEMORIES.length ? 'Read on' : 'Fold the letter away';
        this.openScreen('memory');
    }
    showFinal(bound) {
        this.clearToasts();
        $('final-title').textContent = bound ? `${FINAL.title}${bound > 1 ? ', again' : ''}` : FINAL.title;
        $('final-line').textContent = FINAL.line;
        const extra = bound === 1 ? ['He said that last time, too. The reels are colder now.']
            : bound >= 2 ? ['His voice is barely there. The pier lights are going out one by one. You know what he will say.'] : [];
        paragraphs($('final-text'), [...FINAL.text, ...extra]);
        $('final-walk').textContent = FINAL.walk;
        $('final-spin').textContent = FINAL.spin;
        this.openScreen('final');
    }
    showEnding(kind, G) {
        this.clearToasts();
        const e = ENDINGS[kind];
        $('ending-art').src = `art/${e.art}.webp`;
        $('ending-art').alt = e.title;
        $('ending-title').textContent = e.title;
        $('ending-line').textContent = e.line;
        paragraphs($('ending-text'), e.text);
        const s = G.stats;
        $('ending-stats').textContent = `${s.spins} spins · ${s.letters} letters · ${s.hauntings} hauntings · biggest win ${s.biggest} · ${s.gambles} coins flipped`;
        this.openScreen('ending');
    }
    fillLogbook(profile, onOpen) {
        const list = $('logbook-list');
        list.textContent = '';
        MEMORIES.forEach((m, i) => {
            const n = i + 1;
            const found = profile.memories.includes(n);
            const b = document.createElement('button');
            b.className = 'log-item' + (found ? '' : ' locked');
            const sp = document.createElement('span');
            sp.textContent = found ? `${n}. ${m.title}` : `${n}. A sealed letter`;
            b.appendChild(sp);
            if (found) { b.style.backgroundImage = `url(art/${m.art}.webp)`; b.addEventListener('click', () => onOpen(n)); }
            else b.disabled = true;
            list.appendChild(b);
        });
        const e = profile.endings.length;
        const foot = document.createElement('p');
        foot.className = 'dim';
        foot.style.gridColumn = '1 / -1';
        foot.textContent = e ? `Endings found: ${e} of 2.` : 'No ending found yet.';
        list.appendChild(foot);
    }

    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 2500);
    }
    /** A story page takes the whole screen: hints about the machine would only sit on its buttons. */
    clearToasts() { $('toasts').textContent = ''; }
}
