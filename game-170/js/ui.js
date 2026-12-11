// The DOM layer: the tower floor, the dialogue box, nights and gifts, the spellbook, the backlog, settings, toasts.
// Reads G; never changes it. Everything the player chooses comes back to main.js as a command through `send`.

import { VERSION } from './config.js';
import { PUZZLE, FLOORS, ITEMS, TREASURES, CAST, GUARDIANS, blocked, floorPuzzles, visitScene } from './sim/game.js';
import { LEVELS } from './sim/data/levels.js';
import { KIND_NAMES, KIND_HELP, GRID_KINDS } from './sim/kinds/index.js';
import { PATTERNS } from './sim/kinds/boards.js';
import { POWERS } from './sim/data/cast.js';
import { porUrl, wideUrl } from './view/stage.js';

const $ = (id) => document.getElementById(id);
const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const VS = '︎';    // text presentation: a symbol, not an emoji
export const KIND_ICON = { runes: '⬢', ice: '❄' + VS, ghosts: '☾', lights: '✷', rings: '◎', pour: '⚗' + VS, cipher: '⚿', slide: '▦', beam: '✧', pipes: '⌬' };
const POWER_ICON = { ember: '🔥', wings: '🦇', veil: '👁' + VS, tide: '🌊', grip: '✊' };
const SPEED = { slow: 28, normal: 55, fast: 120, instant: 1e9 };
const PATTERN_TEXT = {
    plus: 'Each touch flips the sigil and its four neighbours.',
    cross: 'Each touch flips the sigil and its four diagonal neighbours.',
    ring: 'Each touch flips the eight sigils around it, but not the sigil itself.',
    line: 'Each touch flips the sigil and two either side of it in its row.',
};
const TILE_TEXT = {
    f: ['ember', 'Fire'], c: ['wings', 'Chasms'], w: ['tide', 'Water'], v: ['veil', 'Spirit veils'],
};

