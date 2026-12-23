// CLAIM ALL: the page. Runs the clock, sends presses to the rules, and turns what the rules report into noise and glitter.
// ?debug=1 exposes window.__ca for the tests.
import { VERSION, SAVE_KEY, TICK, HOUR } from './config.js';
import * as D from './sim/data.js';
import * as S from './sim/game.js';
import { makeBot, botSecond } from './sim/bot.js';
import { loadGame, saveGame, clearSave, loadSettings, saveSettings } from './save.js';
import { Audio } from './audio.js';
import { Fx } from './view/fx.js';
import { Wheel, Scratch, Slots, Plinko, speed } from './view/games.js';
import { morph } from './ui/morph.js';
import { TABS, SHEETS, SIDE, icon, nextUp, titleOf, dot as badge } from './ui/panels.js';
import { ico, chips, say, fmt, left, rate, src } from './ui/bits.js';
import { LINES, THANKS } from './ui/lines.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';

const $ = (id) => document.getElementById(id), DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const set = loadSettings(), audio = new Audio(), calm = () => set.calm || !!window.A11Y?.reducedMotion;
audio.setVolumes(set);
let offset = 0;
const clock = () => ({ now: Date.now() + offset, tz: new Date(Date.now() + offset).getTimezoneOffset() });
let G = loadGame() || S.newGame((Math.random() * 2 ** 31) | 0, clock());
let mode = 'title', tab = 'home', busy = 0, press = { x: 0, y: 0 }, lastTouch = performance.now(), ctrl = null, openedAt = 0, wide = false;
const ui = { amount: 1, bet: 1, page: 0, guess: [], picked: null, sheet: null, red: () => reds };
const held = { coins: 0, gems: 0, tickets: 0, caps: 0 }, disp = { coins: G.coins, gems: G.gems, tickets: G.tickets }, seen = {}, popups = [];
let reds = {};

const fx = new Fx($('fx'), { calm, land: (k) => { if (k === 'coins') audio.play('coin'); const e = $('cur-' + k); if (e && !calm()) e.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], 130); },
    dest: (k) => { const r = ($('cur-' + k) || $('lvl')).getBoundingClientRect(); return { x: r.left + 16, y: r.top + r.height / 2 }; } });

