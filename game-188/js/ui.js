// The DOM: the side panel, the bars over the map, story talk, screens and toasts. It reads G and asks main.js to act.
// Panels are written as strings and only touch the page when the string changes; prices, bars and shelf counts change
// all the time, so they are updated in place. That way a button is never replaced under a finger.

import { VERSION, PER_SEASON } from './config.js';
import { RES, BUILDINGS, JOBS, TRAITS, IDEAS, ideaCost, DECOS, DECO_CHEER, TOWERS, TRADES, UPGRADES, MODES, ABILITIES, FOES, FRIENDS, SEASONS } from './sim/data.js';
import { season, sellValue, REROLL } from './sim/game.js';
import { buildCost, buildBlock, popCap, slots, workersAt, cheer, workRate, outputOf, xpNeed, recruitCost, trade, cap } from './sim/village.js';
import { raidPreview, raidDef, upgradeCost, towerStats, maxHearts, yearOf } from './sim/raid.js';
import { GOALS } from './sim/goals.js';
import { WHO, LINES } from './script.js';

const $ = (id) => document.getElementById(id);
export const fmt = (n) => (n < 1000 ? String(Math.floor(n + 1e-6)) : n < 1e6 ? (n / 1000).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'k' : (n / 1e6).toFixed(1) + 'M');
const ic = (r) => `<img src="art/icon/${r}.webp" alt="${RES[r]?.name || ''}">`;
const cost = (c) => `<span class="cost">${Object.entries(c).map(([r, n]) => `<span data-r="${r}" data-n="${n}">${ic(r)}${fmt(n)}</span>`).join('')}</span>`;
const gift = (c) => `<span class="cost">${Object.entries(c).map(([r, n]) => `<span>${ic(r)}+${fmt(n)}</span>`).join('')}</span>`;
const foeImg = (k) => `art/foe/${FOES[k].art || k}.webp`;
const MODE_NAME = { first: 'Front', last: 'Back', strong: 'Grumpiest' };

