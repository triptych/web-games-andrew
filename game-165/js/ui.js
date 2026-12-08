// The play screen: the story pane (scene, log, command builder) and the board pane (board, rack,
// buttons). It reads G and calls act(); it never changes G itself. Events from the sim arrive in
// events() once per act, after which render() redraws everything that can have changed.

import { N, VALUES, PREMIUM, GOLD_VALUE, CENTER } from './config.js';
import { idx } from './sim/board.js';
import { lexiconGroups, knows } from './sim/game.js';
import { ROOMS } from './sim/data/world.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SCENES = ['rotunda', 'hall', 'shop', 'security', 'basement', 'egypt', 'gallery', 'gallery-empty', 'clock', 'observatory', 'observatory-open'];
const GROUPS = [['verb', 'Actions'], ['dir', 'Ways'], ['thing', 'Things'], ['other', 'Others']];
const PREM_LABEL = { T: 'TW', D: 'DW', L: 'TL', l: 'DL', '*': '★' };

export class Play {
    constructor({ getG, act, audio, toast }) {
        this.getG = getG;
        this.act = act;
        this.audio = audio;
        this.toast = toast;
        this.sel = null;            // selected rack tile id
        this.cursor = null;         // { r, c, down }
        this.typedStack = [];       // pending squares placed by typing, for Backspace
        this.swapMode = false;
        this.swapSel = new Set();
        this.cmd = [];              // words in the command line
        this.fresh = new Set();     // words learned recently (chips glow)
        this.ghost = null;          // hint placements shown on the board
        this.ghostT = 0;
        this.badCells = [];
        this.pane = 'story';
        this.unread = 0;
        this.sweepArm = 0;
        this.onWin = null;
        this.img = null;
        this._buildBoard();
        this._wire();
        // warm the cache so room changes cross-fade without a blank
        for (const s of SCENES) { const im = new Image(); im.src = `art/${s}.webp`; }
    }

    get G() { return this.getG(); }