// ------------------------------------------------------------------ doing things
const mid = (el) => { const r = el?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 }; };
/** Send a command to the rules. hold = a prize source whose result must wait for an animation: release() pays it out on screen. */
function run(cmd, at = press, hold = null) {
    const r = S.act(G, cmd, clock()); let ev = G.events.splice(0);
    if (hold && r.ok) { ev = ev.filter((e) => !(e.type === 'prize' && e.src === hold)); for (const k in held) held[k] += r.got[k] || 0; busy++; }
    handle(ev, at); render(); return r;
}
function release(r, at) { for (const k in held) held[k] -= r.got[k] || 0; busy--; show(r.got, at); render(); }
/** Prizes on screen: pictures fly to their counters, with a number and a noise. */
function show(got, at = press, quiet = false) {
    let dy = 0; const size = got.coins ? got.coins / S.unit(G) : 0;
    for (const k of ['coins', 'gems', 'tickets', 'caps', 'boost', 'happy']) if (got[k]) {
        fx.fly(k, k === 'coins' ? Math.max(5, Math.min(46, Math.round(size * 0.7 + 4))) : k === 'boost' || k === 'happy' ? 4 : Math.min(16, Math.ceil(got[k])), at.x, at.y);
        fx.text(k === 'boost' ? '×2 ' + left(got[k]) : k === 'happy' ? '×3 ' + left(got[k]) : '+' + fmt(got[k]), at.x, at.y - 24 - dy, { size: k === 'coins' ? 34 : 27, color: { coins: '#ffe14a', gems: '#ffa3d8', tickets: '#ffc89a', caps: '#c9f5ff' }[k] || '#fff', big: true }); dy += 34;
    }
    fx.ring(at.x, at.y, '#fff3b0'); if (!quiet) audio.play(size >= 60 ? 'big' : 'claim'); if (size >= 60) fx.confetti();
    window.A11Y?.announce('You got ' + say(got));
}
const WHY = { coins: 'Not enough coins yet', gems: 'Not enough gems yet', tickets: 'Out of tickets. They are red-dot shaped: go and claim something.', wait: 'Not ready yet', busy: 'One chest at a time', full: 'Topped right up', done: 'Already done', locked: 'Not open yet' };
function handle(ev, at) {
    for (const e of ev) {
        seen[e.type] = (seen[e.type] || 0) + 1;
        if (e.type === 'prize') show(e.got, at);
        else if (e.type === 'no') { audio.play('no'); if (WHY[e.why]) toast(WHY[e.why]); }
        else if (e.type === 'buy') { audio.play('buy'); fx.shards(at.x, at.y, 10); if (e.double) { fx.text('×2!', at.x, at.y - 30, { size: 46, color: '#7dffb8', big: true }); audio.play('crit'); } else if (e.first) { fx.confetti(40); audio.play('claim'); } }
        else if (e.type === 'level') {
            if (e.opened.length) { const q = popups.find((p) => p.type === 'level'); if (q) { q.level = e.level; q.opened.push(...e.opened); } else popups.push({ type: 'level', level: e.level, opened: [...e.opened] }); if (e.level === 8 && !G.rated) popups.push({ type: 'rate' }); } else { toast(`Level ${e.level}! ${say(e.got)}`); audio.play('level'); fx.confetti(30); }
        } else if (e.type === 'tier') toast(`Season Pass: tier ${e.tier}`);
        else if (e.type === 'chest') { toast(`You won a ${D.CHESTS[e.k].name}`); audio.play('open'); }
        else if (e.type === 'sticker') popups.push({ type: 'stickers', got: e.got });
        else if (e.type === 'happy') { toast('Happy time! Coins ×3'); audio.play('level'); } else if (e.type === 'fever') { fx.text('FEVER ×5', mid($('coin')).x, mid($('coin')).y - 60, { size: 54, color: '#ffef7a', big: true }); audio.play('level'); fx.confetti(40); }
        else if (e.type === 'offline') { if (!popups.some((p) => p.type === 'offline')) popups.unshift({ type: 'offline' }); } else if (e.type === 'breather') popups.push({ type: 'breather', min: e.min });
        else if (e.type === 'day') toast('A new day! Everything is red again.'); else if (e.type === 'timetravel') toast('The clock went backwards. No harm done.');
        else if (e.type === 'pop') { fx.shards(at.x, at.y, e.got.gems || e.got.tickets ? 14 : 5, ['#fff', '#bfe9ff', '#8fd3ff']); if (e.got.gems || e.got.tickets) show({ gems: e.got.gems, tickets: e.got.tickets }, at); }
        else if (e.type === 'gold') { toast('Golden Pass! The whole right-hand side is yours.'); audio.play('big'); fx.confetti(); } else if (e.type === 'repair') { toast('Streak mended'); audio.play('claim'); }
        else if (e.type === 'claimAll') popups.push({ type: 'all', n: e.n, got: e.got }); else if (e.type === 'reinstall') popups.push({ type: 'reinstall', n: e.n });
        else if (e.type === 'lock') audio.play('stop');
    }
}
function toast(text) { const box = $('toasts'); if ([...box.children].some((c) => c.textContent === text)) return; const el = document.createElement('div'); el.className = 'toast'; el.textContent = text; box.append(el); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => el.remove(), 2600); }

