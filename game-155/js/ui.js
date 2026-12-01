// The DOM layer: the HUD, the desk panel (Writ, questions, decision), the Desk sheet (edicts, quests, chain),
// story cards and toasts. Reads the sim; never changes it: every button hands a command to onCommand().

import { VERSION, QUESTIONS, LINKS, UNREST, BATTLE } from './config.js';
import { BY_ID, WRIT, TRUTH } from './sim/data/cast.js';
import { DAYS, ROMAN, MEMORIES, CLIMB, ENDINGS, LOSS_TEXT, FAIL_TEXT } from './sim/data/days.js';
import { canAsk, curChar, dayCandle, nextLink, armyStats } from './sim/game.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const MARK_COLOR = { Ember: '#e0603a', Frost: '#7fc8f0', Verdant: '#6fc26b', Umbral: '#8a6ad0', Gilded: '#e0b840', Static: '#9aa8b8' };
const Q_LABEL = { name: 'Name', purpose: 'Purpose', mark: 'Mark', satchel: 'Satchel', coin: 'Coin' };
const Q_KEY = { name: '1', purpose: '2', mark: '3', satchel: '4', coin: 'C' };

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, onCommand, onTitle }) {
        this.audio = audio;
        this.settings = settings;
        this.onCommand = onCommand;
        this.onTitle = onTitle;
        this.stack = [];                   // open screens, top last
        this.memCards = [];                // chain memories waiting to be read
        this.G = null;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it when it
        // lifts. Keyboard clicks have detail 0 and always count.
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

        const sfx = $('set-sfx'), music = $('set-music'), calm = $('set-calm');
        sfx.value = settings.sfx; music.value = settings.music; calm.checked = !!settings.calm;
        const changed = () => { Object.assign(settings, { sfx: +sfx.value, music: +music.value, calm: calm.checked }); onSettings(settings); };
        for (const el of [sfx, music, calm]) el.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        // the panel, the Desk sheet and the story card hand their buttons to the game as commands
        $('panel').addEventListener('click', (e) => this._click(e));
        $('ledger').addEventListener('click', (e) => this._click(e));
        $('story').addEventListener('click', (e) => this._click(e));
    }

    _click(e) {
        const b = e.target.closest('button');
        if (!b || b.disabled) return;
        if (b.dataset.t) { this.onCommand({ t: b.dataset.t, q: b.dataset.q, cmd: b.dataset.cmd }); return; }
        if (b.dataset.memory !== undefined) { this.audio.ui('close'); this.memCards.shift(); this.syncStory(); return; }
        if (b.dataset.story) { this.audio.ui('click'); this.onStoryButton(b.dataset.story); return; }
        if (b.dataset.open === 'ledger') { this.audio.ui('open'); this.openScreen('ledger'); }
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // each screen opened over another goes on top of it
        $(id).style.zIndex = String(50 + this.stack.length);
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }

    buttons(id) {
        const root = id ? $(id) : $('panel');
        return [...root.querySelectorAll('button, select, input, summary')].filter((b) => !b.hidden && !b.disabled && b.getClientRects().length > 0);
    }
    focusFirst(id) { this.buttons(id)[0]?.focus({ preventScroll: true }); }
    /** Arrow keys move focus through the top screen's controls (or the panel's); Enter is the browser's own click. */
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    // ------------------------------------------------------------------ HUD
    showHud(on) { $('hud').hidden = !on; if (!on) $('panel').hidden = true; }
    hud(G) {
        this.G = G;
        const names = { climb: 'The Climb', battle: 'The Rally', lost: 'The Rally', won: 'Dawn' };
        $('hud-day').textContent = names[G.phase] || `Shift ${G.day + 1} of ${DAYS.length}`;
        $('v-candle').textContent = G.phase === 'queue' ? G.candle : '–';
        $('v-obols').textContent = G.obols;
        $('v-unrest').textContent = G.unrest;
        $('hud-unrest').classList.toggle('hot', G.unrest >= UNREST.max - 3);
        $('hud-candle').classList.toggle('low', G.phase === 'queue' && G.candleMax > 0 && G.candle / G.candleMax < 0.3);
        $('hud-candle').hidden = G.phase === 'battle' || G.phase === 'climb' || G.phase === 'won' || G.phase === 'lost';
        $('hud-unrest').hidden = $('hud-candle').hidden;
        $('btn-desk').hidden = $('hud-candle').hidden;
    }

    // ------------------------------------------------------------------ the desk panel
    render(G) {
        this.G = G;
        const panel = $('panel');
        const had = document.activeElement?.dataset?.key;
        const sy = panel.scrollTop;
        if (G.phase === 'queue' && G.cur) panel.innerHTML = this.queueHtml(G);
        else if (G.phase === 'battle') panel.innerHTML = this.battleHtml(G);
        else { panel.hidden = true; panel.innerHTML = ''; return; }
        panel.hidden = false;
        panel.scrollTop = sy;
        if (had) panel.querySelector(`[data-key="${had}"]`)?.focus({ preventScroll: true });
        if (!this.anyScreen() && !had) panel.scrollTop = 0;
        const det = panel.querySelector('details.edicts');
        if (det && this._edictsOpen === undefined) this._edictsOpen = window.innerWidth / window.innerHeight >= 1.1;
        if (det) {
            det.open = !!this._edictsOpen;
            det.addEventListener('toggle', () => { this._edictsOpen = det.open; });
        }
    }

    queueHtml(G) {
        const c = curChar(G), w = WRIT(c), t = TRUTH(c), k = G.cur.known;
        const d = DAYS[G.day];
        const left = G.queue.length - G.qi;
        const bubbles = [`<div class="bubble">"${esc(c.hello)}"</div>`];
        if (c.tell) bubbles.push(`<div class="bubble note">${esc(c.tell.text)}</div>`);
        for (const q of QUESTIONS) {
            if (!k[q]) continue;
            if (q === 'name') bubbles.push(`<div class="bubble">"I am ${esc(t.name)}."</div>`);
            if (q === 'purpose') bubbles.push(`<div class="bubble">"${esc(c.why)}" <span class="note">(a ${esc(t.role)})</span></div>`);
            if (q === 'mark') bubbles.push(`<div class="bubble"><span class="mk" style="background:${MARK_COLOR[c.mark]}"></span>The <b>${esc(c.mark)}</b> Mark glows at their wrist: <b>${esc(t.origin)}</b>.</div>`);
            if (q === 'satchel') bubbles.push(`<div class="bubble">In the satchel: <b>${esc(t.item.n)}</b>.</div>`);
        }
        if (G.cur.coinAsked) bubbles.push(G.cur.coinPaid
            ? '<div class="bubble me">They press an obol into your palm. It is warm.</div>'
            : '<div class="bubble note">They turn out empty pockets. They have nothing to give.</div>');

        const asks = [...QUESTIONS, ...(G.coinUnlocked ? ['coin'] : [])].map((q) => {
            const done = q === 'coin' ? G.cur.coinAsked : k[q];
            const ok = canAsk(G, q);
            const sub = done ? (q === 'coin' ? (G.cur.coinPaid ? 'paid' : 'empty') : 'known') : '1 wick';
            const label = q === 'coin' ? 'Ask for a coin' : Q_LABEL[q] + '?';
            const title = done ? 'Already answered' : ok ? `Costs one wick (key ${Q_KEY[q]})` : 'Not enough wicks: every waiting soul needs one for the decision';
            return `<button class="btn${done ? ' done' : ''}" data-t="ask" data-q="${q}" data-key="ask-${q}" title="${title}"${ok ? '' : ' disabled'}>${label}<small>${sub}</small></button>`;
        }).join('');

        const spare = G.candle - left;
        return `
        <div class="writ" aria-label="Writ of passage">
            <h3><span>Writ of passage</span><span>${G.qi + 1} of ${G.queue.length}</span></h3>
            <dl>
                <dt>Name</dt><dd>${esc(w.name)}</dd>
                <dt>Kind</dt><dd>${esc(w.species)}</dd>
                <dt>Trade</dt><dd>${esc(w.role)}</dd>
                <dt>From</dt><dd>${esc(w.origin)}</dd>
                <dt>Carries</dt><dd>${esc(w.item.n)}</dd>
            </dl>
        </div>
        <details class="edicts"><summary>Edicts today (${d.edicts.length})</summary><ol>${d.edicts.map((e, i) => `<li value="${i + 1}">${esc(e.text)}</li>`).join('')}</ol></details>
        <div class="talk">${bubbles.join('')}</div>
        <div class="asks">${asks}</div>
        <div class="hint">${spare} spare wick${spare === 1 ? '' : 's'}. ${left} soul${left === 1 ? '' : 's'} waiting.</div>
        <div class="decide">
            <button class="btn admit" data-t="admit" data-key="admit" title="Admit (A): up the stairs">Admit ▲</button>
            <button class="btn refuse" data-t="refuse" data-key="refuse" title="Turn back (T): into the portal">Turn back ↺</button>
        </div>`;
    }

    battleHtml(G) {
        const B = G.battle, s = B.stats;
        const pct = (a, b) => Math.max(0, Math.round((a / b) * 100));
        const canObol = B.obols >= BATTLE.obolCost;
        return `
        <div class="writ" aria-label="The Rally">
            <h3><span>The Rally</span><span>Round ${Math.min(B.round + 1, BATTLE.rounds)} of ${BATTLE.rounds}</span></h3>
            <dl>
                <dt>Souls</dt><dd>${s.good} true, ${s.bad} sleepwalking</dd>
                <dt>Fog</dt><dd>${B.fog ? 'Heavy. Your blows are dulled.' : 'Clear'}</dd>
            </dl>
        </div>
        <div class="barrow"><span>Your army</span><div class="bar army"><i style="width:${pct(B.hp, B.hpMax)}%"></i></div><b>${B.hp}</b></div>
        <div class="barrow"><span>Hypnos</span><div class="bar foe"><i style="width:${pct(B.hypnos, B.hypnosMax)}%"></i></div><b>${B.hypnos}</b></div>
        <div class="talk">${B.last ? `<div class="bubble">${esc(this.roundText(B.last))}</div>` : '<div class="bubble note">The Sleeper rises. The souls you let in stand at your back.</div>'}</div>
        <div class="cmds">
            <button class="btn" data-t="battle" data-cmd="charge" data-key="charge">Charge<small>${Math.round(BATTLE.charge + BATTLE.chargeVan * s.vanguard + BATTLE.chargeRogue * s.rogue)} dmg</small></button>
            <button class="btn" data-t="battle" data-cmd="mend" data-key="mend">Mend<small>+${BATTLE.mend + BATTLE.mendHealer * s.healer} army</small></button>
            <button class="btn" data-t="battle" data-cmd="rouse" data-key="rouse">Rouse<small>clears fog, ${BATTLE.rouseBase + BATTLE.rouseCaster * s.caster} dmg</small></button>
            <button class="btn" data-t="battle" data-cmd="obol" data-key="obol"${canObol ? '' : ' disabled'}>Obol strike<small>${BATTLE.obolStrike} dmg, ${BATTLE.obolCost} obols (${B.obols})</small></button>
        </div>`;
    }

    roundText(l) {
        const head = { charge: 'Your vanguard charges.', mend: 'The healers close ranks.', rouse: 'The casters sing the hall awake.', obol: 'You hurl a coin of the river itself.' }[l.cmd];
        return `${head}${l.dmg ? ` Hypnos takes ${l.dmg}.` : ''}${l.heal ? ` The army mends ${l.heal}.` : ''}${l.taken ? ` His lullaby takes ${l.taken}.` : ''}`;
    }

    // ------------------------------------------------------------------ the Desk sheet
    renderLedger(G) {
        this.G = G;
        const d = DAYS[Math.min(G.day, DAYS.length - 1)];
        const quests = d.quotas.map((q, i) => {
            const done = G.quotaDone?.[i] || 0;
            const ok = done >= q.n;
            return `<div class="quest ${ok ? 'ok' : ''}"><span>${esc(q.text)}</span><span class="st">${G.phase === 'queue' || G.phase === 'debrief' ? `${Math.min(done, q.n)} / ${q.n}` : `need ${q.n}`}</span></div>`;
        }).join('');
        const L = nextLink(G);
        const links = LINKS.map((l, i) => {
            const broken = i < G.links;
            return `<div class="link ${broken ? 'broken' : ''}"><span class="ln">${broken ? '✔' : i + 1}</span><span>${esc(l.title)}<small>${esc(l.text)}</small></span><b>${broken ? 'broken' : l.cost + ' ◉'}</b></div>`;
        }).join('');
        const mem = MEMORIES.slice(0, G.links).filter((_, i) => i < 4).map((m) => `<div class="mem">${esc(m)}</div>`).join('');
        $('ledger-sheet').innerHTML = `
            <h2>The Desk</h2>
            <h3>Edicts of the Registry</h3>
            <ol>${d.edicts.map((e) => `<li>${esc(e.text)}</li>`).join('')}</ol>
            <h3>Quests this shift</h3>${quests}
            ${G.coinUnlocked || G.links ? `<h3>The chain</h3>
            <p>${G.obols} obol${G.obols === 1 ? '' : 's'} in hand. Ask a soul for a coin when the candle allows, and strain the chain with what you collect.</p>
            <div class="links">${links}</div>
            <p style="margin-top:10px"><button class="btn primary" data-t="strain" data-key="strain"${L && G.obols >= L.cost ? '' : ' disabled'}>${L ? `Strain the chain (${L.cost} ◉)` : 'The chain is gone'}</button></p>` : ''}
            ${mem ? `<h3>What you remember</h3>${mem}` : ''}
            <div class="sheet-foot"><button class="btn primary" data-close>Close</button></div>`;
        $('ledger-sheet').querySelector('[data-close]').addEventListener('click', () => { this.audio.ui('close'); this.closeTop(); });
    }

    // ------------------------------------------------------------------ story cards
    /** Which story card a phase wants, or null. */
    storyFor(G) { return ['brief', 'debrief', 'failed', 'climb', 'lost', 'won'].includes(G.phase) ? G.phase : null; }

    syncStory() {
        const G = this.G;
        const card = this.memCards[0];
        const phase = G && this.storyFor(G);
        if (!card && !phase) { if (this.stack.includes('story')) this.closeScreen('story'); return; }
        $('story-sheet').innerHTML = card ? this.memoryHtml(card) : this.storyHtml(G, phase);
        $('story-sheet').scrollTop = 0;
        if (!this.stack.includes('story')) this.openScreen('story'); else this.focusFirst('story');
    }

    memoryHtml(c) {
        return `<h2>Link ${c.n} breaks</h2>
            <p class="story-text"><b style="color:var(--accent)">${esc(c.title)}.</b> ${esc(c.text)}</p>
            ${c.memory ? `<div class="mem">${esc(c.memory)}</div>` : ''}
            <div class="sheet-foot"><button class="btn primary" data-memory data-key="memory">Go on</button></div>`;
    }

    storyHtml(G, phase) {
        const d = DAYS[Math.min(G.day, DAYS.length - 1)];
        const para = (txt) => txt.split('\n\n').map((p) => `<p>${esc(p)}</p>`).join('');
        let body = '', btn = 'Continue', key = phase;
        if (phase === 'brief') {
            const n = dayCandle(G);
            body = `<h2>Shift ${G.day + 1}: ${esc(d.title)}</h2>
                <div class="story-text">${d.intro.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
                <h3>Edicts of the Registry</h3><ol>${d.edicts.map((e) => `<li>${esc(e.text)}</li>`).join('')}</ol>
                <h3>Quests</h3>${d.quotas.map((q) => `<div class="quest"><span>${esc(q.text)}</span><span class="st">need ${q.n}</span></div>`).join('')}
                <p style="margin-top:10px;color:var(--dim)">${d.cast.length} souls are waiting. Your candle holds ${n} wicks.${G.lost ? ' Unrest carries over, less a night of rest.' : ''}</p>`;
            btn = 'Begin the shift';
        } else if (phase === 'debrief') {
            const r = G.report;
            body = `<h2>Shift ${G.day + 1} ends</h2>
                <h3>Souls</h3>${r.log.map((l) => `<div class="slip ${l.ok ? 'ok' : 'no'}"><span class="tick">${l.ok ? '✔' : '✘'}</span><span>${esc(BY_ID[l.id].name)}: ${l.act === 'admit' ? 'admitted' : 'turned back'}${l.ok ? '' : `<span class="why">${l.act === 'admit' ? 'Should have been turned back: ' : 'Should have been admitted. '}${esc(l.faults.join(' '))}</span>`}</span></div>`).join('')}
                <h3>Quests</h3>${r.quotas.map((q) => `<div class="quest ${q.ok ? 'ok' : 'no'}"><span>${esc(q.text)}</span><span class="st">${q.ok ? 'done' : `${q.done} / ${q.need}: +${UNREST.quotaFail} unrest`}</span></div>`).join('')}
                <p style="margin-top:10px">Unrest ${G.unrest} of ${UNREST.max}. A night of rest takes ${UNREST.rest} off.${nextLink(G) && G.obols >= nextLink(G).cost ? ' <b>You can strain the chain: open the Desk.</b>' : ''}</p>`;
            btn = G.day + 1 >= DAYS.length ? 'The last shift ends...' : 'Next shift';
        } else if (phase === 'failed') {
            body = `<h2>The line breaks</h2><div class="story-text"><p>${esc(FAIL_TEXT)}</p></div><p style="color:var(--dim)">Unrest reached ${UNREST.max}.</p>`;
            btn = 'Begin the shift again';
        } else if (phase === 'climb') {
            const pg = CLIMB[Math.min(G.page, CLIMB.length - 1)];
            const first = G.page === 0 && G.snapped > 0 ? `<p class="mem">The last ${G.snapped} link${G.snapped === 1 ? '' : 's'} give way on their own, without your help. You will carry less strength upstairs than you might have.</p>` : '';
            body = `<h2>${G.page < 3 ? 'The Climb' : G.page === 3 ? 'Remembering' : 'The Sleeper'}</h2><div class="story-text">${first}${para(pg.text)}</div>`;
            btn = G.page + 1 >= CLIMB.length ? 'To the hall' : 'Go on';
        } else if (phase === 'lost') {
            body = `<h2>Sleep</h2><div class="story-text"><p>${esc(LOSS_TEXT)}</p></div>`;
            btn = 'Rise again';
        } else {
            const e = ENDINGS[G.ending] || ENDINGS.hardwon;
            const s = armyStats(G);
            body = `<h2>${esc(e.title)}</h2><div class="story-text">${para(e.text)}</div>
                <h3>Your shifts</h3><p>${G.admitted.length} souls admitted, ${G.refused.length} turned back, ${s.bad} of them sleepwalkers. ${G.mistakes} wrong call${G.mistakes === 1 ? '' : 's'}. ${G.links === 5 ? 'The chain is broken.' : ''}</p>`;
            btn = 'Return to the title';
            key = 'title';
        }
        return `${body}<div class="sheet-foot"><button class="btn primary" data-story="${key}" data-key="story">${btn}</button></div>`;
    }

    onStoryButton(key) {
        const map = { brief: { t: 'begin' }, debrief: { t: 'continue' }, failed: { t: 'retry' }, climb: { t: 'next' }, lost: { t: 'again' } };
        if (key === 'title') { this.onTitle(); return; }
        if (map[key]) this.onCommand(map[key]);
    }

    // ------------------------------------------------------------------ toasts and events
    toast(text, kind = '') {
        const el = document.createElement('div');
        el.className = 'toast ' + kind;
        el.textContent = text;
        const box = $('toasts');
        while (box.children.length >= 3) box.firstChild.remove();       // never a pile of them
        box.appendChild(el);
        setTimeout(() => el.remove(), 3700);
        window.A11Y?.announce?.(text);
    }

    onEvents(G, events) {
        this.G = G;
        for (const e of events) {
            if (e.type === 'trouble') {
                const who = BY_ID[e.id].name;
                this.toast(e.act === 'admit' ? `${who} should have been turned back. ${e.faults.join(' ')}` : `${who} was blameless. Unrest +${e.pen}.`, 'bad');
            } else if (e.type === 'coin') this.toast(e.gift ? 'A coin! You may ask souls for coins when the candle allows.' : '+1 obol', 'good');
            else if (e.type === 'link' && !e.auto) {
                const L = LINKS[e.n - 1];
                this.memCards.push({ n: e.n, title: L.title, text: L.text, memory: e.memory });
            }
        }
    }
}
