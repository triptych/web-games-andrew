// Trinket Trove — entry point. Boots the view, routes taps, keys and the gamepad into sim commands,
// drains sim events to the view, the sound and the UI, and saves.
//
// The sim is command-based (no fixed step): every press is one act() call made at once, so a fast
// tap is never lost or merged. ?debug=1 exposes window.__tt for the dev/ harnesses.

import { View } from './view/view.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, act } from './sim/game.js';
import { makeBot, botCommand } from './sim/bot.js';
import { tinted } from './view/tint.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY as CLOUD_KEY, VERSION as CLOUD_VERSION } from './config.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music);
const view = new View(document.getElementById('view'));

let G = newGame(1);          // the title shows the attic and a closed chest
let mode = 'title';          // title | play
let bot = null;
let dirty = 0;
let lastSave = 0;
let time = 0;
let lastAct = 0;
let autoScenes = true;       // ?debug=1 tests can turn the story's automatic scenes off
let last = performance.now();
const seen = {};

const ui = new UI({
    audio, settings,
    getG: () => G,
    send: (cmd) => dispatch(cmd),
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});
ui.onClose = () => { if (mode === 'play') ui.refresh(G); };

// the portrait stage stands the chest on the rug above the nav; the find floats under the card
view.layout = () => {
    const card = document.getElementById('reveal');
    return {
        navTop: mode === 'play' ? document.getElementById('nav').getBoundingClientRect().top : null,
        cardBottom: !card.hidden ? card.getBoundingClientRect().bottom : null,
    };
};

view.onWobble = () => audio.rattle();

// where flying finds and coins go: the Scrapbook button and the coin pill
view.targets = () => {
    const c = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    return { book: c(mode === 'play' ? 'nav-book' : 'back-link'), coins: c('hud-coins') };
};

// ------------------------------------------------------------------ commands
function dispatch(cmd) {
    if (mode !== 'play') return false;
    const okd = act(G, cmd);
    if (cmd.t === 'open' ? !okd : cmd.t !== 'scene') audio.ui(okd ? 'click' : 'deny');
    // the first time a find appears, start painting its finish so the stage has it next frame
    if (G.pending) tinted(G.pending.uid).catch(() => {});
    flushEvents();
    ui.refresh(G);
    dirty++;
    lastAct = time;
    maybeScene();
    return okd;
}

/** A chapter has begun whose scene hasn't been watched: play it (and the next, if one is waiting). */
function maybeScene() {
    if (!autoScenes || mode !== 'play' || ui.sc || G.scene > G.chapter) return;
    ui.playScene(G.scene, { onDone: () => { dispatch({ t: 'scene' }); } });
}

function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev, time);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
    ui.reactTo(G, ev);
}

function maybeSave(force = false) {
    if (mode !== 'play' || (!dirty && !force)) return;
    const now = performance.now();
    if (force || dirty >= 25 || now - lastSave > 4000) {
        saveGame(G);
        dirty = 0;
        lastSave = now;
    }
}

// ------------------------------------------------------------------ menus
function refreshTitle() {
    const has = hasSave();
    document.getElementById('btn-continue').hidden = !has;
    document.getElementById('btn-new').classList.toggle('primary', !has);
}
refreshTitle();
ui.openScreen('title');

const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

document.getElementById('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'new') { if (hasSave()) ui.openScreen('confirm-new'); else startGame(newGame(seedNow())); }
    else if (a === 'continue') {
        const g = loadGame();
        if (g) startGame(g); else ui.toast('That save could not be read.');
    } else ui.open(a);
});
document.getElementById('btn-new-yes').addEventListener('click', () => { clearSave(); startGame(newGame(seedNow())); });
document.getElementById('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else if (a === 'story') ui.open('story');
    else ui.open(a);
});
document.getElementById('btn-menu').addEventListener('click', () => ui.open('pause'));

function seedNow() { return (Date.now() % 2147483647) | 0; }

function startGame(g) {
    G = g;
    G.events.length = 0;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();
    mode = 'play';
    view.tier = G.tier;
    ui.showPlay(true);
    ui.refresh(G);
    saveGame(G);
    lastAct = time;
    maybeScene();
}

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    mode = 'title';
    ui.showPlay(false);
    G = newGame(1);
    refreshTitle();
    ui.openScreen('title');
}

// ------------------------------------------------------------------ input
// The chest acts on finger-down: a click waits for the lift and feels late.
document.getElementById('view').addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || ui.anyScreen() || e.button > 0) return;
    if (view.hitBixie(e.clientX, e.clientY) && !view.hitChest(e.clientX, e.clientY)) {
        ui.quip('poke', true);
        view.pose(Math.random() < 0.5 ? 'cheer' : 'wave', 1.2);
        return;
    }
    if (!view.hitChest(e.clientX, e.clientY)) return;
    e.preventDefault();
    dispatch({ t: 'open' });
});

