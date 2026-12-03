// The DOM layer: screens, the HUD, toasts, hints, settings and the touch deck. Reads the sim; changes it only
// through the act() it is handed (which main.js routes to the sim).

import { VERSION, TIME, levelXp } from '../config.js';
import { clockText, trialStatus, spellOn, world, placeName, countItem, absTime } from '../sim/game.js';
import { ITEMS, SPELLS } from '../sim/data/items.js';
import { FRIENDS } from '../sim/data/friends.js';
import { RANKS, HINTS } from '../sim/data/story.js';
import { icon, stars, esc } from './icons.js';

const $ = (id) => document.getElementById(id);
const WEATHER_ICON = { clear: '☀', cloudy: '⛅', mist: '🌫', rain: '🌧' };
const SPELL_ICON = { glowlight: '🕯', featherstep: '🪶', seeker: '👁', tidecall: '🌊', starlamp: '✨' };

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave }) {
        this.audio = audio;
        this.settings = settings;
        this.stack = [];
        this.touchOn = false;
        $('version').textContent = 'v' + VERSION;
        this.downIn = null;
        // a screen ignores the click from a press that began outside it
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });
        const ids = { sfx: 'set-sfx', music: 'set-music', voice: 'set-voice', quality: 'set-quality', cam: 'set-cam', touch: 'set-touch', guide: 'set-guide' };
        for (const [k, id] of Object.entries(ids)) $(id).value = settings[k];
        const changed = () => {
            for (const [k, id] of Object.entries(ids)) settings[k] = $(id).type === 'range' ? +$(id).value : $(id).value;
            onSettings(settings);
        };
        for (const id of Object.values(ids)) $(id).addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });
        this.hudCache = {};
        this.hintT = 0;
        this.hintText = '';
        this.onClose = {};
    }

    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // screens share a z-index, so page order would decide: Settings opened from Pause hid under it
        this.stack.forEach((s, i) => { $(s).style.zIndex = String(50 + i); });
        this.focusFirst(id);
    }
    closeScreen(id) {
        if (!this.stack.includes(id)) return;
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
        const cb = this.onClose[id];
        if (cb) { delete this.onClose[id]; cb(); }
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(id) { return [...$(id).querySelectorAll('button, select, input, [tabindex="0"]')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) {
        const list = this.buttons(id);
        (list.find((b) => b.classList.contains('primary') && !b.hasAttribute('data-close')) || list[0])?.focus({ preventScroll: true });
    }
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }
    showHud(on) { $('hud').hidden = !on; this.setTouch(this.touchOn, on); }
    setTouch(on, playing = !$('hud').hidden) {
        this.touchOn = on;
        $('touch').hidden = !(on && playing);
        document.body.classList.toggle('touch', on);
        $('prompt-key').textContent = on ? '✋' : 'Space';
    }
    toast(html, cls = '') {
        const el = document.createElement('div');
        el.className = 'toast ' + cls;
        el.innerHTML = html;
        const box = $('toasts');
        box.appendChild(el);
        while (box.children.length > 4) box.firstChild.remove();
        setTimeout(() => el.remove(), 3000);
    }
    fade(on) { $('fade').classList.toggle('on', on); }

    // ------------------------------------------------------------------ HUD
    set(id, html) { if (this.hudCache[id] !== html) { this.hudCache[id] = html; $(id).innerHTML = html; } }
    hud(G, dt, goal = null) {
        const W = world(G);
        this.set('hud-time', clockText(G.clock));
        this.set('hud-day', `Day ${G.day}`);
        this.set('hud-weather', WEATHER_ICON[G.weather] || '☀');
        const clock = $('hud-clock');
        clock.classList.toggle('late', G.clock >= 22 * 60 && G.clock < TIME.sleepy);
        clock.classList.toggle('sleepy', G.clock >= TIME.sleepy);
        this.set('hud-place', esc(placeName(W, G.zone, G.player.x, G.player.z)));
        this.set('hud-silver', `◈ <b>${G.silver}</b>`);
        const lo = levelXp(G.level), hi = levelXp(G.level + 1);
        this.set('hud-level', `<b>Lv ${G.level}</b><i><s style="width:${G.level >= 20 ? 100 : Math.round(((G.xp - lo) / (hi - lo)) * 100)}%"></s></i>`);
        // the tracker: the trial, then today's errands
        const st = trialStatus(G);
        let tr = '';
        if (st) {
            const left = st.goals.filter((g) => !g.done);
            tr += `<b>${st.rank.name} trial</b>${st.ready ? ' <span class="ok">ready! Talk to Master Orrin</span>' : ''}<br>`;
            tr += left.slice(0, 2).map((g) => esc(g.text)).join('<br>');
            if (left.length > 2) tr += `<br><span class="dim">+${left.length - 2} more</span>`;
        } else tr += '<b>Magus of Hazelmoor</b>';
        const open = G.board.filter((p) => !p.done);
        if (open.length) tr += `<br><b>Errands</b> ${open.map((p) => `${icon(p.item, 'xs')}${p.n > 1 ? '×' + p.n : ''}`).join(' ')}`;
        const ready = Object.entries(G.devices).filter(([, d]) => d && absTime(G) >= d.ready).map(([k]) => k);
        if (ready.length) tr += `<br><span class="ok">The ${ready.join(' and ')} ${ready.length > 1 ? 'are' : 'is'} ready</span>`;
        this.set('hud-track', tr);
        // the guide: where the gold arrow points, and a tap to walk there
        const gl = $('hud-goal');
        gl.hidden = !goal;
        if (goal) {
            const d = Math.round(Math.hypot(goal.x - G.player.x, goal.z - G.player.z));
            this.set('hud-goal', `<span><span class="go" aria-hidden="true">➜</span> ${esc(goal.text)} <span class="dim">${d > 3 ? `· ${d} m` : '· here'}</span></span>`);
            gl.title = `${goal.why}: tap to walk there (G)`;
        }
        this.set('hud-spells', Object.keys(SPELL_ICON).filter((s) => spellOn(G, s)).map((s) => `<span title="${SPELLS[s].name}">${SPELL_ICON[s]} ${SPELLS[s].name}</span>`).join(''));
        // the prompt
        const near = G.near;
        $('prompt').hidden = !near || this.anyScreen();
        if (near) this.set('prompt-text', esc(near.label));
        $('btn-a').classList.toggle('ready', !!near);
        // Puck's hints: one at a time, now and then
        this.hintT -= dt;
        if (this.hintT <= 0) {
            const h = HINTS.find((x) => { try { return x.when(G); } catch { return false; } });
            const text = h?.text || '';
            if (text && text !== this.hintText) { this.hintText = text; this.showHint(text); }
            this.hintT = 40;
        }
    }
    showHint(text) {
        $('hint-text').textContent = text;
        $('hint').hidden = false;
        clearTimeout(this.hintTimer);
        this.hintTimer = setTimeout(() => { $('hint').hidden = true; }, 9000);
    }

    // ------------------------------------------------------------------ sim events
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'pick': this.toast(`${icon(e.item, 'sm')} ${esc(ITEMS[e.item].name)}${e.n > 1 ? ' ×' + e.n : ''} <span>${stars(e.q)}</span>`, e.rarity === 'r' ? 'gold' : ''); break;
                case 'newitem': this.toast(`✨ New find for your herbarium: <b>${esc(ITEMS[e.item].name)}</b>`, 'gold'); break;
                case 'bagfull': this.toast('Your satchel is full. Head home to the pantry, or sell to Grubnik.'); break;
                case 'level': this.toast(`⭐ Level ${e.level}!`, 'gold'); break;
                case 'skill': this.toast(`${{ forage: '🌿 Foraging', alchemy: '⚗ Alchemy', wayfare: '🥾 Wayfaring', charm: '💬 Charm' }[e.skill]} rose to ${e.lvl}`, 'gold'); break;
                case 'heart': this.toast(`💗 ${esc(FRIENDS[e.npc].name.split(' ')[0])}: ${e.hearts} hearts`, 'love'); break;
                case 'quest': this.toast(`📜 Errand done! +${e.silver} ◈, +${e.xp} XP`, 'gold'); break;
                case 'collect': break;
                case 'blocked': this.toast(esc(e.msg)); break;
                case 'navend': if (e.why === 'stuck') this.toast('Something is in the way. Try another spot.'); break;
                case 'sleepy': this.toast('🥱 It is very late. Better head home soon…'); break;
                case 'doze': this.toast('💤 You doze off under the stars. Puck fetches help…'); break;
                case 'firstcave': this.toast(e.zone === 'cave1' ? '💎 Glimmerdeep! The walls sparkle in your light.' : '🌌 The Underglass Grotto. Starmetal glitters in the dark.', 'gold'); break;
                case 'upgrade': this.toast(`🎒 Your satchel now holds ${e.slots} kinds of things!`, 'gold'); break;
                case 'heirloom': this.toast(`💛 ${esc(ITEMS[e.item].name)}: an heirloom!`, 'gold'); break;
                case 'discover': this.toast('📖 A new recipe for your spellbook!', 'gold'); break;
                default: break;
            }
        }
    }
}
export { RANKS, countItem };
