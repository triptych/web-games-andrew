// Chrome Dragon Dice: the DOM layer. The HUD, the roll banner, the dragon, the shop (a side panel or bottom sheet
// that never pauses the game), the screens, toasts and subtitles. It reads the sim and sends commands through
// onCommand (main.js applies them with act()); it never changes G itself.

import { VERSION } from './config.js';
import { fmt, fmtX, fmtTime } from './fmt.js';
import { DIE_ORDER } from './sim/dice.js';
import {
    DICE, DICE_UNLOCK, MAX_LVL, valMult, luckChance, speedFactor, SKINS, TRAYS, TRAY, GLOBALS, MAX_ENCHANT,
    BLESSINGS, TROPHIES, scalesFor, PRESTIGE,
} from './sim/data.js';
import { capacity, costOf, tradeIn, unlockedDice, trayIndex, globalMult, trophyCount } from './sim/game.js';

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const TABS = [['dice', 'Dice'], ['up', 'Upgrades'], ['trays', 'Trays'], ['finish', 'Paint'], ['hoard', 'Hoard']];

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, onCommand }) {
        this.audio = audio;
        this.settings = settings;
        this.onCommand = onCommand;
        this.stack = [];
        this.tab = 'dice';
        this.shopOpen = false;
        this.rows = [];
        this.structKey = '';
        this.refreshT = 0;
        this.G = null;
        this.bannerT = 0;
        this.subT = 0;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it when it lifts.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });

        // settings
        const ids = ['sfx', 'music', 'voice'];
        for (const k of ids) $('set-' + k).value = settings[k];
        $('set-subs').checked = settings.subs;
        $('set-quality').value = settings.quality;
        const changed = () => {
            for (const k of ids) settings[k] = +$('set-' + k).value;
            settings.subs = $('set-subs').checked;
            settings.quality = $('set-quality').value;
            onSettings(settings);
        };
        for (const k of ids) $('set-' + k).addEventListener('input', changed);
        $('set-subs').addEventListener('change', changed);
        $('set-quality').addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => {
            if ($('set-delete').dataset.armed) { onDeleteSave(); this.toast('Saved hoard deleted.'); delete $('set-delete').dataset.armed; $('set-delete').textContent = 'Delete saved hoard'; }
            else { $('set-delete').dataset.armed = '1'; $('set-delete').textContent = 'Tap again to delete'; }
        });

        // the shop
        const tabs = $('shop-tabs');
        for (const [id, name] of TABS) {
            const b = h('button', 'tab', name);
            b.dataset.tab = id;
            b.setAttribute('role', 'tab');
            b.addEventListener('click', () => { audio.ui('click'); this.setTab(id); });
            tabs.appendChild(b);
        }
        $('shop-close').addEventListener('click', () => this.toggleShop(false));
        $('btn-shop').addEventListener('click', () => this.toggleShop());
        // a mouse click leaves no focus behind: Space must roll the dice, not buy the same thing again
        $('shop-body').addEventListener('click', (e) => { if (e.detail) e.target.closest('button')?.blur(); });
        this.setTab('dice', true);
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
        else document.activeElement?.blur?.();
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    closeAll() { for (const id of [...this.stack]) this.closeScreen(id); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && b.offsetParent !== null && !b.disabled); }
    focusFirst(id) { this.buttons(id)[0]?.focus({ preventScroll: true }); }
    moveFocus(dir) {
        const scope = this.top() || (this.shopOpen ? 'shop' : null);
        if (!scope) return;
        const list = this.buttons(scope);
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    showPlay(on) {
        $('hud').hidden = !on;
        $('bar').hidden = !on;
        $('dragon').hidden = !on;
        if (!on) this.toggleShop(false, true);
    }

    // ------------------------------------------------------------------ toasts and subtitles
    toast(text, cls = '') {
        const el = h('div', 'toast ' + cls, text);
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
        setTimeout(() => el.remove(), 3200);
    }
    subtitle(text, secs) {
        if (!this.settings.subs || !text) return;
        $('subtitle').textContent = text;
        $('subtitle').classList.add('on');
        this.subT = secs + 0.6;
    }

    // ------------------------------------------------------------------ HUD
    hud(G, dt) {
        this.G = G;
        setText('gold', fmt(G.gold));
        setText('rate', `+${fmt(G.rate)}/s`);
        const T = TRAY[G.tray];
        setText('chip-tray', `${T.name} ${fmtX(globalMult(G) / (G.dragon.fire > 0 ? 3 : 1))}`);
        const st = $('chip-streak');
        st.hidden = G.streak < 2;
        if (G.streak >= 2) st.textContent = `🔥 Hot ×${G.streak}`;
        const fire = $('chip-fire');
        fire.hidden = !(G.dragon.fire > 0);
        if (G.dragon.fire > 0) fire.textContent = `Dragonfire ×3 · ${Math.ceil(G.dragon.fire)}s`;
        const sc = $('chip-scales');
        sc.hidden = !G.scales;
        if (G.scales) sc.textContent = `${G.scales} scale${G.scales > 1 ? 's' : ''} +${Math.round(G.scales * PRESTIGE.each * 100)}%`;

        // the roll button: ready, rolling, or the auto-thrower's countdown
        const btn = $('btn-roll');
        const ready = G.phase === 'idle' && G.cool <= 0;
        btn.classList.toggle('busy', !ready);
        btn.classList.toggle('fire', G.dragon.fire > 0);
        setText('roll-sub', G.phase === 'rolling' ? 'rolling…' : `${G.dice.length} ${G.dice.length === 1 ? 'die' : 'dice'}`);

        // banner and subtitle timers
        if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) $('banner').classList.remove('on'); }
        if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) $('subtitle').classList.remove('on'); }

        this.dragon(G);
        this.refreshT -= dt;
        if (this.refreshT <= 0) {
            this.refreshT = 0.2;
            if (this.shopOpen) this.refreshShop(G);
            $('shop-dot').hidden = !this.anyAffordable(G);
        }
    }

    dragon(G) {
        const D = G.dragon, el = $('dragon');
        const state = D.state === 'awake' ? 'awake' : D.fire > 0 ? 'fire' : 'sleep';
        if (el.dataset.state !== state) {
            el.dataset.state = state;
            $('dragon-img').src = state === 'sleep' ? 'art/dragon-sleep.webp' : 'art/dragon.webp';
            $('dragon-bubble').textContent = state === 'awake' ? 'Tap me!' : state === 'fire' ? '' : 'z z z';
            el.setAttribute('aria-label', state === 'awake' ? 'Argent is awake: tap him for dragonfire' : 'Argent the chrome dragon, asleep');
        }
        if (state === 'awake') el.style.setProperty('--left', String(Math.max(0, D.t / 12)));
    }

    banner(R) {
        const b = $('banner');
        const name = R.allSame ? 'CHROME HOARD!' : R.combo.name || `${R.hot ? 'Hot roll' : 'Rolled'} ${R.dice.reduce((s, d) => s + d.face, 0)}`;
        b.querySelector('.b-name').textContent = name;
        const m = R.combo.mult * R.combo.allMult;
        const parts = [];
        if (m > 1) parts.push(fmtX(m));
        if (R.streakMult > 1.001) parts.push(`hot ${fmtX(R.streakMult)}`);
        b.querySelector('.b-mult').textContent = parts.join(' · ');
        b.querySelector('.b-gain').textContent = '+' + fmt(R.gain);
        b.className = 'on' + (R.allSame ? ' jackpot' : m >= 5 ? ' big' : m > 1 ? ' combo' : '');
        // restart the pop animation
        void b.offsetWidth;
        b.classList.add('pulse');
        this.bannerT = R.allSame ? 3 : 2;
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'roll') this.banner(e);
            else if (e.type === 'trophy') this.toast(`🏆 ${e.name}  +2% gold`, 'gold');
            else if (e.type === 'dragonWake') this.toast('Argent is awake! Tap him for dragonfire.', 'fire');
            else if (e.type === 'dragonFire') this.toast('DRAGONFIRE! Every roll pays ×3 for 30 seconds.', 'fire');
            else if (e.type === 'retire' && e.traded) this.toast(`Your ${DICE[e.die].name} ${e.die} was traded in.`);
            else if (e.type === 'prestige') this.toast(`+${e.scales} scales. A fresh hoard begins.`, 'gold');
            else if (e.type === 'offline') {
                $('welcome-text').textContent = `While you were away for ${fmtTime(e.secs)}, the Dragonling Thrower kept rolling.`;
                $('welcome-gain').textContent = '+' + fmt(e.gain) + ' gold';
                this.openScreen('welcome');
            }
            if (e.type === 'buy' || e.type === 'prestige' || e.type === 'tray' || e.type === 'skin' || e.type === 'retire' || e.type === 'trophy') this.refreshT = 0;
        }
    }

    // ------------------------------------------------------------------ the shop
    toggleShop(on = !this.shopOpen, quiet = false) {
        if (on === this.shopOpen) return;
        this.shopOpen = on;
        $('shop').hidden = !on;
        $('btn-shop').classList.toggle('on', on);
        $('btn-shop').setAttribute('aria-expanded', String(on));
        if (!quiet) this.audio.ui(on ? 'open' : 'close');
        if (on && this.G) { this.structKey = ''; this.refreshShop(this.G); }
        this.layoutChanged?.();
    }
    setTab(id, quiet = false) {
        this.tab = id;
        for (const b of $('shop-tabs').children) b.classList.toggle('on', b.dataset.tab === id);
        this.structKey = '';
        $('shop-body').scrollTop = 0;
        if (!quiet && this.G) this.refreshShop(this.G);
    }

    /** Things that change which rows exist: rebuild then, patch the numbers otherwise. */
    struct(G) {
        return [this.tab, unlockedDice(G).join(), G.trays.join(), G.skins.join(), DIE_ORDER.map((t) => G.owned[t] > 0 ? 1 : 0).join(''),
            Object.keys(G.trophies).length, G.scales, G.tray].join('|');
    }

    refreshShop(G) {
        const key = this.struct(G);
        if (key !== this.structKey) { this.structKey = key; this.buildTab(G); }
        for (const r of this.rows) r.update(G);
    }

    anyAffordable(G) {
        const cmds = [];
        for (const t of unlockedDice(G)) { cmds.push({ t: 'buyDie', die: t }); if (G.owned[t]) cmds.push({ t: 'val', die: t }); }
        for (const g of GLOBALS) cmds.push({ t: 'glob', id: g.id });
        const ti = trayIndex(G);
        if (ti + 1 < TRAYS.length) cmds.push({ t: 'buyTray', id: TRAYS[ti + 1].id });
        return cmds.some((c) => costOf(G, c) <= G.gold);
    }

    /** A row with a buy button. spec(G) → { title, sub, cost, label, off } */
    buyRow(parent, cmd, spec, cls = '') {
        const row = h('div', 'row-buy ' + cls);
        const txt = h('div', 'rb-text');
        const t = h('div', 'rb-title'), s = h('div', 'rb-sub');
        txt.append(t, s);
        const btn = h('button', 'buy');
        btn.addEventListener('click', () => this.onCommand(cmd));
        row.append(txt, btn);
        parent.appendChild(row);
        this.rows.push({
            update: (G) => {
                const o = spec(G);
                setNode(t, o.title); setNode(s, o.sub || '');
                const cost = o.cost ?? costOf(G, cmd);
                const can = Number.isFinite(cost) && cost <= G.gold && !o.off;
                const label = o.label ?? (Number.isFinite(cost) ? fmt(cost) : 'MAX');
                setNode(btn, label);
                btn.disabled = !can;
                btn.classList.toggle('max', !Number.isFinite(cost));
            },
        });
        return row;
    }

    buildTab(G) {
        const body = $('shop-body');
        body.textContent = '';
        this.rows = [];
        const tab = this.tab;
        if (tab === 'dice') this.tabDice(G, body);
        else if (tab === 'up') this.tabUp(G, body);
        else if (tab === 'trays') this.tabTrays(G, body);
        else if (tab === 'finish') this.tabFinish(G, body);
        else this.tabHoard(G, body);
    }

    tabDice(G, body) {
        const cap = h('div', 'note');
        body.appendChild(cap);
        this.rows.push({ update: (G) => setNode(cap, `Dice in the tray: ${G.dice.length} / ${capacity(G)}. A full tray trades in its humblest die for a better one.`) });
        for (const t of DIE_ORDER) {
            const D = DICE[t];
            const card = h('section', 'card die-card');
            const head = h('div', 'card-head');
            const ic = h('div', 'die-ic ' + t, String(D.sides));
            const nm = h('div', 'card-title');
            nm.append(h('b', null, `${D.name}`), h('span', 'dim', ` d${D.sides}`));
            const own = h('div', 'own');
            head.append(ic, nm, own);
            card.appendChild(head);
            body.appendChild(card);
            if (!unlockedDice(G).includes(t)) {
                card.classList.add('locked');
                card.appendChild(h('p', 'lore', `Opens with the ${TRAYS[DICE_UNLOCK[t]].name}.`));
                continue;
            }
            card.appendChild(h('p', 'lore', `${D.lore} Worth ${fmtX(D.mul)} per pip.`));
            this.rows.push({ update: (G) => setNode(own, G.owned[t] ? `×${G.owned[t]}` : '') });
            this.buyRow(card, { t: 'buyDie', die: t }, (G) => {
                const full = G.dice.length >= capacity(G), old = full ? tradeIn(G, t) : null;
                return {
                    title: full ? (old ? `Add a ${D.name}` : 'The tray is full') : `Add a ${D.name}`,
                    sub: full ? (old ? `Trades in a ${DICE[old].name} ${old}.` : 'Buy a Bigger Tray in Upgrades.') : `You own ${G.owned[t]}.`,
                    off: G.phase === 'rolling' && full,
                    label: full && !old ? 'Full' : undefined,
                };
            });
            if (!G.owned[t]) continue;
            this.buyRow(card, { t: 'val', die: t }, (G) => {
                const l = G.up[t].val;
                return { title: `Value  Lv ${l}/${MAX_LVL.val}`, sub: l < MAX_LVL.val ? `Each pip ${fmtX(valMult(l))} → ${fmtX(valMult(l + 1))}` : `Each pip ${fmtX(valMult(l))}` };
            });
            this.buyRow(card, { t: 'spd', die: t }, (G) => {
                const l = G.up[t].spd;
                return { title: `Speed  Lv ${l}/${MAX_LVL.spd}`, sub: `Settles ${speedFactor(l).toFixed(2)}× as fast${l < MAX_LVL.spd ? ` → ${speedFactor(l + 1).toFixed(2)}×` : ''}` };
            });
            this.buyRow(card, { t: 'luck', die: t }, (G) => {
                const l = G.up[t].luck;
                return { title: `Luck  Lv ${l}/${MAX_LVL.luck}`, sub: `${Math.round(luckChance(l) * 100)}% chance a low roll nudges itself higher${l < MAX_LVL.luck ? ` → ${Math.round(luckChance(l + 1) * 100)}%` : ''}` };
            });
            // finishes this die type can wear
            const sw = h('div', 'swatches');
            for (const s of SKINS) {
                if (!G.skins.includes(s.id)) continue;
                const b = h('button', 'swatch');
                b.style.setProperty('--a', s.base); b.style.setProperty('--b', s.fade || s.base);
                if (s.rainbow) b.classList.add('rainbow');
                b.title = s.name;
                b.setAttribute('aria-label', `Wear ${s.name} on ${D.name}`);
                b.addEventListener('click', () => this.onCommand({ t: 'skin', die: t, skin: s.id }));
                sw.appendChild(b);
                this.rows.push({ update: (G) => b.classList.toggle('on', G.up[t].skin === s.id) });
            }
            card.appendChild(sw);
            const ret = h('button', 'link', 'Retire one');
            ret.addEventListener('click', () => this.onCommand({ t: 'retire', die: t }));
            this.rows.push({ update: (G) => { ret.disabled = G.dice.length <= 1 || G.phase === 'rolling' || !G.owned[t]; } });
            card.appendChild(ret);
        }
    }

    tabUp(G, body) {
        body.appendChild(h('div', 'note', 'Upgrades for the whole hoard.'));
        for (const g of GLOBALS) {
            const card = h('section', 'card');
            this.buyRow(card, { t: 'glob', id: g.id }, (G) => {
                const l = G.glob[g.id];
                return { title: `${g.name}  Lv ${l}/${g.max}`, sub: g.desc(l) + (l < g.max && l ? `  Next: ${g.desc(l + 1)}` : '') };
            });
            body.appendChild(card);
        }
    }

    tabTrays(G, body) {
        body.appendChild(h('div', 'note', 'Each tray multiplies all gold and has its own tricks. Aim a throw by tapping the tray.'));
        const ti = trayIndex(G);
        TRAYS.forEach((T, i) => {
            const card = h('section', 'card tray-card');
            const img = h('div', 'thumb');
            if (i <= ti + 1) img.style.backgroundImage = `url("art/floor-${T.id}.webp")`;
            const txt = h('div', 'tc-text');
            txt.append(h('div', 'card-title', i <= ti + 1 ? `${T.name}  ${fmtX(T.mult)}` : '??? ' + fmtX(T.mult)));
            txt.append(h('p', 'lore', i <= ti + 1 ? T.blurb : 'Open the tray before it first.'));
            card.append(img, txt);
            body.appendChild(card);
            if (G.trays.includes(T.id)) {
                const go = h('button', 'buy go');
                go.addEventListener('click', () => this.onCommand({ t: 'tray', id: T.id }));
                this.rows.push({ update: (G) => { const here = G.tray === T.id; setNode(go, here ? 'Here' : 'Go'); go.disabled = here || G.phase === 'rolling'; card.classList.toggle('here', here); } });
                txt.appendChild(go);
                this.buyRow(card, { t: 'enchant', id: T.id }, (G) => {
                    const l = G.ench[T.id];
                    return { title: `Enchant  Lv ${l}/${MAX_ENCHANT}`, sub: `+${l * 25}% gold here${T.feats.length ? ', stronger features' : ''}${l < MAX_ENCHANT ? ' → +' + (l + 1) * 25 + '%' : ''}` };
                }, 'wide');
            } else if (i === ti + 1) {
                this.buyRow(card, { t: 'buyTray', id: T.id }, (G) => ({ title: 'Open this tray', sub: G.phase === 'rolling' ? 'Wait for the dice to settle.' : 'Your dice move in at once.', off: G.phase === 'rolling' }), 'wide');
            } else card.classList.add('locked');
        });
    }

    tabFinish(G, body) {
        body.appendChild(h('div', 'note', 'Airbrushed finishes. Each one you own adds 3% to all gold. Choose who wears what in the Dice tab.'));
        for (const s of SKINS) {
            const card = h('section', 'card skin-card');
            const sw = h('div', 'swatch big');
            sw.style.setProperty('--a', s.base); sw.style.setProperty('--b', s.fade || s.base);
            if (s.rainbow) sw.classList.add('rainbow');
            card.appendChild(sw);
            if (G.skins.includes(s.id)) {
                const txt = h('div', 'tc-text');
                txt.append(h('div', 'card-title', s.name), h('p', 'lore', 'Owned.'));
                const wear = h('button', 'buy go', 'Wear on all');
                wear.addEventListener('click', () => { for (const t of DIE_ORDER) this.onCommand({ t: 'skin', die: t, skin: s.id }, true); this.audio.ui('click'); });
                txt.appendChild(wear);
                card.appendChild(txt);
            } else {
                this.buyRow(card, { t: 'buySkin', skin: s.id }, () => ({ title: s.name, sub: '+3% to all gold' }), 'wide');
            }
            body.appendChild(card);
        }
    }

    tabHoard(G, body) {
        const card = h('section', 'card offer');
        card.appendChild(h('div', 'card-title', 'Offer the hoard to Argent'));
        const info = h('p', 'lore');
        card.appendChild(info);
        const btn = h('button', 'buy wide-btn');
        btn.addEventListener('click', () => {
            const s = scalesFor(this.G.lifetime);
            $('confirm-text').textContent = `Give Argent everything you have built this hoard (gold, dice, upgrades and trays) for ${s} dragon scale${s > 1 ? 's' : ''}. Each scale adds 20% to all gold, forever.`;
            this.openScreen('confirm');
        });
        card.appendChild(btn);
        this.rows.push({
            update: (G) => {
                const s = scalesFor(G.lifetime);
                setNode(info, `This hoard has earned ${fmt(G.lifetime)} gold. ${s ? `Offering it now gives ${s} scale${s > 1 ? 's' : ''} (+${s * 20}% gold, forever).` : `Earn ${fmt(PRESTIGE.min)} in one hoard to make an offering.`} You have ${G.scales} scale${G.scales === 1 ? '' : 's'}.`);
                setNode(btn, s ? `Offer for ${s} scale${s > 1 ? 's' : ''}` : 'Not yet');
                btn.disabled = !s || G.phase === 'rolling';
            },
        });
        body.appendChild(card);

        const bl = h('section', 'card');
        bl.appendChild(h('div', 'card-title', 'Blessings of the scales'));
        for (const b of BLESSINGS) {
            const p = h('p', 'bless' + (G.scales >= b.at ? ' got' : ''), `${b.at} scale${b.at > 1 ? 's' : ''}: ${b.text}`);
            bl.appendChild(p);
        }
        body.appendChild(bl);

        const tr = h('section', 'card');
        tr.appendChild(h('div', 'card-title', `Trophies  ${trophyCount(G)}/${TROPHIES.length}  (+${trophyCount(G) * 2}% gold)`));
        const grid = h('div', 'trophies');
        for (const T of TROPHIES) {
            const got = !!G.trophies[T.id];
            const el = h('div', 'trophy' + (got ? ' got' : ''));
            el.append(h('b', null, got ? T.name : '???'), h('span', null, T.desc));
            grid.appendChild(el);
        }
        tr.appendChild(grid);
        body.appendChild(tr);

        const st = h('section', 'card');
        st.appendChild(h('div', 'card-title', 'Records'));
        const sp = h('p', 'lore');
        st.appendChild(sp);
        this.rows.push({
            update: (G) => setNode(sp, `Rolls: ${G.rolls.toLocaleString()}. Best roll: ${fmt(G.stats.best)}${G.stats.bestName ? ` (${G.stats.bestName})` : ''}. Longest hot streak: ${G.stats.streakBest}. Dragonfires: ${G.stats.fires}. Wishes: ${G.stats.wells}. Gold of all time: ${fmt(G.total)}.`),
        });
        body.appendChild(st);
    }
}

function setText(id, s) { const el = $(id); if (el.textContent !== s) el.textContent = s; }
function setNode(el, s) { if (el.textContent !== s) el.textContent = s; }
