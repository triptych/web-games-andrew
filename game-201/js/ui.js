// The DOM layer: the purse, the deck of buttons, and every sheet. It reads G and sends commands through `act`.

import { VERSION, ENCORE, COST, MAX_STAR, MAX_BOOTH, DUPES, STAGES } from './config.js';
import { GIRLS, GIRL_IDS, BOOTHS, BOOTH_IDS, MONS, AREAS, TREATS, areaOf, waves, fills, RULES, rulesOf, PAIRS } from './sim/data.js';
import { girlStats } from './sim/battle.js';
import { rate, expected, boothX, RECRUIT_X, matched } from './sim/carnival.js';
import { upgradeCost, draftCost, trainCost, trainCap, xpFor, pool } from './sim/game.js';
import { sprite } from './view/assets.js';

const $ = (id) => document.getElementById(id);
const stars = (n) => `<span class="stars" aria-label="${n} stars">${'★'.repeat(n)}<u>${'★'.repeat(MAX_STAR - n)}</u></span>`;
const ic = (n, alt = '') => `<img src="art/ic/${n}.webp" alt="${alt}">`;
const face = (g, mood = 0) => `<i class="mood" style="background-image:url(art/face-${g}.webp);background-position:${mood * 33.333}% 0"></i>`;
const por = (g, alt = '') => `<img src="art/por-${g}.webp" alt="${alt}" loading="lazy">`;
const fmt = (n) => (n >= 100000 ? (n / 1000).toFixed(0) + 'k' : n.toLocaleString('en-US'));
const cost = (G, k) => [['gold', k.gold], ['cloth', k.cloth], ['ticket', k.tickets]].filter(([, v]) => v).map(([n, v]) => `<span class="cost ${(n === 'ticket' ? G.tickets : G[n]) < v ? 'no' : ''}">${ic(n, { gold: 'gold', cloth: 'materials', ticket: 'tickets' }[n])} ${v}</span>`).join(' ');

/** What a tap does, as a small painting on each portrait. */
const DOES = { guard: 'shield', burst: 'burst', daze: 'dizzy', heal: 'hp', blast: 'boom', slow: 'sugar' };