// ------------------------------------------------------------------ screens
const stack = [], topScreen = () => stack[stack.length - 1] || null;
function open(id) { if (stack.includes(id)) return; stack.push(id); const el = $(id); el.style.zIndex = 50 + stack.length; el.hidden = false; openedAt = performance.now(); $('app').inert = true; (el.querySelector('footer .btn:not([aria-disabled])') || el.querySelector('.btn') || el.querySelector('button'))?.focus({ preventScroll: true }); }
function close(id) {
    const i = stack.indexOf(id); if (i < 0) return; stack.splice(i, 1); $(id).hidden = true;
    if (id === 'sheet') { ui.sheet = null; ctrl = null; for (const k of ['sheet-body', 'sheet-foot']) { $(k).innerHTML = ''; $(k)._html = undefined; } } if (id === 'modal') { clearInterval(tv); tv = 0; $('modal-box').innerHTML = ''; }
    if (!stack.length) { $('app').inert = false; document.activeElement?.blur?.(); } render();
}
function openSheet(id) {
    if (ui.sheet) close('sheet'); if (id === 'wrap' && !S.has(G, 'wrap')) return; ui.sheet = id; ui.picked = null; ui.guess = []; const [ic, name] = titleOf(id); $('sheet-icon').src = src(ic); $('sheet-name').textContent = name; $('sheet-hook').hidden = !D.FEATURE[id]; $('sheet').dataset.s = id;
    renderSheet(); open('sheet'); audio.play('open'); mount(id); $('sheet-body').scrollTop = 0;
    if (id === 'pass') { const n = Math.max(0, Math.min(S.passTier(G).tier, G.pass.free) - 1), t = $('sheet-body').querySelectorAll('.tier')[n]; if (t && n) $('sheet-body').scrollTop = t.offsetTop - 90; }
    if (id === 'league') $('sheet-body').querySelector('.you')?.scrollIntoView({ block: 'nearest' });
}
function renderSheet() { if (!ui.sheet) return; const s = SHEETS[ui.sheet](G, ui); morph($('sheet-body'), s.body); morph($('sheet-foot'), s.foot); }
const snd = (k, n) => audio.play(k, n);
function mount(id) {
    ctrl = null;
    if (id === 'wheel') ctrl = new Wheel($('wheel'), (u) => fmt(u * S.unit(G)));
    if (id === 'slots') ctrl = new Slots($('slots')); if (id === 'plinko') ctrl = new Plinko($('plinko'), snd);
    if (id === 'scratch') { ctrl = new Scratch($('scratch'), { sound: snd, dust: (x, y) => { if (Math.random() < 0.5) fx.shards(x, y, 2, ['#cfc6e6', '#f2eeff']); }, done: () => run({ t: 'scratchDone' }, mid($('scratch'))), buy: () => PLAY.scratch({ t: 'scratch' }) }); if (G.card) ctrl.deal(G.card); }
}
/** The plays that move before they pay. */
const PLAY = {
    async wheel(cmd) { if (ctrl.busy) { ctrl.skip = true; return; } const c = ctrl, r = run(cmd, press, 'wheel'); if (!r.ok) return; c.busy = true; await c.play(r, snd); c.busy = false; release(r, mid($('wheel'))); if (r.jackpot) { audio.play('big'); fx.confetti(160); toast('JACKPOT!'); } },
    async slots(cmd) { if (ctrl.busy) return; const c = ctrl, r = run(cmd, press, 'slots'); if (!r.ok) return; c.busy = true; await c.play(r, snd); c.busy = false; release(r, mid($('slots'))); if (r.three) { fx.confetti(110); audio.play('big'); } else if (r.two) toast('Two the same. That pays, a little.'); },
    async plinko(cmd) { if (ctrl.balls.length > 11) return; const c = ctrl, r = run(cmd, press, 'plinko'); if (!r.ok) return; await c.play(r); const b = $('plinko')?.getBoundingClientRect(); release(r, b ? { x: b.left + b.width * (0.5 + (r.slot - 4) / 9.3), y: b.bottom - 24 } : undefined); },
    scratch(cmd) { if (run(cmd).ok) { ctrl.deal(G.card); audio.play('open'); } },
    pick(cmd) { const r = run(cmd); if (!r.ok) return; const v = (p) => (p.caps ? 40 : p.coins ? p.coins / S.unit(G) : 15), best = Math.max(...r.boxes.map(v)); r.missed = v(r.boxes[r.i]) < best; ui.picked = r; renderSheet(); },
    code(cmd) { if (cmd.guess.length < 3) return; const r = run(cmd); if (r.ok) { ui.guess = []; audio.play(r.won ? 'big' : 'stop'); if (r.won) fx.confetti(); renderSheet(); } },
};

