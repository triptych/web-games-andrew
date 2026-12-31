// LUCKY TILT: boots the view, runs the ball, turns touches, keys and pads into commands, and walks from title to machine to scores.
// ?debug=1 exposes window.__lt for the dev/ harnesses; &fast=N runs the ball N times as fast.
import { COMBOS, loadX, VERSION, SAVE_KEY, STEP, MAX_FRAME, CHARGE } from './config.js';
import { $, toast } from '../../lib/core/dom.js';
import { Input } from '../../lib/core/input.js';
import { coarsePointer } from '../../lib/core/viewport.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { settings as store, slot, loadProgress, saveProgress, table, enter, today } from './save.js';
import { BALL } from './config.js';
import { pivot } from './sim/ball.js';
import { say as plain } from './sim/machines.js';
import { aimFor, footprint, hurry, newGame, act, step, serialize, deserialize } from './sim/game.js';
import { think, best, flips } from './sim/bot.js';
import { one, MACHINES, machine, rule, feats } from './sim/machines.js';
import { FOR } from './view/toys.js';
import { W, H, moves, gadget } from './sim/board.js';
import { View } from './view/view.js';
import { TRIM } from './view/table.js';
import { Audio } from './audio.js';
import { Hud } from './ui/hud.js';
import { Sheets } from './ui/sheets.js';

