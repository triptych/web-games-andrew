// Strikebreak: boot, the frame loop, and everything between the player and the simulation.
//
// ?debug=1 exposes window.__sb for the dev/ harnesses; &fast=N runs N times the simulation per frame.

import { STEP, MAX_FRAME, VERSION, SAVE_KEY, BALL_IDS, CHARGE } from './config.js';
import { newGame, step, bowl, setAim, setHook, setBall, nextWall, alley, wallInfo, WALLS } from './sim/game.js';
import { chargeAt } from './sim/lane.js';
import { botThrow } from './sim/bot.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Trailer } from './trailer.js';
import { settings as store, loadProgress, saveProgress, eraseProgress, keepGame, takeGame } from './save.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search), DEBUG = q.get('debug') === '1', FAST = DEBUG ? Math.max(1, Math.min(40, +(q.get('fast') || 1))) : 1;

const S = store.load();
let P = loadProgress();
const audio = new Audio({ sfx: S.sfx, music: S.music }), input = new Input(), view = new View($('view')), ui = new UI();
view.calm = S.calm;

let G = newGame({ wall: 1 }), mode = 'title', acc = 0, time = 0, last = performance.now(), demoT = 1, endT = 0, slow = 0, wasRunning = false;
let hold = null;                                // { t, latched } while the power meter is swinging
let auto = false;
const film = new Trailer({ onEnd: () => closeTrailer(), onFail: () => { closeTrailer(); ui.toast('The trailer could not be played here.'); } });
const seen = {};
const seed = () => (Date.now() % 1e9) | 0;
const cloud = setupCloudSave({
    game: 'game-199', keys: [SAVE_KEY, SAVE_KEY + '.settings'], version: VERSION, poll: true,
    flush: () => persist(), summary: (s) => `${s.totalStars || 0} stars, ${s.cleared || 0} walls down`,
});

// ------------------------------------------------------------------ moving between screens
function persist() { if (mode === 'play') keepGame(P, G); else saveProgress(P); }

function start(g) {
    for (const k in seen) delete seen[k];
    G = g; mode = 'play'; acc = 0; hold = null; endT = 0; slow = 0;
    ui.closeAll(); ui.play(true); input.clear(); dress(); showTip();
    if (!g.over) keepGame(P, G);
}
function dress() { view.setAlley(G); audio.setAlley(alley(G).id); }
function showTip() { ui.tip(S.tips && G.mode === 'tour' && G.used === 0 && G.phase === 'aim' ? wallInfo(G).tip : ''); }

function toTitle() {
    if (mode === 'play') persist();
    mode = 'title'; hold = null; ui.closeAll(); ui.play(false); ui.tip('');
    G = newGame({ wall: 1 }); demoT = 1; dress();
    ui.title(P, !!P.game); ui.open('title');
}
function pause() { if (mode !== 'play' || ui.top()) return; hold = null; persist(); ui.open('pause'); }

function openTrailer() {
    if (!film.can) return;
    if (ui.top() === 'intro') ui.back();
    S.seen = true; store.save(S);
    audio.setMuted(true); ui.open('trailer'); film.play(Math.max(S.sfx, S.music));
}
function closeTrailer() { if (ui.top() !== 'trailer') return; film.stop(); audio.setMuted(false); ui.back(); }

function act(a) {
    if (ui.top() === 'trailer' && a === 'back') { closeTrailer(); return; }
    if (ui.top() === 'intro' && a === 'back') { S.seen = true; store.save(S); }
    audio.ui(a === 'back' ? 'back' : 'click');
    if (a === 'continue') { const g = takeGame(P); if (g) start(g); else { P.game = null; saveProgress(P); ui.title(P, false); ui.toast('That game could not be read.'); } }
    else if (a === 'map') { if (mode !== 'title') toTitle(); ui.map(P); ui.open('map'); }
    else if (a === 'endless') start(newGame({ mode: 'endless', seed: seed() }));
    else if (a === 'howto' || a === 'settings') ui.open(a);
    else if (a === 'cloud') cloud.open();
    else if (a === 'trailer') openTrailer();
    else if (a === 'back' || a === 'resume') { ui.back(); if (mode === 'play') $('btn-pause').blur(); }
    else if (a === 'retry') start(newGame(G.mode === 'endless' ? { mode: 'endless', seed: seed() } : { wall: G.wall }));
    else if (a === 'next') start(newGame({ wall: Math.min(WALLS.length - 1, G.wall + 1) }));
    else if (a === 'quit') { toTitle(); cloud.autosave({ force: true }); }
}
document.addEventListener('click', (e) => {
    const b = e.target.closest?.('button'); if (!b) return;
    if (b.dataset.act) act(b.dataset.act);
    else if (b.dataset.wall) { audio.ui('click'); start(newGame({ wall: +b.dataset.wall })); }
    else if (b.dataset.ball && mode === 'play') { setBall(G, b.dataset.ball); b.blur(); }
});
$('btn-pause').addEventListener('click', pause);
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => audio.init(), { capture: true });

