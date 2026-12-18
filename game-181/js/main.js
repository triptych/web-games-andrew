// Tideline — entry point. Boots the view, runs the fixed-step simulation during the walk, routes input and
// events, and moves between the title, the walk and the evening in the workshop.
//
// ?debug=1 exposes window.__tl for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { STEP, MAX_FRAME, BASES } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Bench } from './bench.js';
import { drawPiece } from './art.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act } from './sim/game.js';
import { makeBot, botInput } from './sim/bot.js';
import { waterline } from './sim/shore.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music);
const input = new Input();
// ?q=low (or q=high) overrides the automatic graphics level: low halves the water and sand grids
const Q = { low: 0.5, high: 1 }[params.get('q')];
const view = new View($('view'), { quality: Q });
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music); updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});
const bench = new Bench({ audio, onFinish: finishPiece });

let G = newGame(7);          // the title screen shows a beach in the background, with someone walking it
let mode = 'title';          // title | walk | evening
let acc = 0;
let time = 0;
let last = performance.now();
let saveT = 0;
let bot = makeBot({ demo: true });
let demo = true;
let wasRunning = false;
let windowView = false;
let pendingRename = -1;
const seen = {};             // a count of every sim event drained, for the tests

// ------------------------------------------------------------------ menus
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');
audio.setMusic('walk');
audio.setAmbience('surf');

const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'new') startGame(newGame((Date.now() % 1e9) | 0));
    else if (a === 'continue') {
        const g = loadGame();
        if (g) startGame(g); else ui.toast('That save could not be read.');
    } else ui.openScreen(a);
});
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'quit') { saveGame(G); toTitle(); }
    else if (a === 'journal') { ui.renderJournal(G); ui.openScreen('journal'); }
    else ui.openScreen(a);
});
$('btn-pause').addEventListener('click', () => pause());
$('btn-home').addEventListener('click', () => { if (mode === 'walk' && !ui.anyScreen()) { audio.ui('open'); askHome(); } });
$('door-yes').addEventListener('click', () => { ui.closeScreen('door'); act(G, { type: 'home' }); });
$('morning-go').addEventListener('click', () => { audio.ui('click'); ui.closeScreen('morning'); });
$('rename-ok').addEventListener('click', () => {
    const t = $('rename-input').value.trim();
    if (pendingRename >= 0 && t) act(G, { type: 'rename', i: pendingRename, title: t });
    pendingRename = -1;
    view.workshop.refreshArt(G);
    ui.closeScreen('rename');
    view.shot = 'wall';
    saveGame(G);
});

$('evening-bar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ev]');
    if (!b || mode !== 'evening' || ui.anyScreen()) return;
    audio.ui('open');
    const k = b.dataset.ev;
    if (k === 'bench') { view.shot = 'bench'; bench.open(G); ui.openScreen('bench'); }
    else if (k === 'shelf') { view.shot = 'shelf'; ui.renderShelf(G, rename); ui.openScreen('shelf'); }
    else if (k === 'journal') { ui.renderJournal(G); ui.openScreen('journal'); }
    else if (k === 'letters') { view.shot = 'board'; ui.renderLetters(G); ui.openScreen('letters'); }
    else if (k === 'window') { setWindow(true); }
    else if (k === 'sleep') sleep();
});

function rename(i) {
    const pc = G.pieces[i];
    if (!pc) return;
    pendingRename = i;
    $('rename-input').value = pc.title;
    const c = $('rename-art');
    const draw = () => drawPiece(c.getContext('2d'), pc, c.width, c.height, draw);
    draw();
    ui.openScreen('rename');
}

function finishPiece(base, parts) {
    const r = act(G, { type: 'craft', base, parts });
    if (!r.ok) { ui.toast('That piece can\u2019t be made: ' + r.why); return; }
    ui.closeScreen('bench');
    flushEvents();
    rename(G.pieces.length - 1);
}

function setWindow(on) {
    windowView = on;
    view.shot = on ? 'window' : 'bench';
    $('evening').classList.toggle('away', on);
    ui.showEvening(!on, G);
    if (on) ui.toast('Press any key or tap to come back from the window.');
}

function askHome() {
    $('door-text').textContent = G.clock < 0.6
        ? 'It\u2019s early yet. The workshop will keep; the beach changes all day.'
        : 'The workshop is warm. You can come back out tomorrow.';
    ui.openScreen('door');
}

function sleep() {
    fadeThen(() => {
        act(G, { type: 'sleep' });
        flushEvents();
        enterWalk();
        saveGame(G);
    });
}

function fadeThen(fn) {
    $('fade').classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => $('fade').classList.remove('on'), 120); }, 900);
}

function startGame(g) {
    G = g;
    demo = false;
    bot = null;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();
    acc = 0;
    input.flush();
    flushEvents(true);
    view.camInit = false;
    view.walker.lastX = null;
    if (G.phase === 'evening') enterEvening(false);
    else enterWalk();
    saveGame(G);
}

function enterWalk() {
    mode = 'walk';
    windowView = false;
    view.setMode('beach');
    view.prints.clear();
    view.finds.reset();
    view.creatures.reset();
    view.walker.lastX = null;
    ui.showEvening(false);
    ui.showHud(true);
    updateTouch();
    audio.setMusic('walk');
    audio.setAmbience('surf');
    if (G.clock < 0.01) ui.morning(G);
}