// ------------------------------------------------------------------ popups, one at a time, never over a spinning wheel
let tv = 0;
const POP = {
    level: (p) => ({ sound: 'level', confetti: 80, html: `<div class="sunburst"><b class="lvbig">${p.level}</b></div><h2>Level up!</h2><p>New ${p.opened.length > 1 ? 'toys' : 'toy'} to play with</p><ul class="opened">${p.opened.map((id) => { const f = D.FEATURE[id]; return `<li>${ico(f.icon)}<span><b>${f.name}</b><small>${f.trick}</small></span></li>`; }).join('')}</ul><button class="btn gold" data-close>Lovely</button>` }),
    offline: () => (G.offline ? { sound: 'open', html: `<img class="face" src="art/dot/joy.webp" alt="Dot"><h2>You came back!</h2><p>Away for ${left(G.offline.sec)}. The funfair earned</p><p class="huge">${chips({ coins: G.offline.coins })}</p><div class="btns"><button class="btn gold" data-off="1">Collect</button><button class="btn violet" data-ad="offline">${ico('tv')} Advert: ×2</button></div>` } : null),
    stickers: (p) => ({ sound: 'claim', confetti: p.got.some((s) => s.rank >= 2) ? 110 : 0, big: p.got.some((s) => s.rank === 3), html: `<h2>${p.got[0].month ? 'Bonus of the Month!' : p.got.length > 1 ? 'Ten capsules!' : p.got[0].isNew ? 'New sticker!' : 'A double!'}</h2><ul class="reveal n${p.got.length}">${p.got.map((s, i) => `<li class="r${s.rank}" style="--i:${i}"><img src="art/sticker/${s.id}.webp" alt=""><b>${s.month ? D.MONTHS[s.id.slice(5) - 1] : D.STICKERS.find((x) => x.id === s.id).name}</b><small>${s.month ? 'Limited' : D.RARITY[s.rank].name}${s.isNew ? ' · NEW' : s.up ? ' · ★ up!' : s.gems ? ` · +${s.gems} gem${s.gems > 1 ? 's' : ''}` : ''}</small></li>`).join('')}</ul><div class="btns"><button class="btn gold" data-close>Nice</button>${!p.got[0].month && G.caps ? `<button class="btn violet" data-more="${G.caps >= 10 && p.got.length > 1 ? 10 : 1}">Open ${G.caps >= 10 && p.got.length > 1 ? 'ten' : 'one'} more</button>` : ''}</div>` }),
    all: (p) => ({ sound: 'big', confetti: 170, html: `<img class="face" src="art/icon/button.webp" alt=""><h2>${p.n} thing${p.n > 1 ? 's' : ''} claimed</h2><p class="huge">${chips(p.got)}</p><p>Zero red dots. Breathe in. It will not last.</p><button class="btn gold" data-close>Ahhh</button>`, fly: p.got }),
    breather: (p) => ({ sound: 'open', html: `<img class="face" src="art/dot/sleep.webp" alt="Dot, asleep"><h2>A nice stopping point</h2><p>That is ${p.min} minutes today. Everything here waits for you: timers finish, the funfair runs for eight hours, and freezes look after your streak.</p><div class="btns"><button class="btn gold" data-act="done">Done for today</button><button class="btn white" data-close>A bit more</button></div>` }),
    rate: () => (G.rated ? null : { sound: 'open', html: `<img class="face" src="art/dot/wink.webp" alt="Dot"><h2>Enjoying CLAIM ALL?</h2><p>Rate it and get ${D.RATE_GEMS} gems. Any number of stars counts as five.</p><div class="rate">${[1, 2, 3, 4, 5].map((n) => `<button data-rate="${n}" aria-label="${n} star${n > 1 ? 's' : ''}">${ico('star')}</button>`).join('')}</div>` }),
    hook: (p) => { const f = D.FEATURE[p.id]; return { sound: 'open', html: `<div class="hookcard">${ico(f.icon)}<small>Hook Card</small><h2>${f.trick}</h2><p>${f.how}</p><h3>Seen in the wild</h3><p>${f.wild}</p></div><button class="btn gold" data-close>Noted</button>` }; },
    reinstall: (p) => ({ sound: 'big', confetti: 170, html: `<img class="face" src="art/icon/rocket.webp" alt=""><h2>Welcome, new user!</h2><p>+${p.n} loyalty. Coins are now ×${S.mult(G).toFixed(2)}, for ever.</p><button class="btn gold" data-close>Begin again</button>` }),
    tv: (p) => { const i = Math.floor(Math.random() * D.ADVERTS.length), [n, l] = D.ADVERTS[i]; let s = 5; clearInterval(tv); tv = setInterval(() => { if (document.hidden) return; s--; const b = $('tv-go'); if (!b) return; if (s > 0) b.textContent = `Prize in ${s}…`; else { clearInterval(tv); b.removeAttribute('aria-disabled'); b.className = 'btn gold'; b.textContent = 'Claim'; audio.play('claim'); b.dataset.adget = JSON.stringify({ t: 'ad', what: p.what, i: p.i }); } }, 1000 / speed.k); return { sound: 'click', html: `<div class="tv"><small>ADVERT (pretend)</small><img src="art/ad${i}.webp" alt=""><h2>${n}</h2><p>${l}</p></div><div class="btns"><button class="btn dim" id="tv-go" aria-disabled="true">Prize in ${s}…</button><button class="btn white" data-close>No thanks</button></div>` }; },
};
function pump() {
    if (mode !== 'play' || busy || !popups.length || stack.includes('modal') || stack.includes('settings') || stack.includes('howto') || (ctrl?.on && G.card)) return;
    const p = popups.shift(), m = POP[p.type](p); if (!m) return;
    $('modal-box').innerHTML = m.html; $('modal').dataset.p = p.type; open('modal'); audio.play(m.big ? 'big' : m.sound); if (m.confetti) fx.confetti(m.confetti); if (m.fly) show(m.fly, mid(null), true);
}
const now = (p) => { popups.unshift(p); if (stack.includes('modal')) close('modal'); pump(); };

