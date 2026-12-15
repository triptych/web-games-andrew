// The Trapped Apprentice: entry point. Boots the stage, the board, the audio and the UI, routes every press and tap
// to a command for the sim's act(), drains its events, and saves after each command. Turn-based: there is no fixed
// step, only a frame loop for typing, animation and the bot.
//
// ?debug=1 exposes window.__ta for the dev/ harnesses; &fast=N lets the autoplay bot take N commands a frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION } from './config.js';
import { newGame, act, FLOORS } from './sim/game.js';
import { makeBot, botCommand } from './sim/bot.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI, floorMusic } from './ui.js';
import { Stage } from './view/stage.js';
import { Board } from './view/board.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(200, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings);
const input = new Input();
const stage = new Stage();
const board = new Board($('board'));
const ui = new UI({
    audio, settings, send,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});

let G = null;              // the game; null on the title screen
let inGame = false;
let dirty = true;
let skip = false;
let bot = null;
let sceneBg = null, sceneMusic = null;   // what the running scene chain asked for
let last = performance.now();
let time = 0;
const seen = {};

const isTouch = () => input.lastDevice === 'touch' || matchMedia('(pointer: coarse)').matches;
const modeNow = () => (!inGame ? 'title' : G.mode);

// ------------------------------------------------------------------ commands and events
function send(cmd) {
    if (!G || G.over) return false;
    audio.init();
    if (cmd.t === 'bump') { audio.sfx('bump', 0.6); return false; }
    if (cmd.t === 'next' || cmd.t === 'choose') audio.stopVoice();
    const ok = act(G, cmd);
    drain();
    if (ok) { saveGame(G); cloudUI.autosave(); }
    dirty = true;
    return ok;
}

function drain(quiet = false) {
    if (!G?.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) {
        seen[e.type] = (seen[e.type] || 0) + 1;
        if (e.type === 'sceneStart') { sceneBg = null; sceneMusic = null; }
        else if (e.type === 'music') sceneMusic = e.id;
        else if (e.type === 'bg') sceneBg = e.id;
    }
    board.onEvents(G, ev);
    if (!quiet) { audio.onEvents(ev.filter((e) => e.type !== 'music')); ui.onEvents(G, ev); }
    if (ev.some((e) => e.type === 'over')) {
        clearSave();
        skip = false;
        ui.renderEnd(G);
        ui.openScreen('end');
    }
}

// ------------------------------------------------------------------ what to show
function contextBg() {
    if (G.mode === 'night' || G.mode === 'gift' || G.morning) return 'hearth';
    if (G.mode === 'end') return 'dawn';
    return FLOORS[G.floor].bg;
}
function contextMusic() {
    if (G.mode === 'night' || G.mode === 'gift' || G.morning) return 'night';
    if (G.mode === 'end') return 'ending';
    return floorMusic(G.floor);
}

function render() {
    dirty = false;
    const mode = modeNow();
    ui.show(G, mode);
    if (mode === 'title') {
        stage.show({ bg: 'title' });
        audio.play('title');
        return;
    }
    // a scene's own @bg and @music win until the next scene starts; otherwise the floor or the hearth
    const scene = mode === 'scene';
    const pzScene = scene && G.scene.id.startsWith('pz:');
    stage.show({
        bg: scene && sceneBg && !pzScene ? sceneBg : contextBg(),
        cg: scene ? G.stage.cg : null,
        actors: scene ? G.stage.actors : mode === 'gift' ? [{ id: G.giftTo, expr: 'happy', pos: 'c' }] : [],
        speaker: scene ? G.scene.cur?.who : null,
    });
    if (scene) stage.warm(G.stage.actors.map((a) => a.id));
    audio.play(scene && sceneMusic ? sceneMusic : contextMusic());
    ui.renderBar(G);
    if (mode === 'tower') ui.renderTower(G);
    if (G.pz) { ui.renderPuzzle(G); ui.setTouch(isTouch() && mode === 'puzzle'); }
    if (mode === 'night') ui.renderNight(G);
    if (mode === 'gift') ui.renderGift(G);
    if (scene && ui.renderLine(G)) {
        const L = ui.line;
        if (!L.choice) {
            if (L.voiced && !skip) audio.say(L.who, L.raw);
            if (skip || settings.speed === 'instant') ui.finishTyping();
        }
    }
    if (!ui.anyScreen() && mode !== 'scene') {
        const first = mode === 'tower' ? $('nodes').querySelector('.node.open') : mode === 'night' ? $('night-cards').querySelector('button') : null;
        if (first && document.activeElement === document.body && matchMedia('(pointer: fine)').matches) first.focus({ preventScroll: true });
    }
}

// ------------------------------------------------------------------ game flow
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }

function startGame(g) {
    G = g;
    inGame = true;
    ui.closeAll();
    ui.log = [];
    ui.line = null;
    skip = false;
    sceneBg = G.mode === 'scene' ? G.stage.bg : null;
    sceneMusic = G.mode === 'scene' ? G.stage.music : null;
    document.activeElement?.blur?.();
    input.flush();
    drain(true);
    saveGame(G);
    dirty = true;
}

function toTitle() {
    if (G && !G.over) saveGame(G);
    audio.stopVoice();
    ui.closeAll();
    inGame = false;
    G = null;
    bot = null;
    skip = false;
    refreshTitle();
    ui.openScreen('title');
    dirty = true;
}

function newFromName() {
    const name = ($('name-input').value || '').trim().replace(/\s+/g, ' ').slice(0, 14) || 'Rowan';
    startGame(newGame((Date.now() % 1e9) | 0, name));
}

function openPause() {
    if (!inGame || ui.anyScreen()) return;
    audio.sfx('page', 0.5);
    ui.openScreen('pause');
}
function openBook() {
    if (!inGame) return;
    ui.renderBook(G);
    ui.openScreen('book');
}

function advanceLine() {
    if (G?.mode !== 'scene') return;
    if (ui.line?.choice) return;
    if (ui.finishTyping()) { audio.sfx('click', 0.15); return; }
    send({ t: 'next' });
}

// ------------------------------------------------------------------ wiring
refreshTitle();
ui.openScreen('title');
const unlock = () => { audio.init(); if (!inGame) audio.play('title'); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.sfx('page', 0.6);
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'new') { ui.openScreen('name'); $('name-input').select?.(); }
    else if (a === 'continue') { const g = loadGame(); if (g) startGame(g); else ui.toast('That save could not be read.'); }
    else ui.openScreen(a);
});
$('name-go').addEventListener('click', newFromName);
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.sfx('page', 0.5);
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { toTitle(); cloudUI.autosave({ force: true }); }
    else if (a === 'book') { ui.closeScreen('pause'); openBook(); }
    else ui.openScreen(a);
});
$('btn-menu').addEventListener('click', openPause);
$('btn-book').addEventListener('click', openBook);
$('end-back').addEventListener('click', toTitle);

$('btn-up').addEventListener('click', () => send({ t: 'floor', n: G.floor + 1 }));
$('btn-down').addEventListener('click', () => send({ t: 'floor', n: G.floor - 1 }));
$('stairs-label').addEventListener('click', () => { ui.renderFloors(G); ui.openScreen('floors'); });

$('pz-undo').addEventListener('click', () => send({ t: 'undo' }));
$('pz-reset').addEventListener('click', () => send({ t: 'reset' }));
$('pz-hint').addEventListener('click', () => { if (!send({ t: 'hint' })) ui.toast('No hint here.'); });
$('pz-leave').addEventListener('click', () => send({ t: 'leave' }));
for (const b of document.querySelectorAll('#dpad .dp')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); const c = board.dirCmd(G, b.dataset.dir); if (c) send(c); });
    b.addEventListener('click', (e) => { if (e.detail === 0) { const c = board.dirCmd(G, b.dataset.dir); if (c) send(c); } });
}
input.bindBoard($('board'), (x, y) => {
    if (G?.mode !== 'puzzle') return;
    const c = board.hit(G, x, y);
    if (c) send(c);
}, (dir) => {
    if (G?.mode !== 'puzzle') return;
    const c = board.dirCmd(G, dir);
    if (c) send(c);
});
input.onTouch = () => { dirty = true; };

$('vn').addEventListener('click', (e) => {
    if (e.target.closest('#vn-choices, #vn-tools')) return;
    advanceLine();
});
$('vn-skip').addEventListener('click', () => { skip = !skip; $('vn-skip').classList.toggle('on', skip); if (skip) ui.finishTyping(); });
$('vn-log-btn').addEventListener('click', () => { ui.renderLog(); ui.openScreen('log'); });
$('night-sleep').addEventListener('click', () => send({ t: 'sleep' }));
$('gift-none').addEventListener('click', () => send({ t: 'gift', item: null }));

