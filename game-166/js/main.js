// Lanterns of the Deepwood — entry point. Boots the view, runs the fixed-step simulation, routes input and
// events, and moves between the title and play (Oakhaven or the Deepwood, whichever G.scene says).
//
// ?debug=1 exposes window.__ld for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Mouse } from './mouse.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act } from './sim/game.js';
import { makeBot, botInput, botVillage } from './sim/bot.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.voice);
const input = new Input();
const view = new View(document.getElementById('view'));
view.setShake(settings.shake !== 'off');
view.bright = settings.bright;
const mouse = new Mouse(document.getElementById('view'), view);

let G = newGame(1);          // the title screen has Oakhaven behind it
let mode = 'title';          // title | play
let acc = 0;
let time = 0;
let last = performance.now();
let saveT = 0;
let bot = null;
let wasRunning = false;
let scene = null;
let sureNext = false;        // the player said yes to leaving: the next step uses the stairs or waystone for real
const seen = {};             // a count of every sim event drained, for the tests

const ui = new UI({
    audio, settings, view,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music, s.voice); view.setShake(s.shake !== 'off'); view.bright = s.bright; updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    act: (a) => { const r = act(G, a); flushEvents(); if (r?.ok) saveGame(G); return r; },
    start: (depth, floor = null) => setOut(depth, floor),
});
view.onResize = () => { ui.cache.spots = null; };
mouse.onHint = (t) => ui.toast(t, 2600);
input.onTap = (x, y) => mouse.tap(x, y);

// ------------------------------------------------------------------ menus
function refreshTitle() { document.getElementById('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');

const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

document.getElementById('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'new') {
        // a new game takes the only save slot: ask first when there is a game in it
        const fresh = () => startGame(newGame((Date.now() % 1e9) | 0));
        if (hasSave()) ui.openOverwrite(loadGame(), fresh); else fresh();
    }
    else if (a === 'continue') {
        const g = loadGame();
        if (g) startGame(g); else ui.toast('That save could not be read.');
    } else ui.openScreen(a);
});
document.getElementById('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else if (a === 'satchel') { ui.closeScreen('pause'); ui.openSatchel(G); }
    else ui.openScreen(a);
});
document.getElementById('btn-pause').addEventListener('click', () => pause());
// a click on a potion in the HUD drinks that one
document.getElementById('hud-belt').addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b || ui.anyScreen()) return;
    input.drink(+b.dataset.i);
    b.blur();                 // a focused button would take Space (attack) as a click: drinking again
});
document.getElementById('btn-bag').addEventListener('click', () => { if (!ui.anyScreen()) ui.openSatchel(G); });
document.getElementById('btn-map').addEventListener('click', () => { view.bigMap = !view.bigMap; audio.ui('click'); });

// Oakhaven
for (const b of document.querySelectorAll('.spot')) {
    b.addEventListener('click', () => {
        if (ui.anyScreen() || G.scene !== 'village') return;
        const s = b.dataset.spot;
        if (s === 'beacons') ui.openBeacons(G);
        else if (s === 'shrine') ui.openShrine(G);
        else ui.openNpc(G, s);
    });
}
document.getElementById('v-belt').addEventListener('click', () => { if (!ui.anyScreen() && G.scene === 'village') ui.openNpc(G, 'fennick', 'brews'); });
document.getElementById('v-bag').addEventListener('click', () => { if (!ui.anyScreen()) ui.openSatchel(G); });
document.getElementById('v-go').addEventListener('click', () => { if (!ui.anyScreen()) { audio.ui('click'); ui.openDepart(G); } });
document.getElementById('v-menu').addEventListener('click', () => pause());

function startGame(g) {
    G = g;
    ui.closeAll();
    // a focused button would swallow Space and Enter for the whole game
    document.activeElement?.blur?.();
    mode = 'play';
    acc = 0;
    scene = null;
    input.flush();
    view.floorKey = null;
    updateTouch();
    saveGame(G);
    // the first visit to Oakhaven opens with the villagers' welcome
    if (G.scene === 'village' && !G.meta.intro && !bot) ui.openIntro(G);
}

function setOut(depth, floor = null) {
    if (G.scene !== 'village') return;
    const r = act(G, { type: 'start', depth, floor });
    if (!r.ok) { ui.toast(r.msg); return; }
    document.activeElement?.blur?.();
    input.flush();
    flushEvents();
    saveGame(G);
}

