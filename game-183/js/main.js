// Mad Lab Mash-Up — entry point. Boots the view, runs the fixed-step battle simulation, routes
// lab commands, input and events, and moves between the title and play (the lab, a battle, the results).
//
// ?debug=1 exposes window.__mlm for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { STEP, MAX_FRAME, SAVE_KEY, VERSION } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act, addPart } from './sim/game.js';
import { makeBot, botInput, botCommand, botLearn } from './sim/bot.js';
import { AREAS } from './sim/data.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.voice);
const input = new Input();
const view = new View(document.getElementById('view'));
const ui = new UI({
    audio, settings, view,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music, s.voice); updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    send: (cmd) => send(cmd),
});

/** A lab full of silly monsters for the title screen. */
function showcase() {
    const g = newGame(1);
    g.talk.length = 0;
    const sets = [
        [['bat', 'head'], ['pumpkin', 'torso'], ['fuzz', 'arms'], ['bone', 'legs'], ['bat', 'back'], ['squid', 'tail']],
        [['squid', 'head'], ['slime', 'torso'], ['squid', 'arms'], ['slime', 'legs'], ['ghost', 'back']],
        [['bone', 'head'], ['mummy', 'torso'], ['bone', 'arms'], ['fuzz', 'legs'], ['pumpkin', 'back'], ['bat', 'tail']],
    ];
    sets.forEach((set, m) => { for (const [fam, type] of set) g.mons[m].slots[type] = addPart(g, fam, type, 1).uid; });
    return g;
}

let G = showcase();           // the title screen shows a lab in the background
let mode = 'title';           // title | play
let acc = 0;
let time = 0;
let last = performance.now();
let bot = null;
let wasRunning = false;
let pendingEnding = false;
const seen = {};              // a count of every sim event drained, for the tests

// ------------------------------------------------------------------ menus
function refreshTitle() { document.getElementById('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.setMode('off');
ui.G = G;
ui.openScreen('title');
audio.setTheme('lab');

const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

document.getElementById('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act = b.dataset.act;
    if (act === 'new') startGame(newGame((Date.now() % 1e9) | 0));
    else if (act === 'continue') {
        const g = loadGame();
        if (g) startGame(g); else ui.toast('That save could not be read.');
    } else if (act === 'cloud') cloudUI.open();
    else ui.openScreen(act);
});
document.getElementById('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act = b.dataset.act;
    if (act === 'resume') ui.closeScreen('pause');
    else if (act === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else if (act === 'cloud') cloudUI.open();
    else ui.openScreen(act);
});
document.getElementById('btn-pause').addEventListener('click', () => pause());
document.getElementById('result-done').addEventListener('click', () => {
    audio.ui('click');
    pendingEnding = !!G.result?.ending;
    ui.closeScreen('result');
    send({ t: 'done' });
    if (pendingEnding) { pendingEnding = false; ui.openScreen('ending'); }
});
// tap a slab on the canvas to pick it
document.getElementById('view').addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || G.mode !== 'lab' || ui.anyScreen()) return;
    const i = view.pickSlab(e.clientX, e.clientY);
    if (i >= 0 && i !== ui.sel) ui.pickSlab(i);
});

function startGame(g) {
    G = g;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    // a focused button would swallow Space and Enter for the whole game
    document.activeElement?.blur?.();
    mode = 'play';
    acc = 0;
    input.flush();
    ui.sel = view.sel = 0;
    ui.selPart = null;
    ui.filter = 'all';
    ui.G = G;
    enterMode();
    ui.render(G);
    updateTouch();
    saveGame(G);
}

/** Line the UI and the music up with G.mode (lab | battle | result). */
function enterMode() {
    ui.setMode(G.mode === 'battle' ? 'battle' : G.mode === 'result' ? 'result' : 'lab');
    audio.setTheme(G.mode === 'battle' ? 'battle' : 'lab');
    if (G.mode === 'result') ui.showResult(G);
}

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    mode = 'title';
    bot = null;
    G = showcase();
    ui.G = G;
    ui.setMode('off');
    audio.setTheme('lab');
    refreshTitle();
    ui.openScreen('title');
}

function pause() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('pause');
}

