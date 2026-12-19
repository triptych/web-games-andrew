// The DOM layer: screens, the HUD, the lab panel (slabs, slots, the parts bin, the part card), the
// expedition map, results, Ivy's talk box and the battle buttons. Reads the sim; every change goes
// through send(cmd), which calls the sim's act().

import { VERSION, levelCost, MAX_LEVEL, LAB, BATTLE } from './config.js';
import { PART_TYPES, TYPE_INFO, FAMILIES, AREAS, TRAIT } from './sim/data.js';
import { monStats, monName, isReady, partStats, wornBy, activeQuest, areaLevel, readyCount, statsFor, monParts } from './sim/game.js';
import { partSprite } from './view/parts.js';
import { artSprite } from './view/art.js';
import { portrait, WHO } from './view/portraits.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const iconCache = new Map();
/** A data URL of a part's picture, fitted into a square. */
export function partIcon(fam, type) {
    const art = artSprite(fam, type, false);
    const key = `${fam}/${type}/${art ? 'art' : 'paint'}`;
    let url = iconCache.get(key);
    if (url) return url;
    const sp = art || partSprite(fam, type, 150, false);
    const c = document.createElement('canvas');
    c.width = c.height = 112;
    const g = c.getContext('2d');
    const w = sp.canvas.width, h = sp.canvas.height, k = Math.min(104 / w, 104 / h);
    g.drawImage(sp.canvas, (112 - w * k) / 2, (112 - h * k) / 2, w * k, h * k);
    url = c.toDataURL();
    iconCache.set(key, url);
    return url;
}