const params = new URLSearchParams(location.search), DEBUG = params.get('debug') === '1', FAST = DEBUG ? Math.max(1, +(params.get('fast') || 1)) : 1;
const settings = store.load(); if (!hadSettings() && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) settings.calm = true;
function hadSettings() { try { return !!localStorage.getItem(SAVE_KEY + '.settings'); } catch { return false; } }
let P = loadProgress();
const TUNE = params.get('tune') === '1', quality = params.get('q') || (settings.quality === 'auto' ? (coarsePointer() && (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'high') : settings.quality);
const audio = new Audio(); audio.setAll(settings);
const view = new View($('view'), $('pops'), { quality }), hud = new Hud(), sheets = new Sheets({ onUi: doUi });
const input = new Input({ actions: {}, padKeys: { 0: 'Enter', 1: 'Escape', 2: 'KeyT', 3: 'KeyH', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' } });
view.setCalm(settings.calm); dress();
/** Put on whatever has been bought and chosen. */
function dress() { view.skin(P.skin); view.fit(P); }
let G = null, mode = 'title', acc = 0, time = 0, last = performance.now(), idle = 0, botT = 0, auto = false, back = [], saveT = 0;
const seen = {}, touch = { l: false, r: false, ids: new Map() };
let sel = null, cur = null, drag = null, hold = null;      // the token picked, the keyboard's marker, a finger's drag, the plunger being pulled

// ------------------------------------------------------------------ events
view.onEvent = (e) => { if (mode === 'play') { if (e.type === 'clean' && coach) coach.n++; audio.event(e, G); buzz(e); audio.heat = (view.st.heat || 0) * 0.5; say(e); } };
view.onTier = (n) => { const g = $('glasscard'); g.classList.remove('hit'); void g.offsetWidth; if (n > 1) g.classList.add('hit'); };
view.onTally = (i) => { if (i === 9) audio.knock(); else audio.fm({ note: 76 + i * 4, ratio: 2, index: 3, dur: 0.09, vol: 0.1 }); };
view.onTarget = () => { audio.fm({ note: 88, ratio: 2, index: 3, dur: 0.08, vol: 0.12 }); if (settings.buzz) navigator.vibrate?.(14); };
view.onWon = () => { hud.clear(); hud.free = 0; };
view.onStar = (i) => { if (mode === 'play') { audio.fan([0, 4, 7, 11].slice(0, i + 1), 0.06); audio.knock(); } };
view.onBanner = (t, pts, tier, small) => { if (mode === 'play') { hud.banner(t, pts, tier, small && !(G.phase === 'ball' && tier >= 3) || (G.phase === 'ball' && tier < 3)); window.A11Y?.announce?.(t); } }; view.onLand = () => mode === 'play' && audio.tick();
function pump() { if (!G.events.length) return; const ev = G.events.splice(0); for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1; view.push(ev); }
/** A pulse in the hand for the coils, on phones that can. */
const PULSE = { flip: 8, bumper: 14, sling: 14, toast: 12, toyhit: 20, target: 10, launch: 30, bank: [20, 40, 20], tilt: [80, 50, 80, 50, 120], nudge: 40, mission: [30, 50, 60], saved: 30 }; let buzzT = 0;
function buzz(e) { const p = e.type === 'call' && e.tier > 2 ? [50, 40, 70] : PULSE[e.type]; if (!p || !settings.buzz || !navigator.vibrate || (time - buzzT < 0.05 && !Array.isArray(p))) return; buzzT = time; navigator.vibrate(p); }
let later = null;             // a swap asked for while the board was still falling: the token and which way
/** Play the waiting swap once the board is still, if that token is still there. */
function playLater() { const q = later; later = null; const a = G.cells.findIndex((t) => t?.id === q.id); if (a < 0) return; const c = a % W + q.dx, r = Math.floor(a / W) + q.dy; if (c >= 0 && r >= 0 && c < W && r < H && G.cells[r * W + c]) command({ t: 'swap', a, b: r * W + c }); }
function command(c) {
    if (mode !== 'play' || sheets.on || G.phase !== 'idle') return false; if (view.busy) { view.hurry(); return false; }
    const r = act(G, c); idle = 0; view.tokens.mark(view.tokens.pick2, null); if (!r.ok) { pump(); if (!r.shown) { audio.ui('no'); if (r.why) hud.tip(r.why); tipT = 2.2; } return false; } pick(null); pump(); save(); return true;
}
function save() { if (mode === 'play' && G && (G.phase === 'idle' || G.phase === 'ball' || G.phase === 'lost')) slot.save(G); }

// ------------------------------------------------------------------ teaching, one line at a time
/** The very first ball rolls at half speed, and is told when to flip, until two good flips have been made. */
/** A mouse and keys, not fingers. */
const FINE = !coarsePointer(); document.body.classList.toggle('fine', FINE);
let coach = null; function guided() { return coach && G.phase === 'ball' && !settings.auto && !auto; }
/** Which flipper the next ball is coming to, and in how many seconds (of the ball's own time). */
function incoming() {
    let best = null; for (const b of G.balls) { if (b.ride || b.hold > 0 || b.wait > 0 || b.vy < 0.5) continue; const g = BALL.g, d = pivot(-1).y - 0.15 - b.y; if (d < -0.5) continue; const t = d <= 0 ? 0 : (-b.vy + Math.sqrt(b.vy * b.vy + 2 * g * d)) / g, x = b.x + b.vx * t; if (!best || t < best.t) best = { t, k: x < W / 2 ? 'l' : 'r' }; } return best;
}
/** The first ball is coached: early warning, a ring closing on the right button, and time all but stands still until the first good flip. */
function guide(dt = 0) {
    if (!coach && G.phase === 'ball' && mode === 'play' && !settings.taught.split(',').includes('coach') && !settings.auto && !auto && settings.taught !== 'x') { coach = { n: 0, msg: '', side: '', age: 9, hold: 0, used: false }; }
    if (!coach) return; if (G.phase !== 'ball') { if (coach.n > 0) { settings.taught += ',coach'; store.save(settings); } coach = null; hud.tip(''); ringTo(''); return; }
    if (coach.n >= 2) { hud.tip('That’s it. Full speed!'); tipT = 2.5; settings.taught += ',coach,flip'; store.save(settings); coach = null; ringTo(''); return; }
    if (!view.live) return; const c = coach, f = flips(G), q = incoming(), near = q && q.t < 0.55, side = f.l ? 'l' : f.r ? 'r' : near ? q.k : ''; c.age += dt; c.lock = Math.max(0, (c.lock || 0) - dt);
    if (side && !c.lock && side !== c.side) { c.side = side; c.lock = 0.6; } else if (!side && c.age > 0.6) c.side = '';
    if ((f.l || f.r) && !c.used) { c.used = true; c.hold = c.n ? 0.8 : 1.6; c.side = f.l ? 'l' : 'r'; } if (!f.l && !f.r && (!q || q.t > 0.3)) c.used = false; c.hold = Math.max(0, c.hold - dt); if (hands0()) c.hold = 0;
    const K = { l: FINE ? 'Press ←' : 'Left', r: FINE ? 'Press →' : 'Right' }, msg = c.hold > 0 ? `Now! ${K[c.side]}!` : c.side ? `Get ready: ${K[c.side].toLowerCase()}` : FINE ? 'Press ← or → to lean it' : 'Tap a side to lean it';
    if (msg !== c.msg && (c.age > 0.6 || c.hold > 0)) { c.msg = msg; c.age = 0; hud.tip(msg, c.hold > 0 ? c.side : ''); } tipT = 1; ringTo(c.side, c.hold > 0 ? 0 : q ? Math.min(1, q.t / 0.55) : 1);
}
const hands0 = () => touch.l || touch.r || tapped.l > 0 || tapped.r > 0 || input.keys.has('ArrowLeft') || input.keys.has('ArrowRight');
function ringTo(side, k = 1) { for (const s of ['l', 'r']) { const e = $(s === 'l' ? 'flipL' : 'flipR'), v = s === side ? (1 + k * 0.9).toFixed(2) : ''; if (e.dataset.ring !== v) { e.dataset.ring = v; e.style.setProperty('--ring', v || 1); e.classList.toggle('ring', !!v); } } }
/** The toy is full: the player says when, and (but for the mouse) where. */
const AIM = { lay: 'Tap a spot for the bumpers', lanes: 'Tap a token for the first firefly', eat: 'Tap a colour to be eaten', disco: 'Tap where the silverball goes', plough: 'Tap the lower of two rows', drum: 'Tap the middle of the drum solo', party: 'Tap a colour to gather', fire: 'Tap where the flames should cross', wish: 'Tap a token to wish on' };
let aiming = false; const cue = $('btn-show');
function showTime() { if (mode !== 'play' || sheets.on || G.phase !== 'idle' || !G.toy.ready) return; if (view.busy) { view.hurry(); return; } cue.blur(); if (aiming) { aim(-1); return; } if (!settings.taught.split(',').includes('shown')) { settings.taught += ',shown'; store.save(settings); } const k = rule(G).mode; if (!AIM[k]) { command({ t: 'show', i: -1 }); return; } aiming = true; pick(null); audio.ui('pick'); point(aimFor(G)); hud.tip(AIM[k]); tipT = 60; tipQ = 'aim'; }
/** i: a cell; -1 calls it off. */
let foot = -1; const point = (i) => { if (i === foot) return; foot = i; view.foot(i >= 0 ? footprint(G, i) : null); };
function aim(i) {
    if (i >= 0 && !G.cells[i]) { const x = i % W, y = Math.floor(i / W); let b = -1, bd = 2.3; G.cells.forEach((t, k) => { const d = t ? Math.hypot(k % W - x, Math.floor(k / W) - y) : 9; if (d < bd) { bd = d; b = k; } }); if (b < 0) { audio.ui('no'); return; } i = b; }
    aiming = false; document.body.classList.remove('aiming'); point(-1); hud.tip(''); tipT = 0.3; tipQ = null; if (i >= 0 && G.cells[i]) command({ t: 'show', i }); }
cue.addEventListener('click', showTime);
/** The cue button hangs under the toy while it waits. */
function cueUp() { if (!aiming && foot >= 0) point(-1); const on = !!(mode === 'play' && !sheets.on && G.phase === 'idle' && G.toy.ready && !view.busy); if (on && cue.hidden) $('mission').classList.remove('say'); if (cue.hidden === on) cue.hidden = !on; document.body.classList.toggle('cued', on); document.body.classList.toggle('first', on && !settings.taught.split(',').includes('shown')); if (!on) { if (aiming && G.phase !== 'idle') aim(-1); return; } const on2 = !!rule(G).toyAt, [x, y] = view.stage.toScreen(view.ty[0] + (on2 ? 0 : 2.05), view.ty[1] - (on2 ? 0.95 : 0.3), 0.6); const low = document.body.classList.contains('portrait'); cue.style.left = low ? '' : `${x / Z}px`; cue.style.top = low ? '' : `${y / Z}px`; const t = aiming ? 'Cancel' : 'Showtime!'; if (cue.textContent !== t) cue.textContent = t; if (cue.dataset.on !== `${aiming}${G.m}`) { cue.dataset.on = `${aiming}${G.m}`; cue.setAttribute('aria-label', aiming ? 'Cancel the show' : `Start ${rule(G).toy.name}’s show`); } document.body.classList.toggle('aiming', aiming); }
const goal1 = () => { const m = rule(G), M = m.missions[G.mi]; return M ? M.goals.map((g) => plain(g, m)).join(', ') : ''; };
let tipT = 0, tipQ = null; const LESSONS = [['swap', () => G.turns === 0, () => `Drag a token to line up three. ${document.body.classList.contains('portrait') ? `${goal1()}.` : ''}`], ['cue', () => G.toy.ready && G.phase === 'idle' && !view.busy, () => `${rule(G).toy.name} is full. Tap Showtime!`], ['plunge', () => view.st.charge >= CHARGE.full && !(G.toy.ready && !settings.taught.split(',').includes('cue')), 'The plunger is lit. Hold it, aim for the arrow, let go.'], ['flip', () => G.phase === 'ball', () => (FINE ? 'Press ← and → to flip, N and M to nudge.' : 'Tap the left and right of the screen to flip.')], ['shot', () => G.phase === 'ball' && G.run.zone && G.run.t > 6, 'Shoot a flashing arrow. Flip early to go up your own side, late to go across.'], ['trick', () => G.phase === 'idle' && G.stat.run && G.charge > 60, () => machine(G.m).ballTip], ['bumper', () => G.m === 'sunny' && view.st.mi === 1, 'Match beside a pop bumper to ring it.'], ['load', () => loadX(G.peak || 0) > 1 && !view.busy, 'Ball power! That combo multiplies everything your next ball scores.'], ['pair', () => view.tokens && [...view.tokens.map.values()].some((t) => t.pair), 'Two specials are glowing. Drag one at the other, even across a gap.'], ['toy', () => view.st.fed >= 4, () => `${machine(G.m).toy.name} likes ${machine(G.m).tokens[machine(G.m).feed]}. Fill the lamps, then tap for a show.`], ['field', () => view.st.pfx > 1 && !view.busy && G.phase === 'idle', () => `Playfield X${view.st.pfx}: everything scores more, for ${G.pfxT} more swaps.`], ['bonus', () => view.st.bonusX > 1 && !view.busy && G.phase === 'idle', 'End bonus: paid out when the ball is over. Banks and words raise it.'], ['sig', () => machine(G.m).sig && G.cells.some((t) => t?.sp === 'bump'), () => `A ${machine(G.m).sig.name}! It ${machine(G.m).sig.does}.`], ['fire', () => G.cells.some((t) => t?.sp && t.sp !== 'silver'), 'A special! Match it, or tap it twice to set it off.'], ['turn', () => G.tables.length > 0, 'Tap a turntable’s hub to spin its four tokens.'], ['coil', () => G.m === 'moon' && view.st.mi === 0 && G.turns >= 7 && !view.busy && !G.gads.some((g) => g.n >= 4), () => { for (const g of G.gads) if (g.k === 'M') for (const j of [g.i - 1, g.i + 1, g.i - W, g.i + W]) if (G.cells[j]) view.fx.ring((j % W) - 3, 3.5 - Math.floor(j / W), 0x3ae0ff, 0.9, 1.6); return 'Match on a ringed square to charge the magnet.'; }], ['magnet', () => G.gads.some((g) => g.k === 'M' && g.n >= 4), 'The magnet is ready. Tap it.'], ['belt', () => G.m === 'deep' && G.turns < 2, 'The current moves two rows after every swap.'], ['ice', () => G.m === 'snow' && G.turns < 2, 'Frozen tokens can be matched, but not moved.'], ['boo', () => G.m === 'tea' && G.turns < 2, 'Match beside a ghost to shoo it.'], ['egg', () => G.m === 'dragon' && G.turns < 2, 'Clear what is under an egg and it will drop.'], ['up', () => G.m === 'moon' && G.turns < 2, 'Up here, tokens fall upwards.']];
function teach(dt) { if (G.phase === 'won' || G.phase === 'lost') { if (tipQ || tipT > 0) hud.tip(''); tipQ = null; tipT = 0; return; } tipT -= dt; if (tipT > 0) return; if (tipQ) { tipQ = null; hud.tip(''); tipT = 0.6; return; } if (view.busy) { hud.tip(''); return; } const done = settings.taught.split(','); for (const [k, when, text] of LESSONS) if (!done.includes(k) && when()) { tipQ = k; hud.tip(typeof text === 'function' ? text() : text); tipT = k === 'swap' ? 600 : 5; settings.taught += `,${k}`; store.save(settings); return; } hud.tip(''); }
/** What ends a tip early: doing the thing. Any swap clears whatever is left up. */
const LEARNT = { cue: ['toy'], swap: ['swap'], plunge: ['launch'], flip: ['flip'], shot: ['shot'], pair: ['combo'], fire: ['combo', 'fire'], toy: ['toy'], turn: ['turn'], magnet: ['magnet'], bumper: ['bumper'] };
function say(e) { if (e.type === 'nudge' && G.phase === 'idle' && G.tilt === 2) { hud.tip('Careful! One more nudge tilts it: three swaps gone.'); tipQ = 'x'; tipT = 3.5; } if (e.type === 'settle' || e.type === 'swap') talkT = Math.min(talkT, 0.15); if (tipQ && tipQ !== 'x' && (e.type === 'swap' || LEARNT[tipQ]?.includes(e.type))) tipT = 0; if (e.type === 'swap' && tipQ === 'swap') tipT = 0; if (e.type === 'launch') { tipT = 0; tipQ ||= 'x'; } }

// ------------------------------------------------------------------ picking and swapping
function pick(i) { sel = i; view.tokens.mark(view.tokens.pick, i ?? cur); }
/** Tap or press on a cell. */
function use(i) {
    if (aiming) { aim(i); return; }
    const g = gadget(G, i), t = G.cells[i]; if (g) { if (g.k === 'M') command({ t: 'magnet', i }); pick(null); return; } if (!t) { pick(null); return; }
    if (sel === i) { if (t.sp && t.sp !== 'silver') command({ t: 'fire', a: i }); else pick(null); return; }
    if (sel !== null && near(sel, i)) { const a = sel; pick(null); command({ t: 'swap', a, b: i }); return; } audio.ui('pick'); pick(i);
}
const near = (a, b) => Math.abs(a % W - b % W) + Math.abs(Math.floor(a / W) - Math.floor(b / W)) === 1;
const canvas = $('view');
window.addEventListener('pointerdown', () => audio.init(), { capture: true }); window.addEventListener('keydown', () => audio.init(), { capture: true });
canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || sheets.on) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } cur = null;
    if (view.live) { const s = e.clientX < view.stage.w / 2 ? 'l' : 'r'; touch.ids.set(e.pointerId, s); touch[s] = true; tapped[s] = 0.07; return; }
    if (view.busy) { view.hurry(); const t = view.pickToken(e.clientX, e.clientY); drag = t ? { late: t.id, x: e.clientX, y: e.clientY, id: e.pointerId, fresh: true } : null; return; } const h = aiming ? -1 : view.pickHub(e.clientX, e.clientY); if (h >= 0) { command({ t: 'turn', n: h }); return; } const i = view.pickCell(e.clientX, e.clientY); if (aiming) { drag = { aim: true, id: e.pointerId }; point(i); return; } if (G.toy.ready && view.pickToy(e.clientX, e.clientY)) { showTime(); return; } if (i < 0) { pick(null); return; } drag = { i, x: e.clientX, y: e.clientY, id: e.pointerId, was: sel }; if (sel === null || !near(sel, i)) { if (sel !== i && G.cells[i]) { audio.ui('pick'); pick(i); drag.fresh = true; } }
});
canvas.addEventListener('pointermove', (e) => { if (aiming && (drag?.aim || e.pointerType === 'mouse')) { const i = view.pickCell(e.clientX, e.clientY); if (i >= 0 || drag?.aim) point(i); return; } if (!drag || e.pointerId !== drag.id || (view.busy && !drag.late)) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, px = Math.max(12, cellPx() * 0.36); if (Math.hypot(dx, dy) < px) return; if (drag.late) { const q = Math.abs(dx) > Math.abs(dy); later = { id: drag.late, dx: q ? Math.sign(dx) : 0, dy: q ? 0 : Math.sign(dy) }; drag = null; if (!view.busy) playLater(); return; } const h = Math.abs(dx) > Math.abs(dy), c = drag.i % W + (h ? Math.sign(dx) : 0), r = Math.floor(drag.i / W) + (h ? 0 : Math.sign(dy)), a = drag.i; drag = null; pick(null); if (c >= 0 && r >= 0 && c < W && r < H && G.cells[a]) command({ t: 'swap', a, b: r * W + c }); });
const cellPx = () => { const a = view.stage.toScreen(0, 0), b = view.stage.toScreen(1, 0); return b[0] - a[0]; };
const lift = (e) => { const s = touch.ids.get(e.pointerId); if (s) { touch.ids.delete(e.pointerId); touch[s] = [...touch.ids.values()].includes(s); } if (drag && e.pointerId === drag.id) { const d = drag; drag = null; if (d.aim) { if (aiming && foot >= 0) aim(foot); return; } if (d.late) return; if (!d.fresh) use(d.i); else if (gadget(G, d.i)) use(d.i); } };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', (e) => { const s = touch.ids.get(e.pointerId); if (s) { touch.ids.delete(e.pointerId); touch[s] = false; } drag = null; });
const tapped = { l: 0, r: 0 };          // a tap shorter than a frame still flips

