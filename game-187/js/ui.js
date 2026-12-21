// Aetherial Genesis — the DOM: the HUD, the panel (creation toolbar, night, morning petitions, the march, battle
// commands and results), dialogue boxes, banners, the ascension popup, toasts and the screens. Reads the sim and the
// view; every change to the game goes through send(cmd) → act().

import { VERSION, NIGHT, MAP } from './config.js';
import { TOOLS, CLASSES, SPELLS, ITEMS, PLEAS, BOONS, PETITIONERS, CREATURES, QUESTS, ARTIFACTS, ENEMIES, BIOME_NAMES, LEVELS } from './sim/data.js';
import { population, genesisStatus, moteRate } from './sim/game.js';
import { formFor, divineCost } from './sim/goddess.js';
import { stats, spellsOf } from './sim/battle.js';
import { LINES, SPEAKERS, villageName } from './script.js';
import { iconEl, ART } from './assets.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PHASE_NAME = { genesis: 'Genesis', night: 'Night', morning: 'Morning', march: 'March', battle: 'Battle', victory: 'Victory', over: 'Defeat' };
const STEP_TITLE = ['', 'Shape the Land', 'Flora & Fauna', 'The First Mortals'];
const STEP_TEXT = [
    '',
    'The void waits for your hand. Choose a biome and paint the mist: drag to paint many tiles. Every biome is home to a magical creature.',
    'Breathe life into the land. Glowherbs ripen into healing herbs, ancient trees worship too, and wildlife feeds the villages that live near it.',
    'Place the first villages on plains or forest. They will pray to you each night.',
];
const ICON_OF = { rain: 'rain', crops: 'crops', healing: 'healing', ward: 'ward', settle: 'settle' };

