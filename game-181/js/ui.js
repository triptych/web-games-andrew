// The DOM layer: screens, the HUD, the find cards, the journal, shelf and letters, and the touch deck.
// Reads the sim; never changes it (the workbench and the buttons go through callbacks main.js gives).

import { VERSION, DAY, SPAWN } from './config.js';
import { FIND_BY_ID, CREATURE_BY_ID, FINDS, CREATURES, LETTERS, JOURNAL, KINDS } from './sim/data/finds.js';
import { target, hour, journalCount, JOURNAL_SIZE, craftable } from './sim/game.js';
import { clockText, lowTide, seaLevel, ROCKS, waterline } from './sim/shore.js';
import { iconURL, drawPiece } from './art.js';

const $ = (id) => document.getElementById(id);
const nameOf = (id) => (FIND_BY_ID[id] || CREATURE_BY_ID[id]).name;
const noteOf = (id) => (FIND_BY_ID[id] || CREATURE_BY_ID[id]).note;
const WEATHER_TEXT = {
    clear: 'A clear, bright morning.',
    hazy: 'A soft, hazy morning; the horizon has gone missing.',
    breezy: 'A breezy morning, with whitecaps out on the water.',
    storm: 'A storm went through in the night. The beach is strewn with things.',
};
const TABS = [['all', 'All'], ['shell', 'Shells'], ['glass', 'Sea glass'], ['stone', 'Stones'], ['flotsam', 'Flotsam'], ['treasure', 'Treasures'], ['creature', 'Creatures']];

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave }) {
        this.audio = audio;
        this.settings = settings;
        this.stack = [];
        this.touchOn = false;
        this.cardT = 0;
        this.cardQueue = [];
        this.tab = 'all';
        this.sel = null;
        $('version').textContent = 'v' + VERSION;

        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) {
            b.addEventListener('click', () => { audio.ui('close'); this.closeScreen(b.closest('.screen').id); });
        }

        const sfx = $('set-sfx'), music = $('set-music'), touch = $('set-touch');
        sfx.value = settings.sfx; music.value = settings.music; touch.value = settings.touch;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, touch: touch.value });
            onSettings(settings);
        };
        for (const el of [sfx, music, touch]) el.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved beach deleted.'); });

        // journal tabs
        const tabs = $('journal-tabs');
        for (const [k, label] of TABS) {
            const b = document.createElement('button');
            b.textContent = label;
            b.setAttribute('role', 'tab');
            b.dataset.tab = k;
            b.addEventListener('click', () => { this.tab = k; this.sel = null; this.audio.ui('click'); this.renderJournal(this.G); });
            tabs.appendChild(b);
        }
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
        this.onClosed?.(id);
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(id) { return [...$(id).querySelectorAll('button, select, input, canvas[tabindex]')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) {
        const list = this.buttons(id);
        (list.find((b) => b.classList.contains('primary')) || list[0])?.focus({ preventScroll: true });
    }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    // ------------------------------------------------------------------ HUD
    showHud(on) { $('hud').hidden = !on; this.setTouch(this.touchOn, on); }
    showEvening(on, G) {
        $('evening').hidden = !on;
        if (on && G) {
            $('evening-day').textContent = `Evening, day ${G.day}`;
            const n = G.today.length;
            $('evening-sub').textContent = n ? `${n} ${n === 1 ? 'thing' : 'things'} found today` : 'A quiet day on the beach';
        }
    }
    hud(G, dt = 1 / 60) {
        this.G = G;
        const h = hour(G);
        $('hud-time').textContent = clockText(h);
        $('hud-day').textContent = `Day ${G.day}`;
        const next = seaLevel(G.tidePhase, Math.min(1, G.clock + 0.01));
        const rising = next > G.sea;
        const pools = ROCKS.pools.filter((p) => p.y + SPAWN.poolExpose < waterline(G.sea)).length;
        $('hud-tide').textContent = `Tide ${rising ? 'rising ↑' : 'falling ↓'}${pools ? ' · pools open' : ''}`;
        $('hud-bag').querySelector('b').textContent = G.today.length;
        $('hud-journal').querySelector('b').textContent = `${journalCount(G)}/${JOURNAL_SIZE}`;
        // what the action button would do here
        const tg = target(G);
        const pr = $('prompt');
        let text = '';
        if (G.player.kneel > 0) text = tg.type === 'creature' ? 'Sketching…' : 'Kneeling…';
        else if (tg.type === 'door') text = 'Go inside';
        else if (tg.type === 'item') text = G.journal[tg.it.id] ? `Pick up the ${nameOf(tg.it.id).toLowerCase()}` : tg.it.buried ? 'Something half buried' : 'Something glinting';
        else if (tg.type === 'creature') text = `Sketch the ${nameOf(tg.a.id).toLowerCase()}`;
        const key = this.touchOn ? '✋' : 'Space';
        const html = text && G.player.kneel <= 0 ? `<kbd>${key}</kbd>${text}` : text;
        if (pr.dataset.html !== html) { pr.innerHTML = html; pr.dataset.html = html; }
        pr.hidden = !text;
        // the find card fades after a while
        if (this.cardT > 0) {
            this.cardT -= dt;
            if (this.cardT <= 0.5 && !$('findcard').classList.contains('out')) $('findcard').classList.add('out');
            if (this.cardT <= 0) { $('findcard').hidden = true; this.nextCard(); }
        }
    }
    setTouch(on, playing = !$('hud').hidden) {
        this.touchOn = on;
        $('touch').hidden = !(on && playing);
    }
    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 3300);
    }

    // ------------------------------------------------------------------ find cards
    card(id, first, what) {
        this.cardQueue.push({ id, first, what });
        if (this.cardT <= 0) this.nextCard();
    }
    nextCard() {
        const c = this.cardQueue.shift();
        if (!c) return;
        const el = $('findcard');
        el.hidden = false;
        el.classList.remove('out');
        void el.offsetWidth;
        $('findcard-img').src = iconURL(c.id);
        $('findcard-img').alt = nameOf(c.id);
        $('findcard-new').textContent = c.first ? (c.what === 'sketch' ? 'New sketch for the journal' : 'New for the journal') : (c.what === 'sketch' ? 'Sketched again' : 'Into the satchel');
        $('findcard-new').style.color = c.first ? '' : 'var(--dim)';
        $('findcard-name').textContent = nameOf(c.id);
        $('findcard-note').textContent = c.first ? noteOf(c.id) : '';
        $('findcard-note').hidden = !c.first;
        this.cardT = c.first ? 5.5 : 2.2;
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        this.G = G;
        for (const e of events) {
            if (e.type === 'pick') this.card(e.id, e.first, 'find');
            else if (e.type === 'sketch') this.card(e.id, e.first, 'sketch');
            else if (e.type === 'nothing') this.toast('Just sand, and the shape of a wave.');
            else if (e.type === 'golden') this.toast('The light is turning gold. Home soon.');
            else if (e.type === 'washup' && Math.random() < 0.5) this.toast('The wave left something behind.');
            else if (e.type === 'complete') this.toast('Every page of the journal is full. The beach goes on giving.');
        }
    }

    morning(G) {
        $('morning-title').textContent = G.day === 1 ? 'Your first morning' : `Day ${G.day}`;
        const lo = lowTide(G.tidePhase);
        const loH = DAY.startHour + lo.clock * (DAY.endHour - DAY.startHour);
        const lines = [WEATHER_TEXT[G.weather] || ''];
        if (lo.clock < 0.02) lines.push('The tide is low now, and coming in.');
        else if (lo.clock > 0.98) lines.push('The tide is going out all day; it will be lowest at dusk.');
        else lines.push(`Low tide is around ${clockText(loH)}: the pools on the rocky point will be uncovered then.`);
        if (G.day === 1) lines.unshift('The shed is yours now. Walk the beach until five; bring home what it gives you.');
        if (G.items.some((it) => it.id === 'bottle')) lines.push('Somewhere along the wrack line, glass winks green.');
        $('morning-text').innerHTML = lines.map((l) => `<span>${l}</span>`).join('<br>');
        this.openScreen('morning');
    }

    letter(i) {
        const L = LETTERS[i];
        $('letter-date').textContent = L.from;
        $('letter-text').textContent = L.text;
        this.openScreen('letter');
    }

    renderLetters(G) {
        const list = $('letters-list');
        list.innerHTML = '';
        $('letters-none').hidden = G.letters > 0;
        for (let i = 0; i < G.letters; i++) {
            const b = document.createElement('button');
            b.innerHTML = `<b>${LETTERS[i].from}</b><br><span class="dim">${LETTERS[i].text.slice(0, 60)}…</span>`;
            b.addEventListener('click', () => { this.audio.ui('open'); this.letter(i); });
            list.appendChild(b);
        }
    }

    renderJournal(G) {
        this.G = G;
        $('journal-count').textContent = `${journalCount(G)} of ${JOURNAL_SIZE}`;
        for (const b of $('journal-tabs').children) b.setAttribute('aria-selected', b.dataset.tab === this.tab ? 'true' : 'false');
        const ids = JOURNAL.filter((id) => this.tab === 'all' || (this.tab === 'creature' ? CREATURE_BY_ID[id] : FIND_BY_ID[id]?.kind === this.tab));
        const grid = $('journal-grid');
        grid.innerHTML = '';
        for (const id of ids) {
            const have = G.journal[id];
            const b = document.createElement('button');
            b.className = 'cell' + (have ? '' : ' missing') + (this.sel === id ? ' sel' : '');
            b.setAttribute('aria-label', have ? nameOf(id) : 'Not found yet');
            b.innerHTML = `<img src="${iconURL(id)}" alt="">`;
            b.addEventListener('click', () => { this.sel = id; this.audio.ui('click'); this.renderJournal(G); });
            grid.appendChild(b);
        }
        const d = $('journal-detail');
        if (this.sel) {
            const have = G.journal[this.sel];
            d.hidden = false;
            d.innerHTML = have
                ? `<img src="${iconURL(this.sel)}" alt=""><div><b>${nameOf(this.sel)}</b><div class="dim">First ${CREATURE_BY_ID[this.sel] ? 'sketched' : 'found'} on day ${have.day}${have.n > 1 ? ` · ${have.n} times` : ''}</div><p class="note">${noteOf(this.sel)}</p></div>`
                : `<div><b>Not yet</b><p class="note">${hintFor(this.sel)}</p></div>`;
        } else d.hidden = true;
    }

    renderShelf(G, onRename) {
        const grid = $('shelf-grid');
        grid.innerHTML = '';
        const ids = FINDS.filter((f) => (f.kind === 'treasure' ? G.journal[f.id] : G.bag[f.id])).map((f) => f.id);
        if (!ids.length) grid.innerHTML = '<p class="dim">Empty. The beach is waiting.</p>';
        for (const id of ids) {
            const b = document.createElement('button');
            b.className = 'cell';
            b.title = nameOf(id);
            b.setAttribute('aria-label', `${nameOf(id)}${G.bag[id] ? ', ' + G.bag[id] : ''}`);
            b.innerHTML = `<img src="${iconURL(id)}" alt="">${G.bag[id] ? `<span class="n">${G.bag[id]}</span>` : ''}`;
            b.addEventListener('click', () => { this.audio.ui('click'); this.toast(`${nameOf(id)}: ${noteOf(id)}`); });
            grid.appendChild(b);
        }
        const pl = $('pieces-list');
        pl.innerHTML = '';
        $('pieces-none').hidden = G.pieces.length > 0;
        [...G.pieces].reverse().forEach((pc) => {
            const fig = document.createElement('figure');
            const c = document.createElement('canvas');
            c.width = 300; c.height = 225;
            const draw = () => drawPiece(c.getContext('2d'), pc, 300, 225, draw);
            draw();
            const cap = document.createElement('figcaption');
            cap.textContent = pc.title;
            const rn = document.createElement('button');
            rn.textContent = 'Rename';
            rn.addEventListener('click', () => onRename(G.pieces.indexOf(pc)));
            fig.append(c, cap, rn);
            pl.appendChild(fig);
        });
    }
}

/** A gentle hint for an empty journal page. */
function hintFor(id) {
    const f = FIND_BY_ID[id];
    if (f) {
        if (f.kind === 'treasure') return 'Something lost a long time ago. Things like this turn up one at a time, half buried.';
        if (f.zone === 'pool') return 'Look in the rock pools at the far end, when the tide is low.';
        if (f.zone === 'wash') return 'Walk the edge of the water: the waves leave things like this as they slide back.';
        if (f.id === 'glassfloat') return 'Only after a storm.';
        return 'Up on the dry sand, or along the line of weed where the high tide stopped.';
    }
    const c = CREATURE_BY_ID[id];
    if (c.zone === 'pool') return 'Something lives in the rock pools. Low tide.';
    if (c.id === 'seal') return 'Out on the far rocks, some days.';
    if (c.zone === 'edge') return 'Small birds that run with the waves. Approach slowly.';
    return 'Keep your eyes open along the shore.';
}
