// The battle interface: the turn order, the party's health, the command menu (Attack, Skills, Items, Defend, Let Go)
// with Embers to spend, target selection, and the labels over each foe (name, Shell, known weaknesses).

import { SKILLS, KIND_LABEL, RELICS } from '../sim/data/skills.js';
import { FOES } from '../sim/data/enemies.js';
import { COMPANIONS } from '../sim/data/party.js';
import { partySkills, skillCost } from '../sim/battle.js';
import { releaseValue } from '../sim/bot.js';
import { ITEMS, BATTLE } from '../config.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const portrait = (key) => `assets/art/portrait-${key}.webp`;
const iconOf = (kind) => `assets/art/icons/${kind}.webp`;

export class BattleUI {
    constructor({ audio, send, view }) {
        this.audio = audio;
        this.send = send;
        this.view = view;
        this.root = $('battle-ui');
        this.cmd = $('command');
        this.list = $('cmd-list');
        this.hint = $('cmd-hint');
        this.boost = 0;
        this.menu = 'root';        // root | skills | items | target | letgo
        this.pending = null;       // a command waiting for a target
        this.target = null;
        this.tags = {};
        for (const b of document.querySelectorAll('#cmd-boost .bbtn')) b.addEventListener('click', () => this.setBoost(this.boost + +b.dataset.boost));
    }

    hide() { this.root.hidden = true; this._clearTags(); this.actorShown = null; }

    setBoost(n) {
        const u = this.actor;
        const max = u ? Math.min(u.ember, BATTLE.maxBoost) : 0;
        const nb = Math.max(0, Math.min(max, n));
        if (nb !== this.boost) this.audio.play('ui', { vol: 0.6, rate: 1 + nb * 0.12 });
        this.boost = nb;
        $('boost-n').textContent = this.boost;
        this.drawEmbers();
    }

    drawEmbers() {
        const u = this.actor;
        if (!u) return;
        this.cmd.querySelector('.cmd-embers').textContent = '◆'.repeat(Math.max(0, u.ember - this.boost)) + '◇'.repeat(this.boost) + '·'.repeat(Math.max(0, BATTLE.maxEmber - u.ember));
    }

    /** Called every frame while a battle is on screen. `canAct` is false while the view is still animating. */
    render(G, canAct, w, h) {
        const B = G.battle;
        this.G = G;
        if (!B) { this.hide(); return; }
        this.root.hidden = false;
        this._order(B);
        this._party(G, B);
        this._tags(G, B, w, h);
        const actor = canAct && B.actor && !B.result ? B.units.find((u) => u.id === B.actor) : null;
        if (!actor) { this.cmd.hidden = true; this.actorShown = null; return; }
        this.actor = actor;
        if (this.actorShown !== actor.id + ':' + B.round + ':' + B.turn) {
            this.actorShown = actor.id + ':' + B.round + ':' + B.turn;
            this.menu = 'root'; this.pending = null; this.boost = 0;
            $('boost-n').textContent = 0;
            this.cmd.hidden = false;
            this.cmd.querySelector('.cmd-who').textContent = actor.name;
            this.drawEmbers();
            this._menu(G);
        }
    }

    _order(B) {
        const el = $('turn-order');
        const sig = B.round + ':' + B.turn + ':' + B.order.join(',') + ':' + B.units.filter((u) => u.ko).length;
        if (el.dataset.sig === sig) return;
        el.dataset.sig = sig;
        el.innerHTML = '';
        B.order.forEach((id, i) => {
            const u = B.units.find((x) => x.id === id);
            if (!u || (u.ko && i >= B.turn)) return;
            const d = document.createElement('div');
            d.className = `to ${u.side}${i === B.turn ? ' now' : ''}${i < B.turn ? ' done' : ''}`;
            if (u.side === 'party') d.style.backgroundImage = `url(${portrait(u.key)})`;
            else d.textContent = u.name.split(' ').map((p) => p[0]).join('').slice(0, 2);
            d.title = u.name;
            el.appendChild(d);
        });
    }

