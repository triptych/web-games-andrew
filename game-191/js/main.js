// BULKHEAD: boots the view, runs the fixed-step simulation, routes input and events, and moves between screens.
// ?debug=1 exposes window.__bh for the dev/ harnesses; &fast=N runs N times the simulation per frame.

import { VERSION, STEP, MAX_FRAME, SAVE_KEY, FINAL_DECK } from './config.js';
import { $, $$, fmtTime } from '../../lib/core/dom.js';
import { Input } from '../../lib/core/input.js';
import { debugFlags, makeStepper, makeEventPump } from '../../lib/core/loop.js';
import { coarsePointer } from '../../lib/core/viewport.js';
import { Smooth } from './view/smooth.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { settings as store, slot, storageAvailable } from './save.js';
import { newGame, step, act, storyQuests } from './sim/game.js';
import { ENEMIES } from './sim/data/enemies.js';
import { PEOPLE } from './sim/data/story.js';
import { los } from './sim/nav.js';
import { hurtMech } from './sim/combat.js';
import { makeBot, botInput, botShop } from './sim/bot.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Hud } from './ui/hud.js';
import { Screens, INTRO, ENDING } from './ui/screens.js';
import { pointers } from './ui/map.js';

const { DEBUG, FAST, params } = debugFlags();
const settings = store.load(); if (params.get('q')) settings.quality = params.get('q');
const quality = settings.quality === 'auto' ? (coarsePointer() && (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'high') : settings.quality;
const canvas = $('view'), audio = new Audio(); audio.setVolumes(settings.sfx, settings.music);
const view = new View(canvas, $('over'), { quality });
const input = new Input({
    actions: { dash: ['Space', 'ShiftLeft', 'ShiftRight'], rocket: ['KeyQ'], use: ['KeyE', 'KeyF'], swap: ['KeyR'] },
    padKeys: { 0: 'Enter', 1: 'Escape', 4: 'KeyQ', 5: 'KeyE', 8: 'KeyM', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' }, padActions: { 0: 'dash', 2: 'use', 3: 'swap', 6: 'rocket' },
});
const aim = { stick: { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 } };
const mouse = { x: innerWidth / 2, y: innerHeight / 3, down: false, on: false };
let G = null, mode = 'title', time = 0, last = performance.now(), saveT = 0, bot = null, wasOn = false, touchUse = false, target = null, targetT = 0, tip = null, tipDone = 0, busy = false;
const stepper = makeStepper({ step: STEP, maxFrame: MAX_FRAME, fast: FAST }), smooth = new Smooth();

// ------------------------------------------------------------------ screens
const ui = { settings };
const hud = new Hud(ui);
const screens = new Screens({ getG: () => G, onAct: doAct, onUi: doUi, settings, audio });
const cloud = setupCloudSave({ game: 'game-191', keys: [SAVE_KEY], version: VERSION, flush: () => save(), summary: (s) => { const P = s?.data?.P; return P ? `Best deck ${P.best}, ${P.cores} cores, ${P.runs} runs` : 'A game'; }, poll: true });

function save() { if (G && mode === 'play') slot.save(G); }
function doAct(c, btn) {
    const r = act(G, c); if (!r.ok) { audio.ui('no'); if (r.why) hud.toast(r.why, 'bad'); }
    else if (c.t === 'perk' && screens.id === 'perkpick' && !G.R.owed) { descend(); return; }
    else if (c.t === 'claim' && r.done) hud.say(c.who, r.done, true);
    else if (c.t === 'use' && screens.id === 'hold' && G.phase === 'deck' && !G.left) { pump.drain(G); close(); return; }
    pump.drain(G); if (screens.on) screens.render(); save(); void btn;
}
function doUi(k, a) {
    if (k !== 'set') audio.ui(k === 'close' || k === 'back' ? 'close' : 'click');
    if (k === 'new') { if (slot.has()) { G ||= newGame(1); screens.open('confirm', { title: 'Start over?', text: 'This erases the game saved here: cores, upgrades, achievements and all. If Dolly is only lost, press Continue instead.', yes: 'Start over', ui: 'really-new' }); $('title').hidden = true; } else begin(newGame(seed()), true); }
    else if (k === 'really-new') begin(newGame(seed()), true);
    else if (k === 'continue') { const g = slot.load(); if (g) begin(g); else hud.toast('That save could not be read', 'bad'); }
    else if (k === 'howto' || k === 'settings') { G ||= slot.load() || newGame(1); screens.back = mode === 'title' ? 'title' : screens.id; $('title').hidden = true; screens.open(k); }
    else if (k === 'back') { const b = screens.back; screens.back = null; if (mode === 'title') { save2(); toTitle(); } else if (b && b !== 'title') screens.open(b); else close(); }
    else if (k === 'cloud') cloud.open(); else if (k === 'close') close(); else if (k === 'hold') screens.open('hold');
    else if (k === 'quit') { save(); toTitle(); } else if (k === 'descend') descend(); else if (k === 'topside') travel(() => act(G, { t: 'topside' }));
    else if (k === 'again') travel(() => act(G, { t: 'newrun' })); else if (k === 'retire') travel(() => act(G, { t: 'newrun' })); else if (k === 'deeper') { act(G, { t: 'deeper' }); screens.open('cleared'); save(); }
    else if (k === 'sellall') { for (let i = G.R.hold.length - 1; i >= 0; i--) act(G, { t: 'sell', i }); pump.drain(G); screens.render(); save(); }
    else if (k === 'bench-guns' || k === 'bench-frame' || k === 'bench-wall') { screens.benchV = k.slice(6); screens.render(); }
    else if (k === 'talk-next' || k === 'talk-skip') { const A = screens.arg; if (k === 'talk-next' && A.i < A.lines.length - 1) { A.i++; screens.render(true); } else A.then(); }
    else if (k === 'erase') screens.open('confirm', { title: 'Erase all progress?', text: 'Cores, upgrades, achievements, logs: everything saved in this browser for Bulkhead.', yes: 'Erase', ui: 'really-erase' });
    else if (k === 'really-erase') { slot.clear(); G = null; mode = 'title'; toTitle(); hud.toast('Erased'); }
    else if (k === 'set') { if (a.k === 'assist') { act(G, { t: 'assist', v: +a.v }); if (mode === 'title') save2(); } else { settings[a.k] = a.v; store.save(settings); } apply(); if (a.k === 'sfx' || a.k === 'music') audio.setVolumes(settings.sfx, settings.music); }
}
const seed = () => (Date.now() % 1e9) | 0;
const save2 = () => { if (G && slot.has()) slot.save(G); };
function apply() { view.stage.calm = settings.calm; view.nums = settings.numbers; deck(); }
function talk(lines, then, bg, end) { screens.open('talk', { lines, i: 0, then, bg, end }); }
function close() { screens.close(); if (G?.left && G.phase === 'deck') screens.open('cleared'); else if (G?.phase === 'dead') screens.open('dead'); else if (G?.phase === 'won') screens.open('won'); }
/** Cover the change of place with a short fade; the new deck is built and drawn once while it is dark. */
function travel(fn) { if (busy) return; busy = true; $('fade').classList.add('on'); setTimeout(() => { const r = fn(); screens.close(); if (r && !r.ok) { hud.toast(r.why, 'bad'); if (G.left) screens.open('cleared'); } pump.drain(G); view.frame(G, 0, time, { on: false }); save(); input.flush(); setTimeout(() => { busy = false; $('fade').classList.remove('on'); }, 60); }, DEBUG && FAST > 1 ? 0 : 140); }
function descend() { if (G.R.owed) { act(G, { t: 'offer' }); screens.open(G.phase === 'topside' ? 'perkpick' : 'cleared'); return; } travel(() => act(G, { t: 'descend' })); }

function begin(g, fresh) {
    G = g; mode = 'play'; screens.close(); hud.clear(); hud.c = {}; $('title').hidden = true; $('hud').hidden = false; view.L = null; stepper.reset(); input.flush(); document.activeElement?.blur?.(); tip = null; apply(); view.frame(G, 0, time, { on: false }); save();
    if (!storageAvailable()) hud.toast('This browser blocks saving: progress lasts until you close the page', 'bad');
    if (fresh || !G.P.intro) talk(INTRO, () => { act(G, { t: 'intro' }); close(); save(); }, 'bg-topside', 'Let’s go'); else close();
}
function toTitle() {
    mode = 'title'; screens.close(); hud.clear(); $('hud').hidden = true; $('touch').hidden = true; document.body.classList.remove('sight'); $('title').hidden = false; audio.play('topside');
    const g = slot.has() ? slot.load() : null; G = g; $('btn-continue').hidden = !g; $('btn-new').classList.toggle('primary', !g); if (g) $('btn-continue').textContent = g.phase === 'topside' ? 'Continue: Topside' : g.phase === 'dead' ? 'Continue: next Dolly' : `Continue: deck ${g.L.deck}`;
    $('version').textContent = `v${VERSION}${g ? `. Best deck ${g.P.best}, ◆${g.P.cores} cores` : ''}`; ($('btn-continue').hidden ? $('btn-new') : $('btn-continue')).focus({ preventScroll: true });
}
$('title').addEventListener('click', (e) => { const b = e.target.closest('[data-ui]'); if (b) doUi(b.dataset.ui, b); });
function pause() { if (mode === 'play' && !screens.on && !busy && G.phase !== 'dead') { audio.ui('open'); save(); screens.open('pause'); } }

// ------------------------------------------------------------------ events
const pump = makeEventPump((g, ev) => view.onEvents(g, ev), (g, ev) => audio.onEvents(g, ev), (g, ev) => hud.onEvents(g, ev), (g, ev) => {
    for (const e of ev) {
        if (e.type === 'open') { if (e.screen === 'cleared') { const r = act(G, { t: 'leave' }); if (r.ok && G.phase === 'deck') { screens.open('cleared'); save(); } } else { screens.line = {}; screens.open(e.screen); } }
        else if (e.type === 'won') { talk(ENDING, () => screens.open('won'), 'bg-won', 'Come up'); save(); }
        else if (e.type === 'dead') { screens.open('dead'); save(); }
        else if (e.type === 'questdone') hud.toast(`${e.name}: +${e.cores} cores, +¢${e.scrip}`, 'core');
        else if (e.type === 'topside' || e.type === 'newrun') { hud.clear(); hud.banner('', 'Topside', 'Forty-one people and a kettle'); }
        else if (e.type === 'hurt' && e.hull && navigator.vibrate && input.lastDevice === 'touch') try { navigator.vibrate(30); } catch { /* not allowed */ }
    }
});
view.stepSound = () => audio.step1();

// ------------------------------------------------------------------ input
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; input.lastDevice = 'keys'; } });
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; if (e.button === 0) mouse.down = true; else if (e.button === 2) input.press('rocket'); else input.press('swap'); });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && e.button === 0) mouse.down = false; }); addEventListener('blur', () => { mouse.down = false; touchUse = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault()); let wheelT = 0; canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (performance.now() - wheelT > 180) { wheelT = performance.now(); input.press('swap'); } }, { passive: false });
addEventListener('keydown', (e) => { if (e.code === 'Tab' && mode === 'play' && !screens.on) e.preventDefault(); if (mode === 'play' && !screens.on && document.activeElement?.tagName === 'BUTTON' && ['Space', 'Enter'].includes(e.code)) { e.preventDefault(); document.activeElement.blur(); } }, { capture: true });
input.bindStick($('stick-zone'), $('stick'), $('stick').lastElementChild); Input.prototype.bindStick.call(aim, $('aim-zone'), $('aim'), $('aim').lastElementChild);
input.bindButton($('tb-dash'), () => input.press('dash')); input.bindButton($('tb-rocket'), () => input.press('rocket')); input.bindButton($('tb-swap'), () => input.press('swap')); input.bindButton($('tb-use'), () => { touchUse = true; input.press('use'); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) $('tb-use').addEventListener(ev, () => { touchUse = false; });
$('h-hold').addEventListener('click', (e) => { const b = e.target.closest('[data-quick]'); if (!b) return; b.blur(); if (b.dataset.quick === 'hold') openPack('hold'); else quick(+b.dataset.quick); });
for (const i of [0, 1]) $(`h-gun${i}`).addEventListener('click', (e) => { e.currentTarget.blur(); if (G.R.gi !== i) doAct({ t: 'swap' }); }); $('h-map').addEventListener('click', () => openPack('map')); $('btn-pause').addEventListener('click', pause);
function openPack(id) { if (mode === 'play' && !screens.on && !G.R.over) { audio.ui('open'); screens.open(id); } }
function quick(i) { if (G.R.hold[i] && !G.R.over) { const r = act(G, { t: 'use', i }); if (!r.ok) { audio.ui('no'); if (r.why) hud.toast(r.why, 'bad'); } } }
const isTouch = () => settings.touch === 'on' || (settings.touch === 'auto' && (input.lastDevice === 'touch' || (coarsePointer() && !mouse.on)));
/** Where Dolly may stand on a touch screen: clear of the buttons and the bars. Measured, so it follows the stylesheet. */
let safeKey = '', safeBox = null;
function safeArea() {
    const w = innerWidth, h = innerHeight, tall = h > w, key = `${w}x${h}${$('touch').hidden}${$('h-boss').hidden}`; if (key === safeKey) return safeBox; safeKey = key;
    if ($('touch').hidden) return (safeBox = null);
    const d = $('tb-dash').getBoundingClientRect(), r = $('h-boss').hidden ? $('h-mech').getBoundingClientRect() : $('h-boss').getBoundingClientRect(), a = $('stick').getBoundingClientRect();
    return (safeBox = tall ? { x0: 56, x1: w - 56, y0: Math.min(r.bottom + 42, d.top - 90), y1: d.top - 56 } : { x0: a.left + 105, x1: d.left - 48, y0: r.bottom + 34, y1: h - 96 });
}
function deck() { const t = isTouch(), on = mode === 'play'; document.body.classList.toggle('touch', t && on); $('touch').hidden = !(t && on) || screens.on; }
input.onTouch = deck;
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => audio.init(), { capture: true });