export class UI {
    constructor({ act, audio, settings, onSettings, view, go, skipFilm }) {
        Object.assign(this, { act, audio, settings, onSettings, view, go, skipFilm });
        this.eye = null; this.stack = []; this.sel = 'bella'; this.aim = -1; this.G = null; this.key = '';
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
            else if (b.dataset.eye) { audio.ui('click'); this.eye = b.dataset.eye === '-' ? null : +b.dataset.eye; this.paint(); $('recruit-body').querySelector('.primary')?.focus({ preventScroll: true }); }
            else if (b.dataset.cmd) this.send(JSON.parse(b.dataset.cmd));
            else if (b.dataset.sel) { audio.ui('click'); this.sel = b.dataset.sel; this.paint(); document.querySelector('.prof')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
            else if (b.dataset.slot) { audio.ui('click'); const i = +b.dataset.slot; if (this.aim === i) { this.aim = -1; } else if (this.aim >= 0) { const g = this.G.squad[this.aim]; if (g) this.send({ t: 'slot', slot: i, girl: g }); this.aim = -1; } else this.aim = i; if (this.G.squad[i]) this.sel = this.G.squad[i]; this.paint(); }
        });
        const s = settings, S = $('set-sfx'), M = $('set-music'), C = $('set-calm'), V = $('set-voice');
        S.value = s.sfx; M.value = s.music; C.checked = s.calm; V.value = s.voice;
        const ch = () => { Object.assign(s, { sfx: +S.value, music: +M.value, calm: C.checked, voice: +V.value }); onSettings(s); };
        for (const el of [S, M, C, V]) { el.addEventListener('input', ch); el.addEventListener('change', ch); }
        S.addEventListener('change', () => audio.ui('click')); V.addEventListener('change', () => audio.say('bella', 1, true));
        $('set-reset').addEventListener('click', () => this.open('confirm'));
        $('btn-menu').addEventListener('click', () => { audio.ui('open'); this.open('menu'); });
        $('coach-x').addEventListener('click', () => { s.hush = this.tip; onSettings(s); $('coach').hidden = true; });
        view.onresize = () => { this.measure(); if (this.stack.length) this.paint(); };
    }

    send(c) {
        const ok = this.act(c);
        if (!ok) { this.audio.ui('no'); return false; }
        this.refresh(true);
        return true;
    }

    // ------------------------------------------------------------------ screens
    open(id) {
        if (this.top() === id) return;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        $(id).hidden = false; $(id).style.zIndex = 50 + this.stack.length;
        this.aim = -1; this.paint();
        const first = id === 'trailer' ? $(id).querySelector('[data-close]') : [...$(id).querySelectorAll('button:not([data-close]):not(:disabled), .primary')].find((b) => b.offsetWidth);
        (first || $(id).querySelector('button'))?.focus({ preventScroll: true });
    }
    close(id) { $(id).hidden = true; this.stack = this.stack.filter((s) => s !== id); if (!this.stack.length) document.activeElement?.blur?.(); }
    closeTop() {
        const id = this.top();
        if (!id || id === 'title') return;
        if (id === 'trailer') { this.skipFilm(); return; }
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
    toast(t) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; $('toasts').append(el); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => el.remove(), 2600); }

    // ------------------------------------------------------------------ the frame round the picture
    measure() {
        const vis = !$('hud').hidden, hud = $('hud').getBoundingClientRect(), deck = $('deck').getBoundingClientRect();
        this.view.top = vis ? (!$('boss').hidden ? $('boss').getBoundingClientRect().bottom : hud.bottom) : 0; this.view.bottom = vis ? this.view.h - deck.top : 0;
        $('coach').style.bottom = `${Math.round(this.view.h - deck.top + 8)}px`;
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
        const key = [G.phase, G.day, G.stage, G.opened, G.squad, JSON.stringify(G.assign), G.star >= COST.star, G.gold >= draftCost(G), !!G.draft, this.settings.speed, G.battle?.units.filter((u) => u.slot >= 0).length, G.encores > 0, G.auto].join();
        if (force || key !== this.key) { this.key = key; this.deck(); this.camp(G); if (force) this.paint(); this.coach(); this.measure(); }
        if (G.phase === 'battle') this.faces();
        this.boss(G); $('btn-retreat').hidden = G.phase !== 'battle';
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
        if (G.phase === 'night' || G.phase === 'open') strip = BOOTH_IDS.map((k) => `<button class="chip ${G.assign[k] ? 'on' : ''} ${matched(G, k) ? 'match' : ''}" data-look="${k}" aria-label="${BOOTHS[k].name}${G.assign[k] ? ', run by ' + GIRLS[G.assign[k]].name : ', empty'}">${G.assign[k] ? por(G.assign[k]) : '+'}</button>`).join('') + `<button class="chip" data-look="recruit" aria-label="Recruit Tent">${ic('star')}</button>`;
        $('bar').innerHTML = bar; $('strip').innerHTML = strip; $('party').innerHTML = party; $('strip').hidden = !strip; $('party').hidden = !party;
        for (const el of $('bar').children) el.addEventListener('click', () => this.go(el.dataset.go));
        for (const el of $('strip').children) el.addEventListener('click', () => { const k = el.dataset.look; this.view.night.look(k === 'recruit' ? RECRUIT_X : boothX(k)); this.audio.ui('click'); if (this.G.phase === 'night') this.go(k === 'recruit' ? 'recruit' : 'booths', k); });
        // an Encore answers the finger going down, not up; Enter and Space still work through click
        for (const el of $('party').children) { const f = () => this.encore(el.dataset.face); el.addEventListener('pointerdown', (e) => { e.preventDefault(); f(); }); el.addEventListener('click', (e) => { if (!e.detail) f(); }); }
    }
    encore(kind) { if (kind && !this.act({ t: 'encore', girl: kind })) this.audio.ui('no'); }
    faces() {
        for (const el of $('party').children) {
            const u = this.G.battle.units.find((q) => q.kind === el.dataset.face);
            const dbl = !!u && u.mana >= ENCORE.max, full = !!u && u.hp > 0 && u.mana >= 100;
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
            const two = u.phase === 2, hp = S.reduce((a, q) => a + q.hp, 0), max = (this.bossMax = Math.max(this.bossMax || 0, hp)), brk = Math.max(...S.map((q) => q.brk / q.brkMax)), broken = S.some((q) => q.broken > 0), tell = S.find((q) => q.tell > 0), clock = S.find((q) => q.clock > 0), seal = S.find((q) => q.seal);
            $('boss-name').textContent = MONS[u.kind].name + (S.length > 1 ? ' and King Jelly' : ''); $('boss-pips').textContent = two ? '●○' : '●●';
            $('boss-hp').style.setProperty('--v', (hp / max).toFixed(3)); $('boss-brk').style.setProperty('--v', broken ? 1 : brk.toFixed(3));
            $('boss').classList.toggle('broken', broken); $('boss').classList.toggle('tell', !broken && !!(tell || clock));
            $('boss-tell').textContent = broken ? 'BROKEN! Double damage: Encore!' : tell ? 'Big move coming: Encore now!' : clock ? `The clock strikes in ${Math.ceil(clock.clock)}: break him!` : S.some((q) => q.sp < 3.5 && !(q.stun > 0)) ? 'Get ready…' : seal ? 'He has someone\'s mana. Break him!' : '';
        } else if (!u) this.bossMax = 0;
        const enter = B?.mode === 'enter' && !!u;
        if ($('enter').hidden === enter) { $('enter').hidden = !enter; if (enter) { $('enter-name').textContent = MONS[u.kind].name; $('enter-epi').textContent = MONS[u.kind].epi; } }
        const C = B?.combo, left = C ? ENCORE.link - (B.t - C.t) : 0, show = !!C && C.n > 0 && left > 0 && B.mode === 'fight';
        if ($('combo').hidden === show) { $('combo').hidden = !show; document.body.classList.toggle('linked', show); }
        if (show) { $('combo-n').textContent = C.n === 4 ? 'Grand Finale!' : `Spotlight x${C.n}`; $('combo-t').textContent = C.n === 4 ? 'x2.5' : `next +${Math.round((ENCORE.combo[C.n] - 1) * 100)}%`; $('combo').style.setProperty('--v', (left / ENCORE.link).toFixed(3)); $('combo').dataset.n = C.n; }
    }

    /** Before a battle: the stage's rule, and who is coming, wave by wave. */
    camp(G) {
        const on = G.phase === 'day', el = $('camp');
        el.hidden = !on; if (!on) return;
        const R = rulesOf(G.stage), trait = (k) => { const m = MONS[k]; return m.boss ? 'boss' : m.dive ? 'dives' : m.range > 200 ? 'shoots' : ''; };
        el.innerHTML = `<div class="rules"><b>Stage ${G.stage}</b>${R.map((r) => `<span class="rule">${ic(RULES[r].icon)}<span><b>${RULES[r].name}</b> ${RULES[r].text}</span></span>`).join('')}</div>
            <div class="wv">${waves(G.stage).map((w, i) => `<span class="w"><em>${i + 1}</em>${Object.entries(w.reduce((a, [k, e, t]) => { const id = k + (e ? '!' : '') + (t === 'thief' ? '$' : t === 'behind' ? '<' : ''); a[id] = (a[id] || 0) + 1; return a; }, {})).map(([id, n]) => { const k = id.replace(/[!$<]/g, ''), t = /!/.test(id) ? 'big' : /\$/.test(id) ? 'sack' : /</.test(id) ? 'behind' : trait(k); return `<span class="hd" title="${MONS[k].name}"><canvas data-sprite="${k} idle"></canvas>${n > 1 ? `<b>${n}</b>` : ''}${t ? `<u>${t}</u>` : ''}</span>`; }).join('')}</span>`).join('')}</div>`;
        for (const c of el.querySelectorAll('canvas')) this.portrait(c);
    }

    /** Bella explains whatever comes next, for the first few days. */
    coach() {
        const G = this.G, n = Object.keys(G.girls).length, idle = BOOTH_IDS.some((b) => !G.assign[b] && G.girls[BOOTHS[b].girl]);
        let t = '';
        const A = AREAS[areaOf(G.stage)];
        if (G.day === 1 && G.phase === 'day') t = 'Welcome to the Midway! Slimes are blocking the road. Press Start Stage 1, and Sylvie and I will clear it.';
        else if (G.day <= 2 && G.phase === 'battle' && !G.encores) t = 'We fight by ourselves. When a portrait glows gold, tap it for an Encore. You choose the moment!';
        else if (G.day <= 4 && G.phase === 'battle' && G.encores && G.battle.units.some((u) => u.boss)) t = 'A boss! Save your Encores until he winds up his big move. That breaks him.';
        else if (G.day >= 2 && G.day <= 4 && G.phase === 'battle' && !G.finales) t = 'Two Encores close together share the spotlight: the second is 35% stronger, and it builds from there.';
        else if (G.day <= 3 && G.phase === 'night' && !G.opened && n < 3 && G.star >= COST.star) t = 'Night time! You have enough Starlight for the Recruit Tent. Let\'s find someone new.';
        else if (G.day <= 3 && G.phase === 'night' && !G.opened && idle) t = 'Tap a booth and put a girl in it. In her own booth she earns double, and builds morale for tomorrow.';
        else if (G.day <= 2 && G.phase === 'night' && !G.opened) t = 'Booths are ready. Open the Carnival!';
        else if (G.day <= 2 && G.phase === 'open') t = 'Tap the stars and confetti that float up. Drag to walk along the midway.';
        else if (G.day <= 3 && G.phase === 'night' && G.opened) t = 'What a night! Spend some gold on booths or rehearsals (in Squad), then start the next day.';
        else if (G.phase === 'day' && (G.stage - 1) % 5 === 0 && G.stage > 1 && G.stage <= STAGES) t = `${A.name}. ${A.intro}`;
        else if (G.phase === 'day' && G.stage % 5 === 0 && G.stage <= STAGES) t = `${MONS[A.boss].name} is waiting at the end of this one. A treat from the Prize Counter might help.`;
        this.tip = t;
        $('coach').hidden = !t || this.settings.hush === t; if (t) $('coach-text').textContent = t;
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
        const [k, pose] = c.dataset.sprite.split(' '), w = c.clientWidth || 100, h = c.clientHeight || 100;
        if (!w) return;
        c.width = w * 2; c.height = h * 2;
        const x = c.getContext('2d'); x.scale(2, 2); const booth = k.startsWith('booth-');
        sprite(x, k, pose, w / 2, h - (booth ? 3 : 7), Math.min(h * (booth ? .92 : .84), w * (booth ? .95 : .9)));
    }

    draw_roster(G) {
        const free = G.phase === 'day' || G.phase === 'night', g = this.sel, d = GIRLS[g], o = G.girls[g], P = pool(G);
        const slot = (i) => { const k = G.squad[i]; return `<button class="slot ${k ? 'full' : ''} ${this.aim === i ? 'aim' : ''}" data-slot="${i}" ${free ? '' : 'disabled'} aria-label="${i < 2 ? 'Front' : 'Back'} place ${i % 2 + 1}: ${k ? GIRLS[k].name : 'empty'}">${k ? por(k) + `<span>${GIRLS[k].name}</span>` : '+'}</button>`; };
        let prof;
        if (o) {
            const s = girlStats(G, g, Math.max(0, G.squad.indexOf(g))), tc = trainCost(G, g), at = G.squad.indexOf(g), m = G.morale[g] || 0;
            prof = `<div class="prof" style="--c:${d.color}"><div><img class="pic" src="art/por-${g}.webp" alt="${d.name}"><canvas data-sprite="${g} ult"></canvas></div><div>
                <h3>${d.name} ${stars(o.star)}<small>${d.job} · Level ${o.lv}</small></h3>
                <div class="xp" style="--v:${o.xp / xpFor(o.lv)}" title="Experience"></div>
                <p><b>${ic('sun')} ${d.role}</b> · ${d.weapon}</p>
                <div class="stat"><span>${ic('hp')} ${s.max}</span><span>${ic('fight')} ${Math.round(s.atk)}</span><span>${ic('fast')} ${s.int.toFixed(2)} s</span><span>${ic('burst')} ${Math.round(s.crit * 100)}%</span></div>
                <p><b>${d.skill}</b> ${d.skillText}</p>
                <p><b>${ic('moon')} ${BOOTHS[d.booth].name}</b> Her own booth earns double and gives her ${d.morale.text} for the next battle.${m ? ` <span class="tag">Morale ${Math.round(m * 100)}%</span>` : ''}</p>
                <p class="dim">${o.star < MAX_STAR ? `Copies for the next star: ${o.dup} of ${DUPES[o.star]}` : 'Every star earned!'}</p>
                <div class="btns"><button class="btn" data-cmd='${JSON.stringify({ t: 'train', girl: g })}' ${free && tc && G.gold >= tc ? '' : 'disabled'}>${tc ? `Rehearse ${ic('gold', 'gold')} ${tc}` : `Level ${trainCap(G)} is the most for now`}</button>
                ${free ? [0, 1, 2, 3].filter((i) => i !== at).map((i) => ({ i, k: G.squad[i] })).filter(({ i, k }) => (at >= 0 ? true : !k || this.aim === i || !G.squad.includes(null))).slice(0, 4).map(({ i, k }) => `<button class="btn" data-cmd='${JSON.stringify({ t: 'slot', slot: i, girl: g })}'>${i < 2 ? 'Front' : 'Back'} ${i % 2 + 1}${k ? ` <small>swap ${GIRLS[k].name}</small>` : ''}</button>`).join('') : ''}
                ${free && at >= 0 && G.squad.filter(Boolean).length > 1 ? `<button class="btn" data-cmd='${JSON.stringify({ t: 'slot', slot: at, girl: null })}'>Rest</button>` : ''}</div></div></div>`;
        } else prof = `<div class="prof"><div><img class="pic" src="art/por-${g}.webp" alt="" style="filter:brightness(.12)"></div><div><h3>???<small>${d.job}</small></h3><p>${P.includes(g) ? 'She might be waiting in the Recruit Tent.' : 'Beat King Jelly and she may come looking for work.'}</p><p><b>${ic('moon')} ${BOOTHS[d.booth].name}</b> stands empty until she arrives.</p></div></div>`;
        $('roster-body').innerHTML = `<div class="form"><div class="lab">${ic('shield')} Front: takes 12% less damage</div><div class="lab">${ic('arrow')} Back: hits 6% harder</div>${[0, 1, 2, 3].map(slot).join('')}</div>${prof}
            <h3>Pair moves (${Object.keys(G.pairs).length} of ${Object.keys(PAIRS).length} found)</h3>${Object.entries(PAIRS).map(([k, q]) => `<p class="pair ${G.pairs[k] ? '' : 'dim'}">${G.pairs[k] ? `<b>${q.name}</b> ${q.text}` : '<b>???</b> Two Encores, close together, in the right order.'}</p>`).join('')}
            <h3>The troupe (${Object.keys(G.girls).length} of ${GIRL_IDS.length})</h3><div class="girls">${GIRL_IDS.map((k) => { const q = G.girls[k]; return `<button class="gc ${q ? '' : 'no'} ${k === g ? 'sel' : ''}" data-sel="${k}" aria-label="${q ? GIRLS[k].name : 'Someone you have not met'}">${por(k)}${q ? `<em>Lv ${q.lv}</em>` : ''}<span>${q ? `${GIRLS[k].name}<br>${stars(q.star)}` : '???'}</span></button>`; }).join('')}</div>`;
    }

    draw_booths(G) {
        const night = G.phase === 'night', owned = Object.keys(G.girls), at = (g) => BOOTH_IDS.find((b) => G.assign[b] === g);
        $('booths-body').innerHTML = `<p>${G.assign.stage ? '' : 'Without a Main Stage act, the crowd stays small. '}Expect about <b>${expected(G)}</b> guests tonight.</p>
            <button class="btn primary" data-cmd='{"t":"auto"}' ${night ? '' : 'disabled'}>Everyone to her own booth</button>
            ${BOOTH_IDS.map((b) => {
                const d = BOOTHS[b], lv = G.booths[b], g = G.assign[b], r = rate(G, b), k = upgradeCost(G, b), can = k && night && G.gold >= k.gold && G.cloth >= k.cloth && G.tickets >= k.tickets;
                return `<section class="bh ${g ? 'lit' : ''}" id="bh-${b}"><canvas data-sprite="booth-${b} ${lv >= 3 ? 'v2' : 'v1'}"></canvas><div><h3>${d.name} <span class="dim">Lv ${lv}</span></h3><p>${d.text}</p>
                <p>${g ? `${r.synergy ? '<span class="tag">Her own booth: x2 and morale</span>' : '<span class="tag off">Standing in</span>'}${r.stage ? ' <span class="tag">Next to the stage +20%</span>' : ''} about <b>${r.gold.toFixed(r.gold < 10 ? 1 : 0)}</b> gold a visit` : '<span class="tag off">Closed: nobody works here</span>'}</p></div>
                <div class="staff">${owned.map((q) => `<button class="wk ${q === d.girl ? 'hers' : ''} ${q === g ? 'on' : ''} ${at(q) ? 'busy' : ''}" data-cmd='${JSON.stringify({ t: 'assign', booth: b, girl: q === g ? null : q })}' ${night ? '' : 'disabled'} aria-label="${q === g ? 'Send ' + GIRLS[q].name + ' home' : 'Put ' + GIRLS[q].name + ' here'}${q === d.girl ? ' (her own booth)' : ''}">${por(q)}</button>`).join('')}</div>
                <div class="up">${k ? `<button class="btn" data-cmd='${JSON.stringify({ t: 'upgrade', booth: b })}' ${can ? '' : 'disabled'}>Upgrade to ${lv + 1}${lv + 1 === 3 ? ' ' + ic('crown') : ''}</button> ${cost(G, k)}` : '<span class="tag">Top level!</span>'}</div></section>`;
            }).join('')}`;
    }

    draw_recruit(G) {
        const dc = draftCost(G), D = G.draft;
        $('recruit-x').hidden = !!D;
        if (!D) this.eye = null;
        const what = (g) => { const d = GIRLS[g], o = G.girls[g], need = !o && fills(G, g); return { d, o, need: need ? `<span class="need">${need.text}</span>` : '', tag: !o ? 'New!' : o.star >= MAX_STAR ? 'Keepsake: 120 gold' : `Copy ${o.dup + 1} of ${DUPES[o.star]} for ${'★'.repeat(o.star + 1)}` }; };
        if (D && this.eye !== null) {                                    // one card, up close: a slip of the finger never costs a draft
            const g = D.cards[this.eye], { d, o, need, tag } = what(g);
            $('recruit-body').innerHTML = `<div class="closeup" style="--c:${d.color}">${por(g, d.name)}<div><h3>${d.name}<small>${d.job} · ${d.role}</small></h3><em class="${o ? 'dup' : ''}">${tag}</em>${need}
                <p><b>${ic('sun')} ${d.skill}</b> ${d.skillText}</p><p><b>${ic('moon')} ${BOOTHS[d.booth].name}</b> ${BOOTHS[d.booth].text}</p><p>Her own booth gives her ${d.morale.text} for the next battle.</p></div></div>
                <div class="offer"><button class="btn" data-eye="-">Look at the others</button><button class="btn primary" data-cmd='${JSON.stringify({ t: 'pick', i: this.eye })}'>Choose ${d.name}</button></div>`;
            return;
        }
        $('recruit-body').innerHTML = D ? `<p class="plate">Three performers step into the light. Tap one to meet her.</p><div class="cards">${D.cards.map((g, i) => {
            const { d, o, need, tag } = what(g);
            return `<button class="card" data-eye="${i}" data-girl="${g}" style="border-color:${d.color}">${por(g, d.name)}<b>${d.name}</b><span class="does">${d.short}</span><span class="more">${ic('moon')} ${BOOTHS[d.booth].name}</span>${need}<em class="${o ? 'dup' : ''}">${tag}</em></button>`; }).join('')}</div>
            <div class="offer"><button class="btn" data-cmd='{"t":"reroll"}' ${G.tickets >= COST.reroll ? '' : 'disabled'}>Three others ${ic('ticket', 'tickets')} ${COST.reroll}</button></div>`
            : `<div class="stagebox"><p>${this.news || 'Who will step into the light tonight?'}</p></div><div class="offer">
            <button class="btn primary" data-cmd='{"t":"draft","star":true}' ${G.star >= COST.star ? '' : 'disabled'}>${ic('star4', 'Starlight')} ${COST.star} Starlight draft<small>always someone new, while there is anyone new</small></button>
            <button class="btn" data-cmd='{"t":"draft"}' ${G.gold >= dc ? '' : 'disabled'}>${ic('gold', 'gold')} ${dc} Gold draft<small>costs more each time tonight</small></button></div>`;
    }

    draw_prizes(G) {
        $('prizes-body').innerHTML = Object.entries(TREATS).map(([id, t]) => `<div class="treat"><span aria-hidden="true">${ic(t.icon)}</span><div><b>${t.name}</b><p>${t.text}</p></div><button class="btn" data-cmd='${JSON.stringify({ t: 'treat', id })}' ${!G.treats[id] && G.tickets >= t.cost ? '' : 'disabled'}>${G.treats[id] ? 'Packed!' : `${ic('ticket', 'tickets')} ${t.cost}`}</button></div>`).join('');
    }

    draw_guide(G) {
        const met = new Set(); for (let s = 1; s <= Math.min(STAGES, G.stage); s++) waves(s).flat().forEach(([k]) => met.add(k));
        $('guide-body').innerHTML = AREAS.map((a) => `<h3>${a.name}</h3><div class="mons">${[...a.mobs, a.boss].map((k) => { const m = MONS[k], y = met.has(k); return `<div class="mon ${y ? '' : 'no'}"><canvas data-sprite="${k} ${m.boss ? 'hit' : 'idle'}"></canvas><b>${y ? m.name : '???'}</b><p>${y ? m.text : 'Not met yet.'}</p></div>`; }).join('')}</div>`).join('');
    }

    draw_result(G) {
        const r = G.result; if (!r) return;
        const tot = Math.max(1, ...Object.values(r.hurt)), loot = [['gold', r.gold], ['ticket', r.tickets], ['star4', r.star], ['cloth', r.cloth]].filter(([, n]) => n);
        $('result-body').innerHTML = `<h2 class="banner">${r.gala ? ic('crown') + ' The Grand Gala!' : r.won ? (r.boss ? ic('crown') + ' Boss beaten!' : ic('popper') + ' Stage cleared!') : 'Knocked off the road'}</h2>
            <p>${r.gala ? 'The Duke has given up, and bought a season ticket. The Twilight Midway is the greatest show in the land! The road goes on for as long as you like.' : r.won ? `Stage ${r.stage} is safe. ${r.boss && r.stage < STAGES ? 'A new land lies ahead.' : 'The lamps are being lit.'}` : 'Nobody is hurt, only grumpy. Morale from the booths, a treat or a rehearsal will help. The stage will wait.'}</p>
            <div class="loot">${loot.map(([n, v]) => `<span>${ic(n)} +${v}</span>`).join('')}</div>
            ${r.cart ? '<p>The candy cart made it through: 5 tickets and 3 materials more.</p>' : ''}
            ${Object.entries(r.hurt).sort((a, b) => b[1] - a[1]).map(([g, n]) => `<div class="mvp">${por(g)}<span>${GIRLS[g].name}</span><div class="xp" style="--v:${n / tot}"></div><b>${fmt(n)}</b></div>`).join('')}
            <p>${r.up.length ? `Level up: <b>${r.up.map((g) => `${GIRLS[g].name} (${G.girls[g].lv})`).join(', ')}</b>` : `Everyone learned something: +${r.xp} experience.`}</p>
            <div class="sheet-foot"><button class="btn primary" id="btn-dusk">${ic('tent')} On to the carnival</button></div>`;
        $('btn-dusk').onclick = () => this.go('dusk');
    }
    draw_summary(G) {
        const N = G.night; if (!N) return;
        const best = Object.entries(N.by).sort((a, b) => b[1] - a[1])[0], joy = N.served ? N.moodSum / N.served : 0;
        $('summary-body').innerHTML = `<h2 class="banner">${ic('tent')} Lights out!</h2><p>${N.served} guests, ${N.visits} visits, and the crowd went home ${joy > 88 ? 'singing' : joy > 74 ? 'smiling' : 'content'}.</p>
            <div class="loot"><span>${ic('gold')} +${N.gold}</span><span>${ic('ticket')} +${N.tickets}</span>${N.star ? `<span>${ic('star4')} +${N.star}</span>` : ''}</div>
            ${best ? `<p>Best booth: <b>${BOOTHS[best[0]].name}</b> with ${best[1]} gold.${N.tipGold ? ` You caught ${N.tipGold} gold in tips.` : ''}</p>` : ''}
            <p>${Object.keys(G.morale).length ? `Morale for tomorrow: ${Object.keys(G.morale).map((g) => `<span class="tag">${GIRLS[g].name} ${GIRLS[g].morale.text}</span>`).join(' ')}` : 'Nobody worked her own booth, so there is no morale for tomorrow.'}</p>
            <div class="sheet-foot"><button class="btn primary" data-close>Count the takings</button></div>`;
    }

    // ------------------------------------------------------------------ news from the sim
    onEvents(G, events) {
        for (const e of events) {
            const n = e.girl && GIRLS[e.girl]?.name;
            if (e.type === 'result') this.open('result');
            else if (e.type === 'closed') this.open('summary');
            else if (e.type === 'joined') { this.news = `<b>${n}</b> joins the troupe! “${GIRLS[e.girl].line}”`; this.sel = e.girl; this.toast(`${n} joins the troupe!`); }
            else if (e.type === 'starup') { this.news = `${n} is now ${'★'.repeat(e.star)}!`; this.toast(`${n} earned a star: ${'★'.repeat(e.star)}`); }
            else if (e.type === 'copy') { this.news = `Another ${n}. ${e.need - e.dup} more for her next star.`; }
            else if (e.type === 'keepsake') this.news = `${n} leaves a keepsake worth ${e.gold} gold.`;
            else if (e.type === 'wave' && e.elite) this.toast(`Big ${e.name}!`);
            else if (e.type === 'caught') this.toast(`Caught the thief! +${e.n} gold`);
            else if (e.type === 'fled') this.toast('The thief got away with the sack.');
            else if (e.type === 'ult' && e.pair && G.pairs[e.pair] === 1) this.toast(`New pair move: ${PAIRS[e.pair].name}!`);
            else if (e.type === 'upgrade') this.toast(`${BOOTHS[e.booth].name} is now level ${e.lv}${e.lv === 3 ? ': a grand new look!' : e.lv === MAX_BOOTH ? ': the very best!' : ''}`);
            else if (e.type === 'dawn' || e.type === 'dusk') this.news = '';
        }
        if (events.some((e) => ['joined', 'starup', 'copy', 'keepsake'].includes(e.type))) this.paint();
    }
}
