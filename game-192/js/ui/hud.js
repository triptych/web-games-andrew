// The strip along the top, the selected room's buttons, and WARD's line. Reads the game; sends commands through onAct.
import { $, esc } from '../../../lib/core/dom.js';
import { ROOMS, hops } from '../sim/data/ship.js';
import { KINDS, SYS } from '../sim/data/rules.js';
import { menu } from '../sim/menu.js';
import { visible, threatsIn } from '../sim/core.js';

const pips = (n, max, ch) => { const extra = Math.max(0, n - 9); return n > 9 ? `${ch.repeat(5)} ${n}` : ch.repeat(n) + `<span>${ch.repeat(Math.max(0, max - n))}</span>` + (extra ? '' : ''); };
export const clock = (G) => { const m = Math.round(360 * Math.min(1, (G.turn - 1) / G.len)); return `${m < 60 ? 12 : Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

export class Hud {
    constructor({ onAct, onPreview, audio }) {
        this.onAct = onAct; this.onPreview = onPreview; this.audio = audio; this.key = ''; this.rows = []; this.tip = null;
        const box = $('p-acts');
        box.addEventListener('click', (e) => { const b = e.target.closest('.act'); if (b) this.press(+b.dataset.i, b); });
        const show = (e) => { const b = e.target.closest?.('.act'), r = b && this.rows[+b.dataset.i]; onPreview(r && !r.off ? r.c : null); };
        box.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') show(e); }); box.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) show(e); });
        box.addEventListener('pointerleave', () => onPreview(null)); box.addEventListener('focusout', () => onPreview(null));
    }
    press(i, el) { const r = this.rows[i]; if (!r) return; if (r.off || !r.c) { this.audio.ui('no'); this.say(null, `${r.label}: ${r.off}.`, 2); return; } this.onAct(r.c, el); }
    show(on) { $('hud').hidden = $('panel').hidden = !on; if (!on) $('say').hidden = true; }
    /** Redraw only when something it shows has changed, so a button is never swapped under a finger. */
    draw(G, sel, busy) {
        const show = [G.turn, G.power, G.vit, G.th.map((t) => t.id + t.room + t.hp + t.stun + t.shown + (t.lure || '')).join(), sel, busy, JSON.stringify([G.doors, G.rooms, G.cd, G.ammo, G.cat, G.bots, G.cars, G.carts, G.heard]), G.hist.length, this.tip].join('|');
        if (show === this.key || this.down) return; this.key = show;
        const N = $('h-night'); N.textContent = `Night ${G.night}`; $('h-time').textContent = clock(G); let t = ''; for (let i = 1; i <= G.len; i++) t += `<i class="${i < G.turn ? 'done' : i === G.turn ? 'now' : ''}"></i>`; $('h-turns').innerHTML = t; $('h-clock').title = `Turn ${G.turn} of ${G.len}`;
        $('h-power').lastElementChild.innerHTML = pips(G.power, G.maxPower, '▮'); $('h-power').setAttribute('aria-label', `Power ${G.power}`); $('h-vit').lastElementChild.innerHTML = pips(G.vit, G.vitMax, '♥'); $('h-vit').setAttribute('aria-label', `Vitals ${G.vit} of ${G.vitMax}`); $('h-vit').classList.toggle('low', G.vit <= 1);
        const d = G.th.length ? Math.min(...G.th.map((q) => hops(q.room, 'med'))) : null; $('h-track').lastElementChild.textContent = d === null ? 'quiet' : d === 0 ? 'HERE' : `${d} room${d > 1 ? 's' : ''}`; $('h-track').classList.toggle('near', d !== null && d <= 1);
        this.room(G, sel, busy);
    }
    room(G, sel, busy) {
        const R = G.rooms[sel], here = threatsIn(G, sel).filter((t) => visible(G, t)), info = [], c = G.cat;
        for (const t of here) info.push(`<em>${esc(KINDS[t.kind].name)}, ${t.hp} of ${t.max} health${t.stun ? ', loses its next turn' : ''}</em>`);
        const res = here.find((t) => t.kind === 'stow') && G.resist[0]; if (res) info.push(`It has learned: ${({ heat: 'heat', shot: 'gunfire', shock: 'shock', crush: 'crushing' })[res]} does 1 less`);
        if (c.room === sel && c.state === 'home') info.push(`<i>Bosun: ${c.paws} thing${c.paws === 1 ? '' : 's'} left this turn, ${c.lives} lives</i>`); if (c.room === sel && c.state === 'lost') info.push('<i>A cat, trapped. Open the way to the Infirmary</i>');
        if (sel === 'med') info.push(`You. ${G.vit} of ${G.vitMax} vitals`); if (R.wet) info.push(`Soaked, ${R.wet} turn${R.wet > 1 ? 's' : ''}`); if (R.fire) info.push(`Burning, ${R.fire} turn${R.fire > 1 ? 's' : ''}`); if (R.vine) info.push('Vines ready to snare'); if (R.crates) info.push(`${R.crates} crate${R.crates > 1 ? 's' : ''}`); if (R.off) info.push('Systems knocked out'); if (R.armed) info.push('Airlock opens at the end of the turn');
        $('p-name').textContent = ROOMS[sel].name; $('p-info').innerHTML = info.slice(0, 4).join('<br>') || 'Empty';
        this.rows = menu(G, sel); const focus = document.activeElement?.closest?.('.act')?.dataset.i, box = $('p-acts');
        box.innerHTML = this.rows.map((r, i) => `<button class="act ${r.group}${this.tip && r.c && JSON.stringify(r.c) === this.tip ? ' tip' : ''}" data-i="${i}" data-c='${r.c ? esc(JSON.stringify(r.c)) : ''}' ${r.off || busy ? 'aria-disabled="true"' : ''}><span class="ic" aria-hidden="true">${r.icon}</span><span>${esc(r.label)}<small>${esc(r.sub || '')}</small></span><span class="co">${r.paw ? '🐾' : r.off ? '' : r.cost ? '▮'.repeat(r.cost) : 'free'}</span></button>`).join('');
        if (focus !== undefined) (box.querySelector(`[data-i="${focus}"]`) || box.firstElementChild)?.focus({ preventScroll: true });
        $('btn-undo').disabled = busy || !G.hist.length; $('btn-end').classList.toggle('idle', busy);
    }
    say(who, text, secs = 6) { const el = $('say'); el.hidden = !text; if (!text) return; el.firstElementChild.textContent = who || ''; el.firstElementChild.hidden = !who; el.lastElementChild.textContent = text; this.sayT = secs; }
    tick(dt) { if (this.sayT > 0 && (this.sayT -= dt) <= 0) $('say').hidden = true; }
}
export { SYS };