function toTitle() {
    ui.closeAll();
    mode = 'title';
    G = newGame(1);
    scene = null;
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
input.bindStick(document.getElementById('stick-zone'), document.getElementById('stick'), document.querySelector('#stick .knob'));
for (const [id, a, o] of [['t-atk', 'atk'], ['t-dash', 'dash', { hold: true }], ['t-cast', 'cast'], ['t-use', 'use'], ['t-potion', 'potion'], ['t-swap', 'swap']]) {
    input.bindButton(document.getElementById(id), a, o);
}

/** Show Oakhaven's buttons or the Deepwood's HUD, whichever the game is in. */
function syncScene() {
    const s = mode === 'play' ? G.scene : 'title';
    if (s === scene) return;
    scene = s;
    ui.showVillage(s === 'village');
    ui.showHud(s === 'dungeon');
    if (s === 'title') ui.hideQuest(); else ui.cache.quest = null;
    view.bigMap = false;
    ui.cache = {};
}

// ------------------------------------------------------------------ input routing
function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    const key = press.key;
    if (ui.anyScreen()) {
        if (key === 'ArrowDown' || key === 'ArrowRight') ui.moveFocus(1);
        else if (key === 'ArrowUp' || key === 'ArrowLeft') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP' || key === 'PadB' || (key === 'KeyI' && ui.top() === 'satchel')) && ui.top() !== 'title') { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (key === 'Escape' || key === 'KeyP') { pause(); return; }
    if (key === 'KeyI' || key === 'Tab') { ui.openSatchel(G); return; }
    if (G.scene === 'village') {
        if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'KeyD' || key === 'KeyS') ui.moveVillageFocus(1);
        else if (key === 'ArrowLeft' || key === 'ArrowUp' || key === 'KeyA' || key === 'KeyW') ui.moveVillageFocus(-1);
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        else if (key === 'KeyG') document.getElementById('v-go').click();
    } else if (key === 'KeyM') view.bigMap = !view.bigMap;
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
    syncScene();
    for (const e of ev) {
        if ((e.type === 'home' || e.type === 'death') && !bot) { ui.closeAll(); ui.showResult(G); saveGame(G); }
        if (e.type === 'ending' && !bot) setTimeout(() => ui.showEnding(G), 1200);
        if (e.type === 'depart') { ui.closeAll(); }
        if (e.type === 'askLeave' && !bot && !ui.anyScreen()) ui.openLeave(G, e.what, () => { sureNext = true; });
    }
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();
    syncScene();

    const running = mode === 'play' && !ui.anyScreen() && G.scene === 'dungeon';
    // back from a menu: the key or tap that closed it must not also act in the game
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    mouse.setActive(running && !bot);
    if (running) {
        acc += dt * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            // the mouse turns its order (walk here, fight that, open this) into the same input as a stick
            let inp = bot ? botInput(G, bot) : mouse.apply(G, input.state(), STEP);
            if (sureNext) { inp = { ...inp, use: true, sure: true }; sureNext = false; }
            step(G, inp, STEP);
            input.consumeEdges();             // only once a step has seen them
            acc -= STEP;
            n++;
            if (G.scene !== 'dungeon') { acc = 0; break; }
        }
        saveT += dt;
        if (saveT > 20) { saveT = 0; saveGame(G); cloudUI.autosave(); }
    } else {
        acc = 0;
        if (bot && mode === 'play' && G.scene === 'village') { ui.closeAll(); botVillage(G, bot); }
    }
    flushEvents();
    mouse.hover(G);
    view.frame(G, dt, time);
    audio.update(G, mode, dt);
    ui.update(dt);
    if (mode === 'play') { if (G.scene === 'dungeon') ui.hud(G); else ui.village(G); }
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (mode === 'play' && G.scene === 'dungeon') pause();
    else if (mode === 'play') saveGame(G);
});
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-166', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${s.data.meta.checkpoints.length} checkpoints cleared`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__ld = {
        get G() { return G; },
        get mode() { return mode; },
        seen, view, ui, audio, input, mouse, act: (a) => { const r = act(G, a); flushEvents(); return r; },
        start(seed = 1) { startGame(newGame(seed)); return G; },
        setOut,
        autoplay(on = true, skill = 1) { bot = on ? makeBot({ skill }) : null; },
        /** Run the game ahead synchronously with the bot playing, village included; events reach the view and UI. */
        ff(sec, skill = 1) {
            // one bot across calls: it remembers what it skipped and how long it has been on a floor
            if (!this.ffBot || this.ffBot.skill !== skill || this.ffG !== G) { this.ffBot = makeBot({ skill }); this.ffG = G; }
            const b = this.ffBot;
            let t = 0, n = 0;
            while (t < sec && !G.meta.ended) {
                if (G.scene === 'village') { ui.closeAll(); botVillage(G, b); flushEvents(); continue; }
                step(G, botInput(G, b), STEP);
                t += STEP;
                if (++n % 240 === 0) flushEvents();
            }
            flushEvents();
            ui.closeAll();
        },
        save: () => saveGame(G),
        hasSave,
    };
}
