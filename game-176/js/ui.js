// The DOM layer: screens, the HUD, the receiver's controls, the computer's screens, the tape deck, the map pin,
// conversations, the night cards and toasts. Reads the sim; changes it only by sending commands through send().

import { VERSION, BAND, FILTER_ORDER, TAPE } from './config.js';
import { nightOf, nightGoals, chartFor, clockText, talkView, station, diffAB, CLUES } from './sim/game.js';
import { SCRIPTS, ENDING } from './sim/data/story.js';
import { CROSSOVERS } from './sim/data/crossovers.js';
import { parseScript, liveText } from './sim/radio.js';
import { labelOf } from './view/instruments.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad3 = (n) => String(Math.max(0, Math.round(n))).padStart(3, '0');
const FILTER_NAME = { wide: 'WIDE', mid: 'MID', narrow: 'NARROW' };
const SHORT_DATE = ['Fri Oct 13', 'Sat Oct 14', 'Sun Oct 15', 'Mon Oct 16', 'Tue Oct 17'];

/** A desk button: a finger acts on touch-down (a slow tap would otherwise turn into a long-press and no click);
 *  the mouse and the keyboard use the ordinary click. */
function tap(el, fn) {
    let touchAt = -1e9;
    el.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        e.preventDefault();
        touchAt = performance.now();
        fn(e);
    });
    el.addEventListener('click', (e) => { if (performance.now() - touchAt > 800) fn(e); });
}

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, send, getG, view }) {
        this.audio = audio;
        this.settings = settings;
        this.send = send;
        this.getG = getG;
        this.view = view;
        this.stack = [];                   // open screens, top last
        this.scr = 'case';                 // the computer's screen
        this.pane = 'pc';                  // the pane shown on a phone
        this.half = false;                 // the deck's half-speed switch
        this.log = [];                     // { cls, html } newest last
        this.tapeOut = [];                 // what the deck has played
        this.keys = {};                    // render signatures, so nothing rebuilds every frame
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

        // settings
        const sfx = $('set-sfx'), music = $('set-music'), stat = $('set-static'), flick = $('set-flicker');
        sfx.value = settings.sfx; music.value = settings.music; stat.value = String(settings.static); flick.value = settings.flicker;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, static: +stat.value, flicker: flick.value });
            document.body.classList.toggle('flicker', settings.flicker === 'on');
            onSettings(settings);
        };
        for (const el of [sfx, music, stat, flick]) el.addEventListener('change', changed);
        document.body.classList.toggle('flicker', settings.flicker === 'on');
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        this.bindDesk();
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        $(id).style.zIndex = String(50 + this.stack.length);   // a screen opened from another sits on top of it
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
    focusFirst(id) { const b = this.buttons(id); (b.find((x) => x.classList.contains('primary')) || b[0])?.focus({ preventScroll: true }); }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    showDesk(on) {
        $('hud').hidden = !on;
        $('desk').hidden = !on;
        if (!on) $('talk').hidden = true;
    }
    reset() {
        this.log = []; this.tapeOut = []; this.keys = {}; this.half = false;
        this.setScreen('case'); this.setPane('pc');
    }

    // ------------------------------------------------------------------ the desk's controls
    bindDesk() {
        const send = (c) => this.send(c);
        // knobs: drag right or up to turn clockwise; the wheel turns them too
        const knob = (el, perPx, perWheel, apply) => {
            let last = null, id = null;
            el.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                id = e.pointerId; last = { x: e.clientX, y: e.clientY };
                el.focus({ preventScroll: true });
                try { el.setPointerCapture(id); } catch { /* synthetic */ }
            });
            el.addEventListener('pointermove', (e) => {
                if (e.pointerId !== id || !last) return;
                const d = (e.clientX - last.x) - (e.clientY - last.y);
                last = { x: e.clientX, y: e.clientY };
                if (d) apply(d * perPx);
            });
            const end = (e) => { if (e.pointerId === id) { id = null; last = null; } };
            for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, end);
            el.addEventListener('wheel', (e) => { e.preventDefault(); apply(e.deltaY < 0 ? perWheel : -perWheel); }, { passive: false });
        };
        // fractions of a step add up, so a slow drag still moves the dial
        this.fAcc = 0;
        const tuneBy = (df) => {
            const G = this.getG();
            this.fAcc += df;
            const stepK = Math.trunc(this.fAcc * 10) / 10;
            if (stepK) { this.fAcc -= stepK; send({ t: 'tune', f: G.dial.f + stepK }); }
        };
        this.aAcc = 0;
        const turnBy = (db) => {
            const G = this.getG();
            this.aAcc += db;
            const s = Math.trunc(this.aAcc);
            if (s) { this.aAcc -= s; send({ t: 'ant', b: G.dial.ant + s }); }
        };
        knob($('k-tune'), 0.25, 1, tuneBy);
        knob($('k-fine'), 0.02, 0.1, tuneBy);
        knob($('k-ant'), 1, 3, turnBy);
        this.tuneBy = tuneBy; this.turnBy = turnBy;

        tap($('b-filter'), () => this.cycleFilter());
        tap($('b-bearing'), () => { this.audio.ui('click'); send({ t: 'bearing' }); });
        tap($('b-key'), () => send({ t: 'key' }));
        tap($('b-wait'), () => { this.audio.ui('click'); send({ t: 'wait' }); });

        // the dial: drag the strip to tune, tap or drag the band below to jump
        const dial = $('dial');
        let drag = null;
        dial.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            const L = this.view.dial.layout(), r = dial.getBoundingClientRect();
            const y = e.clientY - r.top, x = e.clientX - r.left;
            if (x < L.stripX) return;
            drag = { id: e.pointerId, band: y > L.stripH, x0: e.clientX, f0: this.getG().dial.f, L, r };
            try { dial.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
            if (drag.band) this.bandJump(e.clientX, drag);
        });
        dial.addEventListener('pointermove', (e) => {
            if (!drag || e.pointerId !== drag.id) return;
            if (drag.band) this.bandJump(e.clientX, drag);
            else send({ t: 'tune', f: drag.f0 - (e.clientX - drag.x0) / drag.L.pxPerKHz });
        });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) dial.addEventListener(ev, (e) => { if (drag && e.pointerId === drag.id) drag = null; });
        dial.addEventListener('wheel', (e) => { e.preventDefault(); tuneBy(e.deltaY < 0 ? 0.5 : -0.5); }, { passive: false });

        // tabs and the computer's screens
        for (const b of document.querySelectorAll('#tabs .tab')) tap(b, () => { this.audio.ui('click'); this.setPane(b.dataset.pane); });
        for (const b of document.querySelectorAll('.ctab')) tap(b, () => { this.audio.ui('click'); this.setScreen(b.dataset.scr); });
        $('scr').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-cmd]');
            if (b) send({ t: b.dataset.cmd });
        });

        // the deck
        for (const b of document.querySelectorAll('.slots .sw')) tap(b, () => send({ t: 'slot', s: b.dataset.slot }));
        tap($('t-rec'), () => send({ t: 'rec' }));
        tap($('t-play'), () => this.play(1));
        tap($('t-rev'), () => this.play(-1));
        tap($('t-half'), () => this.toggleHalf());
        tap($('t-stop'), () => send({ t: 'stop' }));
        tap($('t-rew'), () => send({ t: 'rewind' }));
        tap($('t-compare'), () => send({ t: 'compare' }));

        // the map: a tap (not a drag) places the pin
        const map = $('mapc');
        let down = null;
        map.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
        map.addEventListener('pointerup', (e) => {
            if (!down || e.pointerId !== down.id) return;
            const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
            down = null;
            if (moved > 12) return;
            const p = this.view.map.toWorld(e.clientX, e.clientY);
            send({ t: 'pin', x: p.x, y: p.y });
        });

        tap($('btn-phone'), () => send({ t: 'answer' }));
        $('talk-choices').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-i]');
            if (b) send({ t: 'say', i: +b.dataset.i });
        });
    }

    bandJump(clientX, drag) {
        const sw = drag.L.stripW, x = clientX - drag.r.left - drag.L.stripX - 6;
        const f = BAND.lo + (x / (sw - 12)) * (BAND.hi - BAND.lo);
        this.send({ t: 'tune', f: Math.round(f) });
    }
    cycleFilter() {
        const G = this.getG();
        const i = FILTER_ORDER.indexOf(G.dial.filter);
        this.send({ t: 'filter', w: FILTER_ORDER[(i + 1) % FILTER_ORDER.length] });
    }
    play(dir) { this.send({ t: 'play', dir, speed: this.half ? 0.5 : 1 }); }
    toggleHalf() {
        this.half = !this.half;
        this.audio.ui('click');
        const d = this.getG().deck;
        if (d.play) this.send({ t: 'play', dir: d.dir, speed: this.half ? 0.5 : 1 });
    }
    setPane(p) {
        this.pane = p;
        for (const b of document.querySelectorAll('#tabs .tab')) { b.classList.toggle('on', b.dataset.pane === p); b.setAttribute('aria-selected', b.dataset.pane === p); }
        for (const id of ['pc', 'deck', 'mapp']) $(id).classList.toggle('on', id === p);
    }
    setScreen(s) {
        this.scr = s;
        for (const b of document.querySelectorAll('.ctab')) b.classList.toggle('on', b.dataset.scr === s);
        this.keys.scr = null;
        if (s !== 'live') $('scr').scrollTop = 0;
    }
    /** The phone layout shows one pane: bring the one a key acts on into view. */
    showPane(p) { if (this.pane !== p && getComputedStyle($('tabs')).display !== 'none') this.setPane(p); }

    // ------------------------------------------------------------------ every frame
    frame(G) {
        $('hud-night').textContent = `Night ${G.night} · ${SHORT_DATE[G.night - 1]}`;
        $('hud-time').textContent = clockText(G.clock);
        $('btn-phone').hidden = !G.phone || !!G.talk;
        $('rd-f').textContent = G.dial.f.toFixed(1);
        $('rd-ant').textContent = pad3(G.dial.ant);
        $('rd-cl').firstElementChild.style.width = `${Math.round((G.lock.id ? G.lock.clarity : 0) * 100)}%`;
        $('b-filter').textContent = FILTER_NAME[G.dial.filter];
        $('k-tune').firstElementChild.style.transform = `rotate(${(G.dial.f * 9) % 360}deg)`;
        $('k-fine').firstElementChild.style.transform = `rotate(${(G.dial.f * 90) % 360}deg)`;
        $('k-ant').firstElementChild.style.transform = `rotate(${G.dial.ant}deg)`;
        for (const [el, v] of [[$('k-tune'), G.dial.f], [$('k-fine'), G.dial.f], [$('k-ant'), G.dial.ant]]) el.setAttribute('aria-valuenow', v);
        $('b-key').classList.toggle('live', !!G.talk);

        const d = G.deck, tape = G.tapes[d.slot];
        for (const b of document.querySelectorAll('.slots .sw')) b.classList.toggle('on', b.dataset.slot === d.slot);
        $('t-rec').classList.toggle('on', d.rec);
        $('t-play').classList.toggle('on', d.play && d.dir === 1);
        $('t-rev').classList.toggle('on', d.play && d.dir === -1);
        $('t-half').classList.toggle('on', this.half);
        $('tp-count').textContent = pad3(d.rec ? tape.length : Math.floor(d.p));
        $('tp-label').textContent = `${d.slot}: ${labelOf(G, d.slot)} · ${tape.length} word${tape.length === 1 ? '' : 's'}`;

        this.renderScreen(G);
        this.renderDeckOut(G);
        this.renderTalk(G);
        const note = G.flags.pinned ? 'Hollow Pine. Under Clearwater Reservoir since the flood of 1959.'
            : G.night >= 2 ? 'Tap where the bearing lines cross to pin the source.'
                : 'Walt\'s map of the valley. Bearings you log are drawn from the house.';
        if ($('map-note').textContent !== note) $('map-note').textContent = note;
    }

    renderScreen(G) {
        const key = this.scr + '|' + this.screenKey(G);
        if (key === this.keys.scr) return;
        this.keys.scr = key;
        const el = $('scr');
        const stick = el.scrollTop + el.clientHeight >= el.scrollHeight - 8;
        el.innerHTML = this[`scr_${this.scr}`](G);
        if (this.scr === 'live' || (this.scr === 'log' && stick)) el.scrollTop = this.scr === 'log' ? el.scrollHeight : el.scrollTop;
    }
    screenKey(G) {
        switch (this.scr) {
            case 'live': { const l = G.live[G.live.length - 1]; return `${G.lock.id}|${Math.round(G.lock.clarity * 20)}|${G.live.length}|${l ? l.s + l.i + l.ok : ''}|${G.dial.f}`; }
            case 'case': return JSON.stringify([G.night, G.goals, G.clues, G.bearings.length, G.caught, G.nightDone]);
            case 'chart': return String(G.night);
            case 'log': return String(this.log.length);
            case 'cmp': return String(!!G.compare);
        }
        return '';
    }

    scr_live(G) {
        const s = station(G, G.lock.id);
        let head;
        if (!s) head = '<span class="dim">— no carrier —</span>';
        else if (G.lock.clarity < 0.3) head = `carrier near ${(G.dial.f + G.lock.df).toFixed(1)} <span class="dim">(too faint to name)</span>`;
        else head = `${esc(s.name)} <span class="dim">· ${Math.round(G.lock.clarity * 100)}%</span>`;
        const words = G.live.slice(-36).map((t, i, a) => {
            const last = i >= a.length - 3 ? ' w-new' : '';
            if (!t.s) return '<span class="dim">·</span>';
            if (!t.ok) return '<span class="dim">~~~</span>';
            const txt = esc(liveText(t));
            return t.k === 'w' ? `<span class="${last}">${txt}</span>` : `<span class="rev">${txt}</span>`;
        }).join(' ');
        return `<h3>RX ${G.dial.f.toFixed(1)} KHZ · BEAM ${pad3(G.dial.ant)}° · ${FILTER_NAME[G.dial.filter]}</h3>
            <div class="rxline">${head}</div><div class="words">${words || '<span class="dim">listening…</span>'}</div>`;
    }

    scr_case(G) {
        const N = nightOf(G);
        const goals = nightGoals(G).map((g) => `<li class="${g.done ? 'done' : ''}">${g.done ? '[x]' : '[ ]'} ${esc(g.text)}</li>`).join('');
        const clues = Object.keys(G.clues).filter((c) => G.clues[c]).map((c) => `<span class="clue">“${esc(CLUES[c].text)}”<br><span class="dim">${esc(CLUES[c].note)}</span></span>`).join('');
        const bears = G.bearings.map((b) => `<li>${b.by === 'dale' ? 'Dale (Sawyer)' : 'You (home)'}: ${esc(b.name)} <span class="hi">${pad3(b.b)}°</span></li>`).join('');
        const caught = CROSSOVERS.filter((x) => G.caught[x.id]).map((x) => `<li>${esc(x.title)} <span class="dim">— ${esc(x.who)}</span></li>`).join('');
        const nCaught = Object.keys(G.caught).length;
        let foot = '';
        if (G.nightDone && !G.over && G.night < 5) foot = '<p class="hi">That\'s everything for tonight.</p><button class="btn primary" data-cmd="sleep">Get some sleep</button>';
        return `<h3>NIGHT ${G.night}: ${esc(N.title.toUpperCase())}</h3><p class="dim">${esc(N.date)}</p>
            <ul>${goals}</ul>${foot}
            ${clues ? `<h3>DECODED</h3>${clues}` : ''}
            ${bears ? `<h3>BEARINGS</h3><ul>${bears}</ul>` : ''}
            <h3>STRANGE SIGNALS ${nCaught}/${CROSSOVERS.length}</h3>
            ${caught ? `<ul>${caught}</ul>` : '<p class="dim">Voices that don\'t belong in this valley. Hold one long enough to catch it.</p>'}`;
    }

    scr_chart(G) {
        return '<h3>WALT\'S CHART</h3>' + chartFor(G).map((c) =>
            `<div class="chart-entry"><b>${c.f.toFixed(0)}</b>${c.tol ? ` ±${c.tol}` : ''} — ${esc(c.label)}<br><small>${esc(c.when)}</small></div>`).join('');
    }

    scr_log(G) {
        if (!this.log.length) return '<h3>LOG</h3><p class="dim">Nothing yet tonight.</p>';
        return '<h3>LOG</h3><ul>' + this.log.slice(-150).map((l) => `<li class="${l.cls || ''}">${l.html}</li>`).join('') + '</ul>';
    }

    scr_cmp(G) {
        const a = parseScript(SCRIPTS.khpwA), b = parseScript(SCRIPTS.khpwB), diff = new Set(diffAB());
        const line = (arr) => arr.map((t, i) => (diff.has(i) ? `<span class="diff">${esc(t.w)}</span>` : esc(t.w))).join(' ');
        return `<h3>COMPARE A / B</h3><p class="dim">TAPE: KHPW, 6235</p><p>${line(a)}</p><p class="dim">TAPE: KHPW (?), 6440</p><p>${line(b)}</p>
            <span class="clue">“${esc(CLUES.lookout.text)}”</span>`;
    }

    renderDeckOut(G) {
        const key = this.tapeOut.length + '|' + (this.tapeOut[this.tapeOut.length - 1]?.text || '') + '|' + G.deck.rec + G.deck.slot + G.tapes[G.deck.slot].length;
        if (key === this.keys.deck) return;
        this.keys.deck = key;
        const el = $('tp-out');
        if (G.deck.rec) {
            el.innerHTML = '<span class="dim">recording… </span>' + G.tapes[G.deck.slot].slice(-24).map((t) => (t.ok ? `<span class="ok">${esc(liveText(t))}</span>` : '<span class="dim">~</span>')).join(' ');
        } else if (this.tapeOut.length) {
            el.innerHTML = this.tapeOut.slice(-40).map((t) => (t.readable ? `<span class="ok">${esc(t.text)}</span>` : `<span class="dim">${esc(t.text)}</span>`)).join(' ');
        } else {
            el.innerHTML = G.tapes[G.deck.slot].length ? `<span class="dim">Press PLAY. Clean recordings need most of a broadcast (${Math.round(TAPE.clean * 100)}%).</span>`
                : '<span class="dim">Blank tape. Press REC while a station plays.</span>';
        }
        el.scrollTop = el.scrollHeight;
    }

    renderTalk(G) {
        const v = talkView(G);
        const key = v ? `${G.talk.tree}:${G.talk.node}:${v.choices.length}` : '';
        if (key === this.keys.talk) return;
        this.keys.talk = key;
        $('talk').hidden = !v;
        $('toasts').classList.toggle('up', !!v);
        if (!v) return;
        $('talk-who').textContent = (G.talk.tree.startsWith('rosa') ? '☎ ' : '📻 ') + v.who;
        $('talk-text').textContent = v.text;
        $('talk-choices').innerHTML = v.choices.map((c, i) => `<button class="btn" data-i="${i}">${i + 1}. ${esc(c)}</button>`).join('');
        this.addLog(`<b>${esc(v.who)}:</b> ${esc(v.text)}`, 'hi');
        $('talk-choices').querySelector('button')?.focus({ preventScroll: true });
    }

    // ------------------------------------------------------------------ toasts, log, events
    toast(text, cls = '') {
        const el = document.createElement('div');
        el.className = 'toast ' + cls;
        el.textContent = text;
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 3) $('toasts').firstElementChild.remove();
        setTimeout(() => el.remove(), 3300);
    }
    addLog(html, cls = '') {
        this.log.push({ html: `<span class="dim">${clockText(this.getG().clock)}</span> ${html}`, cls });
        if (this.log.length > 300) this.log.shift();
    }

    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'goal': this.toast('✓ ' + e.text); this.addLog('✓ ' + esc(e.text)); break;
                case 'clue': this.toast(`“${e.text}”`, 'clue'); this.addLog(`DECODED: “${esc(e.text)}”`, 'hi'); break;
                case 'catch': this.toast(`Strange signal caught: ${e.title} (${e.who})`); this.addLog(`Strange signal: ${esc(e.title)} — ${esc(e.who)}`); break;
                case 'refuse': this.toast(e.msg); break;
                case 'key': if (!e.ok) this.toast(e.msg); break;
                case 'line': if (e.who === 'you' && e.text) this.addLog(`<b>You:</b> ${esc(e.text)}`); break;
                case 'bearing':
                    if (e.by === 'dale') { this.toast('Dale\'s bearing is on the map.'); this.addLog('Dale gave his bearing from Sawyer.'); }
                    else { this.toast(`Bearing logged: ${pad3(e.b)}° on ${e.name}`); this.addLog(`Bearing ${pad3(e.b)}° on ${esc(e.name)}`); }
                    break;
                case 'pin':
                    if (e.ok) { this.toast('The lines cross under Clearwater Reservoir.'); this.addLog('Pinned: Clearwater Reservoir. Hollow Pine was flooded in 1959.', 'hi'); }
                    else if (G.night >= 2) this.toast(G.bearings.length >= 2 ? 'Not quite where the lines cross.' : 'You need two bearings to cross.');
                    break;
                case 'compare':
                    if (e.ok) { this.setScreen('cmp'); this.showPane('pc'); this.addLog('Compared the two forecasts.'); }
                    else this.toast(e.msg);
                    break;
                case 'ring': this.toast('The phone is ringing. (A)'); break;
                case 'rec': if (e.full) this.toast('Tape full.'); if (e.on) this.tapeOut = []; break;
                case 'deck': if (e.what === 'play' || e.what === 'slot' || e.what === 'rewind') this.tapeOut = []; break;
                case 'tapeword': this.tapeOut.push({ text: e.text, readable: e.ok && e.text !== '≋≋≋≋' }); if (this.tapeOut.length > 80) this.tapeOut.shift(); break;
                case 'wait': this.addLog('Ten minutes pass.'); break;
                case 'night': this.nightCard(G, e); break;
                case 'nightDone': this.slept(G); break;
                case 'over': this.overCard(G); break;
            }
        }
    }

    nightCard(G, e) {
        const N = nightOf(G);
        $('nc-date').textContent = N.date.toUpperCase();
        $('nc-title').textContent = `Night ${N.n}: ${N.title}`;
        $('nc-text').textContent = e.again
            ? 'Grey light in the window, and the band goes quiet. You wake at the desk at eleven. The newspaper on the porch has yesterday\'s date on it. The same night, again. What you learned, you kept.'
            : N.intro;
        $('nc-goals').innerHTML = nightGoals(G).map((g) => `<li class="${g.done ? 'done' : ''}">${esc(g.text)}</li>`).join('');
        this.log = [];
        this.addLog(e.again ? `Night ${N.n} again.` : `Night ${N.n}: ${esc(N.title)}.`);
        this.setScreen('case');
        this.openScreen('nightcard');
    }
    slept(G) {
        const t = ['Dale signs off at three. You write it all down in Walt\'s log and turn off the set.',
            'Two lines on a map, crossing over water. You leave the pin where it is.',
            'You play her voice backward until the tape stretches. Then you sleep with the radio on.',
            'Two forecasts for the same night, thirty years ago. One of them has everyone alive in it.'][G.night - 1] || '';
        $('sl-text').textContent = t;
        this.openScreen('slept');
    }
    overCard(G) {
        $('ov-title').textContent = ENDING.title;
        $('over-text').textContent = ENDING.text;
        const m = Math.round(G.total / 60);
        $('ov-stats').textContent = `Five nights, ${m} minutes at the desk · ${G.stats.dawns} dawn${G.stats.dawns === 1 ? '' : 's'} · ` +
            `${G.stats.recs} recordings · strange signals caught: ${Object.keys(G.caught).length}/${CROSSOVERS.length}`;
    }
}