// plunger: hold to pull, let go to launch
const plug = $('btn-plunge'); function pull(at = performance.now()) { if (mode !== 'play' || sheets.on || G.phase !== 'idle' || hold) return; if (view.busy) { view.hurry(); return; } if (G.charge < CHARGE.full) { command({ t: 'plunge', power: 0 }); return; } hold = { t: 0, at }; audio.ui('pick'); } function release(sure = true, end = performance.now()) { if (!hold) return; const p = power(), brief = end - hold.at < 180; hold = null; if (!sure || brief) { audio.ui('no'); hud.tip(brief && sure ? 'Hold it down, then let go.' : 'Pull cancelled.'); tipQ = 'x'; tipT = 1.6; return; } command({ t: 'plunge', power: p }); }
const power = () => { const k = (hold.t * 0.62) % 2; return k < 1 ? k : 2 - k; };
plug.addEventListener('pointerdown', (e) => { e.preventDefault(); try { plug.setPointerCapture(e.pointerId); } catch { /* synthetic */ } pull(e.timeStamp); }); plug.addEventListener('pointerup', (e) => { const b = plug.getBoundingClientRect(), m = 40; release(e.clientX > b.left - m && e.clientX < b.right + m && e.clientY > b.top - m && e.clientY < b.bottom + m, e.timeStamp); }); plug.addEventListener('pointercancel', () => release(false)); plug.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) pull(); } }); plug.addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') release(); }); window.addEventListener('keyup', (e) => { if (e.code === 'KeyX') release(); }); window.addEventListener('blur', () => { hold = null; touch.ids.clear(); touch.l = touch.r = false; });
let nudgeQ = 0;
// During a run a nudge acts on finger-down: with a flipper held, a second finger makes no click at all. Keys and idle nudges use the click.
const shove = (d) => { nudgeQ = d; }; let shoved = 0;
for (const [id, d] of [['btn-nudge', -1], ['btn-nudge-r', 1]]) {
    $(id).addEventListener('pointerdown', (e) => { if (G?.phase !== 'ball') return; e.preventDefault(); shoved = performance.now(); shove(d); });
    $(id).addEventListener('click', () => { $(id).blur(); if (performance.now() - shoved < 700) return; if (G.phase === 'ball') shove(d); else if (id === 'btn-nudge') command({ t: 'nudge', d: Math.random() < 0.5 ? -1 : 1 }); });
}
// The flipper pads and the idle buttons share the corners of a phone. Thumbs still flipping as the ball drains must not nudge or launch:
// a corner tap counts as more flipping for a second after the run, and for as long as the same tapping goes on after that.
const CORNER = '#btn-nudge, #btn-plunge'; let flipAt = -1e9, overAt = -1e9, swallow = -1e9;
window.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !G) return; const t = performance.now(); if (G.phase === 'ball') { flipAt = t; return; }
    if (!e.target.closest?.(CORNER) || !(view.live || t - overAt < 1000 || t - flipAt < 900)) return; flipAt = swallow = t; e.preventDefault(); e.stopImmediatePropagation();
}, { capture: true });
window.addEventListener('click', (e) => { if (performance.now() - swallow < 700 && e.target.closest?.(CORNER)) { e.preventDefault(); e.stopImmediatePropagation(); } }, { capture: true });
$('btn-pause').addEventListener('click', () => pause());

