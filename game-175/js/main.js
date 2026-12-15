// MIDWAY MORTIS — entry point. Boots the view, runs the fixed-step simulation, routes input and events, and moves
// between the title, the story, the shows, Madame Zola's shop, a lost show and the ending.
//
// ?debug=1 exposes window.__mm for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME, WAVES } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, startWave, retryWave, learn } from './sim/game.js';
import { makeBot, botInput, botShop } from './sim/bot.js';
import { INTRO, ENDING, ZOLA_SHOP, ZOLA, allLines } from './story.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const LINES = Object.fromEntries(allLines().map((l) => [l.vo, l]));

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings);
const input = new Input();
const view = new View(document.getElementById('view'));
view.shakeOn = settings.shake;
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s); view.shakeOn = s.shake; updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});

let G = newGame(1);          // the title screen shows a game behind it
let mode = 'title';          // title | play
let acc = 0;
let time = 0;
let last = performance.now();
let saveT = 0;
let bot = null;
let wasRunning = false;
let later = null;            // { t, fn }: a beat after a show ends before the next screen
let tipShown = false;
const seen = {};             // a count of every sim event drained, for the tests

// ------------------------------------------------------------------ menus
function refreshTitle() { document.getElementById('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');

const unlock = () => {
    audio.init();
    if (mode === 'title' && !audio.music.want) audio.playMusic('title');
};
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });
audio.music.want = 'title';

document.getElementById('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act = b.dataset.act;
    if (act === 'cloud') { cloudUI.open(); return; }
    if (act === 'new') startGame(newGame((Date.now() % 1e9) | 0));
    else if (act === 'continue') {
        const g = loadGame();
        if (g) startGame(g); else ui.toast('That save could not be read.');
    } else ui.openScreen(act);
});
document.getElementById('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act = b.dataset.act;
    if (act === 'resume') ui.closeScreen('pause');
    else if (act === 'cloud') cloudUI.open();
    else if (act === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(act);
});
document.getElementById('btn-pause').addEventListener('click', () => pause());
document.getElementById('dead-retry').addEventListener('click', () => { audio.ui('click'); retry(); });
document.getElementById('dead-quit').addEventListener('click', () => { audio.ui('click'); saveGame(G); cloudUI.autosave({ force: true }); toTitle(); });
document.getElementById('end-done').addEventListener('click', () => { audio.ui('click'); toTitle(); });

function startGame(g) {
    G = g;
    ui.closeAll();
    document.activeElement?.blur?.();
    mode = 'play';
    acc = 0;
    later = null;
    input.flush();
    view.fx.clear();
    ui.lastTix = undefined;
    ui.showHud(true);
    updateTouch();
    saveGame(G);
    route();
}

/** Show whatever the game's phase calls for. */
function route() {
    if (G.phase === 'intro') {
        audio.playMusic('shop');
        ui.story(INTRO, { onLine: speakStory, onDone: () => { beginShow(); } });
    } else if (G.phase === 'wave') {
        ui.closeAll();
        audio.playMusic(WAVES[G.wave].boss === 'bleak' ? 'boss' : 'wave');
    } else if (G.phase === 'shop') openShop();
    else if (G.phase === 'dead') { audio.playMusic('shop'); ui.showDead(G); }
    else if (G.phase === 'won') ending();
}

function beginShow() {
    startWave(G);
    saveGame(G);
    ui.closeAll();
    document.activeElement?.blur?.();
    input.flush();
}

function openShop() {
    audio.playMusic('shop');
    const line = ZOLA_SHOP[G.wave - 1];
    ui.openShop(G, {
        line,
        onLearn: (id) => { const why = learn(G, id); if (!why) saveGame(G); flushEvents(); return why; },
        onGo: () => { ui.closeShop(); beginShow(); },
    });
    if (line) speak(line.vo);
    if (!tipShown && G.wave === 1) { tipShown = true; setTimeout(() => { if (ui.top() === 'shop' && !audio.talking()) speak(ZOLA.shopTip.vo); }, 9000); }
}

function retry() {
    ui.closeScreen('dead');
    retryWave(G);
    saveGame(G);
    document.activeElement?.blur?.();
    input.flush();
}

function ending() {
    audio.playMusic('ending');
    ui.showHud(false);
    ui.story(ENDING, { onLine: speakStory, onDone: () => ui.showEnding(G), art: 'ending' });
}

function toTitle() {
    ui.closeAll();
    ui.storyQ = null;
    audio.stopVoice();
    mode = 'title';
    later = null;
    ui.showHud(false);
    G = newGame(1);
    view.fx.clear();
    refreshTitle();
    audio.playMusic('title');
    ui.openScreen('title');
}

