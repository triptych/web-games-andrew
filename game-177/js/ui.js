// The DOM layer: the desktop's icons and status bar, the program windows (LAIR, FILES, CONTROL, PAINT, CASTLE, INCUB,
// MERGE, a folder, a file), message boxes, the dungeon's HUD and deck, toasts and the menus. It reads G and asks
// main.js to act (h.cmd, h.enter); it never changes G itself.
//
// A window's contents are rebuilt from G after every change, but only written to the page when the HTML differs,
// and focus goes back to the control with the same data-k, so keyboard play survives a redraw.

import { VERSION, DRAGON } from './config.js';
import {
    APPS, REGIONS, HARDWARE, BUILDINGS, SPELLS, ELEMENTS, EL_IDS, ENEMIES, BOSSES,
    dragon, stageName, stageOf, elName, maxHp, maxMp, maxDragons, maxPlots, folkUsed, hwCost, gateReason, buildReason, mergeReason, has,
} from './sim/game.js';
import { ENDING_TEXT } from './sim/data.js';
import { cellCss, dragonSheet, SHEETS, blob } from './view/sprites.js';
import { drawDrawing, bindPaint, EGA_CSS } from './view/paint.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pct = (v) => `${Math.max(0, Math.min(100, v)).toFixed(0)}%`;
const REGION_ICON = [0, 0, 0, 8, 9];
const EL_ITEM = { ember: 0, frost: 1, spark: 2, moss: 3, void: 4 };
const SPELL_ORDER = Object.keys(SPELLS);
const meter = (label, v, col, title = '') => `<div class="meter" title="${esc(title)}"><span style="width:58px">${label}</span><b><em style="width:${pct(v)};background:${col}"></em></b><span style="width:34px;text-align:right">${Math.round(v)}</span></div>`;

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, handlers }) {
        this.audio = audio;
        this.settings = settings;
        this.h = handlers;
        this.stack = [];
        this.win = null;              // { kind, arg }
        this.winHtml = '';
        this.iconsHtml = '';
        this.msgs = [];
        this.msgCur = null;
        this.seenApps = new Set(['lair', 'files', 'control']);
        this.mergeSel = [];
        this.paintTab = 'drawings';
        this.logLines = [];
        this.downIn = null;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it when it lifts.
        // Keyboard clicks have detail 0 and always count.
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) {
            b.addEventListener('click', () => { audio.ui('close'); this.closeScreen(b.closest('.screen').id); });
        }

        const sfx = $('set-sfx'), music = $('set-music'), voice = $('set-voice'), shake = $('set-shake');
        sfx.value = settings.sfx; music.value = settings.music; voice.value = settings.voice; shake.checked = settings.shake;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, voice: +voice.value, shake: shake.checked });
            onSettings(settings);
        };
        for (const el of [sfx, music, voice, shake]) el.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        $('icons').addEventListener('click', (e) => this.iconClick(e));
        $('win-body').addEventListener('click', (e) => this.winClick(e));
        $('win-extra').addEventListener('click', (e) => this.winClick(e));
        $('msg-foot').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-i]');
            if (!b) return;
            audio.ui('click');
            const m = this.msgCur;
            this.msgCur = null;
            this.closeScreen('msg');
            m?.buttons?.[+b.dataset.i]?.fn?.();
            m?.onClose?.();
            this.nextMsg();
        });
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        const el = $(id);
        el.hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // a screen opened from another sits on top of it
        this.stack.forEach((s, i) => { $(s).style.zIndex = String(50 + i); });
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (id === 'win') { this.win = null; this.winHtml = ''; $('win-body').innerHTML = ''; $('win-extra').innerHTML = ''; }
        if (id === 'msg' && this.msgCur) { const m = this.msgCur; this.msgCur = null; m.onClose?.(); setTimeout(() => this.nextMsg(), 0); }
        if (this.top()) this.focusFirst(this.top());
        else document.activeElement?.blur?.();
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    closeAll() { for (const id of [...this.stack]) this.closeScreen(id); this.msgs.length = 0; this.msgCur = null; }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(id) { return [...$(id).querySelectorAll('button, select, input, canvas[tabindex]')].filter((b) => !b.hidden && !b.disabled && b.getClientRects().length); }
    focusFirst(id) {
        const list = this.buttons(id);
        (list.find((b) => b.classList.contains('primary') && !b.closest('.sheet-foot')) || list.find((b) => !b.classList.contains('win-x')) || list[0])?.focus({ preventScroll: true });
    }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
        setTimeout(() => el.remove(), 2900);
        window.A11Y?.announce?.(text);
    }

    // ------------------------------------------------------------------ message boxes
    /** Queue a message box. m = { title, text, icon: 'dot'|emoji, vo, gpf, buttons: [{ label, fn }] } */
    msg(m) { this.msgs.push(m); if (!this.msgCur) this.nextMsg(); }
    nextMsg() {
        if (this.msgCur || !this.msgs.length) return;
        const m = this.msgCur = this.msgs.shift();
        $('msg-name').textContent = m.title || 'WYRM.EXE';
        $('msg-text').textContent = m.text;
        const icon = $('msg-icon');
        icon.className = m.icon === 'dot' ? 'dot' : '';
        icon.textContent = m.icon === 'dot' ? '' : (m.icon || 'ℹ️');
        $('msg').classList.toggle('gpf', !!m.gpf);
        const btns = m.buttons?.length ? m.buttons : [{ label: 'OK' }];
        $('msg-foot').innerHTML = btns.map((b, i) => `<button class="btn ${i === btns.length - 1 ? 'primary' : ''}" data-i="${i}">${esc(b.label)}</button>`).join('');
        this.openScreen('msg');
        $('msg-foot').querySelector('.primary')?.focus({ preventScroll: true });
        if (m.vo) this.h.speak?.(m.vo);
    }
    /** Escape on a message box: the last button (OK). */
    msgDefault() { $('msg-foot').querySelector('.primary')?.click(); }

    // ------------------------------------------------------------------ the desktop
    showMode(mode) {
        $('desk').hidden = mode !== 'desk';
        $('dun').hidden = mode !== 'dun';
        $('desk-cv').hidden = mode === 'dun';
    }

    renderIcons(G) {
        const cell = (attrs, sheet, i, label, cls = '') => `<div class="icon-cell"><button class="ico-btn ${cls}" ${attrs}><span class="ico-img ${sheet === 'items' ? 'items' : ''}" style="background-position:-${(i % 4) * 48}px -${Math.floor(i / 4) * 48}px"></span><span class="ico-lbl">${esc(label)}</span></button></div>`;
        let h = '';
        for (const [k, A] of Object.entries(APPS)) {
            if (!G.apps[k]) continue;
            h += cell(`data-open="${k}" data-k="app-${k}" aria-label="${esc(A.title)}"`, 'icons', A.icon, A.name.replace('.EXE', ''), this.seenApps.has(k) ? '' : 'new');
        }
        h += '<div class="spacer"></div>';
        REGIONS.forEach((R, ri) => {
            const locked = gateReason(G, ri);
            const cls = (locked ? 'locked' : '') + (G.regions[ri].beaten ? ' beaten' : '');
            h += cell(`data-region="${ri}" data-k="reg-${ri}" aria-label="${esc(R.path + ' ' + R.name + (locked ? ', locked' : ''))}"`, 'icons', REGION_ICON[ri], R.path, cls);
        });
        h += '<div class="spacer"></div>';
        G.files.slice(0, 6).forEach((f) => { h += cell(`data-file="${esc(f)}" data-k="file-${esc(f)}" aria-label="Junk file ${esc(f)}"`, 'icons', 10, f); });
        if (G.files.length > 6) h += cell('data-open="files" data-k="more"', 'icons', 7, `+${G.files.length - 6} more`);
        if (h === this.iconsHtml) return false;
        const k = document.activeElement?.dataset?.k;
        $('icons').innerHTML = h;
        this.iconsHtml = h;
        if (k) $('icons').querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
        return true;
    }

    /** The part of the desktop the icons leave free, in CSS px: where the dragon and the kingdom go. */
    freeArea() {
        const icons = [...$('icons').querySelectorAll('.icon-cell')];
        const mb = $('menubar').getBoundingClientRect(), sb = $('statusbar').getBoundingClientRect();
        const W = window.visualViewport ? window.visualViewport.width : innerWidth;
        const column = getComputedStyle($('icons')).flexDirection === 'column';
        let right = 0, bottom = mb.bottom;
        for (const c of icons) { const r = c.getBoundingClientRect(); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom); }
        if (column) return { x: right + 8, y: mb.bottom + 4, w: W - right - 16, h: sb.top - mb.bottom - 8 };
        return { x: 8, y: bottom + 4, w: W - 16, h: sb.top - bottom - 8 };
    }

    deskHud(G) {
        const d = dragon(G);
        $('st-kb').textContent = `💾 ${G.bytes} KB`;
        $('st-dragon').textContent = `${d.name} · Lv ${d.level} ${stageName(d)} · ${elName(d)}`;
        for (const [id, v] of [['g-hunger', d.hunger], ['g-mood', d.mood], ['g-energy', d.energy]]) {
            const e = $(id);
            e.style.width = pct(v);
            e.classList.toggle('low', v < 25);
        }
        $('desk-title').textContent = G.kingdom ? '👑 The Kingdom of the Desktop' : 'Program Manager';
    }

    iconClick(e) {
        const b = e.target.closest('button');
        if (!b) return;
        this.audio.ui('open');
        if (b.dataset.open) this.openWin(b.dataset.open);
        else if (b.dataset.region) this.openWin('region', +b.dataset.region);
        else if (b.dataset.file) this.openWin('file', b.dataset.file);
    }

    // ------------------------------------------------------------------ program windows
    openWin(kind, arg = null) {
        if (APPS[kind]) this.seenApps.add(kind);
        this.win = { kind, arg };
        this.winHtml = '';
        if (kind === 'merge') this.mergeSel = [];
        this.renderWin(this.h.G());
        this.openScreen('win');
        $('win').querySelector('.sheet').scrollTop = 0;
    }

    renderWin(G) {
        if (!this.win) return;
        const { kind, arg } = this.win;
        let title = '', body = '';
        switch (kind) {
            case 'lair': title = 'LAIR.EXE — The Lair'; body = this.lairHtml(G); break;
            case 'files': title = 'FILES.EXE — File Manager'; body = this.filesHtml(G); break;
            case 'control': title = 'CONTROL.EXE — Control Panel'; body = this.controlHtml(G); break;
            case 'castle': title = 'CASTLE.EXE — Castle Builder'; body = this.castleHtml(G); break;
            case 'incub': title = 'INCUB.EXE — Incubator'; body = this.incubHtml(G); break;
            case 'merge': title = 'MERGE.EXE — Dragon Merge'; body = this.mergeHtml(G); break;
            case 'paint': title = 'PAINT.EXE — Paintbrush'; body = this.paintHtml(G); break;
            case 'region': title = REGIONS[arg].path; body = this.regionHtml(G, arg); break;
            case 'file': {
                if (!G.files.includes(arg)) { this.closeScreen('win'); return; }
                title = arg; body = this.fileHtml(G, arg); break;
            }
            default: break;
        }
        $('win-name').textContent = title;
        // the folder's Open button lives in the pinned foot, so it is never below the fold
        const extra = kind === 'region' && !gateReason(G, arg) ? `<button class="btn primary" data-k="enter" data-act="enter" data-ri="${arg}">Open ${esc(REGIONS[arg].path)}</button>` : '';
        if ($('win-extra').innerHTML !== extra) $('win-extra').innerHTML = extra;
        if (body === this.winHtml) { this.afterWin(G, false); return; }
        const k = document.activeElement?.dataset?.k;
        const sheet = $('win').querySelector('.sheet');
        const top = sheet.scrollTop;
        $('win-body').innerHTML = body;
        this.winHtml = body;
        sheet.scrollTop = top;
        if (k) $('win-body').querySelector(`[data-k="${CSS.escape(k)}"]:not(:disabled)`)?.focus({ preventScroll: true });
        this.afterWin(G, true);
    }

    /** Things a window needs after its HTML is in: canvases. */
    afterWin(G, fresh) {
        const k = this.win?.kind;
        if (k === 'lair') this.drawPortrait(G);
        if (k === 'paint' && fresh) {
            for (const c of $('win-body').querySelectorAll('canvas[data-seed]')) drawDrawing(c, +c.dataset.seed, c.dataset.el, c.dataset.name);
            const pc = $('paint-cv');
            if (pc) {
                this.painter = bindPaint(pc);
                this.painter.setColour(this.paintCol || '#000000');
                this.painter.setSize(this.paintSize || 3);
            }
        }
    }

    drawPortrait(G) {
        const cv = $('win-body').querySelector('#portrait');
        if (!cv) return;
        const ctx = cv.getContext('2d');
        const d = dragon(G);
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, cv.width, cv.height);
        const src = dragonSheet(d.el, d.el2);
        const c = SHEETS.dragons.cell;
        const pose = d.energy < 20 ? 1 : 0;
        const bob = pose ? 0 : Math.round(Math.sin(performance.now() / 380) * 2);
        if (src) ctx.drawImage(src, pose * c, stageOf(d) * c, c, c, 0, bob, 96, 96);
        else blob(ctx, 0, 0, 96, 96, ELEMENTS[d.el]?.colour || '#8f8', 'D');
    }

    winClick(e) {
        const b = e.target.closest('[data-cmd],[data-act],canvas#portrait');
        if (!b || b.disabled) return;
        const G = this.h.G();
        if (b.id === 'portrait') { if (!this.h.cmd({ t: 'pet' })) this.audio.ui('no'); return; }
        if (b.dataset.cmd) {
            const cmd = JSON.parse(b.dataset.cmd);
            this.audio.ui('click');
            if (!this.h.cmd(cmd)) this.audio.ui('no');
            if (cmd.t === 'merge') this.mergeSel = [];
            return;
        }
        const act = b.dataset.act;
        this.audio.ui('click');
        if (act === 'enter') this.h.enter(+b.dataset.ri);
        else if (act === 'open') this.openWin(b.dataset.win);
        else if (act === 'sel') {
            const i = +b.dataset.i;
            this.mergeSel = this.mergeSel.includes(i) ? this.mergeSel.filter((x) => x !== i) : [...this.mergeSel, i].slice(-2);
            this.renderWin(G);
        } else if (act === 'tab') { this.paintTab = b.dataset.tab; this.winHtml = ''; this.renderWin(G); }
        else if (act === 'colour') { this.paintCol = b.dataset.c; this.painter?.setColour(b.dataset.c); for (const x of $('win-body').querySelectorAll('.palette button')) x.setAttribute('aria-pressed', String(x === b)); }
        else if (act === 'size') { this.paintSize = +b.dataset.s; this.painter?.setSize(+b.dataset.s); }
        else if (act === 'clear') this.painter?.clear();
        else if (act === 'settings') this.openScreen('settings');
    }

    lairHtml(G) {
        const d = dragon(G);
        const el = d.el === 'data' ? null : ELEMENTS[d.el];
        const next = DRAGON.xpNext(d.level);
        const breath = d.el2 ? `${elName(d)} breath: both ${ELEMENTS[d.el].name.toLowerCase()} and ${ELEMENTS[d.el2].name.toLowerCase()}, and stronger for it` : el ? `${el.breath}: ${el.note}` : 'Plain data breath. Feed it fragments to give it an element.';
        let h = `<div class="lair-top"><canvas id="portrait" width="96" height="96" tabindex="0" data-k="portrait" aria-label="Pet ${esc(d.name)}"></canvas><div class="stats">
            <b>${esc(d.name)}</b> <span class="dim">Lv ${d.level} ${stageName(d)}</span><br>${esc(elName(d))} dragon
            ${meter('XP', d.level >= DRAGON.maxLevel ? 100 : d.xp / next * 100, '#a060ff', d.level >= DRAGON.maxLevel ? 'Max level' : `${d.xp} / ${next}`)}
            ${meter('Full', d.hunger, '#ff9030')}${meter('Happy', d.mood, '#ff4080')}${meter('Energy', d.energy, '#ffd040')}
        </div></div>
        <p class="dim" style="margin:6px 0">${esc(breath)}</p>
        <h3>Feed</h3><div class="feed-row">`;
        for (const e of EL_IDS) {
            const n = G.frags[e] || 0;
            h += `<button class="btn" data-k="feed-${e}" data-cmd='{"t":"feed","el":"${e}"}' ${n ? '' : 'disabled'}><span><span class="chip" style="background:${ELEMENTS[e].colour}"></span>${ELEMENTS[e].file}</span><span>× ${n}</span></button>`;
        }
        h += `</div><div class="row"><button class="btn" data-k="pet" data-cmd='{"t":"pet"}' ${d.petCd > 0 ? 'disabled' : ''}>♥ Pet ${esc(d.name)}</button>`;
        h += `<button class="btn" data-k="snackopen" data-act="open" data-win="files">🍪 Snacks (${G.files.length})</button></div>`;
        const diet = EL_IDS.filter((e) => d.diet[e]).map((e) => `${ELEMENTS[e].name} ${d.diet[e]}`).join(', ');
        h += `<p class="dim">Diet so far: ${diet || 'nothing but junk files'}. ${d.level < DRAGON.hybridMin ? `After level ${DRAGON.hybridMin}, two elements fed in near-equal measure make a rare hybrid.` : 'Feed two elements evenly for a rare hybrid.'}</p>`;
        if (G.dragons.length > 1 || G.eggs.length) {
            h += `<h3>Sanctuary (${G.dragons.length + G.eggs.length}/${maxDragons(G)} on the disk)</h3><div class="cards">`;
            G.dragons.forEach((o, i) => {
                h += `<div class="card ${i === G.active ? 'sel' : ''}"><div class="grow"><b>${esc(o.name)}</b><span class="sub">Lv ${o.level} ${stageName(o)} · ${esc(elName(o))} · Full ${Math.round(o.hunger)}</span></div>
                    ${i === G.active ? '<span class="ok">Coming along</span>' : `<button class="btn small" data-k="pick-${i}" data-cmd='{"t":"pick","i":${i}}'>Take along</button>`}
                    <button class="btn small" data-k="pf-${i}" title="Feed the most plentiful fragment" ${this.bestFrag(G) ? '' : 'disabled'} data-cmd='{"t":"feed","id":${o.id},"el":"${this.bestFrag(G) || 'ember'}"}'>🍖</button></div>`;
            });
            G.eggs.forEach((e) => { h += `<div class="card"><span class="spr" style="${cellCss('items', 6, 32)}"></span><div class="grow"><b>Egg</b><span class="sub">${G.apps.incub ? `Warmth ${Math.round(e.warmth)}%` : 'Cold. Find INCUB.EXE to warm it.'}</span></div></div>`; });
            h += '</div>';
        }
        return h;
    }
    bestFrag(G) { return EL_IDS.filter((e) => G.frags[e] > 0).sort((a, b) => G.frags[b] - G.frags[a])[0] || null; }

    filesHtml(G) {
        const d = dragon(G);
        let h = `<p class="dim">Junk files pile up on the desktop. A snack fills ${esc(d.name)} a little; trashing one frees 2 KB. A dragon left hungry eats them by itself, and a sneeze can toast one.</p><div class="cards">`;
        if (!G.files.length) h += '<div class="card"><div class="grow">No files. New ones turn up every couple of minutes.</div></div>';
        for (const f of G.files) {
            h += `<div class="card"><span class="spr" style="${cellCss('icons', 10, 32)}"></span><div class="grow"><b>${esc(f)}</b></div>
                <button class="btn small" data-k="s-${esc(f)}" data-cmd='${JSON.stringify({ t: 'snack', name: f })}'>🍪 Snack</button>
                <button class="btn small" data-k="t-${esc(f)}" data-cmd='${JSON.stringify({ t: 'trash', name: f })}'>🗑 Trash</button></div>`;
        }
        h += '</div><h3>Data fragments</h3><div class="cards">';
        const any = EL_IDS.some((e) => G.frags[e]);
        if (!any) h += '<div class="card"><div class="grow">None. Fragments lie about in the folders and in chests.</div></div>';
        for (const e of EL_IDS) if (G.frags[e]) h += `<div class="card"><span class="spr" style="${cellCss('items', EL_ITEM[e], 32)}"></span><div class="grow"><b>${ELEMENTS[e].file} × ${G.frags[e]}</b><span class="sub">${ELEMENTS[e].breath}: ${ELEMENTS[e].note}</span></div></div>`;
        return h + '</div>';
    }

    fileHtml(G, f) {
        const d = dragon(G);
        return `<div class="msg-row"><span class="spr" style="${cellCss('icons', 10, 48)}"></span><p>${esc(f)}<br><span class="dim">Junk. Nobody has opened it since 1987.</span></p></div>
            <div class="row"><button class="btn" data-k="fs" data-cmd='${JSON.stringify({ t: 'snack', name: f })}'>🍪 Feed it to ${esc(d.name)}</button>
            <button class="btn" data-k="ft" data-cmd='${JSON.stringify({ t: 'trash', name: f })}'>🗑 Trash (+2 KB)</button></div>`;
    }

    controlHtml(G) {
        let h = `<p class="dim">You have <b>${G.bytes} KB</b> to spend. Hardware is permanent.${has(G, 'market') ? ' The Bitling market takes 10% off.' : ''}</p><div class="cards">`;
        for (const [k, Hw] of Object.entries(HARDWARE)) {
            const lv = G.hw[k], cost = hwCost(G, k);
            const next = Hw.levels[lv + 1];
            h += `<div class="card"><div class="grow"><b>${Hw.name}: ${Hw.levels[lv]}</b><span class="sub">${esc(Hw.text)}</span></div>
                ${next ? `<button class="btn small" data-k="hw-${k}" data-cmd='{"t":"buy","hw":"${k}"}' ${G.bytes >= cost ? '' : 'disabled'}>${next}<br>${cost} KB</button>` : '<span class="ok">Best</span>'}</div>`;
        }
        h += `</div><p class="dim">You: ${maxHp(G)} HP, ${maxMp(G)} MP. Room for ${maxDragons(G)} dragons and ${maxPlots(G)} buildings.</p>
            <div class="row"><button class="btn" data-k="settings" data-act="settings">⚙ Sound settings</button></div>`;
        return h;
    }

    castleHtml(G) {
        const free = G.folk - folkUsed(G);
        let h = `<p class="dim">Bitlings rescued: <b>${G.folk}</b> (${free} free). Plots: ${G.buildings.length}/${maxPlots(G)}. You have ${G.bytes} KB.</p><div class="cards">`;
        for (const [k, B] of Object.entries(BUILDINGS)) {
            const why = buildReason(G, k), n = has(G, k);
            h += `<div class="card"><span class="spr" style="${cellCss('kingdom', B.sprite, 40)}"></span><div class="grow"><b>${B.name}${n ? ` ×${n}` : ''}</b><span class="sub">${esc(B.text)} ${B.cost} KB, ${B.folk} Bitling${B.folk > 1 ? 's' : ''}.</span>${why ? `<span class="why">${esc(why)}</span>` : ''}</div>
                <button class="btn small" data-k="b-${k}" data-cmd='{"t":"build","type":"${k}"}' ${why ? 'disabled' : ''}>Build</button></div>`;
        }
        return h + '</div>';
    }

    incubHtml(G) {
        let h = `<p class="dim">Eggs warm a little every second the computer is on, and a lot every floor you go down in a folder. Room on the disk: ${G.dragons.length + G.eggs.length}/${maxDragons(G)}.</p><div class="cards">`;
        if (!G.eggs.length) h += `<div class="card"><div class="grow">No eggs. ${G.apps.merge ? 'Merge two grown dragons to make one.' : 'One is said to lie in C:\\GAMES.'}</div></div>`;
        G.eggs.forEach((e, i) => {
            const els = e.el.map((x) => `<span class="chip" style="background:${ELEMENTS[x].colour}"></span>${ELEMENTS[x].name}`).join(' + ');
            h += `<div class="card"><span class="spr" style="${cellCss('items', 6, 40)}"></span><div class="grow"><b>Egg</b><span class="sub">${els}</span><div class="warm"><em style="width:${pct(e.warmth)}"></em></div></div>
                ${e.warmth >= 100 ? `<button class="btn small" data-k="h-${i}" data-cmd='{"t":"hatchNow","i":${i}}' ${G.dragons.length < maxDragons(G) ? '' : 'disabled'}>Hatch</button>` : `<span>${Math.round(e.warmth)}%</span>`}</div>`;
        });
        h += '</div>';
        if (G.eggs.some((e) => e.warmth >= 100) && G.dragons.length >= maxDragons(G)) h += '<p class="why">The disk is full. A bigger hard drive (CONTROL.EXE) makes room.</p>';
        return h;
    }

    mergeHtml(G) {
        const [a, b] = this.mergeSel;
        const why = this.mergeSel.length === 2 ? mergeReason(G, a, b) : 'Pick two dragons.';
        let h = `<p class="dim">Two dragons of level ${DRAGON.breedLevel} or more can merge their data into an egg that carries both elements: a rare dragon. Costs ${DRAGON.breedCost} KB. Neither parent is lost.</p><div class="cards">`;
        G.dragons.forEach((d, i) => {
            const sel = this.mergeSel.includes(i);
            h += `<div class="card ${sel ? 'sel' : ''}"><div class="grow"><b>${esc(d.name)}</b><span class="sub">Lv ${d.level} ${stageName(d)} · ${esc(elName(d))}</span></div>
                <button class="btn small" data-k="sel-${i}" data-act="sel" data-i="${i}" aria-pressed="${sel}">${sel ? '✓ Chosen' : 'Choose'}</button></div>`;
        });
        h += `</div><p class="${why ? 'why' : 'ok'}">${why ? esc(why) : 'Ready.'}</p>
            <div class="row"><button class="btn primary" data-k="merge" ${why ? 'disabled' : ''} data-cmd='{"t":"merge","a":${a ?? -1},"b":${b ?? -1}}'>🧬 Merge</button></div>`;
        return h;
    }

    paintHtml(G) {
        const tab = this.paintTab;
        let h = `<div class="tabbar" role="tablist"><button class="btn small" role="tab" data-k="tab-d" data-act="tab" data-tab="drawings" aria-selected="${tab === 'drawings'}">Drawings (${G.drawings.length})</button>
            <button class="btn small" role="tab" data-k="tab-c" data-act="tab" data-tab="canvas" aria-selected="${tab === 'canvas'}">Your canvas</button></div>`;
        if (tab === 'drawings') {
            if (!G.drawings.length) h += `<p class="dim">Nothing yet. Leave ${esc(dragon(G).name)} alone with PAINT.EXE for a few hours (close the game and come back) and see what it makes.</p>`;
            h += '<div class="drawings">';
            [...G.drawings].reverse().forEach((dr) => {
                const who = G.dragons.find((x) => x.id === dr.by);
                h += `<figure><canvas width="320" height="240" data-seed="${dr.seed}" data-el="${dr.el || 'data'}" data-name="${esc(who?.name || '')}"></canvas><figcaption>by ${esc(who?.name || 'a dragon')}</figcaption></figure>`;
            });
            h += '</div>';
        } else {
            h += `<canvas id="paint-cv" width="320" height="240" aria-label="Your painting"></canvas><div class="palette">`;
            h += EGA_CSS.map((c) => `<button data-act="colour" data-c="${c}" style="background:${c}" aria-label="Colour ${c}" aria-pressed="${(this.paintCol || '#000000') === c}"></button>`).join('');
            h += `</div><div class="row"><button class="btn small" data-act="size" data-s="3">Thin</button><button class="btn small" data-act="size" data-s="9">Thick</button><button class="btn small" data-act="clear">Clear</button></div>`;
        }
        return h;
    }

    regionHtml(G, ri) {
        const R = REGIONS[ri], st = G.regions[ri];
        const why = gateReason(G, ri);
        const d = dragon(G);
        const boss = st.beaten ? BOSSES[R.boss].name : '???';
        const foes = R.enemies.map((e) => ENEMIES[e].name).join(', ');
        let h = `<div class="msg-row"><span class="spr" style="${cellCss('icons', REGION_ICON[ri], 48)}"></span><p><b>${esc(R.name)}</b><br><span class="dim">${esc(R.blurb)}</span></p></div>
            <table><tr><td>Floors</td><td>${R.floors}</td></tr><tr><td>Lives here</td><td>${esc(foes)}</td></tr><tr><td>At the bottom</td><td>${esc(boss)}${st.beaten ? ` ★ beaten ${st.beaten}×` : ''}</td></tr>
            <tr><td>Deepest</td><td>${st.visits ? `floor ${Math.min(R.floors, st.best + 1)}` : 'never visited'}</td></tr></table>`;
        if (why) h += `<p class="why">🔒 ${esc(why)}</p>`;
        else {
            if (d.hunger < 20) h += `<p class="why">${esc(d.name)} is hungry: it bites less and won't breathe below 5. Feed it first?</p>`;
            h += `<p>${esc(d.name)} comes along. Climb the ladder (⬆) to come back with everything you found.</p>`;
        }
        return h;
    }

    // ------------------------------------------------------------------ the dungeon HUD
    dunHud(G) {
        const D = G.D, r = G.run;
        if (!D || !r) return;
        const R = REGIONS[D.ri], d = dragon(G), u = G.user;
        $('dun-where').textContent = `${R.path} · ${D.last ? 'the bottom' : `floor ${D.floor + 1}/${R.floors}`}`;
        $('dun-kb').textContent = `+${r.bytes} KB`;
        const fr = EL_IDS.filter((e) => r.frags[e]).map((e) => `<i style="color:${ELEMENTS[e].colour}">◆${r.frags[e]}</i>`).join('');
        if ($('dun-frags').innerHTML !== fr) $('dun-frags').innerHTML = fr;
        const cost = d.el === 'void' || d.el2 === 'void' ? DRAGON.voidCost : DRAGON.breathCost;
        const bars = [['hp', u.hp, maxHp(G)], ['mp', u.mp, maxMp(G)], ['en', d.energy, 100], ['fd', d.hunger, 100]];
        for (const [k, v, m] of bars) {
            $('b-' + k).style.width = pct(v / m * 100);
            $('t-' + k).textContent = k === 'en' ? (v >= cost ? 'ready' : `${Math.floor(v)}/${cost}`) : k === 'fd' ? `${Math.round(v)}` : `${Math.max(0, Math.round(v))}/${m}`;
        }
        const canBreathe = d.energy >= cost && d.hunger >= 5;
        $('btn-breath').disabled = !canBreathe;
        $('btn-breath').classList.toggle('lit', canBreathe);
        const it = D.items.find((x) => x.x === D.x && x.y === D.y);
        $('btn-leave').disabled = !(it && it.kind === 'up');
        $('btn-leave').classList.toggle('lit', !!(it && it.kind === 'up'));
        // spells: one button each, numbered by their key
        let sh = '';
        SPELL_ORDER.forEach((s, i) => {
            if (!G.spells[s]) return;
            sh += `<button class="dbtn spell" data-dc="cast" data-spell="${s}" ${u.mp >= SPELLS[s].mp ? '' : 'disabled'} aria-label="${SPELLS[s].name} (${i + 1})">${s.toUpperCase()}<small>${i + 1}·${SPELLS[s].mp}</small></button>`;
        });
        if ($('spells').dataset.h !== sh) { $('spells').innerHTML = sh; $('spells').dataset.h = sh; }
    }

    log(text) {
        const el = document.createElement('div');
        el.textContent = text;
        $('dun-log').appendChild(el);
        while ($('dun-log').children.length > 3) $('dun-log').firstChild.remove();
        setTimeout(() => el.remove(), 4000);
    }

    /** Words for what just happened in a dungeon. */
    dunEvents(G, events) {
        const name = (id) => {
            const f = G.D?.foes.find((x) => x.id === id);
            return f ? (f.boss ? BOSSES[f.type].name : 'the ' + ENEMIES[f.type].name) : 'it';
        };
        const d = dragon(G);
        for (const e of events) {
            switch (e.type) {
                case 'hit': if (e.src === 'you') this.log(`You hit ${name(e.id)} for ${e.amount}.`); else if (e.src === 'bite') this.log(`${d.name} bites ${name(e.id)}: ${e.amount}.`); break;
                case 'kill': this.log(`The ${ENEMIES[e.foe].name} breaks up into ${e.bytes} KB.`); break;
                case 'bossDown': this.log(`${BOSSES[e.foe].name} is deleted! An exit opens.`); break;
                case 'hurt': this.log(`The ${ENEMIES[e.foe]?.name || BOSSES[e.foe]?.name} hits you for ${e.amount}.`); break;
                case 'miss': this.log(`${name(e.id)} dodges.`); break;
                case 'breath': this.log(e.n ? `${d.name} breathes ${elName(d).toLowerCase()}!` : `${d.name} breathes at nothing.`); break;
                case 'refuse': this.log(`${d.name} is too hungry to breathe.`); break;
                case 'pickup': case 'spell': case 'app': case 'floppy': this.log(`Found ${e.text}.`); this.toast(`Found ${e.text}`); break;
                case 'chest': this.log(`A chest: ${e.text}.`); break;
                case 'rescue': this.log(`You free a Bitling! (${e.folk} rescued)`); this.toast('🧚 A Bitling is free and heads for your desktop'); break;
                case 'egg': if (!e.merged) { this.log('An egg!'); this.toast('🥚 You found a dragon egg'); } break;
                case 'stairs': this.log(`Down to floor ${e.floor + 1}.`); break;
                case 'boss': this.log(`${e.name} wakes up!`); break;
                case 'bossWind': this.log(`${name(e.id)} winds up…`); break;
                case 'eaten': this.log(`It gobbles a ${ELEMENTS[e.el].file}!`); break;
                case 'sneeze': if (e.dungeon) this.log(`${d.name} sneezes!`); break;
                case 'bump': this.log('Bonk.'); break;
                case 'levelup': this.toast(`⬆ ${G.dragons.find((x) => x.id === e.id)?.name} reached level ${e.level}${e.grew ? ` and grew into a ${e.stage}!` : ''}`); break;
                default: break;
            }
        }
    }

    showEnding(G) {
        const d = dragon(G);
        $('end-text').innerHTML = ENDING_TEXT.map((t) => `<p>${esc(t)}</p>`).join('') +
            `<p class="dim">${esc(d.name)}, Lv ${d.level} ${stageName(d)}. ${G.stats.runs} trips into the folders, ${G.stats.kills} monsters deleted, ${G.stats.crashes} crashes, ${G.folk} Bitlings freed, ${G.stats.eaten} files eaten.</p>
            <p>The computer is still on. The dragons are still hungry. Keep playing as long as you like.</p>`;
        this.openScreen('ending');
    }
}