    _party(G, B) {
        const el = $('party-panel');
        const party = B.units.filter((u) => u.side === 'party');
        if (el.children.length !== party.length) {
            el.innerHTML = '';
            for (const u of party) {
                const d = document.createElement('div');
                d.className = 'pp';
                d.innerHTML = `<img src="${portrait(u.key)}" alt=""><span class="nm">${esc(u.name)}</span><span class="embers"></span>
                    <div class="bars"><div class="bar hp"><i></i></div><span class="num hpn"></span><div class="bar mp"><i></i></div><span class="num mpn"></span></div>
                    <div class="status"></div>`;
                el.appendChild(d);
            }
        }
        party.forEach((u, i) => {
            const d = el.children[i];
            const shown = this.view.units[u.id];
            const hp = shown ? shown.hp : u.hp;
            d.classList.toggle('now', B.actor === u.id);
            d.classList.toggle('ko', hp <= 0 || u.ko);
            d.querySelector('.hp i').style.width = `${Math.max(0, Math.min(100, 100 * hp / u.maxHp))}%`;
            d.querySelector('.mp i').style.width = `${Math.max(0, Math.min(100, 100 * u.mp / u.maxMp))}%`;
            d.querySelector('.hpn').textContent = Math.round(hp);
            d.querySelector('.mpn').textContent = u.mp;
            d.querySelector('.embers').textContent = '◆'.repeat(u.ember);
            const st = [];
            if (u.buffs.def) st.push('Warded');
            if (u.buffs.atk) st.push('Rallied');
            if (u.buffs.evade) st.push('Smoke');
            if (u.buffs.spd) st.push('Quick');
            if (u.key === 'kestrel' && G.given.ring === undefined) st.push('Oath-brand burns');
            if (B.resolve) st.push(`Resolve +${B.resolve * 10}%`);
            d.querySelector('.status').textContent = st.join(' · ');
        });
    }

    _clearTags() { for (const t of Object.values(this.tags)) t.remove(); this.tags = {}; }

    _tags(G, B, w, h) {
        const root = $('anchors');
        const placed = [];
        for (const u of B.units) {
            if (u.side !== 'foe') continue;
            const shown = this.view.units[u.id];
            let tag = this.tags[u.id];
            if (!shown || shown.restoring > 0.8 || (u.ko && !shown.restoring)) { if (tag) { tag.remove(); delete this.tags[u.id]; } continue; }
            if (!tag) {
                tag = document.createElement('div');
                tag.className = 'anchor foe-tag';
                tag._id = u.id;
                tag.innerHTML = '<div class="charge"></div><div class="fname"></div><div class="hpbar"><i></i></div><span class="shell"></span><div class="weak"></div>';
                root.appendChild(tag);
                this.tags[u.id] = tag;
                tag.addEventListener('click', () => this.pickTarget(u.id));
            }
            const p = this.view.project(this.view.head(u.id), w, h);
            if (!p) { tag.style.display = 'none'; continue; }
            tag.style.display = '';
            placed.push({ tag, x: p.x, y: p.y });
            const known = G.known[u.key] || [];
            const tried = (k) => G.tried[u.key + ':' + k];
            const sig = [u.name, shown.shell, shown.broken, Math.round(100 * shown.hp / u.maxHp), known.join(), shown.charge, this.target === u.id].join('|');
            if (tag.dataset.sig === sig) continue;
            tag.dataset.sig = sig;
            tag.classList.toggle('target', this.menu === 'target' && this.target === u.id);
            tag.style.pointerEvents = this.menu === 'target' ? 'auto' : 'none';
            tag.querySelector('.fname').textContent = u.name;
            tag.querySelector('.charge').textContent = shown.charge ? 'gathering power' : '';
            tag.querySelector('.hpbar i').style.width = `${Math.max(0, 100 * shown.hp / u.maxHp)}%`;
            const sh = tag.querySelector('.shell');
            sh.classList.toggle('broken', shown.broken);
            sh.innerHTML = shown.broken ? 'BROKEN' : `<i class="ico" style="background-image:url(${iconOf('shell')})"></i>${shown.shell}`;
            const wk = tag.querySelector('.weak');
            const n = FOES[u.key].weak.length;
            wk.innerHTML = '';
            for (let i = 0; i < n; i++) {
                const s = document.createElement('span');
                const k = known[i];
                if (k) { s.className = 'found'; s.style.backgroundImage = `url(${iconOf(k)})`; s.title = KIND_LABEL[k]; }
                else s.textContent = '?';
                wk.appendChild(s);
            }
        }
        this._layoutTags(placed, w, h);
    }

