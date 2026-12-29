// The controls and counters round the machine, and the big words that cross it. Reads the view's counters, never the game's future.
import { $ } from '../../../lib/core/dom.js';
import { BALLS } from '../config.js';
import { MACHINES, GOALS, machine } from '../sim/machines.js';

/** A picture for a goal: the machine's own token, or a symbol. */
export function pic(g, m) { return g.k === 'color' ? `<i class="pic" style="font-style:normal;background-image:url(art/tokens/${m.id}.webp);background-position:${(g.c % 3) * 50}% ${g.c < 3 ? 0 : 100}%"></i>` : `<i class="pic" style="font-style:normal">${GOALS[g.k].icon}</i>`; }
export class Hud {
    constructor() { this.key = ''; this.b = $('banner'); this.prog = []; this.on = false; }
    show(on) { this.on = on; $('hud').hidden = !on; if (!on) { this.running(false); this.tip(''); } this.key = ''; }
    running(on) { document.body.classList.toggle('running', on); $('flipL').hidden = $('flipR').hidden = !on; }
    flip(l, r) { $('flipL').classList.toggle('on', !!l); $('flipR').classList.toggle('on', !!r); }
    tip(t) { const e = $('tip'); if (e.textContent !== t) { e.textContent = t; if (t) window.A11Y?.announce?.(t); } e.hidden = !t; }
    banner(text, pts, tier = 1) { const b = this.b; b.className = ''; void b.offsetWidth; b.children[0].textContent = text; b.children[1].textContent = pts ? `+${pts.toLocaleString('en-US')}` : ''; b.className = `go t${Math.min(3, tier)}`; }
    update(G, st) {
        const m = machine(G.m), M = m.missions[st.mi], k = `${G.m}|${st.mi}`; if (k !== this.key) {
            this.key = k; $('m-name').textContent = M ? M.name : 'MACHINE CLEARED'; $('m-goals').innerHTML = M ? M.goals.map((g) => `<div class="goal" title="${GOALS[g.k].name(g, m)}">${pic(g, m)}<span>${GOALS[g.k].name(g, m)}</span><b></b></div>`).join('') : ''; this.prog = []; this.sig = '';
        }
        if (M) { const E = $('m-goals').children; M.goals.forEach((g, i) => { const v = st.prog[i] ?? 0; if (this.prog[i] === v || !E[i]) return; const left = g.n - v, e = E[i]; e.lastElementChild.textContent = left > 0 ? left : '✓'; e.setAttribute('aria-label', `${GOALS[g.k].name(g, m)}, ${left} to go`); e.classList.toggle('done', left <= 0); if (this.prog[i] !== undefined) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } this.prog[i] = v; }); }
        const s = [st.swaps, st.ball, G.extra, st.pfx, st.bonusX, st.pfxT, G.tilt, Math.floor(st.charge)].join(); if (s === this.sig) return; this.sig = s;
        $('s-swaps').firstElementChild.textContent = st.swaps; $('s-swaps').classList.toggle('low', st.swaps <= 3); $('s-balls').innerHTML = Array.from({ length: BALLS }, (_, i) => `<i class="${i >= st.ball - 1 ? 'on' : ''}"></i>`).join('') + '<i class="extra"></i>'.repeat(G.extra); $('s-balls').setAttribute('aria-label', `Ball ${Math.min(BALLS, st.ball)} of ${BALLS}`);
        $('s-mult').innerHTML = [st.pfx > 1 ? `Field X${st.pfx}` : '', st.bonusX > 1 ? `Bonus X${st.bonusX}` : ''].filter(Boolean).join('<br>'); $('btn-nudge').querySelector('em').textContent = '!'.repeat(G.tilt);
        const p = $('btn-plunge'), lit = st.charge >= 100, two = st.charge >= 200; p.style.setProperty('--fill', `${two ? 100 : st.charge % 100 || 0}%`); if (lit && !two) p.style.setProperty('--fill', '100%'); p.classList.toggle('lit', lit); p.classList.toggle('two', two); p.querySelector('span').textContent = two ? '2 balls!' : lit ? 'Hold' : `${Math.floor(st.charge)}%`;
    }
}
export { MACHINES };