export class UI {
    constructor({ audio, view, settings, send, onSettings, onDeleteSave }) {
        this.audio = audio;
        this.view = view;
        this.settings = settings;
        this.send = send;
        this.stack = [];
        this.tool = 'plains';
        this.bm = { menu: 'root', cmd: null };
        this.awaitKey = '';
        this.key = '';
        this.dialogs = [];
        this.dlg = null;
        this.autoDismiss = false;
        this.nightFaith = 0;
        this.result = null;         // the last 'win' event, for the result panel
        this.lastFaith = null;
        this.voicedPids = new Set();
        $('version').textContent = 'v' + VERSION;

        // a press that began outside a screen (the finger that opened it) must not click inside it when it lifts
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest?.('.screen') || null; }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('back'); this.closeTop(); });

        // settings
        const music = $('set-music'), sfx = $('set-sfx'), voice = $('set-voice'), anim = $('set-anim');
        music.value = settings.music; sfx.value = settings.sfx; voice.value = settings.voice; anim.value = String(settings.anim);
        const changed = () => { Object.assign(settings, { music: +music.value, sfx: +sfx.value, voice: +voice.value, anim: +anim.value }); onSettings(settings); };
        for (const el of [music, sfx, voice]) el.addEventListener('input', changed);
        anim.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { if (confirm('Delete your saved world?')) { onDeleteSave(); this.toast('Saved world deleted.'); } });

        // the panel: one delegated listener for every button in it
        $('panel').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-a]');
            if (!b || b.disabled) return;
            this.onPanel(b.dataset);
        });
        $('panel').addEventListener('pointerover', (e) => {
            const c = e.target.closest('[data-focus]');
            this.view.map.focus = c ? JSON.parse(c.dataset.focus) : null;
        });
        $('panel').addEventListener('pointerleave', () => { this.view.map.focus = null; });
        $('dialog').addEventListener('click', () => this.advanceDialog());
        $('btn-quests').addEventListener('click', () => { audio.ui('click'); this.renderQuests(this.G); this.openScreen('quests'); });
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
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(root) { return [...root.querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) { this.buttons($(id))[0]?.focus({ preventScroll: true }); }
    moveFocus(dir, root = this.top() ? $(this.top()) : $('panel')) {
        const list = this.buttons(root);
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        const n = i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
        list[n].focus();
        list[n].scrollIntoView({ block: 'nearest' });
        this.audio.ui('move');
    }

    showPlay(on) { $('hud').hidden = !on; $('panel').hidden = !on; if (!on) { $('dialog').hidden = true; $('banner').hidden = true; } }

    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast win';
        el.textContent = text;
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
        setTimeout(() => el.remove(), 2900);
        window.A11Y?.announce?.(text);
    }

    banner(text, kind = '') {
        const b = $('banner');
        b.className = kind;
        b.textContent = text;
        b.hidden = false;
        b.style.animation = 'none';
        void b.offsetWidth;
        clearTimeout(this.bannerT);
        this.bannerT = setTimeout(() => { b.hidden = true; }, kind === 'say' ? 3600 : kind === 'boss' ? 2200 : 1300);
    }

    ascend(G, form) {
        const a = $('ascend');
        a.querySelector('img').src = ART.god(form.key);
        a.querySelector('.t').textContent = `Divine Stature ${G.level}`;
        a.querySelector('.s').textContent = `You become the ${form.name}.`;
        a.hidden = false;
        a.style.animation = 'none';
        void a.offsetWidth;
        a.style.animation = '';
        clearTimeout(this.ascendT);
        this.ascendT = setTimeout(() => { a.hidden = true; }, 3300);
    }

    // ------------------------------------------------------------------ dialogue
    say(key) {
        const L = LINES[key];
        if (!L) return;
        this.dialogs.push({ key, who: SPEAKERS[L[0]], text: L[1], contain: ['narrator', 'stag', 'phoenix', 'dragon', 'owl', 'lord'].includes(L[0]) });
        if (!this.dlg) this.nextDialog();
    }
    dialogOpen() { return !!this.dlg; }
    nextDialog() {
        const d = this.dialogs.shift();
        const box = $('dialog');
        if (!d) { this.dlg = null; box.hidden = true; return; }
        this.dlg = { ...d, shown: 0, t: 0 };
        box.querySelector('.por').src = d.who.por;
        box.querySelector('.por').classList.toggle('contain', d.contain);
        box.querySelector('.who').textContent = d.who.name;
        box.querySelector('.text').textContent = '';
        box.hidden = false;
        this.dlg.len = this.audio.say(d.key, { force: true });
        window.A11Y?.announce?.(`${d.who.name}: ${d.text}`);
        if (this.autoDismiss) this.advanceDialog(true);
    }
    advanceDialog(all = false) {
        const d = this.dlg;
        if (!d) return;
        if (!all && d.shown < d.text.length) { d.shown = d.text.length; $('dialog').querySelector('.text').textContent = d.text; return; }
        this.audio.ui('click');
        if (d.shown >= d.text.length || all) { this.audio.hush(); this.nextDialog(); }
    }
    skipDialogs() { this.dialogs.length = 0; if (this.dlg) { this.audio.hush(); this.dlg = null; $('dialog').hidden = true; } }
    tickDialog(dt) {
        const d = this.dlg;
        if (!d || d.shown >= d.text.length) return;
        d.t += dt;
        const n = Math.min(d.text.length, Math.floor(d.t * 45));
        if (n !== d.shown) { d.shown = n; $('dialog').querySelector('.text').textContent = d.text.slice(0, n); }
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        this.G = G;
        for (const e of events) {
            switch (e.type) {
                case 'say': if (!e.who.startsWith('lord')) this.say(e.who); break;
                case 'night': this.nightFaith = 0; break;
                case 'collect': if (G.phase === 'night') this.nightFaith += e.val; break;
                case 'skipNight': this.nightFaith += e.gained; this.toast(`The night's prayers arrive: +${e.gained} faith.`); break;
                case 'level': if (formFor(e.level).from !== e.level) this.toast(`Divine Stature ${e.level}! Your aura widens.`); break;
                case 'form': this.ascend(G, formFor(G.level)); this.audio.say('narrator-level', { gap: 0 }); break;
                case 'quest': this.toast(`New Sacred Quest: ${QUESTS[e.id].name}`); break;
                case 'questDone': this.toast(`Quest complete: ${QUESTS[e.id].name}!`); break;
                case 'endure': this.toast(`${villageName(G.villages.find((v) => v.id === e.vid) || { id: 0 })} lost ${e.lost} people to the raid.`); break;
                case 'suffer': this.toast(`The fever took ${e.lost} people.`); break;
                case 'boon': this.toast(`${G.party[e.hero].name} receives the ${BOONS[e.id].name}.`); break;
                case 'grant': this.toast(`${PLEAS[e.id].name}: granted.`); break;
                case 'lordMove': this.toast('The Chaos Lord advances on your shrine.'); break;
                case 'win': this.result = e; break;
                case 'lose': this.result = e; break;
                case 'battle': this.result = null; this.bm = { menu: 'root', cmd: null }; break;
                case 'petitions': this.voicePetitions(G); break;
                case 'placing': this.toast('Choose where the settlers will build.'); break;
            }
        }
    }

    /** A villager speaks up when the morning opens; a creature gets a whole dialogue. */
    voicePetitions(G) {
        for (const p of G.petitions) {
            if (p.kind === 'creature' && !this.voicedPids.has(p.pid)) { this.voicedPids.add(p.pid); this.say(p.id); return; }
        }
        const raid = G.petitions.find((p) => p.kind === 'raid');
        const plea = G.petitions.find((p) => p.kind === 'plea');
        let key = null;
        if (raid) key = 'guard-raid';
        else if (plea) key = { rain: 'farmer', crops: 'farmer', healing: 'healer', ward: 'guard-plea', settle: 'elder' }[plea.id];
        if (key && this.audio.say(key, { gap: 0, chance: 0.8 })) this.banner(`“${LINES[key][1]}”`, 'say');
    }

    // ------------------------------------------------------------------ HUD
    hud(G) {
        $('hud-phase').textContent = PHASE_NAME[G.phase] || G.phase;
        $('hud-day').textContent = G.day ? `Day ${G.day}` : `Step ${G.gstep} of 3`;
        const f = $('hud-faith');
        if (this.lastFaith !== null && G.faith > this.lastFaith) { f.classList.remove('bump'); void f.offsetWidth; f.classList.add('bump'); }
        this.lastFaith = G.faith;
        f.textContent = G.faith;
        $('hud-pop').textContent = population(G);
        const form = formFor(G.level);
        $('hud-lv').textContent = `Lv ${G.level}`;
        $('hud-form').textContent = form.name;
        const img = $('hud-god-img');
        const src = ART.god(form.key + '-s');
        if (!img.src.endsWith(src)) img.src = src;
        const lo = LEVELS[G.level - 1] ?? 0, hi = LEVELS[G.level];
        $('hud-dev').style.width = hi ? `${Math.min(100, ((G.devotion - lo) / (hi - lo)) * 100)}%` : '100%';
        $('hud-q').textContent = G.quests.open.length ? String(G.quests.open.length) : '';
    }

    // ------------------------------------------------------------------ the panel
    /** Re-render the panel when what it shows has changed. */
    update(G, dt) {
        this.G = G;
        this.tickDialog(dt);
        this.hud(G);
        const busy = this.view.busy;
        const B = G.battle, F = this.view.fight.B;
        const awaitKey = B ? `${B.round}|${B.await}` : '';
        if (awaitKey !== this.awaitKey) { this.awaitKey = awaitKey; this.bm = { menu: 'root', cmd: null }; }
        const key = [G.phase, G.gstep, G.day, G.faith, G.petitions.map((p) => p.pid).join(','), G.party.length, G.party.map((h) => h.lv + ':' + h.boons.length).join(','),
            G.quests.open.join(','), G.quests.done.join(','), !!G.placing, G.chaos.siege, G.chaos.awake, this.tool, busy, this.bm.menu, this.bm.cmd?.act, this.bm.cmd?.spell, this.bm.cmd?.item,
            F ? F.party.map((h) => h.hp + '/' + h.mp).join(',') : '', F ? F.foes.map((f) => f.hp).join(',') : '', B?.await, B?.result, G.result, G.bag.herb, G.bag.sap,
            G.map.tiles.length, genesisStatus(G)?.ok, G.phase === 'genesis' ? G.map.feat.filter(Boolean).length + G.villages.length + '|' + G.map.tiles.filter((t) => t).length : ''].join('|');
        if (key !== this.key) { this.key = key; this.render(G); }
        if (G.phase === 'night' && this.nightMeter) {
            this.nightMeter.style.width = `${Math.min(100, (G.night ? G.night.t / NIGHT.seconds : 1) * 100)}%`;
            this.nightNum.textContent = this.nightFaith;
        }
        const F2 = this.view.fight;
        F2.pick = (G.phase === 'battle' && this.bm.menu === 'target' && !busy) ? { side: this.bm.side, list: this.bm.list, hover: this.bm.hover } : null;
    }

    render(G) {
        const P = $('panel');
        const focused = document.activeElement && P.contains(document.activeElement) ? document.activeElement.dataset.k : null;
        const scroll = P.scrollTop;
        this.nightMeter = null;
        let html = '';
        if (G.phase === 'genesis') html = this.genesisHtml(G);
        else if (G.phase === 'night') html = this.nightHtml(G);
        else if (G.phase === 'morning') html = this.morningHtml(G);
        else if (G.phase === 'march') html = this.marchHtml(G);
        else if (G.phase === 'battle') html = this.battleHtml(G);
        else html = this.endHtml(G);
        P.innerHTML = html;
        // icons go in as elements
        for (const el of P.querySelectorAll('[data-ico]')) el.replaceWith(iconEl(el.dataset.ico, el.dataset.cls || ''));
        if (G.phase === 'night') { this.nightMeter = P.querySelector('.meter > i'); this.nightNum = P.querySelector('#night-faith'); }
        P.scrollTop = scroll;
        // keep the focus on the same control; when it is gone (Attack opened the target list), a keyboard player
        // starts on the new list's first choice instead of on nothing
        const again = focused ? P.querySelector(`[data-k="${focused}"]`) : null;
        if (again) again.focus({ preventScroll: true });
        else if (G.phase === 'battle' && !this.view.busy && G.battle?.await !== null && !G.battle?.result && document.activeElement?.closest?.('#panel') == null && this.lastDevice !== 'touch') P.querySelector('.cmds button:not(:disabled)')?.focus({ preventScroll: true });
    }

    /** The panel's main "go on" button (N, or the gamepad's Y). */
    primary() { const b = $('panel').querySelector('[data-primary]:not(:disabled)'); if (b) { b.click(); return true; } return false; }

    // ---------------------------------------------------------------- genesis
    genesisHtml(G) {
        const st = genesisStatus(G);
        const tools = Object.entries(TOOLS).filter(([, T]) => T.step === G.gstep);
        if (!tools.some(([id]) => id === this.tool)) this.tool = tools[0][0];
        this.view.map.tool = this.tool;
        const swatch = (id) => {
            const T = TOOLS[id];
            if (T.biome) return `<span class="sw" style="background-image:url(art/map/terrain.webp);background-size:400% 100%;background-position:${(T.biome - 1) * 33.333}% 0"></span>`;
            const src = { herb: 'herb', tree: 'tree', beast: 'deer', village: 'village' }[id];
            return `<img src="art/map/${src}.webp" alt="">`;
        };
        let prog = '';
        if (G.gstep === 1) {
            const c = [0, 0, 0, 0, 0, 0];
            for (const t of G.map.tiles) c[t]++;
            prog = `<div class="meter"><i style="width:${Math.min(100, (st.painted / st.need) * 100)}%"></i></div>
                <div class="chips"><span class="chip ${st.painted >= st.need ? 'ok' : ''}">Painted ${st.painted}/${st.need}</span>
                ${['ocean', 'plains', 'forest', 'mountain'].map((b, i) => `<span class="chip ${c[i + 1] >= 4 ? 'ok' : 'no'}">${TOOLS[b].name} ${c[i + 1]}${c[i + 1] >= 4 ? ' ✓' : '/4'}</span>`).join('')}</div>
                <p class="p-note">The rest of the mist settles into the sea when you go on.</p>`;
        } else if (G.gstep === 2) {
            prog = `<div class="chips">${['herb', 'tree', 'beast'].map((f) => `<span class="chip ${st[f] ? 'ok' : 'no'}">${TOOLS[f].name} ${st[f]}${st[f] ? ' ✓' : ''}</span>`).join('')}</div><p class="p-note">Tap a placed one again to remove it.</p>`;
        } else {
            prog = `<div class="chips"><span class="chip ${st.ok ? 'ok' : 'no'}">Villages ${st.villages}/2${st.ok ? ' ✓' : ''}</span><span class="chip no">(up to 3)</span></div><p class="p-note">Villages need room: one tile apart at least.</p>`;
        }
        const nextLabel = G.gstep === 3 ? 'Begin the First Night' : 'Next ▶';
        return `<div class="p-head">✧ Creation · ${G.gstep}/3 — ${STEP_TITLE[G.gstep]}</div>
            <p class="p-text">${STEP_TEXT[G.gstep]}</p>
            <div class="tools">${tools.map(([id, T]) => `<button class="btn tool ${id === this.tool ? 'sel' : ''}" data-a="tool" data-id="${id}" data-k="tool-${id}" aria-pressed="${id === this.tool}">${swatch(id)}${esc(T.name)}</button>`).join('')}</div>
            <p class="tool-desc">${esc(TOOLS[this.tool].desc)}</p>
            ${prog}
            <div class="p-foot">
                <button class="btn" data-a="inspire" data-k="inspire" title="Let the world dream the rest">✨ Inspire</button>
                <button class="btn primary" data-a="next" data-k="next" data-primary ${st.ok ? '' : 'disabled'}>${nextLabel}</button>
            </div>`;
    }

    // ---------------------------------------------------------------- night
    nightHtml(G) {
        const rifts = G.chaos.rifts.length;
        return `<div class="p-head">☾ Night ${G.day}</div>
            <p class="p-text">Your mortals pray. Golden motes drift to your shrine: <b>tap or swipe across them</b> to catch them early for double faith.</p>
            <div class="meter night"><i style="width:0%"></i></div>
            <div class="chips"><span class="chip">Tonight: <b class="cost" id="night-faith">${this.nightFaith}</b> faith</span><span class="chip no">~${moteRate(G).toFixed(1)} motes a second</span></div>
            ${rifts ? `<p class="p-warn">⚠ ${rifts} rift${rifts > 1 ? 's' : ''} devour any mote that drifts too close. Catch them first! Skipping the night loses a share to them.</p>` : ''}
            ${G.chaos.lord ? `<p class="p-warn">The Chaos Lord's host gathers. ${this.lordDays(G)}</p>` : ''}
            <div class="p-foot"><button class="btn primary" data-a="dawn" data-k="dawn" data-primary>⏩ Skip to Morning</button></div>`;
    }

    lordDays(G) {
        const L = G.chaos.lord;
        if (!L) return '';
        if (G.chaos.siege) return 'He is at your shrine.';
        const left = Math.max(0, L.path.length - 2 - L.pi);
        const days = Math.ceil(left / L.per);
        return `He reaches your shrine in ${days} day${days === 1 ? '' : 's'}.`;
    }

    // ---------------------------------------------------------------- morning
    morningHtml(G) {
        if (G.placing) {
            return `<div class="p-head">☀ Morning · Day ${G.day}</div>
                <p class="p-text">The settlers wait for your sign. <b>Tap a glowing tile</b> on the map for the new village.</p>
                <div class="p-foot"><button class="btn" data-a="cancelPlace" data-k="cancel">Cancel (refund)</button></div>`;
        }
        const cards = G.petitions.map((p) => this.cardHtml(G, p)).join('');
        let h = `<div class="p-head">☀ Morning · Day ${G.day}</div>`;
        if (G.chaos.awake) h += `<p class="p-warn">${G.chaos.siege ? '⚠ The Chaos Lord is at your shrine!' : `⚠ The Chaos Lord marches. ${this.lordDays(G)}`}</p>`;
        h += `<div class="p-sub">PETITIONS</div>${cards || '<p class="p-note">No one comes to the shrine this morning.</p>'}`;
        h += this.questsHtml(G, true);
        h += this.partyHtml(G);
        const canStorm = G.chaos.awake && !G.chaos.siege && G.party.length;
        h += `<div class="p-foot">
            ${canStorm ? '<button class="btn" data-a="assault" data-k="assault">⚔ Storm the Fortress</button>' : ''}
            <button class="btn primary" data-a="night" data-k="night" data-primary ${G.chaos.siege ? 'disabled' : ''}>☾ Begin Night</button></div>`;
        return h;
    }

    cardHtml(G, p) {
        const cost = (n) => `<span class="cost ${G.faith < n ? 'short' : ''}">✦${n}</span>`;
        const v = p.vid ? G.villages.find((x) => x.id === p.vid) : null;
        const focus = v ? ` data-focus='${JSON.stringify({ x: v.x, y: v.y })}'` : '';
        const card = (cls, por, who, what, acts, contain = false) => `<div class="card ${cls}"${focus}><img class="por ${contain ? 'contain' : ''}" src="${por}" alt=""><div><div class="who">${who}</div><div class="what">${what}</div></div><div class="acts">${acts}</div></div>`;
        const k = `p${p.pid}`;
        switch (p.kind) {
            case 'siege':
                return card('urgent', ART.mon('lord1'), 'The Chaos Lord', 'He stands at the gate of your shrine. There is no turning him away.',
                    `<button class="btn primary" data-a="grant" data-pid="${p.pid}" data-k="${k}g" data-primary ${G.party.length ? '' : 'disabled'}>⚔ Stand and Fight</button>`, true);
            case 'raid': {
                const foes = Object.entries(p.foes.reduce((a, f) => ({ ...a, [f]: (a[f] || 0) + 1 }), {})).map(([f, n]) => `${ENEMIES[f].name}${n > 1 ? ' ×' + n : ''}`).join(', ');
                return card('urgent', ART.por('guard'), `Raid on ${esc(villageName(v))}!`, `${foes} attack the village. Send your party, or the village loses a third of its people.`,
                    `<button class="btn primary" data-a="grant" data-pid="${p.pid}" data-k="${k}g" ${G.party.length ? '' : 'disabled'}>⚔ Defend</button><button class="btn" data-a="decline" data-pid="${p.pid}" data-k="${k}d">Endure</button>`);
            }
            case 'creature': {
                const C = CREATURES[p.id], Q = QUESTS[C.quest], A = ARTIFACTS[Q.artifact];
                return card('quest', ART.cre(p.id), C.name, `Offers a Sacred Quest: <b>${Q.name}</b>. Its guardian, the ${ENEMIES[Q.boss].name}, waits in the ${BIOME_NAMES[Q.biome].toLowerCase()}. Reward: <b>${A.name}</b> — ${A.desc}`,
                    `<button class="btn primary" data-a="grant" data-pid="${p.pid}" data-k="${k}g">Accept Quest</button><button class="btn" data-a="replay" data-key="${p.id}" data-k="${k}r" aria-label="Hear again">🔊</button><button class="btn" data-a="decline" data-pid="${p.pid}" data-k="${k}d">Not now</button>`, true);
            }
            case 'recruit': {
                const C = CLASSES[p.cls];
                return card('', ART.por(p.cls), `${C.hero} the ${C.name}`, `${esc(C.blurb)} Asks to join your party.`,
                    `<button class="btn primary" data-a="grant" data-pid="${p.pid}" data-k="${k}g" ${G.faith < p.cost ? 'disabled' : ''}>Recruit ${p.cost ? cost(p.cost) : '(free)'}</button><button class="btn" data-a="decline" data-pid="${p.pid}" data-k="${k}d">Not yet</button>`);
            }
            case 'boon': {
                const h = G.party[p.hero], Bn = BOONS[p.id];
                return card('', ART.por(h.cls), `${h.name} asks a blessing`, `<b>${Bn.name}</b>: ${Bn.desc}`,
                    `<button class="btn primary" data-a="grant" data-pid="${p.pid}" data-k="${k}g" ${G.faith < p.cost ? 'disabled' : ''}>Bless ${cost(p.cost)}</button><button class="btn" data-a="decline" data-pid="${p.pid}" data-k="${k}d">Refuse</button>`);
            }
            case 'plea': {
                const L = PLEAS[p.id], who = PETITIONERS[L.who];
                const dec = L.decline ? 'Refuse (they suffer)' : 'Refuse';
                return card(L.decline ? 'urgent' : '', ART.por(L.who), `${who.name} of ${esc(villageName(v))}`, `<b>${L.name}</b>: ${L.desc}`,
                    `<button class="btn primary" data-a="grant" data-pid="${p.pid}" data-k="${k}g" ${G.faith < p.cost ? 'disabled' : ''}>Grant ${cost(p.cost)}</button><button class="btn" data-a="decline" data-pid="${p.pid}" data-k="${k}d">${dec}</button>`);
            }
        }
        return '';
    }

    questsHtml(G, buttons) {
        if (!G.quests.open.length && !G.quests.done.length) return '';
        let h = '<div class="p-sub">QUEST LOG</div>';
        const avg = G.party.length ? G.party.reduce((a, x) => a + x.lv, 0) / G.party.length : 0;
        for (const q of G.quests.open) {
            const Q = QUESTS[q], s = G.quests.sites[q];
            const rec = 3 + G.quests.done.length;
            h += `<div class="card quest" data-focus='${JSON.stringify(s)}'><img class="por contain" src="${ART.mon(Q.boss)}" alt=""><div><div class="who">${Q.name}</div>
                <div class="what">The ${ENEMIES[Q.boss].name} guards it in the ${BIOME_NAMES[Q.biome].toLowerCase()}. ${avg < rec ? `<span class="p-warn">Heroes of level ${rec} or more are wise.</span>` : ''}</div></div>
                ${buttons ? `<div class="acts"><button class="btn" data-a="dispatch" data-q="${q}" data-k="q-${q}" ${G.party.length ? '' : 'disabled'}>⚔ Dispatch the Party</button></div>` : ''}</div>`;
        }
        for (const q of G.quests.done) h += `<div class="hero-row"><span data-ico="${QUESTS[q].artifact}"></span><span class="nm">${QUESTS[q].name} ✓</span></div>`;
        return h;
    }

    partyHtml(G) {
        if (!G.party.length) return '<div class="p-sub">PARTY</div><p class="p-note">No heroes yet. A wanderer will come to the shrine.</p>';
        let h = '<div class="p-sub">PARTY</div>';
        for (const x of G.party) {
            const s = stats(G, x);
            h += `<div class="hero-row"><img src="${ART.por(x.cls)}" alt=""><span class="nm">${x.name} <span class="p-note">${CLASSES[x.cls].name}</span></span><span class="lv">Lv${x.lv}</span><span class="p-note">${s.atk}/${s.def}/${s.mag}</span></div>`;
        }
        h += `<div class="hero-row"><span data-ico="herb"></span>${G.bag.herb} <span data-ico="sap"></span>${G.bag.sap}
            ${G.artifacts.length ? '<span class="arts">' + G.artifacts.map((a) => `<span data-ico="${a}"></span>`).join('') + '</span>' : ''}</div>`;
        return h;
    }

    // ---------------------------------------------------------------- march
    marchHtml(G) {
        const g = G.march?.goal;
        const where = g?.kind === 'quest' ? `to the lair of the ${ENEMIES[QUESTS[g.ref].boss].name}` : g?.kind === 'raid' ? 'to defend the village' : 'to the obsidian fortress';
        return `<div class="p-head">⚑ The party marches</div><p class="p-text">Your heroes set out ${where}.</p>
            <div class="p-foot"><button class="btn primary" data-a="skipMarch" data-k="skip" data-primary>⏩ Skip ahead</button></div>`;
    }

    // ---------------------------------------------------------------- battle
    battleHtml(G) {
        const B = G.battle, F = this.view.fight.B;
        if (!B || !F) return '<div class="p-head">⚔ Battle</div>';
        const busy = this.view.busy;
        let h = '<div class="party-st">';
        G.party.forEach((x, i) => {
            const s = stats(G, x), u = F.party[i] || x;
            const hp = Math.max(0, u.hp), act = !busy && B.await === i && !B.result;
            h += `<div class="pst ${act ? 'act' : ''} ${hp <= 0 ? 'down' : ''}"><span class="nm">${x.name}</span>
                <span class="bars"><span class="hpbar ${hp < s.hp * 0.25 ? 'low' : ''}"><i style="width:${(hp / s.hp) * 100}%"></i></span><span class="mpbar"><i style="width:${s.mp ? (u.mp / s.mp) * 100 : 0}%"></i></span></span>
                <span class="hp">${hp}<br><span style="color:var(--mp)">${u.mp}</span></span></div>`;
        });
        h += '</div>';
        if (busy) return h + `<p class="p-note">…</p>`;
        if (B.result) return h + this.resultHtml(G);
        if (B.await === null) return h;
        const hero = G.party[B.await];
        const m = this.bm.menu;
        if (m === 'root') {
            const dc = divineCost(G), dOk = G.faith >= dc && B.divineRound !== B.round;
            h += `<div class="p-sub">${hero.name.toUpperCase()}'S TURN</div><div class="cmds">
                <button class="btn cmd" data-a="cmd" data-c="attack" data-k="c1">1 Attack</button>
                <button class="btn cmd" data-a="cmd" data-c="magic" data-k="c2">2 Magic</button>
                <button class="btn cmd" data-a="cmd" data-c="item" data-k="c3" ${G.bag.herb + G.bag.sap ? '' : 'disabled'}>3 Item</button>
                <button class="btn cmd" data-a="cmd" data-c="guard" data-k="c4">4 Guard</button>
                <button class="btn cmd divine wide" data-a="cmd" data-c="divine" data-k="c5" ${dOk ? '' : 'disabled'}>5 ✧ Divine Intervention <small>✦${dc} · heals all, smites all · free action${B.divineRound === B.round ? ' · used this round' : ''}</small></button>
            </div>`;
            h += `<div class="foe-list">${B.foes.map((f) => f.hp > 0 ? `${f.name} ${Math.ceil((f.hp / f.max) * 100)}%` : '').filter(Boolean).join(' · ')}</div>`;
        } else if (m === 'magic') {
            h += `<div class="p-sub">MAGIC · ${hero.name} · MP ${hero.mp}</div><div class="cmds">`;
            spellsOf(hero).forEach((id, n) => {
                const S = SPELLS[id];
                const ok = hero.mp >= S.mp && (S.tgt !== 'fallen' || G.party.some((x) => x.hp <= 0));
                h += `<button class="btn cmd wide" data-a="spell" data-s="${id}" data-k="s${n}" ${ok ? '' : 'disabled'}>${S.name} <span class="cost" style="color:var(--mp)">${S.mp} MP</span><small>${S.desc}</small></button>`;
            });
            h += `<button class="btn cmd wide" data-a="back" data-k="back">◀ Back</button></div>`;
        } else if (m === 'item') {
            h += `<div class="p-sub">ITEMS</div><div class="cmds">`;
            for (const [id, I] of Object.entries(ITEMS)) h += `<button class="btn cmd wide" data-a="item" data-i="${id}" data-k="i-${id}" ${G.bag[id] ? '' : 'disabled'}>${I.name} ×${G.bag[id]}<small>${I.desc}</small></button>`;
            h += `<button class="btn cmd wide" data-a="back" data-k="back">◀ Back</button></div>`;
        } else if (m === 'target') {
            const side = this.bm.side;
            h += `<div class="p-sub">CHOOSE A TARGET · tap one on the field</div><div class="cmds">`;
            for (const i of this.bm.list) {
                const name = side === 'e' ? B.foes[i].name : G.party[i].name;
                const hp = side === 'e' ? `${Math.ceil((B.foes[i].hp / B.foes[i].max) * 100)}%` : `${G.party[i].hp} HP`;
                h += `<button class="btn cmd wide" data-a="target" data-t="${i}" data-k="t${i}">${name} <small>${hp}</small></button>`;
            }
            h += `<button class="btn cmd wide" data-a="back" data-k="back">◀ Back</button></div>`;
        }
        return h;
    }

    resultHtml(G) {
        const B = G.battle, r = this.result;
        if (B.result === 'win') {
            let h = `<div class="result"><h3>${B.kind === 'lord' ? 'The Chaos Lord Falls!' : 'Victory!'}</h3><div class="lines">`;
            if (r?.xp) h += `<div>Every hero gains ${r.xp} XP.</div>`;
            if (r?.faith) h += `<div>+${r.faith} faith from the grateful.</div>`;
            for (const u of r?.ups || []) h += `<div style="color:var(--gold)">${u.name} reaches level ${u.lv}!${u.learned.length ? ' Learned ' + u.learned.map((s) => SPELLS[s].name).join(', ') + '.' : ''}</div>`;
            h += '</div>';
            if (r?.artifact) { const A = ARTIFACTS[r.artifact]; h += `<div class="art"><span data-ico="${r.artifact}" data-cls="big"></span><div><b>${A.name}</b><div class="p-note">${A.desc}</div></div></div>`; }
            return h + `</div><div class="p-foot"><button class="btn primary" data-a="continue" data-k="cont" data-primary>Continue</button></div>`;
        }
        const why = B.kind === 'quest' ? 'The party limps home. The quest remains open: grow stronger and try again.'
            : B.kind === 'raid' ? 'The party is driven off, and the village suffers.'
                : B.ref === 'siege' ? 'The Chaos Lord breaks through to your shrine…' : 'The party flees the fortress. He marches on.';
        return `<div class="result"><h3>Defeat</h3><p class="lines">${why}</p></div><div class="p-foot"><button class="btn primary" data-a="continue" data-k="cont" data-primary>Continue</button></div>`;
    }

    endHtml(G) {
        return `<div class="p-head">${G.result === 'victory' ? '✧ Victory' : 'The mist returns'}</div>`;
    }

    // ---------------------------------------------------------------- panel buttons
    onPanel(d) {
        const G = this.G;
        const a = d.a;
        const go = (cmd) => { if (this.send(cmd)) { this.audio.ui('click'); return true; } return false; };
        switch (a) {
            case 'tool': this.tool = d.id; this.view.map.tool = d.id; this.audio.ui('move'); this.key = ''; return;
            case 'inspire': go({ type: 'inspire' }); return;
            case 'next': go({ type: 'next' }); return;
            case 'dawn': go({ type: 'dawn' }); return;
            case 'grant': go({ type: 'grant', pid: +d.pid }); return;
            case 'decline': go({ type: 'decline', pid: +d.pid }); return;
            case 'replay': this.say(d.key); return;
            case 'night': go({ type: 'night' }); return;
            case 'assault': if (confirm('Storm the obsidian fortress? Losing sends the party home, and he marches on.')) go({ type: 'assault' }); return;
            case 'dispatch': go({ type: 'dispatch', quest: d.q }); return;
            case 'cancelPlace': go({ type: 'cancelPlace' }); return;
            case 'skipMarch': go({ type: 'skipMarch' }); return;
            case 'continue': go({ type: 'continue' }); return;
            case 'back': this.audio.ui('back'); this.bm = { menu: 'root', cmd: null }; return;
            case 'cmd': return this.battleCmd(d.c);
            case 'spell': {
                const S = SPELLS[d.s];
                this.audio.ui('click');
                return this.aim({ act: 'magic', spell: d.s }, S.tgt === 'enemy' ? 'e' : S.tgt === 'ally' ? 'h' : S.tgt === 'fallen' ? 'f' : null);
            }
            case 'item': this.audio.ui('click'); return this.aim({ act: 'item', item: d.i }, 'h');
            case 'target': return this.chooseTarget(+d.t);
        }
    }

    battleCmd(c) {
        const G = this.G;
        if (!G?.battle || this.view.busy) return;
        this.audio.ui('click');
        if (c === 'attack') return this.aim({ act: 'attack' }, 'e');
        if (c === 'magic') { this.bm = { menu: 'magic', cmd: null }; return; }
        if (c === 'item') { this.bm = { menu: 'item', cmd: null }; return; }
        if (c === 'guard') return this.sendBattle({ act: 'guard' });
        if (c === 'divine') return this.sendBattle({ act: 'divine' });
    }

    /** Ask for a target when there is a choice; otherwise act at once. side: e foes, h living allies, f fallen. */
    aim(cmd, side) {
        const G = this.G;
        if (!side) return this.sendBattle(cmd);
        let list;
        if (side === 'e') list = G.battle.foes.map((f, i) => i).filter((i) => G.battle.foes[i].hp > 0);
        else if (side === 'h') list = G.party.map((h, i) => i).filter((i) => G.party[i].hp > 0);
        else list = G.party.map((h, i) => i).filter((i) => G.party[i].hp <= 0);
        if (list.length <= 1) return this.sendBattle({ ...cmd, target: list[0] });
        this.bm = { menu: 'target', cmd, side: side === 'e' ? 'e' : 'h', list, hover: null };
    }

    chooseTarget(i) {
        if (this.bm.menu !== 'target' || !this.bm.list.includes(i)) return false;
        this.audio.ui('click');
        this.sendBattle({ ...this.bm.cmd, target: i });
        return true;
    }

    /** A tap on the battlefield: pick that unit if a target is wanted. */
    pickAt(hit) {
        if (!hit || this.bm.menu !== 'target') return;
        if ((hit.side === 'e') !== (this.bm.side === 'e')) return;
        this.chooseTarget(hit.i);
    }

    sendBattle(cmd) {
        this.bm = { menu: 'root', cmd: null };
        if (!this.send({ type: 'battle', ...cmd })) this.audio.ui('no');
    }

    /** 1-5 in the battle menu. */
    battleKey(n) {
        // the panel renders after the view, so a key pressed the frame the fight turns to a hero would find no buttons
        if (this.G) this.update(this.G, 0);
        if (this.bm.menu === 'root') { const c = ['attack', 'magic', 'item', 'guard', 'divine'][n - 1]; if (c) $('panel').querySelector(`[data-c="${c}"]:not(:disabled)`)?.click(); return; }
        const list = [...$('panel').querySelectorAll('.cmds button:not(:disabled)')];
        list[n - 1]?.click();
    }
    back() { if (this.G?.phase === 'battle' && this.bm.menu !== 'root') { this.audio.ui('back'); this.bm = { menu: 'root', cmd: null }; return true; } return false; }

    // ------------------------------------------------------------------ the quest log sheet
    renderQuests(G) {
        const el = $('quest-list');
        if (!G) { el.innerHTML = ''; return; }
        let h = '';
        for (const q of G.quests.open) {
            const Q = QUESTS[q];
            h += `<div class="q"><div class="n">${Q.name}</div><div>From ${CREATURES[Q.creature].name}. The ${ENEMIES[Q.boss].name} guards it in the ${BIOME_NAMES[Q.biome].toLowerCase()} (marked on the map). Reward: ${ARTIFACTS[Q.artifact].name}.</div></div>`;
        }
        for (const q of G.quests.done) {
            const Q = QUESTS[q], A = ARTIFACTS[Q.artifact];
            h += `<div class="q done"><div class="n">✓ ${Q.name}</div><div>${A.name}: ${A.desc}</div></div>`;
        }
        if (!h) h = '<p>No quests yet. From the second morning, magical creatures visit your shrine with Sacred Quests, if their home biome exists in your world.</p>';
        if (G.chaos.awake) h += `<div class="q"><div class="n" style="color:#e5b8ff">The Chaos Lord</div><div>${G.chaos.siege ? 'He is at your shrine. Fight him.' : `He marches from his obsidian fortress. ${this.lordDays(G)} Storm the fortress, or meet him at the gate.`}</div></div>`;
        else h += `<div class="q"><div class="n">Prophecy</div><div>At Divine Stature 5, or after three quests, the Chaos Lord will wake.</div></div>`;
        el.innerHTML = h;
    }
}
