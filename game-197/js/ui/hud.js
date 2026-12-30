import { errand } from '../sim/ball.js';
import { FOR } from '../view/toys.js';
// The controls and counters round the machine, and the big words that cross it. Reads the view's counters, never the game's future.
import { $ } from '../../../lib/core/dom.js';
import { BALLS, COMBOS } from '../config.js';
import { ERRAND, MACHINES, GOALS, say, rule } from '../sim/machines.js';

/** Where each goal's picture is on art/goals.webp (4 by 4). */
export const ICON = { bumper: 0, bank: 1, toy: 2, spin: 3, letters: 4, lamps: 5, turn: 6, ice: 7, saucer: 8, special: 9, boo: 10, magnet: 11, ball: 12, egg: 13, cup: 14, ticket: 15, jackpot: 14, shots: 12, toast: 12, orbit: 12, hole: 8, chain: 9, cups: 8, bridge: 12 };
/** A picture for a goal: the machine's own token, or a painted icon. */
export function pic(g, m) { return g.k !== 'color' ? `<i class="pic goalpic" style="font-style:normal;background-position:${(ICON[g.k] % 4) * 33.333}% ${Math.floor(ICON[g.k] / 4) * 33.333}%"></i>` : `<i class="pic" style="font-style:normal;background-image:url(art/tokens/${m.id}.webp);background-position:${(g.c % 3) * 50}% ${g.c < 3 ? 0 : 100}%"></i>`; }
export class Hud {
    constructor() { this.key = ''; this.b = $('banner'); this.c = $('callout'); this.prog = []; this.q = []; this.free = 0; this.on = false; }
    show(on) { this.on = on; $('hud').hidden = !on; if (!on) { this.running(false); this.tip(''); } this.key = ''; }
    running(on) { document.body.classList.toggle('running', on); $('flipL').hidden = $('flipR').hidden = !on; if (on !== this.ran) { this.ran = on; $('btn-nudge-r').hidden = !on; $('btn-nudge').querySelector('span').textContent = 'Nudge'; $('btn-nudge').querySelector('i').textContent = on ? '⇠' : '↯'; $('btn-nudge').setAttribute('aria-label', on ? 'Nudge left' : 'Nudge the table'); this.sig = ''; this.tn = null; } }
    flip(l, r) { $('flipL').classList.toggle('on', !!l); $('flipR').classList.toggle('on', !!r); }
    tip(t, want = '') { $('flipL').classList.toggle('want', want === 'l'); $('flipR').classList.toggle('want', want === 'r'); const e = $('tip'); if (e.textContent !== t) { e.textContent = t; if (t) window.A11Y?.announce?.(t); } e.hidden = !t; }
    /** Big words cross the board only when the ball isn't on it; during a run (small) they sit up over the arch. Each gets its moment. */
    banner(text, pts, tier = 1, small = false) { this.q.push({ text, pts, tier, small }); if (this.q.length > 3) this.q.splice(this.q.findIndex((x) => x.tier === Math.min(...this.q.map((y) => y.tier))), 1); }
    /** x: the machine's middle; arch and mid: where small and big words go, all in px. */
    place(x, arch, mid, bx = x) { this.c.style.left = `${x}px`; this.b.style.left = `${bx}px`; this.c.style.top = `${arch}px`; this.b.style.top = `${mid}px`; }
    show1(dt) { this.free -= dt; if (this.free > 0 || !this.q.length) return; const { text, pts, tier, small } = this.q.shift(), b = small ? this.c : this.b; b.className = ''; void b.offsetWidth; b.children[0].textContent = text; b.children[1].textContent = pts ? `+${pts.toLocaleString('en-US')}` : ''; b.className = `go t${Math.min(3, tier)}`; this.free = small ? 0.65 : 0.85; }
    /** Say in words what the mission wants, for a while: small screens only have room for pictures the rest of the time. */
    /** The combo ladder: how far this combo has loaded the next ball. */
    ladder(n, combo = 0) { const nx = COMBOS[n - 1], t = nx ? (combo ? `Combo ${combo} of ${nx.at}` : `Combo ${nx.at} for X${n + 1}`) : 'Fully loaded'; if (t !== this.lt) { this.lt = t; $('s-next').textContent = t; } if (n === this.ln) return; const up = n > (this.ln || 1); this.ln = n; [...$('s-load').children].forEach((e, i) => { e.className = i + 2 <= n ? (up && i + 2 === n ? 'on pop' : 'on') : ''; }); }
    /** During a run on a phone: how near the next jackpot is, and what to shoot. */
    shoot(G, m) { const R = G.run, n = G.shots % 3, big = ['Jackpot', 'Super jackpot', 'Wizard'][Math.floor((G.shots % 9) / 3)], N = { L: 'left', R: 'right', C: 'the bridge', O: 'the orbit', T: m.toy.name.split(' ').pop() }, hot = R.party > 0 || G.encore, w = errand(G), k = `${w ? w.g.k + w.have : ''}|${n}|${R.lit}|${big}|${R.x * G.pfx}|${hot}`; if (k === this.sk) return; this.sk = k; { const f = $('s-face'), src = `art/toppers/${FOR[m.id]}.webp`; if (f.dataset.s !== src) { f.dataset.s = src; f.src = src; } f.hidden = false; f.classList.toggle('lit', hot || R.lit.includes('T')); } $('s-shoot').innerHTML = `${w && w.at !== 'lit' ? `<div class="errand">${pic(w.g, m)}<b>${ERRAND[w.g.k]}</b><u class="meter" style="--k:${w.have / w.g.n}"></u><em>${w.have} of ${w.g.n}</em></div>` : ''}<b>${big}</b>${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}<small>${hot ? 'All lit! Mix them for double' : `Shoot ${[...R.lit].map((c) => N[c]).join(' or ')}`}</small>${R.x * G.pfx > 1 ? `<em>Pays X${R.x * G.pfx}</em>` : ''}`; }
    /** Between runs the same card says how hungry the toy is. */
    fed(m, fed, need, ready) { const k = `f|${m.id}|${fed}|${ready}`; if (k === this.sk) return; this.sk = k; const f = $('s-face'), src = `art/toppers/${FOR[m.id]}.webp`; if (f.dataset.s !== src) { f.dataset.s = src; f.src = src; } f.hidden = false; f.classList.toggle('lit', ready); f.classList.toggle('fed', !ready); $('s-shoot').innerHTML = `<b>${m.toy.name}</b><u class="meter" style="--k:${Math.min(1, fed / need)}"></u><small>${ready ? 'Ready. Tap Showtime!' : `${Math.min(fed, need)} of ${need} ${m.tokens[m.feed]}`}</small>`; }
    /** The tilt warnings left, on both nudge buttons, while the ball is out. */
    tilts(n) { if (n === this.tn) return; this.tn = n; for (const b of [$('btn-nudge'), $('btn-nudge-r')]) b.querySelector('em').textContent = '●'.repeat(Math.max(0, 3 - n)); }
    explain(sec) { clearTimeout(this.exT); $('mission').classList.add('say'); this.exT = setTimeout(() => $('mission').classList.remove('say'), sec * 1000); }
    clear() { this.q.length = 0; this.free = 0; this.b.className = this.c.className = ''; }
    update(G, st) {
        const m = rule(G), M = m.missions[st.mi], k = `${G.m}|${st.mi}|${st.mi > 2 ? G.encore : ''}`; if (k !== this.key) {
            this.key = k; document.documentElement.style.setProperty('--glass', `url(${new URL(`art/glass/${m.id}.webp`, document.baseURI)})`); $('m-name').textContent = M ? M.name : G.encore ? 'ENCORE' : 'MACHINE CLEARED'; $('m-goals').innerHTML = M ? M.goals.map((g) => `<div class="goal" title="${say(g, m)}">${pic(g, m)}<span>${GOALS[g.k].name(g, m)}</span><b></b></div>`).join('') : G.encore ? '<p>Everything is lit. Play on for score.</p><button class="btn" data-ui="lastcall">Last call</button>' : ''; this.prog = []; this.sig = ''; this.explain(7);
        }
        if (M) { const E = $('m-goals').children; M.goals.forEach((g, i) => { const v = st.prog[i] ?? 0; if (this.prog[i] === v || !E[i]) return; const left = g.n - v, e = E[i]; e.lastElementChild.textContent = left > 0 ? left : '✓'; e.querySelector('span').innerHTML = GOALS[g.k].name(g, m, left > 0 ? left : g.n); e.setAttribute('aria-label', left > 0 ? say(g, m, left) : `${say(g, m)}: done`); e.classList.toggle('done', left <= 0); if (this.prog[i] !== undefined) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } this.prog[i] = v; }); }
        const s = [st.swaps, st.ball, G.extra, st.pfx, st.bonusX, st.pfxT, G.tilt, st.load, Math.floor(st.charge)].join(); if (s === this.sig) return; this.sig = s;
        $('s-swaps').firstElementChild.textContent = st.swaps; $('s-swaps').classList.toggle('low', st.swaps <= 3); $('s-balls').innerHTML = Array.from({ length: BALLS }, (_, i) => `<i class="${i >= st.ball - 1 ? 'on' : ''}"></i>`).join('') + '<i class="extra"></i>'.repeat(G.extra); $('s-balls').setAttribute('aria-label', `Ball ${Math.min(BALLS, st.ball)} of ${BALLS}`);
        $('s-mult').innerHTML = [st.pfx > 1 ? `${document.body.classList.contains('portrait') ? 'Field' : 'Playfield'} X${st.pfx}${st.pfxT ? ` <small title="swaps left">· ${st.pfxT}</small>` : ''}` : '', st.bonusX > 1 ? `<span class="bx">${document.body.classList.contains('portrait') ? 'End' : 'End bonus'} X${st.bonusX}</span>` : '', document.body.classList.contains('portrait') && !document.body.classList.contains('running') && st.load > 1 ? `Ball X${st.load}` : ''].filter(Boolean).join('<br>'); this.tn = null; $('btn-nudge').querySelector('em').textContent = '!'.repeat(G.tilt);
        const p = $('btn-plunge'), lit = st.charge >= 100, two = st.charge >= 200; p.style.setProperty('--fill', `${two ? 100 : st.charge % 100 || 0}%`); if (lit && !two) p.style.setProperty('--fill', '100%'); p.classList.toggle('lit', lit); p.classList.toggle('two', two); p.querySelector('span').textContent = two ? '2 balls!' : lit ? 'Hold' : `${Math.floor(st.charge)}%`; p.style.setProperty('--n', Math.min(1, st.charge / 100));
    }
}
export { MACHINES };