// ------------------------------------------------------------------ settings
$('set-sfx').value = S.sfx; $('set-music').value = S.music; $('set-calm').checked = S.calm; $('set-tips').checked = S.tips; $('set-intro').checked = S.intro;
for (const id of ['set-sfx', 'set-music', 'set-calm', 'set-tips', 'set-intro']) $(id).addEventListener('input', () => {
    Object.assign(S, { sfx: +$('set-sfx').value, music: +$('set-music').value, calm: $('set-calm').checked, tips: $('set-tips').checked, intro: $('set-intro').checked });
    store.save(S); audio.setVolumes(S.sfx, S.music); view.calm = S.calm; if (mode === 'play') showTip();
});
$('set-sfx').addEventListener('change', () => audio.ui('click'));
let eraseT = 0;
$('set-erase').addEventListener('click', () => {
    if (performance.now() - eraseT > 4000) { eraseT = performance.now(); $('set-erase').textContent = 'Tap again to erase every star'; setTimeout(() => { $('set-erase').textContent = 'Erase progress'; }, 4000); return; }
    eraseT = 0; $('set-erase').textContent = 'Erase progress'; eraseProgress(); P = loadProgress(); mode = 'title'; toTitle(); ui.toast('Progress erased.');
});

// ------------------------------------------------------------------ aiming and bowling
const playing = () => mode === 'play' && !ui.top() && G.phase === 'aim' && !G.over;
let aimId = null;
const aimAt = (e) => { const x = view.pointAt(e.clientX, e.clientY); if (x !== null) { setAim(G, x); ui.tip(''); } };      // the tip is read by now, and may cover the wall
$('view').addEventListener('pointerdown', (e) => {
    if (!playing() || aimId !== null) return;
    e.preventDefault(); aimId = e.pointerId; try { $('view').setPointerCapture(aimId); } catch { /* synthetic */ } aimAt(e);
});
$('view').addEventListener('pointermove', (e) => { if (e.pointerId === aimId && playing()) aimAt(e); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) $('view').addEventListener(ev, (e) => { if (e.pointerId === aimId) aimId = null; });
$('hook').addEventListener('input', (e) => { let v = +e.target.value; if (Math.abs(v) < 10) { v = 0; e.target.value = 0; } setHook(G, v / 100); });
$('hook').addEventListener('pointerup', (e) => e.target.blur());

/** Press: the meter swings while held. A press shorter than a sixth of a second leaves it swinging until the next one. */
function press() {
    if (!playing()) return;
    if (hold?.latched) { release(true); return; }
    if (!hold) hold = { t: 0, at: performance.now(), latched: false };
}
function release(now = false) {
    if (!hold) return;
    if (!now && !hold.latched && performance.now() - hold.at < 160) { hold.latched = true; return; }
    if (hold.latched && !now) return;
    const power = chargeAt(hold.t); hold = null;
    if (playing() && bowl(G, power)) { ui.tip(''); keepGame(P, G); }
}
const btn = $('btn-bowl');
btn.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); try { btn.setPointerCapture(e.pointerId); } catch { /* synthetic */ } press(); });
btn.addEventListener('pointerup', () => release());
btn.addEventListener('pointercancel', () => { if (!hold?.latched) hold = null; });
btn.addEventListener('contextmenu', (e) => e.preventDefault());
btn.addEventListener('click', (e) => { if (e.detail === 0) { if (hold) release(true); else { press(); if (hold) hold.latched = true; } } });     // Enter, or a screen reader's tap
input.onBlur = () => { hold = null; };

function keys() {
    const k = input.next(); if (!k) return;
    if (document.querySelector('dialog[open]')) return;
    const { key, down, pad } = k, top = ui.top();
    if (top) {
        if (!down) return;
        if (key === 'ArrowDown' || key === 'ArrowRight') ui.move(1); else if (key === 'ArrowUp' || key === 'ArrowLeft') ui.move(-1);
        else if (key === 'PadA' && pad) document.activeElement?.click?.();
        else if (key === 'Escape' && top !== 'title' && top !== 'result') act('back');
        return;
    }
    if (mode !== 'play') return;
    if (key === 'Space' || key === 'PadA') { if (down) press(); else release(); }
    else if (!down) return;
    else if (key === 'Escape' || key === 'KeyP') pause();
    else if (key === 'KeyR') act('retry');
    else if (/^(Digit|Numpad)[1-4]$/.test(key)) setBall(G, BALL_IDS[+key.slice(-1) - 1]);
    else if (key === 'PadX') { for (let i = 1, at = BALL_IDS.indexOf(G.ball); i <= 4; i++) if (setBall(G, BALL_IDS[(at + i) % 4])) break; }
}