$('mission').addEventListener('click', (e) => { if (e.target.dataset?.ui) { if (!view.busy && G.phase === 'idle') doUi(e.target.dataset.ui); return; } hud.explain(4); });
/** Between swaps the scoreboard takes turns: the machine, what is left to do, and how well the next ball is loaded. */
const TODO1 = { big: 'COMBO OF 14', ice: 'ICE', chain: 'CHAIN OF 4', hole: 'BALL TO SINK', boo: 'GHOST' }, TODO = { bumper: 'BUMPER HITS', bank: 'TARGET BANKS', toy: 'TOY SHOWS', spin: 'SPINS', letters: 'WORDS', lamps: 'LAMPS', turn: 'TURNTABLES', ice: 'ICE', saucer: 'AWARDS', special: 'SPECIALS', pair: 'SPECIAL PAIRS', big: 'COMBOS OF 14', boo: 'GHOSTS', magnet: 'MAGNETS', ball: 'BALL HITS', egg: 'EGGS', jackpot: 'JACKPOTS', shots: 'LIT SHOTS', toast: 'TOASTER HITS', orbit: 'ORBITS', hole: 'BALLS SUNK', chain: 'CHAINS OF 4', cups: 'TEACUP TRIPS', bridge: 'BRIDGE SHOTS' };
let heartT = 0;
/** Three swaps left and nothing to launch: the machine's heart starts to beat. */
function heart(dt) { const on = mode === 'play' && G.phase === 'idle' && !sheets.on && G.swaps > 0 && G.swaps <= 3 && G.charge < CHARGE.full && G.ball >= 2; document.body.classList.toggle('heart', on); if (!on) { heartT = 0; return; } if ((heartT -= dt) < 0) { heartT = 0.55 + G.swaps * 0.22; audio.beatHeart(); view.table.play('flash', 0.12); } }
let talkT = 0, talkN = 0, loaded = 1; function boardTalk(dt) {
    if (G.phase !== 'idle') { loaded = 1; return; } const x = loadX(G.peak || 0); if (x > loaded) { view.board.say(`NEXT BALL X${x}`, { top: `COMBO ${G.peak}`, fx: 'flash', hold: 1.6 }); hud.banner(`NEXT BALL X${x}`, null, 1, true); audio.fan([0, 4, 7, 12].slice(0, x), 0.07); } loaded = x;
    if ((talkT -= dt) > 0) return; talkT = 3; const m = rule(G), M = m.missions[G.mi], hu = Math.round(hurry(G) * (m.pay || 1) / 1000) * 1000, L = [m.title || m.name, ...(M && hu ? [`HURRY UP ${hu >= 1e6 ? `${(hu / 1e6).toFixed(1)}M` : `${Math.round(hu / 1000)}K`}`] : []), ...(M ? M.goals.map((g, i) => [g, g.n - (G.prog[i] || 0)]).filter(([, n]) => n > 0).map(([g, n]) => `${n} ${g.k === 'color' ? (n === 1 ? one(m.tokens[g.c]) : m.tokens[g.c]) : g.k === 'letters' ? m.word : g.k === 'toy' ? `${m.toy.name.split(' ').pop()} ${n > 1 ? 'SHOWS' : 'SHOW'}` : n === 1 ? (TODO1[g.k] || TODO[g.k].replace(/S$/, '')) : TODO[g.k]}`) : []), ...(x > 1 ? [`NEXT BALL X${x}`] : []), ...(G.pfx > 1 ? [`FIELD X${G.pfx}  ${G.pfxT} SWAPS`] : [])]; if (talkN % 7 === 6) view.board.show(G.m, 2.8); view.board.idle(L[talkN++ % L.length]);
}

// ------------------------------------------------------------------ keys
/** The rest of the pad: hold the right trigger (or R1) to pull the plunger, bumpers and triggers flip, the stick nudges. */
let padHeld = false, padStick = 0; function padPlay() {
    const g = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected), on = (i) => !!g?.buttons[i]?.pressed; if (!g) { if (padHeld) { padHeld = false; release(); } return; }
    if (mode !== 'play' || sheets.on) return; const live = G?.phase === 'ball', want = !live && (on(7) || on(5)); if (want && !padHeld) { padHeld = true; pull(); } else if (!want && padHeld) { padHeld = false; release(); }
    const x = g.axes[0] || 0, k = x > 0.6 ? 1 : x < -0.6 ? -1 : 0; if (live && k && k !== padStick) nudgeQ = k; else if (!live && k && k !== padStick) input.queue.push({ key: k > 0 ? 'ArrowRight' : 'ArrowLeft', pad: true }); padStick = k;
}
function keys() {
    const q = input.next(); if (!q) return; const k = q.key, D = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
    if (document.querySelector('.wg-cloud dialog[open], dialog[open]')) return;
    if (sheets.on || mode === 'title') { const root = sheets.on ? undefined : $('title'); if (D) { if (document.activeElement?.type === 'range' && D[0]) return; sheets.move(...D, root); } else if (k === 'Enter' && q.pad) document.activeElement?.click?.(); else if (k === 'Escape' || (k === 'KeyP' && sheets.id === 'pause')) esc(); return; }
    if (mode !== 'play') return; if (k === 'KeyT' && (G.toy.ready || aiming || !G.tables.length)) { showTime(); if (aiming && cur === null) { cur = Math.max(0, foot); view.tokens.mark(view.tokens.pick, cur); } return; } if (aiming && k === 'Escape') { aim(-1); return; } if (k === 'Escape' || k === 'KeyP') { pause(); return; }
    if (G.phase === 'ball') { if (k === 'KeyN' || k === 'KeyQ') nudgeQ = -1; else if (k === 'KeyM' || k === 'KeyE') nudgeQ = 1; else if (k === 'ArrowUp') { const b = G.balls[0]; nudgeQ = b && b.x > W / 2 ? -1 : 1; } return; }
    if (D) { if (view.busy) { view.hurry(); return; } if (cur === null) { cur = sel ?? Math.floor(H / 2) * W + 3; pick(sel); return; } const c = cur % W + D[0], r = Math.floor(cur / W) + D[1]; if (c < 0 || r < 0 || c >= W || r >= H) return; const n = r * W + c; if (sel !== null) { const a = sel; pick(null); cur = n; command({ t: 'swap', a, b: n }); pick(null); } else { cur = n; pick(null); if (aiming) point(n); } }
    else if (k === 'Space' || k === 'Enter') { if (view.busy) { view.hurry(); return; } if (cur === null) { cur = Math.floor(H / 2) * W + 3; pick(null); } else { const T = G.tables.findIndex((t) => cur === t.r * W + t.c); if (q.pad && sel === null && T >= 0) command({ t: 'turn', n: T }); else if (gadget(G, cur)) use(cur); else if (sel === cur) use(cur); else if (T >= 0 && sel === null && input.keys.has('ShiftLeft')) command({ t: 'turn', n: T }); else { audio.ui('pick'); pick(cur); } } }
    else if (k === 'KeyT' || k === 'KeyR') { const c = cur ?? 0, L = G.tables.map((t, n) => [Math.hypot(t.c + 0.5 - c % W, t.r + 0.5 - Math.floor(c / W)), n]).sort((a, b) => a[0] - b[0]); if (L.length) command({ t: 'turn', n: L[0][1] }); } else if (k === 'KeyX') pull(); else if (k === 'KeyN') command({ t: 'nudge', d: 1 }); else if (k === 'KeyH') hint();
}
function esc() { if (mode === 'title' && !sheets.on) return; if (['howto', 'settings', 'confirm'].includes(sheets.id)) doUi('back'); else if (sheets.id === 'pause') doUi('close'); else if (sheets.id === 'side') doUi('card', sheets.arg.id); else if (sheets.id === 'card') doUi('floor'); else if (sheets.id === 'floor' || sheets.id === 'shelf') doUi('title'); }
function hint() { const m = best(G); if (m && !view.busy) { view.tokens.mark(view.tokens.pick2, m.a); hintB = m.b; hintT = 0; } } let hintB = null, hintT = 0;
/** Flippers from every source at once. */
function hands() { const K = input.keys, pads = navigator.getGamepads?.() || [], gp = [...pads].find((p) => p?.connected), b = (i) => !!gp?.buttons[i]?.pressed; const a = settings.auto || auto ? flips(G) : {}; const o = { l: touch.l || tapped.l > 0 || K.has('ArrowLeft') || K.has('KeyA') || K.has('KeyZ') || K.has('Space') || b(4) || b(14) || a.l, r: touch.r || tapped.r > 0 || K.has('ArrowRight') || K.has('KeyD') || K.has('Slash') || K.has('Space') || b(5) || b(15) || a.r, nudge: nudgeQ }; nudgeQ = 0; return o; }