function presses() {
    const p = input.next(); if (!p) return; const k = p.key, modal = $$('dialog[open]').length; if (modal) return;
    if (screens.on || mode === 'title') {
        const id = screens.id; if (k === 'ArrowDown') screens.move(0, 1); else if (k === 'ArrowUp') screens.move(0, -1); else if (k === 'ArrowLeft') screens.move(-1, 0); else if (k === 'ArrowRight') screens.move(1, 0);
        else if (k === 'KeyQ') screens.tab(-1); else if (k === 'KeyE') screens.tab(1); else if (k === 'Enter' && p.pad) document.activeElement?.click?.();
        else if (['Escape', 'KeyP', 'KeyM', 'KeyI', 'KeyB', 'Tab'].includes(k) && screens.on && !['cleared', 'dead', 'won', 'talk', 'perkpick'].includes(id)) { if (k === 'KeyM' && id === 'hold') screens.open('map'); else if (['howto', 'settings', 'confirm'].includes(id)) doUi('back'); else if (k !== 'Tab') { audio.ui('close'); close(); } }
        else if (k === 'Escape' && id === 'talk') doUi('talk-skip');
        return;
    }
    if (busy) return; if (k === 'Escape' || k === 'KeyP') pause(); else if (k === 'KeyM' || k === 'Tab') openPack('map'); else if (k === 'KeyI' || k === 'KeyB') openPack('hold'); else if (/^Digit[1-4]$/.test(k)) quick(+k[5] - 1); else if (p.pad && k.startsWith('Arrow')) quick({ ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[k]);
}
/** The xeno Dolly would pick for herself: near, in sight, awake before asleep. */
function pick(range, near) {
    const m = G.m; let b = null, bd = 1e9;
    for (const f of G.foes) { if (f.spawnT > 0 || (f.k === 'choir' && G.bossId && !f.lit) || (f.k === 'stalker' && !(f.vis > 0) && Math.hypot(f.x - m.x, f.y - m.y) > 4)) continue; let d = Math.hypot(f.x - m.x, f.y - m.y) - f.r; if (d > range || (f.room >= 0 && !G.seen[f.room])) continue; if (f.st === 'sleep') d += 5; if (f === target) d -= 2; if (near !== undefined) { let q = Math.atan2(f.y - m.y, f.x - m.x) - near; q = Math.abs(Math.atan2(Math.sin(q), Math.cos(q))); if (q > 0.45) continue; d = q * 12 + d * 0.3; } if (d < bd && los(G, m.x, m.y, f.x, f.y)) { bd = d; b = f; } }
    return b;
}
const lead = (f, sp = 34) => { const m = G.m, d = Math.hypot(f.x - m.x, f.y - m.y), t = d / sp * 0.8; return { a: Math.atan2(f.y + (f.vy || 0) * t - m.y, f.x + (f.vx || 0) * t - m.x), d }; };
function readInput() {
    const s = input.state(), m = G.m, out = { x: s.x, y: s.y, aim: null, aimD: 9, fire: false, rocket: s.rocket, dash: s.dash, use: s.use, useHeld: input.held('KeyE') || input.held('KeyF') || touchUse };
    const gp = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected); let man = false;
    if (gp) { const b = (i) => gp.buttons[i]?.pressed || gp.buttons[i]?.value > 0.4, ax = gp.axes, lx = Math.hypot(ax[0], ax[1]) > 0.2; if (lx) { out.x = ax[0]; out.y = ax[1]; input.lastDevice = 'pad'; } else if (b(12) || b(13) || b(14) || b(15)) { out.x = out.y = 0; } out.useHeld ||= b(2); if (Math.hypot(ax[2] || 0, ax[3] || 0) > 0.3) { out.aim = Math.atan2(ax[3], ax[2]); out.aimD = 3 + 8 * Math.hypot(ax[2], ax[3]); man = true; input.lastDevice = 'pad'; } out.fire = b(7); if (b(7)) input.lastDevice = 'pad'; }
    const dev = input.lastDevice, touch = isTouch(), auto = settings.autofire === 'on' || (settings.autofire === 'auto' && touch);
    if (!man && !touch && dev !== 'pad' && mouse.on) { const w = view.stage.toWorld(mouse.x, mouse.y); if (w) { out.aim = Math.atan2(w.y - m.y, w.x - m.x); out.aimD = Math.hypot(w.x - m.x, w.y - m.y); } out.fire ||= mouse.down; man = mouse.down || settings.autofire !== 'on'; }
    if (aim.stick.active) { const q = Math.hypot(aim.stick.x, aim.stick.y); if (q > 0.25) { out.aim = Math.atan2(aim.stick.y, aim.stick.x); out.aimD = 4 + q * 6; out.fire = true; man = true; } }
    if (man && (aim.stick.active || dev === 'pad')) { target = pick(16, out.aim); if (target) { const l = lead(target); out.aim = l.a; out.aimD = l.d; } }        // a little help for thumbs
    else if (!man) { if ((targetT -= STEP) <= 0 || !target || target.dead) { target = auto || touch || dev === 'pad' ? pick(touch ? 11 : 12) : null; targetT = 0.12; } if (target) { const l = lead(target); out.aim = l.a; out.aimD = l.d; if (auto && !G.R.over) out.fire = true; } else if (Math.hypot(m.vx, m.vy) > 0.3) out.aim = m.face; }      // not the raw thumb: a small push has a shaky direction
    if (G.phase === 'topside') out.fire = out.rocket = false;
    return out;
}