// ------------------------------------------------------------------ what the simulation says
function events() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    if (mode === 'title') return;
    audio.onEvents(G, ev);
    for (const e of ev) {
        if (e.type === 'break') { ui.pop(view.project(e.x, e.y + 0.5, e.z), `+${e.pts}`); if (e.last && !S.calm) slow = 0.7; }
        else if (e.type === 'bowl' && e.pure) ui.banner('Pure!');
        else if (e.type === 'gutter') ui.banner('Oops');
        else if (e.type === 'gift') ui.toast(`Pip hands you a ${{ heavy: 'Crusher', blast: 'Blast', split: 'Splitter' }[e.id]}.`);
        else if (e.type === 'ready') { if (G.shots === 1) ui.toast('Last ball. Make it count.'); keepGame(P, G); }
        else if (e.type === 'won') won();
        else if (e.type === 'lost') lost();
    }
}
function won() {
    ui.banner(G.used === 1 ? 'Strike!' : G.used === 2 ? 'Spare!' : 'Wall down!');
    if (G.mode === 'tour') { P.stars[G.wall] = Math.max(P.stars[G.wall] || 0, G.stars); P.scores[G.wall] = Math.max(P.scores[G.wall] || 0, G.score); P.game = null; saveProgress(P); cloud.autosave(); }
    else { record(); keepGame(P, G); }
    endT = 1.4;
}
function record() { const r = G.score > P.best; if (r) P.best = G.score; P.bestWall = Math.max(P.bestWall, G.wall); return r; }
function lost() { G.record = G.mode === 'endless' ? record() || G.score === P.best : false; if (G.mode === 'tour') P.fails[G.wall] = (P.fails[G.wall] || 0) + 1; P.game = null; saveProgress(P); cloud.autosave(); endT = 0.9; }
function finish() {
    if (G.phase === 'won' && G.mode === 'endless') { nextWall(G); dress(); keepGame(P, G); return; }
    hold = null; ui.play(false);
    ui.result(G, { won: G.phase === 'won', record: !!G.record, more: G.mode === 'tour' && (P.fails[G.wall] || 0) >= 3 });
}

// ------------------------------------------------------------------ the frame
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.max(0, Math.min(MAX_FRAME, (now - last) / 1000)); last = now; time += dt;
    input.poll(); keys();
    if (ui.top() === 'trailer') return;      // nothing behind the film is worth a phone's battery
    const running = mode === 'title' || (mode === 'play' && !ui.top() && !document.querySelector('dialog[open]'));
    if (running && !wasRunning) input.queue.length = 0;       // the press that closed a menu does not also bowl
    wasRunning = running;
    if (running) {
        if (mode === 'play') {
            if (input.aim) setAim(G, G.aim + input.aim * dt * 4.5);
            if (input.hook) setHook(G, G.hook + input.hook * dt * 1.4);
            if (hold) hold.t += dt;
            if (auto && G.phase === 'aim') botThrow(G);
        } else if (G.over) { if ((demoT -= dt) < 0) { G = newGame({ wall: (G.wall + 1) % 4 }); demoT = 1.2; } }
        else if (G.phase === 'aim' && (demoT -= dt) < 0) { botThrow(G); demoT = 1.5; }
        let rate = FAST; if (slow > 0) { slow -= dt; rate *= 0.35; }
        acc += dt * rate;
        for (let n = 0; acc >= STEP && n < 12 * FAST; n++) { step(G); acc -= STEP; }
        if (acc > STEP * 4) acc = 0;
        if (endT > 0 && (endT -= dt * Math.min(FAST, 4)) <= 0) { events(); finish(); }
    }
    events();
    const b = G.balls[0];
    audio.roll(running && mode === 'play' && b && !b.done && b.y < 1 ? Math.hypot(b.vx, b.vz) : 0);
    const power = hold ? chargeAt(hold.t) : null;
    if (mode === 'play') ui.hud(G, power);
    view.resize(); view.setFree(ui.free(view.w, view.h, mode === 'play' && !$('deck').hidden));
    view.frame(G, running ? dt : 0, { aiming: mode === 'play' && !ui.top(), power });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (mode === 'play') persist(); } });
addEventListener('pagehide', () => { if (mode === 'play') persist(); });

toTitle();
for (const b of document.querySelectorAll('#title [data-act=trailer], label:has(#set-intro)')) b.hidden = !film.can;
if (film.can && (S.intro || !S.seen) && (!DEBUG || q.get('intro') === '1')) ui.open('intro');
requestAnimationFrame((t) => { last = t; frame(t); });

if (DEBUG) window.__sb = {
    get G() { return G; }, get P() { return P; }, get mode() { return mode; }, get hold() { return hold; }, seen, view, ui, audio, input, film, settings: S, CHARGE,
    start: (wall = 0) => start(newGame({ wall })), endless: (s = 1) => start(newGame({ mode: 'endless', seed: s })),
    auto(on = true) { auto = on; }, throw: (power = 0.95) => { ui.tip(''); return bowl(G, power); }, botThrow: () => { ui.tip(''); return botThrow(G); },
    aim: (x, h = 0) => { setAim(G, x); setHook(G, h); }, ball: (id) => setBall(G, id),
    ff(sec) { for (let t = 0; t < sec && !G.over; t += STEP) step(G); }, win() { G.bricks.length = 0; G.phase = 'crash'; }, open: (id) => act(id),
};