// ------------------------------------------------------------------ screens
function begin(g, deal = true) { choice = null; back.length = 0; tint(g.m); G = g; view.board.clear(); mode = 'play'; auto = false; $('title').hidden = true; sheets.close(); audio.play(G.m, FOR[G.m]); hud.show(true); hud.clear(); later = null; pick(cur = null); layout(); input.flush(); hold = null; tipQ = null; tipT = 0; idle = 0; view.wait = 9; view.set(G).then(() => { if (G !== g) return; if (deal) { view.deal(); audio.say(G.m, 3); } }); view.board.say(rule(G).missions[G.mi]?.name || '', { top: deal ? 'BALL 1' : 'WELCOME BACK', hold: 2.2 }); if (G.phase === 'lost') { const l = G; ended = l; sheets.open('lost', { G }); } }
/** One-use extras from the prize counter go into the next game that isn't the daily. */
function extras(g) {
    const U = P.using, take = (k) => { if (!U[k] || !P.extra[k]) return false; P.extra[k]--; U[k] = false; return true; };
    if (take('load')) g.peak = COMBOS[1].at; if (take('pull')) g.charge = Math.max(g.charge, 100); if (take('swaps')) g.swaps += 3; saveProgress(P); return g;
}
document.addEventListener('change', (e) => { const k = e.target?.dataset?.use; if (k) { P.using[k] = e.target.checked; saveProgress(P); } });
/** Two losses in a row on a machine, and the cat slips you a coin: two more swaps a ball until you win. */
const coin = (id, mod) => ((P.woe[`${id}.${mod || ''}`] || 0) >= 2 ? 2 : 0);
function start(a) { const [id, mod] = a.split(':'), t = mod === 'daily' ? today() : null; ended = null; P.plays++; saveProgress(P); begin(t ? newGame(t.m, t.seed, { mod: t.mod, day: t.day }) : extras(newGame(id, (Date.now() % 1e9) | 0, { mod, skin: P.skin, coin: coin(id, mod) }))); audio.ui('coin'); save(); if (G.coin) { toast($('toasts'), 'The cat slips you a coin: two more swaps a ball'); view.cat?.perform(2.4); } }
let ended = null;
/** The show is over and the game has ended one way or the other. */
/** The winning sheet: the score counts up, each star is stamped with a knock, the tickets fly in. */
function showOff(k, score, tickets) {
    const g = G, calm = settings.calm, T0 = performance.now(), D = calm ? 1 : 1500, alive = () => G === g && sheets.id === 'won'; setTimeout(function step() { if (!alive()) return; const e = sheets.in.querySelector('.big-score'), q = Math.min(1, (performance.now() - T0) / D); if (e) e.textContent = Math.round(score * (1 - (1 - q) ** 3)).toLocaleString('en-US'); view.board.score = view.board.shown = Math.round(score * (1 - (1 - q) ** 3) / 10) * 10; if (q === 1) { view.board.score = score; view.board.idle(`${k} STAR${k > 1 ? 'S' : ''}  ${rule(G).title || rule(G).name}`); } if (q < 1) requestAnimationFrame(step); }, 0);
    for (let i = 0; i < k; i++) setTimeout(() => { if (!alive()) return; audio.knock(); audio.fan([0, 4, 7 + i * 3], 0.05); view.stage.kick(0.2); view.fx.confetti((i - 1) * 2, 2, calm ? 6 : 22, 6); view.toy?.perform(1.4); }, calm ? 0 : 1500 + i * 420);
    if (!calm) setTimeout(() => { if (alive()) flyTickets(tickets); }, 1500 + k * 420);
}
function flyTickets(tickets) {
    if (settings.calm) return; { const to = sheets.in.querySelector('.tix')?.getBoundingClientRect(); if (!to) return; for (let i = 0; i < Math.min(10, tickets); i++) { const t = document.createElement('i'); t.className = 'fly'; t.style.left = `${to.right - 24}px`; t.style.top = `${to.top}px`; t.style.setProperty('--x', `${(Math.random() - 0.5) * 260}px`); t.style.setProperty('--y', `${120 + Math.random() * 160}px`); t.style.animationDelay = `${i * 70}ms`; document.body.append(t); setTimeout(() => t.remove(), 900 + i * 70); setTimeout(() => audio.tick(), 600 + i * 70); } }
}
/** Each way of playing keeps its own best score and its own five names. */
const keyOf = (g) => (g.day ? 'daily' : g.mod === 'b' ? `${g.m}.b` : g.mod === 'wizard' ? `${g.m}.w` : g.m);
let wonT = 0;
function finish(dt = 0) {
    if (ended === G) return; if (G.phase === 'won' && !settings.calm && (wonT += dt) < 1.6) { if (wonT === dt) { view.toy.perform(3.4); view.cat.perform(3); view.table.play('rain', 3); view.flapAll(); for (let i = 0; i < 6; i++) view.later(i * 0.25, () => { view.fx.confetti((i % 3 - 1) * 2.6, i % 2 ? 2 : -3, 26, 8); view.fx.shower(6); }); } return; } wonT = 0; if (G.phase === 'won') {
        ended = G; delete P.woe[`${G.m}.${G.mod || ''}`]; hud.clear(); const m = rule(G), B = G.mod === 'b', key = keyOf(G), book = B ? P.side : P.stars, real = !G.day && G.mod !== 'wizard', k = G.score >= m.stars[1] ? 3 : G.score >= m.stars[0] ? 2 : 1, had = book[G.m] || 0, i = MACHINES.findIndex((q) => q.id === G.m), T = table(P, key), rank = T.findIndex((r) => G.score > r[1]), got = award(), firstDaily = G.day && !P.daily[G.day], firstWiz = G.mod === 'wizard' && !P.wizard[G.m], tickets = 5 + (real ? Math.max(0, k - had) * 10 : 0) + Math.min(10, Math.floor(G.best / 8)) + got.length * 15 + (firstDaily ? 20 : 0) + (firstWiz ? 40 : 0); let first = null; if (G.mod === 'wizard') P.wizard[G.m] = 1; if (G.day) P.daily = { [G.day]: Math.max(P.daily[G.day] || 0, G.score) };
        if (real) book[G.m] = Math.max(had, k); P.best[key] = Math.max(P.best[key] || 0, G.score); P.tickets += tickets; if (real && P.open <= i + 1 && i + 1 < MACHINES.length) { P.open = i + 2; first = MACHINES[i + 1].name; woke = MACHINES[i + 1].id; } P.cleared = Object.keys(P.stars).length; slot.clear(); entry = rank >= 0 ? { G, name: P.name.padEnd(3).slice(0, 3) } : null; saveProgress(P); hud.show(false); hud.on = true; showOff(k, G.score, tickets); sheets.open('won', { got, G, k, first, tickets, rank, name: entry?.name || '', p: P });
    } else if (G.phase === 'lost') { ended = G; if (!G.day) P.woe[`${G.m}.${G.mod || ''}`] = (P.woe[`${G.m}.${G.mod || ''}`] || 0) + 1; const got = award(); P.tickets += got.length * 15; if (got.length) toast($('toasts'), `Feat done: +${got.length * 15} tickets`); P.best[keyOf(G)] = Math.max(P.best[keyOf(G)] || 0, G.score); saveProgress(P); save(); hud.show(false); hud.on = true; const T = table(P, keyOf(G)), rank = T.findIndex((r) => G.score > r[1]); entry = rank >= 0 ? { G, name: P.name.padEnd(3).slice(0, 3) } : null; sheets.open('lost', { G, rank, name: entry?.name || '', p: P }); }
}
/** Feats finished in this game that hadn't been before. */
function award() { const D = (P.feats[G.m] ||= {}), L = feats(G).filter((k) => !D[k]); for (const k of L) D[k] = 1; return L; }
let woke = null;               // a machine that has just been fixed, and not been seen to light up yet
let entry = null; function sign() { if (!entry) return; P.name = entry.name.replace(/ /g, 'A'); enter(P, keyOf(entry.G), P.name, entry.G.score); entry = null; saveProgress(P); }
function pause() { if (mode !== 'play' || sheets.on || G.phase === 'won') return; hold = null; audio.ui('close'); save(); hud.tip(''); back.length = 0; sheets.open('pause'); }
function title() {
    view.board.score = view.board.shown = 0;
    back.length = 0;
    sign(); save(); mode = 'title'; sheets.close(); hud.show(false); audio.play('title'); $('title').hidden = false; if (slot.has() && !slot.load()) slot.clear(); $('btn-continue').hidden = !slot.has(); $('btn-play').textContent = P.cleared ? 'The arcade' : 'Insert coin'; $('btn-play').classList.toggle('primary', !slot.has());
    G = newGame(MACHINES[P.cleared ? Math.floor(Math.random() * P.open) : 9].id, 7); G.demo = true; G.charge = 60; const d = G; view.set(G).then(() => { if (G === d) view.deal(); setTimeout(() => View.warm(slot.has() ? slot.load()?.m || 'sunny' : MACHINES[P.open - 1].id), 600); }); layout(); botT = 1.5; view.board.idle('INSERT COIN TO PLAY   LUCKY TILT'); audio.roll(0, 0); later = null; hud.clear(); (slot.has() ? $('btn-continue') : $('btn-play')).focus({ preventScroll: true });
}
const LET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';
function doUi(k, a) {
    if (k !== 'set') audio.ui(['close', 'back', 'title'].includes(k) ? 'close' : 'click');
    if (k === 'floor' || k === 'floor!') { sign(); if (k === 'floor!') { slot.clear(); if (mode === 'play') title(); } if (mode === 'play') { mode = 'title'; title(); } $('title').hidden = true; sheets.open('floor', { p: P, grid: settings.grid }); } else if (k === 'card') { View.warm(a); tint(a); sheets.open('card', { p: P, id: a }); }
    else if (k === 'hnext') sheets.step(+a || 0); else if (k === 'side') sheets.open('side', { p: P, id: a }); else if (k === 'daily') doUi('start', ':daily'); else if (k === 'start') { if (slot.has()) { const [id, mod] = a.split(':'); back.push(mod === 'daily' ? ['floor', { p: P, grid: settings.grid }] : mod === 'b' ? ['side', { p: P, id }] : ['card', { p: P, id, mode: mod || '' }]); const g = slot.load(); sheets.open('confirm', { title: 'Start a new game?', text: `There is a game in play on ${g ? machine(g.m).name : 'another machine'}. Starting here ends it.`, yes: 'Start new', ui: 'start!', a }); } else start(a); } else if (k === 'start!') start(a);
    else if (k === 'continue') { const g = slot.load(); if (g) begin(g, false); else { toast($('toasts'), 'That save could not be read.'); slot.clear(); title(); } } else if (k === 'again') { sign(); slot.clear(); start(G.day ? ':daily' : `${G.m}:${G.mod || ''}`); }
    else if (k === 'done') { sign(); const i = MACHINES.findIndex((m) => m.id === G.m), n = MACHINES[i + 1]; title(); $('title').hidden = true; if (woke) { const id = woke; woke = null; sheets.open('floor', { p: P, wake: id }); audio.coil(1.2, 70); setTimeout(() => { audio.knock(); audio.say(id, 6); audio.fan([0, 4, 7, 11, 14], 0.07); }, settings.calm ? 200 : 900); setTimeout(() => { if (sheets.id === 'floor' && sheets.arg.wake === id) sheets.open('card', { p: P, id }); }, settings.calm ? 1200 : 3000); return; } if (n && !G.mod && P.open > i + 1) sheets.open('card', { p: P, id: n.id }); else sheets.open('floor', { p: P, grid: settings.grid }); }
    else if (k === 'title') title(); else if (k === 'close') { sheets.close(); input.flush(); layout(); } else if (k === 'quit') title(); else if (k === 'restart') { back.push(['pause', {}]); sheets.open('confirm', { title: 'Restart this machine?', text: 'The score so far is lost.', yes: 'Restart', ui: 'restart!' }); } else if (k === 'restart!') { slot.clear(); start(G.day ? ':daily' : `${G.m}:${G.mod || ''}`); }
    else if (k === 'howto' || k === 'settings') { if (sheets.id) back.push([sheets.id, sheets.arg]); $('title').hidden = true; sheets.open(k, { s: settings }); } else if (k === 'back') { const b = back.pop(); if (b) sheets.open(...b); else if (mode === 'title') { sheets.close(); $('title').hidden = false; $('btn-play').focus({ preventScroll: true }); } else sheets.close(); }
    else if (k === 'set') { settings[a.k] = a.v; if (a.k === 'quality') { store.save(settings); toast($('toasts'), 'Picture quality changes the next time the game opens.'); return; } if (a.k === 'buzz' && a.v) navigator.vibrate?.(30); store.save(settings); audio.setAll(settings); view.setCalm(settings.calm); if (a.k === 'voice') audio.say('nice'); else if (a.k === 'sfx' && audio.free('try', 0.1)) audio.chime(4); }
    else if (k === 'shelf') { $('title').hidden = true; sheets.open('shelf', { p: P }); } else if (k === 'view') { settings.grid = !settings.grid; store.save(settings); sheets.arg.grid = settings.grid; sheets.open('floor', sheets.arg); } else if (k === 'inis') { sheets.arg.step = 1; sheets.render(); } else if (k === 'mode') { sheets.arg.mode = a; sheets.render(); } else if (k === 'tab') { sheets.arg.tab = a; sheets.render(); document.querySelector('.tabs [aria-pressed=true]')?.focus({ preventScroll: true }); } else if (k === 'use' || k === 'buy') { const [t, id, cost] = a.split(':'), [own, on] = { extra: ['extra', null], balls: ['skins', 'skin'], flippers: ['flips', 'flip'], toppers: ['toppers', 'topper'], room: ['room', null] }[t]; if (k === 'buy') { if (P.tickets < +cost) return; P.tickets -= +cost; if (t === 'extra') P.extra[id] = (P.extra[id] || 0) + 1; else P[own].push(id); audio.ui('coin'); } if (on) P[on] = id || null; saveProgress(P); dress(); if (mode === 'title') layout(); sheets.render(); }
    else if (k === 'ini' && entry) { const [i, d] = a.split(':').map(Number), s = [...entry.name]; s[i] = LET[(LET.indexOf(s[i]) + d + LET.length) % LET.length]; entry.name = s.join(''); sheets.arg.name = entry.name; const e = sheets.in.querySelectorAll('.inis b')[i]; if (e) { e.textContent = s[i]; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } }
    else if (k === 'lastcall' || k === 'encore') { sheets.close(); input.flush(); layout(); choice = k; } else if (k === 'match') { act(G, { t: 'match' }); const e = G.events.find((x) => x.type === 'match'); if (!e) return; spinReel(e); }
    else if (k === 'cloud') cloud.open(); else if (k === 'erase') { sheets.open('confirm', { title: 'Erase everything?', text: 'Every star, score and ticket goes. Settings stay.', yes: 'Erase', ui: 'erase!' }); back.push(['settings', { s: settings }]); } else if (k === 'erase!') { slot.clear(); P = null; try { localStorage.removeItem(SAVE_KEY); } catch { /* blocked */ } P = loadProgress(); mode = 'title'; back.length = 0; dress(); title(); toast($('toasts'), 'Progress erased.'); }
}
/** The cards beside the table are printed in the machine's own colours. */
function tint(id) { const T = TRIM[id], h = (n) => `#${n.toString(16).padStart(6, '0')}`, s = document.documentElement.style; s.setProperty('--m1', h(T[0])); s.setProperty('--m2', h(T[1])); s.setProperty('--m3', T[2]); }
/** The match reel: it ticks round, slows, and stops on the number the sim drew. */
function spinReel(e) {
    const g = G; let n = 0; const N = settings.calm ? 6 : 18; { const [x0, y0, x1, y1] = view.boardRect(); $('sheet').classList.toggle('drawing', y0 > -8 && x0 > -40 && x1 < view.stage.w + 40); } if (sheets.el.contains(document.activeElement)) document.activeElement.blur(); view.cat.perform(2.4); view.table.play('chase', 2.4); view.board.clear(); const tick = () => { if (G !== g || sheets.id !== 'lost') return; n++; const last = n >= N; Object.assign(sheets.arg, { drawn: true, roll: String(last ? e.draw : ((e.draw / 10 + n * 3) % 10) * 10).padStart(2, '0'), won: last && e.won }); view.board.say(`YOU ${String(e.mine).padStart(2, '0')}  DRAW ${sheets.arg.roll}`, { top: last ? (e.won ? 'IT MATCHED' : 'NO MATCH') : 'MATCH', now: true, hold: last ? 4 : 1, fx: 'still' }); if (e.shown) { /* already said */ } else audio.fm({ note: last ? 84 : 70 + n % 5, ratio: 2, index: 3, dur: 0.06, vol: 0.1 }); if (!last) { sheets.in.innerHTML = `<h2>Match</h2><div class="reel">${sheets.arg.roll}</div><p>Your number: <b>${String(e.mine).padStart(2, '0')}</b></p>`; setTimeout(tick, 60 + n * 9); return; } if (!e.shown) { e.shown = true; audio.knock(); view.stage.kick(0.3); setTimeout(tick, settings.calm ? 500 : 1300); return; } $('sheet').classList.remove('drawing');
        if (e.won) { entry = null; audio.knock(); audio.say('match', 9); view.fx.shower(30); view.table.play('rain', 2); ended = null; view.st = { ...view.st, ball: G.ball, swaps: G.swaps }; hud.sig = ''; hud.show(true); layout(); pump(); save(); } else { G.events.length = 0; slot.clear(); sheets.arg.tickets = 1 + G.mi * 3; P.tickets += sheets.arg.tickets; saveProgress(P); setTimeout(() => flyTickets(sheets.arg.tickets), 300); } sheets.render(); sheets.in.querySelector('.btn.primary')?.focus({ preventScroll: true }); }; tick();
}
const cloud = setupCloudSave({ game: 'game-197', keys: [SAVE_KEY, SAVE_KEY + '.game', SAVE_KEY + '.settings'], version: VERSION, flush: () => { save(); saveProgress(P); }, summary: () => `${P.cleared} machines cleared, ${Object.values(P.stars).reduce((a, b) => a + b, 0)} stars`, poll: true });