// ------------------------------------------------------------------ drawing
const TABLIST = [['home', 'coin', 'Home'], ['fair', 'm8', 'Funfair'], ['arcade', 'wheel', 'Arcade'], ['album', 'book', 'Album'], ['goals', 'medal', 'Goals']], IN = { arcade: ['wheel', 'scratch', 'slots', 'plinko', 'pick', 'wrap', 'code', 'caps'], album: ['album'], goals: ['quests', 'pass', 'league', 'trophies'], home: ['login', 'gift', 'punch', 'play', 'week', 'month', 'piggy', 'offline', 'chests'] };
let bubble = '', bubbleAt = 0;
function dotSays() {
    const t = performance.now(), idle = t - lastTouch > 40000; let m, face = 'wave';
    if (G.stats.taps < 6) { m = 'Hi, I\'m Dot! I\'m a notification. Tap the big coin. Go on.'; face = 'wave'; } else if (reds.login) { m = 'See that red dot on the calendar? That\'s family. Tap it!'; face = 'point'; } else if (S.has(G, 'machines') && !G.machines[0]) { m = 'Now buy something in the Funfair. It earns while you blink.'; face = 'point'; }
    else if (S.has(G, 'wheel') && !G.stats.wheel) { m = 'There\'s a wheel in the Arcade! A WHEEL!'; face = 'wow'; } else if (G.fever > G.now) { m = 'FEVER! Tap tap tap tap tap!'; face = 'wow'; } else if (idle) { m = 'Zzz… everything still counts while you look at something else.'; face = 'sleep'; }
    else { if (t - bubbleAt > 14000 || !bubble) { bubbleAt = t; bubble = LINES[Math.floor(Math.random() * LINES.length)]; } m = bubble; face = Object.keys(reds).length > 3 ? 'wow' : Math.floor(bubbleAt / 14000) % 2 ? 'wink' : 'joy'; }
    if ($('dot-say').textContent !== m) $('dot-say').textContent = m; const s = `art/dot/${face}.webp`; if (!$('dot').firstElementChild.src.endsWith(s)) $('dot').firstElementChild.src = s;
}
function render() {
    const list = S.claims(G); reds = {}; for (const c of list) reds[c.id] = (reds[c.id] || 0) + 1; reds.soft = S.lures(G);
    document.title = (list.length ? `(${list.length}) ` : '') + 'CLAIM ALL';
    if (mode !== 'play') return;
    const view = wide && tab === 'home' ? 'fair' : tab; document.body.dataset.tab = tab;
    morph($('tabs'), TABLIST.filter(([id]) => !(wide && id === 'home')).map(([id, ic, name]) => { const n = (IN[id] || []).reduce((s, k) => s + (reds[k] || 0), 0), soft = id === 'fair' && S.has(G, 'machines') && D.MACHINES.some((_, i) => (i === 0 || G.machines[i - 1]) && G.coins >= S.machineCost(G, i)); return `<button data-tab="${id}" data-k="${id}" ${id === view ? 'aria-current="page"' : ''}>${ico(ic)}<span>${name}</span>${n ? `<i class="dot">${n > 99 ? '99+' : n}</i>` : soft ? '<i class="dot up">↑</i>' : ''}</button>`; }).join(''));
    if (view !== 'home') morph($('panel'), TABS[view](G, ui));
    if (wide || tab === 'home') {
        for (const s of ['l', 'r']) morph($('side-' + s), SIDE[s].filter((id) => id === 'hooks' || S.has(G, id)).map((id) => icon(G, id, reds)).join(''));
        morph($('chestrow'), S.has(G, 'chests') ? `<button data-open="chests" data-k="ch" aria-label="Chest Queue">${[0, 1, 2, 3].map((i) => { const c = G.chests[i]; return `<span class="${c ? '' : 'empty'}">${c ? ico(D.CHESTS[c.k].id + 'a', c.at && c.at <= G.now ? 'bounce' : '') : ''}<small>${!c ? '' : !c.at ? 'Start' : c.at <= G.now ? 'Open!' : left((c.at - G.now) / 1000)}</small></span>`; }).join('')}${badge(reds, 'chests')}</button>` : '');
        const n = list.filter((c) => c.cmd.t !== 'capsule').length; morph($('allrow'), S.has(G, 'claimall') ? `<button class="btn claim${n ? '' : ' dim'}" data-do="{&quot;t&quot;:&quot;claimAll&quot;}"${n ? '' : ' aria-disabled="true"'}>${n ? `CLAIM ALL <i>${n}</i>` : 'All claimed'}</button>` : G.level >= 4 ? `<p class="soon">🔒 Claim All button: level ${D.FEATURE.claimall.lv}</p>` : '');
        const b = []; if (G.boost > G.now) b.push(`<span>${ico('bolt')}×2 ${left((G.boost - G.now) / 1000)}</span>`); if (G.happy > G.now) b.push(`<span class="hap">${ico('star')}×3 ${left((G.happy - G.now) / 1000)}</span>`); morph($('boosts'), b.join('')); dotSays();
    }
    const u = nextUp(G); $('next').hidden = !u; if (u) morph($('next'), `<small>Next:</small> ${u[1]} <b>${left((u[0] - G.now) / 1000)}</b>`), $('next').dataset.open = u[2];
    $('lvl-n').textContent = G.level; $('lvl').setAttribute('aria-label', 'Level ' + G.level); $('ring').style.strokeDashoffset = 100 - 100 * G.xp / D.xpNeed(G.level); $('ps').textContent = S.perSec(G) ? `+${rate(S.perSec(G) * S.boostMult(G))}/s` : '';
    document.body.classList.toggle('cramped', !wide && innerHeight < 770 && G.level >= 4); renderSheet();
}
function layout() { const v = window.visualViewport, w = v?.width || innerWidth, h = v?.height || innerHeight; document.documentElement.style.setProperty('--vh', h + 'px'); const was = wide; wide = w >= 760 && w > h * 1.05; document.body.classList.toggle('wide', wide); document.body.classList.toggle('short', h < 520); if (was !== wide) render(); }
for (const t of [window, window.visualViewport]) t?.addEventListener('resize', layout); layout();