export function foeTags(k) {
    const F = FOES[k], t = [];
    if (F.fly) t.push('flies'); if (F.armour) t.push(`armour ${Math.round(F.armour * 100)}%`); if (F.ward) t.push(`magic ward ${Math.round(F.ward * 100)}%`);
    if (F.speed > 85) t.push('fast'); if (F.hp >= 3 && !F.boss) t.push('huge'); if (F.leak > 1) t.push(`${F.leak} hearts`); if (F.boss) t.push('boss');
    return t;
}

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, onAct }) {
        this.audio = audio; this.stack = []; this.html = {}; this.queue = []; this.onAct = onAct;
        this.sel = { tab: 'road', scene: 'road', pad: null, tower: null, placing: null, moving: null, aim: null, b: null };
        this.holding = false;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen must not click inside it when it lifts. Keyboard clicks have detail 0.
        let downIn = null;
        window.addEventListener('pointerdown', (e) => { downIn = e.target.closest('.screen, #talk'); if (e.target.closest('#side')) this.holding = true; }, { capture: true });
        for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, () => setTimeout(() => { this.holding = false; }, 60), { capture: true });
        for (const el of document.querySelectorAll('.screen, #talk')) el.addEventListener('click', (e) => { if (e.detail && downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('click'); this.closeTop(); });
        $('app').addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            if (e.detail) b.blur();                 // after a click or a tap, Space rings the bell instead of pressing this again
            if (b.dataset.tab) { audio.ui('tab'); this.tab(b.dataset.tab); this.onAct('tab', b.dataset); } else if (b.dataset.act) this.onAct(b.dataset.act, b.dataset);
        });
        $('talk').addEventListener('click', (e) => { if (e.target.id === 'talk-skip') { this.queue.length = 0; } this.nextTalk(); });

        const map = { music: 'value', sfx: 'value', voice: 'value', muted: 'checked', subs: 'checked' };
        for (const [k, p] of Object.entries(map)) { const el = $('set-' + k); el[p] = settings[k]; el.addEventListener('input', () => { settings[k] = p === 'value' ? +el.value : el.checked; onSettings(settings); }); }
        let sure = 0;
        $('set-delete').addEventListener('click', (e) => {
            if (Date.now() - sure > 4000) { sure = Date.now(); e.target.textContent = 'Really delete it? Tap again'; setTimeout(() => { e.target.textContent = 'Delete saved game'; }, 4000); return; }
            sure = 0; onDeleteSave(); e.target.textContent = 'Delete saved game'; this.toast('Saved game deleted.');
        });
    }

    // ------------------------------------------------------------------ screens, focus, toasts
    openScreen(id) { $(id).hidden = false; this.stack = this.stack.filter((s) => s !== id).concat(id); $(id).style.zIndex = 50 + this.stack.length; this._inert(); this.buttons($(id))[0]?.focus({ preventScroll: true }); const s = $(id).querySelector('.sheet'); if (s) s.scrollTop = 0; }
    closeScreen(id) { $(id).hidden = true; this.stack = this.stack.filter((s) => s !== id); this._inert(); if (this.top()) this.buttons($(this.top()))[0]?.focus({ preventScroll: true }); this.onClose?.(id); }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    busy() { return this.stack.length > 0 || !$('talk').hidden; }
    _inert() { $('app').inert = this.busy(); }
    buttons(el) { return [...el.querySelectorAll('button, input')].filter((b) => b.offsetParent !== null && !b.disabled); }
    moveFocus(dir) {
        const el = !$('talk').hidden ? $('talk') : this.top() ? $(this.top()) : $('side'), list = this.buttons(el); if (!list.length) return;
        const i = list.indexOf(document.activeElement), n = list[(i + dir + list.length) % list.length] || list[0]; n.focus(); n.scrollIntoView?.({ block: 'nearest' });
    }
    toast(text) {
        const box = $('toasts'); if (box.lastChild?.textContent === text) box.lastChild.remove();
        const el = document.createElement('div'); el.className = 'toast'; el.textContent = text; box.appendChild(el); while (box.children.length > 3) box.firstChild.remove();
        setTimeout(() => el.remove(), 2450);
    }
    banner(title, text, secs = 3.4) { const b = $('banner'); b.hidden = true; void b.offsetWidth; b.innerHTML = `<h3>${title}</h3>${text ? `<p>${text}</p>` : ''}`; b.hidden = false; clearTimeout(this.banT); this.banT = setTimeout(() => { b.hidden = true; }, secs * 1000); window.A11Y?.announce(b.textContent); }
    bark(who, line) {
        const b = $('bark'); b.querySelector('img').src = `art/face/${who}.webp`; b.querySelector('p').textContent = LINES[who][line]; b.hidden = false;
        clearTimeout(this.barkT); this.barkT = setTimeout(() => { b.hidden = true; }, 1800 + LINES[who][line].length * 52);
    }

    // ------------------------------------------------------------------ story
    talk(lines, then) { this.queue.push(...lines); if (then) this.queue.push({ then }); if ($('talk').hidden) this.nextTalk(); }
    nextTalk() {
        this.audio.hush();
        let n = this.queue.shift();
        while (n?.then) { n.then(); n = this.queue.shift(); }
        if (!n) { if (!$('talk').hidden) { $('talk').hidden = true; this._inert(); document.activeElement?.blur?.(); } return; }
        $('bark').hidden = true;
        $('talk-scene').style.backgroundImage = n.scene ? `url(art/scene/${n.scene}.webp)` : 'none';
        $('talk-face').src = `art/face/${n.who}.webp`; $('talk-name').textContent = WHO[n.who]; $('talk-text').textContent = LINES[n.who][n.line];
        const more = this.queue.some((q) => q.who); $('talk-next').textContent = more ? 'Next' : 'Done'; $('talk-skip').hidden = !more;
        $('talk').hidden = false; this._inert(); $('talk-next').focus({ preventScroll: true });
        this.audio.say(n.who, n.line, { force: true });
    }

    // ------------------------------------------------------------------ choosing things
    tab(t) { const s = this.sel; s.tab = t; s.scene = t === 'road' ? 'road' : 'village'; s.moving = s.aim = null; if (t !== 'village') s.b = null; $('body').scrollTop = 0; this.html.body = null; }
    choose(o) { Object.assign(this.sel, { pad: null, tower: null, placing: null, moving: null, aim: null }, o); $('body').scrollTop = 0; }

    // ------------------------------------------------------------------ drawing the page
    set(id, html) { if (this.html[id] === html) return; const el = $(id), f = document.activeElement, key = el.contains(f) ? f.dataset.k : null; this.html[id] = html; el.innerHTML = html; if (key) el.querySelector(`[data-k="${key}"]`)?.focus({ preventScroll: true }); }
    /** Refresh everything that changed. Called several times a second. */
    draw(G, speed) {
        const s = this.sel;
        const shown = Object.keys(RES).filter((r) => ['shiny', 'shroom', 'wood'].includes(r) || G.res[r] > 0 || (G.stats.made[r] || 0) > 0);
        this.set('res', shown.map((r) => `<span class="chip" title="${RES[r].name}" data-chip="${r}">${ic(r)}<b></b></span>`).join(''));
        for (const el of $('res').children) { const r = el.dataset.chip, v = fmt(G.res[r]); if (el.lastChild.textContent !== v) el.lastChild.textContent = v; el.classList.toggle('full', G.res[r] >= cap(G, r)); }
        const sp = speed + '×'; if ($('btn-speed').textContent !== sp) $('btn-speed').textContent = sp;
        const R = G.R;
        $('raidbar').hidden = !R;
        if (R) this.set('raidbar', `<span class="${R.hearts < R.max * 0.35 ? 'low' : ''}">${ic('heart')} ${R.hearts}</span><span>Wave ${Math.max(1, R.wave + 1)}/${R.waves.length}</span>`);
        if (this.holding) { this.live(G); return; }
        const gl = GOALS[G.goal], done = gl?.done(G);
        this.set('goal', gl ? `<button class="goal${done ? ' done' : ''}" data-k="goal" data-act="${done ? 'claim' : 'goto'}" data-go="${gl.go}"><span>${done ? 'Done! ' : ''}${gl.text}</span>${gift(gl.pay)}</button>` : '');
        for (const b of $('tabs').children) {
            const t = b.dataset.tab; b.classList.toggle('on', s.tab === t); b.setAttribute('aria-pressed', s.tab === t);
            b.classList.toggle('new', s.tab !== t && this.news(G, t));
        }
        if (s.tower && !G.towers.some((t) => t.id === s.tower)) s.tower = null;
        this.set('body', this[s.tab](G));
        this.live(G);
    }
    news(G, t) {
        if (t === 'road') return !!G.R;
        if (t === 'village') return Object.keys(BUILDINGS).some((b) => !G.b[b] && buildBlock(G, b) === null);
        if (t === 'gate') return G.gob.length < popCap(G) && Object.entries(recruitCost(G)).every(([r, n]) => G.res[r] >= n);
        if (t === 'ideas') return !!G.b.workshop && Object.keys(IDEAS).some((i) => (G.ideas[i] || 0) < IDEAS[i].max && G.res.trinket >= ideaCost(G.ideas[i] || 0));
        return Object.keys(DECOS).some((d) => !G.decos.includes(d) && Object.entries(DECOS[d].cost).every(([r, n]) => G.res[r] >= n));
    }
    live(G) {
        for (const el of $('body').querySelectorAll('[data-r]')) el.classList.toggle('poor', G.res[el.dataset.r] < +el.dataset.n);
        for (const el of $('body').querySelectorAll('button')) if (el.querySelector('[data-r]')) el.classList.toggle('poor', !!el.querySelector('[data-r].poor'));
        for (const el of $('body').querySelectorAll('[data-cd]')) el.style.transform = `scaleY(${G.cd[el.dataset.cd] / ABILITIES[el.dataset.cd].cd})`;
        for (const el of $('body').querySelectorAll('[data-gob]')) { const g = G.gob.find((o) => o.id === +el.dataset.gob); if (g) el.style.transform = `scaleX(${Math.min(1, g.prog)})`; }
        const w = $('body').querySelector('[data-wait]'); if (w) w.textContent = `New faces in ${Math.ceil(G.offerT)}s`;
        const a = $('body').querySelector('[data-auto]'); if (a) a.textContent = G.auto && !G.R ? `Auto: on (${Math.max(0, Math.ceil(G.autoT))})` : G.auto ? 'Auto: on' : 'Auto: off';
    }

    // ------------------------------------------------------------------ the Road
    road(G) {
        const s = this.sel, n = G.cleared, i = n % PER_SEASON, S = SEASONS[season(G)];
        let h = '';
        if (G.R) {
            h += `<div class="abil">${Object.entries(ABILITIES).map(([k, A]) => { const lock = (k === 'pie' && !G.b.bakery) || (k === 'drum' && !G.b.dock); return `<button data-k="ab-${k}" data-act="ability" data-a="${k}" class="${s.aim && k === 'pie' ? 'on' : ''}" ${lock ? 'disabled' : ''}><img class="big" src="art/icon/${{ pie: 'piefly', lull: 'moon', drum: 'drum' }[k]}.webp" alt="">${lock ? (k === 'pie' ? 'Needs a Bakery' : 'Needs a Dock') : A.name}${lock ? '' : cost(A.cost)}<span class="cool" data-cd="${k}"></span></button>`; }).join('')}</div>`;
            if (s.aim) h += '<p><b>Tap the road to throw.</b> Tap Pie Barrage again and Pip will aim.</p>';
        } else if (!s.tower && !s.placing && s.pad === null) {
            const boss = i === PER_SEASON - 1, y = yearOf(n), pv = raidPreview(n);
            h += `<div class="box"><div class="head"><h3>Raid ${n + 1}</h3><span class="tagl${boss ? ' boss' : ''}">${boss ? 'Somebody big' : `${S.name}${y > 1 ? `, year ${y}` : ''} · ${i + 1} of ${PER_SEASON}`}</span></div>
                <div class="foes">${Object.entries(pv).map(([k, c]) => `<button class="foe" data-act="foe" data-foe="${k}" aria-label="${c} ${FOES[k].name}"><img src="${foeImg(k)}" alt="">${FOES[k].boss ? '' : c}</button>`).join('')}</div>
                <button class="btn go wide${G.towers.length && n < 3 ? ' pulse' : ''}" data-k="bell" data-act="bell"><img src="art/icon/bell.webp" alt="" style="height:26px;vertical-align:-6px"> Ring the bell</button>
                <div class="pair"><button class="btn small" data-act="auto" data-k="auto" data-auto>Auto: off</button><button class="btn small" data-act="again" data-k="again" ${i === 0 ? 'disabled style="opacity:.45"' : ''}>Rematch ${i === 0 ? '' : n}</button></div>
                <p class="dim" style="margin:8px 0 0">${raidDef(n).length} waves · ${maxHearts(G)} hearts at the gate</p></div>`;
        }
        const t = s.tower && G.towers.find((o) => o.id === s.tower);
        return h + (t ? this._tower(G, t) : this._shop(G));
    }
    _shop(G) {
        const s = this.sel, k = s.placing, T = k && TOWERS[k];
        const head = s.pad !== null ? 'Who stands here?' : k ? 'Now tap a stump' : 'Defenders';
        return `<div class="head"><h3>${head}</h3>${s.pad !== null || k ? '<button class="btn small" data-act="clear" data-k="clear">Never mind</button>' : `<span class="tagl">${G.towers.length} of 12 stumps</span>`}</div>
            ${T ? `<p class="dim">${T.name}: ${T.blurb}</p>` : ''}
            <div class="grid">${Object.entries(TOWERS).map(([id, D]) => (G.cleared < D.open
        ? `<div class="card locked"><img class="who" src="art/tower/${id}0.webp" alt="">After raid ${D.open}</div>`
        : `<button class="card${k === id ? ' on' : ''}" data-k="shop-${id}" data-act="shop" data-kind="${id}" title="${D.blurb}"><img class="who" src="art/tower/${id}0.webp" alt="">${D.name}${cost({ shiny: D.cost })}</button>`)).join('')}</div>`;
    }
    _tower(G, t) {
        const T = TOWERS[t.kind], st = towerStats(G, t), c = upgradeCost(t), m = T.m.find((x) => x.id === t.mastery), u = UPGRADES[t.lvl - 1] || { shop: t.lvl + 2 }, tags = [];
        if (st.dmg) tags.push(`Cheer ${fmt(st.dmg)}${st.shots > 1 ? ` × ${st.shots}` : ''}`);
        if (st.sting) tags.push(`Sting ${fmt(st.sting)}/s`);
        if (t.kind !== 'drum') tags.push(`${st.rate.toFixed(2)} a second`);
        if (st.buffD) tags.push(`Nearby +${Math.round(st.buffD * 100)}% cheer, +${Math.round(st.buffR * 100)}% speed`);
        if (st.slow) tags.push(`Slows ${Math.round(st.slow * 100)}%`);
        if (st.nap) tags.push(`Naps ${st.nap.toFixed(1)}s`);
        if (st.chain) tags.push(`Hops to ${st.chain}`);
        if (st.push) tags.push('Knocks back');
        tags.push(`Reach ${Math.round(st.range)}`, T.hit === 'splat' ? 'Stopped by armour' : T.hit === 'magic' ? 'Magic' : 'Ignores armour');
        if (!T.air && t.kind !== 'drum') tags.push('Cannot hit flyers');
        let up;
        if (!c) up = '<p><b>There is nothing left to teach this one.</b></p>';
        else if (G.b.workshop < u.shop) up = `<p class="dim">The next lesson needs <b>Tinker Shed ${u.shop}</b>.</p>`;
        else if (t.lvl === 3) up = `<p style="margin:0"><b>Choose a mastery</b> ${cost(c)}</p>${T.m.map((x) => `<button class="opt" data-k="m-${x.id}" data-act="train" data-id="${t.id}" data-m="${x.id}">${x.name}<small>${x.text}</small></button>`).join('')}`;
        else up = `<button class="btn go wide" data-k="train" data-act="train" data-id="${t.id}">${t.lvl > 3 ? 'Practise' : 'Train'} to level ${t.lvl + 1} ${cost(c)}</button>`;
        return `<div class="box"><div class="item"><img src="art/tower/${t.kind}1.webp" alt=""><div><h3>${T.name}</h3><p>Level ${t.lvl}${m ? ` · ${m.name}` : ''}</p></div></div>
            <div class="stat">${tags.map((x) => `<span class="tagl">${x}</span>`).join('')}</div>${up}
            ${t.kind === 'drum' ? '' : `<div class="seg" role="group" aria-label="Who to aim at">${MODES.map((x) => `<button data-k="mode-${x}" data-act="mode" data-id="${t.id}" data-mode="${x}" class="${t.mode === x ? 'on' : ''}">${MODE_NAME[x]}</button>`).join('')}</div>`}
            <div class="pair">${G.R ? '' : `<button class="btn small" data-k="move" data-act="move" data-id="${t.id}">${this.sel.moving ? 'Tap a stump…' : 'Move'}</button>`}<button class="btn small" data-k="sell" data-act="sell" data-id="${t.id}">Send home ${gift({ shiny: sellValue(G, t) })}</button></div>
            <button class="btn small wide" style="margin-top:10px" data-k="clear" data-act="clear">Done</button></div>`;
    }

    // ------------------------------------------------------------------ the Village
    village(G) {
        const s = this.sel, order = Object.keys(BUILDINGS), rate = this.rates(G);
        if (s.b) order.sort((a, b) => (b === s.b) - (a === s.b));
        const cards = order.map((b) => {
            const B = BUILDINGS[b], lv = G.b[b];
            if (!lv && G.cleared < B.open) return `<div class="box item" style="opacity:.6"><img src="art/build/${b}1.webp" alt="" style="filter:brightness(0) opacity(.25)"><div><h3>${B.name}</h3><p>Opens after raid ${B.open}</p></div></div>`;
            const why = buildBlock(G, b), c = buildCost(G, b), room = slots(G, b), here = B.job ? workersAt(G, b).length : 0;
            let info = '';
            if (B.job && lv) info = `<p><span class="dots" title="${here} working, room for ${room}">${Array.from({ length: Math.max(room, here) }, (_, i) => `<i class="${i < here ? (i < room ? 'on' : 'over') : ''}"></i>`).join('')}</span> ${here ? (rate[B.job] || JOBS[B.job].does) : `No ${JOBS[B.job].name.toLowerCase()} yet`}</p>`;
            else if (b === 'burrow') info = `<p>${G.gob.length} goblins, room for ${popCap(G)}</p>`;
            else if (b === 'hearth') info = `<p>${maxHearts(G)} hearts · shelves hold ${fmt(cap(G, 'wood'))}</p>`;
            const btn = why && why !== 'cost' ? `<p style="grid-column:1/-1"><b>${why}</b></p>` : `<button class="btn ${lv ? '' : 'go'}" data-k="b-${b}" data-act="build" data-b="${b}">${lv ? `Grow to ${lv + 1}` : 'Build'} ${cost(c)}</button>`;
            const shop = b === 'market' && lv ? `<div class="pair" style="grid-column:1/-1;grid-template-columns:repeat(3,1fr)">${Object.keys(TRADES).map((r) => { const d = trade(G, r); return `<button class="btn small" style="padding:4px" data-k="tr-${r}" data-act="trade" data-res="${r}">${gift({ [r]: d.n })}<br>${cost({ shiny: d.cost })}</button>`; }).join('')}</div>` : '';
            return `<div class="box item${s.b === b ? ' on' : ''}"><img src="art/build/${b}${lv >= 5 ? 2 : 1}.webp" alt=""><div><h3>${B.name}${lv ? ` <span class="tagl">${lv}</span>` : ''}</h3>${lv && !(s.b === b) ? '' : `<p>${B.blurb}</p>`}${info}</div>${btn}${shop}</div>`;
        });
        return cards.join('');
    }
    /** What each trade makes in a minute, as a phrase. */
    rates(G) {
        const sum = {};
        const used = {};
        for (const g of G.gob) { const j = JOBS[g.kind]; used[j.at] = (used[j.at] || 0) + 1; if (used[j.at] > slots(G, j.at)) continue; for (const [r, n] of Object.entries(outputOf(G, g))) { (sum[g.kind] ||= { r, n: 0 }).n += (n * workRate(G, g) * 60) / j.secs; } }
        return Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, `up to ${v.n < 10 ? v.n.toFixed(1) : fmt(v.n)} ${RES[v.r].name.toLowerCase()} a minute`]));
    }

    // ------------------------------------------------------------------ Goblins
    gate(G) {
        const full = G.gob.length >= popCap(G), c = recruitCost(G);
        const face = (o) => `<img src="art/worker/${o.kind}0.webp" alt="">`;
        const STATE = { wait: 'waiting for ingredients', full: 'shelves are full', room: 'no room at work' };
        return `<div class="box"><div class="head"><h3>At the gate</h3><span class="tagl" data-wait></span></div>
            ${full ? '<p><b>Every bed is taken.</b> Dig more Burrows to welcome somebody new.</p>' : ''}
            ${G.offers.map((o, i) => (o ? `<div class="gob">${face(o)}<div><b>${o.name}</b> · ${JOBS[o.kind].name} ${o.lvl}<br><span class="dim">${TRAITS[o.trait].name}: ${TRAITS[o.trait].text}</span></div><button class="btn small ${full ? '' : 'go'}" data-k="hire-${i}" data-act="recruit" data-i="${i}" ${full ? 'disabled style="opacity:.5"' : ''}>Welcome<br>${cost(c)}</button></div>` : '')).join('')}
            <button class="btn small wide" style="margin-top:8px" data-k="reroll" data-act="reroll">Ask who else is about ${cost({ shiny: REROLL })}</button></div>
            <div class="box"><div class="head"><h3>Villagers</h3><span class="tagl">${G.gob.length} of ${popCap(G)} beds</span></div>
            ${[...G.gob].sort((a, b) => (b.legend ? 1 : 0) - (a.legend ? 1 : 0) || a.kind.localeCompare(b.kind) || b.lvl - a.lvl).map((g) => `<div class="gob">${face(g)}<div><b>${g.name}</b> · ${JOBS[g.kind].name} ${g.lvl}${g.legend ? ' ★' : ''}<br><span class="dim">${STATE[g.state] || TRAITS[g.trait].name + ': ' + TRAITS[g.trait].text}</span><div class="prog" title="${g.xp} of ${xpNeed(g.lvl)} to the next level"><i data-gob="${g.id}"></i></div></div>${g.legend || G.gob.length < 3 ? '' : `<button class="bye" data-k="bye-${g.id}" data-act="farewell" data-id="${g.id}">${this.sel.bye === g.id ? 'Sure?' : 'Wave off'}</button>`}</div>`).join('')}</div>`;
    }

    // ------------------------------------------------------------------ Big Ideas
    ideas(G) {
        if (!G.b.workshop) return `<div class="box item"><img src="art/build/workshop1.webp" alt=""><div><h3>Big Ideas</h3><p>Trinkets turn into Big Ideas that last for ever. Build the <b>Tinker Shed</b> (after raid ${BUILDINGS.workshop.open}) and welcome a Tinkerer.</p></div></div>`;
        return Object.entries(IDEAS).map(([id, I]) => { const l = G.ideas[id] || 0; return `<div class="box"><div class="head"><h3>${I.name}</h3><span class="tagl">${l} of ${I.max}</span></div><p class="dim">${I.text}</p>${l >= I.max ? '<b>Thought of everything!</b>' : `<button class="btn small wide" data-k="i-${id}" data-act="idea" data-i="${id}">Think of it ${cost({ trinket: ideaCost(l) })}</button>`}</div>`; }).join('');
    }

    // ------------------------------------------------------------------ Cosy
    cosy(G) {
        const fr = G.friends.map((k) => `<div class="gob"><img src="art/face/${k}.webp" alt=""><div><b>${FOES[k].name}</b><br><span class="dim">${FRIENDS[k].text}</span></div></div>`).join('');
        return `<div class="box"><div class="head"><h3>Cheer</h3><span class="tagl">everyone works ${Math.round((cheer(G) - 1) * 100)}% faster</span></div><p class="dim" style="margin:0">Each decoration adds ${Math.round(DECO_CHEER * 100)}%.</p>${fr}</div>
            ${Object.entries(DECOS).map(([id, D]) => { const up = G.decos.includes(id); return `<div class="box item"><img src="art/deco/${id}.webp" alt=""><div><h3>${D.name}</h3>${up ? '<p>Up, and lovely.</p>' : `<button class="btn small" data-k="d-${id}" data-act="deco" data-d="${id}">Put up ${cost(D.cost)}</button>`}</div></div>`; }).join('')}`;
    }

    // ------------------------------------------------------------------ sheets
    book(G) {
        const met = (k) => FOES[k].season * PER_SEASON <= G.best && (!FOES[k].boss || G.friends.includes(k));
        $('book-list').innerHTML = Object.keys(FOES).filter((k) => k !== 'slimelet').map((k) => (met(k) ? `<div class="who-row"><img src="${foeImg(k)}" alt=""><div><b>${FOES[k].name}</b> ${foeTags(k).map((t) => `<span class="tagl">${t}</span>`).join(' ')}<br>${FOES[k].text}</div></div>` : `<div class="who-row no"><img src="${foeImg(k)}" alt="" loading="lazy"><div><b>?</b><br><span class="dim">Not met yet.</span></div></div>`)).join('');
    }
    away(secs, got) {
        const h = Math.floor(secs / 3600), m = Math.round((secs % 3600) / 60);
        $('away-text').textContent = LINES.granny.back;
        $('away-got').innerHTML = `<p style="width:100%;margin:8px 0 0">In ${h ? `${h} h ` : ''}${m} min the village made:</p>` + (Object.entries(got).map(([r, n]) => `<span class="got">${ic(r)}+${fmt(n)}</span>`).join('') || '<p>Not a lot: the shelves were full. A bigger Great Hearth means longer shelves.</p>');
        this.openScreen('away');
    }
    ending(G) {
        $('end-text').innerHTML = `<p>Four seasons, four new friends, and nobody went home hungry.</p><div class="tally"><span class="got">${ic('heart')}${fmt(G.stats.home)} sent home happy</span><span class="got">${ic('pie')}${fmt(G.stats.made.pie || 0)} pies baked</span><span class="got">${ic('bell')}${G.stats.raids} raids</span><span class="got">${ic('tea')}${Math.round(G.t / 60)} minutes</span></div><p style="margin-top:12px">Word has got round. Year Two’s raiders are hungrier, and there is no end to them, so stay as long as you like.</p><p class="dim">Butterbog. Paintings made with Nano Banana 3 on fal, voices designed with ElevenLabs, music and sound effects played in code. No goblins, gnomes or dragons were hurt.</p>`;
        this.openScreen('ending');
    }
    hint(text) { const h = $('hint'); if (h.hidden !== !text) h.hidden = !text; if (text && h.textContent !== text) h.textContent = text; }
}
