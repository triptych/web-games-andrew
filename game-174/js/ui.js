// The DOM layer: the HUD, the stop screen (map, roads, supplies, garage, jobs, radio), the radio with Ivy's
// face and subtitles, toasts, settings and the end. Reads the sim; changes it only through onAct(cmd), which
// main.js hands to the sim's act().

import { VERSION, UPGRADES, PRICE, WORLD } from './config.js';
import {
    node, isHaven, roadsFrom, pathTo, goal, buyable, chapterDef, chapterPlace, price,
    maxFuel, maxHull, maxAmmo, capacity, upgradeCost, lvl, closeEnding,
} from './sim/game.js';
import { LINES, TALKS, CARGO, BARK_GAP, plain } from './sim/data/story.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const km = (m) => (m / 1000).toFixed(1) + ' km';
const BIOME_NAME = { ruins: 'ruined city', coast: 'coast road', forest: 'forest', desert: 'desert', wastes: 'dead fields', choir: 'the Choir' };
const BIOME_COL = { ruins: '#a99f94', coast: '#6fa9c6', forest: '#6f9c6a', desert: '#d6a86a', wastes: '#9d8f6c', choir: '#6fc6c0' };
const KIND_NAME = { haven: 'Haven', town: 'Town', choir: 'The machine city' };
const WORRY = /\[(worried|urgent|panicked|gasps|shouting|nervous|crying|trembling voice|sighs)\]/;
const GUN_NEXT = { auto: 'guard', guard: 'off', off: 'auto' };
/** Litres a road takes at an ordinary pace. */
export const fuelFor = (len) => Math.round(len / 40 * 0.7);

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, onAct, onTravel }) {
        this.audio = audio;
        this.settings = settings;
        this.onAct = onAct;
        this.onTravel = onTravel;
        this.stack = [];
        this.touchOn = false;
        this.tab = 'roads';
        this.sel = -1;                     // the node the selected road leads to
        this.route = null;                 // a tapped faraway node: the path drawn on the map
        this.radioQ = [];
        this.radioOn = null;
        this.lastBark = -1e9;
        this.log = [];
        this.hudCache = {};
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it when it lifts.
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
        const ids = { sfx: 'set-sfx', music: 'set-music', voice: 'set-voice', subs: 'set-subs', quality: 'set-quality', grain: 'set-grain', touch: 'set-touch', camera: 'set-camera' };
        for (const [k, id] of Object.entries(ids)) {
            const el = $(id);
            el.value = settings[k];
            el.addEventListener('change', () => {
                settings[k] = el.type === 'range' ? +el.value : el.value;
                onSettings(settings);
            });
            if (el.type === 'range') el.addEventListener('input', () => { settings[k] = +el.value; onSettings(settings); });
        }
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved run deleted.'); });

        // the stop screen
        for (const t of document.querySelectorAll('#stop .tab')) {
            t.addEventListener('click', () => { audio.ui('click'); this.tab = t.dataset.tab; this.renderStop(this.G); });
        }
        $('stop-body').addEventListener('click', (e) => {
            const r = e.target.closest('[data-to]');
            if (r) { audio.ui('click'); this.select(+r.dataset.to); return; }
            const b = e.target.closest('[data-cmd]');
            if (!b || b.disabled) return;
            const cmd = JSON.parse(b.dataset.cmd);
            if (!this.onAct(cmd)) audio.ui('no');
        });
        $('stop-go').addEventListener('click', () => this.go());
        const map = $('map');
        map.addEventListener('click', (e) => this.mapTap(e));
        new ResizeObserver(() => { if (this.G && !$('stop').hidden) this.drawMap(this.G, performance.now() / 1000); }).observe(map);
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        this.focusFirst(id);
        document.body.classList.toggle('at-stop', this.stack.includes('stop'));
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
        document.body.classList.toggle('at-stop', this.stack.includes('stop'));
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    closeAll() { for (const id of [...this.stack]) this.closeScreen(id); }

    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) {
        const pref = id === 'stop' ? $('stop-go') : null;
        (pref && !pref.disabled ? pref : this.buttons(id)[0])?.focus({ preventScroll: true });
    }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    // ------------------------------------------------------------------ HUD
    showHud(on) {
        $('hud').hidden = !on;
        this.setTouch(this.touchOn, on);
    }
    setTouch(on, playing = !$('hud').hidden) {
        this.touchOn = on;
        $('touch').hidden = !(on && playing);
        $('btn-gun-desk').hidden = on || !playing;
        document.body.classList.toggle('playing-touch', on && playing);
    }
    _set(key, el, prop, val) {
        if (this.hudCache[key] === val) return;
        this.hudCache[key] = val;
        el[prop] = val;
    }
    gauge(id, frac, text, low) {
        const el = $(id);
        const bar = el.querySelector('.bar i');
        if (bar) this._set(id + 'w', bar.style, 'width', Math.max(0, Math.min(100, frac * 100)).toFixed(1) + '%');
        this._set(id + 't', el.querySelector('b'), 'textContent', text);
        el.classList.toggle('low', low);
    }
    hud(G) {
        const D = G.drive;
        this.gauge('g-fuel', G.fuel / maxFuel(G), Math.ceil(G.fuel) + 'L', G.fuel < maxFuel(G) * 0.2);
        this.gauge('g-hull', G.hull / maxHull(G), Math.ceil(G.hull) + '', G.hull < maxHull(G) * 0.3);
        this.gauge('g-ammo', 1, G.ammo + '', G.ammo < maxAmmo(G) * 0.15);
        this.gauge('g-scrap', 1, G.scrap + '', false);
        const h = ((G.hour % 24) + 24) % 24;
        this._set('clock', $('hud-clock'), 'textContent', String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0'));
        if (D) {
            this._set('to', $('leg-to'), 'textContent', '→ ' + node(G, D.to).name);
            this._set('legw', $('hud-leg').querySelector('.bar i').style, 'width', Math.min(100, D.car.s / D.len * 100).toFixed(1) + '%');
            const left = D.final && D.wall ? Math.max(0, D.wall - D.car.s) : Math.max(0, D.len - D.car.s);
            this._set('left', $('leg-left'), 'textContent', km(left));
            this._set('spd', $('hud-speed').querySelector('b'), 'textContent', String(Math.round(D.car.v * 3.6)));
            this.gun(D.gun);
        }
        const cargo = G.cargo.map((c) => `<div class="crate${c.main ? ' main' : ''}">${CARGO[c.kind].icon} ${esc(c.label)}${CARGO[c.kind].fragile ? ` ${Math.round(c.cond)}%` : ''}</div>`).join('');
        this._set('cargo', $('hud-cargo'), 'innerHTML', cargo);
    }
    gun(mode) {
        if (this.hudCache.gun === mode) return;
        this.hudCache.gun = mode;
        const label = mode.toUpperCase();
        for (const el of [$('btn-gun'), $('btn-gun-desk')]) {
            el.classList.remove('auto', 'guard', 'off');
            el.classList.add(mode);
        }
        $('btn-gun').textContent = label;
        $('btn-gun-desk').querySelector('b').textContent = label;
    }
    nextGun(mode) { return GUN_NEXT[mode] || 'auto'; }

    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
        setTimeout(() => el.remove(), 2700);
    }

    // ------------------------------------------------------------------ the radio
    /** Queue a line. Story lines always play; barks only on a quiet radio, and not too often. */
    radio(id, { bark = false, force = false, now = performance.now() / 1000 } = {}) {
        const L = LINES[id];
        if (!L) return;
        // off the Lighthouse, Ivy can't get through: the tuner holds her and raises the alert (CANTOR just breaks in)
        if (L.who !== 'cantor' && this.tuner?.away) { this.tuner.hold(id, bark); return; }
        if (bark && !force) {
            if (this.radioOn || this.radioQ.length || now - this.lastBark < BARK_GAP) return;
            this.lastBark = now;
        }
        this.radioQ.push(id);
        this.audio.preload([id]);
        if (!this.radioOn) this._nextLine();
    }
    clearRadio() {
        this.radioQ.length = 0;
        clearTimeout(this.radioTimer);
        this.radioOn = null;
        this.audio.hush();
        $('radio').hidden = true;
    }
    /** Tuned away mid-sentence: Ivy's line on air and her queued ones come back off the air, to be held. */
    takeBack() {
        const out = [];
        if (this.radioOn && LINES[this.radioOn.id]?.who !== 'cantor') {
            out.push(this.radioOn.id);
            clearTimeout(this.radioTimer);
            this.radioOn = null;
            this.audio.hush();
            $('radio').hidden = true;
        }
        this.radioQ = this.radioQ.filter((id) => (LINES[id]?.who === 'cantor' ? true : (out.push(id), false)));
        if (!this.radioOn && this.radioQ.length) this._nextLine();
        return out;
    }
    async _nextLine() {
        const id = this.radioQ.shift();
        if (!id) { this.radioOn = null; $('radio').hidden = true; return; }
        const L = LINES[id];
        const tok = this.radioOn = { id };
        const text = plain(L.text);
        const cantor = L.who === 'cantor';
        this.tuner?.interrupt();
        const el = $('radio');
        el.classList.remove('station');
        el.classList.toggle('cantor', cantor);
        $('radio-who').textContent = cantor ? 'CANTOR' : 'Ivy · Lighthouse';
        $('radio-face').src = cantor ? '' : `art/${this.face(id, L.text)}-192.webp`;
        $('radio-text').textContent = this.settings.subs === 'off' ? '' : text;
        $('radio-text').hidden = this.settings.subs === 'off';
        el.hidden = false;
        el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
        this.log.push({ who: cantor ? 'CANTOR' : 'IVY', text });
        if (this.log.length > 12) this.log.shift();
        if (this.radioQ[0]) this.audio.preload([this.radioQ[0]]);
        const dur = await this.audio.say(id, L.who);
        if (this.radioOn !== tok) return;
        const hold = dur ? dur + 0.5 : 1.6 + text.length * 0.055;
        this.radioTimer = setTimeout(() => { if (this.radioOn === tok) this._nextLine(); }, hold * 1000);
    }
    /** A line from another station in the radio box (null to clear it). Ivy and CANTOR always win the box. */
    stationLine(st, text) {
        const el = $('radio');
        if (this.radioOn) return;
        if (!st) { if (el.classList.contains('station')) { el.hidden = true; el.classList.remove('station'); } return; }
        el.classList.add('station');
        el.classList.toggle('cantor', !!st.cantor);
        $('radio-who').textContent = st.who ? `${st.freq} · ${st.who}` : `${st.freq} · ${st.name}`;
        $('radio-face').src = '';
        $('radio-text').textContent = this.settings.subs === 'off' ? '' : text;
        $('radio-text').hidden = this.settings.subs === 'off';
        el.hidden = false;
        el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    }
    /** Which picture of Ivy: held by the machine in the last chapter, worried when the line is. */
    face(id, text) {
        if (/^c6_ivy|^c6_final/.test(id)) return 'ivy-captive';
        if (WORRY.test(text) || /^stranded|^low_|^no_ammo|^horde|^wraith|^drone|^brute/.test(id)) return 'ivy-worried';
        return 'ivy';
    }

    // ------------------------------------------------------------------ the stop
    openStop(G) {
        this.G = G;
        this.route = null;
        const roads = roadsFrom(G);
        const g = goal(G);
        const p = g >= 0 && g !== G.at ? pathTo(G, g) : null;
        this.sel = p ? p.path[1] : (roads[0]?.to ?? -1);
        this.tab = G.talk >= 0 && isHaven(G) ? 'radio' : 'roads';
        this.renderStop(G);
        this.openScreen('stop');
    }

    select(to) {
        const G = this.G;
        const roads = roadsFrom(G);
        if (roads.some((r) => r.to === to)) { this.sel = to; this.route = null; }
        else {
            // a faraway place: draw the way there, and pick the first road of it
            const p = pathTo(G, to);
            if (!p) { this.toast('No open road goes there yet.'); return; }
            this.route = p.path;
            this.sel = p.path[1];
        }
        this.renderStop(G);
    }

    go() {
        const G = this.G;
        if (this.sel < 0) { this.audio.ui('no'); return; }
        const r = roadsFrom(G).find((x) => x.to === this.sel);
        if (!r) return;
        if (G.fuel < fuelFor(r.len) * 0.75 && !this.warned) {
            this.warned = true;
            this.toast(`That road needs about ${fuelFor(r.len)} L. Drive anyway?`);
            setTimeout(() => { this.warned = false; }, 4000);
            this.audio.ui('no');
            return;
        }
        this.warned = false;
        this.onTravel(this.sel);
    }

    goalText(G) {
        const ch = chapterDef(G);
        if (!ch || !G.job) return '';
        const pl = chapterPlace(G);
        const name = (id) => esc(node(G, id).name);
        let s;
        if (G.job.stage === 'pickup') s = `Pick up <b>${esc(ch.label)}</b> at <b>${name(pl.from)}</b>, then take it to <b>${name(pl.to)}</b>.`;
        else if (G.job.stage === 'carry') s = `Carry <b>${esc(ch.label)}</b> to <b>${name(pl.to)}</b>.`;
        else s = `Drive into <b>${name(pl.to)}</b> and bring Ivy home.`;
        const g = goal(G);
        const p = g >= 0 && g !== G.at ? pathTo(G, g) : null;
        return `<div class="kicker">Chapter ${ch.id} · ${esc(ch.title)}</div>${s}${p ? ` <span class="kicker">${km(p.len)} by road</span>` : ''}`;
    }

    renderStop(G) {
        if (!G) return;
        this.G = G;
        const n = node(G);
        $('stop-kind').textContent = KIND_NAME[n.kind] + (n.lab ? ' · the lab' : n.ward ? ' · plague ward' : '');
        $('stop-name').textContent = n.name;
        const low = (v, m) => (v < m * 0.25 ? ' class="low"' : '');
        $('stop-res').innerHTML = `fuel <b${low(G.fuel, maxFuel(G))}>${Math.floor(G.fuel)}/${maxFuel(G)}</b> L<br>`
            + `hull <b${low(G.hull, maxHull(G))}>${Math.ceil(G.hull)}/${maxHull(G)}</b><br>`
            + `ammo <b${low(G.ammo, maxAmmo(G))}>${G.ammo}/${maxAmmo(G)}</b><br>scrap <b>${G.scrap}</b>`;
        $('stop-goal').innerHTML = this.goalText(G);
        for (const t of document.querySelectorAll('#stop .tab')) {
            t.classList.toggle('on', t.dataset.tab === this.tab);
            t.setAttribute('aria-selected', t.dataset.tab === this.tab);
        }
        document.querySelector('#stop .tab .dot').hidden = !(G.talk >= 0 && isHaven(G));
        const body = $('stop-body');
        const f = this['tab_' + this.tab];
        body.innerHTML = f.call(this, G);
        const r = roadsFrom(G).find((x) => x.to === this.sel);
        const go = $('stop-go');
        go.disabled = !r;
        go.textContent = r ? `Drive to ${node(G, r.to).name}` : 'Drive';
        this.drawMap(G, performance.now() / 1000);
    }

    tab_roads(G) {
        const g = goal(G);
        const onWay = new Set(g >= 0 && g !== G.at ? pathTo(G, g)?.path || [] : []);
        const drops = new Set(G.cargo.map((c) => c.to));
        const rows = roadsFrom(G).map((r) => {
            const to = node(G, r.to);
            const pips = '▮'.repeat(Math.max(1, Math.ceil(r.danger * 5))) + '▯'.repeat(5 - Math.max(1, Math.ceil(r.danger * 5)));
            const tags = [onWay.has(r.to) ? 'on the way' : '', drops.has(r.to) ? 'drop-off' : '', to.kind === 'haven' ? 'haven' : ''].filter(Boolean).join(' · ');
            const need = fuelFor(r.len);
            return `<button class="item road${r.to === this.sel ? ' sel' : ''}" data-to="${r.to}">
                <span class="what"><b>${esc(to.name)}</b>
                <small><span class="biome" style="color:${BIOME_COL[r.biome]}">${BIOME_NAME[r.biome]}</span> ${km(r.len)} · ~${need} L${need > G.fuel ? ' <span style="color:var(--bad)">(not enough fuel)</span>' : ''}</small>
                ${tags ? `<span class="tag">${tags}</span>` : ''}</span>
                <span class="side">danger<br><span class="pips">${pips}</span></span></button>`;
        });
        const sealed = G.world.adj[G.at].map((e) => G.world.edges[e]).filter((E) => E.locked && !G.choirOpen);
        if (sealed.length) rows.push(`<div class="item"><div class="what"><b>The Choir</b><small>The road is sealed. Not yet.</small></div></div>`);
        return rows.join('') + `<p class="empty">Tap a place on the map to plan a longer way.</p>`;
    }

    tab_supply(G) {
        if (n(G).kind === 'choir') return '<p class="empty">Nothing here but the singing.</p>';
        const haven = isHaven(G);
        const rows = [];
        const row = (what, label, now, max, unit, step, note) => {
            const b = buyable(G, what);
            const p = price(G, what);
            const s = Math.min(step, b.n);
            rows.push(`<div class="item"><div class="what"><b>${label}</b><small>${now}/${max} ${unit} · ${p} scrap each${note ? ' · ' + note : ''}</small></div>
                <div class="btns"><button class="btn small" ${s ? '' : 'disabled'} data-cmd='{"t":"buy","what":"${what}","n":${s}}'>+${s || step}</button>
                <button class="btn small" ${b.n ? '' : 'disabled'} data-cmd='{"t":"buy","what":"${what}"}'>${b.n ? `Fill · ${b.cost}` : 'Fill'}</button></div></div>`);
        };
        row('fuel', 'Fuel', Math.floor(G.fuel), maxFuel(G), 'L', 20, haven ? '' : `they can spare ${Math.floor(G.townFuel)} L`);
        row('repair', haven ? 'Repairs' : 'Patch-up', Math.ceil(G.hull), maxHull(G), 'hull', 20, haven ? '' : `only to ${Math.round(PRICE.townRepairTo * 100)}%`);
        if (haven) row('ammo', 'Ammunition', G.ammo, maxAmmo(G), 'rounds', 30, '');
        else rows.push('<p class="empty">No armoury in a town. Ammunition is sold at havens.</p>');
        return rows.join('');
    }

    tab_garage(G) {
        if (!isHaven(G)) return '<p class="empty">No garage here. Havens can fit upgrades.</p>';
        return Object.entries(UPGRADES).map(([k, U]) => {
            const L = lvl(G, k), cost = upgradeCost(G, k);
            const pips = '●'.repeat(L) + '○'.repeat(U.max - L);
            const btn = cost == null ? '<button class="btn small" disabled>Max</button>'
                : `<button class="btn small" ${cost > G.scrap ? 'disabled' : ''} data-cmd='{"t":"upgrade","key":"${k}"}'>${cost} scrap</button>`;
            return `<div class="item"><div class="what"><b>${U.name} <span class="pips">${pips}</span></b><small>${U.desc}</small></div>${btn}</div>`;
        }).join('');
    }

    tab_jobs(G) {
        const out = [];
        const side = G.cargo.filter((c) => !c.main).length;
        out.push(`<div class="kicker">In the car · ${side}/${capacity(G)} spare slots used</div>`);
        if (!G.cargo.length) out.push('<p class="empty">Nothing aboard.</p>');
        G.cargo.forEach((c, i) => {
            const p = pathTo(G, c.to);
            out.push(`<div class="item"><div class="what"><b>${CARGO[c.kind].icon} ${esc(c.label)}${c.main ? ' <span class="tag">main job</span>' : ''}</b>
                <small>to ${esc(node(G, c.to).name)}${p ? ' · ' + km(p.len) : ''} · pays ${c.reward}${CARGO[c.kind].fragile ? ` · fragile, ${Math.round(c.cond)}%` : ''}</small></div>
                ${c.main ? '' : `<button class="btn small" data-cmd='{"t":"drop","i":${i}}'>Leave</button>`}</div>`);
        });
        if (isHaven(G)) {
            out.push('<div class="kicker" style="margin-top:14px">Asked of you here</div>');
            if (!G.offers.length) out.push('<p class="empty">No one else needs anything carried.</p>');
            G.offers.forEach((o, i) => {
                const C = CARGO[o.kind];
                out.push(`<div class="item"><div class="what"><b>${C.icon} ${C.name}</b><small>to ${esc(node(G, o.to).name)} · ${km(o.len)} · pays ${o.reward}${C.fragile ? ' · fragile' : ''}</small></div>
                    <button class="btn small" ${side >= capacity(G) ? 'disabled' : ''} data-cmd='{"t":"accept","i":${i}}'>Take</button></div>`);
            });
        }
        return out.join('');
    }

    tab_radio(G) {
        const out = [];
        if (G.talk >= 0 && isHaven(G)) {
            const T = TALKS[G.talk];
            out.push(`<div class="talk"><img src="art/ivy-192.webp" alt="Ivy"><div><div class="kicker">Late on the radio</div>
                <p class="quote">“${esc(plain(LINES[T.id + '_q'].text))}”</p>
                <div class="opts"><button class="btn small" data-cmd='{"t":"talk","warm":true}'>${esc(T.warm)}</button>
                <button class="btn small" data-cmd='{"t":"talk","warm":false}'>${esc(T.cool)}</button></div></div></div>`);
        } else {
            out.push(`<p class="empty">${isHaven(G) ? 'The radio hums. Ivy is listening.' : 'Ivy only calls late from a haven. Here she is busy with the maps.'}</p>`);
        }
        if (this.log.length) out.push('<div class="log">' + this.log.slice().reverse().map((l) => `<p><b>${l.who}</b>${esc(l.text)}</p>`).join('') + '</div>');
        return out.join('');
    }

    // ------------------------------------------------------------------ the map
    /** Fit the places (not the empty margins of the country) into the canvas. */
    mapFit(G, cw, ch) {
        const N = G.world.nodes;
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const n of N) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
        const padX = 34, padY = 26;
        const s = Math.min((cw - padX * 2) / Math.max(1, x1 - x0), (ch - padY * 2 - 8) / Math.max(1, y1 - y0));
        return { s, ox: (cw - (x1 - x0) * s) / 2 - x0 * s, oy: (ch - (y1 - y0) * s) / 2 - y0 * s + 6 };
    }

    drawMap(G, time) {
        const cv = $('map');
        const r = cv.getBoundingClientRect();
        if (r.width < 10) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const cw = Math.round(r.width), ch = Math.round(r.height);
        if (cv.width !== cw * dpr || cv.height !== ch * dpr) { cv.width = cw * dpr; cv.height = ch * dpr; }
        const c = cv.getContext('2d');
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.fillStyle = '#0c1014';
        c.fillRect(0, 0, cw, ch);
        const W = G.world, f = this.mapFit(G, cw, ch);
        const P = (nd) => [f.ox + nd.x * f.s, f.oy + nd.y * f.s];
        // a faint grid, like a folded paper map
        c.strokeStyle = 'rgba(255,255,255,0.04)';
        c.lineWidth = 1;
        for (let x = 0; x <= WORLD.w; x += 50) { const X = f.ox + x * f.s; c.beginPath(); c.moveTo(X, 0); c.lineTo(X, ch); c.stroke(); }
        for (let y = 0; y <= WORLD.h; y += 50) { const Y = f.oy + y * f.s; c.beginPath(); c.moveTo(0, Y); c.lineTo(cw, Y); c.stroke(); }
        const g = goal(G);
        const gp = g >= 0 && g !== G.at ? pathTo(G, g) : null;
        const onPath = (path, a, b) => path && path.some((v, i) => i && ((path[i - 1] === a && v === b) || (path[i - 1] === b && v === a)));
        // roads
        for (const E of W.edges) {
            const [x1, y1] = P(W.nodes[E.a]), [x2, y2] = P(W.nodes[E.b]);
            const sealed = E.locked && !G.choirOpen;
            c.setLineDash(sealed ? [3, 4] : []);
            c.strokeStyle = sealed ? 'rgba(111,198,192,0.35)' : BIOME_COL[E.biome];
            c.globalAlpha = sealed ? 1 : 0.35 + E.danger * 0.3;
            c.lineWidth = 2 + E.danger * 2;
            c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
        }
        c.globalAlpha = 1;
        c.setLineDash([]);
        // the way to the goal, a tapped route, and the chosen road
        const trace = (path, col, w, dash = []) => {
            if (!path) return;
            c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash);
            c.beginPath();
            path.forEach((id, i) => { const [x, y] = P(W.nodes[id]); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
            c.stroke();
            c.setLineDash([]);
        };
        trace(gp?.path, 'rgba(240,179,90,0.45)', 2, [6, 5]);
        trace(this.route, 'rgba(255,255,255,0.5)', 2, [2, 4]);
        if (this.sel >= 0) trace([G.at, this.sel], '#f0b35a', 4);
        // places
        const drops = new Set(G.cargo.map((x) => x.to));
        c.font = '11px ui-monospace, Menlo, Consolas, monospace';
        c.textAlign = 'center';
        for (const nd of W.nodes) {
            const [x, y] = P(nd);
            if (nd.kind === 'haven') {
                const fl = 0.8 + Math.sin(time * 5 + nd.id) * 0.2;
                c.fillStyle = `rgba(255,170,70,${0.18 * fl})`;
                c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill();
                c.fillStyle = '#ffb45a';
                c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
            } else if (nd.kind === 'choir') {
                c.fillStyle = G.choirOpen ? '#6fc6c0' : 'rgba(111,198,192,0.5)';
                c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x + 7, y); c.lineTo(x, y + 8); c.lineTo(x - 7, y); c.fill();
            } else {
                c.fillStyle = nd.city ? '#c9c0b4' : '#8d8a82';
                c.fillRect(x - 4, y - 4, 8, 8);
            }
            if (drops.has(nd.id)) { c.strokeStyle = '#e6edf0'; c.lineWidth = 1.5; c.strokeRect(x - 7, y - 7, 14, 14); }
            if (nd.id === g) {
                const pr = 10 + (time * 8) % 8;
                c.strokeStyle = `rgba(240,179,90,${1 - ((time * 8) % 8) / 8})`; c.lineWidth = 2;
                c.beginPath(); c.arc(x, y, pr, 0, 7); c.stroke();
            }
            if (nd.id === G.at) {
                c.strokeStyle = '#fff'; c.lineWidth = 2;
                c.beginPath(); c.arc(x, y, 9, 0, 7); c.stroke();
            }
            const label = nd.id === G.at || nd.id === g || nd.id === this.sel || nd.kind !== 'town' || drops.has(nd.id);
            if (label) {
                c.fillStyle = nd.id === G.at ? '#fff' : nd.id === this.sel ? '#f0b35a' : 'rgba(220,226,224,0.75)';
                c.fillText(nd.name, x, y - 12);
            }
        }
    }

    mapTap(e) {
        const G = this.G;
        if (!G) return;
        const cv = $('map');
        const r = cv.getBoundingClientRect();
        const f = this.mapFit(G, r.width, r.height);
        const mx = e.clientX - r.left, my = e.clientY - r.top;
        let best = -1, bd = 28;
        for (const nd of G.world.nodes) {
            const d = Math.hypot(f.ox + nd.x * f.s - mx, f.oy + nd.y * f.s - my);
            if (d < bd && nd.id !== G.at) { bd = d; best = nd.id; }
        }
        if (best < 0) return;
        this.audio.ui('click');
        this.tab = 'roads';
        this.select(best);
    }

    // ------------------------------------------------------------------ the end
    showOver(G) {
        const close = closeEnding(G);
        $('over-face').src = 'art/ivy-384.webp';
        $('over-title').textContent = close ? 'Dawn, together' : 'Dawn';
        $('over-text').innerHTML = (close
            ? ['The singing stopped. Ivy climbed into the passenger seat and put her feet on the dash.', 'You drove home with the windows down, and neither of you said much. You did not need to.']
            : ['The singing stopped. Ivy climbed into the passenger seat, and the havens lit their fires along the road home.', 'Somebody kept a light on. It was you.']).map((p) => `<p>${esc(p)}</p>`).join('');
        const S = G.stats;
        const rows = [
            ['Delivered', S.delivered], ['Distance', km(S.metres)], ['Shots', S.shots], ['The dead put down', S.kills],
            ['Tows', S.rescues], ['Scrap earned', S.scrap], ['Long talks', `${G.warm} warm of ${G.talksDone.length}`],
        ];
        $('over-stats').innerHTML = rows.map(([a, b]) => `<tr><td>${a}</td><td>${esc(b)}</td></tr>`).join('');
        this.openScreen('over');
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        const now = performance.now() / 1000;
        let restop = false;
        for (const e of events) {
            switch (e.type) {
                case 'story': for (const id of e.lines) this.radio(id, { now }); break;
                case 'radio': this.radio(e.id, { now }); break;
                case 'bark': this.radio(e.id, { bark: true, now }); break;
                case 'deliver': this.toast(`Delivered ${CARGO[e.kind].name.toLowerCase()} · +${e.pay} scrap`); restop = true; break;
                case 'stranded': this.toast(e.cause === 'fuel' ? `Out of fuel. Towed back · −${e.loss} scrap` : `Wrecked. Towed back · −${e.loss} scrap`); break;
                case 'charity': this.toast('The haven patched you up for free.'); break;
                case 'chapter': this.toast(`Chapter ${e.n} · ${e.title}`); break;
                case 'jam': this.toast(`Ivy jams the Choir from inside · it will be thinner next time`); break;
                case 'upgrade': this.toast(`${UPGRADES[e.key].name} → level ${e.level}`); restop = true; break;
                case 'buy': case 'accept': case 'drop': case 'load': case 'talk': restop = true; break;
                case 'gunmode': this.gun(e.mode); break;
            }
        }
        if (restop && !$('stop').hidden) this.renderStop(G);
    }
}

const n = (G) => node(G);