// ------------------------------------------------------------------ layout: the machine takes what the controls leave
let choice = null;             // last call or play on: kept until the table has settled, so a quick tap is never lost
let small1 = false; /** The little copy of the scoreboard: always on a small landscape screen, and anywhere else once the real one is out of the picture. */
let offT = 0; function copyBoard(dt) { let off = false; if (mode === 'play' && !small1) { const [x0, y0, x1, y1] = view.boardRect(), w = view.stage.w; off = Math.max(0, Math.min(y1, view.stage.h) - Math.max(0, y0)) * Math.max(0, Math.min(x1, w) - Math.max(0, x0)) < 0.55 * (y1 - y0) * (x1 - x0); } offT = off ? Math.min(0.3, offT + dt) : Math.max(0, offT - dt * 5); const was = !$('sideboard').hidden, on = mode === 'play' && !sheets.on && (small1 || (view.live && view.stage.w > 1100 && view.stage.w > view.stage.h && (was || off)) || (was ? offT > 0 : offT >= 0.3)); if (was !== on) $('sideboard').hidden = !on; view.table.blank = on && !small1 && !view.live; document.body.classList.toggle('side', on); }
/** During a run the small callouts keep clear of the card (which grows) and of the toy's face: under the card on a wide screen, over the arch on a short one, on the scoreboard's lower rail on a phone. */
let callK = ''; function callAt() {
    const w = view.stage.w, h = view.stage.h, k = `${hud.sk}|${w}|${h}|${Math.round(view.stage.eyeK * 20)}`; if (k === callK) return; callK = k; const [x] = view.stage.toScreen(0.1, 0.5, 0.3), c = $('callout').style, put = (a, b) => { c.left = `${Math.round(a)}px`; c.top = `${Math.round(b)}px`; };
    if (h > w * 1.05) put(x, Math.max(14, view.boardRect()[3] + 3)); else if (w > 1100 && h >= 500) { const q = $('s-shoot').getBoundingClientRect(); put(q.left + q.width / 2, q.bottom + 34); } else put(x, 26);
}
let Z = 1, lw = 0, lh = 0, lm = ''; function layout(force = true) {
    const w = view.stage.w, h = view.stage.h, out = view.live, glide = !force && w === lw && h === lh && lm.slice(0, -1) === mode + (hud.on ? 1 : 0), k = mode + (hud.on ? 1 : 0) + (sheets.id === 'won' || sheets.id === 'lost' ? 'w' : '') + (out ? 'b' : 'i'); if (!force && w === lw && h === lh && k === lm) return; lw = w; lh = h; lm = k; const por = h > w * 1.05; document.body.classList.toggle('portrait', por); document.body.classList.toggle('landscape', !por);
    const small = !por && h < 500, side = small ? Math.min(230, w * 0.26) : Math.max(150, Math.min(300, w * 0.23)); small1 = small; document.body.classList.toggle('wide', w > 900); document.body.classList.toggle('short', h < 500); document.documentElement.style.setProperty('--side', `${side}px`);
    view.layout(mode === 'title' ? (por ? { l: 0, r: 0, t: 46, b: Math.min(h * 0.5, 390) } : { l: w * 0.44, r: 16, t: 4, b: 4 }) : por ? { l: 0, r: 0, t: 4, b: 128 } : sheets.id === 'won' || sheets.id === 'lost' ? { l: Math.min(440, w * 0.44) + 10, r: 14, t: 4, b: 4 } : { l: side * (w >= 1500 && h >= 780 ? 1.25 : 1) + 6, r: small ? 118 : w > 1100 ? Math.min(330, w * 0.25) * (w >= 1500 && h >= 780 ? 1.25 : 1) + 18 : 124, t: 4, b: 4 }, por, mode === 'play' && !out, glide, mode === 'play' && out); { const s = document.documentElement.style, big = w >= 1500 && h >= 780; if (document.body.classList.contains('big') !== big) document.body.classList.toggle('big', big); Z = big ? 1.25 : 1; if (w > 1100 && !por && mode === 'play' && !out) { const a = view.stage.toScreen(-4.6, -7.6, 0)[0], b = view.stage.toScreen(5, -7.6, 0)[0]; s.setProperty('--inL', `${Math.max(0, Math.round((a - side * Z - 46) / Z))}px`); s.setProperty('--inR', `${Math.max(0, Math.round((w - b - Math.min(330, w * 0.25) * Z - 46) / Z))}px`); } } const S = (x, y, z) => view.stage.toScreen(x, y, z), m = S(0.1, 0.5, 0.3); if (out && !por) { const q = (w > 1100 || $('sideboard').hidden ? $('s-shoot') : $('sideboard')).getBoundingClientRect(); if (w > 1100 && q.height) hud.place(q.left + q.width / 2, q.bottom + 34, h * 0.42, S(0.1, 0.5, 0.3)[0]); else { const r = $('status').getBoundingClientRect(); hud.place(side / 2 + 10, Math.min(h - 130, Math.max(r.bottom, 100) + 22), h * 0.42, S(0.1, 0.5, 0.3)[0]); } } else hud.place(m[0], out ? view.boardRect()[3] + 17 : S(0, por ? 3.95 : 5.0, 0.4)[1], m[1]);
}

