// The DOM layer: the purse, the deck of buttons, and every sheet. It reads G and sends commands through `act`.

import { VERSION, ENCORE, COST, MAX_BOOTH, STAGES } from './config.js';
import { DOES, GIRLS, BOOTHS, BOOTH_IDS, MONS, AREAS, areaOf, waves, RULES, rulesOf, PAIRS, EVENTS, ACTS, GUESTS, GUEST_JOBS, eventText, treatCost, MASTER_COST, plots } from './sim/data.js';
import { TASKS, PROPS, RELICS, lit, TAGS, gownCost } from './sim/troupe.js';
import { drawAct } from './acts.js';
import { window4, orderOf, safe4, atTwelve, cue } from './sim/battle.js';
import { boothX, recruitX, matched, shut, SHOW, GUEST_X } from './sim/carnival.js';
import { draftCost, trainCost } from './sim/game.js';
import { sprite, dressed } from './view/assets.js';
import { $, ic, por, face, fmt } from './bits.js';
import { Sheets } from './sheets.js';
import { Shows } from './shows.js';
import { BARKS } from './story.js';


export class UI {
    constructor({ act, audio, settings, onSettings, view, go, skipFilm }) {
        Object.assign(this, { act, audio, settings, onSettings, view, go, skipFilm });
        this.held = []; this.eye = null; this.wear = null; this.booth = null; this.stories = true; this.barkT = 0; this.stack = []; this.sel = 'bella'; this.aim = -1; this.G = null; this.key = '';
        $('version').textContent = 'v' + VERSION;
        // a press that began outside a screen must not click inside it when it lifts (keyboard clicks have detail 0)
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest?.('.screen') || null; }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => { if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
            el.addEventListener('click', (e) => { if (e.target === el && el.classList.contains('drawer')) this.closeTop(); });
        }
        document.addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b || b.disabled) return;
            if (b.dataset.close !== undefined) this.closeTop();
            else if (b.dataset.open) { audio.ui('open'); this.open(b.dataset.open); }
            else if (b.dataset.wear) { audio.ui('click'); this.wear = this.wear === b.dataset.wear ? null : b.dataset.wear; this.paint(); }
            else if (b.dataset.tag) { audio.ui('click'); this.tag = this.tag === b.dataset.tag ? null : b.dataset.tag; this.paint(); }
            else if (b.dataset.booth) { audio.ui('click'); this.booth = this.booth === b.dataset.booth ? null : b.dataset.booth; this.paint(); }
            else if (b.dataset.eye) { audio.ui('click'); this.eye = b.dataset.eye === '-' ? null : +b.dataset.eye; this.paint(); $('recruit-body').querySelector('.primary')?.focus({ preventScroll: true }); }
            else if (b.dataset.cmd) this.send(JSON.parse(b.dataset.cmd));
            else if (b.dataset.sel) { audio.ui('click'); this.sel = b.dataset.sel; this.wear = null; this.bring = this.aim < 0; if (this.aim >= 0 && this.G.girls[this.sel]) { this.send({ t: 'slot', slot: this.aim, girl: this.sel }); this.aim = -1; } this.paint(); }
            else if (b.dataset.slot) { audio.ui('click'); const i = +b.dataset.slot; if (this.aim === i) { this.aim = -1; } else if (this.aim >= 0) { const g = this.G.squad[this.aim]; if (g) this.send({ t: 'slot', slot: i, girl: g }); this.aim = -1; } else this.aim = i; if (this.G.squad[i]) this.sel = this.G.squad[i]; this.paint(); }
        });
        const s = settings, S = $('set-sfx'), M = $('set-music'), C = $('set-calm'), V = $('set-voice');
        S.value = s.sfx; M.value = s.music; C.checked = s.calm; V.value = s.voice;
        const ch = () => { Object.assign(s, { sfx: +S.value, music: +M.value, calm: C.checked, voice: +V.value }); onSettings(s); };
        for (const el of [S, M, C, V]) { el.addEventListener('input', ch); el.addEventListener('change', ch); }
        S.addEventListener('change', () => audio.ui('click')); V.addEventListener('change', () => audio.say('bella', 1, true));
        $('set-reset').addEventListener('click', () => this.open('confirm'));
        $('btn-menu').addEventListener('click', () => { audio.ui('open'); this.open('menu'); });
        $('scene').addEventListener('click', (e) => { if (e.target.closest('#scene-skip')) this.endTalk(); else this.nextLine(); });
        $('gala').addEventListener('click', (e) => { if (e.target.closest('#gala-skip')) this.endGala(); else this.hurried = true; });
        $('act').addEventListener('pointerdown', (e) => { e.preventDefault(); const r = $('act-pic').getBoundingClientRect(); this.act({ t: 'act', i: Math.max(0, Math.min(2, Math.floor((e.clientX - r.left) / r.width * 3))) }); });
        for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => { if (this.G?.night?.act?.on) this.act({ t: 'act', up: true }); });
        $('act').addEventListener('click', (e) => { if (!e.detail) this.act({ t: 'act', up: !!this.G.night?.act?.on }); });
        $('coach-x').addEventListener('click', () => { s.hush = this.tip; onSettings(s); $('coach').hidden = true; });
        view.onresize = () => { this.measure(); if (this.stack.length) this.paint(); };
    }

    /** One page for what went on while nobody was looking: who rehearsed, and who else came by. */
    book(B) { this.pages = B; this.open('daybook'); }

    send(c) {
        const ok = this.act(c);
        if (!ok) { this.audio.ui('no'); return false; }
        this.refresh(true);
        return true;
    }

    // ------------------------------------------------------------------ screens
    open(id) {
        if (this.top() === id) return;
        if (id === 'settings') { $('set-story').checked = !!this.G?.story; $('set-story').closest('.row').hidden = $('hud').hidden; }
        if (id === 'booths') this.booth = null; if (id === 'roster') this.wear = null;
        $('toasts').replaceChildren();                                                            // old news never covers a new page
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        $(id).hidden = false; $(id).style.zIndex = 50 + this.stack.length;
        this.aim = -1; this.paint();
        const first = id === 'trailer' ? $(id).querySelector('[data-close]') : id === 'scene' ? $('scene-next') : [...$(id).querySelectorAll('button:not([data-close]):not(:disabled), .primary')].find((b) => b.offsetWidth);
        (first || $(id).querySelector('button'))?.focus({ preventScroll: true });
    }
    close(id) { $(id).hidden = true; this.stack = this.stack.filter((s) => s !== id); if (!this.stack.length) document.activeElement?.blur?.(); }
    closeTop() {
        const id = this.top();
        if (!id || id === 'title') return;
        if (id === 'trailer') { this.skipFilm(); return; }
        if (id === 'scene') { this.endTalk(); return; }
        if (id === 'gala') { this.endGala(); return; }
        if (id === 'reveal') this.showing = null;
        if (id === 'result') { this.go('dusk'); return; }
        if (id === 'recruit' && this.G.draft && this.eye !== null) { this.eye = null; this.paint(); return; }
        if (id === 'recruit' && this.G.draft) { this.toast('Choose one of the three first.'); return; }
        this.audio.ui('close'); this.close(id);
    }
    closeAll() { for (const s of [...this.stack]) this.close(s); }
    top() { return this.stack[this.stack.length - 1] || null; }
    move(dir) {
        const id = this.top(), list = [...$(id).querySelectorAll('button:not(:disabled), input')].filter((b) => b.offsetWidth);
        if (!list.length) return;
        const i = list.indexOf(document.activeElement); list[(i + dir + list.length) % list.length].focus();
    }
    /** In front of a boss news waits for the results; the middle of the picture belongs to the fight. */
    toast(t, now) { if (!now && (this.holding || this.G?.battle?.units.some((u) => u.boss))) { if (!this.held.includes(t)) this.held.push(t); return; } const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; $('toasts').append(el); while ($('toasts').children.length > (this.stack.length ? 1 : 3)) $('toasts').firstChild.remove(); setTimeout(() => el.remove(), 2600); }

    // ------------------------------------------------------------------ the frame round the picture
    measure() {
        document.body.classList.toggle('hanging', !!this.view.night.hang);
        const vis = !$('hud').hidden, hud = $('hud').getBoundingClientRect(), deck = $('deck').getBoundingClientRect();
        this.view.top = vis ? (!$('boss').hidden ? $('boss').getBoundingClientRect().bottom : hud.bottom) : 0; this.view.bottom = vis ? this.view.h - deck.top : 0;
        $('coach').style.bottom = `${Math.round(this.view.h - deck.top + 8)}px`;
        document.body.style.setProperty('--pill', `${Math.round(this.view.h - ($('coach').hidden ? deck.top : $('coach').getBoundingClientRect().top) + 8)}px`);
        if (vis && this.G?.phase === 'day' && !$('camp').hidden && innerHeight > innerWidth) { this.view.top = $('camp').getBoundingClientRect().bottom + 6; if (!$('coach').hidden) this.view.bottom = this.view.h - $('coach').getBoundingClientRect().top; }     // upright, the camp stands below the list of waves
        $('toasts').style.top = vis && this.G?.phase === 'night' && !$('camp').hidden ? `${$('camp').getBoundingClientRect().bottom + 8}px` : '';
        this.view.card = vis && this.G?.phase === 'night' && !$('camp').hidden ? $('camp').getBoundingClientRect().bottom : 0;
    }
    show(on) { $('hud').hidden = $('deck').hidden = !on; if (!on) $('coach').hidden = true; }

    /** Cheap every frame; the parts that hold buttons are only rebuilt when something they show has changed. */
    refresh(force) {
        const G = this.G;
        if (!G || $('hud').hidden) return;
        for (const [id, v] of [['p-gold', G.gold], ['p-tickets', G.tickets], ['p-star', G.star], ['p-cloth', G.cloth]]) {
            const el = $(id), t = fmt(v);
            if (el.textContent !== t) { const up = +el.dataset.v < v; el.textContent = t; el.dataset.v = v; if (up) { const c = el.parentElement; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }
        }
        const night = G.phase === 'night' || G.phase === 'open';
        document.body.classList.toggle('night', night); document.body.classList.toggle('fight', G.phase === 'battle'); document.body.classList.toggle('open', G.phase === 'open');
        $('hud-daynum').textContent = `Day ${G.day}`;
        $('hud-phase').textContent = G.phase === 'open' ? `${Math.max(0, Math.ceil(40 - G.night.t))} s` : night ? 'Night' : G.phase === 'battle' ? `Wave ${G.battle.wave + 1}/${G.battle.list.length}` : 'Day';
        const key = [G.phase, G.day, G.stage, G.opened, G.squad, JSON.stringify(G.assign), G.star >= COST.star, G.gold >= draftCost(G), !!G.draft, G.guest, G.job, this.settings.speed, G.battle?.units.filter((u) => u.slot >= 0).length, G.encores > 0, G.auto, G.battle?.units.some((u) => u.elite && u.tell > 0), G.phase === 'open' && this.openAt && performance.now() - this.openAt > 7000].join();
        if (force || key !== this.key) { this.key = key; this.deck(); this.camp(G); if (force) this.paint(); this.coach(); this.measure(); }
        if (G.phase === 'battle') this.faces();
        document.body.classList.toggle('quiet', this.stack.length > 0 || !!G.night?.act || !!(G.battle && this.view.battle.cut));
        this.boss(G); this.actPanel(G); this.hints(G); $('btn-retreat').hidden = G.phase !== 'battle'; $('btn-gala').hidden = !G.gala || G.phase === 'battle' || G.phase === 'open';
    }

    deck() {
        const G = this.G, b = (id, icon, label, cls = '', dis = false) => `<button class="btn ${cls}" data-go="${id}" ${dis ? 'disabled' : ''}><span class="ic" aria-hidden="true">${ic(icon)}</span>${label}</button>`;
        const alert = (G.star >= COST.star || G.gold >= draftCost(G)) ? '<em class="dot" aria-label="ready"></em>' : '';
        let bar = '', strip = '', party = '';
        if (G.phase === 'day') bar = b('roster', 'squad', 'Squad') + b('prizes', 'gift', 'Prizes') + b('guide', 'book', 'Foes') + b('fight', 'fight', `Start Stage ${G.stage}`, 'primary');
        else if (G.phase === 'battle') {
            bar = b('auto', G.auto ? 'robot' : 'hand', G.auto ? 'Auto' : 'You', G.auto ? 'lit' : '') + b('speed', 'fast', `${this.settings.speed}x`);
            party = G.battle.units.filter((u) => u.slot >= 0).map((u, i) => `<button class="face" data-face="${u.kind}" aria-label="Encore: ${GIRLS[u.kind].name}">${por(u.kind)}<span class="enc">ENCORE!</span><kbd>${i + 1}</kbd><span class="does does-${GIRLS[u.kind].does}" title="${GIRLS[u.kind].short}">${ic(DOES[GIRLS[u.kind].does])}</span><span class="bars"><i class="hp"></i><i class="mana"></i></span></button>`).join('');
        } else if (G.phase === 'night') {
            bar = b('booths', 'tent', 'Booths') + b('recruit', 'star', 'Recruit' + alert) + b('prizes', 'gift', 'Prizes') + b('roster', 'squad', 'Squad') + (G.opened ? b('dawn', 'sun', 'Next Day', 'primary') : b('open', 'popper', 'Open Carnival', 'primary'));
        } else if (G.phase === 'open') bar = b('speed', 'fast', `${this.settings.speed}x speed`);
        if (G.phase === 'night' || G.phase === 'open') strip = plots(G).map((k) => `<button class="chip ${G.assign[k] ? 'on' : ''} ${matched(G, k) ? 'match' : ''}" data-look="${k}" aria-label="${BOOTHS[k].name}${G.assign[k] ? ', run by ' + GIRLS[G.assign[k]].name : ', empty'}">${G.assign[k] ? por(G.assign[k]) : `<canvas data-sprite="booth-${k} v1"></canvas>`}</button>`).join('') + `<button class="chip" data-look="recruit" aria-label="Recruit Tent">${ic('star')}</button>`;
        $('bar').innerHTML = bar; $('strip').innerHTML = strip; $('party').innerHTML = party; $('strip').hidden = !strip; for (const c of $('strip').querySelectorAll('canvas')) this.portrait(c); $('party').hidden = !party;
        for (const el of $('bar').children) el.addEventListener('click', () => this.go(el.dataset.go));
        for (const el of $('strip').children) el.addEventListener('click', () => { const k = el.dataset.look; this.view.night.look(k === 'recruit' ? recruitX(G) : boothX(k)); this.audio.ui('click'); if (this.G.phase === 'night') this.go(k === 'recruit' ? 'recruit' : 'booths', k); });
        // an Encore answers the finger going down, not up; Enter and Space still work through click
        for (const el of $('party').children) { const f = () => this.encore(el.dataset.face); el.addEventListener('pointerdown', (e) => { e.preventDefault(); f(); }); el.addEventListener('click', (e) => { if (!e.detail) f(); }); }
    }
    encore(kind) { if (kind && !this.act({ t: 'encore', girl: kind })) this.audio.ui('no'); }
    faces() {
        for (const el of $('party').children) {
            const u = this.G.battle.units.find((q) => q.kind === el.dataset.face);
            const dbl = !!u && u.mana >= ENCORE.max, full = !!u && u.hp > 0 && u.mana >= 100, B = this.G.battle, K = B.units.find((q) => q.boss && q.hp > 0 && q.tell > 0) || B.units.find((q) => q.boss && q.hp > 0), c = !full ? '' : K ? (K.tell > 0 ? (safe4(K, u) ? 'now' : !K.mark && K.tricks.includes('bluff') && K.turn > 1 ? 'ask' : 'hold') : window4(K) > 1 || K.broken > 0 ? 'now' : '') : cue(B, u);
            for (const k of ['now', 'hold', 'ask']) el.classList.toggle(k, c === k); el.classList.toggle('mark', !!u && this.G.battle.units.some((q) => q.mark === u.id) || (!!B.charm && !!u && u.hp > 0 && cue(B, u) === 'now'));
            el.classList.toggle('ready', full); el.classList.toggle('dbl', full && dbl); el.classList.toggle('sealed', !!u?.sealed); el.classList.toggle('down', !u || u.hp <= 0); el.classList.toggle('wait', !!this.G.battle.want[el.dataset.face]);
            el.querySelector('.hp').style.setProperty('--v', u ? (u.hp / u.max).toFixed(3) : 0); el.querySelector('.mana').style.setProperty('--v', u ? Math.min(1, u.mana / 100).toFixed(3) : 0); el.querySelector('.mana').style.setProperty('--w', u ? Math.max(0, u.mana / 100 - 1).toFixed(3) : 0);
        }
    }

    /** His bar under the purse, his name when he walks on, and the combo over the portraits. */
    boss(G) {
        const B = G.battle, S = B ? B.units.filter((u) => u.boss && u.hp > 0) : [], u = S[0], on = !!u && B.mode === 'fight';
        if ($('boss').hidden === on) { $('boss').hidden = !on; this.measure(); }
        document.body.classList.toggle('bossy', on);
        if (on) {
            const two = u.phase === 2, hp = S.reduce((a, q) => a + q.hp, 0), max = (this.bossMax = Math.max(this.bossMax || 0, hp)), brk = Math.max(...S.map((q) => q.brk / q.brkMax)), broken = S.some((q) => q.broken > 0), tell = S.find((q) => q.tell > 0), clock = S.find((q) => q.clock > 0);
            $('boss-name').textContent = MONS[u.kind].name + (S.length > 1 ? ' the First and the Second' : ''); $('boss-pips').textContent = two ? '●○' : '●●';
            $('boss-hp').style.setProperty('--v', (hp / max).toFixed(3)); $('boss-brk').style.setProperty('--v', broken ? 1 : brk.toFixed(3));
            $('boss').classList.toggle('broken', broken); $('boss').classList.toggle('tell', !broken && !!((tell && (atTwelve(tell) || tell.feint)) || clock));
            const say = orderOf(B);
            if ($('boss-tell').textContent !== say[1]) $('boss-tell').textContent = say[1]; $('boss-tell').className = say[0];
        } else if (!u) this.bossMax = 0;
        const note = B?.mode === 'fight' && !u ? orderOf(B) : ['wait', '']; if ($('order').textContent !== note[1]) $('order').textContent = note[1]; $('order').className = note[0];
        const enter = B?.mode === 'enter' && !!u;
        if ($('enter').hidden === enter) { $('enter').hidden = !enter; if (enter) { $('enter-name').textContent = MONS[u.kind].name; $('enter-epi').textContent = MONS[u.kind].epi; } }
        const C = B?.combo, left = C ? ENCORE.link - (B.t - C.t) : 0, show = !!C && C.n > 0 && left > 0 && B.mode === 'fight';
        if ($('combo').hidden === show) { $('combo').hidden = !show; document.body.classList.toggle('linked', show); }
        if (show) { $('combo-n').textContent = C.n === 4 ? 'Grand Finale!' : `Spotlight x${C.n}`; $('combo-t').textContent = C.n === 4 ? 'x2.5' : `next +${Math.round((ENCORE.combo[C.n] - 1) * 100)}%`; $('combo').style.setProperty('--v', (left / ENCORE.link).toFixed(3)); $('combo').dataset.n = C.n; }
    }

    /** The lights find a booth: a marker sweeps, a tap stops it. */
    actPanel(G) {
        const a = G.phase === 'open' ? G.night.act : null, el = $('act');
        if (el.hidden === !!a) { el.hidden = !a; if (a) { const star = GUESTS[a.girl], say = star ? star.act : ACTS[a.girl].text; $('act-face').innerHTML = star ? `<canvas data-sprite="${a.girl} hit"></canvas>` : face(a.girl, 0); if (star) this.portrait($('act-face').firstChild); $('act-text').textContent = say; el.setAttribute('aria-label', say); el.style.setProperty('--c', star ? '#7a3bd0' : GIRLS[a.girl].color); } }
        if (a) { const c = $('act-pic'), w = c.clientWidth, h = c.clientHeight; if (w) { if (c.width !== w * 2 || c.height !== h * 2) { c.width = w * 2; c.height = h * 2; } const x = c.getContext('2d'); x.setTransform(2, 0, 0, 2, 0, 0); drawAct(x, a, w, h, performance.now() / 1000); } el.style.setProperty('--left', (1 - a.t / SHOW.secs).toFixed(3)); el.classList.toggle('held', a.on); }
        for (const c of $('strip').children) { const k = c.dataset.look; c.classList.toggle('tip', G.phase === 'open' && k !== 'recruit' && G.night.tips.some((t) => Math.abs(t.x - boothX(k)) < 170)); c.classList.toggle('hot', !!G.night?.hot?.[k] && G.phase === 'open'); c.classList.toggle('shut', k !== 'recruit' && shut(G, k)); }
    }

    /** Before a battle: the stage's rule, and who is coming, wave by wave. */
    camp(G) {
        const on = G.phase === 'day', el = $('camp');
        const E = EVENTS[G.show], night = G.phase === 'night' && !G.opened && (!!E || !!G.guest);
        el.hidden = !on && !night;
        if (night) { el.innerHTML = `<div class="rules">${E ? `<span class="rule">${ic(E.icon)}<span><b>${E.name}</b> ${eventText(G)}</span></span>` : ''}${G.guest ? `<button class="jobs" data-open="star">${ic('masks')} ${MONS[G.guest].name}: ${G.job ? GUEST_JOBS[G.job].name.toLowerCase() : 'what should he do?'}</button>` : ''}</div>`; return; }
        if (!on) return;
        const R = rulesOf(G.stage), trait = (k) => { const m = MONS[k]; return m.boss ? 'boss' : m.dive ? 'dives' : m.range > 200 ? 'shoots' : ''; };
        el.innerHTML = `<div class="rules"><b>Stage ${G.stage}</b><button class="jobs" data-open="prizes">${ic('gift')} Jobs ${G.tasks.filter((q) => q.n >= TASKS[q.id].need).length}/3</button>${R.map((r) => `<span class="rule">${ic(RULES[r].icon)}<span><b>${RULES[r].name}</b> ${RULES[r].text}</span></span>`).join('')}</div>
            <div class="wv">${waves(G.stage).map((w, i) => `<span class="w"><em>${i + 1}</em>${Object.entries(w.reduce((a, [k, e, t]) => { const id = k + (e ? '!' : '') + (t === 'thief' ? '$' : t === 'behind' ? '<' : ''); a[id] = (a[id] || 0) + 1; return a; }, {})).map(([id, n]) => { const k = id.replace(/[!$<]/g, ''), t = /!/.test(id) ? 'big' : /\$/.test(id) ? 'sack' : /</.test(id) ? 'behind' : trait(k); return `<span class="hd" title="${MONS[k].name}"><canvas data-sprite="${k} idle"></canvas>${n > 1 ? `<b>${n}</b>` : ''}${t ? `<u>${t}</u>` : ''}</span>`; }).join('')}</span>`).join('')}</div>`;
        for (const c of el.querySelectorAll('canvas')) this.portrait(c);
    }

    /** Bella explains whatever comes next, for the first few days. */
    coach() {
        const G = this.G, n = Object.keys(G.girls).length, idle = BOOTH_IDS.some((b) => !G.assign[b] && G.girls[BOOTHS[b].girl]);
        let t = '';
        const A = AREAS[areaOf(G.stage)];
        if (G.day === 1 && G.phase === 'day') t = 'Welcome to the Midway! Slimes are blocking the road. Press Start Stage 1, and Sylvie and I will clear it.';
        else if (G.day <= 2 && G.phase === 'battle' && !G.encores) t = G.battle.units.some((u) => u.elite && u.tell > 0) ? 'The big one is winding up! Any Encore stops him.' : 'We fight by ourselves. When a portrait glows gold, tap it for an Encore. You choose the moment!';
        else if (G.day <= 4 && G.phase === 'battle' && G.encores && G.battle.units.some((u) => u.boss)) t = 'A boss! Save your Encores until he winds up his big move. That breaks him.';
        else if (G.day >= 2 && G.day <= 4 && G.phase === 'battle' && !G.finales && !G.seen.includes('combo')) t = 'Two Encores close together share the spotlight: the second is 35% stronger, and it builds from there.';
        else if (G.day <= 3 && G.phase === 'night' && !G.opened && n < 3 && G.star >= COST.star) t = 'Night time! You have enough Starlight for the Recruit Tent. Let\'s find someone new.';
        else if (G.day <= 3 && G.phase === 'night' && !G.opened && idle) t = 'Tap a booth and put a girl in it. In her own booth she earns double, and builds morale for tomorrow.';
        else if (G.day <= 2 && G.phase === 'night' && !G.opened) t = 'Booths are ready. Open the Carnival!';
        else if (G.day <= 2 && G.phase === 'open') t = 'Tap the stars and confetti that float up. Drag to walk along the midway.';
        else if (G.day <= 3 && G.phase === 'night' && G.opened) t = 'What a night! Spend some gold on booths or rehearsals (in Squad), then start the next day.';
        else if (G.phase === 'day' && (G.stage - 1) % 5 === 0 && G.stage > 1 && G.stage <= STAGES) t = `${A.name}. ${A.intro}`;
        else if (G.phase === 'day' && G.stage % 5 === 0 && G.stage <= STAGES) t = `${MONS[A.boss].name} is waiting at the end of this one. A treat from the Prize Counter might help.`;
        if (G.phase === 'open') { this.openAt ??= performance.now(); if (performance.now() - this.openAt > 7000) t = ''; } else this.openAt = null;
        if (G.phase === 'battle' && G.stage <= 4 && G.encores && G.battle.units.some((u) => u.elite && u.tell > 0)) t = 'The big one is winding up! Any Encore stops him.';
        if (G.phase === 'battle' && G.battle.charm && (G.tally.pop || 0) + (G.battle.pops || 0) < 2) t = 'That bubble shelters them all, and it drinks any other Encore. The girl with the pink frame pops it.';
        else if (G.phase === 'battle' && G.battle.hard && (G.tally.floor || 0) + (G.battle.perfect || 0) < 2 && !G.battle.units.some((u) => u.boss) && G.battle.units.some((u) => u.elite && u.tell > 0)) t = 'Always keep one Encore for the big one! Wait until his ring turns gold, then play it.';
        if (this.hint) t = this.hint.text; else if (G.story) t = '';                  // nobody needs telling what to press
        this.tip = t;
        $('coach').hidden = !t || this.settings.hush === t; if (t) $('coach-text').textContent = t;
    }

    /** Everything new is explained once, when it first turns up, with a pulse on the thing itself. */
    hints(G) {
        const now = performance.now(), H = this.hint;
        if (H && (now > H.until || !H.still(G))) { this.hint = null; this.view.night.point = null; for (const e of document.querySelectorAll('.pulse')) e.classList.remove('pulse'); this.coach(); this.measure(); }
        if (this.hint) { if (H.at) { const e = document.querySelector(H.at); if (e && !e.classList.contains('pulse')) e.classList.add('pulse'); } return; }
        if (this.stack.length || now < (this.nextHint || 0)) return;
        const night = G.phase === 'night', day = G.phase === 'day', wish = G.phase === 'open' && G.night.guests.find((g) => g.wish), names = Object.keys(G.girls), tired = names.filter((g) => G.girls[g].tired).map((g) => GIRLS[g].name), L = Object.keys(lit(G.squad))[0];
        const h = [
            ['wish', wish, `She would love to visit ${BOOTHS[wish?.wish]?.name}. Tap her!`, null, (G) => G.night?.guests.some((g) => g.id === wish.id && g.wish)],
            ['jobs', day && G.day > 1, 'Three small jobs a day pay a little extra. Here they are.', '#camp .jobs'],
            ['tired', night && !G.opened && tired.length, `${tired.join(' and ')} ${tired.length > 1 ? 'are' : 'is'} tired: 15% less health in the next battle. A day or a night off puts it right.`, '#bar [data-go=booths]'],
            ['tags', day && L, `${TAGS[L]?.name}: girls who belong together make the whole squad stronger. Tap a tag in Squad to read it.`, '#bar [data-go=roster]'],
            ['rehearse', (day || night) && G.gold >= 500 && G.squad.some((g) => g && trainCost(G, g)), `A full purse! Rehearse in Squad: ${Math.min(...G.squad.map((g) => (g && trainCost(G, g)) || 9999))} gold buys a level.`, '#bar [data-go=roster]'],
            ['treat', day && G.day > 2 && G.tickets >= treatCost(G), 'Tickets buy treats for the next battle at the Prize Counter.', '#bar [data-go=prizes]'],
            ['talent', (day || night) && names.some((g) => G.girls[g].star > 1 && !G.girls[g].tal?.[2]), 'Two stars! She can choose a new way to do her act, in Squad.', '#bar [data-go=roster]'],
            ['gown', (day || night) && names.some((g) => G.girls[g].star > 2 && !G.girls[g].gown) && G.gold >= gownCost(G), 'Three stars and a full purse: have her Gala costume made, in Squad.', '#bar [data-go=roster]'],
            ['master', night && BOOTH_IDS.some((b) => G.booths[b] >= MAX_BOOTH && !G.master[b]) && G.gold >= MASTER_COST.gold, 'A booth at its top level can be mastered, for one last trick.', '#bar [data-go=booths]'],
        ].find(([id, when]) => when && !G.seen.includes('h-' + id));
        if (!h) return;
        const [id, , text, at, still] = h, phase = G.phase; this.act({ t: 'seen', id: 'h-' + id });
        this.hint = { text, at, until: now + 8000, still: still || ((G) => G.phase === phase) }; this.nextHint = now + 14000;
        if (id === 'wish') { this.view.night.point = wish.id; this.view.night.look(wish.x); }
        this.coach(); this.measure();
    }

    // ------------------------------------------------------------------ sheets
    paint() {
        const G = this.G;
        if (!G) return;
        // redrawing a sheet must not drop the keyboard's place in it
        const was = document.activeElement?.closest?.('.screen button'), key = was && ['cmd', 'sel', 'slot', 'eye'].map((k) => (was.dataset[k] ? [k, was.dataset[k]] : null)).find(Boolean);
        for (const id of this.stack) this['draw_' + id]?.(G);
        if (was && !was.isConnected && this.top()) ((key && [...$(this.top()).querySelectorAll(`[data-${key[0]}]`)].find((b) => b.dataset[key[0]] === key[1] && !b.disabled)) || $(this.top()).querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
        for (const c of document.querySelectorAll('canvas[data-sprite]')) this.portrait(c);
    }
    /** A sprite in a sheet is the same painted figure that walks about in the game. */
    portrait(c) {
        let [k, pose] = c.dataset.sprite.split(' '); if (k.endsWith('-g')) k = dressed(k.slice(0, -2), true); const w = c.clientWidth || 100, h = c.clientHeight || 100;
        if (!w) return;
        c.width = w * 2; c.height = h * 2;
        const x = c.getContext('2d'); x.scale(2, 2); const booth = k.startsWith('booth-');
        sprite(x, k, pose, w / 2, h - (booth ? 3 : 7), Math.min(h * (booth ? .92 : .84), w * (booth ? .95 : .9)));
    }

    // ------------------------------------------------------------------ news from the sim
    /** A word over somebody's head, at most one every six seconds. */
    bark(g, what, sure) { const now = performance.now(); if (!BARKS[g] || (!sure && now < this.barkT)) return; this.barkT = now + 6000; const L = BARKS[g][what], was = this.barked?.[g + what] ?? -1, i = (was + 1 + (Math.random() * (L.length - 1) | 0)) % L.length; (this.barked ??= {})[g + what] = i; this.view.battle.say(g, L[i]); }
    onEvents(G, events) {
        const mates = () => G.battle?.units.filter((u) => u.side === 0 && u.slot >= 0 && u.hp > 0) || [], any = () => { const m = mates(); return m[Math.random() * m.length | 0]?.kind; };
        this.holding = events.some((e) => e.type === 'result' || e.type === 'closed');               // a page is coming up: news goes on the page
        for (const e of events) {
            if (e.quiet) continue;
            if (e.type === 'ult' && e.n > 1 && !G.seen.includes('combo')) this.act({ t: 'seen', id: 'combo' });
            if (e.type === 'battle' || e.type === 'open') this.held = [];
            if (e.type === 'result') this.open('result');
            else if (e.type === 'closed') this.open('summary');
            else if (['joined', 'starup', 'copy', 'keepsake', 'gown'].includes(e.type)) { if (e.type === 'joined') this.sel = e.girl; this.eye = null; this.reveal(G, e); }
            else if (e.type === 'caught') this.toast(`Caught the thief! +${e.n} gold`);
            else if (e.type === 'fled') this.toast('The thief got away with the sack.');
            else if (e.type === 'ult' && e.pair && G.pairs[e.pair] === 1) setTimeout(() => this.toast(`New pair move: ${PAIRS[e.pair].name}!`), 1500);          // after her banner
            else if (e.type === 'ko' && e.side === 0 && GIRLS[e.kind]) this.bark(any(), 'fall', true);
            else if (e.type === 'ko' && e.side === 1 && Math.random() < .3) this.bark(any(), 'ko');
            else if (e.type === 'enter') this.bark(any(), 'boss', true);
            else if (e.type === 'won') this.bark(any(), 'win', true);
            else if (e.type === 'task') this.toast(`Job done: ${TASKS[e.id].text}`);
            else if (e.type === 'bond') this.toast(`${GIRLS[e.girl].name} and you: friendship ${e.rank}!`);
            else if (e.type === 'bought') this.toast(`${PROPS[e.prop].name} is yours. Give it to someone in Squad.`);
            else if (e.type === 'mastered') this.mastered(e.booth);
            else if (e.type === 'relic') this.toast(`${RELICS[e.id].name}: ${RELICS[e.id].text}.`);
            else if (e.type === 'acted') this.toast(e.missed ? `${(GIRLS[e.girl] || MONS[e.girl]).name} waited for you...` : `${SHOW.word[e.q]}${!e.q ? '' : e.booth === 'all' ? ' Every booth gains by it' : ` ${BOOTHS[e.booth].name} pays x${SHOW.mult[e.q]} for a while`}`);
            else if (e.type === 'garland') { this.closeAll(); this.audio.say(Object.keys(G.girls)[e.n % Object.keys(G.girls).length], 1, true); }
            else if (e.type === 'upgrade') this.toast(`${BOOTHS[e.booth].name} is now level ${e.lv}${e.lv === 3 ? ': a grand new look!' : e.lv === MAX_BOOTH ? ': the very best!' : ''}`);
        }
        this.holding = false;
    }

    /** Drag a portrait onto a place, or one place onto another. */
    drag() {
        const G = this.G; if (G.phase !== 'day' && G.phase !== 'night') return;
        for (const el of $('roster-body').querySelectorAll('.gc:not(.no), .slot.full')) el.addEventListener('pointerdown', (e) => {
            const girl = el.dataset.sel || G.squad[+el.dataset.slot], x0 = e.clientX, y0 = e.clientY; let ghost = null;
            const move = (q) => {
                if (!ghost) { const dx = Math.abs(q.clientX - x0), dy = Math.abs(q.clientY - y0); if (Math.max(dx, dy) < 9) return; if (q.pointerType === 'touch' && dy > dx && el.dataset.sel) return end(); ghost = document.createElement('i'); ghost.className = 'ghost'; ghost.innerHTML = por(girl); document.body.append(ghost); el.setPointerCapture?.(q.pointerId); }
                ghost.style.transform = `translate(${q.clientX - 34}px, ${q.clientY - 40}px)`;
            };
            const end = (q) => {
                el.removeEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) el.removeEventListener(n, end);
                if (!ghost) return; ghost.remove();
                el.addEventListener('click', (c) => { c.stopImmediatePropagation(); c.preventDefault(); }, { capture: true, once: true });
                const to = q?.type === 'pointerup' && document.elementsFromPoint(q.clientX, q.clientY).map((n) => n.closest?.('.slot')).find(Boolean);
                if (to) { this.sel = girl; this.aim = -1; setTimeout(() => this.send({ t: 'slot', slot: +to.dataset.slot, girl }), 0); }
            };
            el.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, end);
        });
    }
}
Object.assign(UI.prototype, Sheets, Shows);
