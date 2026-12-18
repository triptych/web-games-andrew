// THRESHOLD: entry point. Boots the view, routes input and commands to the sim, drains its events to the view,
// the audio and the UI, and moves between the title, the shifts and the finale.
//
// ?debug=1 exposes window.__th for the dev/ harnesses; &fast=N runs the view's animations N times faster.

import { VERSION } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, act, canAsk } from './sim/game.js';
import { makeBot, botCmd } from './sim/bot.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY as CLOUD_KEY, VERSION as CLOUD_VERSION } from './config.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(20, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music);
const input = new Input();
const view = new View($('view'), { speed: FAST });
view.calm = !!settings.calm;

let G = newGame(1);          // the title screen shows the room behind it
let mode = 'title';          // title | play
let time = 0;
let last = performance.now();
let bot = null;
const seen = {};             // a count of every sim event drained, for the tests

const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music); view.calm = !!s.calm; },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    onCommand: (c) => cmd(c),
    onTitle: () => toTitle(),
});

// ------------------------------------------------------------------ commands and state
/** Give the sim a command, then bring the view, audio and DOM up to date. */
function cmd(c) {
    const r = act(G, c);
    if (!r.ok && (c.t === 'strain' || c.t === 'ask')) audio.play_sfx('chain', { vol: 0.5 });
    sync();
    return r;
}

function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
}

function sync() {
    flushEvents();
    ui.hud(G);
    ui.render(G);
    ui.renderLedger(G);
    ui.syncStory();
    audio.play(audio.themeFor(G, mode === 'play'));
    if (mode !== 'play') return;
    if (G.phase === 'won') clearSave(); else saveGame(G);
}

function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');
ui.hud(G);

const unlock = () => { audio.init(); audio.play(audio.themeFor(G, mode === 'play')); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'new') startGame(newGame((Date.now() % 1e9) | 0));
    else if (a === 'continue') {
        const g = loadGame();
        if (g) startGame(g); else ui.toast('That save could not be read.', 'bad');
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
$('btn-desk').addEventListener('click', () => { audio.ui('open'); ui.renderLedger(G); ui.openScreen('ledger'); });

function startGame(g) {
    G = g;
    bot = null;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    ui.memCards.length = 0;
    document.activeElement?.blur?.();
    mode = 'play';
    view.shown = null; view.leaving = null;
    input.flush();
    ui.showHud(true);
    // a game that is reloaded mid-queue: the soul is already waiting
    G.events.length = 0;
    sync();
    if (G.phase === 'queue' && G.cur) view.shown = { id: G.cur.id, t: 0, mode: 'in', act: null };
}

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    ui.memCards.length = 0;
    mode = 'title';
    ui.showHud(false);
    G = newGame(1);
    view.shown = null; view.leaving = null;
    refreshTitle();
    ui.openScreen('title');
    audio.play('desk');
}

function pause() {
    if (mode !== 'play' || ui.anyScreen() || !['queue', 'battle'].includes(G.phase)) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('pause');
}

// ------------------------------------------------------------------ keys: one press per frame, never merged
const ASK_KEYS = { Digit1: 'name', Digit2: 'purpose', Digit3: 'mark', Digit4: 'satchel', Numpad1: 'name', Numpad2: 'purpose', Numpad3: 'mark', Numpad4: 'satchel', KeyC: 'coin' };
const BATTLE_KEYS = { Digit1: 'charge', Digit2: 'mend', Digit3: 'rouse', Digit4: 'obol', KeyC: 'charge' };

function handlePresses() {
    const press = input.next();
    if (!press) return;
    const key = press.key;
    if (ui.anyScreen()) {
        if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && !['title', 'story'].includes(ui.top())) { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (key === 'Escape' || key === 'KeyP') { pause(); return; }
    if (key === 'KeyL') { audio.ui('open'); ui.renderLedger(G); ui.openScreen('ledger'); return; }
    if (key === 'ArrowDown' || key === 'ArrowUp') { moveInPanel(key === 'ArrowDown' ? 1 : -1); return; }
    if (G.phase === 'queue') {
        if (ASK_KEYS[key] && canAsk(G, ASK_KEYS[key])) cmd({ t: 'ask', q: ASK_KEYS[key] });
        else if (key === 'KeyA') cmd({ t: 'admit' });
        else if (key === 'KeyT' || key === 'KeyR') cmd({ t: 'refuse' });
    } else if (G.phase === 'battle' && BATTLE_KEYS[key]) cmd({ t: 'battle', cmd: BATTLE_KEYS[key] });
}

function moveInPanel(dir) {
    const list = ui.buttons(null);
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    list[(i + dir + list.length) % list.length].focus({ preventScroll: false });
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();
    view.frame(G, dt, time, mode === 'play');
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-155'.
// The menus' ☁️ Cloud Save buttons are caught here, before their own menu handlers.
const cloudUI = setupCloudSave({ game: 'game-155', keys: CLOUD_KEY, version: CLOUD_VERSION, flush: () => { if (mode === 'play') saveGame(G); }, poll: true });
document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-act="cloud"]')) return;
    e.stopPropagation();
    cloudUI.open();
}, true);
requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
/** A bot that strains the chain while fast-forwarding never reads the memory cards it queues up. */
function skipMemories() { ui.memCards.length = 0; ui.syncStory(); }

if (DEBUG) {
    window.__th = {
        get G() { return G; },
        get mode() { return mode; },
        get ready() { return view.ready; },
        seen, view, ui, audio, input, version: VERSION,
        start(seed = 1) { startGame(newGame(seed)); return G; },
        cmd,
        /** Take n commands from the bot through the real UI path (render, events, saves). */
        step(n = 1, opts) { bot = bot || makeBot(opts); for (let i = 0; i < n; i++) { const c = botCmd(G, bot); if (!c) break; cmd(c); } skipMemories(); return G.phase; },
        /** Play with the bot until pred(G) is true (or max commands). */
        until(pred, max = 2000, opts) { bot = bot || makeBot(opts); for (let i = 0; i < max && !pred(G); i++) { const c = botCmd(G, bot); if (!c) break; cmd(c); } skipMemories(); return G.phase; },
        bot(o) { bot = o ? makeBot(o) : null; },
        save: () => saveGame(G),
        hasSave,
    };
}