export const floorMusic = (n) => (n >= 8 ? 'tower' : n >= 4 ? 'deep' : 'depths');
export const powerName = (p) => CAST[POWERS[p]].powerName;
const fill = (G, s) => s.replaceAll('{name}', G.name);

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, send }) {
        this.audio = audio;
        this.settings = settings;
        this.send = send;
        this.stack = [];
        this.log = [];
        this.bookTab = 'spells';
        this.line = null;        // the dialogue line on show: { key, text, shown }
        $('version').textContent = 'v' + VERSION;

        // a press that began outside a screen must not click inside it when it lifts
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.sfx('page', 0.5); this.closeTop(); });

        const ids = { sfx: 'set-sfx', music: 'set-music', voice: 'set-voice', speed: 'set-speed' };
        for (const [k, id] of Object.entries(ids)) {
            $(id).value = settings[k];
            $(id).addEventListener('change', () => {
                settings[k] = $(id).type === 'range' ? +$(id).value : $(id).value;
                onSettings(settings);
            });
            $(id).addEventListener('input', () => {
                if ($(id).type !== 'range') return;
                settings[k] = +$(id).value;
                onSettings(settings);
            });
        }
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        for (const t of document.querySelectorAll('#book .tab')) {
            t.addEventListener('click', () => { this.bookTab = t.dataset.tab; audio.sfx('page', 0.5); this.renderBook(this.G); });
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
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    closeAll() { for (const id of [...this.stack]) this.closeScreen(id); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) { if (matchMedia('(pointer: fine)').matches) this.buttons(id)[0]?.focus({ preventScroll: true }); }
    moveFocus(dir, scope) {
        const list = scope ? [...scope.querySelectorAll('button')].filter((b) => !b.disabled && b.offsetParent !== null) : this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    toast(text, cls = '') {
        const el = h('div', 'toast ' + cls, text);
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 3200);
        while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    }

    // ------------------------------------------------------------------ which panels show
    show(G, mode) {
        const play = mode !== 'title';
        $('bar').hidden = !play || mode === 'end';
        $('tower').hidden = mode !== 'tower';
        // the board stays up behind its own intro and outro, not behind a guardian's freeing that follows
        $('puzzle').hidden = !(G?.pz && (mode === 'puzzle' || (mode === 'scene' && G.scene?.id.startsWith('pz:'))));
        $('puzzle').classList.toggle('passive', mode !== 'puzzle');
        $('vn').hidden = mode !== 'scene';
        $('night').hidden = mode !== 'night';
        $('gift').hidden = mode !== 'gift';
        document.body.dataset.mode = mode;
    }

    // ------------------------------------------------------------------ top bar
    renderBar(G) {
        $('bar-floor-n').textContent = G.floor;
        $('bar-floor-name').textContent = FLOORS[G.floor].name;
        $('bar-day').textContent = 'Day ' + G.day;
        const pw = $('bar-powers');
        pw.textContent = '';
        for (const g of G.freed) {
            const p = CAST[g].power;
            const s = h('span', 'pow', POWER_ICON[p]);
            s.title = `${CAST[g].powerName}: ${CAST[g].powerText}`;
            s.style.setProperty('--c', CAST[g].color);
            pw.appendChild(s);
        }
    }

    // ------------------------------------------------------------------ the tower floor
    renderTower(G) {
        const f = FLOORS[G.floor];
        $('tower-text').textContent = f.text;
        const box = $('nodes');
        box.textContent = '';
        for (const p of floorPuzzles(G.floor)) {
            const kind = LEVELS[p.id].kind;
            const done = G.solved.includes(p.id);
            const why = done ? null : blocked(G, p.id);
            const b = h('button', 'node' + (done ? ' done' : why ? ' locked' : ' open'));
            b.dataset.id = p.id;
            b.appendChild(h('span', 'node-ico', KIND_ICON[kind]));
            const tx = h('span', 'node-tx');
            tx.appendChild(h('span', 'node-name', p.name));
            let sub = KIND_NAMES[kind];
            if (done) sub = '✓ Solved · replay';
            else if (why) sub = this.whyText(why);
            else if (p.seal) sub = KIND_NAMES[kind] + ' · a seal';
            tx.appendChild(h('span', 'node-sub', sub));
            b.appendChild(tx);
            if (why) b.setAttribute('aria-disabled', 'true');
            b.addEventListener('click', () => {
                if (done) this.send({ t: 'replay', id: p.id });
                else if (why) { this.audio.sfx('bump', 0.5); this.toast(this.whyText(why, true)); }
                else this.send({ t: 'enter', id: p.id });
            });
            box.appendChild(b);
        }
        const up = G.floors.includes(G.floor + 1), down = G.floors.includes(G.floor - 1);
        $('btn-up').disabled = !up;
        $('btn-down').disabled = !down;
        $('stairs-label').textContent = `Floor ${G.floor}`;
    }

    whyText(why, long) {
        if (why.why === 'after') return (long ? 'First solve ' : 'After: ') + PUZZLE[why.id].name;
        if (why.why === 'power') return long ? `This needs ${powerName(why.power)}, a guardian's gift.` : `Needs ${powerName(why.power)}`;
        if (why.why === 'item') return long ? `This needs ${ITEMS[why.item].name}. It is somewhere in the tower.` : `Needs ${ITEMS[why.item].name}`;
        if (why.why === 'guardians') return long ? 'The Great Door wants all five guardians free.' : 'Needs all five guardians';
        return 'Locked';
    }

    /** The stairs sheet: every floor you can reach, and how many contraptions wait there. */
    renderFloors(G) {
        const box = $('floors-body');
        box.textContent = '';
        for (let n = 10; n >= 1; n--) {
            const b = h('button', 'floor-row' + (n === G.floor ? ' here' : ''));
            const open = G.floors.includes(n);
            b.disabled = !open || n === G.floor;
            b.appendChild(h('span', 'floor-n', String(n)));
            b.appendChild(h('span', 'floor-name', open ? FLOORS[n].name : '· · ·'));
            if (open) {
                const ps = floorPuzzles(n);
                const todo = ps.filter((p) => !G.solved.includes(p.id) && !blocked(G, p.id)).length;
                const done = ps.filter((p) => G.solved.includes(p.id)).length;
                b.appendChild(h('span', 'floor-info', (todo ? `✦ ${todo} to try · ` : '') + `${done}/5`));
            }
            b.addEventListener('click', () => { this.closeScreen('floors'); this.send({ t: 'floor', n }); });
            box.appendChild(b);
        }
    }

    // ------------------------------------------------------------------ the contraption
    renderPuzzle(G) {
        const P = G.pz;
        if (!P) return;
        const p = PUZZLE[P.id], def = LEVELS[P.id];
        $('pz-title').textContent = p.name + (P.replay ? ' (replay)' : '');
        $('pz-kind').textContent = KIND_NAMES[P.kind];
        const notes = [KIND_HELP[P.kind]];
        if (P.kind === 'lights') notes.push(PATTERN_TEXT[def.pattern || 'plus']);
        if (P.kind === 'cipher') {
            const clue = Object.values(ITEMS).find((it) => it.glyphs && it.glyphs.join() === def.answer.join());
            const key = Object.keys(ITEMS).find((k) => ITEMS[k] === clue);
            notes.push(G.items.includes(key) ? `Your clue, ${clue.name}: ${clue.text}` : 'You have not found the clue for this lock yet.');
        }
        if (GRID_KINDS.has(P.kind)) {
            const tiles = new Set(P.st.tiles);
            const ab = G.freed.map((g) => CAST[g].power);
            for (const [t, [pw, name]] of Object.entries(TILE_TEXT)) {
                if (tiles.has(t)) notes.push(ab.includes(pw) ? `${name}: ${powerName(pw)} carries you across.` : `${name} bar the way.`);
            }
            if (P.st.stones.some((s) => s.heavy)) notes.push(ab.includes('grip') ? 'Iron idols: Titan\'s Grip lets you push them.' : 'Iron idols are too heavy to push.');
        }
        $('pz-help').textContent = notes.join(' ');
        const grid = GRID_KINDS.has(P.kind) || P.kind === 'slide';
        $('dpad').dataset.kind = P.kind;
        this.dpadOk = grid;
        $('dp-wait').hidden = P.kind !== 'ghosts';
        $('pz-undo').disabled = !P.moves.length || P.won;
        $('pz-reset').disabled = !P.moves.length || P.won;
        $('pz-hint').disabled = P.won;
    }

    setTouch(on) { $('dpad').hidden = !(on && this.dpadOk); }

    // ------------------------------------------------------------------ dialogue
    /** Show the scene's current line or choice. Returns true if it is a new line. */
    renderLine(G) {
        const cur = G.scene?.cur;
        if (!cur) return false;
        const key = `${G.scene.id}#${cur.pc}`;
        if (this.line?.key === key) return false;
        const box = $('vn-choices');
        box.textContent = '';
        if (cur.choice) {
            this.line = { key, choice: true };
            $('vn-box').classList.add('choosing');
            cur.choice.forEach((c, n) => {
                const b = h('button', 'choice', fill(G, c.t));
                b.dataset.n = n + 1;
                b.addEventListener('click', () => this.send({ t: 'choose', i: c.i }));
                box.appendChild(b);
            });
            this.focusChoice();
            return true;
        }
        $('vn-box').classList.remove('choosing');
        const text = fill(G, cur.text);
        const who = cur.who;
        const name = who === 'n' ? '' : who === 'you' ? G.name : CAST[who]?.name || who;
        $('vn-name').textContent = name;
        $('vn-name').hidden = !name;
        $('vn-name').style.setProperty('--c', who === 'you' ? '#9fb4ff' : CAST[who]?.color || '#e3bd6a');
        $('vn-text').className = who === 'n' ? 'narr' : '';
        $('vn-text').textContent = '';
        $('vn-more').hidden = true;
        this.line = { key, text, shown: 0, who, voiced: cur.voiced, raw: cur.text };
        this.log.push({ name, text });
        if (this.log.length > 300) this.log.shift();
        return true;
    }

    focusChoice() {
        if (matchMedia('(pointer: fine)').matches) $('vn-choices').querySelector('button')?.focus({ preventScroll: true });
    }

    /** Type the line out. Returns true while still typing. */
    typing(dt) {
        const L = this.line;
        if (!L || L.choice || L.shown >= L.text.length) return false;
        L.shown = Math.min(L.text.length, L.shown + dt * (SPEED[this.settings.speed] || 55));
        const n = Math.floor(L.shown);
        $('vn-text').textContent = L.text.slice(0, n);
        if (n >= L.text.length) $('vn-more').hidden = false;
        return n < L.text.length;
    }

    finishTyping() {
        const L = this.line;
        if (!L || L.choice || L.shown >= L.text.length) return false;
        L.shown = L.text.length;
        $('vn-text').textContent = L.text;
        $('vn-more').hidden = false;
        return true;
    }

    renderLog() {
        const box = $('log-body');
        box.textContent = '';
        for (const l of this.log.slice(-120)) {
            const row = h('p', 'log-row');
            if (l.name) row.appendChild(h('b', null, l.name + ': '));
            row.appendChild(document.createTextNode(l.text));
            box.appendChild(row);
        }
        requestAnimationFrame(() => { box.parentElement.scrollTop = box.parentElement.scrollHeight; });
    }

    // ------------------------------------------------------------------ night and gifts
    renderNight(G) {
        const box = $('night-cards');
        box.textContent = '';
        $('night-text').textContent = `Day ${G.day} ends. The tower settles, and somewhere a bell tries to ring and cannot. Who will you spend the evening with?`;
        for (const g of G.freed) {
            const c = CAST[g];
            const b = h('button', 'gcard');
            b.style.setProperty('--c', c.color);
            const im = h('img');
            im.alt = '';
            im.src = porUrl(g, G.romance.includes(g) ? 'blush' : 'happy', 160);
            b.appendChild(im);
            b.appendChild(h('span', 'gname', c.name));
            b.appendChild(h('span', 'ghearts', hearts(G.aff[g])));
            const story = visitScene(G, g).startsWith('night:');
            b.appendChild(h('span', 'gsub', G.romance.includes(g) ? '❤ beloved' + (story ? ' · a story waits' : '') : story ? '✦ a story waits' : 'a quiet talk'));
            b.addEventListener('click', () => this.send({ t: 'visit', g }));
            box.appendChild(b);
        }
    }

    renderGift(G) {
        const g = G.giftTo, c = CAST[g];
        $('gift-text').textContent = `Before the night is over, you could give ${c.name} something from your bag. She likes ${c.interests.slice(0, 3).join(', ')}.`;
        const box = $('gift-list');
        box.textContent = '';
        for (const id of G.treasures) {
            const t = TREASURES[id];
            const b = h('button', 'gift-item');
            b.appendChild(h('b', null, t.name));
            b.appendChild(h('span', null, t.text));
            b.addEventListener('click', () => this.send({ t: 'gift', item: id }));
            box.appendChild(b);
        }
    }

    // ------------------------------------------------------------------ the spellbook
    renderBook(G) {
        this.G = G;
        for (const t of document.querySelectorAll('#book .tab')) t.classList.toggle('on', t.dataset.tab === this.bookTab);
        const box = $('book-body');
        box.textContent = '';
        const canReplay = G.mode === 'tower';
        if (this.bookTab === 'spells') {
            box.appendChild(h('p', 'dim', `${G.solved.length} of 50 contraptions written down. ` + (canReplay ? 'Touch one to play it again.' : 'You can replay them from the tower.')));
            for (let n = 10; n >= 1; n--) {
                const ps = floorPuzzles(n).filter((p) => G.solved.includes(p.id));
                if (!ps.length) continue;
                box.appendChild(h('h3', null, `${n} · ${FLOORS[n].name}`));
                const list = h('div', 'spells');
                for (const p of ps) {
                    const kind = LEVELS[p.id].kind;
                    const b = h('button', 'spell');
                    b.disabled = !canReplay;
                    b.appendChild(h('span', 'node-ico', KIND_ICON[kind]));
                    const tx = h('span', 'node-tx');
                    tx.appendChild(h('span', 'node-name', p.name));
                    tx.appendChild(h('span', 'node-sub', KIND_NAMES[kind]));
                    b.appendChild(tx);
                    b.addEventListener('click', () => { this.closeAll(); this.send({ t: 'replay', id: p.id }); });
                    list.appendChild(b);
                }
                box.appendChild(list);
            }
        } else if (this.bookTab === 'items') {
            const items = G.items.filter((i) => ITEMS[i]);
            box.appendChild(h('h3', null, 'Keys and clues'));
            if (!items.length) box.appendChild(h('p', 'dim', 'Nothing yet. Some contraptions hold keys and clues that open others.'));
            for (const i of items) { const d = h('div', 'entry'); d.appendChild(h('b', null, ITEMS[i].name)); d.appendChild(h('p', null, ITEMS[i].text)); box.appendChild(d); }
            box.appendChild(h('h3', null, 'Treasures'));
            if (!G.treasures.length) box.appendChild(h('p', 'dim', 'No treasures in your bag. They make good gifts.'));
            for (const i of G.treasures) { const d = h('div', 'entry'); d.appendChild(h('b', null, TREASURES[i].name)); d.appendChild(h('p', null, TREASURES[i].text)); box.appendChild(d); }
        } else if (this.bookTab === 'hearts') {
            for (const g of GUARDIANS) {
                const c = CAST[g], free = G.freed.includes(g);
                const d = h('div', 'heart' + (free ? '' : ' bound'));
                d.style.setProperty('--c', c.color);
                if (free) {
                    const im = h('img'); im.alt = ''; im.src = porUrl(g, G.romance.includes(g) ? 'blush' : 'neutral', 140);
                    d.appendChild(im);
                }
                const tx = h('div');
                if (free) {
                    tx.appendChild(h('h3', null, `${c.name}, ${c.title}`));
                    tx.appendChild(h('p', 'dim', `A ${c.kind}. ${hearts(G.aff[g])}${G.romance.includes(g) ? ' · ❤ beloved' : ''}`));
                    tx.appendChild(h('p', null, c.story));
                    tx.appendChild(h('p', 'small', `Loves: ${c.interests.join(', ')}. Dislikes: ${c.dislikes.join(', ')}.`));
                    tx.appendChild(h('p', 'small', `Her gift: ${c.powerName}. ${c.powerText}`));
                } else {
                    tx.appendChild(h('h3', null, G.visited.includes(c.floor) ? `A guardian, ${c.bound}` : 'A guardian, bound somewhere below'));
                    tx.appendChild(h('p', 'dim', 'Free her to learn more.'));
                }
                d.appendChild(tx);
                box.appendChild(d);
            }
        } else {
            if (!G.seenCg.length) box.appendChild(h('p', 'dim', 'Memories you recover will be kept here.'));
            const grid = h('div', 'mems');
            for (const id of G.seenCg) {
                const b = h('button', 'mem');
                const im = h('img'); im.alt = ''; im.loading = 'lazy'; im.src = `art/cg/${id}-1280.webp`;
                b.appendChild(im);
                b.addEventListener('click', () => {
                    $('memory-img').src = wideUrl('cg', id, innerWidth, innerHeight);
                    this.openScreen('memory');
                });
                grid.appendChild(b);
            }
            box.appendChild(grid);
        }
    }

    // ------------------------------------------------------------------ the end
    renderEnd(G) {
        const box = $('end-text');
        box.textContent = '';
        const rom = G.romance.map((g) => CAST[g].name);
        box.appendChild(h('p', null, `${G.name} walked out of Hollowmere Spire on the morning of day ${G.day}, with five guardians at their back.`));
        box.appendChild(h('p', null, `${G.solved.length} of 50 contraptions solved · ${G.stats.moves} moves · ${G.stats.hints} hints · ${G.given.length} gifts given.`));
        box.appendChild(h('p', null, rom.length ? `Your heart went with ${rom.length > 1 ? rom.slice(0, -1).join(', ') + ' and ' + rom[rom.length - 1] : rom[0]}.` : 'You kept your heart to yourself, this time.'));
        box.appendChild(h('p', 'dim', 'Thank you for playing. Your teacher is out there. So is the Moth Duchess.'));
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'found') {
                const t = ITEMS[e.id] || TREASURES[e.id];
                this.toast(`Found: ${t.name}`, 'gold');
            } else if (e.type === 'freed') this.toast(`${CAST[e.who].name} is free. You gain ${CAST[e.who].powerName}.`, 'gold');
            else if (e.type === 'stairs') this.toast(`The way down to floor ${e.floor} is open.`);
            else if (e.type === 'romance') this.toast(`❤ ${CAST[e.who].name}`, 'heart');
            else if (e.type === 'aff' && e.d > 0 && CAST[e.who]) this.toast(`♥ ${CAST[e.who].name} +${e.d}`, 'heart small');
            else if (e.type === 'solved' && e.replay) this.toast('Replayed. The spellbook remembers.');
            else if (e.type === 'morning') this.toast(`Day ${e.day}`);
        }
    }
}

export function hearts(a) {
    const n = Math.min(5, Math.floor(a / 2));
    return '♥'.repeat(n) + '♡'.repeat(5 - n);
}