// ------------------------------------------------------------------ keys
const DIRKEY = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
function handleKey(p) {
    const k = p.key;
    if (ui.anyScreen()) {
        const top = ui.top();
        if (k === 'NameEnter') { newFromName(); return; }
        if (k === 'Escape' && top !== 'title' && top !== 'end') { audio.sfx('page', 0.5); ui.closeTop(); }
        else if (k === 'ArrowDown' || k === 'ArrowRight') ui.moveFocus(1);
        else if (k === 'ArrowUp' || k === 'ArrowLeft') ui.moveFocus(-1);
        else if (k === 'Enter' && p.pad) document.activeElement?.click?.();
        return;
    }
    if (!inGame) return;
    const mode = G.mode;
    if (k === 'Escape') { if (mode === 'puzzle') send({ t: 'leave' }); else openPause(); return; }
    if (k === 'KeyB') { openBook(); return; }
    if (mode === 'scene') {
        if (ui.line?.choice) {
            const n = /^Digit(\d)$/.exec(k);
            if (n) { const b = $('vn-choices').children[+n[1] - 1]; b?.click(); }
            else if (k === 'ArrowDown' || k === 'ArrowRight') ui.moveFocus(1, $('vn-choices'));
            else if (k === 'ArrowUp' || k === 'ArrowLeft') ui.moveFocus(-1, $('vn-choices'));
            else if (k === 'Enter' && p.pad) document.activeElement?.click?.();
            return;
        }
        if (k === 'Space' || k === 'Enter' || k === 'ArrowRight' || k === 'KeyZ' || k === 'NumpadEnter') advanceLine();
        else if (k === 'KeyS') $('vn-skip').click();
        else if (k === 'KeyL') $('vn-log-btn').click();
        return;
    }
    if (mode === 'puzzle') {
        if (DIRKEY[k]) { const c = board.dirCmd(G, DIRKEY[k]); if (c) send(c); }
        else if (k === 'Space' || k === 'Period' || k === 'KeyZ') { const c = board.dirCmd(G, 'z'); if (c) send(c); }
        else if (k === 'KeyU' || k === 'Backspace') send({ t: 'undo' });
        else if (k === 'KeyR') send({ t: 'reset' });
        else if (k === 'KeyH') $('pz-hint').click();
        return;
    }
    const scope = mode === 'tower' ? $('tower') : mode === 'night' ? $('night') : mode === 'gift' ? $('gift') : null;
    if (mode === 'tower' && k === 'KeyF') { $('stairs-label').click(); return; }
    if (mode === 'tower' && k === 'PageUp' && !$('btn-up').disabled) { $('btn-up').click(); return; }
    if (mode === 'tower' && k === 'PageDown' && !$('btn-down').disabled) { $('btn-down').click(); return; }
    if (scope && (k === 'ArrowDown' || k === 'ArrowRight')) ui.moveFocus(1, scope);
    else if (scope && (k === 'ArrowUp' || k === 'ArrowLeft')) ui.moveFocus(-1, scope);
    else if (k === 'Enter' && p.pad) document.activeElement?.click?.();
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    time += dt;
    input.poll();
    const p = input.next();
    if (p) handleKey(p);
    if (inGame && bot && !ui.anyScreen()) {
        for (let i = 0; i < FAST && G && !G.over; i++) {
            const c = botCommand(G, bot);
            if (!c) { bot = null; break; }
            act(G, c);
            drain(FAST > 4);
        }
        dirty = true;
    }
    if (inGame && skip && G.mode === 'scene' && !ui.anyScreen()) {
        if (ui.line?.choice) { skip = false; $('vn-skip').classList.remove('on'); }
        else { ui.finishTyping(); send({ t: 'next' }); }
    } else if (skip && inGame && G.mode !== 'scene') { skip = false; $('vn-skip').classList.remove('on'); }
    if (dirty) render();
    if (inGame && G.mode === 'scene') ui.typing(dt);
    if (inGame && G.pz && !$('puzzle').hidden) board.frame(G, dt, time);
}

const onResize = () => { dirty = true; };
window.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('resize', onResize);
document.addEventListener('visibilitychange', () => { if (document.hidden && inGame) saveGame(G); });
window.addEventListener('pagehide', () => { if (inGame) saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-170', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `Day ${s.data.day} · Floor ${s.data.floor}`,
    flush: () => { if (inGame && G) saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__ta = {
        get G() { return G; },
        get mode() { return modeNow(); },
        get screen() { return ui.top(); },
        seen,
        ui, board, stage, audio,
        start(seed = 1, name = 'Rowan') { startGame(newGame(seed, name)); },
        send,
        /** The bot plays FAST commands a frame until it stops (null) or auto(false). */
        auto(on = true, opts = {}) { bot = on ? makeBot(opts) : null; },
        /** Play n bot commands at once, quietly. Returns how many it played. */
        run(n = 1, opts = {}) {
            const b = bot || makeBot(opts);
            let k = 0;
            for (; k < n && G && !G.over; k++) {
                const c = botCommand(G, b);
                if (!c) break;
                act(G, c);
                drain(true);
            }
            if (G && !G.over) saveGame(G);
            dirty = true;
            return k;
        },
        /** Play until a mode (or the end), at most n commands. */
        until(mode, n = 5000, opts = {}) {
            const b = bot || makeBot(opts);
            for (let k = 0; k < n && G && !G.over; k++) {
                if (G.mode === mode) break;
                const c = botCommand(G, b);
                if (!c) break;
                act(G, c);
                drain(true);
            }
            dirty = true;
            return G?.mode;
        },
    };
}