// ------------------------------------------------------------------ the frame
function frame(now) {
    requestAnimationFrame(frame); if (halt) return; const raw = Math.max(0, now - last) / 1000; last = now; advance(Math.min(MAX_FRAME, raw), raw);
}
let halt = false, wasLive = false;
function advance(dt, raw = dt) {
    time += dt; if (!DEBUG || TUNE) view.stage.tune(raw, view.loading); view.stage.resize(); layout(false); input._pollPad(); padPlay(); keys(); if (!G) return;
    const running = (mode === 'play' && !sheets.on) || mode === 'title'; for (const s of ['l', 'r']) tapped[s] = Math.max(0, tapped[s] - dt);
    if (running) {
        const live = view.live; if (mode === 'play') { hud.running(live); if (wasLive && !live) overAt = performance.now(); wasLive = live; }
        if (live) { acc += dt * FAST * view.scale * (guided() ? (coach.hold > 0 ? 0.05 : 0.6) : 1) * (mode === 'play' ? { relaxed: 0.72, fast: 1.2 }[settings.pace] || 1 : 1); const inp = mode === 'title' || auto ? { l: false, r: false, nudge: 0, ...flips(G, 0.1) } : hands(); if (mode === 'play') { hud.flip(inp.l, inp.r); hud.tilts(G.run.nudges); hud.shoot(G, machine(G.m)); } if (mode === 'play') { let v = 0; for (const b of G.balls) if (!(b.wait > 0) && !(b.hold > 0)) v = Math.max(v, b.ride ? b.ride.v : Math.hypot(b.vx, b.vy)); audio.roll(v, G.balls.length, G.balls.length ? G.balls[0].x / 3.5 - 1 : 0); } let n = 0; while (acc >= STEP && n++ < 30 * FAST && G.phase === 'ball') { step(G, inp, STEP); inp.nudge = 0; acc -= STEP; } if (G.phase !== 'ball') save(); } else { acc = 0; if (audio.balls) audio.roll(0, 0); }
        pump(); if (hold) { hold.t += dt; const p = power(), n = Math.floor(p * 14); plug.style.setProperty('--p', p.toFixed(3)); if (n !== hold.n) { hold.n = n; audio.creak(p); if (settings.buzz) navigator.vibrate?.(4); } } if (plug.classList.contains('held') !== !!hold) plug.classList.toggle('held', !!hold); if (plug.classList.contains('on') !== !!(hold && view.onLane)) plug.classList.toggle('on', !!(hold && view.onLane));
        if (mode === 'play') { guide(raw); if (!coach) teach(dt); if (!(view.showing > 0)) hud.show1(dt); hud.ladder(view.table.ladderN || 1, view.busy ? view.st.combo || 0 : 0); cueUp(); copyBoard(dt); if (!$('sideboard').hidden) { const a = $('sideboard'), b = view.board.canvas; if (a.width !== b.width) { a.width = b.width; a.height = b.height; } a.getContext('2d').drawImage(b, 0, 0); } view.st.load = G.phase === 'ball' ? G.run.x : view.busy ? view.st.load ?? loaded : loadX(G.peak || 0); hud.update(G, view.st); { const l = G.phase === 'won' && $('s-last'); if (l) { const v = view.board.shown.toLocaleString('en-US'); if (l.textContent !== v) l.textContent = v; } } if (!live) hud.fed(machine(G.m), view.st.fed || 0, view.need || 12, !!G.toy.ready && !view.busy); if (choice && !view.busy && G.phase === 'idle') { const k = choice; choice = null; command({ t: k }); hud.key = ''; if (k === 'encore') audio.say('jackpot', 5); } else if (G.encore === 'ask' && !choice && !view.busy && G.phase === 'idle' && !sheets.on && !hud.q.length && hud.free <= -0.35 && !auto) { audio.knock(); sheets.open('encore', { G }); } if (later && !view.busy && G.phase === 'idle') playLater(); if (!view.busy && (G.phase === 'won' || G.phase === 'lost') && !hud.q.length && hud.free <= -0.35) finish(dt); if (!view.busy && G.phase === 'idle') { idle += dt; if (settings.hints && idle > 9) { idle = 4; hint(); } if (hintB !== null) { hintT += dt; const on = view.tokens.pick2.visible; if (on && hintT > 0.5) { hintT = 0; const i = hintB; hintB = view.tokens.pick2.at ?? i; view.tokens.pick2.at = i; view.tokens.mark(view.tokens.pick2, i); } } } if ((saveT += dt) > 15) { saveT = 0; save(); } }
        if ((mode === 'title' || auto) && !view.busy && G.phase === 'idle' && (botT -= dt) < 0) { botT = auto ? 0.15 : 0.9; const c = think(G, 0.8); if (c) act(G, c); if (mode === 'title' && G.turns > 14) { G.turns = 0; G.swaps = 12; } }
        if (mode === 'title' && (G.phase === 'won' || G.phase === 'lost') && !view.busy) { G = newGame(G.m, (time * 1000) | 0); G.demo = true; view.set(G); view.deal(); }
        if (mode === 'title' && !view.table.show) view.table.play('attract', 1e9);
    }
    heart(dt); if (mode === 'play' && !view.busy && !sheets.on) boardTalk(dt);
    if (mode === 'play' && view.live) callAt(); if (sheets.on && !$('tip').hidden) { hud.tip(''); tipQ = null; tipT = 0; }
    if (!$('tip').hidden) { const w = view.stage.w, own = !document.body.classList.contains('portrait') && !view.live && !document.body.classList.contains('short'); const y = own ? `${Math.round($('mission').getBoundingClientRect().bottom / Z + 12)}px` : ''; if ($('tip').style.top !== y) $('tip').style.top = y; }
    document.body.classList.toggle('show', mode === 'play' && (view.stage.eye?.amount || 0) > 0.4); document.body.classList.toggle('closeup', mode === 'play' && (view.stage.eye?.amount || 0) > 0.2 && G.phase !== 'ball');
    if (mode !== 'title' && view.table.show === 'attract') view.table.play(null, 0); view.frame(running ? dt : dt * 0.0001, time, { aim: hold ? power() : null });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); window.addEventListener('pagehide', () => { save(); });
