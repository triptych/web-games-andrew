// LEXEUM: entry point. Boots the screens, owns the current game, routes every action through
// act(), hands the sim's events to the play screen and the audio, and saves.
//
// The game is turn-based, so there is no frame loop: each act() is followed by one drain of
// G.events. ?debug=1 exposes window.__lx for the dev/ harnesses; &fast=N speeds the autoplay.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION } from './config.js';
import { Audio } from './audio.js';
import { Play } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, act as simAct, hintText } from './sim/game.js';
import { botTurn } from './sim/bot.js';
import { makeRng } from './rng.js';
import { roomImg } from './sim/data/world.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(50, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
let G = newGame(1);
let mode = 'title';             // title | play
const seen = {};                // every sim event drained, counted, for the tests
let botTimer = null;

// ------------------------------------------------------------------ toasts
function toast(text, kind = '', action = null, ms = 3800) {
    const box = $('toasts');
    const t = document.createElement('div');
    t.className = 'toast ' + kind;
    t.textContent = text;
    if (action) {
        const b = document.createElement('button');
        b.className = 'btn';
        b.textContent = action.label;
        b.addEventListener('click', () => { action.fn(); t.remove(); });
        t.appendChild(b);
    }
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.remove(), ms);
    window.A11Y?.announce?.(text);
}

// ------------------------------------------------------------------ the one way to change G
function act(cmd) {
    const res = simAct(G, cmd);
    drain();
    if (cmd.t !== 'place' && cmd.t !== 'lift') { save(); cloudUI.autosave(); }
    return res;
}
function drain() {
    const evs = G.events.splice(0);
    for (const e of evs) seen[e.type] = (seen[e.type] || 0) + 1;
    play.events(evs);
    audio.events(evs);
    play.render();
}
function save() { if (mode === 'play' && !G.over) saveGame(G); }

const play = new Play({ getG: () => G, act, audio, toast });
play.onWin = () => showWin();

// ------------------------------------------------------------------ screens
const stack = [];
function open(id) {
    for (const s of document.querySelectorAll('.screen')) s.hidden = true;
    stack.push(id);
    const el = $(id);
    el.hidden = false;
    el.querySelector('.btn')?.focus();
}
function close() {
    const id = stack.pop();
    if (id) $(id).hidden = true;
    const top = stack[stack.length - 1];
    if (top) $(top).hidden = false;
}
function closeAll() { while (stack.length) close(); }
const topScreen = () => stack[stack.length - 1] || null;

function refreshTitle() {
    $('btn-continue').hidden = !hasSave();
    $('version').textContent = `v${VERSION}`;
}

function startGame(g) {
    G = g;
    mode = 'play';
    closeAll();
    $('app').hidden = false;
    document.activeElement?.blur?.();
    play.cmd = []; play.cursor = null; play.sel = null; play.swapMode = false; play.img = null;
    play.setPane('story');
    play.renderLog();
    play.layout();
    const evs = G.events.splice(0);
    for (const e of evs) seen[e.type] = (seen[e.type] || 0) + 1;
    play.events(evs.filter((e) => e.type !== 'line'));
    play.setScene(roomImg(G, G.room), G.room);
    play.render();
    play.msg(G.plays ? '' : 'Spell a word that joins WAKE. Try LOOK, down through the K.', '');
    audio.init();
    audio.music('explore');
    save();
}
function showTitle() {
    mode = 'title';
    autoplay(false);
    $('app').hidden = true;
    closeAll();
    refreshTitle();
    open('title');
    audio.music('title');
}
function showWin() {
    const turns = G.turns;
    $('over-text').innerHTML = `You walked out into the morning after <b>${turns}</b> turns, having remembered <b>${G.lexicon.length}</b> words and scored <b>${G.score}</b> points${G.hints ? ` (with ${G.hints} hint${G.hints > 1 ? 's' : ''})` : ', without a single hint'}.<br><br>Inkwell sends her regards.`;
    clearSave();
    open('over');
}

