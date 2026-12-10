// Broadside Bay — the DOM layer: the battle HUD and crew dock, every sheet (chart, reward, port, event, treasure,
// crew, hire, game over), toasts and settings. Reads G; every change goes through the onAct callback (act() in the
// sim), so the UI can never put the game in a state the rules don't allow.

import { VERSION, PRICES, LEVEL } from './config.js';
import { CREW, CREW_IDS } from './sim/data/crew.js';
import { ENEMIES, BOSS_BY_ACT } from './sim/data/enemies.js';
import { PERKS, TRINKETS } from './sim/data/items.js';
import { EVENTS } from './sim/data/events.js';
import { MAPS } from './sim/data/maps.js';
import { crewStats, xpNeed } from './sim/stats.js';
import { berths, roomForCrew, canChoose, trainPrice, score } from './sim/run.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ico = (i, cls = '') => `<span class="ico ${cls}" style="background-position:${(i % 4) * 100 / 3}% ${Math.floor(i / 4) * 100 / 3}%"></span>`;
const gold = (n) => `<span class="it">${ico(12)}${n}</span>`;
const crewImg = (type) => `art/crew/${type}.webp`;
const kindTag = (type) => (CREW[type].kind === 'ship' ? '<span class="tag-ship">SHIP</span>' : '<span class="tag-land">SHORE</span>');
const cmd = (o) => esc(JSON.stringify(o));
const ACT_NAMES = { 1: 'The Shallows', 2: 'Siren Straits', 3: 'The Kraken Deep' };
const NODE = {
    battle: { icon: '⚔️', name: 'Battle' },
    elite: { icon: '☠️', name: 'Elite' },
    event: { icon: '📜', name: 'Event' },
    treasure: { icon: '💎', name: 'Treasure' },
    port: { icon: '⚓', name: 'Port' },
    boss: { icon: '🐙', name: 'Boss' },
};
const GAME_SCREENS = ['chart', 'reward', 'port', 'event', 'treasure', 'over', 'won'];

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, onAct, onSelect, getG }) {
        this.getG = getG;
        this.audio = audio;
        this.settings = settings;
        this.onAct = onAct;
        this.onSelect = onSelect;
        this.stack = [];                   // open overlay screens, top last
        this.gameScr = null;               // the game sheet showing (from G.screen)
        this.dirty = true;
        this.dockKey = '';
        this.crewOnly = null;              // the crew sheet for one sailor (a level-up in battle)
        this.armed = null;                 // a dismiss waiting for its second press
        $('version').textContent = 'v' + VERSION;
        for (const el of document.querySelectorAll('.ico[data-i]')) el.outerHTML = ico(+el.dataset.i);

        // A press that began outside a screen must not click inside it when it lifts (game-071).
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
        // every game sheet: buttons carry their command as JSON
        for (const id of [...GAME_SCREENS, 'crew', 'hire']) {
            $(id).addEventListener('click', (e) => {
                const b = e.target.closest('[data-cmd]');
                if (b && !b.disabled) { this.send(JSON.parse(b.dataset.cmd)); return; }
                const u = e.target.closest('[data-ui]');
                if (u) this.uiCmd(u.dataset.ui, u.dataset.arg);
            });
        }

        const sfx = $('set-sfx'), music = $('set-music'), shake = $('set-shake'), words = $('set-words');
        sfx.value = settings.sfx; music.value = settings.music; shake.checked = settings.shake; words.value = settings.words;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, shake: shake.checked, words: words.value });
            onSettings(settings);
        };
        for (const el of [sfx, music, shake, words]) el.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved voyage deleted.'); });
    }

    send(c) {
        this.audio.ui('click');
        const err = this.onAct(c);
        if (err) { this.toast(err); this.audio.ui('no'); }
        this.dirty = true;
        return err;
    }

    uiCmd(what, arg) {
        this.audio.ui('click');
        if (what === 'crew') { this.crewOnly = null; this.openScreen('crew'); }
        else if (what === 'close') this.closeTop();
        else if (what === 'settings') this.openScreen('settings');
        else if (what === 'dismiss') {
            const uid = +arg;
            if (this.armed !== uid) { this.armed = uid; this.dirty = true; this.renderTop(); return; }
            this.armed = null;
            this.send({ type: 'dismiss', uid });
        } else if (what === 'hire') {
            const err = this.send({ type: 'hire', crew: arg });
            if (!err) {
                this.closeScreen('hire');
                const G = this.G;
                const c = G.roster[G.roster.length - 1];
                this.onSelect(c.id);
            }
        } else if (what === 'new') this.onNew?.();
        else if (what === 'title') this.onTitle?.();
        this.renderTop();
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) { this.renderOne(id); return; }
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        this.renderOne(id);
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (id === 'crew') this.crewOnly = null;
        if (this.top()) this.focusFirst(this.top());
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    closeAll() { for (const id of [...this.stack]) this.closeScreen(id); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0 || (this.gameScr !== null && this.gameScr !== 'battle'); }
    overlayOpen() { return this.stack.length > 0; }
    /** Which sheet the keyboard is in: an overlay, else the game sheet. */
    activeSheet() { return this.top() || (this.gameScr && this.gameScr !== 'battle' && this.gameScr !== 'end' ? this.gameScr : null); }

    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) {
        // a phone's on-screen keyboard and focus rings are noise: only move focus for keyboard and pad players
        if (this.pointerish) return;
        this.buttons(id)[0]?.focus({ preventScroll: true });
    }
    moveFocus(dir) {
        const id = this.activeSheet();
        if (!id) return;
        const list = this.buttons(id);
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    /** Show the game sheet for scr (G.screen, or 'end' while the battle's last moments play out). */
    get G() { return this.getG(); }

    sync(G, scr) {
        if (scr !== this.gameScr) {
            if (this.gameScr && GAME_SCREENS.includes(this.gameScr)) $(this.gameScr).hidden = true;
            this.gameScr = scr;
            this.armed = null;
            if (GAME_SCREENS.includes(scr)) {
                $(scr).hidden = false;
                this.render(scr);
                $(scr).querySelector('.sheet').scrollTop = 0;
                if (!this.top()) this.focusFirst(scr);
            }
            this.dirty = false;
            const inBattle = scr === 'battle' || scr === 'end';
            $('hud').hidden = !inBattle;
            $('dock').hidden = !inBattle;
            this.dockKey = '';
        } else if (this.dirty) {
            this.dirty = false;
            if (GAME_SCREENS.includes(scr)) this.render(scr, true);
            this.renderTop();
        }
    }
    renderTop() { for (const id of this.stack) this.renderOne(id); }
    renderOne(id) {
        if (!this.G) return;
        if (id === 'crew') this.keepFocus('crew-body', () => this.renderCrew(this.G));
        else if (id === 'hire') this.keepFocus('hire-body', () => this.renderHire(this.G));
    }
    render(scr, keep) {
        const G = this.G;
        const f = { chart: this.renderChart, reward: this.renderReward, port: this.renderPort, event: this.renderEvent, treasure: this.renderTreasure, over: this.renderOver, won: this.renderOver }[scr];
        if (!f) return;
        const go = () => f.call(this, G, scr);
        if (keep) this.keepFocus(scr + '-body', go); else go();
    }
    /** Re-render a sheet without losing the keyboard focus or the scroll position. */
    keepFocus(bodyId, fn) {
        const body = $(bodyId);
        const k = document.activeElement && body.contains(document.activeElement) ? document.activeElement.dataset.k : null;
        const sc = body.scrollTop;
        fn();
        body.scrollTop = sc;
        if (k) body.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
    }

    // ------------------------------------------------------------------ shared bits
    topBar(G, extra = '') {
        const t = G.trinkets.map((id) => `<span title="${esc(TRINKETS[id].name + ': ' + TRINKETS[id].text)}">${ico(TRINKETS[id].icon)}</span>`).join('');
        return `<div class="bar">${gold(G.gold)}<span class="it">${ico(13)}${G.hoard}/${G.hoardMax}</span>`
            + `<span class="it">${ico(15)}${G.roster.length}/${berths(G)}</span><span class="grow"></span>${extra}</div>`
            + (t ? `<div class="trinkets">${t}</div>` : '');
    }

    // ------------------------------------------------------------------ chart
    renderChart(G) {
        const steps = G.chart.map((opts, si) => {
            const cls = si < G.step ? 'past' : si === G.step ? 'now' : '';
            const nodes = opts.map((n, i) => {
                const N = NODE[n.type];
                const here = si === G.step;
                let inner = N.icon, tip = N.name;
                if (n.type === 'boss') { inner = `<img src="art/foe/${BOSS_BY_ACT[G.act]}.webp" alt="">`; tip = ENEMIES[BOSS_BY_ACT[G.act]].name; }
                else if (n.type === 'elite') { inner = `<img src="art/foe/${G.act === 1 ? 'brig_e' : 'captain_e'}.webp" alt="">`; tip = 'Elite · ' + MAPS[n.map].name; }
                else if (n.type === 'battle') tip = MAPS[n.map].name;
                else if (n.type === 'event') tip = here ? EVENTS[n.ev].title : 'Event';
                return `<button class="node ${n.type}" data-k="n${si}-${i}" ${here ? `data-cmd="${cmd({ type: 'go', i })}"` : 'disabled'} aria-label="${esc(tip)}">${inner}</button>`
                    + (here ? `<div class="node-tip">${esc(tip)}</div>` : '');
            }).join('');
            return `<div class="step ${cls}"><div class="lbl">${si === G.chart.length - 1 ? 'BOSS' : si + 1}</div>${nodes}</div>`;
        }).join('');
        $('chart-body').innerHTML = `<h2>Act ${G.act}: ${ACT_NAMES[G.act]}</h2>`
            + this.topBar(G, `<button class="btn small" data-ui="crew" data-k="crew">Crew${G.roster.some((c) => c.offer) ? ' ⭐' : ''}</button>`)
            + `<p class="dim">Pick where to sail next. The boss waits at the end of the act.</p>`
            + `<div class="route">${steps}</div>`
            + `<div class="legend">${Object.values(NODE).map((n) => `<span>${n.icon} ${n.name}</span>`).join('')}</div>`;
    }

    // ------------------------------------------------------------------ reward
    renderReward(G) {
        const O = G.offer;
        const got = [];
        if (O.got.trinket) { const T = TRINKETS[O.got.trinket]; got.push(`<li>${ico(T.icon)}${esc(T.name)} <small class="dim">${esc(T.text)}</small></li>`); }
        if (O.got.gold) got.push(`<li>${ico(12)}+${O.got.gold} doubloons</li>`);
        if (O.got.hoard) got.push(`<li>${ico(13)}+${O.got.hoard} hoard</li>`);
        const B = G.battle;
        const cards = O.list.map((o, i) => {
            const c = { type: 'take', i };
            if (o.kind === 'trinket') { const T = TRINKETS[o.id]; return `<button class="card" data-k="r${i}" data-cmd="${cmd(c)}"><div class="top">${ico(T.icon, 'big')}<b>${esc(T.name)}</b></div><div class="txt">${esc(T.text)}</div><div class="sub">Trinket: lasts the whole voyage</div></button>`; }
            if (o.kind === 'recruit') { const T = CREW[o.id]; return `<button class="card" data-k="r${i}" data-cmd="${cmd(c)}"><div class="top"><img src="${crewImg(o.id)}" alt=""><div><b>${esc(T.name)}</b><br>${kindTag(o.id)}</div></div><div class="txt">${esc(T.blurb)}</div><div class="sub">Joins the crew for free</div></button>`; }
            if (o.kind === 'gold') return `<button class="card" data-k="r${i}" data-cmd="${cmd(c)}"><div class="top">${ico(12, 'big')}<b>${o.n} doubloons</b></div><div class="txt">Spend them on hires, ports and repairs.</div></button>`;
            return `<button class="card" data-k="r${i}" data-cmd="${cmd(c)}"><div class="top">${ico(14, 'big')}<b>+${o.n} experience</b></div><div class="txt">For every crew member.</div></button>`;
        }).join('');
        $('reward-body').innerHTML = `<h2>${B && B.kind === 'boss' ? 'Boss Sunk!' : 'Victory!'}</h2>`
            + this.topBar(G)
            + `<p>${B ? `${B.kills} foes sunk and ${B.gold} doubloons plundered.` : ''}${B && B.leaks ? ` The hoard took ${B.leaks} damage.` : ' Not a coin lost!'}</p>`
            + (got.length ? `<ul class="gotlist">${got.join('')}</ul>` : '')
            + `<h3>Choose your spoils</h3><div class="cards">${cards}</div>`;
    }

    // ------------------------------------------------------------------ port
    renderPort(G) {
        const P = G.port;
        const room = roomForCrew(G);
        const rec = P.recruits.map((id, i) => {
            const T = CREW[id], sold = P.sold.includes('r' + i);
            const ok = !sold && room && G.gold >= T.cost;
            return `<button class="card${sold ? ' sold' : ''}" data-k="pr${i}" ${ok ? `data-cmd="${cmd({ type: 'buy', what: 'r', i })}"` : 'disabled'}><div class="top"><img src="${crewImg(id)}" alt=""><div><b>${esc(T.name)}</b><br>${kindTag(id)}</div></div><div class="txt">${esc(T.blurb)}</div><div class="price">${sold ? 'Hired' : gold(T.cost)}${!sold && !room ? ' <small class="dim">no berth</small>' : ''}</div></button>`;
        }).join('');
        const tr = P.trinkets.map((id, i) => {
            const T = TRINKETS[id], sold = P.sold.includes('t' + i);
            const ok = !sold && G.gold >= T.cost;
            return `<button class="card${sold ? ' sold' : ''}" data-k="pt${i}" ${ok ? `data-cmd="${cmd({ type: 'buy', what: 't', i })}"` : 'disabled'}><div class="top">${ico(T.icon, 'big')}<b>${esc(T.name)}</b></div><div class="txt">${esc(T.text)}</div><div class="price">${sold ? 'Bought' : gold(T.cost)}</div></button>`;
        }).join('');
        const full = G.hoard >= G.hoardMax;
        const train = G.roster.map((c) => {
            const max = c.lv >= LEVEL.max, p = trainPrice(c);
            return `<button class="card" data-k="tr${c.id}" ${!max && G.gold >= p ? `data-cmd="${cmd({ type: 'train', uid: c.id })}"` : 'disabled'}><div class="top"><img src="${crewImg(c.type)}" alt=""><div><b>${esc(c.name)}</b><div class="sub">Level ${c.lv} ${esc(CREW[c.type].name)}</div></div></div><div class="price">${max ? 'A legend already' : `Train to level ${c.lv + 1}: ${gold(p)}`}</div></button>`;
        }).join('');
        $('port-body').innerHTML = `<h2>Port of Call</h2>` + this.topBar(G, `<button class="btn small" data-ui="crew" data-k="crew">Crew</button>`)
            + `<p class="dim">A rowdy harbour with a tavern, a chandler and a shipwright. Spend wisely.</p>`
            + `<h3>Tavern: sailors for hire</h3><div class="cards">${rec}</div>`
            + `<h3>Chandler: trinkets</h3><div class="cards">${tr}</div>`
            + `<h3>Shipwright</h3><div class="cards"><button class="card" data-k="rep" ${!full && G.gold >= PRICES.repair ? `data-cmd="${cmd({ type: 'repair' })}"` : 'disabled'}><div class="top">${ico(13, 'big')}<b>Repair the hoard</b></div><div class="txt">+${PRICES.repairHp} hoard (${G.hoard}/${G.hoardMax})</div><div class="price">${full ? 'Already full' : gold(PRICES.repair)}</div></button></div>`
            + `<h3>Drill sergeant: training</h3><div class="cards">${train}</div>`
            + `<div class="sheet-foot"><button class="btn go" data-k="leave" data-cmd="${cmd({ type: 'leave' })}">Set Sail ⛵</button></div>`;
    }

    // ------------------------------------------------------------------ event
    renderEvent(G) {
        const E = EVENTS[G.ev.id];
        let body;
        if (G.ev.done) {
            body = `<p class="result">${esc(G.ev.done.text || E.choices[G.ev.done.i].result)}</p>`
                + `<div class="sheet-foot"><button class="btn primary" data-k="ok" data-cmd="${cmd({ type: 'ok' })}">Onward</button></div>`;
        } else {
            body = `<div class="choices">${E.choices.map((ch, i) => `<button class="btn" data-k="c${i}" ${canChoose(G, ch) ? `data-cmd="${cmd({ type: 'choose', i })}"` : 'disabled'}>${esc(ch.label)}</button>`).join('')}</div>`;
        }
        $('event-body').innerHTML = `<img class="ev-img" src="art/ev/${G.ev.id}.webp" alt=""><h2 style="margin-top:10px">${esc(E.title)}</h2>`
            + this.topBar(G) + `<p>${esc(E.text)}</p>` + body;
    }

    // ------------------------------------------------------------------ treasure
    renderTreasure(G) {
        const T = G.treasure;
        const tr = T.trinket ? TRINKETS[T.trinket] : null;
        $('treasure-body').innerHTML = `<h2>Buried Treasure!</h2>` + this.topBar(G)
            + `<p>X marks the spot. The crew dig until the shovels hit wood.</p>`
            + `<ul class="gotlist"><li>${ico(12, 'big')}+${T.gold} doubloons</li>${tr ? `<li>${ico(tr.icon, 'big')}${esc(tr.name)} <small class="dim">${esc(tr.text)}</small></li>` : ''}</ul>`
            + `<div class="sheet-foot"><button class="btn primary" data-k="ok" data-cmd="${cmd({ type: 'ok' })}">Back to the ship</button></div>`;
    }

    // ------------------------------------------------------------------ game over / won
    renderOver(G, scr) {
        const won = scr === 'won';
        const sc = score(G);
        const best = this.best || 0;
        $(scr + '-body').innerHTML = `<h2>${won ? 'The Bay is Safe!' : 'Plundered!'}</h2>`
            + `<p>${won ? 'The Kraken sinks back into the deep, and every coin of the hoard is still yours. Songs will be sung about this crew.' : `The raiders carried off the last of the hoard in act ${G.act}, stop ${G.step + 1}.`}</p>`
            + `<div class="score">${sc}</div><p class="dim" style="text-align:center">${this.newBest ? 'A new best voyage!' : `Best: ${best}`}</p>`
            + `<table><tr><td>Foes sunk</td><td>${G.stats.kills}</td></tr><tr><td>Battles won</td><td>${G.stats.battles}</td></tr>`
            + `<tr><td>Bosses beaten</td><td>${G.stats.bosses}</td></tr><tr><td>Crew</td><td>${G.roster.map((c) => `${esc(c.name)} (${c.lv})`).join(', ')}</td></tr></table>`
            + `<div class="sheet-foot"><button class="btn" data-ui="title" data-k="title">Title</button><button class="btn primary" data-ui="new" data-k="new">New Voyage</button></div>`;
    }

    // ------------------------------------------------------------------ crew
    renderCrew(G) {
        const inBattle = G.screen === 'battle';
        const list = this.crewOnly ? G.roster.filter((c) => c.id === this.crewOnly) : G.roster;
        const cards = list.map((c) => {
            const T = CREW[c.type], st = crewStats(G, c);
            const need = xpNeed(c);
            const perks = Object.entries(c.perks).map(([p, n]) => `<span>${PERKS[p].icon} ${esc(PERKS[p].name)}${n > 1 ? ' ×' + n : ''}</span>`).join('');
            const pick = c.offer ? `<div class="pick"><div class="lbl">Level ${c.lv - c.pend + 1}! Pick a perk${c.pend > 1 ? ` (${c.pend} to pick)` : ''}:</div>${c.offer.map((p) => `<button class="btn small" data-k="p${c.id}${p}" data-cmd="${cmd({ type: 'perk', uid: c.id, perk: p })}">${PERKS[p].icon} ${esc(PERKS[p].name)}<small>${esc(PERKS[p].text)}</small></button>`).join('')}</div>` : '';
            const canDismiss = !inBattle && G.roster.length > 1;
            return `<div class="crewcard"><div class="top"><img src="${crewImg(c.type)}" alt=""><div><b>${esc(c.name)}</b><div class="sub dim">Level ${c.lv} ${esc(T.name)} ${kindTag(c.type)}</div></div></div>`
                + `<div class="xp" title="experience"><i style="width:${c.lv >= LEVEL.max ? 100 : Math.round((100 * c.xp) / need)}%"></i></div>`
                + `<div class="stats"><span>${Math.round(st.dmg)}<em>damage</em></span><span>${st.rate.toFixed(2)}<em>shots/s</em></span><span>${st.range.toFixed(1)}<em>range</em></span><span>${st.hp}<em>health</em></span></div>`
                + (perks ? `<div class="perks">${perks}</div>` : '') + pick
                + (canDismiss && !this.crewOnly ? `<button class="btn small danger" data-k="d${c.id}" data-ui="dismiss" data-arg="${c.id}">${this.armed === c.id ? 'Really dismiss?' : 'Dismiss'}</button>` : '')
                + `</div>`;
        }).join('');
        $('crew-body').classList.toggle('wide', !this.crewOnly);
        $('crew-body').innerHTML = `<h2>${this.crewOnly ? 'Level Up!' : 'Your Crew'}</h2>` + (this.crewOnly ? '' : this.topBar(G))
            + `<div class="mates">${cards}</div>`
            + `<div class="sheet-foot"><button class="btn primary" data-k="close" data-ui="close">${this.crewOnly ? 'Back to battle' : 'Done'}</button></div>`;
        // a single sailor's level-up closes itself once every pick is made
        if (this.crewOnly && !G.roster.find((c) => c.id === this.crewOnly)?.offer) queueMicrotask(() => { if (this.top() === 'crew') this.closeScreen('crew'); });
    }
    openPerk(uid) { this.crewOnly = uid; $('crew').hidden = false; this.stack = this.stack.filter((s) => s !== 'crew').concat('crew'); this.renderOne('crew'); this.focusFirst('crew'); }

    // ------------------------------------------------------------------ hire (in battle)
    renderHire(G) {
        const room = roomForCrew(G);
        const cards = CREW_IDS.map((id) => {
            const T = CREW[id];
            const ok = room && G.gold >= T.cost;
            return `<button class="card" data-k="h${id}" ${ok ? `data-ui="hire" data-arg="${id}"` : 'disabled'}><div class="top"><img src="${crewImg(id)}" alt=""><div><b>${esc(T.name)}</b><br>${kindTag(id)}</div></div><div class="txt">${esc(T.blurb)}</div><div class="price">${gold(T.cost)}</div></button>`;
        }).join('');
        $('hire-body').innerHTML = `<h2>Hire a Sailor</h2>` + this.topBar(G)
            + (room ? '<p class="dim">They join on the bench: tap a green tile to put them to work.</p>' : `<p><b>Every berth is full</b> (${berths(G)}). A Ship's Bell adds two.</p>`)
            + `<div class="cards">${cards}</div><div class="sheet-foot"><button class="btn primary" data-k="close" data-ui="close">Back to battle</button></div>`;
    }

    // ------------------------------------------------------------------ battle HUD and dock (every frame)
    hud(G, sel) {
        const B = G.battle;
        if (!B) return;
        setText('hud-hoard', `${G.hoard}/${G.hoardMax}`);
        setText('hud-gold', G.gold);
        setText('hud-wave', B.wave === 0 ? `0/${B.waves.length} waves` : `Wave ${B.wave}/${B.waves.length}`);
        const w = $('btn-wave');
        let label, on = true, pulse = false;
        if (B.done) { label = B.won ? 'Victory!' : 'Plundered'; on = false; }
        else if (B.wave === 0) { label = '⚓ Set Sail!'; pulse = B.units.length > 0; }
        else if (B.timer !== null) label = `Next wave ${Math.ceil(B.timer)}s +${Math.round(B.timer * 2)}`;
        else if (B.wave >= B.waves.length) { label = 'Last wave!'; on = false; }
        else { label = 'Wave incoming…'; on = false; }
        setText(w, label);
        w.disabled = !on;
        w.classList.toggle('pulse', pulse);
        setText('btn-speed', `${G.speed}×`);
        // the dock: rebuilt only when something it shows changes; health bars every frame
        const placed = new Map(B.units.map((u) => [u.uid, u]));
        const key = G.roster.map((c) => `${c.id}.${c.lv}.${placed.has(c.id) ? 1 : 0}.${placed.get(c.id)?.ko ? 1 : 0}.${c.offer ? 1 : 0}`).join('|') + '/' + (sel ? sel.uid : 0);
        if (key !== this.dockKey) {
            this.dockKey = key;
            $('dock-crew').innerHTML = G.roster.map((c, i) => {
                const u = placed.get(c.id);
                const cls = !u ? 'bench' : u.ko ? 'ko' : '';
                return `<button class="mate ${cls}${sel && sel.uid === c.id ? ' sel' : ''}" data-uid="${c.id}" aria-label="${esc(c.name)}">`
                    + `<span class="lv">${c.lv}</span><span class="key">${i < 9 ? i + 1 : ''}</span>${c.offer ? '<span class="perk">!</span>' : ''}`
                    + `<img src="${crewImg(c.type)}" alt=""><span class="nm">${esc(c.name.replace(/^The /, ''))}</span>`
                    + `<span class="hp"><i></i></span></button>`;
            }).join('');
        }
        for (const el of $('dock-crew').children) {
            const c = G.roster.find((m) => m.id === +el.dataset.uid);
            const u = placed.get(+el.dataset.uid);
            const k = u ? u.hp / crewStats(G, c).hp : 1;
            const bar = el.querySelector('.hp i');
            const wv = Math.round(k * 100) + '%';
            if (bar.style.width !== wv) bar.style.width = wv;
        }
        // the info line: the selected sailor, or a hint
        const c = sel && G.roster.find((m) => m.id === sel.uid);
        $('sel-img').hidden = !c;
        $('sel-cancel').hidden = !c;
        $('sel-perk').hidden = !(c && c.offer);
        if (!c) {
            const bench = G.roster.some((m) => !placed.has(m.id));
            setText('sel-name', '');
            setText('sel-info', B.wave === 0
                ? (bench ? 'Tap a sailor below, then a green tile to put them in place.' : 'All hands at their posts! Press Set Sail to bring on the first wave.')
                : bench ? 'You have sailors on the bench: tap one to place them.' : 'Tap a sailor to move them. Every menu pauses the battle.');
            return;
        }
        const st = crewStats(G, c);
        const u = placed.get(c.id);
        if ($('sel-img').dataset.t !== c.type) { $('sel-img').src = crewImg(c.type); $('sel-img').dataset.t = c.type; }
        setText('sel-name', `${c.name} · Lv ${c.lv}`);
        setText('sel-info', `${!u ? 'Tap a green tile to place' : u.ko ? 'Knocked out: back soon' : 'Tap a green tile to move'} · ${st.kind === 'ship' ? 'water' : 'sand'} · range ${st.range.toFixed(1)}`);
    }

    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
        setTimeout(() => el.remove(), 2500);
    }

    flashHoard() {
        const el = $('hud-hoard').parentElement;
        el.classList.remove('hurt'); void el.offsetWidth; el.classList.add('hurt');
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'leak') this.flashHoard();
            else if (e.type === 'levelup' && G.screen === 'battle') this.toast(`${crewName(G, e.uid)} reached level ${e.lv}! Tap them to pick a perk.`);
            else if (e.type === 'recruit' && G.screen !== 'battle' && G.screen !== 'chart') this.toast(`${e.name} joins the crew!`);
            else if (e.type === 'trinket' && G.screen === 'reward') this.toast(`${TRINKETS[e.id].name}: ${TRINKETS[e.id].text}`);
            else if (e.type === 'act') this.toast(`Act ${e.act}: ${ACT_NAMES[e.act]}`);
            else if (e.type === 'waveClear' && e.n === 1 && G.stats.battles === 0) this.toast('Call the next wave early for bonus doubloons!');
        }
        if (events.length) this.dirty = true;
    }
}

function setText(el, s) {
    if (typeof el === 'string') el = $(el);
    s = String(s);
    if (el.textContent !== s) el.textContent = s;
}
function crewName(G, uid) { return G.roster.find((c) => c.id === uid)?.name || 'A sailor'; }

