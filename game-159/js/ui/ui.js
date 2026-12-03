// DOM screens, the HUD, the build dock, the perk draft, the attract loop and the arcade initials entry.
// The UI never changes the game: it calls the handlers main.js gives it, and main sends commands to the sim.

import { TOWER_KINDS, TOWERS, buildCost, upgradeCost, towerValue, towerStats } from '../sim/data/towers.js';
import { PERKS } from '../sim/data/perks.js';
import { SHOP } from '../config.js';
import { loadScores } from '../save.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.floor(n).toLocaleString('en-US');
const pad = (n, w) => String(Math.floor(n)).padStart(w, '0');

export class UI {
    constructor(h) {
        this.h = h;
        this.stack = [];                 // open overlay screens, top last
        this.sig = {};
        this.popPool = [];
        this.initials = { chars: [0, 0, 0], cur: 0, done: null };
        this._bind();
    }

    _bind() {
        const h = this.h;
        // generic buttons
        document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => { this.close(); h.sfx?.('back'); }));
        for (const menu of [$('title-menu'), $('pause-menu')]) {
            menu.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { h.sfx?.('click'); h.act(b.dataset.act, e.detail > 0); } });
        }
        $('btn-pause').addEventListener('click', () => h.act('pause'));
        $('btn-next').addEventListener('click', () => h.act('nextwave'));
        $('over-again').addEventListener('click', () => h.act('again'));
        $('over-title-btn').addEventListener('click', () => h.act('title'));
        $('btn-clear-scores').addEventListener('click', () => h.act('clear-scores'));
        h.bindButton?.($('btn-bomb'), () => h.act('bomb'));
        $('btn-shop').addEventListener('click', () => this.toggleShop());
        // settings
        const s = h.settings;
        const sync = () => {
            $('set-sfx').value = s.sfx; $('set-music').value = s.music; $('set-voice').value = s.voice; $('set-touch').value = s.touch;
            $('set-crt').checked = s.crt; $('set-bloom').checked = s.bloom; $('set-shake').checked = s.shake; $('set-flash').checked = s.flash; $('set-gfx').value = s.gfx;
        };
        sync(); this.syncSettings = sync;
        const bindSet = (id, key, get) => $(id).addEventListener('input', () => { s[key] = get($(id)); h.settingsChanged(key); });
        for (const [id, key] of [['set-sfx', 'sfx'], ['set-music', 'music'], ['set-voice', 'voice']]) bindSet(id, key, (e) => +e.value);
        for (const [id, key] of [['set-crt', 'crt'], ['set-bloom', 'bloom'], ['set-shake', 'shake'], ['set-flash', 'flash']]) $(id).addEventListener('change', () => { s[key] = $(id).checked; h.settingsChanged(key); });
        for (const [id, key] of [['set-touch', 'touch'], ['set-gfx', 'gfx']]) $(id).addEventListener('change', () => { s[key] = $(id).value; h.settingsChanged(key); });
        $('set-delete').addEventListener('click', () => h.act('delete-save'));
        // initials
        document.querySelectorAll('.lt').forEach((lt) => {
            const i = +lt.dataset.i;
            lt.querySelector('.up').addEventListener('click', () => this.letter(i, 1));
            lt.querySelector('.dn').addEventListener('click', () => this.letter(i, -1));
            lt.addEventListener('click', (e) => { if (!e.target.closest('button')) { this.initials.cur = i; this.drawInitials(); } });
        });
        $('btn-initials').addEventListener('click', () => this.confirmInitials());
        // while the initials are open the keys belong to the game, not to a focused button: no native click, no double action
        window.addEventListener('keydown', (e) => {
            if (!this.initialsOpen() || e.target?.tagName !== 'BUTTON') return;
            if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); e.target.blur(); }
        }, true);
        // the attract screen: a press anywhere (outside the menu buttons) inserts a coin
        $('attract').addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) h.act('coin'); });
        $('version').textContent = 'V' + (h.version || '1.0.0');
    }

    // ------------------------------------------------------------------------------------ overlay stack
    open(id) {
        if (this.stack.includes(id)) return;
        this.stack.push(id); $(id).hidden = false;
        const f = $(id).querySelector('button.primary, button, input'); f?.focus({ preventScroll: true });
        if (id === 'settings') this.syncSettings();
        if (id === 'scores') this.renderScores($('scores-list'));
    }
    close() {
        const id = this.stack.pop(); if (!id) return null;
        $(id).hidden = true; this.h.closed?.(id);
        return id;
    }
    closeAll() { while (this.stack.length) { const id = this.stack.pop(); $(id).hidden = true; } }
    top() { return this.stack[this.stack.length - 1] || null; }

    // ------------------------------------------------------------------------------------ the HUD
    showHud(on) { for (const id of ['hud', 'hud2', 'dock']) $(id).hidden = !on; if (!on) { $('bossbar').hidden = true; $('between').hidden = true; $('shop').hidden = true; } }

    hud(G, hi) {
        const s = this.sig;
        const set = (id, v) => { if (s[id] !== v) { s[id] = v; $(id).textContent = v; } };
        set('h-score', pad(G.score, 6)); set('h-hi', pad(Math.max(hi, G.score), 6)); set('h-wave', G.wave);
        set('h-lives', G.lives); set('h-bombs', G.bombs); set('h-gold', fmt(G.gold));
        $('h-shield-w').hidden = G.ship.shield <= 0; set('h-shield', G.ship.shield);
        const showCombo = G.combo >= 2 && G.comboT > 0;
        $('h-combo').hidden = !showCombo;
        if (showCombo) { set('h-mult', G.mult); $('h-combobar').style.transform = `scaleX(${Math.max(0, Math.min(1, G.comboT / 3))})`; }
        const boss = G.chains.find((c) => c.boss);
        $('bossbar').hidden = !boss || G.mode !== 'play';
        if (boss) $('bossfill').style.transform = `scaleX(${Math.max(0, boss.segs[0].hp / Math.max(1, G.bossMax || boss.segs[0].hp))})`;
        $('btn-bomb').disabled = G.bombs <= 0 || G.mode !== 'play';
    }

    banner(text, ms = 1800) {
        const b = $('banner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    }

    toast(text) {
        const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; $('toasts').appendChild(t);
        setTimeout(() => t.remove(), 2500);
    }

    popup(px, py, text, cls = '') {
        let el = this.popPool.find((e) => !e.parentNode || e.dataset.free === '1');
        if (!el) { if (this.popPool.length >= 28) return; el = document.createElement('div'); this.popPool.push(el); }
        el.className = 'pop ' + cls; el.textContent = text; el.style.left = px + 'px'; el.style.top = py + 'px'; el.dataset.free = '0';
        $('pops').appendChild(el);
        el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
        clearTimeout(el._t); el._t = setTimeout(() => { el.dataset.free = '1'; el.remove(); }, 950);
    }

    flash(on, hex) { const f = $('flash'); if (!on) return; f.style.background = hex || '#fff'; f.style.transition = 'none'; f.style.opacity = '0.5'; void f.offsetWidth; f.style.transition = 'opacity 0.5s'; f.style.opacity = '0'; }

    // ------------------------------------------------------------------------------------ the dock
    /** Rebuild the build dock only when what it shows changes. */
    dock(G, sel, kindPick) {
        const slot = G.slots[sel], t = slot?.tower;
        const sig = [sel, t ? t.kind + t.lvl + t.wrecked : '-', Math.floor(G.gold / 5), G.mode, kindPick, G.bombs].join('|');
        if (sig === this.sig.dock) return;
        this.sig.dock = sig;
        const box = $('dock-buttons'), info = $('dock-info');
        box.innerHTML = '';
        const mk = (cls, html, on, disabled) => { const b = document.createElement('button'); b.className = 'tbtn ' + cls; b.innerHTML = html; b.disabled = !!disabled; b.addEventListener('pointerdown', (e) => { e.preventDefault(); }); b.addEventListener('click', on); box.appendChild(b); return b; };
        if (!slot) { info.innerHTML = 'TAP A <em>PAD</em> ON THE LINE'; return; }
        if (!t) {
            info.innerHTML = `PAD <b>${sel + 1}</b> · EMPTY · <b>$${fmt(G.gold)}</b>`;
            TOWER_KINDS.forEach((k, i) => {
                const c = buildCost(k, G.perks);
                const b = mk(kindPick === k ? 'sel' : '', `${TOWERS[k].name}<small>$${c}</small>`, () => this.h.build(k), G.gold < c);
                b.style.borderColor = TOWERS[k].color; b.style.color = TOWERS[k].color; b.title = `${i + 1}: ${TOWERS[k].blurb}`;
            });
        } else if (t.wrecked) {
            const c = Math.ceil(buildCost(t.kind, G.perks) / 2);
            info.innerHTML = `<b>${TOWERS[t.kind].name.toUpperCase()}</b> WRECKED`;
            mk('', `REPAIR<small>$${c}</small>`, () => this.h.build(t.kind), G.gold < c);
            mk('', `SELL<small>+$${Math.floor(towerValue(t.kind, t.lvl, G.perks) * 0.3)}</small>`, () => this.h.sell());
        } else {
            const st = towerStats(t.kind, t.lvl, G.perks), d = TOWERS[t.kind];
            info.innerHTML = `<b>${d.name.toUpperCase()}</b> MK${t.lvl + 1} · DMG <em>${st.dmg.toFixed(1)}</em> · RNG <em>${st.range.toFixed(0)}</em> · ${d.blurb}`;
            if (t.lvl < 2) { const c = upgradeCost(t.kind, t.lvl, G.perks); mk('', `UPGRADE<small>$${c}</small>`, () => this.h.upgrade(), G.gold < c); }
            else mk('', 'MAX<small>MK3</small>', () => {}, true);
            mk('', `SELL<small>+$${Math.floor(towerValue(t.kind, t.lvl, G.perks) * 0.6)}</small>`, () => this.h.sell());
        }
    }

    toggleShop(force) {
        const box = $('shop');
        const show = force ?? box.hidden;
        box.hidden = !show;
        if (!show) return;
        box.innerHTML = '';
        for (const [k, it] of Object.entries(SHOP)) {
            const b = document.createElement('button'); b.className = 'btn';
            b.textContent = `${{ bomb: 'SMART BOMB', shield: 'SHIELD', life: 'EXTRA SHIP' }[k]}  $${it.cost}`;
            b.addEventListener('click', () => { this.h.shop(k); });
            box.appendChild(b);
        }
    }

    // ------------------------------------------------------------------------------------ between waves
    between(G, info) {
        const el = $('between');
        if (G.mode !== 'between') { el.hidden = true; this.sig.between = null; return; }
        const sig = G.wave + ':' + (G.offer ? G.offer.join(',') : 'none') + ':' + (this.h.picked ?? '');
        el.hidden = false;
        if (sig === this.sig.between) { $('btn-next').disabled = !!G.offer; return; }
        this.sig.between = sig;
        $('bt-title').textContent = info?.boss ? `BOSS DOWN! WAVE ${G.wave}` : `WAVE ${G.wave} CLEARED`;
        $('bt-sub').textContent = info ? `BONUS ${fmt(info.bonus)} · ${info.healed} MUSHROOMS MENDED · +$${info.gold}` : 'BUILD, UPGRADE, THEN PICK A PERK';
        const box = $('perks'); box.innerHTML = ''; const shownAt = performance.now();   // a ghost tap from the bomb button must not pick a card
        if (G.offer) {
            for (const id of G.offer) {
                const p = PERKS[id], have = G.perks[id] || 0;
                const b = document.createElement('button'); b.className = 'perk';
                b.innerHTML = `<span class="pi">${p.icon}</span><b>${p.name.toUpperCase()}</b><span class="t">${p.text}</span><small>${have ? 'LV ' + have + ' → ' + (have + 1) : 'NEW'}</small>`;
                b.addEventListener('click', () => { if (performance.now() - shownAt > 500) this.h.perk(id); });
                box.appendChild(b);
            }
        } else box.innerHTML = '<p>PERK TAKEN. BUILD, THEN GO.</p>';
        $('btn-next').disabled = !!G.offer;
    }

    // ------------------------------------------------------------------------------------ attract
    setPhase(name) {
        const a = $('attract');
        a.dataset.phase = name;
        const map = { title: 'title', towers: 'towers', bugs: 'bugs', boss: 'boss', scores: 'scores', demo: 'demo' };
        a.querySelectorAll('.pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === map[name]));
        if (name === 'scores') this.renderScores($('attract-scores'), 8);
    }
    showAttract(on) { $('attract').hidden = !on; if (!on) $('attract').classList.remove('menu-up'); }
    setCredits(n, hasSave) {
        $('credit-n').textContent = pad(n, 2);
        $('coin-msg').textContent = n > 0 ? 'PRESS START' : 'INSERT COIN';
        $('attract').classList.toggle('menu-up', n > 0);
        $('btn-continue').hidden = !hasSave;
    }
    showLoading(on, f = 0, text) { $('loading').hidden = !on; $('loadfill').style.width = Math.round(f * 100) + '%'; if (text) $('loadtext').textContent = text; }

    // ------------------------------------------------------------------------------------ scores + initials
    renderScores(ol, max = 10, hilite = -1) {
        ol.innerHTML = '';
        loadScores().slice(0, max).forEach((r, i) => {
            const li = document.createElement('li'); if (i === hilite) li.className = 'me';
            li.innerHTML = `<span>${i + 1}${['ST', 'ND', 'RD'][i] || 'TH'}</span><span>${r.name.replace(/ /g, '&nbsp;')}</span><span>${fmt(r.score)}</span><span>W${r.wave}</span>`;
            ol.appendChild(li);
        });
    }

    gameOver(G, { newBest, qualified, onInitials }) {
        $('over-title').textContent = 'GAME OVER';
        $('over-text').innerHTML = `SCORE <b style="color:#ffd23a">${fmt(G.score)}</b><br>WAVE ${G.wave} · ${G.stats.kills} SEGMENTS · MAX COMBO ${G.stats.maxCombo}`;
        $('over-scores').hidden = true; $('over-foot').hidden = true;
        this.open('over');
        if (qualified) {
            $('initials').hidden = false; this.initials = { chars: [0, 0, 0], cur: 0, done: onInitials };
            this.drawInitials(); document.activeElement?.blur?.();
        } else { $('initials').hidden = true; this.showOverTable(-1); }
    }
    showOverTable(rank) {
        $('initials').hidden = true;
        this.renderScores($('over-scores'), 10, rank); $('over-scores').hidden = false; $('over-foot').hidden = false;
        $('over-again').focus({ preventScroll: true });
    }
    letter(i, d) { const c = this.initials.chars; c[i] = (c[i] + d + 26) % 26; this.initials.cur = i; this.drawInitials(); this.h.sfx?.('click'); }
    drawInitials() {
        document.querySelectorAll('.lt').forEach((lt) => { const i = +lt.dataset.i; lt.querySelector('b').textContent = String.fromCharCode(65 + this.initials.chars[i]); lt.classList.toggle('cur', i === this.initials.cur); });
    }
    initialsOpen() { return !$('initials').hidden; }
    initialsKey(code) {
        const I = this.initials;
        if (code === 'ArrowUp') this.letter(I.cur, 1);
        else if (code === 'ArrowDown') this.letter(I.cur, -1);
        else if (code === 'ArrowLeft') { I.cur = (I.cur + 2) % 3; this.drawInitials(); }
        else if (code === 'ArrowRight') { I.cur = (I.cur + 1) % 3; this.drawInitials(); }
        else if (code === 'Enter' || code === 'Space') { if (I.cur < 2) { I.cur++; this.drawInitials(); } else this.confirmInitials(); }
        else if (/^Key[A-Z]$/.test(code)) { I.chars[I.cur] = code.charCodeAt(3) - 65; if (I.cur < 2) I.cur++; this.drawInitials(); }
        else if (code === 'Backspace') { I.cur = Math.max(0, I.cur - 1); this.drawInitials(); }
    }
    confirmInitials() { const name = this.initials.chars.map((c) => String.fromCharCode(65 + c)).join(''); this.initials.done?.(name); }
}