    // ------------------------------------------------------------------ building
    _buildBoard() {
        const b = $('board');
        b.innerHTML = '';
        this.cells = [];
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
            const p = PREMIUM[r][c];
            const el = document.createElement('div');
            el.className = 'sq' + (p === '*' ? ' star' : p !== '.' ? ' ' + p : '');
            el.dataset.r = r; el.dataset.c = c;
            el.setAttribute('role', 'gridcell');
            this.cells.push(el);
            b.appendChild(el);
        }
    }

    _wire() {
        $('b-play').addEventListener('click', () => this.play());
        $('b-recall').addEventListener('click', () => this.recall());
        $('b-shuffle').addEventListener('click', () => { this.act({ t: 'shuffle' }); });
        $('b-swap').addEventListener('click', () => this.swap());
        $('b-sweep').addEventListener('click', () => this.sweep());
        $('cmd-go').addEventListener('click', () => this.run());
        $('cmd-clear').addEventListener('click', () => { this.cmd = []; this.renderCmd(); });
        $('typed-form').addEventListener('submit', (e) => {
            e.preventDefault();
            const words = $('typed').value.toLowerCase().split(/[^a-z]+/).filter(Boolean);
            if (!words.length) return;
            const r = this.act({ t: 'say', words });
            if (r.ok) $('typed').value = '';
            else this.toast(r.reason, 'bad');
        });
        $('lexicon').addEventListener('click', (e) => {
            const w = e.target.closest('.chip')?.dataset.w;
            if (!w) return;
            this.cmd.push(w);
            this.renderCmd();
        });
        $('cmd-words').addEventListener('click', (e) => {
            const i = e.target.closest('.chip')?.dataset.i;
            if (i == null) return;
            this.cmd.splice(+i, 1);
            this.renderCmd();
        });
        $('log').addEventListener('click', (e) => {
            const em = e.target.closest('em');
            if (!em) return;
            const w = em.textContent.toLowerCase().replace(/[^a-z]/g, '');
            if (knows(this.G, w)) { this.cmd.push(w); this.renderCmd(); } else this.toast(`You don't remember the word ${w.toUpperCase()} yet. Spell it on the board.`);
        });
        for (const t of document.querySelectorAll('#tabs .tab')) t.addEventListener('click', () => this.setPane(t.dataset.pane));

        // board and rack: tap-tap, drag and drop
        $('board').addEventListener('pointerdown', (e) => this._down(e, 'board'));
        $('rack').addEventListener('pointerdown', (e) => this._down(e, 'rack'));
        window.addEventListener('pointermove', (e) => this._move(e));
        window.addEventListener('pointerup', (e) => this._up(e));
        window.addEventListener('pointercancel', () => this._cancelDrag());
    }

    // ------------------------------------------------------------------ pointer
    _down(e, where) {
        if (e.button > 0) return;
        const sq = e.target.closest('.sq');
        const tile = e.target.closest('.tile');
        let id = null, from = null;
        if (where === 'rack' && tile) { id = +tile.dataset.id; from = 'rack'; }
        if (where === 'board' && sq) {
            const r = +sq.dataset.r, c = +sq.dataset.c;
            const p = this.G.pending.find((x) => x.r === r && x.c === c);
            if (p) { id = p.t.id; from = { r, c }; }
        }
        this.press = { x: e.clientX, y: e.clientY, id, from, sq, dragging: false, pid: e.pointerId };
        if (id != null) e.preventDefault();
    }
    _move(e) {
        const p = this.press;
        if (!p || p.id == null || p.pid !== e.pointerId) return;
        if (!p.dragging && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) {
            if (this.swapMode) return;
            p.dragging = true;
            const g = $('drag-ghost');
            const t = this._tileById(p.id);
            g.className = 'tile' + (t?.g ? ' g' : '');
            g.innerHTML = this._tileHTML(t);
            g.hidden = false;
            document.querySelector(`#rack .tile[data-id="${p.id}"]`)?.classList.add('dragging');
        }
        if (p.dragging) {
            const g = $('drag-ghost');
            g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
            for (const c of this.cells) c.classList.remove('drop');
            const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
            if (over) over.classList.add('drop');
        }
    }
    _up(e) {
        const p = this.press;
        this.press = null;
        if (!p || p.pid !== e.pointerId) return;
        $('drag-ghost').hidden = true;
        for (const c of this.cells) c.classList.remove('drop');
        if (p.dragging) {
            const el = document.elementFromPoint(e.clientX, e.clientY);
            const over = el?.closest('.sq');
            if (over) this.placeAt(p.id, +over.dataset.r, +over.dataset.c, false);
            else if (p.from !== 'rack' && el?.closest('#rack')) this.act({ t: 'lift', r: p.from.r, c: p.from.c });
            this.render();
            return;
        }
        // a tap
        if (p.from === 'rack') return this.tapTile(p.id);
        if (p.from) { this.act({ t: 'lift', r: p.from.r, c: p.from.c }); return; }
        if (p.sq) this.tapSquare(+p.sq.dataset.r, +p.sq.dataset.c);
    }
    _cancelDrag() { this.press = null; $('drag-ghost').hidden = true; this.render(); }

    tapTile(id) {
        if (this.swapMode) {
            const t = this._tileById(id);
            if (t?.g) { this.toast('Golden tiles are too precious to trade.'); return; }
            if (this.swapSel.has(id)) this.swapSel.delete(id); else this.swapSel.add(id);
            this.renderRack(); this.renderButtons();
            return;
        }
        const cur = this.cursor;
        if (cur && this._free(cur.r, cur.c)) { this.placeAt(id, cur.r, cur.c, true); return; }
        this.sel = this.sel === id ? null : id;
        this.renderRack();
    }
    tapSquare(r, c) {
        if (this.G.board[idx(r, c)]) {
            // a committed tile: put the cursor here anyway (typing skips over it)
            this.setCursor(r, c);
            return;
        }
        if (this.sel != null) { const id = this.sel; this.sel = null; this.placeAt(id, r, c, true); return; }
        this.setCursor(r, c);
    }
    setCursor(r, c) {
        const cur = this.cursor;
        if (cur && cur.r === r && cur.c === c) cur.down = !cur.down;
        else this.cursor = { r, c, down: cur ? cur.down : this._guessDown(r, c) };
        this.typedStack = [];
        this.renderBoard();
    }
    _guessDown(r, c) {
        const B = this.G.board;
        const left = c > 0 && B[idx(r, c - 1)], right = c < N - 1 && B[idx(r, c + 1)];
        const up = r > 0 && B[idx(r - 1, c)], down = r < N - 1 && B[idx(r + 1, c)];
        return !(left || right) && !!(up || down);
    }
    _free(r, c) { return !this.G.board[idx(r, c)] && !this.G.pending.some((p) => p.r === r && p.c === c); }

    /** Place a tile and, if it went where the cursor was, move the cursor on. */
    placeAt(id, r, c, advance) {
        const res = this.act({ t: 'place', id, r, c });
        if (!res.ok) return;
        this.sel = null;
        if (advance) {
            const d = this.cursor?.down ?? this._guessDown(r, c);
            this.typedStack.push({ r, c });
            this.cursor = this._next(r, c, d);
        }
        this.renderBoard();
    }
    _next(r, c, down) {
        let nr = r, nc = c;
        do { if (down) nr++; else nc++; } while (nr < N && nc < N && !this._free(nr, nc));
        if (nr >= N || nc >= N) return { r, c, down };
        return { r: nr, c: nc, down };
    }

    // ------------------------------------------------------------------ keyboard (board)
    key(e) {
        const k = e.key;
        if (k === 'Enter') { this.play(); return true; }
        if (k === 'Escape') { this.recall(); return true; }
        if (k === 'Backspace') {
            const last = this.typedStack.pop() || this.G.pending[this.G.pending.length - 1];
            if (last && this.G.pending.some((p) => p.r === last.r && p.c === last.c)) {
                this.act({ t: 'lift', r: last.r, c: last.c });
                this.cursor = { r: last.r, c: last.c, down: this.cursor?.down ?? false };
                this.renderBoard();
            }
            return true;
        }
        if (k.startsWith('Arrow')) {
            const cur = this.cursor || { r: CENTER, c: CENTER, down: false };
            const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
            this.cursor = { r: Math.max(0, Math.min(N - 1, cur.r + d[0])), c: Math.max(0, Math.min(N - 1, cur.c + d[1])), down: cur.down };
            this.typedStack = [];
            this.renderBoard();
            return true;
        }
        if (k === ' ' && this.cursor) { this.cursor.down = !this.cursor.down; this.renderBoard(); return true; }
        if (/^[a-zA-Z]$/.test(k)) {
            const L = k.toUpperCase();
            if (!this.cursor) { this.msg('Click a square first, then type.', ''); return true; }
            let { r, c } = this.cursor;
            if (!this._free(r, c)) { const n = this._next(r, c, this.cursor.down); if (!this._free(n.r, n.c)) return true; r = n.r; c = n.c; }
            const t = this.G.rack.find((x) => x.l === L && !x.g) || this.G.rack.find((x) => x.l === L);
            if (!t) { this.msg(`You have no ${L} tile.`, 'bad'); this.audio.play('bad'); return true; }
            this.cursor.r = r; this.cursor.c = c;
            this.placeAt(t.id, r, c, true);
            return true;
        }
        return false;
    }

    // ------------------------------------------------------------------ board actions
    play() {
        if (!this.G.pending.length) { this.msg('Place some tiles on the board first.', 'bad'); return; }
        const res = this.act({ t: 'play' });
        if (res.ok) { this.cursor = null; this.typedStack = []; }
    }
    recall() { this.act({ t: 'recall' }); this.typedStack = []; this.sel = null; }
    swap() {
        if (!this.swapMode) {
            this.swapMode = true; this.swapSel.clear(); this.sel = null;
            this.msg('Tap the tiles you want to trade, then press Swap again. It uses a turn.', '');
        } else {
            if (this.swapSel.size) this.act({ t: 'swap', ids: [...this.swapSel] });
            else this.msg('', '');
            this.swapMode = false; this.swapSel.clear();
        }
        this.render();
    }
    sweep() {
        const now = performance.now();
        if (now - this.sweepArm > 3000) {
            this.sweepArm = now;
            $('b-sweep').textContent = 'Sure?';
            this.msg('Sweep every tile off the board? You keep your words. Press again to sweep.', '');
            setTimeout(() => { $('b-sweep').textContent = 'Sweep'; }, 3000);
            return;
        }
        this.sweepArm = 0;
        $('b-sweep').textContent = 'Sweep';
        this.act({ t: 'sweep' });
        this.cursor = null;
    }
    run() {
        if (!this.cmd.length) { this.toast('Tap the words you know to build a command.'); return; }
        const r = this.act({ t: 'say', words: this.cmd });
        if (r.ok) this.cmd = [];
        else this.toast(r.reason, 'bad');
        this.renderCmd();
    }
    msg(text, kind) { const m = $('board-msg'); m.textContent = text; m.className = kind || ''; }

    setPane(p) {
        this.pane = p;
        document.body.dataset.pane = p;
        for (const t of document.querySelectorAll('#tabs .tab')) t.classList.toggle('on', t.dataset.pane === p);
        if (p === 'story') { this.unread = 0; this._badge(); requestAnimationFrame(() => { const l = $('log'); l.scrollTop = l.scrollHeight; }); }
        this.layout();
    }
    _badge() { const b = document.querySelector('#tab-story .badge'); b.hidden = !this.unread; b.textContent = this.unread; }

    // ------------------------------------------------------------------ events from the sim
    events(evs) {
        for (const e of evs) {
            switch (e.type) {
                case 'line': this.appendLine(e, true); break;
                case 'room': this.setScene(e.img, e.room); break;
                case 'learn':
                    this.fresh.add(e.word);
                    setTimeout(() => { this.fresh.delete(e.word); }, 4000);
                    if (document.body.classList.contains('narrow') && this.pane !== 'story') { this.unread++; this._badge(); }
                    break;
                case 'play': {
                    const learned = e.fresh.length ? ` New: ${e.fresh.join(', ')}!` : ' (You already knew that.)';
                    this.msg(`${e.words.join(' + ')}: +${e.score}${e.bingo ? ' BINGO!' : ''}.${learned}`, 'good');
                    if (e.fresh.length && document.body.classList.contains('narrow') && this.pane !== 'story') {
                        this.toast(`You remember ${e.fresh.map((w) => w.toUpperCase()).join(', ')}.`, 'good', { label: 'Use it', fn: () => this.setPane('story') });
                    }
                    this.newTiles = true;
                    break;
                }
                case 'bad': this.msg(e.reason, 'bad'); break;
                case 'swap': this.msg(`Traded ${e.n} tile${e.n > 1 ? 's' : ''}.`, ''); break;
                case 'sweep': this.msg('The board is clear. Your next word must cover the ★.', ''); break;
                case 'hint':
                    this.ghost = e.place ? e.place.map((p) => ({ ...p, l: this._tileById(p.id)?.l })) : null;
                    clearTimeout(this.ghostT);
                    this.ghostT = setTimeout(() => { this.ghost = null; this.renderBoard(); }, 7000);
                    this.toast(e.text, 'gold', null, 9000);
                    break;
                case 'golden': this.toast(`A golden ${e.letter}!`, 'gold'); break;
                case 'win': setTimeout(() => this.onWin?.(), 3500); break;
                default: break;
            }
        }
    }

    setScene(img, room) {
        $('room-name').textContent = ROOMS[room]?.name || '';
        if (img === this.img) return;
        this.img = img;
        const a = $('scene-a'), b = $('scene-b');
        const [show, hide] = a.classList.contains('show') ? [b, a] : [a, b];
        show.onload = () => { show.classList.add('show'); hide.classList.remove('show'); };
        show.onerror = () => { hide.classList.remove('show'); };
        show.src = `art/${img}.webp`;
        if (show.complete && show.naturalWidth) show.onload();
    }

    renderLog() {
        const l = $('log');
        l.innerHTML = '';
        for (const ln of this.G.log) this.appendLine(ln, false);
        l.scrollTop = l.scrollHeight;
    }
    appendLine(ln, fresh) {
        const l = $('log');
        const p = document.createElement('p');
        p.className = 'k-' + ln.k + (fresh ? ' fresh' : '');
        p.innerHTML = esc(ln.s).replace(/\*([a-zA-Z' ]+?)\*/g, (_, w) => `<em class="${knows(this.G, w.replace(/[^a-z]/gi, '')) ? 'known' : ''}">${w}</em>`);
        l.appendChild(p);
        while (l.children.length > 300) l.firstChild.remove();
        if (fresh) requestAnimationFrame(() => { l.scrollTop = l.scrollHeight; });
    }

    // ------------------------------------------------------------------ render
    render() {
        this.renderBar();
        this.renderBoard();
        this.renderRack();
        this.renderLexicon();
        this.renderCmd();
        this.renderButtons();
        for (const em of document.querySelectorAll('#log em')) em.classList.toggle('known', knows(this.G, em.textContent.replace(/[^a-z]/gi, '')));
    }
    renderBar() {
        const G = this.G;
        $('st-turn').textContent = G.turns;
        $('st-score').textContent = G.score;
        $('st-words').textContent = G.lexicon.length;
        const g = $('golden');
        g.innerHTML = '';
        for (let i = 0; i < 4; i++) {
            const d = document.createElement('span');
            d.className = 'g' + (G.goldFound[i] ? ' on' : '');
            d.textContent = G.goldFound[i] || '?';
            g.appendChild(d);
        }
        g.title = `Golden tiles found: ${G.goldFound.length} of 4`;
    }
    _tileById(id) {
        const G = this.G;
        return G.rack.find((t) => t.id === id) || G.pending.find((p) => p.t.id === id)?.t || null;
    }
    _tileHTML(t) {
        if (!t) return '';
        return `${t.l}<span class="v">${t.g ? GOLD_VALUE : VALUES[t.l]}</span>`;
    }
    renderBoard() {
        const G = this.G;
        const pend = new Map(G.pending.map((p) => [idx(p.r, p.c), p.t]));
        const ghost = new Map((this.ghost || []).map((p) => [idx(p.r, p.c), p.l]));
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
            const i = idx(r, c), el = this.cells[i];
            const l = G.board[i], pt = pend.get(i);
            const key = `${l}|${G.gold[i]}|${pt ? pt.id : ''}`;
            if (el._key !== key) {
                el._key = key;
                const p = PREMIUM[r][c];
                if (l) el.innerHTML = `<div class="tile${G.gold[i] ? ' g' : ''}${this.newTiles ? ' new' : ''}">${this._tileHTML({ l, g: G.gold[i] })}</div>`;
                else if (pt) el.innerHTML = `<div class="tile pend${pt.g ? ' g' : ''}">${this._tileHTML(pt)}</div>`;
                else el.innerHTML = PREM_LABEL[p] || '';
                el.setAttribute('aria-label', l || pt?.l || 'empty');
            }
            const cur = this.cursor && this.cursor.r === r && this.cursor.c === c;
            el.classList.toggle('cursor', !!cur);
            el.classList.toggle('down', !!(cur && this.cursor.down));
            const gl = !l && !pt && ghost.get(i);
            el.classList.toggle('ghost', !!gl);
            if (gl) el.dataset.ghost = gl; else delete el.dataset.ghost;
        }
        this.newTiles = false;
        this.renderButtons();
    }
    renderRack() {
        const G = this.G;
        const r = $('rack');
        r.innerHTML = '';
        for (const t of G.rack) {
            const el = document.createElement('div');
            el.className = 'tile' + (t.g ? ' g' : '') + (this.sel === t.id ? ' sel' : '') + (this.swapSel.has(t.id) ? ' swap' : '');
            el.dataset.id = t.id;
            el.innerHTML = this._tileHTML(t);
            el.setAttribute('role', 'button');
            el.setAttribute('aria-label', `Tile ${t.l}${t.g ? ' (golden)' : ''}`);
            r.appendChild(el);
        }
        if (!G.rack.length) r.innerHTML = '<span class="empty">All your tiles are on the board.</span>';
    }
    renderLexicon() {
        const groups = lexiconGroups(this.G);
        const box = $('lexicon');
        const html = GROUPS.filter(([k]) => groups[k].length).map(([k, label]) => `<div class="grp"><span class="glabel">${label}</span>${groups[k].map((w) => `<button class="chip ${k}${this.fresh.has(w) ? ' new' : ''}" data-w="${w}">${w}</button>`).join('')}</div>`).join('');
        if (box._html !== html) { box._html = html; box.innerHTML = html; }
    }
    renderCmd() {
        const box = $('cmd-words');
        box.innerHTML = this.cmd.length
            ? this.cmd.map((w, i) => `<button class="chip" data-i="${i}" title="Remove">${w}</button>`).join('')
            : '<span class="placeholder">Tap your words below to build a command</span>';
        $('cmd-go').disabled = !this.cmd.length || this.G.over;
    }
    renderButtons() {
        const G = this.G;
        $('b-play').disabled = !G.pending.length;
        $('b-recall').disabled = !G.pending.length;
        $('b-swap').textContent = this.swapMode ? (this.swapSel.size ? `Swap ${this.swapSel.size}` : 'Cancel') : 'Swap';
        $('b-swap').classList.toggle('on', this.swapMode);
    }

    // ------------------------------------------------------------------ layout
    layout() {
        const vv = window.visualViewport;
        const w = vv ? vv.width : innerWidth, h = vv ? vv.height : innerHeight;
        document.documentElement.style.setProperty('--app-h', `${Math.round(h)}px`);
        const narrow = w < 900;
        const short = narrow && h < 520 && w > h;
        document.body.classList.toggle('narrow', narrow);
        document.body.classList.toggle('short', short);
        if (!document.body.dataset.pane) document.body.dataset.pane = this.pane;
        // the board fills what its pane leaves free
        const wrap = $('board-wrap');
        const pane = $('wordboard');
        if (pane.offsetParent === null) return;
        let size;
        if (short) {
            const ph = pane.clientHeight - 12;
            size = Math.min(ph, pane.clientWidth - 330);
        } else {
            size = Math.min(wrap.clientWidth, wrap.clientHeight);
        }
        size = Math.max(200, Math.floor(size));
        document.documentElement.style.setProperty('--bsize', `${size}px`);
    }
}