    /** Keep the tags on screen and apart: a back-row foe's tag can sit right on top of the one in front of it,
     *  and a tall boss's goes off the top. Each tag keeps a fixed left-to-right place for the whole battle (where it
     *  first appeared), and tags that share a height are pushed apart sideways by an amount that grows smoothly with
     *  how much they overlap. Nothing here is a yes/no choice that the camera's drift can flip from one frame to the
     *  next, which is what made 1.0.0's tags jump between two spots on phones. */
    _layoutTags(placed, w, h) {
        const top = 64, pad = 4, ramp = 14;
        for (const t of placed) if (t.tag._ox === undefined) t.tag._ox = t.x;
        placed.sort((a, b) => a.tag._ox - b.tag._ox || (a.tag._id < b.tag._id ? -1 : 1));
        const ws = placed.map((t) => t.tag.offsetWidth || 100);
        const hs = placed.map((t) => t.tag.offsetHeight || 80);
        const ys = placed.map((t, i) => Math.min(h - pad, Math.max(top + hs[i], t.y)));
        const xs = placed.map((t) => t.x);
        const n = placed.length;
        const fit = (i) => { xs[i] = Math.min(w - ws[i] / 2 - pad, Math.max(ws[i] / 2 + pad, xs[i])); };
        for (let i = 0; i < n; i++) fit(i);
        for (let it = 0; it < 10; it++) {
            for (let i = 0; i < n; i++) {
                for (let j = i + 1; j < n; j++) {
                    const over = (hs[i] + hs[j]) / 2 - Math.abs(ys[i] - ys[j]);
                    if (over <= 0) continue;
                    const need = ((ws[i] + ws[j]) / 2 + pad) * Math.min(1, over / ramp);
                    const gap = xs[j] - xs[i];
                    if (gap >= need) continue;
                    const d = (need - gap) / 2;
                    xs[i] -= d; xs[j] += d;
                }
            }
            for (let i = 0; i < n; i++) fit(i);
        }
        placed.forEach((t, i) => { t.tag.style.left = xs[i].toFixed(1) + 'px'; t.tag.style.top = ys[i].toFixed(1) + 'px'; });
    }

    // ------------------------------------------------------------ the command menu
    _opt(label, { icon = null, cost = '', short = false, disabled = false, cls = '', hint = '', onPick }) {
        const b = document.createElement('button');
        b.className = 'opt ' + cls;
        b.innerHTML = `${icon ? `<i class="ico k" style="background-image:url(${icon})"></i>` : ''}<span>${esc(label)}</span>${cost !== '' ? `<span class="cost${short ? ' short' : ''}">${esc(cost)}</span>` : ''}`;
        if (disabled) b.setAttribute('disabled', '');
        b.addEventListener('focus', () => { this.hint.textContent = hint; });
        b.addEventListener('mouseenter', () => { this.hint.textContent = hint; });
        b.addEventListener('click', () => { if (disabled) return; this.audio.ui(); onPick(); });
        this.list.appendChild(b);
        return b;
    }