// ------------------------------------------------------------------ first steps: one tip at a time, gone once done
const K = (a, b, c) => { const d = isTouch() ? 2 : input.lastDevice === 'pad' ? 1 : 0; return [a, b, c][d]; }, kb = (k) => `<kbd>${k}</kbd>`;
const TIPS = [
    ['walk', () => G.phase === 'topside' && G.R.t === 0, () => K(`${kb('W')} ${kb('A')} ${kb('S')} ${kb('D')} walk`, 'Left stick walks', 'Drag on the left to walk'), () => G.m.walk > 5],
    ['jobs', () => G.phase === 'topside' && G.m.walk > 5, () => 'Dr. Varga, on the right, has contracts. They pay in cores', () => G.P.contracts.length > 0 || G.R.t > 0],
    ['lift', () => G.phase === 'topside', () => `When you are ready, step on the lift and press ${K(kb('E'), 'X', 'Use')}`, () => G.phase === 'deck'],
    ['fire', () => G.phase === 'deck', () => K('Hold the left mouse button to fire', 'Right stick aims, right trigger fires', 'Dolly fires at what is near. Drag on the right to aim yourself'), () => (G.R.stat.kill || 0) >= 3 || (G.m.shots || 0) > 12],
    ['dash', () => G.phase === 'deck' && (G.R.stat.kill || 0) >= 4, () => `${K(kb('Space') + ' dashes', 'A dashes', 'Tap Dash to go')} through shots, and straight over small xenos`, () => G.m.dashT > 0],
    ['rocket', () => G.phase === 'deck' && G.foes.filter((f) => f.st !== 'sleep' && Math.hypot(f.x - G.m.x, f.y - G.m.y) < 11).length >= 3, () => `${K('Right mouse button', 'Left trigger', 'Rocket')}: a rocket, right where you ${K('point', 'aim', 'aim')}`, () => G.R.stat.rocket > 0],
    ['item', () => G.phase === 'deck' && G.R.hold.length > 0, () => K(`${kb('1')} to ${kb('4')} use what you carry. Or keep it and sell it`, 'The d-pad uses what you carry. Or sell it Topside', 'Tap an item to use it. Or keep it and sell it Topside'), () => (G.R.stat.use || 0) > 0 || tipDone > 7],
];
function tips(dt) {
    if (screens.on || busy) return;
    if (tip) { tipDone += dt; if (tip[3]()) { act(G, { t: 'tip', id: tip[0] }); tip = null; $('tip').hidden = true; } else if (!tip[1]()) { tip = null; $('tip').hidden = true; } else { hud.tip(tip[2](), 99); } return; }
    if (G.bossId || hud.radioT > 0 && G.phase === 'deck' && G.deckT < 1) return; tip = TIPS.find((t) => !G.P.tips[t[0]] && t[1]()) || null; tipDone = 0;
}