const KEY_SCREENS = { KeyB: 'book', KeyH: 'satchel', KeyT: 'store', KeyW: 'shop' };
window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    // a slider or a select keeps its own keys, but Escape still closes the sheet it sits in
    if ((tag === 'INPUT' || tag === 'SELECT') && e.code !== 'Escape') return;
    if (ui.anyScreen()) {
        if (e.code === 'ArrowDown' || e.code === 'ArrowRight') { e.preventDefault(); ui.moveFocus(1); }
        else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') { e.preventDefault(); ui.moveFocus(-1); }
        else if (e.code === 'Escape' && ui.top() === 'scene') { e.preventDefault(); ui.sceneEnd(); }
        else if (e.code === 'Escape' && !['title'].includes(ui.top())) { e.preventDefault(); audio.ui('close'); ui.closeTop(); }
        return;
    }
    if (mode !== 'play' || e.repeat && e.code !== 'Space') return;
    if (e.code === 'Space') { e.preventDefault(); dispatch({ t: 'open' }); }
    else if (e.code === 'Enter' && tag !== 'BUTTON') { e.preventDefault(); dispatch({ t: 'open' }); }
    else if (e.code === 'KeyK') document.getElementById('rv-keep').click();
    else if (e.code === 'KeyS') document.getElementById('rv-sell').click();
    else if (KEY_SCREENS[e.code]) ui.open(KEY_SCREENS[e.code]);
    else if (e.code === 'Escape' || e.code === 'KeyP') ui.open('pause');
});

const padPrev = [];
function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = [...pads].find((p) => p && p.connected);
    if (!gp) return;
    const down = (i) => !!gp.buttons[i]?.pressed;
    const edge = (i) => down(i) && !padPrev[i];
    if (ui.anyScreen()) {
        if (edge(13) || edge(15)) ui.moveFocus(1);
        if (edge(12) || edge(14)) ui.moveFocus(-1);
        if (edge(0)) document.activeElement?.click?.();
        if ((edge(1) || edge(9)) && ui.top() === 'scene') ui.sceneEnd();
        else if ((edge(1) || edge(9)) && ui.top() !== 'title') ui.closeTop();
    } else if (mode === 'play') {
        if (edge(0)) dispatch({ t: 'open' });
        if (edge(2)) document.getElementById('rv-keep').click();
        if (edge(3)) document.getElementById('rv-sell').click();
        if (edge(9)) ui.open('pause');
        if (edge(4)) ui.open('book');
        if (edge(5)) ui.open('shop');
    }
    for (let i = 0; i < 17; i++) padPrev[i] = down(i);
}

// ------------------------------------------------------------------ frame loop
let botT = 0;
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    pollPad();
    if (bot && mode === 'play' && !ui.anyScreen()) {
        botT += dt;
        if (botT > 0.25) { botT = 0; dispatch(botCommand(G, bot)); }
    }
    flushEvents();
    // a quiet minute: Bixie waves and nudges
    if (mode === 'play' && !ui.anyScreen() && time - lastAct > 18) {
        lastAct = time;
        view.pose('wave', 2);
        ui.quip('idle', true);
    }
    view.idleOn = mode === 'play' && !ui.anyScreen();
    audio.setTheme(mode !== 'play' || ui.top() === 'scene' || ui.top() === 'curator' ? 'story' : 'attic');
    view.frame(G, dt, time);
    maybeSave();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) maybeSave(true); });
window.addEventListener('pagehide', () => maybeSave(true));

// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-154'.
// The menus' ☁️ Cloud Save buttons are caught here, before their own menu handlers.
const cloudUI = setupCloudSave({ game: 'game-154', keys: CLOUD_KEY, version: CLOUD_VERSION, flush: () => maybeSave(true), poll: true });
document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-act="cloud"]')) return;
    e.stopPropagation();
    cloudUI.open();
}, true);

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__tt = {
        get G() { return G; },
        get mode() { return mode; },
        seen, view, ui, audio,
        start(seed = 1) { startGame(newGame(seed)); return G; },
        act: (cmd) => dispatch(cmd),
        autoplay(on = true) { bot = on ? makeBot({ seed: 3 }) : null; },
        /** The bot plays n opens at once; events reach the view and UI as usual. */
        ff(n) {
            const b = makeBot({ seed: 5 });
            const target = G.opens + n;
            for (let i = 0; i < n * 6 && G.opens < target; i++) { act(G, botCommand(G, b)); if (G.events.length > 400) G.events.length = 0; }
            G.events.length = 0;
            ui.refresh(G);
            return G.opens;
        },
        save: () => saveGame(G),
        hasSave,
        /** Turn automatic story scenes off (a test that is not about the story) or on. */
        scenes(on) { autoScenes = !!on; if (on) maybeScene(); },
    };
}
