// The DOM layer: screens, the road's HUD and travel bar, and the panels for every mode of the game
// (Ebb, memories, camp, village, victory, defeat, journal, credits). Reads G; sends commands through `send`.

import { VERSION } from '../config.js';
import { SKILLS, RELICS, SPELLBOOK, RELIC_ORDER, MEMORIES, KIND_LABEL } from '../sim/data/skills.js';
import { COMPANIONS, COMPANION_ORDER, TRINKETS, BOND_HEARTS, heartsFor, KINDNESS, corwenStats } from '../sim/data/party.js';
import { NODES, NODE, CHAPTERS, VILLAGES, EBB_THRESHOLDS } from '../sim/data/world.js';
import { EPILOGUES } from '../sim/data/scenes.js';
import { campOptions, villageOptions, canTravel } from '../sim/game.js';
import { canRelease } from '../sim/curse.js';
import { partyStats } from '../sim/battle.js';
import { FOES, ENCOUNTERS } from '../sim/data/enemies.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const portrait = (k) => `assets/art/portrait-${k}.webp`;
const icon = (k) => `assets/art/icons/${k}.webp`;
const itemIcon = (id) => (id === 'shell' ? 'whorlshell' : id === 'staff' ? 'staffrelic' : id);
const hearts = (b) => { const h = heartsFor(b); return '♥'.repeat(h) + '♡'.repeat(5 - h); };
const TYPE_TAG = { battle: ['Battle', ''], boss: ['Boss', 'boss'], camp: ['Camp', 'camp'], village: ['Village', 'village'], story: ['', ''] };

export class UI {
    constructor({ audio, settings, send, onSettings, onDeleteSave }) {
        this.audio = audio;
        this.settings = settings;
        this.send = send;
        this.stack = [];
        this.memories = [];           // memory cards waiting to be shown
        this.sel = { ebb: null, friend: null };
        this.sigs = {};
        $('version').textContent = 'v' + VERSION;

        // a press that began outside a screen must not click inside it when it lifts
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => { if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('back'); this.closeTop(); });

        // settings
        const ids = { music: 'set-music', sfx: 'set-sfx', voice: 'set-voice', text: 'set-text', gfx: 'set-gfx' };
        for (const [k, id] of Object.entries(ids)) {
            const el = $(id);
            el.value = settings[k];
            el.addEventListener('change', () => { settings[k] = el.type === 'range' ? +el.value : el.value; onSettings(settings); });
            el.addEventListener('input', () => { if (el.type === 'range') { settings[k] = +el.value; onSettings(settings); } });
        }
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved journey deleted.'); });

        // journal tabs
        for (const t of document.querySelectorAll('#journal-tabs .tab')) t.addEventListener('click', () => { this.journalTab = t.dataset.tab; this.audio.ui(); this.renderJournal(this.G); });