$('version').textContent = `v${VERSION}`; title(); requestAnimationFrame((t) => { last = t; frame(t); });

if (DEBUG) window.__lt = {
    get G() { return G; }, set G(g) { G = g; }, get mode() { return mode; }, get busy() { return view.busy || G.events.length > 0; }, get P() { return P; }, get sel() { return sel; }, get cur() { return cur; }, get held() { return !!hold; }, view, hud, sheets, audio, input, seen, settings, slot, doUi, moves: () => moves(G), best: () => best(G), act: command, today,
    /** What a mission asks for, as finished counts. */ goals: (k) => rule(G).missions[k].goals.map((g) => g.n),
    /** Straight onto a machine. */ start(id = 'sunny', seed = 1, o = {}) { ended = null; begin(newGame(id, seed, o)); return G; },
    /** Drop every waiting picture and show the board as it is. */ settle() { pump(); view.queue.length = 0; view.wait = 0; return view.set(G); },
    /** The bot plays n turns now, unseen. */ ff(n = 1) { for (let k = 0; k < n && G.phase === 'idle'; k++) { const c = think(G, 1); if (!c || !act(G, c).ok) break; while (G.phase === 'ball') step(G, flips(G), STEP); } for (const e of G.events.splice(0)) seen[e.type] = (seen[e.type] || 0) + 1; return this.settle(); },
    /** Stop the clock, then move it by hand: tick(seconds) runs 60 frames a second and draws only the last. */ halt(on = true) { halt = on; last = performance.now(); }, tick(sec) { halt = true; const n = Math.max(1, Math.round(sec * 60)); view.stage.mute = true; for (let k = 0; k < n; k++) { if (k === n - 1) view.stage.mute = false; advance(1 / 60); } }, /** Until the show is over. */ calm(max = 30) { halt = true; view.stage.mute = true; let t = 0; while ((view.busy || G.events.length || G.phase === 'ball') && t < max) { advance(1 / 60); t += 1 / 60; } view.stage.mute = false; advance(1 / 60); return t; },
    /** The machine's pictures are in and the deal has begun. */ async ready() { while (view.loading || !view.stage.warmed) await new Promise((r) => setTimeout(r, 30)); await new Promise((r) => setTimeout(r, 0)); },
    autoplay(on = true) { auto = on; }, open(n) { P.open = n; }, newGame, serialize, deserialize,
    /** Where a cell is on the screen. */ at(i) { return view.stage.toScreen(i % W + 0.5 - W / 2, H / 2 - Math.floor(i / W) - 0.5, 0.3); }, hub(n) { const T = G.tables[n]; return view.stage.toScreen(T.c + 1 - W / 2, H / 2 - T.r - 1, 0.3); },
};