// ------------------------------------------------------------------ the frame
function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(MAX_FRAME, Math.max(0, raw)); last = now; time += dt;
    presses(); if (mode !== 'play') return;
    const on = !screens.on && !busy && !$$('dialog[open]').length; if (on && !wasOn) { input.flush(); mouse.down = false; } if (on !== wasOn) deck(); wasOn = on;
    if (on) {
        let k = 1; if (view.stop > 0) { view.stop -= dt; k = 0.12; }
        stepper.advance(dt * k, (S) => { if (screens.on || G.phase === 'dead' || G.phase === 'won') return; const inp = bot ? botInput(G, bot, S) : readInput(); if (input.edges.swap && !bot) act(G, { t: 'swap' }); smooth.note(G); step(G, inp, S); input.consumeEdges(); if (G.events.some((e) => e.type === 'open' || e.type === 'dead')) pump.drain(G); });
        if ((saveT += dt) > 15) { saveT = 0; save(); }
        view.stage.tune(raw); tips(dt);
    } else { stepper.reset(); smooth.reset(); }
    if (bot && screens.on) drive();
    pump.drain(G);
    audio.play(G.phase === 'topside' ? 'topside' : `s${G.L.sector}`); audio.heatT = Math.min(1, G.foes.reduce((n, f) => n + (f.st !== 'sleep' && ENEMIES[f.k].speed && Math.hypot(f.x - G.m.x, f.y - G.m.y) < 17 ? 0.14 : 0), 0));
    const touch = isTouch(), pad = input.lastDevice === 'pad', sight = on && !touch && !pad && mouse.on && !bot; document.body.classList.toggle('sight', sight);
    const near = (G.m.near !== null || !!G.m.carry) && touch && on; if ($('tb-use').hidden === near) $('tb-use').hidden = !near; const two = G.R.guns.length > 1; if ($('tb-swap').hidden === two) $('tb-swap').hidden = !two;
    const st = G.phase === 'topside' ? storyQuests(G.P) : [], mk = (who) => (st.some((s) => (who === 'varga' || s.who === who) && s.on && s.p >= s.q.n) || (who === 'varga' && G.P.contracts.some((c) => c.p >= c.n)) ? '✓' : who === 'varga' && !G.P.contracts.length && G.P.offers.length ? '!' : '');
    if (on) smooth.begin(G, stepper.alpha);
    try { view.frame(G, on ? dt : 0, time, { on: !screens.on, look: touch ? 1.2 : 2, safe: touch && G.phase === 'deck' ? safeArea() : null, key: touch ? '●' : pad ? 'X' : 'E', touch, marks: pointers(G), sight: sight ? { x: mouse.x, y: mouse.y, hot: G.m.fireT > 0 } : null, tags: G.phase === 'topside' ? G.L.objs.filter((o) => o.who).map((o) => ({ x: o.x, y: o.y, name: PEOPLE[o.who].name, sub: { oda: 'Store', quill: 'Buys salvage', rivet: 'Workshop', varga: 'Jobs' }[o.who], color: PEOPLE[o.who].color, mark: mk(o.who) })) : null }); } finally { smooth.end(); }
    hud.update(G, dt, time, touch ? 'touch' : input.lastDevice);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); save(); } }); addEventListener('pagehide', save);

