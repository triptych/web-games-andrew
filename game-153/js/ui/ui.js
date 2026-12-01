// The DOM layer: screens, the HUD, the ability bar, the panel and its layout, toasts and captions.
// Reads the sim; never changes it (commands go back through onCmd).

import { VERSION, WAVE } from '../config.js';
import { S, planetOf, sectorOf } from '../sim/stats.js';
import { ABILITIES } from '../sim/data/skills.js';
import { AB_CD, xpNeed } from '../sim/combat.js';
import { bossFor } from '../sim/game.js';
import { BOSS_BY_ID } from '../sim/data/planets.js';
import { PROTOCOLS, RESEARCH } from '../sim/data/upgrades.js';
import { Panels } from './panels.js';
import { initTips } from './tips.js';
import { SKILL_BY_ID, BRANCHES } from '../sim/data/skills.js';
import { PLANETS } from '../sim/data/planets.js';

const ENEMY_BY_ID = Object.fromEntries(PLANETS.flatMap((p) => p.enemies).map((e) => [e.id, e]));
// what a trait means for the player, and how to answer it
const TRAIT_TEXT = {
    armor: '<em>Armoured:</em> small hits barely scratch it; crits, the Railgun and Orbital Strike break through.',
    regen: '<em>Regenerates:</em> burst it down before it mends.',
    fast: '<em>Fast:</em> it reaches the probe quickly.',
    ranged: '<em>Ranged:</em> it stops and shoots the probe over your front line.',
    split: '<em>Splits</em> into two when it bursts.',
    shield: '<em>Shielded:</em> energy attacks break shields twice as fast.',
    flier: '<em>Flier:</em> melee units can\'t reach it.',
    hack: '<em>Hacker:</em> silences a defender for a few seconds.',
    heal: '<em>Healer:</em> mends the creatures around it.',
};
import { fmt, fmtTime } from '../fmt.js';

const $ = (id) => document.getElementById(id);
const TAB_KEYS = { KeyQ: 'core', KeyW: 'skills', KeyE: 'units', KeyR: 'lab', KeyT: 'legacy', KeyY: 'planet', KeyU: 'awards' };

