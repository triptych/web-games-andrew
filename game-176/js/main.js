// DEAD AIR '89 — entry point. Boots the view, runs the fixed-step simulation, routes keys and clicks to commands,
// drains events, and moves between the title, the desk, the night cards and the ending.
//
// ?debug=1 exposes window.__da for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { STEP, MAX_FRAME } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act, startNight } from './sim/game.js';
import { makeBot, botCmds } from './sim/bot.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY as CLOUD_KEY, VERSION as CLOUD_VERSION } from './config.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.static);
const input = new Input();
const view = new View();
let G = newGame(1);          // the title screen has a game behind it, never shown
G.events.length = 0;
let mode = 'title';          // title | play | over
const ui = new UI({
    audio, settings, view,
    getG: () => G,
    send: (cmd) => send(cmd),
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music, s.static); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});

let acc = 0;
let time = 0;
let last = performance.now();
let saveT = 0;
let bot = null;
let wasRunning = false;
const seen = {};             // a count of every sim event drained, for the tests
let quietUntil = 0;

const running = () => mode === 'play' && !ui.anyScreen();
/** Every player action goes through here: nothing acts while a menu or a card is up. */
function send(cmd) {
    if (!running()) return;
    act(G, cmd);
    flushEvents();
}

// ------------------------------------------------------------------ menus
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');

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
    else if (a === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
});
$('btn-pause').addEventListener('click', () => pause());
$('nc-go').addEventListener('click', () => { audio.ui('click'); ui.closeScreen('nightcard'); });
$('sl-go').addEventListener('click', () => {
    audio.ui('click');
    ui.closeScreen('slept');
    act(G, { t: 'sleep' });
    saveGame(G);
    flushEvents();
});
$('over-again').addEventListener('click', () => { audio.ui('click'); toTitle(); });

function startGame(g) {
    G = g;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();       // a focused button would swallow Space and Enter
    mode = 'play';
    acc = 0;
    input.flush();
    ui.reset();
    ui.showDesk(true);
    saveGame(G);
    flushEvents();                          // the first night's card
}

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    mode = 'title';
    bot = null;
    ui.showDesk(false);
    G = newGame(1);
    G.events.length = 0;
    refreshTitle();
    ui.openScreen('title');
}

function pause() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('pause');
}