const partName = (p) => `${FAMILIES[p.fam].name} ${TYPE_INFO[p.type].name}`;
const fmt = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, send, view }) {
        this.audio = audio;
        this.settings = settings;
        this.send = send;
        this.view = view;
        this.stack = [];
        this.touchOn = false;
        this.sel = 0;            // slab
        this.filter = 'all';     // part type in the bin
        this.selPart = null;     // uid
        this.newParts = new Set();
        this.talkShown = null;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it
        // when it lifts. Keyboard clicks have detail 0 and always count.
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

        const sfx = $('set-sfx'), music = $('set-music'), voice = $('set-voice'), touch = $('set-touch'), speed = $('set-speed');
        sfx.value = settings.sfx; music.value = settings.music; voice.value = settings.voice; touch.value = settings.touch; speed.value = String(settings.speed);
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, voice: +voice.value, touch: touch.value, speed: +speed.value });
            onSettings(settings);
        };
        for (const el of [sfx, music, voice, touch, speed]) el.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        // ---- lab panel wiring (event delegation: the panel is re-rendered often)
        $('slab-tabs').addEventListener('click', (e) => {
            const b = e.target.closest('[data-slab]');
            if (b) this.pickSlab(+b.dataset.slab);
        });
        $('slots').addEventListener('click', (e) => {
            const b = e.target.closest('[data-slot]');
            if (!b || !this.G) return;
            audio.ui('click');
            const t = b.dataset.slot;
            this.filter = t;
            const uid = this.G.mons[this.sel].slots[t];
            this.selPart = uid ?? null;
            this.render(this.G);
        });
        $('filters').addEventListener('click', (e) => {
            const b = e.target.closest('[data-f]');
            if (!b) return;
            audio.ui('click');
            this.filter = b.dataset.f;
            this.render(this.G);
        });
        $('bin').addEventListener('click', (e) => {
            const b = e.target.closest('[data-uid]');
            if (!b) return;
            audio.ui('click');
            const uid = +b.dataset.uid;
            this.newParts.delete(uid);
            // a second tap on the selected part stitches it straight on
            if (this.selPart === uid && this.G) {
                const p = this.G.parts[uid];
                if (p && this.G.mons[this.sel].slots[p.type] !== uid) { this.send({ t: 'equip', m: this.sel, slot: p.type, uid }); return; }
            }
            this.selPart = uid;
            this.render(this.G);
        });
        $('card').addEventListener('click', (e) => {
            const b = e.target.closest('[data-do]');
            if (!b || !this.G) return;
            const p = this.G.parts[this.selPart];
            if (!p) return;
            const d = b.dataset.do;
            if (d === 'close') { this.audio.ui('close'); this.selPart = null; this.render(this.G); }
            else if (d === 'equip') this.send({ t: 'equip', m: this.sel, slot: p.type, uid: p.uid });
            else if (d === 'unequip') this.send({ t: 'unequip', m: this.sel, slot: p.type });
            else if (d === 'level') this.send({ t: 'level', uid: p.uid });
            else if (d === 'scrap') { this.send({ t: 'scrap', uid: p.uid }); this.selPart = null; this.render(this.G); }
        });
        $('btn-go').addEventListener('click', () => { audio.ui('open'); this.openMap(); });
        $('hud-quest').addEventListener('click', () => {
            const q = this.G && activeQuest(this.G);
            if (q) this.toast(q.text);
        });
        $('areas').addEventListener('click', (e) => {
            const b = e.target.closest('[data-area]');
            if (!b || b.disabled) return;
            audio.ui('click');
            this.closeScreen('map');
            this.send({ t: 'send', area: +b.dataset.area });
        });
        $('talk').addEventListener('click', () => this.advanceTalk());
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // a screen opened from another stacks above it
        this.stack.forEach((s, i) => { $(s).style.zIndex = 50 + i; });
        this.focusFirst(id);
        this.syncTalk();
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
        this.syncTalk();
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }

    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.getClientRects().length); }
    focusFirst(id) { this.buttons(id)[0]?.focus({ preventScroll: true }); }
    /** Arrow keys move focus through the top screen's controls; Enter is the browser's own click. */
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    // ------------------------------------------------------------------ modes
    /** lab | battle | result | off (title) */
    setMode(mode) {
        this.mode = mode;
        this.view.full = mode === 'off';
        document.body.classList.toggle('battle', mode === 'battle' || mode === 'result');
        $('hud').hidden = mode === 'off';
        $('lab').hidden = mode !== 'lab';
        $('btn-go').hidden = mode !== 'lab';
        $('hud-fight').hidden = mode !== 'battle';
        this.setTouch(this.touchOn);
        this.syncTalk();
    }
    setTouch(on) {
        this.touchOn = on;
        // the battle buttons show in every battle: on a desktop they are the mouse's way to ZAP!
        $('touch').hidden = this.mode !== 'battle';
        $('btn-retreat').hidden = this.mode !== 'battle';
    }

    pickSlab(i) {
        if (i < 0 || i > 2) return;
        this.audio.ui('click');
        this.sel = i;
        this.view.sel = i;
        this.selPart = null;
        if (this.G) this.render(this.G);
    }

    // ------------------------------------------------------------------ HUD
    hud(G) {
        $('hud-goo-n').textContent = Math.floor(G.goo);
        const q = activeQuest(G);
        $('hud-quest').classList.toggle('done', !q);
        $('hud-quest-name').textContent = q ? q.name : 'All quests done!';
        $('hud-quest-text').textContent = q ? q.text : 'Storm the castle again under a bigger moon.';
        if (G.mode === 'battle' && G.battle) {
            const B = G.battle;
            $('hud-fight').textContent = `${AREAS[B.area].name} · ${Math.min(B.fight + 1, BATTLE.fights)}/${BATTLE.fights}`;
            const f = B.zapCd > 0 ? Math.round((B.zapCd / BATTLE.zapCooldown) * 100) : 0;
            const btn = $('btn-a');
            btn.style.setProperty('--cd', f + '%');
            btn.classList.toggle('cooling', f > 0);
        }
    }

    toast(text) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.textContent = text;
        $('toasts').appendChild(el);
        setTimeout(() => el.remove(), 2500);
    }

    // ------------------------------------------------------------------ the lab panel
    render(G) {
        this.G = G;
        if (!G) return;
        this.hud(G);
        // tabs
        $('slab-tabs').innerHTML = G.mons.map((m, i) => {
            const ready = isReady(G, m);
            const name = monParts(G, m).length ? monName(G, m) : 'Empty slab';
            return `<button class="tab${i === this.sel ? ' on' : ''}" data-slab="${i}" role="tab" aria-selected="${i === this.sel}">${esc(name)}<span class="ready">${ready ? (i === 0 ? '⚔️ front' : '⚔️ ready') : '💤 not ready'}</span></button>`;
        }).join('');
        // stats
        const mon = G.mons[this.sel];
        const parts = monParts(G, mon);
        if (parts.length) {
            const s = monStats(G, mon);
            const traits = Object.entries(s.traits).map(([t, tier]) => {
                const fam = Object.values(FAMILIES).find((f) => f.trait === t);
                return `<span class="trait" title="${esc(fam.traitText)}">${esc(fam.traitName)} ${'★'.repeat(tier)}</span>`;
            }).join('');
            $('mon-stats').innerHTML = `<span>Power <b>${s.power}</b></span><span>❤️ <b>${Math.round(s.hp)}</b></span><span>👊 <b>${fmt(s.atk)}</b></span><span>🛡️ <b>${fmt(s.def)}</b></span><span>💨 <b>${s.aps.toFixed(2)}</b>/s</span>${traits}`
                + (isReady(G, mon) ? '' : ' <span class="trait">needs a head and a torso</span>');
        } else $('mon-stats').innerHTML = '<span>An empty slab. Tap a slot below, then a part, to start stitching.</span>';
        // slots
        $('slots').innerHTML = PART_TYPES.map((t) => {
            const uid = mon.slots[t];
            const p = uid != null ? G.parts[uid] : null;
            const on = this.filter === t ? ' on' : '';
            if (!p) return `<button class="slot${on}" data-slot="${t}" aria-label="${TYPE_INFO[t].name} slot: empty"><span>${TYPE_INFO[t].icon}</span><span class="lbl">${TYPE_INFO[t].name}</span></button>`;
            return `<button class="slot full${on}" data-slot="${t}" aria-label="${TYPE_INFO[t].name}: ${esc(partName(p))} level ${p.lvl}"><img alt="" src="${partIcon(p.fam, p.type)}"><span class="lv">${p.lvl}</span><span class="lbl">${TYPE_INFO[t].name}</span></button>`;
        }).join('');
        // filters
        const counts = {};
        for (const p of Object.values(G.parts)) counts[p.type] = (counts[p.type] || 0) + 1;
        $('filters').innerHTML = [['all', 'All'], ...PART_TYPES.map((t) => [t, TYPE_INFO[t].name])].map(([f, n]) =>
            `<button data-f="${f}" class="${this.filter === f ? 'on' : ''}">${n}${f === 'all' ? '' : ` ${counts[f] || 0}`}</button>`).join('');
        // the bin: this slot's type first, best first
        let list = Object.values(G.parts);
        if (this.filter !== 'all') list = list.filter((p) => p.type === this.filter);
        list.sort((a, b) => (PART_TYPES.indexOf(a.type) - PART_TYPES.indexOf(b.type)) || (b.lvl - a.lvl) || a.fam.localeCompare(b.fam) || a.uid - b.uid);
        $('bin').innerHTML = list.length ? list.map((p) => {
            const w = wornBy(G, p.uid);
            const cls = ['part', p.uid === this.selPart ? 'on' : '', w ? 'worn' : '', this.newParts.has(p.uid) ? 'new' : ''].join(' ');
            return `<button class="${cls}" data-uid="${p.uid}" aria-label="${esc(partName(p))} level ${p.lvl}${w ? ', stitched on' : ''}"><img alt="" src="${partIcon(p.fam, p.type)}"><span class="lv">${p.lvl}</span><span class="fam">${esc(FAMILIES[p.fam].name)}</span></button>`;
        }).join('') : `<div class="empty">No ${this.filter === 'all' ? '' : TYPE_INFO[this.filter].name.toLowerCase() + ' '}parts yet. Go on an expedition and harvest some!</div>`;
        this.renderCard(G);
        $('btn-go').disabled = false;
    }

    renderCard(G) {
        const p = this.selPart != null ? G.parts[this.selPart] : null;
        const card = $('card');
        $('lab').classList.toggle('has-card', !!p);
        if (!p) { card.hidden = true; return; }
        card.hidden = false;
        const s = partStats(p);
        const w = wornBy(G, p.uid);
        const here = w && w.m === this.sel;
        const cost = levelCost(p.lvl);
        const maxed = p.lvl >= MAX_LEVEL;
        // what stitching it on would change on this slab
        const mon = G.mons[this.sel];
        const now = statsFor(monParts(G, mon));
        const trial = { ...mon.slots, [p.type]: p.uid };
        const then = statsFor(Object.values(trial).map((u) => G.parts[u]).filter(Boolean));
        const dPow = then.power - now.power;
        const F = FAMILIES[p.fam];
        const statBits = [s.hp && `❤️ ${fmt(s.hp)}`, s.atk && `👊 ${fmt(s.atk)}`, s.def && `🛡️ ${fmt(s.def)}`, s.spd && `💨 +${Math.round(s.spd * 100)}%`, s.dodge && `👻 ${Math.round(s.dodge * 100)}%`].filter(Boolean).join(' · ');
        card.innerHTML = `<button class="c-close" data-do="close" aria-label="Close the part card">✕</button><img alt="" src="${partIcon(p.fam, p.type)}">
            <div class="c-name">${esc(partName(p))} <small>Lv ${p.lvl}</small></div>
            <div class="c-stats">${statBits}<br>${esc(F.traitName)}: ${esc(F.traitText)}${!here && dPow ? ` <b style="color:${dPow > 0 ? '#9dffb0' : '#ff8aa0'}">${dPow > 0 ? '+' : ''}${dPow} power</b>` : ''}${w && !here ? ' <i>(on another slab)</i>' : ''}</div>
            <div class="c-acts">
                ${here ? '<button class="btn" data-do="unequip">Unstitch</button>' : '<button class="btn primary" data-do="equip">🧵 Stitch on</button>'}
                <button class="btn" data-do="level" ${maxed || G.goo < cost ? 'disabled' : ''}>${maxed ? 'Max level' : `⬆ Lv ${p.lvl + 1} · ${cost} 🧪`}</button>
                <button class="btn" data-do="scrap" ${w ? 'disabled' : ''}>♻ +${LAB.scrapGoo * p.lvl}</button>
            </div>`;
    }

    // ------------------------------------------------------------------ expedition map
    openMap() {
        const G = this.G;
        if (!G) return;
        const n = readyCount(G);
        $('map-squad').textContent = n ? `${n} monster${n > 1 ? 's' : ''} ready to go. Each trip is three fights; the last is the champion.` : 'No monster can fight yet: each needs a head and a torso.';
        $('areas').innerHTML = AREAS.map((A, i) => {
            const open = i < G.unlocked;
            const cleared = G.cleared[A.id] || 0;
            const next = open && !cleared;
            const fams = A.fams.map((f) => FAMILIES[f].name).join(', ');
            return `<div class="area${open ? '' : ' locked'}${next ? ' next' : ''}">
                <div class="a-name">${open ? '' : '🔒 '}${esc(A.name)}${cleared ? ` <span title="cleared">✅${cleared > 1 ? '×' + cleared : ''}</span>` : ''}</div>
                <div class="a-info">${open ? `Level ${areaLevel(G, i)} · ${esc(fams)} · champion: ${esc(A.champName)}` : 'Beat the champion before it to open'}</div>
                <button class="btn ${next ? 'primary' : ''}" data-area="${i}" ${open && n ? '' : 'disabled'}>${open ? 'Go!' : '🔒'}</button>
            </div>`;
        }).join('');
        this.openScreen('map');
    }

    // ------------------------------------------------------------------ results
    showResult(G) {
        const r = G.result;
        if (!r) return;
        const A = AREAS[r.area];
        $('result-head').textContent = r.outcome === 'won' ? (A.boss ? 'VICTORY!' : `${A.name}: cleared!`) : r.outcome === 'lost' ? 'Pooped out!' : 'Strategic retreat!';
        $('result-text').textContent = `${r.fightsWon} of ${BATTLE.fights} fights won · +${r.goo} goo · ${r.harvested.length} part${r.harvested.length === 1 ? '' : 's'} harvested.`;
        for (const uid of r.harvested) this.newParts.add(uid);
        $('result-parts').innerHTML = r.harvested.map((uid) => {
            const p = G.parts[uid];
            return p ? `<div class="part new"><img alt="" src="${partIcon(p.fam, p.type)}"><span class="lv">${p.lvl}</span><span class="fam">${esc(partName(p))}</span></div>` : '';
        }).join('');
        this.openScreen('result');
    }

    // ------------------------------------------------------------------ talk
    /** Show the first queued line when nothing else is in the way. */
    syncTalk() {
        const G = this.G;
        const line = G && G.talk[0];
        const show = !!line && this.mode !== 'off' && this.mode !== 'battle' && !this.anyScreen();
        $('talk').hidden = !show;
        if (!show || this.talkShown === line) return;
        this.talkShown = line;
        $('talk-name').textContent = WHO[line.who] + (line.quest ? ` · quest done: ${line.quest} (+${line.goo} goo)` : '');
        $('talk-text').textContent = line.text;
        const c = $('talk-face'), g = c.getContext('2d');
        g.clearRect(0, 0, c.width, c.height);
        g.drawImage(portrait(line.who, line.mood || 'happy', 160, 160), 0, 0);
        this.audio.talk?.(line);
    }
    talking() { return !$('talk').hidden; }
    advanceTalk() {
        if (!this.talking()) return false;
        this.audio.ui('click');
        this.talkShown = null;
        this.send({ t: 'talk' });
        return true;
    }
}

export { TRAIT };