    _menu(G) {
        const u = this.actor;
        const B = G.battle;
        this.list.innerHTML = '';
        this.hint.textContent = '';
        $('cmd-boost').hidden = this.menu === 'letgo' || this.menu === 'items';
        if (this.menu === 'root') {
            this._opt('Attack', { icon: iconOf(u.weapon), hint: `${KIND_LABEL[u.weapon]} attack. Each Ember spent adds a hit.`, onPick: () => this._choose(G, { kind: 'attack' }, 'foe') });
            this._opt('Skills', { icon: iconOf('mp'), hint: 'Spells and techniques.', onPick: () => { this.menu = 'skills'; this._menu(G); } });
            this._opt('Items', { icon: iconOf('tonic'), cost: `${G.items.tonic + G.items.salts}`, hint: 'Tonics and sea salts.', onPick: () => { this.menu = 'items'; this._menu(G); } });
            if (B.final && u.key === 'corwen' && G.held.length) this._opt('Let Go', { cls: 'letgo', icon: iconOf('light'), hint: 'Give up something you still hold, on purpose. It breaks 3 Shell from every foe.', onPick: () => { this.menu = 'letgo'; this._menu(G); } });
            this._opt('Defend', { icon: iconOf('shell'), hint: 'Halve damage until your next turn and gain an Ember.', onPick: () => this._go({ kind: 'defend' }) });
        } else if (this.menu === 'skills') {
            for (const id of partySkills(G, u.key).filter((s) => s !== 'letgo')) {
                const sk = SKILLS[id];
                const cost = skillCost(G, u, id);
                const short = u.mp < cost;
                this._opt(sk.name, { icon: iconOf(sk.kind), cost: `${cost} MP`, short, disabled: short, hint: sk.text + (sk.relic ? ` (from the ${RELICS[sk.relic].name})` : ''),
                    onPick: () => {
                        const t = sk.target === 'foe' ? 'foe' : sk.target === 'ally' ? 'ally' : null;
                        this._choose(G, { kind: 'skill', skill: id }, t);
                    } });
            }
            this._opt('Back', { hint: '', onPick: () => { this.menu = 'root'; this._menu(G); } });
        } else if (this.menu === 'items') {
            const fallen = B.units.filter((x) => x.side === 'party' && x.ko);
            this._opt(ITEMS.tonic.name, { icon: iconOf('tonic'), cost: `×${G.items.tonic}`, disabled: !G.items.tonic, hint: ITEMS.tonic.text, onPick: () => this._choose(G, { kind: 'item', item: 'tonic' }, 'ally') });
            this._opt(ITEMS.salts.name, { icon: iconOf('salts'), cost: `×${G.items.salts}`, disabled: !G.items.salts || !fallen.length, hint: ITEMS.salts.text, onPick: () => this._choose(G, { kind: 'item', item: 'salts' }, 'fallen') });
            this._opt('Back', { onPick: () => { this.menu = 'root'; this._menu(G); } });
        } else if (this.menu === 'letgo') {
            const ids = G.held.slice().sort((a, b) => releaseValue(G, a) - releaseValue(G, b));
            for (const id of ids) {
                const name = SKILLS[id]?.name || RELICS[id]?.name;
                const icon = SKILLS[id] ? iconOf(SKILLS[id].kind) : iconOf(id === 'staff' ? 'staffrelic' : id);
                this._opt(name, { icon, cls: 'letgo', hint: RELICS[id]?.keeper ? `It goes to ${COMPANIONS[RELICS[id].keeper].short}.` : 'Remembered once, and gone.', onPick: () => this._go({ kind: 'letgo', release: id }) });
            }
            this._opt('Back', { onPick: () => { this.menu = 'root'; this._menu(G); } });
        } else if (this.menu === 'target' || this.menu === 'ally') {
            const side = this.targetSide;
            const opts = B.units.filter((x) => (side === 'foe' ? x.side === 'foe' && !x.ko : side === 'fallen' ? x.side === 'party' && x.ko : x.side === 'party' && !x.ko));
            for (const t of opts) {
                const shown = this.view.units[t.id];
                const info = side === 'foe' ? (shown?.broken ? 'Broken' : `Shell ${shown?.shell ?? t.shell}`) : `${Math.round(shown?.hp ?? t.hp)}/${t.maxHp}`;
                const b = this._opt(t.name, { cost: info, hint: side === 'foe' ? 'Tap a foe or choose here.' : '', onPick: () => this.pickTarget(t.id) });
                b.addEventListener('focus', () => { this.target = t.id; });
                b.addEventListener('mouseenter', () => { this.target = t.id; });
            }
            this.target = opts[0]?.id;
            this._opt('Back', { onPick: () => { this.menu = this.backTo || 'root'; this.pending = null; this.target = null; this._menu(G); } });
        }
        this.list.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
    }

    _choose(G, cmd, side) {
        if (!side) { this._go(cmd); return; }
        const B = G.battle;
        const opts = B.units.filter((x) => (side === 'foe' ? x.side === 'foe' && !x.ko : side === 'fallen' ? x.side === 'party' && x.ko : x.side === 'party' && !x.ko));
        if (opts.length === 1) { this._go({ ...cmd, target: opts[0].id }); return; }
        this.backTo = this.menu;
        this.pending = cmd;
        this.targetSide = side;
        this.menu = 'target';
        this._menu(G);
    }

    pickTarget(id) {
        if (this.menu !== 'target' || !this.pending) return;
        this._go({ ...this.pending, target: id });
    }

    _go(cmd) {
        const full = { t: 'battle', ...cmd, boost: cmd.kind === 'attack' || cmd.kind === 'skill' ? this.boost : 0 };
        this.cmd.hidden = true;
        this.menu = 'root';
        this.pending = null;
        this.target = null;
        this.audio.bark(this.actor?.key);
        this.send(full);
    }

    /** Escape / B: back out of a submenu. */
    back() {
        if (this.cmd.hidden) return false;
        if (this.menu === 'root') return false;
        this.audio.ui('back');
        this.menu = this.menu === 'target' ? (this.backTo || 'root') : 'root';
        this.pending = null;
        this.target = null;
        if (this.G) this._menu(this.G);
        return true;
    }
}
