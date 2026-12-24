// Starfallow: boots the view, runs the fixed-step simulation, routes input and events.
// ?debug=1 exposes window.__sf for the dev/ harnesses; &fast=N runs N times the simulation per frame.
import { STEP, MAX_FRAME, SAVE_KEY, VERSION } from './config.js';
import { View } from './view/view.js';
import { preload, url } from './view/assets.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, saveInfo, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act, bar } from './sim/game.js';
import { sceneLine } from './sim/people.js';
import { SEASONS } from './sim/data.js';
import { makeBot, botInput } from './sim/bot.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';

const params = new URLSearchParams(location.search), DEBUG = params.get('debug') === '1', FAST = DEBUG ? Math.max(1, Math.min(60, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);
const settings = loadSettings(), audio = new Audio(); audio.setVolumes(settings);
const view = new View($('view')), input = new Input($('view'), $('stick'));
const sysCalm = view.calm;
let G = newGame(7, { scenes: false }), mode = 'title', acc = 0, last = performance.now(), saveT = 0, bot = null, was = false, stepT = 0, frames = 0;
G.t = 17.6 * 60;
const seen = {};

const apply = () => { audio.setVolumes(settings); view.zoom = settings.zoom; view.calm = settings.calm || sysCalm; view.w = 0; document.body.classList.toggle('calm', !!settings.calm); };
const save = () => mode === 'play' && saveGame(G);
const ui = new UI({
    audio, settings, act: (c) => { const r = act(G, c); flush(); return r; },
    onSettings: (s) => { saveSettings(s); apply(); }, onDelete: () => { clearSave(); title(); }, onMenu: menu,
    onNew: (o) => start(newGame((Date.now() % 1e9) | 0, o)),
});
apply(); $('title-art').style.backgroundImage = `url(${url('scene/key')})`;
preload((k) => { document.body.style.setProperty('--load', k); });

function title() { const s = saveInfo(), b = $('btn-continue'); b.hidden = !s; b.innerHTML = s ? 'Continue <small></small>' : 'Continue'; if (s) b.lastElementChild.textContent = `${s.name}, ${SEASONS[s.season]} ${s.day}${s.year ? `, year ${s.year + 1}` : ''}`; }
function menu(a) {
    if (a === 'continue') { const g = loadGame(); if (g) start(g); else ui.toast('That save could not be read.'); } else if (a === 'new') { $('new-warn').hidden = !saveInfo(); ui.show('newgame'); } else if (a === 'resume') ui.close('pause'); else if (a === 'pause') pause(); else if (a === 'quit') { save(); cloudUI.autosave({ force: true }); toTitle(); } else if (a === 'howto' || a === 'settings') ui.show(a);
}
function start(g) { G = g; ui.closeAll(); mode = 'play'; acc = 0; input.flush(); ui.G = G; ui.showHud(true); view.cam.on = false; view.parts = []; view.texts = []; G.events.length = 0; document.body.classList.add('playing'); save(); }
function toTitle() { ui.closeAll(); mode = 'title'; ui.showHud(false); $('vn').hidden = true; ui.vnKey = ''; G = newGame(7, { scenes: false }); G.t = 17.6 * 60; view.cam.on = false; document.body.classList.remove('playing'); title(); ui.show('title'); }
function pause() { if (mode !== 'play' || ui.top) return; save(); ui.show('pause'); }
title(); ui.show('title');
for (const ev of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(ev, () => audio.init(), { capture: true });

input.bindAct($('btn-act'));
input.onTap = (x, y) => { if (!running()) return; const w = view.toWorld(x, y); if (G.fish) { input.a = true; return; } act(G, { type: 'goto', x: w.x, y: w.y }); view.ping = { ...w, t: 0 }; };
input.onWay = (x, y) => { const w = view.toWorld(x, y), dx = w.x - G.player.x, dy = w.y - G.player.y, l = Math.hypot(dx, dy); return l < 0.35 ? { x: 0, y: 0 } : { x: dx / l, y: dy / l }; };

// ------------------------------------------------------------------ presses, one per frame, so none ever merge
const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, PAGE = { KeyB: 'bag', KeyI: 'bag', KeyC: 'craft', KeyP: 'people', KeyM: 'colony', KeyF: 'book' };
function presses() {
    const k = input.next(); if (!k) return; const num = /^Digit([1-9])$/.exec(k);
    if (ui.top) {
        if (DIR[k]) ui.move(...DIR[k]); else if (k === 'Escape') ui.back(); else if (k === 'PadA') document.activeElement?.click?.(); else if (k === 'KeyQ') ui.tab(-1); else if (k === 'KeyR') ui.tab(1); else if (ui.top === 'panel' && PAGE[k]) { if (PAGE[k] === ui.page) ui.back(); else if (!G.scene && !G.report) ui.open(PAGE[k]); }
        return;
    }
    if (mode !== 'play') return;
    if (G.scene) {
        const on = document.activeElement; if (num) ui.vnChoose(+num[1] - 1); else if (DIR[k]) ui.move(...DIR[k]); else if (k === 'Escape') pause(); else if (k === 'PadA' && on?.closest?.('#vn')) on.click(); else if (k === 'KeyE' || ((k === 'Space' || k === 'Enter' || k === 'PadA') && on?.tagName !== 'BUTTON')) { if (sceneLine(G)?.c) on?.closest?.('#vn-choices') && on.click(); else ui.vnNext(); }
        return;
    }
    if (k === 'Escape') pause(); else if (PAGE[k]) ui.open(PAGE[k]); else if (k === 'KeyQ') act(G, { type: 'cycle', d: -1 }); else if (k === 'KeyR' || k === 'Tab') act(G, { type: 'cycle', d: 1 }); else if (num) { const id = bar(G)[+num[1] - 1]; if (id) act(G, { type: 'hold', id }); }
}

// ------------------------------------------------------------------ the loop
const running = () => mode === 'play' && !ui.top && !G.scene && !G.report && !ui.asleep;
function flush() { if (!G.events.length) return; const ev = G.events.splice(0); for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1; if (mode !== 'play') return; view.onEvents(G, ev); audio.onEvents(G, ev); ui.onEvents(G, ev); if (ev.some((e) => e.type === 'morning')) save(); }
function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000)); last = now; frames++;
    input.poll(); presses();
    const run = running(), hush = performance.now() < ui.quietUntil; if (run && !was) input.flush(); was = run;
    if (run || (mode === 'play' && G.queue.length && !ui.top && !G.scene && !G.report && !ui.asleep)) {
        acc += dt * FAST; let n = 0;
        while (acc >= STEP && n < 6 * FAST) {
            let inp = input.state(); if (hush) { inp.a = false; inp.hold = false; } if (bot) inp = botInput(G, bot, inp); inp.clock = settings.pace; step(G, inp, STEP); input.a = false; acc -= STEP; n++;
            if (G.scene || G.report || G.events.some((e) => e.type === 'open' || e.type === 'machine')) break;
        }
        if (G.player.moving) { stepT -= dt; if (stepT <= 0) { stepT = 0.33; audio.play('step'); } }
        saveT += dt; if (saveT > 25) { saveT = 0; save(); }
    } else { acc = 0; if (mode === 'title') step(G, { x: 0, y: 0, clock: 0 }, STEP * 2); }
    flush();
    if (mode === 'play') { if (G.report && !G.scene && !ui.top && !ui.asleep) ui.open('report'); ui.hud(G, input.hint); ui.vn(G, dt); if (ui.page === 'machine') ui.draw(); }
    audio.mood(G, mode === 'play');
    view.frame(G, dt, { play: mode === 'play', hint: run ? input.hint : '' });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); pause(); } });
window.addEventListener('pagehide', save);

// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site.
const cloudUI = setupCloudSave({ game: 'game-190', keys: [SAVE_KEY], version: VERSION, flush: save, summary: (d) => { const s = d?.data; return s ? `${s.name}, ${SEASONS[s.season]} ${s.day}, year ${s.year + 1}` : ''; } });
document.addEventListener('click', (e) => { if (!e.target.closest?.('[data-act="cloud"]')) return; e.stopPropagation(); cloudUI.open(); }, true);
setInterval(() => { if (mode === 'play') { save(); cloudUI.autosave(); } }, 20000);
requestAnimationFrame((t) => { last = t; frame(t); });

if (DEBUG) window.__sf = {
    get G() { return G; }, get mode() { return mode; }, get frames() { return frames; }, seen, view, ui, audio, input, act: (c) => { const r = act(G, c); flush(); return r; },
    start(seed = 1, o) { start(newGame(seed, o)); return G; }, load: start, autoplay(on = true) { bot = on ? makeBot() : null; }, save, preload,
    ff(sec) { const b = makeBot(); for (let t = 0; t < sec; t += STEP) step(G, botInput(G, b), STEP); flush(); },
};
