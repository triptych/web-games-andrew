// Chrome Dragon Dice: the entry point. Boots the view, runs the fixed-step simulation, routes taps, keys and shop
// commands, drains sim events to the view, the audio and the UI, and saves.
//
// ?debug=1 exposes window.__cdd for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME, OFFLINE } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act, offline } from './sim/game.js';
import { makeBot, botInput } from './sim/bot.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.voice);
const input = new Input();
const view = new View($('view'), { stage: $('stage'), popups: $('popups') });
view.setQuality(settings.quality);
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music, s.voice); view.setQuality(s.quality); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    onCommand: (cmd, quiet) => command(cmd, quiet),
});
audio.onLine = (name, text, secs) => ui.subtitle(text, secs);

let G = newGame(1);          // the title screen has a quiet tray behind it
let mode = 'title';          // title | play
let acc = 0, time = 0, last = performance.now();
let saveT = 0, saveSoonT = -1;
let bot = null;
let greetT = -1;             // the dragon greets a new hoard once his voice has loaded
let hiddenAt = 0;
const seen = {};             // a count of every sim event drained, for the tests

// ------------------------------------------------------------------ menus
function refreshTitle() {
    $('btn-continue').hidden = !hasSave();
    $('btn-new').textContent = 'New Hoard';
    delete $('btn-new').dataset.armed;
}
refreshTitle();
ui.openScreen('title');
document.body.classList.add('on-title');

const unlock = () => { audio.init(); if (mode === 'title') audio.play('title'); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'new') {
        // starting over throws a save away: ask with a second tap
        if (hasSave() && !b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again: start over'; return; }
        startGame(newGame((Date.now() % 1e9) | 0), { fresh: true });
    } else if (a === 'continue') {
        const s = loadGame();
        if (!s) { ui.toast('That save could not be read.'); return; }
        startGame(s.G, { savedAt: s.savedAt });
    } else ui.openScreen(a);
});
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('menu');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
});
$('btn-menu').addEventListener('click', () => openMenu());
$('confirm-yes').addEventListener('click', () => {
    ui.closeScreen('confirm');
    command({ t: 'prestige' });
});
$('dragon').addEventListener('click', () => tapDragon());
ui.layoutChanged = () => layout();

function startGame(g, { fresh = false, savedAt = null } = {}) {
    G = g;
    ui.closeAll();
    document.activeElement?.blur?.();
    document.body.classList.remove('on-title');
    mode = 'play';
    acc = 0;
    input.flush();
    ui.showPlay(true);
    audio.play(G.dragon.fire > 0 ? 'fire' : 'play');
    if (savedAt) offline(G, (Date.now() - savedAt) / 1000);
    if (fresh) greetT = 0;
    flushEvents();
    layout();
    saveGame(G);
}

function toTitle() {
    ui.closeAll();
    mode = 'title';
    ui.showPlay(false);
    document.body.classList.add('on-title');
    G = newGame(1);
    refreshTitle();
    ui.openScreen('title');
    audio.play('title');
}

function openMenu() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('menu');
}

function tapDragon() {
    if (mode !== 'play') return;
    if (!command({ t: 'dragon' }, true)) { audio.cue('snore', { vol: 0.5 }); ui.toast('Argent is asleep. He wakes now and then: watch for him.'); }
}

/** A purchase or choice from the UI. Returns whether it happened. */
function command(cmd, quiet = false) {
    if (mode !== 'play') return false;
    const ok = act(G, cmd);
    if (!ok && !quiet) audio.tone({ freq: 220, to: 160, dur: 0.12, type: 'square', vol: 0.05 });
    if (ok) { saveSoonT = 1.5; flushEvents(); }
    return ok;
}

// ------------------------------------------------------------------ layout: the tray goes where the HUD and shop leave room
const sideQuery = window.matchMedia('(min-width: 820px) and (min-aspect-ratio: 1/1)');
function layout() {
    const vv = window.visualViewport;
    const W = vv ? vv.width : innerWidth, H = vv ? vv.height : innerHeight;
    const side = sideQuery.matches;
    document.body.classList.toggle('shop-side', side && ui.shopOpen);
    document.body.classList.toggle('shop-sheet', !side && ui.shopOpen);
    document.documentElement.style.setProperty('--vh', `${Math.round(H)}px`);
    if (mode !== 'play') { view.setInsets({ top: 0, right: 0, bottom: 0, left: 0 }); return; }
    const hud = $('hud').getBoundingClientRect(), bar = $('bar').getBoundingClientRect();
    const ins = { top: hud.bottom + 6, right: 0, bottom: H - bar.top + 4, left: 0 };
    if (ui.shopOpen) {
        const s = $('shop').getBoundingClientRect();
        if (side) ins.right = W - s.left;
        else ins.bottom = H - Math.min(bar.top, s.top) + 4;
    }
    view.setInsets(ins);
}
window.addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);
sideQuery.addEventListener?.('change', layout);

