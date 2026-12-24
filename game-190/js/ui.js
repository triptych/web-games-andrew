// The DOM layer: the HUD, the pages and the storybook. Reads G, and asks for changes through `act`.
import { VERSION, ENERGY, SEASON_DAYS, DAY_START } from './config.js';
import { ITEMS, SEASONS, SEASON_NOTE, PROJECTS, GOALS, PLACE, TOOL, LOOKS } from './sim/data.js';
import { bar, goal, focus, hearts } from './sim/game.js';
import { sceneLine } from './sim/people.js';
import { PEOPLE } from './sim/story/cast.js';
import { PAGES, TAB_IDS, icon, pic, esc, heartsRow } from './ui/pages.js';
import { morph } from './ui/morph.js';

const $ = (id) => document.getElementById(id);
const SUB = { they: ['they', 'them', 'their'], she: ['she', 'her', 'her'], he: ['he', 'him', 'his'] };

export class UI {
    constructor({ audio, settings, act, onSettings, onDelete, onMenu, onNew }) {
        Object.assign(this, { audio, settings, act, onMenu }); this.stack = []; this.s = { shop: 'buy' }; this.page = null; this.vnKey = ''; this.shown = 0; this.full = ''; this.quietUntil = 0; this.barKey = ''; this.look = 0; this.banners = [];
        $('version').textContent = 'v' + VERSION;
        // a press that began outside a screen must not click inside it when it lifts
        let downIn = null; window.addEventListener('pointerdown', (e) => { downIn = e.target.closest?.('.screen, #vn') || null; }, { capture: true });
        for (const el of document.querySelectorAll('.screen, #vn')) el.addEventListener('click', (e) => { if (e.detail && downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => this.back());
        for (const id of ['title', 'pause']) $(id).addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) { audio.play('click'); onMenu(b.dataset.act); } });
        $('panel').addEventListener('click', (e) => { if (e.target.id === 'panel') { this.back(); return; } const b = e.target.closest('[data-act]'); if (b) this.press(b); });
        $('btn-pause').addEventListener('click', () => onMenu('pause'));
        $('btn-menu').addEventListener('click', () => this.open('bag'));
        $('goal').addEventListener('click', () => { this.s.bsect = 'goals'; this.open('book'); });
        $('bar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { audio.play('click'); this.act({ type: 'hold', id: b.dataset.id }); } });
        $('bar').addEventListener('wheel', (e) => { $('bar').scrollLeft += e.deltaY + e.deltaX; }, { passive: true });
        // the storybook
        $('vn-box').addEventListener('click', (e) => { if (!e.target.closest('button')) this.vnNext(); }); $('vn-bg').addEventListener('click', () => this.vnNext()); $('vn-cg').addEventListener('click', () => this.vnNext()); $('vn-face').addEventListener('click', () => this.vnNext());
        $('vn-next').addEventListener('click', () => this.vnNext()); $('vn-skip').addEventListener('click', () => this.vnSkip());
        $('vn-choices').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.vnChoose(+b.dataset.k); });
        $('vn-gift').addEventListener('click', () => { this.s.who = this.G.scene?.who; this.open('gift'); });
        // a new colony
        $('new-look').innerHTML = Array.from({ length: LOOKS }, (_, k) => `<button type="button" data-k="${k}" class="${k ? '' : 'on'}" aria-label="Look ${k + 1}">${pic(`walk/look${k}_s0`)}</button>`).join('');
        const pickOne = (el, b) => { for (const x of el.children) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); } audio.play('click'); };
        $('new-look').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { this.look = +b.dataset.k; pickOne($('new-look'), b); } });
        $('new-pron').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pickOne($('new-pron'), b); });
        $('new-form').addEventListener('submit', (e) => { e.preventDefault(); onNew({ name: $('new-name').value.replace(/[<>{}|]/g, '').trim().slice(0, 14) || 'Robin', pron: $('new-pron').querySelector('.on').dataset.v, look: this.look }); });
        // settings
        const S = { sfx: 'set-sfx', music: 'set-music', voice: 'set-voice', pace: 'set-pace', zoom: 'set-zoom', instant: 'set-instant', calm: 'set-calm' };
        for (const k in S) { const el = $(S[k]); if (el.type === 'checkbox') el.checked = !!settings[k]; else el.value = settings[k]; el.addEventListener('input', () => { settings[k] = el.type === 'checkbox' ? el.checked : +el.value; onSettings(settings); if (k === 'sfx') audio.play('click'); }); }
        $('set-delete').addEventListener('click', () => this.ask('Delete your colony?', 'This cannot be undone.', () => { onDelete(); this.toast('Saved colony deleted.'); }));
        $('confirm-yes').addEventListener('click', () => { const f = this.yes; this.yes = null; this.close('confirm'); f?.(); });
    }

    // ------------------------------------------------------------------ screens
    show(id) { const el = $(id); el.hidden = false; el.style.zIndex = 50 + this.stack.length + 1; this.stack = this.stack.filter((s) => s !== id).concat(id); this.focusFirst(id); }
    close(id) { $(id).hidden = true; this.stack = this.stack.filter((s) => s !== id); if (id === 'panel') this.page = null; this.quietUntil = performance.now() + 220; if (this.top) this.focusFirst(this.top); else document.activeElement?.blur?.(); }
    closeAll() { for (const id of [...this.stack]) this.close(id); }
    get top() { return this.stack.at(-1) || null; }
    back() { const t = this.top; if (!t || t === 'title') return; if (t === 'panel' && this.page === 'report') { this.act({ type: 'report' }); } this.audio.play('click'); this.close(t); }
    ask(head, text, yes) { $('confirm-head').textContent = head; $('confirm-text').textContent = text; this.yes = yes; this.show('confirm'); }
    items(root) { return [...root.querySelectorAll('button, select, input, a[href]')].filter((b) => b.offsetParent !== null && !b.disabled); }
    focusFirst(id) { const el = $(id), l = this.items(el); (el.querySelector('.tab.on') || l.find((b) => b.classList.contains('primary')) || l[0])?.focus({ preventScroll: true }); }
    /** Arrow keys and the d-pad: to the nearest control in that direction. */
    move(dx, dy) {
        const root = this.top ? $(this.top) : $('vn'), l = this.items(root), a = document.activeElement; if (!l.length) return; if (!l.includes(a)) { l[0].focus(); return; }
        const r = a.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bd = 1e9;
        for (const b of l) { if (b === a) continue; const q = b.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, al = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx); if (al < 4) continue; const d = al + off * 2.2; if (d < bd) { bd = d; best = b; } }
        best?.focus(); best?.scrollIntoView({ block: 'nearest' });
    }
    open(page, extra) { Object.assign(this.s, extra); if (page === 'people' && !extra) this.s.who = null; const same = this.page === page; this.page = page; if (!this.stack.includes('panel')) this.show('panel'); this.draw(); if (!same) { $('panel-in').scrollTop = 0; this.focusFirst('panel'); } this.audio.play('page'); }
    draw() { if (this.page) { $('panel-in').className = 'sheet wide p-' + this.page; morph($('panel-in'), PAGES[this.page](this.G, this.s)); } }
    tab(d) { const k = TAB_IDS.indexOf(this.page); if (k >= 0) this.open(TAB_IDS[(k + d + TAB_IDS.length) % TAB_IDS.length]); }
    do(c, ok) { const why = this.act(c); if (why) { this.toast(why); this.audio.play('plop', { rate: 0.7 }); } else ok?.(); this.draw(); return !why; }
    press(b) {
        const { act, id, n, k } = b.dataset, s = this.s, tick = () => this.audio.play('click');
        switch (act) {
            case 'close': this.back(); break; case 'tab': this.open(id); break;
            case 'pick': s.item = id; tick(); this.draw(); break; case 'find': s.find = id; tick(); this.draw(); break; case 'sect': s.sect = id; tick(); this.draw(); break; case 'bsect': s.bsect = id; tick(); this.draw(); break;
            case 'who': s.who = id || null; tick(); this.draw(); $('panel-in').scrollTop = 0; break; case 'shop': s.shop = id; tick(); this.draw(); break; case 'amt': s.n = n === 'all' ? 'all' : +n; tick(); this.draw(); break;
            case 'hold': this.do({ type: 'hold', id }, () => this.close('panel')); break;
            case 'eat': case 'cook': this.do({ type: act, id }); break; case 'craft': this.do({ type: act, id, n: +n || 1 }); break; case 'upgrade': this.do({ type: act }); break; case 'animal': this.do({ type: act, k: id }); break; case 'order': this.do({ type: act, k: +id }); break;
            case 'build': this.do({ type: act, id }, () => this.toast(`${PROJECTS[id].name} will be ready in the morning.`)); break;
            case 'sell': this.do({ type: act, item: id, n: s.n === 'all' ? 9999 : s.n || 1 }); break; case 'buy': this.do({ type: act, item: id, n: s.n === 'all' ? 10 : s.n || 1 }); break;
            case 'fill': this.do({ type: act, i: s.i, k: +k || 0, item: id }, () => this.close('panel')); break;
            case 'sleep': this.close('panel'); this.sleep(); break; case 'report': this.do({ type: 'report' }, () => this.close('panel')); break;
            case 'give': { const who = s.who; if (this.G.scene) for (let q = 0; q < 9 && this.G.scene; q++) this.act({ type: 'next' }); const why = this.act({ type: 'gift', who, item: id }); if (why) this.toast(why); this.close('panel'); break; }
            case 'part': this.ask('Go back to being friends?', `${PEOPLE[id].short} will understand. It will take time to be this close again.`, () => { this.close('panel'); this.act({ type: 'part', who: id }); }); break;
        }
    }
    sleep() { const f = $('fade'); f.classList.add('on'); this.asleep = true; setTimeout(() => { this.act({ type: 'sleep' }); this.asleep = false; f.classList.remove('on'); }, 750); }

    // ------------------------------------------------------------------ HUD
    hud(G, hint) {
        this.G = G; const m = Math.floor(G.t / 10) * 10, h = Math.floor(m / 60), en = Math.round(G.energy);
        morph($('clock'), `${pic(G.t >= 19 * 60 || G.t < DAY_START ? 'item/moon' : ['item/blossom', 'item/sun', 'item/leaf', 'item/moon'][G.season])}<span><b>${SEASONS[G.season]} ${G.day}</b><small>${h % 24}:${String(m % 60).padStart(2, '0')} ${{ clear: '', rain: '🌧', snow: '❄' }[G.weather]}${G.day === SEASON_DAYS ? ' 🏮' : ''}</small></span>`);
        morph($('stats'), `<span class="chip money">${pic('item/coin')}<b>${G.credits.toLocaleString('en')}</b></span><span class="chip en${en < 20 ? ' low' : ''}" role="img" aria-label="Energy ${en}">${pic('item/bolt')}<span class="meter"><i style="width:${en / ENERGY * 100}%"></i></span></span><span class="chip bl" role="img" aria-label="Bloom ${Math.floor(G.bloom * 100)} percent">${pic('item/blossom')}<b>${Math.floor(G.bloom * 100)}%</b></span>`);
        const g = goal(G); $('goal').hidden = !g; if (g) morph($('goal'), `<small>Next</small> ${g.text}`);
        const list = bar(G), key = list.map((k) => k + (G.inv[k] || '')).join() + G.held + G.tool;
        if (key !== this.barKey) {
            const moved = this.barHeld !== G.held; this.barKey = key; this.barHeld = G.held;
            morph($('bar'), list.map((k, n) => `<button data-k="${k}" data-id="${k}" class="${k === G.held ? 'on' : ''}" aria-pressed="${k === G.held}" aria-label="${k === 'tool' ? TOOL[G.tool].name : k === 'lift' ? 'Pick things up' : ITEMS[k].name}">${k === 'tool' ? `<span class="ic">${pic('item/tool')}</span>` : k === 'lift' ? `<span class="ic">${pic('item/lift')}</span>` : icon(k)}${G.inv[k] ? `<b>${G.inv[k]}</b>` : ''}${n < 9 ? `<i>${n + 1}</i>` : ''}</button>`).join(''));
            if (moved) { const on = $('bar').querySelector('.on'); if (on) $('bar').scrollLeft = on.offsetLeft - $('bar').clientWidth / 2 + on.clientWidth / 2; }
        }
        const f = focus(G), b = $('btn-act'); b.classList.toggle('idle', !f); b.firstElementChild.textContent = f ? f.label : 'Use'; document.body.classList.toggle('keys', hint === 'E');
    }
    showHud(on) { $('hud').hidden = !on; }

    // ------------------------------------------------------------------ the storybook
    words(t) { const s = SUB[this.G.pron] || SUB.they; return t.replace(/\{name\}/g, this.G.name).replace(/\{they\}/g, s[0]).replace(/\{them\}/g, s[1]).replace(/\{their\}/g, s[2]); }
    vn(G, dt) {
        this.G = G; const s = G.scene, el = $('vn');
        if (!s) { if (!el.hidden) { el.hidden = true; this.vnKey = ''; this.quietUntil = performance.now() + 250; if (!this.top) document.activeElement?.blur?.(); } return; }
        if (el.hidden) { el.hidden = false; this.voiced = null; el.classList.remove('in'); void el.offsetWidth; el.classList.add('in'); }
        const l = sceneLine(G), key = [s.id, s.i, s.sub ? s.j : -1, s.cg].join('|');
        if (key !== this.vnKey) {
            this.vnKey = key; const say = s.id === 'say'; el.classList.toggle('say', say); $('vn-skip').hidden = say;
            const bg = s.bg ? `url(art/bg/${s.bg}.webp)` : ''; if (this.bg !== bg) { this.bg = bg; $('vn-bg').style.backgroundImage = bg; }
            $('vn-cg').hidden = !s.cg; if (s.cg) Object.assign($('vn-cg').style, { backgroundImage: `url(art/cg/${s.cg}.webp)`, backgroundPosition: `${{ nao: 30, tamsin: 32, oona: 62, marisol: 56 }[s.cg] || 50}% 30%` });
            const box = $('vn-choices');
            if (l?.c) { box.innerHTML = l.c.map((c, k) => `<button class="btn" data-k="${k}"><i>${k + 1}</i>${esc(this.words(c[0]))}</button>`).join(''); this.shown = this.full.length; $('vn-text').textContent = this.full; box.firstElementChild.focus({ preventScroll: true }); } else {
                box.innerHTML = ''; const cut = l.indexOf('|'), tag = l.slice(0, cut), dot = tag.indexOf('.'), who = !tag || tag === 'me' ? tag : dot > 0 ? tag.slice(0, dot) : s.who, face = dot > 0 ? tag.slice(dot + 1) : tag;
                this.full = this.words(l.slice(cut + 1)); this.shown = this.settings.instant ? this.full.length : 0;
                const p = PEOPLE[who], img = $('vn-face'); el.classList.toggle('narr', !p);
                if (p) { const src = `art/face/${who}_${face}.webp`; if (img.getAttribute('src') !== src) img.src = src; img.hidden = !!s.cg; img.classList.remove('off'); $('vn-box').style.setProperty('--c', p.color); if (this.voiced !== who) { this.voiced = who; this.audio.voice(who, face); } } else if (s.who && !s.cg && img.src) img.classList.add('off');
                if (!s.who && !p) img.hidden = true;
                morph($('vn-name'), p ? `${p.name}${G.people[who]?.met ? heartsRow(G.people[who]) : ''}` : who === 'me' ? esc(G.name) : ''); $('vn-name').hidden = !p && who !== 'me';
                $('vn-gift').hidden = !say || !G.people[s.who]?.met || (G.people[s.who].gifted && !G.inv.bouquet && !G.inv.twinring);
            }
            $('vn-next').hidden = !!l?.c; $('vn-foot').hidden = !!l?.c; if (!l?.c && !this.top) $('vn-next').focus({ preventScroll: true });
        }
        if (this.shown < this.full.length) this.shown = Math.min(this.full.length, this.shown + dt * 62);
        const t = this.full.slice(0, Math.floor(this.shown)); if ($('vn-text').textContent !== t) $('vn-text').textContent = t;
    }
    vnNext() { if (!this.G?.scene || this.top || sceneLine(this.G)?.c) return; if (this.shown < this.full.length) { this.shown = this.full.length; return; } this.audio.play('click', { vol: 0.6 }); this.act({ type: 'next' }); }
    vnChoose(k) { if (!sceneLine(this.G)?.c?.[k]) return; this.audio.play('click'); this.act({ type: 'choose', k }); }
    vnSkip() { for (let q = 0; q < 200 && this.G.scene && !sceneLine(this.G)?.c; q++) this.act({ type: 'next' }); }

    // ------------------------------------------------------------------ news
    toast(text, k) {
        const box = $('toasts'), same = [...box.children].find((e) => e.dataset.t === text); if (same) same.remove(); while (box.children.length > 3) box.firstElementChild.remove();
        const el = document.createElement('div'); el.className = 'toast'; el.dataset.t = text; el.innerHTML = `${k ? pic(k) : ''}<span></span>`; el.lastElementChild.textContent = text; box.appendChild(el); setTimeout(() => el.remove(), 3600);
    }
    banner(head, text) { this.banners.push([head, text]); if (this.banners.length === 1) this.nextBanner(); }
    nextBanner() { const b = this.banners[0]; if (!b) return; const el = $('banner'); el.innerHTML = '<b></b><span></span>'; el.children[0].textContent = b[0]; el.children[1].textContent = b[1]; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); setTimeout(() => { el.classList.remove('on'); this.banners.shift(); this.nextBanner(); }, 3300); }
    onEvents(G, ev) {
        this.G = G;
        for (const e of ev) switch (e.type) {
            case 'note': this.toast(e.text); break; case 'found': this.toast(`New in your field book: ${ITEMS[e.item].name}`); break; case 'late': this.toast('It is getting late. Bed sounds good.', 'item/moon'); break;
            case 'plant': if (e.off) this.toast('It is asleep: wrong season. A Season Lamp would wake it.'); break; case 'reel': this.toast(e.missed ? 'It got away!' : 'Reeled in too early.'); break;
            case 'catch': this.toast(`You caught a ${ITEMS[e.item].name}!`); break; case 'star': this.toast('A star-touched one! Twice the harvest.'); break; case 'animal': this.toast(`${e.name} moves in!`); break; case 'order': this.toast(`${PEOPLE[e.who].short} is grateful. +${e.pay}`, 'item/coin'); break;
            case 'heart': this.toast(`${PEOPLE[e.who].name}: ${e.n} heart${e.n === 1 ? '' : 's'}`, 'item/heart'); break; case 'wish': this.toast('The water hums. Everyone feels a little fonder of you.'); break; case 'upgrade': this.toast(`${TOOL[e.level].name}!`, 'item/tool'); break; case 'built': this.banner(PROJECTS[e.id].name, 'is finished'); break;
            case 'goal': this.banner('Done!', GOALS.find((g) => g.id === e.id).text); break; case 'season': this.banner(SEASONS[e.season], SEASON_NOTE[e.season]); break; case 'date': this.banner('♥', `You and ${PEOPLE[e.who].short} are together`); break; case 'engaged': this.banner('Engaged!', 'The wedding is in a couple of days'); break; case 'wed': this.banner('Just married', `${G.name} and ${PEOPLE[e.who].short}`); break; case 'charter': this.banner('The Charter is signed', 'Starfallow is home'); break;
            case 'craft': if (PLACE[e.id]) this.act({ type: 'hold', id: e.id }); break;
            case 'machine': this.open('machine', { i: e.i }); break;
            case 'open': this.enter(G, e.id); break;
        }
    }
    enter(G, id) {
        if (id === G.building) { this.toast(`${PROJECTS[id].name} will be ready in the morning.`); return; }
        const to = { cabin: 'home', ship: 'colony', stall: 'shop', board: 'orders', galley: 'cook', barn: 'animals', workshop: 'craft', lab: 'book' }[id]; if (to) { this.open(to); return; }
        if (id === 'fountain') { const why = this.act({ type: 'wish' }); if (why) this.toast(why); } else if (id === 'observatory') this.toast(`Tomorrow: ${G.tomorrow === 'clear' ? 'clear skies' : G.season === 3 ? 'snow' : 'rain'}.`, 'item/moon'); else if (id === 'pad') this.toast('Trade is open. Everything you sell earns 15% more.', 'item/coin'); else if (id === 'dome') this.toast('Warm air, wet leaves, somebody laughing. You made this.', 'item/blossom');
    }
}
export { hearts };
