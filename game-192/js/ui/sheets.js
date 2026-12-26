// The sheets: talk, dawn report, the day, how to play, settings, pause, the end. Each returns html; clicks go to onUi.
import { $, esc } from '../../../lib/core/dom.js';
import { SYS, KINDS, UPGRADES, TRUST, LEVELS, TYPES } from '../sim/data/rules.js';
import { ROOMS } from '../sim/data/ship.js';
import { CARE } from '../sim/data/story.js';
import { nightSpec, offered } from '../sim/game.js';

const WHO = { ward: 'WARD', you: 'You', finch: 'Captain Finch, by radio', log: 'Found on the ship’s log', note: '' };
const md = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
export const lines = (L) => `<ul class="lines">${L.map(([w, t]) => `<li class="${w}">${WHO[w] ? `<b>${WHO[w]}</b>` : ''}${md(t)}</li>`).join('')}</ul>`;
const btn = (ui, label, cls = '', a = '') => `<button class="btn ${cls}" data-ui="${ui}" data-a="${a}">${label}</button>`;
const foot = (...b) => `<div class="foot">${b.join('')}</div>`;

export class Sheets {
    constructor({ onUi, audio }) {
        this.id = null; this.audio = audio; this.openedAt = 0; const el = this.el = $('sheet');
        // the finger that opened a sheet must not press what appears under it
        window.addEventListener('pointerdown', (e) => { this.downIn = !!e.target.closest?.('.screen'); }, { capture: true });
        const click = (e) => { const b = e.target.closest('[data-ui]'); if (!b || b.disabled) return; if (e.detail && (!this.downIn || performance.now() - this.openedAt < 250)) return; onUi(b.dataset.ui, b.dataset.a, b); };
        el.addEventListener('click', click); el.addEventListener('change', (e) => { const i = e.target.closest('[data-set]'); if (i) onUi('set', { k: i.dataset.set, v: i.type === 'checkbox' ? i.checked : i.type === 'range' || i.dataset.num ? +i.value : i.value }); });
    }
    get on() { return this.id !== null; }
    open(id, arg = {}) { this.id = id; this.arg = arg; this.openedAt = performance.now(); this.render(true); }
    render(fresh = false) { const h = this['s_' + this.id](this.arg), box = $('sheet-in'), top = box.scrollTop, f = document.activeElement?.dataset; box.style.setProperty('--sw', h.w || '560px'); box.innerHTML = h.html; this.el.hidden = false; box.scrollTop = fresh ? 0 : top; const again = !fresh && f?.ui && box.querySelector(`[data-ui="${f.ui}"][data-a="${f.a}"]:not(:disabled)`); (again || box.querySelector('.foot .primary') || box.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true }); }
    close() { this.id = null; this.el.hidden = true; }

    s_talk({ title, L, next = 'Go on' }) { return { html: `<h2>${esc(title)}</h2>${lines(L)}${foot(btn('next', next, 'primary'))}` }; }
    s_levels({ mode }) { return { html: `<h2>${mode === 'long' ? 'The Long Dark' : 'New story'}</h2><p class="read">${mode === 'long' ? 'No rescue. Every system works, Bosun trusts you, and each night is worse than the last. How many can you last?' : 'Nine nights until help arrives. You can start any night again if it goes badly.'}</p><div class="cards">${Object.entries(LEVELS).map(([k, l]) => `<button class="card" data-ui="level" data-a="${k}"><span class="ic">${{ calm: '○', steady: '◐', grim: '●' }[k]}</span><span>${l.name}</span><small>${l.text}</small></button>`).join('')}</div>${foot(btn('title', 'Back'))}` }; }
    s_confirm({ title, text, yes, ui, a = '' }) { return { html: `<h2>${title}</h2><p class="read">${text}</p>${foot(btn('title', 'Keep it', 'primary'), btn(ui, yes, 'warn', a))}` }; }
    s_dawn({ G, L }) {
        const r = G.report; return { html: `<h2>Six in the morning</h2>${L?.length ? lines(L) : ''}<table class="tally">${r.lines.map((l) => `<tr><td>${esc(l[0])}</td><td>${l[1] ? '+' + l[1] : ''}</td></tr>`).join('')}<tr><td>Scrap to spend</td><td>${G.scrap}</td></tr></table>
        ${r.learned ? `<p style="margin-top:14px">The Stowaway has learned. Tomorrow, ${TYPES[r.learned]} will hurt it 1 less each time.</p>` : ''}${r.fed ? '<p>It got away unhurt enough to feed. It comes back with 2 more health.</p>' : ''}${r.loose?.length ? `<p>Still loose in the hull: ${r.loose.map((k) => KINDS[k].name.toLowerCase()).join(', ')}. ${r.loose.length > 1 ? 'They' : 'It'} will be back early tomorrow.</p>` : ''}${foot(btn('next', 'Go on', 'primary'))}` };
    }
    s_day({ G, said }) {
        const N = nightSpec(G), c = G.cat, fresh = G.mode === 'story' ? Object.entries(SYS).filter(([k, s]) => s.night === G.night && k !== 'defib') : [], kinds = {}; for (const q of N.spawn) kinds[q[1]] = (kinds[q[1]] || 0) + 1; for (const k of G.loose) kinds[k] = (kinds[k] || 0) + 1;
        return { w: '820px', html: `<h2>Day ${G.night}</h2>${fresh.length && G.night > 1 ? `<h3>Working again</h3><div class="cards">${fresh.map(([, s]) => `<div class="card"><span class="ic">${s.icon}</span><span>${s.name}</span><small>${s.text}</small></div>`).join('')}</div>` : ''}
        ${c.state === 'home' ? `<h3>Bosun, ${c.lives} of 9 lives</h3>${c.cared ? `<p class="read">${esc(said || 'He is asleep.')}</p>` : `<div class="cards">${Object.entries(CARE).map(([k, o]) => `<button class="card catc" data-ui="care" data-a="${k}"><span class="ic">${o.icon}</span><span>${o.name}</span><small>${o.text}</small></button>`).join('')}</div>`}<p class="dim" style="margin-top:8px">Trust ${c.trust} of 5. ${TRUST[c.trust]}.${c.trust < 5 && !c.cared ? ` Next: ${TRUST[c.trust + 1].toLowerCase()}.` : ''}</p>` : ''}
        <h3>Repairs, ${G.scrap} scrap</h3><div class="cards">${Object.entries(UPGRADES).filter(([k]) => offered(G, k)).map(([k, u]) => `<button class="card ${G.up[k] ? 'have' : ''}" data-ui="buy" data-a="${k}" ${G.up[k] || G.scrap < u.cost ? 'disabled' : ''}><span class="ic">${u.icon}</span><span>${u.name}<em>${G.up[k] ? 'Fitted' : u.cost}</em></span><small>${u.text}</small></button>`).join('')}</div>
        <h3>WARD expects tonight</h3><div class="cards">${Object.entries(kinds).map(([k, n]) => `<div class="card"><span class="ic">${n}×</span><span>${KINDS[k].name}</span><small>${KINDS[k].text}</small></div>`).join('')}</div>${foot(btn('menu', 'Menu', 'left'), btn('begin', 'Dim the lamps', 'primary'))}` };
    }
    s_dead({ G, text }) { return { html: `<h2>Night ${G.night}</h2><p class="read">${esc(text)}</p>${G.mode === 'long' ? `<p>You lasted ${G.night - 1} night${G.night === 2 ? '' : 's'} of the Long Dark. ${G.stats.killed + G.stats.ejected} of them did not.</p>` : G.mercy ? `<p class="dim">WARD can borrow power from its own lights: you will have ${G.mercy} more a turn.</p>` : ''}${foot(btn('title', 'Title', 'left'), G.mode === 'long' ? btn('again', 'Start again', 'primary') : btn('retry', 'Try the night again', 'primary'))}` }; }
    s_won({ G }) { const s = G.stats, c = G.cat; return { html: `<h2>Two blinks</h2><p class="read">You, a bed with opinions and a cat with ${c.lives} ${c.lives === 1 ? 'life' : 'lives'} left are aboard the <em>Patient Margaret</em>.</p><table class="tally"><tr><td>Turns you were awake for</td><td>${s.turns}</td></tr><tr><td>Killed or driven off</td><td>${s.killed}</td></tr><tr><td>Sent outside</td><td>${s.ejected}</td></tr><tr><td>Vitals lost</td><td>${s.wounds}</td></tr><tr><td>Nights begun again</td><td>${s.retries}</td></tr></table><p style="margin-top:14px">The Long Dark is on the title screen, if you would like to stay up.</p>${foot(btn('title', 'Title', 'primary'))}` }; }
    s_howto() {
        return { w: '640px', html: `<h2>How to play</h2><p class="read">You are in the Infirmary and you cannot move. Something is walking toward you. Run the ship to stop it.</p>
        <h3>A turn</h3><p>Pick a room to see everything you can do there. Each thing costs power ▮. When you end the turn, they move.</p><p>The dotted line is exactly what each creature will do next, and it changes as you act. A mark on a door means it will claw at it. Undo is free until you end the turn.</p>
        <h3>A night</h3><p>Hold out until six, or get rid of all of them. Anything still loose at dawn is back early the next night. If your vitals run out, you can start the night again.</p>
        <h3>Things that go well together</h3><p>Water, then Arc. Water, then Cryo. A voice in an airlock, then the airlock. A crate down a lift shaft. A cat, for nearly anything.</p>
        <h3>Controls</h3><table class="keys"><tr><td>Mouse or touch</td><td>Pick a room, press a button. Drag to look round, wheel or pinch to zoom</td></tr><tr><td>Arrows</td><td>Pick a room</td></tr><tr><td>1 to 9</td><td>Do the room’s first to ninth thing</td></tr><tr><td>E</td><td>End turn</td></tr><tr><td>Z</td><td>Undo</td></tr><tr><td>H</td><td>Ask WARD what it would do</td></tr><tr><td>C</td><td>Next creature</td></tr><tr><td>Esc or P</td><td>Pause</td></tr></table>${foot(btn('back', 'Got it', 'primary'))}` };
    }
    s_settings({ s }) {
        const r = (k, l) => `<label class="row">${l}<input type="range" min="0" max="1" step="0.05" data-set="${k}" value="${s[k]}"></label>`, c = (k, l) => `<label class="row">${l}<input type="checkbox" data-set="${k}" ${s[k] ? 'checked' : ''}></label>`, o = (k, l, O, num) => `<label class="row">${l}<select data-set="${k}" ${num ? 'data-num="1"' : ''}>${O.map(([v, t]) => `<option value="${v}" ${String(s[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
        return { html: `<h2>Settings</h2>${r('sfx', 'Sound')}${r('music', 'Music and heartbeat')}${o('speed', 'Creature moves', [[0.7, 'Slow'], [1, 'Normal'], [2, 'Fast']], true)}${c('numbers', 'Damage numbers')}${c('calm', 'Calm picture: no shaking or flicker')}${o('quality', 'Picture (after a reload)', [['auto', 'Automatic'], ['high', 'High'], ['low', 'Light']])}${foot(btn('erase', 'Delete saved game', 'warn left'), btn('back', 'Done', 'primary'))}` };
    }
    s_pause() { return { w: '360px', html: `<h2>Paused</h2><nav class="menu">${btn('close', 'Resume', 'primary')}${btn('restart', 'Start this night again')}${btn('howto', 'How to play')}${btn('settings', 'Settings')}<button class="btn" data-ui="cloud" data-act="cloud">Cloud Save</button>${btn('title', 'Save and quit to title')}</nav>` }; }
}
export { ROOMS };