function pause() {
    if (mode !== 'play' || ui.anyScreen() || G.phase !== 'wave') return;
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
input.bindButton(document.getElementById('btn-a'), () => input.pressA());

// ------------------------------------------------------------------ voices
/** Play a line during play: subtitle, the machine's face, the voice. */
async function speak(vo) {
    const line = LINES[vo];
    if (!line) return 0;
    const guess = line.text.length / 14;
    if (line.who === 'bleak') view.speak(guess, line.mood || '');
    const secs = await audio.voice(vo);
    if (secs || !audio.talking()) {
        ui.sub(line, secs || guess);
        if (line.who === 'bleak' && secs) view.speak(secs, line.mood || '');
    }
    return secs;
}
/** A story line: the story box shows the text, so no subtitle. */
async function speakStory(line) {
    if (line.who === 'bleak') view.speak(line.text.length / 14, line.mood || '');
    const secs = await audio.voice(line.vo, 2);
    if (line.who === 'bleak' && secs) view.speak(secs, line.mood || '');
    return secs;
}

// ------------------------------------------------------------------ input routing
const CLOSABLE = new Set(['howto', 'settings', 'pause']);
function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    const key = press.key;
    if (ui.anyScreen()) {
        const top = ui.top();
        if (key === 'ArrowDown' || key === 'ArrowRight') ui.moveFocus(1);
        else if (key === 'ArrowUp' || key === 'ArrowLeft') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && CLOSABLE.has(top)) { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Escape' && top === 'story') ui.storyEnd();
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode === 'play' && (key === 'Escape' || key === 'KeyP')) pause();
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    for (const e of ev) {
        switch (e.type) {
            case 'say': speak(e.vo); break;
            case 'wavestart': ui.banner(e.n, e.name); break;
            case 'clear':
                saveGame(G);
                if (!e.last) later = { t: 2.6, fn: openShop };
                break;
            case 'won': saveGame(G); later = { t: 4, fn: ending }; break;
            case 'dead': saveGame(G); later = { t: 1.8, fn: () => { audio.playMusic('shop'); ui.showDead(G); } }; break;
            case 'jackpot': ui.toast('🎰 JACKPOT! Tickets everywhere!'); break;
            default: break;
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
    ui.tick(dt);

    if (later && !ui.anyScreen()) { later.t -= dt * FAST; if (later.t <= 0) { const f = later.fn; later = null; f(); } }

    const running = mode === 'play' && !ui.anyScreen() && G.phase === 'wave';
    // back from a menu: the key or tap that closed it must not also act in the game (game-078)
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    if (running) {
        if (view.hitStop > 0) { view.hitStop -= dt; acc = 0; }
        else {
            acc += dt * FAST;
            let n = 0;
            while (acc >= STEP && n < 12 * FAST && G.phase === 'wave') {
                const inp = bot ? botInput(G, bot, STEP) : input.state();
                step(G, inp, STEP);
                input.consumeEdges();         // only once a step has seen them
                acc -= STEP;
                n++;
            }
        }
        saveT += dt;
        if (saveT > 20) { saveT = 0; saveGame(G); cloudUI.autosave(); }
    } else acc = 0;
    // the bot also plays the menus between shows (attract mode and the tests)
    if (bot && mode === 'play') autoMenus();
    flushEvents();
    view.frame(G, dt, time);
    if (mode === 'play') ui.hud(G);
}

function autoMenus() {
    const top = ui.top();
    if (top === 'story') ui.storyEnd();
    else if (top === 'shop') { botShop(G, learn); flushEvents(); ui.closeShop(); beginShow(); }
    else if (top === 'dead') retry();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (mode === 'play') saveGame(G); } });
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-175', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `Show ${s.data.wave + 1} of 10`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__mm = {
        get G() { return G; },
        get mode() { return mode; },
        seen, view, ui, audio, input,
        start(seed = 1) { startGame(newGame(seed)); return G; },
        /** Skip the intro and start show n (0-based) with the given skills. */
        show(n = 0, owned = [], seed = 1) {
            const g = newGame(seed);
            g.wave = n; g.owned = owned.slice();
            startGame(g);
            ui.storyEnd();
            if (G.phase === 'intro') beginShow();
            return G;
        },
        autoplay(on = true) { bot = on ? makeBot({ seed: 3 }) : null; },
        /** Run the sim ahead synchronously with the bot playing; events reach the view as usual. */
        ff(sec) { const b = makeBot({ seed: 9 }); for (let t = 0; t < sec && G.phase === 'wave'; t += STEP) step(G, botInput(G, b, STEP), STEP); flushEvents(); },
        later: () => later,
        save: () => saveGame(G),
        hasSave,
    };
}
