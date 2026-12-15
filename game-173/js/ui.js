// The DOM layer: the HUD, the dialogue box, the garden bar, the evening panel, the ledger and friends sheets,
// toasts and menus. Reads the sim; changes it only by handing commands to main.js (this.act).

import { VERSION, UPGRADES, FESTIVAL_DAY, MAX_HEARTS, TYPE_CPS, COLS, CHEER_PTS, CHEER_MAX } from './config.js';
import { CAST, CUSTOMERS } from './sim/data/cast.js';
import { FLOWERS, FERTS, KITS, BOUQUET, UI_ICONS, UI_ICONS2, itemInfo, qty } from './sim/data/items.js';
import { QUESTS, TIPS } from './sim/data/story.js';
import {
    count, ready, canGrow, yieldOf, hearts, energyMax, catalog, wholesale, bouquetValue, visitsToday, requests,
    chapter, friends, helperDay, shipRate,
} from './sim/game.js';
import { REST_ENERGY } from './config.js';
import { porUrl } from './view/stage.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ATLAS_ROWS = 8;
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Day 1 is a Monday, so Juniper's Saturdays (game.js helperDay) fall on days 6, 13, 20 and 27. */
export const weekday = (day) => WEEK[(day - 1) % 7];
/** "Story: chapter 2 of 3 at 4 ♥", "…in 2 days", "…once something happens", "Story complete ✓". */
function storyLine(G, who) {
    const c = chapter(G, who);
    if (!c) return 'Story complete ✓';
    const k = `Chapter ${c.k} of ${c.of}`;
    if (c.ready) return `✦ ${k} is ready: they may drop by, or spend the evening with them`;
    const n = c.need;
    if (n.hearts) return `${k} at ${n.hearts} ♥`;
    if (n.wait) return `${k} in ${n.wait} day${n.wait > 1 ? 's' : ''}`;
    return `${k}: ${esc(n.hint)}`;
}
const KIND_NAME = { raised: 'raised bed', cloche: 'under a glass cloche', frame: 'cold frame' };
const SPEED = { slow: 0.55, normal: 1, fast: 2.2, instant: 0 };

/** The icon for any item id, as an <i> using the painted sheet. */
export function iconHtml(id, cls = '') {
    let idx, seed = false;
    if (id === 'coins') idx = UI_ICONS.coins;
    else if (id === 'ribbon') idx = UI_ICONS.ribbon;
    else if (id === 'bouquet') idx = BOUQUET.icon;
    else if (id.startsWith('seed:')) { idx = FLOWERS[id.slice(5)].icon; seed = true; }
    else if (FLOWERS[id]) idx = FLOWERS[id].icon;
    else if (FERTS[id]) idx = FERTS[id].icon;
    else if (KITS[id]) idx = KITS[id].icon;
    else if (id in UI_ICONS2) idx = UI_ICONS2[id];
    else idx = 0;
    // art/items.webp is 4 columns by ATLAS_ROWS rows
    const x = (idx % 4) * 100 / 3, y = Math.floor(idx / 4) * 100 / (ATLAS_ROWS - 1);
    return `<i class="ico ${seed ? 'seed' : ''} ${cls}" style="background-position:${x}% ${y}%"></i>`;
}

