// The DOM side: screens and sheets, the character select, story scenes, results, the command list
// and settings. main.js decides what happens; this file only shows things and reports choices.

import { FIGHTERS, BY_KEY, PLAYABLE } from './sim/fighters.js';
import { ARCH } from './sim/moves.js';
import { kitOf } from './sim/match.js';
import { keyText } from './input.js';
import { SPRITES, ATLAS_COLS } from './view/spritemeta.js';
import { STAGES, STAGE_KEYS } from './view/stages.js';
import { EL_COLOR } from './view/view.js';

const $ = (id) => document.getElementById(id);
const ROWS = Math.ceil(Object.keys(SPRITES).length / ATLAS_COLS);
const EL_NAME = { fire: 'Fire', ice: 'Ice', volt: 'Lightning', wind: 'Wind', arcane: 'Arcane', nature: 'Nature', shadow: 'Shadow', tech: 'Tech', water: 'Water', light: 'Light', earth: 'Earth', glitch: 'Glitch' };

/** A div showing a fighter's head from the atlas. */
export function face(key, cls = 'face') {
    const d = document.createElement('div');
    d.className = cls;
    setFace(d, key);
    return d;
}
export function setFace(el, key) {
    const m = SPRITES[key];
    if (!m) { el.style.backgroundImage = 'none'; return; }
    const col = m.slot % ATLAS_COLS, row = Math.floor(m.slot / ATLAS_COLS);
    el.style.backgroundPosition = `${(col / (ATLAS_COLS - 1)) * 100}% ${(row / (ROWS - 1)) * 100}%`;
    el.style.backgroundImage = '';
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class UI {
    constructor({ audio, settings, onSettings }) {
        this.audio = audio;
        this.settings = settings;
        this.onSettings = onSettings;
        this.stack = [];
        this.sel = null;
        this.sceneState = null;
        this.bindSettings();
        $('version').textContent = '';
        for (const s of document.querySelectorAll('.screen')) {
            s.addEventListener('click', (e) => {
                const b = e.target.closest('[data-act="back"]');
                if (b && this.top() === s.id && this.backHandlers[s.id] !== undefined) { this.audio.ui('back'); this.backHandlers[s.id](); }
                else if (b && this.top() === s.id) { this.audio.ui('back'); this.closeTop(); }
            });
        }
        this.backHandlers = {};
    }

    // ------------------------------------------------------------------ screens
    open(id, { focus = true } = {}) {
        const el = $(id);
        el.hidden = false;
        if (!this.stack.includes(id)) this.stack.push(id);
        // a sheet opened without focus (character select) must not get it back from close() either:
        // a focused button there would turn Enter into a click
        el.dataset.nofocus = focus ? '' : '1';
        if (focus) requestAnimationFrame(() => this.focusFirst(el));
    }
    close(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        const t = this.top();
        if (t) requestAnimationFrame(() => { const T = $(this.top() || t); if (!T.dataset.nofocus && !T.contains(document.activeElement)) this.focusFirst(T); });
    }
    closeTop() { const t = this.top(); if (t) this.close(t); }
    closeAll() { for (const id of [...this.stack]) $(id).hidden = true; this.stack = []; }
    top() { return this.stack[this.stack.length - 1] || null; }
    any() { return this.stack.length > 0; }
    focusFirst(el) {
        const b = el.querySelector('.btn.primary:not([hidden]), .chapter.sel, .btn:not([hidden]), button:not([hidden])');
        b?.focus({ preventScroll: true });
    }
    /** Arrow-key focus through the buttons of the top sheet. */
    moveFocus(d) {
        const t = this.top();
        if (!t) return;
        const items = [...$(t).querySelectorAll('button:not([hidden]):not([disabled]), input[type=range]')].filter((b) => b.offsetParent !== null);
        if (!items.length) return;
        const i = items.indexOf(document.activeElement);
        const n = items[(i + d + items.length) % items.length];
        n.focus({ preventScroll: false });
        this.audio.ui('move');
    }
    toast(text, ms = 2200) {
        const d = document.createElement('div');
        d.className = 'toast'; d.textContent = text;
        $('toasts').appendChild(d);
        setTimeout(() => d.remove(), ms);
    }

    // ------------------------------------------------------------------ settings
    bindSettings() {
        const s = this.settings;
        for (const k of ['sfx', 'music', 'voice']) {
            const el = $('set-' + k);
            el.value = s[k];
            el.addEventListener('input', () => { s[k] = +el.value; this.onSettings(s); });
        }
        const chips = (attr) => {
            for (const b of document.querySelectorAll(`#settings [data-${attr}]`)) {
                b.classList.toggle('on', String(s[attr]) === b.dataset[attr]);
                b.addEventListener('click', () => {
                    const v = b.dataset[attr];
                    s[attr] = isNaN(+v) ? v : +v;
                    for (const o of document.querySelectorAll(`#settings [data-${attr}]`)) o.classList.toggle('on', o === b);
                    this.audio.ui('ok');
                    this.onSettings(s);
                });
            }
        };
        for (const a of ['cpu', 'timer', 'touch', 'shake']) chips(a);
    }
    setTouch(on) { $('touch').hidden = !on; }

    // ------------------------------------------------------------------ the versus setup sheet
    openVersus(cfg, onGo) {
        const sync = () => {
            for (const b of document.querySelectorAll('#versus [data-players]')) b.classList.toggle('on', +b.dataset.players === cfg.players);
            for (const b of document.querySelectorAll('#versus [data-size]')) b.classList.toggle('on', +b.dataset.size === cfg.size);
            $('versus-hint').textContent = cfg.players === 2
                ? 'Two players: P1 uses WASD + F G H R, P2 the arrows + J K L I (or the numpad). A gamepad each works best.'
                : `You against the CPU (${['', 'sleepy', 'easy', 'easy', 'normal', 'normal', 'hard', 'hard', 'champion'][this.settings.cpu]}; change it in Settings).`;
            $('versus-hint').textContent += cfg.size === 1 ? ' Solo fights are best of three rounds.' : ' Team fights last until one whole team is down.';
        };
        $('versus').onclick = (e) => {
            const p = e.target.closest('[data-players]'), z = e.target.closest('[data-size]'), go = e.target.closest('[data-act="go"]');
            if (p) { cfg.players = +p.dataset.players; this.audio.ui('ok'); }
            if (z) { cfg.size = +z.dataset.size; this.audio.ui('ok'); }
            if (go) { this.audio.ui('ok'); onGo(cfg); }
            sync();
        };
        sync();
        this.open('versus');
    }

    // ------------------------------------------------------------------ character select
    /**
     * opts: { players: 1|2, size, cpuPick (player 1 also picks the second team), pool (keys), title, marks (a Set of
     *   keys shown with a ✓), onDone(teams), onBack() }
     */
    openSelect(opts) {
        const pool = opts.pool || PLAYABLE;
        const grid = $('sel-grid');
        grid.innerHTML = '';
        const rand = document.createElement('button');
        rand.className = 'tile rand'; rand.tabIndex = -1; rand.textContent = '?'; rand.dataset.key = 'random'; rand.setAttribute('aria-label', 'Random fighter');
        grid.appendChild(rand);
        for (const key of pool) {
            const F = BY_KEY[key];
            const b = document.createElement('button');
            b.className = 'tile' + (opts.marks?.has(key) ? ' cleared' : ''); b.dataset.key = key; b.tabIndex = -1;
            b.setAttribute('aria-label', `${F.name}, from ${F.title}`);
            b.title = `${F.name} · ${F.title}`;
            b.appendChild(face(key));
            const n = document.createElement('span'); n.className = 'num'; n.textContent = String(F.n).padStart(3, '0');
            b.appendChild(n);
            grid.appendChild(b);
        }
        const S = this.sel = {
            ...opts, pool, teams: [[], []], cur: [1, Math.min(pool.length, 2)], done: [false, false],
            // who picks next on a click or tap: the first side not yet done
            picker() { return !this.done[0] ? 0 : !this.done[1] && (this.players === 2 || this.cpuPick) ? 1 : -1; },
        };
        $('sel-title').textContent = opts.title || 'Choose your team';
        $('sel-search').value = '';
        $('sel-search').oninput = () => this.filterSelect();
        $('sel-p2').hidden = !(opts.players === 2 || opts.cpuPick);
        grid.onclick = (e) => {
            const t = e.target.closest('.tile');
            if (!t || t.hidden) return;
            const p = S.picker();
            if (p < 0) return;
            S.cur[p] = [...grid.children].indexOf(t);
            this.pickSelect(p);
        };
        // tiles never take focus: a focused tile would turn Enter into a second pick
        grid.onpointerdown = (e) => { if (e.target.closest('.tile')) e.preventDefault(); };
        document.activeElement?.blur?.();
        grid.onpointerover = (e) => {
            const t = e.target.closest('.tile');
            if (!t || e.pointerType === 'touch') return;
            const p = Math.max(0, S.picker());
            S.cur[p] = [...grid.children].indexOf(t);
            this.renderSelect();
        };
        $('select').querySelector('[data-act="random"]').onclick = () => {
            const p = S.picker();
            if (p < 0) return;
            S.cur[p] = 0;
            this.pickSelect(p);
        };
        this.backHandlers.select = () => this.backSelect(Math.max(0, S.picker() < 0 ? 1 : S.picker()));
        this.open('select', { focus: false });
        this.audio.say('choose');
        this.renderSelect();
    }
    filterSelect() {
        const q = $('sel-search').value.trim().toLowerCase();
        for (const t of $('sel-grid').children) {
            const k = t.dataset.key;
            if (k === 'random') continue;
            const F = BY_KEY[k];
            t.hidden = !!q && !(`${F.name} ${F.title} ${F.role} ${ARCH[F.arch].label} ${F.n}`.toLowerCase().includes(q));
        }
    }
    tiles() { return [...$('sel-grid').children].filter((t) => !t.hidden); }
    /** Move a cursor by grid steps (dx) or rows (dy). */
    moveSelect(p, dx, dy) {
        const S = this.sel;
        if (!S || S.done[p]) return;
        const all = [...$('sel-grid').children];
        const vis = this.tiles();
        let i = vis.indexOf(all[S.cur[p]]);
        if (i < 0) i = 0;
        if (dx) i = (i + dx + vis.length) % vis.length;
        if (dy) {
            const top0 = vis[0].offsetTop;
            const cols = Math.max(1, vis.findIndex((t) => t.offsetTop !== top0) === -1 ? vis.length : vis.findIndex((t) => t.offsetTop !== top0));
            i = Math.max(0, Math.min(vis.length - 1, i + dy * cols));
        }
        S.cur[p] = all.indexOf(vis[i]);
        vis[i].scrollIntoView({ block: 'nearest' });
        this.audio.ui('move');
        this.renderSelect();
    }
    pickSelect(p) {
        const S = this.sel;
        if (!S || S.done[p]) return;
        const all = [...$('sel-grid').children];
        let key = all[S.cur[p]]?.dataset.key;
        const mine = S.teams[p];
        if (key === 'random') {
            const free = S.pool.filter((k) => !mine.includes(k));
            key = free[Math.floor(Math.random() * free.length)];
        }
        if (!key || mine.includes(key)) { this.audio.ui('back'); return; }
        mine.push(key);
        this.audio.ui('ok');
        if (mine.length >= S.size) {
            S.done[p] = true;
            const needP2 = S.players === 2 || S.cpuPick;
            if (S.done[0] && (!needP2 || S.done[1])) {
                this.renderSelect();
                setTimeout(() => { if (this.sel === S) { this.close('select'); this.sel = null; S.onDone(S.teams); } }, 450);
                return;
            }
        }
        this.renderSelect();
    }
    backSelect(p) {
        const S = this.sel;
        if (!S) return;
        if (S.cpuPick && p === 0 && S.done[0]) p = 1;
        if (S.done[p]) S.done[p] = false;
        if (S.teams[p].length) { S.teams[p].pop(); this.audio.ui('back'); this.renderSelect(); return; }
        if (p === 1 && S.cpuPick) { S.done[0] = false; S.teams[0].pop(); this.renderSelect(); return; }
        this.close('select'); this.sel = null; S.onBack?.();
    }
    renderSelect() {
        const S = this.sel;
        if (!S) return;
        const all = [...$('sel-grid').children];
        all.forEach((t, i) => {
            t.classList.toggle('c1', i === S.cur[0] && !S.done[0]);
            t.classList.toggle('c2', i === S.cur[1] && !S.done[1] && (S.players === 2 || (S.cpuPick && S.done[0])));
            t.classList.toggle('taken', S.teams[0].includes(t.dataset.key) || S.teams[1].includes(t.dataset.key));
        });
        for (const p of [0, 1]) {
            const side = $(p ? 'sel-p2' : 'sel-p1');
            const hover = all[S.cur[p]]?.dataset.key;
            const showing = S.done[p] ? S.teams[p][0] : hover && hover !== 'random' ? hover : S.teams[p][S.teams[p].length - 1];
            const label = p === 0 ? (S.players === 2 ? 'Player 1' : 'Your team') : (S.players === 2 ? 'Player 2' : S.cpuPick ? (S.p2Label || 'CPU team') : 'CPU');
            let html = `<div class="info"><div class="who">${label}</div>`;
            if (showing) {
                const F = BY_KEY[showing], K = kitOf(showing);
                html += `<div class="nm">${esc(F.name)}</div><div class="gm">${esc(F.title)}</div>`
                    + `<div class="ar">${ARCH[F.arch].label} · <span style="color:${EL_COLOR[F.el]}">${EL_NAME[F.el]}</span></div>`
                    + `<div class="mv">${K.list.slice(0, 6).map((m) => `${esc(m.input)} ${esc(m.name)}`).join('<br>')}</div>`;
            } else if (hover === 'random') html += '<div class="nm">Random</div>';
            html += '</div>';
            if (S.done[p]) html += '<div class="ready">READY!</div>';
            side.innerHTML = html;
            if (showing) {
                const img = document.createElement('img');
                img.className = 'big'; img.alt = ''; img.src = `art/fighters/${showing}.webp`;
                side.prepend(img);
            }
            const slots = document.createElement('div');
            slots.className = 'slots';
            for (let i = 0; i < S.size; i++) {
                const d = document.createElement('div');
                d.className = 'slot' + (S.teams[p][i] ? ' full' : '');
                if (S.teams[p][i]) d.appendChild(face(S.teams[p][i]));
                slots.appendChild(d);
            }
            side.appendChild(slots);
        }
    }

    // ------------------------------------------------------------------ stages
    openStages(onPick) {
        const g = $('stage-grid');
        g.innerHTML = '';
        const add = (key, label) => {
            const b = document.createElement('button');
            b.className = 'stage-card';
            if (key !== 'random') b.style.backgroundImage = `url(art/stages/${key}.webp)`;
            else b.style.background = 'linear-gradient(135deg,#ff3d8b,#4ae0ff)';
            b.innerHTML = `<span>${esc(label)}</span>`;
            b.onclick = () => { this.audio.ui('ok'); this.close('stages'); onPick(key === 'random' ? STAGE_KEYS[Math.floor(Math.random() * (STAGE_KEYS.length - 1))] : key); };
            g.appendChild(b);
        };
        add('random', 'Random');
        for (const k of STAGE_KEYS) add(k, STAGES[k].name);
        this.open('stages');
    }

    // ------------------------------------------------------------------ the VS splash
    showVs(teams, stage, names) {
        for (const p of [0, 1]) {
            const side = $(p ? 'vs-p2' : 'vs-p1');
            side.innerHTML = '';
            const order = teams[p].length === 3 ? [teams[p][1], teams[p][0], teams[p][2]] : teams[p].slice();
            for (const k of order) {
                const im = document.createElement('img');
                im.src = `art/fighters/${k}.webp`; im.alt = BY_KEY[k].name;
                if (k === teams[p][0]) im.className = 'lead';
                side.appendChild(im);
            }
            const n = document.createElement('div');
            n.className = 'names';
            n.innerHTML = teams[p].map((k) => esc(BY_KEY[k].name)).join('<br>') + `<small>${esc(names[p])}</small>`;
            side.appendChild(n);
        }
        $('vs-stage').textContent = STAGES[stage]?.name || '';
        this.open('vs', { focus: false });
    }

    // ------------------------------------------------------------------ story
    openChapters(chapters, progress, team, { onPlay, onTeam }) {
        const list = $('chapter-list');
        list.innerHTML = '';
        let sel = Math.min(progress.story, chapters.length - 1);
        const draw = () => {
            list.innerHTML = '';
            chapters.forEach((c, i) => {
                const b = document.createElement('button');
                const locked = i > progress.story;
                b.className = 'chapter' + (i < progress.story ? ' done' : '') + (locked ? ' locked' : '') + (i === sel ? ' sel' : '');
                b.innerHTML = `<span class="n">CHAPTER ${c.id}</span><span class="t">${locked ? '???' : esc(c.title)}</span>`;
                b.disabled = locked;
                b.onclick = () => { if (locked) return; if (sel === i) { onPlay(i); return; } sel = i; this.audio.ui('move'); draw(); b.focus(); };
                list.appendChild(b);
            });
            const tl = $('story-team'); tl.innerHTML = '';
            for (const k of team) tl.appendChild(face(k));
        };
        draw();
        $('chapters').querySelector('[data-act="play"]').onclick = () => onPlay(sel);
        $('chapters').querySelector('[data-act="team"]').onclick = () => onTeam();
        this.open('chapters');
        requestAnimationFrame(() => list.querySelector('.sel')?.focus());
    }

    /** Play a list of lines; resolves when the last is dismissed or Skip is pressed. */
    playScene(lines, { title = '', sub = '' } = {}) {
        return new Promise((resolve) => {
            if (!lines.length) { resolve(); return; }
            let i = -1;
            const el = $('scene');
            const show = () => {
                i++;
                if (i >= lines.length) { finish(); return; }
                const L = lines[i];
                const fc = $('scene-face');
                if (L.who) { fc.classList.remove('none'); setFace(fc, L.who); $('scene-name').textContent = BY_KEY[L.who].name; }
                else { fc.classList.add('none'); $('scene-name').textContent = ''; }
                const p = $('scene-line');
                p.textContent = L.text; p.className = L.who ? '' : 'narr';
                $('scene-title').innerHTML = i === 0 && title ? `${esc(title)}<small>${esc(sub)}</small>` : '';
            };
            const finish = () => { this.sceneState = null; el.onclick = null; this.close('scene'); resolve(); };
            this.sceneState = { next: () => { this.audio.ui('move'); show(); }, skip: finish };
            el.onclick = (e) => { if (e.target.closest('[data-act="skip"]')) finish(); else show(); };
            this.open('scene', { focus: false });
            show();
        });
    }

    showEnding(lines, onDone) {
        const roll = $('ending-roll');
        roll.innerHTML = '';
        lines.forEach((L, i) => {
            const d = document.createElement('div');
            d.className = 'line'; d.style.animationDelay = `${i * 1.6}s`;
            if (L.who) d.appendChild(face(L.who));
            const p = document.createElement('p');
            p.textContent = L.text; if (!L.who) p.className = 'narr';
            d.appendChild(p);
            roll.appendChild(d);
        });
        $('ending').querySelector('[data-act="done"]').onclick = () => { this.close('ending'); onDone(); };
        this.open('ending');
    }

    // ------------------------------------------------------------------ results
    /** buttons: [{ label, act, primary }]. Resolves with the act picked. */
    showResult({ title, color, team, quote, stats, buttons }) {
        return new Promise((resolve) => {
            $('res-title').textContent = title;
            $('res-title').style.color = color || '';
            const rt = $('res-team'); rt.innerHTML = '';
            for (const k of team || []) { const im = document.createElement('img'); im.src = `art/fighters/${k}.webp`; im.alt = BY_KEY[k].name; rt.appendChild(im); }
            $('res-quote').textContent = quote || '';
            $('res-stats').textContent = stats || '';
            const m = $('result-menu'); m.innerHTML = '';
            for (const b of buttons) {
                const el = document.createElement('button');
                el.className = 'btn' + (b.primary ? ' primary' : '');
                el.textContent = b.label;
                el.onclick = () => { this.audio.ui('ok'); this.close('result'); resolve(b.act); };
                m.appendChild(el);
            }
            this.open('result');
        });
    }

    // ------------------------------------------------------------------ command list
    openMoves(teams, names) {
        const body = $('moves-body');
        body.innerHTML = '';
        teams.forEach((team, p) => {
            for (const key of team) {
                const F = BY_KEY[key], K = kitOf(key);
                const card = document.createElement('div');
                card.className = 'move-card';
                const h = document.createElement('h4');
                h.appendChild(face(key));
                h.appendChild(document.createTextNode(F.name));
                card.appendChild(h);
                const sub = document.createElement('div');
                sub.className = 'sub';
                sub.textContent = `${names[p]} · ${ARCH[F.arch].label} · ${EL_NAME[F.el]} · ${F.title}`;
                card.appendChild(sub);
                const rows = [['L / H', 'Light / heavy (↓ for low)'], ['L+H near', 'Throw'], ...K.list.map((m) => [m.input, m.name])];
                rows.push(['↓T', `Assist: ${K.assist.name}`]);
                const dev = this.devices?.[p] || 'keys';   // set by main: notation is written in the keys of the device in use
                card.insertAdjacentHTML('beforeend', `<table>${rows.map((r) => `<tr><td>${esc(keyText(r[0], dev))}</td><td>${esc(r[1])}</td></tr>`).join('')}</table>`);
                const nm = { L2: '↓L', L5: 'L', H5: 'H', N: 'S', F: '→S', D: '↓S', U: '←S', sup: 'S+H' };
                card.insertAdjacentHTML('beforeend', `<div class="combo">Combo: ${esc(keyText(K.combo.map((c) => nm[c] || c).join(' › '), dev))}</div>`);
                body.appendChild(card);
            }
        });
        this.open('moves');
    }

    // ------------------------------------------------------------------ training options
    openTraining(tr, onChange) {
        const el = $('topts');
        const sync = () => {
            for (const b of el.querySelectorAll('[data-dummy]')) b.classList.toggle('on', b.dataset.dummy === tr.dummy);
            for (const b of el.querySelectorAll('[data-meter]')) b.classList.toggle('on', b.dataset.meter === tr.meter);
            for (const b of el.querySelectorAll('[data-boxes]')) b.classList.toggle('on', b.dataset.boxes === tr.boxes);
        };
        el.onclick = (e) => {
            const b = e.target.closest('[data-dummy],[data-meter],[data-boxes],[data-act="reset"]');
            if (!b) return;
            if (b.dataset.dummy) tr.dummy = b.dataset.dummy;
            if (b.dataset.meter) tr.meter = b.dataset.meter;
            if (b.dataset.boxes) tr.boxes = b.dataset.boxes;
            this.audio.ui('ok');
            onChange(tr, b.dataset.act === 'reset');
            sync();
        };
        sync();
        this.open('topts');
    }
}

export { FIGHTERS };