/** Attract and test play: the bot also answers the screens. */
function drive() { const id = screens.id; if (id === 'talk') doUi('talk-skip'); else if (id === 'cleared' || id === 'lift' || id === 'perkpick') { if (G.R.owed) botShop(G); else if (!busy) descend(); } else if (id === 'dead') doUi('again'); else if (id === 'won') doUi('deeper'); else close(); }

toTitle(); requestAnimationFrame((t) => { last = t; frame(t); });

if (DEBUG) window.__bh = {
    get G() { return G; }, get mode() { return mode; }, get screen() { return screens.id; }, seen: pump.seen, view, hud, screens, audio, input, settings, act: (c) => { const r = act(G, c); pump.drain(G); return r; }, ui: doUi, save, FINAL_DECK, fmtTime,
    start(s = 1, { intro = false } = {}) { const g = newGame(s); if (!intro) g.P.intro = 1; begin(g, intro); return true; },
    goto(d) { screens.close(); G.R.deck = d; G.R.owed = 0; if (G.phase !== 'topside') act(G, { t: 'topside' }); G.phase = 'topside'; act(G, { t: 'descend' }); pump.drain(G); return G.L.deck; },
    hurt(n) { G.m.inv = 0; hurtMech(G, n, { by: 'a test' }); },
    autoplay(on = true, skill = 0.8) { bot = on ? makeBot({ skill }) : null; },
    ff(sec, skill = 0.8) { const b = makeBot({ skill }); for (let t = 0; t < sec && (G.phase === 'deck') && !G.left; t += STEP) { step(G, botInput(G, b, STEP), STEP); for (const e of G.events) pump.seen[e.type] = (pump.seen[e.type] || 0) + 1; G.events.length = 0; } return G.phase; },
};