        $('victory-next').addEventListener('click', () => { this.audio.ui(); this.send({ t: 'next' }); });
        $('defeat-retry').addEventListener('click', () => { this.audio.ui(); this.send({ t: 'retry' }); });
        $('defeat-retreat').addEventListener('click', () => { this.audio.ui('back'); this.send({ t: 'retreat' }); });
        $('ebb-go').addEventListener('click', () => { if (this.sel.ebb) { this.audio.play('ebb', { vol: 0.9 }); this.send({ t: 'release', id: this.sel.ebb }); this.sel.ebb = null; } });
        $('memory-next').addEventListener('click', () => { this.audio.ui(); this.memories.shift(); this.memoryShown = null; this.audio.stopVoice(); });
        $('camp-leave').addEventListener('click', () => { this.audio.ui('back'); this.send({ t: 'camp', act: 'leave' }); });
        $('village-leave').addEventListener('click', () => { this.audio.ui('back'); this.send({ t: 'village', act: 'leave' }); });
        $('credits-done').addEventListener('click', () => { this.audio.ui(); this.onCreditsDone?.(); });
    }

    // ------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        const el = $(id);
        el.hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        this.stack.forEach((s, i) => { $(s).style.zIndex = 50 + i; });
        if (id === 'journal') this.renderJournal(this.G);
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
    buttons(root) { return [...root.querySelectorAll('button, select, input')].filter((b) => !b.disabled && b.offsetWidth > 0 && b.offsetHeight > 0 && !b.closest('[hidden]')); }
    focusFirst(id) { const el = typeof id === 'string' ? $(id) : id; const b = el.querySelector('.btn.primary:not([disabled])') || this.buttons(el)[0]; b?.focus({ preventScroll: true }); }

    /** Arrow keys: move focus to the nearest control in that direction within the active layer. */
    moveFocus(root, dx, dy) {
        const list = this.buttons(root);
        if (!list.length) return;
        const cur = document.activeElement;
        if (!list.includes(cur)) { list[0].focus(); return; }
        const a = cur.getBoundingClientRect();
        const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
        let best = null, bd = Infinity;
        for (const b of list) {
            if (b === cur) continue;
            const r = b.getBoundingClientRect();
            const bx = r.left + r.width / 2, by = r.top + r.height / 2;
            const ddx = bx - ax, ddy = by - ay;
            if (dx && Math.sign(ddx) !== dx) continue;
            if (dy && Math.sign(ddy) !== dy) continue;
            const d = dx ? Math.abs(ddx) + Math.abs(ddy) * 2.5 : Math.abs(ddy) + Math.abs(ddx) * 2.5;
            if (d < bd) { bd = d; best = b; }
        }
        if (!best) best = dy > 0 || dx > 0 ? list[0] : list[list.length - 1];
        best.focus({ preventScroll: false });
        this.audio.play('ui', { vol: 0.35, rate: 1.3, gap: 0.03 });
    }

    toast(text, cls = '') {
        const el = document.createElement('div');
        el.className = 'toast ' + cls;
        el.textContent = text;
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 3100);
    }

    chapterCard(ch) {
        const C = CHAPTERS[ch];
        const el = $('chapter-card');
        el.hidden = true;
        void el.offsetWidth;
        el.querySelector('.cc-name').textContent = C.name;
        el.querySelector('.cc-sub').textContent = C.sub;
        el.hidden = false;
        clearTimeout(this.ccT);
        this.ccT = setTimeout(() => { el.hidden = true; }, 3500);
    }

    // ------------------------------------------------------------ events
    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'release') this.memories.push(e);
            else if (e.type === 'join') { this.toast(`${COMPANIONS[e.who].name} joins you.`, 'join'); this.audio.play('gift', { vol: 0.7 }); }
            else if (e.type === 'trinket') this.toast(`Found: ${TRINKETS[e.id].name}`);
            else if (e.type === 'bond' && e.amount > 0 && COMPANIONS[e.who]) {
                const before = heartsFor(e.total - e.amount), after = heartsFor(e.total);
                if (after > before) { this.toast(`${COMPANIONS[e.who].short}: ${'♥'.repeat(after)}`, 'bond'); this.audio.play('gift', { vol: 0.6, rate: 1.2 }); }
            } else if (e.type === 'drain') this.levelDrain = { from: e.from, to: e.to, at: performance.now() };
            else if (e.type === 'chapter' && e.ch > 0) this.pendingChapter = e.ch;
            else if (e.type === 'restore') this.audio.play('restore', { vol: 0.8 });
            else if (e.type === 'gift' || e.type === 'kindness') this.audio.play('gift', { vol: 0.7 });
            else if (e.type === 'heartScene') this.audio.play('gift', { vol: 0.5, rate: 0.8 });
        }
    }

    // ------------------------------------------------------------ the road
    renderHud(G, show) {
        $('hud').hidden = !show;
        if (!show) return;
        const C = CHAPTERS[Math.min(7, NODE[G.node].ch)];
        const sig = [G.node, G.level, G.gratitude, G.joined.join(), JSON.stringify(G.bond), G.ch, G.mode, Object.keys(G.cleared).length, JSON.stringify(Object.values(G.party).map((p) => p.hp))].join('|');
        if (this.sigs.hud === sig) return;
        this.sigs.hud = sig;
        $('hud-chapter').querySelector('.ch-name').textContent = C.name;
        $('hud-chapter').querySelector('.ch-sub').textContent = C.sub;
        const lv = $('hud-level');
        lv.querySelector('b').textContent = G.level;
        if (this.levelDrain && performance.now() - this.levelDrain.at < 3000) { lv.classList.remove('drain'); void lv.offsetWidth; lv.classList.add('drain'); this.levelDrain = null; }
        $('hud-grat').querySelector('b').textContent = G.gratitude;
        $('hud-grat').querySelector('.ico').style.backgroundImage = `url(${icon('gratitude')})`;
        // party strip
        const strip = $('party-strip');
        strip.innerHTML = '';
        for (const k of ['corwen', ...G.joined]) {
            const st = k === 'corwen' ? corwenStats(G.level) : partyStats(G, k);
            const hp = G.party[k]?.hp ?? st.maxHp;
            const d = document.createElement('div');
            d.className = 'pchip';
            d.innerHTML = `<img src="${portrait(k)}" alt=""><div><div class="nm">${k === 'corwen' ? 'Corwen · Lv ' + G.level : esc(COMPANIONS[k].short)}</div>
                ${k === 'corwen' ? '' : `<div class="hearts">${hearts(G.bond[k])}</div>`}<div class="bar"><i style="width:${Math.round(100 * hp / st.maxHp)}%"></i></div></div>`;
            d.title = k === 'corwen' ? 'Corwen' : COMPANIONS[k].name;
            strip.appendChild(d);
        }
        // travel
        const here = NODE[G.node];
        const [tag] = TYPE_TAG[here.type] || [''];
        $('travel-here').innerHTML = `<span>${esc(here.name)}</span><span class="kind">${esc(here.type === 'camp' ? 'Camp' : here.type === 'village' ? 'Village' : G.cleared[here.id] ? 'Restored' : tag)}</span>`;
        const opts = $('travel-opts');
        opts.innerHTML = '';
        if (G.mode !== 'map') return;
        const links = here.links.filter((to) => canTravel(G, to));
        for (const to of links) {
            const n = NODE[to];
            const [t, cls] = TYPE_TAG[n.type] || ['', ''];
            const done = (n.type === 'battle' || n.type === 'boss') && G.cleared[to];
            const b = document.createElement('button');
            b.className = 'opt' + (done ? ' done' : '');
            b.dataset.to = to;
            const label = n.optional ? 'Side road' : t;
            b.innerHTML = `<span>→ ${esc(n.name)}</span><span class="tag ${n.optional ? 'side' : cls}">${done ? 'Restored' : label}</span>`;
            b.addEventListener('click', () => { this.audio.ui(); this.send({ t: 'travel', to }); });
            opts.appendChild(b);
        }
        // a camp or village you are standing on can be reopened
        if (here.type === 'camp' || here.type === 'village') {
            const b = document.createElement('button');
            b.className = 'opt';
            b.innerHTML = `<span>${here.type === 'camp' ? 'Rest at the fire' : 'Walk through ' + esc(here.name)}</span><span class="tag ${here.type}">${here.type}</span>`;
            b.addEventListener('click', () => { this.audio.ui(); this.send({ t: 'reopen' }); });
            opts.appendChild(b);
        }
        if (!document.activeElement || document.activeElement === document.body || !document.activeElement.closest('#hud,.screen')) opts.querySelector('button')?.focus({ preventScroll: true });
    }

    // ------------------------------------------------------------ victory and defeat
    showVictory(G) {
        if (this.top() === 'victory') return;
        const V = G.victory;
        const list = $('victory-list');
        list.innerHTML = '';
        const seen = new Set();
        for (const r of V.restored) {
            if (seen.has(r.key)) continue;
            seen.add(r.key);
            const d = document.createElement('div');
            d.className = 'vic';
            d.innerHTML = `<div><b>${esc(r.name.replace(/ [A-D]$/, ''))}</b><p>${esc(r.text)}</p></div>`;
            list.appendChild(d);
        }
        const st = $('victory-stats');
        st.innerHTML = `<span>Gratitude +${V.grat}</span>${V.from !== V.to ? `<span class="drain">Level ${V.from} → ${V.to}</span>` : ''}`;
        this.openScreen('victory');
    }

    showDefeat(G) {
        if (this.top() === 'defeat') return;
        const r = G.resolve[G.battle?.node] || 0;
        $('defeat-text').innerHTML = `They get up anyway. Their resolve grows: <b>+${Math.min(5, r) * 10}%</b> strength and guard on the next try.` +
            (G.lastCamp && NODE[G.lastCamp].ch === G.ch ? '' : '<br><span class="dim">There is no camp behind you to fall back to.</span>');
        $('defeat-retreat').hidden = !(G.lastCamp && NODE[G.lastCamp].ch === G.ch);
        this.openScreen('defeat');
    }

    // ------------------------------------------------------------ the Ebb
    showEbb(G) {
        const sig = G.held.join() + G.ebbs;
        if (this.top() === 'ebb' && this.sigs.ebb === sig) return;
        this.sigs.ebb = sig;
        $('ebb-lv').textContent = G.level;
        const n = G.ebb.n, total = EBB_THRESHOLDS.length;
        $('ebb-lede').textContent = n === 1
            ? 'The curse pulls at him like a tide going out. Something must go. Choose what Corwen lets go of: a spell is forgotten for good; a relic goes to the friend it belongs to.'
            : `The tide goes out again (Ebb ${n} of ${total}). What can he spare, for the road ahead?`;
        const grid = $('ebb-grid');
        grid.innerHTML = '';
        const items = [...SPELLBOOK.map((id) => ({ id, spell: true })), ...RELIC_ORDER.map((id) => ({ id, spell: false }))];
        for (const it of items) {
            const held = G.held.includes(it.id);
            const ok = held && canRelease(G, it.id);
            const b = document.createElement('button');
            const name = it.spell ? SKILLS[it.id].name : RELICS[it.id].name;
            const sub = it.spell ? `${KIND_LABEL[SKILLS[it.id].kind]} · ${SKILLS[it.id].target === 'foes' ? 'all foes' : SKILLS[it.id].target === 'foe' ? 'one foe' : 'support'}` : (RELICS[it.id].keeper ? `for ${COMPANIONS[RELICS[it.id].keeper].short}` : 'relic');
            b.className = 'card' + (it.spell ? '' : ' relic') + (held ? (ok ? '' : ' locked') : ' lost') + (this.sel.ebb === it.id ? ' sel' : '');
            b.innerHTML = `<i class="ico" style="background-image:url(${icon(it.spell ? SKILLS[it.id].kind : itemIcon(it.id))})"></i><span class="cn">${esc(name)}<span class="cs">${held ? esc(sub) : 'gone'}</span></span>`;
            if (!ok) b.setAttribute('aria-disabled', 'true');
            b.addEventListener('click', () => { if (!ok) { this._ebbDetail(G, it.id, held); return; } this.audio.ui(); this.sel.ebb = it.id; this.sigs.ebb = null; this.showEbb(G); });
            b.addEventListener('focus', () => this._ebbDetail(G, it.id, held));
            grid.appendChild(b);
        }
        $('ebb-go').disabled = !this.sel.ebb;
        if (this.sel.ebb) this._ebbDetail(G, this.sel.ebb, true);
        else $('ebb-detail').innerHTML = '<span class="dim">Choose something to let go of.</span>';
        this.openScreen('ebb');
        if (this.sel.ebb) $('ebb-go').focus({ preventScroll: true });
    }

    _ebbDetail(G, id, held) {
        const sk = SKILLS[id], r = RELICS[id];
        let html = `<b>${esc(sk ? sk.name : r.name)}</b> — ${esc(sk ? sk.text : r.held)}`;
        if (r) {
            html += `<span class="need">${esc(r.given)}</span>`;
            if (r.keeper && !G.joined.includes(r.keeper)) html += `<span class="ahead">It belongs to someone you have not met yet.</span>`;
        }
        if (sk && sk.power) {
            // how many foes still ahead are weak to this kind
            let n = 0;
            for (const node of NODES) if (node.ch >= G.ch && node.enc && !G.cleared[node.id]) for (const f of ENCOUNTERS[node.enc]) if ((G.known[f] || []).includes(sk.kind)) n++;
            html += `<span class="ahead">${n ? `${n} foes you know of on the road ahead are weak to ${KIND_LABEL[sk.kind]}.` : `You have not yet found anything ahead weak to ${KIND_LABEL[sk.kind]}.`}</span>`;
        }
        if (sk) for (const w of G.joined) if (KINDNESS[w][id] && !G.kind[w + ':' + id]) { html += `<span class="ahead">You could still use it to do something kind for ${COMPANIONS[w].short}.</span>`; break; }
        if (!held) html += `<span class="ahead">Already gone.</span>`;
        $('ebb-detail').innerHTML = html;
    }

    showMemory() {
        const m = this.memories[0];
        if (!m) return false;
        if (this.memoryShown !== m) {
            this.memoryShown = m;
            const el = $('memory');
            const isSpell = !!SKILLS[m.id];
            el.querySelector('.memory-icon').style.backgroundImage = `url(${icon(isSpell ? SKILLS[m.id].kind : itemIcon(m.id))})`;
            el.querySelector('.memory-icon').style.animation = 'none'; void el.offsetWidth; el.querySelector('.memory-icon').style.animation = '';
            el.querySelector('.memory-name').textContent = m.name;
            el.querySelector('.memory-text').textContent = m.memory;
            el.querySelector('.memory-to').textContent = m.to ? `The ${m.name} is ${COMPANIONS[m.to].short}'s now.` : (isSpell ? 'Forgotten.' : 'Laid down.');
            $('memory-next').textContent = m.to ? 'Give it' : '…and it is gone';
            this.openScreen('memory');
        }
        return true;
    }

    // ------------------------------------------------------------ camp
    showCamp(G) {
        const node = G.camp.node;
        const sig = [node, G.campMoments[node], JSON.stringify(G.bond), JSON.stringify(G.bondSeen), JSON.stringify(G.trinkets), G.held.length, this.sel.friend].join('|');
        if (this.top() === 'camp' && this.sigs.camp === sig) return;
        this.sigs.camp = sig;
        $('camp-name').textContent = NODE[node].name;
        const left = G.campMoments[node];
        $('camp-moments').textContent = G.joined.length ? (left > 0 ? `${'✦ '.repeat(left)}${left} moment${left === 1 ? '' : 's'} by the fire` : 'The fire burns low. Rest well.') : 'You rest alone tonight.';
        const fr = $('camp-friends');
        fr.innerHTML = '';
        if (!this.sel.friend || !G.joined.includes(this.sel.friend)) this.sel.friend = G.joined.find((w) => campOptions(G, w).heart) || G.joined[0] || null;
        for (const w of G.joined) {
            const O = campOptions(G, w);
            const b = document.createElement('button');
            b.className = 'friend' + (this.sel.friend === w ? ' sel' : '');
            b.innerHTML = `<img src="${portrait(w)}" alt=""><span><span class="nm">${esc(COMPANIONS[w].short)}</span><span class="hearts">${hearts(G.bond[w])}</span>${O.heart ? '<span class="new">♥ wants to talk</span>' : ''}</span>`;
            b.addEventListener('click', () => { this.audio.ui(); this.sel.friend = w; this.sigs.camp = null; this.showCamp(G); });
            fr.appendChild(b);
        }
        const acts = $('camp-actions');
        acts.innerHTML = '';
        const w = this.sel.friend;
        if (w) {
            const O = campOptions(G, w);
            const C = COMPANIONS[w];
            const bio = document.createElement('div');
            bio.className = 'bio';
            bio.textContent = C.bio;
            acts.appendChild(bio);
            const grp = (title) => { const g = document.createElement('div'); g.className = 'grp'; g.textContent = title; acts.appendChild(g); const r = document.createElement('div'); r.className = 'optrow'; acts.appendChild(r); return r; };
            const opt = (row, html, fn, cls = '') => { const b = document.createElement('button'); b.className = 'opt ' + cls; b.innerHTML = html; if (fn) b.addEventListener('click', () => { this.audio.ui(); fn(); }); else b.setAttribute('aria-disabled', 'true'); row.appendChild(b); return b; };
            const r1 = grp('Spend time');
            opt(r1, O.heart ? `<span>♥ Listen to ${esc(C.short)}</span><span class="tag">free</span>` : `<span>Talk with ${esc(C.short)}</span><span class="tag">1 moment</span>`,
                O.heart || O.talk ? () => this.send({ t: 'camp', act: 'talk', who: w }) : null, O.heart || O.talk ? '' : 'lostk');
            if (O.kindness.length || O.lostKindness.length) {
                const r2 = grp('A spell, spent kindly');
                for (const sp of O.kindness) opt(r2, `<i class="ico k" style="background-image:url(${icon(SKILLS[sp].kind)})"></i><span>${esc(SKILLS[sp].name)}</span><span class="tag">1 moment</span>`, () => this.send({ t: 'camp', act: 'kind', who: w, spell: sp }));
                for (const sp of O.lostKindness) opt(r2, `<span>${esc(SKILLS[sp].name)}</span><span class="tag">forgotten</span>`, null, 'lostk');
            }
            if (O.gifts.length) {
                const r3 = grp('Give a gift');
                for (const g of O.gifts) {
                    const like = C.likes.loved.includes(g) ? '♥♥' : C.likes.liked.includes(g) ? '♥' : '';
                    opt(r3, `<i class="ico k" style="background-image:url(${icon(itemIcon(g))})"></i><span>${esc(TRINKETS[g].name)} ×${G.trinkets[g]}</span><span class="tag">${like}</span>`, () => this.send({ t: 'camp', act: 'gift', who: w, item: g }));
                }
            }
        }
        this.openScreen('camp');
    }

    // ------------------------------------------------------------ village
    showVillage(G) {
        const sig = JSON.stringify(G.villages) + G.gratitude + G.village.id;
        if (this.top() === 'village' && this.sigs.village === sig) return;
        this.sigs.village = sig;
        const V = VILLAGES[G.village.id];
        $('village-name').textContent = V.name;
        $('village-grat').innerHTML = `<i class="ico" style="background-image:url(${icon('gratitude')})"></i> Gratitude: <b>${G.gratitude}</b>. The people you have restored want to help put things right.`;
        const list = $('village-list');
        list.innerHTML = '';
        for (const o of villageOptions(G)) {
            const d = document.createElement('div');
            d.className = 'vcard' + (o.done ? ' done' : '');
            const rw = [];
            if (o.reward.tonic) rw.push(`${o.reward.tonic} Tonic${o.reward.tonic > 1 ? 's' : ''}`);
            if (o.reward.salts) rw.push(`${o.reward.salts} Sea Salts`);
            if (o.reward.trinket) rw.push(TRINKETS[o.reward.trinket].name);
            const bond = Object.keys(o.reward.bond || {}).filter((w) => G.joined.includes(w)).map((w) => COMPANIONS[w].short);
            if (bond.length) rw.push('♥ ' + bond.join(', '));
            d.innerHTML = `<div><span class="vn">${esc(o.name)}</span><span class="vr">${esc(rw.join(' · '))}</span></div>`;
            if (!o.done) {
                const b = document.createElement('button');
                b.className = 'btn' + (o.affordable ? ' primary' : '');
                b.textContent = `Restore · ${o.cost}`;
                if (!o.affordable) b.disabled = true;
                b.addEventListener('click', () => { this.audio.ui(); this.send({ t: 'village', act: 'restore', id: o.id }); });
                d.appendChild(b);
            }
            list.appendChild(d);
        }
        this.openScreen('village');
    }

    // ------------------------------------------------------------ journal
    renderJournal(G) {
        if (!G) return;
        const tab = this.journalTab || 'held';
        for (const t of document.querySelectorAll('#journal-tabs .tab')) t.classList.toggle('active', t.dataset.tab === tab);
        const body = $('journal-body');
        if (tab === 'held' || tab === 'lost') {
            const ids = tab === 'held' ? G.held : G.released;
            const grid = document.createElement('div');
            grid.className = 'jgrid';
            for (const id of ids) {
                const sk = SKILLS[id], r = RELICS[id];
                const d = document.createElement('div');
                d.className = 'jentry';
                const to = r && G.given[id] !== undefined ? ` — now ${COMPANIONS[r.keeper].short}'s` : '';
                d.innerHTML = `<div class="cn"><i class="ico" style="background-image:url(${icon(sk ? sk.kind : itemIcon(id))})"></i>${esc(sk ? sk.name : r.name)}${esc(to)}</div>
                    <p>${esc(sk ? sk.text : r.held)}</p>${tab === 'lost' ? `<p class="mem">${esc(MEMORIES[id])}</p>` : ''}`;
                grid.appendChild(d);
            }
            body.innerHTML = tab === 'held'
                ? `<p class="lede">Corwen Hale · Level <b>${G.level}</b> · ${G.held.length} things still his. ${G.ebbs} of ${EBB_THRESHOLDS.length} Ebbs past.</p>`
                : `<p class="lede">${G.released.length ? 'What the curse has taken, and what he gave away.' : 'Nothing yet. The tide is still in.'}</p>`;
            body.appendChild(grid);
        } else {
            body.innerHTML = '';
            for (const w of COMPANION_ORDER) {
                const met = G.joined.includes(w);
                const d = document.createElement('div');
                d.className = 'jfriend';
                d.innerHTML = met
                    ? `<img src="${portrait(w)}" alt=""><div><div class="cn">${esc(COMPANIONS[w].name)} <span class="hearts" style="color:#ff8ba0">${hearts(G.bond[w])}</span></div><p>${esc(COMPANIONS[w].bio)}</p><p class="dim">${COMPANIONS[w].role} · ${KIND_LABEL[COMPANIONS[w].weapon]}${G.given[COMPANIONS[w].relic] !== undefined ? ` · carries the ${RELICS[COMPANIONS[w].relic].name}` : ''}</p></div>`
                    : `<div style="width:72px;height:72px;border:1px dashed rgba(243,220,163,.3)"></div><div><div class="cn">Someone on the road ahead</div><p class="dim">Not met yet.</p></div>`;
                body.appendChild(d);
            }
        }
    }

    // ------------------------------------------------------------ the end
    showCredits(G) {
        if (this.top() === 'credits') return;
        const p = G.ending?.partner || 'marisol';
        const roll = $('credits-roll');
        const ep = [...COMPANION_ORDER.filter((w) => G.joined.includes(w)).map((w) => EPILOGUES[w]), EPILOGUES.corwen];
        roll.innerHTML = `<h2>EBBTIDE</h2><p class="ep">the long walk to the sea</p>
            ${ep.map((t) => `<p class="ep">${esc(t)}</p>`).join('')}
            <h3>Corwen let go of</h3><p>${G.released.map((id) => esc(SKILLS[id]?.name || RELICS[id]?.name)).join(' · ')}</p>
            <h3>The journey</h3><p>${G.stats.battles} battles · ${G.stats.restored} restored · ${G.gratitudeTotal} gratitude · ${Object.values(G.villages).reduce((a, v) => a + Object.keys(v).length, 0)} places mended</p>
            <h3>Story &amp; design</h3><p>Made for the web-games-andrew collection</p>
            <h3>Figurines</h3><p>Generated with Meshy</p>
            <h3>Paintings</h3><p>Generated with fal (Nano Banana 2)</p>
            <h3>Music, sound &amp; voices</h3><p>Generated with ElevenLabs</p>
            <h3>Voices</h3><p>Corwen · Alden &nbsp; Narrator · Beatrice &nbsp; Vaskhar · Matthew Schmitz &nbsp; Pell · Harry<br>Marisol · Wren &nbsp; Brother Ilo · Aaron &nbsp; Kestrel · Emma &nbsp; Wennick · Eldrin &nbsp; Gubb · Mossbeard</p>
            <h2 style="margin-top:80px">The End</h2><p class="ep">Thank you for walking with him.</p>`;
        $('cg').querySelector('.img').style.backgroundImage = `url(assets/art/cg-${p}.webp)`;
        $('cg').classList.add('on');
        this.openScreen('credits');
    }
}
