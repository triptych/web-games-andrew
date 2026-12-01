// The DOM layer: the HUD, the find card, the screens (Scrapbook, Satchel, Store, Workshop, menus)
// and toasts. Reads the sim; every change goes through send(cmd), which main.js turns into act().

import { VERSION, CHESTS, UPGRADES, upgradeCost, FOCUS, LUCKY, RANKS, STORE } from './config.js';
import {
    ITEMS, KINDS, KIND_IDS, SIZES, USES, COLORS, RARITIES, ORIGINS, GROUPS, GROUP_TYPES, GROUPS_OF_UID,
    NB, NC, NU, uidOf, baseOf, colorOf, uidName, uidValue,
} from './sim/data/catalog.js';
import {
    hoardCount, hoardCap, foundCount, groupProgress, sellValue, isWanted, rarityOdds, colorOdds,
    undiscoveredInKind, hoardOfKind, tradeupPrice, restockCost, baseFound, storyGoal,
} from './sim/game.js';
import { thumb, shadow } from './view/tint.js';
import { STORY, CAST, LAST } from './sim/data/story.js';

// Bixie's quips on the stage. Flavour only: the sim never sees these.
const QUIPS = {
    rare: ['Ooh, shiny!', 'Into the book you go!', 'Never seen THAT before!', 'Opaline will be so jealous.', "That's a keeper!"],
    epic: ['Whoa... look at it glow!', 'Is that from another WORLD?', 'Fit for a queen!'],
    legendary: ['Is that... LEGENDARY?!', 'The Moot will gasp!', "I'm shaking! Look at it!"],
    gilded: ['Gold all over!', 'Gilded! Ooh la la.'],
    prismatic: ['Every colour at once!', 'PRISMATIC! Queens have been crowned for less!'],
    lucky: ['The crate hummed extra loud!', 'Lucky open!'],
    set: ['A whole page!', 'Another set! The Moot will love it.', 'Page complete!'],
    full: ["My satchel's stuffed!", 'No more room for spares...'],
    locked: ['Keep it or sell it first!', "The crate won't open while it's full!", 'Pick Keep or Sell first!'],
    coins: ['Need more coins...', "Can't afford that yet."],
    tier: ['A new chest! It smells like adventure.', 'Ooh, so shiny and new!'],
    upgrade: ['Snazzy!', 'That will help!'],
    trade: ['Swapped spares for something new!', 'A fair trade!'],
    poke: ['Hee! That tickles.', "I'm going to be queen, you know.", "Keep tapping, there's more in there!", 'Opaline says I talk too much.', "Vex can keep his necklaces. I've got a SCRAPBOOK.", 'Every piece has a story!'],
    idle: ['Tap the crate! Tap it!', "I wonder what's next in there...", 'The crate is humming...'],
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const castImg = (who, mood) => (who === 'narrator' ? '' : who === 'opaline' ? 'art/cast/opaline.webp' : `art/cast/${who}-${mood}.webp`);

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const pct = (x) => (x >= 0.995 && x < 1 ? '99' : x > 0 && x < 0.01 ? '<1' : String(Math.floor(x * 100)));
const swatch = (c) => `<i class="swatch" style="background:${COLORS[c].swatch}"></i>`;
const COIN = '<i class="coin"></i>';

// Lazy pictures: an <img data-uid> or <img data-shadow> is painted when it scrolls into view.
const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((entries) => {
    for (const en of entries) {
        if (!en.isIntersecting) continue;
        io.unobserve(en.target);
        paintImg(en.target);
    }
}, { rootMargin: '200px' }) : null;
function paintImg(el) {
    const px = +(el.dataset.px || 72);
    const p = el.dataset.uid !== undefined ? thumb(+el.dataset.uid, px) : shadow(+el.dataset.shadow, px);
    p.then((u) => { el.src = u; }, () => {});
}
function lazy(root) {
    for (const el of root.querySelectorAll('img[data-uid]:not([src]), img[data-shadow]:not([src])')) {
        if (io) io.observe(el); else paintImg(el);
    }
}
const img = (uid, px = 72, cls = '') => `<img data-uid="${uid}" data-px="${px}" alt="" class="${cls}" width="${px}" height="${px}">`;
const shade = (b, px = 72) => `<img data-shadow="${b}" data-px="${px}" alt="" width="${px}" height="${px}">`;

export class UI {
    constructor({ audio, settings, send, onSettings, onDeleteSave, getG }) {
        this.audio = audio;
        this.settings = settings;
        this.send = send;
        this.getG = getG;
        this.stack = [];
        this.bookTab = 'kind';
        this.sellArmed = false;
        this.shownUid = -1;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); return; }
                // a tap on the dimmed backdrop closes a sheet (not the title)
                if (e.target === el && !['title', 'confirm-new'].includes(el.id)) { audio.ui('close'); this.closeTop(); }
            }, { capture: false });
        }
        for (const b of document.querySelectorAll('[data-close]')) {
            b.addEventListener('click', () => { audio.ui('close'); this.closeScreen(b.closest('.screen').id); });
        }

        // settings
        const sfx = $('set-sfx'), music = $('set-music'), guard = $('set-guard');
        sfx.value = settings.sfx; music.value = settings.music; guard.checked = settings.guard;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, guard: guard.checked });
            onSettings(settings);
        };
        for (const el of [sfx, music, guard]) { el.addEventListener('change', changed); el.addEventListener('input', changed); }
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved collection deleted.'); });

        // the find card
        $('rv-keep').addEventListener('click', () => { this.sellArmed = false; send({ t: 'keep' }); });
        $('rv-sell').addEventListener('click', () => {
            const G = getG();
            if (G.pending && !G.found[G.pending.uid] && settings.guard && !this.sellArmed) {
                this.sellArmed = true;
                this.audio.ui('click');
                this.reveal(G, true);
                return;
            }
            this.sellArmed = false;
            send({ t: 'sell' });
        });

        // nav and HUD
        $('nav-book').addEventListener('click', () => this.open('book'));
        $('nav-satchel').addEventListener('click', () => this.open('satchel'));
        $('nav-store').addEventListener('click', () => this.open('store'));
        $('nav-shop').addEventListener('click', () => this.open('shop'));
        $('hud-coins').addEventListener('click', () => this.open('shop'));
        $('hud-book').addEventListener('click', () => this.open('book'));

        // scrapbook
        $('book-tabs').addEventListener('click', (e) => {
            const t = e.target.closest('[data-tab]');
            if (!t) return;
            this.bookTab = t.dataset.tab;
            audio.ui('click');
            this.renderBook(getG());
        });
        $('book-sort').addEventListener('change', () => this.renderBook(getG()));
        $('book-list').addEventListener('click', (e) => {
            const c = e.target.closest('[data-gi]');
            if (c) { audio.ui('open'); this.openGroup(+c.dataset.gi); }
        });
        for (const id of ['grp-grid', 'sat-list', 'store-stock', 'store-wanted', 'it-finishes']) {
            $(id).addEventListener('click', (e) => {
                const act = e.target.closest('[data-cmd]');
                if (act) { send(JSON.parse(act.dataset.cmd)); return; }
                const c = e.target.closest('[data-item]');
                if (c) { audio.ui('open'); this.openItem(+c.dataset.item); }
            });
        }
        $('goal').addEventListener('click', () => this.open('story'));
        $('story-list').addEventListener('click', (e) => { const b = e.target.closest('[data-replay]'); if (b) this.playScene(+b.dataset.replay, { replay: true }); });
        $('sc-next').addEventListener('click', (e) => { e.stopPropagation(); this.sceneNext(); });
        $('sc-skip').addEventListener('click', (e) => { e.stopPropagation(); this.sceneEnd(); });
        document.querySelector('#scene .sc-box').addEventListener('click', () => this.sceneNext());
        $('sat-sellall').addEventListener('click', () => send({ t: 'sellHoard', all: true }));
        $('sat-trade').addEventListener('click', (e) => { const b = e.target.closest('[data-kind]'); if (b) send({ t: 'tradeup', kind: b.dataset.kind }); });
        $('store-restock').addEventListener('click', () => send({ t: 'restock' }));
        $('shop-chest').addEventListener('click', (e) => { if (e.target.closest('#buy-chest')) send({ t: 'chest' }); });
        $('shop-ups').addEventListener('click', (e) => { const b = e.target.closest('[data-up]'); if (b) send({ t: 'upgrade', id: b.dataset.up }); });
        $('shop-focus').addEventListener('click', (e) => {
            const b = e.target.closest('[data-focus]');
            if (b) send({ t: 'focus', kind: b.dataset.focus === 'none' ? null : b.dataset.focus });
        });
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        const el = $(id);
        el.hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        this.stack.forEach((s, i) => { $(s).style.zIndex = 50 + i; });
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
        this.onClose?.(id);
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(id) { return [...$(id).querySelectorAll('button, select, input, a[href]')].filter((b) => !b.hidden && !b.disabled && b.getClientRects().length); }
    focusFirst(id) {
        // a sheet's own first action, not its tab row or a long list
        const sheet = $(id);
        const pref = sheet.querySelector('#sc-next, .menu .btn:not([hidden]), .sheet-foot .btn');
        (pref || this.buttons(id)[0])?.focus({ preventScroll: true });
    }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    /** Open a game sheet with fresh contents. */
    open(id) {
        const G = this.getG();
        this.audio.ui('open');
        if (id === 'book') this.renderBook(G);
        else if (id === 'satchel') this.renderSatchel(G);
        else if (id === 'store') this.renderStore(G);
        else if (id === 'shop') this.renderShop(G);
        else if (id === 'pause') this.renderStats(G);
        else if (id === 'story') this.renderStory(G);
        this.openScreen(id);
    }

    /** After every command: the HUD, the find card and whichever sheet is on top. */
    refresh(G) {
        this.hud(G);
        this.reveal(G);
        const t = this.top();
        if (t === 'satchel') this.renderSatchel(G);
        else if (t === 'store') this.renderStore(G);
        else if (t === 'shop') this.renderShop(G);
        else if (t === 'item' && this.itemUid !== undefined) this.openItem(this.itemUid, true);
    }

    // ------------------------------------------------------------------ HUD
    showPlay(on) {
        for (const id of ['hud', 'nav', 'lucky', 'rank', 'goal']) $(id).hidden = !on;
        if (!on) { $('reveal').hidden = true; $('tap-hint').hidden = true; $('bubble').hidden = true; }
    }
    hud(G) {
        const coins = $('hud-coins-n');
        const txt = fmt(G.coins);
        if (coins.textContent !== txt) {
            coins.textContent = txt;
            $('hud-coins').classList.remove('bump'); void $('hud-coins').offsetWidth; $('hud-coins').classList.add('bump');
        }
        $('hud-book-n').textContent = pct(foundCount(G) / NU) + '%';
        $('rank').textContent = RANKS[G.rank][1];
        $('nav-satchel-n').textContent = `Satchel ${hoardCount(G)}/${hoardCap(G)}`;
        const left = LUCKY.every - G.lucky;
        $('lucky-fill').style.width = (G.lucky / LUCKY.every * 100) + '%';
        $('lucky-text').textContent = left === 1 ? '✦ Next open is lucky!' : `Lucky open in ${left}`;
        $('lucky').classList.toggle('ready', left === 1);
        $('tap-hint').hidden = !!(G.pending || G.opens > 6 || this.anyScreen());
        // Bixie's current goal
        const ch = STORY[G.chapter];
        const gp = ch.goal ? storyGoal(G, ch.goal) : { have: foundCount(G), need: NU };
        $('goal-text').textContent = `${ch.goalText}${ch.goal && gp.need > 1 ? ` (${fmt(gp.have)}/${fmt(gp.need)})` : ''}`;
        $('goal-fill').style.width = (gp.need ? gp.have / gp.need * 100 : 0) + '%';
        if (this.anyScreen()) $('bubble').hidden = true;
        // dots: something affordable at the Workshop; a wanted item already in the satchel
        const nextChest = G.tier < CHESTS.length - 1 ? CHESTS[G.tier + 1].cost : Infinity;
        const cheapUp = Object.keys(UPGRADES).some((id) => G.up[id] < UPGRADES[id].max && G.coins >= upgradeCost(id, G.up[id]));
        $('dot-shop').hidden = !(G.coins >= nextChest || cheapUp);
        $('dot-store').hidden = !Object.keys(G.hoard).some((u) => isWanted(G, +u));
    }

    // ------------------------------------------------------------------ the find card
    reveal(G, force = false) {
        const p = G.pending;
        const card = $('reveal');
        if (!p || this.anyScreen()) { card.hidden = true; if (!p) { this.shownUid = -1; this.sellArmed = false; } return; }
        card.hidden = false;
        const isNew = !G.found[p.uid];
        const full = !isNew && hoardCount(G) >= hoardCap(G);
        if (this.shownUid !== p.uid || force || this.shownFull !== full) {
            if (this.shownUid !== p.uid) this.sellArmed = false;
            this.shownUid = p.uid;
            this.shownFull = full;
            const b = baseOf(p.uid), c = colorOf(p.uid), it = ITEMS[b];
            $('rv-name').textContent = uidName(p.uid);
            $('rv-new').hidden = !isNew;
            $('rv-dupe').hidden = isNew;
            $('rv-dupe').textContent = `In your book · ${G.hoard[p.uid] || 0} spare`;
            $('rv-lucky').hidden = !p.lucky;
            $('rv-finish').innerHTML = swatch(c) + COLORS[c].name;
            const rar = $('rv-rarity');
            rar.textContent = RARITIES[it.rarity].name;
            rar.style.color = RARITIES[it.rarity].color;
            $('rv-wanted').hidden = !isWanted(G, p.uid);
            $('rv-chips').innerHTML = `<span>${KINDS[it.kind].icon} ${KINDS[it.kind].one}</span><span>${SIZES[it.size].icon} ${SIZES[it.size].one}</span>` +
                `<span>${USES[it.use].icon} ${USES[it.use].one}</span><span>🧳 ${esc(ORIGINS[it.game])}</span>`;
            // the sets this find moves along, closest to done first
            const rows = [];
            if (isNew) {
                for (const gi of GROUPS_OF_UID[p.uid]) {
                    if (G.done[gi]) continue;
                    const g = GROUPS[gi];
                    const slotFilled = g.slots.some((s) => s.includes(p.uid) && s.some((u) => G.found[u]));
                    if (slotFilled) continue;
                    const pr = groupProgress(G, gi);
                    rows.push({ g, have: pr.have + 1, total: pr.total, gi });
                }
                rows.sort((a, b2) => (b2.have / b2.total) - (a.have / a.total));
            }
            $('rv-sets').innerHTML = rows.slice(0, 3).map((r) => r.have === r.total
                ? `<li class="done">★ Completes <b>${esc(r.g.name)}</b>! +${fmt(r.g.reward)}</li>`
                : `<li><span class="mini"><i style="width:${r.have / r.total * 100}%"></i></span>${esc(r.g.name)} ${r.have}/${r.total}</li>`).join('')
                || (isNew ? '' : `<li class="dim">Already pasted in your scrapbook.</li>`);
        }
        const val = sellValue(G, p.uid);
        $('rv-sell-n').textContent = '+' + fmt(val);
        $('rv-sell').innerHTML = this.sellArmed ? `Sure? <span id="rv-sell-n">+${fmt(val)}</span>` : `Sell <span id="rv-sell-n">+${fmt(val)}</span>`;
        const keep = $('rv-keep');
        keep.disabled = full;
        keep.textContent = full ? 'Satchel full' : isNew ? 'Keep' : 'Keep spare';
        $('rv-hint').textContent = 'Keep it or sell it, then tap the chest for the next';
    }

    // ------------------------------------------------------------------ scrapbook
    renderBook(G) {
        for (const t of $('book-tabs').querySelectorAll('.tab')) t.classList.toggle('on', t.dataset.tab === this.bookTab);
        const total = GROUPS.length, done = G.done.reduce((a, d) => a + d, 0);
        $('book-summary').innerHTML = `<b>${fmt(foundCount(G))}</b> of ${fmt(NU)} finds · <b>${done}</b> of ${total} sets · ${esc(RANKS[G.rank][1])}`;
        $('book-about').textContent = GROUP_TYPES[this.bookTab].about;
        const sort = $('book-sort').value;
        let list = GROUPS.map((g, gi) => ({ g, gi, ...groupProgress(G, gi) })).filter((x) => x.g.type === this.bookTab);
        if (sort === 'done') list = list.filter((x) => G.done[x.gi]);
        else if (sort === 'close') list.sort((a, b) => (G.done[a.gi] - G.done[b.gi]) || (b.have / b.total - a.have / a.total) || a.gi - b.gi);
        const html = list.map(({ g, gi, have, total: tot }) => {
            // a few pictures: the found ones first
            const pics = [];
            for (const slot of g.slots) {
                const f = slot.find((u) => G.found[u]);
                if (f !== undefined) pics.push(img(f, 36));
                if (pics.length >= 6) break;
            }
            for (const slot of g.slots) {
                if (pics.length >= 6) break;
                if (!slot.some((u) => G.found[u])) pics.push(shade(baseOf(slot[0]), 36));
            }
            return `<button class="gcard${G.done[gi] ? ' done' : ''}" data-gi="${gi}">
                <span class="gt"><span>${g.icon} ${esc(g.name)}</span><span class="gr">${G.done[gi] ? '✓ ' : ''}${COIN}${fmt(g.reward)}</span></span>
                <span class="thumbs">${pics.join('')}</span>
                <span class="bar"><i style="width:${have / tot * 100}%"></i></span>
                <span class="gp">${have} / ${tot}${G.done[gi] ? ' · complete' : ''}</span></button>`;
        }).join('');
        $('book-list').innerHTML = html || '<p class="dim">Nothing here yet.</p>';
        lazy($('book-list'));
    }

    openGroup(gi) {
        const G = this.getG(), g = GROUPS[gi], pr = groupProgress(G, gi);
        $('grp-name').textContent = `${g.icon} ${g.name}`;
        $('grp-meta').innerHTML = `${GROUP_TYPES[g.type].about} · ${pr.have}/${pr.total} · reward ${COIN}${fmt(g.reward)}${G.done[gi] ? ' · <b style="color:var(--good)">complete</b>' : ''}`;
        $('grp-bar').style.width = (pr.have / pr.total * 100) + '%';
        $('grp-grid').innerHTML = g.slots.map((slot) => {
            const f = slot.find((u) => G.found[u]);
            const u = f ?? slot[0];
            const label = g.type === 'spec' ? COLORS[colorOf(u)].name : ITEMS[baseOf(u)].name;
            return f !== undefined
                ? `<button class="icell" data-item="${u}">${img(u, 60)}<span>${esc(label)}</span></button>`
                : `<button class="icell miss" data-item="${u}">${shade(baseOf(u), 60)}<span>${esc(label)}</span></button>`;
        }).join('');
        lazy($('grp-grid'));
        this.openScreen('group');
        $('grp-grid').closest('.sheet').scrollTop = 0;
    }

    openItem(uid, quiet = false) {
        const G = this.getG(), b = baseOf(uid), c = colorOf(uid), it = ITEMS[b];
        this.itemUid = uid;
        const found = !!G.found[uid];
        const hero = $('it-img');
        hero.removeAttribute('src');
        (found ? thumb(uid, 160) : shadow(b, 160)).then((u) => { if (this.itemUid === uid) hero.src = u; }, () => {});
        $('it-name').textContent = found ? uidName(uid) : `${COLORS[c].name} ${it.name} (not found yet)`;
        $('it-tags').innerHTML = `<span class="tag">${swatch(c)}${COLORS[c].name}</span><span class="tag" style="color:${RARITIES[it.rarity].color}">${RARITIES[it.rarity].name}</span>`;
        $('it-finishes').innerHTML = Array.from({ length: NC }, (_, k) => {
            const u = uidOf(b, k);
            return `<button class="icell${G.found[u] ? '' : ' miss'}" data-item="${u}" aria-label="${COLORS[k].name}">${G.found[u] ? img(u, 44) : shade(b, 44)}</button>`;
        }).join('');
        lazy($('it-finishes'));
        const spare = G.hoard[uid] || 0;
        $('it-facts').innerHTML = `<dl class="facts">
            <dt>Kind</dt><dd>${KINDS[it.kind].icon} ${KINDS[it.kind].one}</dd>
            <dt>Size</dt><dd>${SIZES[it.size].icon} ${SIZES[it.size].one}</dd>
            <dt>Use</dt><dd>${USES[it.use].icon} ${USES[it.use].one}</dd>
            <dt>From</dt><dd>${it.game === 'game-154' ? esc(ORIGINS[it.game]) : `<a href="../${it.game}/index.html">${esc(ORIGINS[it.game])} ▶</a>`}</dd>
            <dt>Worth</dt><dd>${COIN} ${fmt(sellValue(G, uid))}${isWanted(G, uid) ? ' (wanted!)' : ''}</dd>
            <dt>Spares</dt><dd>${spare}${spare ? ` <button class="btn small sell" data-cmd='{"t":"sellHoard","uid":${uid}}'>Sell one</button>` : ''}</dd></dl>`;
        // the Sell one button lives in it-facts: route it like the other lists
        $('it-facts').onclick = (e) => { const a = e.target.closest('[data-cmd]'); if (a) this.send(JSON.parse(a.dataset.cmd)); };
        if (!quiet) this.openScreen('item');
    }

    // ------------------------------------------------------------------ satchel
    renderSatchel(G) {
        const n = hoardCount(G), cap = hoardCap(G);
        $('sat-count').innerHTML = `<b>${n}</b> / ${cap} spares` + (n >= cap ? ' · <b style="color:var(--danger)">full</b>' : '');
        $('sat-sellall').disabled = !n;
        let total = 0;
        for (const u in G.hoard) total += sellValue(G, +u) * G.hoard[u];
        $('sat-sellall').innerHTML = `Sell all ${COIN}${fmt(total)}`;
        const order = KIND_IDS.slice().sort((a, b) => {
            const ra = hoardOfKind(G, a) / tradeupPrice(G, a), rb = hoardOfKind(G, b) / tradeupPrice(G, b);
            return (undiscoveredInKind(G, b).length > 0) - (undiscoveredInKind(G, a).length > 0) || rb - ra;
        });
        $('sat-trade').innerHTML = order.map((k) => {
            const left = undiscoveredInKind(G, k).length;
            const have = hoardOfKind(G, k);
            if (!left) return `<div class="trade"><span class="tn">${KINDS[k].icon} ${KINDS[k].name}</span><span class="ts">Every finish found!</span></div>`;
            const price = tradeupPrice(G, k);
            return `<div class="trade"><span class="tn">${KINDS[k].icon} ${KINDS[k].name}</span><span class="ts">${have} of ${price} spares · ${left} finds left</span>
                <button class="btn small${have >= price ? ' primary' : ''}" data-kind="${k}" ${have >= price ? '' : 'disabled'}>Trade ${price} for 1</button></div>`;
        }).join('');
        const keys = Object.keys(G.hoard).map(Number).sort((a, b) => ITEMS[baseOf(a)].kind.localeCompare(ITEMS[baseOf(b)].kind) || a - b);
        $('sat-list').innerHTML = keys.map((u) => `<div class="lrow"><button class="icell" data-item="${u}" aria-label="${esc(uidName(u))}">${img(u, 48)}</button>
            <div><div class="ln">${esc(uidName(u))} ×${G.hoard[u]}</div><div class="ls">${KINDS[ITEMS[baseOf(u)].kind].one}${isWanted(G, u) ? ' · <b style="color:var(--good)">wanted ×3</b>' : ''}</div></div>
            <button class="btn small sell" data-cmd='{"t":"sellHoard","uid":${u}}'>${COIN}${fmt(sellValue(G, u))}</button></div>`).join('')
            || '<p class="dim">No spares. Keep a duplicate instead of selling it and it waits here.</p>';
        lazy($('sat-list'));
    }

    // ------------------------------------------------------------------ store
    renderStore(G) {
        const left = Math.max(0, G.store.next - G.opens);
        $('store-next').textContent = `New stock in ${left} open${left === 1 ? '' : 's'}`;
        const rc = restockCost(G);
        $('store-restock').innerHTML = `Restock now ${COIN}${fmt(rc)}`;
        $('store-restock').disabled = G.coins < rc;
        $('store-stock').innerHTML = G.store.stock.map((s, i) => {
            const it = ITEMS[baseOf(s.uid)];
            return `<div class="stock${s.sold ? ' sold' : ''}"><button class="icell" data-item="${s.uid}" aria-label="${esc(uidName(s.uid))}">${img(s.uid, 64)}</button>
                <div class="sn">${esc(uidName(s.uid))}</div>
                <div class="new">${s.sold ? 'Sold' : G.found[s.uid] ? '<span class="dim">have it</span>' : 'NEW!'}</div>
                <div class="ls" style="color:${RARITIES[it.rarity].color}">${RARITIES[it.rarity].name}</div>
                <button class="btn small${!s.sold && G.coins >= s.price ? ' primary' : ''}" data-cmd='{"t":"buy","slot":${i}}' ${s.sold || G.coins < s.price ? 'disabled' : ''}>${COIN}${fmt(s.price)}</button></div>`;
        }).join('');
        lazy($('store-stock'));
        $('store-wanted').innerHTML = G.store.wanted.map((b) => {
            const mine = Object.keys(G.hoard).map(Number).filter((u) => baseOf(u) === b).sort((x, y) => uidValue(x) - uidValue(y));
            const have = baseFound(G, b);
            const show = have ? [0, 1, 2, 3, 4, 5].map((c) => uidOf(b, c)).find((u) => G.found[u]) : null;
            return `<div class="lrow">${show !== null ? img(show, 48) : shade(b, 48)}
                <div><div class="ln">${esc(ITEMS[b].name)}</div><div class="ls">from ${COIN}${fmt(Math.round(ITEMS[b].value * STORE.wantedMult))} in any finish${mine.length ? ` · ${mine.length} spare kind${mine.length > 1 ? 's' : ''} in your satchel` : ''}</div></div>
                ${mine.length ? `<button class="btn small primary" data-cmd='{"t":"sellHoard","uid":${mine[mine.length - 1]}}'>Sell ${COIN}${fmt(sellValue(G, mine[mine.length - 1]))}</button>` : '<span class="ls">open the chest!</span>'}</div>`;
        }).join('') || '<p class="dim">Nothing wanted right now. New requests come with the next stock.</p>';
        lazy($('store-wanted'));
    }

    // ------------------------------------------------------------------ workshop
    renderShop(G) {
        const t = G.tier, next = t < CHESTS.length - 1 ? t + 1 : null;
        const odds = (tier) => rarityOdds(tier).map((p, r) => `<span style="color:${RARITIES[r].color}"><b>${p >= 0.1 ? Math.round(p * 100) : (p * 100).toFixed(1)}%</b>${RARITIES[r].name}</span>`).join('');
        const co = colorOdds(G);
        $('shop-chest').innerHTML = `<img src="art/chest-${next ?? t}.webp" alt="">
            <div><div class="ln"><b>${next === null ? CHESTS[t].name + ' (the finest)' : 'Next: ' + CHESTS[next].name}</b></div>
            <div class="ls">Now: ${CHESTS[t].name}</div>
            ${next === null ? '' : `<button id="buy-chest" class="btn small${G.coins >= CHESTS[next].cost ? ' primary' : ''}" ${G.coins >= CHESTS[next].cost ? '' : 'disabled'}>Upgrade ${COIN}${fmt(CHESTS[next].cost)}</button>`}</div>
            <div class="odds">${odds(next ?? t)}</div>
            <div class="ls wide">Finish odds now: Gilded ${(co[4] * 100).toFixed(1)}% · Prismatic ${(co[5] * 100).toFixed(1)}%</div>`;
        $('shop-ups').innerHTML = Object.entries(UPGRADES).map(([id, u]) => {
            const lv = G.up[id], max = lv >= u.max, cost = max ? 0 : upgradeCost(id, lv);
            return `<div class="lrow up"><div><div class="ln">${u.name}<span class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</span></div><div class="ls">${u.about}</div></div>
                ${max ? '<span class="ls">Maxed</span>' : `<button class="btn small${G.coins >= cost ? ' primary' : ''}" data-up="${id}" ${G.coins >= cost ? '' : 'disabled'}>${COIN}${fmt(cost)}</button>`}</div>`;
        }).join('');
        const locked = G.tier < FOCUS.fromTier;
        $('shop-focus-about').textContent = locked ? `Unlocks with the ${CHESTS[FOCUS.fromTier].name}: aim the chest at one kind.` : `Make one kind ${FOCUS.weight}× likelier to come out of the chest.`;
        $('shop-focus').innerHTML = [`<button class="chip${G.focus === null ? ' on' : ''}" data-focus="none" ${locked ? 'disabled' : ''}>None</button>`]
            .concat(KIND_IDS.map((k) => `<button class="chip${G.focus === k ? ' on' : ''}" data-focus="${k}" ${locked ? 'disabled' : ''}>${KINDS[k].icon} ${KINDS[k].name}</button>`)).join('');
    }

    renderStats(G) {
        const s = G.stats;
        $('stats').innerHTML = `<span>Opens</span><b>${fmt(G.opens)}</b><span>Finds</span><b>${fmt(foundCount(G))} / ${fmt(NU)}</b>
            <span>Items seen</span><b>${ITEMS.filter((it) => baseFound(G, it.i)).length} / ${NB}</b><span>Sets</span><b>${G.done.reduce((a, d) => a + d, 0)} / ${GROUPS.length}</b>
            <span>Coins earned</span><b>${fmt(s.earned)}</b><span>Prismatics</span><b>${s.prismatic}</b><span>Rank</span><b>${esc(RANKS[G.rank][1])}</b><span>Chest</span><b>${CHESTS[G.tier].name}</b>`;
    }

    // ------------------------------------------------------------------ Bixie
    /** Bixie says something in her bubble. Low-priority chatter waits out a cooldown. */
    say(text, { force = false, ms = 2600 } = {}) {
        const now = performance.now();
        if (!force && now < (this.quietUntil || 0)) return false;
        if (this.anyScreen()) return false;
        this.quietUntil = now + 5500;
        const b = $('bubble');
        b.textContent = text;
        b.hidden = false;
        b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
        clearTimeout(this.bubbleT);
        this.bubbleT = setTimeout(() => { b.hidden = true; }, ms);
        return true;
    }
    quip(kind, force = false) { return this.say(pick(QUIPS[kind]), { force }); }

    reactTo(G, events) {
        for (const e of events) {
            if (e.type === 'open') {
                if (e.color === 5) this.quip('prismatic', true);
                else if (e.rarity === 4) this.quip('legendary', true);
                else if (e.color === 4) this.quip('gilded');
                else if (e.rarity === 3) this.quip('epic');
                else if (e.lucky) this.quip('lucky');
                else if (e.isNew && e.rarity === 2 && Math.random() < 0.5) this.quip('rare');
            } else if (e.type === 'set') this.quip('set', true);
            else if (e.type === 'full') this.quip('full', true);
            else if (e.type === 'deny' && e.why === 'coins') this.quip('coins', true);
            else if (e.type === 'deny' && e.why === 'pending') {
                this.quip('locked', true);
                for (const id of ['rv-keep', 'rv-sell']) { const b = $(id); b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); }
            }
            else if (e.type === 'tier') this.quip('tier', true);
            else if (e.type === 'upgrade') this.quip('upgrade');
            else if (e.type === 'tradeup') this.quip('trade');
        }
    }

    // ------------------------------------------------------------------ the story
    /** Play chapter k's scene. Unless it is a replay, onDone marks it watched. */
    playScene(k, { replay = false, onDone = null } = {}) {
        this.sc = { k, i: 0, replay, onDone };
        const ch = STORY[k];
        $('sc-chapter').textContent = k === 0 ? `Prologue · ${ch.title}` : `Chapter ${k + 1} · ${ch.title}`;
        const cg = $('sc-cg');
        cg.hidden = !ch.cg;
        if (ch.cg) cg.src = `art/cast/${ch.cg}.webp`;
        this.openScreen('scene');
        $('tap-hint').hidden = true;
        $('bubble').hidden = true;
        $('reveal').hidden = true;
        this.sceneLine();
        this.audio.ui('open');
    }
    sceneLine() {
        const { k, i } = this.sc;
        const [who, mood, text] = STORY[k].lines[i];
        const box = document.querySelector('#scene .sc-box');
        box.classList.toggle('solo', who === 'narrator');
        const por = $('sc-por');
        if (who !== 'narrator') { por.src = castImg(who, mood); por.alt = CAST[who].name; }
        $('sc-name').textContent = CAST[who].name;
        $('sc-name').style.color = CAST[who].color;
        $('sc-next').textContent = i === STORY[k].lines.length - 1 ? (this.sc.replay ? 'Done' : k === LAST ? 'Long live the Queen!' : "Let's go!") : 'Next ▸';
        // a quick typewriter; a tap finishes the line first
        const el = $('sc-text');
        clearInterval(this.typeT);
        this.typing = true;
        let n = 0;
        const reduced = !!window.A11Y?.reducedMotion;
        el.textContent = reduced ? text : '';
        if (reduced) { this.typing = false; return; }
        this.typeT = setInterval(() => {
            n += 2;
            el.textContent = text.slice(0, n);
            if (n >= text.length) { clearInterval(this.typeT); this.typing = false; }
        }, 22);
    }
    sceneNext() {
        if (!this.sc) return;
        if (this.typing) {
            clearInterval(this.typeT);
            this.typing = false;
            $('sc-text').textContent = STORY[this.sc.k].lines[this.sc.i][2];
            return;
        }
        this.audio.ui('click');
        this.sc.i++;
        if (this.sc.i >= STORY[this.sc.k].lines.length) this.sceneEnd();
        else this.sceneLine();
    }
    sceneEnd() {
        if (!this.sc) return;
        clearInterval(this.typeT);
        const { onDone } = this.sc;
        this.sc = null;
        this.closeScreen('scene');
        onDone?.();
    }

    renderStory(G) {
        const ch = STORY[G.chapter];
        const gp = ch.goal ? storyGoal(G, ch.goal) : { have: foundCount(G), need: NU };
        $('story-goal').innerHTML = `<div class="dim small">${G.chapter === LAST ? 'Queen Bixie keeps collecting' : `Chapter ${G.chapter + 1}: ${esc(ch.title)}`}</div>
            <div><b>${esc(ch.goalText)}</b></div><div class="bar"><i style="width:${gp.need ? gp.have / gp.need * 100 : 0}%"></i></div>
            <div class="dim small">${fmt(gp.have)} / ${fmt(gp.need)}${ch.reward ? ` · reward ${COIN}${fmt(ch.reward)}` : ''}</div>`;
        $('story-list').innerHTML = STORY.map((c, k) => {
            const open = k <= G.chapter;
            return `<div class="chap${open ? '' : ' locked'}"><div><div class="ct">${k === 0 ? 'Prologue' : 'Chapter ' + (k + 1)}: ${open ? esc(c.title) : '???'}</div>
                <div class="cs">${k < G.chapter ? 'Done: ' + esc(c.goalText) : k === G.chapter ? 'Now' : 'Locked'}</div></div>
                ${open ? `<button class="btn small" data-replay="${k}">▶ ${k < G.chapter || G.scene > k ? 'Replay' : 'Watch'}</button>` : ''}</div>`;
        }).join('');
    }

    // ------------------------------------------------------------------ toasts
    toast(html, cls = '') {
        const el = document.createElement('div');
        el.className = 'toast ' + cls;
        el.innerHTML = html;
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
        setTimeout(() => el.remove(), 3000);
        window.A11Y?.announce?.(el.textContent);
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'set') this.toast(`★ Set complete: <b>${esc(GROUPS[e.gi].name)}</b> ${COIN}+${fmt(e.reward)}`, 'set');
            else if (e.type === 'rank') this.toast(`New rank: <b>${esc(RANKS[e.rank][1])}</b>`);
            else if (e.type === 'tier') this.toast(`Your chest is now the <b>${esc(CHESTS[e.tier].name)}</b>!`);
            else if (e.type === 'full') this.toast('Your satchel is full: sell some spares or buy a Bigger Satchel.');
            else if (e.type === 'restock' && !e.paid) this.toast('The store has new stock.');
            else if (e.type === 'tradeup') this.toast(`Traded up: <b>${esc(uidName(e.uid))}</b>!`);
            else if (e.type === 'buy') this.toast(`Bought <b>${esc(uidName(e.uid))}</b>.`);
            else if (e.type === 'deny' && e.why === 'coins') this.toast('Not enough coins yet.');
            else if (e.type === 'chapter') {
                this.toast(`👑 Goal done! <b>${esc(STORY[e.ch - 1].title)}</b>${e.reward ? ` ${COIN}+${fmt(e.reward)}` : ''}`, 'set');
                $('goal').classList.remove('pulse'); void $('goal').offsetWidth; $('goal').classList.add('pulse');
            }
        }
    }
}

export { NB };