// ------------------------------------------------------------------ input
// a tap on the tray throws the dice at that spot
$('view').addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || ui.anyScreen()) return;
    const aim = view.pick(e.clientX, e.clientY);
    if (aim) input.throwAt(aim);
});
$('btn-roll').addEventListener('pointerdown', (e) => { e.preventDefault(); if (mode === 'play' && !ui.anyScreen()) input.throwAt(null); });
$('btn-roll').addEventListener('click', (e) => { if (!e.detail && mode === 'play') input.throwAt(null); });   // keyboard press on the focused button

function handlePresses() {
    input.pollPad();
    const p = input.next();
    if (!p) return;
    const k = p.key;
    if (ui.anyScreen()) {
        if (k === 'ArrowDown') ui.moveFocus(1);
        else if (k === 'ArrowUp') ui.moveFocus(-1);
        else if (k === 'Escape' && ui.top() !== 'title') { audio.ui('close'); ui.closeTop(); }
        else if (k === 'Enter' && p.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (input.isThrowKey(k) && !p.onButton) input.throwAt(null);
    else if (k === 'Enter' && p.pad) input.throwAt(null);
    else if (k === 'KeyB' || k === 'KeyS') ui.toggleShop();
    else if (/^Digit[1-5]$/.test(k)) { ui.toggleShop(true); ui.setTab(['dice', 'up', 'trays', 'finish', 'hoard'][+k.slice(5) - 1]); }
    else if (k === 'KeyD') tapDragon();
    else if (k === 'Escape') { if (ui.shopOpen) ui.toggleShop(false); else openMenu(); }
    else if (ui.shopOpen && (k === 'ArrowDown' || k === 'ArrowUp')) ui.moveFocus(k === 'ArrowDown' ? 1 : -1);
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();

    // the game keeps rolling with the shop open; only the menus stop it
    const running = mode === 'play' && !ui.anyScreen();
    if (running) {
        acc += dt * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            let inp = input.state();
            if (bot) {
                const b = botInput(G, bot, STEP);
                for (const c of b.cmds) act(G, c);
                inp = b;
            }
            step(G, inp, STEP);
            // a throw asked for during the short cooldown waits for it; one asked for mid-roll is dropped
            if (inp.a && G.phase === 'rolling') input.consume();
            acc -= STEP;
            n++;
        }
        saveT += dt;
        if (saveT > 15) { saveT = 0; saveGame(G); cloudUI.autosave(); }
        if (saveSoonT > 0 && (saveSoonT -= dt) <= 0) saveGame(G);
        if (greetT >= 0) {
            greetT += dt;
            if (audio.say('greet', { force: true }) || greetT > 10) greetT = -1;
        }
    } else acc = 0;
    flushEvents();
    view.frame(G, dt, time);
    if (mode === 'play') { ui.hud(G, dt); layout(); }
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); if (mode === 'play') saveGame(G); return; }
    // back from another tab: the thrower kept going, as it does while the game is closed
    if (mode === 'play' && hiddenAt && (Date.now() - hiddenAt) / 1000 >= OFFLINE.min) { offline(G, (Date.now() - hiddenAt) / 1000); flushEvents(); }
    hiddenAt = 0;
    last = performance.now();
});
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-172', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${Math.floor(s.data.gold)} gold`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__cdd = {
        get G() { return G; },
        get mode() { return mode; },
        seen, view, ui, audio, input,
        start(seed = 1) { startGame(newGame(seed), { fresh: true }); return G; },
        continue() { const s = loadGame(); if (s) startGame(s.G, { savedAt: s.savedAt }); return !!s; },
        autoplay(on = true, skill = 1) { bot = on ? makeBot({ skill, prestige: false }) : null; },
        /** Run the sim ahead synchronously with the bot playing; events reach the view as usual. */
        ff(sec, skill = 1) {
            const b = makeBot({ skill, prestige: false });
            for (let t = 0; t < sec; t += STEP) { const i = botInput(G, b, STEP); for (const c of i.cmds) act(G, c); step(G, i, STEP); if (G.events.length > 500) flushEvents(); }
            flushEvents();
        },
        act: (cmd) => command(cmd, true),
        throwAt: (x, z) => input.throwAt(x == null ? null : { x, z }),
        save: (at) => saveGame(G, at),
        hasSave,
        layout,
    };
}