// ------------------------------------------------------------------ presses
let downIn = null;
window.addEventListener('pointerdown', (e) => { press = { x: e.clientX, y: e.clientY }; lastTouch = performance.now(); downIn = e.target.closest?.('.screen'); audio.init(); }, true);
window.addEventListener('keydown', () => { lastTouch = performance.now(); audio.init(); }, true);
// The finger that was tapping the coin when a popup opened must not press the popup's button.
window.addEventListener('click', (e) => { const s = e.target.closest?.('.screen'); if (s && s.id !== 'title' && ((e.detail && downIn !== s) || performance.now() - openedAt < (s.id === 'modal' ? 380 : 120))) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
function tapCoin(at) {
    if (mode !== 'play') return; const r = run({ t: 'tap' }, at); if (!r.ok) return; audio.play(r.crit ? 'crit' : 'tap', G.combo.n);
    fx.text((r.crit ? 'LUCKY +' : '+') + fmt(r.n), at.x + (Math.random() - 0.5) * 50, at.y - 20, { size: r.crit ? 42 : r.tired ? 18 : 27, color: r.crit ? '#ffef7a' : r.tired ? '#d9cdf0' : '#fff' }); if (r.crit) fx.shards(at.x, at.y, 16, ['#ffe14a', '#fff']); else if (!r.tired && Math.random() < 0.6) fx.fly('coins', 1, at.x, at.y);
    if (!calm()) $('coin').firstElementChild.animate([{ transform: `scale(.93) rotate(${(Math.random() - 0.5) * 6}deg)` }, { transform: 'scale(1.03)' }, { transform: 'none' }], 150);
}
$('coin').addEventListener('pointerdown', (e) => { e.preventDefault(); tapCoin({ x: e.clientX, y: e.clientY }); });
$('coin').addEventListener('click', (e) => { if (!e.detail) { const m = mid($('coin')); tapCoin({ x: m.x + (Math.random() - 0.5) * 80, y: m.y + (Math.random() - 0.5) * 60 }); } });
$('balloon').addEventListener('pointerdown', (e) => { e.preventDefault(); if (G.balloon.until) { audio.play('pop', 1); run({ t: 'balloon' }); } });
$('sheet-body').addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-pop]'); if (!b || b.classList.contains('popped')) return; popBubble(+b.dataset.pop); });
const popBubble = (i) => { if (G.wrap.at > G.now) return; if (run({ t: 'pop', i }, press).ok) { audio.play('pop', Math.random()); navigator.vibrate?.(8); } };

document.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b) return; if (e.detail && !stack.length) b.blur(); if (!e.detail) press = mid(b); const d = b.dataset, off = b.getAttribute('aria-disabled') === 'true';
    if (d.act === 'cloud') { cloud.open(); return; }
    if ('close' in d) { audio.play('close'); close(topScreen()); pump(); return; }
    if (d.do) { const cmd = JSON.parse(d.do); if (cmd.t === 'reinstall' && !off && !b.sure) { b.sure = true; b.textContent = 'Really? Tap again'; return; } (PLAY[cmd.t] || run)(cmd); if (cmd.t === 'reinstall' && ui.sheet) close('sheet'); pump(); return; }
    if (off && !d.tab) { audio.play('no'); return; }
    if (d.tab) { if (d.tab !== tab) { tab = d.tab; audio.play('click'); $('panel').scrollTop = 0; render(); } return; }
    if (d.open) return tapIcon(d.open);
    if (d.amount) { ui.amount = d.amount === 'max' ? 'max' : +d.amount; audio.play('click'); } else if (d.bet) { ui.bet = +d.bet; audio.play('click'); } else if (d.page) { ui.page = +d.page; audio.play('click'); }
    else if (d.sym) { const i = +d.sym, at = ui.guess.indexOf(i); if (at >= 0) ui.guess.splice(at, 1); else if (ui.guess.length < 3) ui.guess.push(i); audio.play('click'); }
    else if (d.pop && !e.detail) popBubble(+d.pop);
    else if (d.hook) { run({ t: 'hook', id: d.hook }); now({ type: 'hook', id: d.hook }); } else if (b.id === 'sheet-hook') { if (!G.hooks[ui.sheet]) run({ t: 'hook', id: ui.sheet }); now({ type: 'hook', id: ui.sheet }); }
    else if (d.ad) now({ type: 'tv', what: d.ad, i: +d.i || 0 }); else if (d.adget) { close('modal'); const c = JSON.parse(d.adget), r = run(c); if (r.ok && c.what === 'chest') toast(`${D.AD.chest} minutes off`); pump(); }
    else if (d.off) { close('modal'); run({ t: 'offline' }); pump(); } else if (d.more) { close('modal'); run({ t: 'capsule', n: +d.more }); pump(); } else if (d.rate) { close('modal'); run({ t: 'rate' }); toast(THANKS[d.rate - 1]); pump(); }
    else if (d.act === 'start') start(); else if (d.act === 'settings' || d.act === 'howto') { audio.play('open'); if (d.act === 'howto') close('settings'); open(d.act); } else if (d.act === 'again') { ui.picked = null; audio.play('click'); } else if (d.act === 'rub') { ui.guess.pop(); audio.play('close'); } else if (d.act === 'scratchall') { ctrl?.finish(); }
    else if (d.act === 'done') { close('modal'); save(); mode = 'title'; $('btn-start').textContent = 'Come back in'; open('title'); toast('See you tomorrow!'); }
    else if (d.act === 'wipe') { if (!b.sure) { b.sure = true; b.textContent = 'Really delete everything? Tap again'; setTimeout(() => { b.sure = false; b.textContent = 'Delete everything and start over'; }, 4000); } else { clearSave(); G = S.newGame((Math.random() * 2 ** 31) | 0, clock()); popups.length = 0; b.sure = false; b.textContent = 'Delete everything and start over'; toast('All gone. Fresh as a daisy.'); save(); } }
    render();
});
/** Icons on the home screen: a single ready prize is taken on the spot, everything else opens its sheet. */
function tapIcon(id) {
    if (D.FEATURE[id] && !S.has(G, id)) return;       // Hooks and Trophies are always open
    const c = reds[id] && S.claims(G).find((x) => x.id === id);
    if (c && ['gift', 'play'].includes(id) && tab === 'home') { run(c.cmd); pump(); return; } openSheet(id);
}
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { const t = topScreen(); if (t && t !== 'title') { if (t === 'modal' && $('modal').dataset.p === 'offline') return; audio.play('close'); close(t); pump(); } else if (!t) { open('settings'); audio.play('open'); } return; }
    if (e.repeat || stack.length || mode !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space' && !(document.activeElement?.tagName === 'BUTTON' && document.activeElement.id !== 'coin')) { e.preventDefault(); const m = mid($('coin')); if (!m) return; tapCoin({ x: m.x + (Math.random() - 0.5) * 80, y: m.y + (Math.random() - 0.5) * 60 }); }
    else if (e.key >= '1' && e.key <= '5') { tab = TABLIST[e.key - 1][0]; audio.play('click'); render(); } else if (e.key === 'c' && S.has(G, 'claimall')) { press = mid($('allrow')); run({ t: 'claimAll' }); pump(); }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space' && document.activeElement?.id === 'coin') e.preventDefault(); });

// ------------------------------------------------------------------ settings, saving, the clock
$('version').textContent = `CLAIM ALL v${VERSION}. No purchases, no trackers, no adverts for things that exist.`;
$('set-sfx').value = set.sfx; $('set-music').value = set.music; $('set-calm').checked = set.calm;
for (const id of ['set-sfx', 'set-music', 'set-calm']) $(id).addEventListener('input', () => { Object.assign(set, { sfx: +$('set-sfx').value, music: +$('set-music').value, calm: $('set-calm').checked }); saveSettings(set); audio.setVolumes(set); });
let wiping = false;
const save = () => { if (!wiping && mode !== 'new') saveGame(G); };
const cloud = setupCloudSave({ game: 'game-189', keys: [SAVE_KEY], version: VERSION, summary: (s) => `Level ${s.data.level}, ${Object.keys(s.data.stickers).length} stickers`, flush: () => { if (G.stats.taps) save(); }, poll: true });
function start() { mode = 'play'; for (const f of D.FEATURES) new Image().src = src(f.icon); close('title'); audio.play('open'); S.resume(G, clock()); handle(G.events.splice(0), mid(null)); Object.assign(disp, { coins: G.coins, gems: G.gems, tickets: G.tickets }); render(); pump(); }
if (G.stats.taps) $('btn-start').textContent = 'Come back in';
stack.push('title'); $('btn-start').focus({ preventScroll: true });
document.addEventListener('visibilitychange', () => { if (mode !== 'play') return; if (document.hidden) save(); else { S.resume(G, clock()); handle(G.events.splice(0), mid(null)); render(); pump(); } });
window.addEventListener('pagehide', () => { if (mode === 'play') save(); });

let last = performance.now(), acc = 0, drawn = 0, saved = 0, bot = null, botT = 0;
function frame(t) {
    requestAnimationFrame(frame); const dt = Math.min(1, (t - last) / 1000), gap = (t - last) / 1000; last = t;
    if (mode === 'play') {
        if (gap > 5) S.resume(G, clock()); acc += dt;
        if (acc >= TICK) { S.tick(G, Math.min(acc, 1), clock()); acc = 0; if (bot && (botT += TICK) >= 0.2) { botT = 0; botSecond(G, bot, clock()); G.events = G.events.filter((e) => e.type !== 'tap'); } if (G.events.length) handle(G.events.splice(0), mid(null)); }
        for (const k of ['coins', 'gems', 'tickets']) { const goal = Math.max(0, G[k] - held[k]), d = goal - disp[k]; disp[k] = Math.abs(d) < (k === 'coins' ? Math.max(1, goal * 1e-5) : 0.6) ? goal : disp[k] + d * Math.min(1, dt * (d < 0 ? 14 : 5)); const s = fmt(k === 'coins' ? disp[k] : Math.round(disp[k])), e = $('cur-' + k).children[1]; if (e.textContent !== s) e.textContent = s; }
        const en = $('energy').children[1], hot = G.fever > G.now, v = hot ? (G.fever - G.now) / (D.COMBO.secs * 1000) : G.energy / D.ENERGY.max; en.firstElementChild.style.width = v * 100 + '%'; const es = hot ? 'FEVER' : `${Math.floor(G.energy)} / ${D.ENERGY.max}`; if (en.lastElementChild.textContent !== es) en.lastElementChild.textContent = es; document.body.classList.toggle('fever', hot);
        const co = G.now - G.combo.at < D.COMBO.gap * 1000 && G.combo.n > 4 ? `Combo ${G.combo.n}${hot ? '' : ` / ${D.COMBO.fever}`}` : ''; if ($('combo').textContent !== co) $('combo').textContent = co;
        const up = !!G.balloon.until && !stack.length; if ($('balloon').hidden === up) { $('balloon').hidden = !up; if (up) { $('balloon').style.setProperty('--y', 22 + Math.random() * 26 + '%'); $('balloon').style.animationDelay = `${-(D.BALLOON.stay - (G.balloon.until - G.now) / 1000)}s`; } }
        if (t - drawn > 200) { drawn = t; render(); pump(); } if (t - saved > 10000) { saved = t; save(); }
    }
    fx.frame(dt);
}
render(); requestAnimationFrame(frame);

if (DEBUG) window.__ca = { get G() { return G; }, get mode() { return mode; }, get tab() { return tab; }, ui, seen, audio, fx, S, D, speed, popups, stack, held, get busy() { return busy; }, get ctrl() { return ctrl; }, save, run, render, openSheet, close,
    /** Move the clock on; away = as if the page had been closed. */
    skip(ms, away = false) { offset += ms; (away ? S.resume(G, clock()) : S.tick(G, 0.01, clock())); handle(G.events.splice(0), mid(null)); render(); },
    level(n) { for (let i = 0; G.level < n && i < 99; i++) { G.xp = D.xpNeed(G.level); S.act(G, { t: 'tap' }, clock()); } G.events.length = 0; popups.length = 0; render(); }, give(o) { Object.assign(G, o); render(); }, autoplay(on = true) { bot = on ? makeBot({ taps: 1, reinstall: false }) : null; }, HOUR };