// ------------------------------------------------------------------ keys
const DECK_KEYS = { KeyR: { t: 'rec' }, KeyS: { t: 'stop' }, KeyC: { t: 'compare' } };
function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    if (performance.now() < quietUntil) return;   // the key that ended a conversation doesn't also act on the desk
    const key = press.key;
    if (ui.anyScreen()) {
        if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && ['pause', 'howto', 'settings'].includes(ui.top())) { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (key === 'Escape' || key === 'KeyP') { pause(); return; }
    if (G.talk) {
        const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[key];
        if (n != null) send({ t: 'say', i: n });
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (press.onButton && (key === 'Space' || key === 'Enter')) return;   // the browser presses the focused button
    const sh = press.shift;
    switch (key) {
        case 'ArrowLeft': send({ t: 'nudge', df: sh ? -0.1 : -0.5 }); break;
        case 'ArrowRight': send({ t: 'nudge', df: sh ? 0.1 : 0.5 }); break;
        case 'ArrowUp': send({ t: 'ant', b: G.dial.ant + (sh ? 1 : 3) }); break;
        case 'ArrowDown': send({ t: 'ant', b: G.dial.ant - (sh ? 1 : 3) }); break;
        case 'KeyF': audio.ui('click'); ui.cycleFilter(); break;
        case 'Space': ui.showPane('deck'); ui.play(1); break;
        case 'KeyV': ui.showPane('deck'); ui.play(-1); break;
        case 'KeyH': ui.showPane('deck'); ui.toggleHalf(); break;
        case 'KeyX': ui.showPane('deck'); send({ t: 'slot', s: G.deck.slot === 'A' ? 'B' : 'A' }); break;
        case 'KeyB': audio.ui('click'); send({ t: 'bearing' }); break;
        case 'KeyK': send({ t: 'key' }); break;
        case 'KeyW': send({ t: 'wait' }); break;
        case 'KeyA': send({ t: 'answer' }); break;
        case 'KeyM': ui.setPane('mapp'); break;
        case 'KeyT': ui.setPane('deck'); break;
        case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4':
            ui.setScreen(['live', 'case', 'chart', 'log'][+key.slice(5) - 1]); ui.setPane('pc'); break;
        default:
            if (DECK_KEYS[key]) { if (key !== 'KeyC') ui.showPane('deck'); send(DECK_KEYS[key]); }
    }
}

/** Held arrows (or the gamepad stick) keep turning the dial and the beam. */
function heldControls(dt) {
    if (!running() || G.talk) return;
    const sh = input.shift();
    const l = input.heldFor('ArrowLeft') > 0.3, r = input.heldFor('ArrowRight') > 0.3;
    let tx = (r ? 1 : 0) - (l ? 1 : 0);
    if (!tx && input.pad.x) tx = input.pad.x;
    if (tx) ui.tuneBy(tx * (sh ? 0.8 : 6) * dt);
    const u = input.heldFor('ArrowUp') > 0.3, d = input.heldFor('ArrowDown') > 0.3;
    let ty = (u ? 1 : 0) - (d ? 1 : 0);
    if (!ty && input.pad.y) ty = -input.pad.y;
    if (ty) ui.turnBy(ty * (sh ? 10 : 45) * dt);
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    if (ev.some((e) => e.type === 'talkEnd')) quietUntil = performance.now() + 250;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
    if (ev.some((e) => e.type === 'nightDone' || e.type === 'night')) saveGame(G);
    if (ev.some((e) => e.type === 'over')) {
        mode = 'over';
        clearSave();
        for (const id of [...ui.stack]) ui.closeScreen(id);
        ui.showDesk(false);
        ui.openScreen('over');
    }
    // the autoplayer doesn't stop to read the cards
    if (bot) for (const id of ['nightcard', 'slept']) if (ui.top() === id) ui.closeScreen(id);
}

function simStep() {
    if (bot) for (const c of botCmds(G, bot, STEP)) act(G, c);
    step(G, STEP);
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    input.tick(dt);
    handlePresses();
    heldControls(dt);

    const run = running();
    if (run && !wasRunning) input.flush();   // the key that closed a menu must not also act on the desk
    wasRunning = run;
    if (run) {
        acc += dt * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            simStep();
            acc -= STEP;
            n++;
            if (G.events.some((e) => e.type === 'night' || e.type === 'nightDone' || e.type === 'over')) { acc = 0; break; }
        }
        saveT += dt;
        if (saveT > 20) { saveT = 0; saveGame(G); cloudUI.autosave(); }
    } else acc = 0;
    flushEvents();
    const playing = mode === 'play';
    view.frame(G, dt, time, playing);
    audio.update(G, dt, playing && !ui.anyScreen(), time);
    if (playing) ui.frame(G);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-176'.
// The menus' ☁️ Cloud Save buttons are caught here, before their own menu handlers.
const cloudUI = setupCloudSave({ game: 'game-176', keys: CLOUD_KEY, version: CLOUD_VERSION, flush: () => { if (mode === 'play') saveGame(G); } });
document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-act="cloud"]')) return;
    e.stopPropagation();
    cloudUI.open();
}, true);

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__da = {
        get G() { return G; },
        get mode() { return mode; },
        seen, view, ui, audio, input,
        start(seed = 1) { startGame(newGame(seed)); return G; },
        autoplay(on = true, skill = 1) { bot = on ? makeBot({ skill, seed: G.seed }) : null; if (bot) flushEvents(); },
        /** Run the sim ahead synchronously with the bot playing; events reach the UI as usual. */
        ff(sec) {
            const b = bot || makeBot({ seed: G.seed });
            const keep = bot; bot = b;
            for (let t = 0; t < sec && !G.over; t += STEP) { simStep(); if (G.events.length > 200) flushEvents(); }
            flushEvents();
            bot = keep;
        },
        /** Jump to a night (goals of earlier nights are not marked). */
        night(n) { startNight(G, n); flushEvents(); return G.night; },
        send,
        save: () => saveGame(G),
        hasSave,
    };
}