export class UI {
    constructor({ audio, sprites, settings, onSettings, onDeleteSave, onCmd, onExport, onImport }) {
        this.audio = audio;
        this.sprites = sprites;
        this.settings = settings;
        this.onCmd = onCmd;
        this.stack = [];
        this.lastHud = 0;
        this.collapsed = false;
        $('version').textContent = 'v' + VERSION;
        this.panels = new Panels($('panel-body'), sprites, onCmd, (tab, o) => this.goto(tab, o));
        this.tips = initTips();

        // A press that began outside a screen (the finger that opened it) must not click inside it when it lifts.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest?.('.screen') || null; }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });

        for (const t of document.querySelectorAll('.tab')) t.addEventListener('click', () => { audio.ui('click'); this.setTab(t.dataset.tab); });
        $('panel-handle').addEventListener('click', () => { this.collapsed = !this.collapsed; this.layout(true); });
        this.setTab('core');

        // settings
        const ids = ['sfx', 'music', 'voice'];
        for (const k of ids) { const el = $('set-' + k); el.value = settings[k]; el.addEventListener('input', () => { settings[k] = +el.value; onSettings(settings); }); }
        for (const k of ['numbers', 'shake', 'calm']) { const el = $('set-' + k); el.checked = !!settings[k]; el.addEventListener('change', () => { settings[k] = el.checked; onSettings(settings); }); }
        $('set-delete').addEventListener('click', () => this.confirm('Delete your saved game?', 'Every planet, defender, core and research level will be gone. This cannot be undone.', () => { onDeleteSave(); this.toast('Saved game deleted.'); }));
        $('set-export').addEventListener('click', () => onExport());
        $('set-import').addEventListener('click', () => onImport());

        this.buildAbilities();
        // the logo's pixel font (Silkscreen) is far wider than the fallback: measure once it loads and shrink to fit
        this.fitLogo();
        document.fonts?.ready?.then(() => this.fitLogo());
        window.addEventListener('resize', () => this.fitLogo());
        const fit = () => this.layout();
        window.addEventListener('resize', fit);
        window.visualViewport?.addEventListener('resize', fit);
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        const el = $(id);
        el.hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // a screen opened from another stacks on top of it
        this.stack.forEach((s, i) => { $(s).style.zIndex = 50 + i; });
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
    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && b.getClientRects().length); }
    focusFirst(id) { this.buttons(id)[0]?.focus({ preventScroll: true }); }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    confirm(title, text, go) {
        $('confirm-title').textContent = title;
        $('confirm-text').textContent = text;
        const btn = $('confirm-go');
        const fresh = btn.cloneNode(true);
        btn.replaceWith(fresh);
        fresh.addEventListener('click', () => { this.closeScreen('confirm'); go(); });
        this.openScreen('confirm');
    }

    fitLogo() {
        const el = document.querySelector('#title .logo');
        if (!el || !el.clientWidth) return;
        el.style.fontSize = '';
        let size = parseFloat(getComputedStyle(el).fontSize);
        while (el.scrollWidth > el.clientWidth && size > 16) { size -= 1; el.style.fontSize = size + 'px'; }
    }

    // ------------------------------------------------------------------ layout
    /** Panel on the right when there is room, along the bottom on a portrait phone. Tells the view what is left. */
    layout(force = false) {
        const vv = window.visualViewport;
        const W = Math.round(vv ? vv.width : innerWidth), H = Math.round(vv ? vv.height : innerHeight);
        const playing = !$('panel').hidden;
        const side = W >= 700 || W > H * 1.15;
        const body = document.body;
        body.classList.toggle('lay-side', side);
        body.classList.toggle('lay-bottom', !side);
        body.classList.toggle('collapsed', !side && this.collapsed);
        let pw = 0, ph = 0;
        if (playing) {
            if (side) pw = W >= 1100 ? 420 : W >= 860 ? 370 : Math.round(Math.min(380, W * 0.46));
            else ph = this.collapsed ? 92 : Math.round(Math.max(250, H * 0.45));
        }
        const key = [W, H, pw, ph].join();
        if (key === this.layoutKey && !force) return;
        this.layoutKey = key;
        document.documentElement.style.setProperty('--pw', pw + 'px');
        document.documentElement.style.setProperty('--ph', ph + 'px');
        const hudH = playing ? ($('hud').getBoundingClientRect().bottom || 60) + 4 : 0;
        const area = { x: 0, y: hudH, w: W - pw, h: H - ph - hudH - (playing ? 70 : 0) };
        if (!playing) Object.assign(area, { x: 0, y: 0, w: W, h: H });
        this.area = area;
        this.onArea?.(area);
        const ab = $('abilities');
        ab.style.left = `${Math.max(8, area.x + 8)}px`;
        ab.style.top = `${area.y + area.h + 6}px`;
        const intel = $('intel');
        intel.style.left = `${area.x + 8}px`;
        intel.style.top = `${area.y + 8}px`;
        const cap = $('caption');
        cap.style.left = `${area.x + area.w / 2}px`;
        cap.style.top = `${area.y + 8}px`;
        cap.style.maxWidth = `${Math.max(200, area.w - 24)}px`;
    }

    setTab(t) {
        this.tab = t;
        for (const b of document.querySelectorAll('.tab')) b.setAttribute('aria-selected', String(b.dataset.tab === t));
        this.panels.setTab(t);
        if (this.collapsed) { this.collapsed = false; this.layout(true); }
    }
    /** Open a tab and highlight one card in it (the drone cap line's links). */
    goto(tab, { branch, focus } = {}) {
        this.audio.ui('click');
        if (branch) this.panels.branch = branch;
        this.panels.focus = focus || null;
        this.setTab(tab);
    }
    tabKey(code) { if (TAB_KEYS[code]) { this.setTab(TAB_KEYS[code]); return true; } return false; }

    showPlay(on) {
        $('hud').hidden = !on;
        $('panel').hidden = !on;
        $('abilities').hidden = !on;
        this.layout(true);
        requestAnimationFrame(() => this.layout(true));
    }

    // ------------------------------------------------------------------ abilities
    buildAbilities() {
        const bar = $('abilities');
        this.abBtns = {};
        for (const a of ABILITIES) {
            const b = document.createElement('button');
            b.className = 'ab locked';
            b.setAttribute('aria-label', a.name);
            b.dataset.tip = `${a.name} (key ${a.key})`;
            b.innerHTML = `<i class="ico"></i><span class="key">${a.key}</span><div class="cd"></div><span class="t"></span>`;
            // finger-down, not click: a click waits for the lift and feels late
            b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onCmd({ t: 'cast', id: a.id }); });
            b.addEventListener('click', (e) => { if (e.detail === 0) this.onCmd({ t: 'cast', id: a.id }); });
            bar.append(b);
            this.abBtns[a.id] = b;
        }
    }

    // ------------------------------------------------------------------ per frame
    frame(G) {
        const now = performance.now();
        // abilities every frame (cooldown sweep), the rest a few times a second
        const s = S(G);
        for (const a of ABILITIES) {
            const b = this.abBtns[a.id];
            if (!b._icon && this.sprites.icons) { b.querySelector('.ico').style.backgroundImage = `url(${this.sprites.iconURL(a.icon)})`; b._icon = 1; }
            const has = !!s.ab[a.id], cd = G.ab[a.id];
            b.classList.toggle('locked', !has);
            if (b._has !== has) {
                b._has = has;
                const k = SKILL_BY_ID[a.skill], B = BRANCHES.find((x) => x.id === k.branch);
                b.dataset.tip = has ? `${a.name} (key ${a.key}): ${k.desc.replace(/^Ability: /, '')} Recharges in ${a.cd} s.`
                    : `${a.name}: locked. Learn it in Skills › ${B.name}${k.req ? ` (after ${SKILL_BY_ID[k.req].name})` : ''}.`;
            }
            b.classList.toggle('ready', has && cd <= 0);
            b.classList.toggle('auto', !!(G.legacy.L_autocast && G.auto.cast));
            b.querySelector('.cd').style.height = `${has ? Math.min(100, (cd / AB_CD[a.id]) * 100) : 0}%`;
            const t = has && cd > 0 ? Math.ceil(cd) : '';
            if (b._t !== t) { b.querySelector('.t').textContent = t; b._t = t; }
        }
        if (now - this.lastHud < 200) return;
        this.lastHud = now;
        const P = planetOf(G), sec = sectorOf(G);
        $('r-nan').textContent = fmt(G.nanites);
        $('r-rate').textContent = G.rate.n > 0 ? `+${fmt(G.rate.n)}/s` : '';
        $('r-data').textContent = fmt(G.data);
        $('r-cores').textContent = fmt(G.cores);
        $('chip-cores').hidden = !G.cores && !G.life.launches;
        $('planet-name').textContent = P.name + (sec ? ` · S${sec + 1}` : '');
        const boss = bossFor(G, G.wave);
        $('wave').textContent = `Wave ${G.wave}${boss ? (boss.tier === 2 ? ' · WARDEN' : ' · BOSS') : ''}${G.taken ? ' ✓' : ''}`;
        const wall = $('wall');
        wall.hidden = !G.wall;
        if (G.wall) wall.textContent = `wall ${G.wall}`;
        $('farm').hidden = G.advance;
        $('hp-bar').style.width = `${Math.max(0, Math.min(100, (G.probe.hp / s.maxHp) * 100))}%`;
        $('hp-text').textContent = `${fmt(Math.max(0, G.probe.hp))} / ${fmt(s.maxHp)}`;
        $('xp-bar').style.width = `${Math.min(100, (G.xp / xpNeed(G.level)) * 100)}%`;
        $('lvl-text').textContent = `Lv ${G.level}${G.sp ? ` · ${G.sp} SP` : ''}`;
        const dots = this.panels.dots(G);
        for (const t of document.querySelectorAll('.tab')) t.querySelector('.dot').hidden = !dots[t.dataset.tab];
        for (const el of document.querySelectorAll('[data-icon]')) if (!el._set && this.sprites.icons) { el.style.backgroundImage = `url(${this.sprites.iconURL(+el.dataset.icon)})`; el._set = 1; }
        if (!$('panel').hidden && !this.collapsed) this.panels.render(G);
        this.layout();
    }

    // ------------------------------------------------------------------ messages
    toast(text, { img = '', big = false } = {}) {
        const el = document.createElement('div');
        el.className = 'toast' + (big ? ' big' : '');
        if (img) { const i = document.createElement('img'); i.src = img; i.alt = ''; el.append(i); }
        el.append(document.createTextNode(text));
        const box = $('toasts');
        box.append(el);
        while (box.children.length > 3) box.firstChild.remove();
        setTimeout(() => el.remove(), 3300);
    }
    caption(text) {
        const el = $('caption');
        el.textContent = text;
        el.hidden = false;
        clearTimeout(this.capT);
        this.capT = setTimeout(() => { el.hidden = true; }, 3800);
    }

    onEvents(G, events) {
        for (const e of events) {
            if (e.type === 'assimilate') { const b = BOSS_BY_ID[e.id]; this.toast(`${b.name} assimilated! It now defends you.`, { img: this.sprites.spriteURL(e.id), big: true }); }
            else if (e.type === 'takeover') this.toast(`Takeover of ${planetOf(G).name} complete! Launch when ready (World tab).`, { big: true });
            else if (e.type === 'newenemy') this.intel(G, e);
            else if (e.type === 'protocol') { const p = PROTOCOLS.find((x) => x.id === e.id); this.toast(`Achievement unlocked: ${p.name} (+2%)`, { img: this.sprites.iconURL(p.icon ?? 38), big: true }); }
            else if (e.type === 'research') { const r = RESEARCH.find((x) => x.id === e.id); this.toast(`Research done: ${r.name} ${e.lvl}`, { img: this.sprites.iconURL(r.icon) }); }
            else if (e.type === 'down') this.toast(`Time rewound to wave ${G.wave}. Upgrade, then push past wave ${G.wall}!`, { big: true });
            else if (e.type === 'wallbroken') this.toast(`Wall broken! You pushed past wave ${e.wave}. 💪`, { big: true });
            else if (e.type === 'adapt') this.toast(`The swarm adapts: it now resists ${e.to} damage.`);
            else if (e.type === 'launch') this.toast(`A new seed lands on ${planetOf(G).name}. +${e.cores} cores.`, { big: true });
        }
    }

    /** A new creature (or any boss): its sprite, health, damage and what its traits mean. Tap to dismiss. */
    intel(G, e) {
        const box = $('intel');
        const def = BOSS_BY_ID[e.kind] || ENEMY_BY_ID[e.kind];
        if (!def) return;
        const card = document.createElement('div');
        card.className = 'intel' + (e.boss === 2 ? ' warden' : e.boss ? ' boss' : '');
        const img = document.createElement('img');
        img.src = this.sprites.spriteURL(e.kind); img.alt = '';
        const kick = document.createElement('div');
        kick.className = 'kick';
        kick.textContent = e.boss === 2 ? 'THE WARDEN APPROACHES' : e.boss ? 'BOSS INCOMING' : 'NEW CREATURE SIGHTED';
        const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = def.name;
        const nums = document.createElement('div'); nums.className = 'nums';
        const shots = Math.max(1, Math.ceil(e.hp / Math.max(1e-9, S(G).dmg)));
        nums.innerHTML = `<span class="hp">♥ <b>${fmt(e.hp)}</b></span><span class="dmg">⚔ <b>${fmt(e.dps)}</b>/s</span>${e.shield ? `<span class="sh">◈ <b>${fmt(e.shield)}</b></span>` : ''}`;
        const tr = document.createElement('div'); tr.className = 'traits';
        const lines = (e.traits || []).map((t) => TRAIT_TEXT[t]).filter(Boolean);
        if (e.boss) lines.push(BOSS_BY_ID[e.kind].ability ? `<em>Beat it to assimilate it:</em> ${BOSS_BY_ID[e.kind].ability}` : '');
        tr.innerHTML = `About ${fmt(shots)} probe shot${shots === 1 ? '' : 's'} to destroy.${lines.length ? ' ' + lines.join(' ') : ''}`;
        card.append(img, kick, nm, nums, tr);
        const close = () => { card.classList.add('out'); setTimeout(() => card.remove(), 320); };
        card.addEventListener('click', close);
        box.append(card);
        while (box.children.length > 3) box.firstChild.remove();
        setTimeout(close, e.boss ? 8000 : 6500);
    }

    showAway(sum) {
        const b = $('away-body');
        b.textContent = '';
        const row = (icon, label, val) => {
            const d = document.createElement('div');
            d.className = 'gain';
            const i = document.createElement('i'); i.className = 'ico'; i.style.backgroundImage = `url(${this.sprites.iconURL(icon)})`;
            const v = document.createElement('b'); v.textContent = val;
            d.append(i, v, document.createTextNode(' ' + label));
            b.append(d);
        };
        const p = document.createElement('p');
        p.className = 'dim';
        p.textContent = `You were gone ${fmtTime(sum.seconds)}${sum.paid < sum.seconds ? ` (paid up to ${fmtTime(sum.paid)}; Cryo Sleep research stretches that)` : ''}. Your probe kept working.`;
        b.append(p);
        row(32, 'nanites', '+' + fmt(sum.nanites));
        if (sum.data >= 0.5) row(33, 'data', '+' + fmt(sum.data));
        if (sum.levels) row(17, 'probe levels', '+' + sum.levels);
        for (const id of sum.research) { const r = RESEARCH.find((x) => x.id === id); row(r.icon, 'research finished', r.name); }
        this.openScreen('away');
    }

    showLaunch(G, cores, go) {
        const b = $('launch-body');
        b.innerHTML = '';
        const P = planetOf(G);
        const lines = [
            `${P.name} is yours. A baby probe can launch to the next world.`,
            `You keep: every assimilated defender (with its levels and tree), data, research, legacy and protocols. You gain ${cores} cores.`,
            'You start over: nanites, core upgrades, drones, probe level and the skill tree. The new seed lands stronger, but the new world is tougher.',
        ];
        for (const t of lines) { const p = document.createElement('p'); p.textContent = t; p.style.fontSize = '14px'; b.append(p); }
        const btn = $('launch-go');
        const fresh = btn.cloneNode(true);
        btn.replaceWith(fresh);
        fresh.addEventListener('click', () => { this.closeScreen('launch'); go(); });
        this.openScreen('launch');
    }
}

export { WAVE };