function enterEvening(fade = true) {
    const go = () => {
        mode = 'evening';
        view.setMode('workshop');
        view.shot = 'bench';
        view.workshop.refresh(G);
        ui.showHud(false);
        ui.showEvening(true, G);
        audio.setMusic('evening');
        audio.setAmbience('workshop');
        saveGame(G);
    };
    if (fade) fadeThen(go); else go();
}

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    mode = 'title';
    ui.showHud(false);
    ui.showEvening(false);
    G = newGame(7);
    bot = makeBot({ demo: true });
    demo = true;
    view.setMode('beach');
    view.finds.reset(); view.creatures.reset(); view.prints.clear();
    view.walker.lastX = null;
    refreshTitle();
    ui.openScreen('title');
    audio.setMusic('walk');
    audio.setAmbience('surf');
}

function pause() {
    if (mode === 'title' || ui.anyScreen()) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('pause');
}

function updateTouch() {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    ui.setTouch(settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch')));
}
input.onTouch = updateTouch;
input.bindStick($('stick-zone'), $('stick'), document.querySelector('#stick .knob'));
input.bindButton($('btn-a'), () => input.pressA());
input.bindTurn($('view'));
$('view').addEventListener('pointerdown', () => { if (windowView) setWindow(false); });

// ------------------------------------------------------------------ input routing
function handlePresses() {
    const press = input.next();
    if (!press) return;
    const key = press.key;
    if (windowView) { setWindow(false); return; }
    if (ui.anyScreen()) {
        const top = ui.top();
        if (top === 'bench') { if (key === 'Escape') { audio.ui('close'); ui.closeScreen('bench'); view.shot = 'bench'; } return; }
        if (key === 'ArrowDown' || key === 'ArrowRight') ui.moveFocus(1);
        else if (key === 'ArrowUp' || key === 'ArrowLeft') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && top !== 'title' && top !== 'rename') { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode === 'walk' && (key === 'Escape' || key === 'KeyP')) pause();
    else if (mode === 'evening' && (key === 'Escape' || key === 'KeyP')) pause();
    else if (mode === 'evening' && key === 'Enter') $('evening-bar').querySelector('.ebtn')?.focus();
}
ui.onClosed = (id) => {
    if (mode !== 'evening') return;
    if (['shelf', 'letters', 'bench'].includes(id) && !ui.anyScreen()) view.shot = 'bench';
};

// ------------------------------------------------------------------ events
function flushEvents(drop = false) {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    if (drop) return;
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    if (!demo) { audio.onEvents(G, ev); ui.onEvents(G, ev); }
    for (const e of ev) {
        if (demo) continue;
        if (e.type === 'door' && mode === 'walk') askHome();
        else if (e.type === 'letter') ui.letter(e.i);
        else if (e.type === 'home' && mode === 'walk') {
            if (e.why === 'dusk') ui.toast('The sun is low. Home to the workshop.');
            enterEvening(true);
        }
    }
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();

    const running = (mode === 'walk' && !ui.anyScreen()) || (mode === 'title');
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    if (running && G.phase === 'walk') {
        view.turn(input.turn(dt));
        acc += dt * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            let inp;
            if (bot) {
                inp = botInput(G, bot, STEP);
                if (inp.cmd) { if (demo) { G = newGame(7 + Math.floor(time)); bot = makeBot({ demo: true }); flushEvents(true); break; } act(G, inp.cmd); }
            } else {
                const s = input.state();
                const w = view.stickToWorld(s.x, s.y);
                inp = { x: w.x, y: w.y, a: s.a };
            }
            step(G, inp, STEP);
            input.consumeEdges();
            acc -= STEP;
            n++;
        }
        if (mode === 'walk') {
            saveT += dt;
            if (saveT > 20) { saveT = 0; saveGame(G); }
        }
    } else acc = 0;
    if (mode === 'title') view.yawGoal += dt * 0.02;
    if (mode === 'evening' && bot && !ui.anyScreen()) {
        const inp = botInput(G, bot, STEP);
        if (inp.cmd) {
            if (inp.cmd.type === 'sleep') sleep(); else act(G, inp.cmd);
        }
    }
    flushEvents();
    audio.setNear(Math.abs(G.player.y - waterline(G.sea)));
    audio.update(G, mode === 'evening');
    view.frame(G, dt, time);
    if (mode === 'walk') ui.hud(G, dt);
}

document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'walk') pause(); });
window.addEventListener('pagehide', () => { if (mode !== 'title') saveGame(G); });

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__tl = {
        get G() { return G; },
        get mode() { return mode; },
        get demo() { return demo; },
        seen, view, ui, audio, input, bench,
        start(seed = 1) { startGame(newGame(seed)); return G; },
        autoplay(on = true) { bot = on ? makeBot() : null; },
        /** Run the walk ahead synchronously with the bot playing; events reach the view and UI as usual. */
        ff(sec) {
            const b = makeBot();
            for (let t = 0; t < sec && G.phase === 'walk'; t += STEP) {
                const inp = botInput(G, b, STEP);
                if (inp.cmd) { act(G, inp.cmd); break; }
                step(G, inp, STEP);
            }
            flushEvents();
        },
        act(cmd) { const r = act(G, cmd); flushEvents(); return r; },
        evening() { if (G.phase === 'walk') act(G, { type: 'home' }); flushEvents(); },
        shot(name) { view.shot = name; },
        place(x, y, face) { G.player.x = x; G.player.y = y; if (face !== undefined) G.player.face = face; view.camInit = false; },
        save: () => saveGame(G),
        hasSave,
        setWindow,
        closeAll() { for (const id of [...ui.stack]) ui.closeScreen(id); },
    };
}