/** 'who: text', 'who.happy: text' or '> narration' → parts. */
export function parseLine(line, name) {
    if (typeof line !== 'string') return null;
    if (line.startsWith('> ')) return { who: null, happy: false, text: line.slice(2), narr: true };
    const m = /^(\w+)(\.happy)?: ([\s\S]*)$/.exec(line);
    if (!m) return { who: null, happy: false, text: line, narr: true };
    return { who: m[1], happy: !!m[2], text: m[3].replace(/\{name\}/g, name), narr: false };
}

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, act }) {
        this.audio = audio;
        this.settings = settings;
        this.act = act;
        this.G = null;
        this.stack = [];
        this.ledgerTab = 'order';
        this.friendsTab = 'friends';
        this.bqPick = [];
        this.picker = null;           // 'sow' | 'fert' | null
        this.typing = null;           // { full, shown, t, who }
        this.lineKey = null;
        $('version').textContent = 'v' + VERSION;
        document.querySelector('#hud [data-icon=coins]').outerHTML = iconHtml('coins');

        // A press that began outside a screen (the finger that opened it) must not click inside it when it lifts.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) {
            b.addEventListener('click', () => { audio.sfx('page', 0.5); this.closeTop(); });
        }

        const sfx = $('set-sfx'), music = $('set-music'), blips = $('set-blips'), speed = $('set-speed');
        sfx.value = settings.sfx; music.value = settings.music; blips.checked = settings.blips; speed.value = settings.speed;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, blips: blips.checked, speed: speed.value });
            onSettings(settings);
        };
        for (const el of [sfx, music, blips, speed]) el.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        // tabs
        $('ledger-tabs').addEventListener('click', (e) => {
            const t = e.target.closest('.tab'); if (!t) return;
            this.ledgerTab = t.dataset.tab; this.audio.sfx('page', 0.5); this.renderLedger();
        });
        $('friends-tabs').addEventListener('click', (e) => {
            const t = e.target.closest('.tab'); if (!t) return;
            this.friendsTab = t.dataset.tab; this.audio.sfx('page', 0.5); this.renderFriends();
        });
        $('ledger-body').addEventListener('click', (e) => this.ledgerClick(e));
        $('outing-body').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-who]');
            if (!b || b.disabled) return;
            this.closeScreen('outing');
            this.act({ t: 'visit', who: b.dataset.who });
        });
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // screens share a z-index and would stack in page order: Settings would open under the pause menu
        $(id).style.zIndex = 50 + this.stack.length;
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
        else document.activeElement?.blur?.();
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    // on a touch screen a focus ring on the first button is just noise (the name box still gets focus)
    focusFirst(id) { if (id === 'name' || !matchMedia('(pointer: coarse)').matches) this.buttons(id)[0]?.focus({ preventScroll: true }); }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    toast(html, cls = '') {
        const el = document.createElement('div');
        el.className = 'toast ' + cls;
        el.innerHTML = html;
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
        setTimeout(() => el.remove(), 2900);
    }

    // ------------------------------------------------------------------ HUD
    showPlay(on) { $('hud').hidden = !on; }
    hud(G) {
        $('hud-day-n').textContent = `Day ${G.day}`;
        const ph = G.mode === 'garden' ? 'Morning' : G.mode === 'shop' ? 'Afternoon' : G.mode === 'evening' ? 'Evening'
            : (G.scene?.after === 'garden' ? 'Morning' : G.scene?.id === 'festival' ? 'Festival' : 'Evening');
        $('hud-phase').textContent = G.day === FESTIVAL_DAY && !G.festival && G.mode === 'garden' ? 'Festival day' : ph;
        const c = $('hud-coins');
        if (c.textContent !== String(G.coins)) { c.textContent = G.coins; c.parentElement.classList.remove('bump'); void c.offsetWidth; c.parentElement.classList.add('bump'); }
        $('hud-energy').textContent = `${G.energy}/${energyMax(G)}`;
        $('hud-energy-chip').hidden = G.mode !== 'garden';
        $('hud-rep').textContent = G.rep;
    }

    // ------------------------------------------------------------------ dialogue
    /** Show a line in the dialogue box (starting the typing if it's new). key identifies the line. */
    say(key, P, voice) {
        const box = $('vn');
        box.hidden = false;
        if (key === this.lineKey) return;
        this.lineKey = key;
        const nameEl = $('vn-name');
        if (P.who) {
            nameEl.textContent = P.who === 'you' ? this.G.name : CAST[P.who]?.name || P.who;
            nameEl.style.background = CAST[P.who]?.color || 'var(--sage)';
        } else nameEl.textContent = '';
        $('vn-text').classList.toggle('narr', P.narr);
        const sp = SPEED[this.settings.speed] ?? 1;
        this.typing = { full: P.text, shown: sp === 0 ? P.text.length : 0, t: 0, voice, cps: TYPE_CPS * (sp || 1) };
        $('vn-text').textContent = sp === 0 ? P.text : '';
        $('vn-choices').innerHTML = '';
        $('vn-next').hidden = true;
    }
    hideVn() { $('vn').hidden = true; this.lineKey = null; this.typing = null; }
    get isTyping() { return !!this.typing && this.typing.shown < this.typing.full.length; }
    finishTyping() {
        if (!this.isTyping) return;
        this.typing.shown = this.typing.full.length;
        $('vn-text').textContent = this.typing.full;
        this.onTyped?.();
    }
    tick(dt) {
        const T = this.typing;
        if (!T || T.shown >= T.full.length) return;
        T.t += dt * T.cps;
        const n = Math.min(T.full.length, Math.floor(T.t));
        if (n > T.shown) {
            const ch = T.full.slice(T.shown, n);
            T.shown = n;
            $('vn-text').textContent = T.full.slice(0, n);
            if (T.voice != null && /[a-z0-9]/i.test(ch)) this.audio.blip(T.voice);
        }
        if (T.shown >= T.full.length) this.onTyped?.();
    }
    /** Answers under the text: [{ label, off, key }]; pick(i) is called with the index. */
    setChoices(list, pick) {
        const el = $('vn-choices');
        el.innerHTML = '';
        $('vn-next').hidden = list.length > 0 || this.isTyping;
        list.forEach((c, i) => {
            const b = document.createElement('button');
            b.className = 'btn' + (c.off ? ' off' : '');
            b.innerHTML = `<span class="k">${i + 1}</span><span>${c.html || esc(c.label)}</span>`;
            if (c.off) b.disabled = true;
            b.addEventListener('click', (e) => { e.stopPropagation(); if (!c.off) pick(i); });
            el.appendChild(b);
        });
    }
    showNext(on) { $('vn-next').hidden = !on; }

    // ------------------------------------------------------------------ garden bar
    garden(G, sel) {
        $('gbar').hidden = false;
        const b = G.beds[sel];
        let info;
        const kind = b?.kind ? ` <small>(${KIND_NAME[b.kind]})</small>` : '';
        if (!b) info = 'Tap a bed.';
        else if (!b.f) info = `<b>Bed ${sel + 1}</b>${kind} · empty${b.fert ? ` · fed with ${esc(FERTS[b.fert].name)}` : ''}. Sow some seeds.`;
        else {
            const F = FLOWERS[b.f];
            if (ready(b)) info = `<b>${esc(F.name)}</b>${kind} · ready! Harvest for ${yieldOf(b)} stems.`;
            else if (!canGrow(b)) info = `<b>${esc(F.name)}</b> won't grow without ${esc(FERTS[F.needs].name)}. Feed it.`;
            else info = `<b>${esc(F.name)}</b>${kind} · day ${b.g} of ${F.days} · ${b.wet ? 'watered ✓' : '<b style="color:#3b7cc0">needs water</b>'}${b.fert ? ` · ${esc(FERTS[b.fert].name)}` : ''}${b.dry ? '' : ' · perfect so far'}`;
        }
        if (G.energy <= 0) info += ' <i>You\'re out of energy for today.</i>';
        $('gbar-info').innerHTML = info;
        const seeds = Object.keys(FLOWERS).some((f) => count(G, 'seed:' + f) > 0);
        const ferts = Object.keys(FERTS).some((f) => count(G, f) > 0);
        const kits = Object.keys(KITS).some((k) => count(G, k) > 0);
        const en = G.energy > 0;
        const can = {
            sow: b && !b.f && seeds && en,
            water: b && b.f && !b.wet && !ready(b) && en,
            fert: b && ((!b.fert && !ready(b) && ferts) || (!b.kind && kits)),
            harvest: b && ready(b) && en,
            clear: b && (b.f || b.fert) && !ready(b),
            open: true,
        };
        const want = !b ? null : ready(b) ? 'harvest' : !b.f ? 'sow' : !canGrow(b) ? 'fert' : !b.wet ? 'water' : null;
        for (const btn of document.querySelectorAll('#gbar-tools .tool')) {
            const g = btn.dataset.g;
            btn.disabled = !can[g];
            btn.classList.toggle('hint', g === want && !!can[g]);
        }
        // open the shop: say how many beds still want something, so nobody leaves by accident
        const todo = G.beds.filter((x) => ready(x) || (x.f && !x.wet && !ready(x))).length;
        const ob = document.querySelector('[data-g="open"] span'), os = document.querySelector('[data-g="open"] small');
        ob.textContent = G.day === FESTIVAL_DAY && !G.festival ? 'Go to the festival' : 'Open the shop';
        os.textContent = todo && en ? `${todo} bed${todo > 1 ? 's' : ''} need you · O` : 'O';
        this.renderRequests(G);
        this.renderPicker(G, sel);
    }
    hideGarden() { $('gbar').hidden = true; $('reqs').hidden = true; this.picker = null; }

    /** The morning hint: each favour (and the festival), and what to sow for it. */
    renderRequests(G) {
        // the ones that still need sowing first, then the soonest; at most 4 rows (3 on a short landscape screen)
        const list = requests(G).sort((a, b) => (a.status !== 'sow') - (b.status !== 'sow') || a.due - b.due);
        this.wanted = {};                                   // flower → who wants it, for the seed picker
        $('reqs').hidden = !list.length;
        const s = (n) => (n === 1 ? '' : 's');
        $('reqs-list').innerHTML = list.map((r, i) => {
            const who = r.id === 'festival' ? 'Bloom Festival' : CAST[r.who].name;
            const what = r.id === 'festival' ? `your best bouquet · day ${r.due}`
                : `${esc(qty(r.item, r.n))} · ${r.late ? 'late, half pay' : `day ${r.due}`}`;
            let st, cls = r.status;
            if (r.item === 'bouquet') {
                st = r.status === 'ready' ? '✓ Bouquet arranged'
                    : r.status === 'growing' ? (r.id === 'festival' ? `✓ ${r.kinds} kinds of flower · rarer scores more` : `✓ ${r.kinds} kinds of flower: arrange one in the evening`)
                    : `Grow ${r.beds} more kind${s(r.beds)} of flower (${r.kinds} of 3)`;
                if (r.id === 'festival' && r.status === 'sow') st += ' · rarer scores more';
            } else if (r.status === 'ready') st = `✓ You have ${r.have}: keep them for ${CAST[r.who].name.split(' ').pop()}`;
            else if (r.status === 'growing') st = `✓ ${r.have ? `${r.have} in stock + ` : ''}${r.growing} growing`;
            else {
                this.wanted[r.item] = this.wanted[r.item] || CAST[r.who].name.split(' ').pop();
                st = `Sow ${r.beds} bed${s(r.beds)} of ${esc(FLOWERS[r.item].name)}`;
                if (!r.seeds) st += ': order seeds tonight';
                else if (r.seeds < r.beds) st += ` (${r.seeds} seed${s(r.seeds)} left)`;
                if (r.needs && !count(G, r.needs)) st += `, needs ${esc(FERTS[r.needs].name)}`;
                if (!r.inTime && !r.late) { st += ' · too slow now, half pay'; cls += ' late'; }
            }
            if (r.late) cls += ' late';
            if (i >= 3) cls += ' x3';
            if (i >= 4) cls += ' x4';
            // a short landscape screen shows only the second line, with the name in front (style.css)
            return `<span class="req ${cls}">${iconHtml(r.item)}<span class="what"><b>${esc(who)}</b> · ${what}</span><span class="st"><b class="who">${esc(who.split(' ').pop())}:</b> ${st}</span></span>`;
        }).join('')
            + (list.length > 4 ? `<span class="more m4">+${list.length - 4} more: tap to see them all</span>` : '')
            + (list.length > 3 ? `<span class="more m3">+${list.length - 3} more: tap to see them all</span>` : '');
    }

    renderPicker(G, sel) {
        const el = $('picker');
        if (!this.picker) { el.hidden = true; return; }
        el.hidden = false;
        if (this.picker === 'sow') {
            const have = Object.keys(FLOWERS).filter((f) => count(G, 'seed:' + f) > 0);
            // seeds a villager is waiting for come first, marked with who wants them
            const want = this.wanted || {};
            have.sort((a, b) => !!want[b] - !!want[a]);
            el.innerHTML = '<span class="label">Sow:</span>' + have.map((f) =>
                `<button class="btn${want[f] ? ' want' : ''}" data-sow="${f}">${iconHtml('seed:' + f)}${esc(FLOWERS[f].name)} <small>×${count(G, 'seed:' + f)}</small>${want[f] ? ` <span class="for">for ${esc(want[f])}</span>` : ''}</button>`).join('')
                + '<button class="btn" data-buy="1">Order seeds…</button>';
        } else {
            const b = G.beds[sel];
            const have = b && !b.fert && !ready(b) ? Object.keys(FERTS).filter((f) => count(G, f) > 0) : [];
            const kits = b && !b.kind ? Object.keys(KITS).filter((k) => count(G, k) > 0) : [];
            el.innerHTML = (have.length ? '<span class="label">Feed:</span>' : '') + have.map((f) =>
                `<button class="btn" data-fert="${f}" title="${esc(FERTS[f].text)}">${iconHtml(f)}${esc(FERTS[f].name)} <small>×${count(G, f)}</small></button>`).join('')
                + (kits.length ? '<span class="label">Build:</span>' : '') + kits.map((k) =>
                `<button class="btn" data-kit="${k}" title="${esc(KITS[k].text)}">${iconHtml(k)}${esc(KITS[k].name)} <small>×${count(G, k)}</small></button>`).join('');
        }
    }

    // ------------------------------------------------------------------ evening
    evening(G) {
        $('eve').hidden = false;
        const T = G.today;
        $('eve-title').textContent = G.festival && G.day === FESTIVAL_DAY ? 'After the festival' : `Day ${G.day} · Evening`;
        const bits = [];
        if (T.earned) bits.push(`You took <b>${T.earned}c</b>`);
        if (T.sold) bits.push(`sold ${T.sold} item${T.sold > 1 ? 's' : ''}`);
        if (T.harvested) bits.push(`harvested ${T.harvested} stems`);
        let sum = bits.length ? bits.join(', ') + '.' : 'A quiet day.';
        if (G.day < FESTIVAL_DAY && G.quests.festival) sum += ` <b>${FESTIVAL_DAY - G.day} day${FESTIVAL_DAY - G.day > 1 ? 's' : ''} to the Bloom Festival.</b>`;
        if (G.day === FESTIVAL_DAY - 1 && !G.bouquets.length) sum += ' Arrange your festival bouquet tonight!';
        $('eve-sum').innerHTML = sum;
        $('eve-tip').textContent = `Biscuit: "${TIPS[(G.day - 1) % TIPS.length]}"`;
        const out = $('eve-out');
        out.disabled = !!T.outing;
        const ready = friends(G).filter((w) => chapter(G, w)?.ready);
        out.innerHTML = T.outing ? 'A lovely evening ✓' : `Spend the evening…${ready.length ? ' <span class="dot">✦</span>' : ''}`;
    }

    /** The evening-out sheet: everyone you've met, with their hearts and whether a chapter is ready, and Biscuit. */
    openOuting() {
        this.renderOuting();
        this.openScreen('outing');
    }
    renderOuting() {
        const G = this.G;
        if (!G) return;
        const list = friends(G).sort((a, b) => !!chapter(G, b)?.ready - !!chapter(G, a)?.ready || G.pts[b] - G.pts[a]);
        let h = '<div class="list">';
        for (const id of list) {
            const C = CAST[id], n = hearts(G, id), c = chapter(G, id);
            const what = c?.ready ? `<b class="ready">✦ Chapter ${c.k} of ${c.of} is ready</b>` : storyLine(G, id);
            h += `<div class="item"><img class="face" alt="" src="${porUrl(id, n >= 5, 120)}" loading="lazy">
                <div class="grow"><div class="nm">${esc(C.name)}</div><div class="hearts">${'♥'.repeat(n)}<span class="e">${'♥'.repeat(MAX_HEARTS - n)}</span></div>
                <div class="sub">${what}</div></div><button class="btn${c?.ready ? ' gold' : ''}" data-who="${id}">Go</button></div>`;
        }
        if (!list.length) h += '<p class="note"><i>You haven\'t met anyone yet. Open the shop!</i></p>';
        h += `<div class="item"><img class="face" alt="" src="${porUrl('biscuit', false, 120)}" loading="lazy">
            <div class="grow"><div class="nm">Stay in with Biscuit</div><div class="sub">An early night: +${REST_ENERGY} energy tomorrow morning.</div></div>
            <button class="btn" data-who="biscuit">Stay in</button></div></div>`;
        $('outing-body').innerHTML = h;
    }
    hideEvening() { $('eve').hidden = true; }

    // ------------------------------------------------------------------ ledger
    openLedger(tab) {
        if (tab) this.ledgerTab = tab;
        this.renderLedger();
        this.openScreen('ledger');
    }
    renderLedger() {
        const G = this.G;
        if (!G) return;
        for (const t of document.querySelectorAll('#ledger-tabs .tab')) t.classList.toggle('on', t.dataset.tab === this.ledgerTab);
        $('ledger-coins').innerHTML = `${iconHtml('coins')} ${G.coins}c`;
        const body = $('ledger-body');
        let h = '';
        if (this.ledgerTab === 'order') {
            h += '<p class="note">Wholesale, from the seed merchant in town. It all arrives in time for the morning.</p><div class="list">';
            for (const id of catalog(G)) {
                const I = itemInfo(id), c = wholesale(id);
                const sub = id.startsWith('seed:') ? `${FLOWERS[I.flower].days} days · ${FLOWERS[I.flower].yield} stems · sells ${FLOWERS[I.flower].price}c${FLOWERS[I.flower].needs ? ` · needs ${FERTS[FLOWERS[I.flower].needs].name}` : ''}` : esc((FERTS[id] || KITS[id]).text);
                h += `<div class="item">${iconHtml(id, 'big')}<div class="grow"><div class="nm">${esc(I.name)} <small>· ${c}c</small></div><div class="sub">${sub} · have ${count(G, id)}</div></div>
                    <button class="btn" data-order="${id}" data-n="1" ${G.coins < c ? 'disabled' : ''}>+1</button>
                    <button class="btn" data-order="${id}" data-n="5" ${G.coins < c * 5 ? 'disabled' : ''}>+5</button></div>`;
            }
            h += '</div>';
        } else if (this.ledgerTab === 'bouquet') {
            const have = Object.keys(FLOWERS).filter((f) => count(G, f) > 0);
            this.bqPick = this.bqPick.filter((f) => count(G, f) > 0);
            h += '<p class="note">Tie three <b>different</b> flowers together. A bouquet is worth 1.4× its stems. Some customers ask for one; your finest goes to the festival.</p>';
            if (have.length < 3) h += '<p class="note"><i>You need three different flowers in stock.</i></p>';
            h += '<div class="pick-row">' + have.map((f) =>
                `<button class="btn ${this.bqPick.includes(f) ? 'on' : ''}" data-bq="${f}">${iconHtml(f)}${esc(FLOWERS[f].name)} <small>×${count(G, f)}</small></button>`).join('') + '</div>';
            if (this.bqPick.length) {
                const v = this.bqPick.length === 3 ? bouquetValue(this.bqPick) : null;
                h += `<div class="bq-preview">${this.bqPick.map((f) => iconHtml(f, 'big')).join('')}<div class="grow">${v ? `Worth <b>${v}c</b>` : `Pick ${3 - this.bqPick.length} more`}</div>
                    <button class="btn gold" data-arrange="1" ${v ? '' : 'disabled'}>Arrange</button></div>`;
            }
            if (G.bouquets.length) {
                h += '<div class="list">' + [...G.bouquets].sort((a, b) => b.value - a.value).map((b, i) =>
                    `<div class="item">${iconHtml('bouquet', 'big')}<div class="grow"><div class="nm">${i === 0 ? 'Your finest bouquet' : 'Bouquet'} · ${b.value}c</div><div class="sub">${b.flowers.map((f) => FLOWERS[f].name).join(', ')}</div></div></div>`).join('') + '</div>';
            }
        } else if (this.ledgerTab === 'ship') {
            h += G.flags.barge
                ? '<p class="note">Sorrel\'s flower barge, the Duckling, carries spare stems to the markets downstream. It pays two thirds of the shop price, and it never runs out of buyers.</p><div class="list">'
                : '<p class="note">Bramble carries spare stems to the city market. It pays half price, but it never runs out of buyers.</p><div class="list">';
            const rate = shipRate(G);
            const have = Object.keys(FLOWERS).filter((f) => count(G, f) > 0);
            if (!have.length) h += '<p class="note"><i>No flowers in stock.</i></p>';
            for (const f of have) {
                const each = Math.round(FLOWERS[f].price * rate), n = count(G, f);
                h += `<div class="item">${iconHtml(f, 'big')}<div class="grow"><div class="nm">${esc(FLOWERS[f].name)}</div><div class="sub">have ${n} · ${each}c each ${G.flags.barge ? 'downstream' : 'in the city'}, ${FLOWERS[f].price}c in the shop</div></div>
                    <button class="btn" data-ship="${f}" data-n="1">Ship 1</button><button class="btn" data-ship="${f}" data-n="${n}">All ${Math.round(FLOWERS[f].price * rate * n)}c</button></div>`;
            }
            h += '</div>';
        } else {
            h += '<p class="note">Improvements for the shop and garden. They last forever.</p><div class="list">';
            for (const [id, U] of Object.entries(UPGRADES)) {
                const own = !!G.upgrades[id], locked = U.needs && !G.upgrades[U.needs];
                h += `<div class="item ${own ? 'done' : ''}"><div class="grow"><div class="nm">${esc(U.name)} <small>· ${U.cost}c</small></div><div class="sub">${esc(U.text)}${locked ? ` (after ${esc(UPGRADES[U.needs].name)})` : ''}</div></div>
                    ${own ? '<b>✓</b>' : `<button class="btn" data-up="${id}" ${G.coins < U.cost || locked ? 'disabled' : ''}>Buy</button>`}</div>`;
            }
            h += '</div>';
        }
        body.innerHTML = h;
    }
    ledgerClick(e) {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        const d = b.dataset;
        if (d.order) this.act({ t: 'order', item: d.order, n: +d.n });
        else if (d.ship) this.act({ t: 'ship', item: d.ship, n: +d.n });
        else if (d.up) this.act({ t: 'upgrade', id: d.up });
        else if (d.bq) {
            const i = this.bqPick.indexOf(d.bq);
            if (i >= 0) this.bqPick.splice(i, 1); else if (this.bqPick.length < 3) this.bqPick.push(d.bq);
            this.audio.sfx('page', 0.4);
        } else if (d.arrange) {
            if (this.act({ t: 'arrange', flowers: this.bqPick })) this.bqPick = [];
        }
        this.renderLedger();
    }

    // ------------------------------------------------------------------ friends
    openFriends(tab) {
        if (tab) this.friendsTab = tab;
        this.renderFriends();
        this.openScreen('friends');
    }
    renderFriends() {
        const G = this.G;
        if (!G) return;
        for (const t of document.querySelectorAll('#friends-tabs .tab')) t.classList.toggle('on', t.dataset.tab === this.friendsTab);
        let h = '';
        if (this.friendsTab === 'friends') {
            h += '<p class="note">Sell people what they like, help with their favours, and spend evenings with them. Each has a story in three chapters.</p><div class="list">';
            for (const id of CUSTOMERS) {
                const C = CAST[id], n = hearts(G, id);
                const met = !!G.met?.[id];
                h += `<div class="item"><img class="face" alt="" src="${porUrl(id, n >= 5, 120)}" loading="lazy">
                    <div class="grow"><div class="nm">${esc(C.name)} <small style="color:var(--ink-dim)">· ${esc(C.kin)}</small></div>
                    <div class="hearts">${'♥'.repeat(n)}<span class="e">${'♥'.repeat(MAX_HEARTS - n)}</span></div>
                    <div class="sub">${met ? 'Likes ' + C.likes.filter((l) => itemInfo(l)).map((l) => iconHtml(l)).join('') : '<i>Not met yet.</i>'}${C.sells.length && met ? ' · sells ' + C.sells.map((s) => (itemInfo(s) ? iconHtml(s) : 'seeds')).join('') : ''}</div>
                    ${met ? `<div class="sub story">${storyLine(G, id)}</div>` : ''}</div></div>`;
            }
            h += '</div>';
        } else if (this.friendsTab === 'quests') {
            const ids = Object.keys(G.quests).filter((q) => QUESTS[q].item);
            if (!ids.length) h += '<p class="note"><i>No favours yet. Villagers ask in the shop.</i></p>';
            h += '<div class="list">';
            for (const q of ids.sort((a, b) => (G.quests[a].state === 'done') - (G.quests[b].state === 'done'))) {
                const Q = QUESTS[q], st = G.quests[q];
                const late = st.state === 'active' && G.day > st.due;
                h += `<div class="item ${st.state === 'done' ? 'done' : ''}">${iconHtml(Q.item, 'big')}<div class="grow">
                    <div class="nm">${esc(CAST[Q.who].name)} wants ${esc(qty(Q.item, Q.n))}</div>
                    <div class="sub">${st.state === 'done' ? 'Done ✓' : `${late ? 'Late! (half pay)' : `By day ${st.due}`} · you have ${count(G, Q.item)}`}${Q.reward.unlock ? ` · reward: ${esc(FLOWERS[Q.reward.unlock].name)} seeds` : ''}</div></div></div>`;
            }
            h += '</div>';
            if (G.quests.festival) h += `<p class="note">The Bloom Festival is on day ${FESTIVAL_DAY}. Your finest bouquet is judged, and close friends (5 ♥) cheer.</p>`;
        } else {
            h += '<div class="list">';
            const ids = Object.keys(G.inv).sort();
            for (const id of ids) h += `<div class="item">${iconHtml(id, 'big')}<div class="grow"><div class="nm">${esc(qty(id, G.inv[id]))}</div><div class="sub">${esc(itemInfo(id)?.kind || '')}</div></div></div>`;
            for (const b of G.bouquets) h += `<div class="item">${iconHtml('bouquet', 'big')}<div class="grow"><div class="nm">Bouquet · ${b.value}c</div><div class="sub">${b.flowers.map((f) => FLOWERS[f].name).join(', ')}</div></div></div>`;
            if (!ids.length && !G.bouquets.length) h += '<p class="note"><i>The shelves are bare.</i></p>';
            h += `</div><p class="note">${visitsToday(G)} customers come each afternoon at your reputation (★ ${G.rep}).</p>`;
        }
        $('friends-body').innerHTML = h;
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'sale': this.toast(`${iconHtml(e.item)} +${e.coins}c · ${esc(qty(e.item, e.n))}`); break;
                case 'ship': this.toast(`${iconHtml(e.item)} Shipped ${e.n} · +${e.coins}c`); break;
                case 'order': this.toast(`${iconHtml(e.item)} ${esc(qty(e.item, e.n))} · −${e.coins}c`); break;
                case 'bought': this.toast(`${iconHtml(e.item)} Bought ${esc(qty(e.item, e.n))} · −${e.coins}c`); break;
                case 'arrange': this.toast(`${iconHtml('bouquet')} Bouquet arranged · worth ${e.value}c`); break;
                case 'upgrade': this.toast(`✓ ${esc(UPGRADES[e.id].name)}`); break;
                case 'unlock': this.toast(`${iconHtml('seed:' + e.flower)} New seeds: ${esc(FLOWERS[e.flower].name)}!`); break;
                case 'heart': this.toast(`♥ ${esc(CAST[e.who].name)} · ${e.hearts} heart${e.hearts > 1 ? 's' : ''}`, 'heart'); break;
                case 'quest': if (QUESTS[e.id].item) this.toast(`Favour for ${esc(CAST[e.who].name)}: ${esc(qty(QUESTS[e.id].item, QUESTS[e.id].n))}`); break;
                case 'questDone': this.toast(`✓ Favour done${e.onTime ? '' : ' (late)'}`); break;
                case 'dawn':
                    this.toast(`☀ Day ${e.day} · ${weekday(e.day)}`);
                    if (e.helper) this.toast('💧 Juniper (and Gerald) watered every bed. It\'s Saturday!');
                    if (e.rested) this.toast(`☕ A good night's sleep: +${REST_ENERGY} energy`);
                    break;
                case 'gift': this.toast(e.coins ? `${iconHtml('coins')} +${e.coins}c` : `${iconHtml(e.item)} ${esc(qty(e.item, e.n))}`); break;
                case 'build': this.toast(`${iconHtml(e.kit)} ${esc(KITS[e.kit].name)} built on bed ${e.bed + 1}`); break;
                case 'harvest': this.toast(`${iconHtml(e.flower)} +${e.n} ${esc(FLOWERS[e.flower][e.n === 1 ? 'one' : 'many'])}`); break;
                default: break;
            }
        }
        if (!$('ledger').hidden) this.renderLedger();
        if (!$('friends').hidden) this.renderFriends();
    }

    /** The festival results card. */
    showEnd(G) {
        const R = G.festival;
        $('end-title').textContent = ({ gold: 'Gold Ribbon', silver: 'Silver Ribbon', bronze: 'Bronze Ribbon', rosette: 'Heartfelt Rosette' })[R.tier];
        $('end-body').innerHTML = `<table>
            <tr><td>Your bouquet</td><td>${R.flowers.length ? R.flowers.map((f) => esc(FLOWERS[f].name)).join(', ') : 'none'}</td><td>${R.value}</td></tr>
            <tr><td>Friends cheering</td><td>${Math.min(R.friends, CHEER_MAX)} × ${CHEER_PTS}${R.friends > CHEER_MAX ? ` <small>(of ${R.friends})</small>` : ''}</td><td>${Math.min(R.friends, CHEER_MAX) * CHEER_PTS}</td></tr>
            <tr><td>Reputation</td><td>half your ★</td><td>${R.score - R.value - Math.min(R.friends, CHEER_MAX) * CHEER_PTS}</td></tr>
            <tr><td>Score</td><td></td><td><b>${R.score}</b></td></tr></table>`;
        this.openScreen('end');
    }
}

export { COLS };