function updateTouch() {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    ui.setTouch(settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch')));
}
input.onTouch = updateTouch;
input.bindButton(document.getElementById('btn-a'), () => input.pressA());
input.bindButton(document.getElementById('btn-retreat'), () => { if (G.mode === 'battle' && !ui.anyScreen()) send({ t: 'retreat' }); });

/** Every lab command goes through here: the buttons, the keys, the bot and the tests. */
function send(cmd) {
    if (mode !== 'play') return false;
    const did = act(G, cmd);
    flushEvents();
    if (did && G.mode === 'lab') saveGame(G);
    if (G.mode === 'lab') ui.render(G);
    ui.syncTalk();
    return did;
}

// ------------------------------------------------------------------ input routing
function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    const key = press.key;
    if (ui.anyScreen()) {
        if (key === 'ArrowDown' || key === 'ArrowRight') ui.moveFocus(1);
        else if (key === 'ArrowUp' || key === 'ArrowLeft') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && ui.top() !== 'title' && ui.top() !== 'result') { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (ui.talking() && (key === 'Space' || key === 'Enter' || key === 'KeyZ') && !press.onButton) {
        ui.advanceTalk();
        input.edges.a = false;
        return;
    }
    if (key === 'Escape' || key === 'KeyP') { pause(); return; }
    if (G.mode === 'lab') {
        if (key === 'Digit1' || key === 'Digit2' || key === 'Digit3') ui.pickSlab(+key.slice(5) - 1);
        else if (key === 'KeyE') { audio.ui('open'); ui.openMap(); }
        else if (press.pad && key === 'Enter') document.activeElement?.click?.();
    }
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    for (const e of ev) {
        if (e.type === 'expedition') { ui.setMode('battle'); audio.setTheme('battle'); input.flush(); }
        else if (e.type === 'result') {
            audio.setTheme(G.result.outcome === 'won' && audio.tracks.victory ? 'victory' : 'lab');
            if (bot) botLearn(G, bot, G.result);
            ui.setMode('result');
            saveGame(G);
            cloudUI.autosave();
            ui.showResult(G);
        } else if (e.type === 'tolab') { enterMode(); ui.render(G); saveGame(G); }
        else if (e.type === 'quest') ui.toast(`Quest done: ${e.name}! +${e.goo} goo`);
        else if (e.type === 'unlock' && AREAS[e.area]) ui.toast(`New area: ${AREAS[e.area].name}!`);
        else if (e.type === 'moon') ui.toast(`The moon grows! Moon ${e.moon}: every area is tougher.`);
    }
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();

    const running = mode === 'play' && !ui.anyScreen();
    // back from a menu: the key or tap that closed it must not also act in the game (game-078)
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    if (running && G.mode === 'battle') {
        acc += dt * FAST * (settings.speed || 1);
        let n = 0;
        while (acc >= STEP && n < 24 * FAST && G.mode === 'battle') {
            const inp = bot ? botInput(G, bot) : input.state();
            step(G, inp, STEP);
            input.consumeEdges();             // only once a step has seen them
            acc -= STEP;
            n++;
        }
    } else {
        acc = 0;
        if (running && bot && G.mode !== 'battle') {
            for (let k = 0; k < FAST; k++) {
                const c = botCommand(G, bot);
                if (!c) break;
                if (c.t === 'done') { pendingEnding = !!G.result?.ending; ui.closeScreen('result'); }
                send(c);
                if (G.mode === 'battle') break;
            }
        }
        // a ZAP! pressed outside a battle means nothing
        input.consumeEdges();
    }
    // the bot closes result screens itself
    if (bot && mode === 'play' && ui.top() === 'result') { ui.closeScreen('result'); send({ t: 'done' }); }
    flushEvents();
    view.sel = ui.sel;
    view.frame(G, dt, time);
    if (mode === 'play') ui.hud(G);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-183', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${Object.keys(s.data.parts || {}).length} parts · ${Math.floor(s.data.goo)} goo · ${Object.keys(s.data.cleared || {}).length} areas cleared`,
    flush: () => { if (mode === 'play') saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__mlm = {
        get G() { return G; },
        get mode() { return mode; },
        get screen() { return ui.top(); },
        seen, view, ui, audio, input,
        start(seed = 1) { startGame(newGame(seed)); return G; },
        send,
        autoplay(on = true, opts = {}) { bot = on ? makeBot(opts) : null; },
        /** Play quickly with the bot until `sec` seconds of battle have passed (or the game ends). */
        ff(sec) {
            const b = makeBot();
            let t = 0, guard = 0;
            while (t < sec && guard++ < 100000) {
                if (G.mode === 'battle') { step(G, botInput(G, b), STEP); t += STEP; if (G.mode !== 'battle') botLearn(G, b, G.result); continue; }
                if (ui.top() === 'result') ui.closeScreen('result');
                const c = botCommand(G, b);
                if (!c) break;
                act(G, c);
                if (G.ended && G.mode === 'lab') break;
            }
            // finish the expedition in progress, so the hook always leaves the game in the lab
            for (let k = 0; k < 120 * 600 && G.mode === 'battle'; k++) step(G, botInput(G, b), STEP);
            if (G.mode === 'result') { ui.closeScreen('result'); act(G, { t: 'done' }); }
            G.events.length = 0;
            enterMode();
            ui.render(G);
            ui.syncTalk();
        },
        talkAll() { while (G.talk.length) act(G, { t: 'talk' }); G.events.length = 0; ui.syncTalk(); },
        save: () => saveGame(G),
        hasSave,
    };
}