document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act], [data-close]');
    if (!b) return;
    audio.init();
    if (b.hasAttribute('data-close')) { close(); return; }
    switch (b.dataset.act) {
        case 'continue': { const g = loadGame(); if (g) startGame(g); else refreshTitle(); break; }
        case 'new': startGame(newGame((Date.now() % 1e9) | 0)); break;
        case 'howto': open('howto'); break;
        case 'settings': fillSettings(); open('settings'); break;
        case 'resume': close(); break;
        case 'cloud': cloudUI.open(); break;
        case 'quit': save(); cloudUI.autosave({ force: true }); showTitle(); break;
        default: break;
    }
});
$('over-again').addEventListener('click', () => showTitle());
$('btn-menu').addEventListener('click', () => { audio.init(); open('pause'); });
$('btn-hint').addEventListener('click', () => { audio.init(); act({ t: 'hint' }); });

// ------------------------------------------------------------------ settings
function applySettings() {
    audio.setVolumes(settings.sfx, settings.music);
    document.body.classList.remove('text-s', 'text-m', 'text-l');
    document.body.classList.add('text-' + settings.text);
}
function fillSettings() {
    $('set-sfx').value = settings.sfx;
    $('set-music').value = settings.music;
    $('set-text').value = settings.text;
}
$('set-sfx').addEventListener('input', (e) => { settings.sfx = +e.target.value; applySettings(); saveSettings(settings); audio.play('tile'); });
$('set-music').addEventListener('input', (e) => { settings.music = +e.target.value; applySettings(); saveSettings(settings); });
$('set-text').addEventListener('change', (e) => { settings.text = e.target.value; applySettings(); saveSettings(settings); });
$('set-delete').addEventListener('click', () => {
    clearSave();
    toast('Saved game deleted.');
    refreshTitle();
});
applySettings();

// ------------------------------------------------------------------ keyboard
window.addEventListener('keydown', (e) => {
    audio.init();
    const top = topScreen();
    if (top) {
        if (e.key === 'Escape' && top !== 'title') { close(); e.preventDefault(); }
        return;
    }
    if (mode !== 'play') return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') document.activeElement.blur();
        return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'p' && !play.cursor) { open('pause'); return; }
    const narrow = document.body.classList.contains('narrow');
    if (narrow && play.pane !== 'wordboard') {
        if (e.key === 'Escape') { open('pause'); e.preventDefault(); }
        return;
    }
    if (e.key === 'Escape' && !G.pending.length) { open('pause'); e.preventDefault(); return; }
    if (play.key(e)) e.preventDefault();
});
window.addEventListener('pointerdown', () => audio.init(), { capture: true });

// ------------------------------------------------------------------ layout
const relayout = () => requestAnimationFrame(() => play.layout());
window.addEventListener('resize', relayout);
window.visualViewport?.addEventListener('resize', relayout);

// ------------------------------------------------------------------ background
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);

const cloudUI = setupCloudSave({
    game: 'game-165', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${s.turns} turns · ${s.score} points`,
    flush: save,
});

// ------------------------------------------------------------------ autoplay (tests, attract)
function autoplay(on, skill = 1) {
    clearInterval(botTimer);
    botTimer = null;
    if (!on) return;
    const R = makeRng(G.seed * 31 + 7);
    botTimer = setInterval(() => {
        if (G.over || mode !== 'play' || topScreen()) { if (G.over) autoplay(false); return; }
        botTurn(G, R, skill);
        drain();
        save();
    }, Math.max(20, 700 / FAST));
}

// ------------------------------------------------------------------ boot
showTitle();
play.layout();

if (DEBUG) {
    window.__lx = {
        get G() { return G; },
        get mode() { return mode; },
        seen,
        start: (seed = 1) => startGame(newGame(seed)),
        act: (cmd) => act(cmd),
        autoplay,
        bot: (n = 1, skill = 1) => { const R = makeRng(G.seed * 31 + 7); for (let i = 0; i < n && !G.over; i++) { botTurn(G, R, skill); drain(); } return G.turns; },
        hint: () => hintText(G),
        screen: topScreen,
        play,
    };
}
